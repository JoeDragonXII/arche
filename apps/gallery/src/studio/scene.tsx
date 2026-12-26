import {Lock,Plus,ArrowRight,Download,Trash2,Heart,Search,ListFilter,Share2,Menu,Bell,Settings,Undo2,Redo2,Bold,Italic,Underline,House,User,LayoutGrid,Check,X,Play,Sparkles,ChevronLeft,ChevronRight,Image as ImageIcon} from 'lucide-react'
import {memo,useState, type CSSProperties, type ReactNode} from 'react'
import {AuroraBackground,BeamCard,ParticleGlow,MapCard,PhotoMap,PhotoCompare,PhotoStack,MetricCard,ActivityHeatmap,QuantumProgress,StatusOrb,ShortcutBar,UsageCapsule,StatusBadge,SegmentedControl,FloatingDock,SeatPicker} from '@long/ui/react'
import type {Board,Layer} from './schema'
import {buttonIcon,effectNames} from './names'
import {titleOf} from './catalog'
import './scene.css'
import {photoUrl} from '../previews'
import {SketchLayer} from './wireframes'

type RenderOptions={paused?:boolean;editing?:boolean;sketch?:boolean;assets:Board['assets']}
const photoTitles:Record<string,string>={'shanghai-dusk':'沿江暮色','guangzhou-arcade':'骑楼','hangzhou-canal':'水巷','nanchang-river':'远岸','pearl-river-ferry':'渡口','train-window':'窗外'}
export const source=(id:string,assets:Board['assets'])=>assets[id]??photoUrl(id)
const buttonIcons={plus:Plus,arrow:ArrowRight,download:Download,trash:Trash2,heart:Heart,search:Search,filter:ListFilter,share:Share2,menu:Menu,bell:Bell,settings:Settings,undo:Undo2,redo:Redo2,bold:Bold,italic:Italic,underline:Underline,home:House,user:User,grid:LayoutGrid,check:Check,x:X,play:Play,sparkles:Sparkles,left:ChevronLeft,right:ChevronRight}
function Button({n}:{n:Layer}){
 const [pressed,setPressed]=useState(false)
 const icon=buttonIcon(n)
 const Icon=icon?buttonIcons[icon]:undefined
 const column=n.variant!=='icon'&&!!Icon&&!!n.text&&n.h>n.w&&n.h>=n.font*3
 const align=n.align==='left'?'flex-start':n.align==='right'?'flex-end':'center'
 // Leave room for the icon and wrap labels without distorting either one.
 const labelWidth=Array.from(n.text).reduce((units,c)=>units+(c.charCodeAt(0)>255?1:.62),0)
 const gap=Icon&&n.text?1.58:0
 const horizontal=column?0:gap,vertical=column?gap:0
 const fit=(lines:number)=>Math.min(n.w/(horizontal+labelWidth/lines),n.h/(vertical+lines*1.28))
 const font=n.text&&n.variant!=='icon'?Math.min(n.font,Math.max(11,fit(1),fit(2))):n.font
 return <button type="button" className="ls-btn" aria-label={n.text||n.name} title={n.text||n.name}
  style={{fontSize:font,...(column?{flexDirection:'column',alignItems:align}:{justifyContent:align})}}
  aria-pressed={n.toggle?pressed:undefined} onClick={n.toggle?()=>setPressed(!pressed):undefined}>
  {Icon&&<Icon aria-hidden="true" size={Math.min(n.h*.58,n.w*.7,font*1.16)} strokeWidth={1.9}/>}{n.variant!=='icon'&&n.text&&<span>{n.text}</span>}
 </button>
}
const icons=['⌂','▤','◎','☆','⚙','◈','✉','◷']

// Layout in board pixels, independent of the editor's zoom and the preview viewport.
function Dock({n,choices,index,choose}:{n:Layer;choices:string[];index:number;choose:(index:number)=>void}){
 const p=n.props
 const vertical=p.vertical??n.h>n.w
 const along=(vertical?n.h:n.w)-16
 const across=(vertical?n.w:n.h)-16
 const count=Math.max(1,choices.length)
 // Keep one row/column while the icons fit. In a tight box try balanced lines.
 let line=count,size=0
 const gap=along>=count*38+(count-1)*10?10:6
 for(let lines=1;lines<=count;lines++){
   const perLine=Math.ceil(count/lines)
   const room=Math.floor(Math.min((along+gap)/perLine,(across+gap)/lines)-gap)
   if(room>size){size=room;line=perLine}
   if(size>=30)break
 }
 const iconSize=Math.min(54,size,Math.max(38,Math.floor(across*.6)))
 return <div className="ls-dock" style={{'--ls-line':line} as CSSProperties}>
  <FloatingDock mode={n.mode} theme={n.theme} label={n.name} orientation={vertical?'vertical':'horizontal'}
   className={size<20?'ls-overflow':undefined} iconSize={iconSize} gap={gap}
   material={p.material} magnify={line===count?p.magnify:0}
   items={choices.map((label,i)=>({label,icon:icons[i%icons.length],active:i===index,onClick:()=>choose(i)}))}/>
 </div>
}

