import type {Base} from './index.js'
import {action,clamp,node,decorativeCanvas,type Surface,textColor} from './surface.js'
import {painter} from './paint.js'
import {bindFeedback,rollNumber} from './feedback.js'

export type MetricCardProps=Base & {
 label:string
 values:readonly (number|null)[]
 labels?:readonly string[]
 unit?:string
 accent?:string
 filled?:boolean
 onSelect?:(index:number,value:number|null)=>void
}
const fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2})
function valid(value:number|null|undefined):value is number{return typeof value==='number'&&Number.isFinite(value)}
function dataColor(host:HTMLElement,color?:string){
 host.style.setProperty('--lui-series',textColor(color,'var(--lui-accent)'))
}
/** An interrupted time series has a real gap. Never interpolate a missing sample. */
export const metricCard:Surface<MetricCardProps>={
 name:'metric',
 mount(layer,initial){
  let props=initial,hover=-1,lo=0,hi=1
  const host=layer.parentElement!,header=node('div','lui-data-title'),label=node('span',''),date=node('span','')
  header.append(label,date)
  const row=node('div','lui-metric-read'),current=node('strong',''),unit=node('span',''),trend=node('small','')
  row.append(current,unit,trend)
  const plot=node('div','lui-metric-chart'),canvas=decorativeCanvas(),empty=node('span','','暂无数据')
  plot.append(canvas,empty);layer.append(header,row,plot)
  plot.setAttribute('role','slider')
  plot.setAttribute('aria-valuemin','0')
  const idx=()=>hover>=0?hover:props.values.length-1
  function info(){
    const i=idx(),n=props.values[i],first=props.values[0]
    const text=valid(n)?fmt.format(n):'—'
    rollNumber(current,current.textContent,text)
    unit.textContent=valid(n)?props.unit??'':''
    date.textContent=props.labels?.[i]??(i>=0?(i+1)+' / '+props.values.length:'')
    const change=valid(n)&&valid(first)&&first!==0&&i>0?(n-first)/Math.abs(first)*100:null
    trend.hidden=change===null||!Number.isFinite(change)
    if(!trend.hidden&&change!==null){
     trend.dataset.up=String(change>=0)
     rollNumber(trend,trend.textContent,(change>0?'+':'')+fmt.format(change)+'%')
     trend.title='相对首个数据点'
    }else trend.textContent=''
    plot.setAttribute('aria-valuenow',String(Math.max(i,0)))
    plot.setAttribute('aria-valuetext',date.textContent+' · '+text+unit.textContent)
  }
  const drawing=painter(canvas,({ctx,width:w,height:h})=>{
    const css=getComputedStyle(host)
    const color=css.getPropertyValue('--lui-series').trim()||'#6554ca'
    const n=props.values.length
    const x=(i:number)=>n===1?w/2:5+i*(w-10)/(n-1)
    const y=(value:number)=>h-6-(value-lo)/(hi-lo)*(h-13)
    ctx.strokeStyle=css.getPropertyValue('--lui-line');ctx.lineWidth=1
    ctx.setLineDash([3,4]);ctx.beginPath()
    for(const f of [.12,.5,.88]){ctx.moveTo(0,h*f);ctx.lineTo(w,h*f)}
    ctx.stroke();ctx.setLineDash([])
    const fill=ctx.createLinearGradient(0,0,0,h)
    fill.addColorStop(0,'color-mix(in srgb,'+color+' 34%,transparent)');fill.addColorStop(1,'transparent')
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round'
    for(let i=0;i<n;){
      const first=i
      ctx.beginPath()
      while(i<n&&valid(props.values[i])){
       const v=props.values[i]!
       if(first===i)ctx.moveTo(x(i),y(v));else ctx.lineTo(x(i),y(v))
       i++
      }
      if(i-first>1){
        ctx.stroke()
        if(props.filled!==false){
         ctx.lineTo(x(i-1),h);ctx.lineTo(x(first),h);ctx.closePath()
         ctx.fillStyle=fill;ctx.fill()
        }
      }else if(i>first){
        ctx.beginPath();ctx.arc(x(first),y(props.values[first]!),2,0,2*Math.PI);ctx.fillStyle=color;ctx.fill()
      }
      i++
    }
    const i=idx()
    if(hover>=0){
      ctx.lineWidth=1;ctx.setLineDash([2,4]);ctx.beginPath();ctx.moveTo(x(i),0);ctx.lineTo(x(i),h);ctx.stroke();ctx.setLineDash([])
    }
    const v=props.values[i]
    if(valid(v)){
     ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(i),y(v),4,0,2*Math.PI)
     ctx.fill();ctx.strokeStyle=css.getPropertyValue('--lui-bg');ctx.lineWidth=1.5;ctx.stroke()
    }
  })
  function highlight(i:number){
    if(i===hover)return
    hover=i;info();drawing.invalidate()
    if(i>=0)props.onSelect?.(i,valid(props.values[i])?props.values[i]:null)
  }
  function move(e:PointerEvent){
   if(!props.values.length)return
   const {width,left}=plot.getBoundingClientRect()
   highlight(Math.round(clamp(((e.clientX-left)*plot.offsetWidth/(width||1)-5)/Math.max(1,plot.offsetWidth-10),0,1)*(props.values.length-1)))
  }
  plot.onpointerdown=move;plot.onpointermove=move
  plot.onpointerleave=e=>{if(e.pointerType!=='touch')highlight(-1)}
  plot.onblur=()=>highlight(-1)
  plot.onkeydown=e=>{
    const n=props.values.length
    if(!n)return
    const steps:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,Home:-n,End:n}
    if(!Object.hasOwn(steps,e.key))return
    e.preventDefault();highlight(clamp(idx()+steps[e.key],0,n-1))
  }
  function update(p:MetricCardProps){
    props=p
    if(hover>=p.values.length)hover=-1
    label.textContent=p.label
    plot.setAttribute('aria-label',p.label+'，使用方向键查看采样值')
    plot.setAttribute('aria-valuemax',String(Math.max(0,p.values.length-1)))
    plot.setAttribute('aria-disabled',String(!p.values.length))
    plot.tabIndex=p.values.length?0:-1
    lo=Infinity;hi=-Infinity
    for(const n of p.values)if(valid(n)){lo=Math.min(lo,n);hi=Math.max(hi,n)}
    empty.hidden=Number.isFinite(lo)
    if(!empty.hidden){lo=0;hi=1}
    else if(hi===lo){lo-=1;hi+=1}
    dataColor(host,p.accent);info();drawing.invalidate()
  }
  update(initial)
  return {update,destroy:drawing.destroy}
 }
}

