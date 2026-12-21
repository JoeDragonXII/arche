import {createElement,useLayoutEffect,useRef,type ReactElement,type ReactNode} from 'react'
import {baseAttributes, type Surface, type Instance} from '../core/surface.js'
import type {Base} from '../core/index.js'

export function reactSurface<P extends Base,Content extends boolean=false>(view:Surface<P>,content?:Content){
 function Component(props:P & (Content extends true?{children?:ReactNode}:unknown)):ReactElement{
  const layer=useRef<HTMLDivElement>(null)
  const instance=useRef<Instance<P>|null>(null)
  const latest=useRef<P>(props)
  // React controls the content slot and lets the renderer own its sibling.
  useLayoutEffect(()=>{
    latest.current=props
    const current=view.mount(layer.current!,props)
    instance.current=current
    return ()=>{instance.current=null;current.destroy();layer.current?.replaceChildren()}
  },[])
  useLayoutEffect(()=>{
   if(latest.current!==props){latest.current=props;instance.current?.update(props)}
  })
  return createElement('div',baseAttributes(view.name,props),
   createElement('div',{ref:layer,className:'lui-view'}),
   content?createElement('div',{className:'lui-slot'},(props as {children?:ReactNode}).children):null
  )
 }
 Component.displayName=view.name
 return Component
}
