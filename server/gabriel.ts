import express from 'express'
import {existsSync,mkdirSync,readdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {situations} from '../src/voicePack'
import {localAdmin} from './localAdmin'
import {mountHost} from './host'

const scenes=new Set(situations(false).flatMap(group=>group.items.map(item=>item.id)))
const pattern=/^(en|pt-PT)\.([a-zA-Z-]+)\.([0-9]{1,10}(?:-[0-9]{1,10}){3})(?:\.((?:[0-9a-f]{2}){1,64}))?\.wav$/
export function describe(file:string){
 const match=pattern.exec(file)
 if(!match||!scenes.has(match[2]))return
 const pack=match[4]?Buffer.from(match[4],'hex').toString('utf8'):undefined
 if(pack!==undefined&&(!pack.trim()||pack!==pack.trim()||Buffer.from(pack).toString('hex')!==match[4]))return
 return {lang:match[1],scene:match[2],id:match[3],pack}
}
export function validWav(b:Buffer){
 return Buffer.isBuffer(b)&&b.length>44&&b.length%2===0&&
  b.toString('latin1',0,4)==='RIFF'&&b.readUInt32LE(4)===b.length-8&&
  b.toString('latin1',8,16)==='WAVEfmt '&&b.readUInt32LE(16)===16&&
  b.readUInt16LE(20)===1&&b.readUInt16LE(22)===1&&b.readUInt32LE(24)===24000&&
  b.readUInt32LE(28)===48000&&b.readUInt16LE(32)===2&&b.readUInt16LE(34)===16&&
  b.toString('latin1',36,40)==='data'&&b.readUInt32LE(40)===b.length-44
}

export function mountGabriel(web:express.Express,contentRoot:string|null){
 const memory=contentRoot===null
 const root=resolve(contentRoot??'data','gabriel')
 const scratch=new Map<string,Buffer>()
 const host=mountHost(web,contentRoot)
 const registry=resolve(root,'packs.json')
 type Pack={lang:string;name:string;owner:string}
 const packs:Pack[]=!memory&&existsSync(registry)?JSON.parse(readFileSync(registry,'utf8')):[]
 function recordings(){
  const files=memory?[...scratch.keys()]:existsSync(root)?readdirSync(root):[]
  return files.map(describe).filter(c=>c!==undefined)
 }
 web.post('/api/voices',express.json({limit:'2kb'}),(req,res)=>{
  if(req.get('X-Host')!=='1'||!req.headers.origin){res.sendStatus(403);return}
  const {name,lang}=req.body??{}
  if(!['en','pt-PT'].includes(lang)||typeof name!=='string'||!name||name!==name.trim().normalize('NFC')||
    Buffer.byteLength(name)>64||Buffer.from(name).toString()!==name||
    ['gabriel','algaraviada','gibberish'].includes(name.toLowerCase())){res.sendStatus(400);return}
  const matches=(language:string,title:string)=>language===lang&&title.normalize('NFC').toLowerCase()===name.toLowerCase()
  if(packs.some(p=>matches(p.lang,p.name))||recordings().some(c=>matches(c.lang,c.pack??'Gabriel'))){
   res.sendStatus(409);return
  }
  const pack={lang,name,owner:res.locals.user?.name??'admin'}
  if(!memory){
   mkdirSync(root,{recursive:true})
   writeFileSync(registry+'.tmp',JSON.stringify([...packs,pack],null,2)+'\n')
   renameSync(registry+'.tmp',registry)
  }
  packs.push(pack)
  res.sendStatus(201)
 })
 web.get(['/api/gabriel','/api/voices'],(req,res)=>{
  const user=res.locals.user
  const registered=res.locals.voiceEditor?packs.filter(p=>user?.role!=='voices'||p.owner===user.name)
   .map(({lang,name})=>({lang,name})):undefined
  const clips=recordings().filter(c=>user?.role!=='voices'||registered?.some(p=>p.lang===c.lang&&p.name===c.pack))
  res.set('X-Project-Writable',res.locals.voiceEditor||localAdmin(req)?'1':'0').set('Cache-Control','no-store')
  // Keep the original clip list compatible with older displays.
  res.json(req.path==='/api/gabriel'?clips:{clips,host:host(),registered})
 })
 web.use('/api/gabriel/:file',(req,res,next)=>{
  if(req.method!=='GET'&&req.method!=='HEAD'){
   if(req.headers['x-gabriel']!=='1'||!req.headers.origin){
    res.sendStatus(403);return
   }
  }
  const clip=describe(req.params.file)
  if(!clip){res.sendStatus(400);return}
  const user=res.locals.user
  if(user?.role==='voices'&&!packs.some(p=>p.owner===user.name&&p.lang===clip.lang&&p.name===clip.pack)){
   res.sendStatus(403);return
  }
  next()
 })
 web.get('/api/gabriel/:file',(req,res)=>{
  const file=req.params.file
  const path=resolve(root,file)
  res.set('Cache-Control','private, max-age=3600')
  if(!memory){res.sendFile(path,{cacheControl:false});return}
  const data=scratch.get(file)
  if(!data){res.sendStatus(404);return}
  res.type('audio/wav').send(data)
 })
 web.put('/api/gabriel/:file',express.raw({type:'audio/wav',limit:61*48000+44}),(req,res)=>{
  if(!validWav(req.body)){res.sendStatus(400);return}
  const file=req.params.file
  if(memory)scratch.set(file,req.body)
  else{
   mkdirSync(root,{recursive:true})
   const path=resolve(root,file)
   if(!existsSync(path))writeFileSync(path,req.body,{flag:'wx'})
  }
  res.sendStatus(204)
 })
 web.delete('/api/gabriel/:file',(req,res)=>{
  const file=req.params.file
  if(memory)scratch.delete(file)
  else{
   const path=resolve(root,file)
   if(existsSync(path))unlinkSync(path)
  }
  res.sendStatus(204)
 })
}
