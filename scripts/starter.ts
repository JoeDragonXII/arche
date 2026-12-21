import path from 'node:path'
import fs from 'node:fs'
import {install,latest,pnpm} from './use-ui.ts'

export function starter(project:string,version=latest(),releases='releases',quiet=false){
 if(!project)throw Error('用法 pnpm starter <新目录> [版本号]')
 const dest=path.resolve(project)
 if(fs.existsSync(dest))throw Error('请选择尚未创建的目录，已有项目可用 pnpm use-ui')
 const [major,minor]=version.split('.').map(Number)
 if(!/^\d+\.\d+\.\d+$/.test(version)||major===0&&minor<2||!fs.existsSync(path.join(releases,'long-ui-'+version+'.tgz')))throw Error('请选择 releases 里包含 MapCard 的版本（从 0.2.0 开始）')
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.mkdirSync(dest)
 fs.cpSync('templates/typescript',dest,{recursive:true,force:false,errorOnExist:true,filter:src=>!['node_modules','dist','vendor','pnpm-lock.yaml'].includes(path.basename(src))})
 fs.writeFileSync(path.join(dest,'.gitignore'),'node_modules/\ndist/\n*.local\n',{flag:'wx'})
 install(dest,version,undefined,releases,quiet)
 pnpm(dest,['--ignore-workspace','run','build'],quiet)
 if(!quiet)console.log('新项目构建完成。进入 '+dest+' 后运行 pnpm dev。')
 return dest
}
if(import.meta.main)starter(process.argv[2],process.argv[3])
