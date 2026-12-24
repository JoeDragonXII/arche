import {type Board,type Layer,type Rect,type XY} from './schema'
import {layer,minimum,uid} from './catalog'
const emptyLayers:readonly Layer[]=[]
export const find=(doc:Board,id?:string|null)=>id?layerIndex(doc).all.get(id):undefined
export const children=(doc:Board,parent:string|null)=>(layerIndex(doc).byParent.get(parent)??emptyLayers).slice()
export const visibleChildren=(doc:Board,parent:string|null)=>layerIndex(doc).visibleByParent.get(parent)??emptyLayers
export const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(value,min))
export const round=(n:number)=>Math.round(n*10)/10
export const rect=(r:Rect):Rect=>({x:round(r.x),y:round(r.y),w:round(r.w),h:round(r.h)})
export function lineage(doc:Board,n:Layer){
 const result=[n]
 if(!n.parent)return result
 const {all}=layerIndex(doc)
 let ancestor=all.get(n.parent)
 while(ancestor){result.push(ancestor);ancestor=ancestor.parent?all.get(ancestor.parent):undefined}
 return result.reverse()
}
export const isLocked=(doc:Board,n:Layer)=>lineage(doc,n).some(item=>item.locked||item.hidden)
export function absolute(doc:Board,n:Layer):Rect{
 const {x,y}=lineage(doc,n).reduce((p,next)=>({x:p.x+next.x,y:p.y+next.y}),{x:0,y:0})
 return {x,y,w:n.w,h:n.h}
}
export const bounds=(doc:Board,nodes:Layer[]):Rect=>{
 const boxes=nodes.map(n=>absolute(doc,n))
 if(!boxes.length)return {x:0,y:0,w:doc.width,h:doc.height}
 const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y))
 return rect({x,y,w:Math.max(...boxes.map(r=>r.x+r.w))-x,h:Math.max(...boxes.map(r=>r.y+r.h))-y})
}
export function roots(doc:Board,ids:string[],editable=true){
 return doc.layers.filter(n=>ids.includes(n.id)&&(!editable||!isLocked(doc,n))&&!lineage(doc,n).slice(0,-1).some(p=>ids.includes(p.id)))
}
export function inside(box:Rect,p:XY){
 return box.x<=p.x&&p.x<=box.x+box.w&&box.y<=p.y&&p.y<=box.y+box.h
}
export function hit(doc:Board,point:XY,parent:string|null=null,includeLocked=false):Layer|undefined{
 for(const n of children(doc,parent).reverse()){
  if(n.hidden||(!includeLocked&&n.locked))continue
  const over=inside(absolute(doc,n),point)
  if(n.kind==='frame'&&(over||!n.clip)){
   const child=hit(doc,point,n.id,includeLocked)
   if(child)return child
  }
  if(over)return n
 }
}
export function frameAt(doc:Board,p:XY){
 const target=hit(doc,p)
 return target?lineage(doc,target).reverse().find(n=>{
  if(n.kind!=='frame'||n.divider||isLocked(doc,n))return false
  const box=absolute(doc,n)
  const inset=Math.min(6,box.w/8,box.h/8)
  return inside({x:box.x+inset,y:box.y+inset,w:box.w-2*inset,h:box.h-2*inset},p)
 }):undefined
}
export function patch(doc:Board,id:string,delta:Partial<Layer>):Board{
 return {...doc,layers:doc.layers.map(item=>{
  if(item.id!==id)return item
  const next={...item,...delta}
  if(delta.w!=null||delta.h!=null||!next.flow)delete next.flowSize
  if(next.basis && (delta.w!=null||delta.h!=null||delta.font!=null))
   next.basis={w:delta.w??next.basis.w,h:delta.h??next.basis.h,font:delta.font??next.basis.font}
  return next
 })}
}
export function subtree(doc:Board,ids:string[]){
 const keys=new Set(ids)
 return doc.layers.filter(n=>lineage(doc,n).some(p=>keys.has(p.id)))
}
export function remove(doc:Board,ids:string[]):Board{
 const items=new Set(subtree(doc,roots(doc,ids).map(n=>n.id)))
 return {...doc,layers:doc.layers.filter(n=>!items.has(n))}
}
export function duplicate(doc:Board,ids:string[],offset=24){
 const original=roots(doc,ids)
 const nodes=subtree(doc,original.map(n=>n.id))
 const keys=new Map(nodes.map(n=>[n.id,uid()]))
 const copies=nodes.map(n=>{
  const child=n.parent&&keys.has(n.parent)
  return {...n,id:keys.get(n.id)!,parent:n.parent?keys.get(n.parent)??n.parent:null,
   ...(child?{}:{slot:undefined,name:(n.name+' 副本').slice(0,120),x:n.x+offset,y:n.y+offset})}
 })
 return {keys,doc:{...doc,layers:[...doc.layers,...copies]},ids:original.map(n=>keys.get(n.id)!)}
}
export function moveLayer(doc:Board,n:Layer,direction:-1|1){
 const siblings=children(doc,n.parent)
 const neighbor=siblings[siblings.indexOf(n)+direction]
 if(!neighbor)return doc
 const layers=doc.layers.map(l=>l===n?neighbor:l===neighbor?n:l)
 return {...doc,layers}
}
export function reparent(doc:Board,n:Layer,parent:Layer|undefined){
 if(isLocked(doc,n)||parent&&(parent.kind!=='frame'||isLocked(doc,parent)||lineage(doc,parent).includes(n)))return doc
 const position=absolute(doc,n),origin=parent?absolute(doc,parent):{x:0,y:0}
 return {...doc,layers:[...doc.layers.filter(l=>l!==n),{...n,slot:undefined,parent:parent?.id??null,x:round(position.x-origin.x),y:round(position.y-origin.y)}]}
}
export function group(doc:Board,ids:string[]){
 const chosen=roots(doc,ids)
 if(chosen.length<2||chosen.some(n=>n.parent!==chosen[0].parent))return
 const box=bounds(doc,chosen)
 const parent=find(doc,chosen[0].parent)
 const origin=parent?absolute(doc,parent):{x:0,y:0}
 const frame=layer('frame',{...box,parent:parent?.id??null,x:round(box.x-origin.x),y:round(box.y-origin.y),name:'组合',radius:0,fill:'transparent',border:0})
 const layers=doc.layers.map(n=>chosen.includes(n)?{...n,parent:frame.id,x:round(n.x-frame.x),y:round(n.y-frame.y)}:n)
 layers.splice(doc.layers.indexOf(chosen.at(-1)!),0,frame)
 return {doc:{...doc,layers},ids:[frame.id]}
}
export function ungroup(doc:Board,n:Layer){
 if(n.kind!=='frame'||isLocked(doc,n))return
 const parts=children(doc,n.id)
 if(!parts.length)return
 const layers=doc.layers.flatMap(item=>item===n?parts.map(child=>({...child,parent:n.parent,x:round(child.x+n.x),y:round(child.y+n.y)})):item.parent===n.id?[]:[item])
 return {doc:{...doc,layers},ids:parts.map(child=>child.id)}
}

