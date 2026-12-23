import {useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {ArrowRight,Check,CornerUpLeft,GitBranch,Play,Plus,Redo2,Trash2,Undo2,X} from 'lucide-react'
import type {Editor} from './editor'
import {actions,destination,local,label,validLinks,type Action,type Link} from './interactions'
import {absolute,lineage} from './tree'
import {Scene} from './scene'
import {Thumbnail} from './pages'
import {visible} from './description'
import './prototype.css'

export function FlowButton({ed}:{ed:Editor}){
 const count=ed.design.links?.filter(l=>l.page===ed.pageId&&l.layer===ed.selected?.id).length
 return <button className="af-link" title="打开流程视图" onClick={()=>ed.show('flow')}><GitBranch/>设置交互{count?' · '+count:''}</button>
}

function GlobalFlow({ed,onOpen}:{ed:Editor;onOpen:(id:string)=>void}){
 const {design}=ed
 const canvas=useRef<HTMLDivElement>(null)
 const refs=useRef(new Map<string,HTMLButtonElement>())
 const [hovered,setHovered]=useState('')
 const [paths,setPaths]=useState<{key:string;from:string;to:string;d:string;overlay:boolean}[]>([])
 const cross=validLinks(design).filter(l=>destination(l.action)&&l.target)
 const pairs=Array.from(new Map(cross.map(l=>[l.page+'->'+l.target+':'+(l.action==='jump'?'j':'o'),{from:l.page,to:l.target!,overlay:l.action!=='jump'}])).values())
 const inCount=new Map<string,number>(),outCount=new Map<string,number>()
 for(const l of cross){
  outCount.set(l.page,(outCount.get(l.page)??0)+1)
  inCount.set(l.target!,(inCount.get(l.target!)??0)+1)
 }
 const isolated=design.pages.filter((p,i)=>i>0&&!(inCount.get(p.id)??0)&&!(outCount.get(p.id)??0))
 const linkedToHovered=hovered?new Set([hovered,...cross.filter(l=>l.page===hovered).map(l=>l.target!),...cross.filter(l=>l.target===hovered).map(l=>l.page)]):null
 useLayoutEffect(()=>{
  const host=canvas.current
  if(!host)return
  function measure(){
   const r=host!.getBoundingClientRect()
   const next:{key:string;from:string;to:string;d:string;overlay:boolean}[]=[]
   for(const pair of pairs){
    const a=refs.current.get(pair.from)?.getBoundingClientRect()
    const b=refs.current.get(pair.to)?.getBoundingClientRect()
    if(!a||!b)continue
    const ax=a.left+a.width/2-r.left,ay=a.top+a.height/2-r.top
    const bx=b.left+b.width/2-r.left,by=b.top+b.height/2-r.top
    const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1
    const nx=-dy/len,ny=dx/len
    const bend=Math.min(48,Math.max(18,len*.16))*(pair.overlay?-1:1)
    const cx=(ax+bx)/2+nx*bend,cy=(ay+by)/2+ny*bend
    // Stop cleanly at the target card edge so directional arrowheads stay visible.
    const tx=bx-cx,ty=by-cy
    const scaleX=Math.abs(tx)>0.01?(b.width/2+4)/Math.abs(tx):Infinity
    const scaleY=Math.abs(ty)>0.01?(b.height/2+4)/Math.abs(ty):Infinity
    const t=Math.min(1,scaleX,scaleY)
    const ex=bx-tx*t,ey=by-ty*t
    next.push({key:pair.from+pair.to+pair.overlay,from:pair.from,to:pair.to,d:'M '+ax+' '+ay+' Q '+cx+' '+cy+' '+ex+' '+ey,overlay:pair.overlay})
   }
   setPaths(next)
  }
  measure()
  const obs=new ResizeObserver(measure)
  obs.observe(host)
  return ()=>obs.disconnect()
 },[design])
 return <div className="af-body af-global">
  <div className="af-work">
   <div className="af-global-summary">
    <span>{design.pages.length} 页</span>
    <span>{cross.length} 条跨页连线</span>
    {isolated.length>0&&<span className="af-warn">{isolated.length} 个孤立页</span>}
    <small>实线：跳转页面 · 虚线：弹窗/抽屉 · 悬停聚焦 · 点击编辑</small>
   </div>
   <div className="af-global-map" ref={canvas}>
    <svg className="af-wire af-global-wire" aria-hidden="true">
     <defs>
      <marker id="af-arrow-jump" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
       <path d="M 1 1 L 9 5 L 1 9 z" fill="#6848df"/>
      </marker>
      <marker id="af-arrow-overlay" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
       <path d="M 1 1 L 9 5 L 1 9 z" fill="#b87a0e"/>
      </marker>
     </defs>
     {paths.map(p=>{
      const hot=!!hovered&&(p.from===hovered||p.to===hovered)
      const dim=!!hovered&&!hot
      return <path key={p.key} d={p.d} data-overlay={p.overlay||undefined} data-hot={hot||undefined} data-dim={dim||undefined} markerEnd={p.overlay?'url(#af-arrow-overlay)':'url(#af-arrow-jump)'}/>
     })}
    </svg>
    {design.pages.map((p,i)=>{
     const ins=inCount.get(p.id)??0
     const outs=outCount.get(p.id)??0
     const lonely=i>0&&!ins&&!outs
     const dim=!!linkedToHovered&&!linkedToHovered.has(p.id)
     return <button key={p.id} ref={el=>{if(el)refs.current.set(p.id,el);else refs.current.delete(p.id)}}
      className="af-page-card" data-active={p.id===ed.pageId||undefined} data-lonely={lonely||undefined} data-dim={dim||undefined}
      onMouseEnter={()=>setHovered(p.id)} onMouseLeave={()=>setHovered('')}
      onFocus={()=>setHovered(p.id)} onBlur={()=>setHovered('')}
      onClick={()=>onOpen(p.id)}>
      <Thumbnail board={p.board}/>
      <strong>{i+1} · {p.board.title||'未命名页面'}</strong>
      <small>{lonely?'孤立页（无连线）':'入 '+ins+' · 出 '+outs}</small>
     </button>
    })}
   </div>
  </div>
  <div className="af-routes">
   <h3>跨页关系 <small>{cross.length}</small></h3>
   {!cross.length&&<small>暂无跨页跳转、弹窗或抽屉</small>}
   {cross.map(l=>{
    const from=design.pages.find(p=>p.id===l.page)
    const to=design.pages.find(p=>p.id===l.target)
    const src=from?.board.layers.find(n=>n.id===l.layer)
    if(!from||!to||!src)return null
    return <button key={l.page+l.layer+l.trigger} className="af-global-row" onClick={()=>onOpen(l.page)}>
     <span>{from.board.title} / {label(src)}</span>
     <small>{actions[l.action]} → {to.board.title}{l.note?.trim()?' · '+l.note.trim():''}</small>
    </button>
   })}
  </div>
 </div>
}

type Trigger=Link['trigger']
export function FlowView({ed}:{ed:Editor}){
 const {design,doc,pageId}=ed
 const modal=useRef<HTMLDialogElement>(null)
 const [scope,setScope]=useState<'page'|'global'>('page')
 const [trigger,setTrigger]=useState<Trigger>('click')
 const [draft,choose]=useState<Action>()
 const [wire,draw]=useState<{x:number;y:number}>()
 const [over,highlight]=useState('')
 const card=useRef<HTMLDivElement>(null)
 const [width,measure]=useState(0)
 const nodes=visible(doc)
 const source=nodes.find(n=>n.id===ed.selected?.id)??nodes.find(n=>n.kind==='button')??nodes[0]
 const links=design.links??[]
 const current=links.find(l=>l.page===pageId&&l.layer===source?.id&&l.trigger===trigger)
 const action=draft??current?.action??(trigger==='click'?'jump':'toggle')
 const pages=design.pages.filter(p=>p.id!==pageId)
 const scale=Math.min(width/doc.width,350/doc.height)
 const box=source&&absolute(doc,source)
 const bar=useRef<HTMLDivElement>(null)
 const [curve,setCurve]=useState('')
 const port=useRef<HTMLButtonElement>(null)
 const end=useRef<HTMLButtonElement>(null)
 useLayoutEffect(()=>{
  const dialog=modal.current!
  dialog.showModal()
  return ()=>dialog.close()
 },[])
 useLayoutEffect(()=>{
  const el=card.current
  if(!el)return
  measure(el.clientWidth)
  const obs=new ResizeObserver(()=>measure(el.clientWidth))
  obs.observe(el)
  return ()=>obs.disconnect()
 },[scope])
 useLayoutEffect(()=>{
  const zone=bar.current
  if(!zone)return
  function update(){
   const a=port.current?.getBoundingClientRect()
   const b=end.current?.getBoundingClientRect()
   const r=zone!.getBoundingClientRect()
   if(!a||(!wire&&!b)){setCurve('');return}
   const x=a.left+a.width/2-r.left,y=a.top+a.height/2-r.top
   const tx=(wire?.x??b!.left)-r.left,ty=(wire?.y??(b!.top+b!.height/2))-r.top
   const mid=(x+tx)/2
   const frame=card.current?.querySelector('.af-board')?.getBoundingClientRect()
   if(frame&&!wire&&frame.right-r.left-x>55){
    const h=(y<(frame.top+frame.bottom)/2-r.top?frame.top-10:frame.bottom+10)-r.top
    const turn=frame.right-r.left+14
    setCurve('M '+x+' '+y+' C '+(x+16)+' '+y+' '+x+' '+h+' '+(x+22)+' '+h+' H '+turn+' C '+(turn+30)+' '+h+' '+(tx-24)+' '+ty+' '+tx+' '+ty)
    return
   }
   setCurve('M '+x+' '+y+' C '+mid+' '+y+' '+mid+' '+ty+' '+tx+' '+ty)
  }
  update()
  const obs=new ResizeObserver(update)
  obs.observe(zone)
  window.addEventListener('scroll',update,true)
  return ()=>{obs.disconnect();window.removeEventListener('scroll',update,true)}
 },[scope,wire,source,current,action,scale,design])
 function go(id:string,layer?:string,t:Trigger='click'){
  ed.switchPage(id)
  if(layer)ed.select([layer])
  setTrigger(t);choose(undefined)
 }
 function apply(a:Action,target?:string){
  if(!source)return
  ed.link(source.id,trigger,a,target)
  choose(undefined)
 }
 function moved(e:PointerEvent){
  if(!e.currentTarget.hasPointerCapture(e.pointerId))return
  const {clientX:x,clientY:y}=e
  const target=document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-end]')?.dataset.end
  draw({x,y});highlight(target??'')
  return target
 }
 function finish(e:PointerEvent){
  const id=moved(e)
  if(id)apply(action,id)
  draw(undefined);highlight('')
 }
 const close=()=>ed.show(null)
 const selected=action===current?.action?current.target:undefined
 const incoming=links.filter(l=>l.target===pageId&&destination(l.action))
 const outgoing=links.filter(l=>l.page===pageId)
 const parentIds=source?lineage(doc,source).map(n=>n.id):[]
 return <dialog ref={modal} aria-label="流程视图" className="af-dialog" onCancel={close}>
  <header><GitBranch/><strong>流程</strong>
   <div className="af-scope" role="group" aria-label="流程视图范围">
    <button aria-pressed={scope==='page'} onClick={()=>setScope('page')}>当前页</button>
    <button aria-pressed={scope==='global'} onClick={()=>setScope('global')}>全局</button>
   </div>
   <select aria-label="起始页面" value={pageId} onChange={e=>go(e.target.value)}>
    {design.pages.map((p,i)=><option key={p.id} value={p.id}>{i+1} · {p.board.title}</option>)}
   </select>
   <button aria-label="撤销交互编辑" disabled={!ed.canUndo} onClick={()=>{choose(undefined);ed.undo()}}><Undo2/></button>
   <button aria-label="重做交互编辑" disabled={!ed.canRedo} onClick={()=>{choose(undefined);ed.redo()}}><Redo2/></button>
   <button className="af-primary" aria-label="运行流程" onClick={()=>ed.show('preview')}><Play/>预览</button>
   <button aria-label="退出流程" onClick={close}><X/></button>
  </header>
  {scope==='global'?<GlobalFlow ed={ed} onOpen={id=>{go(id);setScope('page')}}/>:<div className="af-body">
   <div className="af-work">
    <div className="af-controls">
     <select aria-label="触发组件" disabled={!source} value={source?.id??''} onChange={e=>{ed.select([e.target.value]);choose(undefined)}}>
      {!source&&<option>页面暂无组件</option>}
      {nodes.map((n,i)=><option key={n.id} value={n.id}>{i+1} · {label(n).slice(0,42)}</option>)}
     </select>
     <select aria-label="触发方式" value={trigger} onChange={e=>{setTrigger(e.target.value as Trigger);choose(undefined)}}>
      <option value="click">点击</option><option value="hover">悬停</option>
     </select>
     <ArrowRight/>
     <select disabled={!source} aria-label="交互动作" value={action} onChange={e=>{
      const a=e.target.value as Action
      if(destination(a)||local(a))choose(a)
      else apply(a)
     }}>
      {(Object.keys(actions) as Action[]).filter(a=>trigger==='click'||local(a)).map(a=><option key={a} value={a}>{actions[a]}</option>)}
     </select>
    </div>
    <div className="af-map" ref={bar}>
     <div className="af-source" ref={card}>
      <strong>{doc.title}</strong>
      <div className="af-board" style={{width:scale*doc.width,height:scale*doc.height}}>
       <div style={{transform:'scale('+scale+')',transformOrigin:'top left'}} inert>
        <Scene doc={doc} paused editing sketch/>
       </div>
       {nodes.map(n=>{
        const b=absolute(doc,n)
        return <button key={n.id} className="af-hit" title={label(n)} aria-label={'选择触发组件 '+label(n)} aria-pressed={source===n}
         style={{left:b.x*scale,top:b.y*scale,width:b.w*scale,height:b.h*scale}}
         onClick={()=>{ed.select([n.id]);choose(undefined)}}/>
       })}
       {box&&destination(action)&&<button ref={port} aria-label="拖动连线" className="af-port" style={{left:Math.min(doc.width,Math.max(0,box.x+box.w))*scale,top:Math.min(doc.height,Math.max(0,box.y+box.h/2))*scale}}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);draw({x:e.clientX,y:e.clientY})}}
        onPointerMove={moved} onPointerUp={finish} onLostPointerCapture={()=>{draw(undefined);highlight('')}}/>}
      </div>
      <small>{!source?'先在画布添加组件':destination(action)?'拖动圆点连线，或点选目标页面':local(action)?'选择要变化的组件':'已绑定 · '+actions[action]}</small>
     </div>
     <svg className="af-wire" aria-hidden="true"><path d={curve}/></svg>
     <div className="af-targets">
      {destination(action)?<>
       {pages.map(p=><button key={p.id} data-end={p.id} ref={p.id===selected?end:null} disabled={!source}
        data-over={over===p.id} aria-pressed={selected===p.id} onClick={()=>apply(action,p.id)}>
        <Thumbnail board={p.board}/><span>{p.board.title}</span>{selected===p.id&&<Check/>}
       </button>)}
       <button onClick={()=>{ed.newPage();close()}}><Plus/>新建目标页</button>
      </>:local(action)?nodes.map(n=><button key={n.id} aria-pressed={selected===n.id}
       disabled={action==='toggle'&&parentIds.includes(n.id)} onClick={()=>apply(action,n.id)}>
       <span>{label(n)}</span>{selected===n.id&&<Check/>}
      </button>):<button disabled><CornerUpLeft/>{actions[action]}</button>}
     </div>
    </div>
   </div>
   <div className="af-routes"><h3>当前页交互 <small>{outgoing.length}</small></h3>
    {!outgoing.length&&<small>选择组件和动作，连接目标</small>}
    {outgoing.map(l=>{
     const from=doc.layers.find(n=>n.id===l.layer)!
     const to=destination(l.action)?pages.find(p=>p.id===l.target)?.board.title:local(l.action)?label(doc.layers.find(n=>n.id===l.target)!):''
     return <div className="af-row" key={l.layer+l.trigger}>
      <button aria-pressed={l===current} onClick={()=>go(pageId,l.layer,l.trigger)}>
       <span>{label(from)}</span><small>{l.trigger==='click'?'点击':'悬停'} · {actions[l.action]} {to}{l.note?.trim()?' · '+l.note.trim():''}</small>
      </button>
      <button title="删除交互" aria-label={'删除交互 '+label(from)} onClick={()=>{ed.link(l.layer,l.trigger);choose(undefined)}}><Trash2/></button>
     </div>
    })}
    {current&&source&&<label className="af-note-field">
     <span>当前交互说明（可选）</span>
     <input type="text" aria-label="交互说明" maxLength={400} placeholder="如：未登录先跳转登录页" value={current.note??''} onChange={e=>ed.link(source.id,trigger,current.action,current.target,e.target.value)}/>
    </label>}
    {!!incoming.length&&<h3>来自其他页</h3>}
    {incoming.map(l=><button key={l.page+':'+l.layer} onClick={()=>go(l.page,l.layer,l.trigger)}>
     <CornerUpLeft/>{design.pages.find(p=>p.id===l.page)?.board.title} · {actions[l.action]}
    </button>)}
   </div>
  </div>}
 </dialog>
}
