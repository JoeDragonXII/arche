import assert from 'node:assert/strict'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from 'playwright'
import {serve,urlFor} from '../examples/vanilla/server.ts'
import {installSource} from './use-ui-source.ts'
import {pack} from './release.ts'
import {install,pnpm} from './use-ui.ts'
import {copyExample,kinds,temporary} from './sandbox.ts'
import {consumers} from './consumers.ts'
await temporary(async dir=>{
 const {version}=pack(dir)
 for(const kind of kinds){
  const base=copyExample(dir,kind)
  install(base,version,kind==='vanilla'?'public':undefined,dir,true)
 }
 const browser=await chromium.launch()
 try{
  await consumers(browser,version,dir,dir)
  // Start with real 0.2.0 consumers. A second package with the same version must
  // resolve to the source artifact without clobbering either old vendor file.
  await temporary(async project=>{
   for(const kind of kinds){
    const react=kind==='react',assets=react?undefined:'public'
    const base=copyExample(project,kind)
    const read=(file:string)=>fs.readFileSync(path.join(base,file),'utf8')
    const hasSeat=()=>JSON.parse(read('node_modules/@long/ui/dist/catalog.json')).components.some((c:{name:string})=>c.name==='SeatPicker')
    const old=install(base,'0.2.0',assets,'releases',true)
    assert(!hasSeat())
    const file=await installSource(base,assets)
    assert(hasSeat())
    assert.match(file,/-source-[a-f0-9]+\.tgz$/)
    assert(read('pnpm-lock.yaml').includes('file:vendor/'+file))
    assert.deepEqual(fs.readFileSync(path.join(base,'vendor',old)),fs.readFileSync(path.join('releases',old)))
    fs.writeFileSync(path.join(base,react?'app.tsx':'src/app.ts'),react?
     "import {createRoot} from 'react-dom/client'\nimport {SeatPicker} from '@long/ui/react'\nimport '@long/ui/styles.css'\ncreateRoot(document.querySelector('main')!).render(<SeatPicker defaultSeat='15A'/>)":
     "import {createSeatPicker} from '@long/ui'\ndocument.querySelector('main')!.append(createSeatPicker({defaultSeat:'15A'}))")
    pnpm(base,['--ignore-workspace','run','build'],true)
    const server=serve(path.join(base,react?'dist':'public'),0)
    await once(server,'listening')
    const page=await browser.newPage({viewport:{width:520,height:640}})
    page.setDefaultTimeout(5000)
    try{
     await page.goto(urlFor(server))
     const picker=page.locator('.lui-seat')
     assert.match(await picker.evaluate(el=>getComputedStyle(el).getPropertyValue('--lui-seat-blue')),/#2563eb/i)
     const selected=()=>picker.locator('[data-seat-id][aria-pressed=true]').getAttribute('data-seat-id')
     assert.equal(await selected(),'15A')
     await picker.locator('[data-seat-id="11F"]').click()
     assert.equal(await selected(),'11F')
     await picker.screenshot({animations:'disabled',path:'output/playwright/'+kind+'-source-seat.png'})
     console.log('PASS',kind,'0.2.0 -> local source, SeatPicker styles and selection')
    }finally{await page.close();server.close()}
   }
  })
 }
 finally{await browser.close()}
})
