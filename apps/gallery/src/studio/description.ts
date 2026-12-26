import {variantNames} from './variants'
import {describeLinks} from './interactions'
import type {DesignDocument} from './document'
import {buttonIcon,iconNames,iconLabels} from './names'
import {titleOf} from './catalog'
import {absolute,round,layerIndex,visibleChildren} from './tree'
import {vertical} from './flow'
import type {Layer,Board,Rect} from './schema'
import {effectNames,states,badgeStates} from './names'
const statusLabels=['思考中','运行中','整理中','等待中','已完成','异常','待机','已断开','不可用']
const badgeLabels=['运行中','同步中','已过期','异常','未连接']
const paletteLabels={polar:'极光',iris:'蓝紫',dusk:'晚霞',sage:'松石'}
const label=(n:Layer)=>n.name||titleOf(n.kind)
const place=(a:Rect)=>'X '+round(a.x)+' Y '+round(a.y)
export const dimensions=(n:Rect)=>round(n.w)+' × '+round(n.h)+' px'
const pct=(n:number)=>round(n*100)+'%'
function sizing(n:Layer){
 const name={fixed:'固定',hug:'适应内容',fill:'填满'}
 return [n.variant&&variantNames[n.variant],n.widthMode&&'宽度'+name[n.widthMode],n.heightMode&&'高度'+name[n.heightMode],n.padding!=null&&'内边距 '+n.padding+' px'].filter(Boolean).join('，')
}
function flowText(n:Layer,doc?:Board){
 if(n.flow==='grid')return '等宽网格，最多 '+(n.columns??3)+' 列，窄屏自动减列，间距 '+(n.gap??(n.layout?12:6))+' px'
 const direction=vertical(n,doc)?'竖排':'横排'
 if(n.layout&&n.flow==='auto')return (n.layout==='wrap'?'按可用宽度自动换行，窄高时单列':'随宽度和内容重排，窄屏改为纵向')+'，不足时撑高，间距 '+(n.gap??(n.layout==='wrap'?12:'自动'))+(n.gap!=null||n.layout==='wrap'?' px':'')
 return (n.layout?'容器':'工具栏')+(n.flow==='auto'?'随宽高自动切换横竖，当前':'固定')+direction+'，按顺序排列，交叉轴居中，保持控件原尺寸'
}
export function visible(doc:Board){
 return Array.from(layerIndex(doc).visible.values())
}
function buttonInfo(n:Layer){
 if(n.kind!=='button')return ''
 const icon=buttonIcon(n)
 return [icon?iconLabels[iconNames.indexOf(icon)]+'图标':'',n.toggle?'点击切换选中状态':''].filter(Boolean).join('，')
}
export function look(n:Layer){
 const result=[]
 if(n.fill!=='transparent')result.push('填充 '+n.fill)
 if(n.radius)result.push('圆角 '+n.radius+' px')
 if(n.border)result.push('描边 '+n.border+' px '+n.stroke)
 if(n.opacity!==1)result.push('不透明度 '+pct(n.opacity))
 if(n.clip)result.push('裁剪内部溢出')
 if(buttonInfo(n))result.push(buttonInfo(n))
 if(n.kind==='text'||n.kind==='button'){
  result.push(n.font+' px，字重 '+n.weight+'，文字 '+n.ink+'，'+{left:'左对齐',center:'居中',right:'右对齐'}[n.align])
 }
 return result.join('，')
}
const uiEffectNames=new Set<string>(['ParticleGlow','AuroraBackground','BeamCard'])
export function motions(n:Layer){
 const output:string[]=[]
 for(const key of effectNames){
  const data=n.effects[key]
  if(!data?.enabled)continue
  const triggerText='trigger' in data?(data.trigger==='hover'?'悬停或聚焦时播放':'持续播放'):''
  const speedText='speed' in data?'速度 '+data.speed+'×':''
  const timing=[triggerText,speedText].filter(Boolean).join('，')
  switch(key){
  case 'ParticleGlow':{const d=n.effects.ParticleGlow!;output.push('ParticleGlow 边缘粒子，颜色 '+d.color+'，数量 '+d.density+'，扩散 '+d.reach+' px，'+timing);break}
  case 'AuroraBackground':{const d=n.effects.AuroraBackground!;output.push('AuroraBackground 极光背景，'+paletteLabels[d.palette]+'配色，强度 '+d.intensity+'，'+(d.stars?'显示':'隐藏')+'星点，'+timing);break}
  case 'BeamCard':{const d=n.effects.BeamCard!;output.push('BeamCard 指针追光，颜色 '+d.color+'，半径 '+d.radius+' px'+(d.intensity!=null?'，强度 '+d.intensity:'')+'，光晕跟随鼠标');break}
  case 'HoverLift':{const d=n.effects.HoverLift!;output.push('HoverLift 悬停上浮，位移 '+d.distance+' px，时长 '+d.duration+' s'+(d.shadow?'，附带悬浮阴影':''));break}
  case 'PressBounce':{const d=n.effects.PressBounce!;output.push('PressBounce 点击回弹，按压缩放 '+d.scale+'，时长 '+d.duration+' s');break}
  case 'ShimmerSweep':{const d=n.effects.ShimmerSweep!;output.push('ShimmerSweep 扫光微闪，颜色 '+d.color+'，'+timing);break}
  case 'BorderBeam':{const d=n.effects.BorderBeam!;output.push('BorderBeam 流光边框，颜色 '+d.color+'，边宽 '+d.width+' px，'+timing);break}
  case 'GlowPulse':{const d=n.effects.GlowPulse!;output.push('GlowPulse 呼吸光晕，颜色 '+d.color+'，强度 '+d.intensity+'，'+timing);break}
  case 'MeshGradient':{const d=n.effects.MeshGradient!;output.push('MeshGradient 流体渐变，'+paletteLabels[d.palette]+'配色，强度 '+d.intensity+'，'+speedText);break}
  case 'DotPulse':{const d=n.effects.DotPulse!;output.push('DotPulse 微光点阵，颜色 '+d.color+'，间距 '+d.density+' px，强度 '+d.intensity+'，'+speedText);break}
  case 'FadeRise':{const d=n.effects.FadeRise!;output.push('FadeRise 渐显上浮入场，位移 '+d.distance+' px，时长 '+d.duration+' s'+(d.delay?'，延迟 '+d.delay+' s':''));break}
  case 'ScaleReveal':{const d=n.effects.ScaleReveal!;output.push('ScaleReveal 轻盈缩放入场，起始缩放 '+d.from+'，时长 '+d.duration+' s'+(d.delay?'，延迟 '+d.delay+' s':''));break}
  case 'SkeletonWave':{const d=n.effects.SkeletonWave!;output.push('SkeletonWave 骨架微光，颜色 '+d.color+'，强度 '+d.intensity+'，'+speedText);break}
  }
 }
 return output
}
export function parameters(n:Layer,doc?:Board){
 const p=n.props
 const info:string[]=[]
 if(sizing(n))info.push(sizing(n))
 if(n.flow)info.push(flowText(n,doc))
 if(['FloatingDock','ShortcutBar','SegmentedControl'].includes(n.kind)&&n.props.vertical==null)info.push('随宽高自动切换横竖')
 if(n.divider)info.push('分隔线与排列方向垂直')
 if(n.spacerBefore)info.push('横排时在此项前留弹性间距')
 const badge=p.badge
 if(p.images)info.push('图片顺序 '+p.images.join('、'))
 if(p.state)info.push('状态 '+statusLabels[states.indexOf(p.state)])
 if(badge)info.push('状态 '+badgeLabels[badgeStates.indexOf(badge)])
 if(p.speed!=null)info.push('速度 '+p.speed+'×')
 if(p.effect)info.push({quantum:'量子粒子',smoke:'烟雾',wave:'波浪'}[p.effect],p.progress==null?'未知进度':'进度 '+p.progress+'%')
 if(p.projection)info.push(p.projection==='globe'?'地球视角':'平面视角',p.shape==='tiles'?'方格陆地':'点阵陆地')
 if(p.points){
  info.push(p.controls!==false?'允许缩放和平移':'关闭缩放和平移',p.connect!==false?'连接路线':'隐藏路线')
  if(p.markerSize)info.push('照片边长 '+p.markerSize+' px，邻近照片自动聚合')
  info.push(p.points.map(pt=>pt.label+'（经度 '+pt.longitude+'，纬度 '+pt.latitude+(pt.count?'，'+pt.count+' 张':'')+(pt.image?'，素材 '+pt.image:'')+(pt.note?'，'+pt.note:'')+'）').join(' → ')||'空地图')
 }
 if(p.view)info.push(p.view==='split'?'可拖动分界线，初始位置 '+p.position+'%':'并排对比')
 if(p.options)info.push('选项 '+p.options.join('、'))
 if(p.active!=null&&p.options?.[p.active])info.push('默认选中 '+p.options[p.active])
 if(p.material)info.push(p.material==='glass'?'玻璃材质':'纯色材质',(p.vertical??n.h>n.w)?'垂直排列':'水平排列','放大倍率 '+p.magnify)
 if(p.values){
  info.push(p.values.length+' 个示例值，缺失处留空'+(p.unit?'，单位 '+p.unit:''))
  if(p.filled!=null)info.push(p.filled?'面积渐变':'仅折线')
 }
 if(p.limit)info.push(p.privacy?'隐藏用量及比例':'用量 '+(p.value??'—')+' / '+p.limit+' '+(p.unit??''))
 if(p.compact)info.push('紧凑样式')
 if(n.kind==='SeatPicker'){
  const initialSeat=p.selectedSeat??'15A'
  info.push('6 排 F–A × 11–18 列中间走道选座布局，禁用灰格不可选，初始选中 '+initialSeat+'，悬停或聚焦可选格（含 data-seat-hint）仅预览提示不改选，点击或键盘确认更新勾选与选座费（含 data-seat-price），底部摘要与「'+(n.text||'就坐这里')+'」确认反馈')
 }
 if(!['frame','text','button','input','media','list'].includes(n.kind))info.push((n.mode==='dark'?'深色':'浅色')+'，主题 '+n.theme+(p.size?'，尺寸 '+p.size:''))
 return info.join('，')
}
function relationships(doc:Board,parent:string|null){
 const all=visibleChildren(doc,parent)
 const frames=all.filter(n=>n.kind==='frame')
 const nodes=frames.length>1?frames:all
 if(nodes.length<2)return ''
 const row=nodes.every(n=>Math.abs(n.y-nodes[0].y)<=5)
 const col=nodes.every(n=>Math.abs(n.x-nodes[0].x)<=5)
 const sorted=nodes.slice().sort((a,b)=>row?a.x-b.x:a.y-b.y)
 const same=nodes.every(n=>Math.abs(n.w-nodes[0].w)<2&&Math.abs(n.h-nodes[0].h)<2)
 const gaps=sorted.slice(1).map((n,i)=>row?n.x-sorted[i].x-sorted[i].w:n.y-sorted[i].y-sorted[i].h)
 const list=sorted.map(n=>'「'+label(n)+'」').join('、')
 if((row||col)&&gaps.every(g=>g>=0)){
  const even=Math.max(...gaps)-Math.min(...gaps)<2
  return list+(row?'从左至右并排，顶部对齐':'从上至下排列，左侧对齐')+(same?'，'+(Math.abs(nodes[0].w-nodes[0].h)<2?'等大正方形':'大小相同'):'')+(even?'，间距约 '+round(gaps[0])+' px':'')+'。'
 }
 const byX=all.slice().sort((a,b)=>a.x-b.x)
 let overlaps=false
 for(let i=0;i<byX.length&&!overlaps;i++){
  const a=byX[i],aRight=a.x+a.w,aBottom=a.y+a.h
  for(let j=i+1;j<byX.length;j++){
   const b=byX[j]
   if(b.x>=aRight)break
   if(a.y<b.y+b.h&&aBottom>b.y){overlaps=true;break}
  }
 }
 return overlaps?'此处存在叠放，保持图层前后关系，后列出的图层在上。':''
}
const seatSource='选座需用太初（Archē）当前源码包，0.2.0 发行包不含 SeatPicker。在太初仓库根目录执行 pnpm use-ui-source "<独立项目路径>"，原生 JS 另加 public 参数。'
export function concise(doc:Board,sketch=false){
 const nodes=visible(doc)
 const must=nodes.filter(n=>n.required)
 const seat=nodes.some(n=>n.kind==='SeatPicker')
 const library='太初（Archē）组件库'+(seat?'源码版':' v'+doc.uiVersion)
 const lines=sketch?[
  '请用 TypeScript 和'+library+' 实现「'+(doc.title||'页面')+'」。',
  '这是一份结构线框草图：请重点按我的功能说明、区块层次和指定的太初（Archē）组件/动效实现，视觉配色、字体与细节样式可由你自主设计，并适配桌面与手机。',
  doc.brief.trim(),relationships(doc,null),
  '参考画板比例 '+doc.width+' × '+doc.height+'（尺寸与位置仅为结构参考）。'
 ].filter(Boolean):[
  '请用 TypeScript 和'+library+' 实现「'+(doc.title||'页面')+'」，按动态样稿适配桌面和手机。',
  doc.brief.trim(),relationships(doc,null),
  '参考画板 '+doc.width+' × '+doc.height+' px，背景 '+doc.background+'。位置和尺寸可调整。'
 ].filter(Boolean)
 if(seat)lines.push(seatSource)
 if(must.length)lines.push('','必须保留',...must.map(n=>'- '+label(n)+(n.note?' · '+n.note:'（含动效）')))
 if(nodes.length)lines.push('',sketch?'页面结构（按层级缩进）':'从下到上排列，坐标相对父层')
 function walk(parent:string|null,depth:number){
  for(const n of visibleChildren(doc,parent)){
   const details:string[]=[]
   if(sizing(n))details.push(sizing(n))
   if(n.flow)details.push(flowText(n,doc))
   if(['FloatingDock','ShortcutBar','SegmentedControl'].includes(n.kind)&&n.props.vertical==null)details.push('随宽高自动切换横竖')
   if(n.divider)details.push('随工具栏换向')
   if(n.text)details.push(JSON.stringify(n.text))
   if(buttonInfo(n))details.push(buttonInfo(n))
   const p=n.props
   if(p.projection)details.push(p.projection==='globe'?'地球':'平面',p.controls===false?'固定视角':'可拖动缩放')
   if(p.state)details.push(statusLabels[states.indexOf(p.state)]+(p.speed!=null?' '+p.speed+'×':''))
   if(p.effect)details.push(p.effect+(p.progress!=null?' '+p.progress+'%':''))
   if(p.view)details.push(p.view==='split'?'拖动对比':'并排对比')
   if(p.options)details.push(p.options.join('、'))
   if(n.kind==='SeatPicker')details.push('6排F–A×11–18列中间走道','初选 '+(p.selectedSeat??'15A'),'可选格 data-seat-hint / 金额 data-seat-price','悬停预览不改选、点击或键盘确认换座与就坐反馈')
   for(const key of effectNames){
    const fx=n.effects[key]
    if(!fx?.enabled)continue
    if(key==='BeamCard')details.push('BeamCard 跟随指针')
    else if(key==='ParticleGlow'){const d=n.effects.ParticleGlow!;details.push('ParticleGlow '+d.color+(d.trigger==='hover'?' 悬停触发':' 常驻')+' '+d.speed+'×')}
    else if(key==='AuroraBackground'){const d=n.effects.AuroraBackground!;details.push('AuroraBackground '+paletteLabels[d.palette]+(d.trigger==='hover'?' 悬停触发':' 常驻')+' '+d.speed+'×')}
    else if(key==='HoverLift'){const d=n.effects.HoverLift!;details.push('HoverLift 悬停上浮 '+d.distance+'px')}
    else if(key==='PressBounce'){const d=n.effects.PressBounce!;details.push('PressBounce 点击回弹 '+d.scale)}
    else if(key==='ShimmerSweep'){const d=n.effects.ShimmerSweep!;details.push('ShimmerSweep 扫光'+(d.trigger==='hover'?' 悬停':' 常驻'))}
    else if(key==='BorderBeam'){const d=n.effects.BorderBeam!;details.push('BorderBeam 流光边框 '+d.color)}
    else if(key==='GlowPulse'){const d=n.effects.GlowPulse!;details.push('GlowPulse 呼吸光晕 '+d.color)}
    else if(key==='MeshGradient'){const d=n.effects.MeshGradient!;details.push('MeshGradient '+paletteLabels[d.palette]+'流体渐变')}
    else if(key==='DotPulse'){const d=n.effects.DotPulse!;details.push('DotPulse 微光点阵 '+d.density+'px')}
    else if(key==='FadeRise'){const d=n.effects.FadeRise!;details.push('FadeRise 渐显上浮 '+d.distance+'px')}
    else if(key==='ScaleReveal'){const d=n.effects.ScaleReveal!;details.push('ScaleReveal 轻盈缩放 '+d.from)}
    else if(key==='SkeletonWave')details.push('SkeletonWave 骨架微光')
   }
   if(n.note&&!n.required)details.push(n.note)
   const name=label(n)
   const type=n.kind==='frame'?'':n.kind==='button'?'按钮':n.kind==='text'?'文字':n.kind==='input'?'输入框':n.kind==='media'?'图片占位':n.kind==='list'?'列表':n.kind
   const row=sketch
    ?[name+(type&&type!==name?' / '+type:''),...details]
    :[name+(type&&type!==name?' / '+type:''),dimensions(n)+' @ '+round(n.x)+', '+round(n.y),...details]
   lines.push('  '.repeat(depth)+'- '+row.join(' · '))
   walk(n.id,depth+1)
  }
 }
 walk(null,0)
 return lines.join('\n')
}
export function prompt(doc:Board,embedded=false){
 const section=embedded?'### ':'## '
 const nodes=visible(doc)
 const must=nodes.filter(n=>n.required)
 const components=new Set<string>()
 for(const n of nodes){
  if(!['frame','text','button','input','media','list'].includes(n.kind))components.add(n.kind)
  for(const key of effectNames)if(n.effects[key]?.enabled&&uiEffectNames.has(key))components.add(key)
 }
 const lines=[
  ...embedded?[]:['# '+(doc.title||'页面设计')+' · 前端实现说明',''],
  '请按动态样稿实现页面。',doc.brief,'',
  section+'页面布局',
  '参考画板 '+doc.width+' × '+doc.height+' px，背景 '+doc.background+'。尺寸、坐标与间距是参考值，允许调整留白并适配窄屏。按语义组织布局，避免整页绝对定位。',relationships(doc,null)
 ]
 if(must.length)lines.push('',section+'必须保留',...must.map(n=>'- '+label(n)+' · '+(n.note||'保留该层的内容、外观和启用的动效。')))
 lines.push('',section+'内容与效果','坐标相对父容器左上角。各层同级顺序从下往上。')
 function describe(parent:string|null,depth:number){
  for(const n of visibleChildren(doc,parent)){
   const indent='  '.repeat(depth)
   const base=['frame','text','button','input','media','list'].includes(n.kind)
   const parts=[label(n)+'（'+titleOf(n.kind)+(base?'':' '+n.kind)+'）',dimensions(n),'位置 '+place(n)]
   lines.push(indent+'- '+parts.join(' · '))
   const details=[n.text?'文案 '+JSON.stringify(n.text):'',look(n),parameters(n,doc),...motions(n),n.note&&!n.required?'备注 '+n.note:'',n.flow?'':relationships(doc,n.id)]
   for(const line of details)if(line)lines.push(indent+'  - '+line.replaceAll('\n','\n'+indent+'    '))
   describe(n.id,depth+1)
  }
 }
 describe(null,0)
 lines.push('',section+'实现与验收')
 if(components.has('SeatPicker'))lines.push('- '+seatSource)
 if(components.size)lines.push('- 优先使用本地太初（Archē）组件库'+(components.has('SeatPicker')?'源码版':'（v'+doc.uiVersion+'）')+'的 '+[...components].join('、')+'，并引入对应样式文件。使用 TypeScript，React 项目可按本地组件包 React 入口引入；若未提供本地组件包，请按样稿实现相同行为。')
 lines.push('- 支持键盘操作和系统减少动效设置。小屏保证文字可读、控件可点，检查遮挡与裁剪。','- 以 HTML 的预览和标注为依据，核对交互、动画触发及层叠顺序。请在桌面和手机尺寸实测。')
 return lines.join('\n').replace(/\n{3,}/g,'\n\n')
}
export function locationText(doc:Board,n:Layer){
 const pos=absolute(doc,n)
 return dimensions(n)+' · X '+round(pos.x)+'  Y '+round(pos.y)
}

