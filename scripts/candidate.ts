import {chromium} from 'playwright'
import {pack} from './release.ts'
import {install} from './use-ui.ts'
import {copyExample,kinds,temporary} from './sandbox.ts'
import {consumers} from './consumers.ts'
await temporary(async dir=>{
 const {version}=pack(dir)
 for(const kind of kinds){
  const base=copyExample(dir,kind)
  install(base,version,kind==='vanilla'?'public':undefined,dir,true)
 }
 const browser=await chromium.launch()
 try{await consumers(browser,version,dir,dir)}
 finally{await browser.close()}
})
