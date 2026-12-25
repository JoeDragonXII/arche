import {variantNames,variantPatch,variants,type Variant} from './variants'
import {useLayoutEffect,useRef,useState,type KeyboardEvent,type MouseEvent as ReactMouseEvent,type PointerEvent} from 'react'
import {AlignHorizontalDistributeCenter,AlignHorizontalJustifyCenter,AlignHorizontalJustifyEnd,AlignHorizontalJustifyStart,AlignVerticalDistributeCenter,AlignVerticalJustifyCenter,AlignVerticalJustifyEnd,AlignVerticalJustifyStart,ChevronRight,Copy,Group,LayoutGrid,Lock,MessageSquare,MoreHorizontal,MoveHorizontal,MoveVertical,Plus,Ratio,Settings2,Trash2} from 'lucide-react'
import type {Editor} from './editor'
import type {Rect,XY,Layer} from './schema'
import {absolute,children,clamp,patch,lineage,type Alignment} from './tree'
import {vertical} from './flow'
import {gapOf,padOf} from './sizing'
import './quick.css'

type LayoutAwareEditor=Editor&{
 layoutActions?:Record<Alignment,boolean>
 layoutReasons?:Partial<Record<Alignment,string>>
}
export type LayoutActionSpec={key:Alignment;label:string;hint?:string;Icon:typeof AlignHorizontalJustifyStart}
export const alignHorizontalActions:readonly LayoutActionSpec[]=[
 {key:'left',label:'左对齐',Icon:AlignHorizontalJustifyStart},
 {key:'center',label:'水平居中',Icon:AlignHorizontalJustifyCenter},
 {key:'right',label:'右对齐',Icon:AlignHorizontalJustifyEnd}
]
export const alignVerticalActions:readonly LayoutActionSpec[]=[
 {key:'top',label:'顶对齐',Icon:AlignVerticalJustifyStart},
 {key:'middle',label:'垂直居中',Icon:AlignVerticalJustifyCenter},
 {key:'bottom',label:'底对齐',Icon:AlignVerticalJustifyEnd}
]
export const distributeActions:readonly LayoutActionSpec[]=[
 {key:'space-x',label:'水平等距',Icon:AlignHorizontalDistributeCenter},
 {key:'space-y',label:'垂直等距',Icon:AlignVerticalDistributeCenter}
]
export const sizeActions:readonly LayoutActionSpec[]=[
 {key:'width',label:'等宽',hint:'等宽（按最宽组件）',Icon:MoveHorizontal},
 {key:'height',label:'等高',hint:'等高（按最高组件）',Icon:MoveVertical}
]
export function layoutActionState(ed:Editor,action:Alignment){
 const aware=ed as LayoutAwareEditor
 if(aware.layoutActions){
  const enabled=aware.layoutActions[action]
  return {enabled,reason:enabled?undefined:aware.layoutReasons?.[action]}
 }
 const enabled=action.startsWith('space')?ed.unlocked.length>=3:action==='width'||action==='height'?ed.unlocked.length>1:ed.unlocked.length>0
 const reason=enabled?undefined:action.startsWith('space')?'请至少选择 3 个图层':ed.nodes.length>ed.unlocked.length?'选区含锁定或隐藏图层':undefined
 return {enabled,reason}
}
export function sharedLayoutBlockReason(ed:Editor){
 const left=layoutActionState(ed,'left')
 const top=layoutActionState(ed,'top')
 if(!left.enabled&&!top.enabled&&left.reason&&left.reason===top.reason)return left.reason
 return undefined
}
export function handleToolbarKeyDown(e:KeyboardEvent<HTMLElement>){
 if(e.key==='Escape'){
  e.preventDefault()
  e.stopPropagation()
  document.querySelector<HTMLElement>('.st-bed')?.focus({preventScroll:true})
  return
 }
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 const items=Array.from(e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled)'))
 if(!items.length)return
 const index=items.indexOf(document.activeElement as HTMLElement)
 if(index<0)return
 e.preventDefault()
 e.stopPropagation()
 const next=e.key==='Home'?0:e.key==='End'?items.length-1:(index+(e.key==='ArrowRight'?1:-1)+items.length)%items.length
 items[next].focus()
}

