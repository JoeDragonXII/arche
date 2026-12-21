import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {pnpm,latest} from './use-ui.ts'
export function pack(destination:string){
 const dir='packages/ui'
 const {version}=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'))
 if(!/^\d+\.\d+\.\d+$/.test(version)||latest()!==version)throw Error('版本号和 catalog 不匹配，请重新构建')
 const file='long-ui-'+version+'.tgz'
 const output=path.resolve(destination,file)
 fs.mkdirSync(destination,{recursive:true})
 if(fs.existsSync(output)||fs.existsSync(output+'.sha256'))throw Error('此版本已发布，禁止覆盖 '+version)
 pnpm(dir,['pack','--pack-destination',path.resolve(destination)],true)
 const hash=createHash('sha256').update(fs.readFileSync(output)).digest('hex')
 fs.writeFileSync(output+'.sha256',hash+'  '+file+'\n',{flag:'wx'})
 return {output,version,hash}
}
if(import.meta.main){
 if(!fs.existsSync('docs/changes/'+latest()+'.md'))throw Error('请先添加本版本更新记录')
 const {output,hash}=pack('releases')
 console.log('已生成本地版本包',output,hash)
}
