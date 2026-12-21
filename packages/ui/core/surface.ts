import type {Base} from './index.js'

/** A view owns only this host's interior. Both adapters use the same lifetime. */
export interface Instance<Props> {
 update(props:Props):void
 destroy():void
}
export interface Surface<Props extends Base>{
 name:string
 mount(host:HTMLElement,props:Props):Instance<Props>
}
export type Motion={paused?:boolean; speed?:number}
export function clamp(n:number,lo:number,hi:number,fallback=lo){
 return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback
}
export function speed(p:Motion){return p.paused?0:clamp(p.speed??1,0,3,1)}
export function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,text?:string){
 const el=document.createElement(tag)
 if(cls)el.className=cls
 if(text!==undefined)el.textContent=text
 return el
}
export function action(label:string,cls:string,click:()=>void,text?:string){
 const el=node('button',cls,text)
 el.type='button'
 el.setAttribute('aria-label',label)
 el.title=label
 el.addEventListener('click',click)
 return el
}
export function decorativeCanvas(){
 const el=node('canvas','lui-canvas')
 el.setAttribute('aria-hidden','true')
 return el
}
export function random(seed:number){
 let state=seed>>>0
 return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
}
export function textColor(value:string|undefined,fallback:string){
 return value&&CSS.supports('color',value)?value:fallback
}
export function baseAttributes(name:string,p:Base) {
 return {className:['lui','lui-surface','lui-'+name,p.className].filter(Boolean).join(' '),'data-theme':p.theme,'data-mode':p.mode,'data-size':p.size}
}

const paths={
 prev:'M15 18l-6-6 6-6',
 next:'M9 6l6 6-6 6',
 plus:'M5 12h14M12 5v14',
 minus:'M5 12h14',
 center:'M12 2v3M12 19v3M2 12h3M19 12h3M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14M12 11v2',
}
export function iconButton(label:string,icon:keyof typeof paths,click:()=>void){
 const button=action(label,'lui-icon-btn',click)
 const ns='http://www.w3.org/2000/svg'
 const svg=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path')
 svg.setAttribute('aria-hidden','true')
 svg.setAttribute('viewBox','0 0 24 24')
 line.setAttribute('d',paths[icon])
 svg.append(line)
 button.append(svg)
 return button
}
export function captionBar(subject:string,step:(offset:number)=>void){
 const row=node('div','lui-caption-row'),caption=node('div','lui-caption')
 const title=node('strong',''),note=node('span','')
 const previous=iconButton('上一'+subject,'prev',()=>step(-1))
 const next=iconButton('下一'+subject,'next',()=>step(1))
 caption.setAttribute('aria-live','polite')
 caption.setAttribute('aria-atomic','true')
 caption.append(title,note)
 row.append(caption,previous,next)
 return {row,title,note,previous,next}
}
