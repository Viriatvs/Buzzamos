import express from 'express'
import {existsSync,mkdirSync,mkdtempSync,rmSync,readdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {projectUrl,situations,type ProjectTake} from '../src/voicePack'
import {localAdmin} from './localAdmin'
import type {ImportRecord} from '../contributions'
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

export function mountGabriel(web:express.Express,contentRoot:string|null,imports:()=>ImportRecord[]){
 const memory=contentRoot===null
 const root=resolve(contentRoot??'data','gabriel')
 const scratch=new Map<string,Buffer>()
 const host=mountHost(web,contentRoot)
 const registry=resolve(root,'packs.json')
 type Pack={lang:string;name:string;owner?:string;author?:string}
 const packs:Pack[]=!memory&&existsSync(registry)?JSON.parse(readFileSync(registry,'utf8')):[]
 function recordings(){
  const files=memory?[...scratch.keys()]:existsSync(root)?readdirSync(root):[]
  return files.map(describe).filter(c=>c!==undefined)
 }
 function importedAuthor(lang:string,name:string){
  return imports().find(item=>item.voice?.lang===lang&&item.voice.name===name)?.author
 }
 function savePacks(next:Pack[]){
  if(!memory){
   mkdirSync(root,{recursive:true})
   writeFileSync(registry+'.tmp',JSON.stringify(next,null,2)+'\n')
   renameSync(registry+'.tmp',registry)
  }
  packs.splice(0,packs.length,...next)
 }
 web.route('/api/voices').all(express.json({limit:'2kb'})).post(change).patch(change).delete(change)
 function change(req:express.Request,res:express.Response){
  if(req.get('X-Host')!=='1'||!req.headers.origin){res.sendStatus(403);return}
  const {name,lang,newName}=req.body??{}
  const create=req.method==='POST',remove=req.method==='DELETE'
  const title=create?name:newName
  if(!['en','pt-PT'].includes(lang)||typeof name!=='string'||!name||
    !remove&&(typeof title!=='string'||!title||title!==title.trim().normalize('NFC')||
    Buffer.byteLength(title)>64||Buffer.from(title).toString()!==title||
    ['gabriel','algaraviada','gibberish'].includes(title.toLowerCase()))){res.sendStatus(400);return}
  const clips=recordings()
  const source=(p:Pack)=>p.lang===lang&&p.name===name
  const current=packs.find(source)
  const user=res.locals.user
  if(!create&&user?.role==='voices'&&current?.owner!==user.name){res.sendStatus(403);return}
  const files=clips.filter(c=>c.lang===lang&&(c.pack??'Gabriel')===name)
  if(!create&&!current&&!files.length){res.sendStatus(404);return}
  if(!remove){
   const conflict=(language:string,value:string)=>language===lang&&(create||value!==name)&&
    value.normalize('NFC').toLowerCase()===title.toLowerCase()
   if(packs.some(p=>conflict(p.lang,p.name))||clips.some(c=>conflict(c.lang,c.pack??'Gabriel'))){
    res.sendStatus(409);return
   }
  }
  if(create){
   savePacks([...packs,{lang,name,owner:res.locals.user?.name??'admin'}])
   res.sendStatus(201);return
  }
  const next=packs.filter(p=>!source(p))
  if(!remove)next.push({lang,name:title,owner:current?.owner,author:current?.author??(current?undefined:importedAuthor(lang,name))})
  const previous=host.get(),updated=structuredClone(previous)
  for(const {voices} of [updated,...updated.profiles]){
   const language=lang as keyof typeof updated.voices
   if(voices[language]===name)voices[language]=remove?'':title
  }
  // Stage deletions outside the catalog until both metadata writes succeed.
  const trash=!memory&&remove&&files.length?mkdtempSync(resolve(root,'.removed-')):null
  const moved:[string,string][]=[]
  try{
   for(const c of files){
    const from=projectUrl(c as ProjectTake).split('/').at(-1)!
    const to=remove?from:projectUrl({...c,lang,pack:title}).split('/').at(-1)!
    if(memory){
     if(!remove)scratch.set(to,scratch.get(from)!)
     scratch.delete(from)
    }else{
     const target=resolve(trash??root,to)
     if(existsSync(target))throw Error('Recording already exists')
     renameSync(resolve(root,from),target)
     moved.push([target,resolve(root,from)])
    }
   }
   if(JSON.stringify(previous)!==JSON.stringify(updated))host.save(updated)
   savePacks(next)
  }catch(error){
   for(const [target,original] of moved.reverse())renameSync(target,original)
   if(host.get()!==previous)host.save(previous)
   throw error
  }
  if(trash)rmSync(trash,{recursive:true})
  res.sendStatus(204)
 }
 web.get(['/api/gabriel','/api/voices'],(req,res)=>{
  const user=res.locals.user
  const contributor=user?.role==='voices'
  const owned=contributor?packs.filter(p=>p.owner===user.name):packs
  let clips=recordings()
  if(contributor)clips=clips.filter(c=>owned.some(p=>p.lang===c.lang&&p.name===c.pack))
  // Only authenticated admin editors receive attribution. Public displays use clips alone.
  const registered:Pack[]|undefined=!res.locals.voiceEditor?undefined:contributor?owned.map(({lang,name})=>({lang,name})):[...packs]
  if(registered&&!contributor){
   for(const item of imports()){
    const voice=item.voice
    if(voice&&!registered.some(p=>p.lang===voice.lang&&p.name===voice.name)&&
     clips.some(c=>c.lang===voice.lang&&c.pack===voice.name)){
     registered.push({...voice,author:item.author})
    }
   }
  }
  res.set('X-Project-Writable',res.locals.voiceEditor||localAdmin(req)?'1':'0').set('Cache-Control','no-store')
  // Keep the original clip list compatible with older displays.
  res.json(req.path==='/api/gabriel'?clips:{clips,host:contributor?undefined:host.get(),registered})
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
