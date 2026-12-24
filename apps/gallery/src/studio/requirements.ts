import type {Board} from './schema'
import type {DesignDocument} from './document'
import {visible} from './description'
import {actions,validLinks,type Link} from './interactions'
import {find} from './tree'

export function requirements(doc:Board|DesignDocument){
 const pages=doc.schema===2?doc.pages:[{id:'current',board:doc}]
 const interactions=new Map<string,Link[]>()
 if(doc.schema===2)for(const link of validLinks(doc,true)){
  const key=link.page+':'+link.layer
  const list=interactions.get(key)??[]
  list.push(link)
  interactions.set(key,list)
 }
 return {title:doc.title,goal:doc.brief,pages:pages.map(({id,board})=>({
  id,title:board.title,goal:board.brief,width:board.width,height:board.height,
  components:visible(board).map(n=>({
   id:n.id,component:n.name,type:n.kind,variant:n.variant,text:n.text,parentId:n.parent,parent:find(board,n.parent)?.name,
   layout:{width:n.widthMode??'default',height:n.heightMode??'default',flow:n.flow??'free',columns:n.flow==='grid'?n.columns??3:undefined,gap:n.gap,padding:n.padding,x:n.x,y:n.y,w:n.w,h:n.h},
   note:n.note,required:n.required,
   interactions:(interactions.get(id+':'+n.id)??[]).map(l=>({
    trigger:l.trigger,action:l.action,label:actions[l.action],targetId:l.target,
    target:l.target?(l.action==='jump'||l.action==='drawer'||l.action==='modal'?pages.find(p=>p.id===l.target)?.board.title:find(board,l.target)?.name):undefined,
    note:l.note
   }))
  }))
 }))}
}
