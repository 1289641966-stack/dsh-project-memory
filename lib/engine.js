// Use the active profile's standalone engine, or the shipped runtime.
// Never import a different profile's memory engine.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const ENGINE_PACKAGE = 'dsh-ai-for-memory'
const root = path.resolve(import.meta.dirname, '..')

function unavailable(reason, version = null) {
  return { available:false, reason, version, packageDir:null, MemoryScopes:null, sessionKey:null }
}

function currentProfile() {
  if (process.env.DSH_PROFILE_DIR) return path.resolve(process.env.DSH_PROFILE_DIR)
  const profiles = path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'profiles')
  if (process.env.DSH_PROFILE) return path.join(profiles, process.env.DSH_PROFILE)
  // Desktop and Web can both omit DSH_PROFILE_DIR. Only match our own install.
  try {
    const matches = fs.readdirSync(profiles).map(name => path.join(profiles,name)).filter(dir => {
      try {
        return fs.realpathSync(path.join(dir,'node_modules','@local','dsh-project-memory')) === fs.realpathSync(root)
      } catch { return false }
    })
    if (matches.length === 1) return matches[0]
  } catch { /* clean install */ }
  return null
}

export function standaloneStatus(ctx) {
  try {
    const entries = ctx.get('configEditor')?.entries?.()
    const entry = entries?.find(item => item.options?.name === ENGINE_PACKAGE ||
      ['ai-for-memory','include:ai-for-memory'].includes(item.options?.id))
    if (entry) return entry.options.disabled === true ? 'disabled' : 'installed'
  } catch { /* older hosts */ }
  try {
    if (ctx.tools?.get?.('aim_memory')) return 'installed'
  } catch { /* tools not yet registered */ }
  return 'unknown'
}

export async function loadMemoryEngine(logger = null, profile = currentProfile(), status = 'unknown') {
  if (status === 'disabled') return unavailable('standalone-disabled')
  const candidate = profile && path.join(profile, 'node_modules', ENGINE_PACKAGE)
  let installed
  if (candidate) {
    try {
      fs.lstatSync(candidate)
      installed = fs.realpathSync(candidate)
    } catch (error) {
      if (error.code !== 'ENOENT' || status === 'installed') return unavailable('standalone-unresolved')
    }
  }
  if (!installed && status === 'installed') return unavailable('standalone-unresolved')
  const source = installed ? 'standalone' : 'bundled'
  const packageDir = installed || path.join(root,'vendor',ENGINE_PACKAGE)
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(packageDir,'package.json'),'utf8'))
    if (pkg.name !== ENGINE_PACKAGE || pkg.version !== '0.8.9') return unavailable('incompatible',pkg.version)
    const {MemoryScopes,sessionKey} = await import(pathToFileURL(path.join(packageDir,'lib','scopes.js')).href)
    if (typeof MemoryScopes !== 'function' || typeof sessionKey !== 'function') return unavailable('incompatible',pkg.version)
    return {available:true,source,reason:null,version:pkg.version,packageDir,MemoryScopes,sessionKey}
  } catch (error) {
    logger?.warn?.('project-memory: could not load memory engine',error)
    return unavailable('incompatible')
  }
}
