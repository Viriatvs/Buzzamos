import {unzipSync} from 'fflate'
import {z} from 'zod'
import {categories,pictureSets,topicIds,topicsFor,type LibraryWording} from './shared'
import {situations} from './src/voicePack'

export const MB=1024*1024
export const limit=200*MB
export const starter={format:'buzzamos-creator',version:1,revision:0} as const
const uuid=z.string().uuid().regex(/^[0-9a-f-]+$/)
const label=z.string().trim().min(1).max(56)
export const categoryName=z.string().trim().min(1).max(40).regex(/^[^\p{Cc}\p{Cf}<>]+$/u).transform(s=>s.replace(/\s+/gu,' '))
export const membership=z.object({category:z.string(),alsoIn:z.array(z.string()).optional()})
const base=membership.extend({difficulty:z.enum(['easy','medium','hard'])})
export const fields=z.discriminatedUnion('kind',[
 base.extend({kind:z.literal('text'),title:z.string().trim().min(1).max(160),answers:z.array(label).length(4),correct:z.number().int().min(0).max(3),detail:z.string().trim().max(220),topic:z.enum(topicIds).optional()}),
 base.extend({kind:z.literal('picture'),title:label,prompt:z.string().trim().max(120),wrong:z.array(label).length(3).optional()})
])
export function translated(text:boolean){
 const wording=text
  ?z.object({title:z.string().trim().min(1).max(160),answers:z.array(label).length(4),detail:z.string().trim().max(220)})
  :z.object({title:label,answers:z.array(label).min(1).max(4),detail:z.string().trim().max(120)})
 return z.object({en:wording,'pt-PT':wording})
}
export function validAnswers({title,answers}:LibraryWording,picture:boolean){
 return (!picture||(answers[0]===title&&[1,4].includes(answers.length)))&&new Set(answers.map(s=>s.toLowerCase())).size===answers.length
}
export function validCategories(value:z.infer<typeof membership>,custom:object,picture=false){
 const ids=[value.category,...value.alsoIn??[]]
 return new Set(ids).size===ids.length&&ids.every(id=>id!=='all'&&(Object.hasOwn(picture?pictureSets:categories,id)||Object.hasOwn(custom,id)))
}
export const reservedCategories=[...Object.values(categories),...Object.values(pictureSets),
 ['My questions','As minhas perguntas','All categories','Todas as categorias']].flat().map(x=>x.toLowerCase())
