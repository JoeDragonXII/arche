import type {Board} from './schema'
import {portable} from './storage'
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

export async function html(doc:Board){
 const [template,design]=await Promise.all([loadTemplate(),portable({...doc,layers:visible(doc)})])
 const data=JSON.stringify(design)
  .replaceAll('<','\\u003c')
  .replaceAll('>','\\u003e')
  .replaceAll('&','\\u0026')
  .replaceAll('\u2028','\\u2028')
  .replaceAll('\u2029','\\u2029')
 return template.replace('@@LONG_UI_DOC@@',()=>data)
}
export function download(title:string,type:'html'|'json'|'md',body:string){
 const formats={html:'text/html',json:'application/json',md:'text/markdown'}
 const anchor=document.createElement('a')
 anchor.download=(title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').trim().slice(0,80)||'Long UI')+'.'+type
 anchor.href=URL.createObjectURL(new Blob([body],{type:formats[type]+';charset=utf-8'}))
 anchor.click()
 setTimeout(()=>URL.revokeObjectURL(anchor.href),30000)
}
export async function saveJson(doc:Board){
 download(doc.title,'json',JSON.stringify(await portable(doc),null,2))
}
