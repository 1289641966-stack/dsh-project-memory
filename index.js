import {existsSync} from 'node:fs'
import {recovery} from './lib/recovery.js'
import { registerEnvironment } from './lib/environment.js'
/**
 * Project memory boundaries for DeepSeek Harness.
 *
 * The memory itself belongs to dsh-ai-for-memory. This Host plugin is only a
 * policy layer:
 *   - gate the optional session-log field attached to official model requests;
 *   - choose whether each DSH workspace uses independent memory or a shared
 *     project pool (implemented as a directory junction);
 *   - expose each conversation's private/shared choice through the memory
 *     engine's own session sharing metadata.
 */
import path from 'node:path'
import os from 'node:os'
import { fileURLToPath } from 'node:url'
import { MemoryStore, MemoryStoreError } from './lib/store.js'
import { loadMemoryEngine, standaloneStatus, ENGINE_PACKAGE } from './lib/engine.js'
import {
  projectMemoryRoot, linkProjectToPool, unlinkProjectFromPool, projectUsesPool,
  ProjectLinkError, materializePoolMembers,
} from './lib/project-links.js'
import { accessDetails, revokeWorkspaceGrants, AccessError } from './lib/access.js'
import { createApiHandler, API_PREFIX } from './lib/http.js'
import { trackNativeUninstall, removeOwnedPath } from './lib/uninstall.js'

export const name = 'project-memory'
export const inject = ['webServer', 'sessionLogDeepSeek', 'workspaceRegistry', 'tools']

const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))

function resolveDshHome() {
  const configured = process.env.DSH_HOME && process.env.DSH_HOME.trim() !== ''
    ? path.resolve(process.env.DSH_HOME.trim())
    : path.join(os.homedir(), '.dsh')
  return configured
}

function comparablePath(value) {
  if (typeof value !== 'string' || value.trim() === '') return ''
  let result = value.trim().replaceAll('\\', '/').replace(/\/+$/u, '')
  if (result === '') result = '/'
  if (/^[A-Za-z]:\//u.test(result)) result = result.toLowerCase()
  return result
}

function normalizeTitle(value) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') throw new MemoryStoreError('INVALID_TITLE', '项目名称必须是文本。')
  const title = value.trim()
  if (title === '') throw new MemoryStoreError('INVALID_TITLE', '项目名称不能为空。')
  if (title.length > 120) throw new MemoryStoreError('INVALID_TITLE', '项目名称不能超过 120 个字符。')
  return title
}

