import {useEffect,useState} from 'react'
import {makeSpot,mediaUrl,videoFile,type Campaign,type Report,type SponsorConfig,type Take} from '../sponsors'
import {Presenter,usePresenters} from './Presenters'
import SponsorBreak from './SponsorBreak'
import './sponsorManager.css'

const headers={'X-Sponsors':'1'}
const url='/api/sponsors'
export default function SponsorManager({pt}:{pt:boolean}){
 const t=(en:string,port:string)=>pt?port:en
 const people=usePresenters(false)
 const [data,set]=useState<SponsorConfig>()
 const [stats,reports]=useState<Record<string,Report>>({})
 const [message,status]=useState('')
 const [busy,lock]=useState(false)
 const [preview,show]=useState<Campaign>()
 const [returning,back]=useState<'return'|'skip'>()
 const [lang,language]=useState<Take['lang']>(pt?'pt-PT':'en')
 const [line,selectLine]=useState<Take['line']>('intro')
 const [campaign,select]=useState('')
 useEffect(()=>{
  fetch(url,{headers}).then(r=>r.json()).then(r=>{set(r.config);reports(r.stats)}).catch(()=>status(t('Cannot load sponsors','Erro ao carregar patrocinadores')))
 },[])
 useEffect(()=>{
  if(!preview)return
  const timer=setTimeout(()=>{
   if(returning||!data?.presenter||!data.outro)show(undefined)
   else back('return')
  },returning?1600:preview.seconds*1000)
  return ()=>clearTimeout(timer)
 },[preview,returning])
 if(!data)return <div className="connecting">{message||'…'}</div>
 const c=data
 const change=(patch:Partial<SponsorConfig>)=>{set({...c,...patch});status('')}
 async function save(){
  lock(true)
  try{
   const r=await fetch(url,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(c)})
   status(r.ok?t('Saved for new games','Guardado para novos jogos'):r.status===400?await r.text():t('Save failed','Erro ao guardar'))
  }catch{status(t('Save failed','Erro ao guardar'))}finally{lock(false)}
 }
 async function upload(f:File,done:(file:string)=>void){
  lock(true)
  try{
   const ext=f.name.split('.').pop()!.toLowerCase().replace(/^jpeg$/,'jpg')
   const r=await fetch(url+'/upload?ext='+encodeURIComponent(ext),{method:'POST',headers:{...headers,'Content-Type':'application/octet-stream'},body:f})
   if(!r.ok)throw Error()
   done((await r.json()).file)
  }catch{status(t('Upload failed. Check file type and 40 MB limit.','Erro de envio. Verifica o formato e limite de 40 MB.'))}finally{lock(false)}
 }
 const toggle=(key:'enabled'|'party'|'solo'|'debug'|'presenter'|'intro'|'outro',name:string)=>
  <label><input type="checkbox" checked={c[key]} onChange={()=>change({[key]:!c[key]})}/>{name}</label>
 const number=(label:string,value:number,onChange:(n:number)=>void,min=1,max=100)=>
  <label>{label}<input type="number" required min={min} max={max} value={value} onChange={e=>onChange(+e.target.value)}/></label>
 const person=people.current
 if(preview){
  const close=()=>show(undefined)
  return <Presenter.Provider value={person}><div className="display sponsor">
   <button className="icon configure" onClick={close}>× {t('Close preview','Fechar pré-visualização')}</button>
   <SponsorBreak key={returning||'ad'} ad={makeSpot(preview,c,lang)} pt={lang==='pt-PT'} voice volume={.5} paused={false} elapsed={0}
    returning={returning} ended={()=>c.presenter&&c.outro?back('return'):close()} skip={()=>c.presenter&&c.outro?back('skip'):close()} failed={()=>{status(t('Cannot play media','Erro de reprodução'));close()}}/>
  </div></Presenter.Provider>
 }
 return <form className="spotAdmin" onSubmit={e=>{e.preventDefault();void save()}}>
  <header><a href="/admin">← Admin</a><strong>{t('Sponsors','Patrocinadores')}</strong>
   <span role="status">{message}</span><button disabled={busy}>{t('Save','Guardar')}</button></header>
  <fieldset disabled={busy}>
   <section><h2>{t('Commercial breaks','Intervalos publicitários')}</h2>
    <div>{toggle('enabled',t('Enabled','Ativar'))}{toggle('party',t('Multiplayer','Multijogador'))}{toggle('solo','Solo')}{toggle('debug','Debug')}</div>
    <div><select aria-label={t('Frequency','Frequência')} value={c.frequency} onChange={e=>change({frequency:e.target.value as SponsorConfig['frequency']})}>
     <option value="once">{t('Once at midpoint','Uma vez a meio')}</option>
     <option value="every">{t('Every N rounds','A cada N rondas')}</option>
     <option value="custom">{t('Custom rounds','Rondas específicas')}</option>
    </select>
    {c.frequency==='every'&&number(t('Interval','Intervalo'),c.interval,interval=>change({interval}),2)}
    {c.frequency==='custom'&&<label>{t('After rounds','Após rondas')}<input placeholder="2, 5" defaultValue={c.rounds.join(', ')} onChange={e=>change({rounds:e.target.value.split(',').map(Number).filter(Boolean)})}/></label>}
    {number(t('Maximum breaks','Máximo de intervalos'),c.limit,limit=>change({limit}))}
    {number(t('Minimum rounds','Mínimo de rondas'),c.minimum,minimum=>change({minimum}),3)}
    {number(t('Default image (s)','Imagem padrão (s)'),c.imageSeconds,imageSeconds=>change({imageSeconds}),5,30)}</div>
    <div>{toggle('presenter',t('Presenter','Apresentador'))}{toggle('intro',t('Introduction','Introdução'))}{toggle('outro',t('Return','Regresso'))}</div>
    <p>{t('Each campaign runs at most once per game. Dates use UTC. Changes apply to new games.','Cada campanha aparece no máximo uma vez por jogo. Datas em UTC. Alterações válidas para novos jogos.')}</p>
   </section>
   <section><h2>{t('Campaigns','Campanhas')}</h2>
    <button type="button" onClick={()=>change({campaigns:[...c.campaigns,{id:crypto.randomUUID(),name:'',media:'',seconds:c.imageSeconds,skip:5,sound:false,lang:'both',weight:1,active:true,start:'',end:''}]})}>+ {t('New sponsor','Novo patrocinador')}</button>
    {c.campaigns.map(a=>{
     const edit=(patch:Partial<Campaign>)=>change({campaigns:c.campaigns.map(b=>b===a?{...a,...patch}:b)})
     const row=stats[a.id]
     return <article key={a.id}>
      <div><label>{t('Name','Nome')}<input required maxLength={100} value={a.name} onChange={e=>edit({name:e.target.value})}/></label>
       <label><input type="checkbox" checked={a.active} onChange={()=>edit({active:!a.active})}/>{t('Active','Ativa')}</label>
       <select aria-label={t('Audience language','Idioma do público')} value={a.lang} onChange={e=>edit({lang:e.target.value as Campaign['lang']})}>
        <option value="both">EN + PT</option><option value="en">EN</option><option value="pt-PT">PT</option>
       </select>
       {number(t('Weight','Peso'),a.weight,weight=>edit({weight}))}
      </div>
      <div><label>{t('Media','Anúncio')}<input type="file" accept=".jpg,.jpeg,.png,.webp,.mp4,.webm" required={!a.media} onChange={e=>{
       const f=e.target.files?.[0]
       if(f)void upload(f,media=>edit({media,seconds:videoFile(media)?15:c.imageSeconds}))
      }}/></label>
       {a.media&&<button type="button" onClick={()=>{back(undefined);if(a.lang!=='both')language(a.lang);show(a)}}>{t('Preview','Pré-visualizar')}</button>}
       {videoFile(a.media)&&<label><input type="checkbox" checked={a.sound} onChange={()=>edit({sound:!a.sound})}/>{t('Video sound','Som do vídeo')}</label>}
      </div>
      <div>{number(t('Duration (s)','Duração (s)'),a.seconds,seconds=>edit({seconds}),5,30)}
       {number(t('Skip after (s)','Saltar após (s)'),a.skip,skip=>edit({skip}),0,Math.min(10,a.seconds))}
       <label>{t('Start','Início')}<input type="date" value={a.start} onChange={e=>edit({start:e.target.value})}/></label>
       <label>{t('End','Fim')}<input type="date" min={a.start} value={a.end} onChange={e=>edit({end:e.target.value})}/></label>
      </div>
      {row&&<p>{t('Breaks','Intervalos')} {row.views} · {t('Players','Jogadores')} ≈ {row.audience} · {t('Completed','Concluídos')} {row.completed} · {t('Skipped','Saltados')} {row.skipped} · {t('Errors','Erros')} {row.failed} · {t('Average','Média')} {(row.ms/row.views/1000).toFixed(1)} s</p>}
      <button type="button" onClick={()=>{if(confirm(t('Remove campaign and its takes?','Remover campanha e gravações?'))){
       if(campaign===a.id)select('')
       change({campaigns:c.campaigns.filter(b=>b!==a),takes:c.takes.filter(x=>x.campaign!==a.id)})
      }}}>{t('Remove','Remover')}</button>
     </article>
    })}
   </section>
   <section><h2>{t('Sponsor audio','Áudio de patrocínio')}</h2>
    <p>{t('Preview uses this presenter. Upload alternate takes here. Without a matching clip the browser reads the line.','A pré-visualização usa este apresentador. Envia gravações alternativas aqui. Sem gravação, o navegador lê a frase.')}</p>
    <div>
     <button type="button" onClick={()=>people.cycle(1)}>{person.name} →</button>
     <select aria-label="Language" value={lang} onChange={e=>language(e.target.value as Take['lang'])}><option value="en">EN</option><option value="pt-PT">PT</option></select>
     <select aria-label="Campaign" value={campaign} onChange={e=>select(e.target.value)}><option value="">{t('All sponsors','Todos')}</option>{c.campaigns.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
     <select aria-label="Line" value={line} onChange={e=>selectLine(e.target.value as Take['line'])}>
      <option value="intro">{t('Intro','Introdução')}</option><option value="return">{t('Return','Regresso')} (1.6s)</option><option value="skip">{t('Skip','Saltar')} (1.6s)</option>
     </select>
     <input aria-label="Audio" type="file" accept=".wav,.mp3,.ogg,.m4a,.webm" onChange={e=>{
      const f=e.target.files?.[0]
      if(f)void upload(f,file=>change({takes:[...c.takes,{file,lang,line,presenter:person.name,campaign:campaign||undefined}]}))
      e.target.value=''
     }}/>
    </div>
    {c.takes.filter(x=>x.presenter===person.name&&x.lang===lang&&x.line===line&&(x.campaign??'')===campaign).map(x=>
     <div key={x.file}><audio controls src={mediaUrl(x.file)}/><button type="button" onClick={()=>change({takes:c.takes.filter(y=>x!==y)})}>{t('Remove','Remover')}</button></div>)}
   </section>
  </fieldset>
 </form>
}
