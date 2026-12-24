import {useEffect,useLayoutEffect,useMemo,useRef,useState,type MouseEvent} from 'react'
import {X} from 'lucide-react'
import type {Board} from './schema'
import {Scene} from './scene'
import {actions,local,present,type Feedback,type Link} from './interactions'
import {layerIndex} from './tree'

type Playback={board:Board;page:string;links:Link[];paused:boolean;run:(l:Link)=>void}

function change(prev:Feedback,link:Link){
 const target=link.target!
 const next={...prev}
 if(link.action==='reset'||(link.action==='toggle'&&next[target]==='toggle'))delete next[target]
 else next[target]=link.action
 return next
}

export function Player({board,page,links,paused,run}:Playback){
 const [feedback,setFeedback]=useState<Feedback>({})
 const [hover,setHover]=useState<Link>()
 const [hint,setHint]=useState(false)
 const hintTimer=useRef<number>(0)
 const active=useMemo(()=>links.filter(l=>l.page===page),[links,page])
 const state=hover?change(feedback,hover):feedback
 const doc=present(board,state)
 const root=useRef<HTMLDivElement>(null)
 useEffect(()=>()=>{window.clearTimeout(hintTimer.current)},[])
 useLayoutEffect(()=>{
  const nodes=root.current!.querySelectorAll<HTMLElement>('[data-layer]')
  for(const n of nodes){
   const id=n.dataset.layer!
   const link=active.find(l=>l.layer===id&&l.trigger==='click')
   if(link){
    n.dataset.clickable='true'
    if(link.note?.trim())n.title=actions[link.action]+' · '+link.note.trim()
    if(n.dataset.kind!=='button'){
     n.tabIndex=0
     n.setAttribute('aria-label',n.dataset.name??'交互')
     n.setAttribute('role','button')
    }
   }
   const status=state[id]
   if(status&&status!=='toggle'&&!['button','text','StatusBadge','QuantumProgress','StatusOrb'].includes(n.dataset.kind!))
    n.dataset.feedback=actions[status]
   else delete n.dataset.feedback
  }
 },[active,state])
 function locate(el:EventTarget|null,trigger:Link['trigger']){
  let id=el instanceof Element?el.closest<HTMLElement>('[data-layer]')?.dataset.layer:undefined
  // Deep scenes can be flattened in the DOM. Bubble along logical parents.
  while(id){
   const link=active.find(l=>l.layer===id&&l.trigger===trigger)
   if(link)return link
   id=layerIndex(board).all.get(id)?.parent??undefined
  }
 }
 function click(e:MouseEvent){
  const link=locate(e.target,'click')
  if(!link){
   if(active.some(l=>l.trigger==='click')){
    window.clearTimeout(hintTimer.current)
    setHint(true)
    hintTimer.current=window.setTimeout(()=>setHint(false),650)
   }
   return
  }
  e.preventDefault();e.stopPropagation()
  if(local(link.action))setFeedback(prev=>change(prev,link))
  else run(link)
 }
 return <div ref={root} data-hint={hint||undefined} onClickCapture={click}
  onMouseOver={e=>setHover(locate(e.target,'hover'))} onMouseLeave={()=>setHover(undefined)}
  onFocus={e=>setHover(locate(e.target,'hover'))}
  onBlur={e=>setHover(locate(e.relatedTarget,'hover'))}
  onKeyDown={e=>{
   if((e.key==='Enter'||e.key===' ')&&e.target instanceof HTMLElement&&e.target.matches('[data-clickable]')){
    e.preventDefault();e.target.click()
   }
  }}>
  <Scene doc={doc} paused={paused}/>
 </div>
}

export function Overlay({dismiss,drawer,...props}:Playback&{dismiss:()=>void;drawer:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 const [scale,resize]=useState(1)
 const {width,height,title}=props.board
 useLayoutEffect(()=>{
  const el=ref.current!
  el.showModal()
  function adapt(){resize(Math.min(1,(innerWidth*(drawer && innerWidth>650 ? .56 : .94))/width,(innerHeight-90)/height))}
  adapt()
  window.addEventListener('resize',adapt)
  return ()=>{el.close();window.removeEventListener('resize',adapt)}
 },[width,height,drawer])
 return <dialog ref={ref} className="lv-overlay" data-drawer={drawer} aria-label={title||'浮层'}
  onKeyDown={e=>{if(e.key==='Escape')e.stopPropagation()}} onCancel={dismiss}
  onClick={e=>{if(e.target===e.currentTarget)dismiss()}}>
  <section className="lv-panel" style={{background:props.board.background}}>
   {!props.links.some(l=>l.page===props.page&&l.action==='close'&&props.board.layers.some(n=>n.id===l.layer&&n.icon==='x'))&&
    <button aria-label="关闭浮层" onClick={dismiss}><X size={17}/></button>}
   <div style={{width:width*scale,height:height*scale,overflow:'hidden'}}>
    <div style={{transform:'scale('+scale+')',transformOrigin:'top left'}}>
     <Player {...props}/>
    </div>
   </div>
  </section>
 </dialog>
}
