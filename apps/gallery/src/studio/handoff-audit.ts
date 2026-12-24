import type {DesignDocument} from './document'
import type {Board,Layer} from './schema'
import {layerIndex} from './tree'
import {validLinks} from './interactions'

export interface HandoffSummary {
 pageCount:number
 layerCount:number
 requiredCount:number
 noteCount:number
 linkCount:number
 packageFiles:string[]
 hints:{text:string;action?:'project'|'page'}[]
}

// Audit intent once per visible component, never serialize raw parameter lists into hints.
function motionFlags(n:Layer){
 let hover=false,click=false,inactive=false
 for(const [kind,fx] of Object.entries(n.effects)){
  if(!fx?.enabled)continue
  if(('intensity' in fx&&fx.intensity===0)||('density' in fx&&fx.density===0)||('speed' in fx&&fx.speed===0)){
   inactive=true
   continue
  }
  if(kind==='BeamCard'||kind==='HoverLift'||('trigger' in fx&&fx.trigger==='hover'))hover=true
  if(kind==='PressBounce')click=true
 }
 return {hover,click,inactive}
}

export function summarizeHandoff(doc:Board|DesignDocument):HandoffSummary{
 const pages=doc.schema===2?doc.pages:[{id:'current',board:doc}]
 const links=doc.schema===2?validLinks(doc,true):[]
 let layerCount=0
 let requiredCount=0
 let noteCount=0
 const described=new Set(links.map(l=>[l.page,l.layer,l.trigger].join(':')))
 const missing=new Set<string>()
 const zero=new Set<string>()
 const unnamed:string[]=[]
 const empty:string[]=[]
 for(const [i,{id,board}] of pages.entries()){
  const idx=layerIndex(board)
  for(const n of idx.visible.values()){
   const flags=motionFlags(n)
   if(!flags.inactive&&!flags.hover&&!flags.click)continue
   const label=(pages.length>1?(board.title||'第 '+(i+1)+' 页')+' / ':'')+(n.name||n.kind)
   if(flags.inactive)zero.add(label)
   if(n.note.trim())continue
   for(const trigger of ['hover','click'] as const){
    if(flags[trigger]&&!described.has([id,n.id,trigger].join(':')))
     missing.add(label+'（'+(trigger==='hover'?'悬停':'点击')+'）')
   }
  }
  layerCount+=idx.visible.size
  requiredCount+=idx.required
  noteCount+=idx.noteCount
  if(!board.title.trim())unnamed.push('第 '+(i+1)+' 页')
  if(!idx.visible.size)empty.push(board.title.trim()||'第 '+(i+1)+' 页')
 }
 const packageFiles=[
  'TASK.md',
  'layout.json','requirements.json',
  'interactions.json',
  'preview.html',
  'preview.png',
  ...(pages.length>1?['pages/ ('+(pages.length-1)+' 张)']:[])
 ]
 const hints:HandoffSummary['hints']=[]
 if(!doc.brief.trim())hints.push({text:doc.schema===2?'项目目标为空，建议补充整体背景与验收重点':'页面目标为空，建议在画板说明中补充设计意图',action:doc.schema===2?'project':'page'})
 if(unnamed.length)hints.push({text:unnamed.join('、')+'尚未命名，AI 会使用占位标题'})
 if(empty.length)hints.push({text:empty.join('、')+'暂无可见图层'})
 const sample=(items:Set<string>)=>[...items].slice(0,2).join('、')+(items.size>2?' 等':'')
 if(missing.size)hints.push({text:sample(missing)+' 可补充触发后的反馈，注明是否仅作装饰。'})
 if(zero.size)hints.push({text:sample(zero)+' 有动效参数为零，请确认是否需要静止效果。'})
 if(!missing.size&&layerCount>0&&requiredCount===0&&noteCount===0)hints.push({text:'暂无「必留」或交付标注，AI 将按结构自由发挥'})
 return {pageCount:pages.length,layerCount,requiredCount,noteCount,linkCount:links.length,packageFiles,hints}
}
