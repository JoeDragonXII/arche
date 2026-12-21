import type {Base} from '../index.js'
import {type Surface,type Motion,node,clamp,speed,decorativeCanvas,random} from '../surface.js'
import {painter,type PaintFrame} from '../paint.js'
import {EffectClock,type OrbState,type FieldStyle,titles} from './model.js'

export type {OrbState,FieldStyle}
type Renderer='auto'|'canvas'
type EffectProps=Base & Motion & {state?:OrbState;label?:string;renderer?:Renderer}
export type StatusOrbProps=EffectProps & {diameter?:number}
export type QuantumProgressProps=EffectProps & {value?:number|null;effect?:FieldStyle}
function rgb(c:number[],at:number,alpha=1){
 const channel=(n:number)=>Math.round(clamp(c[at+n],0,1)*255)
 return 'rgba('+channel(0)+','+channel(1)+','+channel(2)+','+alpha+')'
}
function orb2d({ctx,width:w,height:h}:PaintFrame,model:EffectClock){
 const r=Math.min(w,h)*.483,p=model.orb,t=model.orbPhase
 ctx.translate(w/2,h/2);ctx.scale(r,r)
 ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.clip()
 const shell=ctx.createRadialGradient(.1,.28,.04,0,0,1.24)
 shell.addColorStop(0,rgb(p,44));shell.addColorStop(.38,rgb(p,40));shell.addColorStop(.68,rgb(p,36));shell.addColorStop(1,rgb(p,32))
 ctx.fillStyle=shell;ctx.fillRect(-1,-1,2,2)
 for(let i=0;i<5;i++){
  ctx.save()
  ctx.rotate(i*1.37+Math.sin(t*.66+i*.52)*.95+t*.35)
  const y=.3*Math.cos(t+i*.62),wave=ctx.createLinearGradient(-.3,-.6+y,.2,.5+y)
  wave.addColorStop(0,rgb(p,32,0));wave.addColorStop(.78,rgb(p,i%2?32:36,.85))
  wave.addColorStop(1,rgb(p,i%2?40:44,.75))
  ctx.beginPath();ctx.moveTo(-1.3,-1.3);ctx.lineTo(-1.25,.26+y)
  ctx.bezierCurveTo(-.45,-.9+y,.03,1.01+y,1.33,-.28+y);ctx.lineTo(1.3,-1.35);ctx.closePath()
  ctx.fillStyle=wave;ctx.fill()
  ctx.lineWidth=.012;ctx.strokeStyle=rgb(p,48,.32);ctx.stroke()
  ctx.restore()
 }
 ctx.globalCompositeOperation='screen'
 const rim=ctx.createRadialGradient(0,0,0,0,0,1)
 rim.addColorStop(0,rgb(p,48,.56));rim.addColorStop(.63,rgb(p,40,.1));rim.addColorStop(.88,rgb(p,40,.28))
 rim.addColorStop(.985,rgb(p,48,.94));rim.addColorStop(1,rgb(p,44,.48))
 ctx.fillStyle=rim;ctx.fillRect(-1,-1,2,2)
 const highlight=ctx.createRadialGradient(-.48,-.64,.04,-.48,-.64,.48)
 highlight.addColorStop(0,'#ffffffd9');highlight.addColorStop(.42,'#ffffff3f');highlight.addColorStop(1,'#ffffff00')
 ctx.fillStyle=highlight;ctx.fillRect(-1,-1,2,2)
}
let dust:Float32Array|undefined
function field2d({ctx,width:w,height:h}:PaintFrame,m:EffectClock,effect:FieldStyle){
 const t=effect==='quantum'?m.phase:m.fieldPhase
 const colors=effect==='quantum'?m.tint:m.smoke
 const u=m.fieldUniforms(w,h,effect)
 const limit=(m.known?m.front:1)*(1-u[13])+u[13]
 if(!limit||!u[16])return
 ctx.globalAlpha=u[16]
 ctx.beginPath();ctx.rect(0,0,limit*w,h);ctx.clip()
 const light=ctx.createLinearGradient(0,0,limit*w,0)
 light.addColorStop(0,rgb(colors,0,.28))
 light.addColorStop(.76,rgb(colors,3,.51))
 light.addColorStop(1,rgb(colors,6,.78))
 ctx.fillStyle=light;ctx.fillRect(0,0,w,h)
 if(effect==='quantum'){
  if(!dust){
   const r=random(61)
   dust=Float32Array.from({length:1500},r)
  }
  const count=Math.min(500,Math.max(40,Math.floor(w*h/76)))
  const ink=rgb(colors,6)
  ctx.fillStyle=ink
  for(let i=0;i<count;i++){
   const k=i*3
   const x=((dust[k]+t*.055)%1)*w
   const y=(dust[k+1]*h+Math.sin(x/25+t*2)*8+h)%h
   const size=.6+1.4*dust[k+2]
   ctx.globalAlpha=(.33+.22*Math.sin(t*4+i))*(.6+x/w)*u[16]
   ctx.fillRect(x,y,size,size)
  }
 }else{
  for(let i=0;i<7;i++){
   ctx.globalAlpha=.1*u[16]
   ctx.beginPath();ctx.moveTo(0,h)
   const hz=effect==='wave'?8:4
   for(let x=0;x<=w+3;x+=3){
    ctx.lineTo(x,h*(.56+.2*Math.sin(hz*x/w-1.8*t+i*.5)+.14*Math.cos(x*.018+i+t)))
   }
   ctx.lineTo(w,h);ctx.fillStyle=rgb(colors,6);ctx.fill()
   ctx.lineWidth=1;ctx.strokeStyle='#fff';ctx.stroke()
  }
 }
 ctx.globalAlpha=u[16]*(m.known?.6:.22+.14*Math.sin(t*2))
 const edge=ctx.createLinearGradient(Math.max(limit*w-36,0),0,limit*w,0)
 edge.addColorStop(0,rgb(colors,6,0));edge.addColorStop(1,rgb(colors,6))
 ctx.fillStyle=edge;ctx.fillRect(0,0,Math.ceil(limit*w),h)
}
function effectView(orb:boolean):Surface<StatusOrbProps&QuantumProgressProps>{
 return {
 name:orb?'orb':'quantum',
 mount(layer,initial){
  const canvas=decorativeCanvas(),root=layer.parentElement!
  layer.append(canvas)
  const info=node('span','lui-field-label'),amount=node('span','lui-field-number')
  if(!orb)layer.append(info,amount)
  const state=(p:QuantumProgressProps)=>!orb&&Number.isFinite(p.value)&&p.value!>=100?'completed':p.state??(orb?'thinking':'working')
  const model=new EffectClock(state(initial),initial.value)
  let props=initial,loading=false,alive=true
  let gpu:typeof import('./gpu.js')|undefined
  let off:(()=>void)|undefined
  const render=painter(canvas,frame=>{
    const rate=speed(props),freeze=frame.reduced||rate===0
    model.advance(frame.dt*rate,freeze)
    const kind=orb?'orb':props.effect??'quantum'
    if(props.renderer!=='canvas'&&!loading){
     loading=true
     import('./gpu.js').then(module=>{
      if(!alive)return
      gpu=module
      off=module.subscribe(render.invalidate)
      render.invalidate()
     }).catch(()=>{ /* Lazy chunks may be unavailable offline. Use 2D. */ })
    }
    const accelerated=props.renderer!=='canvas'&&gpu?.draw(frame,model,kind)
    const backend=accelerated?'webgl2':'canvas'
    if(layer.dataset.renderer!==backend)layer.dataset.renderer=backend
    if(!accelerated){
     if(orb)orb2d(frame,model)
     else field2d(frame,model,props.effect??'quantum')
    }
    if(!orb&&model.complete)layer.style.setProperty('--lui-finish',String(clamp((model.completion-.78)/.38,0,1)))
    const settled=model.transition>=.42
    return !freeze&&(!settled||(!orb&&model.complete?model.completion<1.4:!['disconnected','unavailable'].includes(model.state)))
  },{fps:30,dpr:1.75})
  const update=(p:StatusOrbProps&QuantumProgressProps)=>{
    props=p;model.set(state(p),p.value)
    const title=p.label??titles[model.index]
    layer.setAttribute('aria-label',title)
    layer.dataset.state=model.state
    if(orb){
     layer.setAttribute('role','img')
     root.style.setProperty('--lui-diameter',clamp(p.diameter??88,16,320,88)+'px')
     root.style.setProperty('--lui-halo',rgb(orbColor(model.index),0,.32))
    }else{
     const value=model.complete?100:model.known?Math.round(model.target*1000)/10:null
     layer.setAttribute('role','progressbar')
     if(value===null)layer.removeAttribute('aria-valuenow')
     else layer.setAttribute('aria-valuenow',String(value))
     info.textContent=title;amount.textContent=value===null?'···':value+'%'
     if(!model.complete)layer.style.removeProperty('--lui-finish')
    }
    render.invalidate()
  }
  update(initial)
  return {update,destroy(){alive=false;off?.();render.destroy()}}
 }
 }
}
import {orb as orbProfiles} from './profiles.js'
function orbColor(index:number){return orbProfiles[index].slice(3,6)}
export const statusOrb:Surface<StatusOrbProps>=effectView(true)
export const quantumProgress:Surface<QuantumProgressProps>=effectView(false)
