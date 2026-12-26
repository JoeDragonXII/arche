import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium} from 'playwright'
import {serve,urlFor} from '../examples/vanilla/server.ts'

const browser=await chromium.launch()
const app=serve('apps/gallery/dist',0)
await once(app,'listening')
const url=urlFor(app)+'/#studio'
const page=await browser.newPage({viewport:{width:1280,height:800}})
page.setDefaultTimeout(5000)
const bar=page.locator('.st-tools')
const tool=(id:string)=>bar.locator('[data-tool-id="'+id+'"]')
const face=(id:string)=>tool(id).locator('.st-tool-face')
const active=()=>bar.locator('[aria-pressed=true]').getAttribute('data-tool-id')
const move=async(x:number,y:number,ms=0)=>{
 await page.mouse.move(x,y)
 if(ms)await page.waitForTimeout(ms)
}
async function press(id:string,ms:number){
 await page.mouse.down()
 await page.waitForTimeout(ms)
 await page.mouse.up()
 assert.equal(await active(),id)
 await page.keyboard.press('Escape')
 assert.equal(await active(),'select')
 assert.equal(await page.locator('.st-bed:focus').count(),1)
 assert.equal(await bar.locator('[aria-describedby]').count(),0)
}
try{
 await page.goto(url)
 await bar.waitFor()
 const rest=(await face('frame').boundingBox())!
 assert.equal(rest.y,743)
 await move(622,771,250)
 const raised=(await face('frame').boundingBox())!
 const next=(await face('text').boundingBox())!
 assert(raised.y<728&&raised.width>next.width&&next.width>rest.width)
 assert(raised.x+raised.width<next.x)
 const tip=(await page.getByRole('tooltip').boundingBox())!
 assert(tip.y+tip.height<raised.y&&Math.abs(tip.x+tip.width/2-622)<2)
 await press('frame',225)
 await move(622,728,180)
 await press('frame',225)
 await move(622,737)
 for(let x=624;x<=658;x+=2){
  await move(x,737,32)
  assert.equal(await bar.getAttribute('data-dock-active'),'true','gap at '+x)
 }
 assert.match(await page.getByRole('tooltip').innerText(),/文字/)
 await press('text',80)
 for(const x of [727,622,727]){
  await move(600,630)
  await move(x,758,160)
  assert.match(await page.getByRole('tooltip').innerText(),x===727?/平移/:/容器/)
 }
 await move(600,630,360)
 assert.deepEqual(await face('frame').boundingBox(),rest)
 assert.equal(await page.evaluate(()=>document.elementFromPoint(622,728)?.closest('.st-tools')===null),true)
 await tool('select').focus()
 for(const [key,id] of [['ArrowLeft','pan'],['Home','select'],['End','pan'],['ArrowRight','select'],['ArrowRight','multi']]){
  await page.keyboard.press(key)
  assert.equal(await tool(id).evaluate(el=>el===document.activeElement),true)
 }
 await page.keyboard.press('Enter')
 assert.equal(await active(),'multi')
 await page.keyboard.press('Escape')
 assert.equal(await active(),'select')
 assert.equal(await page.locator('.st-bed:focus').count(),1)
 assert.equal(await page.getByRole('tooltip').count(),0)
 await tool('frame').focus()
 await page.keyboard.press('Space')
 await page.keyboard.press('F1')
 await page.locator('dialog[open]').waitFor()
 await page.keyboard.press('Escape')
 await page.locator('dialog[open]').waitFor({state:'detached'})
 assert.equal(await active(),'frame')
 await page.keyboard.press('Escape')
 assert.equal(await active(),'select')
 const snap=page.getByRole('button',{name:'对齐吸附'})
 for(const width of [740,711]){
  await page.setViewportSize({width:831,height:800})
  await move(398,761,240)
  assert.equal(await bar.getAttribute('data-dock-active'),'true')
  await page.setViewportSize({width,height:800})
  await page.waitForTimeout(360)
  assert.equal(await bar.getAttribute('data-dock-active'),null)
  const pan=(await face('pan').boundingBox())!
  assert(pan.x+pan.width<(await snap.boundingBox())!.x)
  const before=await snap.getAttribute('aria-pressed')
  await move(width-255,765,15)
  await page.mouse.down()
  await page.waitForTimeout(80)
  await page.mouse.up()
  assert.equal(await snap.getAttribute('aria-pressed'),before==='true'?'false':'true')
  assert.equal(await active(),'select')
  await move(100,450)
 }
 await page.setViewportSize({width:1280,height:800})
 await move(622,758,240)
 await page.emulateMedia({reducedMotion:'reduce'})
 await move(624,758,100)
 assert.deepEqual(await face('frame').boundingBox(),rest)
 await press('frame',80)
 const touch=await browser.newPage({viewport:{width:390,height:800},isMobile:true,hasTouch:true})
 await touch.goto(url)
 const mobile=touch.locator('.st-tools')
 for(const id of ['frame','text','multi','multi']){
  const old=await mobile.locator('[aria-pressed=true]').getAttribute('data-tool-id')
  await mobile.locator('[data-tool-id="'+id+'"]').tap()
  assert.equal(await mobile.locator('[aria-pressed=true]').getAttribute('data-tool-id'),old===id?'select':id)
  assert.equal(await mobile.getAttribute('data-dock-active'),null)
 }
 console.log('PASS dock hit boxes, raised gap, feedback, Escape, modal priority, resize, reduced motion and touch')
}finally{
 await browser.close()
 app.close()
}
