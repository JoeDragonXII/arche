import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium,type Locator} from 'playwright'
import {strFromU8,unzipSync} from 'fflate'
import {serve,urlFor} from '../examples/vanilla/server.ts'

type Motion={name:string;selector:string;test:'pointer'|'canvas'|'css';animations?:string[]}
// CSS presets can use a child selector or a host attribute, e.g. [data-fx-lift=true].
const motions:Motion[]=[
 {name:'BeamCard',selector:'.lui-beam',test:'pointer'},
 {name:'AuroraBackground',selector:'.lui-aurora',test:'canvas'},
 {name:'ParticleGlow',selector:'.lui-particles',test:'canvas'},
 {name:'HoverLift',selector:'[data-fx-lift=true]',test:'css'},
 {name:'PressBounce',selector:'[data-fx-press=true]',test:'css'},
 {name:'ShimmerSweep',selector:'.ls-fx-shimmer',test:'css',animations:['ls-shimmer-once']},
 {name:'BorderBeam',selector:'.ls-fx-border-beam',test:'css',animations:['ls-border-orbit']},
 {name:'GlowPulse',selector:'.ls-fx-pulse',test:'css',animations:['ls-glow-breathe']},
 {name:'MeshGradient',selector:'.ls-fx-mesh',test:'css',animations:['ls-mesh-a','ls-mesh-b']},
 {name:'DotPulse',selector:'.ls-fx-dots',test:'css',animations:['ls-dot-breathe']},
 {name:'FadeRise',selector:'[data-fx-enter=fade-rise]',test:'css',animations:['ls-fade-rise']},
 {name:'ScaleReveal',selector:'[data-fx-enter=scale-reveal]',test:'css',animations:['ls-scale-reveal']},
 {name:'SkeletonWave',selector:'.ls-fx-skeleton',test:'css',animations:['ls-skeleton-wave']}
]
const presets=[
 ['交互卡片',['HoverLift','BeamCard','PressBounce']],
 ['AI 氛围',['AuroraBackground','BorderBeam','FadeRise']],
 ['柔和入场',['FadeRise','HoverLift']]
] as const
type Layer={kind:string;border:number;ink:string;mode:string;stroke:string;x:number;y:number;w:number;h:number;parent?:string|null;note?:string;hidden?:boolean;id:string;name:string;fill:string;effects:Record<string,Record<string,unknown>>}
type Board={schema:1;title:string;layers:Layer[];background:string}
type Project={schema:2;pages:{id:string;board:Board}[]}
const offline=process.argv.includes('--offline')
const server=offline?null:serve('apps/gallery/dist',0)
if(server)await once(server,'listening')
const browser=await chromium.launch()
const dir='output/playwright/motion/'
fs.mkdirSync(dir,{recursive:true})
const errors:string[]=[]
async function open(url:string,reduced=false){
 const p=await browser.newPage({offline:offline||url.startsWith('file:'),viewport:{width:1280,height:860},reducedMotion:reduced?'reduce':'no-preference'})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.setDefaultTimeout(6000)
 if(url.endsWith('preview.html'))await p.addInitScript(()=>{
  document.addEventListener('animationstart',e=>{
   const host=(e.target as Element).closest<HTMLElement>('[data-layer]')
   if(host)host.dataset.started=(host.dataset.started||'')+' '+e.animationName
  })
 })
 await p.goto(url)
 return p
}
const page=await open(server?urlFor(server)+'/#studio':pathToFileURL('output/Arche.html').href)
const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
const paper=page.locator('.st-paper')
const close=()=>page.locator('.st-dialog').getByLabel('关闭',{exact:true}).click()
async function upload(doc:Board|Project){
 await click('设计文件')
 await page.locator('.st-start input[type=file]').setInputFiles({name:'motion.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))})
 await page.locator('.st-dialog').waitFor({state:'hidden'})
}
async function download(action:string){
 const [file]=await Promise.all([page.waitForEvent('download',{timeout:20000}),click(action)])
 return fs.readFileSync(await file.path())
}
async function json():Promise<Board|Project>{
 await click('导出')
 await click('更多')
 const data=JSON.parse((await download('下载设计文件')).toString())
 await close()
 return data
}
async function drop(m:Motion|'text',x:number,y:number){
 const b=await paper.boundingBox()
 assert(b)
 if(m!=='text')await click('动效')
 await page.locator(m!=='text'?'.st-effects-catalog [data-item="'+m.name+'"]':'.st-basic-item[data-item=text]').hover()
 await page.mouse.down()
 const px=b.x+b.width*x,py=b.y+b.height*y
 await page.mouse.move(px,py,{steps:8})
 await page.mouse.move(px,py)
 await page.locator('.st-drop').waitFor()
 await page.mouse.up()
 await page.locator('.st-drop').waitFor({state:'detached'})
}
function surface(layer:Locator,m:Motion){
 return m.selector.startsWith('[')?layer.and(layer.page().locator(m.selector)):layer.locator(m.selector).first()
}
function effect(root:Locator,m:Motion,id:string){
 return surface(root.locator('[data-layer="'+id+'"]'),m)
}
async function theme(el:Locator,mode:string){
 await el.waitFor({state:'attached'})
 assert.equal(await el.evaluate(n=>n.getAttribute('data-mode')??n.closest('[data-fx-mode]')?.getAttribute('data-fx-mode')),mode)
}
async function paint(el:Locator){
 return el.locator(':scope > .lui-view canvas').evaluate((c:HTMLCanvasElement)=>{
  const pixels=c.getContext('2d')!.getImageData(0,0,c.width,c.height).data
  let hash=0
  for(let i=0;i<pixels.length;i+=7)hash=(Math.imul(hash,31)+pixels[i])|0
  return hash
 })
}
const beam=motions.find(m=>m.name==='BeamCard')!
async function nestedThemes(root:Locator){
 for(const [id,mode] of [['nested','dark'],['through','dark'],['deep','dark'],['reset','light'],['sibling','dark']]){
  await theme(effect(root,beam,id),mode)
 }
}
async function playback(url:string,reduced:boolean){
 const p=await open(url,reduced)
 try{
  const root=p.locator('.lv-viewer')
  await nestedThemes(root)
  for(const m of motions){
   const entry=m.selector.startsWith('[data-fx-enter=')
   const el=effect(root,m,entry?m.name:'stack')
   await theme(el,'dark')
   if(m.test==='pointer'){
    const point=()=>el.evaluate(n=>n.style.getPropertyValue('--lui-x'))
    await el.hover({position:{x:20,y:20}})
    const before=await point()
    await el.hover({position:{x:80,y:54}})
    if(reduced)assert.equal(await point(),before)
    else assert.notEqual(await point(),before)
   }else if(m.test==='canvas'){
    await el.locator(':scope > .lui-view canvas').waitFor()
    await p.waitForTimeout(180)
    const a=await paint(el)
    assert.notEqual(a,0,m.name+' blank')
    await p.waitForTimeout(240)
    assert.equal((await paint(el))===a,reduced,m.name+' reduced='+reduced)
   }else{
    const layer=root.locator('[data-layer="stack"]')
    if(m.name==='HoverLift'){
     await layer.hover()
     await p.waitForTimeout(350)
     assert.equal(await layer.evaluate(n=>getComputedStyle(n).translate),reduced?'none':'0px -6px')
    }else if(m.name==='PressBounce'){
     await layer.hover()
     await p.mouse.down()
     await p.waitForTimeout(280)
     assert.equal(await layer.evaluate(n=>getComputedStyle(n).scale),reduced?'none':'0.96')
     await p.mouse.up()
    }
    const started=(await (entry?el:layer).getAttribute('data-started')||'').split(' ')
    for(const name of m.animations??[])assert.equal(started.includes(name),!reduced,name+' reduced='+reduced)
   }
  }
  const stack=root.locator('[data-layer="stack"]')
  assert.equal((await stack.getAttribute('data-started')||'').includes('ls-fade-scale-rise'),!reduced)
  if(!reduced){
   await p.getByRole('button',{name:'暂停动效'}).click()
   await p.waitForTimeout(100)
   const loops=()=>stack.evaluate(n=>n.getAnimations({subtree:true})
    .filter((a):a is CSSAnimation=>a instanceof CSSAnimation&&a.effect?.getTiming().iterations===Infinity)
    .map(a=>[a.animationName,a.playState]))
   const paused=await loops()
   assert(paused.length>=6)
   assert(paused.every(([,state])=>state==='paused'),JSON.stringify(paused))
   await p.getByRole('button',{name:'继续播放动效'}).click()
   await p.waitForTimeout(100)
   assert.equal((await loops()).filter(([,state])=>state==='running').length,paused.length)
  }
  await p.screenshot({path:dir+(reduced?'reduced':'playing')+'.png'})
 }finally{await p.close()}
}
try{
 await click('新建空白画板')
 await page.locator('.st-basic-item[data-item=frame]').click()
 const raw=await json()
 const base=raw.schema===2?raw.pages[0].board:raw
 const seed=base.layers[0]
 await click('精修')
 const defaults:Layer['effects']={}
 for(const mode of ['light','dark']){
  const background=mode==='dark'?'#17192b':'#ffffff'
  const opposite=mode==='dark'?'light':'dark'
  const board={...base,background,layers:[{...seed,id:'target',x:400,y:480,w:620,h:340,fill:mode==='dark'?'#ffffff':'#17192b'}]}
  for(const [i,m] of motions.entries()){
   await upload(board)
   await drop(m,.5,.26)
   await theme(surface(paper.locator('.ls-layer').last(),m),mode)
   await drop(m,.5,.70)
   await theme(effect(paper,m,'target'),opposite)
   const saved=await json()
   const layers=saved.schema===1?saved.layers:saved.pages[0].board.layers
   assert.equal(layers.length,2)
   assert(layers.every(n=>n.effects[m.name]?.enabled===true))
   if(m===beam){
    const card=layers.find(n=>n.id!=='target')
    assert(card)
    assert.equal(card.mode,mode)
    assert.equal(card.fill,background)
    assert.equal(card.stroke,mode==='dark'?'#2d3250':'#d7dcf0')
   }
   defaults[m.name]=layers[0].effects[m.name]
   await page.screenshot({path:dir+mode+'-'+i+'.png'})
  }
 }
 // Drop into two transparent frames. The board deliberately contrasts with the ancestor.
 for(const [background,fill,mode,ink] of [
  ['#ffffff','#151625','dark','#ffffff'],
  ['#151625','#ffffff','light','#202331'],
  ['#151625','transparent','dark','#ffffff']
 ]){
  const frame={...seed,x:0,y:0,w:680,h:420,fill:'transparent'}
  await upload({...base,background,layers:[
   {...frame,id:'outer',x:380,y:240,fill},
   {...frame,id:'middle',parent:'outer'},
   {...frame,id:'inner',parent:'middle'}
  ]})
  await drop(beam,.5,.5)
  await theme(effect(paper,beam,'inner'),mode)
  await drop('text',.5,.5)
  const saved=await json()
  assert(saved.schema===1)
  assert.equal(saved.layers.length,4)
  const text=saved.layers.find(n=>n.kind==='text')
  assert.equal(text?.parent,'inner')
  assert.equal(text?.ink,ink)
  const inner=saved.layers.find(n=>n.id==='inner')
  assert.equal(inner?.fill,'transparent')
  assert.deepEqual(inner?.effects.BeamCard,defaults.BeamCard)
 }
 for(const [name,keys] of presets){
  for(const existing of [false,true]){
   await upload({...base,layers:[]})
   if(existing)await page.locator('.st-basic-item[data-item=frame]').click()
   await click('动效')
   await page.locator('.st-fx-presets').getByRole('button',{name,exact:true}).click()
   const saved=await json()
   assert(saved.schema===1)
   assert.equal(saved.layers.length,1)
   assert.deepEqual(Object.keys(saved.layers[0].effects).sort(),[...keys].sort(),name)
   if(!existing&&name==='柔和入场'){
    await click('预览')
    const host=page.locator('.lv-viewer .ls-layer').first()
    await host.waitFor()
    await page.mouse.move(1,1)
    await host.evaluate(n=>Promise.all(n.getAnimations().filter(a=>a instanceof CSSAnimation&&a.animationName==='ls-fade-rise').map(a=>a.finished)))
    await host.hover()
    await page.waitForTimeout(350)
    assert.equal(await host.evaluate(n=>getComputedStyle(n).translate),'0px -6px')
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.equal(await host.evaluate(n=>getComputedStyle(n).translate),'none')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await click('退出预览')
   }
   await click('撤销')
   const undone=await json()
   assert(undone.schema===1)
   assert.equal(undone.layers.length,Number(existing))
   if(existing)assert.deepEqual(undone.layers[0].effects,{})
  }
 }
 const legacy=structuredClone(defaults)
 delete legacy.BeamCard.intensity
 const layer=(id:string,x:number,intensity:number)=>({...seed,id,name:id,x,y:580,w:330,h:150,fill:'#ffffff',effects:{BeamCard:{...defaults.BeamCard,intensity}}})
 // The first 24 levels render recursively. Test inheritance across the boundary,
 // an opaque reset inside the flattened subtree and isolation of its sibling.
 const child=(id:string,parent:string,fill='transparent'):Layer=>({
  ...seed,id,parent,name:id,x:0,y:0,w:96,h:48,fill,border:0,effects:{}
 })
 const lit=(id:string,parent:string)=>({...child(id,parent),effects:{BeamCard:defaults.BeamCard}})
 const chain=Array.from({length:24},(_,i)=>child('level'+i,i?'level'+(i-1):'nested'))
 const board:Board={...base,title:'动效检查',background:'#ffffff',layers:[
  {...seed,id:'stack',name:'动效容器',x:320,y:96,w:800,h:400,fill:'#151625',effects:legacy},
  {...seed,id:'nested',parent:'stack',name:'透明子层',x:40,y:40,w:240,h:120,fill:'transparent',note:'透明子层追光',effects:{BeamCard:defaults.BeamCard}},
  lit('through','nested'),...chain,lit('deep','level23'),
  child('white','level23','#ffffff'),lit('reset','white'),lit('sibling','level23'),
  ...['FadeRise','ScaleReveal'].map((name,i)=>({...seed,id:name,name,x:30,y:96+i*200,w:230,h:160,fill:'#151625',effects:{[name]:defaults[name]}})),
  layer('off',320,0),{...layer('full',790,1),note:'悬停时高亮'},
  {...layer('hidden',0,0),hidden:true},{...layer('disabled',0,0),effects:{BeamCard:{...defaults.BeamCard,enabled:false,intensity:0}}}
 ]}
 for(const schema of [1,2] as const){
  const project={schema:2 as const,links:[{page:'home',layer:'stack',trigger:'hover',action:'toggle',target:'full'}],id:'original',title:'旧项目',brief:'检查动效',activePageId:'home',pages:[{id:'home',board},{id:'other',board:{...base,title:'详情',layers:[]}}]}
  await upload(schema===1?board:project)
  const saved=await json()
  assert.equal(saved.schema,schema)
  const layers=saved.schema===1?saved.layers:saved.pages[0].board.layers
  assert.deepEqual(layers[0].effects,legacy)
  await nestedThemes(paper)
  assert.equal(layers.find(n=>n.id==='deep')?.parent,'level23')
  for(const [id,alpha] of [['stack','0.78'],['off','0'],['full','1']]){
   assert.equal(await effect(paper,motions.find(m=>m.name==='BeamCard')!,id).evaluate(n=>n.style.getPropertyValue('--lui-beam-alpha')),alpha)
  }
  await click('导出')
  const hints=await page.locator('.st-handoff-hints').innerText()
  if(schema===1)assert.match(hints,/动效容器（悬停）/)
  else assert.doesNotMatch(hints,/动效容器（悬停）/,'valid hover link already explains the trigger')
  assert.match(hints,/动效容器（点击）/)
  assert.match(hints,/off 有动效参数为零/)
  assert.doesNotMatch(hints,/hidden|disabled|full/)
  if(schema===2){
   const files=unzipSync(await download('下载 AI 任务包'))
   const task=strFromU8(files['TASK.md'])
   for(const m of motions)assert(task.includes(m.name),m.name+' missing from TASK')
   fs.writeFileSync(dir+'preview.html',files['preview.html'])
  }
  await close()
 }
 await click('动效')
 for(const width of [1280,390,320]){
  await page.setViewportSize({width,height:860})
  if(width<1050){await click('属性与标注');await click('动效')}
  await page.locator('.st-effects-catalog [data-item=BeamCard]').waitFor()
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:dir+width+'.png'})
  if(width<1050)await click('收起属性栏')
 }
 for(const reduced of [false,true])await playback(pathToFileURL(dir+'preview.html').href,reduced)
 assert.deepEqual(errors,[])
 console.log('PASS motion matrix',motions.length,'light/dark, nested inheritance, text and card defaults, attach, presets, undo, legacy JSON, audit, ZIP, pointer, pause and reduced motion')
}catch(e){await page.screenshot({path:dir+'error.png'});console.error(errors);throw e}
finally{await browser.close();server?.close()}
