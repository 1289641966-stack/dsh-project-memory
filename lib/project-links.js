/**
 * Project-level sharing handled without copying memories.
 *
 * dsh-ai-for-memory keeps one memory root per DSH workspace:
 *   <workspace>/.ai-for-memory
 * An independent project keeps that real directory. A project set to the
 * shared pool gets a directory junction at the same path pointing at this
 * plugin's pool directory, so the memory engine needs no changes and both
 * kinds of projects still use its normal APIs.
 */
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export const MEMORY_DIRECTORY = '.ai-for-memory'

export class ProjectLinkError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'ProjectLinkError'
    this.code = code
  }
}

export function projectMemoryRoot(workspacePath) {
  return path.join(workspacePath, MEMORY_DIRECTORY)
}

function pathInfo(target) {
  try {
    const stat = fs.lstatSync(target)
    return {
      exists: true,
      symbolicLink: stat.isSymbolicLink(),
      directory: stat.isDirectory(),
      file: stat.isFile(),
    }
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return { exists: false, symbolicLink: false, directory: false, file: false }
    }
    throw error
  }
}

function safeRealpath(target) {
  try { return fs.realpathSync.native(target) } catch { return undefined }
}

function samePath(left, right) {
  if (!left || !right) return false
  const a = path.resolve(left)
  const b = path.resolve(right)
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}

/** True when the tree contains no regular files or symbolic links. */
export function effectivelyEmpty(directory) {
  let entries
  try { entries = fs.readdirSync(directory, { withFileTypes: true }) } catch { return true }
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!effectivelyEmpty(path.join(directory, entry.name))) return false
    } else {
      return false
    }
  }
  return true
}

function movePath(source, destination) {
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  try {
    fs.renameSync(source, destination)
  } catch (error) {
    if (!error || error.code !== 'EXDEV') throw error
    // Different volume: copy first, verify the copy exists, and only then
    // remove the original. The copy never overwrites an existing backup.
    fs.cpSync(source, destination, { recursive: true, force: false, errorOnExist: true })
    if (!fs.existsSync(destination)) {
      throw new ProjectLinkError('COPY_FAILED', '无法复制原有独立记忆，未切换共享模式。')
    }
    fs.rmSync(source, { recursive: true, force: true })
  }
}

/**
 * Make a workspace's memory root point at the shared pool.
 * Existing independent memories are never merged or deleted silently:
 *  - an empty root is removed and linked;
 *  - the first real data found becomes the pool itself;
 *  - later real data is moved to a backup before the junction is created.
 */
export function linkProjectToPool({ workspacePath, poolRoot, backupRoot, workspaceId, now = Date.now() }) {
  const root = projectMemoryRoot(workspacePath)
  fs.mkdirSync(path.dirname(poolRoot), { recursive: true })
  const poolBefore = pathInfo(poolRoot)
  if (poolBefore.exists && (!poolBefore.directory || poolBefore.symbolicLink)) {
    throw new ProjectLinkError('POOL_UNAVAILABLE', '共享记忆池路径被其他文件占用，无法启用项目间共享。')
  }

  const rootInfo = pathInfo(root)
  if (rootInfo.exists && rootInfo.symbolicLink) {
    const actual = safeRealpath(root)
    // Include the pool directory when it does not exist yet in the comparison.
    const wanted = safeRealpath(poolRoot) || path.resolve(poolRoot)
    if (samePath(actual, wanted)) return { changed: false, status: 'already-linked' }
    throw new ProjectLinkError('LINK_CONFLICT', '这个项目的记忆目录已是指向其他位置的链接，未改动它。请先手动检查。')
  }
  if (rootInfo.exists && !rootInfo.directory) {
    throw new ProjectLinkError('LINK_CONFLICT', '这个项目的记忆路径不是文件夹，未改动它。请先手动检查。')
  }

  if (rootInfo.exists) {
    if (effectivelyEmpty(root)) {
      fs.rmSync(root, { recursive: true, force: true })
      fs.mkdirSync(poolRoot, { recursive: true })
      fs.symlinkSync(poolRoot, root, 'junction')
      return { changed: true, status: 'removed-empty-and-linked' }
    }
    const poolHasData = poolBefore.exists && !effectivelyEmpty(poolRoot)
    if (!poolHasData) {
      // Adopt the existing tree as the pool. No data is copied or discarded.
      if (poolBefore.exists) fs.rmdirSync(poolRoot)
      movePath(root, poolRoot)
      fs.symlinkSync(poolRoot, root, 'junction')
      return { changed: true, status: 'adopted-existing-as-pool' }
    }
    // Another project already uses the pool. Keep this project's old
    // independent memory intact as a timestamped backup, never merge it.
    const safeId = String(workspaceId).replace(/[^A-Za-z0-9._-]/gu, '_')
    const backupPath = path.join(backupRoot, `${safeId}-${now}`)
    movePath(root, backupPath)
    fs.symlinkSync(poolRoot, root, 'junction')
    return { changed: true, status: 'backed-up-and-linked', backupPath }
  }

  fs.mkdirSync(poolRoot, { recursive: true })
  fs.symlinkSync(poolRoot, root, 'junction')
  return { changed: true, status: 'linked' }
}

