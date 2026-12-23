/**
 * Read and revoke the memory engine's per-conversation access grants.
 *
 * dsh-ai-for-memory expresses "other conversations may read this one" with two
 * fields in a conversation's session.json: public=true opens it to everyone in
 * the memory root, while a non-empty viewers list opens it only to those
 * session ids/keys. A private conversation has public=false and viewers=[].
 */
export const ACCESS_PRIVATE = 'private'
export const ACCESS_PUBLIC = 'public'
export const ACCESS_RESTRICTED = 'restricted'
export const ACCESS_UNKNOWN = 'unknown'

export class AccessError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'AccessError'
    this.code = code
  }
}

export function accessMode(meta) {
  if (!meta || typeof meta !== 'object') return ACCESS_UNKNOWN
  if (meta.public === true) return ACCESS_PUBLIC
  const viewers = Array.isArray(meta.viewers) ? meta.viewers.filter(id => typeof id === 'string' && id !== '') : []
  return viewers.length > 0 ? ACCESS_RESTRICTED : ACCESS_PRIVATE
}

export function accessDetails(meta) {
  const mode = accessMode(meta)
  const viewers = meta && Array.isArray(meta.viewers)
    ? meta.viewers.filter(id => typeof id === 'string' && id !== '').length
    : 0
  return {
    known: mode !== ACCESS_UNKNOWN,
    mode,
    public: meta?.public === true,
    viewers,
    // Kept as a convenience for callers that only need the strictest state.
    // An unrecorded conversation is treated conservatively as not public.
    independent: mode === ACCESS_PRIVATE || mode === ACCESS_UNKNOWN,
  }
}

function comparablePath(value) {
  if (typeof value !== 'string' || value.trim() === '') return ''
  let result = value.trim().replaceAll('\\', '/').replace(/\/+$/u, '')
  if (result === '') result = '/'
  if (/^[A-Za-z]:\//u.test(result)) result = result.toLowerCase()
  return result
}

/**
 * Remove every read grant attached to the conversations of one workspace in
 * the shared pool. This must run BEFORE the project's junction is removed:
 * otherwise its old public/viewer grants would survive in the pool and other
 * projects could still read its old conversation copies.
 *
 * @param {object} input
 * @param {object} input.engine - loaded engine adapter (MemoryScopes + sessionKey)
 * @param {string} input.poolRoot
 * @param {string} input.sessionsDir - DSH sessions directory, for workspace grouping
 * @param {string} input.workspacePath
 * @param {string[]} [input.sessionIds]
 * @returns {Promise<{revoked:number, keys:string[]}>}
 */
export async function revokeWorkspaceGrants({ engine, poolRoot, sessionsDir, workspacePath, sessionIds = [] }) {
  if (!engine || engine.available !== true || typeof engine.MemoryScopes !== 'function') {
    throw new AccessError('ENGINE_UNAVAILABLE', '无法读取共享池中的对话授权：dsh-ai-for-memory 不可用。为安全起见，本次未退出共享池。')
  }
  const scopes = new engine.MemoryScopes(poolRoot, { dshSessionsDir: sessionsDir })
  const normalizedWorkspace = comparablePath(workspacePath)
  const ids = new Set(sessionIds.filter(id => typeof id === 'string' && id !== ''))
  const keys = new Set()
  for (const id of ids) {
    try {
      const key = engine.sessionKey(id)
      if (typeof key === 'string' && key !== '') keys.add(key)
    } catch { /* an invalid session id has no stored key */ }
  }

  let revoked = 0
  const changedKeys = []
  for (const row of scopes.listSessions()) {
    if (!row || typeof row.key !== 'string') continue
    const belongsToWorkspace = (row.sessionId && ids.has(row.sessionId))
      || keys.has(row.key)
      || (normalizedWorkspace !== '' && comparablePath(row.workspace) === normalizedWorkspace)
    if (!belongsToWorkspace) continue
    const meta = scopes.readMeta(row.key)
    const mode = accessMode(meta || row)
    if (mode === ACCESS_PRIVATE || mode === ACCESS_UNKNOWN) continue
    await scopes.setPublic(row.key, false)
    await scopes.setViewers(row.key, [])
    const after = scopes.readMeta(row.key) || {}
    if (after.public === true || (Array.isArray(after.viewers) && after.viewers.length > 0)) {
      throw new AccessError(
        'GRANT_REVOKE_FAILED',
        '未能确认共享池中的对话读取授权已全部撤销。为安全起见，本次未退出共享池；请关闭引擎面板中的开放设置后重试。',
      )
    }
    revoked += 1
    changedKeys.push(row.key)
  }
  return { revoked, keys: changedKeys }
}
