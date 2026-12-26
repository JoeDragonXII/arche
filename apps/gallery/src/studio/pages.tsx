import {memo,useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent as ReactPointerEvent} from 'react'
import {ArrowDown,ArrowUp,ChevronDown,ChevronRight,Copy,Ellipsis,FilePlus2,GitBranch,MessageSquare,Pencil,Plus,Smartphone,Trash2} from 'lucide-react'
import {presetKeys,presets} from './presets'
import type {Editor} from './editor'
import type {Board} from './schema'
import {absolute,lineage} from './tree'
import {layerIndex} from './tree'
import {validLinks} from './interactions'
import './pages.css'

const templates=presetKeys.filter(k=>presets[k].page)
export type PageRowRect={top:number;bottom:number;height:number}
export function computePageDropIndex(rects:readonly PageRowRect[],from:number,dy:number){
 if(rects.length<=1||from<0||from>=rects.length)return Math.max(0,from)
 const center=rects[from].top+rects[from].height/2+dy
 let to=0
 for(let k=1;k<rects.length;k++){
  const boundary=(rects[k-1].bottom+rects[k].top)/2
  if(center>=boundary)to=k
 }
 return to
}
export function pageDragShift(from:number,to:number,index:number,step:number){
 if(index===from||from===to)return 0
 if(from<to&&index>from&&index<=to)return -step
 if(from>to&&index>=to&&index<from)return step
 return 0
}
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches

export const Thumbnail=memo(({board}:{board:Board})=>
 <svg className="ap-thumb" aria-hidden viewBox={'0 0 '+board.width+' '+board.height}>
  <rect width={board.width} height={board.height} fill={board.background}/>
  {board.layers.filter(n=>!lineage(board,n).some(p=>p.hidden)).map(n=>{
   const box=absolute(board,n)
   const fill=n.kind==='button'?'#7c63eb':n.kind==='text'?n.ink:n.fill==='transparent'?'#deddea':n.fill
   return <rect key={n.id} x={box.x} y={box.y} width={box.w} height={box.h} rx={n.radius} fill={fill} opacity={n.opacity}/>
  })}
 </svg>)

// Share one observer across off-screen thumbnails instead of creating one per page.
const thumbCallbacks=new WeakMap<Element,(shown:boolean)=>void>()
let thumbObserver:IntersectionObserver|null=null
function getThumbObserver(){
 if(!thumbObserver){
  thumbObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)thumbCallbacks.get(entry.target)?.(entry.isIntersecting)
  },{rootMargin:'80px'})
 }
 return thumbObserver
}
const ListThumbnail=memo(({board}:{board:Board})=>{
 const ref=useRef<HTMLSpanElement>(null)
 const [shown,set]=useState(false)
 useEffect(()=>{
  const el=ref.current!
  const observer=getThumbObserver()
  thumbCallbacks.set(el,set)
  observer.observe(el)
  return ()=>{thumbCallbacks.delete(el);observer.unobserve(el)}
 },[])
 return <span ref={ref} style={{display:'flex',flex:'none'}}>{shown?<Thumbnail board={board}/>:<svg className="ap-thumb" aria-hidden/>}</span>
})
type Menu={id?:string;x:number;y:number}
type DragPhase='dragging'|'settling'|'canceling'
type PageDrag={
 id:string
 from:number
 to:number
 dy:number
 step:number
 rects:PageRowRect[]
 phase:DragPhase
}
const DRAG_THRESHOLD=4
const SETTLE_MS=150
const CANCEL_MS=160

