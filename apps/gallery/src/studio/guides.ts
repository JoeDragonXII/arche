import type {Board,Layer,Rect,XY} from './schema'
import {absolute,bounds,children,find,round} from './tree'

type Stops={peers:Rect[];xs:number[];ys:number[];tolerance:number}
export type Matched={gaps?:Rect[];x?:number;y?:number}
export function stops(doc:Board,parent:Layer|undefined,ignore:string[],scale:number):Stops{
 const area=parent?absolute(doc,parent):bounds(doc,[])
 const peers=children(doc,parent?.id??null).filter(n=>!n.hidden&&!ignore.includes(n.id))
 const boxes=[area,...peers.map(n=>absolute(doc,n))]
 return {
  peers:boxes.slice(1),
  xs:boxes.flatMap(n=>[n.x,n.x+n.w,n.x+n.w/2]),
  ys:boxes.flatMap(n=>[n.y,n.y+n.h,n.y+n.h/2]),
  tolerance:5/scale
 }
}
export function selectionStops(doc:Board,nodes:Layer[],scale:number){
 if(nodes.some(n=>n.parent!==nodes[0].parent))return
 const parent=find(doc,nodes[0]?.parent)
 return stops(doc,parent,nodes.map(n=>n.id),scale)
}
function closest(values:number[],points:number[],max:number){
 let delta=0,guide:number|undefined
 for(const value of values)for(const point of points){
  const distance=Math.abs(value-point)
  if(distance<max||guide==null&&distance===max){
   max=distance;guide=point;delta=point-value
  }
 }
 return {delta,guide}
}
export function snapPoint(p:XY,s?:Stops){
 if(!s)return {...p,lines:{}}
 const a=closest([p.x],s.xs,s.tolerance),b=closest([p.y],s.ys,s.tolerance)
 return {x:p.x+a.delta,y:p.y+b.delta,lines:{x:a.guide,y:b.guide}}
}
// Only compare adjacent objects that share a row or column with the selection.
function spacing(box:Rect,s:Stops,axis:'x'|'y',align:ReturnType<typeof closest>){
 const size=axis==='x'?'w':'h'
 const across=axis==='x'?'y':'x',breadth=axis==='x'?'h':'w'
 const start=box[axis],length=box[size]
 const end=(n:Rect)=>n[axis]+n[size]
 const peers=s.peers.filter(n=>Math.max(box[across],n[across])<Math.min(box[across]+box[breadth],n[across]+n[breadth]))
 const [left,prev]=peers.filter(n=>end(n)<=start+s.tolerance).sort((a,b)=>end(b)-end(a))
 const [right,next]=peers.filter(n=>n[axis]>=start+length-s.tolerance).sort((a,b)=>a[axis]-b[axis])
 let best=align.guide==null?s.tolerance:Math.abs(align.delta)
 let result:{delta:number;guide?:number;gaps?:Rect[]}=align
 function offer(target:number,gap:number,a:number,b:number,one:Rect,two:Rect){
  const delta=target-start
  if(gap<=0||Math.abs(delta)>best)return
  const lo=Math.max(box[across],one[across],two[across])
  const hi=Math.min(...[box,one,two].map(n=>n[across]+n[breadth]))
  if(hi<=lo)return
  const mid=(lo+hi)/2
  best=Math.abs(delta)
  result={delta,gaps:[a,b].map(pos=>axis==='x'?{x:pos,y:mid,w:gap,h:0}:{x:mid,y:pos,w:0,h:gap})}
 }
 if(left&&prev){
  const gap=left[axis]-end(prev)
  offer(end(left)+gap,gap,end(prev),end(left),prev,left)
 }
 if(right&&next){
  const gap=next[axis]-end(right)
  offer(right[axis]-gap-length,gap,right[axis]-gap,end(right),right,next)
 }
 if(left&&right){
  const gap=(right[axis]-end(left)-length)/2
  offer(end(left)+gap,gap,end(left),right[axis]-gap,left,right)
 }
 return result
}
export function snapMove(area:Rect,dx:number,dy:number,s?:Stops){
 if(!s)return {dx,dy,lines:{}}
 const x=area.x+dx,y=area.y+dy
 const box={...area,x,y}
 const a=spacing(box,s,'x',closest([x,x+area.w,x+area.w/2],s.xs,s.tolerance))
 const b=spacing(box,s,'y',closest([y,y+area.h,y+area.h/2],s.ys,s.tolerance))
 return {dx:round(dx+a.delta),dy:round(dy+b.delta),lines:{x:a.guide,y:b.guide,gaps:[...a.gaps??[],...b.gaps??[]]}}
}
// Snap the manipulated edges. When constrained, choose the closest edge,
// then recompute the other edge from the ratio so the anchor never moves.
export function snapSize(start:XY,end:XY,aspect:number|null,s?:Stops,dir?:number[]){
 const dx=end.x-start.x,dy=end.y-start.y
 const signX=Math.sign(dx)||1,signY=Math.sign(dy)||1
 let width=Math.abs(dx),height=Math.abs(dy)
 if(aspect){
  width=dir?.[0]===0?height*aspect:dir?.[1]===0?width:Math.max(width,height*aspect)
  height=width/aspect
 }
 const x=start.x+width*signX,y=start.y+height*signY
 const a=closest([x],s&&dir?.[0]!==0?s.xs:[],s?.tolerance??0)
 const b=closest([y],s&&dir?.[1]!==0?s.ys:[],s?.tolerance??0)
 if(aspect){
  if(a.guide!=null&&(b.guide==null||Math.abs(a.delta)<=Math.abs(b.delta))){
   width=Math.max(0,width+signX*a.delta);height=width/aspect
  }else if(b.guide!=null){
   height=Math.max(0,height+signY*b.delta);width=height*aspect
  }
 }else{
  width=Math.max(0,width+signX*a.delta);height=Math.max(0,height+signY*b.delta)
 }
 const left=start.x-(signX<0?width:0),top=start.y-(signY<0?height:0)
 const box={x:round(left),y:round(top),w:round(width),h:round(height)}
 const lines={x:a.guide!=null&&Math.abs(start.x+signX*width-a.guide)<.06?a.guide:undefined,y:b.guide!=null&&Math.abs(start.y+signY*height-b.guide)<.06?b.guide:undefined}
 return {box,lines}
}
