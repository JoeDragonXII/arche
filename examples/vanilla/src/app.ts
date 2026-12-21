import {
 createSegmentedControl,createBeamCard,createStatusBadge,createUsageCapsule,createFloatingDock,
 createParticleGlow,createAuroraBackground,createStatusOrb,createQuantumProgress,createMapCard,createPhotoMap,
 createPhotoStack,createPhotoCompare,createShortcutBar,createActivityHeatmap,createMetricCard
} from '@long/ui'
import {options,actions,covers,days,metric,points,route} from './data.js'

const root=document.querySelector('main')!
const title=document.createElement('h1')
const {version}=await fetch('./long-ui/version.json').then(r=>r.json()) as {version:string}
title.textContent='TypeScript · v'+version
function row(cls:string,...items:HTMLElement[]){
 const el=document.createElement('div')
 el.className=cls
 el.append(...items)
 return el
}

function capsule(privacy=false):HTMLElement{
 const el=createUsageCapsule({
  value:4750,unit:'Token',limit:10000,privacy,
  onClick(){const next=capsule(!privacy);el.replaceWith(next);next.focus()}
 })
 return el
}
const heading=document.createElement('h2')
const content=row('page-state')
const status=document.createElement('span')
const orb=createStatusOrb({state:'working'})
const bar=createQuantumProgress({value:68,effect:'wave'})
const dock=createFloatingDock({items:options.slice(0,2).map((o,i)=>({
 ...o,icon:['⌂','☆'][i],onClick:()=>go(o.value),active:i===0
}))})
function go(id:string){segments.querySelectorAll('button')[options.findIndex(o=>o.value===id)]?.click()}
function navigate(id:string){
 const home=id==='home'
 heading.textContent=home?'主页':'收藏'
 content.replaceChildren(heading,createStatusBadge({state:home?'live':'stale'}))
 status.textContent=home?'正在整理':'正在回顾'
 orb.update({state:home?'working':'thinking'})
 bar.update({effect:home?'wave':'quantum',value:home?68:null})
 Array.from(dock.children).forEach((node,i)=>{
  if(options[i].value===id)node.setAttribute('aria-current','page')
  else node.removeAttribute('aria-current')
 })
}
const segments=createSegmentedControl({label:'视图',options,value:'home',onChange:navigate})
navigate('home')
const header=document.createElement('header')
header.append(title,segments)
const photo=new Image()
const map=createPhotoMap({points,onSelect:p=>show(points.findIndex(pt=>p.id===pt.id))})
const stack=createPhotoStack({items:covers,onSelect:show})
function show(index:number){
 photo.src=covers[index].src
 photo.alt=covers[index].title
 map.update({selectedId:points[index].id})
 stack.update({index})
}
show(0)
root.append(
 header,
 row('actions',createBeamCard({children:content}),capsule(),dock),
 row('content',
  row('surface',createParticleGlow({children:photo,color:'#ffd184',reach:28})),
  map,stack,
  createPhotoCompare({before:covers[0],after:covers[1]}),
  createMapCard({points:route,mode:'dark',projection:'globe',shape:'tiles'}),
  createAuroraBackground({palette:'iris',children:row('flow',orb,status)}),
  createMetricCard(metric),createActivityHeatmap({days,unit:' 次'}),
  row('flow',bar,createShortcutBar({items:actions,onAction:go}))
 )
)