function Options({n,choices,index,choose}:{n:Layer;choices:string[];index:number;choose:(index:number)=>void}){
 const [action,indicate]=useState('')
 const p=n.props
 const vertical=p.vertical??n.h>n.w
 const keys=n.kind==='ShortcutBar'
 const count=Math.max(1,choices.length)
 const font=p.size==='lg'?16:p.size==='sm'?12:14
 const width=Math.max(1,n.w-10)
 const height=Math.max(1,n.h-10)
 const chars=Math.min(8,Math.max(2,...choices.map(s=>s.length)))
 const preferredWidth=chars*font+(keys?52:p.compact?12:24)
 const maxColumns=Math.max(1,Math.floor(width/(font*2+(keys?34:8))))
 const maxRows=Math.max(1,Math.floor(height/(font*2)))
 const columns=vertical
  ? Math.min(maxColumns,Math.ceil(count/maxRows))
  : Math.min(count,maxColumns,Math.max(Math.floor(width/preferredWidth),Math.ceil(count/maxRows)))
 const rows=Math.ceil(count/columns)
 const style={
   '--ls-cols':columns,'--ls-rows':rows,
   '--ls-label':Math.max(11,(width/columns-(keys?32:6))/chars)+'px',
   '--ls-col':vertical?Math.floor(index/rows):index%columns,
   '--ls-row':vertical?index%rows:Math.floor(index/columns)
 } as CSSProperties
 const common={size:p.size,mode:n.mode,theme:n.theme,label:n.name}
 return <div className="ls-options" data-column={vertical} data-tight={width/columns<80} style={style}>
  {keys?<ShortcutBar {...common} items={choices.map((label,i)=>({id:label,label,key:String.fromCharCode(65+i)}))} onAction={indicate}/>
    :<SegmentedControl {...common} options={choices.map((label,i)=>({label:<span title={label}>{label}</span>,value:String(i)}))} variant={p.compact?'compact':'pill'} value={String(index)} onChange={v=>choose(Number(v))}/>}
  {action&&<small role="status">{action}</small>}
 </div>
}
function Widget({n,assets,paused}:RenderOptions&{n:Layer}){
 const p=n.props
 const common={size:p.size,mode:n.mode,theme:n.theme}
 const [choice,choose]=useState<number>()
 const [privateMode,hide]=useState<boolean>()
 const photos=(p.images??[]).map((id,i)=>({title:photoTitles[id]??'照片 '+(i+1),src:source(id,assets)}))
 const choices=p.options??[]
 const index=Math.min(choice??p.active??0,choices.length-1)
 switch(n.kind){
 case 'frame':return null
 case 'text':return <span className="ls-copy">{n.text}</span>
 case 'button':return <Button n={n}/>
 case 'input':return <div className="ls-input">{n.variant==='password'?<Lock aria-hidden="true"/>:(!n.variant||n.variant==='search')&&<Search aria-hidden="true"/>}<span>{n.text||'请输入内容…'}</span></div>
 case 'media':return <div className="ls-media" data-placeholder={!n.text}><ImageIcon aria-hidden="true"/><span>{n.text||'图片 / 媒体区域'}</span></div>
 case 'list':return <div className="ls-list">{(choices.length?choices:['列表项一','列表项二','列表项三']).map((label,i)=><div key={i}>{n.variant==='illustrated'&&<ImageIcon aria-hidden="true"/>}<span>{label}</span><ChevronRight aria-hidden="true"/></div>)}</div>
 case 'StatusOrb':return <StatusOrb {...common} state={p.state} speed={p.speed} diameter={Math.min(n.w,n.h)} paused={paused}/>
 case 'QuantumProgress':return <QuantumProgress {...common} label={n.text||undefined} state={p.state} value={p.progress} effect={p.effect} speed={p.speed} paused={paused}/>
 case 'MapCard':
 case 'PhotoMap':{
  const map={...common,points:(p.points??[]).map(pt=>({...pt,imageUrl:pt.image?source(pt.image,assets):undefined})),controls:p.controls,connect:p.connect}
  return n.kind==='MapCard'?<MapCard {...map} projection={p.projection} shape={p.shape}/>:<PhotoMap {...map} markerSize={p.markerSize}/>
 }
 case 'PhotoStack':return <PhotoStack {...common} items={photos}/>
 case 'PhotoCompare':return <PhotoCompare {...common} before={photos[0]??{title:'左图'}} after={photos[1]??{title:'右图'}} position={p.position} view={p.view}/>
 case 'MetricCard':return <MetricCard {...common} label={n.text} values={p.values??[]} unit={p.unit} filled={p.filled}/>
 case 'ActivityHeatmap':return <ActivityHeatmap {...common} label={n.text} unit={p.unit} days={(p.values??[]).map((value,i)=>({date:new Date(Date.UTC(2026,7,31+i)).toISOString().slice(0,10),value}))}/>
 case 'ShortcutBar':
 case 'SegmentedControl':return <Options n={n} choices={choices} index={index} choose={choose}/>
 case 'FloatingDock':return <Dock n={n} choices={choices} index={index} choose={choose}/>
 case 'StatusBadge':return <StatusBadge {...common} state={p.badge??'live'} label={n.text||undefined}/>
 case 'UsageCapsule':return <UsageCapsule {...common} label={n.text} value={p.value} unit={p.unit} limit={p.limit} compact={p.compact} privacy={privateMode??p.privacy} onClick={()=>hide(!(privateMode??p.privacy))}/>
 case 'SeatPicker':return <SeatPicker {...common} defaultSeat={p.selectedSeat??'15A'} confirmLabel={n.text||undefined}/>
 }
}
const Content=memo(Widget)

