import assert from 'node:assert/strict'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {chromium,type Locator} from 'playwright'
import {serve,urlFor} from '../examples/vanilla/server.ts'

const server=process.argv.includes('--offline')?null:serve('apps/gallery/dist',0)
if(server)await once(server,'listening')
const browser=await chromium.launch()
const page=await browser.newPage({offline:!server,viewport:{width:1440,height:900}})
page.setDefaultTimeout(5000)
const errors:string[]=[]
page.on('pageerror',e=>errors.push(e.message))
const button=(name:string)=>page.getByRole('button',{name,exact:true})
const escape=async()=>{
 await page.keyboard.press('Escape')
 await page.locator('dialog[open]').waitFor({state:'detached'})
}

declare global {
 interface Window {
  writes:{text:string;finish:(ok:boolean)=>void}[]
  feedbackTimers:Map<number,()=>void>
  transitions:string[]
 }
}

async function checkCopy(){
 // Resolve writes and expire feedback independently of browser and machine speed.
 await page.evaluate(()=>{
  window.writes=[]
  Object.defineProperty(navigator,'clipboard',{value:{
   writeText:(text:string)=>new Promise<void>((resolve,reject)=>{
    window.writes.push({text,finish:ok=>ok?resolve():reject(new DOMException('Denied','NotAllowedError'))})
   })
  }})
  const schedule=window.setTimeout, cancel=window.clearTimeout
  window.feedbackTimers=new Map()
  window.setTimeout=((fn:TimerHandler,ms?:number,...args:unknown[])=>{
   if((ms!==1700&&ms!==1600)||typeof fn!=='function')return schedule(fn,ms,...args)
   const id=schedule(()=>{},60000)
   window.feedbackTimers.set(id,()=>fn(...args))
   return id
  }) as typeof window.setTimeout
  window.clearTimeout=id=>{
   if(typeof id==='number')window.feedbackTimers.delete(id)
   cancel(id)
  }
 })
 async function finish(ok:boolean,index=-1){
  return page.evaluate(({ok,index})=>{
   const write=window.writes.at(index)!
   write.finish(ok)
   return write.text
  },{ok,index})
 }
 const timers=()=>page.evaluate(()=>window.feedbackTimers.size)
 const expectLabel=async(control:Locator,label:string)=>{
  await control.filter({hasText:label}).waitFor()
  assert.equal(await control.innerText(),label)
 }
 const command=page.locator('.install-copy'),code=page.locator('.code-head .normal')
 for(const name of ['SeatPicker','FloatingDock']){
  await page.locator('.expand[href="#'+name+'"]').click()
  for(const [tab,next] of [['React','原生 JS'],['原生 JS','React']]){
   await button(tab).click()
   const expected=(name==='SeatPicker'?'pnpm use-ui-source "<项目路径>"':'pnpm use-ui "<项目路径>" 0.2.0')+(tab==='React'?'':' public')
   assert.equal(await page.locator('.install-cmd').textContent(),expected)
   await command.click()
   assert.equal(await finish(true),expected)
   await expectLabel(command,'已复制')
   await button(next).click()
   assert.equal(await command.innerText(),'复制命令')
   await button(tab).click()
   assert.equal(await command.innerText(),'复制命令')
   await code.click()
   assert.equal(await finish(true),await page.locator('pre.code').textContent())
   await expectLabel(code,'已复制')
   await button(next).click()
   assert.equal(await code.innerText(),'复制代码')
   assert.equal(await timers(),0)
  }
  for(const control of [command,code]){
   await control.click()
   await control.click()
   await finish(false)
   await expectLabel(control,'请手动复制')
   await finish(true,-2)
   await page.evaluate(()=>new Promise(requestAnimationFrame))
   assert.equal(await control.innerText(),'请手动复制')
   assert.equal(await timers(),1)
   await control.click()
   assert.equal(await timers(),0)
   await control.click()
   await finish(true)
   await expectLabel(control,'已复制')
   await finish(false,-2)
   await page.evaluate(()=>new Promise(requestAnimationFrame))
   assert.equal(await control.innerText(),'已复制')
   assert.equal(await timers(),1)
   await page.evaluate(()=>{for(const [id,expire] of window.feedbackTimers){clearTimeout(id);expire()}})
   await expectLabel(control,control===command?'复制命令':'复制代码')
  }
  await command.click()
  await finish(true)
  await expectLabel(command,'已复制')
  const oldTimer=await page.evaluateHandle(()=>[...window.feedbackTimers.values()][0])
  await code.click()
  assert.equal(await command.innerText(),'复制命令')
  await finish(true)
  await expectLabel(code,'已复制')
  await oldTimer.evaluate(expire=>expire())
  await oldTimer.dispose()
  assert.equal(await timers(),1,'old callback cleared newer feedback')
  assert.equal(await code.innerText(),'已复制')
  await command.click()
  await button('原生 JS').click()
  await button('React').click()
  await finish(false)
  assert.equal(await timers(),0,'switching back must not revive a pending write')
  await code.click()
  await button('API').click()
  await finish(true)
  assert.equal(await timers(),0,'unmounted code button scheduled feedback')
  await escape()
 }
 await page.locator('aside button').filter({hasText:'设计规范'}).click()
 const swatch=button('复制强调色变量')
 await swatch.click()
 await swatch.click()
 assert.equal(await finish(false),'--long-accent: #6354e5;')
 await expectLabel(swatch.locator('code'),'#6354e5')
 await finish(true,-2)
 assert.equal(await swatch.locator('code').innerText(),'#6354e5')
 await button('切换明暗主题').click()
 assert.equal(await swatch.locator('code').innerText(),'--long-accent')
 await swatch.click()
 await page.locator('.studio-entry').click()
 await page.locator('.st-bed').waitFor()
 await finish(true)
 assert.equal(await timers(),0,'unmounted swatch scheduled feedback')
 await button('导出').click()
 const prompt=button('复制 AI 指令')
 await prompt.click()
 await page.locator('textarea.st-prompt').fill('新的指令')
 await finish(true)
 assert.equal(await prompt.innerText(),'复制指令')
 await prompt.click()
 assert.equal(await finish(true),'新的指令')
 await expectLabel(prompt,'已复制')
 await prompt.click()
 await finish(false)
 await page.waitForFunction(()=>{
  const t=document.querySelector<HTMLTextAreaElement>('textarea.st-prompt')!
  return document.activeElement===t&&t.selectionStart===0&&t.selectionEnd===t.value.length
 })
 assert.equal(await prompt.innerText(),'复制指令')
 await escape()
 console.log('PASS command/code, rejection, timers, stale writes, unmount, palette and handoff')
}

