import {createMapCard,createSegmentedControl,type MapPoint} from '@long/ui'
import {version} from '@long/ui/package.json'
import '@long/ui/styles.css'
import './style.css'

const points:MapPoint[]=[
 {id:'shanghai',label:'上海',longitude:121.47,latitude:31.23},
 {id:'paris',label:'巴黎',longitude:2.35,latitude:48.85},
 {id:'new-york',label:'纽约',longitude:-74,latitude:40.71}
]

const locationLabel=document.querySelector<HTMLElement>('#location')!
function describe(point:MapPoint){
 locationLabel.textContent=point.label+' · 第 '+(points.indexOf(point)+1)+' 站'
}
const map=createMapCard({points,onSelect:describe,mode:'dark',height:360})
const selector=createSegmentedControl({
 label:'地图视角',
 size:'sm',
 value:'flat',
 options:[{value:'flat',label:'平面'},{value:'globe',label:'地球'}],
 onChange:value=>map.update({projection:value==='globe'?'globe':'flat'})
})

describe(points[0])
document.querySelector('#map')!.append(map)
document.querySelector('#switch')!.append(selector)
document.querySelector('#version')!.textContent='@long/ui · v'+version
