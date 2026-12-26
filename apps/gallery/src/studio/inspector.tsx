import {FlowButton} from './prototype'
import {iconNames,iconLabels} from './names'
import {useState} from 'react'
import {AlignLeft,AlignCenter,AlignRight,ArrowUp,ArrowDown,Copy,Trash2,X,Lock,Unlock,Sparkles,MoveHorizontal,MoveVertical,Ratio,ChevronDown,EyeOff,Eye,Group,Ungroup,MessageSquare,SlidersHorizontal,LayoutGrid} from 'lucide-react'
import type {Editor} from './editor'
import {Choice,ColorField,Fieldset,NumberField,Slider,Toggle,Words} from './fields'
import {children,find,isLocked,lineage,absolute,bounds,subtree} from './tree'
import {alignHorizontalActions,alignVerticalActions,distributeActions,handleToolbarKeyDown,layoutActionState,sharedLayoutBlockReason,sizeActions,type LayoutActionSpec} from './quick'
import {effectNames,palettes,themes,type EffectName,type Layer,type Effects} from './schema'
import {Properties} from './properties'
import {minimum,titleOf,basic} from './catalog'
import {iconOf,EffectsCatalog,type Triggers} from './library'
import {vertical} from './flow'

function EffectsPanel({ed,n}:{ed:Editor;n:Layer}){
 const [collapsed,collapse]=useState<EffectName[]>(()=>effectNames.filter(k=>n.effects[k]).slice(1))
 function edit<K extends EffectName>(key:K,delta:Partial<Effects[K]>){
   ed.update(n.id,{effects:{...n.effects,[key]:{...n.effects[key],...delta}}},key+Object.keys(delta)[0])
 }
 function remove(key:EffectName){
   const effects={...n.effects};delete effects[key];ed.update(n.id,{effects})
 }
 const active=effectNames.filter(k=>n.effects[k])
 const {
  ParticleGlow:glow,AuroraBackground:sky,BeamCard:beam,
  HoverLift:lift,PressBounce:press,ShimmerSweep:shimmer,
  BorderBeam:borderBeam,GlowPulse:pulse,
  MeshGradient:mesh,DotPulse:dots,
  FadeRise:fadeRise,ScaleReveal:scaleReveal,SkeletonWave:skeleton
 }=n.effects
 return <Fieldset title="已挂动效">
   {active.map(key=>{
    const value=n.effects[key]!
    const expanded=!collapsed.includes(key)
    return <div className="st-effect" key={key} data-fx={key}>
     <div className="st-effect-header">
      <button aria-expanded={expanded} onClick={()=>collapse(expanded?[...collapsed,key]:collapsed.filter(k=>k!==key))}><ChevronDown/>{titleOf(key)}</button>
      <button aria-label={(value.enabled?'停用':'启用')+titleOf(key)} title={value.enabled?'停用':'启用'} onClick={()=>edit(key,{enabled:!value.enabled})}>{value.enabled?<Eye/>:<EyeOff/>}</button>
      <button aria-label={'移除'+titleOf(key)} title="移除" onClick={()=>remove(key)}><X/></button>
     </div>
     {expanded&&value.enabled&&<div className="st-effect-values">
      {key==='ParticleGlow'&&glow&&<>
       <ColorField label="粒子颜色" value={glow.color} set={color=>edit(key,{color})}/>
       <Slider label="粒子数量" value={glow.density} max={450} step={5} set={density=>edit(key,{density})}/>
       <Slider label="扩散范围" value={glow.reach} min={8} max={72} set={reach=>edit(key,{reach})}/>
      </>}
      {key==='AuroraBackground'&&sky&&<>
       <Choice label="配色" items={palettes} value={sky.palette} titles={['极光','蓝紫','晚霞','松石']} set={palette=>edit(key,{palette})}/>
       <Slider label="光带强度" value={sky.intensity} max={1} step={.05} set={intensity=>edit(key,{intensity})}/>
       <Toggle label="星点" value={sky.stars} set={stars=>edit(key,{stars})}/>
      </>}
      {key==='BeamCard'&&beam&&<>
       <ColorField label="追光颜色" value={beam.color} set={color=>edit(key,{color})}/>
       <Slider label="追光半径" value={beam.radius} min={50} max={600} set={radius=>edit(key,{radius})}/>
       <Slider label="光效强度" value={beam.intensity??.78} max={1} step={.05} set={intensity=>edit(key,{intensity})}/>
      </>}
      {key==='HoverLift'&&lift&&<>
       <Slider label="上浮距离" value={lift.distance} min={2} max={20} step={1} set={distance=>edit(key,{distance})}/>
       <Slider label="过渡时长" value={lift.duration} min={.08} max={1} step={.02} set={duration=>edit(key,{duration})}/>
       <Toggle label="悬浮阴影" value={lift.shadow} set={shadow=>edit(key,{shadow})}/>
      </>}
      {key==='PressBounce'&&press&&<>
       <Slider label="按压缩放" value={press.scale} min={.85} max={.99} step={.01} set={scale=>edit(key,{scale})}/>
       <Slider label="回弹时长" value={press.duration} min={.08} max={.6} step={.02} set={duration=>edit(key,{duration})}/>
      </>}
      {key==='ShimmerSweep'&&shimmer&&<>
       <ColorField label="扫光颜色" value={shimmer.color} set={color=>edit(key,{color})}/>
      </>}
      {key==='BorderBeam'&&borderBeam&&<>
       <ColorField label="光带颜色" value={borderBeam.color} set={color=>edit(key,{color})}/>
       <Slider label="边框粗细" value={borderBeam.width} min={1} max={4} step={.5} set={width=>edit(key,{width})}/>
      </>}
      {key==='GlowPulse'&&pulse&&<>
       <ColorField label="光晕颜色" value={pulse.color} set={color=>edit(key,{color})}/>
       <Slider label="光晕强度" value={pulse.intensity} max={1} step={.05} set={intensity=>edit(key,{intensity})}/>
      </>}
      {key==='MeshGradient'&&mesh&&<>
       <Choice label="配色" items={palettes} value={mesh.palette} titles={['极光','蓝紫','晚霞','松石']} set={palette=>edit(key,{palette})}/>
       <Slider label="渐变强度" value={mesh.intensity} max={1} step={.05} set={intensity=>edit(key,{intensity})}/>
      </>}
      {key==='DotPulse'&&dots&&<>
       <ColorField label="点阵颜色" value={dots.color} set={color=>edit(key,{color})}/>
       <Slider label="点阵间距" value={dots.density} min={12} max={32} step={2} set={density=>edit(key,{density})}/>
       <Slider label="光效强度" value={dots.intensity} max={1} step={.05} set={intensity=>edit(key,{intensity})}/>
      </>}
      {key==='FadeRise'&&fadeRise&&<>
       <Slider label="上浮距离" value={fadeRise.distance} min={8} max={48} step={2} set={distance=>edit(key,{distance})}/>
       <Slider label="入场时长" value={fadeRise.duration} min={.15} max={1.5} step={.05} set={duration=>edit(key,{duration})}/>
       <Slider label="延迟播放" value={fadeRise.delay} max={2} step={.05} set={delay=>edit(key,{delay})}/>
      </>}
      {key==='ScaleReveal'&&scaleReveal&&<>
       <Slider label="起始缩放" value={scaleReveal.from} min={.82} max={.99} step={.01} set={from=>edit(key,{from})}/>
       <Slider label="入场时长" value={scaleReveal.duration} min={.15} max={1.5} step={.05} set={duration=>edit(key,{duration})}/>
       <Slider label="延迟播放" value={scaleReveal.delay} max={2} step={.05} set={delay=>edit(key,{delay})}/>
      </>}
      {key==='SkeletonWave'&&skeleton&&<>
       <ColorField label="波光颜色" value={skeleton.color} set={color=>edit(key,{color})}/>
       <Slider label="波光强度" value={skeleton.intensity} max={1} step={.05} set={intensity=>edit(key,{intensity})}/>
      </>}
      {'speed' in value&&<Slider label="速度倍率" value={value.speed} max={3} step={.05} set={speed=>edit(key,{speed})}/>}
      {'trigger' in value&&<Choice label="触发方式" items={['always','hover'] as const} value={value.trigger} titles={['持续播放','悬停或聚焦']} set={trigger=>edit(key,{trigger})}/>}
     </div>}
    </div>
   })}
 </Fieldset>
}

