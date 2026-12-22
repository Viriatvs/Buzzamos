import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,CheckCircle2,Circle,Download,Mic,Search,Square,Trash2,Upload} from 'lucide-react'
import type {Lang} from '../shared'
import {Gabriel} from './Art'
import {projectUrl,saveTake,situations,type ProjectTake,type Take} from './voicePack'
import './gabriel.css'
import {catalogChanged,selectPack,total,useCatalog,type Pack} from './voiceCatalog'
import {PackLibrary} from './PackLibrary'
import {copyPhrases,editProject} from './projectVoice'

function Player({take}:{take:Take}){
 const [url,setUrl]=useState('')
 useEffect(()=>{
  const src=URL.createObjectURL(take.blob)
  setUrl(src)
  return ()=>URL.revokeObjectURL(src)
 },[take.blob])
 return <div className="takeAudio">
  <audio controls preload="metadata" src={url||undefined} onPlay={e=>{
   for(const audio of document.querySelectorAll('audio'))if(audio!==e.currentTarget)audio.pause()
  }}/>
  <a href={url} download={take.name} aria-label={'Download '+take.name}><Download/></a>
 </div>
}

export default function GabrielStudio({initial}:{initial:Lang}){
 const {packs}=useCatalog()
 const [ui,setUI]=useState(initial)
 const [editing,edit]=useState<Pick<Pack,'lang'|'name'>>()
 const pack=packs.find(p=>p.lang===editing?.lang&&p.name===editing.name)
 return pack?<Editor pack={pack} back={()=>edit(undefined)}/>:<PackLibrary ui={ui} setUI={setUI} edit={edit}/>
}

