import {Snapshots,saveSnapshot,dropHistory} from './snapshots'
import {buildTask,bundle,recipients,type Recipient} from './bundle'
import {summarizeHandoff} from './handoff-audit'
import {AlertCircle,PackageOpen} from 'lucide-react'
import {useEffect,useMemo,useRef,useState} from 'react'
import {GitBranch,Check,Copy,Download,FileJson,FileText,FileUp,PanelsTopLeft,Plus,SquareCode,Trash2,X} from 'lucide-react'
import {deleteDraft,listDrafts,type Summary} from './storage'
import {concise,prompt,projectPrompt} from './description'
import {download,html,saveJson} from './export'
import type {Editor} from './editor'
import './handoff.css'

function Projects({ed}:{ed:Editor}){
 const [recent,list]=useState<Summary[]>([])
 const ref=useRef<HTMLInputElement>(null)
 useEffect(()=>{void listDrafts().then(list,ed.issue)},[])
 return <>
  <div className="st-start">
   <button onClick={()=>ed.openProject('blank')}><Plus/>新建空白</button>
   <button onClick={()=>ed.openProject('example')}><PanelsTopLeft/>双卡片示例</button>
   <button onClick={()=>ed.openProject('workflow')}><GitBranch/>流程示例</button>
   <button onClick={()=>ref.current?.click()}><FileUp/>导入 JSON</button>
   <input hidden type="file" ref={ref} aria-label="导入设计" accept="application/json,.json" onChange={e=>{
    const file=e.target.files?.[0]
    if(file)void ed.openProject('file',file)
    e.target.value=''
   }}/>
  </div>
  <div className="st-project-meta">
   <label>项目名称<input maxLength={100} value={ed.design.title} placeholder="未命名项目" onChange={e=>ed.metadata({title:e.target.value})}/></label>
   <label>项目目标<textarea rows={2} maxLength={4000} placeholder="给 AI 的整体说明…" value={ed.design.brief} onChange={e=>ed.metadata({brief:e.target.value})}/></label>
  </div>
  <Snapshots ed={ed}/>
  <h3>本机设计</h3>
  <div className="st-recent">
   {recent.map(entry=><div className="st-recent-row" key={entry.id}>
    <button onClick={()=>entry.id===ed.project?ed.show(null):ed.openProject('saved',entry.id)}>
     <FileJson/><strong>{(entry.id===ed.project?ed.design.title:entry.title)||'未命名设计'}</strong>{entry.id===ed.project&&<Check/>}
     <span>{((entry.id===ed.project?ed.design.pages.length:entry.pages)>1?(entry.id===ed.project?ed.design.pages.length:entry.pages)+' 页 · ':'')}{entry.width} × {entry.height}</span>
     <time>{new Date(entry.updated).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</time>
    </button>
    {entry.id!==ed.project&&<button className="st-recent-del" title="删除草稿" aria-label="删除草稿" onClick={()=>{void deleteDraft(entry.id).then(()=>{list(items=>items.filter(x=>x.id!==entry.id));return dropHistory(entry.id)}).catch(ed.issue)}}><Trash2/></button>}
   </div>)}
  </div>
 </>
}

function Handoff({ed,wait,busy}:{ed:Editor;wait:(b:boolean)=>void;busy:boolean}){
 const {design,sketch}=ed
 const [whole,setWhole]=useState(design.pages.length>1||!!design.links?.length||!!design.brief||design.title!==ed.doc.title)
 const doc=whole?design:ed.doc
 const [more,setMore]=useState(false)
 const [detail,expand]=useState(false)
 const [edits,setEdits]=useState<Record<string,string>>({})
 const key=(whole?'project':'page')+(detail?'Long':'Short')
 const summary=useMemo(()=>summarizeHandoff(doc),[doc])
 const large=summary.layerCount>2000
 const [showPrompt,setShowPrompt]=useState(false)
 const [recipient,setRecipient]=useState<Recipient>('通用')
 const [showTask,setShowTask]=useState(false)
 const [progress,report]=useState('')
 const computePrompt=()=>doc.schema===2?projectPrompt(doc,detail,sketch):detail?prompt(doc):concise(doc,sketch)
 const renderPrompt=!large||showPrompt||showTask||edits[key]!==undefined
 const generated=useMemo(()=>renderPrompt?computePrompt():'',[doc,detail,sketch,renderPrompt])
 const body=edits[key]??generated
 const taskText=useMemo(()=>showTask?buildTask(doc,body,recipient).task:'',[showTask,doc,body,recipient])
 const resolveBody=()=>edits[key]??(generated||computePrompt())
 const [snapshot,setSnapshot]=useState(false)
 async function backup(){
  if(snapshot)try{await saveSnapshot(design,design.title,true)}catch{ed.message('快照未保存，将继续导出')}
 }
 async function pack(){
  wait(true);report('准备中…')
  try{await backup();await bundle(doc,resolveBody(),recipient,report)}
  catch(e){ed.issue(e)}
  finally{wait(false);report('')}
 }
 const [copied,check]=useState(false)
 const ref=useRef<HTMLTextAreaElement>(null)
 const activeText=showTask?taskText:body
 async function copy(){
  const text=showTask?buildTask(doc,resolveBody(),recipient).task:resolveBody()
  try{await navigator.clipboard.writeText(text);check(true)}
  catch{setShowPrompt(true);requestAnimationFrame(()=>ref.current?.select());ed.message('已选中指令，按 Ctrl+C 复制')}
 }
 async function output(format:'html'|'json'|'md'){
  wait(true)
  try{
   await backup()
   if(format==='md')download(doc.title,'md',showTask?buildTask(doc,resolveBody(),recipient).task:resolveBody())
   else if(format==='html')download(doc.title,'html',await html(doc))
   else await saveJson(doc)
  }catch(e){ed.issue(e)}
  finally{wait(false)}
 }
 return <>
  <div className="st-export-mode" role="radiogroup" aria-label="导出范围">
   <label><input type="radio" name="scope" checked={whole} disabled={busy} onChange={()=>{setWhole(true);check(false)}}/>整个项目 · {design.pages.length} 页</label>
   <label><input type="radio" name="scope" checked={!whole} disabled={busy} onChange={()=>{setWhole(false);check(false)}}/>当前页{design.links?.length?'（静态布局）':''}</label>
  </div>
  <div className="st-bundle">
   <select aria-label="交付对象" disabled={busy} value={recipient} onChange={e=>setRecipient(e.target.value as Recipient)}>
    {Object.keys(recipients).map(name=><option key={name}>{name}</option>)}
   </select>
   <button className="st-primary" onClick={copy} aria-label="复制 AI 指令">{copied?<Check/>:<Copy/>}{copied?'已复制':'复制指令'}</button>
   <button className="st-primary" aria-label="下载 AI 任务包" disabled={busy} onClick={pack} title="任务说明、布局、交互、离线 HTML 和简笔预览图">
    <PackageOpen/><span aria-live="polite">{progress||'下载 AI 任务包'}</span><small>ZIP</small>
   </button>
   <button aria-expanded={more} onClick={()=>setMore(!more)}>更多</button>
  </div>
  <div className="st-handoff-meta" aria-label="任务包摘要">
   <div className="st-handoff-stats">
    <span><strong>{summary.pageCount}</strong>页</span>
    <span><strong>{summary.layerCount}</strong>图层</span>
    <span><strong>{summary.requiredCount}</strong>必留</span>
    <span><strong>{summary.noteCount}</strong>标注</span>
    {whole&&<span><strong>{summary.linkCount}</strong>连线</span>}
   </div>
   <div className="st-handoff-files">{summary.packageFiles.map(file=><code key={file}>{file}</code>)}</div>
  </div>
  {summary.hints.length>0&&<div className="st-handoff-hints" role="note" aria-label="交付提醒">
   {summary.hints.map(({text:hint,action})=><div key={hint}>
    <AlertCircle aria-hidden="true"/>
    <span>{hint}</span>
    {action==='project'&&<button type="button" onClick={()=>ed.show('project')}>去填写</button>}
    {action==='page'&&<button type="button" onClick={()=>{
     ed.select([])
     ed.show(null)
     const narrow=innerWidth<=1050
     if(narrow){ed.inspect('notes');ed.openSide('right')}
     requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>(narrow?'textarea[aria-label="设计意图"]':'textarea[aria-label="页面给 AI 的说明"]')?.focus())
    }}>去填写</button>}
   </div>)}
  </div>}
  {more&&<div className="st-deliver">
   <button disabled={busy} onClick={()=>output('html')} aria-label="下载动态 HTML"><SquareCode/><span>动态 HTML<small>离线预览</small></span><Download/></button>
   <button disabled={busy} onClick={()=>output('json')} aria-label="下载设计文件"><FileJson/><span>设计 JSON<small>可再编辑</small></span><Download/></button>
   <button title="下载 Markdown" aria-label="下载 Markdown" disabled={busy} onClick={()=>output('md')}><FileText/><span>Markdown</span><Download/></button>
   <label style={{gridColumn:"1 / -1"}}><input type="checkbox" disabled={busy} checked={snapshot} onChange={e=>setSnapshot(e.target.checked)}/> 导出前保存项目快照</label>
  </div>}
  <div className="st-copy-title"><h3>{showTask?'TASK.md 预览':'AI 指令'}</h3>
   <button className="st-detail-switch" disabled={busy} aria-label="完整 TASK.md" aria-pressed={showTask} onClick={()=>{setShowTask(!showTask);check(false)}}>TASK.md</button>
   <button className="st-detail-switch" disabled={busy} aria-label="详细参数" aria-pressed={detail} onClick={()=>{expand(!detail);check(false)}}>详细参数</button>
  </div>
  {!renderPrompt?<div className="st-prompt st-prompt-deferred" aria-label="AI 指令">
   <span>项目含 {summary.layerCount.toLocaleString()} 个图层，已延迟渲染大文本预览以保持流畅。可直接导出文件、复制指令，或按需展开预览。</span>
   <button type="button" disabled={busy} onClick={()=>setShowPrompt(true)}>加载文本预览</button>
  </div>:<textarea readOnly={busy||showTask} className="st-prompt" aria-label="AI 指令" ref={ref} value={activeText} spellCheck={false} onChange={e=>{if(!showTask){setEdits({...edits,[key]:e.target.value});check(false)}}}/>}
 </>
}
const keys=[
 ['快速插入组件','/'],
 ['选择 / 容器 / 文字 / 按钮','V / F / T / B'],
 ['多选 / 框选','M / Ctrl 或 Shift + 单击'],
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
 const [busy,wait]=useState(false)
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
  const dialog=ref.current!
  dialog.showModal()
  return ()=>dialog.close()
 },[])
 const close=()=>ed.show(null)
 return <dialog className="st-dialog" ref={ref} aria-labelledby="st-modal-title" onCancel={e=>busy?e.preventDefault():close()} onClick={e=>{if(!busy&&e.target===ref.current)close()}}>
  <div className="st-modal">
   <div className="st-dialog-head">
    <h2 id="st-modal-title">{ed.dialog==='project'?'设计文件':ed.dialog==='handoff'?'导出':'快捷操作'}</h2>
    <button disabled={busy} aria-label="关闭" onClick={close}><X/></button>
   </div>
   {ed.dialog==='project'?<Projects ed={ed}/>:ed.dialog==='handoff'?<Handoff ed={ed} busy={busy} wait={wait}/>:<div className="st-shortcuts">
    {keys.map(([title,key])=><div key={title}><span>{title}</span><kbd>{key}</kbd></div>)}
   </div>}
   {ed.toast&&<div className="st-msg" role="status">{ed.toast}</div>}
  </div>
 </dialog>
}
