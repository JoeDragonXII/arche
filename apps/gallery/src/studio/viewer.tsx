import {ArrowLeft} from 'lucide-react'
import {Overlay,Player} from './player'
import {actions,destination,type Link} from './interactions'
import {useLayoutEffect,useState,useRef,type MouseEvent} from 'react'
import {Scan,MessageSquareText,Pause,Play,X,SquareDashedMousePointer,ChevronRight} from 'lucide-react'
import {Scene} from './scene'
import type {DesignDocument} from './document'
import type {Board,Layer} from './schema'
import {absolute,find,hit,lineage,round} from './tree'
import {visible,look,motions,parameters,locationText} from './description'
import {titleOf} from './catalog'
import './viewer.css'

type Props={doc:Board|DesignDocument;onClose?:()=>void}
function Annotations({doc,node,select,goal,links,pageId,pages}:{doc:Board;goal?:string;node?:Layer;select:(id:string)=>void;links:Link[];pageId:string;pages:{id:string;board:Board}[]}){
 const path=node?lineage(doc,node):[]
 const layers=visible(doc)
 const notes=path.filter(n=>n.note||n.required)
 const fx=path.flatMap(n=>motions(n).map(motion=>({label:n.name,motion})))
 const pageLinks=links.filter(l=>l.page===pageId&&layers.some(n=>n.id===l.layer))
 const nodeLinks=node?pageLinks.filter(l=>l.layer===node.id):[]
 const targetName=(l:Link)=>l.target?destination(l.action)?pages.find(p=>p.id===l.target)?.board.title??'':doc.layers.find(n=>n.id===l.target)?.name??'':''
 const formatLink=(l:Link)=>(l.trigger==='click'?'点击':'悬停')+' → '+actions[l.action]+(targetName(l)?' '+targetName(l):'')+(l.note?.trim()?'（'+l.note.trim()+'）':'')
 return <div className="lv-details" aria-label="设计标注">
  <div className="lv-readout" key={node?.id}>
   {node?<div className="lv-crumbs"><button onClick={()=>select('')}>画板</button>
    {path.map(n=><span key={n.id}><ChevronRight/><button onClick={()=>select(n.id)}>{n.name||titleOf(n.kind)}</button></span>)}
   </div>:null}
   <div className="lv-name">{node?node.name||titleOf(node.kind):doc.title||'画板'}</div>
   <div className="lv-position">{node?locationText(doc,node):doc.width+' × '+doc.height+' px · '+doc.background}</div>
   {node?<>{notes.map(n=><div className="lv-callout" key={n.id}>
    <strong>{n.name}{n.required&&<em>必须保留</em>}</strong>{n.note&&<p>{n.note}</p>}
   </div>)}
   <b>{titleOf(node.kind)} · {node.kind}</b>
   {node.text&&<p>{node.text}</p>}
   {look(node)&&<p>{look(node)}</p>}
   {parameters(node,doc)&&<p>{parameters(node,doc)}</p>}
   {nodeLinks.length>0&&<><b>交互</b>{nodeLinks.map(l=><p key={l.trigger}>{formatLink(l)}</p>)}</>}
   {fx.length>0&&<><b>生效的动效</b>{fx.map(({label,motion},i)=><p key={i}>{label} · {motion}</p>)}</>}
   </>:<>
    {goal&&<div className="lv-callout"><strong>项目目标</strong><p>{goal}</p></div>}
    {doc.brief&&<p>{doc.brief}</p>}
    {pageLinks.length>0&&<><b>本页交互</b>{pageLinks.map(l=>{
     const src=doc.layers.find(n=>n.id===l.layer)
     return <button key={l.layer+l.trigger} className="lv-callout" onClick={()=>select(l.layer)}>
      <strong>{src?.name||titleOf(src?.kind??'button')}</strong><p>{formatLink(l)}</p>
     </button>
    })}</>}
    {layers.filter(n=>n.required).map(n=><button key={n.id} className="lv-callout" onClick={()=>select(n.id)}>
     <strong>{n.name}<em>必须保留</em></strong>{n.note&&<p>{n.note}</p>}
    </button>)}
    <p>点选图层查看标注</p>
   </>}
  </div>
  <div className="lv-list"><button onClick={()=>select('')} aria-pressed={!node}><SquareDashedMousePointer/>画板说明</button>
  {layers.map(n=><button key={n.id} style={{paddingLeft:12+Math.min(8,lineage(doc,n).length)*14}} onClick={()=>select(n.id)} aria-pressed={node===n}>
   <span>{n.name||titleOf(n.kind)}</span>{n.required?<em>必须保留</em>:n.note?<MessageSquareText/>:null}
  </button>)}</div>
 </div>
}