const scenes=new Set(situations(false).flatMap(g=>g.items.map(s=>s.id)))
const name=z.string().trim().min(1).max(64).regex(/^[^\p{Cc}\p{Cf}<>]+$/u)
export const voiceName=name.transform(s=>s.normalize('NFC')).refine(s=>new TextEncoder().encode(s).length<=64&&!['algaraviada','gibberish'].includes(s.toLowerCase()))
const entry=z.object({
 id:uuid,data:fields,translations:translated(false).or(translated(true)),
 image:z.string().regex(/^images\/[0-9a-f-]{36}\.(png|jpg|webp)$/).optional()
}).superRefine(({data,translations,image},ctx)=>{
 const pic=data.kind==='picture'
 if(pic!==!!image||!translated(!pic).safeParse(translations).success||
    Object.values(translations).some(t=>!validAnswers(t,pic))||
    (data.kind==='text'&&data.topic&&![data.category,...data.alsoIn??[]].some(c=>topicsFor(c).includes(data.topic!))))
  ctx.addIssue({code:'custom',message:'Invalid question or answers'})
})
const take=z.object({id:uuid,scene:z.string().refine(s=>scenes.has(s)),name:z.string().trim().min(1).max(255),enabled:z.boolean()})
const voice=z.object({name:voiceName,lang:z.enum(['en','pt-PT']),takes:z.array(take).max(1000)})
export const manifest=z.object({
 format:z.literal(starter.format),version:z.literal(1),id:uuid,revision:z.number().int().positive().safe(),name,author:name,
 categories:z.record(z.string().regex(/^cat-[0-9a-f]{16}$/),categoryName),
 questions:z.array(entry).max(1000),voice:voice.optional()
}).superRefine((p,ctx)=>{
 const names=Object.values(p.categories).map(s=>s.toLowerCase())
 const ids=[...p.questions,...p.voice?.takes??[]].map(q=>q.id)
 if(new Set(ids).size!==ids.length||new Set(names).size!==names.length||names.some(n=>reservedCategories.includes(n)))
  ctx.addIssue({code:'custom',message:'Duplicate ID or category'})
 p.questions.forEach(({data},i)=>{
  if(!validCategories(data,p.categories,data.kind==='picture'))
   ctx.addIssue({code:'custom',path:['questions',i],message:'Invalid category'})
 })
})
export type Package=z.infer<typeof manifest>
export type Entry=Package['questions'][number]
export type Voice=NonNullable<Package['voice']>
export type Assets=Record<string,Uint8Array>
export type Project={pack:Package;assets:Assets}
export type ImportRecord=Pick<Package,'name'|'author'|'revision'> & {date:string;ids:string[];files:string[];voice?:{name:string;lang:string}}
export type Preview={
 id:string;name:string;author:string;revision:number;previous?:number;removed:number;oldTakes:number;
 rows:{title:string;kind:string;action:'add'|'replace'|'duplicate';answers:string[];correct:number;translations?:Entry['translations'];thumbnail?:string}[]
 removedTitles?:string[]
 categories:string[];voice?:{name:string;lang:string;takes:number;scenes:number}
}
export const audioPath=(id:string)=>'recordings/'+id+'.wav'
export function paths(p:Package){
 return [...new Set([...p.questions.flatMap(q=>q.image?[q.image]:[]),...(p.voice?.takes??[]).map(t=>audioPath(t.id))])]
}
export function readManifest(bytes:Uint8Array){
 if(bytes.length>5*MB)throw Error('Package description exceeds 5 MB.')
 const parsed=manifest.safeParse(JSON.parse(new TextDecoder().decode(bytes)))
 if(!parsed.success){
  const issue=parsed.error.issues[0]
  throw Error('Invalid package ('+(issue.path.join('.')||'package.json')+'). '+issue.message)
 }
 return parsed.data
}
export function readArchive(bytes:Uint8Array):Project{
 if(bytes.length<22||bytes.length>limit)throw Error('Choose a Creator ZIP up to 200 MB.')
 let total=0,count=0
 const names=new Map<string,string>()
 const descriptions:string[]=[]
 const files=unzipSync(bytes,{filter:f=>{
  const path=f.name.replaceAll('\\','/')
  if(++count>3000||path.startsWith('/')||path.split('/').includes('..')||/[:\0]/.test(path)||path.length>500)
   throw Error('Invalid ZIP path or too many files.')
  if(path.startsWith('__MACOSX/')||path.endsWith('/')||!/(^|\/)(package\.json|images\/[^/]+|recordings\/[^/]+)$/.test(path))return false
  if(names.has(path)||!Number.isSafeInteger(f.originalSize)||f.originalSize<0||f.originalSize>5*MB||
     (total+=f.originalSize)>limit||(!f.compression&&f.size!==f.originalSize))
   throw Error('Duplicate file or size limit exceeded.')
  names.set(path,f.name)
  if(/(^|\/)package\.json$/.test(path))descriptions.push(path)
  return true
 }})
 if(descriptions.length!==1)throw Error('ZIP one Creator folder containing package.json.')
 const root=descriptions[0].slice(0,-'package.json'.length)
 const pack=readManifest(files[names.get(descriptions[0])!])
 const assets:Assets={}
 for(const path of paths(pack)){
  const file=names.get(root+path)
  if(!file||!files[file]?.length)throw Error('Missing file '+path)
  assets[path]=files[file]
 }
 return {pack,assets}
}
