import type {Board,Layer} from './schema'
import {bounds,clamp,find,resize,round} from './tree'
import {reflow} from './flow'

// Free card contents use local coordinates. Scale them with the card before
// the flow engine measures the group, without changing manual row directions.
function fitCards(board:Board,parent:Layer){
 const cards=board.layers.filter(n=>n.parent===parent.id&&!n.hidden)
 if(parent.flow!=='auto'||parent.layout||cards.length<2||cards.some(n=>n.kind!=='frame'))return board
 const width=Math.max(40,parent.w-16)
 for(const card of cards){
  const size=card.basis??card
  if(size.w<=width||card.flow)continue
  board=resize(board,[card],{x:card.x,y:card.y,w:width,h:round(card.h*width/card.w)},true)
 }
 return board
}

// A compact single-row strip of controls needs room for its input and labels.
// Leave free-form artwork and multi-row groups untouched.
function fitControls(board:Board,source:Board,top:Layer){
 const frame=find(board,top.id)!
 if(frame.kind!=='frame'||frame.flow||frame.h>=44)return board
 const row=source.layers.filter(n=>n.parent===top.id&&!n.hidden).sort((a,b)=>a.x-b.x)
 if(row.length<2||!row.some(n=>n.kind==='input')||
    row.some((n,i)=>!['text','button','input'].includes(n.kind)||n.y>top.h/2||n.y+n.h<top.h/2||
      (i>0&&row[i-1].x+row[i-1].w>n.x)))return board
 const gap=6
 const available=frame.w-(row.length+1)*gap
 const inputCount=row.filter(n=>n.kind==='input').length
 const fixed=row.map(n=>n.kind==='input'?0:Math.max(48,Math.ceil([...n.text].length*12)+(n.icon&&n.icon!=='none'?36:12)))
 const inputWidth=Math.floor((available-fixed.reduce((a,b)=>a+b,0))/inputCount)
 if(inputWidth<64)return board
 let x=gap
 const changes=new Map<string,Partial<Layer>>([[frame.id,{h:44}]])
 row.forEach((n,i)=>{
  const w=fixed[i]||inputWidth
  changes.set(n.id,{x,y:6,w,h:32,font:12})
  x+=w+gap
 })
 return {...board,layers:board.layers.map(n=>changes.has(n.id)?{...n,...changes.get(n.id)}:n)}
}

// Turn a final row of matching free cards into a single column when it
// would otherwise shrink below a usable width. Never disturb overlapping art.
function stackLastRow(source:Board,board:Board,tops:Layer[],pad:number){
 const lastY=Math.max(...tops.map(n=>n.y))
 const row=tops.filter(n=>n.y===lastY).sort((a,b)=>a.x-b.x)
 const first=row[0]
 if(row.length<2||find(board,first.id)!.w>=160||row.some((n,i)=>
    n.kind!=='frame'||n.flow||n.w!==first.w||n.h!==first.h||(i>0&&row[i-1].x+n.w>n.x)))return board
 const above=tops.filter(n=>n.y<lastY)
 if(above.some(n=>n.y+n.h>lastY))return board
 const gap=10
 const start=Math.max(pad,...above.map(n=>{
  const r=find(board,n.id)!
  return r.y+r.h+gap
 }))
 const w=Math.min(first.w,board.width-2*pad)
 const h=Math.floor(Math.min(first.h*w/first.w,(board.height-pad-start+gap)/row.length-gap))
 if(h<120||h<first.h*w/first.w*.8)return board
 const replacements=new Map<string,Layer>()
 row.forEach((card,i)=>{
  const resized=resize(source,[card],{x:(board.width-w)/2,y:start+i*(h+gap),w,h},true)
  resized.layers.forEach((n,index)=>{if(n!==source.layers[index])replacements.set(n.id,n)})
 })
 return {...board,layers:board.layers.map(n=>replacements.get(n.id)??n)}
}

export function fitBoard(board:Board){
 const tops=board.layers.filter(n=>!n.parent&&!n.hidden&&!n.locked)
 if(!tops.length)return board
 const box=bounds(board,tops)
 const pad=Math.min(16,Math.floor(Math.min(board.width,board.height)*.04))
 const availW=Math.max(40,board.width-pad*2),availH=Math.max(40,board.height-pad*2)
 const scale=Math.min(1,availW/Math.max(1,box.w),availH/Math.max(1,box.h))
 const w=round(box.w*scale),h=round(box.h*scale)
 const x=round(clamp(box.x,pad,Math.max(pad,board.width-pad-w)))
 const y=round(clamp(box.y,pad,Math.max(pad,board.height-pad-h)))
 if(scale===1&&x===box.x&&y===box.y)return board
 let scaled=resize(board,tops,{x,y,w,h},true)
 for(const top of tops)scaled=top.flow?fitCards(scaled,find(scaled,top.id)!):fitControls(scaled,board,top)
 const measured=reflow(scaled)
 // Push only originally separate rows. Preserve intentional overlaps and
 // allow a taller column to grow without moving its neighbouring sidebar.
 const placed:{before:Layer;after:Layer}[]=[]
 for(const before of [...tops].sort((a,b)=>a.y-b.y)){
  const item=find(measured,before.id)!
  let y=item.y
  for(const prev of placed){
   const r=prev.after
   if(prev.before.y+prev.before.h>before.y||r.x>=item.x+item.w||item.x>=r.x+r.w)continue
   const gap=Math.min(8,(before.y-prev.before.y-prev.before.h)*scale)
   y=Math.max(y,r.y+r.h+gap)
  }
  placed.push({before,after:{...item,y:round(y)}})
 }
 const positions=new Map(placed.map(({after})=>[after.id,after]))
 const result={...measured,layers:measured.layers.map(n=>positions.get(n.id)??n)}
 return scale<1?stackLastRow(board,result,tops,pad):result
}
