import express from 'express'
import {createHash} from 'node:crypto'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {unzipSync,zipSync,type Zippable} from 'fflate'
import {z} from 'zod'
import {categoryName,fields,limit,MB,reservedCategories,translated,validAnswers,validCategories} from '../contributions'
import {starterPictureSets,type LibraryEntry} from '../shared'
import {publish,type Host,type Item} from './imports'
import {pictures} from './pictures'
import {ballot,ballotCategories,socialIds} from './ballots'

const api='/api/library/database'
const digest=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex')
const categoryId=z.string().regex(/^cat-[a-f0-9]{16}$/)
const question=z.object({
 id:z.string().max(120).regex(/^[a-z0-9]+-[a-z0-9_-]+$/),
 data:fields,translations:translated(true).or(translated(false)),
 image:z.string().regex(/^images\/[a-z0-9_-]+\.png$/).optional(),
 sha256:z.string().regex(/^[a-f0-9]{64}$/).optional()
})
const schema=z.object({
 format:z.literal('buzzamos-question-database'),version:z.literal(1),
 categories:z.record(categoryId,z.tuple([categoryName,categoryName])),
 questions:z.array(question).max(50000),
 social:z.array(z.object({id:z.string(),categories:z.array(z.string()),en:z.string(),pt:z.string(),answers:z.array(z.string()),answersPT:z.array(z.string())})).max(socialIds.length)
})
type Database=z.infer<typeof schema>
type Row=z.infer<typeof question>
function social(id:string){
 const en=ballot(id,'en',true),pt=ballot(id,'pt-PT',true)
 return {id,categories:ballotCategories(id),en:en.text,pt:pt.text,answers:en.options.sort(),answersPT:pt.options.sort()}
}
function snapshot(host:Host,entries:LibraryEntry[],files?:Zippable):Database{
 const questions:Row[]=[],prompts=[]
 for(const entry of entries){
  const {kind,id,category,alsoIn,difficulty,correct,topic,translations,title,detail,answers}=entry
  if(kind==='social'){prompts.push(social(id));continue}
  const common={category,alsoIn:alsoIn??[],difficulty}
  if(kind==='text'){
   questions.push({id,data:fields.parse({...common,kind,title,answers,correct,detail,topic}),translations})
  }else{
   const image='images/'+id+'.png'
   const bytes=Buffer.from(pictures(host.bank).frames[id][7],'base64')
   if(files)files[image]=[bytes,{level:0}]
   const wrong=answers.length===4?answers.slice(1):undefined
   questions.push({id,data:fields.parse({...common,kind,title,prompt:detail,wrong}),translations,image,sha256:digest(bytes)})
  }
 }
 return schema.parse({format:'buzzamos-question-database',version:1,categories:host.catalog().labels,questions,social:prompts})
}
function read(bytes:Buffer){
 if(!Buffer.isBuffer(bytes)||bytes.length<22)throw Error('Missing ZIP')
 const names=new Set<string>()
 let total=0
 const files=unzipSync(bytes,{filter:f=>{
  if(names.has(f.name)||names.size>50000||!(/^(database\.json|images\/[a-z0-9_-]{1,120}\.png)$/.test(f.name))||
    f.originalSize>(f.name==='database.json'?32:5)*MB||(total+=f.originalSize)>limit||
    ![0,8].includes(f.compression)||(!f.compression&&f.size!==f.originalSize))throw Error('Invalid ZIP entry')
  names.add(f.name)
  return true
 }})
 const database=schema.parse(JSON.parse(new TextDecoder().decode(files['database.json'])))
 const ids=new Set<string>()
 for(const row of database.questions){
  const {id,data,translations,image,sha256}=row
  const picture=data.kind==='picture'
  if(ids.has(id)||id.startsWith('social-')||!validCategories(data,database.categories,picture)||
    !translated(!picture).safeParse(translations).success||
    Object.values(translations).some(t=>!validAnswers(t,picture))||
    (picture?!/^(pic-[a-z0-9_-]+|user-[a-f0-9-]+)$/.test(id):id.startsWith('pic-')))throw Error('Invalid question')
  ids.add(id)
  if(picture){
   if(image!=='images/'+id+'.png'||!files[image]||digest(files[image])!==sha256)throw Error('Missing or damaged image')
   const png=Buffer.from(files[image])
   if(png.length<24||png.toString('hex',0,8)!=='89504e470d0a1a0a'||png.readUInt32BE(16)!==png.readUInt32BE(20)||
     png.readUInt32BE(16)>432)throw Error('Invalid picture size or format')
   names.delete(image)
  }else if(image||sha256)throw Error('Unexpected image')
 }
 if(names.size!==1)throw Error('Unexpected files')
 // Social prompts are built into the game. Only their visibility can change.
 for(const row of database.social){
  if(ids.has(row.id)||!socialIds.includes(row.id)||JSON.stringify(row)!==JSON.stringify(social(row.id)))throw Error('Unknown social prompt')
  ids.add(row.id)
 }
 return {database,files}
}

