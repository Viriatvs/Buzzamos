import {useEffect,useState} from 'react'
import {ArrowLeft,Save} from 'lucide-react'
import {validBubbleURL,type BubblePhrase,bubbleLimit,bubbleDuration,phraseLimit,type BubbleSettings,type Lang} from '../shared'
import {Bubble} from './Bubble'

const api='/api/admin/bubbles'
export default function BubbleEditor({lang}:{lang:Lang}){
 const t=(en:string,pt:string)=>lang==='en'?en:pt
 const [enabled,setEnabled]=useState(false)
 const [duration,setDuration]=useState('')
 const [randomize,setRandomize]=useState(false)
 const [draft,setDraft]=useState<Record<Lang,BubblePhrase[]>>()
 const [preview,setPreview]=useState(lang)
 const [index,setIndex]=useState(0)
 const [busy,setBusy]=useState(false)
 const [status,setStatus]=useState('')
 function populate(data:BubbleSettings){
  setDraft({en:data.en,'pt-PT':data['pt-PT']})
  setEnabled(data.enabled)
  setDuration(String(data.durationSeconds))
  setRandomize(data.randomize)
 }
 useEffect(()=>{
  fetch(api).then(r=>r.json()).then(populate).catch(()=>setStatus(t('Could not load messages.','Erro ao carregar as mensagens.')))
 },[])
 const phrases=draft?.[preview]??[]
 function change(id:Lang,rows:BubblePhrase[],i:number){
  if(!draft)return
  setDraft({...draft,[id]:rows})
  setStatus('')
  setPreview(id)
  setIndex(i)
 }
 async function save(){
  if(!draft)return
  const durationSeconds=Number(duration)
  const {min,max}=bubbleDuration
  if(!Number.isFinite(durationSeconds)||durationSeconds<min||durationSeconds>max){
   setStatus(t(`Enter a duration between ${min} and ${max} seconds.`,`Indica uma duração entre ${min} e ${max} segundos.`));return
  }
  const data={enabled,durationSeconds,randomize,...draft}
  if([...data.en,...data['pt-PT']].some(row=>!row.text.trim()||row.url&&!validBubbleURL(row.url))){
   setStatus(t('Enter a message for each row and use http:// or https:// for links.','Escreve uma mensagem por linha e usa http:// ou https:// nas ligações.'));return
  }
  setBusy(true)
  try{
   const r=await fetch(api,{method:'PUT',headers:{'Content-Type':'application/json','X-Bubbles':'1'},body:JSON.stringify(data)})
   if(!r.ok)throw Error()
   populate(await r.json())
   setStatus(t('Saved. Reload the home screen to see changes.','Guardado. Atualiza o ecrã inicial para ver as alterações.'))
  }catch{setStatus(t('Could not save. Try again.','Não foi possível guardar. Tenta novamente.'))}
  finally{setBusy(false)}
 }
 return <main className="lib rotation"><div className="libwrap">
  <nav><a href="/admin"><ArrowLeft size={18}/>Admin</a><button disabled={busy||!draft} onClick={save}><Save size={18}/>{t('Save','Guardar')}</button></nav>
  <header><h1>{t('Speech bubble','Balão de fala')}</h1></header>
  <div role="status">{status}</div>
  {draft&&<section>
   <label className="librow"><input type="checkbox" checked={enabled} disabled={busy} onChange={()=>{setEnabled(!enabled);setStatus('')}}/>{t('Show on home screen','Mostrar no ecrã inicial')}</label>
   <div className="bubbleTiming">
    <label className="librow">{t('Seconds per message','Segundos por mensagem')}
     <input type="number" min={bubbleDuration.min} max={bubbleDuration.max} step="any" disabled={busy} value={duration} onChange={e=>{setDuration(e.target.value);setStatus('')}}/>
    </label>
    <label className="librow"><input type="checkbox" checked={randomize} disabled={busy} onChange={e=>{setRandomize(e.target.checked);setStatus('')}}/>{t('Randomize message order','Ordem aleatória das mensagens')}</label>
   </div>
   <p>{t('Links open in a new tab. Leave a language blank to hide its bubble.','As ligações abrem num novo separador. Deixa um idioma vazio para ocultar o balão.')}</p>
   <p>{bubbleLimit} {t('messages per language','mensagens por idioma')} · {phraseLimit} {t('characters per message','carateres por mensagem')}</p>
   <div className="bubbleFields">
    {(['en','pt-PT'] as const).map(id=>{
     const rows=draft[id]
     const name=id==='en'?'English':'Português'
     return <div key={id}><b>{name}</b>
      {rows.map((row,i)=>{
       const update=(patch:Partial<BubblePhrase>)=>change(id,rows.map((r,j)=>i===j?{...r,...patch}:r),i)
       return <fieldset key={i} disabled={busy} onFocus={()=>{setPreview(id);setIndex(i)}}>
        <input aria-label={name+' '+(i+1)} lang={id} placeholder={t('Message','Mensagem')} maxLength={phraseLimit} value={row.text} onChange={e=>update({text:e.target.value})}/>
        <input type="url" aria-label={name+' URL '+(i+1)} placeholder={t('Optional link','Ligação opcional')} maxLength={2048} value={row.url??''} onChange={e=>update({url:e.target.value.trim()||undefined})}/>
        <button onClick={()=>change(id,rows.filter((_,j)=>i!==j),0)}>{t('Remove','Remover')}</button>
       </fieldset>
      })}
      <button disabled={busy||rows.length>=bubbleLimit} onClick={()=>change(id,[...rows,{text:''}],rows.length)}>+ {t('Add message','Adicionar mensagem')}</button>
     </div>
    })}
    <div>{t('Preview','Pré-visualização')} · {preview.toUpperCase()}
     {phrases.length>0&&<Bubble text={phrases[index%phrases.length].text}/>}
     {phrases.length>1&&<button onClick={()=>setIndex(i=>i+1)}>{t('Next message','Mensagem seguinte')}</button>}
    </div>
   </div>
  </section>}
 </div></main>
}
