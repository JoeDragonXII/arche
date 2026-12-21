import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {chromium,type Browser} from 'playwright'
import {serve,urlFor} from '../examples/vanilla/server.ts'
import {latest,install,pnpm} from './use-ui.ts'
import {pack} from './release.ts'
import {temporary,kinds,copyExample,type Kind} from './sandbox.ts'

async function verify(browser:Browser,base:string,kind:Kind,version:string){
 const read=(file:string)=>fs.readFileSync(path.join(base,file),'utf8')
 const pkg=JSON.parse(read('package.json'))
 const file='long-ui-'+version+'.tgz'
 assert.equal(pkg.dependencies['@long/ui'],'file:vendor/'+file)
 assert(read('pnpm-lock.yaml').includes('file:vendor/'+file))
 assert.equal(JSON.parse(read('node_modules/@long/ui/package.json')).version,version)
 assert.ok(fs.realpathSync(path.join(base,'node_modules/@long/ui')).startsWith(base+path.sep))
 pnpm(base,['--ignore-workspace','run','build'],true)
 const out=path.join(base,kind==='react'?'dist':'public')
 if(kind==='vanilla'){
  const modern=version===latest()
  assert.equal(JSON.parse(read('public/long-ui/version.json')).version,version)
  for(const file of ['core/nebula/gpu.js','core/maps/coast.js','NOTICES.md']){
   assert.equal(fs.existsSync(path.join(out,'long-ui',file)),modern,file+' '+version)
  }
  assert(!fs.existsSync(path.join(out,'long-ui','react')))
  assert(!fs.existsSync(path.join(base,'node_modules','react')))
 }
 const server=serve(out,0)
 await once(server,'listening')
 const page=await browser.newPage()
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 page.setDefaultTimeout(5000)
 try{
  await page.goto(urlFor(server))
  assert.equal(await page.locator('h1').innerText(),version)
  const b=page.getByRole('button',{name:'图库'})
  await b.click()
  assert.equal(await b.getAttribute('aria-pressed'),'true')
  assert.deepEqual(errors,[])
  console.log('PASS',kind,version,'lock, local package, compile and browser interaction')
 }finally{await page.close();server.close()}
}

await temporary(async dir=>{
 const target=latest()
 const candidate=process.argv.includes('--candidate')
 if(candidate)pack(dir)
 const browser=await chromium.launch()
 try{
  for(const kind of kinds){
   const base=copyExample(dir,kind,true)
   const change=(v:string)=>install(base,v,kind==='vanilla'?'public':undefined,v===target&&candidate?dir:'releases',true)
   const userFile=path.join(base,'public/long-ui/user.txt')
   for(const version of ['0.1.0','0.1.1',target,'0.1.1',target]){
    change(version)
    await verify(browser,base,kind,version)
    if(kind==='vanilla'){
     if(version==='0.1.0')fs.writeFileSync(userFile,'keep',{flag:'wx'})
     assert.equal(fs.readFileSync(userFile,'utf8'),'keep')
    }
   }
   const snapshot=()=>['package.json','pnpm-lock.yaml','node_modules/@long/ui/package.json'].map(f=>fs.readFileSync(path.join(base,f),'utf8'))
   const stable=snapshot()
   const corrupt=path.join(base,'vendor/long-ui-0.1.0.tgz')
   fs.writeFileSync(corrupt,'incorrect')
   assert.throws(()=>change('0.1.0'),/内容不同/)
   if(kind==='vanilla'){
    const modified=path.join(base,'public/long-ui/core/index.js')
    fs.appendFileSync(modified,'\n// local edit')
    assert.throws(()=>change('0.1.1'),/本地修改/)
    assert(fs.readFileSync(modified,'utf8').endsWith('// local edit'))
    assert.throws(()=>install(base,target,'../outside',candidate?dir:'releases',true),/项目内/)
   }
   assert.deepEqual(snapshot(),stable)
  }
  console.log('PASS version switching, static cleanup, local edits and conflict protection')
 }finally{await browser.close()}
})
