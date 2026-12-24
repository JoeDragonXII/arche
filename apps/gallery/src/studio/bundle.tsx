import {requirements} from './requirements'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import {toBlob} from 'html-to-image'
import sketchCSS from './scene.css?inline'
import {strToU8,zipSync} from 'fflate'
import type {DesignDocument} from './document'
import type {Board} from './schema'
import {Scene} from './scene'
import {download,html,designJson} from './export'
import {actions,destination,validLinks} from './interactions'

export const recipients={
 通用:'按工作区约定实现页面与交互，说明运行方式和验证结果。',
 Codex:'先阅读工作区 AGENTS.md 和已有实现。分步修改并运行相关测试，交付时列出变更、验证结果及未决项。',
 Gemini:'先核对项目规范与现有设计系统。实现各页面并逐页对照预览，附关键状态和窄屏检查结果。',
 已有项目:'沿用目标项目的技术栈、路由、组件和设计规范。保留业务接口与数据流，避免添加重复依赖。下文的技术选型仅作参考。'
}
export type Recipient=keyof typeof recipients
const extraChecks:Record<Recipient,string[]>={
 通用:['- [ ] 附运行方式与关键页面截图说明。'],
 Codex:['- [ ] 按任务最小范围修改，执行项目构建与相关回归检查。'],
 Gemini:['- [ ] 核对桌面与窄屏排版、关键状态切换及无多余占位文案。'],
 已有项目:['- [ ] 确认未破坏既有路由、接口契约与样式作用域。']
}

// Sketch elements share one stylesheet. Serialize the subtree once instead
// of copying every computed style on every node. Keep the previous encoder
// for browsers with restricted SVG canvas support.
async function sketchBlob(node:HTMLElement,board:Board,ratio:number){
 const {width,height}=board
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('width',String(width))
 svg.setAttribute('height',String(height))
 const foreign=document.createElementNS(svg.namespaceURI,'foreignObject')
 foreign.setAttribute('width','100%')
 foreign.setAttribute('height','100%')
 const wrapper=document.createElement('div')
 const style=document.createElement('style')
 style.textContent=sketchCSS
 wrapper.append(style,node.cloneNode(true))
 foreign.append(wrapper)
 svg.append(foreign)
 const image=new Image()
 const canvas=document.createElement('canvas')
 try{
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
  await image.decode()
  canvas.width=Math.round(width*ratio)
  canvas.height=Math.round(height*ratio)
  const ctx=canvas.getContext('2d')
  if(!ctx)throw Error('无法创建预览画布')
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG 编码失败'))))
 }finally{
  canvas.width=0
  canvas.height=0
  image.src=''
 }
}

// Render a clean, unscaled wireframe. Live widgets, WebGL and editor handles
// belong to the interactive preview, never to the static layout reference.
async function wireframe(board:Board){
 const host=document.createElement('div')
 host.inert=true
 host.style.cssText='position:fixed;left:-100000px;top:0;pointer-events:none'
 document.body.append(host)
 const root=createRoot(host)
 try{
  flushSync(()=>root.render(<Scene doc={board} sketch paused editing/>))
  const node=host.querySelector<HTMLElement>('.ls-page')!
  const ratio=Math.min(1,2560/Math.max(board.width,board.height))
  const png=await sketchBlob(node,board,ratio).catch(()=>toBlob(node,{pixelRatio:ratio,skipFonts:true}))
  if(!png)throw Error('无法生成布局预览图')
  return new Uint8Array(await png.arrayBuffer())
 }finally{
  root.unmount()
  host.remove()
 }
}

export function buildTask(doc:Board|DesignDocument,body:string,recipient:Recipient){
 const pages=doc.schema===2?doc.pages:[{id:'current',board:doc}]
 const active=doc.schema===2?doc.activePageId:'current'
 const links=doc.schema===2?validLinks(doc,true):[]
 const lines=pages.map(({board,id},i)=>{
  const file=id===active?'preview.png':'pages/'+(i+1)+'.png'
  return {file,board,title:(i+1)+' · '+(board.title||'未命名页面')+' ('+board.width+' × '+board.height+')'}
 })
 const task=[
  '# '+(doc.title||'未命名设计')+' · 开发任务',
  '交付对象 · '+recipient+'\n\n'+recipients[recipient],
  '## 参考文件',
  '以 requirements.json 查看标注、布局规则与交互目标。用 layout.json 核对尺寸、层级和标注。打开 preview.html 查看交互和动效。interactions.json 列出可演示的连线。PNG 为简笔布局参考。',
  lines.map(p=>'- '+p.title+' · ['+p.file+']('+p.file+')').join('\n'),
  '## 需求说明',body,
  '## 验收清单',
  ['- [ ] 对照 '+pages.length+' 个页面检查层级、文案、必留项和自适应布局。',
   '- [ ] 在桌面和手机宽度检查内容遮挡、键盘操作及滚动。',
   ...extraChecks[recipient],
   ...links.map(l=>{
    const from=pages.find(p=>p.id===l.page)!.board
    const target=destination(l.action)?pages.find(p=>p.id===l.target)?.board.title:from.layers.find(n=>n.id===l.target)?.name
    const note=l.note?.trim()?' · '+l.note.trim():''
    return '- [ ] '+from.title+' / '+from.layers.find(n=>n.id===l.layer)!.name+' · '+(l.trigger==='click'?'点击':'悬停')+' → '+actions[l.action]+' '+(target??'')+note
   })].join('\n')
 ].join('\n\n')
 return {pages,active,links,lines,task}
}

export async function bundle(doc:Board|DesignDocument,body:string,recipient:Recipient,progress:(text:string)=>void){
 const layout=await designJson(doc)
 const {pages,active,links,lines,task}=buildTask(doc,body,recipient)
 const files:Record<string,Uint8Array>={
  'TASK.md':strToU8(task),
  'layout.json':strToU8(layout),
  'requirements.json':strToU8(JSON.stringify(requirements(doc))),
  'interactions.json':strToU8(JSON.stringify({activePageId:active,pages:pages.map(({id,board},i)=>({id,title:board.title,preview:lines[i].file})),links},null,2)),
  'preview.html':strToU8(await html(doc))
 }
 for(const [i,p] of lines.entries()){
  progress('生成预览 '+(i+1)+' / '+lines.length)
  files[p.file]=await wireframe(p.board)
 }
 progress('打包中…')
 download(doc.title,'zip',new Uint8Array(zipSync(files,{level:3})))
}
