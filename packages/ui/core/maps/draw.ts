import {clamp,random} from '../surface.js'
import {type Camera,type MapPoint,type Pixel,wrap,rad} from './geo.js'
import {coast,units} from './coast.js'
type Context=CanvasRenderingContext2D
export type MapSkin={
 dark:boolean;paper:boolean;land:string;accent:string;line:string;background:string;tiles:boolean
}

let land:Path2D|undefined
let mask:Uint8ClampedArray|undefined
const res=3
const dots=new Map<number,Float32Array>()
function landPath(){return land??=new Path2D(coast)}
function earthGrid(spacing:number){
 const cached=dots.get(spacing)
 if(cached)return cached
 if(!mask){
  const canvas=document.createElement('canvas')
  canvas.width=360*res;canvas.height=180*res
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx)return new Float32Array()
  ctx.scale(res/units,res/units)
  ctx.fill(landPath(),'evenodd')
  mask=ctx.getImageData(0,0,canvas.width,canvas.height).data
 }
 const xy:number[]=[]
 for(let lat=90-spacing/2;lat>-90;lat-=spacing){
  for(let lon=-180+spacing/2;lon<180;lon+=spacing){
   const offset=Math.floor((90-lat)*res)*360*res+Math.floor((180+lon)*res)
   if(mask[4*offset+3]>110)xy.push(lon,lat)
  }
 }
 const result=Float32Array.from(xy)
 dots.set(spacing,result)
 return result
}
function sheet(ctx:Context,v:Camera,c:MapSkin){
 ctx.fillStyle=c.land;ctx.strokeStyle=c.line
 const scale=v.scale/units
 ctx.lineWidth=.86/scale
 const margin=Math.ceil(v.width/(720*v.scale))
 for(let offset=-margin;offset<=margin;offset++){
  ctx.save()
  ctx.translate(v.width/2+v.scale*(-180-v.center.longitude+360*offset),v.height/2+v.scale*(v.center.latitude-90))
  ctx.scale(scale,scale)
  ctx.fill(landPath(),'evenodd')
  ctx.stroke(landPath())
  ctx.restore()
 }
}
function grid(ctx:Context,v:Camera,skin:MapSkin){
 const {width:w,height:h,radius:r,scale}=v
 const spacing=scale<1.55?4:scale<2.4?3:scale<4.2?2:scale<7?1.25:1
 const data=earthGrid(spacing)
 const half=clamp(scale*spacing*(skin.tiles?.365:.338),.72,4.5)
 ctx.fillStyle=skin.land
 ctx.beginPath()
 for(let i=0;i<data.length;i+=2){
  const lat=data[i+1]
  if(!v.globe&&lat< -59)continue
  const p=v.project(data[i],lat)
  if(!p||p.x< -half||p.y< -half||p.x>w+half||p.y>h+half)continue
  let b=half
  if(v.globe){
    const depth=Math.max(0,1-((p.x-w/2)**2+(p.y-h/2)**2)/(r*r))
    b*=.38+.62*Math.sqrt(Math.cos(lat*rad)*Math.sqrt(depth))
  }
  ctx.moveTo(p.x+b,p.y)
  if(!skin.tiles)ctx.arc(p.x,p.y,b,0,Math.PI*2)
  else ctx.roundRect(p.x-b,p.y-b,2*b,2*b,b*.44)
 }
 ctx.fill()
}
function graticule(ctx:Context,v:Camera,skin:MapSkin){
 ctx.beginPath()
 const spacing=v.globe?30:[.5,1,2,5,10,15,30,45].find(n=>n*v.scale>=38)??45
 const sample=(vertical:boolean,start:number,end:number,value:number)=>{
  let previous:Pixel|null=null
  for(let x=start;x<=end;x+=3){
   const p=vertical?v.project(value,x):v.project(x,value)
   if(p){
    if(!previous||Math.abs(p.x-previous.x)>v.scale*180)ctx.moveTo(p.x,p.y)
    else ctx.lineTo(p.x,p.y)
   }
   previous=p
  }
 }
 if(v.globe){
  for(let a=-180;a<180;a+=spacing)sample(true,-90,90,a)
  for(let b=-60;b<=60;b+=spacing)sample(false,-180,180,b)
 }else{
  const size=v.scale*spacing
  const x0=v.width/2-v.scale*v.center.longitude,y0=v.height/2+v.scale*v.center.latitude
  for(let x=x0%size;x<v.width;x+=size){ctx.moveTo(x,0);ctx.lineTo(x,v.height)}
  for(let y=y0%size;y<v.height;y+=size){ctx.moveTo(0,y);ctx.lineTo(v.width,y)}
 }
 ctx.strokeStyle=skin.line;ctx.lineWidth=skin.paper?.65:.5;ctx.globalAlpha=skin.paper?.5:.44
 ctx.stroke()
 ctx.globalAlpha=1
}
function routes(ctx:Context,v:Camera,points:readonly MapPoint[],skin:MapSkin){
 ctx.lineWidth=skin.paper?1.55:1.25
 ctx.strokeStyle=skin.accent
 ctx.setLineDash(skin.paper?[4,4]:[3,3])
 ctx.lineCap='round';ctx.globalAlpha=.9
 ctx.beginPath()
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  if(!v.globe){
   const p=v.project(a.longitude,a.latitude)!
   const dx=wrap(b.longitude-a.longitude)*v.scale,dy=(a.latitude-b.latitude)*v.scale
   const lift=Math.min(58,Math.abs(dx)*.26+Math.abs(dy)*.08)
   // Wrap the shortest route, not a line across the entire map.
   for(const shift of [-360,0,360]){
    const x=p.x+shift*v.scale
    ctx.moveTo(x,p.y)
    ctx.quadraticCurveTo(x+dx/2-Math.sign(dy)*Math.min(12,Math.abs(dy)*.15),p.y+dy/2-lift,x+dx,p.y+dy)
   }
  }else{
   const vector=(pt:MapPoint)=>{const lat=pt.latitude*rad,lon=pt.longitude*rad;return [Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)]}
   const u=vector(a),z=vector(b)
   let pen=false
   for(let n=0;n<=48;n++){
    const t=n/48
    const x=u[0]*(1-t)+z[0]*t,y=u[1]*(1-t)+z[1]*t,h=u[2]*(1-t)+z[2]*t
    const p=v.project(Math.atan2(y,x)/rad,Math.atan2(h,Math.hypot(x,y))/rad)
    if(p){if(pen)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y)}
    pen=Boolean(p)
   }
  }
 }
 ctx.stroke()
}
export function draw(ctx:Context,v:Camera,points:readonly MapPoint[],skin:MapSkin,connect:boolean){
 const {width:w,height:h,radius:r}=v
 ctx.fillStyle=skin.background;ctx.fillRect(0,0,w,h)
 if(skin.dark&&!skin.paper){
  const stars=random(897)
  const haze=ctx.createRadialGradient(w*.48,h*.3,0,w*.5,h*.5,w*.63)
  haze.addColorStop(0,'#414da746');haze.addColorStop(1,'#151c4400')
  ctx.fillStyle=haze;ctx.fillRect(0,0,w,h)
  for(let i=0;i<94;i++){
   ctx.fillStyle=i%4===0?'#e1e1ff91':'#86befe6a'
   const size=.4+.95*stars()
   ctx.fillRect(stars()*w,stars()*h,size,size)
  }
 }
 if(v.globe){
  ctx.beginPath();ctx.arc(w/2,h/2,r,0,Math.PI*2)
  ctx.shadowColor=skin.land;ctx.shadowBlur=26
  ctx.fillStyle=skin.dark?'#0a1940':'#fafcff'
  ctx.fill();ctx.shadowBlur=0
  ctx.strokeStyle=skin.line;ctx.stroke();ctx.clip()
 }
 if(skin.paper)sheet(ctx,v,skin)
 graticule(ctx,v,skin)
 if(!skin.paper)grid(ctx,v,skin)
 if(v.globe){
  const depth=ctx.createRadialGradient(w/2-r*.3,h/2-r*.4,r*.2,w/2,h/2,r)
  depth.addColorStop(0,'#ffffff22');depth.addColorStop(.65,'#ffffff00')
  depth.addColorStop(.93,'#06103550');depth.addColorStop(1,skin.dark?'#96bffba6':'#849fe57a')
  ctx.fillStyle=depth;ctx.fillRect(0,0,w,h)
 }
 if(connect)routes(ctx,v,points,skin)
}
