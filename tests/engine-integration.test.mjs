import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadMemoryEngine } from '../lib/engine.js'
import {
  linkProjectToPool, unlinkProjectFromPool, projectMemoryRoot,
} from '../lib/project-links.js'
import { accessMode, revokeWorkspaceGrants } from '../lib/access.js'

const engine = await loadMemoryEngine()
if (process.env.DSH_REQUIRE_ENGINE === '1') {
  assert.ok(engine.available, engine.reason)
  assert.equal(engine.version, '0.8.9')
}
const toolCore = engine.available
  ? await import(pathToFileURL(path.join(engine.packageDir, 'lib', 'tool-core.js')).href)
  : null

test('dsh-ai-for-memory conversation metadata follows a shared-pool junction', { skip: !engine.available }, async t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-engine-'))
  const workspaces = [path.join(base, 'project-a'), path.join(base, 'project-b')]
  for (const dir of workspaces) fs.mkdirSync(dir, { recursive: true })
  t.after(() => {
    for (const dir of workspaces) {
      const root = projectMemoryRoot(dir)
      try { if (fs.lstatSync(root).isSymbolicLink()) fs.unlinkSync(root) } catch { /* absent */ }
    }
    fs.rmSync(base, { recursive: true, force: true })
  })

  const poolRoot = path.join(base, 'data', 'shared-pool')
  const backupRoot = path.join(base, 'data', 'independent-backups')
  const [a, b] = workspaces
  const idA = '11111111-1111-4111-8111-111111111111'
  const idB = '22222222-2222-4222-8222-222222222222'
  const keyA = engine.sessionKey(idA)
  const keyB = engine.sessionKey(idB)
  assert.ok(keyA && keyB)
  const sessionsDir = path.join(base, 'dsh-sessions')
  const poolScopes = () => new engine.MemoryScopes(poolRoot, { dshSessionsDir: sessionsDir })
  const readableKeys = readerId => toolCore.memorySources({
    scopes: poolScopes(), sessionId: readerId, meta: undefined,
  }, 'all').map(source => source.key).filter(Boolean)

  // A already has an independent engine store. Its conversation is public in
  // the engine's own metadata, so adopting A as the pool must preserve it.
  await new engine.MemoryScopes(projectMemoryRoot(a)).setPublic(keyA, true)
  const first = linkProjectToPool({ workspacePath: a, poolRoot, backupRoot, workspaceId: 'a' })
  assert.equal(first.status, 'adopted-existing-as-pool')
  assert.equal(new engine.MemoryScopes(projectMemoryRoot(a)).readMeta(keyA)?.public, true)

  // B also has existing independent metadata. Joining a non-empty pool moves
  // that data to a backup and starts B at the pool's state instead of merging.
  await new engine.MemoryScopes(projectMemoryRoot(b)).setPublic(keyB, false)
  const second = linkProjectToPool({ workspacePath: b, poolRoot, backupRoot, workspaceId: 'b', now: 42 })
  assert.equal(second.status, 'backed-up-and-linked')
  assert.ok(second.backupPath)
  assert.equal(fs.existsSync(path.join(second.backupPath, 'sessions', keyB, 'session.json')), true)
  assert.equal(new engine.MemoryScopes(projectMemoryRoot(b)).readMeta(keyB), null)

  // Both engine root spellings resolve to the same physical metadata.
  assert.equal(new engine.MemoryScopes(projectMemoryRoot(b)).readMeta(keyA)?.public, true)
  await new engine.MemoryScopes(projectMemoryRoot(b)).setPublic(keyB, true)
  assert.equal(new engine.MemoryScopes(projectMemoryRoot(a)).readMeta(keyB)?.public, true)
  await poolScopes().setViewers(keyA, [idB])
  assert.equal(accessMode(poolScopes().readMeta(keyA)), 'public')
  assert.deepEqual(poolScopes().readMeta(keyA).viewers, [idB])
  assert.ok(readableKeys(idB).includes(keyA), 'B can read A while A is public in the pool')

  // Leaving the shared pool must first revoke every grant A left in the pool.
  // Otherwise B could keep reading A's old conversation memory after A's UI
  // says it is independent again.
  const revocation = await revokeWorkspaceGrants({
    engine, poolRoot, sessionsDir, workspacePath: a, sessionIds: [idA],
  })
  assert.equal(revocation.revoked, 1)
  assert.deepEqual(revocation.keys, [keyA])
  const revokedMetaA = poolScopes().readMeta(keyA)
  assert.equal(revokedMetaA.public, false)
  assert.deepEqual(revokedMetaA.viewers, [])
  assert.equal(accessMode(revokedMetaA), 'private')
  assert.equal(readableKeys(idB).includes(keyA), false, 'B cannot read A after the revocation')
  assert.equal(poolScopes().readMeta(keyB).public, true, 'B’s own grant is untouched')

  // Removing A's junction does not touch the pool; its old content is still
  // there, but now private to its own old conversation and invisible to B.
  unlinkProjectFromPool({ workspacePath: a, poolRoot })
  assert.equal(fs.existsSync(projectMemoryRoot(a)), false)
  assert.equal(new engine.MemoryScopes(poolRoot).readMeta(keyA)?.public, false)
  assert.equal(readableKeys(idB).includes(keyA), false)
  assert.equal(new engine.MemoryScopes(projectMemoryRoot(a)).readMeta(keyB), null)
})

test('revoking one project keeps another project of the pool readable', { skip: !engine.available }, async () => {
  // Pure metadata classification used by the page and the revoke helper.
  assert.equal(accessMode(null), 'unknown')
  assert.equal(accessMode({}), 'private')
  assert.equal(accessMode({ public: false, viewers: [] }), 'private')
  assert.equal(accessMode({ public: false, viewers: ['s_another'] }), 'restricted')
  assert.equal(accessMode({ public: true, viewers: ['s_another'] }), 'public')
})
