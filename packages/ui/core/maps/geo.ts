import {clamp} from '../surface.js'
export interface MapPoint {
 id:string
 label:string
 longitude:number
 latitude:number
 note?:string
 count?:number
 imageUrl?:string
}
export type Coord={longitude:number;latitude:number}
export type Pixel={x:number;y:number}
export const rad=Math.PI/180
export const wrap=(lon:number)=>((lon+180)%360+360)%360-180

export function cleanPoints(points:readonly MapPoint[]){
 const ids=new Set<string>()
 return points.filter(p=>{
  if(!p||!p.id||ids.has(p.id)||!Number.isFinite(p.longitude)||!Number.isFinite(p.latitude)||Math.abs(p.longitude)>180||Math.abs(p.latitude)>90)return false
  ids.add(p.id)
  return true
 })
}
export function fit(points:readonly Coord[],width:number,height:number,marker=48){
 if(!points.length)return {longitude:0,latitude:12,scale:Math.min(width/360,height/160)}
 const lons=points.map(p=>p.longitude).sort((a,b)=>a-b)
 // Fit the shortest antimeridian-aware interval, including a one-point set.
 let gap=-1,start=0,south=90,north=-90
 for(const [i,lon] of lons.entries()){
  const next=lons[i+1]??lons[0]+360
  if(next-lon>gap){gap=next-lon;start=next}
  north=Math.max(north,points[i].latitude);south=Math.min(south,points[i].latitude)
 }
 const span=360-gap
 const padding=clamp(marker,24,80,48)+20
 const scale=Math.max(.01,Math.min(Math.max(width-padding,1)/Math.max(span,5),Math.max(height-padding,1)/Math.max(north-south,4),48))
 return {longitude:wrap(start+span/2),latitude:(south+north)/2,scale}
}
export function camera(width:number,height:number,center:Coord,globe:boolean,scale:number){
 const s=Math.sin(center.latitude*rad),c=Math.cos(center.latitude*rad)
 const radius=scale/rad
 const project=(lon:number,lat:number):Pixel|null=>{
  const dl=wrap(lon-center.longitude)
  if(!globe)return{x:width/2+scale*dl,y:height/2+scale*(center.latitude-lat)}
  const a=Math.sin(lat*rad),b=Math.cos(lat*rad),cos=b*Math.cos(dl*rad)
  if(s*a+c*cos<0)return null
  return {x:width/2+radius*b*Math.sin(dl*rad),y:height/2-radius*(c*a-s*cos)}
 }
 const pan=(dx:number,dy:number)=>({
  longitude:wrap(center.longitude-dx/scale),
  latitude:clamp(center.latitude+dy/scale,-85,85)
 })
 return {width,height,center,scale,globe,radius,project,pan}
}
export type Camera=ReturnType<typeof camera>
export interface Site extends Pixel {points:MapPoint[]}
export function cluster(points:readonly MapPoint[],view:Camera,gap:number,margin=0){
 const sites:Site[]=[]
 let projected=0
 for(const point of points){
  const pos=view.project(point.longitude,point.latitude)
  if(!pos||pos.x<0||pos.y<0||pos.x>view.width||pos.y>view.height)continue
  projected++
  // Markers have a finite physical size. Merge every touching box, including
  // a collision caused by shifting a previously merged marker.
  const mx=Math.min(view.width/2,margin),my=Math.min(view.height/2,margin)
  const site:Site={x:clamp(pos.x,mx,view.width-mx),y:clamp(pos.y,my,view.height-my),points:[point]}
  for(let i=0;i<sites.length;){
   const neighbor=sites[i]
   if(Math.abs(site.x-neighbor.x)>=gap||Math.abs(site.y-neighbor.y)>=gap){i++;continue}
   const weight=neighbor.points.length/(neighbor.points.length+site.points.length)
   site.x+=(neighbor.x-site.x)*weight
   site.y+=(neighbor.y-site.y)*weight
   // Keep the larger array. Repeatedly copying a dense cluster is quadratic.
   if(neighbor.points.length>site.points.length)[site.points,neighbor.points]=[neighbor.points,site.points]
   for(const p of neighbor.points)site.points.push(p)
   sites.splice(i,1);i=0
  }
  sites.push(site)
 }
 return {sites,projected}
}
