import express from 'express'
import {randomUUID} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {z} from 'zod'
import {validWebURL} from '../shared'
import {avatars,type Avatar} from '../hostSettings'
import type {Room} from './engine'
import {inWindow,makeSpot,sponsorDefaults,type Report,type SponsorConfig,type Spot} from '../sponsors'

const flag=z.boolean(),name=z.string().trim().min(1).max(100)
const int=(min:number,max=100)=>z.number().int().min(min).max(max)
const date=z.union([z.literal(''),z.string().date()])
const file=z.string().regex(/^[a-f0-9-]{36}\.(png|jpg|gif|webp|mp4|webm|mp3|wav|ogg|m4a)$/)
const speaker=z.object({name,avatar:z.custom<Avatar>(v=>typeof v==='string'&&Object.hasOwn(avatars,v))}).optional()
const config=z.object({
 speaker,
 enabled:flag,party:flag,solo:flag,debug:flag,presenter:flag,intro:flag,outro:flag,
 frequency:z.enum(['once','every','custom']),interval:int(2),limit:int(1),minimum:int(3),
 rounds:z.array(int(1)).max(100),imageSeconds:int(5,30),
 campaigns:z.array(z.object({
  speaker,
  id:z.string().uuid(),name,media:file.regex(/\.(png|jpg|gif|webp|mp4|webm)$/),
  url:z.string().trim().refine(url=>!url||validWebURL(url)).optional(),
  seconds:int(5,30),skip:int(0,10),sound:flag,active:flag,weight:int(1),
  lang:z.enum(['en','pt-PT','both']),start:date,end:date
 }).refine(c=>c.skip<=c.seconds&&(!c.end||c.start<=c.end))).max(100),
 takes:z.array(z.object({
  presenter:name,lang:z.enum(['en','pt-PT']),line:z.enum(['intro','return','skip']),
  file:file.regex(/\.(mp3|wav|ogg|m4a|webm)$/),campaign:z.string().uuid().optional()
 })).max(500)
}).refine(c=>new Set(c.campaigns.map(a=>a.id)).size===c.campaigns.length)

export function schedule(c:SponsorConfig,r:Room){
 const n=r.settings.rounds.length
 if(!c.enabled||n<c.minimum||!(r.debug?c.debug:r.singleDevice?c.solo:c.party))return
 const pool=c.campaigns.filter(a=>a.active&&inWindow(a,r.at)&&(a.lang==='both'||a.lang===r.settings.lang))
 const spots:Record<number,Spot>={}
 let last=-1
 for(let i=1;i<n&&pool.length&&Object.keys(spots).length<c.limit;i++){
  if(i-last<2)continue
  if(c.frequency==='once'?i!==Math.ceil(n/2):c.frequency==='every'?i%c.interval!==0:!c.rounds.includes(i))continue
  let pick=Math.random()*pool.reduce((sum,a)=>sum+a.weight,0)
  const index=pool.findIndex(a=>(pick-=a.weight)<0)
  spots[i]=makeSpot(pool.splice(index,1)[0],c,r.settings.lang)
  last=i
 }
 return Object.keys(spots).length?spots:undefined
}

export function mountSponsors(web:express.Express,root:string|null){
 const dir=root&&resolve(root,'sponsors')
 function load<T>(key:string,fallback:T):T{
  if(!dir||!existsSync(join(dir,key)))return fallback
  try{return JSON.parse(readFileSync(join(dir,key),'utf8'))}catch{return fallback}
 }
 function save(key:string,value:unknown){
  if(!dir)return
  mkdirSync(dir,{recursive:true})
  const path=join(dir,key)
  writeFileSync(path+'.tmp',JSON.stringify(value,null,2))
  renameSync(path+'.tmp',path)
 }
 let current=config.safeParse(load('config.json',sponsorDefaults)).data??sponsorDefaults
 const stats=load<Record<string,Report>>('reports.json',{})
 function saveStats(){
  try{save('reports.json',stats)}catch{console.warn('Could not save sponsor statistics')}
 }
 web.get('/api/sponsor-media/:file',(req,res)=>{
  if(!dir||!file.safeParse(req.params.file).success){res.sendStatus(404);return}
  res.set({'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"})
  res.sendFile(join(dir,req.params.file),{immutable:true,maxAge:'1y'})
 })
 web.use('/api/sponsors',(req,res,next)=>{
  if(req.get('X-Sponsors')!=='1'){res.sendStatus(403);return}
  next()
 })
 web.get('/api/sponsors',(_,res)=>{res.set('Cache-Control','no-store').json({config:current,stats})})
 web.post('/api/sponsors/upload',express.raw({type:'application/octet-stream',limit:'40mb'}),async(req,res)=>{
  const ext=String(req.query.ext),id=randomUUID()+'.'+ext
  if(!dir||!file.safeParse(id).success||!Buffer.isBuffer(req.body)||!req.body.length){res.sendStatus(400);return}
  mkdirSync(dir,{recursive:true})
  await writeFile(join(dir,id),req.body,{flag:'wx'})
  res.json({file:id})
 })
 web.put('/api/sponsors',express.json({limit:'512kb'}),(req,res)=>{
  const result=config.safeParse(req.body)
  if(!result.success){res.status(400).send('Check campaign names, media, links, dates and skip times.');return}
  const c=result.data
  if([...c.campaigns.map(a=>a.media),...c.takes.map(t=>t.file)].some(f=>!dir||!existsSync(join(dir,f)))){
   res.status(400).send('Missing sponsor file');return
  }
  save('config.json',c)
  current=c
  res.sendStatus(204)
 })
 return {
  schedule:(r:Room)=>schedule(current,r),
  click(r:Room,phaseId:string,now:number){
   if(r.debug||r.paused||r.phase!=='sponsor'||r.phaseId!==phaseId||r.returning||!r.timer||now>=r.timer)return
   const ad=r.spots?.[r.round]
   if(!ad?.url)return
   const row=stats[ad.id]
   if(!row)return
   row.clicks=(row.clicks??0)+1
   saveStats()
  },
  record(before:Room,r:Room){
   if(r.debug||before.phaseId===r.phaseId)return
   const entering=r.phase==='sponsor'&&!r.returning
   const leaving=before.phase==='sponsor'&&!before.returning
   if(!entering&&!leaving)return
   const room=entering?r:before
   const id=room.spots![room.round].id
   const row=stats[id]??={views:0,audience:0,completed:0,skipped:0,failed:0,ms:0}
   if(entering){
    row.views++
    row.audience+=r.players.filter(p=>p.connected||r.singleDevice).length
   }else{
    const end=Math.min(before.timer!,r.at)
    row.ms+=Math.max(0,end-before.began)
    if(end===before.timer||r.spotOutcome==='return')row.completed++
    else if(r.spotOutcome==='skip')row.skipped++
    else if(r.spotOutcome==='failed')row.failed++
   }
   saveStats()
  }
 }
}
