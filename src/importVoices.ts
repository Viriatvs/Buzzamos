import {unzipSync} from 'fflate'
import type {Lang} from '../shared'
import type {Take} from './voicePack'
import {voiceLines} from './voiceScript'

const mb=1024*1024
export async function readVoices(file:File,lang:Lang,pt:boolean,progress:(text:string)=>void){
 const t=(en:string,port:string)=>pt?port:en
 const lines=voiceLines(lang==='pt-PT')
 const names=new Map(lines.map(l=>[l.stem,l.id]))
 const matched=new Map<string,{name:string;scene:string;size:number}>()
 const seen=new Set<string>()
 const errors:string[]=[]
 const max=t('ZIP limit exceeded (200 MB, 1,000 MP3s).','Limite do ZIP excedido (200 MB, 1 000 MP3).')
 if(file.size>200*mb)throw Error(max)
 let total=0
 const entries=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
  const parts=entry.name.split(/[\\/]/)
  const name=parts.at(-1)!
  if(parts.includes('__MACOSX')||name.startsWith('.')||!name.toLowerCase().endsWith('.mp3'))return false
  const match=/^(.+?)(?:_([1-9]\d*))?\.mp3$/i.exec(name.toLowerCase())
  const scene=match&&names.get(match[1])
  if(!scene){errors.push(t('Unknown filename','Nome desconhecido')+' — '+name);return false}
  const key=scene+'_'+(match[2]||'1')
  if(seen.has(key)){errors.push(t('Duplicate take','Versão repetida')+' — '+name);return false}
  seen.add(key)
  total+=entry.originalSize
  if(total>200*mb||seen.size>1000)throw Error(max)
  if(!entry.originalSize||entry.originalSize>20*mb){errors.push(t('Empty or larger than 20 MB','Vazio ou superior a 20 MB')+' — '+name);return false}
  matched.set(entry.name,{scene,name,size:entry.originalSize})
  return true
 }})
 if(errors.length)throw Error(errors.slice(0,6).join('\n')+(errors.length>6?'\n+ '+(errors.length-6):''))
 if(!matched.size)throw Error(t('No MP3 files found.','Não foram encontrados ficheiros MP3.'))
 const clips:Take[]=[]
 const context=new AudioContext()
 try{
  for(const [path,{name,scene,size}] of matched){
   progress((clips.length+1)+' / '+matched.size+' · '+name)
   const bytes=entries[path]
   if(!bytes||bytes.length!==size||!(bytes[0]===255&&(bytes[1]&224)===224||bytes[0]===73&&bytes[1]===68&&bytes[2]===51))
    throw Error(t('Invalid MP3','MP3 inválido')+' — '+name)
   const buffer=new Uint8Array(bytes).buffer
   const blob=new Blob([buffer],{type:'audio/mpeg'})
   const decoded=await context.decodeAudioData(buffer).catch(()=>null)
   if(!decoded?.duration||decoded.duration>60)throw Error(t('Unreadable or longer than 60 seconds','Ilegível ou superior a 60 segundos')+' — '+name)
   clips.push({lang,name,scene,blob,duration:decoded.duration,enabled:true,id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')})
  }
 }finally{void context.close()}
 return clips
}
