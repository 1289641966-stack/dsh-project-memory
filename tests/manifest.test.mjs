import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('manifest, locale metadata, and icon are present and valid', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.name, '@local/dsh-project-memory')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.ok(pkg.exports['./client'])
  assert.ok(pkg.exports['./locale/*.json'])
  assert.ok(pkg.exports['./icon'])
  for (const locale of ['zh', 'en']) {
    const meta = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8')).meta
    assert.ok(meta.title && meta.description)
    assert.match(meta.description, /dsh-ai-for-memory/)
  }
  const svg = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8')
  assert.match(svg, /^<svg[^>]+width="36"[^>]+viewBox="0 0 36 36"/)
  assert.ok(fs.statSync(path.join(root, 'icon.svg')).size < 256 * 1024)
  const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /id: project-memory/)
  assert.match(patch, /@local\/dsh-project-memory/)
})

test('client dictionaries have the same keys and do not bundle private memory storage', () => {
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  function keys(locale) {
    const start = source.indexOf(`      ${locale}: {`)
    assert.ok(start > 0)
    const next = source.indexOf('\n      },', start)
    const block = source.slice(start, next)
    return [...block.matchAll(/^        ([A-Za-z0-9]+):/gm)].map(match => match[1]).sort()
  }
  const zh = keys('zh')
  const en = keys('en')
  assert.ok(zh.length > 60)
  assert.deepEqual(en, zh)
  for (const forbidden of ['/memory/add', '/memory/delete', '/memory/list', 'memoryDeleteConfirm']) {
    assert.equal(source.includes(forbidden), false, `client should not implement its own memory store (${forbidden})`)
  }
  assert.match(source, /dsh_memory|memory engine|记忆引擎/i)
})

test('every localized API error code maps to a key in both client dictionaries', () => {
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  const mapStart = source.indexOf('const ERROR_KEY_BY_CODE = {')
  assert.ok(mapStart > 0)
  const mapEnd = source.indexOf('\n    }', mapStart)
  const map = source.slice(mapStart, mapEnd)
  const pairs = [...map.matchAll(/^\s+([A-Z_]+): '([A-Za-z0-9]+)',?$/gm)]
  assert.ok(pairs.length >= 20)
  for (const locale of ['zh', 'en']) {
    const start = source.indexOf(`      ${locale}: {`)
    const end = source.indexOf('\n      },', start)
    const block = source.slice(start, end)
    for (const [, code, key] of pairs) {
      assert.ok(block.includes(`        ${key}:`), `${locale} is missing ${key} for ${code}`)
    }
  }
})