/**
 * Stop using the shared pool. A junction is removed without touching the
 * pool's contents. A real directory is left exactly as it is.
 */
export function unlinkProjectFromPool({ workspacePath, poolRoot }) {
  const root = projectMemoryRoot(workspacePath)
  const info = pathInfo(root)
  if (!info.exists) return { changed: false, status: 'absent' }
  if (!info.symbolicLink) return { changed: false, status: 'already-independent' }
  const actual = safeRealpath(root)
  const wanted = safeRealpath(poolRoot) || path.resolve(poolRoot)
  if (!samePath(actual, wanted)) {
    throw new ProjectLinkError('LINK_CONFLICT', '这个项目的记忆目录是其他位置的链接，未改动它。请先手动检查。')
  }
  // fs.unlinkSync removes the junction entry itself; it never follows it.
  fs.unlinkSync(root)
  return { changed: true, status: 'unlinked' }
}

/**
 * Native uninstall leaves no plugin directory behind. Before the shared pool
 * is deleted, every project still linked to it gets its own real memory
 * directory containing a full copy of the pool. Memory contents are therefore
 * preserved for dsh-ai-for-memory, and no junction points into the removed
 * plugin data directory. Throws if any copy cannot be materialized safely,
 * leaving the pool for a retry rather than claiming a clean uninstall.
 */
export function materializePoolMembers({ workspacePaths, poolRoot }) {
  const restored = []
  const seen = new Set()
  for (const workspacePath of workspacePaths) {
    if (typeof workspacePath !== 'string' || workspacePath.trim() === '') continue
    const normalized = path.resolve(workspacePath)
    const key = process.platform === 'win32' ? normalized.toLowerCase() : normalized
    if (seen.has(key)) continue
    seen.add(key)
    if (!projectUsesPool({ workspacePath: normalized, poolRoot })) continue
    const root = projectMemoryRoot(normalized)
    const temporary = path.join(path.dirname(root), `.ai-for-memory.pm-restore-${process.pid}-${randomUUID()}`)
    try {
      if (pathInfo(poolRoot).exists) {
        fs.cpSync(poolRoot, temporary, { recursive: true, errorOnExist: true, force: false })
      } else {
        fs.mkdirSync(temporary, { recursive: false })
      }
      // Remove only the junction entry, then put the real copy in its place.
      fs.unlinkSync(root)
      try {
        fs.renameSync(temporary, root)
      } catch (error) {
        try { if (!fs.existsSync(root) && pathInfo(poolRoot).exists) fs.symlinkSync(poolRoot, root, 'junction') } catch { /* original error is more useful */ }
        throw error
      }
      restored.push(root)
    } catch (error) {
      try { fs.rmSync(temporary, { recursive: true, force: true }) } catch { /* best effort */ }
      throw new ProjectLinkError('RESTORE_FAILED', `卸载前无法把共享记忆复制回项目：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return restored
}

export function projectUsesPool({ workspacePath, poolRoot }) {
  const root = projectMemoryRoot(workspacePath)
  const info = pathInfo(root)
  if (!info.exists || !info.symbolicLink) return false
  const actual = safeRealpath(root)
  const wanted = safeRealpath(poolRoot) || path.resolve(poolRoot)
  return samePath(actual, wanted)
}
