import {Editor,LanguageTabs} from './QuestionEditor'
import {QuestionDatabase} from './QuestionDatabase'
import {CoffeeFooter} from './Support'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,Plus,Search,Check,X,Type,Images,Users,ChevronRight,BookOpen,Pencil,Trash2} from 'lucide-react'
import {categories,pictureSets,topics,inCategory,type CategoryLabels,type Lang,type LibraryEntry} from '../shared'
import './library.css'

const headers={'X-Library':'1'}
const types=['text','picture','social'] as const
const levels=['easy','medium','hard']
const mine=(item:LibraryEntry)=>item.customized||item.id.startsWith('user-')
export default function Library({initial,contributor}:{initial:Lang;contributor:boolean}){
 const [lang,language]=useState(initial)
 const pt=lang==='pt-PT', t=(en:string,ptLabel:string)=>pt?ptLabel:en
 const [items,set]=useState<LibraryEntry[]>([]),[status,message]=useState('…')
 const [kind,tab]=useState<LibraryEntry['kind']>('text'),[cat,filter]=useState('all'),[level,difficulty]=useState(''),[own,onlyMine]=useState(false),[query,search]=useState(''),[page,go]=useState(0)
 const [selected,select]=useState<LibraryEntry|null>(null),[editing,edit]=useState(false),[saved,notice]=useState<boolean|'deleted'>(false)
 const [confirming,confirmDelete]=useState(false),[deleting,setDeleting]=useState(false),[deleteError,setDeleteError]=useState('')
 const [contentLang,setContentLang]=useState(initial)
 const shown=selected?.translations[contentLang]
 const [revision,reload]=useState(0)
 const [storage,setStorage]=useState<string>()
 const [custom,setCustom]=useState<CategoryLabels>({}),[creating,create]=useState(false)
 useEffect(()=>{
  document.documentElement.lang=lang
  const controller=new AbortController()
  async function get<T>(url:string):Promise<T>{
   const r=await fetch(url,{headers,signal:controller.signal})
   if(!r.ok)throw Error()
   if(url.startsWith('/api/library?'))setStorage(r.headers.get('X-Library-Storage')??'legacy')
   return r.json()
  }
  Promise.all([get<LibraryEntry[]>('/api/library?lang='+lang),get<CategoryLabels>('/api/library/categories')]).then(([rows,labels])=>{
   if(controller.signal.aborted)return
   setCustom(labels)
   set(rows.filter(mine).reverse().concat(rows.filter(x=>!mine(x))))
   message('')
  }).catch(()=>{if(!controller.signal.aborted)message(t('Could not load the library. Sign in to Admin and try again.','Não foi possível carregar a biblioteca. Inicia sessão em Admin e tenta novamente.'))})
  return ()=>controller.abort()
 },[lang,revision])
 const labels={...(kind==='picture'?pictureSets:categories),...custom}
 const names=pt?['Texto','Imagens','Social']:['Text','Pictures','Social']
 const levelName=(s:string)=>(pt?['Fácil','Médio','Difícil']:['Easy','Medium','Hard'])[levels.indexOf(s)]
 const title=(x:LibraryEntry)=>[x.category,...x.alsoIn??[]].map(id=>labels[id]?.[+pt]||'Social').join(' · ')
 const visible=items.filter(x=>x.kind===kind&&(!own||mine(x))&&(!level||level===x.difficulty)&&(cat==='all'||inCategory(x,cat))&&[x.title,...x.answers,x.detail,x.topic,...(x.topic?topics[x.topic]??[]:[]),title(x)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function reset(){filter('all');difficulty('');onlyMine(false);search('');go(0);notice(false)}
 function turn(p:number){go(p);window.scrollTo(0,0)}
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(editing||selected||creating){dialog.current?.showModal();dialog.current?.scrollTo(0,0)}},[editing,selected,creating])
 function close(){dialog.current?.close();select(null);edit(false);create(false);confirmDelete(false);setDeleteError('')}
 const size=24
 async function deleteQuestion(){
  if(!selected||deleting)return
  setDeleting(true)
  setDeleteError('')
  try{
   const response=await fetch('/api/library/'+encodeURIComponent(selected.id),{method:'DELETE',headers})
   if(response.status===423){setDeleteError(t('Finish active games before deleting questions.','Termina os jogos em curso antes de apagar perguntas.'));return}
   if(response.status===409){setDeleteError(t('Keep at least four pictures in this category.','Mantém pelo menos quatro imagens nesta categoria.'));return}
   if(!response.ok&&response.status!==404)throw Error()
   set(rows=>rows.filter(x=>x.id!==selected.id))
   if(page&&visible.length===page*size+1)turn(page-1)
   close()
   notice('deleted')
  }catch{setDeleteError(t('Could not delete the question. Try again.','Não foi possível apagar a pergunta. Tenta novamente.'))}
  finally{setDeleting(false)}
 }
 return <main className="lib"><div className="libwrap">
 <nav><a href="/admin"><ArrowLeft size={18}/> Admin</a>{!contributor&&<a href="/import">{t('Import','Importar')}</a>}<button onClick={()=>language(pt?'en':'pt-PT')}>{pt?'EN':'PT'}</button></nav>
 <header><div><small>★ {items.length} {t('ENTRIES','REGISTOS')}</small><h1>{t('Question library','Biblioteca de perguntas')}</h1></div>
 <div className="libactions">{!contributor&&kind!=='social'&&<button disabled={!!status} onClick={()=>create(true)}><Plus size={18}/>{t('New category','Nova categoria')}</button>}
 <button className="libgold" disabled={!!status} onClick={()=>{notice(false);setContentLang(lang);edit(true)}}><Plus/>{t('Add question','Adicionar pergunta')}</button></div></header>
 {storage==='project'&&<p>{t('Changes are saved on the server.','As alterações são guardadas no servidor.')}</p>}
 {!contributor&&<QuestionDatabase pt={pt} writable={storage==='project'} refresh={()=>{notice(false);reset();reload(n=>n+1)}}/>}
 {storage==='legacy'&&<p role="alert">{t('Restart the local server before editing to save changes in the project.','Reinicia o servidor local antes de editar para guardar as alterações no projeto.')}</p>}
 <section className="libtabs">{types.filter(k=>!contributor||k!=='social').map((k,i)=>{const Icon=[Type,Images,Users][i];return <button key={k} aria-pressed={kind===k} onClick={()=>{reset();tab(k)}}><Icon size={18}/>{names[i]} <b>{items.filter(x=>x.kind===k).length}</b></button>})}</section>
 <div className="libfilters">
 <label><Search size={19}/><input aria-label={t('Search','Pesquisar')} type="search" placeholder={t('Search questions and answers','Pesquisar perguntas e respostas')} value={query} onChange={e=>{search(e.target.value);go(0)}}/></label>
 <select aria-label={t('Category','Categoria')} value={cat} onChange={e=>{filter(e.target.value);go(0)}}>{Object.entries(labels).filter(([id])=>kind!=='social'||id==='all'||items.some(x=>x.kind==='social'&&inCategory(x,id))).map(([id,label])=><option key={id} value={id}>{id==='all'?t('All categories','Todas as categorias'):label[+pt]}</option>)}</select>
 {kind!=='social'&&<><select aria-label={t('Difficulty','Dificuldade')} value={level} onChange={e=>{difficulty(e.target.value);go(0)}}><option value="">{t('All levels','Todos os níveis')}</option>{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select>
 {!contributor&&<button aria-pressed={own} onClick={()=>{onlyMine(!own);go(0)}}><BookOpen size={17}/>{t('My questions','As minhas perguntas')}</button>}</>}
 </div>
 {saved&&<p role="status">{saved==='deleted'?t('Question deleted.','Pergunta apagada.'):t('Saved! Players can choose a category before each round.','Guardada! Os jogadores podem escolher uma categoria antes de cada ronda.')}</p>}
 {status?<p>{status}</p>:!visible.length?<p>{t('No matches','Sem resultados')} <button onClick={reset}>{t('Clear filters','Limpar filtros')}</button></p>:<>
 <div className={'libgrid '+kind}>{visible.slice(page*size,(page+1)*size).map(x=><button key={x.id} onClick={()=>{setContentLang(lang);select(x)}}>
 {x.image&&<img src={x.image} alt=""/>}
 <span><small>{title(x)} {x.difficulty&&' · '+levelName(x.difficulty)} {mine(x)&&' ★'}</small><strong>{x.title}</strong></span><ChevronRight size={18}/></button>)}</div>
 <footer><button disabled={!page} onClick={()=>turn(page-1)}>←</button>{page*size+1} – {Math.min(visible.length,(page+1)*size)} / {visible.length}<button disabled={(page+1)*size>=visible.length} onClick={()=>turn(page+1)}>→</button></footer></>}
 <dialog ref={dialog} onCancel={e=>{if(deleting)e.preventDefault();else close()}}><button className="libclose" disabled={deleting} aria-label={t('Close','Fechar')} onClick={close}><X/></button>
 {creating&&<NewCategory t={t} done={(id,name)=>{close();reset();setCustom({...custom,[id]:[name,name]});filter(id)}}/>}
 {confirming&&shown&&<article>
 <h2>{t('Delete question?','Apagar pergunta?')}</h2>
 <p><strong>{shown.title}</strong></p>
 <p>{t('This removes both language versions from the library and future games. You can’t undo this.','As duas versões da pergunta serão removidas da biblioteca e dos próximos jogos. Esta ação é irreversível.')}</p>
 {deleteError&&<p role="alert">{deleteError}</p>}
 <section className="libactions">
 <button disabled={deleting} onClick={()=>{confirmDelete(false);setDeleteError('')}}>{t('Cancel','Cancelar')}</button>
 <button className="libdelete" disabled={deleting} onClick={deleteQuestion}><Trash2 size={18}/>{t('Delete permanently','Apagar definitivamente')}</button>
 </section></article>}
 {selected&&shown&&!editing&&!confirming&&<article>
 <LanguageTabs lang={contentLang} change={setContentLang}/>
 <small>{title(selected)} · {levelName(selected.difficulty)||'A / B'}</small>
 {selected.image&&<img alt="" src={selected.image}/>}<h2>{shown.title}</h2>
 {shown.answers.map((a,i)=><div key={i} className={i===selected.correct?'right':''}>{i===selected.correct&&<Check size={18}/>}{a}</div>)}
 <p>{shown.detail}</p>{selected.image&&shown.answers.length===1&&<p>{t('The game picks three other choices, prioritising this category.','O jogo escolhe mais três opções, dando prioridade a esta categoria.')}</p>}
 <section className="libactions">
 {selected.kind!=='social'&&<button className="libgold" onClick={()=>edit(true)}><Pencil size={18}/>{t('Edit question','Editar pergunta')}</button>}
 {!contributor&&<button className="libdelete" onClick={()=>confirmDelete(true)}><Trash2 size={18}/>{t('Delete question','Apagar pergunta')}</button>}
 </section></article>}
 {editing&&<Editor initialLang={contentLang} entry={selected} custom={custom} initialCategory={cat} initialPicture={kind==='picture'} pt={pt} t={t} levelName={levelName} done={k=>{
  close();reload(revision+1)
  if(selected?.kind==='text'){notice(false);go(0);return}
  tab(k);reset();onlyMine(true);notice(true);window.scrollTo(0,0)
 }}/>}
 </dialog><CoffeeFooter pt={pt}/></div></main>
}

function NewCategory({t,done}:{t:(a:string,b:string)=>string;done:(id:string,name:string)=>void}){
 const [error,warn]=useState(''),[busy,lock]=useState(false)
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const name=String(new FormData(e.currentTarget).get('name')).trim().replace(/\s+/gu,' ')
  lock(true)
  try{
   const r=await fetch('/api/library/categories',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({name})})
   if(r.ok){done((await r.json()).id,name);return}
   warn(r.status===409?t('That category already exists.','Essa categoria já existe.'):t('Choose a different name.','Escolhe outro nome.'))
  }catch{warn(t('Could not save.','Não foi possível guardar.'))}
  finally{lock(false)}
 }
 return <form onSubmit={save}><h2>{t('New category','Nova categoria')}</h2><fieldset disabled={busy}>
 <label>{t('Category name','Nome da categoria')}<input name="name" required maxLength={40}/></label>
 <p>{t('Use this name for text and picture questions in both languages.','Este nome aplica-se a perguntas de texto e de imagem nos dois idiomas.')}</p>
 {error&&<p role="alert">{error}</p>}
 <button className="libgold">{t('Create category','Criar categoria')}</button></fieldset></form>
}
