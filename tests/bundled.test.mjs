import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {loadMemoryEngine,standaloneStatus} from '../lib/engine.js'
import {apply,DEFAULTS} from '../vendor/dsh-ai-for-memory/index.js'

test('clean profile loads offline engine with upstream defaults',async()=>{
  const engine = await loadMemoryEngine(null,null)
  assert.equal(engine.source,'bundled')
  assert.equal(engine.version,'0.8.9')
  assert.equal(typeof apply,'function')
  assert.equal(DEFAULTS.directoryName,'.ai-for-memory')
  assert.equal(DEFAULTS.externalApiEnabled,false)
  assert.equal(DEFAULTS.mcpEnabled,false)
})
test('disabled or unresolved standalone must not start a second engine',async()=>{
  const status = standaloneStatus({get:()=>({entries:()=>[{options:{name:'dsh-ai-for-memory',disabled:true}}]})})
  assert.equal(status,'disabled')
  assert.equal((await loadMemoryEngine(null,null,status)).available,false)
  assert.equal((await loadMemoryEngine(null,null,'installed')).available,false)
})
test('standalone engine is preferred and other versions fail closed',async t=>{
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'pm-profile-'))
  t.after(()=>fs.rmSync(profile,{recursive:true,force:true}))
  const dir=path.join(profile,'node_modules','dsh-ai-for-memory')
  fs.mkdirSync(path.dirname(dir),{recursive:true})
  fs.symlinkSync(path.resolve(import.meta.dirname,'../vendor/dsh-ai-for-memory'),dir,'junction')
  assert.equal((await loadMemoryEngine(null,profile)).source,'standalone')
  fs.unlinkSync(dir)
  fs.mkdirSync(dir)
  fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({name:'dsh-ai-for-memory',version:'0.9.0',main:'index.js'}))
  fs.writeFileSync(path.join(dir,'index.js'),'')
  assert.equal((await loadMemoryEngine(null,profile)).available,false)
})
