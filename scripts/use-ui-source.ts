import {pack} from './release.ts'
import {temporary} from './sandbox.ts'
import {install} from './use-ui.ts'

export async function installSource(project:string,assets?:string){
 if(!project)throw Error('用法 pnpm use-ui-source <独立项目路径> [静态目录]')
 return temporary(async dir=>{
  const {version}=pack(dir)
  return install(project,version,assets,dir,false,'source')
 })
}
if(import.meta.main)await installSource(process.argv[2],process.argv[3])
