import {useState,type ReactNode} from 'react'

type Numeric={label:string;value:number;min?:number;max?:number;step?:number;set:(n:number)=>void}
export function NumberField({label,value,min=-100000,max=100000,step=1,set}:Numeric){
 const [draft,type]=useState<string|null>(null)
 return <label className="st-num"><span>{label}</span><input type="number" aria-label={label} value={draft??value} min={min} max={max} step={step} onChange={e=>{
  type(e.target.value)
  if(Number.isFinite(e.target.valueAsNumber)&&e.target.valueAsNumber>=min&&e.target.valueAsNumber<=max)set(e.target.valueAsNumber)
 }} onBlur={()=>type(null)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></label>
}
export function Slider({label,value,min=0,max=100,step=1,set}:Numeric){
 return <label className="st-slider"><span>{label}</span><input type="range" aria-label={label} value={value} min={min} max={max} step={step} onChange={e=>set(e.target.valueAsNumber)}/><output>{Math.round(value*100)/100}</output></label>
}
export function ColorField({label,value,set,clear}:{label:string;value:string;set:(v:string)=>void;clear?:boolean}){
 const [draft,type]=useState('')
 return <div className="st-color"><span>{label}</span><div>
 <input type="color" aria-label={label} value={value==='transparent'?'#ffffff':value} onChange={e=>{type('');set(e.target.value)}}/>
 <input type="text" aria-label={label+'色值'} value={draft|| (value==='transparent'?'透明':value.toUpperCase())} onFocus={e=>e.target.select()} onBlur={()=>type('')} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onChange={e=>{
  type(e.target.value)
  if(/^#?[a-f0-9]{6}$/i.test(e.target.value))set('#'+e.target.value.replace('#',''))
 }}/>
 {clear&&<button type="button" title="设为透明" aria-label="设为透明" onClick={()=>{type('');set('transparent')}}>∅</button>}
 </div></div>
}
export function Toggle({label,value,set}:{label:string;value:boolean;set:(v:boolean)=>void}){
 return <label className="st-toggle"><span>{label}</span><input aria-label={label} type="checkbox" checked={value} onChange={e=>set(e.target.checked)}/></label>
}
export function Choice<T extends string>({label,value,items,titles,set}:{label:string;value:T;items:readonly T[];titles?:readonly string[];set:(v:T)=>void}){
 return <label className="st-opt"><span>{label}</span><select aria-label={label} value={value} onChange={e=>set(e.target.value as T)}>
 {items.map((k,i)=><option key={k} value={k}>{titles?.[i]??k}</option>)}
 </select></label>
}
export function Words({label,value,placeholder,lines,max=4000,set}:{label:string;value:string;placeholder?:string;lines?:number;max?:number;set:(v:string)=>void}){
 return <label className="st-words"><span>{label}</span>{lines?<textarea aria-label={label} maxLength={max} rows={lines} placeholder={placeholder} value={value} onChange={e=>set(e.target.value)}/>:<input aria-label={label} type="text" placeholder={placeholder} maxLength={max} value={value} onChange={e=>set(e.target.value)}/>}</label>
}
export function Fieldset({title,children,aside}:{title:string;children:ReactNode;aside?:ReactNode}){
 return <section className="st-group"><h3>{title}{aside}</h3>{children}</section>
}