export function Pages({ed}:{ed:Editor}){
 const {pages}=ed.design
 const [expanded,expand]=useState(true)
 const [drag,setDrag]=useState<PageDrag|null>(null)
 const [editing,edit]=useState('')
 const [menu,show]=useState<Menu>()
 const menuRef=useRef<HTMLDivElement>(null)
 const listRef=useRef<HTMLDivElement>(null)
 const active=useRef<HTMLDivElement>(null)
 const settleTimer=useRef<number|undefined>(undefined)
 const suppressClick=useRef(false)
 const dragRef=useRef<PageDrag|null>(null)
 dragRef.current=drag
 const edRef=useRef(ed)
 edRef.current=ed

 useEffect(()=>{
  if(expanded&&!drag)active.current?.scrollIntoView({block:'nearest'})
 },[ed.pageId,expanded,pages.length,drag])
 useEffect(()=>{
  if(!menu)return
  function away(e:PointerEvent){if(!menuRef.current?.contains(e.target as Node))show(undefined)}
  function key(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();show(undefined)}}
  window.addEventListener('pointerdown',away)
  window.addEventListener('keydown',key,true)
  return ()=>{window.removeEventListener('pointerdown',away);window.removeEventListener('keydown',key,true)}
 },[menu])
 useEffect(()=>()=>{
  if(settleTimer.current!==undefined)window.clearTimeout(settleTimer.current)
 },[])

 function clearSettle(){
  if(settleTimer.current!==undefined){
   window.clearTimeout(settleTimer.current)
   settleTimer.current=undefined
  }
 }
 function beginPointerDrag(e:ReactPointerEvent<HTMLDivElement>,id:string,from:number){
  if(editing||pages.length<=1||e.button!==0||!e.isPrimary)return
  if(dragRef.current?.phase==='settling')return
  if((e.target as Element).closest('.ap-more,input'))return
  const list=listRef.current
  if(!list)return
  clearSettle()
  if(dragRef.current){
   setDrag(null)
   dragRef.current=null
  }
  const pointerId=e.pointerId
  const startX=e.clientX
  const startY=e.clientY
  const startScrollTop=list.scrollTop
  let started=false
  let settled=false
  let rects:PageRowRect[]=[]
  let step=28
  let minDy=0
  let maxDy=0

  function cleanup(){
   window.removeEventListener('pointermove',onMove)
   window.removeEventListener('pointerup',onUp)
   window.removeEventListener('pointercancel',onCancel)
   window.removeEventListener('keydown',onKey,true)
   window.removeEventListener('blur',onCancel)
   window.removeEventListener('contextmenu',onContextCancel,true)
  }
  function measure(){
   const rows=Array.from(list!.querySelectorAll<HTMLElement>(':scope > .ap-line'))
   rects=rows.map(el=>({top:el.offsetTop,bottom:el.offsetTop+el.offsetHeight,height:el.offsetHeight}))
   const gap=rects.length>1?Math.max(0,rects[1].top-rects[0].bottom):0
   step=(rects[from]?.height??28)+gap
   minDy=(rects[0]?.top??0)-(rects[from]?.top??0)-4
   maxDy=(rects[rects.length-1]?.bottom??0)-(rects[from]?.bottom??0)+4
  }
  function updatePosition(clientY:number){
   if(list!.scrollHeight>list!.clientHeight){
    const box=list!.getBoundingClientRect()
    if(clientY<box.top+16)list!.scrollTop=Math.max(0,list!.scrollTop-8)
    else if(clientY>box.bottom-16)list!.scrollTop=Math.min(list!.scrollHeight-list!.clientHeight,list!.scrollTop+8)
   }
   const rawDy=(clientY-startY)+(list!.scrollTop-startScrollTop)
   const dy=Math.max(minDy,Math.min(maxDy,rawDy))
   const to=computePageDropIndex(rects,from,dy)
   const next:PageDrag={id,from,to,dy,step,rects,phase:'dragging'}
   dragRef.current=next
   setDrag(next)
  }
  function swallowNextClick(){
   suppressClick.current=true
   window.setTimeout(()=>{suppressClick.current=false},0)
  }
  function onMove(ev:PointerEvent){
   if(ev.pointerId!==pointerId||settled)return
   if(!started){
    if(Math.hypot(ev.clientX-startX,ev.clientY-startY)<DRAG_THRESHOLD)return
    started=true
    show(undefined)
    measure()
   }
   ev.preventDefault()
   updatePosition(ev.clientY)
  }
  function finishCancel(){
   if(settled)return
   settled=true
   cleanup()
   if(!started)return
   swallowNextClick()
   const currentDrag=dragRef.current
   if(!currentDrag||reducedMotion()){
    dragRef.current=null
    setDrag(null)
    return
   }
   const returning:PageDrag={...currentDrag,to:currentDrag.from,dy:0,phase:'canceling'}
   dragRef.current=returning
   setDrag(returning)
   settleTimer.current=window.setTimeout(()=>{
    settleTimer.current=undefined
    dragRef.current=null
    setDrag(null)
   },CANCEL_MS)
  }
  function onUp(ev:PointerEvent){
   if(ev.pointerId!==pointerId||settled)return
   settled=true
   cleanup()
   if(!started)return
   swallowNextClick()
   const currentDrag=dragRef.current
   if(!currentDrag){
    setDrag(null)
    return
   }
   const {to}=currentDrag
   if(to===from){
    if(reducedMotion()){
     dragRef.current=null
     setDrag(null)
    }else{
     const returning:PageDrag={...currentDrag,dy:0,phase:'canceling'}
     dragRef.current=returning
     setDrag(returning)
     settleTimer.current=window.setTimeout(()=>{
      settleTimer.current=undefined
      dragRef.current=null
      setDrag(null)
     },CANCEL_MS)
    }
    return
   }
   if(reducedMotion()){
    dragRef.current=null
    setDrag(null)
    edRef.current.movePage(id,to)
    return
   }
   const targetDy=(currentDrag.rects[to]?.top??0)-(currentDrag.rects[from]?.top??0)
   const settling:PageDrag={...currentDrag,dy:targetDy,phase:'settling'}
   dragRef.current=settling
   setDrag(settling)
   settleTimer.current=window.setTimeout(()=>{
    settleTimer.current=undefined
    dragRef.current=null
    setDrag(null)
    edRef.current.movePage(id,to)
   },SETTLE_MS)
  }
  function onCancel(){finishCancel()}
  function onContextCancel(ev:MouseEvent){
   if(!started)return
   ev.preventDefault()
   finishCancel()
  }
  function onKey(ev:KeyboardEvent){
   if(ev.key==='Escape'&&started){
    ev.preventDefault()
    ev.stopPropagation()
    finishCancel()
   }
  }
  window.addEventListener('pointermove',onMove)
  window.addEventListener('pointerup',onUp)
  window.addEventListener('pointercancel',onCancel)
  window.addEventListener('keydown',onKey,true)
  window.addEventListener('blur',onCancel)
  window.addEventListener('contextmenu',onContextCancel,true)
 }
 function open(el:HTMLElement,id?:string){
  const r=el.getBoundingClientRect()
  show({id,x:r.left,y:r.bottom+3})
 }
 const index=pages.findIndex(p=>p.id===menu?.id)
 const id=menu?.id
 const stats=useMemo(()=>{
  const out=new Map<string,number>()
  for(const l of validLinks(ed.design,true))out.set(l.page,(out.get(l.page)??0)+1)
  return new Map(pages.map(({id,board})=>{
   const {notes}=layerIndex(board)
   return [id,{links:out.get(id)??0,notes}]
  }))
 },[pages,ed.design.links])
 const dropSlotRect=drag&&drag.phase!=='canceling'?drag.rects[drag.to]:undefined
 const dropPosition=drag?(drag.to>drag.from?'after':drag.to<drag.from?'before':'same'):undefined
 return <section className="ap-pages" aria-label="项目页面">
  <div className="ap-line">
   <button className="ap-title" aria-expanded={expanded} onClick={()=>expand(!expanded)}>
    {expanded?<ChevronDown/>:<ChevronRight/>}页面 <small>{pages.length}</small>
   </button>
   <button aria-label="添加页面" title="添加页面" onClick={e=>open(e.currentTarget)}><Plus/></button>
  </div>
  {expanded&&<div ref={listRef} className="ap-list"
   data-dragging={drag?.phase}
   data-drop-index={drag?drag.to:undefined}
   data-drop-position={dropPosition}
   onClickCapture={e=>{if(suppressClick.current){e.preventDefault();e.stopPropagation()}}}>
   {dropSlotRect&&<div className="ap-drop-slot" aria-hidden="true"
    data-drop-slot={drag!.to}
    data-drop-position={dropPosition}
    style={{top:dropSlotRect.top,height:dropSlotRect.height}}/>}
   {pages.map(({id,board},i)=>{
    const current=id===ed.pageId
    const title=board.title||'未命名页面'
    const isDragged=drag?.id===id
    const shift=drag&&!isDragged?pageDragShift(drag.from,drag.to,i,drag.step):0
    const rowStyle:CSSProperties|undefined=isDragged
     ?{'--ap-dy':drag!.dy+'px'} as CSSProperties
     :shift?{'--ap-shift':shift+'px'} as CSSProperties:undefined
    return <div key={id} ref={current?active:null} className="ap-line"
      data-active={current}
      data-page-id={id}
      data-drag-state={isDragged?drag!.phase:undefined}
      data-shift={shift<0?'up':shift>0?'down':undefined}
      style={rowStyle}
      onPointerDown={e=>beginPointerDrag(e,id,i)}
      onContextMenu={e=>{e.preventDefault();if(!drag)show({id,x:e.clientX,y:e.clientY})}}>
     {editing===id?<input autoFocus aria-label="页面名称" maxLength={100} defaultValue={board.title}
       onFocus={e=>e.currentTarget.select()}
       onBlur={e=>{if(e.currentTarget.value!==board.title)ed.renamePage(id,e.currentTarget.value);edit('')}}
       onKeyDown={e=>{if(e.nativeEvent.isComposing)return
        if(e.key==='Escape'){e.currentTarget.value=board.title;e.currentTarget.blur()}
        if(e.key==='Enter')e.currentTarget.blur()
       }}/>:
      <button className="ap-open" aria-current={current?'page':undefined} title={title+((stats.get(id)?.links||stats.get(id)?.notes)?'（'+(stats.get(id)!.links?stats.get(id)!.links+' 条连线':'')+(stats.get(id)!.links&&stats.get(id)!.notes?' · ':'')+(stats.get(id)!.notes?stats.get(id)!.notes+' 处标注/必留':'')+'）':'')} aria-label={'打开页面 '+title}
       onClick={()=>ed.switchPage(id)} onDoubleClick={()=>edit(id)}>
        {pages.length>10?<ListThumbnail board={board}/>:<Thumbnail board={board}/>}<span>{title}</span>
        {(() => {
         const st=stats.get(id)
         if(!st||(!st.links&&!st.notes))return null
         return <em className="ap-badges" aria-hidden="true">
          {st.links>0&&<b className="is-link"><GitBranch/>{st.links}</b>}
          {st.notes>0&&<b><MessageSquare/>{st.notes}</b>}
         </em>
        })()}
      </button>}
     <button className="ap-more" aria-label={'页面操作 '+title} title="页面操作" onClick={e=>open(e.currentTarget,id)}><Ellipsis/></button>
    </div>
   })}
  </div>}
  {menu&&<div className="ap-menu" role="menu" ref={menuRef}
   style={{left:Math.min(menu.x,innerWidth-182),top:Math.max(8,Math.min(menu.y,innerHeight-(id?246:348)))}}
   onClick={()=>show(undefined)}>
   {id?<>
    <button onClick={()=>edit(id)}><Pencil/>重命名</button>
    <button onClick={()=>ed.duplicatePage(id)}><Copy/>复制页面</button>
    {pages[index]&&pages[index].board.width>430&&<button onClick={()=>ed.duplicatePage(id,true)}><Smartphone/>复制为手机版</button>}
    <button disabled={index===0} onClick={()=>ed.movePage(id,index-1)}><ArrowUp/>上移页面</button>
    <button disabled={index===pages.length-1} onClick={()=>ed.movePage(id,index+1)}><ArrowDown/>下移页面</button>
    <button disabled={pages.length===1} onClick={()=>ed.deletePage(id)}><Trash2/>删除页面</button>
   </>:<>
    <button onClick={()=>{expand(true);ed.newPage()}}><FilePlus2/>空白页</button>
    <hr/>
    {templates.map(k=><button key={k} onClick={()=>{expand(true);ed.newPage(presets[k].page?.())}}>{presets[k].title}</button>)}
   </>}
  </div>}
 </section>
}
