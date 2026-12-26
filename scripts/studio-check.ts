import {chromium, type Locator,type Page} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {serve,urlFor} from '../examples/vanilla/server.ts'
import catalog from '../catalog.json' with {type:'json'}

const server=serve('apps/gallery/dist',0)
await once(server,'listening')
const origin=urlFor(server)
const browser=await chromium.launch()
const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true})
const page=await context.newPage()
const errors:string[]=[]
const artifacts='output/playwright/'
const handoff='output/handoff/'
fs.mkdirSync(artifacts,{recursive:true})
fs.mkdirSync(handoff,{recursive:true})
function watch(p:Page){
 p.setDefaultTimeout(8500)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))errors.push('External request '+r.url())})
}
watch(page)
const get=(selector:string)=>page.locator(selector)
const button=(name:string,scope:Page|Locator=page)=>scope.getByRole('button',{name,exact:true})
const click=(name:string)=>button(name).click()
const press=(key:string)=>page.keyboard.press(key)
const field=(name:string)=>get('.st-inspector').getByLabel(name,{exact:true})
const fill=async(label:string,value:string)=>{
 const control=field(label)
 await control.fill(value)
 await control.blur()
}
const frames=get('.st-paper .ls-page > [data-kind=frame]')
const selection=get('.st-proxy')
const box=async (el:Locator)=>{
 const r=await el.boundingBox()
 assert(r)
 return r
}
const geometry=(target:Locator)=>target.evaluateAll(nodes=>nodes.map(node=>{
 const s=(node as HTMLElement).style
 return [s.left,s.top,s.width,s.height].map(n=>parseFloat(n))
}))
async function move(x:number,y:number,steps=1){
 const r=await box(get('.st-paper'))
 await page.mouse.move(r.x+x*r.width/1440,r.y+y*r.height/900,{steps})
}
async function drag(x:number,y:number,toX:number,toY:number){
 await move(x,y);await page.mouse.down();await move(toX,toY,5);await page.mouse.up()
}
async function square(x:number,y:number,w:number){
 await press('f');await page.keyboard.down('Shift')
 await drag(x,y,x+w,y+w-45)
 await page.keyboard.up('Shift')
}
async function carry(item:string,x:number,y:number){
 const el=get('.st-item[data-item="'+item+'"]')
 await el.hover()
 await page.mouse.down()
 await move(x,y,9);await move(x,y,2)
 await get('.st-drop').waitFor()
}
async function drop(item:string,x:number,y:number){
 await carry(item,x,y);await page.mouse.up()
 await get('.st-drop').waitFor({state:'detached'})
}
async function capture(name:string,p=page){
 await p.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 await p.screenshot({path:artifacts+name+'.png'})
}
async function download(action:string,path:string){
 if(await page.locator('.st-bundle [aria-expanded=false]').count())await page.locator('.st-bundle [aria-expanded=false]').click()
 const [item]=await Promise.all([page.waitForEvent('download'),click(action)])
 assert(item.suggestedFilename().endsWith(path.slice(path.lastIndexOf('.'))))
 await item.saveAs(path)
}
async function offline(path:string,sample:boolean){
 const ctx=await browser.newContext({offline:true,viewport:{width:1232,height:820}})
 const p=await ctx.newPage();watch(p)
 const requests:string[]=[]
 p.on('request',r=>{if(!r.url().startsWith('data:'))requests.push(r.url())})
 try{
  const file=pathToFileURL(path).href
  await p.goto(file)
  await p.locator('.lv-paper [data-atlas=ready]').first().waitFor()
  await p.locator('.lv-paper .ls-glow canvas').first().waitFor()
  assert.deepEqual(requests,[file])
  assert.equal(await p.locator('#injected').count(),0)
  if(sample){
   await p.locator('[data-layer=pulse] [data-renderer]').waitFor()
   await capture('studio-preview',p)
  }
  const map=p.locator('.lv-paper .lui-map').first()
  await button('放大地图',map).click()
  await map.locator('[data-zoom="1.65"]').waitFor()
  await button('下一个地点',map).click()
  assert.equal(await map.locator('.lui-caption strong').innerText(),'巴黎')
  await button('标注',p).click()
  const target=sample?p.locator('[data-layer="pulse"]'):p.locator('.lv-paper .ls-page > .ls-layer').first()
  await target.click()
  const info=await p.locator('.lv-readout').innerText()
  assert.match(info,/必须保留/)
  assert.match(info,/ParticleGlow/)
  assert.match(info,/AuroraBackground/)
  if(sample){
   assert.match(info,/286 × 286 px · X 263 Y 307/)
   await capture('studio-inspect',p)
  }else assert.match(info,/仅悬停时显示粒子/)
  await button('标注',p).click()
  assert.equal(await map.locator('.lui-caption strong').innerText(),'巴黎')
  await map.locator('[data-zoom="1.65"]').waitFor()
  assert.deepEqual(requests,[file])
 }finally{await ctx.close()}
}
async function demo(){
 await page.goto(origin)
 await click('设计工作台')
 await get('.st-paper .ls-page[data-sketch=true]').waitFor()
 assert.equal(await get('.st-paper .ls-sketch').count(),2)
 assert.ok(await get('.st-paper .ls-fx-badge').count()>=2)
 await capture('studio-sketch')
 await click('精修')
 await get('.st-paper [data-atlas=ready]').waitFor()
 await get('.st-paper [data-layer=pulse] [data-renderer]').waitFor()
 await get('.st-save[data-state=已保存]').waitFor()
 assert.equal(await get('input[accept*=image]').count(),0)
 assert.equal(await get('.st-item').count(),catalog.components.length+37)
 assert.deepEqual(await geometry(frames),[[126,170,560,560],[754,170,560,560]])
 assert.equal(await selection.getAttribute("data-selection"),"cover")
 await capture('studio')
 await click('暂停动效')
 await get('.st-paper .ls-page[data-paused=true]').waitFor()
 await click('播放动效')
 await click('导出')
 const prefix=handoff+'双卡片首页'
 const compact=await get('.st-prompt').inputValue()
 assert.match(compact,/等大正方形，间距约 68 px/)
 assert.match(compact,/BeamCard 跟随指针/)
 assert.match(compact,/必须保留/)
 await capture('studio-export')
 await download('下载 Markdown',prefix+'.md')
 await click('详细参数')
 const detailed=await get('.st-prompt').inputValue()
 assert.match(detailed,/数量 300，扩散 55 px/)
 assert.match(detailed,/光晕跟随鼠标/)
 assert.match(detailed,/旧金山.*巴黎.*上海.*悉尼/)
 assert.ok(detailed.length>compact.length)
 await download('下载 Markdown',prefix+'-详细.md')
 await download('下载动态 HTML',prefix+'.html')
 await download('下载设计文件',prefix+'.json')
 assert.equal(fs.readFileSync(prefix+'.md','utf8'),compact)
 assert.equal(fs.readFileSync(prefix+'-详细.md','utf8'),detailed)
 await press('Escape')
 await offline(prefix+'.html',true)
 console.log('PASS demo, prompt variants, offline WebGL/Canvas, map zoom, labels, local files')
}
async function compose(){
 await click('新建空白画板')
 await frames.first().waitFor({state:'detached'})
 await click('属性')
 await fill('页面标题','交互验证')
 await fill('设计意图','左侧展示状态，右侧展示地图。')
 await square(154,193,461)
 await square(790,199,459)
 const aligned=[[154,193,461,461],[790,193,461,461]]
 assert.deepEqual(await geometry(frames),aligned)
 await click('动效')
 await carry('ParticleGlow',285,328)
 await frames.first().locator('.ls-glow').waitFor()
 assert.equal(await get('.st-inspector [data-fx]').count(),0)
 await press('Escape');await page.mouse.up()
 await frames.first().locator('.ls-glow').waitFor({state:'detached'})
 await drop('ParticleGlow',285,328)
 await drop('AuroraBackground',285,328)
 await click('属性')
 assert.equal(await get('.st-inspector [data-fx]').count(),2)
 await field('触发方式').first().selectOption('hover')
 await field('粒子数量').press('ArrowRight')
 await fill('粒子颜色色值','#33aaff')
 await get('textarea[aria-label="组件给 AI 的说明"]').fill('仅悬停时显示粒子 </script><div id="injected"> & $&')
 await get('.st-deck-req input').check()
 await click('动效')
 await drop('StatusOrb',384.5,423.5)
 await drop('MapCard',990,352)
 assert.deepEqual(await geometry(get('.st-paper [data-kind=MapCard]')),[[0,0,461,461]])
 await click('属性')
 await field('地图视角').selectOption('globe')
 await click('动效')
 await drop('BeamCard',990,352)
 await capture('studio-compose')
 await click('预览')
 const viewer=get('.lv-viewer')
 await viewer.locator('[data-atlas=ready]').waitFor()
 await button('下一个地点',viewer).click()
 assert.equal(await viewer.locator('.lui-map .lui-caption strong').innerText(),'巴黎')
 const beam=viewer.locator('.ls-beam')
 await page.setViewportSize({width:900,height:645})
 await page.waitForFunction(()=>document.querySelector('.lv-paper')!.clientWidth===900)
 await beam.hover({position:{x:100,y:70}})
 const cursor=await beam.evaluate(n=>['--lui-x','--lui-y'].map(k=>parseFloat((n as HTMLElement).style.getPropertyValue(k))))
 assert.ok(Math.abs(cursor[0]-160)<2&&Math.abs(cursor[1]-112)<2,JSON.stringify(cursor))
 await page.setViewportSize({width:1440,height:960})
 await press('Escape')
 await get('.st-save[data-state=已保存]').waitFor()
 await page.reload()
 await get('.st-paper [data-atlas=ready]').waitFor()
 assert.deepEqual(await geometry(frames),aligned)
 assert.equal(await get('.st-paper .ls-sky').count(),1)
 await click('导出')
 const prompt=await get('.st-prompt').inputValue()
 assert.match(prompt,/仅悬停时显示粒子/)
 assert.match(prompt,/左侧展示状态，右侧展示地图/)
 assert.match(prompt,/ParticleGlow #33aaff 悬停触发/)
 await click('详细参数')
 assert.match(await get('.st-prompt').inputValue(),/数量 95/)
 await download('下载设计文件',artifacts+'roundtrip.json')
 await download('下载动态 HTML',artifacts+'roundtrip.html')
 await click('关闭')
 await offline(artifacts+'roundtrip.html',false)
 console.log('PASS drawing, alignment, cancel on drag, layering, effect settings, scaled interactions and persistence')
}
async function editLayers(){
 const before=await geometry(frames)
 await drag(245,240,310,245)
 const snapped=await geometry(frames)
 assert.equal(snapped[0][1],193)
 assert.ok(Math.abs(snapped[0][0]-219)<2)
 await press('Control+z')
 assert.deepEqual(await geometry(frames),before)
 await press('Control+Shift+z')
 assert.deepEqual(await geometry(frames),snapped)
 await press('Control+z')
 await click('对齐吸附')
 await drag(245,240,310,245)
 assert.ok((await geometry(frames))[0][1]>195)
 await press('Control+z')
 await click('对齐吸附')
 await move(215,225);await page.mouse.down();await page.mouse.up()
 await click('属性')
 await field('缩放子图层').check()
 await get('.st-paper .moveable-se').waitFor()
 const handle=await box(get('.st-paper .moveable-se'))
 await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2)
 await page.keyboard.down('Shift')
 await page.mouse.down()
 await page.mouse.move(handle.x+32,handle.y+39,{steps:7})
 await page.mouse.up()
 await page.keyboard.up('Shift')
 const resized=await geometry(frames)
 assert.ok(resized[0][2]>490)
 assert.equal(resized[0][2],resized[0][3])
 assert.ok((await geometry(get('.st-paper [data-kind=StatusOrb]')))[0][2]>140)
 await field('缩放子图层').uncheck()
 await press('Control+z')
 await press('Control+a')
 await press('Control+g')
 assert.equal(await frames.count(),1)
 assert.deepEqual(await geometry(frames),[[154,193,1097,461]])
 await press('Control+Shift+g')
 assert.deepEqual(await geometry(frames),before)
 await click('图层')
 await click('锁定容器 1')
 await button('容器 1',get('.st-layers')).click()
 await press('Delete')
 assert.deepEqual(await geometry(frames),before)
 await click('解锁容器 1')
 await click('隐藏容器 2')
 assert.equal(await get('.st-paper [data-kind=MapCard]').count(),0)
 await click('导出')
 assert.doesNotMatch(await get('.st-prompt').inputValue(),/MapCard/)
 await download('下载动态 HTML',artifacts+'hidden.html')
 const output=fs.readFileSync(artifacts+'hidden.html','utf8')
 const embedded=output.match(/id="design-data">(.+?)<\/script>/)?.[1]
 assert(embedded)
 assert.doesNotMatch(embedded,/MapCard/)
 await click('关闭')
 await click('显示容器 2')
 await button('容器 1',get('.st-layers')).click()
 await press('Control+d')
 assert.equal(await frames.count(),3)
 assert.equal(await get('.st-paper [data-kind=StatusOrb]').count(),2)
 await press('Delete')
 assert.equal(await frames.count(),2)
 await click('组件')
 console.log('PASS drag, snap switch, scale, group, undo/redo, layer visibility, lock and duplicate subtrees')
}

