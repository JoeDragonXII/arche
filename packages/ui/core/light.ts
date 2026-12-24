import type {Base} from './index.js'
import {clamp,decorativeCanvas,random,speed,textColor,type Motion,type Surface} from './surface.js'
import {painter} from './paint.js'

export type ParticleGlowProps=Base & Motion & {
 color?:string;density?:number;reach?:number;trigger?:'always'|'hover'
}
const tau=Math.PI*2
function seeds(count:number,seed:number){
 const r=random(seed)
 return Array.from({length:count},()=>({
  position:r(),phase:r(),angle:(r()-.5)*1.18,
  radius:.38+Math.pow(r(),2.2)*1.25,distance:.34+.66*r(),rate:.18+.42*r(),
  twinkle:6+r()*10
 }))
}
function sprite(color:string,dark:boolean){
 const c=document.createElement('canvas')
 c.width=c.height=48
 const ctx=c.getContext('2d')
 if(ctx){
  const bloom=ctx.createRadialGradient(24,24,0,24,24,24)
  if(dark){
   bloom.addColorStop(0,'#ffffff')
   bloom.addColorStop(.12,'color-mix(in srgb,#ffffff 74%,'+color+')')
   bloom.addColorStop(.24,color)
   bloom.addColorStop(.46,'color-mix(in srgb,'+color+' 28%,transparent)')
   bloom.addColorStop(.78,'color-mix(in srgb,'+color+' 8%,transparent)')
   bloom.addColorStop(1,'transparent')
  }else{
   bloom.addColorStop(0,'color-mix(in srgb,'+color+' 86%,#271b58)')
   bloom.addColorStop(.2,color)
   bloom.addColorStop(.44,'color-mix(in srgb,'+color+' 38%,transparent)')
   bloom.addColorStop(.76,'color-mix(in srgb,'+color+' 11%,transparent)')
   bloom.addColorStop(1,'transparent')
  }
  ctx.fillStyle=bloom;ctx.fillRect(0,0,48,48)
 }
 return c
}
function perimeterPoint(pos:number,cw:number,ch:number,rad:number){
 const r=Math.min(rad,cw/2,ch/2)
 const top=Math.max(0,cw-2*r),side=Math.max(0,ch-2*r),arc=Math.PI*.5*r
 const total=2*(top+side)+4*arc
 let s=(pos%1)*total
 if(s<top)return {x:r+s,y:0,nx:0,ny:-1}
 s-=top
 if(s<arc){const a=-Math.PI/2+(s/Math.max(arc,1e-4))*(Math.PI/2);return {x:cw-r+Math.cos(a)*r,y:r+Math.sin(a)*r,nx:Math.cos(a),ny:Math.sin(a)}}
 s-=arc
 if(s<side)return {x:cw,y:r+s,nx:1,ny:0}
 s-=side
 if(s<arc){const a=(s/Math.max(arc,1e-4))*(Math.PI/2);return {x:cw-r+Math.cos(a)*r,y:ch-r+Math.sin(a)*r,nx:Math.cos(a),ny:Math.sin(a)}}
 s-=arc
 if(s<top)return {x:cw-r-s,y:ch,nx:0,ny:1}
 s-=top
 if(s<arc){const a=Math.PI/2+(s/Math.max(arc,1e-4))*(Math.PI/2);return {x:r+Math.cos(a)*r,y:ch-r+Math.sin(a)*r,nx:Math.cos(a),ny:Math.sin(a)}}
 s-=arc
 if(s<side)return {x:0,y:ch-r-s,nx:-1,ny:0}
 s-=side
 const a=Math.PI+(s/Math.max(arc,1e-4))*(Math.PI/2)
 return {x:r+Math.cos(a)*r,y:r+Math.sin(a)*r,nx:Math.cos(a),ny:Math.sin(a)}
}
/** Rounded-perimeter luminous motes with analytic time so paused or
 * reduced-motion previews still present a balanced initial frame. */
