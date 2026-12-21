import fs from 'node:fs'
import path from 'node:path'
export const kinds=['react','vanilla'] as const
export type Kind=typeof kinds[number]

export function copyExample(parent:string,kind:Kind,legacy=false){
 const dst=path.join(parent,kind),src=path.resolve('examples',kind)
 fs.mkdirSync(dst,{recursive:true})
 const pkg=JSON.parse(fs.readFileSync(path.join(src,'package.json'),'utf8'))
 delete pkg.dependencies['@long/ui']
 fs.writeFileSync(path.join(dst,'package.json'),JSON.stringify(pkg,null,2)+'\n')
 const files=kind==='react'?['tsconfig.json','index.html','demo.css','app.tsx','data.ts']:['tsconfig.json','public/index.html','public/demo.css','src/app.ts','src/data.ts','server.ts']
 for(const file of files){
  fs.mkdirSync(path.dirname(path.join(dst,file)),{recursive:true})
  fs.copyFileSync(path.join(src,file),path.join(dst,file))
 }
 if(legacy){
  // This fixture stays on the public API shared with 0.1.x throughout the upgrade.
  const config="const options=[{label:'地图',value:'map'},{label:'图库',value:'photos'}]"
  if(kind==='react'){
   fs.writeFileSync(path.join(dst,'app.tsx'),[
    "import {useState} from 'react'",
    "import {createRoot} from 'react-dom/client'",
    "import {SegmentedControl} from '@long/ui/react'",
    "import {version} from '@long/ui/package.json'",
    "import '@long/ui/styles.css'",
    config,
    "function Demo(){const [v,set]=useState('map');return <><h1>{version}</h1><SegmentedControl value={v} onChange={set} options={options} label='视图'/></>}",
    "createRoot(document.querySelector('main')!).render(<Demo/>)"
   ].join('\n'))
  }else{
   fs.unlinkSync(path.join(dst,'src/data.ts'))
   fs.writeFileSync(path.join(dst,'src/app.ts'),[
    "import {createSegmentedControl} from '@long/ui/vanilla'",
    config,
    "const h=document.createElement('h1')",
    "h.textContent=(await fetch('./long-ui/version.json').then(r=>r.json())).version",
    "document.body.append(h,createSegmentedControl({label:'视图',value:'map',options}))"
   ].join('\n'))
   const file=path.join(dst,'public/index.html')
   fs.writeFileSync(file,fs.readFileSync(file,'utf8').replace('"@long/ui":','"@long/ui/vanilla":'))
  }
 }
 return dst
}

export async function temporary<T>(run:(dir:string)=>Promise<T>){
 const base=path.resolve('output')
 fs.mkdirSync(base,{recursive:true})
 const root=fs.realpathSync(base)
 const dir=fs.mkdtempSync(path.join(root,'trial-'))
 try{return await run(dir)}
 finally{
  // Remove only the unique directory this invocation just created.
  const resolved=fs.realpathSync(dir)
  if(resolved!==dir||path.dirname(resolved)!==root||!/^trial-[a-z0-9]{6}$/i.test(path.basename(resolved)))throw Error('临时目录位置已改变 '+resolved)
  fs.rmSync(resolved,{recursive:true,maxRetries:4,retryDelay:300})
 }
}
