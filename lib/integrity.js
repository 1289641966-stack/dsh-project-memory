import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
export function digest(root){
  const hash=createHash('sha256'),buffer=Buffer.alloc(65536)
  function walk(file){
    const stat=fs.lstatSync(file)
    hash.update(JSON.stringify([path.relative(root,file).split(path.sep),stat.isFile()?stat.size:-1]))
    if(stat.isDirectory()){
      for(const name of fs.readdirSync(file).sort())walk(path.join(file,name))
    }else if(stat.isFile()){
      const fd=fs.openSync(file,'r')
      try{let n;while((n=fs.readSync(fd,buffer))>0)hash.update(buffer.subarray(0,n))}finally{fs.closeSync(fd)}
    }else throw Error('快照不支持链接或特殊文件')
  }
  walk(root)
  return hash.digest('hex')
}
export function checkedCopy(src,dst,expected=digest(src)){
  const tmp=dst+'.partial-'+randomUUID()
  try{
    fs.cpSync(src,tmp,{recursive:true,verbatimSymlinks:true,errorOnExist:true,force:false})
    if(digest(tmp)!==expected||digest(src)!==expected)throw Error('备份校验失败或源文件发生变化')
    fs.renameSync(tmp,dst)
    return expected
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
}
