import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {Copy,Check,MapPin} from 'lucide-react'
import {SegmentedControl,StatusBadge,MetricCard,PhotoMap,ParticleGlow,UsageCapsule,type Theme,type Base} from '@long/ui/react'
import {examples,defaults,type Mode} from './samples'
const inks=[
 ['accent','强调色'],['fg','正文'],['muted','次要文字'],['bg','卡片'],['panel','面板'],['line','描边'],
 ['live','正常'],['loading','进行中'],['stale','待确认'],['error','异常']
]
const sizes=['sm','md','lg'] as const
const places=examples(defaults,true).PhotoMap.points

function Swatch({token,title}:{token:string;title:string}){
 const [copied,set]=useState('')
 const timer=useRef<number|undefined>(undefined)
 useEffect(()=>()=>window.clearTimeout(timer.current),[])
 const variable='--long-'+token
 return <button type="button" aria-label={'复制'+title+'变量'} onClick={async e=>{
  window.clearTimeout(timer.current)
  const color=getComputedStyle(e.currentTarget).getPropertyValue('--lui-'+token).trim()
  try{await navigator.clipboard.writeText(variable+': '+color+';');set('已复制')}catch{set(color)}
  timer.current=window.setTimeout(()=>set(''),1600)
 }}>
  <i style={{background:'var(--lui-'+token+')'}}/>
  <span>{title}<code>{copied||variable}</code></span>{copied==='已复制'?<Check/>:<Copy/>}
 </button>
}

export function Design({theme,mode,paused}:{theme:Theme;mode:Mode;paused:boolean}){
 const [size,resize]=useState<NonNullable<Base['size']>>('md')
 const [id,select]=useState('shanghai')
 const point=places.find(p=>p.id===id)??places[0]
 const base={theme,mode,size}
 const values=places.map(p=>p.count??0)
 const daily=[.16,.28,.32,.56,.6,.83,1].map(f=>Math.round(f*(point.count??0)))
 return <div className="design">
  <section>
    <div className="design-title"><h2>旅行相册</h2>
      <SegmentedControl theme={theme} mode={mode} size="sm" label="组件尺寸" options={sizes.map((value,i)=>({value,label:['小','中','大'][i]}))} value={size} onChange={v=>resize(v as typeof size)}/>
    </div>
    <div className="composition">
     <div className="album">
      <ParticleGlow {...base} density={110} reach={24} paused={paused}>
       <img src={point.imageUrl} alt={point.label+'封面'}/>
      </ParticleGlow>
      <div><b><MapPin/>{point.label}</b><StatusBadge {...base} state="live" label="已归档"/></div>
     </div>
     <PhotoMap {...base} height={286} points={places} selectedId={point.id} onSelect={p=>select(p.id)} markerSize={40}/>
     <div className="album-metrics">
      <UsageCapsule {...base} label={point.label} value={point.count} unit="张" limit={values.reduce((a,b)=>a+b,0)}/>
      <MetricCard {...base} label="累计入选" unit="张" values={daily} labels={daily.map((_,i)=>"第 "+(i+1)+" 天")}/>
     </div>
    </div>
  </section>
  <section>
    <h2>色彩与状态</h2>
    <div className="lui swatches" data-theme={theme} data-mode={mode}>
      {inks.map(([token,title])=><Swatch key={token} token={token} title={title}/>)}
    </div>
  </section>
  <section>
   <h2>尺寸与节奏</h2>
   <div className="rules">
    <div><h3>字号与控件高度</h3>
     {sizes.map((v,i)=><div key={v}><StatusBadge {...base} size={v} state="neutral" label={v}/><span>{12+i*2} / {32+i*8} px</span></div>)}
    </div>
    <div><h3>间距</h3>
     {[1,2,3,4,5,6].map(n=><div key={n}><i style={{width:'var(--lui-'+n+')'}}/>{4*n} px</div>)}
    </div>
    <div><h3>圆角</h3>
     {['小按钮','控件','卡片'].map((label,i)=><div key={label}><i style={{borderRadius:8+4*i,width:42,height:36} as CSSProperties}/>{label} · {8+i*4} px</div>)}
    </div>
    <div><h3>动效</h3><p>交互 150 ms</p><p>切换 230 ms</p><p>支持减少动效</p></div>
   </div>
  </section>
 </div>
}
