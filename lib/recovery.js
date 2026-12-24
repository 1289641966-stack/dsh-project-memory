import {checkedCopy,digest} from './integrity.js'
import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {projectMemoryRoot} from './project-links.js'
import {MemoryStoreError} from './store.js'
const fail=msg=>{throw new MemoryStoreError('RECOVERY',msg)}
export function recovery({dataDir,store,usesPool,linkToSharedPool,leaveSharedPool,unlinkFromSharedPool,sharedPoolRoot}){
  const dir=w=>path.join(dataDir,'snapshots',createHash('sha256').update(w.id).digest('hex'))
  const journal=w=>path.join(dir(w),'pending.json')
  const root=w=>usesPool(w)?sharedPoolRoot:projectMemoryRoot(w.path)
  const exists=file=>fs.lstatSync(file,{throwIfNoEntry:false})
  const failed=new Set()
  const restoreLog=w=>path.join(dir(w),'restore.json')
  const locked=w=>failed.has(w.id)||!!exists(journal(w))||!!exists(restoreLog(w))
  function verify(w,id){
    if(!/^\d+-[a-f0-9-]{36}$/.test(id))fail('快照编号无效')
    const folder=path.join(dir(w),id)
    const meta=JSON.parse(fs.readFileSync(path.join(folder,'meta.json')))
    if(meta.project!==w.id||meta.path!==w.path||!meta.hash||digest(path.join(folder,'data'))!==meta.hash)fail('快照不完整或与当前项目不匹配')
    return meta
  }
  let busy=false
  function snapshot(w){
    const id=Date.now()+'-'+randomUUID(),folder=path.join(dir(w),id)
    const src=root(w)
    if(exists(src)?.isSymbolicLink())fail('未知目录链接，已暂停操作')
    if(path.resolve(folder).startsWith(path.resolve(src)+path.sep))fail('快照目录与项目重叠')
    fs.mkdirSync(folder,{recursive:true,mode:0o700})
    const hash=exists(src)?checkedCopy(src,path.join(folder,'data')):null
    fs.writeFileSync(path.join(folder,'meta.json'),JSON.stringify({hash,project:w.id,shared:usesPool(w),policy:store.state.projects[w.id],path:w.path}))
    return id
  }
  function commit(w,independent,result){
    const projects={...store.state.projects},at=Date.now()
    if(independent)delete projects[w.id]
    else projects[w.id]={independent:false,updatedAt:at}
    const record={action:independent?'leave':'join',status:result.status,revoked:result.revoked||0,backupPath:result.backupPath||store.projectOutcome(w.id)?.backupPath||null,at}
    store.commit({...store.state,projects,outcomes:{...store.state.outcomes,[w.id]:record}})
  }
  async function recover(w){
    failed.add(w.id)
    if(!exists(w.path))fail('项目目录暂不可用')
    if(exists(restoreLog(w))){
      const {previous,id}=JSON.parse(fs.readFileSync(restoreLog(w)))
      const meta=verify(w,id)
      if(meta.shared!==usesPool(w)||!/^\d+-[a-f0-9-]{36}$/.test(previous))fail('模式冲突，请检查恢复日志')
      const src=root(w),saved=src+'.old-'+previous
      if(!exists(src)){
        if(exists(saved))fs.renameSync(saved,src)
        else checkedCopy(path.join(dir(w),id,'data'),src,meta.hash)
      }else if(exists(saved)&&digest(src)!==meta.hash)fail('目录已有新数据，保留两个版本供人工核对')
      fs.unlinkSync(restoreLog(w))
    }
    await reconcile(w)
    failed.delete(w.id)
  }
  async function reconcile(w){
    const file=journal(w),pending=exists(file)
    const consistent=usesPool(w)===!store.projectIndependent(w.id)
    if(!pending&&consistent)return
    if(!exists(w.path))return
    if(!pending)snapshot(w)
    if(usesPool(w))await leaveSharedPool(w)
    const src=projectMemoryRoot(w.path)
    if(exists(src)?.isSymbolicLink())fail('项目链接冲突')
    if(pending){
      const {id,shared}=JSON.parse(fs.readFileSync(file))
      if(!/^\d+-[a-f0-9-]{36}$/.test(id))fail('快照编号无效')
      const copy=path.join(dir(w),id,'data')
      if(!shared&&!exists(src)){
        const meta=JSON.parse(fs.readFileSync(path.join(dir(w),id,'meta.json')))
        if(meta.hash!==null)checkedCopy(copy,src,verify(w,id).hash)
      }
    }
    commit(w,true,{status:'sharing-paused'})
    if(pending)fs.unlinkSync(file)
  }
  async function change(w,independent){
    if(busy||locked(w))fail('正在切换或等待恢复')
    busy=true
    try{
      const id=snapshot(w)
      fs.writeFileSync(journal(w),JSON.stringify({id,shared:usesPool(w),independent}),{flag:'wx',flush:true})
      let result
      try{
        // Never promote an independent tree into an empty pool during a transaction.
        if(!independent&&exists(projectMemoryRoot(w.path))&&!usesPool(w)){
          const src=projectMemoryRoot(w.path)
          if(!exists(src).isDirectory())fail('记忆路径冲突')
          if(!exists(sharedPoolRoot)||!fs.readdirSync(sharedPoolRoot).length){
            const saved=path.join(dir(w),id,'original')
            try{fs.renameSync(src,saved)}catch(error){
              if(error.code!=='EXDEV')throw error
              fs.cpSync(src,saved,{recursive:true,verbatimSymlinks:true})
              fs.rmSync(src,{recursive:true})
            }
            result={...linkToSharedPool(w),backupPath:saved,status:'backed-up-and-linked'}
          }
        }
        result??=independent?await leaveSharedPool(w):linkToSharedPool(w)
        commit(w,independent,result)
      }catch(error){
        if(!independent||!usesPool(w))await recover(w)
        else fs.unlinkSync(journal(w))
        throw error
      }
      fs.unlinkSync(journal(w))
      return result
    }finally{busy=false}
  }
  function manage(w,op,id){
    if(busy||locked(w))fail('等待切换恢复')
    if(op==='backup')snapshot(w)
    if(op==='verify')verify(w,id)
    const folder=dir(w)
    const list=exists(folder)?fs.readdirSync(folder).filter(x=>/^\d+-[a-f0-9-]{36}$/.test(x)&&exists(path.join(folder,x,'meta.json'))).sort().reverse():[]
    if(op==='restore'){
      if(!list.includes(id))fail('请选择有效备份')
      const copy=path.join(folder,id,'data')
      const meta=verify(w,id)
      if(!exists(copy)||meta.shared!==usesPool(w)||meta.project!==w.id||meta.path!==w.path)fail('备份为空或项目路径、模式不匹配')
      if(meta.shared)fail('共享池备份只允许离线恢复，以免覆盖其他项目')
      const src=root(w),tmp=src+'.restore-'+randomUUID()
      const previous=snapshot(w)
      checkedCopy(copy,tmp,meta.hash)
      fs.writeFileSync(restoreLog(w),JSON.stringify({previous,id}),{flag:'wx',flush:true})
      const saved=src+'.old-'+previous
      if(exists(src))fs.renameSync(src,saved)
      try{fs.renameSync(tmp,src)}catch(error){if(exists(saved))fs.renameSync(saved,src);throw error}
      fs.unlinkSync(restoreLog(w))
      if(exists(saved))fs.rmSync(saved,{recursive:true})
      list.unshift(previous)
    }
    let bytes=0,count=0
    const records=[],seen=new Map()
    const scan=base=>{
      for(const entry of fs.readdirSync(base,{withFileTypes:true})){
        const file=path.join(base,entry.name)
        if(entry.isDirectory()){scan(file);continue}
        if(!entry.isFile())continue
        const stat=fs.statSync(file)
        bytes+=stat.size;count++
        if(!/\.(json|md)$/.test(file)||stat.size>1000000)continue
        const raw=fs.readFileSync(file,'utf8')
        let item={}
        try{item=JSON.parse(raw)||{}}catch{}
        const text=item.content||item.text||item.summary||(file.endsWith('.md')?raw:'')
        if(typeof text!=='string'||!text.trim())continue
        const source=path.relative(root(w),file)
        const hash=createHash('sha256').update(text.trim()).digest('hex')
        records.push({source,origin:String(item.source||item.session_id||''),duplicate:seen.get(hash),old:Date.now()-stat.mtimeMs>180*86400000})
        if(!seen.has(hash))seen.set(hash,source)
      }
    }
    if(exists(root(w))?.isDirectory())scan(root(w))
    const snapshots=list.map(id=>{
      const base=path.join(folder,id)
      let meta;try{meta=JSON.parse(fs.readFileSync(path.join(base,'meta.json')))}catch{return {id,path:base,damaged:true}}
      return {id,shared:meta.shared,path:base,empty:!exists(path.join(base,'data'))}
    })
    return {bytes,count,list,records,snapshots,verified:op==='verify'}
  }
  async function retry(w){
    if(busy)fail('正在处理其他操作')
    busy=true
    try{await recover(w)}finally{busy=false}
  }
  return {change,recover,retry,manage,locked}
}
