import express from 'express'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {z} from 'zod'
import {coffeeURL,validBubbleURL,bubbleLimit,bubbleDuration,phraseLimit,type BubbleSettings} from '../shared'

const text=z.string().trim().min(1).max(phraseLimit).regex(/^[^\r\n]+$/)
const phrase=z.object({text,url:z.string().trim().refine(validBubbleURL).optional()}).strict()
// Convert the original plain strings once, keeping explicit link removals intact.
const list=z.array(z.union([phrase,text.transform(text=>
 /^(Buy me a coffee|Paga-me um café)!?$/i.test(text)?{text,url:coffeeURL}:{text}
)])).max(bubbleLimit)
const schema=z.object({
 enabled:z.boolean(),en:list,'pt-PT':list,
 durationSeconds:z.number().min(bubbleDuration.min).max(bubbleDuration.max).default(bubbleDuration.default),
 randomize:z.boolean().default(false)
}).strict()

export function mountBubbles(web:express.Express,root:string|null,guard:express.RequestHandler){
 const file=root&&join(root,'bubbles.json')
 let config:BubbleSettings=file&&existsSync(file)?schema.parse(JSON.parse(readFileSync(file,'utf8'))):schema.parse({
  enabled:true,en:['Buy me a coffee!','New questions added!'],'pt-PT':['Paga-me um café!','Há perguntas novas!']
 })
 web.get('/api/bubbles',(_req,res)=>{
  res.set('Cache-Control','no-store').json(config.enabled?config:{enabled:false,en:[],'pt-PT':[]})
 })
 web.use('/api/admin/bubbles',guard)
 web.get('/api/admin/bubbles',(_req,res)=>{res.json(config)})
 web.put('/api/admin/bubbles',express.json({limit:'256kb'}),(req,res)=>{
  if(!req.headers.origin||req.get('X-Bubbles')!=='1'){res.sendStatus(403);return}
  const parsed=schema.safeParse(req.body)
  if(!parsed.success){res.sendStatus(400);return}
  if(root&&file){
   mkdirSync(root,{recursive:true})
   writeFileSync(file+'.tmp',JSON.stringify(parsed.data,null,2)+'\n')
   renameSync(file+'.tmp',file)
  }
  config=parsed.data
  res.json(config)
 })
}
