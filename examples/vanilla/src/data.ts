import type {MapPoint} from '@long/ui'

export const options=[
 {label:'主页',value:'home'},
 {label:'收藏',value:'saved'},
 {label:'归档',value:'archive',disabled:true}
]
export const actions=[{id:'home',label:'主页',key:'H'},{id:'saved',label:'收藏',key:'S'}]
export const days=Array.from({length:105},(_,i)=>({
 date:new Date(Date.UTC(2026,7,31+i)).toISOString().slice(0,10),value:i%13===3?null:(i*7)%11
}))
// A few local illustrations keep both sample apps usable offline.
function landscape(sky:string,sun:string,hill:string){
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 300"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset="1" stop-color="#fff0d0"/></linearGradient></defs><rect width="480" height="300" fill="url(#s)"/><circle cx="335" cy="102" r="38" fill="'+sun+'"/><g fill="'+hill+'"><path opacity=".36" d="M0 121 115 169 232 124 303 147 425 80 480 98V300H0Z"/><path opacity=".67" d="M0 220 121 152 247 199 332 175 480 125V300H0Z"/><path d="M0 198Q110 175 240 241Q305 264 480 180V300H0Z"/></g></svg>'
 )
}
export const covers=[
 {title:'晚霞',note:'广州',src:landscape('#da93ad','#fff2be','#673969')},
 {title:'远山',note:'杭州',src:landscape('#6498e4','#e8f9ff','#334877')},
 {title:'晨光',note:'上海',src:landscape('#5cbaaf','#fff6ce','#175867')}
]
export const points:MapPoint[]=[
 {id:'gz',label:'广州',latitude:23.13,longitude:113.26,count:9,imageUrl:covers[0].src},
 {id:'hz',label:'杭州',latitude:30.27,longitude:120.15,count:4,imageUrl:covers[1].src},
 {id:'sh',label:'上海',latitude:31.23,longitude:121.47,count:8,imageUrl:covers[2].src}
]
export const route:MapPoint[]=[{id:'ldn',label:'伦敦',longitude:-.12,latitude:51.51},points[2],{id:'syd',label:'悉尼',longitude:151.21,latitude:-33.87}]
export const metric={label:'归档照片',unit:'张',values:[22,27,24,39,null,32,44,39,48,57,56]}
