import type {Base} from './index.js'
import {action,captionBar,clamp,node,type Surface} from './surface.js'

export type Photo={title:string;src?:string;note?:string}
export type PhotoCompareProps=Base & {
 before:Photo
 after:Photo
 position?:number
 view?:'split'|'pair'
 onChange?:(percentage:number)=>void
}
export type PhotoStackProps=Base & {
 items:readonly Photo[]
 index?:number
 onSelect?:(index:number,photo:Photo)=>void
}
export type Shortcut={id:string;label:string;key:string;disabled?:boolean}
export type ShortcutBarProps=Base & {
 label?:string
 items:readonly Shortcut[]
 onAction?:(id:string)=>void
}

/** The fallback stays in the layout even when an image is unavailable. */
function photoFrame(){
 const root=node('div','lui-picture')
 const caption=node('span','lui-picture-label')
 const initial=node('span','lui-picture-empty')
 initial.setAttribute('aria-hidden','true')
 root.append(initial,caption)
 let source:string|undefined,image:HTMLImageElement|undefined
 function update(photo:Photo){
   caption.textContent=photo.title
   initial.textContent=Array.from(photo.title)[0]??'·'
   if(source!==photo.src){
    source=photo.src
    image?.remove()
    image=undefined
    if(source){
      const img=node('img','')
      img.draggable=false
      img.alt=''
      img.decoding='async'
      img.addEventListener('error',()=>img.remove(),{once:true})
      img.src=source
      root.insertBefore(img,caption)
      image=img
    }
   }
 }
 return {root,update}
}

export const photoCompare:Surface<PhotoCompareProps>={
 name:'compare',
 mount(layer,initial){
  const a=photoFrame(),b=photoFrame(),bar=node('div','lui-compare-line'),handle=node('span','')
  const slider=node('input','lui-compare-range')
  slider.type='range'
  slider.min='0';slider.max='100';slider.step='1'
  bar.setAttribute('aria-hidden','true')
  bar.append(handle)
  layer.append(b.root,a.root,bar,slider)
  layer.setAttribute('role','group')
  let props=initial
  function move(value:number){
   slider.value=String(Math.round(clamp(value,0,100,50)))
   const position=slider.valueAsNumber
   layer.style.setProperty('--lui-cut',position+'%')
   slider.setAttribute('aria-valuetext',props.before.title+' '+position+'%，'+props.after.title+' '+(100-position)+'%')
  }
  slider.oninput=()=>{
    move(slider.valueAsNumber)
    props.onChange?.(slider.valueAsNumber)
  }
  function update(p:PhotoCompareProps){
   const changed=p.position!==props.position
   props=p
   a.update(p.before);b.update(p.after)
   const pair=p.view==='pair'
   layer.dataset.view=pair?'pair':'split'
   slider.hidden=bar.hidden=pair
   layer.setAttribute('aria-label',p.before.title+' 与 '+p.after.title+' 的图片对比')
   slider.setAttribute('aria-label','调整分界线')
   move(changed?p.position??50:slider.valueAsNumber)
  }
  update(initial)
  move(initial.position??50)
  return {update,destroy(){}}
 }
}

export const photoStack:Surface<PhotoStackProps>={
 name:'stack',
 mount(layer,initial){
  let props=initial,index=0,start:{x:number;y:number;id:number}|undefined
  const deck=node('div','lui-photo-deck')
  const cards=Array.from({length:3},photoFrame)
  const caption=captionBar('张照片',step)
  const empty=node('span','lui-stack-empty','暂无照片')
  deck.append(...cards.map(c=>c.root),empty)
  deck.setAttribute('aria-hidden','true')
  layer.setAttribute('role','group')
  layer.setAttribute('aria-label','照片叠放')
  layer.append(deck,caption.row)
  function draw(){
   const n=props.items.length
   const photo=props.items[index]
   empty.hidden=n>0
   caption.next.hidden=caption.previous.hidden=n<2
   caption.title.textContent=photo?.title??''
   caption.note.textContent=photo?[photo.note,(index+1)+' / '+n].filter(Boolean).join(' · '):''
   caption.row.hidden=!n
   layer.setAttribute('aria-label',photo?'照片叠放，左右键切换':'暂无照片')
   cards.forEach((card,i)=>{
    card.root.hidden=i>=n
    if(i<n)card.update(props.items[(index+i)%n])
   })
   deck.dataset.index=String(index)
  }
  function step(amount:number){
   const n=props.items.length
   if(n<2)return
   const i=(index+n+amount)%n
   if(props.index===undefined){index=i;draw()}
   props.onSelect?.(i,props.items[i])
  }
  layer.onkeydown=e=>{
   if(props.items.length<2||e.altKey||e.metaKey||e.ctrlKey||e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
   e.preventDefault()
   step(e.key==='ArrowLeft'?-1:1)
  }
  deck.onpointerdown=e=>{
    if(e.button!==0||!e.isPrimary||props.items.length<2)return
    start={x:e.clientX,y:e.clientY,id:e.pointerId}
    deck.setPointerCapture(e.pointerId)
  }
  deck.onpointerup=e=>{
   if(start?.id!==e.pointerId)return
   const dx=e.clientX-start.x,dy=e.clientY-start.y
   start=undefined
   if(Math.abs(dx)>Math.max(25,Math.abs(dy)*1.3))step(dx<0?1:-1)
  }
  deck.onlostpointercapture=deck.onpointercancel=()=>{start=undefined}
  function update(p:PhotoStackProps){
   props=p
   index=Math.trunc(clamp(p.index??index,0,Math.max(0,p.items.length-1)))
   draw()
  }
  update(initial)
  return {update,destroy(){}}
 }
}

export const shortcutBar:Surface<ShortcutBarProps>={
 name:'keys',
 mount(layer,initial){
  let props=initial,buttons:HTMLButtonElement[]=[],timer:number|undefined
  layer.setAttribute('role','group')
  function run(i:number){
    const item=props.items[i]
    if(!item||item.disabled)return
    window.clearTimeout(timer)
    for(const b of buttons)delete b.dataset.hit
    const b=buttons[i]
    b.dataset.hit='true'
    timer=window.setTimeout(()=>delete b.dataset.hit,240)
    props.onAction?.(item.id)
  }
  // Local shortcuts never take over a page's text fields, modifiers or menu keys.
  layer.onkeydown=e=>{
   if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||['Tab','Enter',' ','Escape'].includes(e.key))return
   const i=props.items.findIndex(it=>!it.disabled&&it.key.toLowerCase()===e.key.toLowerCase())
   if(i<0)return
   e.preventDefault()
   buttons[i].focus({preventScroll:true})
   run(i)
  }
  function update(p:ShortcutBarProps){
   props=p
   layer.setAttribute('aria-label',p.label??'快捷操作')
   while(buttons.length>p.items.length)buttons.pop()?.remove()
   p.items.forEach((item,i)=>{
    let button=buttons[i]
    if(!button){
      button=action('','',()=>run(i))
      button.append(node('span',''),node('kbd',''))
      buttons.push(button)
      layer.append(button)
    }
    button.firstElementChild!.textContent=item.label
    button.lastElementChild!.textContent=item.key
    button.title=item.label+' · '+item.key
    button.disabled=!!item.disabled
    button.setAttribute('aria-label',button.title)
    button.setAttribute('aria-keyshortcuts',item.key)
   })
  }
  update(initial)
  return {update,destroy(){window.clearTimeout(timer)}}
 }
}
