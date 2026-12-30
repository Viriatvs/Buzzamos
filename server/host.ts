import express from 'express'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {z} from 'zod'
import {avatars,defaultHost,type Avatar,type HostSettings} from '../hostSettings'

const name=z.string().trim().min(1).max(24)
const pack=z.string().trim().max(64)
const voices=z.object({en:pack,'pt-PT':pack}).strict()
const avatar=z.custom<Avatar>(v=>typeof v==='string'&&Object.hasOwn(avatars,v))
const profile=z.object({name,avatar,voices:voices.partial()}).strict()
const settings=z.object({inactiveHosts:z.array(avatar).optional(),profiles:z.array(profile),presenter:name,voices}).strict().refine(value=>{
 const names=value.profiles.map(p=>p.name.toLowerCase())
 return new Set(['gabriel',...names]).size===names.length+1&&
  (Object.values<string>(avatars).includes(value.presenter)||value.profiles.some(p=>p.name===value.presenter))
})

export function mountHost(web:express.Express,root:string|null){
 const file=root&&join(root,'host.json')
 let host:HostSettings=file&&existsSync(file)?settings.parse(JSON.parse(readFileSync(file,'utf8'))):defaultHost
 web.put('/api/host',(req,res,next)=>{
  if(!req.headers.origin||req.headers['x-host']!=='1'){res.sendStatus(403);return}
  next()
 },express.json(),(req,res)=>{
  const parsed=settings.safeParse(req.body)
  if(!parsed.success){res.sendStatus(400);return}
  save(parsed.data)
  res.sendStatus(204)
 })
 function save(next:HostSettings){
  if(root&&file){
   mkdirSync(root,{recursive:true})
   writeFileSync(file+'.tmp',JSON.stringify(next,null,2)+'\n')
   renameSync(file+'.tmp',file)
  }
  host=next
 }
 return {get:()=>host,save}
}
