import assert from 'node:assert/strict'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {strFromU8,unzipSync} from 'fflate'
import {serve,urlFor} from '../examples/vanilla/server.ts'

const offline=process.argv.includes('--offline')
const server=offline?null:serve('apps/gallery/dist',0)
if(server)await once(server,'listening')
const browser=await chromium.launch()
const page=await browser.newPage({offline,viewport:{width:1280,height:860}})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(8000)

const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()

try{
 await page.goto(server?urlFor(server)+'/#studio':pathToFileURL('output/Arche.html').href)

 // 1. New templates available in both sidebar and page '+' menu
 for(const label of ['列表工作台','详情分栏','分步表单']){
  await page.locator('.st-materials').getByText(label,{exact:true}).waitFor()
 }
 await click('新建空白画板')
 await click('添加页面')
 await page.locator('.ap-menu').getByText('列表工作台',{exact:true}).click()
 await page.locator('.ls-page').waitFor()

 // 2. Layer filter for 标注 / 必留
 await click('图层')
 await page.locator('.st-layer-filter').getByRole('button',{name:/^必留 /}).click()
 assert((await page.locator('.st-tree-row').count())>0,'expected required layers in filter')
 await page.locator('.st-layer-filter').getByRole('button',{name:/^标注 /}).click()
 assert((await page.locator('.st-tree-row').count())>0,'expected annotated layers in filter')
 await page.locator('.st-layer-filter').getByRole('button',{name:'全部',exact:true}).click()

 // 3. Fit-to-board after shrinking desktop board to mobile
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

 // 4. Note marks toggle + export hints + actionable jump
 await click('标注序号')
 assert((await page.locator('.ls-note-mark').count())>0,'expected canvas note marks')
 await click('导出')
 await page.locator('.st-handoff-hints').waitFor()
 await click('去填写')
 await page.locator('.st-project-meta').waitFor()
 await click('关闭')

 // 5. Global flow + arrowheads + isolated page + Link.note export round-trip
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
 // v0.0.9: Hovering a page card focuses its edges and dims unrelated paths
 await page.locator('.af-page-card').first().hover()
 assert((await page.locator('.af-global-wire path[data-hot=true]').count())>0,'expected highlighted paths on hover')
 assert((await page.locator('.af-global-wire path[data-dim=true]').count())>0,'expected dimmed unrelated paths on hover')
 await page.screenshot({path:'output/playwright/handoff-flow-global.png'})
 for(const width of [320,390]){
  await page.setViewportSize({width,height:820})
  await page.screenshot({path:'output/playwright/global-'+width+'.png'})
  assert(await page.locator('.af-dialog').evaluate(n=>n.scrollWidth<=n.clientWidth),'flow overflow '+width)
 }
 await page.setViewportSize({width:1280,height:860})
 await click('退出流程')

 // v0.0.9: Duplicate desktop page as mobile (390x844) + check page count in local drafts
 await page.getByLabel('打开页面 管理后台').click({button:'right'})
 await page.locator('.ap-menu').getByText('复制为手机版',{exact:true}).click()
 await page.getByLabel('打开页面 管理后台（手机）').waitFor()
 await page.locator('.st-save[data-state=已保存]').waitFor()
 await click('设计文件')
 await page.locator('.st-recent-row').first().waitFor()
 assert((await page.locator('.st-recent').innerText()).includes('7 页'),'expected page count in local drafts')
 await click('关闭')

 // v0.0.9: Click blank area in preview pulses clickable hotspots
 await page.getByLabel('打开页面 首页').click()
 await click('预览')
 await page.locator('.lv-paper').click({position:{x:10,y:10}})
 await page.locator('.lv-viewer [data-hint=true]').waitFor()
 await click('退出预览')

 // Verify exported ZIP carries Link.note + shared regions hint in TASK.md and interactions.json
 await click('导出')
 await page.getByLabel('交付对象',{exact:true}).selectOption('Gemini')
 const [dl]=await Promise.all([page.waitForEvent('download',{timeout:20000}),click('下载 AI 任务包')])
 const files=unzipSync(fs.readFileSync(await dl.path()))
 const task=strFromU8(files['TASK.md'])
 assert(task.includes(noteText),'TASK.md should include Link.note')
 assert(task.includes('共用布局提示')&&task.includes('侧边导航'),'TASK.md should include shared regions hint')
 assert(task.includes('核对桌面与窄屏排版'),'TASK.md should include Gemini scenario checklist')
 assert(strFromU8(files['interactions.json']).includes(noteText),'interactions.json should include Link.note')

 const preview='output/playwright/handoff-preview.html'
 fs.writeFileSync(preview,files['preview.html'])
 const viewer=await browser.newPage({offline:true,viewport:{width:390,height:844}})
 viewer.on('pageerror',e=>errors.push(e.message))
 viewer.setDefaultTimeout(5000)
 await viewer.goto(pathToFileURL(preview).href)
 await viewer.getByLabel('预览页面').selectOption({index:0})
 await viewer.getByRole('button',{name:'标注',exact:true}).click()
 const details=viewer.locator('.lv-readout')
 await details.locator('button.lv-callout').filter({hasText:noteText}).click()
 await details.locator('.lv-crumbs').waitFor()
 assert((await details.innerText()).includes(noteText))
 await viewer.screenshot({path:'output/playwright/handoff-note.png'})
 await viewer.close()

 assert.deepEqual(errors,[],'unexpected page errors')
 console.log('PASS v0.0.9 templates, layer filters, fit-to-board, note marks, export hints, global flow hover focus, duplicate-as-mobile, preview hotspot hint and shared-region TASK.md')
}finally{
 await browser.close()
 server?.close()
}
