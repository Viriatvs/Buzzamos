import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Archive,BookOpen,Check,ChevronRight,Copy,Download,FolderOpen,ImagePlus,Library,Mic,Plus,Save,Search,Trash2,X} from 'lucide-react'
import '@fontsource/outfit/latin-500.css'
import '@fontsource/outfit/latin-700.css'
import '@fontsource/outfit/latin-900.css'
import '@fontsource/press-start-2p/latin-400.css'
import {categories,pictureSets,type CategoryLabels,type Lang,type LibraryEntry} from '../shared'
import {audioPath,categoryName,limit,paths,readArchive,reservedCategories,starter,voiceName,type Entry,type Package,type Project} from '../contributions'
import {canPick,download,draftStore,openFolder,ready,recoverPictures,saveFolder,selectFolder} from './creatorFiles'
import {Editor,LanguageTabs,type Submission} from './QuestionEditor'
import {VoiceEditor} from './VoiceEditor'
import {situations,playable,type Take} from './voicePack'
import {wav} from './projectVoice'
import './library.css'
import './contributions.css'

const html='<!doctype html>'+document.documentElement.outerHTML
const total=situations(false).flatMap(g=>g.items).length
const levels=['easy','medium','hard']
const fresh=():Project=>({pack:{...starter,id:crypto.randomUUID(),name:'',author:'',categories:{},questions:[]},assets:{}})
function media(bytes:Uint8Array,type:string){return new Blob([new Uint8Array(bytes)],{type})}
function useImage(bytes?:Uint8Array,path?:string){
 const [url,set]=useState('')
 useEffect(()=>{
  if(!bytes||!path){set('');return}
  const link=URL.createObjectURL(media(bytes,path.endsWith('.jpg')?'image/jpeg':path.endsWith('.png')?'image/png':'image/webp'))
  set(link)
  return ()=>URL.revokeObjectURL(link)
 },[bytes,path])
 return url
}
function Thumb({project,q}:{project:Project;q:Entry}){
 const url=useImage(q.image&&project.assets[q.image]||undefined,q.image)
 return url?<img alt="" src={url}/>:null
}
function Voice({project,change,back}:{project:Project;change:(project:Project)=>void;back:()=>void}){
 const {pack,assets}=project,voice=pack.voice!
 const local=voice.takes.map(t=>{
  const bytes=assets[audioPath(t.id)]
  return {...t,lang:voice.lang,pack:voice.name,blob:media(bytes,'audio/wav'),duration:(bytes.length-44)/48000}
 })
 const active=new Set(local.filter(t=>t.enabled).map(t=>t.scene))
 async function save(take:Take,remove:boolean){
  const next={...assets},key=audioPath(take.id)
  let takes=voice.takes.filter(t=>t.id!==take.id)
  if(remove)delete next[key]
  else{
   if(!next[key])next[key]=new Uint8Array(await (await wav(take.blob)).arrayBuffer())
   const {id,scene,enabled,name}=take
   takes=[...takes,{id,scene,enabled,name:name.trim().slice(0,255)}]
  }
  change({pack:{...pack,voice:{...voice,takes}},assets:next})
 }
 return <VoiceEditor back={back} portable={save} pack={{...voice,local,active,project:[],complete:playable(active),recorded:new Set(local.map(t=>t.scene))}}/>
}

