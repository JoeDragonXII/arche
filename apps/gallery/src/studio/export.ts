import {validLinks} from './interactions'
import type {Board} from './schema'
import type {DesignDocument} from './document'
import {MAX_IMPORT_BYTES,portable} from './storage'
import {visible} from './description'

let templateCache:Promise<string>|null=null
function loadTemplate(){
 if(!templateCache){
  templateCache=import('../../../../output/studio/viewer.txt?raw').then(m=>m.default).catch(err=>{
   templateCache=null
   throw err
  })
 }
 return templateCache
}

async function prepare(doc:Board|DesignDocument,preview=false){
 const pack=(board:Board)=>portable(preview?{...board,layers:visible(board)}:board)
 if(doc.schema===1)return pack(doc)
 let changed=false
 const pages=await Promise.all(doc.pages.map(async p=>{
  const board=await pack(p.board)
  if(board===p.board)return p
  changed=true
  return {id:p.id,board}
 }))
 const links=preview?validLinks(doc,true):doc.links
 if(!changed&&links===doc.links)return doc
 return {...doc,pages,links}
}
export async function html(doc:Board|DesignDocument){
 const [template,design]=await Promise.all([loadTemplate(),prepare(doc,true)])
 const data=JSON.stringify(design)
  .replaceAll('<','\\u003c')
  .replaceAll('>','\\u003e')
  .replaceAll('&','\\u0026')
  .replaceAll('\u2028','\\u2028')
  .replaceAll('\u2029','\\u2029')
 return template.replace('@@LONG_UI_DOC@@',()=>data)
}
export function download(title:string,type:'html'|'json'|'md'|'zip',body:string|Uint8Array<ArrayBuffer>|Blob){
 const formats={zip:'application/zip',html:'text/html',json:'application/json',md:'text/markdown'}
 const anchor=document.createElement('a')
 anchor.download=(title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,80)||'Archē')+'.'+type
 const blob=body instanceof Blob?body:new Blob([body],{type:formats[type]+(type==='zip'?'':';charset=utf-8')})
 anchor.href=URL.createObjectURL(blob)
 anchor.click()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),10000)
}
function serializeParts(doc:Board|DesignDocument):string[]{
 if(doc.schema===1)return [JSON.stringify(doc)]
 const parts:string[]=[
  '{"schema":2,"id":',JSON.stringify(doc.id),
  ',"title":',JSON.stringify(doc.title),
  ',"brief":',JSON.stringify(doc.brief),
  ',"pages":['
 ]
 for(let i=0;i<doc.pages.length;i++){
  const p=doc.pages[i]
  if(i>0)parts.push(',')
  parts.push('{"id":',JSON.stringify(p.id),',"board":',JSON.stringify(p.board),'}')
 }
 parts.push(']')
 if(doc.links!==undefined)parts.push(',"links":',JSON.stringify(doc.links))
 parts.push(',"activePageId":',JSON.stringify(doc.activePageId),'}')
 return parts
}
function jsonBlob(parts:string[]){
 const blob=new Blob(parts,{type:'application/json;charset=utf-8'})
 if(blob.size>MAX_IMPORT_BYTES)throw Error('设计超过 25 MB 导入上限，请选择「当前页」分别导出')
 return blob
}
export async function designJson(doc:Board|DesignDocument){
 const parts=serializeParts(await prepare(doc))
 jsonBlob(parts)
 return parts.join('')
}
export async function saveJson(doc:Board|DesignDocument){
 const parts=serializeParts(await prepare(doc))
 download(doc.title,'json',jsonBlob(parts))
}
