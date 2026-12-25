import {photoUrl} from '../previews'
import {readDesign,single,type DesignDocument,type SavedBlock} from './document'
import {readBoard,type Board} from './schema'
import {example} from './catalog'

type Draft={id:string;doc:DesignDocument|Board;updated:number}
export type Summary=Pick<Draft,'id'|'updated'>&{title:string;width:number;height:number;pages:number}
const lastKey='long.studio.last'
const changed='工程保存失败，请先导出设计文件备份'
export const MAX_IMPORT_BYTES=25*1024*1024

let dbPromise:Promise<IDBDatabase>|null=null
function database(){
 if(!dbPromise){
  dbPromise=new Promise<IDBDatabase>((resolve,reject)=>{
   const open=indexedDB.open('long-ui-studio',2)
   open.onupgradeneeded=()=>{
    if(!open.result.objectStoreNames.contains('blocks'))open.result.createObjectStore('blocks',{keyPath:'id'})
    if(!open.result.objectStoreNames.contains('drafts'))open.result.createObjectStore('drafts',{keyPath:'id'})
   }
   open.onsuccess=()=>{
    const db=open.result
    db.onversionchange=()=>{db.close();dbPromise=null}
    db.onclose=()=>{dbPromise=null}
    resolve(db)
   }
   open.onerror=()=>{dbPromise=null;reject(open.error)}
   open.onblocked=()=>{dbPromise=null;reject(Error('存储被其他标签页占用'))}
  })
 }
 return dbPromise
}
async function request<T>(operation:(store:IDBObjectStore)=>IDBRequest<T>,write=false,store='drafts'){
 const db=await database()
 return new Promise<T>((resolve,reject)=>{
  const tx=db.transaction(store,write?'readwrite':'readonly')
  const req=operation(tx.objectStore(store))
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
  tx.onerror=()=>reject(tx.error)
 })
}
export function active(id:string){
 try{localStorage.setItem(lastKey,id)}catch{/* storage may be disabled */}
}
export async function loadDraft(id:string){
 const record=await request<Draft|undefined>(s=>s.get(id))
 if(!record)throw Error('找不到这份设计')
 return {...record,doc:{...readDesign(record.doc),id}}
}
function exampleDraft(){const doc=single(example());return {id:doc.id,doc}}
export async function initialDraft(){
 try{
  const id=localStorage.getItem(lastKey)
  if(id)return await loadDraft(id)
 }catch{
  return {...exampleDraft(),updated:0,warning:'无法打开上次的设计，已另建示例，原稿未覆盖'}
 }
 return {...exampleDraft(),updated:0}
}
export function usedAssets(doc:Board){
 const ids=new Set<string>()
 for(const n of doc.layers){
  const {images,points}=n.props
  if(images?.length)for(const id of images)if(id)ids.add(id)
  if(points?.length)for(const pt of points)if(pt.image)ids.add(pt.image)
 }
 return ids
}
export function compact(doc:Board){
 const keys=Object.keys(doc.assets)
 if(!keys.length)return doc
 const used=usedAssets(doc)
 if(keys.every(id=>used.has(id)))return doc
 return {...doc,assets:Object.fromEntries(keys.filter(id=>used.has(id)).map(id=>[id,doc.assets[id]]))}
}
let pending=Promise.resolve()
let lastSaved:DesignDocument|undefined
export function saveDraft(id:string,doc:DesignDocument){
 const next=pending.then(async()=>{
  try{
   if(lastSaved===doc&&doc.id===id)return
   const cleaned={...doc,pages:doc.pages.map(p=>Object.keys(p.board.assets).length?{...p,board:compact(p.board)}:p)}
   const data:Draft={id,doc:cleaned,updated:Date.now()}
   await request(s=>s.put(data),true)
   lastSaved=doc
  }catch{throw Error(changed)}
 })
 pending=next.catch(()=>{})
 return next
}
export function deleteDraft(id:string){
 const next=pending.then(async()=>{
  await request(s=>s.delete(id),true)
  if(lastSaved?.id===id)lastSaved=undefined
 })
 pending=next.catch(()=>{})
 return next
}
export async function listDrafts():Promise<Summary[]>{
 await pending
 const db=await database()
 return new Promise<Summary[]>((resolve,reject)=>{
  const list:Summary[]=[]
  const tx=db.transaction('drafts','readonly')
  const req=tx.objectStore('drafts').openCursor()
  req.onsuccess=()=>{
   const cursor=req.result
   if(!cursor)return
   const v=cursor.value as Partial<Draft>|undefined
   if(v&&typeof v.id==='string'&&v.doc){
    const board=v.doc.schema===2?v.doc.pages?.find?.(p=>p?.id===(v.doc as DesignDocument).activePageId)?.board:v.doc
    const pages=v.doc.schema===2?(v.doc.pages?.length||1):1
    if(board)list.push({id:v.id,updated:Number(v.updated)||0,title:String(v.doc.title||''),width:board.width,height:board.height,pages})
   }
   cursor.continue()
  }
  tx.oncomplete=()=>resolve(list.sort((a,b)=>b.updated-a.updated))
  tx.onabort=()=>reject(tx.error)
  tx.onerror=()=>reject(tx.error)
 })
}

