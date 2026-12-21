import {StrictMode,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {
 FloatingDock,BeamCard,SegmentedControl,UsageCapsule,StatusBadge,
 ParticleGlow,AuroraBackground,QuantumProgress,StatusOrb,MapCard,PhotoMap,
 PhotoStack,PhotoCompare,ShortcutBar,MetricCard,ActivityHeatmap
} from '@long/ui/react'
import {version} from '@long/ui/package.json'
import '@long/ui/styles.css'
import './demo.css'
import {options,actions,covers,days,metric,points,route} from './data'

function App(){
 const [active,set]=useState('home')
 const [privacy,hide]=useState(false)
 const [index,select]=useState(0)
 const home=active==='home'
 return <>
  <header>
   <h1>React · v{version}</h1>
   <SegmentedControl label="视图" value={active} options={options} onChange={set}/>
  </header>
  <div className="actions">
   <BeamCard><div className="page-state"><h2>{home?'主页':'收藏'}</h2><StatusBadge state={home?'live':'stale'}/></div></BeamCard>
   <UsageCapsule value={4750} unit="Token" limit={10000} privacy={privacy} onClick={()=>hide(!privacy)}/>
   <FloatingDock items={options.slice(0,2).map((o,i)=>({...o,icon:['⌂','☆'][i],onClick:()=>set(o.value),active:active===o.value}))}/>
  </div>
  <div className="content">
   <div className="surface"><ParticleGlow color="#ffd184" reach={28}><img src={covers[index].src} alt={covers[index].title}/></ParticleGlow></div>
   <PhotoMap points={points} selectedId={points[index].id} onSelect={point=>select(points.findIndex(p=>p.id===point.id))}/>
   <PhotoStack items={covers} index={index} onSelect={select}/>
   <PhotoCompare before={covers[0]} after={covers[1]}/>
   <MapCard points={route} mode="dark" projection="globe" shape="tiles"/>
   <AuroraBackground palette="iris">
    <StatusOrb state={home?'working':'thinking'}/>
    {home?'正在整理':'正在回顾'}
   </AuroraBackground>
   <MetricCard {...metric}/>
   <ActivityHeatmap days={days} unit=" 次"/>
   <div className="flow">
    <QuantumProgress effect={home?'wave':'quantum'} value={home?68:null}/>
    <ShortcutBar items={actions} onAction={set}/>
   </div>
  </div>
 </>
}
const root=createRoot(document.getElementById('app')!)
root.render(<StrictMode><App/></StrictMode>)
window.addEventListener('pagehide',event=>{if(!event.persisted)root.unmount()})
