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
  position:r(),phase:r(),angle:(r()-.5)*1.48,
  radius:.45+Math.pow(r(),2)*1.4,distance:.35+.65*r(),rate:.23+.5*r()
 }))
}
function sprite(color:string){
 const c=document.createElement('canvas')
 c.width=c.height=48
 const ctx=c.getContext('2d')
 if(ctx){
  const bloom=ctx.createRadialGradient(24,24,0,24,24,24)
  bloom.addColorStop(0,'#ffffff')
  bloom.addColorStop(.1,'#fffef9')
  bloom.addColorStop(.16,color)
  bloom.addColorStop(.24,'color-mix(in srgb,'+color+' 40%,transparent)')
  bloom.addColorStop(.52,'color-mix(in srgb,'+color+' 13%,transparent)')
  bloom.addColorStop(1,'transparent')
  ctx.fillStyle=bloom;ctx.fillRect(0,0,48,48)
 }
 return c
}
/** Four independent outward emitters, following Lumina's photo wall. Time
 * is analytic so a paused or reduced-motion preview has a full initial frame. */
export const particleGlow:Surface<ParticleGlowProps>={
 name:'particles',
 mount(layer,initial){
  const root=layer.parentElement!,canvas=decorativeCanvas()
  layer.append(canvas)
  let props=initial,time=0,hover=false,focus=false,ink='',particle:HTMLCanvasElement
  const particles=seeds(450,4317)
  const render=painter(canvas,({ctx,width:w,height:h,dt,reduced})=>{
    if(props.trigger==='hover'&&!hover&&!focus)return
    const reach=clamp(props.reach??32,8,72,32)
    const cw=Math.max(1,w-2*reach),ch=Math.max(1,h-2*reach)
    const length=2*(cw+ch)
    const count=Math.round(clamp(props.density??116,0,particles.length,116))
    const rate=speed(props)
    time+=dt*rate
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<count;i++){
      const p=particles[i],pos=p.position*length
      let x,y,nx,ny
      if(pos<cw){x=pos;y=0;nx=0;ny=-1}
      else if(pos<cw+ch){x=cw;y=pos-cw;nx=1;ny=0}
      else if(pos<cw*2+ch){x=2*cw+ch-pos;y=ch;nx=0;ny=1}
      else{x=0;y=length-pos;nx=-1;ny=0}
      const age=(p.phase+time*p.rate)%1
      const d=(reach-2)*p.distance*age
      const sway=d*Math.sin(p.angle)+Math.sin(8*age+tau*p.phase)*age*3
      const outward=1+d*Math.cos(p.angle)
      const r=5.8*p.radius*(1-.33*age)
      ctx.globalAlpha=Math.min(1,age*8,(1-age)*2.7)*(.78+.22*Math.cos(14*age+tau*p.phase))
      ctx.drawImage(particle,reach+x+outward*nx+sway*ny-r,reach+y+outward*ny-sway*nx-r,r*2,r*2)
    }
    return !reduced&&rate>0&&count>0
  })
  const update=(p:ParticleGlowProps)=>{
    props=p
    const fallback={default:'#8b8bff',lumina:'#ffc176',nebula:'#63dfff',dashboard:'#957bf2'}[p.theme??'default']
    const next=textColor(p.color,fallback)
    if(next!==ink){ink=next;particle=sprite(next);root.style.setProperty('--lui-glow',ink)}
    root.style.setProperty('--lui-reach',clamp(p.reach??32,8,72,32)+'px')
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
const palettes={
 polar:['#050e20','#0c2452','#24b8cc','#56ffbc','#8464ff'],
 dusk:['#231537','#502753','#ff955c','#fec084','#e6579c'],
 sage:['#091b21','#1c3943','#96d6c2','#f9cd95','#77a8d8'],
 iris:['#0c0d2a','#231463','#4886ff','#56eaff','#d04dff']
}
export const auroraBackground:Surface<AuroraBackgroundProps>={
 name:'aurora',
 mount(layer,initial){
  const canvas=decorativeCanvas();layer.append(canvas)
  let props=initial,time=0
  const stars=seeds(145,7109)
  const render=painter(canvas,({ctx,width:w,height:h,dt})=>{
   const rate=speed(props)
   time+=dt*rate
   const key=props.palette??({default:'polar',nebula:'iris',lumina:'sage',dashboard:'dusk'} as const)[props.theme??'default']
   const [sky,horizon,blue,green,violet]=palettes[key]??palettes.polar
   const strength=clamp(props.intensity??.85,0,1,.85)
   const bg=ctx.createLinearGradient(0,0,w*.22,h)
   bg.addColorStop(0,sky);bg.addColorStop(1,horizon);ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
   if(props.stars!==false){
     ctx.fillStyle='#fff'
     for(const p of stars){
       ctx.globalAlpha=(.45+.25*Math.cos(time*p.rate*3+tau*p.phase))*p.distance
       ctx.beginPath();ctx.arc(w*p.position,h*p.phase,.54*p.radius,0,tau);ctx.fill()
     }
   }
   // Soft ribbons with short vertical rays. No full-screen blur passes.
   ctx.globalCompositeOperation='lighter'
   const columns=Math.min(340,Math.ceil(w/1.4))
   const unit=w/columns
   for(let j=0;j<3;j++){
    const phase=time*(.32+j*.09)+j*1.7
    const tint=[violet,blue,green][j]
    ctx.save()
    ctx.scale(w,h)
    ctx.transform(1,0,-.22,1,.09,0)
    const layerColors=ctx.createLinearGradient(0,-1,0,.2)
    for(const [stop,alpha] of [[0,0],[.36,.07],[.62,.32],[.76,.66],[.825,.98],[.9,.12],[1,0]])
      layerColors.addColorStop(stop,'color-mix(in srgb,'+tint+' '+(alpha*100)+'%, transparent)')
    ctx.fillStyle=layerColors
    for(let i=-Math.ceil(columns*.18);i<columns*1.18;i++){
      const x=(i+.5)/columns
      const edge=.45+.12*j+.125*Math.sin(5.7*x+phase)+.05*Math.sin(11*x-.7*phase)+.05*Math.cos(2.4*x+phase)
      const ray=.5+.15*Math.sin(x*6.3+phase*.5)+.05*Math.sin(27*x-phase)+.045*Math.sin(x*93+phase)
      const shimmer=.88+.08*Math.sin(174*x-2*phase)+.04*Math.cos(x*400+phase)
      ctx.globalAlpha=strength*shimmer*(.32+.34*Math.sin(2.4*x+.6*phase)**2)
      ctx.save();ctx.translate(x,edge);ctx.scale(1,ray)
      ctx.fillRect(-unit*.86/w,-1,unit*1.72/w,1.2)
      ctx.restore()
    }
    ctx.restore()
   }
   if(props.mode==='light'){
    ctx.globalCompositeOperation='screen';ctx.fillStyle=horizon;ctx.globalAlpha=.4;ctx.fillRect(0,0,w,h)
   }
   return rate>0
  },{fps:24,dpr:1})
  return {update(p){props=p;render.invalidate()},destroy:render.destroy}
 }
}
