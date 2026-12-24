import {useState,type FormEvent} from 'react'
import {ImagePlus} from 'lucide-react'
import {categories,pictureSets,topics,topicsFor,type CategoryLabels,type Lang,type LibraryWording,type LibraryEntry} from '../shared'
import type {Entry} from '../contributions'
const headers={'X-Library':'1'}
const levels=['easy','medium','hard']
export type Submission=Entry['data'] & {translations:Entry['translations'];image?:string}
export function LanguageTabs({lang,change}:{lang:Lang;change:(lang:Lang)=>void}){
 return <section className="libtabs liblanguages" role="group" aria-label={lang==='en'?'Question language':'Idioma da pergunta'}>
 {(['pt-PT','en'] as const).map(l=><button type="button" lang={l} key={l} aria-pressed={lang===l} onClick={()=>change(l)}>{l==='en'?'English':'Português'}</button>)}
 </section>
}

export function Editor({onSave,initialLang,entry,initialPicture,initialCategory,custom,pt,t,levelName,done}:{onSave?:(value:Submission)=>Promise<void>;initialLang:Lang;entry:LibraryEntry|null;initialPicture:boolean;initialCategory:string;custom:CategoryLabels;pt:boolean;t:(a:string,b:string)=>string;levelName:(s:string)=>string;done:(k:'text'|'picture')=>void}){
 const [pic,switchTo]=useState(entry?entry.kind==='picture':initialPicture),[image,preview]=useState('')
 const primary={...(pic?pictureSets:categories),...custom}
 const [category,choose]=useState(entry?.category??(initialCategory!=='all'&&primary[initialCategory]?initialCategory:pic?'animals':'general'))
 const [extra,setExtra]=useState(entry?.alsoIn??[])
 const [lang,change]=useState(initialLang)
 const [drafts,setDrafts]=useState<Partial<Record<Lang,LibraryWording>>>(entry?.translations??{})
 const draft=drafts[lang]??{title:'',detail:'',answers:pic?['']:['','','','']}
 const required=!!entry||!!drafts[lang]||!drafts[lang==='en'?'pt-PT':'en']
 const manual=pic&&draft.answers.length===4
 function update(patch:Partial<LibraryWording>){
  const next={...draft,...patch}
  const empty=[next.title,next.detail,...next.answers].every(value=>!value.trim())
  setDrafts({...drafts,[lang]:!entry&&empty&&(!pic||next.answers.length===1)?undefined:next})
  warn('')
 }
 const [error,warn]=useState(''),[busy,lock]=useState(false)
 const [fileReady,setFileReady]=useState(true)
 const source=image||entry?.image
 const badImage=t('Use a JPG, PNG or WebP up to 5 MB and 25 MP with a visible centre.','Usa JPG, PNG ou WebP até 5 MB e 25 MP com o centro visível.')
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.currentTarget))
  const kind=pic?'picture':'text'
  const fallback=drafts.en??drafts['pt-PT']??draft
  const translations={en:drafts.en??fallback,'pt-PT':drafts['pt-PT']??fallback}
  for(const l of ['pt-PT','en'] as const){
   const {title,answers}=translations[l]
   const values=answers.map(a=>a.trim().toLowerCase())
   if(!title.trim()||values.includes('')||new Set(values).size!==values.length){
    change(l)
    warn(t('Fill all fields and use different answers.','Preenche os campos com respostas diferentes.'))
    return
   }
  }
  const payload={category,alsoIn:extra,kind,difficulty:data.difficulty,translations,title:fallback.title,
   ...(pic?{image:image?image.split(',')[1]:undefined,prompt:fallback.detail,wrong:fallback.answers.length===4?fallback.answers.slice(1):undefined}
    :{answers:fallback.answers,detail:fallback.detail,correct:Number(data.correct),topic:data.topic||undefined})}
  warn('');lock(true)
  try{
   if(onSave){
    try{await onSave(payload as Submission);done(kind)}catch(error){warn(error instanceof Error?error.message:badImage)}
    return
   }
   const url=entry?'/api/library/'+encodeURIComponent(entry.id):'/api/library'
   const r=await fetch(url,{method:entry?'PUT':'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(payload)})
   if(r.ok){done(kind);return}
   if(r.status>=500)throw Error()
   warn(r.status===423?t('This picture is in play. Try again after the reveal.','Esta imagem está em jogo. Tenta novamente após a resposta.'):
    r.status===409?t('Already in the library.','Já existe na biblioteca.'):r.status===422||r.status===413?badImage:t('Fill all fields and use different answers.','Preenche os campos com respostas diferentes.'))
  }catch{warn(t('Could not save. Check the server.','Não foi possível guardar. Verifica o servidor.'))}
  finally{lock(false)}
 }
 return <form onSubmit={save}><h2>{entry?t('Edit question','Editar pergunta'):t('Add question','Adicionar pergunta')}</h2>
 <fieldset disabled={busy}><LanguageTabs lang={lang} change={l=>{change(l);warn('')}}/>{!entry&&<section className="libtabs">{[false,true].map(p=><button type="button" key={+p} aria-pressed={pic===p} onClick={()=>{if(pic!==p){switchTo(p);setDrafts({});choose(p?'animals':'general');setExtra([]);warn('');preview('')}}}>{p?t('Picture','Imagem'):t('Text','Texto')}</button>)}</section>}

 <div className="libpair"><label>{t('Main category','Categoria principal')}<select name="category" value={category} onChange={e=>{choose(e.target.value);setExtra(extra.filter(id=>id!==e.target.value))}}>{Object.entries(primary).filter(([id])=>id!=='all').map(([id,label])=><option key={id} value={id}>{label[+pt]}</option>)}</select></label>
 <label>{t('Difficulty','Dificuldade')}<select name="difficulty" defaultValue={entry?.difficulty}>{levels.map(l=><option key={l} value={l}>{levelName(l)}</option>)}</select></label></div>
 <details open={extra.length>0}><summary>{t('Additional categories','Outras categorias')} ({extra.length})</summary>
 <div className="libcategories">{Object.entries(primary).filter(([id])=>id!=='all'&&id!==category).map(([id,label])=>
 <label className="librow" key={id}><input type="checkbox" checked={extra.includes(id)} onChange={e=>setExtra(e.target.checked?[...extra,id]:extra.filter(x=>x!==id))}/>{label[+pt]}</label>)}</div></details>

 {!pic&&topicsFor(category).length>0&&<label>{t('Topic','Tema')}<select key={category} name="topic" defaultValue={entry?.topic}><option value="">—</option>{topicsFor(category).map(id=><option key={id} value={id}>{topics[id][+pt]}</option>)}</select></label>}
 {pic&&<><label className="libupload">{source?<img alt="" src={source}/>:<ImagePlus/>}{entry?t('Change picture','Alterar imagem'):t('Upload picture','Carregar imagem')}<input type="file" accept="image/png,image/jpeg,image/webp" required={!entry} onChange={e=>{
 const file=e.target.files?.[0];warn('');preview('');setFileReady(!file)
 if(!file)return
 if(file.size>5*1024*1024){warn(badImage);return}
 const reader=new FileReader()
 reader.onload=()=>{if(e.target.files?.[0]===file){preview(String(reader.result));setFileReady(true)}}
 reader.onerror=()=>{if(e.target.files?.[0]===file)warn(badImage)}
 reader.readAsDataURL(file)
 }}/><small>{t('JPG, PNG or WebP · Up to 5 MB and 25 MP','JPG, PNG ou WebP · Até 5 MB e 25 MP')}</small></label>
 <label>{t('Optional prompt (all modes except Visual Snap)','Pergunta opcional (todos os modos exceto Imagem à Vista)')}<input name="prompt" lang={lang} value={draft.detail} onChange={e=>update({detail:e.target.value})} maxLength={120}/></label></>}
 <label key={+pic}>{pic?t('Picture name / correct answer','Nome da imagem / resposta certa'):t('Question','Pergunta')}<input name="title" lang={lang} value={draft.title} onChange={e=>update({title:e.target.value,...(pic?{answers:[e.target.value,...draft.answers.slice(1)]}:{})})} required={required} maxLength={pic?56:160}/></label>
 {pic?<><label className="librow"><input type="checkbox" checked={manual} onChange={e=>update({answers:e.target.checked?[draft.title,'','','']:[draft.title]})}/>{t('Choose the three wrong answers','Escolher as três respostas erradas')}</label>
 {!manual&&<p>{t('The game picks three answers from this category first, then from other categories if needed.','O jogo escolhe três respostas desta categoria e recorre a outras se necessário.')}</p>}</>:<p>{t('Select the correct answer','Seleciona a resposta certa')}</p>}
 {(!pic||manual)&&[0,1,2,3].slice(pic?1:0).map(i=><div className="librow" key={i}>{!pic&&<input type="radio" name="correct" aria-label={t('Correct','Certa')+' '+(i+1)} value={i} defaultChecked={entry?.correct===i} required/>}<input required={required} name={'a'+i} lang={lang} value={draft.answers[i]} onChange={e=>update({answers:draft.answers.map((v,j)=>i===j?e.target.value:v)})} placeholder={pic?t('Wrong answer','Resposta errada')+' '+i:t('Answer','Resposta')+' '+(i+1)} maxLength={56}/></div>)}
 {!pic&&<label>{t('Explanation (optional)','Explicação (opcional)')}<input name="detail" lang={lang} value={draft.detail} onChange={e=>update({detail:e.target.value})} maxLength={220}/></label>}
 {!entry&&<p>{t('Leave one language blank to use the same wording in both.','Deixa um idioma em branco para usar o mesmo texto nos dois.')}</p>}
 {pic&&<p>{t('Both languages share the picture. Visual Snap prioritises pictures from this category.','Os dois idiomas partilham a imagem. Imagem à Vista dá prioridade às imagens desta categoria.')}</p>}
 {error&&<p role="alert">{error}</p>}
 <button className="libgold" disabled={busy||(pic&&(!fileReady||!source))}>{busy?'…':entry?t('Save changes','Guardar alterações'):t('Save question','Guardar pergunta')}</button></fieldset></form>
}