export function sharedRegions(design:DesignDocument){
 if(design.pages.length<2)return ''
 const generic=/^(容器|组合|自适应组合)(\s*\d+)?$/
 const byName=new Map<string,string[]>()
 for(const {board} of design.pages){
  const title=board.title.trim()||'未命名页面'
  const seen=new Set<string>()
  for(const n of visibleChildren(board,null)){
   if(n.kind!=='frame')continue
   const name=n.name.trim()
   if(!name||generic.test(name)||seen.has(name))continue
   seen.add(name)
   const list=byName.get(name)??[]
   list.push(title)
   byName.set(name,list)
  }
 }
 const repeated=Array.from(byName.entries()).filter(([,pages])=>pages.length>=2)
 if(!repeated.length)return ''
 return '共用布局提示：以下顶层区域在多个页面重复出现，建议抽为共享组件或 Layout：'+repeated.map(([name,pages])=>name+'（'+pages.join('、')+'）').join('；')+'。'
}

export function projectPrompt(design:DesignDocument,detail:boolean,sketch:boolean){
 const sections=design.pages.map(({board},index)=>{
  const heading='## '+(index+1)+' · '+(board.title||'未命名页面')
  const text=detail
   ?prompt(board,true)
   :concise(board,sketch)
  return heading+'\n\n'+text
 })
 return ['# '+(design.title||'未命名项目')+' · 前端实现说明',design.brief.trim(),sharedRegions(design),describeLinks(design,detail),...sections].filter(Boolean).join('\n\n')
}