export const particleGlow:Surface<ParticleGlowProps>={
 name:'particles',
 mount(layer,initial){
  const root=layer.parentElement!,canvas=decorativeCanvas()
  layer.append(canvas)
  let props=initial,time=0,hover=false,focus=false,ink='',darkMode=true,particle:HTMLCanvasElement
  const particles=seeds(450,4317)
  const render=painter(canvas,({ctx,width:w,height:h,dt,reduced})=>{
    if(props.trigger==='hover'&&!hover&&!focus)return
    const reach=clamp(props.reach??26,8,72,26)
    const cw=Math.max(1,w-2*reach),ch=Math.max(1,h-2*reach)
    const rad=Math.max(0,parseFloat(getComputedStyle(root).borderTopLeftRadius)||0)
    const count=Math.round(clamp(props.density??90,0,particles.length,90))
    const rate=speed(props)
    time+=dt*rate
    const dark=props.mode!=='light'
    ctx.globalCompositeOperation=dark?'lighter':'source-over'
    for(let i=0;i<count;i++){
      const p=particles[i]
      const {x,y,nx,ny}=perimeterPoint(p.position,cw,ch,rad)
      const age=(p.phase+time*p.rate)%1
      const ease=1-Math.pow(1-age,1.85)
      const d=(reach-2)*p.distance*ease
      const sway=d*Math.sin(p.angle)*.62+Math.sin(5*age+tau*p.phase)*age*3.5
      const outward=1.5+d*Math.cos(p.angle)
      const r=(dark?4.9:4.5)*p.radius*(1-.38*age)
      const fade=Math.min(1,age*7,(1-age)*2.6)
      const shimmer=.74+.26*Math.cos(p.twinkle*age+tau*p.phase)
      ctx.globalAlpha=fade*shimmer*(dark?.92:.78)
      ctx.drawImage(particle,reach+x+outward*nx+sway*ny-r,reach+y+outward*ny-sway*nx-r,r*2,r*2)
    }
    return !reduced&&rate>0&&count>0
  })
  const update=(p:ParticleGlowProps)=>{
    props=p
    const fallback={default:'#7c63eb',lumina:'#f0a862',nebula:'#59bfff',dashboard:'#8a73f2'}[p.theme??'default']
    const next=textColor(p.color,fallback)
    const dark=p.mode!=='light'
    if(next!==ink||dark!==darkMode){
      ink=next;darkMode=dark;particle=sprite(next,dark)
      root.style.setProperty('--lui-glow',ink)
    }
    root.style.setProperty('--lui-reach',clamp(p.reach??26,8,72,26)+'px')
    layer.dataset.trigger=p.trigger??'always'
    render.invalidate()
  }
  const controller=new AbortController()
  const options={signal:controller.signal}
  root.addEventListener('pointerenter',()=>{hover=true;render.invalidate()},options)
  root.addEventListener('pointerleave',()=>{hover=false;render.invalidate()},options)
  root.addEventListener('focusin',()=>{focus=true;render.invalidate()},options)
  root.addEventListener('focusout',()=>{focus=false;render.invalidate()},options)
  update(initial)
  return{update,destroy(){controller.abort();render.destroy()}}
 }
}

