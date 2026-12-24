import {chromium} from 'playwright'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {unzipSync,strFromU8} from 'fflate'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {serve,urlFor} from '../examples/vanilla/server.ts'

const offline=process.argv.includes('--offline')
const server=offline?null:serve('apps/gallery/dist',0)
if(server)await once(server,'listening')
const browser=await chromium.launch()
const page=await browser.newPage({offline,viewport:{width:1280,height:860}})
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(8000)
const dir='output/playwright/'
fs.mkdirSync(dir,{recursive:true})
const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
async function pack(sample=false){
 const [d]=await Promise.all([page.waitForEvent('download',{timeout:20000}),click('下载 AI 任务包')])
 assert.match(d.suggestedFilename(),/\.zip$/)
 const data=fs.readFileSync(await d.path())
 if(sample)fs.writeFileSync(dir+'Arche-demo.zip',data)
 return unzipSync(data)
}
try{
 await page.goto(server?urlFor(server)+'/#studio':pathToFileURL('output/Arche.html').href)
 await click('设计文件')
 await click('流程示例')
 await page.getByLabel('打开页面 管理后台').click()
 await click('导出')
 await page.getByLabel('交付对象').selectOption('Codex')
 await page.screenshot({path:dir+'handoff-package.png'})
 const sample=await pack(true)
 assert(strFromU8(sample['TASK.md']).includes('交互流程'))
 const layerId=JSON.parse(strFromU8(sample['layout.json'])).links[0].layer
 assert(!strFromU8(sample['TASK.md']).includes(layerId))
 await click('详细参数')
 assert((await page.getByLabel('AI 指令',{exact:true}).inputValue()).includes(layerId))
 await click('详细参数')
 const edited='保留「系统设置」按钮'
 await page.getByLabel('AI 指令',{exact:true}).fill(edited)
 const files=await pack()
 const task=strFromU8(files['TASK.md'])
 assert(task.includes(edited)&&task.includes('AGENTS.md'))
 const layout=JSON.parse(strFromU8(files['layout.json']))
 const flow=JSON.parse(strFromU8(files['interactions.json']))
 const spec=JSON.parse(strFromU8(files['requirements.json']))
 assert.equal(spec.pages.length,5)
 assert.equal(spec.pages.flatMap((p:any)=>p.components).flatMap((c:any)=>c.interactions).length,14)
 assert.equal(spec.goal,layout.brief)
 assert.equal(flow.pages.length,5)
 assert.equal(flow.links.length,14)
 assert.deepEqual(flow.links,layout.links)
 assert.equal(flow.activePageId,layout.activePageId)
 assert.equal(flow.pages[2].preview,'preview.png')
 for(const [i,p] of flow.pages.entries()){
  const png=Buffer.from(files[p.preview])
  assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16),layout.pages[i].board.width)
  assert.equal(png.readUInt32BE(20),layout.pages[i].board.height)
  assert(task.includes(p.preview))
  assert(png.length>8000)
 }
 fs.writeFileSync(dir+'package.png',files['preview.png'])
 fs.writeFileSync(dir+'package.html',files['preview.html'])
 const viewer=await browser.newPage({offline:true})
 await viewer.goto(pathToFileURL(dir+'package.html').href)
 await viewer.getByRole('button',{name:'系统设置',exact:true}).click()
 await viewer.getByRole('button',{name:'保存更改',exact:true}).click()
 await viewer.getByRole('button',{name:'成功',exact:true}).waitFor()
 await viewer.close()
 await page.getByRole('radio',{name:/当前页/}).check()
 await page.getByLabel('交付对象').selectOption('已有项目')
 await page.setViewportSize({width:320,height:760})
 assert(await page.locator('.st-modal').evaluate(el=>el.scrollWidth===el.clientWidth))
 const single=await pack()
 assert.deepEqual(Object.keys(single).sort(),['TASK.md','interactions.json','layout.json','preview.html','preview.png','requirements.json'])
 assert.equal(JSON.parse(strFromU8(single['layout.json'])).schema,1)
 assert.deepEqual(JSON.parse(strFromU8(single['interactions.json'])).links,[])
 assert(strFromU8(single['TASK.md']).includes('目标项目的技术栈'))
 assert.deepEqual(errors,[])
 console.log('PASS AI package, saved edits, PNGs, project links, offline playback, current page and narrow screen')
}catch(e){
 await page.screenshot({path:dir+'bundle-fail.png'})
 console.error(errors,await page.locator('.st-msg').allTextContents())
 throw e
}finally{await browser.close();server?.close()}
