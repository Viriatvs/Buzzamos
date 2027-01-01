import {useEffect,useState} from 'react'
import {Play,RotateCcw,Trash2,Upload,X} from 'lucide-react'
import {validWebURL} from '../shared'
import {Scene} from './Art'
import {makeSpot,mediaUrl,videoFile,type Campaign,type Report,type SponsorConfig,type Take} from '../sponsors'
import {Presenter,PresenterSprite,usePresenters} from './Presenters'
import SponsorBreak from './SponsorBreak'
import SponsorRecorder from './SponsorRecorder'
import './sponsorManager.css'

const headers={'X-Sponsors':'1'}
const url='/api/sponsors'
function MediaDetails({file,pt}:{file:string,pt:boolean}){
 const src=mediaUrl(file)
 const [size,measure]=useState('')
 const [bytes,count]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  fetch(src,{method:'HEAD',signal:controller.signal}).then(r=>{
   if(r.ok)count(Number(r.headers.get('content-length')))
  }).catch(()=>{})
  return ()=>controller.abort()
 },[src])
 const failed=()=>measure(pt?'Não foi possível ler o ficheiro':'Cannot read this file')
 return <p className="spotDetails">
  {videoFile(file)?<video hidden preload="metadata" src={src} onError={failed}
   onLoadedMetadata={({currentTarget:v})=>measure(v.videoWidth+' × '+v.videoHeight+' px')}/>:
   <img hidden alt="" src={src} onError={failed} onLoad={({currentTarget:i})=>measure(i.naturalWidth+' × '+i.naturalHeight+' px')}/>}
  {pt?'Ficheiro atual':'Current file'} · {file.split('.').pop()?.toUpperCase()}
  {size&&' · '+size}{bytes>0&&' · '+(bytes>=1048576?(bytes/1048576).toFixed(2)+' MB':Math.ceil(bytes/1024)+' KB')}
 </p>
}
export default function SponsorManager({pt}:{pt:boolean}){
 const t=(en:string,port:string)=>pt?port:en
 const people=usePresenters(false)
 const [data,set]=useState<SponsorConfig>()
 const [stats,reports]=useState<Record<string,Report>>({})
 const [message,status]=useState('')
 const [busy,lock]=useState(false)
 const [preview,show]=useState<Campaign>()
 const [run,replay]=useState(0)
 const [returning,back]=useState<'return'|'skip'>()
 const [lang,language]=useState<Take['lang']>(pt?'pt-PT':'en')
 const [playing,setPlaying]=useState<string>()
 const [campaign,select]=useState('')
 useEffect(()=>{
  fetch(url,{headers}).then(r=>r.json()).then(r=>{set(r.config);reports(r.stats)}).catch(()=>status(t('Cannot load sponsors','Erro ao carregar patrocinadores')))
 },[])
 useEffect(()=>{
  if(!preview)return
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')show(undefined)}
  window.addEventListener('keydown',escape)
  const timer=returning?undefined:setTimeout(()=>{
   if(!data?.presenter||!data.outro)show(undefined)
   else back('return')
  },preview.seconds*1000)
  return ()=>{clearTimeout(timer);window.removeEventListener('keydown',escape)}
 },[preview,returning,run])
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
   return true
  }catch{status(t('Upload failed. Check file type and 40 MB limit.','Erro de envio. Verifica o formato e limite de 40 MB.'));return false}finally{lock(false)}
 }
 const toggle=(key:'enabled'|'party'|'solo'|'debug'|'presenter'|'intro'|'outro',name:string)=>
  <label><input type="checkbox" checked={c[key]} onChange={()=>change({[key]:!c[key]})}/>{name}</label>
 const number=(label:string,value:number,onChange:(n:number)=>void,min=1,max=100)=>
  <label>{label}<input type="number" required min={min} max={max} value={value} onChange={e=>onChange(+e.target.value)}/></label>
 const selected=c.campaigns.find(a=>a.id===campaign)
 const person=selected?.speaker??c.speaker??people.current
 const speakers=new Map(people.list.map(p=>[p.name,p.avatar]))
 if(!speakers.has(person.name))speakers.set(person.name,person.avatar)
 function chooseSpeaker(name:string){
  const avatar=speakers.get(name)
  const speaker=avatar?{name,avatar}:undefined
  change(selected?{campaigns:c.campaigns.map(a=>a===selected?{...a,speaker}:a)}:{speaker})
 }
 const addTake=(line:'intro'|'return',f:File)=>upload(f,file=>change({
  takes:[...c.takes.filter(x=>!matches(x)||x.line!==line),{file,lang,line,presenter:person.name,campaign:campaign||undefined}]
 }))
 const phrases={
  intro:t('Introduction','Introdução'),
  return:t('Back to the game','De volta ao jogo')
 }
 const phraseName=(x:Take)=>x.line==='skip'?t('Old skip recording (unused)','Gravação antiga ao saltar (sem uso)'):phrases[x.line]
 const all=t('All sponsors','Todos os patrocinadores')
 const scope=(id?:string)=>id?c.campaigns.find(a=>a.id===id)?.name||t('Untitled sponsor','Sem nome'):all
 function recording(x:Take,i:number){
  const label=[x.presenter,scope(x.campaign),x.lang,phraseName(x),t('Take ','Gravação ')+(i+1)].join(' · ')
  return <div className="spotTake" key={x.file}>
   <small>{t('Take ','Gravação ')}{i+1}</small>
   <audio controls preload="metadata" aria-label={label}
    onPlaying={()=>setPlaying(x.file)} onPause={()=>setPlaying(current=>current===x.file?undefined:current)}
    onWaiting={()=>setPlaying(undefined)} src={mediaUrl(x.file)}/>
   <button type="button" aria-label={t('Delete ','Eliminar ')+label} onClick={()=>{
    if(confirm(t('Delete this recording?','Eliminar esta gravação?')+'\n'+label))change({takes:c.takes.filter(y=>y!==x)})
   }}><Trash2 size={16}/>{t('Delete','Eliminar')}</button>
  </div>
 }
 const matches=(x:Take)=>x.presenter===person.name&&x.lang===lang&&(x.campaign??'')===campaign
 const others=c.takes.filter(x=>x.line==='skip'||!matches(x))
 function startPreview(a=selected??c.campaigns.find(item=>item.media)??c.campaigns[0]){
  back(undefined)
  setPlaying(undefined)
  show(a??{id:'sample',name:'',media:'',lang:'both',seconds:c.imageSeconds,skip:5,sound:false,active:false,start:'',end:'',weight:1})
 }
 if(preview){
  const close=()=>show(undefined)
  const spoken=preview.lang==='both'?lang:preview.lang
  const ad=makeSpot(preview,c,spoken)
  if(!ad.name.trim())ad.name=spoken==='pt-PT'?'Exemplo':'Sample sponsor'
  return <Presenter.Provider value={people.current}><div className="display sponsor spotPreview">
   <Scene/>
   <div className="bar flex items-center justify-between">
    <button className="icon configure" onClick={()=>{back(undefined);replay(n=>n+1)}}><RotateCcw/>{t('Replay','Repetir')}</button>
    <button className="icon configure" onClick={close}><X/>{t('Close preview','Fechar pré-visualização')}</button>
   </div>
   <SponsorBreak key={run+'-'+(returning||'ad')} ad={ad} pt={spoken==='pt-PT'} voice volume={.5} paused={false} elapsed={0}
    returning={returning} ended={()=>!returning&&c.presenter&&c.outro?back('return'):close()} skip={()=>c.presenter&&c.outro?back('skip'):close()} failed={()=>{status(t('Cannot play media','Erro de reprodução'));close()}}/>
  </div></Presenter.Provider>
 }
 return <form className="spotAdmin" onSubmit={e=>{e.preventDefault();void save()}}>
  <header><a href="/admin">← Admin</a><strong>{t('Sponsors','Patrocinadores')}</strong>
   <span role="status">{message}</span>
   <button type="button" className="previewSponsor" disabled={busy} onClick={()=>startPreview()}><Play size={16} fill="currentColor"/>{t('Preview sponsor break','Pré-visualizar intervalo')}</button>
   <button disabled={busy}>{t('Save','Guardar')}</button></header>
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
    <div>{toggle('presenter',t('Presenter','Apresentador'))}{toggle('intro',t('Introduction','Introdução'))}{toggle('outro',t('Back to the game','De volta ao jogo'))}</div>
    <p>{t('Each campaign runs at most once per game. Dates use UTC. Changes apply to new games.','Cada campanha aparece no máximo uma vez por jogo. Datas em UTC. Alterações válidas para novos jogos.')}</p>
   </section>
   <section><h2>{t('Campaigns','Campanhas')}</h2>
    <p id="spotFormats">
     {t('Recommended image or video size','Dimensões recomendadas para imagem ou vídeo')} <strong>1920 × 1080 px (16:9)</strong> · {t('Maximum 40 MB per file','Máximo de 40 MB por ficheiro')}<br/>
     {t('Images','Imagens')} · JPG/JPEG, PNG, GIF ({t('including animated GIFs','incluindo GIF animado')}), WebP<br/>
     {t('Video','Vídeo')} · MP4, WebM
    </p>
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
      <div><label>{t('Media','Anúncio')}<input type="file" aria-describedby="spotFormats" accept=".jpg,.jpeg,.png,.gif,.webp,.mp4,.webm" required={!a.media} onChange={e=>{
       const f=e.target.files?.[0]
       if(f)void upload(f,media=>edit({media,seconds:videoFile(media)?15:c.imageSeconds}))
      }}/></label>
       <button type="button" className="previewSponsor" onClick={()=>startPreview(a)}><Play size={16} fill="currentColor"/>{t('Preview','Pré-visualizar')}</button>
       {videoFile(a.media)&&<label><input type="checkbox" checked={a.sound} onChange={()=>edit({sound:!a.sound})}/>{t('Video sound','Som do vídeo')}</label>}
      </div>
      {a.media&&<MediaDetails key={a.media} file={a.media} pt={pt}/>}
      <label className="spotLinkField">{t('Sponsor link (optional)','Link do patrocinador (opcional)')}
       <input type="url" maxLength={2048} placeholder="https://example.com" value={a.url??''} onChange={e=>{
        const url=e.target.value.trim()
        e.target.setCustomValidity(!url||validWebURL(url)?'':t('Enter an HTTP or HTTPS link without login details.','Insere um link HTTP ou HTTPS sem credenciais.'))
        edit({url})
       }}/>
      </label>
      <small>{t('Opens from the image or video and appears on players’ phones during the break.','Abre na imagem ou no vídeo e aparece nos telemóveis durante o intervalo.')}</small>
      <div>{number(t('Duration (s)','Duração (s)'),a.seconds,seconds=>edit({seconds}),5,30)}
       {number(t('Skip after (s)','Saltar após (s)'),a.skip,skip=>edit({skip}),0,Math.min(10,a.seconds))}
       <label>{t('Start','Início')}<input type="date" value={a.start} onChange={e=>edit({start:e.target.value})}/></label>
       <label>{t('End','Fim')}<input type="date" min={a.start} value={a.end} onChange={e=>edit({end:e.target.value})}/></label>
      </div>
      {(a.url||row?.clicks)?<p><strong>{t('Link clicks','Cliques no link')} {row?.clicks??0}</strong></p>:null}
      {row&&<p>{t('Breaks','Intervalos')} {row.views} · {t('Players','Jogadores')} ≈ {row.audience} · {t('Completed','Concluídos')} {row.completed} · {t('Skipped','Saltados')} {row.skipped} · {t('Errors','Erros')} {row.failed} · {t('Average','Média')} {(row.ms/row.views/1000).toFixed(1)} s</p>}
      <button type="button" onClick={()=>{if(confirm(t('Remove campaign and its takes?','Remover campanha e gravações?'))){
       if(campaign===a.id)select('')
       change({campaigns:c.campaigns.filter(b=>b!==a),takes:c.takes.filter(x=>x.campaign!==a.id)})
      }}}>{t('Remove','Remover')}</button>
     </article>
    })}
   </section>
   <section><h2>{t('Sponsor audio','Áudio de patrocínio')}</h2>
    <div className="spotSelectors">
     <PresenterSprite avatar={person.avatar} name={person.name} pose={c.takes.some(x=>x.file===playing&&matches(x))?'talk':'present'}/>
     <label>{t('Campaign','Campanha')}<select value={campaign} onChange={e=>{
      const id=e.target.value
      select(id)
      const audience=c.campaigns.find(a=>a.id===id)?.lang
      if(audience&&audience!=='both')language(audience)
     }}><option value="">{all}</option>{c.campaigns.map(a=><option key={a.id} value={a.id}>{scope(a.id)}</option>)}</select></label>
     <label>{t('Presenter','Apresentador')}<select value={(selected??c).speaker?.name??''} onChange={e=>chooseSpeaker(e.target.value)}>
      <option value="">{selected&&c.speaker?t('Default','Predefinido')+' · '+c.speaker.name:t('Game presenter','Apresentador do jogo')}</option>
      {[...speakers.keys()].map(name=><option key={name}>{name}</option>)}
     </select></label>
     <label>{t('Language','Idioma')}<select value={lang} onChange={e=>language(e.target.value as Take['lang'])}><option value="en">English</option><option value="pt-PT">Português</option></select></label>
    </div>
    <p>{!c.presenter?t('Enable Presenter above to show the speaker.','Ativa Apresentador acima para mostrar quem fala.'):
     !selected?.speaker&&!c.speaker?t('The game presenter varies. Choose a name to always show that presenter.','O apresentador varia com o jogo. Escolhe um nome para fixar o apresentador.'):
     t('Presenter for ','Apresentador de ')+scope(campaign)+' · '+person.name}</p>
    <p>{t('Save to apply changes to new games. Campaign recordings take priority over shared recordings.','Guarda para aplicar alterações a novos jogos. As gravações da campanha têm prioridade sobre as partilhadas.')}</p>
    <div className="spotPhrases">
     {(Object.keys(phrases) as (keyof typeof phrases)[]).map((line,i)=>{
      const takes=c.takes.filter(x=>matches(x)&&x.line===line)
      const limit=line==='intro'?selected?.seconds??30:60
      const title=phrases[line]
      const shared=campaign&&!takes.length&&c.takes.some(x=>!x.campaign&&x.presenter===person.name&&x.lang===lang&&x.line===line)
      return <section key={line} aria-label={title}>
       <h3>{i+1}. {title}</h3>
       <small>{person.name} · {lang==='en'?'EN':'PT'} · {limit} s</small>
       {line==='return'&&<p>{t('Plays in full after the ad ends or is skipped.','Toca até ao fim após o anúncio, mesmo se for saltado.')}</p>}
       {!!takes.length&&<p>{t('Recording or uploading replaces this audio.','Gravar ou enviar substitui este áudio.')}</p>}
       {!(line==='intro'?c.intro:c.outro)&&<p>{t('Playback disabled','Reprodução desativada')}</p>}
       <div>
        <SponsorRecorder pt={pt} add={f=>addTake(line,f)} limit={limit}
         label={[person.name,lang,scope(campaign),title].join(' · ')}/>
        <label className="spotUpload"><Upload size={16}/>{t('Upload','Enviar')}
         <input type="file" aria-label={t('Upload ','Enviar ')+title} accept=".wav,.mp3,.ogg,.m4a,.webm" onChange={e=>{
          const f=e.target.files?.[0]
          if(f)void addTake(line,f)
          e.target.value=''
         }}/>
        </label>
       </div>
       {takes.length?takes.map(recording):<p>{shared?t('Using shared audio','A usar áudio partilhado'):t('No recordings','Sem gravações')}</p>}
      </section>
     })}
    </div>
    {!!others.length&&<details><summary>{t('Other recordings','Outras gravações')} ({others.length})</summary>
     {others.map((x,i)=><div key={x.file}><strong>{[x.presenter,scope(x.campaign),x.lang,phraseName(x)].join(' · ')}</strong>{recording(x,i)}</div>)}
    </details>}
   </section>
  </fieldset>
 </form>
}
