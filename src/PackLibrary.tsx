import {useEffect,useState} from 'react'
import {ArrowLeft,ChevronRight,Mic,Plus,Save} from 'lucide-react'
import type {Lang} from '../shared'
import {Gabriel} from './Art'
import {defaultChoice,presenterChoices,PresenterLibrary} from './Presenters'
import {scriptText} from './voiceScript'
import {PackSync} from './PackSync'
import {copyPhrases} from './projectVoice'
import type {Take} from './voicePack'
import {catalogChanged,changePack,createPack,saveHost,total,useCatalog,voiceContributor,type Pack} from './voiceCatalog'

function HostDefaults({pt}:{pt:boolean}){
 const {host,packs,writable}=useCatalog()
 const choices=presenterChoices(host,packs)
 const [presenter,choose]=useState('')
 const current=choices.find(p=>p.id===presenter)??defaultChoice(choices,host)
 const [status,setStatus]=useState<'saving'|'saved'|'error'>()
 const t=(en:string,port:string)=>pt?port:en
 useEffect(()=>choose(''),[host])
 return <section className="packSettings">
  <label className="voiceSelector">{t('Default presenter','Apresentador predefinido')}
   <select value={current.id} onChange={e=>{choose(e.target.value);setStatus(undefined)}}>
    {choices.map(p=><option key={p.id} value={p.id}>{p.name} · {p.lang??t('Gibberish','Algaraviada')}</option>)}
   </select>
  </label>
  <div className="saveDefaults">
   <p>{t('This host appears first when the game opens. Players can switch hosts with the arrows.','Este apresentador aparece primeiro ao abrir o jogo. Os jogadores podem mudar com as setas.')}</p>
   <button className="primary" disabled={!writable||status==='saving'} onClick={async()=>{
    setStatus('saving')
    try{
     const voices={en:'','pt-PT':''}
     if(current.lang)voices[current.lang]=current.pack??''
     await saveHost({...host,presenter:current.name,voices})
     localStorage.removeItem('selectedPresenter')
     setStatus('saved')
    }catch{setStatus('error')}
   }}><Save/>{t('Save defaults','Guardar predefinições')}</button>
   {status==='saved'&&<small role="status">{t('Saved to data/host.json','Guardado em data/host.json')}</small>}
   {status==='error'&&<p role="alert">{t('Could not save defaults.','Não foi possível guardar as predefinições.')}</p>}
  </div>
 </section>
}