const directions:readonly LayoutActionSpec[]=[
 ...alignHorizontalActions,...alignVerticalActions,...distributeActions
]
function AlignButtons({ed}:{ed:Editor}){
 const renderButton=({key,label,hint,Icon}:LayoutActionSpec)=>{
  const {enabled,reason}=layoutActionState(ed,key)
  return <button key={key} type="button" disabled={!enabled} aria-label={label} aria-description={reason} data-reason={reason} title={reason?`${label}（${reason}）`:hint??label} onClick={()=>ed.arrange(key)}><Icon/></button>
 }
 return <div className="st-align">
  {directions.map(renderButton)}
  {ed.nodes.length>1&&sizeActions.map(renderButton)}
 </div>
}
export function SelectionActions({ed}:{ed:Editor}){
 const items=ed.nodes
 if(items.length<2)return null
 const allEditable=items.length===ed.unlocked.length
 const canPack=allEditable&&ed.unlocked.every(n=>n.parent===ed.unlocked[0].parent)
 const packReason=canPack?undefined:allEditable?'请选择同一容器内的图层':'选区含锁定或隐藏图层'
 const blockedReason=sharedLayoutBlockReason(ed)
 return <div role="toolbar" aria-label="多选对齐" className="st-selection" title={blockedReason} onKeyDown={handleToolbarKeyDown}>
   <strong>{items.length}</strong>
   <AlignButtons ed={ed}/>
   <button type="button" aria-label="拼成自适应容器" aria-description={packReason} title={packReason?`拼成自适应容器（${packReason}）`:'拼成自适应容器'} onClick={()=>ed.pack()} disabled={!canPack}><LayoutGrid/></button>
   <button type="button" aria-label="清除选择" title="清除选择" onClick={()=>ed.select([])}><X/></button>
 </div>
}

