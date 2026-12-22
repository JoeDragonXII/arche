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
 const pages=await Promise.all(doc.pages.map(async ({id,board})=>({id,board:await pack(board)})))
 return {...doc,pages,links:preview?validLinks(doc,true):doc.links}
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
export function download(title:string,type:'html'|'json'|'md'|'zip',body:string|Uint8Array<ArrayBuffer>){
 const formats={zip:'application/zip',html:'text/html',json:'application/json',md:'text/markdown'}
 const anchor=document.createElement('a')
 anchor.download=(title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,80)||'Archē')+'.'+type
 anchor.href=URL.createObjectURL(new Blob([body],{type:formats[type]+(type==='zip'?'':';charset=utf-8')}))
 anchor.click()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),30000)
}
export async function designJson(doc:Board|DesignDocument){
 const data=JSON.stringify(await prepare(doc))
 if(new Blob([data]).size>MAX_IMPORT_BYTES)throw Error('设计超过 25 MB 导入上限，请选择「当前页」分别导出')
 return data
}
export async function saveJson(doc:Board|DesignDocument){
 download(doc.title,'json',await designJson(doc))
}
