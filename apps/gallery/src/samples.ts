import type {BadgeProps,FieldStyle,OrbState,Photo,Theme,MapPoint,Base} from '@long/ui'
import type catalog from '../../../catalog.json'
import {labels} from './art'

export type Entry=(typeof catalog.components)[number]
export type Mode=NonNullable<Base['mode']>
export const themes=['default','lumina','dashboard','nebula'] as const
export const themeLabels=['紫藤','琥珀','海蓝','鸢尾']
export const platforms=['TypeScript','React','原生 JS']
export const statuses=['live','loading','stale','error','neutral'] as const
export const options=['预览','代码','文档']
export const orbStates=['thinking','working','compacting','waiting','completed','error','standby','disconnected','unavailable'] as const
export const orbTitles=['思考中','运行中','整理中','等待中','已完成','异常','待机','已断开','不可用']
export const fields=['quantum','wave','smoke'] as const
export const fieldLabels=['量子','波浪','烟雾']
export const palettes=['polar','iris','dusk','sage'] as const
export const hasMotion=(name:string)=>['ParticleGlow','StatusOrb','QuantumProgress','AuroraBackground'].includes(name)
export const sized=(name:string)=>!['FloatingDock','BeamCard','AuroraBackground','StatusOrb','ParticleGlow','PhotoCompare'].includes(name)
export const defaults={
 material:'glass' as 'glass'|'solid',orientation:'horizontal' as 'horizontal'|'vertical',
 iconSize:38,magnify:.35,gap:10,radius:16,beam:195,color:'#759cff',variant:'pill' as 'pill'|'compact',
 selected:0,state:'live' as BadgeProps['state'],privacy:false,compact:false,missing:false,value:6830,
 size:'md' as NonNullable<Base['size']>,count:5,custom:'',
 speed:1,paused:false,density:160,reach:34,glow:'#ffbc70',trigger:'always' as 'always'|'hover',
 palette:'polar' as typeof palettes[number],stars:true,intensity:.85,diameter:112,
 orb:'thinking' as OrbState,field:'working' as OrbState,progress:68,effect:'quantum' as FieldStyle,renderer:'auto' as 'auto'|'canvas',
 projection:'flat' as 'flat'|'globe',shape:'dots' as 'dots'|'tiles',height:292,controls:true,connect:true,markerSize:48,
 position:48,comparison:'split' as 'split'|'pair',filled:true,weeks:15,disable:false,empty:false,
 selectedSeat:'15A'
}
export type Settings=typeof defaults
export type Change=(part:Partial<Settings>)=>void
import {photoUrl} from './previews'
export {photoUrl}
const pictures=[
 ['窗外','列车','train-window'],['沿江暮色','上海','shanghai-dusk'],['水巷','杭州','hangzhou-canal'],
 ['骑楼','广州','guangzhou-arcade'],['渡口','珠江','pearl-river-ferry'],['江岸','南昌','nanchang-river']
]
const photos=(withImages:boolean):Photo[]=>pictures.map(([title,note,id])=>({title,note,src:withImages?photoUrl(id):undefined}))
const trip:MapPoint[]=[{"id":"sf","longitude":-122.42,"latitude":37.77,"label":"旧金山"},{"id":"paris","longitude":2.35,"latitude":48.85,"label":"巴黎"},{"id":"shanghai","longitude":121.47,"latitude":31.23,"label":"上海"},{"id":"sydney","longitude":151.21,"latitude":-33.87,"label":"悉尼"}]
const locations:MapPoint[]=[{"id":"guangzhou","label":"广州","longitude":113.26,"latitude":23.13,"count":18},{"id":"nc","label":"南昌","latitude":28.68,"longitude":115.85,"count":9},{"id":"hangzhou","label":"杭州","longitude":120.15,"latitude":30.27,"count":9},{"id":"shanghai","label":"上海","longitude":121.47,"latitude":31.23,"count":12}]
const codes=['guangzhou-arcade','nanchang-river','hangzhou-canal','shanghai-dusk']
const activity=Array.from({length:15*7},(_,i)=>({
 date:new Date(Date.UTC(2026,7,31+i)).toISOString().slice(0,10),
 value:i%7===6||i%13===4?0:Math.floor(13*Math.pow(.5+.5*Math.sin(i*2.23)*Math.cos(.49*i),2))
}))
const samples=[642,672,645,697,725,698,742,736,668,678,711,749,723,767,817,794,772,814,829,805,839,857,813,833,879,924,896,941,916,962]
export const shortcutItems=[{id:'keep',label:'保留',key:'A'},{id:'skip',label:'跳过',key:'S'},{id:'undo',label:'撤销',key:'Z'}]