async function files(){
 const read=(f:string)=>JSON.parse(fs.readFileSync(artifacts+f,'utf8'))
 const original=read('roundtrip.json')
 const upload=async(data:unknown)=>{
  await get('.st-start input[type=file]').setInputFiles({name:'check.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))})
 }
 await click('设计文件')
 await get('.st-recent strong').first().waitFor()
 const recentCount=await get('.st-recent strong').count()
 const cyclic=structuredClone(original)
 cyclic.layers[0].parent=cyclic.layers[0].id
 await upload(cyclic)
 await get('.st-msg').filter({hasText:'图层层级无效'}).waitFor()
 const bad=structuredClone(original)
 bad.layers[0].fill='url(https://example.invalid)'
 await upload(bad)
 await get('.st-msg').filter({hasText:'格式有误'}).waitFor()
 assert.equal(await get('.st-recent strong').count(),recentCount)
 await upload(original)
 await get('.st-dialog').waitFor({state:'detached'})
 await get('.st-save[data-state=已保存]').waitFor()
 assert.equal(await button('撤销').isDisabled(),true)
 await click('导出')
 await download('下载设计文件',artifacts+'reopened.json')
 assert.deepEqual(read('reopened.json'),original)
 await click('关闭')
 await click('设计文件')
 await get('.st-recent strong').first().waitFor()
 assert.equal(await get('.st-recent strong').count(),recentCount+1)
 await get('.st-recent button').filter({hasText:'双卡片首页'}).click()
 await get('.st-paper [data-layer=cover]').waitFor()
 assert.deepEqual(await geometry(frames),[[126,170,560,560],[754,170,560,560]])
 console.log('PASS design file round trip, local draft isolation, invalid colors and cyclic layers rejected')
}

async function responsive(){
 for(const width of [1366,1024,390,320]){
  await page.setViewportSize({width,height:800})
  await page.waitForFunction(()=>document.querySelector('.st-paper')!.getBoundingClientRect().right<=document.querySelector('.st-bed')!.getBoundingClientRect().right)
  if(width===390||width===1366)await capture('studio-'+width)
  const toolbar=get('.st-head')
  assert.equal(await toolbar.evaluate(el=>el.scrollWidth-el.clientWidth),0)
  if(width<=830){
   await click('素材与图层')
   await get('.st-materials').waitFor()
   await click('收起素材栏')
  }
  if(width<=1050){
   await click('属性与标注')
   await get('.st-inspector').waitFor()
   await click('收起属性栏')
  }
  await click('导出')
  assert.equal(await get('.st-modal').evaluate(el=>el.scrollWidth-el.clientWidth),0)
  await click('关闭')
 }
 await page.setViewportSize({width:1440,height:960})
 console.log('PASS 1366/1024/390/320 toolbar, drawers and handoff')
}

async function presetProof(){
 const tile=(name:string)=>get('.st-item[data-item="'+name+'"]')
 await click('动效')
 assert.equal(await get('.st-effects-catalog .st-item').count(),13)
 await tile('studio').click()
 await get('.st-title b').filter({hasText:'创作首页'}).waitFor()
 assert.deepEqual(await geometry(frames),[[48,46,984,76],[48,148,114,480],[188,148,844,480]])
 await capture('studio-workspace')
 await tile('landing').click()
 await get('.st-title b').filter({hasText:'产品首页'}).waitFor()
 assert.equal(await frames.count(),3)
 await capture('studio-home')
 await click('新建空白画板')
 await frames.first().waitFor({state:'detached'})
 await tile('toolbar').click()
 const toolbar=get('.st-paper [data-name=空白工具栏]')
 await toolbar.waitFor()
 await tile('confirm').click()
 const modal=get('.st-paper [data-name=确认弹窗]')
 assert.equal(await modal.locator('[data-kind=button]').count(),3)
 await press('Control+z')
 assert.equal(await modal.count(),0)
 await press('Control+y')
 await get('.st-basic-item[data-item="like"]').click()
 await click('属性')
 await field('图标').selectOption('bell')
 await click('动效')
 await tile('ParticleGlow').click()
 await click('预览')
 const toggle=get('.lv-paper button[aria-label=收藏按钮]')
 await toggle.click()
 assert.equal(await toggle.getAttribute('aria-pressed'),'true')
 await press('Escape')
 await click('导出')
 assert.match(await get('.st-prompt').inputValue(),/通知图标，点击切换选中状态.*ParticleGlow/)
 await download('下载动态 HTML',artifacts+'blocks.html')
 await download('下载设计文件',artifacts+'blocks.json')
 const layers=JSON.parse(fs.readFileSync(artifacts+'blocks.json','utf8')).layers
 assert.equal(new Set(layers.map((n:{id:string})=>n.id)).size,layers.length)
 await click('关闭')
 const offline=await browser.newPage({offline:true})
 watch(offline)
 try{
  await offline.goto(pathToFileURL(artifacts+'blocks.html').href)
  assert.equal(await offline.locator('[data-name=收藏按钮] .ls-glow').count(),1)
 }finally{await offline.close()}
 await get('.st-asset-search input').fill('toolbar')
 assert.equal(await tile('toolbar').count(),1)
 await click('清空搜索')
 console.log('PASS homepage, toolbar, reusable blocks, nested icon buttons and offline interaction')
}
async function catalogProof(){
 await page.emulateMedia({reducedMotion:'reduce'})
 await click('新建空白画板')
 await frames.first().waitFor({state:'detached'})
 await click('属性')
 await fill('宽','1780')
 await fill('高','1760')
 await fill('背景色值','#e9ebf6')
 const layout:[string,number,number][]=[
  ['MapCard',56,60],['PhotoMap',632,60],['PhotoStack',1280,86],
  ['PhotoCompare',80,500],['MetricCard',702,547],['ActivityHeatmap',1260,514],
  ['StatusOrb',238,868],['QuantumProgress',670,900],['FloatingDock',1293,900],
  ['SegmentedControl',165,1200],['ShortcutBar',720,1200],['UsageCapsule',1320,1200],
  ['StatusBadge',248,1375],['SeatPicker',670,1320]
 ]
 const add=async(name:string)=>{
  if(!await get('.st-item[data-item="'+name+'"]').count())await click('动效')
  await get('.st-item[data-item="'+name+'"]').click()
  if(!await get('.st-inspector').getByLabel('X',{exact:true}).count())await click('属性')
 }
 for(const [kind,x,y] of layout){
  await add(kind)
  await fill('X',String(x));await fill('Y',String(y))
  const motion=kind==='MapCard'?'AuroraBackground':kind==='MetricCard'?'BeamCard':kind==='QuantumProgress'?'ParticleGlow':null
  if(motion){await click('动效');await get('.st-item[data-item="'+motion+'"]').click();await click('属性')}
 }
 assert.equal(await get('.st-paper .ls-page > .ls-layer').count(),layout.length)
 assert.equal(await get('.st-paper .ls-sky[data-overlay=true]').count(),1)
 assert.equal(await get('.st-paper .lui').count(),catalog.components.length)
 await click('导出')
 await download('下载动态 HTML',artifacts+'catalog.html')
 await download('下载设计文件',artifacts+'catalog.json')
 await click('关闭')
 const design=JSON.parse(fs.readFileSync(artifacts+'catalog.json','utf8'))
 assert.equal(Object.keys(design.assets).length,6)
 const ctx=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:1420,height:1100}})
 const p=await ctx.newPage();watch(p)
 const reqs:string[]=[]
 p.on('request',r=>{if(!r.url().startsWith('data:'))reqs.push(r.url())})
 try{
  const file=pathToFileURL(artifacts+'catalog.html').href
  await p.goto(file)
  await p.locator('.lui-photo-map [data-atlas=ready]').waitFor()
  await p.locator('.lui-map [data-atlas=ready]').waitFor()
  await p.locator('.lui-orb [data-renderer]').waitFor()
  await p.locator('.lui-compare img').first().waitFor()
  const decoded=await p.locator('.ls-page img').evaluateAll(els=>Promise.all(els.map(async el=>{
   const image=el as HTMLImageElement
   await image.decode()
   return image.src.startsWith('data:image/')&&image.naturalWidth>0
  })))
  assert.ok(decoded.length>=5&&decoded.every(Boolean))
  await capture('studio-catalog',p)
  const tabs=p.locator('.lui-segments').first()
  await button('相册',tabs).click()
  assert.equal(await button('相册',tabs).getAttribute('aria-pressed'),'true')
  await button('下一张照片',p).click()
  assert.equal(await p.locator('.lui-photo-deck').getAttribute('data-index'),'1')
  const slider=p.getByLabel('调整分界线')
  await slider.press('Home')
  assert.equal(await slider.inputValue(),'0')
  await p.locator('.lui-usage').click()
  assert.doesNotMatch(await p.locator('.lui-usage').innerText(),/6,830/)
  await button('下一个地点',p.locator('.lui-photo-map')).click()
  assert.equal(await p.locator('.lui-photo-map .lui-caption strong').innerText(),'南昌')
  const seat=p.locator('.lui-seat').first()
  assert.equal(await seat.locator('[data-seat-selected]').innerText(),'15A')
  assert.equal(await seat.locator('[data-seat-price]').innerText(),'¥60')
  await seat.locator('[data-seat-id="13B"]').hover()
  assert.equal(await seat.locator('[data-seat-selected]').innerText(),'15A')
  await seat.locator('[data-seat-id="13B"]').click()
  assert.equal(await seat.locator('[data-seat-selected]').innerText(),'13B')
  assert.equal(await seat.locator('[data-seat-price]').innerText(),'¥0')
  await seat.locator('.lui-seat-confirm').click()
  assert.equal(await seat.locator('.lui-seat-confirm').getAttribute('data-confirmed'),'true')
  assert.deepEqual(reqs,[file])
 }finally{await ctx.close()}
 console.log('PASS all library items in Studio, offline samples, reduced motion and interactive widgets')
}

try{
 if(process.argv.includes('--catalog')){
  await page.goto(origin+'/#studio')
  await selection.waitFor()
  await click('精修')
 }else{
 await demo()
 await compose()
 await editLayers()
 await files()
 await responsive()
 await presetProof()
 }
 await catalogProof()
 assert.deepEqual(errors,[])
} catch(e){
 await capture('studio-failure').catch(()=>{})
 if(errors.length)console.error(errors)
 throw e
} finally{
 await browser.close()
 server.close()
}