const opaque=new Set(['MapCard','PhotoMap','PhotoCompare','MetricCard','ActivityHeatmap','QuantumProgress','SeatPicker'])
const primitive=new Set(['frame','text','button','input','media','list'])
function isDarkHex(color:string){
 if(!/^#[0-9a-f]{6}$/i.test(color))return false
 return parseInt(color.slice(1,3),16)*.299+parseInt(color.slice(3,5),16)*.587+parseInt(color.slice(5,7),16)*.114<148
}
function Surface({n,children,paused,editing,sketch,assets,covered,mark,clipPath,boardDark}:RenderOptions&{n:Layer;children:ReactNode;covered:boolean;mark?:number;clipPath?:string;boardDark:boolean}){
 const {
  ParticleGlow:glow,BeamCard:beam,AuroraBackground:sky,
  HoverLift:lift,PressBounce:press,ShimmerSweep:shimmer,
  BorderBeam:borderBeam,GlowPulse:pulse,
  MeshGradient:mesh,DotPulse:dots,
  FadeRise:fadeRise,ScaleReveal:scaleReveal,SkeletonWave:skeleton
 }=n.effects
 const [hover,setHover]=useState(false)
 const widget=!primitive.has(n.kind)
 const fxMode:'light'|'dark'=widget?n.mode:n.fill==='transparent'||n.fill===''?(boardDark?'dark':'light'):isDarkHex(n.fill)?'dark':'light'
 const fxTags=sketch?effectNames.filter(k=>n.effects[k]?.enabled).map(k=>titleOf(k)):[]
 const dur=(base:number,spd:number)=>spd<=0?'0s':(base/Math.max(spd,.05)).toFixed(2)+'s'
 const inside=<div className="ls-inside" style={{overflow:n.clip?'hidden':'visible'}}>
   {!sketch&&sky?.enabled&&<div aria-hidden="true" className="ls-sky" data-overlay={covered||opaque.has(n.kind)} data-trigger={sky.trigger}>
    <AuroraBackground {...sky} mode={fxMode} paused={paused||sky.trigger==='hover'&&!hover}/>
   </div>}
   {!sketch&&mesh?.enabled&&<div aria-hidden="true" className="ls-fx-mesh" data-palette={mesh.palette} data-mode={fxMode}
    style={{'--ls-mesh-a':String(mesh.intensity),'--ls-mesh-dur':dur(12,mesh.speed)} as CSSProperties}/>}
   {!sketch&&dots?.enabled&&<div aria-hidden="true" className="ls-fx-dots" data-mode={fxMode}
    style={{'--ls-dot-c':dots.color,'--ls-dot-gap':dots.density+'px','--ls-dot-a':String(dots.intensity),'--ls-dot-dur':dur(4.4,dots.speed)} as CSSProperties}/>}
   {n.kind!=='frame'&&(!sketch||!widget)&&<div className="ls-leaf" aria-hidden={editing||undefined} inert={editing||undefined}>
    <Content n={n} paused={paused} assets={assets} key={(n.props.active??'')+'-'+(n.props.privacy??'')+'-'+(n.props.selectedSeat??'')}/>
   </div>}
   {sketch&&widget&&<SketchLayer kind={n.kind} name={n.name} options={n.props.options} active={n.props.active} selectedSeat={n.props.selectedSeat} confirmLabel={n.text||undefined}/>}
   {children}
   {!sketch&&shimmer?.enabled&&<div aria-hidden="true" className="ls-fx-shimmer" data-trigger={shimmer.trigger} data-mode={fxMode}
    style={{'--ls-shimmer-c':shimmer.color,'--ls-shimmer-dur':dur(2.4,shimmer.speed)} as CSSProperties}/>}
   {!sketch&&skeleton?.enabled&&<div aria-hidden="true" className="ls-fx-skeleton" data-mode={fxMode}
    style={{'--ls-skel-c':skeleton.color,'--ls-skel-a':String(skeleton.intensity),'--ls-skel-dur':dur(1.85,skeleton.speed)} as CSSProperties}/>}
   {!sketch&&borderBeam?.enabled&&<div aria-hidden="true" className="ls-fx-border-beam" data-trigger={borderBeam.trigger} data-mode={fxMode}
    style={{'--ls-bb-c':borderBeam.color,'--ls-bb-w':borderBeam.width+'px','--ls-bb-dur':dur(4.2,borderBeam.speed)} as CSSProperties}/>}
   {fxTags.length>0&&<div className="ls-fx-badge" aria-hidden="true">✦ {fxTags.join(' · ')}</div>}
   {!sketch&&n.border>0&&<div className="ls-outline" style={{border:n.border+'px solid '+n.stroke}}/>}
 </div>
 const middle=!sketch&&beam?.enabled?<BeamCard className="ls-beam" mode={fxMode} radius={beam.radius} color={beam.color} intensity={beam.intensity}>{inside}</BeamCard>:inside
 const content=!sketch&&glow?.enabled?<ParticleGlow className="ls-glow" {...glow} trigger={glow.trigger==='hover'&&hover?'always':glow.trigger} mode={fxMode} paused={paused}>{middle}</ParticleGlow>:middle
 const enterMode=!sketch?(fadeRise?.enabled&&scaleReveal?.enabled?'both':fadeRise?.enabled?'fade-rise':scaleReveal?.enabled?'scale-reveal':undefined):undefined
 const style={clipPath,left:n.x,top:n.y,width:n.w,height:n.h,opacity:n.opacity,borderRadius:n.radius,
  '--ls-orb':Math.min(n.w,n.h)+'px','--ls-r':n.radius+'px','--ls-bg':n.fill,'--ls-ink':n.ink,'--ls-font':n.font+'px','--ls-weight':n.weight,'--ls-align':n.align,
  ...(lift?.enabled?{'--ls-lift':lift.distance+'px','--ls-lift-dur':lift.duration+'s'}:{}),
  ...(press?.enabled?{'--ls-press':String(press.scale),'--ls-press-dur':press.duration+'s'}:{}),
  ...(fadeRise?.enabled?{'--ls-enter-dist':fadeRise.distance+'px','--ls-enter-dur':fadeRise.duration+'s','--ls-enter-delay':fadeRise.delay+'s'}:{}),
  ...(scaleReveal?.enabled?{'--ls-enter-from':String(scaleReveal.from),'--ls-enter-dur':(fadeRise?.enabled?fadeRise.duration:scaleReveal.duration)+'s','--ls-enter-delay':(fadeRise?.enabled?fadeRise.delay:scaleReveal.delay)+'s'}:{})
 } as CSSProperties
 const hoverAction=!editing&&(sky?.enabled&&sky.trigger==='hover'||glow?.enabled&&glow.trigger==='hover'||beam?.enabled||lift?.enabled||press?.enabled||shimmer?.enabled&&shimmer.trigger==='hover'||borderBeam?.enabled&&borderBeam.trigger==='hover'||pulse?.enabled&&pulse.trigger==='hover')
 const ghost=n.fill==='transparent'||n.fill===''
 const filledButton=n.kind==='button'&&!ghost&&n.fill!=='#ffffff'&&n.fill!=='white'
 const softFill=filledButton&&/^#[0-9a-f]{6}$/i.test(n.fill)&&(parseInt(n.fill.slice(1,3),16)*.299+parseInt(n.fill.slice(3,5),16)*.587+parseInt(n.fill.slice(5,7),16)*.114)>=210
 return <div className="ls-layer" tabIndex={hoverAction?0:undefined} aria-label={hoverAction?n.name:undefined} style={style} data-layer={n.id} data-variant={n.variant} data-kind={n.kind} data-name={n.name}
  data-divider={n.divider||undefined} data-ghost={ghost||undefined} data-solid={filledButton&&!softFill||undefined} data-tone={softFill?'soft':undefined}
  data-orientation={n.h>n.w?'vertical':'horizontal'} data-density={n.w<260?'narrow':'wide'}
  data-fx-mode={fxMode}
  data-fx-lift={!sketch&&lift?.enabled?'true':undefined}
  data-fx-lift-shadow={!sketch&&lift?.enabled&&lift.shadow?'true':undefined}
  data-fx-press={!sketch&&press?.enabled?'true':undefined}
  data-fx-enter={enterMode}
  onPointerEnter={()=>sky?.trigger==='hover'&&setHover(true)}
  onPointerLeave={()=>setHover(false)} onFocus={()=>setHover(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setHover(false)}}>
   {!sketch&&pulse?.enabled&&<div aria-hidden="true" className="ls-fx-pulse" data-trigger={pulse.trigger} data-mode={fxMode}
    style={{'--ls-pulse-c':pulse.color,'--ls-pulse-a':String(pulse.intensity),'--ls-pulse-dur':dur(3,pulse.speed)} as CSSProperties}/>}
   {content}{mark!=null&&<i className="ls-note-mark" data-required={n.required||undefined} aria-hidden="true">{mark}</i>}
  </div>
}
export function Scene({doc,paused,editing,sketch,showMarks}:{doc:Board;paused?:boolean;editing?:boolean;sketch?:boolean;showMarks?:boolean}){
 const byParent=new Map<string|null,Layer[]>()
 for(const n of doc.layers){
  if(n.hidden)continue
  if(!byParent.has(n.parent))byParent.set(n.parent,[])
  byParent.get(n.parent)!.push(n)
 }
 const marks=new Map<string,number>()
 if(showMarks){
  let seq=1
  const walk=(parent:string|null)=>{
   for(const n of byParent.get(parent)??[]){
    if(n.required||n.note.trim())marks.set(n.id,seq++)
    walk(n.id)
   }
  }
  walk(null)
 }
 const initialDark=isDarkHex(doc.background)
 const inherit=(n:Layer,dark:boolean)=>n.fill==='transparent'||n.fill===''?dark:isDarkHex(n.fill)
 function surface(n:Layer,content:ReactNode,boardDark:boolean,clipPath?:string){
  return <Surface key={n.id} clipPath={clipPath} n={n} mark={marks.get(n.id)} boardDark={boardDark} covered={!!n.effects.AuroraBackground?.enabled&&!!byParent.get(n.id)?.some(c=>c.x<=0&&c.y<=0&&c.x+c.w>=n.w&&c.y+c.h>=n.h&&(opaque.has(c.kind)||c.fill!=='transparent'))} paused={paused} assets={doc.assets} editing={editing} sketch={sketch}>{content}</Surface>
 }
 // Bound DOM depth even when an imported chain uses all 500 layers.
 // Keep the document untouched and paint deeper descendants in tree order.
 function flattened(parent:string,boardDark:boolean){
  const result:ReactNode[]=[]
  type Crop={left:number;right:number;top:number;bottom:number}
  function visit(id:string,ox:number,oy:number,alpha:number,dark:boolean,crop?:Crop){
   for(const node of byParent.get(id)??[]){
    const x=ox+node.x,y=oy+node.y,opacity=alpha*node.opacity
    const left=Math.max(crop?.left??-Infinity,x)
    const top=Math.max(crop?.top??-Infinity,y)
    const right=Math.min(crop?.right??Infinity,x+node.w)
    const bottom=Math.min(crop?.bottom??Infinity,y+node.h)
    const inset=crop?'inset('+[top-y,x+node.w-right,y+node.h-bottom,left-x].join('px ')+'px)':undefined
    result.push(surface({...node,x,y,opacity},null,dark,inset))
    visit(node.id,x,y,opacity,inherit(node,dark),node.clip?{left,top,right,bottom}:crop)
   }
  }
  visit(parent,0,0,1,boardDark)
  return result
 }
 function children(parent:string|null,depth=0,dark=initialDark):ReactNode{
  if(depth===24&&parent)return flattened(parent,dark)
  return byParent.get(parent)?.map(n=>surface(n,children(n.id,depth+1,inherit(n,dark)),dark))
 }
 return <div className="ls-page" data-editing={!!editing} data-sketch={!!sketch} data-paused={!!paused} style={{width:doc.width,height:doc.height,backgroundColor:doc.background}}>{children(null)}</div>
}
