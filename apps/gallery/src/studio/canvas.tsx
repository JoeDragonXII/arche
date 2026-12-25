import {RepeatHandles,QuickTools,Spacing,Crumbs} from './quick'
import {useEffect,useLayoutEffect,useMemo,useState,useRef,type CSSProperties,type MouseEvent as ReactMouseEvent,type PointerEvent as PointEvent,type DragEvent} from 'react'
import {flushSync} from 'react-dom'
import Moveable from 'react-moveable'
import {Minus,Plus,Scan,Magnet,Maximize2,MessageSquare,AlignCenter,Copy,ClipboardPaste,Layers,Trash2,Lock,Unlock,EyeOff,Group,Ungroup,ArrowUp,ArrowDown,Frame,Type,SquareMousePointer,Settings} from 'lucide-react'
import {withEffect,wrapWidget,type Editor} from './editor'
import {uid,isEffect,minimum,items,basic} from './catalog'
import './geometry.css'
import {isSaved,isPreset,assetName,type Asset} from './presets'
import {stops,snapPoint,snapSize,selectionStops,snapMove,type Matched} from './guides'
import {Scene} from './scene'
import type {Layer,Rect,XY,Board} from './schema'
import {absolute,bounds,children,clamp,find,frameAt,hit,inside,isLocked,lineage,remove,reparent,resize,roots,translate} from './tree'
import {insertAt,insertionLine,vertical} from './flow'

export const dragType='application/x-long-ui'
export function itemPayload(e:DragEvent){
 const item=e.dataTransfer.getData(dragType) as Asset
 return isSaved(item)||isPreset(item)||isEffect(item)||[...items,...basic].includes(item)?item:undefined
}
type Pan={start:XY;from:XY;mode:'pan'}
type Box={start:XY;mode:'box';raw:XY;tool:Editor['tool'];origin:XY;guides?:ReturnType<typeof stops>;rootOnly:boolean;append:boolean}
type Gesture={doc:Board;under:Board;wrapper:string;nodes:Layer[];initial:Rect;scale:number;pointer?:XY;guides?:ReturnType<typeof stops>}
const scaled=(box:Rect,s:number):CSSProperties=>({left:box.x*s,top:box.y*s,width:box.w*s,height:box.h*s})
const matches=(a:Rect,b:Rect)=>a.x+a.w>=b.x&&b.x+b.w>=a.x&&a.y+a.h>=b.y&&b.y+b.h>=a.y
const px=(n:number)=>Math.round(n*10)/10

