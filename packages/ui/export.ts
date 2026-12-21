#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const marker='version.json'
const hash=(data:Buffer)=>createHash('sha256').update(data).digest('hex')
type Manifest={name:string;version:string;files:string[];hashes?:Record<string,string>}

function target(out:string,file:string){
 if(!/^(?:styles\.css|NOTICES\.md|(?:core|vanilla)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.js)$/.test(file))throw Error('无效的导出路径 '+file)
 let dir=out
 for(const part of file.split('/')){
  dir=path.join(dir,part)
  if(fs.lstatSync(dir,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('导出路径不能包含符号链接 '+dir)
 }
 return dir
}
export function inspectExport(out:string){
 if(!fs.lstatSync(out,{throwIfNoEntry:false}))return
 const file=path.join(out,marker)
 if(fs.lstatSync(out).isSymbolicLink()||!fs.existsSync(file)||fs.lstatSync(file).isSymbolicLink())throw Error('不能覆盖已有静态目录 '+out)
 const previous=JSON.parse(fs.readFileSync(file,'utf8')) as Manifest
 if(previous.name!=='@long/ui'||!Array.isArray(previous.files))throw Error('静态目录未由 Long UI 创建 '+out)
 for(const name of previous.files){
  const dest=target(out,name)
  const expected=previous.hashes?.[name]
  if(expected&&fs.existsSync(dest)&&hash(fs.readFileSync(dest))!==expected)throw Error('导出文件已在本地修改，请先备份再移走 '+dest)
 }
 return previous
}

/** Both the installed CLI and the version-switching tool use the same file
 * inventory. Only files recorded in a previous Long UI manifest are retired. */
export function exportBundle(packageDir:string,assets:string){
 const src=path.join(packageDir,'dist')
 const out=path.resolve(assets,'long-ui')
 const {version}=JSON.parse(fs.readFileSync(path.join(packageDir,'package.json'),'utf8'))
 const previous=inspectExport(out)
 const files=new Map<string,Buffer>()
 files.set('styles.css',fs.readFileSync(path.join(src,'styles.css')))
 // Legacy 0.1.x exporters own three files. Their original CLI must be able to re-export after rollback.
 if(fs.existsSync(path.join(src,"export.js")))files.set('NOTICES.md',fs.readFileSync(path.join(packageDir,'NOTICES.md')))
 for(const folder of ['core','vanilla']){
  const mods=fs.readdirSync(path.join(src,folder),{recursive:true,withFileTypes:true})
  .filter(entry=>entry.isFile()&&entry.name.endsWith('.js'))
  .map(entry=>path.relative(src,path.join(entry.parentPath,entry.name)).split(path.sep).join('/')).sort()
  for(const file of mods)files.set(file,fs.readFileSync(path.join(src,file)))
 }
 const old=new Map<string,Buffer|null>()
 const manifest:Manifest={name:'@long/ui',version,files:[...files.keys()],hashes:Object.fromEntries([...files].map(([name,data])=>[name,hash(data)]))}
 const owned=new Set(previous?.files??[])
 const all=new Set([...owned,...files.keys()])
 for(const name of all){
  const dest=target(out,name)
  const data=fs.existsSync(dest)?fs.readFileSync(dest):null
  if(data&&!owned.has(name))throw Error('不能覆盖未登记文件 '+dest)
  old.set(dest,data)
 }
 const index=path.join(out,marker)
 old.set(index,previous?fs.readFileSync(index):null)
 try{
  for(const [name,bytes] of files){
   const dest=path.join(out,name)
   if(old.get(dest)?.equals(bytes))continue
   fs.mkdirSync(path.dirname(dest),{recursive:true})
   fs.writeFileSync(dest,bytes)
  }
  for(const name of owned)if(!files.has(name)&&old.get(path.join(out,name)))fs.unlinkSync(path.join(out,name))
  fs.writeFileSync(index,JSON.stringify(manifest,null,2)+'\n')
 }catch(error){
  for(const [dest,data] of old){
   if(data)fs.writeFileSync(dest,data)
   else if(fs.existsSync(dest))fs.unlinkSync(dest)
  }
  throw error
 }
 console.log(out,version)
}
if(import.meta.main){
 const targetDir=process.argv[2]
 if(!targetDir)throw Error('用法 long-ui-export <静态资源根目录>')
 exportBundle(fileURLToPath(new URL('../',import.meta.url)),targetDir)
}
