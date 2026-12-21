import type {Base} from '../index.js'
import {type Surface,action,iconButton,captionBar,clamp,node,decorativeCanvas,textColor} from '../surface.js'
import {painter} from '../paint.js'
import {camera,cleanPoints,cluster,fit,rad,type Camera,type Coord,type MapPoint,type Site} from './geo.js'
import type {MapSkin} from './draw.js'
export type {MapPoint} from './geo.js'

type MapBase=Base & {
 points:readonly MapPoint[]
 selectedId?:string
 onSelect?:(point:MapPoint)=>void
 connect?:boolean
 controls?:boolean
 height?:number
 accent?:string
 label?:string
}
export type MapCardProps=MapBase & {projection?:'flat'|'globe';shape?:'dots'|'tiles';landColor?:string}
export type PhotoMapProps=MapBase & {markerSize?:number}
type Options=MapCardProps & PhotoMapProps

function colors(p:Options,paper:boolean,host:HTMLElement):MapSkin{
 const dark=p.mode==='dark'
 const theme=p.theme??'default'
 const defaultAccent=getComputedStyle(host).getPropertyValue('--lui-accent').trim()||'#6354e5'
 const ocean=dark?paper?'#102639':'#080f23':paper?'#bddee6':'#eff5fc'
 const land=dark?paper?'#243b50':'#386fb9':paper?'#faf6e9':'#8daecc'
 return {
  dark,paper,tiles:p.shape==='tiles',
  background:theme==='lumina'&&!dark?(paper?'#bdd6d3':'#f8f0e2'):ocean,
  line:dark?(paper?'#527693':'#556c9b'):paper?'#92adb3':'#c2cfe4',
  accent:textColor(p.accent,defaultAccent),
  land:textColor(p.landColor,theme==='lumina'&&!dark&&!paper?'#b8a389':theme==='nebula'&&!paper?(dark?'#7253bf':'#afa2d7'):land)
 }
}
function makeMap(photo:boolean):Surface<Options>{
 return {name:photo?'photo-map':'map',mount(layer,initial){
  const host=layer.parentElement!
  const viewport=node('div','lui-map-space')
  const canvas=decorativeCanvas()
  const marks=node('div','lui-map-marks')
  const tools=node('div','lui-map-tools')
  const {row:footer,title,note:caption,previous,next}=captionBar('个地点',step)
  footer.classList.add("lui-map-info")
  const status=node('div','lui-map-empty')
  status.setAttribute('role','status')
  let options=initial,points:MapPoint[]=[],selected='',signature=''
  let view:Camera|undefined,center:Coord|undefined,zoom=1
  let draw:typeof import('./draw.js').draw|undefined,dead=false
  const markerCache=new Map<string,HTMLButtonElement>()
  const plus=iconButton('放大地图','plus',()=>magnify(1.65))
  const minus=iconButton('缩小地图','minus',()=>magnify(1/1.65))
  const home=iconButton('重置地图','center',reset)
  tools.append(plus,minus,home)
  viewport.append(canvas,marks,status,tools)
  layer.append(viewport,footer)
  layer.setAttribute('role','group')
  viewport.setAttribute('role','group')
  viewport.setAttribute('aria-label','地图，方向键移动，加减键缩放，Home 重置')
  const active=()=>points.find(point=>point.id===selected)??points[0]
  const globe=()=>!photo&&options.projection==='globe'
  function reset(){
    center=undefined;zoom=1
    paint.invalidate()
  }
  function magnify(factor:number){
    zoom=clamp(zoom*factor,1,globe()?3:photo?12:9)
    if(zoom===1)center=undefined
    else if(!center&&view)center=view.center
    paint.invalidate()
  }
  function describe(){
   const point=active()
   const count=point?.count
   title.textContent=point?.label??'暂无地点'
   caption.textContent=point?(point.note||(photo&&count!=null?count+' 张照片':Math.abs(point.latitude).toFixed(2)+'°'+(point.latitude>=0?'N':'S')+' · '+Math.abs(point.longitude).toFixed(2)+'°'+(point.longitude>=0?'E':'W'))):'请提供有效经纬度'
   next.hidden=previous.hidden=points.length<2
   status.hidden=points.length>0
   status.textContent=points.length?'':'暂无可显示的坐标'
  }
  function select(p:MapPoint,focus=false){
    if(options.selectedId==null)selected=p.id
    if((focus&&(zoom>1||center))||globe())center=p
    describe()
    paint.invalidate()
    options.onSelect?.(p)
  }
  function step(offset:number){
    if(!points.length)return
    const i=points.indexOf(active())
    select(points[(i+offset+points.length)%points.length],true)
  }
  function activate(site:Site,shown:MapPoint){
    if(site.points.length===1){select(shown);return}
    const ids=new Set(site.points.map(p=>p.id))
    const group=points.filter(p=>ids.has(p.id))
    const current=group.findIndex(p=>p.id===selected)
    const point=group[(current+1)%group.length]
    center=point
    magnify(1.9)
    select(point)
  }
  function markers(v:Camera){
    const size=photo?clamp(options.markerSize??48,24,80,48):18
    const margin=photo?size/2+9:12
    const {sites}=cluster(points,v,photo?size+10:22,margin)
    if(!tools.hidden&&zoom===1&&!gesture){
     // Keep the controls on the least occupied edge of the home view.
     const cost=(right:boolean)=>sites.reduce((n,p)=>n+Number((right?v.width-p.x:p.x)<margin+48&&p.y>v.height-margin-112),0)
     tools.dataset.left=String(cost(false)<cost(true))
    }
    const used=new Set<string>()
    for(const site of sites){
      const current=site.points.find(p=>p.id===selected)
      const shown=current??site.points[0]
      const count=site.points.reduce((sum,p)=>sum+Math.max(1,Math.floor(Number.isFinite(p.count)?p.count!:1)),0)
      const key=JSON.stringify([site.points.map(p=>p.id),shown.id,shown.imageUrl??'',shown.label,count])
      used.add(key)
      let btn=markerCache.get(key)
      if(!btn){
        btn=action(shown.label,'lui-map-point',()=>{})
        if(photo){
          const frame=node('span','lui-map-print')
          const fallback=node('span','lui-map-initial',Array.from(shown.label)[0]??'·')
          frame.append(fallback)
          if(shown.imageUrl){
           const img=node('img','')
           img.alt='';img.decoding='async';img.draggable=false
           img.addEventListener('error',()=>img.remove(),{once:true})
           img.src=shown.imageUrl
           frame.append(img)
          }
          btn.append(frame)
          if(count>1)btn.append(node('span','lui-map-count',String(count)))
        }else if(site.points.length>1){
          btn.append(node('span','lui-map-count',String(site.points.length)))
        }
        markerCache.set(key,btn)
        marks.append(btn)
      }
      btn.onclick=()=>activate(site,shown)
      const label=shown.label+(site.points.length>1?'，'+site.points.length+' 个地点':'')+(photo?'，'+count+' 张照片':'')
      btn.title=label;btn.setAttribute('aria-label',label)
      btn.setAttribute('aria-pressed',String(!!current))
      btn.dataset.point=shown.id;btn.dataset.members=String(site.points.length)
      btn.style.left=site.x+'px';btn.style.top=site.y+'px'
      btn.style.setProperty('--lui-turn',(shown.id.charCodeAt(0)%2?'-5':'5')+'deg')
    }
    for(const [key,btn] of markerCache)if(!used.has(key)){
     if(document.activeElement===btn)viewport.focus({preventScroll:true})
     btn.remove();markerCache.delete(key)
    }
  }
  const paint=painter(canvas,({ctx,width,height})=>{
    const skin=colors(options,photo,host),sphere=globe()
    const homeView=photo?fit(points,width,height,options.markerSize):{longitude:0,latitude:12,scale:Math.min((width-10)/360,(height-8)/150)}
    const origin=center??(sphere?(active()??homeView):homeView)
    const scale=sphere?Math.min(width,height)*.46*rad:homeView.scale
    view=camera(width,height,origin,sphere,Math.max(.01,scale*zoom))
    if(draw)draw(ctx,view,points,skin,options.connect!==false)
    else{ctx.fillStyle=skin.background;ctx.fillRect(0,0,width,height)}
    markers(view)
    minus.disabled=zoom<=1
    plus.disabled=zoom>=(sphere?3:photo?12:9)
    layer.dataset.zoom=zoom.toFixed(2)
  },{onVisible(){
    import('./draw.js').then(mod=>{
      if(dead)return
      draw=mod.draw
      layer.dataset.atlas='ready'
      paint.invalidate()
    }).catch(()=>{if(!dead){layer.dataset.atlas='missing';status.hidden=false;status.textContent='底图未加载'}})
  }})
  let gesture:{x:number;y:number;start:Camera;id:number}|undefined
  function pan(v:Camera,dx:number,dy:number){
    center=v.pan(dx,dy);paint.invalidate()
  }
  viewport.onpointerdown=event=>{
    if(options.controls===false||!view||event.button!==0||!event.isPrimary||(event.target as Element).closest('button'))return
    gesture={x:event.clientX,y:event.clientY,start:view,id:event.pointerId}
    viewport.setPointerCapture(event.pointerId)
  }
  viewport.onpointermove=event=>{
   if(gesture?.id===event.pointerId){
    const rect=viewport.getBoundingClientRect()
    pan(gesture.start,(event.clientX-gesture.x)*viewport.offsetWidth/(rect.width||1),(event.clientY-gesture.y)*viewport.offsetHeight/(rect.height||1))
   }
  }
  viewport.onlostpointercapture=viewport.onpointercancel=viewport.onpointerup=()=>{gesture=undefined}
  viewport.onkeydown=event=>{
    if(!view||options.controls===false||event.target!==viewport)return
    switch(event.key){
     case 'Home':reset();break
     case '+':case '=':magnify(1.65);break
     case '-':magnify(1/1.65);break
     case 'ArrowLeft':pan(view,28,0);break
     case 'ArrowRight':pan(view,-28,0);break
     case 'ArrowUp':pan(view,0,28);break
     case 'ArrowDown':pan(view,0,-28);break
     default:return
    }
    event.preventDefault()
  }
  function update(p:Options){
    const prev=options
    options=p
    points=cleanPoints(p.points??[])
    const key=JSON.stringify(points.map(point=>[point.id,point.latitude,point.longitude]))
    const changed=signature!==key||prev.projection!==p.projection
    signature=key
    if(changed){zoom=1;center=undefined}
    const id=p.selectedId??selected
    selected=points.some(pt=>pt.id===id)?id:points[0]?.id??''
    if(prev.selectedId!==p.selectedId&&(globe()||zoom>1||center))center=active()
    const skin=colors(p,photo,host)
    host.style.setProperty('--lui-marker',clamp(p.markerSize??48,24,80,48)+'px')
    if(p.height!=null)host.style.setProperty('--lui-map-height',clamp(p.height,155,900,270)+'px')
    else host.style.removeProperty('--lui-map-height')
    host.style.setProperty('--lui-pin',skin.accent)
    layer.setAttribute('aria-label',p.label??(photo?'照片地图':'足迹地图'))
    layer.dataset.projection=globe()?'globe':'flat'
    viewport.tabIndex=p.controls===false?-1:0
    tools.hidden=p.controls===false
    viewport.dataset.move=String(p.controls!==false)
    describe()
    paint.invalidate()
  }
  update(initial)
  return {update,destroy(){dead=true;paint.destroy();markerCache.clear()}}
 }}
}
export const mapCard:Surface<MapCardProps>=makeMap(false)
export const photoMap:Surface<PhotoMapProps>=makeMap(true)
