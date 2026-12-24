import type {Board,Layer} from './schema'
import {children,find} from './tree'

export type Variant=NonNullable<Layer['variant']>
export const variantNames:Record<Variant,string>={
 primary:'主要按钮',secondary:'次要按钮',outline:'描边按钮',icon:'图标按钮',plain:'文字按钮',
 normal:'普通输入',search:'搜索框',password:'密码框',multiline:'多行输入',
 simple:'普通列表',illustrated:'图文列表',tiles:'网格列表',
 top:'顶部导航',side:'侧边导航',bottom:'底部导航',compact:'紧凑工具栏',grouped:'分组工具栏',
 card:'普通卡片',metric:'统计卡片',horizontal:'横向信息卡片'
}
export function variants(n:Layer):Variant[]{
 switch(n.kind){
 case 'button':return ['primary','secondary','outline','icon','plain']
 case 'input':return ['normal','search','password','multiline']
 case 'list':return ['simple','illustrated','tiles']
 case 'frame':return n.divider?[]:['top','side','bottom','compact','grouped','card','metric','horizontal']
 default:return []
 }
}
export function variantPatch(doc:Board,n:Layer,variant:Variant):Partial<Layer>{
 const out:Partial<Layer>={variant}
 const base=n.basis??n.flowSize??n
 if(n.kind==='button'){
  const strong=variant==='primary'||variant==='icon'
  const outline=variant==='outline'
  Object.assign(out,{fill:strong?'#6649e8':outline?'#ffffff':variant==='plain'?'transparent':'#efebff',
   ink:strong?'#ffffff':'#5638c7',border:outline?1:0,stroke:'#7457e9',
   ...(variant==='icon'&&(!n.icon||n.icon==='none')?{icon:'sparkles'}:{})})
 }else if(n.kind==='input'){
  if(variant==='multiline'&&base.h<96)out.h=112
  else if(n.variant==='multiline'&&variant!=='multiline'&&base.h===112)out.h=48
 }else if(n.kind==='frame'){
  const parent=find(doc,n.parent)
  const w=parent?.w??doc.width,h=parent?.h??doc.height
  const items=children(doc,n.id).filter(c=>!c.hidden)
  const widest=Math.max(0,...items.map(c=>(c.basis??c).w))
  Object.assign(out,{flowSize:undefined,basis:undefined})
  if(variant==='side'||variant==='top'||variant==='bottom'){
   const side=variant==='side'
   const height=side?h:Math.min(h,Math.max(76,...items.map(c=>(c.basis??c).h+16)))
   Object.assign(out,{flow:side?'column':'row',layout:undefined,padding:undefined,gap:8,
    w:side?Math.min(w,Math.max(208,widest+16)):w,h:height,widthMode:undefined,heightMode:undefined})
   if(!parent?.flow)Object.assign(out,{x:0,y:variant==='bottom'?h-height:0})
  }else if(variant==='compact'||variant==='grouped'){
   const col=base.h>base.w
   const gap=variant==='compact'?4:20
   const length=items.reduce((sum,c)=>sum+(c.basis??c)[col?'h':'w'],16)+Math.max(0,items.length-1)*gap
   Object.assign(out,{flow:'auto',layout:undefined,padding:undefined,gap,
    ...(items.length?{[col?'h':'w']:Math.max(64,length)}:{})})
  }else{
   Object.assign(out,{flow:variant==='horizontal'?'row':variant==='metric'?'column':'auto',
    layout:'wrap',padding:variant==='metric'?12:16,gap:variant==='metric'?4:12,
    radius:14,border:1,fill:variant==='metric'?'#f3f0ff':'#ffffff'})
  }
 }
 return out
}
