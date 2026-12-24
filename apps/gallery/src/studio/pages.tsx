import {memo,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowDown,ArrowUp,ChevronDown,ChevronRight,Copy,Ellipsis,FilePlus2,GitBranch,MessageSquare,Pencil,Plus,Smartphone,Trash2} from 'lucide-react'
import {presetKeys,presets} from './presets'
import type {Editor} from './editor'
import type {Board} from './schema'
import {absolute,lineage} from './tree'
import {layerIndex} from './tree'
import {validLinks} from './interactions'
import './pages.css'

const templates=presetKeys.filter(k=>presets[k].page)
export const Thumbnail=memo(({board}:{board:Board})=>
 <svg className="ap-thumb" aria-hidden viewBox={'0 0 '+board.width+' '+board.height}>
  <rect width={board.width} height={board.height} fill={board.background}/>
  {board.layers.filter(n=>!lineage(board,n).some(p=>p.hidden)).map(n=>{
   const box=absolute(board,n)
   const fill=n.kind==='button'?'#7c63eb':n.kind==='text'?n.ink:n.fill==='transparent'?'#deddea':n.fill
   return <rect key={n.id} x={box.x} y={box.y} width={box.w} height={box.h} rx={n.radius} fill={fill} opacity={n.opacity}/>
  })}
 </svg>)

