import {vacant} from './placement'
import {fitBoard} from './fit'
import {workflowExample} from './templates'
import {cleanLinks,local,type Link} from './interactions'
import {useEffect,useRef,useState} from 'react'
import {uid,layer,blank,example,minimum,isEffect,effectDefaults,titleOf} from './catalog'
import {activeBoard,freshLayers,single,type DesignDocument,type SavedBlock} from './document'
import {compact,listBlocks,putBlock,removeBlock,loadDraft,saveDraft,active,importDesign} from './storage'
import {absolute,align,children,bounds,clamp,duplicate,find,frameAt,group,hit,inside,isLocked,layoutSelection,lineage,moveLayer,patch,remove,reparent,resize,roots,round,subtree,translate,ungroup,type Alignment} from './tree'
import {insertAt,reflow} from './flow'
import {presets,isSaved,isPreset,insertPreset,type Asset} from './presets'
import type {Board,Kind,Layer,XY,EffectName,Rect} from './schema'
import {boardPresets,readPrefs,resetPrefs,writePref,type AppPrefs} from './settings'

export type Tool='select'|'multi'|'pan'|'frame'|'text'|'button'
export type Dialog='project'|'handoff'|'help'|'preview'|'flow'|'settings'|null
type Snapshot={design:DesignDocument;doc:Board;ids:string[]}
type Entry=Snapshot&{after:string;merge?:string;when:number}
const errorText=(e:unknown)=>e instanceof Error?e.message:'操作未完成'
const MAX_HISTORY=80