export function Viewer({doc:source,onClose}:Props){
 const [pageId,setPageId]=useState(source.schema===2?source.activePageId:'')
 const doc=source.schema===1?source:(source.pages.find(p=>p.id===pageId)??source.pages[0]).board
 const links=source.schema===2?source.links??[]:[]
 const [stack,setStack]=useState<string[]>([])
 const [overlay,pop]=useState<Link>()
 const panel=source.schema===2?source.pages.find(p=>p.id===overlay?.target):undefined
 function visit(id:string,back=false){
  if(id===pageId)return
  setStack(prev=>back?prev.slice(0,-1):[...prev,pageId])
  pop(undefined);select('');setPageId(id)
 }
 function run(l:Link){
  if(l.action==='close'||(overlay&&l.action==='back'))pop(undefined)
  else if(l.action==='back'&&stack.length)visit(stack.at(-1)!,true)
  else if(l.action==='jump'){pop(undefined);visit(l.target!)}
  else if(destination(l.action))pop(l)
 }
 const [paused,pause]=useState(false)
 const [inspect,inspectMode]=useState(false)
 const [actual,zoom]=useState(false)
 const [id,select]=useState('')
 const [scale,resize]=useState(1)
 const node=inspect?find(doc,id):undefined
 const stage=useRef<HTMLDivElement>(null)
 const surface=useRef<HTMLDivElement>(null)
 const box=node?absolute(doc,node):null
 useLayoutEffect(()=>{
  const area=stage.current!
  const adapt=()=>resize(actual?1:Math.min(area.clientWidth/doc.width,area.clientHeight/doc.height,1))
  const observer=new ResizeObserver(adapt)
  observer.observe(area);adapt()
  return ()=>observer.disconnect()
 },[actual,inspect,doc])
 const choose=(e:MouseEvent)=>{
  if(!inspect)return
  const rect=surface.current!.getBoundingClientRect()
  const target=hit(doc,{x:(e.clientX-rect.left)/scale,y:(e.clientY-rect.top)/scale},null,true)
  select(target?.id??'')
 }
 return <div className="lv-viewer" data-inspect={inspect} role={onClose?'dialog':undefined} aria-label="交互预览">
  <div className="lv-bar">
   {!!stack.length&&<button aria-label="返回上一页" onClick={()=>visit(stack.at(-1)!,true)}><ArrowLeft/></button>}
   {source.schema===2&&source.pages.length>1
    ?<select className="lv-pages" aria-label="预览页面" value={pageId} onChange={e=>visit(e.target.value)}>
     {source.pages.map(({board,id},i)=><option key={id} value={id}>{i+1} · {board.title||'未命名页面'}</option>)}
    </select>
    :<span title={doc.title}>{doc.title||'未命名设计'}</span>}
   <button aria-pressed={inspect} onClick={()=>inspectMode(!inspect)}><MessageSquareText/>标注</button>
   <button title={paused?'继续播放动效':'暂停动效'} aria-label={paused?'继续播放动效':'暂停动效'} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>
   <button title={actual?'适应窗口':'原始尺寸'} aria-pressed={actual} onClick={()=>zoom(!actual)}><Scan/>{round(scale*100)}%</button>
   {onClose&&<button aria-label="退出预览" title="退出预览 (Esc)" onClick={onClose}><X/></button>}
  </div>
  {panel&&<Overlay key={panel.id} board={panel.board} page={panel.id} links={links} run={run} paused={paused} drawer={overlay?.action==='drawer'} dismiss={()=>pop(undefined)}/>}
  <div className="lv-main">
   <div className="lv-stage" key={pageId} ref={stage}>
    <div className="lv-paper" style={{width:doc.width*scale,height:doc.height*scale}} onClick={choose} ref={surface}>
     <div style={{width:doc.width,height:doc.height,transform:'scale('+scale+')',transformOrigin:'0 0'}}>
      {!inspect&&links.length?<Player board={doc} page={pageId} links={links} run={run} paused={paused}/>:<Scene doc={doc} editing={inspect} paused={paused} showMarks={inspect}/>}
     </div>
     {box&&<div className="lv-focus" style={{left:box.x*scale,top:box.y*scale,width:box.w*scale,height:box.h*scale}}/>}
    </div>
   </div>
   {inspect&&<Annotations key={pageId} goal={source.schema===2?source.brief:undefined} doc={doc} node={node} select={select} links={links} pageId={pageId} pages={source.schema===2?source.pages:[]}/>}
  </div>
 </div>
}
