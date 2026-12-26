import fs from "node:fs"
import path from "node:path"
import {execFileSync} from "node:child_process"
import {createHash} from "node:crypto"
import {exportBundle,inspectExport} from "../packages/ui/export.ts"

export function pnpm(cwd:string,args:string[],quiet=false){
 if(!process.env.npm_execpath?.toLowerCase().includes('pnpm'))throw Error('请通过 pnpm 运行此命令')
 return execFileSync(process.execPath,[process.env.npm_execpath,...args],{cwd,stdio:quiet?['ignore','pipe','inherit']:'inherit'})
}
export function latest(){
 return String(JSON.parse(fs.readFileSync('catalog.json','utf8')).version)
}
const hash=(f:string)=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')

export function install(project:string,version=latest(),assets?:string,releases='releases',quiet=false,mode:'release'|'source'='release'){
 if(!project||!/^\d+\.\d+\.\d+$/.test(version))throw Error('用法 pnpm use-ui <项目路径> [版本号] [静态目录]')
 const archive='long-ui-'+version+'.tgz',src=path.join(releases,archive)
 const expected=fs.readFileSync(src+'.sha256','utf8').trim().split(/\s+/)[0]
 if(hash(src)!==expected)throw Error('发行包校验失败 '+archive)
 // A local build can share the release version. Never alias its vendor file or lock entry.
 const file=mode==='source'?'long-ui-'+version+'-source-'+expected.slice(0,16)+'.tgz':archive
 const dir=fs.realpathSync(project)
 const manifest=path.join(dir,'package.json'),lock=path.join(dir,'pnpm-lock.yaml')
 const pkg=JSON.parse(fs.readFileSync(manifest,'utf8'))
 if(pkg.name==='@long/ui'||pkg.devDependencies?.['@long/ui']||fs.existsSync(path.join(dir,'pnpm-workspace.yaml')))throw Error('请选择独立消费项目并将 @long/ui 放在 dependencies 中')
 const base=path.join(dir,'node_modules/@long/ui')
 const dest=path.join(dir,'vendor',file)
 const staticDir=assets?path.resolve(dir,assets):undefined
 if(staticDir){
  const relative=path.relative(dir,staticDir)
  if(relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))throw Error('静态目录需位于项目内')
  let cursor=dir
  for(const part of relative.split(path.sep)){
   cursor=path.join(cursor,part)
   if(fs.lstatSync(cursor,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('静态目录不能经过符号链接')
  }
  inspectExport(path.join(staticDir,'long-ui'))
 }
 if(fs.lstatSync(path.dirname(dest),{throwIfNoEntry:false})?.isSymbolicLink())throw Error('vendor 目录不能是符号链接')
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 const fresh=!fs.existsSync(dest)
 if(!fresh&&hash(dest)!==expected)throw Error('已有同名包但内容不同')
 const saved=new Map([manifest,lock].map(f=>[f,fs.existsSync(f)?fs.readFileSync(f):null]))
 pkg.dependencies={...pkg.dependencies,'@long/ui':'file:vendor/'+file}
 if(fresh)fs.copyFileSync(src,dest,fs.constants.COPYFILE_EXCL)
 try{
  fs.writeFileSync(manifest,JSON.stringify(pkg,null,2)+'\n')
  pnpm(dir,['install','--ignore-workspace','--no-frozen-lockfile','--prefer-offline'],quiet)
  if(JSON.parse(fs.readFileSync(path.join(base,'package.json'),'utf8')).version!==version||!fs.readFileSync(lock,'utf8').includes('file:vendor/'+file))throw Error('安装或锁定版本不符')
  if(staticDir)exportBundle(base,staticDir)
  if(!quiet)console.log('已安装 @long/ui@'+version,file,dir)
  return file
 }catch(error){
  for(const [f,data] of saved){
   if(data)fs.writeFileSync(f,data)
   else if(fs.existsSync(f))fs.unlinkSync(f)
  }
  if(fresh&&fs.existsSync(dest)&&hash(dest)===expected)fs.unlinkSync(dest)
  if(saved.get(lock)){
   try{pnpm(dir,['install','--ignore-workspace','--offline','--frozen-lockfile'],quiet)}
   catch{console.warn('清单和锁文件已还原，请检查 node_modules。')}
  }
  throw error
 }
}
if(import.meta.main)install(process.argv[2],process.argv[3],process.argv[4])