export function Canvas({ed,carrying}:{ed:Editor;carrying:Asset|null}){
 const {doc,tool,unlocked,selected}=ed
 const bed=useRef<HTMLDivElement>(null),paper=useRef<HTMLDivElement>(null)
 const proxy=useRef<HTMLDivElement>(null)
 const mover=useRef<Moveable>(null)
 const [size,measure]=useState({w:0,h:0})
 const saved=ed.views.get(ed.pageId)
 const [zoom,setZoom]=useState<number|null>(saved?.zoom??null)
 const [pan,setPan]=useState<XY>(saved?.pan??{x:0,y:0})
 const [space,hold]=useState(false)
 const [squared,square]=useState(false)
 const [lines,guide]=useState<Matched>({})
 const [drop,highlight]=useState<{box:Rect;label:string;id?:string;line?:Rect;preview?:Board}|null>(null)
 const stage=useMemo(()=>{
  const n=find(doc,drop?.id)
  return n&&carrying&&isEffect(carrying)?withEffect(doc,n,carrying):carrying&&drop?.preview||doc
 },[doc,drop,carrying])
 const [marquee,mark]=useState<Rect|null>(null)
 const [ctx,setCtx]=useState<{x:number;y:number;board:XY}|null>(null)
 const pointer=useRef<Pan|Box|null>(null)
 const transform=useRef<Gesture|null>(null)
 const dragMouse=useRef(false)
 const pendingSelect=useRef<{id:string;x:number;y:number}|null>(null)
 const fit=Math.max(.035,Math.min((size.w-40)/doc.width,(size.h-88)/doc.height,1))
 const scale=zoom??fit
 const x=Math.round((size.w-doc.width*scale)/2+pan.x)
 const y=Math.round((size.h-doc.height*scale)/2+pan.y+4)
 const region=bounds(doc,[])
 const sel=bounds(doc,unlocked)
 const quickNodes=ed.nodes.length>1?ed.nodes:unlocked
 const quickBox=bounds(doc,quickNodes)
 const [scopeId,setScope]=useState('')
 const entered=find(doc,scopeId)
 const enter=(id:string)=>{setScope(id);ed.select(id?[id]:[])}
 const panMode=space||tool==='pan'
 const picking=tool==='select'||tool==='multi'
 const handles=unlocked.length>0&&picking&&!ed.editText&&!space
 const showQuick=(handles||(ed.nodes.length>1&&picking&&!ed.editText&&!space))&&!marquee&&!carrying&&!ctx&&!ed.dragging&&!ed.dialog
 const showScale=(next:number,p?:XY)=>{
  const target=clamp(next,Math.min(.1,fit),4)
  const center=p??{x:size.w/2,y:size.h/2+4}
  const ratio=target/scale
  setPan({x:center.x-(center.x-x)*ratio-(size.w-doc.width*target)/2,y:center.y-(center.y-y)*ratio-(size.h-doc.height*target)/2-4})
  setZoom(target)
 }
 const reset=()=>{setPan({x:0,y:0});setZoom(null)}
 const point=(e:{clientX:number;clientY:number}):XY=>{
  const r=paper.current!.getBoundingClientRect()
  return {x:(e.clientX-r.left)/scale,y:(e.clientY-r.top)/scale}
 }
 useLayoutEffect(()=>{
  const el=bed.current!
  const resize=()=>measure({w:el.clientWidth,h:el.clientHeight})
  const observer=new ResizeObserver(resize)
  resize();observer.observe(el)
  return ()=>observer.disconnect()
 },[])
 const fitKey=ed.fitRequest+'/'+doc.width+'/'+doc.height
 const lastFit=useRef(fitKey)
 useLayoutEffect(()=>{
  if(lastFit.current!==fitKey){lastFit.current=fitKey;reset()}
 },[fitKey])
 useLayoutEffect(()=>{ed.views.set(ed.pageId,{zoom,pan})},[ed.views,ed.pageId,zoom,pan])
 useLayoutEffect(()=>{mover.current?.updateRect()},[sel.x,sel.y,sel.w,sel.h,scale,x,y,handles])
 useEffect(()=>{if(!carrying)highlight(null)},[carrying])
 useEffect(()=>{
  const el=bed.current!
  function wheel(e:WheelEvent){
   if(ed.dialog||ed.editText||pointer.current||transform.current)return
   e.preventDefault()
   const r=el.getBoundingClientRect()
   if(e.ctrlKey||e.metaKey||!e.deltaX&&Math.abs(e.deltaY)>=80&&!e.shiftKey){
    showScale(scale*Math.exp(-clamp(e.deltaY,-160,160)*.0018),{x:e.clientX-r.left,y:e.clientY-r.top})
   }else setPan(old=>({x:old.x-(e.shiftKey?e.deltaY:e.deltaX),y:old.y-(e.shiftKey?0:e.deltaY)}))
  }
  function key(e:KeyboardEvent){
   if(e.key==='Shift'){square(e.type==='keydown');return}
   if(ed.dialog||(e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]'))return
   if(e.code==='Space'&&!transform.current){
    if(e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
    e.preventDefault();hold(e.type==='keydown')
   }
   if(e.type!=='keydown')return
   if(e.key==='Escape'){
    setCtx(null)
    pendingSelect.current=null
    if(transform.current){mover.current?.stopDrag();transform.current=null;highlight(null);ed.end(true)}
    pointer.current=null;mark(null);guide({})
   }
   if(e.key==='0'){e.preventDefault();reset()}
   if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();showScale(scale*(e.key==='-'?.8:1.25))}
  }
  const blur=()=>{hold(false);square(false)}
  el.addEventListener('wheel',wheel,{passive:false})
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',blur)
  return ()=>{el.removeEventListener('wheel',wheel);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',blur)}
 })

 function pickTarget(target:Layer,append:boolean){
  const path=lineage(doc,target)
  const chosen=path.find(n=>ed.ids.includes(n.id))
  const parent=ed.nodes[0]?.parent
  const scope=parent&&ed.nodes.every(n=>n.parent===parent)?find(doc,parent):undefined
  const active=entered??(!append&&selected?.kind==='frame'?selected:scope)
  const index=active?path.indexOf(active):-1
  const child=index>=0?path[index+1]:undefined
  const direct=child&&!child.divider?child:undefined
  // Skip invisible wrapper frames (transparent + no border) on first click
  // so users can directly pick cards/widgets inside a layout group.
  const firstSolid=path.find(n=>!(n.kind==='frame'&&n.fill==='transparent'&&!n.border&&!n.flow))??path[0]
  return {path,chosen,next:direct??chosen??(index>=0?active:firstSolid)}
 }

 function pointerDown(e:PointEvent<HTMLDivElement>){
  dragMouse.current=false
  pendingSelect.current=null
  if(ctx&&!(e.target as Element).closest('.st-context'))setCtx(null)
  if(!e.isPrimary||(e.target as Element).closest('button,input,textarea,.moveable-control-box,.st-zoom,.st-caption,.st-context')||e.button===2)return
  if(ed.editText){ed.writeText('');return}
  bed.current?.focus({preventScroll:true})
  const start=point(e)
  if(panMode||e.button===1){
   e.preventDefault()
   pointer.current={mode:'pan',start:{x:e.clientX,y:e.clientY},from:pan}
   bed.current!.setPointerCapture(e.pointerId)
   return
  }
  const target=hit(doc,start)
  if(entered&&picking&&(!target||!lineage(doc,target).includes(entered))){enter(entered.parent??'');return}
  const additive=e.ctrlKey||e.metaKey||e.shiftKey
  if(picking&&(target||tool==='select'&&handles&&inside(sel,start)&&!additive)){
   // Select a block first, then work with its direct contents. Multi-select
   // (Ctrl/Cmd, Shift, or Multi tool) toggles components at the current depth.
   const append=tool==='multi'||additive
   const {next}=target?pickTarget(target,append):{next:undefined}
   if(append&&next){
    ed.toggleSelection(next)
    return
   }
   if(next){
    if(!ed.ids.includes(next.id))flushSync(()=>ed.select([next.id]))
    else if(ed.ids.length>1)pendingSelect.current={id:next.id,x:e.clientX,y:e.clientY}
   }
   dragMouse.current=true
   return
  }
  const parent=e.altKey?undefined:frameAt(doc,start)
  if(!picking&&!inside(region,start))return
  e.preventDefault()
  const guides=!picking&&ed.snap?stops(doc,parent,[],scale):undefined
  const anchor=snapPoint(start,guides)
  guide(anchor.lines)
  pointer.current={mode:'box',start:anchor,raw:start,origin:{x:e.clientX,y:e.clientY},tool,guides,rootOnly:e.altKey,append:additive}
  bed.current!.setPointerCapture(e.pointerId)
  if(picking&&!additive)ed.select([])
  mark({x:start.x,y:start.y,w:0,h:0})
 }
 function move(e:PointEvent){
  const gesture=pointer.current
  if(!gesture)return
  if(gesture.mode==='pan'){
   setPan({x:gesture.from.x+e.clientX-gesture.start.x,y:gesture.from.y+e.clientY-gesture.start.y})
  }else{
   const result=snapSize(gesture.start,point(e),!picking&&e.shiftKey?1:null,gesture.guides)
   mark(result.box);guide(result.lines)
  }
 }
 function finishPointer(e:PointEvent){
  const pending=pendingSelect.current
  pendingSelect.current=null
  if(pending&&e.type==='pointerup'&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)<4)ed.select([pending.id])
  const g=pointer.current
  pointer.current=null;mark(null);guide({})
  if(!g||g.mode==='pan'||e.type==='pointercancel')return
  const {box}=snapSize(g.start,point(e),!picking&&e.shiftKey?1:null,g.guides)
  const click=Math.hypot(e.clientX-g.origin.x,e.clientY-g.origin.y)<4
  if(g.tool==='select'||g.tool==='multi'){
   if(!click){
    const ids=children(doc,entered?.id??null).filter(n=>!isLocked(doc,n)&&matches(box,absolute(doc,n))).map(n=>n.id)
    ed.select(g.append?[...ed.ids,...ids]:ids)
   }
  }else if(g.tool!=='pan'){
   const id=ed.add(g.tool,g.raw,click?undefined:box,g.rootOnly)
   if(id&&g.tool==='text')ed.writeText(id)
  }
 }
 function drill(pt:XY){
  const n=hit(doc,pt)
  if(!n)return
  const path=lineage(doc,n)
  const parent=path[entered?path.indexOf(entered)+1:0]
  if(parent?.kind==='frame'&&!parent.divider){
   enter(parent.id)
   return
  }
  const child=parent??n
  ed.select([child.id])
  if(child.kind==='button'&&!child.text){
   ed.inspect('properties')
   if(innerWidth<=1050)ed.openSide('right')
  }else if(child.kind==='text'||child.kind==='button'||child.kind==='input'||child.kind==='media')ed.writeText(child.id)
 }
 function begin(){
  if(transform.current)return
  const start=ed.start()
  const nodes=roots(start.doc,start.ids)
  const under=remove(start.doc,nodes.map(n=>n.id))
  transform.current={doc:start.doc,nodes,under,wrapper:uid(),initial:bounds(start.doc,nodes),scale,guides:ed.snap?selectionStops(start.doc,nodes,scale):undefined}
 }
 function finish(){
  if(!transform.current)return
  transform.current=null;guide({});highlight(null);ed.end()
 }
 // Calculate every drag from the original board, so preview reflow cannot
 // shift the hit target under the pointer. History is committed on release.
 function moveLayer(g:Gesture,pos:XY,dx:number,dy:number,detach:boolean){
  const n=g.nodes[0]
  let parent=detach?undefined:frameAt(g.under,pos)
  let source=g.doc
  // For direct manipulation, require the middle of an independent widget.
  // Passing an edge while positioning adjacent objects must not nest them.
  const leaf=!parent&&!detach&&hit(g.under,pos)
  if(leaf&&!leaf.parent&&leaf.kind!=='frame'&&g.nodes.every(node=>!node.parent)&&
     Math.abs(pos.x-leaf.x-leaf.w/2)<leaf.w*.28&&Math.abs(pos.y-leaf.y-leaf.h/2)<leaf.h*.28){
   const group=wrapWidget(source,leaf,g.wrapper)
   source=group.doc
   parent=group.frame
  }
  if(parent?.flow){
   let next=source
   for(const node of g.nodes)if(parent.id!==node.parent)next=reparent(next,node,parent)
   const child=find(next,n.id)!
   const placed=insertAt(next,parent,child,pos,g.nodes.slice(1).map(node=>node.id))
   const layout=find(placed,parent.id)!
   guide({})
   const box=absolute(placed,layout)
   const item=absolute(placed,find(placed,n.id)!)
   // The placed item already fills the slot. Mark its leading edge.
   const line=vertical(layout,placed)?{x:item.x,y:item.y-4,w:item.w,h:2}:{x:item.x-4,y:item.y,w:2,h:item.h}
   highlight({box,id:parent.id,label:parent.name,line})
   ed.change(placed)
   return
  }
  const entering=g.nodes.some(node=>node.parent!==(parent?.id??null))
  highlight(entering?(parent?{box:absolute(g.doc,parent),id:parent.id,label:parent.name}:{box:region,label:'移至画板'}):null)
  const guides=entering&&ed.snap?stops(g.under,parent,[],g.scale):g.guides
  const result=snapMove(g.initial,dx/g.scale,dy/g.scale,guides)
  guide(result.lines)
  let next=translate(g.doc,g.nodes,result.dx,result.dy)
  for(const node of g.nodes){
   if(node.parent!==(parent?.id??null))
    next=reparent(next,find(next,node.id)!,parent&&find(next,parent.id))
  }
  ed.change(next)
 }
 function handleDrop(e:DragEvent<HTMLDivElement>){
  e.preventDefault()
  highlight(null)
  const pos=point(e)
  if(!inside(region,pos)){ed.message('请拖入画板范围内');return}
  const item=itemPayload(e)
  if(item){ed.add(item,pos,undefined,e.altKey);ed.openSide(null)}
 }
 function over(e:DragEvent<HTMLDivElement>){
  e.preventDefault()
  if(!carrying){e.dataTransfer.dropEffect='none';return}
  e.dataTransfer.dropEffect='copy'
  const pos=point(e)
  if(!inside(region,pos)){highlight(null);return}
  const effect=carrying&&isEffect(carrying)
  const n=effect?ed.attachment(pos):!e.altKey?frameAt(doc,pos):undefined
  const preview=effect?undefined:ed.previewAdd(carrying,pos,e.altKey)
  const layout=preview&&find(preview,n?.id)
  const box=preview&&layout?absolute(preview,layout):n?absolute(doc,n):region
  let line:Rect|undefined
  if(n?.flow&&!effect){
   const ids=new Set(doc.layers.map(node=>node.id))
   const child=preview?.layers.find(node=>node.parent===n.id&&!ids.has(node.id))
   if(preview&&layout&&child){
    const item=absolute(preview,child)
    line=vertical(layout,preview)?{x:item.x,y:item.y-4,w:item.w,h:2}:{x:item.x-4,y:item.y,w:2,h:item.h}
   }else line=insertionLine(doc,n,pos)
  }
  highlight({box,id:n?.id,label:(n?n.name:'画板')+' · '+assetName(carrying),preview,line})
 }
 function handleContextMenu(e:ReactMouseEvent<HTMLElement>){
  if((e.target as Element).closest('textarea,.st-zoom,.st-caption,.sw-float,.sw-path'))return
  e.preventDefault()
  pendingSelect.current=null
  const pos=point(e)
  const target=hit(doc,pos,null,true)
  if(target){
   const {chosen,next}=pickTarget(target,true)
   if(!chosen&&next)ed.select([next.id])
  }else if(!(handles&&inside(sel,pos))){
   if(ed.ids.length)ed.select([])
  }
  const left=Math.min(e.clientX,innerWidth-216)
  const top=Math.min(e.clientY,innerHeight-458)
  setCtx({x:Math.max(8,left),y:Math.max(8,top),board:pos})
 }
 const editing=find(doc,ed.editText)
 const changeText=(value:string)=>{if(editing)ed.update(editing.id,{text:value},'text')}
 const selGroup=selected?.kind==='frame'&&doc.layers.some(n=>n.parent===selected.id)
 const siblings=selected?children(doc,selected.parent):[]
 const lockedByAncestor=selected?lineage(doc,selected).slice(0,-1).some(n=>n.locked||n.hidden):false
 const runCtx=(fn:()=>void)=>{setCtx(null);fn()}
 return <><section className="st-bed" tabIndex={-1} ref={bed} data-tool={panMode?'pan':tool} aria-label="设计画布"
 onContextMenu={handleContextMenu}
 onPointerDown={pointerDown} onPointerMove={move} onPointerUp={finishPointer} onPointerCancel={finishPointer}
 onMouseDown={e=>{
  if(dragMouse.current&&e.button===0&&proxy.current&&!(e.target as Element).closest('.moveable-control-box')){
   dragMouse.current=false
   mover.current?.updateRect()
   mover.current?.dragStart(e.nativeEvent,proxy.current)
  }
 }}
 onDoubleClick={e=>{if(tool==='select'&&!ed.editText&&!(e.target as Element).closest('button,.st-zoom,.moveable-control-box'))drill(point(e))}}
 onDragOver={over} onDrop={handleDrop}
 onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))highlight(null)}}>
  <div ref={paper} className="st-paper" style={{left:x,top:y,width:doc.width*scale,height:doc.height*scale,visibility:size.w?'visible':'hidden'}}>
    <div className="st-caption"><button title="画板属性" onClick={()=>{ed.select([]);ed.inspect('properties');if(innerWidth<=1050)ed.openSide('right')}}>{doc.width} × {doc.height}</button></div>
    <div className="st-render" style={{transform:'scale('+scale+')'}}>
      <Scene key={ed.epoch} doc={stage} editing sketch={ed.sketch} paused={ed.paused||!!ed.dialog} showMarks={ed.showMarks}/>
      {editing&&<textarea aria-label="编辑画布文字" className="st-inline" autoFocus maxLength={4000} onFocus={e=>e.target.select()} value={editing.text}
       style={{...scaled(absolute(doc,editing),1),color:ed.sketch?'#2c3044':editing.ink,fontSize:editing.font,fontWeight:editing.weight,textAlign:editing.align,background:ed.sketch?'#ffffff':editing.fill==='transparent'?doc.background:editing.fill}}
       onChange={e=>changeText(e.target.value)} onBlur={()=>ed.writeText('')}
       onKeyDown={e=>{if(!e.nativeEvent.isComposing&&(e.key==='Escape'||e.key==='Enter'&&!e.shiftKey)){e.preventDefault();ed.writeText('')}}}/>}
    </div>
    {doc.layers.filter(n=>n.flow&&!n.layout&&!isLocked(doc,n)&&!children(doc,n.id).length).map(n=>
      <div key={n.id} className="st-empty-flow" style={scaled(absolute(doc,n),scale)}><Plus/></div>)}
    {ed.nodes.length>1&&ed.nodes.map(n=><div key={n.id} className="st-outline" data-locked={isLocked(doc,n)||undefined} style={scaled(absolute(doc,n),scale)}/>)}
    {handles&&<>
      <div ref={proxy} className="st-proxy" data-selection={unlocked.map(n=>n.id).join(' ')} data-flow={selected?.flow?(vertical(selected,doc)?'column':'row'):undefined} style={scaled(sel,scale)}>
        <span>{px(sel.w)} × {px(sel.h)}</span>
      </div>
      <Moveable target={proxy} ref={mover} draggable resizable origin={false} useResizeObserver flushSync={flushSync}
       hideDefaultLines={false} throttleDrag={0} throttleResize={0}
       onDragStart={begin} onDrag={e=>{
        pendingSelect.current=null
        const g=transform.current
        if(!g)return
        moveLayer(g,point(e),e.beforeDist[0],e.beforeDist[1],!!e.inputEvent?.altKey)
       }} onDragEnd={finish}
       onResizeStart={e=>{
        begin()
        if(transform.current)transform.current.pointer={x:e.clientX,y:e.clientY}
        const min=minimum(selected?.kind??'frame')
        e.setMin([min.w*scale,min.h*scale])
        e.set([sel.w*scale,sel.h*scale])
       }}
       onResize={e=>{
        const g=transform.current
        if(!g)return
        const before=g.initial
        const [dx,dy]=e.direction
        const start={x:before.x+(dx<0?before.w:0),y:before.y+(dy<0?before.h:0)}
        if(!g.pointer)return
        // Use the original pointer and model dimensions. Reading the last snapped
        // element width back here would swallow small successive pointer moves.
        const min=minimum(selected?.kind??'frame')
        let rawW=before.w+dx*(e.clientX-g.pointer.x)/g.scale
        let rawH=before.h+dy*(e.clientY-g.pointer.y)/g.scale
        const aspect=squared?before.w/before.h:null
        if(aspect){
         const factor=dx&&dy?(rawW*before.w+rawH*before.h)/(before.w**2+before.h**2):dx?rawW/before.w:rawH/before.h
         const k=clamp(factor,Math.max(min.w/before.w,min.h/before.h),16000/Math.max(before.w,before.h))
         rawW=before.w*k;rawH=before.h*k
        }
        const end={x:start.x+(dx<0?-1:1)*Math.max(min.w,rawW),y:start.y+(dy<0?-1:1)*Math.max(min.h,rawH)}
        const {box,lines}=snapSize(start,end,aspect,g.guides,e.direction)
        const w=clamp(box.w,min.w,16000),h=clamp(box.h,min.h,16000)
        guide(lines)
        const x=before.x+(before.w-w)*(1-dx)/2,y=before.y+(before.h-h)*(1-dy)/2
        ed.change(resize(g.doc,g.nodes,{x,y,w,h},ed.scaleChildren))
       }} onResizeEnd={finish}/>
    </>}
    {handles&&!carrying&&!ctx&&!ed.dialog&&<RepeatHandles ed={ed} box={sel} scale={scale}/>}
    {handles&&selected?.flow&&!carrying&&!ctx&&<Spacing ed={ed} n={selected} scale={scale}/>}
    {lines.x!=null&&<i className="st-guide st-guide-x" style={{left:lines.x*scale}}/>}
    {lines.y!=null&&<i className="st-guide st-guide-y" style={{top:lines.y*scale}}/>}
    {lines.gaps?.map((gap,i)=><i key={i} className="st-guide st-distance" style={scaled(gap,scale)}><span>{px(gap.w||gap.h)}</span></i>)}
    {marquee&&<div className="st-mark" style={scaled(marquee,scale)}><span>{Math.round(marquee.w)} × {Math.round(marquee.h)}</span></div>}
    {drop?.line&&<i className="st-insertion" data-axis={drop.line.h>drop.line.w?'y':'x'} style={scaled(drop.line,scale)}/>}
    {drop&&<div className="st-mark st-drop" style={scaled(drop.box,scale)}><span>{drop.label}</span></div>}
  </div>
  {entered&&<Crumbs ed={ed} scope={entered} enter={enter}/>}
  {showQuick&&<QuickTools ed={ed} size={size} point={point}
    rect={{x:x+quickBox.x*scale,y:y+quickBox.y*scale,w:quickBox.w*scale,h:quickBox.h*scale}}
    more={(left,top)=>setCtx({x:clamp(left,8,innerWidth-216),y:clamp(top,8,innerHeight-395),board:{x:quickBox.x,y:quickBox.y}})}/>}
 </section>
  <div className="st-zoom" role="toolbar" aria-label="画布视图">
   <button aria-pressed={ed.snap} title="对齐吸附" aria-label="对齐吸附" onClick={()=>ed.toggleSnap(!ed.snap)}><Magnet/></button>
   <button aria-pressed={ed.showMarks} title="显示标注与必留序号" aria-label="标注序号" onClick={()=>ed.setShowMarks(!ed.showMarks)}><MessageSquare/></button>
   <i/>
   <button title="缩小" aria-label="缩小画布" onClick={()=>showScale(scale*.8)}><Minus/></button>
   <button className="st-zoom-value" title="原始大小" onClick={()=>showScale(1)}>{Math.round(scale*100)}%</button>
   <button title="放大" aria-label="放大画布" onClick={()=>showScale(scale*1.25)}><Plus/></button>
   <button title="适应窗口 (0)" aria-label="适应窗口" onClick={reset}><Scan/></button>
   <i/><button title="交互预览" aria-label="交互预览" onClick={()=>ed.show('preview')}><Maximize2/></button>
  </div>
  {ctx&&<div className="st-context" role="menu" aria-label="画布快捷菜单" style={{left:ctx.x,top:ctx.y}}>
   {ed.nodes.length>0?<>
    {ed.unlocked.length>0?<>
     <button role="menuitem" onClick={()=>runCtx(ed.copy)}><Copy/><span>复制</span><kbd>Ctrl+C</kbd></button>
     <button role="menuitem" disabled={!ed.hasClipboard()} onClick={()=>runCtx(()=>ed.paste(ctx.board))}><ClipboardPaste/><span>粘贴</span><kbd>Ctrl+V</kbd></button>
     <button role="menuitem" onClick={()=>runCtx(ed.clone)}><Layers/><span>创建副本</span><kbd>Ctrl+D</kbd></button>
     {selected&&['text','button','input'].includes(selected.kind)&&<label className="sw-replace">替换组件
      <select aria-label="替换组件" value={selected.kind} onChange={e=>runCtx(()=>ed.replaceBasic(selected,e.target.value as 'text'|'button'|'input'))}>
       <option value="text">文字</option><option value="button">按钮</option><option value="input">输入框</option>
      </select>
     </label>}
     <hr/>
     {ed.unlocked[0]?.parent&&ed.unlocked.every(n=>n.parent===ed.unlocked[0].parent)&&
      <button role="menuitem" onClick={()=>runCtx(()=>ed.center(false))}><AlignCenter/><span>居中到父容器</span></button>}
     <button role="menuitem" onClick={()=>runCtx(()=>ed.center(true))}><AlignCenter/><span>{ed.unlocked.some(n=>n.parent)?'移至画板中心':'居中到画板'}</span></button>
     {selected&&<>
      <button role="menuitem" disabled={siblings.at(-1)===selected} onClick={()=>runCtx(()=>ed.reorder(selected,1))}><ArrowUp/><span>上移一层</span></button>
      <button role="menuitem" disabled={siblings[0]===selected} onClick={()=>runCtx(()=>ed.reorder(selected,-1))}><ArrowDown/><span>下移一层</span></button>
     </>}
     {ed.canSaveBlock&&<button role="menuitem" onClick={()=>runCtx(ed.saveBlock)}><Group/><span>保存为组合</span></button>}
     {(selGroup||ed.unlocked.length>=2)&&<button role="menuitem" onClick={()=>runCtx(selGroup?ed.split:ed.bundle)}>{selGroup?<Ungroup/>:<Group/>}<span>{selGroup?'解除编组':'编组'}</span><kbd>{selGroup?'Ctrl+Shift+G':'Ctrl+G'}</kbd></button>}
     {selected&&<>
      <button role="menuitem" onClick={()=>runCtx(()=>ed.update(selected.id,{locked:!selected.locked}))}>{selected.locked?<Unlock/>:<Lock/>}<span>{selected.locked?'解锁':'锁定'}</span></button>
      <button role="menuitem" onClick={()=>runCtx(()=>ed.update(selected.id,{hidden:true}))}><EyeOff/><span>隐藏</span></button>
     </>}
     <hr/>
    </>:selected&&!lockedByAncestor?<>
     <button role="menuitem" onClick={()=>runCtx(()=>ed.update(selected.id,{locked:false}))}><Unlock/><span>解锁</span></button>
     <hr/>
    </>:null}
    <button role="menuitem" className="is-danger" disabled={!ed.unlocked.length} title={ed.unlocked.length>1?`删除已选 ${ed.unlocked.length} 项`:'删除'} onClick={()=>runCtx(ed.discard)}><Trash2/><span>删除</span><kbd>Del</kbd></button>
   </>:<>
    <button role="menuitem" disabled={!ed.hasClipboard()} onClick={()=>runCtx(()=>ed.paste(ctx.board))}><ClipboardPaste/><span>粘贴到此位置</span><kbd>Ctrl+V</kbd></button>
    <hr/>
    <button role="menuitem" onClick={()=>runCtx(()=>ed.add('frame',ctx.board))}><Frame/><span>新建容器</span><kbd>F</kbd></button>
    <button role="menuitem" onClick={()=>runCtx(()=>ed.add('text',ctx.board))}><Type/><span>新建文字</span><kbd>T</kbd></button>
    <button role="menuitem" onClick={()=>runCtx(()=>ed.add('button',ctx.board))}><SquareMousePointer/><span>新建按钮</span><kbd>B</kbd></button>
    <hr/>
    <button role="menuitem" onClick={()=>runCtx(reset)}><Scan/><span>适应窗口</span><kbd>0</kbd></button>
    <button role="menuitem" onClick={()=>runCtx(()=>ed.show('settings'))}><Settings/><span>设置</span><kbd>Ctrl+,</kbd></button>
   </>}
  </div>}
 </>
}
