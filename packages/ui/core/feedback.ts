import {clamp, node} from './surface.js'

const still=(el:HTMLElement)=>!!el.closest('[data-paused=true],[data-sketch=true]')||
  matchMedia('(prefers-reduced-motion: reduce)').matches

// Match by decimal place, not string offset. Keep the caller's exact formatting.
function parse(text:string){
 const match=/[-+−]?\s*[¥￥$€£]?\s*(\d[\d,]*)(?:\.(\d+))?/.exec(text)
 if(!match)return
 const integer=match[1].replaceAll(',',''),fraction=match[2]??''
 const value=Number(integer+'.'+fraction)*(/[-−]/.test(match[0])?-1:1)
 return {value,integer,fraction,offset:match.index+match[0].search(/\d/),end:match.index+match[0].length}
}

// The only text in the DOM is the final value. Outgoing digits are decorative.
export function rollNumber(el:HTMLElement,previous:string,text:string){
 if(previous===text)return
 const from=parse(previous),to=parse(text)
 if(!from||!to||still(el)||from.value===to.value){
  el.textContent=text
  return
 }
 const content=document.createDocumentFragment()
 const direction=to.value>from.value?'up':'down'
 function appendDigit(old:string|undefined,next:string){
  const digit=node('bdi','lui-digit')
  const strip=node('bdi','lui-strip',next)
  const ghost=node('bdi','lui-out')
  ghost.setAttribute('aria-hidden','true')
  ghost.dataset.old=old??''
  if(!next){
   digit.classList.add('lui-retiring')
   digit.setAttribute('aria-hidden','true')
  }
  digit.dataset.direction=direction
  strip.append(ghost)
  digit.append(strip)
  content.append(digit)
 }
 let place=to.integer.length
 for(let i=0;i<text.length;i++){
  const next=text[i]
  if(i<to.offset||i>=to.end||!/[0-9]/.test(next)){
   content.append(next)
   continue
  }
  // Retire lost leading places even if every remaining digit stays put (60 → 0).
  if(i===to.offset){
   for(let j=0;j<from.integer.length-to.integer.length;j++)appendDigit(from.integer[j],'')
  }
  place--
  const old=place>=0?from.integer.at(-1-place):from.fraction[-place-1]
  if(old===next){content.append(next);continue}
  appendDigit(old,next)
 }
 // Restore one text node for selection and screen readers after the transition.
 // An older animation cannot overwrite a rapid update or a privacy mask.
 const animated=content.querySelector('.lui-strip')
 if(!animated){el.textContent=text;return}
 function finish(){
  if(animated?.parentElement?.parentElement===el&&el.textContent===text)el.textContent=text
 }
 animated.addEventListener('animationend',finish,{once:true})
 animated.addEventListener('animationcancel',finish,{once:true})
 el.replaceChildren(content)
}

// For stable, text-only nodes updated by a host renderer. No animation on mount.
export function watchNumber(el:HTMLElement){
 let last=el.textContent
 const observer=new MutationObserver(()=>{
  const text=el.textContent
  if(text===last)return
  rollNumber(el,last,text)
  last=text
 })
 observer.observe(el,{childList:true,subtree:true,characterData:true})
 return ()=>observer.disconnect()
}

let sequence=0
const hints='[data-seat-hint],[data-lui-hint]'

// Use one floating layer per active grid, outside the scrolled / scaled content.
// A manual popover also escapes clipping and the stacking context of a dialog.
export function bindFeedback(root:HTMLElement,config:{
 // A toolbar may own Escape and animate a child inside a stable focus target.
 consumeEscape?:boolean
 hintBox?:(anchor:HTMLElement)=>Element|null
}={}){
 const price=root.querySelector<HTMLElement>('[data-seat-price]')
 const unwatch=price&&watchNumber(price)
 const events=new AbortController()
 const options={signal:events.signal}
 let anchor:HTMLElement|undefined,tip:HTMLElement|undefined
 let frame=0,leave=0
 let savedDescription:string|null=null
 function detach(){
  if(!anchor)return
  if(savedDescription===null)anchor.removeAttribute('aria-describedby')
  else anchor.setAttribute('aria-describedby',savedDescription)
  anchor=undefined
 }
 function close(){
  clearTimeout(leave)
  cancelAnimationFrame(frame)
  window.removeEventListener('keydown',escape,true)
  detach()
  tip?.remove()
  tip=undefined
 }
 function escape(e:KeyboardEvent){
  if(e.key!=='Escape')return
  if(config.consumeEscape!==false){e.preventDefault();e.stopPropagation()}
  close()
 }
 function position(){
  if(!anchor||!tip)return
  const label=anchor.dataset.seatHint??anchor.dataset.luiHint
  if(!label||!root.contains(anchor)||!anchor.isConnected||anchor.matches(':disabled,[aria-disabled=true]'))return close()
  const r=(config.hintBox?.(anchor)??anchor).getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
  const hit=document.elementFromPoint(x,y)
  if(!r.width||!r.height||!anchor.contains(hit))return close()
  if(label!==tip.textContent)tip.textContent=label
  const w=tip.offsetWidth,h=tip.offsetHeight,gap=9,pad=8
  const width=document.documentElement.clientWidth,height=document.documentElement.clientHeight
  const below=r.top<h+gap+pad&&height-r.bottom>r.top
  const left=clamp(x-w/2,pad,width-w-pad)
  const top=clamp(below?r.bottom+gap:r.top-h-gap,pad,height-h-pad)
  const side=below?'below':'above'
  if(tip.dataset.side!==side)tip.dataset.side=side
  const arrow=clamp(x-left,10,w-10)+'px'
  if(tip.style.left!==left+'px')tip.style.left=left+'px'
  if(tip.style.top!==top+'px')tip.style.top=top+'px'
  if(tip.style.getPropertyValue('--tip-x')!==arrow)tip.style.setProperty('--tip-x',arrow)
  frame=requestAnimationFrame(position)
 }
 function show(e:Event){
  const target=e.target instanceof Element?e.target.closest<HTMLElement>(hints):null
  if(!target||!root.contains(target)||target.matches(':disabled,[aria-disabled=true]'))return
  clearTimeout(leave)
  if(anchor===target)return
  detach()
  anchor=target
  if(!tip){
   tip=node('div','lui-tip')
   tip.id='lui-tip-'+(++sequence)
   tip.setAttribute('role','tooltip')
   tip.setAttribute('popover','manual')
   const container=anchor.closest('dialog')??document.body
   container.append(tip)
   tip.showPopover?.()
   window.addEventListener('keydown',escape,true)
  }
  tip.dataset.still=String(still(anchor))
  savedDescription=anchor.getAttribute('aria-describedby')
  const label=anchor.dataset.seatHint??anchor.dataset.luiHint
  if(anchor.getAttribute('aria-label')!==label){
   anchor.setAttribute('aria-describedby',[savedDescription,tip.id].filter(Boolean).join(' '))
  }
  cancelAnimationFrame(frame)
  position()
 }
 function hide(e:Event){
  if(!anchor||!(e.target instanceof Node)||!anchor.contains(e.target))return
  clearTimeout(leave)
  leave=window.setTimeout(close,still(anchor)?0:65)
 }
 root.addEventListener('pointerover',show,options)
 root.addEventListener('focusin',show,options)
 root.addEventListener('pointerout',hide,options)
 root.addEventListener('focusout',hide,options)
 root.addEventListener('pointercancel',close,options)
 return ()=>{events.abort();unwatch?.();close()}
}