function luminance(rgb:string){
 const values=rgb.match(/[\d.]+/g)!.map(Number)
 assert.equal(values.length,3,'expected opaque color '+rgb)
 const [r,g,b]=values.map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
 return .2126*r+.7152*g+.0722*b
}
function contrast(a:string,b:string){
 const [low,high]=[luminance(a),luminance(b)].sort((x,y)=>x-y)
 return (high+.05)/(low+.05)
}
async function checkSettings(view:string){
 await button('设置').click()
 const dialog=page.locator('.st-settings-dialog[open]')
 const toggle=dialog.getByRole('checkbox',{name:'暂停界面动效'})
 const bg=await dialog.evaluate(el=>getComputedStyle(el).backgroundColor)
 const heading=await dialog.locator('h3').first().evaluate(el=>getComputedStyle(el).color)
 if(view==='dark')assert(contrast(heading,bg)>=4.5)
 await dialog.getByLabel('默认代码语言').focus()
 await page.keyboard.press('Tab')
 assert(await toggle.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineWidth==='2px'))
 await toggle.evaluate(el=>{
  window.transitions=[]
  for(const type of ['transitionrun','transitionend'])el.addEventListener(type,event=>{
   const e=event as TransitionEvent
   window.transitions.push(type+':'+e.pseudoElement+':'+e.propertyName)
  })
 })
 for(const motion of ['reduce','no-preference'] as const){
  await page.emulateMedia({reducedMotion:motion})
  const reduced=motion==='reduce'
  const duration=reduced?'0s':'0.15s'
  for(const checked of [true,false]){
   await page.evaluate(()=>{window.transitions=[]})
   await toggle.click()
   assert.equal(await toggle.isChecked(),checked)
   if(reduced)await page.waitForTimeout(220)
   else await page.waitForFunction(()=>window.transitions.filter(t=>t.startsWith('transitionend')).length>=2)
   const state=await toggle.evaluate(el=>({
    track:getComputedStyle(el).backgroundColor,
    durations:[getComputedStyle(el).transitionDuration,getComputedStyle(el,'::before').transitionDuration],
    events:window.transitions.sort()
   }))
   const label=[view,motion,checked?'on':'off'].join(' ')
   const ratio=contrast(state.track,bg)
   console.log(label,state.track,bg,ratio.toFixed(2),state.durations,state.events)
   assert.deepEqual(state.durations,[duration,duration],label)
   assert.deepEqual(state.events,reduced?[]:['transitionrun','transitionend'].flatMap(t=>[t+'::background-color',t+':::before:transform']).sort(),label)
   assert(ratio>=3,label+' contrast '+ratio)
  }
 }
 await dialog.screenshot({path:'output/playwright/settings-'+view+'.png'})
 await escape()
}

try{
 const url=server?urlFor(server)+'/':pathToFileURL('output/Arche.html').href
 await page.goto(url+'#gallery')
 await checkCopy()
 await page.reload()
 await checkSettings('studio')
 await page.getByRole('link',{name:'返回组件库'}).click()
 await page.locator('#shell[data-ui=dark]').waitFor()
 await checkSettings('dark')
 await button('切换明暗主题').click()
 await checkSettings('light')
 assert.deepEqual(errors,[])
 console.log('PASS Settings motion, transition events and contrast')
}finally{
 await browser.close()
 server?.close()
}
