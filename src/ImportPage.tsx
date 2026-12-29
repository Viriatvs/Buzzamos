import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Archive,BookOpen,Check,Download,FileArchive,History,Mic,Upload} from 'lucide-react'
import type {Lang} from '../shared'
import type {Preview} from '../contributions'
import {situations} from './voicePack'
import './library.css'
import './contributions.css'

const endpoint='/api/library/import'
const headers={'X-Library':'1'}
type Summary={id:string;name:string;author:string;revision:number;date:string;questions:number;recordings:number}
type Index={history:Summary[];pending:string[];writable:boolean}
type Review=Preview & {token:string}
const total=situations(false).flatMap(g=>g.items).length

export default function ImportPage({initial}:{initial:Lang}){
 const [lang,change]=useState(initial)
 const pt=lang==='pt-PT',t=(en:string,port:string)=>pt?port:en
 const [index,set]=useState<Index>(),[busy,lock]=useState(false),[error,warn]=useState(''),[status,info]=useState('')
 const [source,select]=useState<File|string>(),[review,show]=useState<Review>()
 const input=useRef<HTMLInputElement>(null)
 const actions={add:t('New','Nova'),replace:t('Replace','Substituir'),duplicate:t('Skip duplicate','Ignorar repetida')}
 const questions=(n:number)=>n+' '+(n===1?t('question','pergunta'):t('questions','perguntas'))
 const recordings=(n:number)=>n+' '+(n===1?t('recording','gravação'):t('recordings','gravações'))
 const count=(action:string)=>review?.rows.filter(r=>r.action===action).length??0
 async function refresh(){
  try{
   const response=await fetch(endpoint,{headers})
   if(!response.ok)throw Error()
   set(await response.json())
  }catch{warn(t('Sign in to Admin and try again.','Inicia sessão em Admin e tenta novamente.'))}
 }
 useEffect(()=>{document.documentElement.lang=lang},[lang])
 useEffect(()=>{void refresh()},[])
 async function process(zip:File|string,apply?:Review){
  warn('');info('');lock(true);select(zip)
  if(!apply)show(undefined)
  try{
   const params=new URLSearchParams()
   if(typeof zip==='string')params.set('file',zip)
   else if(zip.size>200*1024*1024)throw Error('ZIP > 200 MB')
   if(apply)params.set('apply',apply.token)
   const response=await fetch(endpoint+'?'+params,{method:'POST',headers:{...headers,'Content-Type':'application/zip'},body:typeof zip==='string'?undefined:zip})
   const result=await response.json().catch(()=>({}))
   if(!response.ok)throw Error(result.error||t('Could not read the ZIP.','Não foi possível ler o ZIP.'))
   if(apply){
    show(undefined);select(undefined)
    info(t('Imported ','Importado ')+apply.name+' · v'+apply.revision+' · '+questions(count('add')+count('replace'))+' · '+recordings(apply.voice?.takes??0))
    await refresh()
   }else show(result)
  }catch(e){warn(e instanceof Error?e.message:t('Import failed.','Falha na importação.'))}
  finally{lock(false)}
 }
 return <main className="lib contributions"><div className="libwrap">
 <nav><a href="/admin"><ArrowLeft size={18}/>Admin</a><div className="libactions">
 <a href="/library"><BookOpen size={17}/>{t('Library','Biblioteca')}</a>
 <a href="/host"><Mic size={17}/>{t('Host','Apresentador')}</a>
 <button onClick={()=>change(pt?'en':'pt-PT')}>{pt?'EN':'PT'}</button></div></nav>
 <header><div><small>★ BUZZAMOS CREATOR</small><h1>{t('Import','Importar')}</h1></div>
 <a href="/Buzzamos-Creator.zip" download className="conDownload"><Download size={19}/>{t('Download Creator','Descarregar Creator')}</a></header>
 <a href="/library#database"><BookOpen size={18}/>{t('Import a question database ZIP in Library','Importar um ZIP da base de perguntas na Biblioteca')}</a>
 <section className="conPanel">
 <div className="conHeading"><h2><FileArchive/>{t('Import a package','Importar um pacote')}</h2>
 <button className="libgold" disabled={!index?.writable||busy} onClick={()=>input.current?.click()}><Upload size={19}/>{t('Choose ZIP','Escolher ZIP')}</button>
 <input hidden ref={input} type="file" accept=".zip,application/zip" onChange={e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(file)void process(file)
 }}/></div>
 <p>{t('Send the Creator ZIP to a friend. They unzip it, open Creator.html, save to the folder and zip it again. Choose their ZIP here to review it.','Envia o ZIP do Creator a um amigo. Basta extrair a pasta, abrir Creator.html, guardar na pasta e comprimi-la de novo. Escolhe aqui o ZIP para rever.')}</p>
 <p>{t('You can also put ZIP files in the project’s imports folder. Limit of 200 MB per package.','Também podes colocar os ZIP na pasta imports do projeto. Limite de 200 MB por pacote.')}</p>
 {index&&!index.writable&&<p role="alert">{t('Run the local development server with project storage to import.','Inicia o servidor de desenvolvimento local com armazenamento no projeto para importar.')}</p>}
 {index?.pending.map(name=><button key={name} disabled={busy||!index.writable} onClick={()=>void process(name)}><Archive size={16}/>{name}</button>)}
 {(busy||status)&&<p role="status">{busy?t('Processing package…','A processar o pacote…'):status}</p>}
 {error&&<p role="alert">{error}</p>}
 </section>
 {review&&source&&<section className="conPanel">
 <div className="conHeading"><h2>{review.name}</h2><span className="conTag">{review.previous?'v'+review.previous+' → ':''}v{review.revision}</span></div>
 <p>{review.author} · {typeof source==='string'?source:source.name}</p>
 <div className="conCounts">
 {Object.entries(actions).map(([k,label])=><span key={k}><strong>{count(k)}</strong>{label}</span>)}
 <span><strong>{review.removed}</strong>{t('Remove','Remover')}</span>
 </div>
 {review.categories.length>0&&<p>{t('New categories','Novas categorias')} · {review.categories.join(', ')}</p>}
 {review.voice&&<p><b>{review.voice.name} · {review.voice.lang}</b> · {recordings(review.voice.takes)} · {review.voice.scenes} / {total} {t('situations','situações')}</p>}
 {review.previous&&<p className="conWarning">{t('This revision overwrites the previous package, including local edits. Questions omitted from it will be removed. It replaces the previous saved recordings','Esta versão substitui a anterior, incluindo as alterações locais. As perguntas omitidas serão removidas. Substitui as gravações anteriores')} ({review.oldTakes}).</p>}
 {review.rows.length>0&&<details><summary>{t('Review questions','Rever perguntas')} ({review.rows.length})</summary>
 <div className="conReview">{review.rows.map((row,i)=>{
 const words=row.translations?.[lang]
 return <div key={i}>
 {row.thumbnail&&<img alt="" src={'data:image/png;base64,'+row.thumbnail}/>}
 <small>{actions[row.action]} · {row.kind==='picture'?t('Picture','Imagem'):t('Text','Texto')}</small>
 <strong>{words?.title??row.title}</strong>
 <p>{(words?.answers??row.answers).map((answer,j)=><span key={j} className={j===row.correct?'answerKey':''}>{j===row.correct?'✓ ':''}{answer} </span>)}</p>
 {words?.detail&&<p>{words.detail}</p>}
 </div>})}</div></details>}
 {!!review.removedTitles?.length&&<details><summary>{t('Questions to remove','Perguntas a remover')} ({review.removed})</summary>
 <ul>{review.removedTitles.map((title,i)=><li key={i}>{title}</li>)}</ul></details>}
 <div className="libactions"><button disabled={busy} className="libgold" onClick={()=>void process(source,review)}><Check size={18}/>{review.previous?t('Replace previous version','Substituir versão anterior'):t('Import package','Importar pacote')}</button>
 <button disabled={busy} onClick={()=>{show(undefined);select(undefined);warn('')}}>{t('Cancel','Cancelar')}</button></div>
 </section>}
 <div className="conHeading"><h2><History/>{t('Imported packages','Pacotes importados')}</h2>
 <button disabled={busy} onClick={()=>void refresh()}>{t('Refresh','Atualizar')}</button></div>
 {index?.history.length===0&&<div className="emptyBox"><Archive/>{t('Imported packages and their latest revisions will appear here.','Os pacotes importados e as últimas versões vão aparecer aqui.')}</div>}
 {index?.history.map(r=><div key={r.id} className="conPanel conHeading">
 <div><strong>{r.name} · v{r.revision}</strong><p>{r.author} · {new Date(r.date).toLocaleString(lang)}</p></div>
 <span>{questions(r.questions)} · {recordings(r.recordings)}</span></div>)}
 </div></main>
}
