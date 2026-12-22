import express from 'express'
import {randomUUID} from 'node:crypto'
import {dirname,join} from 'node:path'
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {z} from 'zod'
import {categories,pictureSets,topicsFor,topicIds,type LibraryEntry,type Lang,type CategoryLabels} from '../shared'
import {type Bank} from './content'
import {pictures,type Picture} from './pictures'
import {makeFrames,uploadSide} from './render'
import {socialIds,ballot,ballotCategories} from './ballots'

const label=z.string().trim().min(1).max(56)
const membership=z.object({category:z.string(),alsoIn:z.array(z.string()).optional()})
const base=membership.extend({difficulty:z.enum(['easy','medium','hard'])})
const fields=z.discriminatedUnion('kind',[
 base.extend({kind:z.literal('text'),title:z.string().trim().min(1).max(160),answers:z.array(label).length(4),correct:z.number().int().min(0).max(3),detail:z.string().trim().max(220),topic:z.enum(topicIds).optional()}),
 base.extend({kind:z.literal('picture'),title:label,prompt:z.string().trim().max(120),wrong:z.array(label).length(3).optional()})
])
type Item={id:string;data:z.infer<typeof fields>;frames?:string[];titles?:Record<Lang,string>}
async function uploadFrames(image:unknown){
 if(typeof image!=='string')throw Error('Missing picture')
 const bytes=Buffer.from(image,'base64')
 if(bytes.length>5*1024*1024)throw Error('Picture too large')
 const img=sharp(bytes,{limitInputPixels:25000000,failOn:'error'})
 const meta=await img.metadata()
 if(!['jpeg','png','webp'].includes(meta.format||'')||(meta.pages||1)>1)throw Error('Unsupported picture')
 const full=await img.rotate().resize(uploadSide,uploadSide,{fit:'contain',background:'#00000000'}).png().toBuffer()
 return makeFrames(full)
}