/** Both the live renderer and snippets use the same controls and data. */
export function examples(d:Settings,withImages=false){
 const motion={paused:d.paused,speed:d.speed}
 const pictures=photos(withImages)
 const map={connect:d.connect,controls:d.controls,height:d.height,size:d.size}
 return {
  ParticleGlow:{...motion,color:d.glow,reach:d.reach,density:d.density,trigger:d.trigger,children:'沿江暮色'},
  AuroraBackground:{...motion,palette:d.palette,stars:d.stars,intensity:d.intensity},
  QuantumProgress:{...motion,effect:d.effect,state:d.field,renderer:d.renderer,value:d.missing?null:d.progress,size:d.size},
  StatusOrb:{...motion,state:d.orb,diameter:d.diameter,renderer:d.renderer},
  MapCard:{...map,points:d.empty?[]:trip,projection:d.projection,shape:d.shape},
  PhotoMap:{...map,points:d.empty?[]:locations.map((p,i)=>({...p,imageUrl:withImages?photoUrl(codes[i]):undefined})),markerSize:d.markerSize},
  PhotoCompare:{before:pictures[4],after:pictures[1],position:d.position,view:d.comparison},
  PhotoStack:{items:d.empty?[]:pictures,size:d.size},
  ShortcutBar:{items:shortcutItems.map((item,i)=>({...item,disabled:i===2&&d.disable})),size:d.size},
  MetricCard:{label:'每秒请求',values:d.empty?[]:samples.map((n,i)=>d.missing&&[7,8,22].includes(i)?null:n),unit:'次',size:d.size,filled:d.filled},
  ActivityHeatmap:{label:'活跃记录',days:d.empty?[]:activity.map((item,i)=>d.missing&&i%12===0?{...item,value:null}:item).slice(-7*d.weeks),size:d.size,weeks:d.weeks,unit:' 次'},
  FloatingDock:{material:d.material,orientation:d.orientation,iconSize:d.iconSize,magnify:d.magnify,radius:d.radius,gap:d.gap,items:labels.slice(0,d.count).map((label,i)=>({label,icon:['◈','▤','◎','♫','✉','▦'][i],active:d.selected===i,href:'#item-'+i}))},
  BeamCard:{color:d.color,radius:d.beam,children:'Aurora'},
  SegmentedControl:{label:'内容视图',variant:d.variant,options:options.map((label,i)=>({label,value:String(i)})),value:String(d.selected),size:d.size},
  StatusBadge:{state:d.state,label:d.custom||undefined,size:d.size},
  UsageCapsule:{label:'本次用量',value:d.missing?null:d.value,unit:'Token',limit:10000,compact:d.compact,privacy:d.privacy,size:d.size},
  SeatPicker:{defaultSeat:d.selectedSeat,confirmLabel:'就坐这里',size:d.size}
 }
}
export function snippet(name:string,d:Settings,theme:Theme,mode:Mode,platform:string){
 const react=platform==='React',native=platform==='原生 JS',seg=name==='SegmentedControl'
 const data=examples(d)
 if(!Object.hasOwn(data,name))throw Error('未登记演示 '+name)
 const props={theme,mode,...data[name as keyof typeof data]}
 let code=JSON.stringify(props,null,2)
 // Keep the day grid reproducible without making people copy a hundred JSON records.
 let prelude=''
 if(name==='ActivityHeatmap'&&!d.empty){
   const days=data.ActivityHeatmap.days
   prelude='const start = Date.parse("'+days[0].date+'T00:00:00Z")\nconst days = ['+days.map(day=>String(day.value)).join(', ')+'].map((value, i) => ({\n  date: new Date(start + i * 86400000).toISOString().slice(0, 10),\n  value,\n}))\n\n'
   code=code.replace(/"days": \[[\s\S]*?\n  \]/,'days')
 }
 const handler=name==='ShortcutBar'?'onAction':name==='PhotoCompare'?'onChange':['MapCard','PhotoMap','MetricCard','ActivityHeatmap','PhotoStack','SeatPicker'].includes(name)?'onSelect':''
 const comment=['PhotoStack','PhotoCompare'].includes(name)?'// 给每张图片添加 src 字段，填入项目内的图片地址。\n':name==='PhotoMap'?'// 可为地点添加 imageUrl 字段显示照片。\n':''
 const css=native?'// 在 HTML 中加入 <link rel="stylesheet" href="./long-ui/styles.css">\n':"import '@long/ui/styles.css'\n"
 const source=name==='SeatPicker'?'// 0.2.0 发行包不含选座。在太初仓库执行 pnpm use-ui-source "<项目路径>"'+(native?' public':'')+'\n':''
 const common=source+css+'\n'+prelude+comment+'const props = '+code+(native?'':' as const')+'\n\n'
 if(!react)return 'import { create'+name+" } from '"+(native?'./long-ui/vanilla/index.js':'@long/ui')+"'\n"+common+
  'const element = create'+name+'('+(handler?'{ ...props, '+handler+': (value) => console.log(value) }':'props')+')\ndocument.body.append(element)'
 return "'use client'\n"+(seg?"import { useState } from 'react'\n":'')+"import { "+name+" } from '@long/ui/react'\n"+common+
  'export default function Example() {\n'+(seg?'  const [value, setValue] = useState<string>(props.value)\n':'')+
  '  return <'+name+' {...props}'+(seg?' value={value} onChange={setValue}':handler?' '+handler+'={(value) => console.log(value)}':'')+' />\n}'
}
