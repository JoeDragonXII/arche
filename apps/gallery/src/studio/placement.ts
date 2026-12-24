import type {Layer,Rect,XY} from './schema'
import {clamp,round} from './tree'

// Clicks only. Candidate rows begin at an obstacle's trailing edge.
// Scan intervals in x order instead of trying every pair of layer corners.
export function vacant(area:Rect,box:Rect,items:Layer[],anchor?:Layer):XY|undefined{
 const siblings=items.filter(n=>!n.hidden).sort((a,b)=>a.x-b.x)
 const right=area.w-box.w,bottom=area.h-box.h
 if(right<0||bottom<0||!siblings.length)return
 for(const gap of [16,0]){
  const free=(x:number,y:number)=>x>=0&&x<=right&&y>=0&&y<=bottom&&siblings.every(n=>
   x+box.w+gap<=n.x||y+box.h+gap<=n.y||x>=n.x+n.w+gap||y>=n.y+n.h+gap)
  if(anchor&&siblings.includes(anchor)){
   const x=clamp(anchor.x,0,right),y=clamp(anchor.y,0,bottom)
   const below={x,y:anchor.y+anchor.h+gap},beside={x:anchor.x+anchor.w+gap,y}
   for(const p of (anchor.kind==='button'||anchor.kind==='frame'?[beside,below]:[below,beside]))
    if(free(p.x,p.y))return p
  }
  if(free(box.x,box.y))return {x:box.x,y:box.y}
  const rows=new Set([Math.min(bottom,gap),0,...siblings.map(n=>round(n.y+n.h+gap)).filter(y=>y>=0&&y<=bottom).sort((a,b)=>a-b)])
  for(const y of rows){
   let x=Math.min(right,gap)
   for(const n of siblings){
    if(n.y>=y+box.h+gap||n.y+n.h+gap<=y||n.x+n.w+gap<=x)continue
    if(x+box.w+gap<=n.x)break
    x=n.x+n.w+gap
   }
   if(free(x,y))return {x,y}
  }
 }
}
