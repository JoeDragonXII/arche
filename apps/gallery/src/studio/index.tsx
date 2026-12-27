import {GitBranch} from 'lucide-react'
import {FlowView} from './prototype'
import {logo} from '../previews'
import {Component,useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type ReactNode} from 'react'
import {SquareDashedMousePointer,ChevronDown,CloudOff,Check,LoaderCircle,Frame,Type,SquareMousePointer,MousePointer2,Hand,Play,Pause,Undo2,Redo2,CircleHelp,Upload,Plus,Blocks,SlidersHorizontal,Copy,Trash2,Group,Ungroup,Lock,Unlock,Eye,EyeOff,ArrowUp,ArrowDown,MessageSquare,Sparkles,Settings} from 'lucide-react'
import {bindFeedback} from '../../../../packages/ui/core/feedback'
import {handleToolbarKeyDown} from './quick'
import {initialDraft} from './storage'
import {useEditor,type Editor,type Tool} from './editor'
import type {Asset} from './presets'
import {children,find,isLocked,lineage} from './tree'
import {effectNames} from './names'
import {titleOf} from './catalog'
import {Pages} from './pages'
import {Canvas} from './canvas'
import {Library} from './library'
import {Inspector,SelectionActions} from './inspector'
import {Dialogs} from './dialogs'
import {SettingsDialog} from './settings'
import {Viewer} from './viewer'
import {saveJson} from './export'
import './studio.css'
import {blank} from './catalog'
import {single} from './document'
import {lazy,Suspense} from 'react'

const Desktop=import.meta.env.MODE==='desktop'?lazy(()=>import('../desktop/entry')):null

type Props={saved:string[];favorite:(name:string)=>void}
type Draft=Awaited<ReturnType<typeof initialDraft>>
const tools:[Tool,string,string,typeof Hand][]=[
 ['select','选择','V',MousePointer2],['multi','多选','M',SquareDashedMousePointer],['frame','容器','F',Frame],['text','文字','T',Type],['button','按钮','B',SquareMousePointer],['pan','平移','H',Hand]
]