export function translate(doc:Board,nodes:Layer[],dx:number,dy:number):Board{
 const set=new Set(nodes.map(n=>n.id))
 return {...doc,layers:doc.layers.map(n=>set.has(n.id)?{...n,x:round(n.x+dx),y:round(n.y+dy)}:n)}
}
/** All deltas are measured against the gesture start, never the preceding frame. */
export function resize(doc:Board,nodes:Layer[],target:Rect,scaleContents:boolean):Board{
 const origin=bounds(doc,nodes)
 const sx=target.w/origin.w,sy=target.h/origin.h
 const scale=(n:Layer,top:boolean)=>{
   const box=absolute(doc,n)
   const min=minimum(n.kind)
   const x=top?n.x+target.x-origin.x+(box.x-origin.x)*(sx-1):n.x*sx
   const y=top?n.y+target.y-origin.y+(box.y-origin.y)*(sy-1):n.y*sy
   const next={...n,x:round(x),y:round(y),w:clamp(round(n.w*sx),min.w,16000),h:clamp(round(n.h*sy),min.h,16000),
     ...(scaleContents&&(!top||Math.abs(sx-sy)<.001)&&['text','button'].includes(n.kind)?{font:clamp(round(n.font*Math.min(sx,sy)),6,512)}:{})}
   if(top&&sx!==1&&n.widthMode)next.widthMode="fixed"
   if(top&&sy!==1&&n.heightMode)next.heightMode="fixed"
   delete next.flowSize
   delete next.basis
   return next
 }
 // An adaptive container measures its children after its own bounds change.
 const targets=new Set(nodes)
 return {...doc,layers:doc.layers.map(n=>{
   if(targets.has(n))return scale(n,true)
   if(scaleContents)for(const ancestor of lineage(doc,n).slice(0,-1).reverse()){
    if(ancestor.flow)return n
    if(targets.has(ancestor))return scale(n,false)
   }
   return n
 })}
}
export type Alignment='left'|'center'|'right'|'top'|'middle'|'bottom'|'space-x'|'space-y'|'width'|'height'
export function align(doc:Board,ids:string[],action:Alignment){
 const nodes=roots(doc,ids)
 if(!nodes.length)return doc
 if(action==='width'||action==='height'){
  const axis=action==='width'?'w':'h'
  const size=Math.max(...nodes.map(n=>n[axis]))
  return {...doc,layers:doc.layers.map(n=>nodes.includes(n)&&n[axis]!==size?
    {...n,[axis]:size,flowSize:undefined,basis:n.basis?{...n.basis,[axis]:size}:undefined}:n)}
 }
 const box=nodes.length>1?bounds(doc,nodes):bounds(doc,doc.layers.filter(n=>n.id===nodes[0].parent))
 const coords=new Map<string,XY>()
 if(action==='space-x'||action==='space-y'){
   if(nodes.length<3)return doc
   const axis=action==='space-x'?'x':'y',side=axis==='x'?'w':'h'
   const sorted=nodes.sort((a,b)=>absolute(doc,a)[axis]-absolute(doc,b)[axis])
   const gap=(box[side]-nodes.reduce((s,n)=>s+n[side],0))/(nodes.length-1)
   let pos=box[axis]
   for(const n of sorted){
    const p=absolute(doc,n)
    coords.set(n.id,{x:n.x,y:n.y,[axis]:round(n[axis]+pos-p[axis])})
    pos+=n[side]+gap
   }
 }else{
  for(const n of nodes){
   const p=absolute(doc,n)
   const x=action==='left'?box.x:action==='center'?box.x+(box.w-p.w)/2:action==='right'?box.x+box.w-p.w:p.x
   const y=action==='top'?box.y:action==='middle'?box.y+(box.h-p.h)/2:action==='bottom'?box.y+box.h-p.h:p.y
   coords.set(n.id,{x:round(n.x+x-p.x),y:round(n.y+y-p.y)})
  }
 }
 return {...doc,layers:doc.layers.map(n=>coords.has(n.id)?{...n,...coords.get(n.id)}:n)}
}

