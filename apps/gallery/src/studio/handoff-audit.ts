import type {DesignDocument} from './document'
import type {Board} from './schema'
import {visible} from './description'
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

export function summarizeHandoff(doc:Board|DesignDocument):HandoffSummary{
 const pages=doc.schema===2?doc.pages:[{id:'current',board:doc}]
 const links=doc.schema===2?validLinks(doc,true):[]
 let layerCount=0
 let requiredCount=0
 let noteCount=0
 const unnamed:string[]=[]
 const empty:string[]=[]
 for(const [i,{board}] of pages.entries()){
  const nodes=visible(board)
  layerCount+=nodes.length
  for(const n of nodes){
   if(n.required)requiredCount++
   if(n.note.trim())noteCount++
  }
  if(!board.title.trim())unnamed.push('第 '+(i+1)+' 页')
  if(!nodes.length)empty.push(board.title.trim()||'第 '+(i+1)+' 页')
 }
 const packageFiles=[
  'TASK.md',
  'layout.json',
  'interactions.json',
  'preview.html',
  'preview.png',
  ...(pages.length>1?['pages/ ('+(pages.length-1)+' 张)']:[])
 ]
 const hints:HandoffSummary['hints']=[]
 if(!doc.brief.trim())hints.push({text:doc.schema===2?'项目目标为空，建议补充整体背景与验收重点':'页面目标为空，建议在画板说明中补充设计意图',action:doc.schema===2?'project':'page'})
 if(unnamed.length)hints.push({text:unnamed.join('、')+'尚未命名，AI 会使用占位标题'})
 if(empty.length)hints.push({text:empty.join('、')+'暂无可见图层'})
 if(layerCount>0&&requiredCount===0&&noteCount===0)hints.push({text:'暂无「必留」或交付标注，AI 将按结构自由发挥'})
 return {pageCount:pages.length,layerCount,requiredCount,noteCount,linkCount:links.length,packageFiles,hints}
}
