import {useState,type ReactNode} from 'react'
import {Eye,CodeXml,BookOpen,RotateCcw} from 'lucide-react'
import {
 BeamCard,FloatingDock,SegmentedControl,StatusBadge,UsageCapsule,ParticleGlow,AuroraBackground,
 QuantumProgress,StatusOrb,MapCard,PhotoMap,PhotoCompare,PhotoStack,ShortcutBar,MetricCard,ActivityHeatmap,SeatPicker,
 type Theme,type OrbState,type FieldStyle
} from '@long/ui/react'
import {Landscape,AppIcon,BeamArt} from './art'
import {defaults,statuses,options,orbStates,orbTitles,fields,fieldLabels,palettes,examples,sized,hasMotion,photoUrl,shortcutItems,type Settings,type Change,type Mode} from './samples'

const optionIcons=[Eye,CodeXml,BookOpen]
const orbQuick=['thinking','working','completed'] as const
const effectOptions=fields.map((value,i)=>({value,label:fieldLabels[i]}))
const orbOptions=orbQuick.map(value=>({value,label:orbTitles[orbStates.indexOf(value)]}))
type DemoProps={name:string;mode:Mode;theme:Theme;settings?:Settings;change?:Change;small?:boolean;paused?:boolean}

export function Demo({name,mode,theme,settings,change,small=false,paused=false}:DemoProps){
 const [local,setLocal]=useState(defaults)
 const [keyHit,feedback]=useState('')
 const d=settings??local
 const modify=change??((part:Partial<Settings>)=>setLocal(prev=>({...prev,...part})))
 const base={theme,mode},motion={paused:paused||d.paused}
 const x=examples(d,true)
 switch(name){
 case 'ParticleGlow':
  return <ParticleGlow {...base} {...x.ParticleGlow} {...motion}>
   <img loading="lazy" src={photoUrl('shanghai-dusk')} alt="夕阳下的上海江面" />
  </ParticleGlow>
 case 'AuroraBackground':
  return <AuroraBackground {...base} {...x.AuroraBackground} {...motion}/>
 case 'StatusOrb':
  return <div className="effect-show">
   <StatusOrb {...base} {...x.StatusOrb} {...motion} diameter={small?72:d.diameter}/>
   {!settings&&<SegmentedControl label="快速切换任务状态" theme={theme} mode="dark" size="sm" variant="compact" value={d.orb} options={orbOptions} onChange={orb=>modify({orb:orb as OrbState})}/>}
  </div>
 case 'QuantumProgress':
  return <div className="effect-show">
    <QuantumProgress {...base} {...x.QuantumProgress} {...motion}/>
    {!settings&&<SegmentedControl label="快速切换进度效果" {...base} size="sm" variant="compact" value={d.effect} options={effectOptions} onChange={effect=>modify({effect:effect as FieldStyle})}/>}
  </div>
 case 'MapCard':
  return <MapCard {...base} {...x.MapCard} controls={!!settings&&d.controls} height={settings?d.height:undefined}/>
 case 'PhotoMap':
  return <PhotoMap {...base} {...x.PhotoMap} controls={!!settings&&d.controls} height={settings?d.height:undefined} markerSize={settings?d.markerSize:small?30:36}/>
 case 'PhotoStack':
  return <PhotoStack {...base} {...x.PhotoStack}/>
 case 'PhotoCompare':
  return <PhotoCompare {...base} {...x.PhotoCompare} onChange={position=>modify({position})}/>
 case 'MetricCard':
  return <MetricCard {...base} {...x.MetricCard}/>
 case 'ActivityHeatmap':
  return <ActivityHeatmap {...base} {...x.ActivityHeatmap}/>
 case 'ShortcutBar':
  return <div className="shortcut-demo">
   <ShortcutBar {...base} {...x.ShortcutBar} onAction={id=>feedback(shortcutItems.find(i=>i.id===id)?.label??'')}/>
   <span role="status">{keyHit?'上次操作 · '+keyHit:'聚焦后按快捷键试试'}</span>
  </div>
 case 'FloatingDock':
  return <div className="dock-scene">
    <Landscape/>
    <FloatingDock {...base} {...x.FloatingDock} items={x.FloatingDock.items.map(({label,active},i)=>({label,active,icon:<AppIcon i={i}/>,onClick:()=>modify({selected:i})}))}/>
   </div>
 case 'BeamCard':
  return <BeamCard {...base} {...x.BeamCard}><BeamArt/></BeamCard>
 case 'SegmentedControl':
  return <SegmentedControl {...base} {...x.SegmentedControl} options={options.map((label,i)=>{
   const Icon=optionIcons[i];return {value:String(i),label:<><Icon size={16}/>{label}</>}
  })} onChange={v=>modify({selected:Number(v)})}/>
 case 'UsageCapsule':
  return <UsageCapsule {...base} {...x.UsageCapsule} onClick={()=>modify({privacy:!d.privacy})}/>
 case 'StatusBadge':
  return settings?<StatusBadge {...base} {...x.StatusBadge}/>:<div className="badges">{statuses.slice(0,small?3:4).map(state=><StatusBadge {...base} state={state} key={state}/>)}</div>
 case 'SeatPicker':
  return <SeatPicker {...base} {...x.SeatPicker} selectedSeat={d.selectedSeat} size={small?'sm':d.size} onSelect={seat=>modify({selectedSeat:seat.id})}/>
 default:return null
 }
}
export function Params({name,d,update}:{name:string;d:Settings;update:Change}){
 const range=(key:keyof Settings,label:string,min:number,max:number,step=1)=><label>
   {label}<input aria-label={label} type="range" min={min} max={max} step={step} value={Number(d[key])} onChange={e=>update({[key]:e.target.valueAsNumber})}/><output>{String(d[key])}</output>
  </label>
 const select=(key:keyof Settings,label:string,choices:readonly string[],titles:readonly string[])=><label>
   {label}<select aria-label={label} value={String(d[key])} onChange={e=>update({[key]:typeof d[key]==='number'?Number(e.target.value):e.target.value})}>
    {choices.map((v,i)=><option key={v} value={v}>{titles[i]}</option>)}
   </select>
  </label>
 const toggle=(key:keyof Settings,label:string)=><label>{label}<input type="checkbox" checked={Boolean(d[key])} onChange={e=>update({[key]:e.target.checked})}/></label>
 const ink=(key:'color'|'glow',label:string)=><label>{label}<input type="color" value={d[key]} onChange={e=>update({[key]:e.target.value})}/></label>
 let body:ReactNode
 switch(name){
 case 'ParticleGlow':body=<>{select('trigger','触发方式',['always','hover'],['持续','悬停或聚焦'])}{ink('glow','粒子颜色')}{range('density','粒子数量',0,450,5)}{range('reach','扩散范围',8,72)}</>;break
 case 'AuroraBackground':body=<>{select('palette','光带色彩',palettes,['极光','蓝紫','晚霞','松石'])}{range('intensity','光带强度',0,1,.05)}{toggle('stars','星点')}</>;break
 case 'StatusOrb':case 'QuantumProgress':body=<>
  {select(name==='StatusOrb'?'orb':'field','任务状态',orbStates,orbTitles)}
  {name==='StatusOrb'?range('diameter','直径',16,250,2):<>
   {select('effect','进度效果',fields,fieldLabels)}
   {toggle('missing','未知进度')}
   {!d.missing&&range('progress','进度',0,100)}
   {(d.field==='completed'||(!d.missing&&d.progress===100))&&<small>完成态显示 100%</small>}
  </>}
  {select('renderer','绘制方式',['auto','canvas'],['自动','Canvas 2D'])}
 </>;break
 case 'MapCard':case 'PhotoMap':body=<>
  {name==='MapCard'?<>
   {select('projection','地图视角',['flat','globe'],['平面','地球'])}
   {select('shape','陆地样式',['dots','tiles'],['点阵','方格'])}
  </>:range('markerSize','照片大小',24,80)}
  {range('height','高度',180,480,4)}
  {toggle('controls','缩放与平移')}{toggle('connect','连接路线')}{toggle('empty','模拟空数据')}
 </>;break
 case 'PhotoCompare':body=<>{select('comparison','对比方式',['split','pair'],['分界线','并排'])}{d.comparison==='split'&&range('position','分界位置',0,100)}</>;break
 case 'PhotoStack':body=toggle('empty','模拟空数据');break
 case 'ShortcutBar':body=toggle('disable','禁用撤销');break
 case 'MetricCard':case 'ActivityHeatmap':body=<>{name==='MetricCard'?toggle('filled','面积渐变'):range('weeks','周数',2,15)}{toggle('missing','模拟缺失')}{toggle('empty','模拟空数据')}</>;break
 case 'FloatingDock':body=<>
  {select('orientation','方向',['horizontal','vertical'],['水平','垂直'])}
  {select('material','背景材质',['glass','solid'],['玻璃','纯色'])}
  {range('count','图标个数',2,6)}{range('iconSize','图标大小',24,64)}{range('magnify','放大倍率',0,.65,.05)}{range('gap','间距',0,24)}{range('radius','圆角',0,40)}
 </>;break
 case 'BeamCard':body=<>{ink('color','光晕颜色')}{range('beam','光照半径',50,400)}</>;break
 case 'SegmentedControl':body=<>{select('variant','样式',['pill','compact'],['滑动','紧凑'])}{select('selected','当前选项',['0','1','2'],options)}</>;break
 case 'UsageCapsule':body=<>{range('value','用量',0,10000,10)}{toggle('compact','紧凑数字')}{toggle('missing','模拟缺失')}{toggle('privacy','隐私模式')}</>;break
 case 'StatusBadge':body=<>{select('state','当前状态',statuses,['运行中','同步中','已过期','异常','未连接'])}
  <label>自定义文案<input type="text" value={d.custom} placeholder="使用默认文案" onChange={e=>update({custom:e.target.value})}/></label></>;break
 case 'SeatPicker':body=select('selectedSeat','初始座位',['15A','13B','13C','14A','11F','18C'],['15A · 靠窗 ¥60','13B · 中间 免费','13C · 过道 ¥30','14A · 靠窗 ¥60','11F · 靠窗 ¥60','18C · 过道 ¥30'])
 }
 return <div className="params">
  <h3>参数调整<button onClick={()=>update(defaults)}><RotateCcw size={14}/>重置</button></h3>
  {sized(name)&&select('size','尺寸',['sm','md','lg'],['小','中','大'])}
  {body}
  {hasMotion(name)&&<>{range('speed','速度倍率',0,3,.1)}{toggle('paused','暂停动效')}</>}
 </div>
}