function FlowDirection({ed,n}:{ed:Editor;n:Layer}){
 const column=vertical(n,ed.doc)
 function apply(flow:NonNullable<Layer['flow']>){
   const box=n.flowSize??n
   const swap=!n.layout&&flow!=='auto'&&flow!=='grid'&&column!==(flow==='column')
   ed.update(n.id,swap?{flow,w:box.h,h:box.w,variant:undefined}:{flow,variant:undefined})
 }
 return <div className="st-presets st-flow" role="group" aria-label={n.layout?'布局方向':'工具栏方向'}>
  {([['auto','自动',Ratio],['row','横向',MoveHorizontal],['column','竖向',MoveVertical],['grid','网格',LayoutGrid]] as const).map(([mode,name,Icon])=>
   <button key={mode} title={mode==='auto'?'随宽高自动切换':name} aria-pressed={mode===n.flow} onClick={()=>apply(mode)}><Icon/>{name}</button>
  )}
 </div>
}

function Transform({ed}:{ed:Editor}){
 const n=ed.selected
 const abs=bounds(ed.doc,ed.unlocked)
 const min=minimum(n?.kind??'frame')
 const box=n??abs
 const many=ed.unlocked.length>1
 const managed=find(ed.doc,n?.parent)?.flow
 const sub=n?.kind==='frame'&&children(ed.doc,n.id).length
 return <Fieldset title="布局" aside={many?<button title="编组" aria-label="编组" onClick={ed.bundle}><Group/></button>:sub?<button title="解除编组" aria-label="解除编组" onClick={ed.split}><Ungroup/></button>:null}>
   {n?.kind==='frame'&&!n.divider&&<>
    <Toggle label="自动排列" value={!!n.flow} set={v=>ed.update(n.id,{flow:v?'auto':undefined,variant:undefined,layout:n.layout??'wrap',flowSize:undefined})}/>
    {n.flow&&<>
      <FlowDirection ed={ed} n={n}/>
      {n.flow==='grid'&&<NumberField label="最多列数" min={1} max={12} value={n.columns??3} set={v=>ed.update(n.id,{columns:Math.round(v)},"columns")}/>}
      <NumberField label="内边距" value={n.padding??(n.layout?16:8)} min={0} max={160} set={padding=>ed.update(n.id,{padding},"padding")}/>
      <div className="st-gap">
       <NumberField label="间距" value={n.gap??(n.layout?12:6)} min={0} max={160} set={gap=>ed.update(n.id,{gap},'gap')}/>
       <button disabled={n.gap==null} onClick={()=>ed.update(n.id,{gap:undefined})}>自动间距</button>
      </div>
    </>}
   </>}
   {!managed&&!many&&<AlignButtons ed={ed}/>} 
   <div className="st-pair">
    {!managed&&<>
    <NumberField label="X" value={box.x} set={x=>ed.setBox({...abs,x:x+abs.x-box.x},'x')}/>
    <NumberField label="Y" value={box.y} set={y=>ed.setBox({...abs,y:y+abs.y-box.y},'y')}/>
    </>}
    <NumberField label="宽" value={box.w} min={min.w} max={16000} set={w=>ed.setBox({...abs,w},'w')}/>
    <NumberField label="高" value={box.h} min={min.h} max={16000} set={h=>ed.setBox({...abs,h},'h')}/>
   </div>
   {n&&!n.divider&&<div className="st-pair sw-size">
    {(['widthMode','heightMode'] as const).map((axis,i)=><label key={axis} className="sw-size-field" data-set={!!n[axis]||undefined}>
     <span>{i?'高':'宽'}</span>
     <select aria-label={i?'高度模式':'宽度模式'} value={n[axis]??''} onChange={e=>ed.update(n.id,{[axis]:e.target.value||undefined,flowSize:undefined,basis:undefined})}>
      <option value="">默认</option><option value="fixed">固定</option><option value="fill">填满</option><option value="hug">适应</option>
     </select>
    </label>)}
   </div>}
   {!n?.flow&&(many||!!sub)&&<Toggle label="缩放子图层" value={ed.scaleChildren} set={ed.toggleScale}/>}
 </Fieldset>
}

