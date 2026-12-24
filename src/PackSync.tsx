import {useEffect,useState} from 'react'
import {CheckCircle2,Upload} from 'lucide-react'
import type {Pack} from './voiceCatalog'
import {copyPhrases} from './projectVoice'

export function PackSync({pack,pt,locked,setBusy,refresh}:{
 pack:Pack;pt:boolean;locked:boolean;setBusy:(busy:boolean)=>void;refresh:()=>Promise<void>
}){
 const [progress,report]=useState('')
 const [failed,fail]=useState(false)
 const t=(en:string,port:string)=>pt?port:en
 const shared=new Set(pack.project.map(c=>c.id))
 const pending=pack.local.filter(c=>c.enabled&&!shared.has(c.id))
 const copying=!!progress
 useEffect(()=>{
  if(!copying)return
  const warn=(e:BeforeUnloadEvent)=>e.preventDefault()
  window.addEventListener('beforeunload',warn)
  return ()=>window.removeEventListener('beforeunload',warn)
 },[copying])
 async function copy(){
  setBusy(true)
  fail(false)
  try{
   try{await copyPhrases(pending,report)}
   finally{await refresh()}
  }catch{fail(true)}
  finally{report('');setBusy(false)}
 }
 return <div className="packSync">
  <span aria-live="polite">{pack.project.length} {t('project recordings','gravações no projeto')}</span>
  {pending.length||copying?<button type="button" className="primary" disabled={locked||copying} onClick={copy}>
   <Upload/>{copying?t('Copying ','A copiar ')+progress:t('Add all to project','Adicionar tudo ao projeto')+' ('+pending.length+')'}
  </button>:pack.project.length>0&&<span className="synced"><CheckCircle2/>{t('All active recordings saved','Todas as gravações ativas guardadas')}</span>}
  {failed&&<p role="alert">{t('Copy interrupted. Try again to add the remaining recordings.','Cópia interrompida. Tenta novamente para adicionar as gravações em falta.')}</p>}
 </div>
}
