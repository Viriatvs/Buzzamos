import {CoffeeFooter} from './Support'
import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowLeft,Plus,Search,ImagePlus,Check,X,Type,Images,Users,ChevronRight,BookOpen} from 'lucide-react'
import {categories,pictureSets,topics,topicsFor,type Lang,type LibraryEntry} from '../shared'
import './library.css'

const headers={'X-Library':'1'}
const types=['text','picture','social'] as const
const levels=['easy','medium','hard']
const mine=(item:LibraryEntry)=>item.id.startsWith('user-')
export default function Library({initial}:{initial:Lang}){
 const [lang,language]=useState(initial)
 const pt=lang==='pt-PT', t=(en:string,ptLabel:string)=>pt?ptLabel:en
 const [items,set]=useState<LibraryEntry[]>([]),[status,message]=useState('…')
 const [kind,tab]=useState<LibraryEntry['kind']>('text'),[cat,filter]=useState('all'),[level,difficulty]=useState(''),[own,onlyMine]=useState(false),[query,search]=useState(''),[page,go]=useState(0)
 const [selected,select]=useState<LibraryEntry|null>(null),[adding,add]=useState(false),[saved,notice]=useState(false)
 const [revision,reload]=useState(0)
 useEffect(()=>{
  document.documentElement.lang=lang
  const controller=new AbortController()
  fetch('/api/library?lang='+lang,{headers,signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error()
   const rows:LibraryEntry[]=await r.json()
   set(rows.filter(mine).reverse().concat(rows.filter(x=>!mine(x))))
   message('')
  }).catch(()=>{if(!controller.signal.aborted)message(t('Open the library on the host computer using localhost.','Abre a biblioteca no computador do jogo através de localhost.'))})
  return ()=>controller.abort()
 },[lang,revision])
 const labels=kind==='picture'?pictureSets:categories
 const names=pt?['Texto','Imagens','Social']:['Text','Pictures','Social']
 const levelName=(s:string)=>(pt?['Fácil','Médio','Difícil']:['Easy','Medium','Hard'])[levels.indexOf(s)]
 const title=(x:LibraryEntry)=>labels[x.category]?.[+pt]||'Social'
 const visible=items.filter(x=>x.kind===kind&&(!own||mine(x))&&(!level||level===x.difficulty)&&(cat==='all'||x.category===cat)&&[x.title,...x.answers,x.detail,x.topic,title(x)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 function reset(){filter('all');difficulty('');onlyMine(false);search('');go(0);notice(false)}
 function turn(p:number){go(p);window.scrollTo(0,0)}
 const dialog=useRef<HTMLDialogElement>(null)
 useEffect(()=>{if(adding||selected)dialog.current?.showModal()},[adding,selected])
 function close(){dialog.current?.close();select(null);add(false)}
 const size=24
 return <main className="lib"><div className="libwrap">
 <nav><a href="/"><ArrowLeft size={18}/> Buzz’a-mos</a><button onClick={()=>language(pt?'en':'pt-PT')}>{pt?'EN':'PT'}</button></nav>
 <header><div><small>★ {items.length} {t('ENTRIES','REGISTOS')}</small><h1>{t('Question library','Biblioteca de perguntas')}</h1></div>
 <button className="libgold" disabled={!!status} onClick={()=>{notice(false);add(true)}}><Plus/>{t('Add question','Adicionar pergunta')}</button></header>
 <section className="libtabs">{types.map((k,i)=>{const Icon=[Type,Images,Users][i];return <button key={k} aria-pressed={kind===k} onClick={()=>{reset();tab(k)}}><Icon size={18}/>{names[i]} <b>{items.filter(x=>x.kind===k).length}</b></button>})}</section>
 <div className="libfilters">
 <label><Search size={19}/><input aria-label={t('Search','Pesquisar')} type="search" placeholder={t('Search questions and answers','Pesquisar perguntas e respostas')} value={query} onChange={e=>{search(e.target.value);go(0)}}/></label>
 {kind!=='social'&&<><select aria-label={t('Category','Categoria')} value={cat} onChange={e=>{filter(e.target.value);go(0)}}>{Object.entries(labels).map(([id,label])=><option key={id} value={id}>{id==='all'?t('All categories','Todas as categorias'):label[+pt]}</option>)}</select>
 <select aria-label={t('Difficulty','Dificuldade')} value={level} onChange={e=>{difficulty(e.target.value);go(0)}}><option value="">{t('All levels','Todos os níveis')}</option>{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select>
 <button aria-pressed={own} onClick={()=>{onlyMine(!own);go(0)}}><BookOpen size={17}/>{t('My questions','As minhas perguntas')}</button></>}
 </div>
 {saved&&<p role="status">{t('Saved! Choose “My questions” under Category in game settings to play your additions.','Guardada! Escolhe “As minhas perguntas” na categoria da ronda para jogar.')}</p>}
 {status?<p>{status}</p>:!visible.length?<p>{t('No matches','Sem resultados')} <button onClick={reset}>{t('Clear filters','Limpar filtros')}</button></p>:<>
 <div className={'libgrid '+kind}>{visible.slice(page*size,(page+1)*size).map(x=><button key={x.id} onClick={()=>select(x)}>
 {x.image&&<img src={x.image} alt=""/>}
 <span><small>{title(x)} {x.difficulty&&' · '+levelName(x.difficulty)} {mine(x)&&' ★'}</small><strong>{x.title}</strong></span><ChevronRight size={18}/></button>)}</div>
 <footer><button disabled={!page} onClick={()=>turn(page-1)}>←</button>{page*size+1} – {Math.min(visible.length,(page+1)*size)} / {visible.length}<button disabled={(page+1)*size>=visible.length} onClick={()=>turn(page+1)}>→</button></footer></>}
 <dialog ref={dialog} onCancel={close}><button className="libclose" aria-label={t('Close','Fechar')} onClick={close}><X/></button>
 {selected&&<article><small>{title(selected)} · {levelName(selected.difficulty)||'A / B'}</small>
 {selected.image&&<img alt="" src={selected.image}/>}<h2>{selected.title}</h2>
 {selected.answers.map((a,i)=><div key={i} className={i===selected.correct?'right':''}>{i===selected.correct&&<Check size={18}/>}{a}</div>)}
 <p>{selected.detail}</p>{selected.image&&selected.answers.length===1&&<p>{t('Three other choices are drawn from this category.','São escolhidas mais três opções desta categoria.')}</p>}</article>}
 {adding&&<Editor initialPicture={kind==='picture'} pt={pt} t={t} levelName={levelName} done={k=>{close();tab(k);reset();onlyMine(true);reload(revision+1);notice(true);window.scrollTo(0,0)}}/>}
 </dialog><CoffeeFooter pt={pt}/></div></main>
}

function Editor({initialPicture,pt,t,levelName,done}:{initialPicture:boolean;pt:boolean;t:(a:string,b:string)=>string;levelName:(s:string)=>string;done:(k:'text'|'picture')=>void}){
 const [pic,switchTo]=useState(initialPicture),[image,preview]=useState(''),[category,choose]=useState(pic?'animals':'general')
 const [error,warn]=useState(''),[busy,lock]=useState(false),[manual,setManual]=useState(false)
 const badImage=t('Use a JPG, PNG or WebP up to 5 MB and 25 MP with a visible centre.','Usa JPG, PNG ou WebP até 5 MB e 25 MP com o centro visível.')
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.currentTarget))
  const answers=[0,1,2,3].map(i=>data['a'+i])
  const kind=pic?'picture':'text'
  const payload={...data,kind,...(pic?{image:image.split(',')[1],wrong:manual?answers.slice(1):undefined}:{answers,correct:Number(data.correct),topic:data.topic||undefined})}
  warn('');lock(true)
  try{
   const r=await fetch('/api/library',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(payload)})
   if(r.ok){done(kind);return}
   if(r.status>=500)throw Error()
   warn(r.status===409?t('Already in the library.','Já existe na biblioteca.'):r.status===422?badImage:t('Fill all fields and use different answers.','Preenche os campos com respostas diferentes.'))
  }catch{warn(t('Could not save. Check the server.','Não foi possível guardar. Verifica o servidor.'))}
  finally{lock(false)}
 }
 return <form onSubmit={save}><h2>{t('Add question','Adicionar pergunta')}</h2>
 <fieldset disabled={busy}><section className="libtabs">{[false,true].map(p=><button type="button" key={+p} aria-pressed={pic===p} onClick={()=>{if(pic!==p){switchTo(p);choose(p?'animals':'general');warn('');preview('')}}}>{p?t('Picture','Imagem'):t('Text','Texto')}</button>)}</section>
 <div className="libpair"><label>{t('Category','Categoria')}<select name="category" value={category} onChange={e=>choose(e.target.value)}>{Object.entries(pic?pictureSets:categories).filter(([id])=>id!=='all').map(([id,label])=><option key={id} value={id}>{label[+pt]}</option>)}</select></label>
 <label>{t('Difficulty','Dificuldade')}<select name="difficulty">{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select></label></div>
 {topicsFor(category).length>0&&<label>{category==='nerd'?t('Nerd topic','Tema Nerd'):t('Title','Título')}<select key={category} name="topic"><option value="">—</option>{topicsFor(category).map(id=><option key={id} value={id}>{topics[id][+pt]}</option>)}</select></label>}
 {pic&&<><label className="libupload">{image?<img alt="" src={image}/>:<ImagePlus/>}{t('Upload picture','Carregar imagem')}<input type="file" accept="image/png,image/jpeg,image/webp" required onChange={e=>{
 const file=e.target.files?.[0];warn('');preview('')
 if(!file)return
 if(file.size>5*1024*1024){warn(badImage);return}
 const reader=new FileReader()
 reader.onload=()=>{if(e.target.files?.[0]===file)preview(String(reader.result))}
 reader.readAsDataURL(file)
 }}/></label><p>Pixel Reveal · Zoom Out · Visual Snap</p>
 <label>{t('Optional prompt for Pixel Reveal and Zoom Out','Pergunta opcional para Pixel a Pixel e Zoom Inverso')}<input name="prompt" maxLength={120}/></label></>}
 <label key={+pic}>{pic?t('Picture name / correct answer','Nome da imagem / resposta certa'):t('Question','Pergunta')}<input name="title" required maxLength={pic?56:160}/></label>
 {pic?<label className="librow"><input type="checkbox" checked={manual} onChange={e=>setManual(e.target.checked)}/>{t('Write three wrong answers instead of drawing them automatically','Escrever três respostas erradas em vez da seleção automática')}</label>:<p>{t('Select the correct answer','Seleciona a resposta certa')}</p>}
 {(!pic||manual)&&[0,1,2,3].slice(pic?1:0).map(i=><div className="librow" key={i}>{!pic&&<input type="radio" name="correct" aria-label={t('Correct','Certa')+' '+(i+1)} value={i} required/>}<input required name={'a'+i} placeholder={t('Answer','Resposta')+' '+(i+1)} maxLength={56}/></div>)}
 {!pic&&<label>{t('Explanation (optional)','Explicação (opcional)')}<input name="detail" maxLength={220}/></label>}
 <p>{t('Both languages use your wording.','O texto será igual nos dois idiomas.')}</p>
 {error&&<p role="alert">{error}</p>}
 <button className="libgold" disabled={busy||(pic&&!image)}>{busy?'…':t('Save question','Guardar pergunta')}</button></fieldset></form>
}