function useShortcuts(ed:Editor){
 const edRef=useRef(ed)
 edRef.current=ed
 useEffect(()=>{
  function key(e:KeyboardEvent){
   const cur=edRef.current
   if(e.isComposing)return
   if(cur.dialog||document.querySelector('dialog[open]')){
    if(e.key==='Escape'&&cur.dialog==='preview')cur.show(null)
    return
   }
   if(cur.dragging||e.defaultPrevented)return
   const command=e.ctrlKey||e.metaKey
   const k=e.key.toLowerCase()
   if(!Desktop&&command&&k==='s'){e.preventDefault();void saveJson(cur.design).catch(cur.issue);return}
   if(command&&k===','){e.preventDefault();cur.show('settings');return}
   if((e.target as HTMLElement).closest('input:not([type=checkbox]),textarea,select,[contenteditable]'))return
   if(command){
    if(k==='z')e.shiftKey?cur.redo():cur.undo()
    else if(k==='y')cur.redo()
    else if(k==='c')cur.copy()
    else if(k==='v')cur.paste()
    else if(k==='d')cur.clone()
    else if(k==='a')cur.select(cur.doc.layers.filter(n=>!n.parent&&!n.hidden&&!n.locked).map(n=>n.id))
    else if(k==='g')e.shiftKey?cur.split():cur.bundle()
    else if(k==='enter')cur.show('preview')
    else if(k==='k'){cur.setPanel('assets');cur.openSide(innerWidth<=830?'left':null);requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.st-asset-search input')?.focus())}
    else return
    e.preventDefault()
    return
   }
   if(e.altKey)return
   const tool=tools.find(t=>t[2].toLowerCase()===k)
   const step=e.shiftKey?10:1
   if(tool)cur.selectTool(tool[0])
   else if(k==='escape'){
    if((e.target as HTMLElement).closest('.st-tools'))document.querySelector<HTMLElement>('.st-bed')?.focus({preventScroll:true})
    if(cur.side)cur.openSide(null)
    else if(cur.tool!=='select')cur.selectTool('select')
    else cur.select(cur.selected?.parent?[cur.selected.parent]:[])
   }
   else if(k==='?'||k==='f1')cur.show('help')
   else if(k==='delete'||k==='backspace')cur.discard()
   else if(k==='arrowleft')cur.nudge(-step,0)
   else if(k==='arrowright')cur.nudge(step,0)
   else if(k==='arrowup')cur.nudge(0,-step)
   else if(k==='arrowdown')cur.nudge(0,step)
   else return
   e.preventDefault()
  }
  window.addEventListener('keydown',key)
  return ()=>window.removeEventListener('keydown',key)
 },[])
}

function Header({ed}:{ed:Editor}){
 const State=ed.status==='已保存'?Check:ed.status==='保存中'?LoaderCircle:CloudOff
 return <div className="st-head">
  {Desktop?<Suspense fallback={<div/>}><Desktop ed={ed}/></Suspense>:<div className="st-file">
   <a aria-label="返回组件库" title="返回组件库" href="#"><img width="29" height="29" src={logo} alt=""/></a>
   <button className="st-title" aria-label="设计文件" title="设计文件" onClick={()=>ed.show('project')}><b>{ed.design.title||'未命名设计'}</b><ChevronDown/></button>
   <button title="新建空白项目" aria-label="新建空白画板" onClick={()=>ed.openProject('blank')}><Plus/></button>
   <span role="status" title={ed.status+' · 仅保存在本机浏览器'} className="st-save" data-state={ed.status} aria-label={ed.status}><State/></span>
  </div>}
  <SelectionActions ed={ed}/>
  <div className="st-actions">
   <button className="st-mobile" title="素材与图层" aria-label="素材与图层" onClick={()=>ed.openSide('left')}><Blocks/></button>
   <button className="st-compact" aria-label="属性与标注" title="属性与标注" onClick={()=>ed.openSide('right')}><SlidersHorizontal/></button>
   <button className="st-desktop" aria-label="设置" title="设置 (Ctrl+,)" onClick={()=>ed.show('settings')}><Settings/></button>
   <button className="st-desktop" aria-label="快捷操作" title="快捷操作 (?)" onClick={()=>ed.show('help')}><CircleHelp/></button>
   <button aria-label={ed.paused?'播放动效':'暂停动效'} title={ed.paused?'播放动效':'暂停动效'} aria-pressed={ed.paused} onClick={()=>ed.pause(!ed.paused)}>{ed.paused?<Play/>:<Pause/>}</button>
   <i/>
   <div className="st-mode-switch" role="group" aria-label="画布视图模式">
    <button aria-pressed={ed.sketch} onClick={()=>ed.toggleSketch(true)}>简笔</button>
    <button aria-pressed={!ed.sketch} onClick={()=>ed.toggleSketch(false)}>精修</button>
   </div>
   <button className="af-enter" title="流程视图" aria-label="流程" onClick={()=>ed.show('flow')}><GitBranch/><span>流程</span></button>
   <button className="st-preview" aria-label="预览" title="交互预览 (Ctrl+Enter)" onClick={()=>ed.show('preview')}><Play/><span>预览</span></button>
   <button className="st-primary" title="导出" aria-label="导出" onClick={()=>ed.show('handoff')}><Upload/><span>导出</span></button>
  </div>
 </div>
}
function QuickStatus({ed}:{ed:Editor}){
 const n=ed.selected
 const locked=n?isLocked(ed.doc,n):false
 const siblings=n?children(ed.doc,n.parent):[]
 const flow=n?!!find(ed.doc,n.parent)?.flow:false
 const blurKey=(e:React.KeyboardEvent<HTMLTextAreaElement>)=>{
  if(e.key==='Escape')e.currentTarget.blur()
 }
 if(ed.nodes.length>1){
  return <div className="st-deck-main" role="status" aria-label="画布状态">
   <div className="st-deck-prompt">
    <div className="st-deck-label"><MessageSquare/><b>已选 {ed.nodes.length} 个图层</b><span>可用顶部对齐工具或拼成自适应容器</span></div>
    <textarea rows={2} aria-label="页面给 AI 的说明" placeholder="描述页面目标与重点…" value={ed.doc.brief} onChange={e=>ed.page({brief:e.target.value},'brief')} onKeyDown={blurKey}/>
   </div>
  </div>
 }
 if(!n){
  return <div className="st-deck-main" aria-label="画板状态与给 AI 的说明">
   <div className="st-deck-prompt">
    <div className="st-deck-label">
     <MessageSquare/>
     <b>整页给 AI 的说明</b>
     <span>画板 {ed.doc.width} × {ed.doc.height} · {ed.doc.layers.length} 图层</span>
    </div>
    <textarea rows={2} aria-label="页面给 AI 的说明" placeholder="描述页面目标与重点…" value={ed.doc.brief} onChange={e=>ed.page({brief:e.target.value},'brief')} onKeyDown={blurKey}/>
   </div>
   <div className="st-deck-controls">
    <div className="st-deck-group">
     <span>画板尺寸</span>
     <div className="st-quick-presets">
      {([[1440,900,'桌面'],[1024,768,'平板'],[390,844,'手机']] as const).map(([width,height,label])=>
       <button key={label} aria-label={label+'尺寸'} aria-pressed={ed.doc.width===width&&ed.doc.height===height} onClick={()=>ed.page({width,height})}>{label}</button>
      )}
     </div>
    </div>
   </div>
  </div>
 }
 const hex=/^#[0-9a-f]{6}$/i.test(n.fill)?n.fill:'#ffffff'
 const activeFx=effectNames.filter(k=>n.effects[k]?.enabled).map(k=>titleOf(k))
 const ancestors=lineage(ed.doc,n).slice(0,-1)
 const inside=n.kind==='frame'?children(ed.doc,n.id).filter(c=>!c.hidden&&!c.divider):[]
 return <div className="st-deck-main" aria-label="常用共用修改">
  <div className="st-deck-prompt">
   <div className="st-deck-label">
    <MessageSquare/>
    {ancestors.map(a=><span key={a.id} className="st-deck-crumb"><button type="button" onClick={()=>ed.select([a.id])}>{a.name||titleOf(a.kind)}</button><i>/</i></span>)}
    <b title={n.name}>{n.name}</b>
    <span>{Math.round(n.w)} × {Math.round(n.h)}</span>
    {inside.length>0&&<div className="st-deck-children" aria-label="内部组件">
     {inside.slice(0,6).map(c=><button key={c.id} type="button" onClick={()=>ed.select([c.id])}>{c.name||titleOf(c.kind)}</button>)}
     {inside.length>6&&<span>+{inside.length-6}</span>}
    </div>}
    <label className="st-deck-req">
     <input type="checkbox" checked={n.required} disabled={locked} onChange={e=>ed.update(n.id,{required:e.target.checked})}/>
     <span>必须保留</span>
    </label>
   </div>
   <textarea rows={2} aria-label="组件给 AI 的说明" disabled={locked} placeholder="描述用途或交互…" value={n.note} onChange={e=>ed.update(n.id,{note:e.target.value},'note')} onKeyDown={blurKey}/>
  </div>
  <div className="st-deck-controls">
   {ed.sketch?<div className="st-deck-group">
    <span>已挂动效</span>
    <div className="st-deck-row st-deck-fx">
     {activeFx.length?<>
      <Sparkles/>
      <button type="button" className="st-deck-fx-link" title="前往属性调整动效参数" onClick={()=>{ed.toggleSketch(false);ed.inspect('properties');if(innerWidth<=1050)ed.openSide('right')}}>{activeFx.join(' · ')}</button>
      <button className="st-deck-refine" onClick={()=>ed.toggleSketch(false)}>看精修</button>
     </>:<span className="st-deck-empty">无动效</span>}
    </div>
   </div>:<div className="st-deck-group">
    <span>外观</span>
    <div className="st-deck-row">
     <label className="st-quick-color" title="填充颜色">
      <span style={{background:n.fill==='transparent'?'repeating-conic-gradient(#d5d8e6 0 25%,#fff 0 50%) 0 0/8px 8px':n.fill}}/>
      <input type="color" aria-label="快捷填充色" disabled={locked} value={hex} onChange={e=>ed.update(n.id,{fill:e.target.value},'fill')}/>
     </label>
     <label className="st-quick-num" title="圆角">
      <span>R</span>
      <input type="number" aria-label="快捷圆角" disabled={locked} min={0} max={999} value={Math.round(n.radius)} onChange={e=>ed.update(n.id,{radius:Math.max(0,Number(e.target.value)||0)},'radius')}/>
     </label>
     <label className="st-quick-num" title="不透明度">
      <span>%</span>
      <input type="number" aria-label="快捷不透明度" disabled={locked} min={0} max={100} value={Math.round(n.opacity*100)} onChange={e=>ed.update(n.id,{opacity:Math.min(100,Math.max(0,Number(e.target.value)||0))/100},'opacity')}/>
     </label>
    </div>
   </div>}
   <div className="st-deck-group">
    <span>图层</span>
    <div className="st-deck-row">
     {ed.sketch&&<label className="st-quick-num" title="圆角">
      <span>R</span>
      <input type="number" aria-label="快捷圆角" disabled={locked} min={0} max={999} value={Math.round(n.radius)} onChange={e=>ed.update(n.id,{radius:Math.max(0,Number(e.target.value)||0)},'radius')}/>
     </label>}
     <button aria-label={flow?'图层后移':'图层上移'} title={flow?'后移':'上移'} disabled={locked||siblings.at(-1)===n} onClick={()=>ed.reorder(n,1)}><ArrowUp/></button>
     <button aria-label={flow?'图层前移':'图层下移'} title={flow?'前移':'下移'} disabled={locked||siblings[0]===n} onClick={()=>ed.reorder(n,-1)}><ArrowDown/></button>
     <button aria-label={n.locked?'快捷解锁':'快捷锁定'} title={n.locked?'解锁':'锁定'} onClick={()=>ed.update(n.id,{locked:!n.locked})}>{n.locked?<Lock/>:<Unlock/>}</button>
     <button aria-label={n.hidden?'快捷显示':'快捷隐藏'} title={n.hidden?'显示':'隐藏'} onClick={()=>ed.update(n.id,{hidden:!n.hidden})}>{n.hidden?<EyeOff/>:<Eye/>}</button>
    </div>
   </div>
  </div>
 </div>
}
const DOCK_SIGMA=48
function ToolDock({ed}:{ed:Editor}){
 const barRef=useRef<HTMLDivElement>(null)
 const measured=useRef({width:0,height:0})
 const reset=()=>{
  const bar=barRef.current
  if(!bar)return
  delete bar.dataset.dockActive
  bar.style.removeProperty('--dock-expand')
  for(const node of Array.from(bar.children)){
   const el=node as HTMLElement
   el.style.removeProperty('--dock-scale')
   el.style.removeProperty('--dock-lift')
   el.style.removeProperty('--dock-shift')
   el.style.removeProperty('--dock-elev')
   el.style.removeProperty('--dock-z')
   delete el.dataset.dockNear
  }
 }
 useEffect(()=>{
  const bar=barRef.current
  if(!bar)return
  const unbind=bindFeedback(bar,{consumeEscape:false,hintBox:button=>button.firstElementChild})
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)')
  const onMedia=()=>{if(mq.matches)reset()}
  mq.addEventListener('change',onMedia)
  window.addEventListener('blur',reset)
  // Pointer movement may already have measured the new size before resize fires.
  const resize=()=>{if(measured.current.width!==innerWidth||measured.current.height!==innerHeight)reset()}
  window.addEventListener('resize',resize)
  return ()=>{
   unbind()
   mq.removeEventListener('change',onMedia)
   window.removeEventListener('blur',reset)
   window.removeEventListener('resize',resize)
   reset()
  }
 },[])
 const onPointerMove=(e:ReactPointerEvent<HTMLDivElement>)=>{
  if(e.pointerType==='touch')return
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   reset()
   return
  }
  const bar=barRef.current
  if(!bar)return
  const buttons=Array.from(bar.children) as HTMLElement[]
  if(!buttons.length)return
  measured.current={width:innerWidth,height:innerHeight}
  const compact=window.innerWidth<=830
  let maxMagnify=compact?.26:.36
  const maxLift=compact?4:5.5
  const barRect=bar.getBoundingClientRect()
  const originLeft=barRect.left+bar.clientLeft
  const weights=buttons.map(btn=>{
   const center=originLeft+btn.offsetLeft+btn.offsetWidth/2
   const dist=e.clientX-center
   return Math.exp(-((dist/DOCK_SIGMA)**2))
  })
  const rawExpand=buttons.reduce((sum,btn,i)=>sum+btn.offsetWidth*maxMagnify*weights[i],0)/2
  const work=bar.closest('.st-work')
  if(work&&rawExpand>0){
   let maxExpand=Infinity
   const edit=work.querySelector<HTMLElement>('.st-edit-actions')?.getBoundingClientRect()
   const zoom=work.querySelector<HTMLElement>('.st-zoom')?.getBoundingClientRect()
   if(edit&&Math.abs(edit.top-barRect.top)<20)maxExpand=Math.min(maxExpand,Math.max(0,barRect.left-edit.right-6))
   if(zoom&&Math.abs(zoom.top-barRect.top)<20)maxExpand=Math.min(maxExpand,Math.max(0,zoom.left-barRect.right-6))
   if(rawExpand>maxExpand)maxMagnify*=maxExpand/rawExpand
  }
  const scales=weights.map(w=>1+maxMagnify*w)
  const extras=buttons.map((btn,i)=>btn.offsetWidth*(scales[i]-1))
  let cursor=0
  const rawShifts=extras.map(extra=>{
   const shift=cursor+extra/2
   cursor+=extra
   return shift
  })
  const halfExpand=cursor/2
  bar.dataset.dockActive='true'
  bar.style.setProperty('--dock-expand',halfExpand.toFixed(2)+'px')
  buttons.forEach((btn,i)=>{
   const w=weights[i]
   const shift=rawShifts[i]-halfExpand
   const lift=maxLift*w
   btn.style.setProperty('--dock-scale',scales[i].toFixed(4))
   btn.style.setProperty('--dock-lift',(-lift).toFixed(2)+'px')
   btn.style.setProperty('--dock-shift',shift.toFixed(2)+'px')
   btn.style.setProperty('--dock-elev',w.toFixed(3))
   btn.style.setProperty('--dock-z',String(Math.round(w*10)))
   if(w>.14)btn.dataset.dockNear='true'
   else delete btn.dataset.dockNear
  })
 }
 return <div className="st-center-dock">
  <div
   ref={barRef}
   className="st-tools"
   role="toolbar"
   aria-label="画布工具"
   onPointerMove={onPointerMove}
   onPointerLeave={reset}
   onPointerCancel={reset}
   onKeyDown={e=>{if(e.key!=='Escape')handleToolbarKeyDown(e)}}
  >
   {tools.map(([tool,label,key,Icon])=>{
    const tip=label+' ('+key+')'+(tool==='frame'?' · 按住 Shift 画正方形':'')
    return <button
     key={tool}
     type="button"
     data-tool-id={tool}
     aria-pressed={ed.tool===tool}
     aria-label={label+'工具'}
     data-lui-hint={tip}
     onClick={()=>{ed.selectTool(tool==='multi'&&ed.tool==='multi'?'select':tool);ed.openSide(null)}}
    >
     <span className="st-tool-face"><Icon fill={tool==='select'&&ed.tool===tool?'currentColor':'none'}/></span>
    </button>
   })}
  </div>
 </div>
}
function Operations({ed}:{ed:Editor}){
 const group=ed.selected?.kind==='frame'&&ed.doc.layers.some(n=>n.parent===ed.selected?.id)
 return <>
  <div className="st-dock-bg" aria-hidden="true"/>
  <QuickStatus ed={ed}/>
  <div className="st-edit-actions" role="toolbar" aria-label="编辑操作">
   <button aria-label="撤销" title="撤销 (Ctrl+Z)" disabled={!ed.canUndo} onClick={ed.undo}><Undo2/></button>
   <button aria-label="重做" title="重做 (Ctrl+Y)" disabled={!ed.canRedo} onClick={ed.redo}><Redo2/></button>

   <i/>
   <button aria-label="复制选中项" title="复制 (Ctrl+D)" disabled={!ed.unlocked.length} onClick={ed.clone}><Copy/></button>
   <button aria-label={group?'拆开选中项':'组合选中项'} title={group?'解除编组 (Ctrl+Shift+G)':'编组 (Ctrl+G)'} disabled={group?!ed.unlocked.length:ed.unlocked.length<2} onClick={group?ed.split:ed.bundle}>{group?<Ungroup/>:<Group/>}</button>
   <button aria-label="删除选中项" title="删除 (Delete)" disabled={!ed.unlocked.length} onClick={ed.discard}><Trash2/></button>
  </div>
  <ToolDock ed={ed}/>
 </>
}
// Restrict a failed canvas to its page. Preserve the editor, history and
// in-memory design so the user can undo, switch pages, retry or export.
class CanvasBoundary extends Component<{ed:Editor;children:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidUpdate(previous:Readonly<{ed:Editor}>){
  if(this.state.failed&&previous.ed.doc!==this.props.ed.doc)this.setState({failed:false})
 }
 render(){
  if(!this.state.failed)return this.props.children
  const {ed}=this.props
  return <div className="st-bed st-recovery" role="alert">
   <div>画布加载失败，设计仍可导出。
    <button onClick={()=>this.setState({failed:false})}>重试</button>
    <button onClick={()=>void saveJson(ed.design).catch(ed.issue)}>导出备份</button>
   </div>
  </div>
 }
}
function Workbench({initial,...props}:Props&{initial:Draft}){
 const ed=useEditor(initial)
 const [carrying,carry]=useState<Asset|null>(null)
 useShortcuts(ed)
 useEffect(()=>{
  document.title=(ed.design.title||'未命名设计')+' · 太初 · Archē'
  return ()=>{document.title='太初 · Archē 组件库'}
 },[ed.design.title])
 useEffect(()=>{
  const resize=()=>{if(innerWidth>1050||innerWidth>830&&ed.side==='left')ed.openSide(null)}
  window.addEventListener('resize',resize)
  return ()=>window.removeEventListener('resize',resize)
 },[ed.side])
 return <>
  <div className="st-studio" data-grid={ed.grid} inert={ed.dialog==='preview'||undefined}>
   <Header ed={ed}/>
   <div className="st-work" data-carrying={!!carrying}>
    {ed.side&&<button className="st-backdrop" aria-label="收起侧栏" onClick={()=>ed.openSide(null)}/>}
    <Library {...props} ed={ed} carry={carry}><Pages ed={ed}/></Library>
    <CanvasBoundary key={ed.project+":"+ed.pageId} ed={ed}><Canvas ed={ed} carrying={carrying}/></CanvasBoundary>
    <Inspector {...props} ed={ed} carry={carry}/>
    <Operations ed={ed}/>
   </div>
   {ed.dialog==='flow'&&<FlowView ed={ed}/>}
   {ed.dialog&&ed.dialog!=='flow'&&ed.dialog!=='preview'&&ed.dialog!=='settings'&&<Dialogs key={ed.dialog} ed={ed}/>}
   {ed.dialog==='settings'&&<SettingsDialog prefs={ed.prefs} onChange={ed.updatePref} onReset={ed.restorePrefs} onClose={()=>ed.show(null)}/>}
   {ed.toast&&!ed.dialog&&<div className="st-toast" role="status">{ed.toast}</div>}
  </div>
  {ed.dialog==='preview'&&<Viewer doc={ed.design} onClose={()=>ed.show(null)}/>}
 </>
}
export default function Studio(props:Props){
 const [initial,load]=useState<Draft>()
 useEffect(()=>{
  if(Desktop){const doc=single(blank());load({id:doc.id,doc,updated:0})}
  else void initialDraft().then(load)
 },[])
 return initial?<Workbench initial={initial} {...props}/>:<div className="st-loading">太初 · Archē</div>
}
