import express from 'express'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {z} from 'zod'
import {defaultPoints,maxModePoints,minSeconds,minSlots,reel,defaultGame,maxExplanation,modes,standardRound,pictureMode,type GameConfig,type Mode,type SampleQuestion} from '../shared'
import {plan,prepareQuestion,type Bank} from './content'
import {pictureFrame,pictureRotation} from './pictures'

const mode=z.enum(['final',...Object.keys(modes)] as [Mode,...Mode[]])
const text=z.string().trim().min(1).max(maxExplanation)
const ms=z.number().int().min(0).max(30000)
const game=z.object({
 active:z.boolean().optional(),
 deduction:z.number().int().min(0).max(maxModePoints).optional(),
 points:z.number().int().min(0).max(maxModePoints).optional(),
 seconds:z.number().int().min(0).max(60),
 fuseMinSeconds:z.number().int().min(1).max(600).optional(),
 fuseMaxSeconds:z.number().int().min(1).max(600).optional(),
 pointsPerSecond:z.number().int().min(1).max(maxModePoints).optional(),
 wrongAnswerSeconds:z.number().int().min(0).max(600).optional(),
 bankSpeedPercent:z.number().int().min(25).max(400).optional(),
 previewMs:ms,intervalMs:ms,revealMs:ms.min(500),
 explanation:z.object({en:text,'pt-PT':text}).strict()
}).strict()
const stored=z.record(mode,game)
const settings=stored.refine(config=>Object.entries(config).every(([id,g])=>
 (id!=='final'||g.points===undefined&&g.deduction===undefined)&&
 (id==='final'||g.bankSpeedPercent===undefined&&g.pointsPerSecond===undefined&&g.wrongAnswerSeconds===undefined)&&
 (g.fuseMinSeconds===undefined&&g.fuseMaxSeconds===undefined||
  id==='bomb'&&g.fuseMinSeconds!==undefined&&g.fuseMaxSeconds!==undefined&&g.fuseMinSeconds<=g.fuseMaxSeconds)&&
 (g.seconds>=minSeconds(id as Mode)||id==='bomb'&&g.seconds===0)&&
 (!g.seconds||g.intervalMs*minSlots(id as Mode)<=g.seconds*1000)
))

export function mountGameConfig(web:express.Express,root:string|null,bank:Bank){
 const file=root&&join(root,'game_config.json')
 const saved=file&&existsSync(file)?stored.parse(JSON.parse(readFileSync(file,'utf8'))):{}
 // Upgrade older room defaults without discarding custom wording or delays.
 for(const id of Object.keys(saved) as Mode[]){
  const g=saved[id]!
  if(id!=='final')g.points??=defaultPoints(id)
  if(!reel(id))continue
  g.seconds=Math.max(g.seconds,minSeconds(id))
  g.intervalMs=Math.min(g.intervalMs,Math.floor(g.seconds*1000/minSlots(id)))
 }
 let config:GameConfig=settings.parse(saved)
 // The public guide needs only the wording. The editor and all writes stay local.
 web.get('/api/modes',(_req,res)=>{
  res.set('Cache-Control','no-store').json(Object.fromEntries(
   Object.entries(config).map(([id,value])=>[id,value.active===false?null:value.explanation])
  ))
 })
 web.use('/api/game_config',(req,res,next)=>{
  res.set('Cache-Control','no-store')
  if(req.headers['x-game-config']!=='1'||(req.method!=='GET'&&!req.headers.origin)){
   res.sendStatus(403);return
  }
  next()
 })
 web.get('/api/game_config',(_req,res)=>{res.json(config)})
 // Only local editors can see the full answer and unrevealed frames. Drawing
 // here never creates a room or consumes a question in a player's deck.
 web.get('/api/game_config/sample/:mode',(req,res)=>{
  const parsed=mode.safeParse(req.params.mode)
  const lang=req.query.lang
  if(!parsed.success||(lang!=='en'&&lang!=='pt-PT')){res.sendStatus(400);return}
  const m=parsed.data
  const round={...standardRound(m==='final'?'point':m),count:1}
  const [id]=plan(bank,{lang,teams:0,rounds:[round]},[],true,0).deck
  if(!id){res.sendStatus(404);return}
  const q=prepareQuestion(bank,id,m,lang)
  if(q.options.length!==4){res.sendStatus(404);return}
  const {text,options,correct,explanation}=q
  const sample:SampleQuestion={text,options,correct,explanation}
  if(pictureMode(m)){
   sample.rotation=pictureRotation(m)
   const steps=m==='visual'?q.options.length:m==='pixel'||m==='zoom'?8:1
   sample.frames=Array.from({length:steps},(_,i)=>pictureFrame(q,m,steps===1?7:i,false,lang,bank).src)
  }
  res.json(sample)
 })
 web.put('/api/game_config/:mode',express.json({limit:'8kb'}),(req,res)=>{
  const id=mode.safeParse(req.params.mode)
  if(!id.success){res.sendStatus(400);return}
  const parsed=settings.safeParse({[id.data]:req.body})
  if(!parsed.success){res.sendStatus(400);return}
  // Replace only this mode. Rooms already created keep their own snapshot.
  const next={...config,...parsed.data}
  if(JSON.stringify(next[id.data])===JSON.stringify(game.parse(defaultGame(id.data))))delete next[id.data]
  if(root&&file){
   mkdirSync(root,{recursive:true})
   writeFileSync(file+'.tmp',JSON.stringify(next,null,2)+'\n')
   renameSync(file+'.tmp',file)
  }
  config=next
  res.json(config)
 })
 return ()=>config
}
