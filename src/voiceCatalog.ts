import {useSyncExternalStore} from 'react'
import type {Lang} from '../shared'
import {defaultHost,type HostSettings} from '../hostSettings'
import {loadProject,playable,packName,projectUrl,situations,takes,saveTakes,type ProjectTake,type Take} from './voicePack'

export const languages:Lang[]=['pt-PT','en']
const scenes=situations(false).flatMap(group=>group.items.map(item=>item.id))
export const total=scenes.length
type Identity={lang:Lang;name:string}
export type Pack=Identity & {
 shared?:boolean; owner?:string; author?:string; local:Take[]; project:ProjectTake[]; recorded:Set<string>; active:Set<string>; complete:boolean
}
const listKey='gabrielPacks'
const revisionKey='gabrielRevision'
const listeners=new Set<()=>void>()
let snapshot={host:defaultHost,packs:[] as Pack[],writable:false,projectMissing:false,storageMissing:false}
const subscribe=(listener:()=>void)=>{
 listeners.add(listener)
 return ()=>{listeners.delete(listener)}
}
export const useCatalog=()=>useSyncExternalStore(subscribe,()=>snapshot)
function notify(){
 for(const listener of listeners)listener()
}

function drafts():Identity[]{
 try{
  const rows:Identity[]=JSON.parse(localStorage.getItem(listKey)||'[]')
  return rows.filter(p=>languages.includes(p?.lang)&&typeof p.name==='string')
 }catch{return []}
}
export let voiceContributor=false
export function restrictVoiceLibrary(){voiceContributor=true}
function collect(local:Take[],project:ProjectTake[],registered:Identity[]=[]){
 const packs:Pack[]=[]
 function get(lang:Lang,name:string){
  let pack=packs.find(p=>p.lang===lang&&p.name===name)
  if(!pack){
   pack={name,lang,local:[],project:[],recorded:new Set(),active:new Set(),complete:false}
   packs.push(pack)
  }
  return pack
 }
 for(const p of registered)get(p.lang,p.name)
 if(!voiceContributor)for(const p of drafts())get(p.lang,p.name)
 for(const c of local)get(c.lang,packName(c)).local.push(c)
 for(const c of project)get(c.lang,packName(c)).project.push(c)
 for(const p of packs){
  for(const c of p.local){
   p.recorded.add(c.scene)
   if(c.enabled)p.active.add(c.scene)
  }
  for(const c of p.project){
   p.recorded.add(c.scene)
   if(!p.local.some(l=>l.id===c.id&&!l.enabled))p.active.add(c.scene)
  }
  p.complete=playable(p.active)
 }
 return packs
}
let revision=0
export async function refreshCatalog(){
 const version=++revision
 const [local,project]=await Promise.all([takes().catch(()=>null),loadProject().catch(()=>null)])
 if(version!==revision)return
 const registered=project?.registered??[]
 const visible=voiceContributor?local?.filter(c=>registered.some(p=>p.lang===c.lang&&p.name===packName(c))):local
 const packs=collect(visible??[],project?.clips??[],registered)
 for(const pack of packs){
  const entry=registered.find(p=>p.lang===pack.lang&&p.name===pack.name)
  pack.shared=!!pack.project.length||!!entry
  pack.owner=entry?.owner
  pack.author=entry?.author
 }
 const host=project?.host??defaultHost
 snapshot={host,packs,writable:project?.writable??false,projectMissing:!project,storageMissing:!local}
 notify()
}
export async function saveHost(host:HostSettings){
 const response=await fetch('/api/host',{
  method:'PUT',headers:{'Content-Type':'application/json','X-Host':'1'},body:JSON.stringify(host)
 })
 if(!response.ok)throw Error('Host settings could not be saved')
 snapshot={...snapshot,host}
 notify()
 localStorage.setItem(revisionKey,String(Date.now()))
}
export async function catalogChanged(){
 await refreshCatalog()
 localStorage.setItem(revisionKey,String(Date.now()))
}
window.addEventListener('storage',e=>{
 if(e.key===revisionKey||!e.key)void refreshCatalog()
})
export async function createPack(lang:Lang,name:string,clips:Take[]=[]){
 if(snapshot.writable||voiceContributor){
  const response=await fetch('/api/voices',{method:'POST',headers:{'X-Host':'1','Content-Type':'application/json'},body:JSON.stringify({name,lang})})
  if(!response.ok)throw Error('Pack registration failed')
 }else localStorage.setItem(listKey,JSON.stringify([...drafts(),{lang,name}]))
 if(clips.length)await saveTakes(clips.map(c=>({...c,pack:name})))
 await catalogChanged()
}
export async function changePack(pack:Pack,newName?:string){
 const {lang,name}=pack
 if(pack.shared){
  const response=await fetch('/api/voices',{method:newName?'PATCH':'DELETE',
   headers:{'X-Host':'1','Content-Type':'application/json'},body:JSON.stringify({lang,name,newName})})
  if(!response.ok)throw Error('Pack change failed')
 }
 try{
  if(pack.local.length)await saveTakes(pack.local.map(c=>({...c,pack:newName})),!newName)
  if(!voiceContributor){
   const rows=drafts().filter(p=>p.lang!==lang||p.name!==name)
   if(!pack.shared&&newName)rows.push({lang,name:newName})
   localStorage.setItem(listKey,JSON.stringify(rows))
  }
 }finally{await catalogChanged()}
}
const previous=new Map<string,string>()
export async function recording(lang:Lang,scene:string,name:string){
 const pack=snapshot.packs.find(p=>p.lang===lang&&p.complete&&p.name===name)
 if(!pack)return
 const local=pack.local.filter(c=>c.scene===scene)
 const available:(Take|ProjectTake)[]=[
  ...local.filter(c=>c.enabled),
  ...pack.project.filter(c=>c.scene===scene&&!local.some(t=>t.id===c.id))
 ]
 const options=available.length>1?available.filter(t=>t.id!==previous.get(scene)):available
 const take=options[Math.floor(Math.random()*options.length)]
 if(!take)return
 previous.set(scene,take.id)
 if('blob' in take)return take.blob
 const response=await fetch(projectUrl(take))
 if(response.ok)return response.blob()
}