export async function apply(ctx, config = {}) {
  const cleanupOnUninstall = trackNativeUninstall(ctx, '@local/dsh-project-memory')
  const logger = ctx.logger ?? null
  const dshHome = resolveDshHome()
  const dataDir = typeof config.stateDir === 'string' && config.stateDir.trim() !== ''
    ? path.resolve(PLUGIN_DIR, config.stateDir.trim())
    : path.join(dshHome, 'project-memory')
  const stateFile = typeof config.stateFile === 'string' && config.stateFile.trim() !== ''
    ? path.resolve(PLUGIN_DIR, config.stateFile.trim())
    : path.join(dataDir, 'state.json')
  const sharedPoolRoot = typeof config.sharedPoolDir === 'string' && config.sharedPoolDir.trim() !== ''
    ? path.resolve(PLUGIN_DIR, config.sharedPoolDir.trim())
    : path.join(dataDir, 'shared-pool')
  const backupRoot = path.join(dataDir, 'independent-backups')
  const dshSessionsDir = path.join(dshHome, 'sessions')
  if(existsSync(path.join(dataDir,'.pool-restore')))throw Error('共享池恢复尚未完成，请退出 DSH 并核对 .pool-restore 中的目录')
  const paused=new Set()
  let transactions
  const pausePolicy={has(id){
    if(!transactions||paused.has(id))return true
    const w=id&&workspaceForSession(id)
    return Boolean(w&&transactions.locked(w))
  }}
  const store = new MemoryStore(stateFile)
  const engine = await loadMemoryEngine(logger, undefined, standaloneStatus(ctx))
  if (engine.source === 'bundled') {
    try {
      const memory = await import('./vendor/dsh-ai-for-memory/index.js')
      await memory.apply(ctx, { ...config, paused:pausePolicy, root: "", directoryName: '.ai-for-memory', reviewHighRiskOnly: config.reviewHighRiskOnly ?? true })
    } catch (error) {
      engine.available = false
      engine.reason = 'activation-failed'
      logger?.warn?.('project-memory: bundled engine activation failed', error)
    }
  }
  if (!engine.available) {
    logger?.warn?.(`project-memory: ${ENGINE_PACKAGE} is not available (${engine.reason}); memory scope controls will be disabled`)
  }

  function workspaceList() {
    try {
      const registry = ctx.get('workspaceRegistry')
      return registry && typeof registry.list === 'function' ? registry.list() : []
    } catch {
      return []
    }
  }

  function liveSession(sessionId) {
    try {
      const sessions = ctx.get('sessions')
      const fromSessions = sessions && typeof sessions.get === 'function' ? sessions.get(sessionId) : undefined
      if (fromSessions) return fromSessions
    } catch { /* fall through to agents */ }
    try {
      const agents = ctx.get('agents')
      const agent = agents && typeof agents.get === 'function' ? agents.get(sessionId) : undefined
      if (agent && agent.session) return agent.session
    } catch { /* no live object */ }
    return undefined
  }

  function workspaceForSession(sessionId) {
    const projects = workspaceList()
    let found = projects.find(workspace => Array.isArray(workspace.sessionIds) && workspace.sessionIds.includes(sessionId))
    if (found) return found
    // A very new session can be live before the registry's account has caught
    // up. Its recorded working directory still gives the right project.
    const session = liveSession(sessionId)
    let cwd
    try {
      const workingDirectory = ctx.get('workingDirectory')
      if (session && workingDirectory && typeof workingDirectory.get === 'function') cwd = workingDirectory.get(session)
    } catch { /* fall back to header */ }
    if (!cwd && session && session.header) cwd = session.header.cwd
    if (typeof cwd !== 'string' || cwd === '') return undefined
    const comparable = comparablePath(cwd)
    found = projects.find(workspace => comparablePath(workspace.path) === comparable)
    return found
  }

  function usesPool(workspace) {
    return projectUsesPool({ workspacePath: workspace.path, poolRoot: sharedPoolRoot })
  }

  /** Actual filesystem state is authoritative for project sharing. */
  function projectIndependent(workspace) {
    return !usesPool(workspace)
  }

  function engineScopesFor(workspace) {
    if (!engine.available) return null
    return new engine.MemoryScopes(projectMemoryRoot(workspace.path), { dshSessionsDir: path.join(dshHome, 'sessions') })
  }

  function conversationState(workspace, sessionId) {
    if (!engine.available) return accessDetails(null)
    try {
      const key = engine.sessionKey(sessionId)
      if (key === null) return accessDetails(null)
      const meta = engineScopesFor(workspace).readMeta(key)
      // The engine has three states: private, public to the whole memory
      // space, or open only to a named viewers list. Preserve that distinction
      // so the page never silently widens or clears a named grant.
      return accessDetails(meta)
    } catch (error) {
      logger?.warn?.(`project-memory: could not read engine metadata: ${error instanceof Error ? error.message : String(error)}`)
      return accessDetails(null)
    }
  }

  function scopeFor(sessionId) {
    const workspace = workspaceForSession(sessionId)
    if (!workspace) {
      return {
        sessionId,
        workspaceId: null,
        projectTitle: null,
        projectIndependent: true,
        independent: true,
        known: false,
        mode: 'unassigned',
        public: false,
        viewers: 0,
        canSelect: false,
        reason: 'unassigned',
        kind: 'unassigned',
      }
    }
    const independentProject = projectIndependent(workspace)
    const conversation = conversationState(workspace, sessionId)
    return {
      sessionId,
      workspaceId: workspace.id,
      projectTitle: workspace.title,
      locked:transactions?.locked(workspace)??true,
      projectIndependent: independentProject,
      independent: conversation.independent,
      known: conversation.known,
      mode: conversation.mode,
      public: conversation.public,
      viewers: conversation.viewers,
      canSelect: engine.available,
      reason: engine.available ? null : 'engine-unavailable',
      kind: conversation.mode === 'private' || conversation.mode === 'unknown'
        ? 'conversation-private'
        : 'conversation-open',
      projectKind: independentProject ? 'project-private' : 'project-shared',
    }
  }

  /**
   * Read the effective enabled flag of DSH's own
   * `@deepseek-ai/dsh-session-log-deepseek` row. The optional session log is
   * attached only when BOTH this native setting and our gate allow it.
   */
  function nativeSessionLogState() {
    try {
      const editor = ctx.get('configEditor')
      if (!editor || typeof editor.entries !== 'function') return { known: false, enabled: null }
      const entries = editor.entries()
      const entry = entries.find(item => item && item.options && (
        item.options.name === '@deepseek-ai/dsh-session-log-deepseek'
        || item.options.id === 'session-log-deepseek'
        || item.options.id === 'include:session-log-deepseek'
      ))
      if (!entry) return { known: false, enabled: null }
      let config = entry.options ? entry.options.config : undefined
      if (!config || typeof config !== 'object') {
        try {
          const rows = typeof editor.configuration === 'function' ? editor.configuration() : []
          const row = rows.find(item => item && item.entry && item.entry.options
            && (item.entry === entry || item.entry.options.id === entry.options.id))
          if (row) {
            if (row.override && typeof row.override === 'object' && row.override.enabled !== undefined) config = row.override
            else if (row.inherited && typeof row.inherited === 'object') config = row.inherited
          }
        } catch { /* fall back to schema default below */ }
      }
      // The shipped Config defaults `enabled` to true; a missing field on an
      // active row therefore means enabled. A totally absent config object is
      // reported as unknown instead of guessing.
      if (config && typeof config === 'object') return { known: true, enabled: config.enabled !== false }
      return { known: true, enabled: true }
    } catch (error) {
      logger?.warn?.(`project-memory: could not read native session-log setting: ${error instanceof Error ? error.message : String(error)}`)
      return { known: false, enabled: null }
    }
  }

  // The optional dsh_session_log request field is suppressed while this
  // predicate returns true. The setting never changes the model's own input.
  ctx.effect(
    () => ctx.sessionLogDeepSeek.registerExclusion(() => store.getTrainingUploadAllowed() !== true),
    'project-memory: session-log upload gate',
  )

  async function titleMapFor(sessionIds) {
    const titles = new Map()
    if (sessionIds.length === 0) return titles
    try {
      const query = ctx.get('sessionQuery')
      if (!query || typeof query.readTitleSnapshots !== 'function') return titles
      const results = await query.readTitleSnapshots(sessionIds)
      if (!Array.isArray(results)) return titles
      for (const result of results) {
        if (!result || result.status !== 'fulfilled') continue
        const title = result.value && result.value.title && result.value.title.title
        if (typeof title === 'string' && title.trim() !== '') titles.set(result.sessionId, title.trim())
      }
    } catch (error) {
      logger?.warn?.(`project-memory: could not read titles: ${error instanceof Error ? error.message : String(error)}`)
    }
    return titles
  }

  async function snapshot() {
    const workspaces = workspaceList()
    const ids = []
    for (const workspace of workspaces) {
      let headers = []
      try { headers = workspace.getSessionHeaders() } catch { headers = [] }
      for (const header of headers) {
        if (!header || typeof header.id !== 'string') continue
        if (header.origin === 'subagent' || header.origin === 'side') continue
        ids.push(header.id)
      }
    }
    const titles = await titleMapFor([...new Set(ids)])
    const projects = workspaces.map(workspace => {
      const independent = projectIndependent(workspace)
      let headers = []
      try { headers = workspace.getSessionHeaders() } catch { headers = [] }
      const sessions = []
      for (const header of headers) {
        if (!header || typeof header.id !== 'string') continue
        if (header.origin === 'subagent' || header.origin === 'side') continue
        const conversation = conversationState(workspace, header.id)
        sessions.push({
          paused:paused.has(header.id),
          id: header.id,
          title: titles.get(header.id) || null,
          createdAt: Number.isFinite(header.createdAt) ? header.createdAt : 0,
          independent: conversation.independent,
          known: conversation.known === true,
          mode: conversation.mode,
          public: conversation.public === true,
          viewers: conversation.viewers || 0,
        })
      }
      return {
        id: workspace.id,
        title: workspace.title,
        path: workspace.path,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt,
        independent,
        locked:transactions.locked(workspace),
        lastOutcome: store.projectOutcome(workspace.id),
        sessions,
      }
    })
    const nativeLog = nativeSessionLogState()
    return {
      training: {
        allowed: store.getTrainingUploadAllowed(),
        nativeEnabled: nativeLog.known ? nativeLog.enabled : null,
        nativeKnown: nativeLog.known,
      },
      engine: {
        name: ENGINE_PACKAGE,
        source: engine.source ?? null,
        available: engine.available,
        version: engine.version,
        reason: engine.reason,
      },
      projects,
    }
  }

  function requireWorkspace(workspaceId) {
    if (typeof workspaceId !== 'string' || workspaceId === '') {
      throw new MemoryStoreError('INVALID_WORKSPACE', '缺少有效的项目 id。')
    }
    const workspace = workspaceList().find(item => item.id === workspaceId)
    if (!workspace) throw new MemoryStoreError('PROJECT_NOT_FOUND', '找不到这个项目，它可能已在 DSH 中被移除。')
    return workspace
  }

  function requireEngine() {
    if (!engine.available) {
      throw new MemoryStoreError('ENGINE_UNAVAILABLE', `${ENGINE_PACKAGE} 尚未安装或版本不兼容。请先在插件管理中启用它。`)
    }
  }

  function linkToSharedPool(workspace) {
    try {
      return linkProjectToPool({
        workspacePath: workspace.path,
        poolRoot: sharedPoolRoot,
        backupRoot,
        workspaceId: workspace.id,
      })
    } catch (error) {
      if (error instanceof ProjectLinkError) throw new MemoryStoreError(error.code, error.message)
      throw new MemoryStoreError('LINK_FAILED', `无法启用项目间共享：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  function unlinkFromSharedPool(workspace) {
    try {
      return unlinkProjectFromPool({ workspacePath: workspace.path, poolRoot: sharedPoolRoot })
    } catch (error) {
      if (error instanceof ProjectLinkError) throw new MemoryStoreError(error.code, error.message)
      throw new MemoryStoreError('UNLINK_FAILED', `无法恢复项目独立记忆：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  function workspaceSessionIds(workspace) {
    const ids = new Set()
    try {
      for (const header of workspace.getSessionHeaders()) {
        if (header && typeof header.id === 'string' && header.id !== '') ids.add(header.id)
      }
    } catch { /* fall back to the recorded account */ }
    if (Array.isArray(workspace.sessionIds)) {
      for (const id of workspace.sessionIds) if (typeof id === 'string' && id !== '') ids.add(id)
    }
    return [...ids]
  }

  /**
   * Revoke every public/viewer grant held by this project's conversations in
   * the pool. Returns the revocation count for the persistent UI notice.
   */
  async function revokePoolGrants(workspace) {
    try {
      return await revokeWorkspaceGrants({
        engine,
        poolRoot: sharedPoolRoot,
        sessionsDir: dshSessionsDir,
        workspacePath: workspace.path,
        sessionIds: workspaceSessionIds(workspace),
      })
    } catch (error) {
      if (error instanceof AccessError) throw new MemoryStoreError(error.code, error.message)
      if (error instanceof MemoryStoreError) throw error
      throw new MemoryStoreError('GRANT_REVOKE_FAILED', `无法撤销共享池中的对话读取授权：${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async function leaveSharedPool(workspace) {
    // Privacy-critical order: remove grants from the pool first. If this fails,
    // the junction stays in place so the caller is not told the project is
    // independent while its old open conversations remain readable in the pool.
    const revocation = await revokePoolGrants(workspace)
    const unlink = unlinkFromSharedPool(workspace)
    return { ...unlink, ...revocation }
  }

  transactions=recovery({dataDir,store,usesPool,linkToSharedPool,leaveSharedPool,unlinkFromSharedPool,sharedPoolRoot})
  const host = {
    async maintain({workspaceId,op,id}){
      const w=requireWorkspace(workspaceId)
      if(op==='retry')await transactions.retry(w)
      if(op==='resume'&&transactions.locked(w))throw new MemoryStoreError('RECOVERY','请先完成异常恢复')
      if(op==='pause'||op==='resume'){
        if(engine.source!=='bundled'||!w.getSessionHeaders().some(h=>h.id===id))throw new MemoryStoreError('INVALID_SESSION','需要内置引擎和有效对话')
        if(op==='pause')paused.add(id)
        else paused.delete(id)
        return {}
      }
      return transactions.manage(w,op,id)
    },
    bundledPanel: () => engine.available && engine.source === 'bundled',
    snapshot,
    scopeFor,
    setTrainingUploadAllowed(allowed) {
      store.setTrainingUploadAllowed(allowed)
    },
    async createProject(input) {
      const rawPath = typeof input.path === 'string' ? input.path.trim() : ''
      if (rawPath === '') throw new MemoryStoreError('INVALID_PATH', '请输入或选择一个项目文件夹。')
      if (!path.isAbsolute(rawPath)) throw new MemoryStoreError('INVALID_PATH', '项目文件夹必须是绝对路径。')
      const title = normalizeTitle(input.title)
      if (input.independent !== undefined && typeof input.independent !== 'boolean') {
        throw new MemoryStoreError('INVALID_BOOLEAN', '开关值必须是布尔值。')
      }
      let workspace
      try {
        workspace = await ctx.workspaceRegistry.create(rawPath)
        if (title !== undefined && title !== workspace.title) await workspace.setTitle(title)
      } catch (error) {
        throw new MemoryStoreError('PROJECT_CREATE_FAILED', `无法登记项目：${error instanceof Error ? error.message : String(error)}`)
      }
      let linkResult = null
      let leaveResult = null
      let warning = null
      const independent = input.independent !== false
      try {
        if(!independent)linkResult=await transactions.change(workspace,false)
        else if(usesPool(workspace))leaveResult=await transactions.change(workspace,true)
        else store.setProjectIndependent(workspace.id,true)
      } catch (error) {
        // The workspace is already registered. Keep that successful outcome
        // rather than rejecting the whole request: a retry would only hit the
        // existing project. The page refreshes, selects it, and the user can
        // retry the memory-scope choice from the project detail.
        warning = {
          code: error && typeof error.code === 'string' ? error.code : 'LINK_FAILED',
          message: `项目已创建，但记忆范围设置失败：${error instanceof Error ? error.message : String(error)}`,
        }
      }
      return {
        workspaceId: workspace.id,
        backupPath: linkResult?.backupPath || null,
        linkStatus: linkResult?.status || leaveResult?.status || null,
        revoked: leaveResult?.revoked || 0,
        warning,
      }
    },
    async updateProject(input) {
      const workspace = requireWorkspace(input.workspaceId)
      const title = normalizeTitle(input.title)
      if (title !== undefined && title !== workspace.title) {
        try { await workspace.setTitle(title) } catch (error) {
          throw new MemoryStoreError('PROJECT_UPDATE_FAILED', `无法重命名项目：${error instanceof Error ? error.message : String(error)}`)
        }
      }
      let backupPath = null
      let linkStatus = null
      let revoked = 0
      if (typeof input.independent === 'boolean') {
        if(transactions.locked(workspace))throw new MemoryStoreError('RECOVERY','请先完成异常恢复')
        const currentlyIndependent = projectIndependent(workspace)
        if (currentlyIndependent !== input.independent) {
          const result=await transactions.change(workspace,input.independent)
          linkStatus=result.status
          backupPath=result.backupPath||null
          revoked=result.revoked||0
        } else if (input.independent === true) {
          // The engine may have created its root lazily but there is no link.
          store.setProjectIndependent(workspace.id, true)
        }
      }
      return { workspaceId: workspace.id, backupPath, linkStatus, revoked }
    },
    async setConversationIndependent(input) {
      requireEngine()
      const sessionId = typeof input.sessionId === 'string' ? input.sessionId.trim() : ''
      if (sessionId === '') throw new MemoryStoreError('INVALID_SESSION', '缺少有效的对话 id。')
      if (typeof input.independent !== 'boolean') throw new MemoryStoreError('INVALID_BOOLEAN', '开关值必须是布尔值。')
      const workspace = workspaceForSession(sessionId)
      if (!workspace) {
        throw new MemoryStoreError('NO_PROJECT', '这个对话还没有归入项目，无法选择与其他对话共享。')
      }
      try {
        const scopes = engineScopesFor(workspace)
        const key = engine.sessionKey(sessionId)
        if (key === null) throw new MemoryStoreError('INVALID_SESSION', '无法解析这个对话的记忆标识。')
        if (input.independent) {
          // Not public, and revoke any explicit viewer grants: independent
          // means no other conversation can read this one's memory.
          await scopes.setPublic(key, false)
          await scopes.setViewers(key, [])
        } else {
          await scopes.setPublic(key, true)
        }
      } catch (error) {
        if (error instanceof MemoryStoreError) throw error
        throw new MemoryStoreError('ENGINE_WRITE_FAILED', `无法更新引擎的对话共享设置：${error instanceof Error ? error.message : String(error)}`)
      }
      return scopeFor(sessionId)
    },
  }

  for(const workspace of workspaceList()){
    try{await transactions.recover(workspace)}catch(error){logger?.warn?.('project-memory recovery: '+error.message)}
  }

  const handler = createApiHandler(host)
  registerEnvironment(ctx, add => add('engine',engine.available,'engine'),async()=>{
    const sources={policy:stateFile,pool:sharedPoolRoot}
    for(const w of workspaceList())if(!usesPool(w)&&!transactions.locked(w))sources['project-'+Buffer.from(w.id).toString('hex')]=projectMemoryRoot(w.path)
    return sources
  })
  ctx.effect(
    () => ctx.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      auth: 'required',
      handler,
    }),
    'project-memory: authenticated local API',
  )

  ctx.effect(() => async () => {
    if (!cleanupOnUninstall()) return
    // A project linked to the shared pool would be left with a dangling
    // junction if the pool were simply deleted. Give each linked project a
    // real copy first; only then remove the plugin's policy, backup and pool.
    materializePoolMembers({
      workspacePaths: workspaceList().map(workspace => workspace.path),
      poolRoot: sharedPoolRoot,
    })
    await removeOwnedPath(dataDir)
    // Custom state/pool locations may live outside the default data directory.
    await removeOwnedPath(stateFile)
    await removeOwnedPath(sharedPoolRoot)
  }, 'project-memory: restore shared memories and remove plugin data on native uninstall')
}
