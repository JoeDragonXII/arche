import type {DesignDocument} from './document'
import type {Board,Layer} from './schema'
import {lineage} from './tree'

export const actions={
 jump:'跳转页面',back:'返回',modal:'打开弹窗',drawer:'打开抽屉',close:'关闭浮层',
 toggle:'展开 / 折叠',loading:'加载中',success:'成功',failure:'失败',reset:'还原状态'
} as const
export type Action=keyof typeof actions
export type Link={page:string;layer:string;trigger:'click'|'hover';action:Action;target?:string;note?:string}
export const destination=(a:Action)=>a==='jump'||a==='modal'||a==='drawer'
export const local=(a:Action)=>!destination(a)&&a!=='back'&&a!=='close'
export const label=(n:Layer)=>n.kind==='button'&&n.text?n.text:n.name||n.kind
export function validLinks(design:DesignDocument,visibleOnly=false){
 const pages=new Map(design.pages.map(({id,board})=>[id,new Map(board.layers
  .filter(n=>!visibleOnly||!lineage(board,n).some(p=>p.hidden)).map(n=>[n.id,n]))]))
 const used=new Set<string>()
 return (design.links??[]).filter(l=>{
  const source=pages.get(l.page)
  const key=[l.page,l.layer,l.trigger].join(':')
  if(!source?.has(l.layer)||used.has(key)||l.trigger==='hover'&&!local(l.action))return false
  used.add(key)
  if(destination(l.action))return !!l.target&&l.page!==l.target&&pages.has(l.target)
  if(!local(l.action))return l.target===undefined
  const target=source.get(l.target??'')
  if(!target)return false
  if(l.action==='toggle'){
   let node=source.get(l.layer)
   while(node){
    if(node===target)return false
    node=node.parent?source.get(node.parent):undefined
   }
  }
  return true
 })
}
export function cleanLinks(design:DesignDocument):DesignDocument{
 if(!design.links?.length)return design
 const links=validLinks(design)
 return links.length===design.links.length?design:{...design,links}
}

export function describeLinks(design:DesignDocument,detail=false){
 const pages=design.pages
 const title=(id:string)=>{const i=pages.findIndex(p=>p.id===id);return (i+1)+' · '+pages[i].board.title}
 const lines=validLinks(design,true).map(l=>{
  const board=pages.find(p=>p.id===l.page)!.board
  const name=(id:string)=>label(board.layers.find(n=>n.id===id)!)+(detail?' ['+id+']':'')
  const target=l.target?destination(l.action)?title(l.target):name(l.target):''
  const note=l.note?.trim()?'（'+l.note.trim()+'）':''
  return '- '+title(l.page)+' / '+name(l.layer)+' · '+(l.trigger==='click'?'点击':'悬停（移开恢复）')+' → '+actions[l.action]+' '+target+note
 })
 return lines.length?'## 交互流程\n'+lines.join('\n'):''
}

export type Feedback=Partial<Record<string,Action>>
export function present(board:Board,feedback:Feedback):Board{
 return {...board,layers:board.layers.map(n=>{
  const state=feedback[n.id]
  if(state==='toggle')return {...n,hidden:true}
  if(state!=='loading'&&state!=='success'&&state!=='failure')return n
  const text=actions[state]
  if(n.kind==='StatusOrb'||n.kind==='QuantumProgress')return {...n,props:{...n.props,
   state:state==='success'?'completed':state==='failure'?'error':'working',progress:state==='success'?100:null}}
  if(n.kind==='StatusBadge')return {...n,text,props:{...n.props,badge:state==='success'?'live':state==='failure'?'error':'loading'}}
  if(n.kind==='button'||n.kind==='text')return {...n,text}
  return n
 })}
}
