import {useState} from 'react'
import {ChevronDown,ChevronUp,Plus,Trash2} from 'lucide-react'
import type {Editor} from './editor'
import {states,badgeStates,type Layer,type Location,type Settings} from './schema'
import {uid} from './catalog'
import {Choice,Fieldset,NumberField,Slider,Toggle,Words} from './fields'

function Locations({n,set}:{n:Layer;set:(points:Location[])=>void}){
 const points=n.props.points??[]
 const [open,expand]=useState('')
 const edit=(index:number,delta:Partial<Location>)=>set(points.map((p,i)=>i===index?{...p,...delta}:p))
 function reorder(index:number,direction:number){
  const result=[...points]
  const [pt]=result.splice(index,1)
  result.splice(index+direction,0,pt)
  set(result)
 }
 return <div className="st-locations"><h4>路线地点 <small>{points.length}</small><button title="添加地点" aria-label="添加地点" disabled={points.length>=200} onClick={()=>{
  const pt={id:uid(),label:'新地点',latitude:39.9,longitude:116.4}
  set([...points,pt]);expand(pt.id)
 }}><Plus/></button></h4>
 {points.map((pt,i)=><div className="st-location" key={pt.id}>
  <div><button className="st-loc-label" aria-expanded={open===pt.id} onClick={()=>expand(open===pt.id?'':pt.id)}><ChevronDown/>{pt.label||'地点 '+(i+1)}</button>
  <button aria-label={'上移'+pt.label} disabled={!i} onClick={()=>reorder(i,-1)}><ChevronUp/></button>
  <button aria-label={'下移'+pt.label} disabled={i===points.length-1} onClick={()=>reorder(i,1)}><ChevronDown/></button>
  <button aria-label={'移除'+pt.label} onClick={()=>set(points.filter(p=>p!==pt))}><Trash2/></button></div>
  {open===pt.id&&<section>
   <Words label="名称" max={100} value={pt.label} set={label=>edit(i,{label})}/>
   <div className="st-pair">
    <NumberField label="经度" min={-180} max={180} step={.01} value={pt.longitude} set={longitude=>edit(i,{longitude})}/>
    <NumberField label="纬度" min={-90} max={90} step={.01} value={pt.latitude} set={latitude=>edit(i,{latitude})}/>
   </div>
   <Words label="说明" max={160} value={pt.note??''} set={note=>edit(i,{note})}/>
   {n.kind==='PhotoMap'&&<>
    <NumberField label="张数" min={1} value={pt.count??1} set={count=>edit(i,{count:Math.floor(count)})}/>
   </>}
  </section>}
 </div>)}</div>
}
function DataSeries({data,onChange,heat}:{data:(number|null)[];onChange:(v:(number|null)[])=>void;heat:boolean}){
 const [error,warn]=useState(false)
 const [draft,write]=useState<string|null>(null)
 return <>
  <Words label={heat?'每日数据，周一开始':'采样值'} lines={3} value={draft??data.map(v=>v??'-').join(', ')} set={s=>{
    write(s)
    const values=s.trim()?s.trim().split(/[,，\s]+/).filter(Boolean).map(v=>['null','-'].includes(v)?null:Number(v)):[]
    const invalid=values.length>371||values.some(v=>v!=null&&(!Number.isFinite(v)||Math.abs(v)>1e9||heat&&v<0))
    warn(invalid)
    if(!invalid)onChange(values)
  }}/>
  <p className="st-help" role={error?'alert':undefined}>{error?'请检查数据范围，最多 371 个数字。当前保留上次有效数据。':'用逗号分隔，缺失值写 -'}</p>
 </>
}
export function Properties({ed,n}:{ed:Editor;n:Layer}){
 const p=n.props
 const refined=!ed.sketch
 function change(delta:Settings){
  ed.update(n.id,{props:{...p,...delta}},'props'+Object.keys(delta)[0])
 }
 const words=(label:string)=><Words label={label} value={n.text} set={text=>ed.update(n.id,{text},'text')} placeholder="默认文案"/>
 const taskState=<Choice label="状态" items={states} value={p.state??'working'} titles={['思考中','运行中','整理中','等待中','已完成','异常','待机','已断开','不可用']} set={state=>change({state})}/>
 const speed=<Slider label="速度" value={p.speed??1} max={3} step={.05} set={speed=>change({speed})}/>
 const captions=<Words label="选项" value={p.options?.join('，')??''} max={240} placeholder="用逗号分隔" set={v=>{
  const options=v.split(/[,，]/).slice(0,12).map(t=>t.slice(0,40))
  change({options,active:Math.min(p.active??0,options.length-1)})
 }}/>
 const unit=<Words label="单位" value={p.unit??''} max={24} set={unit=>change({unit})}/>
 const active=<Choice label="选中" items={(p.options??[]).map((_,i)=>String(i))} value={String(p.active??0)} titles={p.options} set={active=>change({active:Number(active)})}/>
 const direction=<Choice label="排列方向" items={['auto','row','column'] as const} titles={['自动','横向','竖向']}
  value={p.vertical===undefined?'auto':p.vertical?'column':'row'} set={mode=>{
    const vertical=mode==='auto'?undefined:mode==='column'
    const swap=vertical!==undefined&&vertical!==(n.h>n.w)
    ed.update(n.id,{props:{...p,vertical},...(swap?{w:n.h,h:n.w}:{})})
  }}/>
 let body
 switch(n.kind){
 case 'frame':case 'text':case 'button':return null
 case 'input':body=<>{words('占位提示')}</>;break
 case 'media':body=<>{words('媒体说明')}</>;break
 case 'list':body=<>{captions}</>;break
 case 'MapCard':case 'PhotoMap':body=<>
  {n.kind==='MapCard'?<>
    <Choice label="地图视角" items={['flat','globe'] as const} value={p.projection??'flat'} titles={['平面','地球']} set={projection=>change({projection})}/>
    <Choice label="陆地样式" items={['dots','tiles'] as const} value={p.shape??'dots'} titles={['点阵','方格']} set={shape=>change({shape})}/>
   </>:<Slider label="照片大小" min={24} max={80} value={p.markerSize??48} set={markerSize=>change({markerSize})}/>}
  <Toggle label="显示路线" value={p.connect!==false} set={connect=>change({connect})}/>
  <Toggle label="缩放和平移" value={p.controls!==false} set={controls=>change({controls})}/>
  <Locations n={n} set={points=>change({points})}/>
 </>;break
 case 'PhotoCompare':body=<>
   <Choice label="对比方式" value={p.view??'split'} items={['split','pair'] as const} titles={['分界线','并排']} set={view=>change({view})}/>
   {p.view!=='pair'&&<Slider label="分界位置" value={p.position??50} set={position=>change({position})}/>}
 </>;break
 case 'PhotoStack':body=null;break
 case 'StatusOrb':body=<>{taskState}{refined&&speed}</>;break
 case 'QuantumProgress':body=<>{taskState}
  {words('标题')}
  {refined&&<Choice label="进度效果" items={['quantum','wave','smoke'] as const} value={p.effect??'quantum'} titles={['量子','波浪','烟雾']} set={effect=>change({effect})}/>}
  <Toggle label="未知进度" value={p.progress==null} set={u=>change({progress:u?null:65})}/>
  {p.progress!=null&&<Slider label="进度" value={p.progress} set={progress=>change({progress})}/>}
  {refined&&speed}
 </>;break
 case 'ActivityHeatmap':case 'MetricCard':body=<>
  {words('标题')}{unit}
  {refined&&n.kind==='MetricCard'&&<Toggle label="面积渐变" value={p.filled!==false} set={filled=>change({filled})}/>}
  <DataSeries data={p.values??[]} heat={n.kind==='ActivityHeatmap'} onChange={values=>change({values})}/>
 </>;break
 case 'FloatingDock':body=<>{direction}{captions}{active}
  {refined&&<>
   <Choice label="材质" items={['glass','solid'] as const} value={p.material??'glass'} titles={['玻璃','纯色']} set={material=>change({material})}/>
   <Slider label="放大倍率" value={p.magnify??.35} max={.75} step={.05} set={magnify=>change({magnify})}/>
  </>}
 </>;break
 case 'SegmentedControl':body=<>{direction}{captions}{active}<Toggle label="紧凑" value={!!p.compact} set={compact=>change({compact})}/></>;break
 case 'UsageCapsule':body=<>{words('标签')}{unit}
  <div className="st-pair">
   <NumberField label="用量" value={p.value??0} min={0} max={1e9} set={value=>change({value})}/>
   <NumberField label="上限" value={p.limit??10000} min={1} max={1e9} set={limit=>change({limit})}/>
  </div>
  <Toggle label="隐私模式" value={!!p.privacy} set={privacy=>change({privacy})}/>
 </>;break
 case 'ShortcutBar':body=<>{direction}{captions}</>;break
 case 'StatusBadge':body=<>{words('文案')}<Choice label="状态" value={p.badge??'live'} items={badgeStates} titles={['运行中','同步中','已过期','异常','未连接']} set={badge=>change({badge})}/></>;break
 case 'SeatPicker':body=<>{words('确认按钮文案')}<Choice label="初始座位" value={p.selectedSeat??'15A'} items={['15A','13B','13C','14A','11F','18C'] as const} titles={['15A · 靠窗 ¥60','13B · 中间 免费','13C · 过道 ¥30','14A · 靠窗 ¥60','11F · 靠窗 ¥60','18C · 过道 ¥30']} set={selectedSeat=>change({selectedSeat})}/></>
 }
 return <Fieldset title="组件参数">
  {body}
  {!['StatusOrb','PhotoCompare','FloatingDock'].includes(n.kind)&&<Choice label="尺寸" value={p.size??'md'} items={['sm','md','lg'] as const} titles={['小','中','大']} set={size=>change({size})}/>}
 </Fieldset>
}