export type ActivityDay={date:string;value:number|null}
export type ActivityHeatmapProps=Base & {
 days:readonly ActivityDay[]
 label?:string
 selectedDate?:string
 weeks?:number
 unit?:string
 accent?:string
 onSelect?:(day:ActivityDay)=>void
}
const DAY=86400000
function key(t:number){return new Date(t).toISOString().slice(0,10)}
function stamp(date:string){
 if(!/^\d{4}-\d\d-\d\d$/.test(date))return NaN
 const value=Date.parse(date+'T00:00:00Z')
 return Number.isFinite(value)&&key(value)===date?value:NaN
}
export function calendar(input:readonly ActivityDay[],weeks=16){
 const data=new Map<number,number|null>()
 let end=-Infinity,start=Infinity
 for(const d of input){
  const time=stamp(d.date)
  if(!Number.isFinite(time))continue
  end=Math.max(time,end);start=Math.min(time,start)
  data.set(time,valid(d.value)&&d.value>=0?d.value:null)
 }
 if(!Number.isFinite(end))return {offset:0,days:[],max:0}
 const day=(new Date(end).getUTCDay()+6)%7
 const columns=Math.floor(clamp(weeks,1,53,16))
 start=Math.max(start,end-((columns-1)*7+day)*DAY)
 const days:ActivityDay[]=[]
 let max=0
 for(let t=start;t<=end;t+=DAY){
  const value=data.get(t)??null
  max=Math.max(max,value??0)
  days.push({date:key(t),value})
 }
 return {days,offset:(new Date(start).getUTCDay()+6)%7,max}
}
export const activityHeatmap:Surface<ActivityHeatmapProps>={
 name:'heatmap',
 mount(layer,initial){
  let props=initial,days:ActivityDay[]=[],cells:HTMLButtonElement[]=[],chosen='',current=-1,lastKey=''
  const head=node('div','lui-data-title'),label=node('strong',''),tip=node('span','')
  const region=node('div','lui-heat-window'),grid=node('div','lui-heat-grid')
  const meta=node('div','lui-heat-key'),legend=node('div','')
  const summary=node('span','')
  grid.setAttribute('role','group')
  head.append(label,tip);region.append(grid);meta.append(summary,legend);layer.append(head,region,meta)
  legend.setAttribute('aria-hidden','true');legend.append('少')
  for(let i=0;i<5;i++){const dot=node('i','');dot.dataset.level=String(i);legend.append(dot)}
  legend.append('多')
  const describe=(d:ActivityDay)=>d.date+' · '+(d.value===null?'未记录':fmt.format(d.value)+(props.unit??''))
  function show(i:number){tip.textContent=days[i]?describe(days[i]):''}
  function mark(){
   current=days.findIndex(d=>d.date===chosen)
   if(current<0)current=days.length-1
   cells.forEach((b,j)=>{b.setAttribute('aria-pressed',String(j===current));b.tabIndex=j===current?0:-1})
   show(current)
  }
  function select(i:number){
   if(!props.selectedDate)chosen=days[i].date
   mark();props.onSelect?.(days[i])
  }
  grid.onpointerleave=()=>{if(!grid.contains(document.activeElement))show(current)}
  grid.addEventListener("focusout",e=>{if(!grid.contains(e.relatedTarget as Node|null)){show(current);cells.forEach((b,i)=>b.tabIndex=i===current?0:-1)}})
  grid.onkeydown=e=>{
   const steps:Record<string,number>={ArrowLeft:-7,ArrowRight:7,ArrowDown:1,ArrowUp:-1,Home:-400,End:400}
   const i=cells.indexOf(e.target as HTMLButtonElement)
   if(i<0||!Object.hasOwn(steps,e.key))return
   e.preventDefault()
   const j=clamp(i+steps[e.key],0,cells.length-1)
   cells[i].tabIndex=-1;cells[j].tabIndex=0;cells[j].focus()
  }
  function update(p:ActivityHeatmapProps){
   props=p
   label.textContent=p.label??'活跃记录'
   grid.setAttribute('aria-label',label.textContent+'，使用方向键浏览，回车选择')
   dataColor(layer.parentElement!,p.accent)
   const range=calendar(p.days,p.weeks)
   days=range.days
   const records=days.filter(d=>d.value!==null)
   summary.textContent=days.length?records.filter(d=>d.value!>0).length+' 个活跃日'+(records.length<days.length?' · 虚线为缺失':''):'暂无记录'
   const nextKey=days[0]?.date+'/'+days.length
   const rebuild=nextKey!==lastKey
   if(rebuild){
    lastKey=nextKey
    grid.style.setProperty('--lui-weeks',String(Math.max(1,Math.ceil((range.offset+days.length)/7))))
    cells=days.map((_,i)=>{
     const b=action('','lui-heat-day',()=>select(i))
     b.onfocus=b.onpointerenter=()=>show(i)
     b.style.gridRow=String((range.offset+i)%7+1);b.style.gridColumn=String(Math.floor((range.offset+i)/7)+1)
     return b
    })
    grid.replaceChildren(...cells)
   }
   cells.forEach((b,i)=>{
    const d=days[i]
    b.dataset.day=d.date;b.dataset.luiHint=describe(d);b.setAttribute('aria-label',b.dataset.luiHint)
    b.dataset.level=d.value===null?'missing':d.value===0?'0':String(Math.ceil(4*Math.sqrt(d.value/range.max)))
   })
   chosen=p.selectedDate??chosen
   mark()
   if(rebuild)region.scrollLeft=region.scrollWidth
  }
  update(initial)
  return {update,destroy:bindFeedback(grid)}
 }
}
