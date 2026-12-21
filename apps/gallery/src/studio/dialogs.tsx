import {useEffect,useRef,useState} from 'react'
import {Check,Copy,Download,FileJson,FileText,FileUp,PanelsTopLeft,Plus,SquareCode,Trash2,X} from 'lucide-react'
import {deleteDraft,listDrafts,type Summary} from './storage'
import {concise,prompt} from './description'
import {download,html,saveJson} from './export'
import type {Editor} from './editor'

function Projects({ed}:{ed:Editor}){
 const [recent,list]=useState<Summary[]>([])
 const ref=useRef<HTMLInputElement>(null)
 useEffect(()=>{void listDrafts().then(list,ed.issue)},[])
 return <>
  <div className="st-start">
   <button onClick={()=>ed.openProject('blank')}><Plus/>新建空白</button>
   <button onClick={()=>ed.openProject('example')}><PanelsTopLeft/>双卡片示例</button>
   <button onClick={()=>ref.current?.click()}><FileUp/>导入 JSON</button>
   <input hidden type="file" ref={ref} aria-label="导入设计" accept="application/json,.json" onChange={e=>{
    const file=e.target.files?.[0]
    if(file)void ed.openProject('file',file)
    e.target.value=''
   }}/>
  </div>
  <h3>本机设计</h3>
  <div className="st-recent">
   {recent.map(entry=><div className="st-recent-row" key={entry.id}>
    <button onClick={()=>entry.id===ed.project?ed.show(null):ed.openProject('saved',entry.id)}>
     <FileJson/><strong>{entry.title||'未命名设计'}</strong>{entry.id===ed.project&&<Check/>}
     <span>{entry.width} × {entry.height}</span>
     <time>{new Date(entry.updated).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
    </button>
    {entry.id!==ed.project&&<button className="st-recent-del" title="删除草稿" aria-label="删除草稿" onClick={()=>{void deleteDraft(entry.id).then(()=>list(items=>items.filter(x=>x.id!==entry.id)),ed.issue)}}><Trash2/></button>}
   </div>)}
  </div>
 </>
}

function Handoff({ed}:{ed:Editor}){
 const {doc}=ed
 const [detail,expand]=useState(false)
 const [short,shorten]=useState(()=>concise(doc,ed.sketch))
 const [long,extend]=useState(()=>prompt(doc))
 const body=detail?long:short
 const write=detail?extend:shorten
 const [busy,wait]=useState(false)
 const [copied,check]=useState(false)
 const ref=useRef<HTMLTextAreaElement>(null)
 async function copy(){
  try{await navigator.clipboard.writeText(body);check(true)}
  catch{ref.current?.select();ed.message('已选中指令，按 Ctrl+C 复制')}
 }
 async function output(format:'html'|'json'){
  wait(true)
  try{
   if(format==='html')download(doc.title,'html',await html(doc))
   else await saveJson(doc)
  }catch(e){ed.issue(e)}
  finally{wait(false)}
 }
 return <>
  <div className="st-deliver">
   <button disabled={busy} onClick={()=>output('html')} aria-label="下载动态 HTML"><SquareCode/><span>动态 HTML<small>离线预览</small></span><Download/></button>
   <button disabled={busy} onClick={()=>output('json')} aria-label="下载设计文件"><FileJson/><span>设计 JSON<small>可再编辑</small></span><Download/></button>
  </div>
  <div className="st-copy-title"><h3>AI 指令</h3>
   <button className="st-detail-switch" aria-label="详细参数" aria-pressed={detail} onClick={()=>{expand(!detail);check(false)}}>详细参数</button>
   <button title="下载 Markdown" aria-label="下载 Markdown" onClick={()=>download(doc.title,'md',body)}><FileText/>.md</button>
   <button className="st-primary" onClick={copy} aria-label="复制 AI 指令">{copied?<Check/>:<Copy/>}{copied?'已复制':'复制指令'}</button>
  </div>
  <textarea className="st-prompt" aria-label="AI 指令" ref={ref} value={body} spellCheck={false} onChange={e=>{write(e.target.value);check(false)}}/>
 </>
}
const keys=[
 ['选择 / 容器 / 文字 / 按钮','V / F / T / B'],
 ['多选 / 框选','M / Shift + 单击'],
 ['编组 / 解组','Ctrl + G / Shift + G'],
 ['复制 / 粘贴','Ctrl + C / V'],
 ['副本 / 删除','Ctrl + D / Delete'],
 ['撤销 / 重做','Ctrl + Z / Y'],
 ['进入子层 / 返回','单击 / Esc'],
 ['微调 / 步进 10 px','方向键 / Shift'],
 ['平移 / 缩放','空格拖动 / 滚轮'],
 ['保存 / 设置','Ctrl + S / Ctrl + ,'],
 ['预览 / 退出','Ctrl + Enter / Esc']
]
export function Dialogs({ed}:{ed:Editor}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=ref.current!
  dialog.showModal()
  return ()=>dialog.close()
 },[])
 const close=()=>ed.show(null)
 return <dialog className="st-dialog" ref={ref} aria-labelledby="st-modal-title" onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="st-modal">
   <div className="st-dialog-head">
    <h2 id="st-modal-title">{ed.dialog==='project'?'设计文件':ed.dialog==='handoff'?'导出':'快捷操作'}</h2>
    <button aria-label="关闭" onClick={close}><X/></button>
   </div>
   {ed.dialog==='project'?<Projects ed={ed}/>:ed.dialog==='handoff'?<Handoff ed={ed}/>:<div className="st-shortcuts">
    {keys.map(([title,key])=><div key={title}><span>{title}</span><kbd>{key}</kbd></div>)}
   </div>}
   {ed.toast&&<div className="st-msg" role="status">{ed.toast}</div>}
  </div>
 </dialog>
}
