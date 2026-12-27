import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {serve,urlFor} from '../examples/vanilla/server.ts'
type Layer={id:string;parent:string|null;kind:string;name:string;x:number;y:number;w:number;h:number;clip:boolean}
type Board={schema:1;layers:Layer[]}
type DesignDocument={schema:2;pages:{id:string;board:Board}[];activePageId:string}

const server=process.argv.includes('--offline')?null:serve('apps/gallery/dist',0)
if(server)await once(server,'listening')
const browser=await chromium.launch()
const page=await browser.newPage({offline:!server,viewport:{width:1360,height:880}})
page.setDefaultTimeout(4000)
const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
const open=(name:string)=>page.getByLabel('打开页面 '+name,{exact:true})
async function snapshot():Promise<Board>{
 await click('导出')
 if(await page.locator('.st-bundle [aria-expanded=false]').count())await page.locator('.st-bundle [aria-expanded=false]').click()
 const [d]=await Promise.all([page.waitForEvent('download'),click('下载设计文件')])
 await click('关闭')
 const data:Board|DesignDocument=JSON.parse(fs.readFileSync(await d.path(),'utf8'))
 return data.schema===1?data:data.pages.find(p=>p.id===data.activePageId)!.board
}
function checkBoxes(nodes:Layer[],w:number,h:number){
 for(const [i,a] of nodes.entries()){
  assert(a.x>=0&&a.y>=0&&a.x+a.w<=w+.1&&a.y+a.h<=h+.1,a.name+' overflow')
  for(const b of nodes.slice(i+1))assert(a.x+a.w<=b.x+.1||b.x+b.w<=a.x+.1||a.y+a.h<=b.y+.1||b.y+b.h<=a.y+.1,a.name+' overlaps '+b.name)
 }
}
try{
 await page.goto(server?urlFor(server)+'/#studio':pathToFileURL('output/Arche.html').href)
 // Verify Ctrl+K focuses Studio asset search (not intercepted by Gallery)
 await page.locator('.st-bed').click({position:{x:24,y:24}})
 await page.keyboard.press('Control+k')
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='搜索素材')
 await page.keyboard.press('Escape')
 // A center click alone misses partial occlusion at the left edge of Settings.
 await page.locator('.st-bed').click({position:{x:24,y:24}})
 await page.keyboard.press('Control+a')
 await page.locator('.st-selection').waitFor({state:'visible'})
 const widths=[1051,1180,1181,1279,1280,1281,1359,1360,1361,1362,1366,1376,1383,1384,1399,1400,1401,1440,1536,1920]
 for(const width of widths){
  await page.setViewportSize({width,height:900})
  const hit=await page.locator('.st-actions [aria-label="设置"]').evaluate(button=>{
   const selection=document.querySelector('.st-selection')!.getBoundingClientRect()
   const actions=document.querySelector('.st-actions')!.getBoundingClientRect()
   const rect=button.getBoundingClientRect(),y=rect.y+rect.height/2
   const misses=[]
   for(let dx=0;dx<rect.width;dx++){
    if(!button.contains(document.elementFromPoint(rect.x+dx,y)))misses.push(dx)
   }
   return {clear:selection.bottom<=actions.top||selection.top>=actions.bottom||selection.right<=actions.left,
    misses,x:rect.x,y,center:rect.x+rect.width/2}
  })
  assert(hit.clear,`${width}px toolbar overlaps actions`)
  assert.deepEqual(hit.misses,[],`${width}px Settings hit area`)
  for(const x of [hit.x+1,hit.x+9,hit.center]){
   await page.mouse.click(x,hit.y)
   const settings=page.locator('.st-settings-dialog[open]')
   await settings.waitFor()
   await page.keyboard.press('Escape')
   await settings.waitFor({state:'detached'})
  }
  await page.locator('.st-selection [aria-label="左对齐"]').click()
  if(width===1361||width===1401)await page.screenshot({path:'output/playwright/header-'+width+'.png',clip:{x:0,y:0,width,height:120}})
 }
 console.log('PASS multi-select and Settings full midline, edge and center clicks',widths)
 await page.setViewportSize({width:1360,height:880})
 await click('新建空白画板')
 const add=()=>page.locator('.st-basic-item[data-item=button]').click()
 await add()
 const board=await snapshot()
 for(const width of [1360,390]){
  await page.setViewportSize({width,height:880})
  if(width===390)await page.keyboard.press('Control+a')
  await click('导出')
  await click('去填写')
  await page.waitForFunction(()=>document.activeElement instanceof HTMLTextAreaElement)
  assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),width===390?'设计意图':'页面给 AI 的说明')
 }
 await page.setViewportSize({width:1360,height:880})
 const n=board.layers[0]
 board.layers=[{...n,kind:'frame',id:'box',x:40,y:40,w:300,h:200,clip:true},{...n,parent:'box',id:'btn',x:40,y:40}]
 await click('设计文件')
 await page.locator('.st-start input[type=file]').setInputFiles({name:'clip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(board))})
 async function center(label:string){
  const frame=(await page.locator('.st-paper [data-layer=box]').boundingBox())!
  const b=(await page.locator('.st-paper [data-layer=btn]').boundingBox())!
  if((await page.locator('.st-proxy').getAttribute('data-selection').catch(()=>null))!=='btn'){
   await page.mouse.click(frame.x+8,frame.y+8)
   await page.mouse.click(b.x+10,b.y+10)
  }
  await page.mouse.click(b.x+10,b.y+10,{button:'right'})
  await page.getByText(label,{exact:true}).click()
  return (await snapshot()).layers.find(l=>l.id==='btn')!
 }
 const child=await center('居中到父容器')
 assert.deepEqual([child.parent,child.x,child.y],['box',68,72])
 await click('撤销')
 const root=await center('移至画板中心')
 assert.deepEqual([root.parent,root.x,root.y],[null,638,422])
 await click('撤销')
 await click('设计文件')
 await click('流程示例')
 for(const name of ['管理后台','首页']){
  await open(name).click({button:'right'})
  await click('复制为手机版')
  const mobile=await snapshot()
  const roots=mobile.layers.filter(l=>!l.parent)
  checkBoxes(roots,390,844)
  if(name==='首页'){
   const cards=roots.filter(n=>n.name==='信息卡片')
   assert.equal(cards.length,3)
   assert(cards.every(n=>n.w>=300))
   for(const card of cards)checkBoxes(mobile.layers.filter(n=>n.parent===card.id),card.w,card.h)
  }
  const stats=roots.find(l=>l.name==='统计模块')
  if(name==='管理后台'){
   assert(stats)
   const header=roots.find(l=>l.name==='页面顶栏')!
   assert(header.h>=44)
   checkBoxes(mobile.layers.filter(l=>l.parent===header.id),header.w,header.h)
   const cards=mobile.layers.filter(l=>l.parent===stats.id)
   assert.equal(cards.length,3)
   checkBoxes(cards,stats.w,stats.h)
   assert.equal(new Set(cards.map(c=>c.x)).size,1)
  }
  await page.locator('.st-paper .ls-page').screenshot({path:'output/playwright/mobile-'+name+'.png'})
 }
 await open('首页').click()
 await page.keyboard.press('Control+a')
 await page.keyboard.press('Control+c')
 await click('添加页面')
 await click('空白页')
 for(let i=0;i<3;i++)await page.keyboard.press('Control+v')
 const copies=(await snapshot()).layers.filter(l=>l.name==='顶部导航')
 assert.deepEqual(copies.map(l=>[l.x,l.y]),[[48,28],[72,52],[96,76]])
 console.log('PASS page brief focus, clipped centering, mobile fit and repeated paste')
}finally{
 await browser.close()
 server?.close()
}
