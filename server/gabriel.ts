import express from 'express'
import {existsSync,mkdirSync,readFileSync,readdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {situations} from '../src/voicePack'

const scenes=new Set(situations(false).flatMap(group=>group.items.map(item=>item.id)))
const pattern=/^(en|pt-PT)\.([a-zA-Z-]+)\.([0-9]{1,10}(?:-[0-9]{1,10}){3})(?:\.((?:[0-9a-f]{2}){1,64}))?\.wav$/
function describe(file:string){
 const match=pattern.exec(file)
 if(!match||!scenes.has(match[2]))return
 const pack=match[4]?Buffer.from(match[4],'hex').toString('utf8'):undefined
 if(pack!==undefined&&(!pack.trim()||pack!==pack.trim()||Buffer.from(pack).toString('hex')!==match[4]))return
 return {lang:match[1],scene:match[2],id:match[3],pack}
}
function validWav(b:Buffer){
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
 const api='/api/gabriel'
 function writable(req:express.Request){
  return process.env.NODE_ENV!=='production'&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress||'')&&
   /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||'')
 }
 web.get(api,(req,res)=>{
  const files=memory?[...scratch.keys()]:existsSync(root)?readdirSync(root):[]
  res.set('X-Project-Writable',writable(req)?'1':'0').set('Cache-Control','no-store').json(files.map(describe).filter(Boolean))
 })
 web.use('/api/gabriel/:file',(req,res,next)=>{
  if(!describe(req.params.file)){res.sendStatus(400);return}
  if(req.method!=='GET'&&req.method!=='HEAD'){
   const host=req.headers.host||''
   if(!writable(req)||req.headers['x-gabriel']!=='1'||
    !['http://'+host,'https://'+host].includes(req.headers.origin||'')){
    res.sendStatus(403);return
   }
  }
  next()
 })
 web.get('/api/gabriel/:file',(req,res)=>{
  const file=req.params.file
  const path=resolve(root,file)
  const data=memory?scratch.get(file):existsSync(path)?readFileSync(path):undefined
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
