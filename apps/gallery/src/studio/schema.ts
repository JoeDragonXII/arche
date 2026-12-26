import {z} from 'zod'

import {iconNames,kinds,effectNames,states,badgeStates,palettes,themes,builtinIds} from './names'
export * from './names'
export type Kind=typeof kinds[number]
export type EffectName=typeof effectNames[number]
export type Item=Kind|EffectName
const key=z.string().regex(/^[a-z][a-z0-9_-]{0,80}$/i).refine(v=>!Object.hasOwn(Object.prototype,v))
const hex=z.string().regex(/^#[0-9a-f]{6}$/i)
const number=(min:number,max:number)=>z.number().min(min).max(max)
const size=number(1,16000)
const speed=number(0,3)
const trigger=z.enum(['always','hover'])
const enabled=z.boolean()
const duration=number(.08,2)
const delay=number(0,3)
const effects=z.strictObject({
 ParticleGlow:z.strictObject({enabled,color:hex,density:number(0,450),reach:number(8,72),speed,trigger}).optional(),
 AuroraBackground:z.strictObject({enabled,palette:z.enum(palettes),intensity:number(0,1),stars:z.boolean(),speed,trigger}).optional(),
 BeamCard:z.strictObject({enabled,color:hex,radius:number(50,600),intensity:number(0,1).optional()}).optional(),
 HoverLift:z.strictObject({enabled,distance:number(2,20),duration,shadow:z.boolean()}).optional(),
 PressBounce:z.strictObject({enabled,scale:number(.85,.99),duration}).optional(),
 ShimmerSweep:z.strictObject({enabled,color:hex,speed,trigger}).optional(),
 BorderBeam:z.strictObject({enabled,color:hex,speed,width:number(1,4),trigger}).optional(),
 GlowPulse:z.strictObject({enabled,color:hex,intensity:number(0,1),speed,trigger}).optional(),
 MeshGradient:z.strictObject({enabled,palette:z.enum(palettes),intensity:number(0,1),speed}).optional(),
 DotPulse:z.strictObject({enabled,color:hex,density:number(12,32),intensity:number(0,1),speed}).optional(),
 FadeRise:z.strictObject({enabled,distance:number(8,48),duration,delay}).optional(),
 ScaleReveal:z.strictObject({enabled,from:number(.82,.99),duration,delay}).optional(),
 SkeletonWave:z.strictObject({enabled,color:hex,intensity:number(0,1),speed}).optional()
})
const point=z.strictObject({id:key,label:z.string().max(100),latitude:number(-90,90),longitude:number(-180,180),count:number(1,1000000).int().optional(),image:key.optional(),note:z.string().max(160).optional()})
const props=z.strictObject({
 state:z.enum(states).optional(),badge:z.enum(badgeStates).optional(),speed:speed.optional(),progress:number(0,100).nullable().optional(),
 effect:z.enum(['quantum','wave','smoke']).optional(),projection:z.enum(['flat','globe']).optional(),shape:z.enum(['dots','tiles']).optional(),
 points:z.array(point).max(200).optional(),controls:z.boolean().optional(),connect:z.boolean().optional(),markerSize:number(24,80).optional(),
 images:z.array(key).max(24).optional(),position:number(0,100).optional(),view:z.enum(['pair','split']).optional(),
 values:z.array(number(-1e9,1e9).nullable()).max(371).optional(),unit:z.string().max(24).optional(),filled:z.boolean().optional(),
 magnify:number(0,.75).optional(),material:z.enum(['glass','solid']).optional(),vertical:z.boolean().optional(),
 options:z.array(z.string().max(40)).max(12).optional(),active:number(0,11).int().optional(),compact:z.boolean().optional(),
 value:number(0,1e9).nullable().optional(),limit:number(1,1e9).optional(),privacy:z.boolean().optional(),size:z.enum(['sm','md','lg']).optional(),
 selectedSeat:z.string().regex(/^\d{1,2}[A-Z]$/).optional()
})
const layer=z.strictObject({
 id:key,parent:key.nullable(),kind:z.enum(kinds),name:z.string().max(120),x:number(-100000,100000),y:number(-100000,100000),w:size,h:size,
 fill:z.union([hex,z.literal('transparent')]),ink:hex,opacity:number(0,1),radius:number(0,8000),stroke:hex,border:number(0,40),
 hidden:z.boolean(),locked:z.boolean(),clip:z.boolean(),mode:z.enum(['light','dark']),theme:z.enum(themes),
 icon:z.enum(iconNames).optional(),toggle:z.boolean().optional(),
 flow:z.enum(['auto','row','column','grid']).optional(),columns:number(1,12).int().optional(),
 variant:z.enum(['primary','secondary','outline','icon','plain','normal','search','password','multiline','simple','illustrated','tiles','top','side','bottom','compact','grouped','card','metric','horizontal']).optional(),
 flowSize:z.strictObject({w:size,h:size}).optional(),
 layout:z.enum(['wrap','hero','features','feature','cta','profile','confirm','status']).optional(),
 slot:z.string().max(80).optional(),
 basis:z.strictObject({w:size,h:size,font:number(6,512)}).optional(),
 widthMode:z.enum(['fixed','fill','hug']).optional(),heightMode:z.enum(['fixed','fill','hug']).optional(),
 padding:number(0,160).optional(),gap:number(0,160).optional(),
 divider:z.boolean().optional(),spacerBefore:z.boolean().optional(),
 text:z.string().max(4000),font:number(6,512),weight:number(100,900),align:z.enum(['left','center','right']),
 note:z.string().max(4000),required:z.boolean(),effects,props
})
export const boardSchema=z.strictObject({
 schema:z.literal(1),uiVersion:z.string().regex(/^\d+\.\d+\.\d+$/),title:z.string().max(100),brief:z.string().max(4000),
 width:number(240,7680),height:number(240,16000),background:hex,
 layers:z.array(layer).max(500),
 assets:z.record(key,z.string().max(16000000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/))
})
export type Layer=z.infer<typeof layer>
export type Board=z.infer<typeof boardSchema>
export type Settings=Layer['props']
export type Effects=Layer['effects']
export type Location=z.infer<typeof point>
export type Rect=Pick<Layer,'x'|'y'|'w'|'h'>
export type XY=Pick<Layer,'x'|'y'>

export function assetIds(n:Layer){
 return [...(n.props.images??[]),...(n.props.points??[]).map(p=>p.image)].filter((id):id is string=>!!id)
}
/** A project is data only. Never interpret a component name, note or image path as executable code. */
export function readBoard(input:unknown):Board{
 const result=boardSchema.safeParse(input)
 if(!result.success){
  const error=result.error.issues[0]
  throw new Error('设计文件格式有误，请检查 '+(error.path.join('.')||'文件版本'))
 }
 const board=result.data
 const byId=new Map(board.layers.map(n=>[n.id,n]))
 if(byId.size!==board.layers.length)throw Error('图层标识重复')
 for(const n of board.layers){
  if((n.flow||n.layout)&&n.kind!=='frame')throw Error('自动布局只适用于容器')
  let parent=n.parent
  const seen=new Set([n.id])
  while(parent){
   const node=byId.get(parent)
   if(!node||node.kind!=='frame'||seen.has(parent))throw Error('图层层级无效')
   seen.add(parent);parent=node.parent
  }
  for(const id of assetIds(n))if(!builtinIds.some(x=>x===id))throw Error('设计文件缺少图片 '+id)
  const points=n.props.points
  if(points&&new Set(points.map(p=>p.id)).size!==points.length)throw Error('地图地点标识重复')
 }
 return board
}