// Editor updates replace layer arrays. Weak keys keep old history collectible.
type LayerIndex={
 all:Map<string,Layer>
 visible:Map<string,Layer>
 byParent:Map<string|null,Layer[]>
 visibleByParent:Map<string|null,Layer[]>
 notes:number
 required:number
 noteCount:number
}
const indexes=new WeakMap<Layer[],LayerIndex>()
export function layerIndex(board:Board){
 const cached=indexes.get(board.layers)
 if(cached)return cached
 const all=new Map<string,Layer>(),visible=new Map<string,Layer>()
 const byParent=new Map<string|null,Layer[]>(),visibleByParent=new Map<string|null,Layer[]>()
 for(const n of board.layers){
  all.set(n.id,n)
  const list=byParent.get(n.parent)
  if(list)list.push(n)
  else byParent.set(n.parent,[n])
  if(n.hidden)continue
  const vlist=visibleByParent.get(n.parent)
  if(vlist)vlist.push(n)
  else visibleByParent.set(n.parent,[n])
 }
 let notes=0,required=0,noteCount=0
 function visit(parent:string|null){
  for(const n of visibleByParent.get(parent)??emptyLayers){
   visible.set(n.id,n)
   const hasNote=n.note.trim().length>0
   if(n.required)required++
   if(hasNote)noteCount++
   if(n.required||hasNote)notes++
   visit(n.id)
  }
 }
 visit(null)
 const index={all,visible,byParent,visibleByParent,notes,required,noteCount}
 indexes.set(board.layers,index)
 return index
}
