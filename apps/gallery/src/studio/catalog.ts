import catalog from '../../../../catalog.json'
import {effectNames} from './names'
import {type Item,type Kind,type EffectName,type Effects,type Layer,type Board,type Location} from './schema'
export const basic=['frame','text','button','input','media','list'] as const
const names:Record<string,string>={
 frame:'容器',text:'文字',button:'按钮',input:'输入框',media:'图片占位',list:'列表',
 HoverLift:'悬停上浮',PressBounce:'点击回弹',ShimmerSweep:'扫光微闪',
 BorderBeam:'流光边框',GlowPulse:'呼吸光晕',
 MeshGradient:'流体渐变',DotPulse:'微光点阵',
 FadeRise:'渐显上浮',ScaleReveal:'轻盈缩放',SkeletonWave:'骨架微光',
 ...Object.fromEntries(catalog.components.map(c=>[c.name,c.title]))
}
export const titleOf=(item:Item)=>names[item]??item
export const items=catalog.components.map(c=>c.name as Item)
export const isEffect=(name:string):name is EffectName=>effectNames.some(k=>k===name)
export const effectDefaults:Required<Effects>={
 ParticleGlow:{enabled:true,color:'#7c63eb',density:90,reach:26,speed:.85,trigger:'always'},
 AuroraBackground:{enabled:true,palette:'iris',stars:false,speed:.8,intensity:.78,trigger:'always'},
 BeamCard:{enabled:true,color:'#7c63eb',radius:200,intensity:.78},
 HoverLift:{enabled:true,distance:6,duration:.22,shadow:true},
 PressBounce:{enabled:true,scale:.96,duration:.18},
 ShimmerSweep:{enabled:true,color:'#ffffff',speed:1,trigger:'hover'},
 BorderBeam:{enabled:true,color:'#7c63eb',speed:1,width:1.5,trigger:'always'},
 GlowPulse:{enabled:true,color:'#7c63eb',intensity:.68,speed:.9,trigger:'always'},
 MeshGradient:{enabled:true,palette:'iris',intensity:.78,speed:.85},
 DotPulse:{enabled:true,color:'#7c63eb',density:18,intensity:.65,speed:.8},
 FadeRise:{enabled:true,distance:20,duration:.55,delay:0},
 ScaleReveal:{enabled:true,from:.94,duration:.48,delay:0},
 SkeletonWave:{enabled:true,color:'#7c63eb',intensity:.6,speed:1}
}
export const motionPresets=[
 {id:'interactiveCard',label:'交互卡片',effects:['HoverLift','BeamCard','PressBounce'] as EffectName[]},
 {id:'aiHero',label:'AI 氛围',effects:['AuroraBackground','BorderBeam','FadeRise'] as EffectName[]},
 {id:'softReveal',label:'柔和入场',effects:['FadeRise','HoverLift'] as EffectName[]}
] as const
export const uid=()=> 'n'+crypto.randomUUID().replaceAll('-','')
const photos=['shanghai-dusk','train-window','hangzhou-canal','guangzhou-arcade','pearl-river-ferry','nanchang-river']
const cities:Location[]=[
 {id:'guangzhou',label:'广州',latitude:23.13,longitude:113.26,count:18,image:'guangzhou-arcade'},
 {id:'nanchang',label:'南昌',latitude:28.68,longitude:115.85,count:9,image:'nanchang-river'},
 {id:'hangzhou',label:'杭州',latitude:30.27,longitude:120.15,count:5,image:'hangzhou-canal'},
 {id:'shanghai',label:'上海',latitude:31.23,longitude:121.47,count:12,image:'shanghai-dusk'}
]
const trip:Location[]=[
 {id:'sf',label:'旧金山',longitude:-122.42,latitude:37.77},
 {id:'paris',label:'巴黎',longitude:2.35,latitude:48.85},
 {id:'shanghai',label:'上海',longitude:121.47,latitude:31.23},
 {id:'sydney',label:'悉尼',longitude:151.21,latitude:-33.87}
]
type Preset=[number,number,Partial<Layer>]
const presets:Record<Kind,Preset>={
 frame:[420,340,{fill:'#ffffff',border:1,stroke:'#dcdfea',radius:20}],
 text:[300,64,{text:'双击编辑文字',font:32,weight:600}],
 button:[164,56,{text:'立即查看',fill:'#6854e6',ink:'#ffffff',align:'center',font:18,weight:600,radius:12}],
 input:[320,48,{text:'请输入内容…',fill:'#ffffff',ink:'#717488',border:1,stroke:'#d4d8e8',font:15,weight:400,radius:12}],
 media:[360,220,{text:'图片 / 媒体区域',fill:'#f4f5fa',ink:'#717488',border:1,stroke:'#d4d8e8',align:'center',font:16,weight:500,radius:16}],
 list:[380,210,{fill:'#ffffff',ink:'#202331',border:1,stroke:'#d4d8e8',font:15,weight:500,radius:16,props:{options:['列表项一','列表项二','列表项三']}}],
 StatusOrb:[138,138,{props:{state:'thinking',speed:1}}],
 QuantumProgress:[420,80,{mode:'dark',props:{state:'working',progress:68,effect:'quantum',speed:1}}],
 MapCard:[500,300,{props:{projection:'flat',shape:'dots',points:trip,connect:true,controls:true}}],
 PhotoMap:[470,350,{props:{markerSize:52,points:cities,connect:true,controls:true}}],
 PhotoStack:[320,298,{props:{images:photos.slice(0,4)}}],
 PhotoCompare:[440,266,{props:{images:['pearl-river-ferry',photos[0]],view:'split',position:50}}],
 MetricCard:[350,172,{text:'归档照片',props:{unit:'张',values:[68,82,78,92,96,90,108,84,97,121,107,135,122,147],filled:true}}],
 ActivityHeatmap:[364,228,{text:'活跃记录',props:{unit:' 次',values:Array.from({length:105},(_,i)=>i%7===6?0:(i*17+i*i)%13)}}],
 FloatingDock:[290,80,{props:{options:['首页','照片','地图','收藏','设置'],active:0,magnify:.35,material:'glass'}}],
 SegmentedControl:[286,56,{props:{options:['概览','相册','地图'],active:0,compact:false}}],
 UsageCapsule:[246,60,{text:'本次用量',props:{value:6830,limit:10000,unit:'Token',privacy:false}}],
 ShortcutBar:[320,60,{props:{options:['保留','跳过','撤销']}}],
 StatusBadge:[126,50,{props:{badge:'live'}}],
 SeatPicker:[460,378,{text:'就坐这里',props:{selectedSeat:'15A'}}]
}
export function layer(kind:Kind,patch:Partial<Layer>={}):Layer{
 const [w,h,values]=presets[kind]
 return {
 id:uid(),parent:null,kind,name:titleOf(kind),x:0,y:0,w,h,fill:'transparent',ink:'#202331',opacity:1,radius:['MapCard','PhotoMap','MetricCard','ActivityHeatmap','PhotoCompare','SeatPicker'].includes(kind)?16:0,stroke:'#dcdfea',border:0,
 hidden:false,locked:false,clip:false,mode:'light',theme:'default',text:'',font:20,weight:400,align:'left',
 note:'',required:false,effects:{},props:{},
 ...structuredClone(values),...patch
 }
}
export const minimum=(kind:Kind)=>{
 switch(kind){
 case 'MapCard':case 'PhotoMap':return {w:190,h:155}
 case 'StatusOrb':return {w:16,h:16}
 case 'FloatingDock':return {w:48,h:48}
 case 'ShortcutBar':return {w:84,h:44}
 case 'SegmentedControl':return {w:54,h:32}
 case 'UsageCapsule':return {w:80,h:34}
 case 'StatusBadge':return {w:48,h:28}
 case 'PhotoStack':return {w:112,h:116}
 case 'PhotoCompare':return {w:120,h:150}
 case 'QuantumProgress':return {w:126,h:54}
 case 'ActivityHeatmap':return {w:195,h:150}
 case 'MetricCard':return {w:130,h:122}
 case 'SeatPicker':return {w:300,h:260}
 case 'input':return {w:120,h:34}
 case 'media':return {w:100,h:80}
 case 'list':return {w:140,h:100}
 default:return {w:12,h:12}
 }
}
export function blank():Board{
 return {schema:1,uiVersion:catalog.version,title:'未命名设计',brief:'',width:1440,height:900,background:'#ffffff',layers:[],assets:{}}
}
export function example():Board{
 const doc=blank()
 doc.title='双卡片首页'
 doc.brief='用两张并排的等大方形卡片展示服务运行状态与全球节点。左卡用极光和粒子衬托状态球，右卡可拖动查看节点。窄屏按状态、地图的顺序纵向排列。'
 doc.background='#101222'
 const left=layer('frame',{id:'cover',name:'运行状态',x:126,y:170,w:560,h:560,fill:'#171832',mode:'dark',border:0,radius:32,clip:true,
  required:true,note:'状态球持续缓慢呼吸，浅紫色粒子沿卡片边缘浮动，保留极光背景。',effects:{ParticleGlow:{...effectDefaults.ParticleGlow,color:'#ad9bff',density:300,reach:55},AuroraBackground:{...effectDefaults.AuroraBackground,palette:'iris',intensity:.85,speed:.6}}})
 const right=layer('frame',{id:'location',name:'全球节点',x:754,y:170,w:560,h:560,fill:'#181c30',mode:'dark',border:0,radius:32,clip:true,
  required:true,note:'保留节点路线和点击交互，支持缩放、拖动地球。',effects:{BeamCard:{...effectDefaults.BeamCard,color:'#739aff'}}})
 const map=layer('MapCard',{id:'world-map',parent:right.id,name:'节点地图',mode:'dark',theme:'nebula',w:560,h:560,radius:32})
 map.props.projection='globe'
 map.props.size='lg'
 doc.layers=[
  left,layer('StatusOrb',{id:'pulse',parent:left.id,name:'状态球',x:137,y:137,w:286,h:286,mode:'dark',props:{state:'thinking',speed:.75}}),
  right,map]
 return doc
}