function plan(host:Host,current:Database,incoming:Database){
 const labels={...current.categories},mapping=new Map<string,string>()
 const normalize=(s:string)=>s.normalize('NFC').toLowerCase()
 for(const [id,pair] of Object.entries(incoming.categories)){
  if(pair.some(s=>reservedCategories.includes(normalize(s))))throw Error('Reserved category')
  const existing=Object.keys(labels).find(key=>normalize(labels[key][0])===normalize(pair[0]))
  if(existing)mapping.set(id,existing)
  else if(labels[id])throw Error('Category conflict')
  else labels[id]=pair
 }
 const mapped=(id:string)=>mapping.get(id)??id
 const live=new Map(current.questions.map(row=>[row.id,row]))
 const added:Row[]=[],updates:Row[]=[]
 const restored=incoming.social.filter(row=>host.bank.deleted?.has(row.id)).map(row=>row.id)
 for(const row of incoming.questions){
  const {data,id}=row
  data.category=mapped(data.category)
  data.alsoIn=data.alsoIn?.map(mapped)
  const old=live.get(id)
  if(old&&old.data.kind!==data.kind)throw Error('Different question type')
  if(!old&&!host.bank.deleted?.has(id))added.push(row)
  else if(JSON.stringify(old)!==JSON.stringify(row))updates.push(row)
 }
 const categories=Object.keys(labels).length-Object.keys(current.categories).length
 return {labels,live,added,updates,restored,summary:{categories,added:added.length,updates:updates.length+restored.length,
  total:incoming.questions.length+incoming.social.length,pictures:incoming.questions.filter(row=>row.image).length}}
}

export function mountDatabase(web:express.Express,host:Host,entries:()=>LibraryEntry[]){
 web.get(api,(_req,res)=>{
  const files:Zippable={}
  const db=snapshot(host,entries(),files)
  const json=Buffer.from(JSON.stringify(db))
  const size=db.questions.reduce((n,q)=>n+(q.image?Buffer.byteLength(pictures(host.bank).frames[q.id][7],'base64'):0),json.length)
  if(size>limit||json.length>32*MB){res.sendStatus(413);return}
  files['database.json']=json
  const zip=zipSync(files,{level:1})
  if(zip.length>limit){res.sendStatus(413);return}
  res.attachment('buzzamos-questions.zip').type('application/zip').send(Buffer.from(zip))
 })
 web.post(api,express.raw({type:'application/zip',limit}),async(req,res)=>{
  if(!host.contentRoot){res.sendStatus(403);return}
  const folder=join(host.contentRoot,'library')
  const applying=req.query.apply!==undefined
  if(applying&&host.gameActive()){res.sendStatus(423);return}
  try{
   const {database,files}=read(req.body)
   const current=snapshot(host,entries())
   const fingerprint=()=>digest(JSON.stringify(snapshot(host,entries())))
   const before=digest(JSON.stringify(current))
   const token=digest(before+digest(req.body))
   if(applying&&req.query.apply!==token){res.sendStatus(409);return}
   const {labels,live,added,updates,restored,summary}=plan(host,current,database)
   if(!applying){res.json({...summary,token});return}
   const replace=req.query.replace==='1'
   const selected=replace?[...added,...updates]:added
   const items:Item[]=[]
   const after=new Map(live)
   for(const row of selected)after.set(row.id,row)
   for(const key of Object.keys(starterPictureSets)){
    const matches=(row:Row)=>row.data.kind==='picture'&&row.data.category===key
    const count=[...after.values()].filter(matches).length
    if(count<4&&count<[...live.values()].filter(matches).length)throw Error('Too few pictures')
   }
   for(const {id,data,translations,image,sha256} of selected){
    const item:Item={id,data,translations}
    if(image){
     const old=live.get(id)
     if(old&&old.sha256===sha256)item.frames=pictures(host.bank).frames[id]
     else{
      const png=Buffer.from(files[image])
      item.frames=await host.imageFrames(png)
      item.frames[7]=png.toString('base64')
     }
    }
    items.push(item)
   }
   if(host.gameActive()){res.sendStatus(423);return}
   if(before!==fingerprint()){res.sendStatus(409);return}
   const catalog=host.catalog(),edits={...catalog.edits},assignments={...catalog.assignments}
   const ids=new Set(replace?restored:[])
   const changes=[]
   for(const item of items){
    ids.add(item.id)
    delete assignments[item.id]
    if(item.data.kind==='text')edits[item.id]=item
    else changes.push({path:join(folder,item.id+'.json'),data:JSON.stringify(item)+'\n'})
   }
   const deleted=(catalog.deleted??[]).filter(id=>!ids.has(id))
   mkdirSync(folder,{recursive:true})
   publish(changes,()=>host.commit({...catalog,deleted,labels,edits,assignments}))
   for(const id of ids)host.bank.deleted?.delete(id)
   for(const item of items)host.insert(item)
   host.changed()
   res.json({imported:ids.size,categories:summary.categories})
  }catch(err){
   console.warn('Question database import failed',err instanceof Error?err.message.slice(0,200):'Invalid ZIP')
   res.sendStatus(422)
  }
 })
}