// Share one observer across off-screen thumbnails instead of creating one per page.
const thumbCallbacks=new WeakMap<Element,(shown:boolean)=>void>()
let thumbObserver:IntersectionObserver|null=null
function getThumbObserver(){
 if(!thumbObserver){
  thumbObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)thumbCallbacks.get(entry.target)?.(entry.isIntersecting)
  },{rootMargin:'80px'})
 }
 return thumbObserver
}
const ListThumbnail=memo(({board}:{board:Board})=>{
 const ref=useRef<HTMLSpanElement>(null)
 const [shown,set]=useState(false)
 useEffect(()=>{
  const el=ref.current!
  const observer=getThumbObserver()
  thumbCallbacks.set(el,set)
  observer.observe(el)
  return ()=>{thumbCallbacks.delete(el);observer.unobserve(el)}
 },[])
 return <span ref={ref} style={{display:'flex',flex:'none'}}>{shown?<Thumbnail board={board}/>:<svg className="ap-thumb" aria-hidden/>}</span>
})
type Menu={id?:string;x:number;y:number}
export function Pages({ed}:{ed:Editor}){
 const {pages}=ed.design
 const [expanded,expand]=useState(true)
 const [dropIndex,mark]=useState(-1)
 const [editing,edit]=useState('')
 const [menu,show]=useState<Menu>()
 const menuRef=useRef<HTMLDivElement>(null)
 const active=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  if(expanded)active.current?.scrollIntoView({block:'nearest'})
 },[ed.pageId,expanded,pages.length])
 useEffect(()=>{
  if(!menu)return
  function away(e:PointerEvent){if(!menuRef.current?.contains(e.target as Node))show(undefined)}
  function key(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();show(undefined)}}
  window.addEventListener('pointerdown',away)
  window.addEventListener('keydown',key,true)
  return ()=>{window.removeEventListener('pointerdown',away);window.removeEventListener('keydown',key,true)}
 },[menu])
 function open(el:HTMLElement,id?:string){
  const r=el.getBoundingClientRect()
  show({id,x:r.left,y:r.bottom+3})
 }
 const index=pages.findIndex(p=>p.id===menu?.id)
 const id=menu?.id
 const stats=useMemo(()=>{
  const out=new Map<string,number>()
  for(const l of validLinks(ed.design,true))out.set(l.page,(out.get(l.page)??0)+1)
  return new Map(pages.map(({id,board})=>{
   const {notes}=layerIndex(board)
   return [id,{links:out.get(id)??0,notes}]
  }))
 },[pages,ed.design.links])
 return <section className="ap-pages" aria-label="项目页面">
  <div className="ap-line">
   <button className="ap-title" aria-expanded={expanded} onClick={()=>expand(!expanded)}>
    {expanded?<ChevronDown/>:<ChevronRight/>}页面 <small>{pages.length}</small>
   </button>
   <button aria-label="添加页面" title="添加页面" onClick={e=>open(e.currentTarget)}><Plus/></button>
  </div>
  {expanded&&<div className="ap-list">
   {pages.map(({id,board},i)=>{
    const current=id===ed.pageId
    const title=board.title||'未命名页面'
    return <div key={id} ref={current?active:null} className="ap-line" data-active={current} data-drop={dropIndex===i||undefined} onDragEnd={()=>mark(-1)}
      onContextMenu={e=>{e.preventDefault();show({id,x:e.clientX,y:e.clientY})}}
      draggable={!editing} onDragStart={e=>e.dataTransfer.setData('application/x-arche-page',id)}
      onDragOver={e=>{if(e.dataTransfer.types.includes('application/x-arche-page')){e.preventDefault();mark(i)}}}
      onDrop={e=>{const source=e.dataTransfer.getData('application/x-arche-page');if(source){e.preventDefault();mark(-1);ed.movePage(source,i)}}}>
     {editing===id?<input autoFocus aria-label="页面名称" maxLength={100} defaultValue={board.title}
       onFocus={e=>e.currentTarget.select()}
       onBlur={e=>{if(e.currentTarget.value!==board.title)ed.renamePage(id,e.currentTarget.value);edit('')}}
       onKeyDown={e=>{if(e.nativeEvent.isComposing)return
        if(e.key==='Escape'){e.currentTarget.value=board.title;e.currentTarget.blur()}
        if(e.key==='Enter')e.currentTarget.blur()
       }}/>:
      <button className="ap-open" aria-current={current?'page':undefined} title={title+((stats.get(id)?.links||stats.get(id)?.notes)?'（'+(stats.get(id)!.links?stats.get(id)!.links+' 条连线':'')+(stats.get(id)!.links&&stats.get(id)!.notes?' · ':'')+(stats.get(id)!.notes?stats.get(id)!.notes+' 处标注/必留':'')+'）':'')} aria-label={'打开页面 '+title}
       onClick={()=>ed.switchPage(id)} onDoubleClick={()=>edit(id)}>
        {pages.length>10?<ListThumbnail board={board}/>:<Thumbnail board={board}/>}<span>{title}</span>
        {(() => {
         const st=stats.get(id)
         if(!st||(!st.links&&!st.notes))return null
         return <em className="ap-badges" aria-hidden="true">
          {st.links>0&&<b className="is-link"><GitBranch/>{st.links}</b>}
          {st.notes>0&&<b><MessageSquare/>{st.notes}</b>}
         </em>
        })()}
      </button>}
     <button className="ap-more" aria-label={'页面操作 '+title} title="页面操作" onClick={e=>open(e.currentTarget,id)}><Ellipsis/></button>
    </div>
   })}
  </div>}
  {menu&&<div className="ap-menu" role="menu" ref={menuRef}
   style={{left:Math.min(menu.x,innerWidth-182),top:Math.max(8,Math.min(menu.y,innerHeight-(id?246:348)))}}
   onClick={()=>show(undefined)}>
   {id?<>
    <button onClick={()=>edit(id)}><Pencil/>重命名</button>
    <button onClick={()=>ed.duplicatePage(id)}><Copy/>复制页面</button>
    {pages[index]&&pages[index].board.width>430&&<button onClick={()=>ed.duplicatePage(id,true)}><Smartphone/>复制为手机版</button>}
    <button disabled={index===0} onClick={()=>ed.movePage(id,index-1)}><ArrowUp/>上移页面</button>
    <button disabled={index===pages.length-1} onClick={()=>ed.movePage(id,index+1)}><ArrowDown/>下移页面</button>
    <button disabled={pages.length===1} onClick={()=>ed.deletePage(id)}><Trash2/>删除页面</button>
   </>:<>
    <button onClick={()=>{expand(true);ed.newPage()}}><FilePlus2/>空白页</button>
    <hr/>
    {templates.map(k=><button key={k} onClick={()=>{expand(true);ed.newPage(presets[k].page?.())}}>{presets[k].title}</button>)}
   </>}
  </div>}
 </section>
}