function Creator(){
 const [project,set]=useState(fresh),[dir,connect]=useState<FileSystemDirectoryHandle>()
 const [lang,language]=useState<Lang>('en'),[words,translate]=useState<Lang>('en')
 const pt=lang==='pt-PT',t=(en:string,port:string)=>pt?port:en
 const [busy,lock]=useState(false),[dirty,mark]=useState(false),[notice,info]=useState(''),[error,warn]=useState('')
 const [query,search]=useState(''),[cat,category]=useState('all'),[level,difficulty]=useState(''),[kind,filter]=useState('all')
 const [modal,show]=useState<'new'|'edit'|'preview'|'drafts'|'voice'|'category'>()
 const [drafts,list]=useState<{id:string;name:string;revision:number}[]>([])
 const [studio,record]=useState(false),[selected,select]=useState<Entry>(),[copy,duplicate]=useState(false)
 const [saveFeedback,setSaveFeedback]=useState(false)
 const [noBackup,backupFailed]=useState(false)
 const [recoveredPictures,recovery]=useState<string[]>([])
 const dialog=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null)
 const {pack,assets}=project,{questions,voice}=pack
 const active=new Set(voice?.takes.filter(t=>t.enabled).map(t=>t.scene))
 const custom:CategoryLabels=Object.fromEntries(Object.entries(pack.categories).map(([id,n])=>[id,[n,n]]))
 const labels={...pictureSets,...custom}
 const levelName=(s:string)=>t(['Easy','Medium','Hard'][levels.indexOf(s)],['Fácil','Médio','Difícil'][levels.indexOf(s)])
 const source=useImage(selected?.image?assets[selected.image]:undefined,selected?.image)
 const chosen=selected?.translations[words]
 const entry:LibraryEntry|null=selected&&chosen?{...selected.data,...chosen,id:selected.id,translations:selected.translations,correct:selected.data.kind==='text'?selected.data.correct:0,image:source}:null
 const visible=questions.filter(q=>{
  const d=q.data
  return (kind==='all'||d.kind===kind)&&(!level||level===d.difficulty)&&(cat==='all'||[d.category,...d.alsoIn??[]].includes(cat))&&
   Object.values(q.translations).some(w=>[w.title,...w.answers,w.detail].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 })
 function clear(){search('');category('all');difficulty('');filter('all')}
 function close(){show(undefined);select(undefined);duplicate(false)}
 function change(next:Project){
  set(next);mark(true);warn('');info('')
 }
 function update(changes:Partial<Package>){change({pack:{...pack,...changes},assets})}
 function replace(next:Project,folder?:FileSystemDirectoryHandle,recovered=false){
  if(dirty&&!confirm(t('Leave the current package without exporting it?','Sair do pacote sem o exportar?')))return
  const loaded=recovered?recoverPictures(next):{project:next,restored:[]}
  clear();close();set(loaded.project);recovery(loaded.restored);connect(folder);mark(recovered);info('');warn('')
 }
 useEffect(()=>{document.documentElement.lang=lang},[lang,studio])
 useEffect(()=>{if(modal){dialog.current?.showModal();dialog.current?.scrollTo(0,0)}},[modal])
 useEffect(()=>{
  // Keep the original browser copy until the recovered package is exported.
  if(recoveredPictures.length||(!dirty&&!pack.revision))return
  const timer=setTimeout(()=>{void draftStore('save',pack.id,project).then(()=>backupFailed(false),()=>backupFailed(true))},300)
  return ()=>clearTimeout(timer)
 },[project,dirty,recoveredPictures])
 useEffect(()=>{
  if(!dirty&&!modal)return
  function leave(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
  window.addEventListener('beforeunload',leave)
  return ()=>window.removeEventListener('beforeunload',leave)
 },[dirty,modal])
 async function perform(task:()=>Promise<void>){
  lock(true);setSaveFeedback(false);warn('');info('')
  try{await task()}catch(e){
   if(e instanceof DOMException){
    if(e.name!=='AbortError')warn(t('Choose the extracted Creator folder and allow editing, or use Save New Zip File.','Escolhe a pasta extraída e permite a edição ou usa Guardar novo ficheiro ZIP.'))
   }else warn(e instanceof Error?e.message:t('Unable to open the package.','Não foi possível abrir o pacote.'))
  }finally{lock(false)}
 }
 async function folder(){
  const target=await selectFolder()
  const next=await openFolder(target)
  if(next)replace(next,target)
  else{connect(target);info(t('Folder connected. Save here before zipping it.','Pasta ligada. Guarda aqui antes de criar o ZIP.'))}
 }
 async function save(toFolder:boolean){
  setSaveFeedback(true)
  if(!pack.name.trim()||!pack.author.trim())throw Error(t('Enter a package name and contributor first.','Indica o nome do pacote e o autor.'))
  const next=ready(project,lang)
  let clean=true
  if(toFolder){
   const target=dir??await selectFolder()
   clean=await saveFolder(target,next)
   connect(target)
  }else download(next,html)
  set(next);mark(false);recovery([])
  info(toFolder?t('Saved. Zip the entire folder and send it back.','Guardado. Comprime a pasta toda em ZIP e envia-a.'):t('ZIP created. Send the downloaded file.','ZIP criado. Envia o ficheiro descarregado.'))
  if(!clean)warn(t('Some old media remains. Use Save New Zip File for a clean copy.','Ficaram ficheiros antigos. Usa Guardar novo ficheiro ZIP para obter uma cópia limpa.'))
 }
 async function submit(input:Submission){
  const {image:base64,translations,...data}=input
  const id=selected&&!copy?selected.id:crypto.randomUUID()
  const titles=Object.values(translations).map(v=>v.title.trim().toLowerCase())
  if(questions.some(q=>q.id!==id&&data.kind===q.data.kind&&(data.kind==='text'||data.category===q.data.category)&&Object.values(q.translations).some(w=>titles.includes(w.title.trim().toLowerCase()))))
   throw Error(t('Already in this package. Use another question or picture name.','Já existe neste pacote. Escolhe outra pergunta ou nome.'))
  const next={...assets}
  let image=selected?.image
  if(base64){
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
   const ext=bytes[0]===137?'png':bytes[0]===255?'jpg':bytes[0]===82?'webp':''
   if(!ext)throw Error(t('Choose a JPG, PNG or WebP.','Escolhe JPG, PNG ou WebP.'))
   const bitmap=await createImageBitmap(media(bytes,'image/'+ext))
   const pixels=bitmap.width*bitmap.height
   bitmap.close()
   if(pixels>25000000)throw Error(t('Choose an image up to 25 MP.','Escolhe uma imagem até 25 MP.'))
   image='images/'+crypto.randomUUID()+'.'+ext
   next[image]=bytes
  }
  const row:Entry={id,data,translations,image}
  const updated={...pack,questions:selected&&!copy?questions.map(q=>q.id===id?row:q):[row,...questions]}
  change({pack:updated,assets:Object.fromEntries(paths(updated).map(key=>[key,next[key]]))})
 }
 function remove(){
  if(!confirm(t('Delete this question from the package?','Apagar esta pergunta do pacote?')))return
  const next={...pack,questions:questions.filter(q=>q!==selected)}
  change({pack:next,assets:Object.fromEntries(paths(next).map(key=>[key,assets[key]]))});close()
 }
 function removeVoice(){
  if(!confirm(t('Remove this voice pack and all of its takes? Your questions will stay.','Remover este pacote de voz e todas as suas gravações? As perguntas serão mantidas.')))return
  const next={...pack,voice:undefined}
  change({pack:next,assets:Object.fromEntries(paths(next).map(key=>[key,assets[key]]))})
 }
 const feedback=<>{notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}</>
 if(studio&&voice)return <Voice project={project} change={change} back={()=>record(false)}/>
 return <main className="lib contributions"><div className="libwrap">
 <nav><strong>★ BUZZ’A-MOS</strong><div className="libactions">
 <button disabled={busy} onClick={()=>void perform(async()=>{
  const results=await draftStore('list')
  list(Array.isArray(results)?results:[]);show('drafts')
 })}><Archive size={17}/>{t('My packages','Os meus pacotes')}</button>
 <button onClick={()=>language(pt?'en':'pt-PT')}>{pt?'EN':'PT'}</button></div></nav>
 <header><div><small>{t('OFFLINE EDITOR','EDITOR OFFLINE')}</small><h1>Buzzamos Creator</h1></div>
 <div className="libactions">
 {canPick()&&<button disabled={busy} onClick={()=>void perform(folder)}><FolderOpen/>{t('Open folder','Abrir pasta')}</button>}
 <button disabled={busy} title={t('Open a previous ZIP or create a new one here.','Abre um ZIP anterior ou cria um novo aqui.')} onClick={()=>file.current?.click()}><Archive/>{t('Load Previous Zip','Carregar ZIP anterior')}</button>
 <input hidden ref={file} type="file" accept=".zip" onChange={e=>{
  const zip=e.target.files?.[0];e.target.value=''
  if(zip)void perform(async()=>{if(zip.size>limit)throw Error('ZIP > 200 MB');replace(readArchive(new Uint8Array(await zip.arrayBuffer())))})
 }}/></div></header>
 <fieldset disabled={busy} className="workarea">
 <section className="conPanel">
 <div className="conHeading"><h2><BookOpen/> {t('Your package','O teu pacote')}</h2><span className="conTag">{dirty?t('Unsaved changes','Alterações por guardar'):pack.revision?'v'+pack.revision:t('New','Novo')}</span></div>
 <div className="conPair"><label>{t('Package name','Nome do pacote')}<input value={pack.name} maxLength={64} onChange={e=>update({name:e.target.value})} placeholder={t('Friday quiz','Quiz de sexta')}/></label>
 <label>{t('Contributor','Autor')}<input maxLength={64} value={pack.author} onChange={e=>update({author:e.target.value})} placeholder={t('Your name','O teu nome')}/></label></div>
 {dir&&<p>{dir.name}</p>}
 {recoveredPictures.length>0&&<p role="status">{t('Recovered picture questions','Perguntas com imagem recuperadas')} · {recoveredPictures.join(', ')}. {t('Check the answers and download the ZIP before closing.','Confirma as respostas e descarrega o ZIP antes de fechar.')}</p>}
 {!saveFeedback&&feedback}
 {noBackup&&<p role="alert">{t('Browser backup unavailable. Save a ZIP before leaving.','Sem cópia no navegador. Guarda o ZIP antes de sair.')}</p>}
 </section>
 <div className="conHeading"><h2><Library/> {t('Questions','Perguntas')} · {questions.length}</h2><div className="libactions">
 <button onClick={()=>show('category')}><Plus size={18}/>{t('New category','Nova categoria')}</button>
 <button className="libgold" onClick={()=>{translate(lang);show('new')}}><Plus size={20}/>{t('Add question','Adicionar pergunta')}</button></div></div>
 {questions.length>0?<><div className="libfilters">
 <label><Search/><input type="search" value={query} placeholder={t('Search questions and answers','Pesquisar perguntas e respostas')} onChange={e=>search(e.target.value)}/></label>
 <select aria-label={t('Type','Tipo')} value={kind} onChange={e=>filter(e.target.value)}><option value="all">{t('All types','Todos os tipos')}</option><option value="text">{t('Text','Texto')}</option><option value="picture">{t('Pictures','Imagens')}</option></select>
 <select aria-label={t('Category','Categoria')} value={cat} onChange={e=>category(e.target.value)}>{Object.entries(labels).map(([id,n])=><option key={id} value={id}>{id==='all'?t('All categories','Todas as categorias'):n[+pt]}</option>)}</select>
 <select aria-label={t('Difficulty','Dificuldade')} value={level} onChange={e=>difficulty(e.target.value)}><option value="">{t('All levels','Todos os níveis')}</option>{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select></div>
 <div className="libgrid picture">{visible.map(q=><button key={q.id} onClick={()=>{translate(lang);select(q);show('preview')}}>
 {q.image&&<Thumb q={q} project={project}/>}<span><small>{labels[q.data.category][+pt]} · {levelName(q.data.difficulty)}</small><strong>{q.translations[lang].title}</strong></span><ChevronRight/></button>)}</div>
 {!visible.length&&<button onClick={clear}>{t('Clear filters','Limpar filtros')}</button>}</>:<div className="emptyBox"><ImagePlus/>{t('Add a multiple-choice question or a picture. You can edit both languages.','Adiciona uma pergunta de escolha múltipla ou uma imagem. Podes editar os dois idiomas.')}</div>}
 <section className="conPanel"><div className="conHeading"><h2><Mic/>{t('Presenter voice','Voz do apresentador')}</h2>
 {voice?<div className="libactions"><button className="libdelete" aria-label={t('Remove voice pack','Remover pacote de voz')} onClick={removeVoice}><Trash2 size={17}/></button><button onClick={()=>show('voice')}>{t('Rename','Mudar nome')}</button><button onClick={()=>record(true)}>{t('Open studio','Abrir estúdio')} <ChevronRight/></button></div>:<button onClick={()=>show('voice')}><Plus/>{t('New voice pack','Novo pacote de voz')}</button>}</div>
 {voice?<><p>{voice.name} · {voice.lang} · {active.size} / {total} {t('situations','situações')}</p><progress value={active.size} max={total}/></>:<p>{t('Record or upload phrases in English or European Portuguese. You can share a partial pack.','Grava ou envia frases em inglês ou português europeu. Podes partilhar um pacote parcial.')}</p>}</section>
 <p>{t('The folder and ZIP include all pictures and recordings, even inactive takes. Remove private media before sharing. Only active takes go into the game.','A pasta e o ZIP incluem todas as imagens e gravações, mesmo inativas. Remove ficheiros privados antes de partilhar. Só as gravações ativas entram no jogo.')}</p>
 <div className="libactions creatorSave">{canPick()&&<button onClick={()=>void perform(()=>save(true))}><Save size={18}/>{t('Save to folder','Guardar na pasta')}</button>}
 <button className="libgold" onClick={()=>void perform(()=>save(false))}><Download size={19}/>{t('Save New Zip File','Guardar novo ficheiro ZIP')}</button></div>
 {saveFeedback&&feedback}
 </fieldset>
 {modal&&<dialog ref={dialog} onCancel={close}><button className="libclose" aria-label={t('Close','Fechar')} onClick={close}><X/></button>
 {modal==='drafts'&&<><h2>{t('Browser drafts','Rascunhos no navegador')}</h2>
 <button onClick={()=>replace(fresh())}><Plus/>{t('New package','Novo pacote')}</button>
 {drafts.map(d=><div key={d.id} className="conHeading"><button onClick={()=>void perform(async()=>{
  const draft=await draftStore('open',d.id);if(draft&&!Array.isArray(draft))replace(draft,undefined,true)
 })}>{d.name||t('Untitled','Sem título')} · v{d.revision}</button>
 <button aria-label={t('Delete draft','Apagar rascunho')} disabled={d.id===pack.id} onClick={async()=>{if(confirm(t('Delete browser copy?','Apagar cópia do navegador?'))){await draftStore('remove',d.id);list(drafts.filter(x=>x!==d))}}}><Trash2/></button></div>)}</>}
 {(modal==='new'||modal==='edit')&&<Editor initialLang={words} initialPicture={kind==='picture'} initialCategory={kind==='picture'||Object.hasOwn(categories,cat)||custom[cat]?cat:'all'} custom={custom} pt={pt} t={t} levelName={levelName} entry={entry} onSave={submit} done={()=>{clear();close()}}/>}
 {modal==='preview'&&entry&&chosen&&<article><LanguageTabs lang={words} change={translate}/><small>{labels[entry.category][+pt]} · {levelName(entry.difficulty)}</small>
 {entry.image&&<img src={entry.image} alt=""/>}<h2>{entry.kind==='picture'?chosen.detail||t('What can you see?','O que vês?'):chosen.title}</h2>
 {chosen.answers.map((a,i)=><div key={i} className={entry.correct===i?'right':''}>{entry.correct===i&&<Check/>}{a}</div>)}
 {entry.kind==='text'?<p>{chosen.detail}</p>:chosen.answers.length===1&&<p>{t('The game adds three alternatives.','O jogo escolhe mais três opções.')}</p>}
 <section className="libactions"><button className="libgold" onClick={()=>show('edit')}>{t('Edit question','Editar pergunta')}</button>
 <button onClick={()=>{duplicate(true);show('edit')}}><Copy size={17}/>{t('Duplicate','Duplicar')}</button>
 <button className="libdelete" onClick={remove}><Trash2 size={17}/>{t('Delete','Apagar')}</button></section></article>}
 {(modal==='voice'||modal==='category')&&<form onSubmit={e=>{
  e.preventDefault()
  const fields=new FormData(e.currentTarget),n=fields.get('name')
  if(modal==='category'){
   const parsed=categoryName.safeParse(n)
   if(!parsed.success||[...reservedCategories,...Object.values(pack.categories).map(c=>c.toLowerCase())].includes(parsed.data.toLowerCase()))return alert(t('Choose another category name.','Escolhe outro nome.'))
   update({categories:{...pack.categories,['cat-'+crypto.randomUUID().replaceAll('-','').slice(0,16)]:parsed.data}})
  }else{
   const parsed=voiceName.safeParse(n)
   if(!parsed.success)return alert(t('Choose another, shorter name.','Escolhe outro nome mais curto.'))
   update({voice:{name:parsed.data,lang:voice?.lang??fields.get('language') as Lang,takes:voice?.takes??[]}})
   record(true)
  }
  close()
 }}><h2>{modal==='category'?t('New category','Nova categoria'):t('Voice pack','Pacote de voz')}</h2><fieldset>
 <label>{modal==='category'?t('Category name','Nome da categoria'):t('Pack name','Nome do pacote')}<input required name="name" defaultValue={modal==='voice'?voice?.name:undefined} maxLength={modal==='category'?40:64}/></label>
 {modal==='voice'&&<label>{t('Pack language','Idioma do pacote')}<select name="language" defaultValue={voice?.lang??lang} disabled={!!voice}><option value="en">English</option><option value="pt-PT">Português (PT)</option></select></label>}
 <button className="libgold">{modal==='category'?t('Create category','Criar categoria'):t('Open studio','Abrir estúdio')}</button></fieldset></form>}
 </dialog>}
 </div></main>
}
createRoot(document.getElementById('root')!).render(<Creator/>)
