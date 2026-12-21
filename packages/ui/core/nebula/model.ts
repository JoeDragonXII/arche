// State profile / shader uniforms adapted from the MIT QuotaView effects model,
// Copyright (c) 2026 Duoasa. No task identifiers, billing state or shared clocks.
import {orb,quantum,seed,smoke} from './profiles.js'
import {clamp} from '../surface.js'
export const states=['thinking','working','compacting','waiting','completed','error','standby','disconnected','unavailable'] as const
export type OrbState=typeof states[number]
export type FieldStyle='quantum'|'wave'|'smoke'
export const titles=['思考中','运行中','整理中','等待中','已完成','异常','待机','已断开','不可用']
const weights:Record<string,number[]>={
 working:[0,1,0,0,-16,1.5,0,1],
 thinking:[0,0,1,0,-.8,1,0,1],
 compacting:[0,0,1,0,-.8,1,0,1],
 waiting:[0,0,0,1,0,1,0,1],
 completed:[0,.3,.4,0,-2,.45,0,1],
 error:[0,0,0,0,0,.38,1,1]
}
function profile(index:number){
 const c=orb[index],out=seed.slice()
 out[3]=c[15]*1.5;out[4]=.535;out[6]=c[16];out[7]=c[17];out[8]=c[18]
 out[14]=c[19];out[15]=9;out[19]=1;out[21]=0
 for(const [i,source] of [0,3,6,9,12,12,6,3].entries()){
  for(let k=0;k<3;k++)out[32+i*4+k]=c[source+k]
  out[35+i*4]=1
 }
 return out
}
const models=states.map((state,i)=>({
 orb:profile(i),tint:quantum[i],smoke:smoke[i],
 motion:weights[state]??[0,0,0,0,0,0,0,.3]
}))
const smooth=(n:number)=>{const x=clamp(n,0,1);return x*x*(3-2*x)}
function mix(from:number[],to:number[],current:number[],t:number){
 for(let i=0;i<current.length;i++)current[i]=from[i]+(to[i]-from[i])*t
}
export class EffectClock {
 state:OrbState='unavailable'
 orb=seed.slice()
 tint=quantum[0].slice()
 smoke=smoke[0].slice()
 motion=weights.working.slice()
 from=this.snapshots()
 phase=0
 fieldPhase=0
 orbPhase=0
 displacement=0
 transition=.42
 completion=0
 target=0
 front=0
 known=false
 private orbValues=new Float32Array(128)
 private values=new Float32Array(55)
 private snapshots(){return {orb:this.orb.slice(),tint:this.tint.slice(),motion:this.motion.slice(),smoke:this.smoke.slice()}}
 constructor(raw:OrbState,value?:number|null){
  this.set(raw,value)
  this.advance(0,true)
 }
 set(raw:OrbState,value?:number|null){
  const state=states.includes(raw)?raw:'unavailable'
  if(state!==this.state){
   this.from=this.snapshots()
   this.transition=0
   this.state=state
   this.completion=0
  }
  this.known=typeof value==='number'&&Number.isFinite(value)
  this.target=this.known?clamp(value!/100,0,1):0
  if(!this.known)this.front=0
 }
 get complete(){return this.state==='completed'}
 get index(){return states.indexOf(this.state)}
 advance(dt:number,freeze:boolean){
  const target=models[this.index]
  if(freeze||this.transition<.42){
   this.transition=freeze?.42:Math.min(.42,this.transition+dt)
   const t=smooth(this.transition/.42)
   mix(this.from.orb,target.orb,this.orb,t)
   mix(this.from.motion,target.motion,this.motion,t)
   mix(this.from.tint,target.tint,this.tint,t)
   mix(this.from.smoke,target.smoke,this.smoke,t)
  }
  if(this.complete)this.completion=freeze?1.4:Math.min(1.4,this.completion+dt)
  this.front=freeze?this.target:this.front+(this.target-this.front)*(1-Math.exp(-5.5*dt))
  if(!freeze){
    this.orbPhase+=dt*this.orb[3]
    this.phase=(this.phase+dt*this.motion[5])%256
    this.fieldPhase=(this.fieldPhase+dt*this.smoke[15])%256
    this.displacement=(this.displacement+dt*this.motion[4])%(4096*2.35)
  }
 }
 orbUniforms(size:number){
  const p=this.orbValues
  p.set(this.orb)
  p[0]=p[1]=size;p[2]=this.orbPhase/Math.max(.0001,p[3])
  return p
 }
 fieldUniforms(w:number,h:number,style:FieldStyle){
  const p=this.values,noise=style==='quantum',colors=noise?this.tint:this.smoke
  p.fill(0)
  p[0]=w;p[1]=h;p[2]=this.front
  p[3]=.5+.5*Math.sin((noise?this.phase:this.fieldPhase*colors[16])*Math.PI*2)*colors[10]
  p[4]=p[5]=noise?this.phase:this.fieldPhase
  p[6]=colors[9];p[7]=colors[11];p[8]=colors[12];p[9]=colors[13];p[10]=colors[14];p[11]=this.known?.01:0
  p[12]=noise?2:style==='wave'?3:0
  p[16]=1
  if(this.complete){
   p[17]=1
   p[13]=1-(1-clamp(this.completion/.42,0,1))**3
   p[14]=Math.sin(Math.PI*clamp((this.completion-.42)/.3,0,1))**2*.18
   p[15]=smooth((this.completion-.36)/.44)*.64
   p[16]=1-smooth((this.completion-.8)/.36)
  }
  for(let i=0;i<4;i++)p[18+i]=this.motion[i]
  p[22]=this.displacement;p[24]=this.phase;p[25]=this.motion[6];p[26]=1;p[27]=this.motion[7];p[28]=Number(this.complete)
  p[54]=p[29]=Number(!this.known&&!this.complete)
  p.set([0,1/3,2/3,1,.5,2/3,5/6,1,19/255,16/255,25/255,1],30)
  for(let i=0;i<3;i++){
   for(let j=0;j<3;j++)p[42+i*4+j]=colors[i*3+j]
   p[45+i*4]=1
  }
  return p
 }
}