function gesture(e:PointerEvent,move:(x:number,y:number,dx:number,dy:number)=>void,end:(cancel:boolean,drag:boolean)=>void){
 e.stopPropagation()
 if(e.button!==0)return
 const id=e.pointerId
 let dragging=false
 function update(p:globalThis.PointerEvent){
  if(p.pointerId!==id)return
  const dx=p.clientX-e.clientX,dy=p.clientY-e.clientY
  if(!dragging&&Math.hypot(dx,dy)<4)return
  dragging=true
  move(p.clientX,p.clientY,dx,dy)
 }
 function stop(p:Event){
  if('pointerId' in p&&p.pointerId!==id)return
  window.removeEventListener('pointermove',update)
  window.removeEventListener('pointerup',stop)
  window.removeEventListener('pointercancel',stop)
  window.removeEventListener('blur',stop)
  end(p.type!=='pointerup',dragging)
 }
 window.addEventListener('pointermove',update)
 window.addEventListener('pointerup',stop)
 window.addEventListener('pointercancel',stop)
 window.addEventListener('blur',stop)
}

type MoreMenuOptions={rect?:{left:number;right:number;top:number;bottom:number};viaKeyboard?:boolean;trigger?:HTMLElement}
export function QuickTools({ed,rect,size,point,more}:{ed:Editor;rect:Rect;size:{w:number;h:number};point:(e:{clientX:number;clientY:number})=>XY;more:(x:number,y:number,opts?:MoreMenuOptions)=>void}){
 const barRef=useRef<HTMLDivElement>(null)
 const [barSize,setBarSize]=useState({w:0,h:36})
 const n=ed.selected
 const frame=n?.kind==='frame'&&!n.divider
 const multiple=ed.nodes.length>1
 const allEditable=ed.nodes.length>0&&ed.nodes.length===ed.unlocked.length
 const homogeneous=multiple&&allEditable&&ed.unlocked.every(node=>node.kind===ed.unlocked[0].kind)
 const options=n?variants(n):homogeneous&&ed.unlocked[0].kind!=='frame'?variants(ed.unlocked[0]):[]
 const canPack=multiple&&allEditable&&ed.unlocked.every(item=>item.parent===ed.unlocked[0].parent)
 const blockedReason=multiple?sharedLayoutBlockReason(ed):undefined
 const compact=size.w<520
 const stacked=size.w<460
 useLayoutEffect(()=>{
  const el=barRef.current
  if(!el)return
  const measure=()=>{
   const w=Math.ceil(el.offsetWidth),h=Math.ceil(el.offsetHeight)
   setBarSize(prev=>prev.w===w&&prev.h===h?prev:{w,h})
  }
  measure()
  const observer=new ResizeObserver(measure)
  observer.observe(el)
  return ()=>observer.disconnect()
 },[multiple,compact,stacked,!!blockedReason,canPack,options.length])
 const layout=<label className="sw-variants" title={canPack?'组合排列':'布局与变体'}>
  {frame&&n?.flow==='row'?<MoveHorizontal/>:frame&&n?.flow==='column'?<MoveVertical/>:frame&&n?.flow==='auto'?<Ratio/>:<LayoutGrid/>}
  <select aria-label={canPack?'组合排列':'布局与变体'} value="" onChange={e=>{
   const value=e.target.value
   if(!value)return
   ed.inspect('properties')
   if(value==='free'||value==='auto'||value==='row'||value==='column'||value==='grid'){
    if(canPack&&value!=='free')ed.pack(value)
    else if(n)ed.update(n.id,{flow:value==='free'?undefined:value,flowSize:undefined,layout:n.layout??(!n.flow?'wrap':undefined),variant:undefined})
   }else if(n)ed.update(n.id,variantPatch(ed.doc,n,value as Variant))
   else if(homogeneous){
    const selected=new Set(ed.unlocked)
    ed.commit({...ed.doc,layers:ed.doc.layers.map(node=>selected.has(node)?{...node,...variantPatch(ed.doc,node,value as Variant)}:node)})
   }
  }}>
   <option disabled value="">选择形态</option>
   {(frame||canPack)&&<optgroup label="排列">
    {frame&&<option value="free">自由</option>}
    <option value="auto">自动</option><option value="row">横向</option><option value="column">竖向</option><option value="grid">网格</option>
   </optgroup>}
   {options.length>0&&<optgroup label="组件变体">{options.map(v=><option key={v} value={v}>{variantNames[v]}{n?.variant===v?' ✓':''}</option>)}</optgroup>}
  </select>
 </label>
 const pad=8
 const estW=barSize.w||(multiple?(stacked?252:compact?448:478):220)
 const barH=barSize.h||(multiple&&stacked?64:36)
 const minTop=multiple&&typeof window!=='undefined'&&window.innerWidth<=1180?44:pad
 const maxTop=Math.max(minTop,size.h-barH-pad)
 const halfW=Math.min(estW/2,Math.max(0,size.w/2-pad))
 const left=clamp(rect.x+rect.w/2,halfW+pad,Math.max(halfW+pad,size.w-halfW-pad))
 const aboveTop=rect.y-barH-12
 const belowClearTop=rect.y+rect.h+36
 const belowNearTop=rect.y+rect.h+12
 let rawTop=aboveTop
 if(aboveTop<minTop){
  if(belowClearTop<=maxTop)rawTop=belowClearTop
  else if(belowNearTop<=maxTop)rawTop=belowNearTop
  else rawTop=size.h-(rect.y+rect.h)>rect.y-minTop?maxTop:minTop
 }
 const top=clamp(rawTop,minTop,maxTop)
 if(size.w<210||rect.x+rect.w<0||rect.y+rect.h<0||rect.y>size.h||rect.x>size.w)return null
 const inspect=(notes:boolean)=>{
  ed.inspect(notes?'notes':'properties')
  if(innerWidth<=1050)ed.openSide('right')
  if(notes)requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('textarea[aria-label="用途与交互"]')?.focus())
 }
 const renderLayoutButton=({key,label,hint,Icon}:LayoutActionSpec)=>{
  const {enabled,reason}=layoutActionState(ed,key)
  return <button key={key} type="button" title={reason?`${label}（${reason}）`:hint??label} aria-label={'选区'+label} aria-description={reason} data-reason={reason} disabled={!enabled} onClick={()=>ed.arrange(key)}><Icon/></button>
 }
 const copyButton=<button type="button" title={ed.unlocked.length?'单击复制，拖动放置副本':'拖动复制（选区已锁定）'} aria-label="拖动复制" disabled={!ed.unlocked.length} onClick={e=>{if(!e.detail)ed.clone()}} onPointerDown={e=>{
  if(!ed.unlocked.length)return
  let drag:ReturnType<Editor['startCopy']>
  gesture(e,(clientX,clientY)=>{drag??=ed.startCopy();drag?.move(point({clientX,clientY}))},(cancel,moved)=>{
   if(drag)drag.finish(cancel)
   else if(!cancel&&!moved)ed.clone()
  })
 }}><Copy/></button>
 const openMore=(e:ReactMouseEvent<HTMLButtonElement>)=>{
  const r=e.currentTarget.getBoundingClientRect()
  const viaKeyboard=!e.detail
  more(
   viaKeyboard?r.right:e.clientX,
   viaKeyboard?r.top:e.clientY,
   {rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},viaKeyboard,trigger:e.currentTarget}
  )
 }
 const deleteTitle=ed.unlocked.length?(ed.unlocked.length<ed.nodes.length?`删除可编辑的 ${ed.unlocked.length} 项 (Delete)`:'删除 (Delete)'):'删除（所选图层均已锁定）'
 const groupReason=canPack?undefined:allEditable?'请选择同一容器内的图层':'选区含锁定或隐藏图层'
 const alignGroups=<>
  <span className="sw-group" role="group" aria-label="水平对齐">{alignHorizontalActions.map(renderLayoutButton)}</span>
  <i className="sw-sep"/>
  <span className="sw-group" role="group" aria-label="垂直对齐">{alignVerticalActions.map(renderLayoutButton)}</span>
  <i className="sw-sep"/>
  <span className="sw-group" role="group" aria-label="等距分布">{distributeActions.map(renderLayoutButton)}</span>
 </>
 const actionGroups=<>
  <span className="sw-group" role="group" aria-label="等尺寸">{sizeActions.map(renderLayoutButton)}</span>
  <i className="sw-sep"/>
  <span className="sw-group" role="group" aria-label="选区快捷操作">
   {copyButton}
   {(canPack||!!options.length)&&layout}
   <button type="button" title={groupReason?`编组（${groupReason}）`:'编组 (Ctrl+G)'} aria-label="选区编组" aria-description={groupReason} disabled={!canPack} onClick={ed.bundle}><Group/></button>
   <button type="button" className="is-danger" title={deleteTitle} aria-label="删除选区" disabled={!ed.unlocked.length} onClick={ed.discard}><Trash2/></button>
   <button type="button" title="更多" aria-label="更多选区操作" onClick={openMore}><MoreHorizontal/></button>
  </span>
 </>
 return <div ref={barRef} className="sw-float" data-multi={multiple||undefined} data-compact={compact||undefined} data-stacked={stacked||undefined} role="toolbar" aria-label="选区操作" style={{left,top}} onPointerDown={e=>e.stopPropagation()} onKeyDown={handleToolbarKeyDown}>
  {multiple?<>
   {stacked?<>
    <div className="sw-row">{alignGroups}</div>
    <div className="sw-row sw-row-secondary">{actionGroups}</div>
   </>:<div className="sw-row">{alignGroups}<i className="sw-sep"/>{actionGroups}</div>}
   {blockedReason&&<div className="sw-reason" role="status" title={blockedReason}>{blockedReason}</div>}
  </>:<>
   {copyButton}
   {!!options.length&&layout}
   <i className="sw-sep"/>
   <button type="button" title="属性" aria-label="选区属性" onClick={()=>inspect(false)}><Settings2/></button>
   <button type="button" className="sw-note-btn" data-marked={!!(n?.note.trim()||n?.required)||undefined} title="标注" aria-label="选区标注" onClick={()=>inspect(true)}><MessageSquare/></button>
   {n&&<button type="button" title="锁定" aria-label="锁定选区" onClick={()=>ed.update(n.id,{locked:true})}><Lock/></button>}
   <i className="sw-sep"/>
   <button type="button" className="is-danger" title={deleteTitle} aria-label="删除选区" disabled={!ed.unlocked.length} onClick={ed.discard}><Trash2/></button>
   <button type="button" title="更多" aria-label="更多选区操作" onClick={openMore}><MoreHorizontal/></button>
  </>}
 </div>
}

