import express from 'express'
import {randomUUID} from 'node:crypto'
import {join} from 'node:path'
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {z} from 'zod'
import {categories,pictureSets,starterPictureSets,topicsFor,topicIds,type LibraryEntry,type LibraryWording,type Lang,type CategoryLabels} from '../shared'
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
type Item={translations?:Record<Lang,LibraryWording>;id:string;data:z.infer<typeof fields>;frames?:string[];titles?:Record<Lang,string>}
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

function bilingual(read:(lang:Lang)=>LibraryWording){
 return {en:read('en'),'pt-PT':read('pt-PT')}
}
function entries(bank:Bank,lang:Lang){
 const list:LibraryEntry[]=[]
 for(const q of bank.values()){
  const translations=bilingual(l=>{
   const t=q.translations[l]
   return {title:t.prompt,answers:q.translations.en.options.map(o=>t.options.find(x=>x.id===o.id)!.text),detail:t.explanation}
  })
  list.push({kind:'text',id:q.id,category:q.category,alsoIn:q.alsoIn,difficulty:q.difficulty,translations,...translations[lang],correct:q.translations.en.options.findIndex(o=>o.id===q.correctOptionId),topic:topicIds.find(tag=>q.tags.includes(tag))})
 }
 const {cards,frames}=pictures(bank)
 for(const c of cards.values()){
  const translations=c.translations??bilingual(l=>({title:c[l],answers:[c[l]],detail:''}))
  list.push({kind:'picture',id:c.id,alsoIn:c.alsoIn,customized:c.customized,translations,...translations[lang],category:c.category,difficulty:c.difficulty,image:'data:image/png;base64,'+frames[c.id][7],correct:0})
 }
 for(const id of socialIds){
  if(bank.deleted?.has(id))continue
  const translations=bilingual(l=>{
   const q=ballot(id,l,true)
   return {title:q.text,answers:q.options,detail:''}
  })
  list.push({kind:'social',id,translations,...translations[lang],category:'social',alsoIn:ballotCategories(id),difficulty:'',correct:-1})
 }
 return list
}
export function mountLibrary(web:express.Express,bank:Bank,contentRoot:string|null,changed:()=>void,inUse:(id:string)=>boolean,gameActive:()=>boolean){
 const directory=contentRoot&&join(contentRoot,'library')
 const {cards,frames}=pictures(bank)
 function insert({id,data:d,frames:images,titles,translations}:Item){
  const {category,difficulty}=d
  if(d.kind==='picture'){
   const words=translations??bilingual(l=>{
    const title=titles?.[l]??d.title
    return {title,answers:[title,...d.wrong??[]],detail:d.prompt}
   })
   const card:Picture={id,category,alsoIn:d.alsoIn,difficulty,en:words.en.title,'pt-PT':words['pt-PT'].title,icon:'',translations:words,customized:true}
   cards.set(id,card)
   frames[id]=images!
  }else{
   const original=bank.get(id)
   const ids=original?.translations.en.options.map(o=>o.id)??['0','1','2','3']
   function translate(t:LibraryWording,correct:number){
    return {prompt:t.title,options:t.answers.map((text,i)=>({text,id:ids[i]})),explanation:t.detail||t.answers[correct]}
   }
   const tags=original?.tags.filter(tag=>!topicIds.some(topic=>topic===tag))??[]
   if(d.topic)tags.push(d.topic)
   bank.set(id,{...original,id,category,alsoIn:d.alsoIn,difficulty,type:'multiple_choice',tags,correctOptionId:ids[d.correct],
    translations:{en:translate(translations?.en??d,d.correct),'pt-PT':translate(translations?.['pt-PT']??d,d.correct)}})
  }
 }
 if(directory&&existsSync(directory)){
  for(const name of readdirSync(directory).sort()){
   if(/^(user-[\da-f-]+|pic-[\w-]+)\.json$/.test(name))insert(JSON.parse(readFileSync(join(directory,name),'utf8')))
  }
 }
 // Keep category edits separate from the bilingual originals and user question files.
 type Catalog={deleted?:string[];edits?:Record<string,Item>;labels:CategoryLabels;assignments:Record<string,z.infer<typeof membership>>}
 const catalogFile=directory&&join(directory,'categories.json')
 let catalog:Catalog=catalogFile&&existsSync(catalogFile)?JSON.parse(readFileSync(catalogFile,'utf8')):{labels:{},assignments:{}}
 bank.customCategories=catalog.labels
 function remove(id:string){
  bank.delete(id)
  cards.delete(id)
  delete frames[id]
 }
 const deleted=new Set(catalog.deleted)
 bank.deleted=deleted
 for(const id of deleted)remove(id)
 for(const edit of Object.values(catalog.edits??{}))if(!deleted.has(edit.id))insert(edit)
 for(const [id,value] of Object.entries(catalog.assignments)){
  const q=bank.get(id)
  if(q)Object.assign(q,value)
 }
 function commit(next:Catalog){
  if(directory&&catalogFile){
   mkdirSync(directory,{recursive:true})
   writeFileSync(catalogFile+'.tmp',JSON.stringify(next,null,2)+'\n')
   renameSync(catalogFile+'.tmp',catalogFile)
  }
  catalog=next
  bank.customCategories=next.labels
 }
 function valid(value:z.infer<typeof membership>,picture=false){
  const ids=[value.category,...value.alsoIn??[]]
  const builtins=picture?pictureSets:categories
  return new Set(ids).size===ids.length&&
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
 web.get(path,(req,res)=>{res.set('X-Library-Storage',directory?'project':'memory').json(entries(bank,req.query.lang==='pt-PT'?'pt-PT':'en'))})
 web.get(path+'/categories',(_req,res)=>{res.json(catalog.labels)})
 web.delete(path+'/:id',(req,res)=>{
  const id=req.params.id
  if(typeof id!=='string'){res.sendStatus(400);return}
  const card=cards.get(id)
  if(deleted.has(id)||(!card&&!bank.has(id)&&!socialIds.includes(id))){res.sendStatus(404);return}
  // Active games can draw from the entire bank when a new category is chosen.
  if(gameActive()){res.sendStatus(423);return}
  if(card&&Object.hasOwn(starterPictureSets,card.category)&&[...cards.values()].filter(c=>c.category===card.category).length<=4){res.sendStatus(409);return}
  const assignments={...catalog.assignments},edits={...catalog.edits}
  delete assignments[id]
  delete edits[id]
  commit({...catalog,assignments,edits,deleted:[...deleted,id]})
  deleted.add(id)
  remove(id)
  if(directory&&/^(user-[\da-f-]+|pic-[\w-]+)$/.test(id)){
   const file=join(directory,id+'.json')
   try{if(existsSync(file))unlinkSync(file)}catch{console.warn('Could not clean up deleted library entry',id)}
  }
  changed()
  res.sendStatus(204)
 })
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
  const existingText=typeof req.params.id==='string'?bank.get(req.params.id):undefined
  if(req.method==='PUT'&&!(d.kind==='picture'?previous:existingText)){res.sendStatus(404);return}
  if((d.kind==='text'&&d.topic&&![d.category,...d.alsoIn??[]].some(id=>topicsFor(id).includes(d.topic!)))||!valid(d,d.kind==='picture')){
   res.sendStatus(400);return
  }
  const item:Item={id:previous?.id??existingText?.id??'user-'+Date.now()+'-'+randomUUID(),data:d}
  const localized=req.body.translations
  if(localized!==undefined){
   const wording=d.kind==='text'
    ?z.object({title:z.string().trim().min(1).max(160),answers:z.array(label).length(4),detail:z.string().trim().max(220)})
    :z.object({title:label,answers:z.array(label).min(1).max(4),detail:z.string().trim().max(120)})
   const result=z.object({en:wording,'pt-PT':wording}).safeParse(localized)
   if(!result.success){res.sendStatus(400);return}
   item.translations=result.data
  }else if(d.kind==='picture'){
   const lang=req.query.lang==='pt-PT'?'pt-PT':'en'
   item.translations=bilingual(l=>{
    const title=previous&&d.title===previous[lang]?previous[l]:d.title
    return {title,answers:[title,...d.wrong??[]],detail:d.prompt}
   })
  }
  const versions=item.translations?Object.values(item.translations):[d as LibraryWording]
  for(const {title,answers} of versions){
   if((d.kind==='picture'&&(answers[0]!==title||![1,4].includes(answers.length)))||
    new Set(answers.map(s=>s.toLowerCase())).size!==answers.length){res.sendStatus(400);return}
  }
  if(d.kind==='picture'){
   try{
    item.frames=previous&&req.body.image===undefined?frames[previous.id]:await uploadFrames(req.body.image)
   }catch{res.sendStatus(422);return}
   if(previous&&!cards.has(previous.id)){res.sendStatus(404);return}
   if(previous&&inUse(previous.id)){res.sendStatus(423);return}
   if(previous&&previous.category!==d.category&&Object.hasOwn(starterPictureSets,previous.category)&&[...cards.values()].filter(c=>c.category===previous.category).length<=4){
    res.sendStatus(400);return
   }
  }
  const titles=versions.map(v=>v.title.toLowerCase())
  const duplicate=d.kind==='picture'?[...cards.values()].some(c=>c.id!==item.id&&c.category===d.category&&[c.en,c['pt-PT']].some(n=>titles.includes(n.toLowerCase()))):
   [...bank.values()].some(q=>q.id!==item.id&&Object.values(q.translations).some(t=>titles.includes(t.prompt.toLowerCase())))
  if(duplicate){res.sendStatus(409);return}
  if(existingText){
   const assignments={...catalog.assignments}
   delete assignments[item.id]
   commit({...catalog,assignments,edits:{...catalog.edits,[item.id]:item}})
  }else if(directory){
   mkdirSync(directory,{recursive:true})
   const dest=join(directory,item.id+'.json')
   writeFileSync(dest+'.tmp',JSON.stringify(item,null,2)+'\n',{flag:'wx'})
   renameSync(dest+'.tmp',dest)
  }
  insert(item)
  changed()
  res.status(previous||existingText?200:201).json({id:item.id})
 }
}