function entries(bank:Bank,lang:Lang){
 const list:LibraryEntry[]=[]
 for(const q of bank.values()){
  const t=q.translations[lang]
  list.push({kind:'text',id:q.id,category:q.category,alsoIn:q.alsoIn,difficulty:q.difficulty,title:t.prompt,answers:t.options.map(o=>o.text),correct:t.options.findIndex(o=>o.id===q.correctOptionId),detail:t.explanation,topic:topicIds.find(tag=>q.tags.includes(tag))})
 }
 const {cards,frames}=pictures(bank)
 for(const c of cards.values()){
  list.push({kind:'picture',id:c.id,alsoIn:c.alsoIn,customized:c.customized,title:c[lang],category:c.category,difficulty:c.difficulty,image:'data:image/png;base64,'+frames[c.id][7],answers:[c[lang],...c.wrong??[]],correct:0,detail:c.prompt||''})
 }
 for(const id of socialIds){
  const q=ballot(id,lang,true)
  list.push({kind:'social',id,title:q.text,category:'social',alsoIn:ballotCategories(id),difficulty:'',answers:q.options,correct:-1,detail:''})
 }
 return list
}
export function mountLibrary(web:express.Express,bank:Bank,file:string|undefined,changed:()=>void,inUse:(id:string)=>boolean){
 const directory=file===':memory:'?null:join(dirname(file||'.buzzamos/data.db'),'library')
 const {cards,frames}=pictures(bank)
 function insert({id,data:d,frames:images,titles}:Item){
  const {category,difficulty}=d
  if(d.kind==='picture'){
   const card:Picture={id,category,alsoIn:d.alsoIn,difficulty,en:d.title,'pt-PT':d.title,...titles,icon:'',prompt:d.prompt,wrong:d.wrong,customized:true}
   cards.set(id,card)
   frames[id]=images!
  }else{
   const t={prompt:d.title,options:d.answers.map((text,i)=>({text,id:String(i)})),explanation:d.detail||d.answers[d.correct]}
   bank.set(id,{id,category,alsoIn:d.alsoIn,difficulty,type:'multiple_choice',tags:d.topic?[d.topic]:[],correctOptionId:String(d.correct),translations:{en:t,'pt-PT':t}})
  }
 }
 if(directory&&existsSync(directory)){
  for(const name of readdirSync(directory).sort()){
   if(/^(user-[\da-f-]+|pic-[\w-]+)\.json$/.test(name))insert(JSON.parse(readFileSync(join(directory,name),'utf8')))
  }
 }
 // Keep category edits separate from the bilingual originals and user question files.
 type Catalog={labels:CategoryLabels;assignments:Record<string,z.infer<typeof membership>>}
 const catalogFile=directory&&join(directory,'categories.json')
 let catalog:Catalog=catalogFile&&existsSync(catalogFile)?JSON.parse(readFileSync(catalogFile,'utf8')):{labels:{},assignments:{}}
 bank.customCategories=catalog.labels
 for(const [id,value] of Object.entries(catalog.assignments)){
  const q=bank.get(id)
  if(q)Object.assign(q,value)
 }
 function commit(next:Catalog){
  if(directory&&catalogFile){
   mkdirSync(directory,{recursive:true})
   writeFileSync(catalogFile+'.tmp',JSON.stringify(next))
   renameSync(catalogFile+'.tmp',catalogFile)
  }
  catalog=next
  bank.customCategories=next.labels
 }
 function valid(value:z.infer<typeof membership>,picture=false){
  const ids=[value.category,...value.alsoIn??[]]
  const builtins=picture?pictureSets:categories
  return (!picture||Object.hasOwn(pictureSets,value.category))&&new Set(ids).size===ids.length&&
   ids.every(id=>id!=='all'&&(Object.hasOwn(builtins,id)||Object.hasOwn(catalog.labels,id)))
 }
 const path='/api/library'
 web.use(path,(req,res,next)=>{
  res.set('Cache-Control','no-store')
  const host=req.headers.host
  if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'')||
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host||'')||
    req.headers['x-library']!=='1'||(req.headers.origin&&req.headers.origin!=='http://'+host&&req.headers.origin!=='https://'+host)){
   res.sendStatus(403);return
  }
  next()
 })
 web.get(path,(req,res)=>{res.json(entries(bank,req.query.lang==='pt-PT'?'pt-PT':'en'))})
 web.get(path+'/categories',(_req,res)=>{res.json(catalog.labels)})
 web.post(path+'/categories',express.json(),(req,res)=>{
  const parsed=z.string().trim().min(1).max(40).regex(/^[^\p{Cc}\p{Cf}<>]+$/u).safeParse(req.body?.name)
  if(!parsed.success){res.sendStatus(400);return}
  const name=parsed.data.replace(/\s+/gu,' ')
  const taken=[...Object.values(categories),...Object.values(pictureSets),...Object.values(catalog.labels),
   ['My questions','As minhas perguntas','All categories','Todas as categorias']]
  if(taken.flat().some(n=>n.toLowerCase()===name.toLowerCase())){res.sendStatus(409);return}
  const id='cat-'+randomUUID().replaceAll('-','').slice(0,16)
  commit({...catalog,labels:{...catalog.labels,[id]:[name,name]}})
  changed()
  res.status(201).json({id})
 })
 web.put(path+'/:id/categories',express.json(),(req,res)=>{
  const q=typeof req.params.id==='string'?bank.get(req.params.id):undefined
  if(!q){res.sendStatus(404);return}
  const parsed=membership.safeParse(req.body)
  if(!parsed.success||!valid(parsed.data)){res.sendStatus(400);return}
  const value={category:parsed.data.category,alsoIn:parsed.data.alsoIn??[]}
  commit({...catalog,assignments:{...catalog.assignments,[q.id]:value}})
  Object.assign(q,value)
  changed()
  res.sendStatus(204)
 })
 const json=express.json({limit:'7mb'})
 web.post(path,json,save)
 web.put(path+'/:id',json,save)
 async function save(req:express.Request,res:express.Response){
  const parsed=fields.safeParse(req.body)
  if(!parsed.success){res.sendStatus(400);return}
  const d=parsed.data
  const previous=typeof req.params.id==='string'?cards.get(req.params.id):undefined
  if(req.method==='PUT'&&(!previous||d.kind!=='picture')){res.sendStatus(404);return}
  const names=d.kind==='text'?d.answers:[d.title,...d.wrong??[]]
  if((d.kind==='text'&&d.topic&&![d.category,...d.alsoIn??[]].some(id=>topicsFor(id).includes(d.topic!)))||!valid(d,d.kind==='picture')||
    new Set(names.map(s=>s.toLowerCase())).size!==names.length){res.sendStatus(400);return}
  const item:Item={id:previous?.id??'user-'+Date.now()+'-'+randomUUID(),data:d}
  if(d.kind==='picture'){
   const lang=req.query.lang==='pt-PT'?'pt-PT':'en'
   if(previous&&d.title===previous[lang]){
    // Keep the other language's answer when only the picture or choices changed.
    const other=previous[lang==='en'?'pt-PT':'en']
    if(d.wrong?.some(w=>other.toLowerCase()===w.toLowerCase())){res.sendStatus(400);return}
    item.titles={en:previous.en,'pt-PT':previous['pt-PT']}
   }
   try{
    item.frames=previous&&req.body.image===undefined?frames[previous.id]:await uploadFrames(req.body.image)
   }catch{res.sendStatus(422);return}
   if(previous&&inUse(previous.id)){res.sendStatus(423);return}
   if(previous&&previous.category!==d.category&&[...cards.values()].filter(c=>c.category===previous.category).length<=4){
    res.sendStatus(400);return
   }
  }
  const titles=Object.values(item.titles??{en:d.title}).map(name=>name.toLowerCase())
  const duplicate=d.kind==='picture'?[...cards.values()].some(c=>c.id!==item.id&&c.category===d.category&&[c.en,c['pt-PT']].some(n=>titles.includes(n.toLowerCase()))):
   [...bank.values()].some(q=>Object.values(q.translations).some(t=>t.prompt.toLowerCase()===d.title.toLowerCase()))
  if(duplicate){res.sendStatus(409);return}
  if(directory){
   mkdirSync(directory,{recursive:true})
   const dest=join(directory,item.id+'.json')
   writeFileSync(dest+'.tmp',JSON.stringify(item),{flag:'wx'})
   renameSync(dest+'.tmp',dest)
  }
  insert(item)
  changed()
  res.status(previous?200:201).json({id:item.id})
 }
}
