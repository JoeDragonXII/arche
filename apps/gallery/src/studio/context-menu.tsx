import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type KeyboardEvent as ReactKeyboardEvent} from 'react'
import {AlignCenter,ArrowDown,ArrowUp,ClipboardPaste,Copy,EyeOff,Frame,Group,Layers,Lock,Scan,Settings,SquareMousePointer,Trash2,Type,Ungroup,Unlock} from 'lucide-react'
import type {Editor} from './editor'
import type {Layer,XY} from './schema'
import {children,clamp,lineage} from './tree'
import './context-menu.css'

export type ContextPhase='opening'|'open'|'closing'
export type ContextDir='right'|'left'|'down'|'up'
export type ContextAnchorRect={left:number;right:number;top:number;bottom:number}
export type ContextSession={
 id:number
 x:number
 y:number
 board:XY
 phase:ContextPhase
 viaKeyboard?:boolean
 anchorRect?:ContextAnchorRect
}
type MenuLayout={
 x:number
 y:number
 maxH:number
 dir:ContextDir
 side:'right'|'left'
 align:'down'|'up'
}
type MenuSnapshot={
 nodeCount:number
 unlockedCount:number
 unlockedSameParent:boolean
 unlockedHasParent:boolean
 selected?:Layer
 selGroup:boolean
 siblings:Layer[]
 lockedByAncestor:boolean
 hasClipboard:boolean
 canSaveBlock:boolean
}

const MENU_WIDTH=212
const VIEWPORT_PAD=8
const ANCHOR_GAP=6
const OPEN_FALLBACK_MS=270
const CLOSE_FALLBACK_MS=210

