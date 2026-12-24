import {useState} from 'react'
import {Trash2} from 'lucide-react'
import type {Editor} from './editor'
import {type DesignDocument,readDesign} from './document'
import {Thumbnail} from './pages'
import {MAX_IMPORT_BYTES} from './storage'

type Entry={id:number;name:string;time:number;auto:boolean;project:string;file:Blob}
function historyStore<T>(write:boolean,run:(s:IDBObjectStore,done:(result:T)=>void)=>void){
 return new Promise<T>((resolve,reject)=>{
  const open=indexedDB.open('arche-history',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('copies',{keyPath:'id',autoIncrement:true}).createIndex('project','project')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   const tx=db.transaction('copies',write?'readwrite':'readonly')
   let value:T
   tx.oncomplete=()=>resolve(value)
   tx.onabort=()=>reject(tx.error??Error('快照存储失败'))
   db.close()
   try{run(tx.objectStore('copies'),result=>{value=result})}catch(error){tx.abort();reject(error)}
  }
 })
}
function entries(store:IDBObjectStore,project:string,cb:(items:Entry[])=>void){
 const req=store.index('project').getAll(project)
 req.onsuccess=()=>cb(req.result.reverse())
}
export function dropHistory(project:string){
 return historyStore<void>(true,s=>entries(s,project,rows=>rows.forEach(row=>s.delete(row.id))))
}
export async function saveSnapshot(doc:DesignDocument,name:string,auto=false){
 const file=new Blob([JSON.stringify(doc)],{type:'application/json'})
 if(file.size>MAX_IMPORT_BYTES)throw Error('项目超过 25 MB，无法创建可恢复的快照')
 const project=doc.id
 await historyStore<void>(true,s=>entries(s,project,rows=>{
  s.add({project,file,name,auto,time:Date.now()})
  for(const row of rows.filter(r=>r.auto===auto).slice(auto?1:4))s.delete(row.id)
 }))
}
export function Snapshots({ed}:{ed:Editor}){
 const [rows,setRows]=useState<Entry[]>([])
 const [name,setName]=useState('')
 const [preview,setPreview]=useState<{entry:Entry;doc:DesignDocument}>()
 const [index,setIndex]=useState(0)
 const [busy,wait]=useState(false)
 async function run(fn:()=>Promise<unknown>){
  wait(true)
  try{await fn()}catch(e){ed.issue(e)}finally{wait(false)}
 }
 async function refresh(){
  setRows(await historyStore<Entry[]>(false,(s,done)=>entries(s,ed.design.id,done)))
 }
 return <details className="sw-history" onToggle={e=>{if(e.currentTarget.open)void run(refresh)}}>
  <summary>历史快照</summary>
  <div>
   <input maxLength={64} aria-label="快照名称" placeholder="快照名称" value={name} onChange={e=>setName(e.target.value)}/>
   <button disabled={busy} onClick={()=>run(async()=>{
    await saveSnapshot(ed.design,name.trim()||ed.design.title||'未命名')
    setName('');setPreview(undefined);await refresh()
   })}>保存快照</button>
  </div>
  <small>本机保留最近 5 份手动快照和 2 份导出快照</small>
  {rows.map(row=><div key={row.id}>
   <button disabled={busy} onClick={()=>run(async()=>{
    const doc=readDesign(JSON.parse(await row.file.text()))
    setIndex(Math.max(0,doc.pages.findIndex(p=>p.id===doc.activePageId)))
    setPreview({entry:row,doc})
   })}><span>{row.auto?'导出 · ':''}{row.name}</span></button>
   <time>{new Date(row.time).toLocaleString('zh-CN')}</time>
   <button disabled={busy} aria-label={'删除快照 '+row.name} onClick={()=>run(async()=>{
    if(!confirm('删除这份快照？'))return
    await historyStore<void>(true,s=>{s.delete(row.id)})
    if(preview?.entry.id===row.id)setPreview(undefined)
    await refresh()
   })}><Trash2/></button>
  </div>)}
  {preview&&<section>
   <Thumbnail board={preview.doc.pages[index].board}/>
   <select aria-label="快照页面" value={index} onChange={e=>setIndex(Number(e.target.value))}>
    {preview.doc.pages.map(({board,id},i)=><option key={id} value={i}>{board.title}</option>)}
   </select>
   <button disabled={busy} onClick={()=>run(()=>ed.openProject('file',new File([preview.entry.file],'snapshot.json',{type:'application/json'}),'副本'))}>恢复为副本</button>
  </section>}
 </details>
}
