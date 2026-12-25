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
function distribution(nodes:Layer[],axis:'x'|'y'){
 if(nodes.length<3)return
 const side=axis==='x'?'w':'h'
 // roots is in layer order. Stable ties must not depend on the order of clicks.
 const sorted=nodes.slice().sort((a,b)=>a[axis]-b[axis])
 const last=sorted[sorted.length-1]
 const free=last[axis]-sorted[0][axis]-sorted.slice(0,-1).reduce((sum,n)=>sum+n[side],0)
 if(free < -1e-8)return
 return {sorted,gap:Math.max(0,free)/(sorted.length-1)}
}

export function layoutSelection(doc:Board,ids:string[],dragging=false){
 const nodes=roots(doc,ids)
 const parentId=nodes[0]?.parent
 const parent=find(doc,parentId)
 // Never operate on just the editable subset or detach children from automatic layout.
 function unavailable(){
  if(dragging)return '请先结束拖动'
  if(!ids.length)return '请先选择图层'
  if(nodes.length!==ids.length){
   if(ids.some(id=>{const n=find(doc,id);return n&&isLocked(doc,n)}))return '选区含锁定或隐藏图层'
   return '选区含不可编辑的图层'
  }
  if(nodes.some(n=>n.parent!==parentId))return '请选择同一容器内的图层'
  if(parentId!==null&&parent?.kind!=='frame')return '所在容器不可编辑'
  if(parent?.flow)return '所在容器已开启自动排列'
 }
 const blocked=unavailable()
 // Moving a fill layer on its stretch axis would also resize it during reflow.
 const x=blocked??(parent?.widthMode!=='hug'&&nodes.some(n=>n.widthMode==='fill')?'选区含宽度填充图层':undefined)
 const y=blocked??(parent?.heightMode!=='hug'&&nodes.some(n=>n.heightMode==='fill')?'选区含高度填充图层':undefined)
 const horizontal=x?undefined:distribution(nodes,'x')
 const vertical=y?undefined:distribution(nodes,'y')
 const many=blocked??(nodes.length<2?'请至少选择 2 个图层':undefined)
 const few=nodes.length<3?'请至少选择 3 个图层':undefined
 const reasons:Record<Alignment,string|undefined>={
  left:x,center:x,right:x,top:y,middle:y,bottom:y,
  'space-x':x??few??(horizontal?undefined:'水平空间不足'),
  'space-y':y??few??(vertical?undefined:'垂直空间不足'),
  width:many,height:many
 }
 const actions=Object.fromEntries(Object.entries(reasons).map(([key,reason])=>[key,!reason])) as Record<Alignment,boolean>
 return {nodes,parent,actions,reasons,horizontal,vertical}
}

export function align(doc:Board,ids:string[],action:Alignment){
 const {nodes,parent,actions,horizontal,vertical}=layoutSelection(doc,ids)
 if(!actions[action])return doc
 const changes=new Map<Layer,Layer>()
 if(action==='width'||action==='height'){
  const axis=action==='width'?'w':'h'
  const size=Math.max(...nodes.map(n=>n[axis]))
  for(const n of nodes)if(n[axis]!==size)changes.set(n,
    {...n,[axis]:size,flowSize:undefined,basis:n.basis?{...n.basis,[axis]:size}:undefined})
 }else{
  const axis=action==='left'||action==='center'||action==='right'||action==='space-x'?'x':'y'
  const side=axis==='x'?'w':'h'
  function move(n:Layer,value:number){
   const pos=round(value+1e-8)
   if(n[axis]!==pos)changes.set(n,{...n,[axis]:pos})
  }
  if(action==='space-x'||action==='space-y'){
   const {sorted,gap}=(axis==='x'?horizontal:vertical)!
   let pos=sorted[0][axis]
   for(let i=1;i<sorted.length-1;i++){
    pos+=sorted[i-1][side]+gap
    move(sorted[i],pos)
   }
  }else{
   // Multi-select shares a local coordinate system. Single selection targets its parent.
   const start=nodes.length>1?Math.min(...nodes.map(n=>n[axis])):0
   const end=nodes.length>1?Math.max(...nodes.map(n=>n[axis]+n[side])):
     parent?.[side]??(axis==='x'?doc.width:doc.height)
   const factor=action==='left'||action==='top'?0:action==='center'||action==='middle'?0.5:1
   // On a 0.1px grid, odd and even tenths can only center to within 0.05px.
   // Re-centering that selection on its rounded bounds would add a spurious move.
   if(factor===0.5&&nodes.length>1){
    const centers=nodes.map(n=>n[axis]+n[side]/2)
    if(Math.max(...centers)-Math.min(...centers)<=0.05+1e-8)return doc
   }
   for(const n of nodes)move(n,start+(end-start-n[side])*factor)
  }
 }
 return changes.size?{...doc,layers:doc.layers.map(n=>changes.get(n)??n)}:doc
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
