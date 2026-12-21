import express from 'express'
import {randomUUID} from 'node:crypto'
import {dirname,join} from 'node:path'
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import sharp from 'sharp'
import {z} from 'zod'
import {categories,pictureSets,topicsFor,topicIds,type LibraryEntry,type Lang} from '../shared'
import {type Bank} from './content'
import {pictures,type Picture} from './pictures'
import {makeFrames} from './render'
import {socialIds,ballot} from './ballots'

const label=z.string().trim().min(1).max(56)
const base=z.object({category:z.string(),difficulty:z.enum(['easy','medium','hard'])})
const fields=z.discriminatedUnion('kind',[
 base.extend({kind:z.literal('text'),title:z.string().trim().min(1).max(160),answers:z.array(label).length(4),correct:z.number().int().min(0).max(3),detail:z.string().trim().max(220),topic:z.enum(topicIds).optional()}),
 base.extend({kind:z.literal('picture'),title:label,prompt:z.string().trim().max(120),wrong:z.array(label).length(3).optional()})
])
type Item={id:string;data:z.infer<typeof fields>;frames?:string[]}
function entries(bank:Bank,lang:Lang){
 const list:LibraryEntry[]=[]
 for(const q of bank.values()){
  const t=q.translations[lang]
  list.push({kind:'text',id:q.id,category:q.category,difficulty:q.difficulty,title:t.prompt,answers:t.options.map(o=>o.text),correct:t.options.findIndex(o=>o.id===q.correctOptionId),detail:t.explanation,topic:topicsFor(q.category).find(tag=>q.tags.includes(tag))})
 }
 const {cards,frames}=pictures(bank)
 for(const c of cards.values()){
  list.push({kind:'picture',id:c.id,title:c[lang],category:c.category,difficulty:c.difficulty,image:'data:image/png;base64,'+frames[c.id][7],answers:[c[lang],...c.wrong??[]],correct:0,detail:c.prompt||''})
 }
 for(const id of socialIds){
  const q=ballot(id,lang,true)
  list.push({kind:'social',id,title:q.text,category:'social',difficulty:'',answers:q.options,correct:-1,detail:''})
 }
 return list
}
export function mountLibrary(web:express.Express,bank:Bank,file:string|undefined,changed:()=>void){
 const directory=file===':memory:'?null:join(dirname(file||'.buzzamos/data.db'),'library')
 const {cards,frames}=pictures(bank)
 function insert({id,data:d,frames:images}:Item){
  const {category,difficulty}=d
  if(d.kind==='picture'){
   const card:Picture={id,category,difficulty,en:d.title,'pt-PT':d.title,icon:'',prompt:d.prompt,wrong:d.wrong}
   cards.set(id,card)
   frames[id]=images!
  }else{
   const t={prompt:d.title,options:d.answers.map((text,i)=>({text,id:String(i)})),explanation:d.detail||d.answers[d.correct]}
   bank.set(id,{id,category,difficulty,type:'multiple_choice',tags:d.topic?[d.topic]:[],correctOptionId:String(d.correct),translations:{en:t,'pt-PT':t}})
  }
 }
 if(directory&&existsSync(directory)){
  for(const name of readdirSync(directory).sort()){
   if(/^user-[\da-f-]+\.json$/.test(name))insert(JSON.parse(readFileSync(join(directory,name),'utf8')))
  }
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
 web.post(path,express.json({limit:'7mb'}),async(req,res)=>{
  const parsed=fields.safeParse(req.body)
  if(!parsed.success){res.sendStatus(400);return}
  const d=parsed.data
  const names=d.kind==='text'?d.answers:[d.title,...d.wrong??[]]
  if((d.kind==='text'&&d.topic&&!topicsFor(d.category).includes(d.topic))||d.category==='all'||!Object.hasOwn(d.kind==='text'?categories:pictureSets,d.category)||
    new Set(names.map(s=>s.toLowerCase())).size!==names.length){res.sendStatus(400);return}
  const item:Item={id:'user-'+Date.now()+'-'+randomUUID(),data:d}
  if(d.kind==='picture'){
   try{
    const img=sharp(Buffer.from(req.body.image,'base64'),{limitInputPixels:25000000,failOn:'error'})
    const meta=await img.metadata()
    if(!['jpeg','png','webp'].includes(meta.format||'')||(meta.pages||1)>1)throw Error()
    const full=await img.rotate().resize(144,144,{fit:'contain',background:'#00000000'}).png().toBuffer()
    item.frames=await makeFrames(full)
   }catch{res.sendStatus(422);return}
  }
  const duplicate=d.kind==='picture'?[...cards.values()].some(c=>c.category===d.category&&[c.en,c['pt-PT']].some(n=>n.toLowerCase()===d.title.toLowerCase())):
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
  res.status(201).json({id:item.id})
 })
}