export function Crumbs({ed,scope,enter}:{ed:Editor;scope:Layer;enter:(id:string)=>void}){
 const path=lineage(ed.doc,scope).slice(-3)
 return <div className="sw-path" onPointerDown={e=>e.stopPropagation()}>
 <button onClick={()=>enter('')}>{ed.doc.title}</button>
 {path.map((n,i)=><span key={n.id}><ChevronRight/><button data-current={i===path.length-1||undefined} onClick={()=>enter(n.id)}>{n.name}</button></span>)}
 </div>
}

export function Spacing({ed,n,scale}:{ed:Editor;n:Layer;scale:number}){
 const [edit,setEdit]=useState('')
 const [active,setActive]=useState('')
 const box=absolute(ed.doc,n)
 const items=children(ed.doc,n.id).filter(c=>!c.hidden)
 const col=vertical(n,ed.doc)
 function knob(key:'gap'|'padding',index:number,x:number,y:number,vertical:boolean,value:number){
  const id=key+index
  const label=key==='gap'?'间距':'内边距'
  const style={left:x*scale,top:y*scale}
  const set=(v:number)=>ed.update(n.id,{[key]:clamp(Math.round(v),0,160)})
  if(edit===id)return <input key={id} autoFocus type="number" min="0" max="160" className="sw-knob sw-input" style={style} aria-label={'画布'+label} defaultValue={Math.round(value)}
   onFocus={e=>e.target.select()} onBlur={e=>{setEdit('');if(e.target.value)set(+e.target.value)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/>
  return <button key={id} className="sw-knob" style={style} data-axis={vertical?'y':'x'} data-active={active===id} aria-label={'拖动'+label+(index+1)} title={label+' · 拖动调整，双击输入'}
   onDoubleClick={()=>setEdit(id)}
   onPointerDown={e=>{
    let from:ReturnType<Editor['start']>|undefined
    gesture(e,(_x,_y,dx,dy)=>{
     if(!from){from=ed.start();setActive(id)}
     ed.change(patch(from.doc,n.id,{[key]:clamp(Math.round(value+(vertical?dy:dx)/scale),0,160)}))
    },cancel=>{if(from){ed.end(cancel);setActive('')}})
   }}><span>{Math.round(value)}</span></button>
 }
 const pad=padOf(n)
 return <div className="sw-spacing" onPointerDown={e=>e.stopPropagation()}>
 {knob('padding',0,box.x+box.w*.36,box.y+pad/2,true,pad)}
 {items.slice(1).map((b,i)=>{
  const a=items[i]
  const v=col||b.y>=a.y+a.h
  const gap=v?b.y-a.y-a.h:b.x-a.x-a.w
  if(gap<0)return null
  return knob('gap',i,box.x+(v?b.x+b.w/2:a.x+a.w+gap/2),box.y+(v?a.y+a.h+gap/2:b.y+b.h/2),v,active==='gap'+i?n.gap??gapOf(n):gap)
 })}
 </div>
}

export function RepeatHandles({ed,box,scale}:{ed:Editor;box:Rect;scale:number}){
 const [hint,setHint]=useState<{x:number;y:number;count:number;gap:number}>()
 const first=ed.unlocked[0]
 if(!first||ed.unlocked.some(n=>n.parent!==first.parent))return null
 return <>
 {(['x','y'] as const).map(axis=>{
  const x=axis==='x'
  const label=x?'横向重复':'纵向重复'
  const left=x?(box.x+box.w)*scale+15:box.w*scale<130?(box.x+box.w)*scale-2:(box.x+box.w*.72)*scale
  return <button key={axis} aria-label={label} title={label+' · 单击复制，拖动生成等距副本'} className="sw-repeat"
   style={{left,top:(box.y+box.h*(x?.5:1))*scale+(x?0:16),cursor:x?'ew-resize':'ns-resize'}}
   onPointerDown={e=>{
    let session:ReturnType<Editor['startSeries']>
    gesture(e,(cx,cy,dx,dy)=>{
     session??=ed.startSeries(axis)
     if(session)setHint({x:cx,y:cy,...session.move((x?dx:dy)/scale,0)})
    },(cancel,moved)=>{if(!cancel&&!moved){session=ed.startSeries(axis);session?.move(1,1)}session?.finish(cancel);setHint(undefined)})
   }} onClick={e=>{
    if(!e.detail){const s=ed.startSeries(axis);s?.move(1,1);s?.finish(false)}
   }}><Plus size={12}/></button>
 })}
 {hint&&hint.count>0&&<span className="sw-count" style={{left:hint.x+12,top:hint.y-34}}>+{hint.count} · {hint.gap}px</span>}
 </>
}