export type AuroraBackgroundProps=Base & Motion & {
 palette?:'polar'|'dusk'|'sage'|'iris';intensity?:number;stars?:boolean
}
type AuroraPalette={
 base:[string,string]
 ribbons:[string,string,string,string]
}
const darkPalettes:Record<NonNullable<AuroraBackgroundProps['palette']>,AuroraPalette>={
 iris:{base:['#0e1026','#1a183b'],ribbons:['#7c63eb','#4f93ff','#c66dff','#5de2ff']},
 polar:{base:['#071425','#0f2540'],ribbons:['#2cc7d6','#53f0b8','#7c63eb','#7fdfff']},
 dusk:{base:['#1c122a','#341c40'],ribbons:['#f48668','#f5b77c','#d963a9','#8b72f5']},
 sage:{base:['#0c1b20','#173138'],ribbons:['#63c7b2','#7fb2e6','#e7c589','#9de5d5']}
}
const lightPalettes:Record<NonNullable<AuroraBackgroundProps['palette']>,AuroraPalette>={
 iris:{base:['#f7f6ff','#ecefff'],ribbons:['#8d75f5','#6ca8ff','#cb95ff','#7fe1f7']},
 polar:{base:['#f2fbfd','#ebf5ff'],ribbons:['#4ec8d4','#62dfba','#8c7ef2','#8cdfff']},
 dusk:{base:['#fff7f4','#fbf0f8'],ribbons:['#f79e82','#f9c68e','#e286be','#a892f7']},
 sage:{base:['#f3faf8','#edf5f8'],ribbons:['#70cbb7','#8abce6','#ebc98c','#9ee0d2']}
}
/** Smooth layered aurora ribbons with dedicated light and dark color systems. */
export const auroraBackground:Surface<AuroraBackgroundProps>={
 name:'aurora',
 mount(layer,initial){
  const canvas=decorativeCanvas();layer.append(canvas)
  let props=initial,time=0
  const stars=seeds(96,7109)
  const render=painter(canvas,({ctx,width:w,height:h,dt})=>{
   const rate=speed(props)
   time+=dt*rate
   const key=props.palette??({default:'iris',nebula:'iris',lumina:'sage',dashboard:'dusk'} as const)[props.theme??'default']
   const light=props.mode==='light'
   const scheme=(light?lightPalettes:darkPalettes)[key]??(light?lightPalettes.iris:darkPalettes.iris)
   const strength=clamp(props.intensity??.78,0,1,.78)
   const bg=ctx.createLinearGradient(0,0,w*.32,h)
   bg.addColorStop(0,scheme.base[0])
   bg.addColorStop(1,scheme.base[1])
   ctx.fillStyle=bg
   ctx.fillRect(0,0,w,h)

   // 1. Soft atmospheric base clouds for silky depth without vertical banding.
   ctx.globalCompositeOperation=light?'source-over':'screen'
   const clouds=[
    {cx:.22+.12*Math.sin(time*.24),cy:.28+.08*Math.cos(time*.2),rx:.62,ry:.46,rot:-.24,color:scheme.ribbons[0],a:light?.36:.44},
    {cx:.76+.1*Math.cos(time*.21+1.2),cy:.34+.1*Math.sin(time*.18+.6),rx:.58,ry:.42,rot:.28,color:scheme.ribbons[1],a:light?.34:.42},
    {cx:.48+.14*Math.sin(time*.19+2.4),cy:.74+.09*Math.cos(time*.23+1.5),rx:.64,ry:.4,rot:-.16,color:scheme.ribbons[2],a:light?.3:.38},
    {cx:.84+.08*Math.cos(time*.27+3.8),cy:.72+.08*Math.sin(time*.25+2.1),rx:.46,ry:.36,rot:.2,color:scheme.ribbons[3],a:light?.28:.32}
   ]
   for(const c of clouds){
    ctx.save()
    ctx.translate(w*c.cx,h*c.cy)
    ctx.rotate(c.rot)
    ctx.scale(w*c.rx,h*c.ry)
    const grad=ctx.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,'color-mix(in srgb,'+c.color+' '+Math.round(c.a*strength*100)+'%,transparent)')
    grad.addColorStop(.52,'color-mix(in srgb,'+c.color+' '+Math.round(c.a*strength*42)+'%,transparent)')
    grad.addColorStop(1,'transparent')
    ctx.fillStyle=grad
    ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill()
    ctx.restore()
   }

   // 2. Two sweeping silk aurora bands using broad feathered lobes (zero aliasing).
   ctx.globalCompositeOperation=light?'source-over':'lighter'
   const steps=24
   for(let band=0;band<2;band++){
    const phase=time*(.3+band*.09)+band*2.15
    const tint=scheme.ribbons[band===0?3:0]
    const spanX=w*.17,spanY=h*(band===0?.24:.29)
    for(let i=0;i<=steps;i++){
     const t=i/steps
     const env=Math.sin(t*Math.PI)
     const x=w*(-.08+t*1.16)
     const y=h*(.34+band*.24+.11*Math.sin(t*4.2+phase)+.05*Math.cos(t*7.5-phase*.7))
     const tilt=-.28+.18*Math.cos(t*3.8+phase)
     const alpha=(light?.16:.15)*strength*env*(.72+.28*Math.sin(t*5.4-phase))
     ctx.save()
     ctx.translate(x,y)
     ctx.rotate(tilt)
     ctx.scale(spanX,spanY*(.82+.28*Math.sin(t*4.8+phase*.6)))
     const g=ctx.createRadialGradient(0,0,0,0,0,1)
     g.addColorStop(0,'color-mix(in srgb,'+tint+' '+Math.round(alpha*100)+'%,transparent)')
     g.addColorStop(.55,'color-mix(in srgb,'+tint+' '+Math.round(alpha*38)+'%,transparent)')
     g.addColorStop(1,'transparent')
     ctx.fillStyle=g
     ctx.beginPath();ctx.arc(0,0,1,0,tau);ctx.fill()
     ctx.restore()
    }
   }

   // 3. Optional delicate stars.
   if(props.stars!==false){
    ctx.globalCompositeOperation='source-over'
    ctx.fillStyle=light?scheme.ribbons[0]:'#ffffff'
    for(const p of stars){
     const twinkle=.35+.35*Math.cos(time*p.rate*2.6+tau*p.phase)
     ctx.globalAlpha=twinkle*p.distance*(light?.35:.72)
     ctx.beginPath()
     ctx.arc(w*p.position,h*p.phase,.42+.45*p.radius,0,tau)
     ctx.fill()
    }
   }
   return rate>0
  },{fps:24,dpr:1.5})
  return {update(p){props=p;render.invalidate()},destroy:render.destroy}
 }
}
