import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import {serve,urlFor} from '../examples/vanilla/server.ts'

const server=process.argv.includes('--offline')?null:serve('apps/gallery/dist',0)
if(server)await once(server,'listening')
const browser=await chromium.launch()
const page=await browser.newPage({offline:!server,viewport:{width:1280,height:860},reducedMotion:'reduce'})
page.setDefaultTimeout(4000)
const click=name=>page.getByRole('button',{name,exact:true}).click()
const out='output/playwright/'
fs.mkdirSync(out,{recursive:true})
async function download(action){
 await click('导出')
 await click('更多')
 const [file]=await Promise.all([page.waitForEvent('download'),click(action)])
 await page.locator('.st-dialog').getByLabel('关闭',{exact:true}).click()
 return file.path()
}
async function check(root){
 for(const [id,mode,opacity] of [['legacy','dark','0.78'],['off','dark','0'],['full','light','1']]){
  const beam=root.locator('[data-layer="'+id+'"] .lui-beam').first()
  await beam.waitFor()
  assert.equal(await beam.getAttribute('data-mode'),mode,id+' mode')
  assert.equal(await beam.evaluate(el=>el.style.getPropertyValue('--lui-beam-alpha')),opacity,id+' intensity')
 }
}
try{
 await page.goto(server?urlFor(server)+'/#studio':pathToFileURL('output/Arche.html').href)
 await click('新建空白画板')
 await page.locator('.st-basic-item[data-item=frame]').click()
 const raw=JSON.parse(fs.readFileSync(await download('下载设计文件'),'utf8'))
 const doc=raw.schema===2?raw.pages[0].board:raw
 const base=doc.layers[0]
 const beam={enabled:true,radius:180,color:'#6655ee'}
 doc.background='#ffffff'
 doc.layers=[
  {...base,id:'outer',x:70,y:72,w:600,h:500,fill:'#151625'},
  {...base,id:'legacy',parent:'outer',x:32,y:32,w:240,h:170,fill:'transparent',effects:{BeamCard:beam}},
  {...base,id:'off',parent:'outer',x:300,y:32,w:240,h:170,fill:'#121425',effects:{BeamCard:{...beam,intensity:0}}},
  {...base,id:'full',x:740,y:72,w:400,h:350,fill:'#ffffff',effects:{BeamCard:{...beam,intensity:1}}}
 ]
 await click('设计文件')
 await page.locator('.st-start input[type=file]').setInputFiles({name:'motion.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))})
 await page.locator('.st-dialog').waitFor({state:'hidden'})
 if(await page.getByRole('button',{name:'精修',exact:true}).getAttribute('aria-pressed')!=='true')await click('精修')
 await check(page.locator('.st-paper'))
 await click('动效')
 await page.screenshot({path:out+'motion-1280.png'})
 const file=await download('下载动态 HTML')
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844})
  await click('属性与标注')
  await click('动效')
  await page.locator('.st-effects-catalog [data-item=BeamCard]').waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:out+'motion-'+width+'.png'})
  await click('收起属性栏')
 }
 const preview=await browser.newPage({offline:true})
 fs.copyFileSync(file,out+'motion.html')
 preview.setDefaultTimeout(4000)
 await preview.goto(pathToFileURL(out+'motion.html').href)
 await check(preview.locator('.lv-viewer'))
 console.log('PASS legacy beam, nested theme, zero/full intensity and offline HTML')
}finally{await browser.close();server?.close()}
