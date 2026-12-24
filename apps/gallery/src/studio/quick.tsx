import {variantNames,variantPatch,variants,type Variant} from './variants'
import {useState,type PointerEvent} from 'react'
import {LayoutGrid,Plus,Copy,Lock,MessageSquare,MoreHorizontal,Group,Settings2,AlignHorizontalSpaceAround,AlignVerticalSpaceAround,MoveHorizontal,MoveVertical,Ratio,ChevronRight,Trash2} from 'lucide-react'
import type {Editor} from './editor'
import type {Rect,XY,Layer} from './schema'
import {absolute,children,clamp,patch,lineage} from './tree'
import {vertical} from './flow'
import {gapOf,padOf} from './sizing'
import './quick.css'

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

export function QuickTools({ed,rect,size,point,more}:{ed:Editor;rect:Rect;size:{w:number;h:number};point:(e:{clientX:number;clientY:number})=>XY;more:(x:number,y:number)=>void}){
 const n=ed.selected
 const frame=n?.kind==='frame'&&!n.divider
 const multiple=ed.unlocked.length>1
 const homogeneous=multiple&&ed.unlocked.every(node=>node.kind===ed.unlocked[0].kind)
 const options=n?variants(n):homogeneous&&ed.unlocked[0].kind!=='frame'?variants(ed.unlocked[0]):[]
 const canPack=multiple&&ed.unlocked.every(item=>item.parent===ed.unlocked[0].parent)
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
 const below=rect.y<48
 const margin=multiple?148:116
 const left=clamp(rect.x+rect.w/2,margin,Math.max(margin,size.w-margin))
 const top=clamp(below?rect.y+rect.h+12:rect.y-46,5,Math.max(5,size.h-42))
 if(size.w<210||rect.x+rect.w<0||rect.y+rect.h<0||rect.y>size.h||rect.x>size.w)return null
 const inspect=(notes:boolean)=>{
  ed.inspect(notes?'notes':'properties')
  if(innerWidth<=1050)ed.openSide('right')
  if(notes)requestAnimationFrame(()=>document.querySelector<HTMLTextAreaElement>('textarea[aria-label="用途与交互"]')?.focus())
 }
 return <div className="sw-float" role="toolbar" aria-label="选区操作" style={{left,top}} onPointerDown={e=>e.stopPropagation()}>
  <button title="单击复制，拖动放置副本" aria-label="拖动复制" onClick={e=>{if(!e.detail)ed.clone()}} onPointerDown={e=>{
   let drag:ReturnType<Editor['startCopy']>
   gesture(e,(clientX,clientY)=>{drag??=ed.startCopy();drag?.move(point({clientX,clientY}))},(cancel,moved)=>{
    if(drag)drag.finish(cancel)
    else if(!cancel&&!moved)ed.clone()
   })
  }}><Copy/></button>
  {multiple?<><i className="sw-sep"/>{([['space-x','水平等距',AlignHorizontalSpaceAround],['space-y','垂直等距',AlignVerticalSpaceAround],['width','等宽',MoveHorizontal],['height','等高',MoveVertical]] as const).map(([key,label,Icon])=>
   <button key={key} title={label} aria-label={'选区'+label} disabled={key.startsWith('space')&&ed.unlocked.length<3} onClick={()=>ed.arrange(key)}><Icon/></button>)}
   <i className="sw-sep"/>
   {(canPack||!!options.length)&&layout}
   <button title="编组" aria-label="选区编组" onClick={ed.bundle}><Group/></button>
   <i className="sw-sep"/>
   <button className="is-danger" title="删除 (Delete)" aria-label="删除选区" disabled={!ed.unlocked.length} onClick={ed.discard}><Trash2/></button>
   <button title="更多" aria-label="更多选区操作" onClick={e=>more(e.clientX,e.clientY)}><MoreHorizontal/></button>
  </>:<>
   {!!options.length&&layout}

   <i className="sw-sep"/>
   <button title="属性" aria-label="选区属性" onClick={()=>inspect(false)}><Settings2/></button>
   <button className="sw-note-btn" data-marked={!!(n?.note.trim()||n?.required)||undefined} title="标注" aria-label="选区标注" onClick={()=>inspect(true)}><MessageSquare/></button>
   {n&&<button title="锁定" aria-label="锁定选区" onClick={()=>ed.update(n.id,{locked:true})}><Lock/></button>}
   <i className="sw-sep"/>
   <button className="is-danger" title="删除 (Delete)" aria-label="删除选区" disabled={!ed.unlocked.length} onClick={ed.discard}><Trash2/></button>
   <button title="更多" aria-label="更多选区操作" onClick={e=>more(e.clientX,e.clientY)}><MoreHorizontal/></button>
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
