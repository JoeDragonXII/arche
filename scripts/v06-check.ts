import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {strFromU8,unzipSync} from 'fflate'
import {serve,urlFor} from '../examples/vanilla/server.ts'

const server=serve('apps/gallery/dist',0)
await once(server,'listening')
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:1280,height:860}})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(8000)

const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()

try{
 await page.goto(urlFor(server)+'/#studio')

 // 1. V0.6.3 / V0.7 templates available in both sidebar and page '+' menu
 for(const label of ['列表工作台','详情分栏','分步表单']){
  await page.locator('.st-materials').getByText(label,{exact:true}).waitFor()
 }
 await click('新建空白画板')
 await click('添加页面')
 await page.locator('.ap-menu').getByText('列表工作台',{exact:true}).click()
 await page.locator('.ls-page').waitFor()

 // 2. V0.7 layer filter for 标注 / 必留
 await click('图层')
 await page.locator('.st-layer-filter').getByRole('button',{name:/^必留 /}).click()
 assert((await page.locator('.st-tree-row').count())>0,'expected required layers in filter')
 await page.locator('.st-layer-filter').getByRole('button',{name:/^标注 /}).click()
 assert((await page.locator('.st-tree-row').count())>0,'expected annotated layers in filter')
 await page.locator('.st-layer-filter').getByRole('button',{name:'全部',exact:true}).click()

 // 3. V0.7 fit-to-board after shrinking desktop board to mobile
 await page.getByRole('button',{name:'手机尺寸',exact:true}).click()
 await click('适配到当前画板')
 const fitted=await page.evaluate(()=>{
  const p=document.querySelector('.ls-page')!.getBoundingClientRect()
  const layers=Array.from(document.querySelectorAll('.ls-page>.ls-layer'))
  return layers.every(el=>{
   const b=el.getBoundingClientRect()
   return b.left>=p.left-2&&b.top>=p.top-2&&b.right<=p.right+2&&b.bottom<=p.bottom+2
  })
 })
 assert(fitted,'all root layers should fit inside mobile board after fit-to-board')

 // 4. V0.6.1 note marks toggle + V0.5 export hints + actionable jump
 await click('标注序号')
 assert((await page.locator('.ls-note-mark').count())>0,'expected canvas note marks')
 await click('导出')
 await page.locator('.st-handoff-hints').waitFor()
 await click('去填写')
 await page.locator('.st-project-meta').waitFor()
 await click('关闭')

 // 5. V0.6.2 global flow + arrowheads + isolated page + Link.note export round-trip
 await click('设计文件')
 await click('流程示例')
 await click('添加页面')
 await click('空白页')
 await page.getByLabel('打开页面 首页').click()
 await click('流程')
 const noteText='未登录跳转登录态'
 await page.locator('.af-row button').first().click()
 await page.getByLabel('交互说明',{exact:true}).fill(noteText)
 await click('全局')
 assert.equal(await page.locator('.af-page-card[data-lonely=true]').count(),1,'expected 1 isolated page')
 assert((await page.locator('.af-global-wire marker').count())===2,'expected directional SVG arrow markers')
 await page.screenshot({path:'output/playwright/v07-flow-global.png'})
 await click('退出流程')

 // Verify exported ZIP carries Link.note in both TASK.md and interactions.json
 await click('导出')
 await page.getByLabel('交付对象',{exact:true}).selectOption('Gemini')
 const [dl]=await Promise.all([page.waitForEvent('download',{timeout:20000}),click('下载 AI 任务包')])
 const files=unzipSync(fs.readFileSync(await dl.path()))
 const task=strFromU8(files['TASK.md'])
 assert(task.includes(noteText),'TASK.md should include Link.note')
 assert(task.includes('核对桌面与窄屏排版'),'TASK.md should include Gemini scenario checklist')
 assert(strFromU8(files['interactions.json']).includes(noteText),'interactions.json should include Link.note')

 assert.deepEqual(errors,[],'unexpected page errors')
 console.log('PASS V0.5/V0.6/V0.7 templates, layer filters, fit-to-board, note marks, export hints, global flow arrows and Link.note ZIP round-trip')
}finally{
 await browser.close()
 server.close()
}