export function PackLibrary({ui,setUI,edit}:{ui:Lang;setUI:(lang:Lang)=>void;edit:(pack:Pick<Pack,'name'|'lang'>)=>void}){
 const {packs,storageMissing,projectMissing,writable}=useCatalog()
 const [renaming,setRenaming]=useState<Pack>()
 const [replacement,setReplacement]=useState('')
 const [changeFailed,setChangeFailed]=useState(false)
 const nextName=replacement.trim().normalize('NFC')
 const [creating,showForm]=useState(false)
 const [name,setName]=useState('')
 const [lang,setLang]=useState<Lang|''>('')
 const [saving,setSaving]=useState(false)
 const [failed,setFailed]=useState(false)
 const pt=ui==='pt-PT'
 const t=(en:string,port:string)=>pt?port:en
 async function update(pack:Pack,value?:string){
  if(!value&&!confirm(t('Delete "'+pack.name+'" ('+pack.lang+') and all its recordings? This cannot be undone.',
   'Eliminar "'+pack.name+'" ('+pack.lang+') e todas as suas gravações? Esta ação é irreversível.')))return
  setSaving(true)
  setChangeFailed(false)
  try{await changePack(pack,value);setRenaming(undefined)}
  catch{setChangeFailed(true)}
  finally{setSaving(false)}
 }
 const [zip,setZip]=useState<File>()
 const [clips,setClips]=useState<Take[]>([])
 const [issue,setIssue]=useState('')
 const [progress,setProgress]=useState('')
 useEffect(()=>{
  let current=true
  setClips([])
  setIssue('')
  setProgress('')
  if(!zip||!lang)return
  setProgress(zip.name)
  import('./importVoices').then(({readVoices})=>readVoices(zip,lang,pt,text=>{if(current)setProgress(text)}))
   .then(rows=>{if(current)setClips(rows)})
   .catch(err=>{if(current)setIssue(err.code||!err.message?t('Cannot read this ZIP.','Não foi possível ler este ZIP.'):err.message)})
   .finally(()=>{if(current)setProgress('')})
  return ()=>{current=false}
 },[zip,lang,pt])
 const title=name.trim().normalize('NFC')
 const duplicate=packs.some(p=>p.lang===lang&&p.name.toLowerCase()===title.toLowerCase())
 const reserved=['gabriel','algaraviada','gibberish'].includes(title.toLowerCase())
 const long=new TextEncoder().encode(title).length>64
 const invalid=!title||!lang||duplicate||reserved||long||saving||!!zip&&(!clips.length||!!progress||clips[0].lang!==lang)
 useEffect(()=>{document.documentElement.lang=ui},[ui])
 return <main className="studio">
  <div className="studioWrap">
   <header>
    <a href="/admin"><ArrowLeft/> Admin</a>
    <a href="/">Buzz’a-mos</a>
    {!voiceContributor&&<a href="/import">{t('Import','Importar')}</a>}
    <select aria-label={t('Page language','Idioma da página')} value={ui} onChange={e=>setUI(e.target.value as Lang)}>
     <option value="en">English</option><option value="pt-PT">Português (Portugal)</option>
    </select>
   </header>
   <div className="studioHero">
    <div className="studioPortrait"><Gabriel pose="present"/></div>
    <div><small>BUZZ’A-MOS</small><h1>{t('Host','Apresentador')}</h1></div>
   </div>
   {!voiceContributor&&<><HostDefaults pt={pt}/><PresenterLibrary pt={pt}/></>}
   <div className="packsTitle">
    <h2>{t('Voice packs','Pacotes de voz')}</h2>
    {!creating&&<button className="primary" onClick={()=>{showForm(true);setName('');setLang('');setFailed(false)}}><Plus/>{t('New voice pack','Novo pacote de voz')}</button>}
   </div>
   <p>{t('Record all '+total+' situations for full coverage. The two category prompts are optional and stay silent if missing.','Grava as '+total+' situações para cobrir todo o jogo. As duas frases de escolha de categoria são opcionais. Sem gravação, ficam em silêncio.')}</p>
   <p>{writable?t('Recordings saved on the server can be heard by all players.','Todos os jogadores podem ouvir as gravações guardadas no servidor.'):t('New recordings stay in this browser. Run the updated local server and open localhost to save to the project.','As novas gravações ficam neste navegador. Inicia o servidor local atualizado e abre localhost para guardar no projeto.')}</p>
   {storageMissing&&<p role="alert">{t('Browser storage unavailable.','O armazenamento do navegador não está disponível.')}</p>}
   {failed&&<p role="alert">{t('Could not create pack. Check the connection or try a different name.','Não foi possível criar o pacote. Verifica a ligação ou tenta outro nome.')}</p>}
   {projectMissing&&<p role="alert">{t('Could not load project recordings.','Não foi possível carregar as gravações do projeto.')}</p>}
   {creating&&<form className="newPack" onSubmit={async e=>{
    e.preventDefault()
    if(!lang||invalid)return
    setSaving(true)
    try{
     await createPack(lang,title,zip?clips:[])
     if(zip&&writable){
      try{await copyPhrases(clips.map(c=>({...c,pack:title})),setProgress)}
      catch{
       setIssue(t('The pack is saved in this browser. Open it below and choose “Add all to project” to retry.','O pacote ficou neste navegador. Abre-o abaixo e escolhe “Adicionar tudo ao projeto” para tentar novamente.'))
       setProgress('')
       return
      }
      finally{await catalogChanged()}
     }
     edit({lang,name:title})
    }catch{setFailed(true)}
    finally{setSaving(false)}
   }}>
    <label>{t('Pack name','Nome do pacote')}
     <input autoFocus required value={name} onChange={e=>setName(e.target.value)} placeholder={t('e.g. Studio One','Ex. Voz da festa')}/>
    </label>
    <label>{t('Pack language','Idioma do pacote')}
     <select required value={lang} onChange={e=>setLang(e.target.value as Lang)}>
      <option value="" disabled>{t('Choose a language','Escolhe um idioma')}</option>
      <option value="pt-PT">Português (PT)</option><option value="en">English (EN)</option>
     </select>
    </label>
    <button className="primary" disabled={invalid}>{t('Create pack','Criar pacote')}</button>
    <button type="button" disabled={saving} onClick={()=>{setZip(undefined);showForm(false)}}>{t('Cancel','Cancelar')}</button>
    <div className="zipImport">
     <label>{t('Import MP3s from ZIP (optional)','Importar MP3 de um ZIP (opcional)')}
      <input type="file" accept=".zip,application/zip" disabled={saving} onChange={e=>{setClips([]);setZip(e.target.files?.[0])}}/>
     </label>
     <a download={'Gabriel-'+(lang||ui)+'.txt'} href={'data:text/plain;charset=utf-8,'+encodeURIComponent('\uFEFF'+scriptText((lang||ui)==='pt-PT'))}>{t('Download recording script','Descarregar guião')} · {(lang||ui)==='pt-PT'?'PT':'EN'}</a>
     {zip&&<button type="button" disabled={saving} onClick={e=>{
      const input=e.currentTarget.form!.querySelector<HTMLInputElement>('input[type=file]')!
      input.value=''
      setZip(undefined)
     }}>{t('Remove ZIP','Remover ZIP')}</button>}
     <p>{t('Use the script filenames. Extra takes end in _2.mp3, _3.mp3, etc.','Usa os nomes do guião. As versões extra terminam em _2.mp3, _3.mp3, etc.')}</p>
     {zip&&<p role="status">{zip.name} · {!lang?t('Choose a language','Escolhe um idioma'):progress|| (clips.length?clips.length+' MP3 · '+new Set(clips.map(c=>c.scene)).size+' / '+total+t(' situations',' situações'):'')}</p>}
     {issue&&<p role="alert">{issue}</p>}
    </div>
    {(duplicate||reserved||long)&&<p role="alert">{long?t('Choose a shorter name.','Escolhe um nome mais curto.'):t('That name is already in use for this language.','Este nome já está em uso para este idioma.')}</p>}
   </form>}
   {!packs.length&&!creating&&<div className="emptyPacks">
    <Mic/><h3>{t('No voice packs yet','Ainda não há pacotes de voz')}</h3>
    <p>{t('Create a pack to start recording or uploading phrases.','Cria um pacote para começares a gravar ou a enviar frases.')}</p>
   </div>}
   {changeFailed&&<p role="alert">{t('Could not update pack. Refresh and try again.','Não foi possível atualizar o pacote. Atualiza a página e tenta novamente.')}</p>}
   <div className="packCards">{packs.map(p=>{
    const canManage=!projectMissing&&(!p.shared||writable)
    const editing=canManage&&renaming?.name===p.name&&renaming.lang===p.lang
    const language=<small>{p.lang==='en'?'EN · English':'PT · Português'}</small>
    const details=<>
     <progress value={p.active.size} max={total}/>
     <span>{p.active.size} / {total} · {p.complete?t('Ready','Disponível'):t('In progress','Em preparação')}</span>
     {!voiceContributor&&<span className="packCreator">{p.owner?t('Created by ','Criado por ')+p.owner:
      p.author?t('Package author: ','Autor do pacote: ')+p.author:t('Creator unknown','Criador desconhecido')}</span>}
    </>
    const invalidName=editing&&(!nextName||new TextEncoder().encode(nextName).length>64||
     ['gabriel','algaraviada','gibberish'].includes(nextName.toLowerCase())||
     packs.some(other=>other!==p&&other.lang===p.lang&&other.name.toLowerCase()===nextName.toLowerCase()))
    return (
    <article key={p.lang+p.name}>
    {editing?
     <form className="renamePack" onSubmit={e=>{e.preventDefault();if(!invalidName&&nextName!==p.name&&!saving)void update(p,nextName)}}
      onKeyDown={e=>{if(e.key==='Escape'&&!saving)setRenaming(undefined)}}>
      {language}
      <input autoFocus aria-label={t('New pack name','Novo nome do pacote')} value={replacement}
       onFocus={e=>e.target.select()} onChange={e=>setReplacement(e.target.value)} readOnly={saving}/>
       {invalidName&&<small role="alert">{t('Choose a short, unique name.','Escolhe um nome curto e único.')}</small>}
      {details}
      <div className="packActions">
       <button className="primary" disabled={saving||invalidName||nextName===p.name}>{t('Save','Guardar')}</button>
       <button type="button" disabled={saving} onClick={()=>setRenaming(undefined)}>{t('Cancel','Cancelar')}</button>
      </div>
     </form>:<>
     <button className="openPack" disabled={saving} onClick={()=>edit(p)}>
      {language}
      <strong>{p.name}</strong>
      {details}
      <ChevronRight/>
     </button>
     {canManage&&<div className="packActions">
       <button disabled={saving} onClick={()=>{setRenaming(p);setReplacement(p.name);setChangeFailed(false)}}>{t('Rename','Mudar nome')}</button>
       <button disabled={saving} onClick={()=>void update(p)}>{t('Delete','Eliminar')}</button>
     </div>}
    </>}
    {writable&&<PackSync pack={p} pt={pt} locked={saving} setBusy={setSaving} refresh={catalogChanged}/>}
    </article>
   )})}</div>
  </div>
 </main>
}
