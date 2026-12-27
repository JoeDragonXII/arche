import {orbShader,progressShader,quantumShader,vertex} from './shaders.js'
import type {EffectClock,FieldStyle} from './model.js'
import type {PaintFrame} from '../paint.js'

type Pass = 'orb'|'quantum'|'progress'
type Program={program:WebGLProgram;uniform:WebGLUniformLocation}
const shaders={orb:orbShader,quantum:quantumShader,progress:progressShader}
function compile(gl:WebGL2RenderingContext,kind:number,source:string){
 const shader=gl.createShader(kind)
 if(!shader)throw Error('No shader')
 gl.shaderSource(shader,source);gl.compileShader(shader)
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
  const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader)
  throw Error(message??'Compilation failed')
 }
 return shader
}
function link(gl:WebGL2RenderingContext,source:string):Program{
 const program=gl.createProgram()
 if(!program)throw Error('No WebGL program')
 try{
  for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]] as const){
   const shader=compile(gl,kind,code)
   gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'Link failed')
  const uniform=gl.getUniformLocation(program,'p[0]')
  if(!uniform)throw Error('Missing uniforms')
  return {program,uniform}
 }catch(err){gl.deleteProgram(program);throw err}
}
// One offscreen drawing surface per module. Each draw copies just its tile
// into the component's 2D canvas before the next draw overwrites it.
// Some compositors read back the entire source even for a cropped drawImage.
// Grow in blocks so small tiles stay cheap and resizing doesn't churn buffers.
const maxWidth=640,maxHeight=384
const capacity=(size:number)=>Math.ceil(size/32)*32
let surface:HTMLCanvasElement|undefined
let context:WebGL2RenderingContext|null|undefined
const programs=new Map<Pass,Program|null>()
const listeners=new Set<()=>void>()
export function subscribe(invalidate:()=>void){
 listeners.add(invalidate)
 return ()=>{listeners.delete(invalidate)}
}
function init(w:number,h:number){
 if(context!==undefined)return context
 const c=surface=document.createElement('canvas')
 c.width=capacity(w);c.height=capacity(h)
 context=c.getContext('webgl2',{alpha:true,antialias:false,depth:false,stencil:false,premultipliedAlpha:false})
 c.addEventListener('webglcontextlost',event=>{
  event.preventDefault()
  programs.clear()
  for(const notify of listeners)notify()
 })
 c.addEventListener('webglcontextrestored',()=>{
  programs.clear()
  for(const notify of listeners)notify()
 })
 return context
}
export function draw(frame:PaintFrame,model:EffectClock,kind:FieldStyle|'orb'){
 const {ctx,width,height,scale}=frame
 const orb=kind==='orb'
 const ratio=Math.min(orb?scale/.535:scale,maxWidth/width,maxHeight/height)
 const w=Math.min(maxWidth,Math.ceil(width*ratio)),h=Math.min(maxHeight,Math.ceil(height*ratio))
 const gl=init(w,h)
 if(!gl||!surface||gl.isContextLost())return false
 const pass:Pass=kind==='wave'||kind==='smoke'?'progress':kind
 let unit=programs.get(pass)
 if(unit===undefined){
  try{unit=link(gl,shaders[pass])}
  catch(error){console.warn('[Archē] WebGL unavailable, using Canvas 2D.',error);unit=null}
  programs.set(pass,unit)
 }
 if(!unit)return false
 if(w>surface.width)surface.width=capacity(w)
 if(h>surface.height)surface.height=capacity(h)
 // Fractional scaling can sample outside the field even without upscaling.
 // Clear reused margins; the orb's crop stays inside its viewport.
 if(!orb&&(w<surface.width||h<surface.height))gl.clear(gl.COLOR_BUFFER_BIT)
 const data=orb?model.orbUniforms(w):model.fieldUniforms(width,height,kind)
 gl.viewport(0,0,w,h);gl.useProgram(unit.program);gl.uniform1fv(unit.uniform,data)
 gl.drawArrays(gl.TRIANGLES,0,3)
 const crop=orb?.55:1
 ctx.drawImage(surface,w*(1-crop)/2,surface.height-h+h*(1-crop)/2,w*crop,h*crop,0,0,width,height)
 return true
}