function Appearance({ed,n}:{ed:Editor;n:Layer}){
 const edit=(part:Partial<Layer>)=>ed.update(n.id,part,Object.keys(part)[0])
 const excluded=new Set(subtree(ed.doc,[n.id]))
 const parent=find(ed.doc,n.parent)
 const frames=ed.doc.layers.filter(x=>x.kind==='frame'&&!x.divider&&!excluded.has(x)&&!isLocked(ed.doc,x))
 return <Fieldset title={ed.sketch?"容器关系":"外观"}>
   {!ed.sketch&&<>
   {!basic.some(k=>k===n.kind)&&<>
    <Choice label="明暗模式" value={n.mode} items={['light','dark'] as const} titles={['浅色','深色']} set={mode=>edit({mode})}/>
    <Choice label="主题" value={n.theme} items={themes} titles={['紫藤','琥珀','海蓝','鸢尾']} set={theme=>edit({theme})}/>
   </>}
   <ColorField label="填充" value={n.fill} clear set={fill=>edit({fill})}/>
   <div className="st-pair">
    <NumberField label="圆角" value={n.radius} min={0} max={8000} set={radius=>edit({radius})}/>
    <NumberField label="描边" value={n.border} min={0} max={40} set={border=>edit({border})}/>
   </div>
   {n.border>0&&<ColorField label="描边颜色" value={n.stroke} set={stroke=>edit({stroke})}/>}
   <Slider label="不透明度" value={Math.round(n.opacity*100)} max={100} set={v=>edit({opacity:v/100})}/>
   </>}
   <Toggle label="裁剪内部内容" value={n.clip} set={clip=>edit({clip})}/>
   {!!frames.length&&<Choice label="父容器" items={['',...frames.map(f=>f.id)]} titles={['画板',...frames.map(f=>f.name)]} value={n.parent??''} set={id=>ed.nest(n.id,id)}/>}
   {parent&&!parent.flow&&<button className="st-outline-btn" onClick={()=>ed.setBox(absolute(ed.doc,parent))}>铺满父容器</button>}
 </Fieldset>
}
function TextPanel({ed,n}:{ed:Editor;n:Layer}){
 return <Fieldset title={n.kind==='button'?'按钮':'文字'}>
  {n.kind==='button'&&<>
    <Choice label="图标" items={iconNames} titles={n.variant==='icon'?['默认（星光）',...iconLabels.slice(1)]:iconLabels} value={n.icon??'none'} set={icon=>ed.update(n.id,{icon})}/>
    <Toggle label="点击切换选中" value={!!n.toggle} set={toggle=>ed.update(n.id,{toggle})}/>
  </>}
  <Words label="内容" lines={2} value={n.text} set={text=>ed.update(n.id,{text},'text')}/>
  <ColorField label="文字颜色" value={n.ink} set={ink=>ed.update(n.id,{ink},'ink')}/>
  <NumberField label="字号" value={n.font} min={6} max={512} set={font=>ed.update(n.id,{font},'font')}/>
  <Choice label="字重" items={['300','400','500','600','650','700','800','900']} value={String(n.weight)} set={weight=>ed.update(n.id,{weight:Number(weight)})}/>
  <div className="st-opt st-text-align">
   <span>对齐</span>
   <div role="group" aria-label="文字对齐">
    {([['left','左对齐','文字左对齐',AlignLeft],['center','居中','文字居中',AlignCenter],['right','右对齐','文字右对齐',AlignRight]] as const).map(([value,title,aria,Icon])=>
     <button key={value} type="button" title={title} aria-label={aria} aria-pressed={n.align===value} onClick={()=>ed.update(n.id,{align:value})}><Icon/></button>
    )}
   </div>
  </div>
 </Fieldset>
}
function InspectorContent({ed,notes}:{ed:Editor;notes:boolean}){
 const {doc,selected:n}=ed
 if(!ed.nodes.length)return <>
  {!notes&&<Fieldset title="画板">
   <Words label="页面标题" value={doc.title} max={100} set={title=>ed.page({title},'title')}/>
   <div className="st-pair">
    <NumberField label="宽" min={240} max={7680} value={doc.width} set={width=>ed.page({width},'width')}/>
    <NumberField label="高" min={240} max={16000} value={doc.height} set={height=>ed.page({height},'height')}/>
   </div>
   <div className="st-presets">
    {([[1440,900,'桌面'],[1024,768,'平板'],[390,844,'手机']] as const).map(([width,height,text])=><button key={text} title={width+' × '+height} aria-pressed={doc.width===width&&doc.height===height} onClick={()=>ed.page({width,height})}>{text}</button>)}
   </div>
   {(()=>{
    const tops=doc.layers.filter(n=>!n.parent&&!n.hidden&&!n.locked)
    const box=tops.length?bounds(doc,tops):null
    const overflow=!!box&&(box.x<0||box.y<0||box.x+box.w>doc.width||box.y+box.h>doc.height)
    return overflow?<button className="st-outline-btn" onClick={ed.fitToBoard}>适配到当前画板</button>:null
   })()}

   <ColorField label="背景" value={doc.background} set={background=>ed.page({background},'background')}/>
  </Fieldset>}
  <Fieldset title="页面说明">
   <Words label="设计意图" value={doc.brief} placeholder="页面目标与重点" set={brief=>ed.page({brief},'brief')} lines={4}/>

  </Fieldset>

 </>
 if(!n){
  const allEditable=ed.nodes.length===ed.unlocked.length
  const canBundle=allEditable&&ed.unlocked.length>1&&ed.unlocked.every(item=>item.parent===ed.unlocked[0].parent)
  return <>
   <div className="st-many">已选 {ed.nodes.length} 个图层{!allEditable?'（含锁定或隐藏）':''}</div>
   {ed.unlocked.length>0&&<Transform ed={ed}/>}
   <div className="st-group"><div className="st-presets"><button disabled={!canBundle} onClick={ed.bundle}>编组</button><button disabled={!ed.unlocked.length} onClick={ed.clone}>复制</button><button disabled={!ed.unlocked.length} onClick={ed.discard}>删除</button></div></div>
  </>
 }
 const Icon=iconOf(n.kind)
 const blocked=lineage(doc,n).slice(0,-1).find(l=>l.locked||l.hidden)
 const siblings=children(doc,n.parent)
 return <>
  <div className="st-object">
   <Icon/>
   <input type="text" aria-label="图层名称" maxLength={120} value={n.name} disabled={isLocked(doc,n)} onChange={e=>ed.update(n.id,{name:e.target.value},'name')}/>
   <button title={n.locked?'解锁':'锁定'} aria-label={n.locked?'解锁图层':'锁定图层'} disabled={!!blocked} onClick={()=>ed.update(n.id,{locked:!n.locked})}>{n.locked?<Lock/>:<Unlock/>}</button>
   <button title="复制图层" aria-label="复制图层" disabled={isLocked(doc,n)} onClick={ed.clone}><Copy/></button>
   <button title="删除图层" aria-label="删除图层" disabled={isLocked(doc,n)} onClick={ed.discard}><Trash2/></button>
  </div>
  {blocked?<div className="st-many"><button onClick={()=>ed.select([blocked.id])}>查看父容器「{blocked.name}」</button></div>:n.hidden?<div className="st-many"><button onClick={()=>ed.update(n.id,{hidden:false})}>显示此图层</button></div>:n.locked?<div className="st-many"><button onClick={()=>ed.update(n.id,{locked:false})}>解锁后编辑</button></div>:notes?<Fieldset title="交付标注">
   <Words label="用途与交互" value={n.note} placeholder="交互细节与保留要求" lines={5} set={note=>ed.update(n.id,{note},'note')}/>
   <Toggle label="必须保留" value={n.required} set={required=>ed.update(n.id,{required})}/>
  </Fieldset>:<>
   <FlowButton ed={ed}/>
   {(n.kind==='ActivityHeatmap'||n.kind==='MetricCard')&&<div className="st-many st-presets">
    <button type="button" onClick={()=>ed.show('preview')}><Sparkles/>{n.kind==='ActivityHeatmap'?'预览气泡提示 · 悬停日期':'预览数字滚动 · 滑过曲线'}</button>
   </div>}
   {n.kind==='UsageCapsule'&&!n.props.privacy&&<div className="st-many st-presets">
    {ed.sketch?<button type="button" onClick={()=>{ed.inspect('properties');ed.toggleSketch(false)}}><Sparkles/>切到精修体验数字滚动</button>
     :<p className="st-help">修改下方用量，查看数字滚动</p>}
   </div>}
   <Transform ed={ed}/>
   {!ed.sketch&&Object.keys(n.effects).length>0&&<EffectsPanel key={n.id} n={n} ed={ed}/>}
   {['text','button'].includes(n.kind)&&<TextPanel n={n} ed={ed}/>}
   <Properties ed={ed} n={n}/>
   <Appearance ed={ed} n={n}/>
   <Fieldset title={find(doc,n.parent)?.flow?"排列顺序":"图层顺序"}>
    <div className="st-presets">
     <button disabled={siblings.at(-1)===n} onClick={()=>ed.reorder(n,1)}><ArrowUp/>{find(doc,n.parent)?.flow?"后移":"上移"}</button>
     <button disabled={siblings[0]===n} onClick={()=>ed.reorder(n,-1)}><ArrowDown/>{find(doc,n.parent)?.flow?"前移":"下移"}</button>
    </div>
   </Fieldset>
  </>}
 </>
}