export function readImage(blob:Blob){
 if(!['image/webp','image/png','image/jpeg'].includes(blob.type)||blob.size>10*1024*1024)throw Error('请使用 10 MB 以内的 PNG、JPEG 或 WebP 图片')
 return new Promise<string>((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=async()=>{
   const value=String(reader.result)
   try{
    const img=new Image()
    img.src=value
    await img.decode()
    if(img.naturalWidth*img.naturalHeight>48000000)throw Error()
    resolve(value)
   }catch{reject(Error('图片不可用，或分辨率超过 4800 万像素'))}
  }
  reader.onerror=()=>reject(Error('无法读取这个图片文件'))
  reader.readAsDataURL(blob)
 })
}
const assetCache=new Map<string,Promise<string>>()
function loadBuiltinAsset(id:string){
 const cached=assetCache.get(id)
 if(cached)return cached
 const task=(async()=>{
  const src=photoUrl(id)
  if(src.startsWith('data:'))return src
  const res=await fetch(src)
  if(!res.ok)throw Error('缺少图片 '+id)
  return readImage(await res.blob())
 })().catch(err=>{
  assetCache.delete(id)
  throw err
 })
 assetCache.set(id,task)
 return task
}
export async function portable(doc:Board){
 const used=usedAssets(doc)
 const existing=Object.keys(doc.assets)
 if(!used.size&&!existing.length)return doc
 const missing=[...used].filter(id=>!doc.assets[id])
 const needsCompact=existing.some(id=>!used.has(id))
 if(!missing.length&&!needsCompact)return doc
 const assets=needsCompact
  ?Object.fromEntries(existing.filter(id=>used.has(id)).map(id=>[id,doc.assets[id]]))
  :{...doc.assets}
 if(missing.length){
  await Promise.all(missing.map(async id=>{assets[id]=await loadBuiltinAsset(id)}))
  return readBoard({...doc,assets})
 }
 return {...doc,assets}
}
export async function importDesign(file:File){
 if(file.size>MAX_IMPORT_BYTES)throw Error('设计文件超过 25 MB 上限')
 let raw:unknown
 try{raw=JSON.parse(await file.text())}catch{throw Error('请打开 Archē 导出的 JSON 设计文件')}
 return validateProject(raw)
}
export async function validateProject(raw:unknown){
 const doc=readDesign(raw)
 await Promise.all([...new Set(doc.pages.flatMap(p=>Object.values(p.board.assets)))].map(async src=>{
  const img=new Image()
  img.src=src
  try{await img.decode()}catch{throw Error('导入的设计含有无法读取的图片')}
 }))
 return doc
}

export const listBlocks=()=>request<SavedBlock[]>(s=>s.getAll(),false,'blocks')
export const putBlock=(block:SavedBlock)=>request(s=>s.put(block),true,'blocks')
export const removeBlock=(id:string)=>request(s=>s.delete(id),true,'blocks')
