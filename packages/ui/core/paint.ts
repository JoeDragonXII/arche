import {clamp} from './surface.js'
export interface PaintFrame {
 ctx:CanvasRenderingContext2D
 width:number
 height:number
 scale:number
 dt:number
 reduced:boolean
 resized:boolean
}
export type Paint=(frame:PaintFrame)=>boolean|void

// Schedule only dirty surfaces, and only while they are visible. Returning true
// from a painter opts in to another frame. Static charts never spin a timer.
type Tick=(now:number)=>void
const queue=new Set<Tick>()
let raf=0
function enqueue(tick:Tick) {
 queue.add(tick)
 if(!raf)raf=requestAnimationFrame(flush)
}
function flush(now:number) {
 raf=0
 const work=[...queue]
 queue.clear()
 for (const tick of work)tick(now)
}
function cancel(tick:Tick) {
 queue.delete(tick)
 if(!queue.size&&raf){cancelAnimationFrame(raf);raf=0}
}

export function painter(canvas:HTMLCanvasElement,paint:Paint,{fps=30,dpr=2,onVisible}:{fps?:number;dpr?:number;onVisible?:()=>void}={}){
 const ctx=canvas.getContext('2d')
 if(!ctx)return {invalidate:()=>{},destroy:()=>{}}
 const media=window.matchMedia('(prefers-reduced-motion: reduce)')
 let alive=true,visible=typeof IntersectionObserver==='undefined',dirty=true,last=0
 let width=0,height=0,scale=0,measure=true,activated=false
 const tick=(now:number)=>{
  if(!alive||!visible||document.hidden||!canvas.isConnected){last=0;return}
  if(!dirty&&last&&now-last+1<1000/fps){enqueue(tick);return}
  let resized=false
  if(measure) {
   measure=false
   const w=canvas.clientWidth,h=canvas.clientHeight
   if(!w||!h){last=0;return}
   // Cap both pixel area and side length for large background surfaces.
   const ratio=Math.min(clamp(window.devicePixelRatio,1,dpr,1),Math.sqrt(2500000/(w*h)),4096/Math.max(w,h))
   if(w!==width||h!==height||scale!==ratio){
    width=w;height=h;scale=ratio;resized=true
    canvas.width=Math.max(1,Math.round(w*ratio))
    canvas.height=Math.max(1,Math.round(h*ratio))
   }
  }
  if(!width||!height)return
  if(!activated){activated=true;onVisible?.()}
  const reduced=media.matches
  const dt=last&&!reduced?clamp((now-last)/1000,0,0.08):0
  dirty=false
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.clearRect(0,0,width,height)
  ctx.save()
  let again
  try {again=paint({ctx,width,height,scale,dt,reduced,resized})}
  finally {ctx.restore()}
  if(again&&!reduced){last=now;enqueue(tick)} else last=0
 }
 function invalidate(){
  dirty=true
  if(alive&&visible&&!document.hidden)enqueue(tick)
 }
 function resize(){measure=true;invalidate()}
 function resume(){
  last=0
  if(document.hidden||!visible)cancel(tick)
  else resize()
 }
 const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(records=>{
   const latest=records.at(-1)
   if(!latest)return
   visible=latest.isIntersecting
   resume()
 }):null
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null
 io?.observe(canvas)
 ro?.observe(canvas)
 media.addEventListener('change',resume)
 window.addEventListener('resize',resize)
 document.addEventListener('visibilitychange',resume)
 invalidate()
 return {
  invalidate,
  destroy(){
    alive=false
    cancel(tick)
    io?.disconnect();ro?.disconnect()
    media.removeEventListener('change',resume)
    window.removeEventListener('resize',resize)
    document.removeEventListener('visibilitychange',resume)
  }
 }
}
