import {useSyncExternalStore} from 'react'
import type {Lang} from '../shared'
import {loadProject,packName,projectUrl,situations,takes,saveTakes,type ProjectTake,type Take} from './voicePack'

export const languages:Lang[]=['pt-PT','en']
const scenes=situations(false).flatMap(group=>group.items.map(item=>item.id))
export const total=scenes.length
type Identity={lang:Lang;name:string}
export type Pack=Identity & {
 local:Take[]; project:ProjectTake[]; recorded:Set<string>; active:Set<string>; complete:boolean
}
const selectionKey=(lang:Lang)=>'gabrielSelection-'+lang
const listKey='gabrielPacks'
const revisionKey='gabrielRevision'
const listeners=new Set<()=>void>()
let snapshot={packs:[] as Pack[],writable:false,projectMissing:false,storageMissing:false,selection:{en:'','pt-PT':''}}
const subscribe=(listener:()=>void)=>{
 listeners.add(listener)
 return ()=>{listeners.delete(listener)}
}
export const useCatalog=()=>useSyncExternalStore(subscribe,()=>snapshot)
function notify(){
 for(const listener of listeners)listener()
}

function drafts():Identity[]{
 return JSON.parse(localStorage.getItem(listKey)||'[]')
}
function collect(local:Take[],project:ProjectTake[]){
 const packs:Pack[]=[]
 function get(lang:Lang,name:string){
  let pack=packs.find(p=>p.lang===lang&&p.name===name)
  if(!pack){
   pack={name,lang,local:[],project:[],recorded:new Set(),active:new Set(),complete:false}
   packs.push(pack)
  }
  return pack
 }
 for(const p of drafts())get(p.lang,p.name)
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
  p.complete=scenes.every(id=>p.active.has(id))
 }
 return packs
}
let revision=0
export async function refreshCatalog(){
 const version=++revision
 const [local,project]=await Promise.all([takes().catch(()=>null),loadProject().catch(()=>null)])
 if(version!==revision)return
 const packs=collect(local??[],project?.clips??[])
 const selection={en:'','pt-PT':''}
 for(const lang of languages){
  const name=localStorage.getItem(selectionKey(lang))
  if(name&&packs.some(p=>p.lang===lang&&p.name===name&&p.complete))selection[lang]=name
  else if(name&&local&&project)localStorage.removeItem(selectionKey(lang))
 }
 snapshot={packs,selection,writable:project?.writable??false,projectMissing:!project,storageMissing:!local}
 notify()
}
export async function catalogChanged(){
 await refreshCatalog()
 localStorage.setItem(revisionKey,String(Date.now()))
}
window.addEventListener('storage',e=>{
 if(e.key===revisionKey||!e.key||e.key.startsWith('gabrielSelection-'))void refreshCatalog()
})
export async function createPack(lang:Lang,name:string,clips:Take[]=[]){
 if(clips.length)await saveTakes(clips.map(c=>({...c,pack:name})))
 localStorage.setItem(listKey,JSON.stringify([...drafts(),{lang,name}]))
 await catalogChanged()
}
export function selectPack(lang:Lang,name:string){
 if(name&&!snapshot.packs.some(p=>p.lang===lang&&p.name===name&&p.complete))return
 localStorage.setItem(selectionKey(lang),name)
 snapshot={...snapshot,selection:{...snapshot.selection,[lang]:name}}
 notify()
}
export const packOn=(lang:Lang)=>!!snapshot.selection[lang]
const previous=new Map<string,string>()
export async function recording(lang:Lang,scene:string,name=snapshot.selection[lang]){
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
