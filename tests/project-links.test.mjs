import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  effectivelyEmpty, linkProjectToPool, unlinkProjectFromPool, projectUsesPool,
  projectMemoryRoot, ProjectLinkError, materializePoolMembers,
} from '../lib/project-links.js'

function fixture(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-links-'))
  t.after(() => {
    // Remove junctions first so recursive removal never has to consider them.
    for (const project of ['a', 'b', 'c']) {
      const root = path.join(base, project, '.ai-for-memory')
      try { if (fs.lstatSync(root).isSymbolicLink()) fs.unlinkSync(root) } catch { /* absent */ }
    }
    fs.rmSync(base, { recursive: true, force: true })
  })
  return {
    base,
    poolRoot: path.join(base, 'data', 'shared-pool'),
    backupRoot: path.join(base, 'data', 'independent-backups'),
    project(name) { const dir = path.join(base, name); fs.mkdirSync(dir, { recursive: true }); return dir },
  }
}

test('a new project gets a junction to the pool and unlinking keeps pool data', t => {
  const f = fixture(t)
  const a = f.project('a')
  const result = linkProjectToPool({ workspacePath: a, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'a' })
  assert.equal(result.status, 'linked')
  assert.equal(projectUsesPool({ workspacePath: a, poolRoot: f.poolRoot }), true)
  fs.writeFileSync(path.join(projectMemoryRoot(a), 'shared.md'), 'shared knowledge')
  assert.equal(fs.readFileSync(path.join(f.poolRoot, 'shared.md'), 'utf8'), 'shared knowledge')

  const unlink = unlinkProjectFromPool({ workspacePath: a, poolRoot: f.poolRoot })
  assert.equal(unlink.changed, true)
  assert.equal(projectUsesPool({ workspacePath: a, poolRoot: f.poolRoot }), false)
  assert.equal(fs.readFileSync(path.join(f.poolRoot, 'shared.md'), 'utf8'), 'shared knowledge')
  assert.equal(fs.existsSync(projectMemoryRoot(a)), false)
})

test('the first existing independent store is adopted as the pool, not copied or lost', t => {
  const f = fixture(t)
  const a = f.project('a')
  fs.mkdirSync(path.join(projectMemoryRoot(a), 'sessions'), { recursive: true })
  fs.writeFileSync(path.join(projectMemoryRoot(a), 'sessions', 'note.md'), 'precious independent memory')
  const result = linkProjectToPool({ workspacePath: a, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'a' })
  assert.equal(result.status, 'adopted-existing-as-pool')
  assert.equal(projectUsesPool({ workspacePath: a, poolRoot: f.poolRoot }), true)
  assert.equal(fs.readFileSync(path.join(projectMemoryRoot(a), 'sessions', 'note.md'), 'utf8'), 'precious independent memory')
  assert.equal(fs.readFileSync(path.join(f.poolRoot, 'sessions', 'note.md'), 'utf8'), 'precious independent memory')
})

test('an empty independent root is replaced, while later existing memories are backed up not merged', t => {
  const f = fixture(t)
  const a = f.project('a')
  const b = f.project('b')
  fs.mkdirSync(path.join(projectMemoryRoot(b), 'sessions'), { recursive: true })
  linkProjectToPool({ workspacePath: a, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'a' })
  fs.writeFileSync(path.join(f.poolRoot, 'pool-note.md'), 'pool')

  assert.equal(effectivelyEmpty(path.join(projectMemoryRoot(b), 'sessions')), true)
  const second = linkProjectToPool({ workspacePath: b, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'b', now: 123 })
  assert.equal(second.status, 'removed-empty-and-linked')
  assert.equal(second.backupPath, undefined)
  assert.equal(fs.readFileSync(path.join(projectMemoryRoot(b), 'pool-note.md'), 'utf8'), 'pool')

  const c = f.project('c')
  const cRoot = projectMemoryRoot(c)
  fs.mkdirSync(cRoot, { recursive: true })
  fs.writeFileSync(path.join(cRoot, 'old-independent.md'), 'keep me')
  const third = linkProjectToPool({ workspacePath: c, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'c', now: 456 })
  assert.equal(third.status, 'backed-up-and-linked')
  assert.ok(third.backupPath.endsWith('c-456'))
  assert.equal(fs.readFileSync(path.join(third.backupPath, 'old-independent.md'), 'utf8'), 'keep me')
  assert.equal(fs.existsSync(path.join(f.poolRoot, 'old-independent.md')), false)
  assert.equal(fs.existsSync(path.join(projectMemoryRoot(c), 'old-independent.md')), false)
  assert.equal(fs.existsSync(path.join(projectMemoryRoot(c), 'pool-note.md')), true)
})

test('a symlink to some other directory is refused', t => {
  const f = fixture(t)
  const c = f.project('c')
  fs.mkdirSync(f.poolRoot, { recursive: true })
  fs.mkdirSync(path.join(c, 'elsewhere'), { recursive: true })
  fs.symlinkSync(path.join(c, 'elsewhere'), projectMemoryRoot(c), 'junction')
  assert.throws(
    () => linkProjectToPool({ workspacePath: c, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'c' }),
    error => error instanceof ProjectLinkError && error.code === 'LINK_CONFLICT',
  )
})

test('native uninstall materializes the pool into each project before the pool disappears', t => {
  const f = fixture(t)
  const a = f.project('a')
  const b = f.project('b')
  linkProjectToPool({ workspacePath: a, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'a' })
  linkProjectToPool({ workspacePath: b, poolRoot: f.poolRoot, backupRoot: f.backupRoot, workspaceId: 'b' })
  fs.mkdirSync(path.join(f.poolRoot, 'sessions'), { recursive: true })
  fs.writeFileSync(path.join(f.poolRoot, 'sessions', 'shared.md'), 'shared knowledge')

  const restored = materializePoolMembers({ workspacePaths: [a, b, a], poolRoot: f.poolRoot })
  assert.equal(restored.length, 2)
  for (const project of [a, b]) {
    const root = projectMemoryRoot(project)
    assert.equal(fs.lstatSync(root).isSymbolicLink(), false, 'memory root is now a real directory')
    assert.equal(projectUsesPool({ workspacePath: project, poolRoot: f.poolRoot }), false)
  }
  // The plugin-owned pool can now be deleted without breaking either project.
  fs.rmSync(f.poolRoot, { recursive: true, force: true })
  assert.equal(fs.readFileSync(path.join(projectMemoryRoot(a), 'sessions', 'shared.md'), 'utf8'), 'shared knowledge')
  assert.equal(fs.readFileSync(path.join(projectMemoryRoot(b), 'sessions', 'shared.md'), 'utf8'), 'shared knowledge')
})
