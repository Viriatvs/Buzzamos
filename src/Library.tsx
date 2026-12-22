import {CoffeeFooter} from './Support'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,Plus,Search,ImagePlus,Check,X,Type,Images,Users,ChevronRight,BookOpen,Pencil} from 'lucide-react'
import {categories,pictureSets,topics,topicsFor,inCategory,type CategoryLabels,type Lang,type LibraryEntry} from '../shared'
import './library.css'

const headers={'X-Library':'1'}
const types=['text','picture','social'] as const
const levels=['easy','medium','hard']
const mine=(item:LibraryEntry)=>item.customized||item.id.startsWith('user-')
export default function Library({initial}:{initial:Lang}){
 const [lang,language]=useState(initial)
 const pt=lang==='pt-PT', t=(en:string,ptLabel:string)=>pt?ptLabel:en
 const [items,set]=useState<LibraryEntry[]>([]),[status,message]=useState('…')
 const [kind,tab]=useState<LibraryEntry['kind']>('text'),[cat,filter]=useState('all'),[level,difficulty]=useState(''),[own,onlyMine]=useState(false),[query,search]=useState(''),[page,go]=useState(0)
 const [selected,select]=useState<LibraryEntry|null>(null),[editing,edit]=useState(false),[saved,notice]=useState(false)
 const [revision,reload]=useState(0)
 const [custom,setCustom]=useState<CategoryLabels>({}),[creating,create]=useState(false)
 useEffect(()=>{
  document.documentElement.lang=lang
  const controller=new AbortController()
  async function get<T>(url:string):Promise<T>{
   const r=await fetch(url,{headers,signal:controller.signal})
   if(!r.ok)throw Error()
   return r.json()
  }
  Promise.all([get<LibraryEntry[]>('/api/library?lang='+lang),get<CategoryLabels>('/api/library/categories')]).then(([rows,labels])=>{
   if(controller.signal.aborted)return
   setCustom(labels)
   set(rows.filter(mine).reverse().concat(rows.filter(x=>!mine(x))))
   message('')
  }).catch(()=>{if(!controller.signal.aborted)message(t('Open the library on the host computer using localhost.','Abre a biblioteca no computador do jogo através de localhost.'))})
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
 function close(){dialog.current?.close();select(null);edit(false);create(false)}
 const size=24
 return <main className="lib"><div className="libwrap">
 <nav><a href="/"><ArrowLeft size={18}/> Buzz’a-mos</a><button onClick={()=>language(pt?'en':'pt-PT')}>{pt?'EN':'PT'}</button></nav>
 <header><div><small>★ {items.length} {t('ENTRIES','REGISTOS')}</small><h1>{t('Question library','Biblioteca de perguntas')}</h1></div>
 <div className="libactions">{kind!=='social'&&<button disabled={!!status} onClick={()=>create(true)}><Plus size={18}/>{t('New category','Nova categoria')}</button>}
 <button className="libgold" disabled={!!status} onClick={()=>{notice(false);edit(true)}}><Plus/>{t('Add question','Adicionar pergunta')}</button></div></header>
 <section className="libtabs">{types.map((k,i)=>{const Icon=[Type,Images,Users][i];return <button key={k} aria-pressed={kind===k} onClick={()=>{reset();tab(k)}}><Icon size={18}/>{names[i]} <b>{items.filter(x=>x.kind===k).length}</b></button>})}</section>
 <div className="libfilters">
 <label><Search size={19}/><input aria-label={t('Search','Pesquisar')} type="search" placeholder={t('Search questions and answers','Pesquisar perguntas e respostas')} value={query} onChange={e=>{search(e.target.value);go(0)}}/></label>
 <select aria-label={t('Category','Categoria')} value={cat} onChange={e=>{filter(e.target.value);go(0)}}>{Object.entries(labels).filter(([id])=>kind!=='social'||id==='all'||items.some(x=>x.kind==='social'&&inCategory(x,id))).map(([id,label])=><option key={id} value={id}>{id==='all'?t('All categories','Todas as categorias'):label[+pt]}</option>)}</select>
 {kind!=='social'&&<><select aria-label={t('Difficulty','Dificuldade')} value={level} onChange={e=>{difficulty(e.target.value);go(0)}}><option value="">{t('All levels','Todos os níveis')}</option>{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select>
 <button aria-pressed={own} onClick={()=>{onlyMine(!own);go(0)}}><BookOpen size={17}/>{t('My questions','As minhas perguntas')}</button></>}
 </div>
 {saved&&<p role="status">{t('Saved! Players can choose a category before each round.','Guardada! Os jogadores podem escolher uma categoria antes de cada ronda.')}</p>}
 {status?<p>{status}</p>:!visible.length?<p>{t('No matches','Sem resultados')} <button onClick={reset}>{t('Clear filters','Limpar filtros')}</button></p>:<>
 <div className={'libgrid '+kind}>{visible.slice(page*size,(page+1)*size).map(x=><button key={x.id} onClick={()=>select(x)}>
 {x.image&&<img src={x.image} alt=""/>}
 <span><small>{title(x)} {x.difficulty&&' · '+levelName(x.difficulty)} {mine(x)&&' ★'}</small><strong>{x.title}</strong></span><ChevronRight size={18}/></button>)}</div>
 <footer><button disabled={!page} onClick={()=>turn(page-1)}>←</button>{page*size+1} – {Math.min(visible.length,(page+1)*size)} / {visible.length}<button disabled={(page+1)*size>=visible.length} onClick={()=>turn(page+1)}>→</button></footer></>}
 <dialog ref={dialog} onCancel={close}><button className="libclose" aria-label={t('Close','Fechar')} onClick={close}><X/></button>
 {creating&&<NewCategory t={t} done={(id,name)=>{close();reset();setCustom({...custom,[id]:[name,name]});filter(id)}}/>}
 {selected&&!editing&&<article><small>{title(selected)} · {levelName(selected.difficulty)||'A / B'}</small>
 {selected.image&&<img alt="" src={selected.image}/>}<h2>{selected.title}</h2>
 {selected.answers.map((a,i)=><div key={i} className={i===selected.correct?'right':''}>{i===selected.correct&&<Check size={18}/>}{a}</div>)}
 <p>{selected.detail}</p>{selected.image&&selected.answers.length===1&&<p>{t('Three other choices are drawn from this category.','São escolhidas mais três opções desta categoria.')}</p>}
 {selected.kind!=='social'&&<button className="libgold" onClick={()=>edit(true)}><Pencil size={18}/>{selected.kind==='text'?t('Edit categories','Editar categorias'):t('Edit question','Editar pergunta')}</button>}</article>}
 {editing&&<Editor entry={selected} custom={custom} initialCategory={cat} initialPicture={kind==='picture'} pt={pt} t={t} levelName={levelName} done={k=>{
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

function Editor({entry,initialPicture,initialCategory,custom,pt,t,levelName,done}:{entry:LibraryEntry|null;initialPicture:boolean;initialCategory:string;custom:CategoryLabels;pt:boolean;t:(a:string,b:string)=>string;levelName:(s:string)=>string;done:(k:'text'|'picture')=>void}){
 const [pic,switchTo]=useState(initialPicture),[image,preview]=useState('')
 const primary=pic?pictureSets:{...categories,...custom}
 const [category,choose]=useState(entry?.category??(initialCategory!=='all'&&primary[initialCategory]?initialCategory:pic?'animals':'general'))
 const [extra,setExtra]=useState(entry?.alsoIn??(pic&&custom[initialCategory]?[initialCategory]:[]))
 const categoriesOnly=entry?.kind==='text'
 const [error,warn]=useState(''),[busy,lock]=useState(false),[manual,setManual]=useState(entry?.answers.length===4)
 const [fileReady,setFileReady]=useState(true)
 const source=image||entry?.image
 const badImage=t('Use a JPG, PNG or WebP up to 5 MB and 25 MP with a visible centre.','Usa JPG, PNG ou WebP até 5 MB e 25 MP com o centro visível.')
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.currentTarget))
  const answers=[0,1,2,3].map(i=>data['a'+i])
  const kind=pic?'picture':'text'
  const membership={category,alsoIn:extra}
  const payload=categoriesOnly?membership:{...data,...membership,kind,...(pic?{image:image?image.split(',')[1]:undefined,wrong:manual?answers.slice(1):undefined}:{answers,correct:Number(data.correct),topic:data.topic||undefined})}
  warn('');lock(true)
  try{
   const url=entry?'/api/library/'+encodeURIComponent(entry.id)+(categoriesOnly?'/categories':'?lang='+(pt?'pt-PT':'en')):'/api/library'
   const r=await fetch(url,{method:entry?'PUT':'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(payload)})
   if(r.ok){done(kind);return}
   if(r.status>=500)throw Error()
   warn(r.status===423?t('This picture is in play. Try again after the reveal.','Esta imagem está em jogo. Tenta novamente após a resposta.'):
    r.status===409?t('Already in the library.','Já existe na biblioteca.'):r.status===422||r.status===413?badImage:t('Fill all fields and use different answers.','Preenche os campos com respostas diferentes.'))
  }catch{warn(t('Could not save. Check the server.','Não foi possível guardar. Verifica o servidor.'))}
  finally{lock(false)}
 }
 return <form onSubmit={save}><h2>{categoriesOnly?t('Edit categories','Editar categorias'):entry?t('Edit question','Editar pergunta'):t('Add question','Adicionar pergunta')}</h2>
 <fieldset disabled={busy}>{!entry&&<section className="libtabs">{[false,true].map(p=><button type="button" key={+p} aria-pressed={pic===p} onClick={()=>{if(pic!==p){switchTo(p);choose(p?'animals':'general');setExtra([]);warn('');preview('')}}}>{p?t('Picture','Imagem'):t('Text','Texto')}</button>)}</section>}
 {categoriesOnly&&<strong>{entry.title}</strong>}
 <div className="libpair"><label>{t('Main category','Categoria principal')}<select name="category" value={category} onChange={e=>{choose(e.target.value);setExtra(extra.filter(id=>id!==e.target.value))}}>{Object.entries(primary).filter(([id])=>id!=='all').map(([id,label])=><option key={id} value={id}>{label[+pt]}</option>)}</select></label>
 {!categoriesOnly&&<label>{t('Difficulty','Dificuldade')}<select name="difficulty" defaultValue={entry?.difficulty}>{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select></label>}</div>
 <details open={categoriesOnly||extra.length>0}><summary>{t('Additional categories','Outras categorias')} ({extra.length})</summary>
 <div className="libcategories">{Object.entries({...primary,...custom}).filter(([id])=>id!=='all'&&id!==category).map(([id,label])=>
 <label className="librow" key={id}><input type="checkbox" checked={extra.includes(id)} onChange={e=>setExtra(e.target.checked?[...extra,id]:extra.filter(x=>x!==id))}/>{label[+pt]}</label>)}</div></details>
 {!categoriesOnly&&<>
 {topicsFor(category).length>0&&<label>{category==='nerd'?t('Nerd topic','Tema Nerd'):t('Title','Título')}<select key={category} name="topic"><option value="">—</option>{topicsFor(category).map(id=><option key={id} value={id}>{topics[id][+pt]}</option>)}</select></label>}
 {pic&&<><label className="libupload">{source?<img alt="" src={source}/>:<ImagePlus/>}{entry?t('Change picture','Alterar imagem'):t('Upload picture','Carregar imagem')}<input type="file" accept="image/png,image/jpeg,image/webp" required={!entry} onChange={e=>{
 const file=e.target.files?.[0];warn('');preview('');setFileReady(!file)
 if(!file)return
 if(file.size>5*1024*1024){warn(badImage);return}
 const reader=new FileReader()
 reader.onload=()=>{if(e.target.files?.[0]===file){preview(String(reader.result));setFileReady(true)}}
 reader.onerror=()=>{if(e.target.files?.[0]===file)warn(badImage)}
 reader.readAsDataURL(file)
 }}/><small>{t('JPG, PNG or WebP · Up to 5 MB and 25 MP','JPG, PNG ou WebP · Até 5 MB e 25 MP')}</small></label>
 <label>{t('Optional prompt for Pixel Reveal and Zoom Out','Pergunta opcional para Pixel a Pixel e Zoom Inverso')}<input name="prompt" defaultValue={entry?.detail} maxLength={120}/></label></>}
 <label key={+pic}>{pic?t('Picture name / correct answer','Nome da imagem / resposta certa'):t('Question','Pergunta')}<input name="title" defaultValue={entry?.title} required maxLength={pic?56:160}/></label>
 {pic?<><label className="librow"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/>{t('Choose the three wrong answers','Escolher as três respostas erradas')}</label>
 {!manual&&<p>{t('The game picks three answers from this category.','O jogo escolhe três respostas desta categoria.')}</p>}</>:<p>{t('Select the correct answer','Seleciona a resposta certa')}</p>}
 {(!pic||manual)&&[0,1,2,3].slice(pic?1:0).map(i=><div className="librow" key={i}>{!pic&&<input type="radio" name="correct" aria-label={t('Correct','Certa')+' '+(i+1)} value={i} required/>}<input required name={'a'+i} defaultValue={entry?.answers[i]} placeholder={pic?t('Wrong answer','Resposta errada')+' '+i:t('Answer','Resposta')+' '+(i+1)} maxLength={56}/></div>)}
 {!pic&&<label>{t('Explanation (optional)','Explicação (opcional)')}<input name="detail" maxLength={220}/></label>}
 <p>{t('Both languages use your wording.','O texto será igual nos dois idiomas.')} {pic&&t('Visual Snap always uses pictures from the category.','Imagem à Vista usa sempre imagens da categoria.')}</p>
 </>}
 {error&&<p role="alert">{error}</p>}
 <button className="libgold" disabled={busy||(pic&&(!fileReady||!source))}>{busy?'…':entry?t('Save changes','Guardar alterações'):t('Save question','Guardar pergunta')}</button></fieldset></form>
}
