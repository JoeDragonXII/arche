import {z} from 'zod'
import {actions,validLinks,type Link} from './interactions'
import {uid} from './catalog'
import {readBoard,type Board,type Layer} from './schema'

export interface DesignDocument {
 schema:2
 id:string
 title:string
 brief:string
 pages:{id:string;board:Board}[]
 links?:Link[]
 activePageId:string
}

export type SavedBlock={id:string;name:string;layers:Layer[];assets:Board['assets']}

export function single(board:Board,id=uid()):DesignDocument {
 const page={id:uid(),board}
 return {schema:2,id,title:board.title,brief:'',pages:[page],activePageId:page.id}
}
export function activeBoard(design:DesignDocument){
 return design.pages.find(p=>p.id===design.activePageId)!.board
}
const id=z.string().regex(/^[a-z0-9_-]{1,81}$/i)
const link=z.strictObject({
 page:id,layer:id,trigger:z.enum(['click','hover']),
 action:z.enum(Object.keys(actions) as [Link['action'],...Link['action'][]]),target:id.optional(),
 note:z.string().max(400).optional()
})
const envelope=z.strictObject({
 schema:z.literal(2),id,links:z.array(link).optional(),title:z.string().max(100),brief:z.string().max(4000),
 pages:z.array(z.strictObject({id,board:z.unknown()})).min(1),activePageId:id
})
export function readDesign(value:unknown):DesignDocument {
 if((value as {schema?:number}|null)?.schema!==2)return single(readBoard(value))
 const result=envelope.safeParse(value)
 if(!result.success)throw Error('项目格式有误，请检查页面和文件版本')
 const design=result.data
 const ids=new Set(design.pages.map(p=>p.id))
 if(ids.size!==design.pages.length||!ids.has(design.activePageId))throw Error('页面标识重复或当前页面不存在')
 const doc={...design,pages:design.pages.map(p=>({id:p.id,board:readBoard(p.board)}))}
 if(validLinks(doc).length!==(doc.links?.length??0))throw Error('交互连线重复或目标无效')
 return doc
}

export function freshLayers(source:Layer[]){
 const keys=new Map(source.map(n=>[n.id,uid()]))
 return structuredClone(source).map(n=>({...n,id:keys.get(n.id)!,parent:n.parent?keys.get(n.parent)??null:null}))
}
