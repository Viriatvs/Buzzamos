import express from 'express'
import {randomUUID,createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,readdirSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import type {z} from 'zod'
import {starterPictureSets,type CategoryLabels,type Lang,type LibraryWording} from '../shared'
import {audioPath,limit,readArchive,type fields,type membership,type ImportRecord,type Preview,type Project} from '../contributions'
import {projectUrl} from '../src/voicePack'
import {describe,validWav} from './gabriel'
import type {Bank} from './content'
import {pictures} from './pictures'

export type Item={translations?:Record<Lang,LibraryWording>;id:string;data:z.infer<typeof fields>;frames?:string[];titles?:Record<Lang,string>}
export type Catalog={
 owners?:Record<string,string>
 deleted?:string[];edits?:Record<string,Item>;labels:CategoryLabels
 assignments:Record<string,z.infer<typeof membership>>;imports?:Record<string,ImportRecord>
}
export type Host={
 bank:Bank;contentRoot:string|null;gameActive:()=>boolean;imageFrames:(bytes:Buffer)=>Promise<string[]>
 catalog:()=>Catalog;commit:(next:Catalog)=>void;insert:(item:Item)=>void;remove:(id:string)=>void;changed:()=>void
}
type Change={path:string;data?:Buffer|string}

// Write every replacement before moving any live file. The catalog is the last
// operation. A failed rename or catalog write restores the previous files.
export function publish(changes:Change[],commit:()=>void){
 const nonce=randomUUID()
 const backups=new Map<string,string>(),written:string[]=[],temps:string[]=[]
 try{
  for(const {path,data} of changes)if(data!==undefined){
   const tmp=path+'.'+nonce+'.tmp'
   temps.push(tmp)
   writeFileSync(tmp,data,{flag:'wx'})
  }
  for(const {path,data} of changes){
   if(existsSync(path)){
    const backup=path+'.'+nonce+'.old'
    renameSync(path,backup)
    backups.set(path,backup)
   }
   if(data!==undefined){
    renameSync(path+'.'+nonce+'.tmp',path)
    written.push(path)
   }
  }
  commit()
 }catch(err){
  for(const file of written)unlinkSync(file)
  for(const [path,backup] of backups)renameSync(backup,path)
  throw err
 }finally{
  for(const file of temps)if(existsSync(file))unlinkSync(file)
 }
 for(const file of backups.values())try{unlinkSync(file)}catch{console.warn('Retained import backup',file)}
}

const normalize=(text:string)=>text.normalize('NFC').trim().toLowerCase()
function checkRevision(p:Project['pack'],current:Catalog){
 const previous=current.imports?.[p.id]
 if(previous&&p.revision<=previous.revision)throw Error('Already imported revision '+previous.revision+'. Save a newer revision in Creator to replace it.')
 return previous
}
function plan({pack:p,assets}:Project,host:Host,root:string){
 const current=host.catalog(),previous=checkRevision(p,current)
 const {cards}=pictures(host.bank)
 const old=new Set(previous?.ids),oldFiles=new Set(previous?.files)
 const labels={...current.labels},mapping=new Map<string,string>(),categories:string[]=[]
 for(const [key,name] of Object.entries(p.categories)){
  let id=Object.keys(labels).find(id=>labels[id].some(value=>normalize(value)===normalize(name)))
  if(!id){
   id='cat-'+randomUUID().replaceAll('-','').slice(0,16)
   labels[id]=[name,name]
   categories.push(name)
  }
  mapping.set(key,id)
 }
 const mapped=(id:string)=>mapping.get(id)??id
 const known=new Set<string>()
 const key=(title:string,cat?:string)=>(cat??'text')+'\0'+normalize(title)
 for(const q of host.bank.values())if(!old.has(q.id))for(const t of Object.values(q.translations))known.add(key(t.prompt))
 for(const c of cards.values())if(!old.has(c.id))for(const t of [c.en,c['pt-PT']])known.add(key(t,c.category))
 const rows:Preview['rows']=[],items:Item[]=[]
 const folder=join(root,'library'),audio=join(root,'gabriel')
 for(const q of p.questions){
  const id='user-'+p.id+'-'+q.id
  const d=q.data,pic=d.kind==='picture',category=mapped(d.category)
  const keys=Object.values(q.translations).map(t=>key(t.title,pic?category:undefined))
  const duplicate=keys.some(k=>known.has(k))
  if(duplicate&&old.has(id))throw Error('An updated question conflicts with another entry. Rename it in Creator. '+d.title)
  const words=q.translations.en
  rows.push({title:words.title,kind:d.kind,answers:words.answers,translations:q.translations,correct:pic?0:d.correct,action:duplicate?'duplicate':old.has(id)?'replace':'add'})
  if(duplicate)continue
  if(!old.has(id)&&(host.bank.has(id)||cards.has(id)||existsSync(join(folder,id+'.json'))))throw Error('Question ID already in use.')
  keys.forEach(k=>known.add(k))
  items.push({id,data:{...d,category,alsoIn:d.alsoIn?.map(mapped)},translations:q.translations})
 }
 const ids=new Set(items.map(item=>item.id))
 const removed=[...old].filter(id=>!ids.has(id))
 for(const cat of Object.keys(starterPictureSets)){
  const before=[...cards.values()].filter(c=>c.category===cat)
  const count=before.filter(c=>!old.has(c.id)).length+items.filter(q=>q.data.kind==='picture'&&q.data.category===cat).length
  if(count<4&&count<before.length)throw Error('Keep four pictures in '+cat+'.')
 }
 const files=new Map<string,Buffer>()
 const voice=p.voice
 if(voice){
  const conflict=existsSync(audio)&&readdirSync(audio).some(file=>{
   const clip=describe(file)
   const samePack=previous?.voice?.lang===voice.lang&&normalize(previous.voice.name)===normalize(voice.name)
   return !samePack&&clip?.lang===voice.lang&&!oldFiles.has(file)&&normalize(clip.pack??'Gabriel')===normalize(voice.name)
  })
  const reserved=Object.entries(current.imports??{}).some(([id,item])=>id!==p.id&&item.voice?.lang===voice.lang&&normalize(item.voice.name)===normalize(voice.name))
  if(conflict||reserved)throw Error('This voice pack name is already in use. Rename it in Creator.')
  for(const take of voice.takes){
   const bytes=Buffer.from(assets[audioPath(take.id)])
   if(!validWav(bytes)||bytes.length>60*48000+44)throw Error('Invalid WAV for '+take.scene)
   if(!take.enabled)continue
   const id=take.id.replaceAll('-','').match(/.{8}/g)!.map(x=>parseInt(x,16)).join('-')
   const file=projectUrl({id,scene:take.scene,lang:voice.lang,pack:voice.name}).split('/').at(-1)!
   if(!describe(file)||(!oldFiles.has(file)&&existsSync(join(audio,file))))throw Error('Invalid or conflicting recording.')
   files.set(file,bytes)
  }
 }
 if(!items.length&&!files.size&&!previous)throw Error('No new questions or active recordings to import.')
 const preview:Preview={id:p.id,name:p.name,author:p.author,revision:p.revision,previous:previous?.revision,rows,
  removed:removed.length,removedTitles:removed.map(id=>host.bank.get(id)?.translations.en.prompt??cards.get(id)?.en??id),oldTakes:oldFiles.size,categories,
  voice:voice&&{name:voice.name,lang:voice.lang,takes:files.size,scenes:new Set(voice.takes.filter(t=>t.enabled).map(t=>t.scene)).size}}
 function apply(frames:Map<string,string[]>){
  const edits={...current.edits},assignments={...current.assignments}
  const deleted=new Set(current.deleted)
  for(const id of [...old,...ids]){
   delete edits[id]
   delete assignments[id]
   deleted.delete(id)
  }
  const record:ImportRecord={name:p.name,author:p.author,revision:p.revision,date:new Date().toISOString(),
   ids:[...ids],files:[...files.keys()],voice:voice&&{name:voice.name,lang:voice.lang}}
  const changes:Change[]=[]
  for(const id of removed)changes.push({path:join(folder,id+'.json')})
  for(const item of items){
   if(item.data.kind==='picture')item.frames=frames.get(item.id)!
   changes.push({path:join(folder,item.id+'.json'),data:JSON.stringify(item,null,2)+'\n'})
  }
  for(const file of oldFiles)if(!files.has(file))changes.push({path:join(audio,file)})
  for(const [file,data] of files)changes.push({path:join(audio,file),data})
  mkdirSync(folder,{recursive:true})
  if(files.size)mkdirSync(audio,{recursive:true})
  publish(changes,()=>host.commit({...current,deleted:[...deleted],assignments,labels,edits,imports:{...current.imports,[p.id]:record}}))
  for(const id of old)host.remove(id)
  for(const id of [...old,...ids])host.bank.deleted?.delete(id)
  for(const item of items)host.insert(item)
  host.changed()
 }
 return {preview,apply}
}

export function mountImports(web:express.Express,host:Host){
 // Registered after the Library's authentication, same-origin and X-Library checks.
 const api='/api/library/import',root=host.contentRoot
 const inbox=root&&resolve(root,'..','imports')
 const pending=()=>inbox&&existsSync(inbox)?readdirSync(inbox,{withFileTypes:true})
  .filter(e=>e.isFile()&&/\.zip$/i.test(e.name)).map(e=>e.name):[]
 const writable=!!root
 web.get(api,(_req,res)=>{
  const history=Object.entries(host.catalog().imports??{}).map(([id,r])=>({id,name:r.name,author:r.author,revision:r.revision,date:r.date,questions:r.ids.length,recordings:r.files.length}))
  res.json({history:history.sort((a,b)=>b.date.localeCompare(a.date)),pending:pending(),writable})
 })
 web.post(api,express.raw({type:'application/zip',limit}),async(req,res)=>{
  if(!root||!writable){res.sendStatus(403);return}
  try{
   let bytes:Buffer=req.body
   if(typeof req.query.file==='string'&&inbox){
    if(!pending().includes(req.query.file))throw Error('File unavailable.')
    const path=join(inbox,req.query.file)
    if(statSync(path).size>limit)throw Error('ZIP exceeds 200 MB.')
    bytes=readFileSync(path)
   }
   if(!Buffer.isBuffer(bytes))throw Error('Choose a Creator ZIP.')
   const project=readArchive(bytes)
   const {pack,assets}=project
   checkRevision(pack,host.catalog())
   const frames=new Map<string,string[]>()
   // Rendering is asynchronous. Re-read all live state after this point so
   // parallel changes cannot be overwritten with a stale review.
   for(const q of pack.questions)if(q.image){
    try{frames.set('user-'+pack.id+'-'+q.id,await host.imageFrames(Buffer.from(assets[q.image])))}
    catch{throw Error('Invalid picture (JPG, PNG or WebP, max 5 MB / 25 MP, visible centre). '+q.data.title)}
   }
   const {preview,apply}=plan(project,host,root)
   const token=createHash('sha256').update(bytes).update(JSON.stringify(preview)).digest('hex')
   if(req.query.apply===undefined)preview.rows.forEach((row,i)=>{
    if(row.kind==='picture')row.thumbnail=frames.get('user-'+pack.id+'-'+pack.questions[i].id)?.[6]
   })
   if(req.query.apply!==undefined){
    if(req.query.apply!==token){res.status(409).json({error:'Contents changed. Review the ZIP again.'});return}
    if(host.gameActive()){res.status(423).json({error:'Finish active games before importing.'});return}
    apply(frames)
   }
   res.json({...preview,token})
  }catch(error){
   const message=error instanceof Error&&!('code' in error)?error.message:'Cannot read or save this ZIP. Check the archive and folder permissions.'
   res.status(400).json({error:message})
  }
 })
}
