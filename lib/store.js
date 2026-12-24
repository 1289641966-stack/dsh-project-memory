/**
 * Durable policy state for the project-memory boundaries plugin.
 *
 * This plugin deliberately owns no memories. dsh-ai-for-memory is the memory
 * engine; this file stores only the two local policy choices:
 *   - whether the optional DeepSeek session-log upload is allowed;
 *   - which DSH projects have opted into the shared project memory pool.
 *
 * Conversation sharing is stored by dsh-ai-for-memory in each session.json.
 */
import fs from 'node:fs'
import path from 'node:path'

export const STATE_VERSION = 2

export class MemoryStoreError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'MemoryStoreError'
    this.code = code
  }
}

export function emptyState() {
  return {
    version: STATE_VERSION,
    trainingUploadAllowed: false,
    projects: {},
    outcomes: {},
  }
}

function normalizeState(raw) {
  const state = emptyState()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return state
  if (typeof raw.trainingUploadAllowed === 'boolean') state.trainingUploadAllowed = raw.trainingUploadAllowed
  if (raw.projects && typeof raw.projects === 'object' && !Array.isArray(raw.projects)) {
    for (const [id, value] of Object.entries(raw.projects)) {
      if (!value || typeof value !== 'object') continue
      state.projects[id] = {
        independent: value.independent !== false,
        updatedAt: Number.isFinite(value.updatedAt) ? value.updatedAt : 0,
      }
    }
  }
  if (raw.outcomes && typeof raw.outcomes === 'object' && !Array.isArray(raw.outcomes)) {
    for (const [id, value] of Object.entries(raw.outcomes)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const outcome = {
        action: value.action === 'leave' ? 'leave' : 'join',
        status: typeof value.status === 'string' ? value.status : '',
        at: Number.isFinite(value.at) ? value.at : 0,
        revoked: Number.isFinite(value.revoked) ? value.revoked : 0,
        backupPath: typeof value.backupPath === 'string' && value.backupPath !== '' ? value.backupPath : null,
      }
      state.outcomes[id] = outcome
    }
  }
  return state
}

export class MemoryStore {
  constructor(filePath) {
    if (typeof filePath !== 'string' || filePath === '') throw new TypeError('filePath is required')
    this.filePath = filePath
    this.state = emptyState()
    this.load()
  }

  load() {
    let text
    try {
      text = fs.readFileSync(this.filePath, 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') return
      throw error
    }
    try {
      this.state = normalizeState(JSON.parse(text))
    } catch {
      // Keep an unreadable policy file instead of silently destroying it.
      try { fs.renameSync(this.filePath, `${this.filePath}.corrupt-${Date.now()}`) } catch { /* next write reports */ }
      this.state = emptyState()
    }
  }

  commit(next = this.state) {
    const directory = path.dirname(this.filePath)
    fs.mkdirSync(directory, { recursive: true })
    const temporary = `${this.filePath}.${process.pid}.${Date.now()}.tmp`
    try {
      fs.writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
      fs.renameSync(temporary, this.filePath)
      this.state = next
    } finally {
      try { fs.unlinkSync(temporary) } catch { /* moved or never created */ }
    }
  }

  getTrainingUploadAllowed() {
    return this.state.trainingUploadAllowed === true
  }

  setTrainingUploadAllowed(allowed) {
    if (typeof allowed !== 'boolean') {
      throw new MemoryStoreError('INVALID_BOOLEAN', '开关值必须是布尔值。')
    }
    if (this.state.trainingUploadAllowed === allowed) return false
    this.commit({ ...this.state, trainingUploadAllowed: allowed })
    return true
  }

  /** Projects are independent by default. Only false means the shared pool. */
  projectIndependent(projectId) {
    return this.state.projects[projectId]?.independent !== false
  }

  setProjectIndependent(projectId, independent) {
    if (typeof independent !== 'boolean') {
      throw new MemoryStoreError('INVALID_BOOLEAN', '开关值必须是布尔值。')
    }
    if (this.projectIndependent(projectId) === independent) return false
    const projects = { ...this.state.projects }
    if (independent) delete projects[projectId]
    else projects[projectId] = { independent: false, updatedAt: Date.now() }
    this.commit({ ...this.state, projects })
    return true
  }

  /**
   * Remember the last store move for a project so a backup path is visible
   * after the toast is gone (and after a page reload). The earlier backup
   * path survives a later leave, because leaving never restores that backup.
   */
  recordProjectOutcome(projectId, outcome) {
    if (typeof projectId !== 'string' || projectId === '') throw new MemoryStoreError('INVALID_WORKSPACE', '缺少有效的项目 id。')
    const action = outcome && outcome.action === 'leave' ? 'leave' : 'join'
    const previous = this.state.outcomes[projectId]
    const record = {
      action,
      status: typeof outcome?.status === 'string' ? outcome.status : '',
      at: Number.isFinite(outcome?.at) ? outcome.at : Date.now(),
      revoked: Number.isFinite(outcome?.revoked) ? outcome.revoked : 0,
      backupPath: action === 'join'
        ? (typeof outcome?.backupPath === 'string' && outcome.backupPath !== '' ? outcome.backupPath : null)
        : (previous?.backupPath || null),
    }
    this.commit({ ...this.state, outcomes: { ...this.state.outcomes, [projectId]: record } })
    return { ...record }
  }

  projectOutcome(projectId) {
    const outcome = this.state.outcomes[projectId]
    if (!outcome) return null
    return {
      action: outcome.action,
      status: outcome.status,
      at: outcome.at,
      revoked: outcome.revoked,
      backupPath: outcome.backupPath || null,
    }
  }
}
