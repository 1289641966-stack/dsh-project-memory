import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { MemoryStore, MemoryStoreError } from '../lib/store.js'

function tempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-store-'))
  return { dir, file: path.join(dir, 'state.json') }
}

test('privacy-protective defaults and persistence', t => {
  const { dir, file } = tempFile()
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const store = new MemoryStore(file)
  assert.equal(store.getTrainingUploadAllowed(), false)
  assert.equal(store.projectIndependent('ws-a'), true)
  assert.equal(store.setProjectIndependent('ws-a', true), false)
  assert.equal(store.setProjectIndependent('ws-a', false), true)
  assert.equal(store.projectIndependent('ws-a'), false)
  assert.equal(store.setTrainingUploadAllowed(true), true)

  const reopened = new MemoryStore(file)
  assert.equal(reopened.getTrainingUploadAllowed(), true)
  assert.equal(reopened.projectIndependent('ws-a'), false)
  assert.equal(reopened.projectIndependent('ws-b'), true)

  assert.equal(reopened.setProjectIndependent('ws-a', true), true)
  assert.equal(reopened.projectIndependent('ws-a'), true)
  const joined = reopened.recordProjectOutcome('ws-a', {
    action: 'join', status: 'backed-up-and-linked', backupPath: 'C:\\backup\\ws-a', at: 123,
  })
  assert.equal(joined.backupPath, 'C:\\backup\\ws-a')
  assert.equal(reopened.projectOutcome('ws-a').action, 'join')
  // Leaving keeps the last backup path visible because leaving never restores it.
  reopened.recordProjectOutcome('ws-a', { action: 'leave', status: 'unlinked', revoked: 2, at: 456 })
  const left = reopened.projectOutcome('ws-a')
  assert.equal(left.action, 'leave')
  assert.equal(left.revoked, 2)
  assert.equal(left.backupPath, 'C:\\backup\\ws-a')
  assert.equal(new MemoryStore(file).projectOutcome('ws-a').backupPath, 'C:\\backup\\ws-a')
  assert.throws(() => reopened.setTrainingUploadAllowed('yes'), MemoryStoreError)
  assert.throws(() => reopened.setProjectIndependent('ws-a', 'yes'), MemoryStoreError)
})

test('an unreadable policy file is preserved and reset', t => {
  const { dir, file } = tempFile()
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  fs.writeFileSync(file, '{ broken', 'utf8')
  const store = new MemoryStore(file)
  assert.equal(store.getTrainingUploadAllowed(), false)
  const files = fs.readdirSync(dir)
  assert.ok(files.some(name => name.startsWith('state.json.corrupt-')))
})

test('failed rename leaves policy and outcomes unchanged and retryable', t => {
  const { dir, file } = tempFile()
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const store = new MemoryStore(file)
  fs.mkdirSync(file)
  assert.throws(() => store.setTrainingUploadAllowed(true))
  assert.throws(() => store.setProjectIndependent('a', false))
  assert.throws(() => store.recordProjectOutcome('a', { action: 'join' }))
  assert.equal(store.getTrainingUploadAllowed(), false)
  assert.equal(store.projectIndependent('a'), true)
  assert.equal(store.projectOutcome('a'), null)
  assert.deepEqual(fs.readdirSync(dir), ['state.json'])
  fs.rmdirSync(file)
  assert.equal(store.setTrainingUploadAllowed(true), true)
  assert.equal(new MemoryStore(file).getTrainingUploadAllowed(), true)
})