export function withEffect(doc:Board,target:Layer,kind:EffectName){
 const current=target.effects[kind]
 if(current?.enabled)return doc
 const next={...target.effects,[kind]:{...effectDefaults[kind],...current,enabled:true}}
 return patch(doc,target.id,{effects:next})
}
// Dropping on a standalone widget creates a real frame. The widget keeps
// its identity, effects and controls. Never place a button inside a button.
export function wrapWidget(doc:Board,n:Layer,id=uid()){
 const frame=layer('frame',{id,name:(n.name+' 组合').slice(0,120),x:n.x,y:n.y,w:n.w,h:n.h,
  fill:'transparent',border:0,radius:0,layout:'wrap',flow:'auto'})
 return {doc:{...doc,layers:doc.layers.flatMap(l=>l===n?[frame,{...n,parent:id,x:0,y:0}]:[l])},frame}
}
// Walk forward in 24px steps, then use the space before the first copy.
function pasteAxis(value:number,limit:number,count:number){
 if(limit<=0)return 0
 const start=clamp(value,0,limit)
 const forward=Math.floor((limit-start)/24)
 const backward=Math.floor(start/24)
 const step=count%(forward+backward+1)
 if(!forward&&!backward&&count)return count%2?(start>limit/2?0:limit):start
 return start+24*(step<=forward?step:forward-step)
}
// Only remap local targets inside the copied subtree. cleanLinks checks page destinations.
function copiedLinks(links:Link[],page:string,keys:Map<string,string>){
 return links.flatMap(l=>{
  const layer=keys.get(l.layer)
  if(!layer)return []
  if(!local(l.action))return [{...l,page,layer}]
  const target=l.target&&keys.get(l.target)
  return target?[{...l,page,layer,target}]:[]
 })
}
function initialize(input:DesignDocument,cover=false):Snapshot{
 const design={...input,pages:input.pages.map(p=>({...p,board:reflow(p.board)}))}
 const doc=activeBoard(design)
 return {design,doc,ids:cover&&find(doc,'cover')?['cover']:[]}
}
export function useEditor(initial:{doc:DesignDocument;id:string;warning?:string}){
 const projectGate=useRef<((doc:DesignDocument)=>void)|null>(null)
 const [project,setProject]=useState(initial.id)
 const [view,setView]=useState<Snapshot>(()=>initialize(initial.doc,true))
 const current=useRef(view)
 const undo=useRef<Entry[]>([]),redo=useRef<Entry[]>([])
 const [tool,selectTool]=useState<Tool>('select')
 const [dialog,show]=useState<Dialog>(null)
 const [toast,notify]=useState(initial.warning??'')
 const [status,setStatus]=useState('保存中')
 const [prefs,setPrefs]=useState<AppPrefs>(readPrefs)
 const [paused,setPaused]=useState(()=>prefs.paused)
 const [sketch,setSketch]=useState(()=>prefs.sketch)
 const [grid,setGrid]=useState(()=>prefs.grid)
 const [panel,setPanel]=useState<'assets'|'layers'>('assets')
 const [inspector,inspect]=useState<'motion'|'properties'|'notes'>('motion')
 const [editText,writeText]=useState('')
 const [epoch,remount]=useState(0)
 const [fitRequest,fit]=useState(0)
 const [side,openSide]=useState<'left'|'right'|null>(null)
 const [snap,setSnap]=useState(()=>prefs.snap)
 const [scaleChildren,setScaleChildren]=useState(()=>prefs.scaleChildren)
 const [showMarks,setShowMarks]=useState(false)
 const clipboard=useRef<{project:string;links:Link[];sourcePageId:string;layers:Layer[];roots:string[];pastes:Map<string,{count:number;ids:string[]}>;assets:Board["assets"]}|null>(null)
 const pause=(next:boolean)=>{setPaused(next);setPrefs(p=>({...p,paused:next}));writePref('paused',next)}
 const toggleSketch=(next:boolean)=>{setSketch(next);setPrefs(p=>({...p,sketch:next}));writePref('sketch',next)}
 const toggleGrid=(next:boolean)=>{setGrid(next);setPrefs(p=>({...p,grid:next}));writePref('grid',next)}
 const toggleSnap=(next:boolean)=>{setSnap(next);setPrefs(p=>({...p,snap:next}));writePref('snap',next)}
 const toggleScale=(next:boolean)=>{setScaleChildren(next);setPrefs(p=>({...p,scaleChildren:next}));writePref('scaleChildren',next)}
 function updatePref<K extends keyof AppPrefs>(key:K,value:AppPrefs[K]){
  writePref(key,value)
  setPrefs(p=>({...p,[key]:value}))
  if(key==='paused')setPaused(value as boolean)
  else if(key==='sketch')setSketch(value as boolean)
  else if(key==='grid')setGrid(value as boolean)
  else if(key==='snap')setSnap(value as boolean)
  else if(key==='scaleChildren')setScaleChildren(value as boolean)
 }
 function restorePrefs(){
  const next=resetPrefs()
  setPrefs(next)
  setPaused(next.paused);setSketch(next.sketch);setGrid(next.grid);setSnap(next.snap);setScaleChildren(next.scaleChildren)
  message('已恢复默认设置')
 }
 const transaction=useRef<Snapshot|null>(null)
 const [dragging,setDragging]=useState(false)
 const doc=view.doc
 const design=view.design
 const nodes=roots(doc,view.ids,false)
 const selected=nodes.length===1?nodes[0]:undefined
 const {nodes:unlocked,actions:layoutActions,reasons:layoutReasons}=layoutSelection(doc,view.ids,dragging)
 const gesture=useRef(0)
 const install=(next:Snapshot)=>{current.current=next;setView(next)}
 function select(ids:string[]){install({...current.current,ids:[...new Set(ids)]})}
 function toggleSelection(n:Layer){
  const parents=lineage(doc,n)
  const kept=nodes.filter(other=>!parents.includes(other)&&!lineage(doc,other).includes(n))
  select(nodes.includes(n)?kept.map(l=>l.id):[...kept.map(l=>l.id),n.id])
 }
 function message(s:string){notify(s);gesture.current++}
 function issue(e:unknown){message(errorText(e))}
 useEffect(()=>{
  if(!toast)return
  const timeout=setTimeout(()=>notify(''),3300)
  return ()=>clearTimeout(timeout)
 },[toast,gesture.current])
 useEffect(()=>{
  if(dragging||import.meta.env.MODE==='desktop')return
  let disposed=false,done=false
  setStatus('保存中')
  active(project)
  const save=()=>{
   if(done)return
   done=true
   saveDraft(project,design).then(()=>{if(!disposed)setStatus('已保存')},e=>{if(!disposed){setStatus('保存失败');issue(e)}})
  }
  const timer=setTimeout(save,320)
  const hide=()=>{if(document.hidden)save()}
  window.addEventListener('pagehide',save)
  document.addEventListener('visibilitychange',hide)
  return ()=>{
   disposed=true
   clearTimeout(timer)
   window.removeEventListener('pagehide',save)
   document.removeEventListener('visibilitychange',hide)
   if(!done&&current.current.design===design)save()
  }
 },[project,design,dragging])
 const pageId=design.activePageId
 const views=useRef(new Map<string,{zoom:number|null;pan:XY}>()).current
 const selections=useRef(new Map<string,string[]>()).current
 function focusPage(next:DesignDocument,ids?:string[]){
  const prev=current.current
  selections.set(prev.design.activePageId,prev.ids)
  const doc=activeBoard(next)
  const selectedIds=ids??selections.get(next.activePageId)??[]
  install({design:next,doc,ids:selectedIds.filter(id=>find(doc,id))})
  writeText('')
 }
 function record(from:Snapshot,next:DesignDocument,merge?:string){
  const previous=undo.current.at(-1)
  const when=Date.now()
  if(merge&&previous?.merge===merge&&previous.design.activePageId===from.design.activePageId&&when-previous.when<550)previous.when=when
  else{
   undo.current.push({...from,after:next.activePageId,merge,when})
   if(undo.current.length>MAX_HISTORY)undo.current.shift()
  }
  redo.current=[]
 }
 function commit(next:Board,ids=current.current.ids,merge?:string,from=current.current,added:Link[]=[]){
  if(next.layers.length>500){message('当前画布已达到 500 个图层，请另建页面');install(from);return}
  next=reflow(next)
  const before=from.design
  const title=before.pages.length===1&&before.title===from.doc.title?next.title:before.title
  const design=cleanLinks({...before,title,...(added.length?{links:[...(before.links??[]),...added]}:{}),pages:before.pages.map(p=>p.id===before.activePageId?{...p,board:next}:p)})
  if(next!==from.doc)record(from,design,merge)
  install({design,doc:next,ids})
 }
 function history(back:boolean){
  if(transaction.current)return
  const item=(back?undo:redo).current.pop()
  if(!item)return
  // Navigation is not a history step. Redo must still focus the edited page.
  const prev=current.current
  const activePageId=item.after
  const design={...prev.design,activePageId}
  const ids=prev.design.activePageId===activePageId?prev.ids:selections.get(activePageId)??[]
  ;(back?redo:undo).current.push({design,doc:activeBoard(design),ids,after:item.design.activePageId,when:0})
  if(undo.current.length)undo.current.at(-1)!.when=0
  focusPage(item.design,item.ids)
 }
 function editProject(changes:Partial<Omit<DesignDocument,'id'|'schema'>>,merge?:string){
  if(transaction.current)return
  const prev=current.current
  const next=cleanLinks({...prev.design,...changes})
  record(prev,next,merge)
  focusPage(next)
 }
 function link(layer:string,trigger:Link['trigger'],action?:Link['action'],target?:string,note?:string){
  const list=design.links??[]
  const index=list.findIndex(l=>l.page===pageId&&l.layer===layer&&l.trigger===trigger)
  const existing=index>=0?list[index]:undefined
  const links=list.slice()
  if(action){
   const rawNote=note!==undefined?note:existing?.note
   const cleanNote=rawNote?rawNote.slice(0,400):undefined
   const next:Link={page:pageId,layer,trigger,action,target,...(cleanNote&&cleanNote.length?{note:cleanNote}:{})}
   if(index>=0)links[index]=next
   else links.push(next)
  }else if(index>=0)links.splice(index,1)
  editProject({links},note!==undefined?'link-note-'+pageId+layer+trigger:undefined)
 }
 function metadata(values:Partial<Pick<DesignDocument,'title'|'brief'>>){
  editProject(values,'project-'+Object.keys(values).join())
 }
 function switchPage(id:string){
  if(transaction.current||id===pageId||!design.pages.some(p=>p.id===id))return
  if(undo.current.length)undo.current.at(-1)!.when=0
  focusPage({...design,activePageId:id})
  openSide(null)
 }
 function newPage(template?:Board){
  const id=uid()
  const board=template?reflow({...template,layers:freshLayers(template.layers)}):
   {...blank(),title:'页面 '+(design.pages.length+1),width:doc.width,height:doc.height}
  editProject({pages:[...design.pages,{id,board}],activePageId:id})
  openSide(null)
 }
 function renamePage(id:string,title:string){
  const value=title.trim().slice(0,100)
  if(!value)return
  if(id===pageId){page({title:value});return}
  editProject({pages:design.pages.map(p=>p.id===id?{...p,board:{...p.board,title:value}}:p)})
 }
 function duplicatePage(id:string,mobile=false){
  const pages=design.pages.slice()
  const i=pages.findIndex(p=>p.id===id)
  if(i<0)return
  const original=pages[i].board
  const fresh=freshLayers(original.layers)
  const keys=new Map(original.layers.map((n,idx)=>[n.id,fresh[idx].id]))
  const base:Board=mobile
   ?fitBoard({...original,title:original.title.slice(0,95)+'（手机）',width:390,height:844,layers:fresh})
   :{...original,title:original.title.slice(0,97)+' 副本',layers:fresh}
  const copy={id:uid(),board:base}
  pages.splice(i+1,0,copy)
  const links=design.links??[]
  const outgoing=copiedLinks(links.filter(l=>l.page===id),copy.id,keys)
  editProject({pages,activePageId:copy.id,links:[...links,...outgoing]})
  if(mobile)message('已生成手机版页面（390 × 844）')
 }
 function movePage(id:string,to:number){
  const pages=design.pages.slice()
  const i=pages.findIndex(p=>p.id===id)
  if(i<0||to===i||to<0||to>=pages.length)return
  pages.splice(to,0,pages.splice(i,1)[0])
  editProject({pages})
 }
 function deletePage(id:string){
  const pages=design.pages.slice()
  const i=pages.findIndex(p=>p.id===id)
  if(pages.length===1||i<0)return
  const {board}=pages[i]
  if((board.layers.length||board.brief||design.links?.some(l=>l.target===id))&&!confirm('删除「'+board.title+'」及其中的内容？'))return
  pages.splice(i,1)
  editProject({pages,activePageId:id===pageId?pages[Math.min(i,pages.length-1)].id:pageId})
 }
 function start(){
  transaction.current=current.current
  setDragging(true)
  return current.current
 }
 function change(next:Board){if(transaction.current)install({...current.current,doc:reflow(next)})}
 function end(cancel=false,ids=current.current.ids,links:Link[]=[]){
   const prev=transaction.current
   transaction.current=null
   setDragging(false)
   if(!prev)return
   if(cancel)install(prev)
   else commit(current.current.doc,ids,undefined,prev,links)
 }
 function update(id:string,part:Partial<Layer>,merge?:string){
  const d=current.current.doc
  const n=find(d,id)
  if(!n)return
  commit(patch(d,id,part),current.current.ids,merge?id+merge:undefined)
 }
 function page(data:Partial<Board>,merge?:string){
  commit({...current.current.doc,...data},current.current.ids,merge)
 }
 function setBox(box:Rect,merge?:string){
  const {doc:d,ids}=current.current
  const targets=roots(d,ids)
  if(!targets.length)return
  const prev=bounds(d,targets)
  const moving=prev.w===box.w&&prev.h===box.h
  const next=moving?translate(d,targets,box.x-prev.x,box.y-prev.y):resize(d,targets,box,scaleChildren)
  commit(next,ids,merge?ids.join('/')+merge:undefined)
 }
 function arrange(key:Alignment){
  if(transaction.current)return
  const {doc,ids}=current.current
  const result=align(doc,ids,key)
  if(result!==doc)commit(result,ids)
 }
 function nudge(dx:number,dy:number){
  if(selected&&find(doc,selected.parent)?.flow){reorder(selected,dx+dy<0?-1:1);return}
  if(unlocked.length)commit(translate(doc,unlocked,dx,dy),view.ids,view.ids.join('/')+'move')
 }
 const repeat=useRef<{ids:string[];step:XY}>({ids:[],step:{x:24,y:24}})
 function duplicateSelection(){
  const result=duplicate(doc,view.ids,0)
  const links=copiedLinks((design.links??[]).filter(l=>l.page===pageId),pageId,result.keys)
  return {...result,links}
 }
 function clone(){
  const result=duplicateSelection()
  if(!result.ids.length)return
  const step=repeat.current.ids.join(',')===view.ids.join(',')?repeat.current.step:{x:24,y:24}
  const nodes=roots(result.doc,result.ids)
  const next=translate(result.doc,nodes,step.x,step.y)
  commit(next,result.ids,undefined,current.current,result.links)
  repeat.current={ids:result.ids,step}
 }
 function replaceBasic(n:Layer,kind:'text'|'button'|'input'){
  if(isLocked(doc,n)||!['text','button','input'].includes(n.kind)||kind===n.kind)return
  const defaults=layer(kind)
  update(n.id,{kind,name:n.name===titleOf(n.kind)?defaults.name:n.name,variant:undefined,
   icon:kind==='button'?n.icon:undefined,toggle:kind==='button'?n.toggle:undefined,
   fill:defaults.fill,ink:defaults.ink,stroke:defaults.stroke,border:defaults.border,radius:defaults.radius,
   align:defaults.align,font:defaults.font,weight:defaults.weight,basis:undefined})
 }
 function startSeries(axis:'x'|'y'){
  const src=roots(doc,view.ids)
  if(!src.length||src.some(n=>n.parent!==src[0].parent))return
  const parent=find(doc,src[0].parent)
  const room=parent?absolute(doc,parent):{x:0,y:0,w:doc.width,h:doc.height}
  const box=bounds(doc,src),side=axis==='x'?'w':'h'
  const gap=parent?.flow?parent.gap??(parent.layout?12:6):16
  const step=box[side]+gap
  const capacity=Math.floor((500-doc.layers.length)/subtree(doc,src.map(n=>n.id)).length)
  const links=(design.links??[]).filter(l=>l.page===pageId)
  let count=0,added:Link[]=[],ids:string[]=[],blocked=false
  if(!capacity){message('已达到图层上限');return}
  start()
  return {
   move(distance:number,min=0){
    const sign=distance<0&&!parent?.flow?-1:1
    const space=sign===1?room[axis]+room[side]-box[axis]-box[side]:box[axis]-room[axis]
    const limit=parent?.flow?capacity:Math.min(capacity,Math.max(0,Math.floor((space+.01)/step)))
    const want=Math.max(min,Math.round(Math.abs(distance)/step))
    blocked=want>0&&limit===0
    const next=sign*Math.min(limit,want)
    if(next!==count){
     count=next
     added=[];ids=[]
     const layers=doc.layers.slice()
     for(let i=1;i<=Math.abs(count);i++){
      const copy=duplicate(doc,view.ids,0)
      const rootsSet=new Set(copy.ids)
      for(const n of copy.doc.layers.slice(doc.layers.length)){
       if(rootsSet.has(n.id))n[axis]=round(n[axis]+sign*i*step)
       layers.push(n)
      }
      ids.push(...copy.ids)
      added.push(...copiedLinks(links,pageId,copy.keys))
     }
     change({...doc,layers})
    }
    return {count:Math.abs(count),gap}
   },
   finish(cancel:boolean){
    end(cancel||!count,[...src.map(n=>n.id),...ids],added)
    if(!count&&!cancel&&blocked)message('当前方向空间不足')
   }
  }
 }
 function startCopy(){
  const result=duplicateSelection()
  if(!result.ids.length||result.doc.layers.length>500){message('画板最多容纳 500 个图层');return}
  const nodes=roots(result.doc,result.ids)
  const box=bounds(result.doc,nodes)
  let step={x:24,y:24}
  start()
  return {
   move(pos:XY){
    step={x:round(pos.x-box.x-box.w/2),y:round(pos.y-box.y-box.h/2)}
    let next=translate(result.doc,nodes,step.x,step.y)
    const parent=frameAt(doc,pos)
    for(const n of nodes)if((parent?.id??null)!==n.parent)next=reparent(next,find(next,n.id)!,parent)
    if(parent?.flow)next=insertAt(next,parent,find(next,result.ids[0])!,pos,result.ids.slice(1))
    change(next)
   },
   finish(cancel:boolean){
    end(cancel,result.ids,result.links)
    if(!cancel)repeat.current={ids:result.ids,step}
   }
  }
 }
 function fitToBoard(){
  const next=fitBoard(doc)
  if(next===doc)return
  commit(next)
  message('已适配到画板尺寸')
 }
 function center(board:boolean){
  if(!unlocked.length)return
  const parent=board?undefined:find(doc,unlocked[0].parent)
  const area=parent?absolute(doc,parent):{x:0,y:0,w:doc.width,h:doc.height}
  const box=bounds(doc,unlocked)
  const dx=round(area.x+(area.w-box.w)/2-box.x)
  const dy=round(area.y+(area.h-box.h)/2-box.y)
  let next=doc
  if(board){
   for(const n of unlocked)if(n.parent)next=reparent(next,n,undefined)
  }else if(parent?.flow){
   next={...doc,layers:doc.layers.map(n=>n===parent?{...n,flow:undefined,flowSize:undefined}:n)}
   message('已居中，父容器改为自由布局')
  }
  if(dx||dy)next=translate(next,roots(next,view.ids),dx,dy)
  if(next!==doc)commit(next)
 }
 function copy(){
  if(!unlocked.length)return
  const topIds=unlocked.map(n=>n.id)
  const layers=subtree(doc,topIds)
  const included=new Set(layers.map(n=>n.id))
  const links=(design.links??[]).filter(l=>l.page===pageId&&included.has(l.layer))
  // Roots may come from different parents. Keep their board coordinates on the clipboard.
  const roots=layers.map(n=>topIds.includes(n.id)?{...n,...absolute(doc,n)}:n)
  clipboard.current={project,links,sourcePageId:pageId,layers:structuredClone(roots),roots:topIds,pastes:new Map(),assets:compact({...doc,layers}).assets}
  message('已复制 '+topIds.length+' 项')
 }
 function paste(at?:XY){
  const clip=clipboard.current
  if(!clip||!clip.layers.length)return
  const samePage=clip.project===project&&clip.sourcePageId===pageId
  const destination=project+':'+pageId
  const previous=clip.pastes.get(destination)
  const count=previous?.count??(samePage?1:0)
  const keys=new Map(clip.layers.map(n=>[n.id,uid()]))
  const topSet=new Set(clip.roots)
  const targetParent=at?frameAt(doc,at):selected&&((samePage&&topSet.has(selected.id))||previous?.ids.includes(selected.id))?find(doc,selected.parent):selected?.kind==='frame'&&!selected.divider&&!isLocked(doc,selected)?selected:undefined
  const origin=targetParent?absolute(doc,targetParent):{x:0,y:0,w:doc.width,h:doc.height}
  const topNodes=clip.layers.filter(n=>topSet.has(n.id))
  const minX=Math.min(...topNodes.map(n=>n.x)),minY=Math.min(...topNodes.map(n=>n.y))
  const maxX=Math.max(...topNodes.map(n=>n.x+n.w)),maxY=Math.max(...topNodes.map(n=>n.y+n.h))
  const groupW=maxX-minX,groupH=maxY-minY
  const baseX=at?at.x-origin.x:pasteAxis(minX-origin.x,origin.w-groupW,count)
  const baseY=at?at.y-origin.y:pasteAxis(minY-origin.y,origin.h-groupH,count)
  const copies=clip.layers.map(n=>{
   const isTop=topSet.has(n.id)
   const id=keys.get(n.id)!
   const parent=isTop?(targetParent?.id??null):(n.parent?keys.get(n.parent)??null:null)
   if(!isTop)return {...structuredClone(n),id,parent}
   const x=round(baseX+(n.x-minX))
   const y=round(baseY+(n.y-minY))
   return {...structuredClone(n),id,parent,slot:undefined,x,y}
  })
  const nextIds=clip.roots.map(id=>keys.get(id)!)
  const nextDoc={...doc,assets:{...clip.assets,...doc.assets},layers:[...doc.layers,...copies]}
  const links=clip.project===project?copiedLinks(clip.links,pageId,keys):[]
  commit(nextDoc,nextIds,undefined,current.current,links)
  if(current.current.doc.layers.length!==nextDoc.layers.length||nextDoc.layers.length>500)return
  if(!at)clip.pastes.set(destination,{count:count+1,ids:nextIds})
  if(!samePage)message('已跨页粘贴 '+nextIds.length+' 项')
 }
 function discard(){if(unlocked.length)commit(remove(doc,view.ids),[])}
 function bundle(){
  const result=group(doc,view.ids)
  if(result)commit(result.doc,result.ids)
  else message('编组需要同一个父容器下的多个可编辑图层')
 }
 function pack(mode:NonNullable<Layer['flow']>='auto'){
  const result=group(doc,view.ids)
  if(!result){message('请选择同一容器中的组件');return}
  const id=result.ids[0]
  const box=find(result.doc,id)!
  const column=mode==='column'||mode==='auto'&&box.h>box.w
  const order=result.doc.layers.filter(n=>n.parent===id)
   .sort((a,b)=>mode==='grid'?a.y-b.y||a.x-b.x:column?a.y-b.y:a.x-b.x)
  let index=0
  const layers=result.doc.layers.map(n=>n.parent===id?{...order[index++],slot:undefined}:n)
  commit(patch({...result.doc,layers},id,{name:'自适应组合',layout:'wrap',flow:mode,
   w:Math.min(16000,box.w+32),h:Math.min(16000,box.h+32),x:Math.max(0,box.x-16),y:Math.max(0,box.y-16)}),[id])
  selectTool('select')
 }
 function split(){
  if(!selected)return
  const result=ungroup(doc,selected)
  if(result)commit(result.doc,result.ids)
  else message('请选择含有子图层的容器')
 }
 function reorder(n:Layer,direction:-1|1){if(!isLocked(doc,n))commit(moveLayer(doc,n,direction))}
 function nest(id:string,parent?:string){
  const n=find(doc,id)
  if(!n)return
  const next=reparent(doc,n,find(doc,parent))
  if(next===doc)message('不能移动到锁定层或自己的子层')
  else commit(next,[id])
 }
 function attachment(pt:XY){
   const target=hit(doc,pt)
   if(selected&&!isLocked(doc,selected)&&inside(absolute(doc,selected),pt)&&target&&lineage(doc,target).includes(selected))return selected
   return target?lineage(doc,target).reverse().find(n=>n.kind==='frame')??target:undefined
 }
 function effect(id:string,kind:EffectName){
   const n=find(doc,id)
   if(!n||isLocked(doc,n))return
   commit(withEffect(doc,n,kind),[id])
   inspect('motion')
 }
 function applyMotionPreset(name:string,kinds:readonly EffectName[]){
   const target=selected&&!isLocked(doc,selected)?selected:undefined
   if(target){
    let next=doc
    for(const kind of kinds)next=withEffect(next,find(next,target.id)!,kind)
    commit(next,[target.id])
    inspect('motion')
    message('已应用「'+name+'」动效组合')
    return
   }
   const isDarkBoard=dark(doc.background)
   const n=layer('frame')
   n.name=name
   n.mode=isDarkBoard?'dark':'light'
   n.fill=isDarkBoard?'#17192b':'#ffffff'
   n.border=kinds.some(k=>k==='AuroraBackground'||k==='MeshGradient')?0:1
   n.stroke=isDarkBoard?'#2d3250':'#d7dcf0'
   n.effects=Object.fromEntries(kinds.map(k=>[k,{...effectDefaults[k]}]))
   const pos=vacant({x:0,y:0,w:doc.width,h:doc.height},n,children(doc,null))
   if(pos)Object.assign(n,pos)
   else{n.x=round((doc.width-n.w)/2);n.y=round((doc.height-n.h)/2)}
   commit({...doc,layers:[...doc.layers,n]},[n.id])
   inspect('motion')
   message('已创建「'+name+'」示例卡片')
 }
 const [blocks,setBlocks]=useState<SavedBlock[]>([])
 useEffect(()=>{
  let disposed=false
  listBlocks().then(items=>{if(!disposed)setBlocks(items)},issue)
  return ()=>{disposed=true}
 },[])
 const canSaveBlock=nodes.length===unlocked.length&&(selected?.kind==='frame'||(unlocked.length>1&&unlocked.every(n=>n.parent===unlocked[0].parent)))
 async function saveBlock(){
  if(!canSaveBlock)return
  const name=prompt('组合名称',selected?.name||'我的组合')?.trim().slice(0,100)
  if(!name)return
  const source=selected?{doc,ids:[selected.id]}:group(doc,view.ids)
  if(!source)return
  const root=find(source.doc,source.ids[0])!
  const layers=[{...root,name,parent:null,x:0,y:0,slot:undefined,flowSize:undefined},
   ...subtree(source.doc,[root.id]).filter(n=>n.id!==root.id)]
  if(layers.length>500){message('组合超过 500 个图层');return}
  const block={id:uid(),name,layers,assets:compact({...doc,layers}).assets}
  try{
   await putBlock(block)
   setBlocks(prev=>[block,...prev])
   setPanel('assets')
   message('已保存到我的组合')
  }catch(e){issue(e)}
 }
 async function renameBlock(id:string,name:string){
  const block=blocks.find(b=>b.id===id)
  if(!block||!name.trim())return
  const next={...block,name:name.trim().slice(0,100)}
  try{
   await putBlock(next)
   setBlocks(items=>items.map(b=>b.id===id?next:b))
  }catch(e){issue(e)}
 }
 async function deleteBlock(id:string){
  try{
   await removeBlock(id)
   setBlocks(items=>items.filter(b=>b.id!==id))
  }catch(e){issue(e)}
 }
 function previewAdd(item:Asset,point:XY,rootOnly:boolean){
  let preview:Board|undefined
  if(!isEffect(item))add(item,point,undefined,rootOnly,next=>{preview=next})
  return preview
 }
 function add(item:Asset,point?:XY,area?:Rect,rootOnly=false,preview?:(doc:Board)=>void){
  const {doc:d,ids}=current.current
  const focus=ids.length===1?find(d,ids[0]):undefined
  const live=focus&&!isLocked(d,focus)?focus:undefined
  function place(id:string,layers:Layer[],assets:Board['assets']={}){
   const next={...d,assets:{...assets,...d.assets},layers:[...d.layers,...layers]}
   const child=find(next,id)!
   const parent=find(d,child.parent)
   if(!point&&!area&&!parent?.flow){
    const size=parent??{x:0,y:0,w:d.width,h:d.height}
    const siblings=children(d,child.parent)
    const pos=vacant(size,child,siblings,live)
    if(pos)Object.assign(child,pos)
    else if(siblings.some(n=>!n.hidden))message('空间不足，可拖动调整位置')
   }
   const placed=parent?.flow?insertAt(next,parent,child,point):next
   if(preview){preview(reflow(placed));return id}
   commit(placed,[id])
   if(!isSaved(item)&&!isEffect(item)&&next.layers.length<=500){
    try{
     const recent:string[]=JSON.parse(localStorage.getItem('arche.recent')??'[]')
     localStorage.setItem('arche.recent',JSON.stringify([item,...recent.filter(k=>k!==item)].slice(0,5)))
     window.dispatchEvent(new Event('arche-recent'))
    }catch{/* storage unavailable */}
   }
   selectTool('select')
   openSide(null)
   return id
  }
  if(isSaved(item)){
   const block=blocks.find(b=>b.id===item.slice(6))
   if(!block)return
   const layers=freshLayers(block.layers)
   const top=layers[0]
   const parent=rootOnly?undefined:point?frameAt(d,point):live?.kind==='frame'&&!live.divider?live:undefined
   const box=parent?absolute(d,parent):bounds(d,[])
   top.name=block.name
   top.parent=parent?.id??null
   top.x=round(clamp((point?point.x-box.x:box.w/2)-top.w/2,0,Math.max(0,box.w-top.w)))
   top.y=round(clamp((point?point.y-box.y:box.h/2)-top.h/2,0,Math.max(0,box.h-top.h)))
   return place(top.id,layers,block.assets)
  }
  if(isPreset(item)){
   if(!point&&presets[item].page){void openProject('template',item);return}
   const {id,layers}=insertPreset(d,item,live,point,rootOnly)
   return place(id,layers)
  }
  if(isEffect(item)){
   const target=point?attachment(point):live
   if(target){effect(target.id,item);selectTool('select');return target.id}
  }
  const kind:Kind=isEffect(item)?'frame':item
  const n=layer(kind)
  if(kind==='frame'&&!isEffect(item)){
   const names=new Set(d.layers.map(l=>l.name))
   let count=1
   while(names.has('容器 '+count))count++
   n.name='容器 '+count
  }
  const parent=rootOnly?undefined:point?frameAt(d,point):live?.kind==='frame'&&!live.divider?live:find(d,live?.parent)
  const origin=parent?absolute(d,parent):bounds(d,[])
  const min=minimum(kind)
  n.parent=parent?.id??null
  if(area){
   n.w=clamp(round(area.w),min.w,16000);n.h=clamp(round(area.h),min.h,16000)
   n.x=round(area.x-origin.x);n.y=round(area.y-origin.y)
  }else if(!parent?.flow){
   const emptyParent=!!parent&&!d.layers.some(child=>child.parent===parent.id&&!child.hidden)
   const fillKinds=['MapCard','PhotoMap','PhotoCompare','MetricCard','ActivityHeatmap','PhotoStack','SeatPicker','media','list']
   const fit=emptyParent&&fillKinds.includes(kind)
   if(emptyParent&&kind==='StatusOrb'){
    const dia=Math.max(min.w,round(Math.min(origin.w,origin.h)*.58))
    n.w=dia;n.h=dia
   }else if(emptyParent&&kind==='QuantumProgress'){
    n.w=Math.max(min.w,Math.min(origin.w-32,Math.max(n.w,origin.w*.8)))
    n.h=Math.max(min.h,Math.min(n.h,origin.h-24))
   }else{
    n.w=Math.max(min.w,fit?origin.w:Math.min(n.w,origin.w))
    n.h=Math.max(min.h,fit?origin.h:Math.min(n.h,origin.h))
   }
   n.x=round(clamp((point?point.x-origin.x:origin.w/2)-n.w/2,0,Math.max(0,origin.w-n.w)))
   n.y=round(clamp((point?point.y-origin.y:origin.h/2)-n.h/2,0,Math.max(0,origin.h-n.h)))
   if(fit)n.radius=parent.radius
  }
  const backdrop=parent?lineage(d,parent).reverse().find(l=>l.fill!=='transparent'&&l.fill!=='')?.fill??d.background:d.background
  if(kind==='text'&&dark(backdrop))n.ink='#ffffff'
  if(isEffect(item)){
   const isDarkBoard=dark(backdrop)
   n.name=titleOf(item)
   n.effects={[item]:{...effectDefaults[item]}}
   n.mode=isDarkBoard?'dark':'light'
   n.fill=isDarkBoard?'#17192b':'#ffffff'
   n.border=item==='AuroraBackground'||item==='MeshGradient'?0:1
   n.stroke=isDarkBoard?'#2d3250':'#d7dcf0'
  }
  return place(n.id,[n])
 }
 function activate(value:DesignDocument,key=uid(),cover=false){
  const next=initialize(value,cover)
  undo.current=[];redo.current=[];views.clear();selections.clear();setProject(key)
  install(next)
  remount(k=>k+1);fit(v=>v+1)
  writeText('');show(null);selectTool('select');openSide(null)
  return next.design
 }
 async function openProject(which:'workflow'|'example'|'blank'|'file'|'saved'|'template',input?:File|string,suffix?:string){
  try{
   const prev=current.current.design
   const loaded=which==='saved'&&typeof input==='string'?await loadDraft(input):null
   const template=which==='template'&&typeof input==='string'&&isPreset(input)?presets[input].page?.():undefined
   const emptyBoard=()=>{const p=boardPresets[prefs.boardPreset];return {...blank(),width:p.width,height:p.height}}
   const key=loaded?.id??uid()
   const value=which==="workflow"?workflowExample(key):loaded?.doc??(input instanceof File?await importDesign(input):single(template??(which==='example'?example():emptyBoard()),key))
   if(prev!==current.current.design)throw Error('画板已变化，请重新打开')
   const next={...value,id:key,title:suffix?value.title.slice(0,96)+' '+suffix:value.title}
   if(projectGate.current){projectGate.current(next);return}
   await saveDraft(project,prev)
   if(prev!==current.current.design)throw Error('画板已变化，请重新打开')
   if(key!==project){
    activate(next,key,which==='example');active(key)
   }else{
    remount(k=>k+1);fit(v=>v+1)
    writeText('');show(null);selectTool('select');openSide(null)
   }
   if(which==='file')message('已导入副本')
   else if(which==='template')message('已新建「'+value.title+'」，原草稿保存在左上角设计文件')
  }catch(err){issue(err)}
 }
 return {doc,project,design,pageId,views,link,metadata,switchPage,newPage,renamePage,duplicatePage,movePage,deletePage,blocks,canSaveBlock,saveBlock,renameBlock,deleteBlock,previewAdd,ids:view.ids,nodes,unlocked,selected,current,undo:()=>history(true),redo:()=>history(false),canUndo:!!undo.current.length,canRedo:!!redo.current.length,
  activate,projectGate,commit,start,change,end,select,toggleSelection,dragging,tool,selectTool,dialog,show,toast,message,issue,status,paused,pause,sketch,toggleSketch,grid,toggleGrid,prefs,updatePref,restorePrefs,panel,setPanel,inspector,inspect,editText,writeText,epoch,fitRequest,fit:()=>fit(x=>x+1),side,openSide,snap,toggleSnap,scaleChildren,toggleScale,showMarks,setShowMarks,
  update,page,setBox,layoutActions,layoutReasons,arrange,center,fitToBoard,nudge,clone,replaceBasic,startSeries,startCopy,copy,paste,hasClipboard:()=>!!clipboard.current?.layers.length,discard,bundle,pack,split,reorder,nest,attachment,add,applyMotionPreset,openProject}
}
export type Editor=ReturnType<typeof useEditor>

function dark(color:string){
 return parseInt(color.slice(1,3),16)*.299+parseInt(color.slice(3,5),16)*.587+parseInt(color.slice(5,7),16)*.114<130
}