export function prefersReducedMotion(){
 return typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function computeContextLayout(
 anchor:{x:number;y:number},
 menu:{w:number;h:number},
 viewport:{w:number;h:number},
 anchorRect?:ContextAnchorRect
):MenuLayout{
 const maxH=Math.max(120,viewport.h-VIEWPORT_PAD*2)
 const w=Math.min(menu.w||MENU_WIDTH,Math.max(140,viewport.w-VIEWPORT_PAD*2))
 const h=Math.min(menu.h||320,maxH)
 const refRightEdge=anchorRect?anchorRect.right:anchor.x
 const refLeftEdge=anchorRect?anchorRect.left:anchor.x
 const availRight=viewport.w-VIEWPORT_PAD-(refRightEdge+ANCHOR_GAP)
 const availLeft=(refLeftEdge-ANCHOR_GAP)-VIEWPORT_PAD
 const availDown=viewport.h-VIEWPORT_PAD-(anchor.y+ANCHOR_GAP)
 const availUp=(anchor.y-ANCHOR_GAP)-VIEWPORT_PAD

 const verticalAlign=(refY:number):{align:'down'|'up';y:number}=>{
  const downTop=refY-8
  const upTop=refY+8-h
  if(downTop+h<=viewport.h-VIEWPORT_PAD&&downTop>=VIEWPORT_PAD)return {align:'down',y:Math.round(downTop)}
  if(upTop>=VIEWPORT_PAD&&upTop+h<=viewport.h-VIEWPORT_PAD)return {align:'up',y:Math.round(upTop)}
  const align=availDown>=availUp?'down':'up'
  const raw=align==='down'?downTop:upTop
  return {align,y:Math.round(clamp(raw,VIEWPORT_PAD,Math.max(VIEWPORT_PAD,viewport.h-VIEWPORT_PAD-h)))}
 }

 if(availRight>=w){
  const x=Math.round(clamp(refRightEdge+ANCHOR_GAP,VIEWPORT_PAD,Math.max(VIEWPORT_PAD,viewport.w-VIEWPORT_PAD-w)))
  const {align,y}=verticalAlign(anchorRect?anchorRect.top+8:anchor.y)
  return {x,y,maxH,dir:'right',side:'right',align}
 }
 if(availLeft>=w){
  const x=Math.round(clamp(refLeftEdge-ANCHOR_GAP-w,VIEWPORT_PAD,Math.max(VIEWPORT_PAD,viewport.w-VIEWPORT_PAD-w)))
  const {align,y}=verticalAlign(anchorRect?anchorRect.top+8:anchor.y)
  return {x,y,maxH,dir:'left',side:'left',align}
 }
 // Narrow viewport near horizontal center: switch to vertical drawer away from pointer.
 const x=Math.round(clamp(anchor.x-w/2,VIEWPORT_PAD,Math.max(VIEWPORT_PAD,viewport.w-VIEWPORT_PAD-w)))
 const side:'right'|'left'=availRight>=availLeft?'right':'left'
 const downY=anchorRect?anchorRect.bottom+ANCHOR_GAP:anchor.y+ANCHOR_GAP
 const upY=(anchorRect?anchorRect.top:anchor.y)-ANCHOR_GAP-h
 if(availDown>=h||(availDown>=availUp&&availUp<h)){
  return {
   x,
   y:Math.round(clamp(downY,VIEWPORT_PAD,Math.max(VIEWPORT_PAD,viewport.h-VIEWPORT_PAD-h))),
   maxH,
   dir:'down',
   side,
   align:'down'
  }
 }
 return {
  x,
  y:Math.round(clamp(upY,VIEWPORT_PAD,Math.max(VIEWPORT_PAD,viewport.h-VIEWPORT_PAD-h))),
  maxH,
  dir:'up',
  side,
  align:'up'
 }
}

function captureSnapshot(ed:Editor):MenuSnapshot{
 const selected=ed.selected
 const unlocked=ed.unlocked
 const selGroup=selected?.kind==='frame'&&ed.doc.layers.some(n=>n.parent===selected.id)
 const siblings=selected?children(ed.doc,selected.parent):[]
 const lockedByAncestor=selected?lineage(ed.doc,selected).slice(0,-1).some(n=>n.locked||n.hidden):false
 return {
  nodeCount:ed.nodes.length,
  unlockedCount:unlocked.length,
  unlockedSameParent:!!unlocked[0]?.parent&&unlocked.every(n=>n.parent===unlocked[0].parent),
  unlockedHasParent:unlocked.some(n=>n.parent),
  selected,
  selGroup,
  siblings,
  lockedByAncestor,
  hasClipboard:ed.hasClipboard(),
  canSaveBlock:ed.canSaveBlock
 }
}

function captionFor(s:MenuSnapshot){
 if(!s.nodeCount)return {title:'画板',locked:false}
 if(s.nodeCount>1){
  const locked=s.unlockedCount<s.nodeCount
  return {title:`已选 ${s.nodeCount} 项`,locked}
 }
 if(s.selected){
  return {title:s.selected.name||'组件',locked:s.selected.locked||s.lockedByAncestor}
 }
 return {title:'选区',locked:false}
}

export function ContextMenu({
 ed,
 session,
 reset,
 onOpened,
 onClose,
 onExited
}:{
 ed:Editor
 session:ContextSession
 reset:()=>void
 onOpened:(id:number)=>void
 onClose:(reason:'escape'|'outside'|'action',opts?:{restoreFocus?:boolean})=>void
 onExited:(id:number)=>void
}){
 const rootRef=useRef<HTMLDivElement>(null)
 const drawerRef=useRef<HTMLDivElement>(null)
 const bodyRef=useRef<HTMLDivElement>(null)
 const reduced=prefersReducedMotion()
 const [entered,setEntered]=useState(reduced||session.phase==='open')
 const [layout,setLayout]=useState<MenuLayout>(()=>computeContextLayout(
  {x:session.x,y:session.y},
  {w:MENU_WIDTH,h:340},
  {w:typeof window!=='undefined'?window.innerWidth:1440,h:typeof window!=='undefined'?window.innerHeight:900},
  session.anchorRect
 ))

 // Freeze menu items during closing so deleting/deselecting never morphs the retracting drawer.
 const liveSnap=captureSnapshot(ed)
 const frozenRef=useRef<MenuSnapshot>(liveSnap)
 if(session.phase!=='closing')frozenRef.current=liveSnap
 const snap=session.phase==='closing'?frozenRef.current:liveSnap
 const caption=captionFor(snap)

 // Measure real menu dimensions synchronously before paint to eliminate jumps and guarantee viewport bounds.
 useLayoutEffect(()=>{
  const measure=()=>{
   const drawer=drawerRef.current
   const body=bodyRef.current
   if(!drawer)return
   const w=Math.ceil(drawer.offsetWidth)||MENU_WIDTH
   const h=Math.ceil(body?body.scrollHeight+2:drawer.scrollHeight)||320
   const next=computeContextLayout(
    {x:session.x,y:session.y},
    {w,h},
    {w:window.innerWidth,h:window.innerHeight},
    session.anchorRect
   )
   setLayout(prev=>prev.x===next.x&&prev.y===next.y&&prev.maxH===next.maxH&&prev.dir===next.dir&&prev.side===next.side&&prev.align===next.align?prev:next)
  }
  measure()
  window.addEventListener('resize',measure)
  return ()=>window.removeEventListener('resize',measure)
 },[session.id,session.x,session.y,session.anchorRect,snap.nodeCount,snap.unlockedCount,snap.selected?.id,snap.selected?.locked])

 // Start opening transition on next animation frame after committing initial closed pose.
 useEffect(()=>{
  if(reduced||session.phase==='open'){
   setEntered(true)
   return
  }
  if(session.phase!=='opening')return
  if(drawerRef.current)void drawerRef.current.getBoundingClientRect()
  const raf=requestAnimationFrame(()=>setEntered(true))
  const fallback=window.setTimeout(()=>onOpened(session.id),OPEN_FALLBACK_MS)
  return ()=>{cancelAnimationFrame(raf);window.clearTimeout(fallback)}
 },[session.id,session.phase,reduced,onOpened])

 // Handle closing completion (including instant cancel if dismissed before first frame entered).
 useEffect(()=>{
  if(session.phase!=='closing')return
  if(reduced||!entered){
   onExited(session.id)
   return
  }
  const fallback=window.setTimeout(()=>onExited(session.id),CLOSE_FALLBACK_MS)
  return ()=>window.clearTimeout(fallback)
 },[session.id,session.phase,entered,reduced,onExited])

 // Focus management on open: focus first enabled item when keyboard-triggered, else focus menu container.
 useEffect(()=>{
  if(session.phase==='closing')return
  const root=rootRef.current
  if(!root)return
  if(session.viaKeyboard){
   const first=root.querySelector<HTMLElement>('[role=menuitem]:not(:disabled)')
   if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'nearest',inline:'nearest'});return}
  }
  root.focus({preventScroll:true})
 },[session.id,session.viaKeyboard])

 // Capture-phase Escape & outside pointerdown across the entire window (including outside canvas).
 useEffect(()=>{
  if(session.phase==='closing')return
  const onPointerDown=(e:PointerEvent)=>{
   const target=e.target instanceof Element?e.target:null
   if(target?.closest('.st-context'))return
   // Right-click inside canvas will be handled seamlessly by Canvas onContextMenu retargeting.
   if(e.button===2&&target?.closest('.st-bed')&&!target.closest('textarea,.st-zoom,.st-caption,.sw-float,.sw-path'))return
   onClose('outside',{restoreFocus:false})
  }
  const onKeyDown=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
    onClose('escape',{restoreFocus:true})
   }
  }
  const onBlur=()=>onClose('outside',{restoreFocus:false})
  window.addEventListener('pointerdown',onPointerDown,true)
  window.addEventListener('keydown',onKeyDown,true)
  window.addEventListener('blur',onBlur)
  return ()=>{
   window.removeEventListener('pointerdown',onPointerDown,true)
   window.removeEventListener('keydown',onKeyDown,true)
   window.removeEventListener('blur',onBlur)
  }
 },[session.phase,onClose])

 const handleTransitionEnd=(e:React.TransitionEvent<HTMLDivElement>)=>{
  if(e.target!==drawerRef.current)return
  if(e.propertyName!=='clip-path'&&e.propertyName!=='transform')return
  if(session.phase==='opening'&&entered)onOpened(session.id)
  else if(session.phase==='closing')onExited(session.id)
 }

 const handleKeyDown=(e:ReactKeyboardEvent<HTMLDivElement>)=>{
  if(session.phase==='closing')return
  if(e.key==='Tab'){
   onClose('outside',{restoreFocus:false})
   return
  }
  if(e.target instanceof HTMLSelectElement)return
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
  const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)'))
  if(!items.length)return
  e.preventDefault()
  e.stopPropagation()
  const active=document.activeElement as HTMLElement|null
  const idx=active?items.indexOf(active):-1
  let next=0
  if(e.key==='Home')next=0
  else if(e.key==='End')next=items.length-1
  else if(e.key==='ArrowDown')next=idx<0?0:(idx+1)%items.length
  else next=idx<0?items.length-1:(idx-1+items.length)%items.length
  const target=items[next]
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'nearest',inline:'nearest'})
 }

 const run=(fn:()=>void,opts?:{opensDialog?:boolean})=>{
  if(session.phase==='closing')return
  onClose('action',{restoreFocus:!opts?.opensDialog})
  fn()
 }

 const {selected,selGroup,siblings,lockedByAncestor}=snap
 const active=entered&&session.phase!=='closing'
 const rootStyle={
  left:layout.x,
  top:layout.y,
  '--ctx-max-h':`${layout.maxH}px`
 } as CSSProperties

 return <div
  ref={rootRef}
  className="st-context"
  role="menu"
  aria-label="画布快捷菜单"
  tabIndex={-1}
  data-state={session.phase}
  data-entered={active?'true':'false'}
  data-dir={layout.dir}
  data-side={layout.side}
  data-align={layout.align}
  data-open-seq={session.id}
  inert={session.phase==='closing'?true:undefined}
  aria-hidden={session.phase==='closing'?true:undefined}
  style={rootStyle}
  onContextMenu={e=>e.preventDefault()}
  onKeyDown={handleKeyDown}
 >
  <div ref={drawerRef} className="st-context-drawer" onTransitionEnd={handleTransitionEnd}>
   <i className="st-context-track" aria-hidden="true"/>
   <div ref={bodyRef} className="st-context-body">
    <div className="st-context-head" aria-hidden="true">
     <span>{caption.title}</span>
     {caption.locked&&<Lock className="st-context-lock"/>}
    </div>
    {snap.nodeCount>0?<>
     {snap.unlockedCount>0?<>
      <button type="button" role="menuitem" onClick={()=>run(ed.copy)}><Copy/><span>复制</span><kbd>Ctrl+C</kbd></button>
      <button type="button" role="menuitem" disabled={!snap.hasClipboard} onClick={()=>run(()=>ed.paste(session.board))}><ClipboardPaste/><span>粘贴</span><kbd>Ctrl+V</kbd></button>
      <button type="button" role="menuitem" onClick={()=>run(ed.clone)}><Layers/><span>创建副本</span><kbd>Ctrl+D</kbd></button>
      {selected&&['text','button','input'].includes(selected.kind)&&<label className="sw-replace">替换组件
       <select aria-label="替换组件" value={selected.kind} onChange={e=>run(()=>ed.replaceBasic(selected,e.target.value as 'text'|'button'|'input'))}>
        <option value="text">文字</option><option value="button">按钮</option><option value="input">输入框</option>
       </select>
      </label>}
      <hr/>
      {snap.unlockedSameParent&&
       <button type="button" role="menuitem" onClick={()=>run(()=>ed.center(false))}><AlignCenter/><span>居中到父容器</span></button>}
      <button type="button" role="menuitem" onClick={()=>run(()=>ed.center(true))}><AlignCenter/><span>{snap.unlockedHasParent?'移至画板中心':'居中到画板'}</span></button>
      {selected&&<>
       <button type="button" role="menuitem" disabled={siblings.at(-1)===selected} onClick={()=>run(()=>ed.reorder(selected,1))}><ArrowUp/><span>上移一层</span></button>
       <button type="button" role="menuitem" disabled={siblings[0]===selected} onClick={()=>run(()=>ed.reorder(selected,-1))}><ArrowDown/><span>下移一层</span></button>
      </>}
      {snap.canSaveBlock&&<button type="button" role="menuitem" onClick={()=>run(ed.saveBlock)}><Group/><span>保存为组合</span></button>}
      {(selGroup||snap.unlockedCount>=2)&&<button type="button" role="menuitem" onClick={()=>run(selGroup?ed.split:ed.bundle)}>{selGroup?<Ungroup/>:<Group/>}<span>{selGroup?'解除编组':'编组'}</span><kbd>{selGroup?'Ctrl+Shift+G':'Ctrl+G'}</kbd></button>}
      {selected&&<>
       <button type="button" role="menuitem" onClick={()=>run(()=>ed.update(selected.id,{locked:!selected.locked}))}>{selected.locked?<Unlock/>:<Lock/>}<span>{selected.locked?'解锁':'锁定'}</span></button>
       <button type="button" role="menuitem" onClick={()=>run(()=>ed.update(selected.id,{hidden:true}))}><EyeOff/><span>隐藏</span></button>
      </>}
      <hr/>
     </>:selected&&!lockedByAncestor?<>
      <button type="button" role="menuitem" onClick={()=>run(()=>ed.update(selected.id,{locked:false}))}><Unlock/><span>解锁</span></button>
      <hr/>
     </>:null}
     <button type="button" role="menuitem" className="is-danger" disabled={!snap.unlockedCount} title={snap.unlockedCount>1?`删除已选 ${snap.unlockedCount} 项`:'删除'} onClick={()=>run(ed.discard)}><Trash2/><span>删除</span><kbd>Del</kbd></button>
    </>:<>
     <button type="button" role="menuitem" disabled={!snap.hasClipboard} onClick={()=>run(()=>ed.paste(session.board))}><ClipboardPaste/><span>粘贴到此位置</span><kbd>Ctrl+V</kbd></button>
     <hr/>
     <button type="button" role="menuitem" onClick={()=>run(()=>ed.add('frame',session.board))}><Frame/><span>新建容器</span><kbd>F</kbd></button>
     <button type="button" role="menuitem" onClick={()=>run(()=>ed.add('text',session.board))}><Type/><span>新建文字</span><kbd>T</kbd></button>
     <button type="button" role="menuitem" onClick={()=>run(()=>ed.add('button',session.board))}><SquareMousePointer/><span>新建按钮</span><kbd>B</kbd></button>
     <hr/>
     <button type="button" role="menuitem" onClick={()=>run(reset)}><Scan/><span>适应窗口</span><kbd>0</kbd></button>
     <button type="button" role="menuitem" onClick={()=>run(()=>ed.show('settings'),{opensDialog:true})}><Settings/><span>设置</span><kbd>Ctrl+,</kbd></button>
    </>}
   </div>
  </div>
 </div>
}
