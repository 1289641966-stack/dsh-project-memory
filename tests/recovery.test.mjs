import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {MemoryStore} from '../lib/store.js'
import {recovery} from '../lib/recovery.js'
import {projectMemoryRoot,projectUsesPool,linkProjectToPool,unlinkProjectFromPool} from '../lib/project-links.js'
test('failed join, backup, restore and restart conflict',async t=>{
 const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'pm-'))
 t.after(()=>fs.rmSync(dataDir,{recursive:true,force:true}))
 const w={id:'w',path:path.join(dataDir,'workspace')},src=projectMemoryRoot(w.path)
 fs.mkdirSync(src,{recursive:true})
 const file=path.join(src,'item.md')
 fs.writeFileSync(file,'original')
 const store=new MemoryStore(path.join(dataDir,'state.json'))
 const opts={workspacePath:w.path,poolRoot:path.join(dataDir,'pool'),backupRoot:path.join(dataDir,'backup'),workspaceId:w.id}
 const link=()=>linkProjectToPool(opts),unlink=()=>unlinkProjectFromPool(opts)
 const tr=recovery({dataDir,store,usesPool:()=>projectUsesPool(opts),linkToSharedPool:link,leaveSharedPool:unlink,unlinkFromSharedPool:unlink,sharedPoolRoot:opts.poolRoot})
 const save=store.commit.bind(store)
 store.commit=()=>{throw Error('disk')}
 await assert.rejects(tr.change(w,false))
 store.commit=save
 await tr.recover(w)
 assert.equal(fs.readFileSync(file,'utf8'),'original')
 const {list}=tr.manage(w,'backup')
 fs.writeFileSync(file,'changed')
 tr.manage(w,'restore',list[0])
 assert.equal(fs.readFileSync(file,'utf8'),'original')
 await tr.change(w,false)
 unlink()
 await tr.recover(w)
 assert.equal(store.projectIndependent(w.id),true)
 assert.equal(projectUsesPool(opts),false)
})
test('tampered copy is rejected, interrupted restore recovers old directory, unavailable path locks writes',async t=>{
 const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'recovery-'))
 t.after(()=>fs.rmSync(dataDir,{recursive:true,force:true}))
 const w={id:'workspace',path:path.join(dataDir,'work')}
 const src=projectMemoryRoot(w.path)
 const tr=recovery({dataDir,store:new MemoryStore(path.join(dataDir,'state.json')),usesPool:()=>false})
 await assert.rejects(tr.recover(w))
 assert.ok(tr.locked(w))
 fs.mkdirSync(src,{recursive:true});await tr.retry(w)
 fs.writeFileSync(path.join(src,'a'),'abc')
 const snap=tr.manage(w,'backup').snapshots[0]
 const folder=path.dirname(snap.path)
 fs.writeFileSync(path.join(folder,'restore.json'),JSON.stringify({id:snap.id,previous:snap.id}))
 fs.renameSync(src,src+'.old-'+snap.id)
 await tr.retry(w)
 fs.writeFileSync(path.join(snap.path,'data','a'),'xyz')
 assert.throws(()=>tr.manage(w,'restore',snap.id))
 assert.equal(fs.readFileSync(path.join(src,'a'),'utf8'),'abc')
})