function Editor({pack,back}:{pack:Pack;back:()=>void}){
 const {lang,name:packTitle}=pack
 const {selection,writable}=useCatalog()
 const pt=lang==='pt-PT'
 const t=(en:string,port:string)=>pt?port:en
 const groups=situations(pt)
 const all=groups.flatMap(g=>g.items)
 const [id,select]=useState('welcome')
 const scene=all.find(s=>s.id===id)!
 const clips=pack.local
 const [progress,setProgress]=useState('')
 const [draft,setDraft]=useState<Take>()
 const [error,setError]=useState('')
 const [query,search]=useState('')
 const [busy,setBusy]=useState(false)
 const [seconds,setSeconds]=useState<number>()
 const recorder=useRef<MediaRecorder>()
 const mounted=useRef(true)
 const file=useRef<HTMLInputElement>(null)
 const locked=busy||seconds!==undefined||!!draft
 const here=clips.filter(c=>c.scene===id)
 const defaults=pack.project.filter(c=>c.scene===id)
 const projectOnly=defaults.filter(c=>!here.some(x=>x.id===c.id))
 const pending=clips.filter(c=>c.enabled&&!pack.project.some(p=>p.id===c.id))
 const projectError=t('Some phrases are saved only in this browser. Check the local server and retry copying them.','Algumas frases só ficaram neste navegador. Verifica o servidor local e tenta copiá-las novamente.')
 async function copyPack(){
  setBusy(true)
  setError('')
  try{await copyPhrases(pending,setProgress)}
  catch{setError(projectError)}
  finally{await catalogChanged();setProgress('');setBusy(false)}
 }
 async function publish(c:ProjectTake,blob?:Blob){
  if(!confirm(blob?t('Copy the pack name and this phrase to the project? They will be public when pushed to GitHub.','Copiar o nome do pacote e esta frase para o projeto? Ficarão públicos quando forem enviados para o GitHub.'):t('Remove this project copy? Your browser recording will stay.','Remover esta frase do projeto? A gravação no navegador será mantida.')))return
  setBusy(true)
  setError('')
  try{
   await editProject(c,blob)
   await catalogChanged()
  }catch{setError(t('Could not update the project. Use localhost with the latest game server.','Não foi possível atualizar o projeto. Usa o localhost com o servidor atualizado.'))}
  finally{setBusy(false)}
 }
 const storageError=t('Could not access browser storage. Check free space and site permissions.','Não foi possível aceder ao armazenamento. Verifica o espaço livre e as permissões.')
 useEffect(()=>{
  mounted.current=true
  return ()=>{
   mounted.current=false
   recorder.current?.stream.getTracks().forEach(track=>track.stop())
  }
 },[])
 useEffect(()=>{document.documentElement.lang=lang},[lang])
 useEffect(()=>{
  if(!locked)return
  const warn=(e:BeforeUnloadEvent)=>e.preventDefault()
  window.addEventListener('beforeunload',warn)
  return ()=>window.removeEventListener('beforeunload',warn)
 },[locked])
 async function change(take:Take,remove=false){
  setBusy(true)
  setError('')
  try{
   if(remove&&writable&&defaults.some(d=>d.id===take.id)){
    try{await editProject(take)}catch{setError(t('Could not delete the project recording.','Não foi possível apagar a gravação do projeto.'));return}
   }
   await saveTake(take,remove)
   if(writable&&draft===take){
    try{await editProject(take,take.blob)}catch{setError(projectError)}
   }
   await catalogChanged()
   setDraft(undefined)
  }catch{setError(storageError)}
  finally{setBusy(false)}
 }
 async function prepare(blob:Blob,name:string){
  setBusy(true)
  setError('')
  try{
   if(blob.size>20*1024*1024)throw Error()
   const context=new AudioContext()
   try{
    const audio=await context.decodeAudioData(await blob.arrayBuffer())
    if(audio.duration>61||!audio.duration)throw Error()
    setDraft({id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),lang,pack:packTitle,scene:id,name,blob,enabled:true,duration:audio.duration})
   }finally{void context.close()}
  }catch{setError(t('Choose a playable audio file up to 60 seconds and 20 MB.','Escolhe um ficheiro de áudio válido até 60 segundos e 20 MB.'))}
  finally{setBusy(false)}
 }
 async function record(){
  setError('')
  setBusy(true)
  document.querySelectorAll('audio').forEach(audio=>audio.pause())
  let stream:MediaStream|undefined
  try{
   stream=await navigator.mediaDevices.getUserMedia({audio:true})
   if(!mounted.current){stream.getTracks().forEach(track=>track.stop());return}
   const rec=new MediaRecorder(stream)
   recorder.current=rec
   const parts:Blob[]=[]
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   const started=Date.now()
   rec.start()
   setSeconds(0)
   const timer=window.setInterval(()=>{
    const elapsed=Math.floor((Date.now()-started)/1000)
    if(elapsed>=60&&rec.state==='recording')rec.stop()
    else setSeconds(elapsed)
   },250)
   rec.onstop=()=>{
    clearInterval(timer)
    rec.stream.getTracks().forEach(track=>track.stop())
    recorder.current=undefined
    if(!mounted.current)return
    setSeconds(undefined)
    const type=rec.mimeType||parts[0]?.type||'audio/webm'
    void prepare(new Blob(parts,{type}),scene.title+' '+(here.length+1)+(type.includes('mp4')?'.m4a':type.includes('ogg')?'.ogg':'.webm'))
   }
  }catch{
   stream?.getTracks().forEach(track=>track.stop())
   setError(t('Allow microphone access on HTTPS or localhost, or upload a file.','Permite o acesso ao microfone em HTTPS ou localhost, ou envia um ficheiro.'))
  }finally{setBusy(false)}
 }
 const matches=(value:string)=>value.toLowerCase().includes(query.trim().toLowerCase())
 return <main className="studio">
  <div className="studioWrap">
   <header>
    <button disabled={locked} onClick={back}><ArrowLeft/>{t('Voice packs','Pacotes de voz')}</button>
    <strong>{pt?'Português · PT':'English · EN'}</strong>
   </header>
   <div className="studioHero">
    <div className="studioPortrait"><Gabriel pose="present" burglar={['burglar','steal','escaped','stolen','intro-steal'].includes(id)}/></div>
    <div className="packHeading"><small>{t('Presenter settings','Configuração do apresentador')}</small><h1>{packTitle}</h1>
     <p>{pack.active.size} / {total} {t('situations with active phrases','situações com frases ativas')}</p>
     <progress value={pack.active.size} max={total}/>
    </div>
    <button className="primary applyPack" disabled={locked||!pack.complete||selection[lang]===packTitle} onClick={()=>selectPack(lang,packTitle)}>
     {selection[lang]===packTitle?t('In use','Em uso'):t('Apply pack','Aplicar pacote')}
    </button>
   </div>
   <section className="projectSync">
    <p>{writable?t('Save phrase also writes a WAV file to data/gabriel. These recordings are shared with players and included when you commit the files.','Guardar frase também cria um WAV em data/gabriel. As gravações ficam disponíveis para os jogadores e podem ser incluídas no próximo commit.'):t('Browser storage only. Open the updated server on localhost to save to the project.','Apenas no navegador. Abre o servidor atualizado em localhost para guardar no projeto.')}</p>
    <strong>{pack.project.length} {t('project recordings','gravações no projeto')}</strong>
    {writable&&pending.length>0&&<button disabled={locked} onClick={copyPack}><Upload/>{progress||t('Copy active phrases to project','Copiar frases ativas para o projeto')+' ('+pending.length+')'}</button>}
   </section>
   <div className="studioGrid">
    <nav>
     <label><Search/><input type="search" placeholder={t('Find a situation','Procurar situação')} value={query} onChange={e=>search(e.target.value)}/></label>
     <div className="studioList">{groups.map(g=>{
      const items=g.items.filter(s=>matches(s.title)||matches(g.group))
      return items.length>0&&<section key={g.group}><h3>{g.group}</h3>
       {items.map(s=><button key={s.id} disabled={locked} aria-current={id===s.id} onClick={()=>{select(s.id);setError('')}}>
        {pack.recorded.has(s.id)?<CheckCircle2 className="recorded" aria-label={t('Recorded','Gravada')}/>:<Circle aria-hidden/>}
        {s.title}
       </button>)}
      </section>
     })}{!groups.some(g=>matches(g.group)||g.items.some(s=>matches(s.title)))&&<p>{t('No matching situations','Sem resultados')}</p>}</div>
    </nav>
    <article>
     <small>{groups.find(g=>g.items.includes(scene))?.group}</small>
     <h2>{scene.title}</h2>
     <p className="studioScript">“{scene.example}”</p>
     <p>{t('Keep phrases short. A new scene can interrupt playback.','Usa frases curtas. Uma nova cena pode interromper a reprodução.')}</p>
     {error&&<p role="alert">{error}</p>}
     {!draft?<div className="studioActions">
      {seconds===undefined?<button className="primary" disabled={busy} onClick={record}><Mic/>{t('Record','Gravar')}</button>:
       <button className="stop" onClick={()=>{if(recorder.current?.state==='recording')recorder.current.stop()}}><Square/>{t('Stop','Parar')} · {seconds}s</button>}
      <button disabled={locked} onClick={()=>file.current?.click()}><Upload/>{t('Upload audio','Enviar áudio')}</button>
      <input hidden ref={file} type="file" accept="audio/*" onChange={e=>{
       const f=e.target.files?.[0]
       if(f)void prepare(f,f.name)
       e.target.value=''
      }}/>
     </div>:<div className="studioDraft">
      <input aria-label={t('Phrase name','Nome da frase')} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/>
      <Player take={draft}/>
      <div className="studioActions">
       <button className="primary" disabled={busy||!draft.name.trim()} onClick={()=>change(draft)}>{t('Save phrase','Guardar frase')}</button>
       <button disabled={busy} onClick={()=>setDraft(undefined)}>{t('Discard','Descartar')}</button>
      </div>
     </div>}
     <h3>{t('Saved phrases','Frases guardadas')} · {here.length}</h3>
     <p>{pack.active.has(id)?t('The presenter picks an active phrase at random.','O apresentador escolhe uma frase ativa ao acaso.'):t('Save or enable a phrase to complete this situation.','Guarda ou ativa uma frase para completar esta situação.')}</p>
     {here.map(c=>{
      const shared=defaults.some(d=>d.id===c.id)
      return <section className="studioTake" key={c.id}>
      <div><strong>{c.name}</strong><span>{c.duration.toFixed(1)}s</span>
       <label><input disabled={locked} type="checkbox" checked={c.enabled} onChange={()=>change({...c,enabled:!c.enabled})}/>{t('Active','Ativa')}</label>
       <button disabled={locked} aria-label={t('Delete ','Eliminar ')+c.name} onClick={()=>{if(confirm(shared&&writable?t('Delete this phrase from the browser and project?','Eliminar esta frase do navegador e do projeto?'):t('Delete this browser recording?','Eliminar esta gravação do navegador?')))void change(c,true)}}><Trash2/></button>
      </div>
      <Player take={c}/>
      {writable&&<button disabled={locked} onClick={()=>publish(c,shared?undefined:c.blob)}>{shared?t('Remove from project','Remover do projeto'):t('Add to project','Adicionar ao projeto')}</button>}
     </section>})}
     <h3>{t('Project recordings','Gravações no projeto')} · {defaults.length}</h3>
     <p>{t('Active switches affect only this browser.','Os controlos de ativação só afetam este navegador.')}</p>
     {projectOnly.map((c,i)=><section className="studioTake" key={c.id}>
      <strong>{scene.title+' '+(i+1)}</strong>
      <div className="takeAudio"><audio controls preload="none" src={projectUrl(c)}/></div>
      {writable&&<button disabled={locked} onClick={()=>publish(c)}>{t('Remove from project','Remover do projeto')}</button>}
     </section>)}
     <footer>{t('Other recordings stay in this browser. Download your favorites before clearing site data.','As restantes gravações ficam neste navegador. Descarrega as tuas favoritas antes de limpares os dados do site.')}</footer>
    </article>
   </div>
  </div>
 </main>
}
