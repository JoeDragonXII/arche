/** Compile Natural Earth coastlines into a small, local SVG path. 
 * Only the generated string is required in a browser. No political borders. */
import fs from 'node:fs'
import {geoEquirectangular,geoPath} from 'd3-geo'
import {feature} from 'topojson-client'
import type {Topology,GeometryCollection} from 'topojson-specification'
const atlas=JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json','utf8')) as Topology<{land:GeometryCollection}>
type Point=[number,number]
const geometry=feature(atlas,atlas.objects.land)
const scale=12
// Douglas-Peucker tolerance and quantization are in path units, not screen px.
function simplify(points:Point[],start:number,end:number,output:Point[]):void {
 const [x,y]=points[start],dx=points[end][0]-x,dy=points[end][1]-y
 let best=.86,index
 for(let i=start+1;i<end;i++){
  const a=points[i][0]-x,b=points[i][1]-y
  const t=Math.min(1,Math.max(0,(a*dx+b*dy)/(dx*dx+dy*dy||1)))
  const d=(a-t*dx)**2+(b-t*dy)**2
  if(d>best){best=d;index=i}
 }
 if(index===undefined){output.push(points[start]);return}
 simplify(points,start,index,output)
 simplify(points,index,end,output)
}
let line:Point[]=[],coast=''
const ctx={beginPath(){line=[]},
 moveTo(x:number,y:number){line=[[Math.round(x),Math.round(y)]]},
 lineTo(x:number,y:number){line.push([Math.round(x),Math.round(y)])},
 arc(){throw Error("Unexpected point geometry")},
 closePath(){
  line.push(line[0])
  const pts:Point[]=[]
  simplify(line,0,line.length-1,pts)
  if(pts.length<3)return
  coast+='M'+pts[0].join(',')+'l'
  for(let i=1;i<pts.length;i++){
   if(i>1)coast+=' '
   coast+=(pts[i][0]-pts[i-1][0])+','+(pts[i][1]-pts[i-1][1])
  }
  coast+='z'
 }
}
const projection=geoEquirectangular().scale(scale*180/Math.PI).translate([180*scale,90*scale]).precision(.4)
geoPath(projection,ctx)(geometry)
if(!coast.startsWith('M')||coast.length<30000||/NaN/.test(coast))throw Error('陆地数据生成失败')
fs.writeFileSync('packages/ui/core/maps/coast.ts',
 '// Generated with scripts/atlas.ts. Natural Earth via world-atlas 2.0.2. See NOTICES.md.\nexport const units='+scale+'\nexport const coast:string='+JSON.stringify(coast)+'\n')
console.log('Coastline',coast.length,'bytes')