function MotionPanel(props:Triggers){
 const {ed}=props
 function addExample(kind:'ActivityHeatmap'|'MetricCard'){
  ed.add(kind)
  ed.inspect('properties')
 }
 return <>
  <Fieldset title="添加交互示例">
   <div className="st-presets">
    <button type="button" title="添加活跃热力图" onClick={()=>addExample('ActivityHeatmap')}>气泡提示</button>
    <button type="button" title="添加趋势卡片" onClick={()=>addExample('MetricCard')}>数字滚动</button>
   </div>
  </Fieldset>
  <EffectsCatalog {...props}/>
 </>
}
export function Inspector(props:Triggers){
 const {ed}=props
 const active=ed.sketch&&ed.inspector==='motion'?'properties':ed.inspector
 return <div className="st-rail st-inspector" data-open={ed.side==='right'}>
  <div className="st-tabs">
    {!ed.sketch&&<button aria-pressed={active==='motion'} onClick={()=>ed.inspect('motion')}><Sparkles/>动效</button>}
    <button aria-pressed={active==='properties'} onClick={()=>ed.inspect('properties')}><SlidersHorizontal/>属性</button>
    <button className="st-notes-tab" aria-pressed={active==='notes'} onClick={()=>ed.inspect('notes')}><MessageSquare/>标注{ed.selected?.note&&<i/>}</button>
    <button className="st-mobile" aria-label="收起属性栏" onClick={()=>ed.openSide(null)}><X/></button>
  </div>
  <div className="st-scroll" key={active==='motion'?active:ed.ids.join(',')+'-'+active}>
   {active==='motion'?<MotionPanel {...props}/>:<InspectorContent ed={ed} notes={active==='notes'}/>}
  </div>
 </div>
}
