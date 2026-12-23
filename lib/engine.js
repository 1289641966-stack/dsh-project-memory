/**
 * Adaptor to the installed dsh-ai-for-memory engine.
 *
 * The engine owns all memory files, tools, extraction, retrieval and UI.
 * Its public package exports do not expose the session-sharing helpers our
 * policy page needs, so this pinned adaptor loads the same internal module
 * the pinned engine's own host uses. When that module is absent or has a
 * different shape, the page reports the engine as unavailable rather than
 * touching memory files directly.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

export const ENGINE_PACKAGE = 'dsh-ai-for-memory'

function unavailable(reason, version = null) {
  return { available: false, reason, version, packageDir: null, MemoryScopes: null, sessionKey: null }
}

export async function loadMemoryEngine(logger = null) {
  // The DSH Host does not necessarily receive DSH_PROFILE_DIR in its own
  // process.env (the shell tool gets it from the Host). The profile directory
  // is therefore discovered from DSH_HOME as well as from the environment.
  // Without this fallback the Host incorrectly reports "engine not installed"
  // even though dsh-ai-for-memory is active in the running profile.
  const profileDirs = []
  const add = (value) => {
    if (typeof value !== 'string' || value.trim() === '') return
    const resolved = path.resolve(value.trim())
    if (!profileDirs.some(existing => existing.toLowerCase() === resolved.toLowerCase())) profileDirs.push(resolved)
  }
  add(process.env.DSH_PROFILE_DIR)
  const dshHome = process.env.DSH_HOME && process.env.DSH_HOME.trim() !== ''
    ? path.resolve(process.env.DSH_HOME.trim())
    : path.join(os.homedir(), '.dsh')
  const profilesRoot = path.join(dshHome, 'profiles')
  try {
    const names = fs.readdirSync(profilesRoot, { withFileTypes: true })
      .filter(entry => entry.isDirectory())
      .map(entry => entry.name)
    if (process.env.DSH_PROFILE && names.includes(process.env.DSH_PROFILE)) {
      add(path.join(profilesRoot, process.env.DSH_PROFILE))
    }
    if (names.includes('desktop')) add(path.join(profilesRoot, 'desktop'))
    for (const name of names.sort()) add(path.join(profilesRoot, name))
  } catch { /* no profiles directory: only explicit environment paths remain */ }

  if (profileDirs.length === 0) return unavailable('no-profile')

  let notInstalled = true
  let lastError = null
  for (const profileDir of profileDirs) {
    let entry
    try {
      const requireFromProfile = createRequire(path.join(profileDir, 'package.json'))
      entry = requireFromProfile.resolve(ENGINE_PACKAGE)
    } catch {
      continue
    }
    notInstalled = false
    let packageDir
    try { packageDir = path.dirname(fs.realpathSync.native(entry)) } catch { packageDir = path.dirname(entry) }
    let version = null
    try {
      version = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8')).version || null
    } catch { /* version stays unknown */ }
    try {
      const scopesFile = path.join(packageDir, 'lib', 'scopes.js')
      if (!fs.existsSync(scopesFile)) {
        lastError = 'scope module missing'
        continue
      }
      const module = await import(pathToFileURL(scopesFile).href)
      if (typeof module.MemoryScopes !== 'function' || typeof module.sessionKey !== 'function') {
        lastError = 'scope module has an unexpected shape'
        continue
      }
      return {
        available: true,
        reason: null,
        version,
        packageDir,
        MemoryScopes: module.MemoryScopes,
        sessionKey: module.sessionKey,
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error)
      logger?.warn?.(`project-memory: could not load ${ENGINE_PACKAGE} from ${packageDir}: ${lastError}`)
    }
  }
  if (notInstalled) return unavailable('not-installed')
  return unavailable(lastError ? `incompatible: ${lastError}` : 'incompatible')
}
