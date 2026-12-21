import {baseAttributes, node, type Surface, type Instance} from '../core/surface.js'
import type {Base} from '../core/index.js'

export type LiveElement<P>=HTMLElement & {update(patch:Partial<P>):void;destroy():void}
type Hooks = HTMLElement & {connectView?:()=>void;disconnectView?:()=>void}
const tag='long-ui-view'
// The host has no shadow DOM. Its lifecycle frees observers even when clients
// simply call remove(), replaceChildren() or clear their containing page.
function makeHost(){
 if(!customElements.get(tag)){
  customElements.define(tag,class extends HTMLElement{
   connectedCallback(){(this as Hooks).connectView?.()}
   disconnectedCallback(){(this as Hooks).disconnectView?.()}
  })
 }
 return document.createElement(tag) as Hooks
}
export function vanillaSurface<P extends Base,Content extends boolean=false>(view:Surface<P>,content?:Content){
 type Props=P & (Content extends true?{children?:Node|string}:unknown)
 return (initial:Props):LiveElement<Props>=>{
  let props=initial
  const root=makeHost() as Hooks & LiveElement<Props>
  const layer=node('div','lui-view')
  const slot=content?node('div','lui-slot'):null
  root.append(layer)
  if(slot)root.append(slot)
  let instance:Instance<P>|undefined
  const apply=()=>{
    const {className,...attrs}=baseAttributes(view.name,props)
    root.className=className
    for(const [key,value] of Object.entries(attrs)){
      if(value===undefined)root.removeAttribute(key);else root.setAttribute(key,value)
    }
    if(slot){
      const child=(props as {children?:Node|string}).children
      if(typeof child==='string'){if(slot.textContent!==child)slot.textContent=child}
      else if(child!==slot.firstChild)slot.replaceChildren(...(child?[child]:[]))
    }
    instance?.update(props)
  }
  root.connectView=()=>{if(!instance)instance=view.mount(layer,props)}
  root.disconnectView=()=>{instance?.destroy();instance=undefined;layer.replaceChildren()}
  root.update=(patch)=>{if(root.connectView){props={...props,...patch};apply()}}
  root.destroy=()=>{root.disconnectView?.();root.connectView=root.disconnectView=undefined;root.remove()}
  apply()
  return root
 }
}
