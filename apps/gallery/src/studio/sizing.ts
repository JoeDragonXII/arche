import {minimum} from './catalog'
import type {Layer,Rect} from './schema'
import {round} from './tree'

export const padOf=(n:Layer)=>n.padding??(n.layout?16:8)
export const gapOf=(n:Layer)=>n.gap??(n.layout?12:6)
export const flexible=(n:Layer)=>!!(n.widthMode||n.heightMode||n.padding!=null)
export const cardRow=(items:Layer[])=>items.length>1&&items.every(n=>n.kind==='frame'&&!n.divider)

// Text estimates are independent of DOM measurements and zoom.
export function intrinsic(n:Layer){
 const floor=minimum(n.kind)
 if(!['button','text','input'].includes(n.kind))return {w:n.w,h:n.h}
 const lines=n.text.split('\n'),button=n.kind!=='text'
 const units=Math.max(...lines.map(line=>[...line].reduce((s,c)=>s+(c.charCodeAt(0)>255?1:.6),0)))
 return {w:Math.max(floor.w,Math.ceil(units*n.font)+(button?28:2)+(n.icon&&n.icon!=='none'?24:0)),
 h:Math.max(floor.h,Math.ceil(lines.length*n.font*1.36)+(button?16:0))}
}

export function tracks(parent:Layer,items:Layer[],column:boolean,measure:(n:Layer,r:Rect)=>Layer){
 const pad=padOf(parent),gap=gapOf(parent)
 const boxes=new Map<string,Rect>()
 const hugW=parent.widthMode==='hug',hugH=parent.heightMode==='hug'
 const room=Math.max(1,parent.w-2*pad)
 const cards=parent.flow==='auto'&&cardRow(items)&&!items.some(n=>n.widthMode)
 const autoWrap=parent.flow==='auto'&&!column&&!hugW
 const rows:Layer[][]=[]
 let used=0
 for(const raw of items){
  const size=intrinsic(raw)
  const n={...raw,w:raw.widthMode==='hug'?size.w:raw.w,h:raw.heightMode==='hug'?size.h:raw.h}
  if(n.flow&&(n.widthMode==='hug'||n.heightMode==='hug'))Object.assign(n,measure(n,n))
  const grow=n.widthMode==='fill'||(!n.widthMode&&n.kind==='input')
  const width=cards?Math.min(room,Math.max(180,n.w)):grow&&!hugW?minimum(n.kind).w:n.w
  if(!rows.length||column||autoWrap&&used+gap+width>room+.01){
   rows.push([]);used=0
  }
  const row=rows.at(-1)!
  used+=width+(row.length?gap:0)
  row.push(n)
 }
 const rowHeights:number[]=[]
 let maxW=0
 for(const row of rows){
  // Resolve fill against a definite axis only. A hugging parent uses natural sizes.
  const grows=(n:Layer)=>!hugW&&(cards||n.widthMode==='fill'||(!n.widthMode&&n.kind==='input'))
  const count=row.filter(grows).length
  const fixed=row.reduce((s,n)=>s+(grows(n)?0:n.w),0)
  const share=(room-fixed-gap*(row.length-1))/Math.max(1,count)
  let x=pad,h=1
  for(const n of row){
   const w=grows(n)?Math.max(minimum(n.kind).w,share):n.w
   const r=n.flow?measure(n,{x:0,y:0,w,h:n.h}):{w,h:n.h}
   boxes.set(n.id,{x:round(x),y:0,w:r.w,h:r.h})
   x+=r.w+gap
   h=Math.max(h,n.heightMode==='fill'&&!hugH?minimum(n.kind).h:r.h)
  }
  rowHeights.push(h)
  maxW=Math.max(maxW,x-gap-pad)
 }
 const stretch=rows.map(row=>!hugH&&row.some(n=>n.heightMode==='fill'))
 const fixedH=rowHeights.reduce((s,h,i)=>s+(stretch[i]?0:h),0)
 const shareH=(parent.h-2*pad-gap*(rows.length-1)-fixedH)/Math.max(1,stretch.filter(Boolean).length)
 let y=pad
 rows.forEach((row,i)=>{
  const height=stretch[i]?Math.max(rowHeights[i],shareH):rowHeights[i]
  for(const n of row){
   const box=boxes.get(n.id)!
   if(!hugH&&n.heightMode==='fill')box.h=height
   box.y=round(y+(height-box.h)/2)
  }
  y+=height+gap
 })
 return {w:maxW+2*pad,h:y-gap+pad,boxes}
}

// Use one column width for every row, including the incomplete final row.
export function grid(parent:Layer,items:Layer[],measure:(n:Layer,r:Rect)=>Layer){
 const pad=padOf(parent),gap=gapOf(parent)
 const room=Math.max(1,parent.w-pad*2)
 const min=Math.max(...items.map(n=>n.widthMode==='fixed'?n.w:Math.max(minimum(n.kind).w,Math.min(n.w,160))))
 const cols=Math.max(1,Math.min(items.length,parent.columns??3,Math.floor((room+gap)/(min+gap))))
 const width=round(Math.max(min,(room-gap*(cols-1))/cols))
 const boxes=new Map<string,Rect>()
 let y=pad,maxRight=0
 for(let i=0;i<items.length;i+=cols){
  const row=items.slice(i,i+cols).map(n=>{
   const size=intrinsic(n)
   const w=n.widthMode==='fixed'?n.w:n.widthMode==='hug'?Math.min(size.w,width):width
   const h=n.heightMode==='hug'?size.h:n.h
   const child=n.flow?measure(n,{x:0,y:0,w,h}):{w,h}
   return {n,w:child.w,h:child.h}
  })
  const height=Math.max(...row.map(r=>r.h))
  let x=pad
  for(const {n,w,h} of row){
   boxes.set(n.id,{x:round(x),y:round(y),w,h:n.heightMode==='fill'?height:h})
   x+=Math.max(width,w)+gap
  }
  maxRight=Math.max(maxRight,x-gap)
  y+=height+gap
 }
 return {w:maxRight+pad,h:y-gap+pad,boxes}
}
