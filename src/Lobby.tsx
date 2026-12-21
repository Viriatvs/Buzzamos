import {useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {ArrowUp,ArrowDown,Check,Play,Plus,Shuffle,Trash2,UserRoundPlus,WifiOff,X} from 'lucide-react'
import type {GameProps} from './Display'
import {Images,Settings2} from "lucide-react"
import {pictureSets,pictureMode,modes,social,type Regular,topicsFor,type Round,type Mode} from '../shared'
import {Cabinet} from './Art'
export function modeName(m:Mode,pt:boolean){
 return m==='final'?(pt?'Banco de Tempo':'Time Bank'):modes[m][pt?1:0]
}
import {categories,topics,modeAllowed,validRoundOrder,pictureModes} from '../shared'
const availableModes=Object.keys(modes) as Regular[]
const pictures:Regular[]=['pixel','zoom','visual']
const standardRound=(mode:Regular):Round=>({mode,count:5,seconds:12,category:'all',difficulty:'all'})
function classicRounds(){
 const pool=availableModes.filter(m=>m!=='bomb'&&m!=='steal')
 const draw=()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0]
 const special:Regular=Math.random()<.5?'bomb':'steal'
 return [draw(),draw(),draw(),special,draw()].map(standardRound)
}
export function ModePicker({s,pt,send,custom,close}:GameProps&{custom:()=>void;close:()=>void}){
 const [saving,setSaving]=useState(false)
 const [error,setError]=useState('')
 async function choose(rounds:Round[]){
  setSaving(true)
  const result=await send({type:'settings',settings:{...s.settings,rounds}})
  if(result.ok)close()
  else {setError(result.error||'Error');setSaving(false)}
 }
 const name=(m:Mode)=>modeName(m,pt)
 const options=[
  {label:'Casual',icon:Play,description:[name('point'),name('speed'),name('final')].join(' → '),select:()=>choose(s.settings.rounds)},
  {label:pt?'Clássico':'Classic',icon:Shuffle,description:pt?'3 rondas aleatórias → Passa a Bomba ou Rouba Pontos → 1 ronda aleatória → Banco de Tempo':'3 random rounds → Pass the Bomb or Point Stealer → 1 random round → Time Bank',select:()=>choose(classicRounds())},
  {label:"Pictor'a'ma",icon:Images,description:(pt?'6 rondas de imagens diferentes':'6 different picture rounds')+' → '+name('final'),select:()=>choose(pictureModes.map(standardRound))},
  {label:pt?'Personalizado':'Custom',icon:Settings2,description:pt?'Escolhe os modos, as rondas e o tempo de resposta.':'Choose your modes, rounds and time limits.',select:custom}
 ]
 return <>
  <div className="modePicker">{options.map(({label,icon:Icon,description,select})=>
   <button key={label} type="button" className="option" disabled={saving} onClick={select}>
    <strong><Icon aria-hidden/>{label}</strong>
    <span>{description}</span>
   </button>
  )}</div>
  {error&&<p role="alert">{error}</p>}
 </>
}
function randomRounds(count:number){
 const pool=[...availableModes]
 return Array.from({length:count},(_,index)=>{
  const choices=pool.filter(m=>modeAllowed(m,index))
  const mode=choices[Math.floor(Math.random()*choices.length)]
  pool.splice(pool.indexOf(mode),1)
  return {...standardRound(mode),count:3+Math.floor(Math.random()*3),seconds:10+Math.floor(Math.random()*6)}
 })
}
export function Setup({s,pt,send,close}:GameProps&{close:()=>void}){
 const [cfg,change]=useState(s.settings)
 const [error,setError]=useState('')
 const update=(rounds:Round[])=>change({...cfg,rounds})
 const patch=(n:number,v:Partial<Round>)=>update(cfg.rounds.map((r,i)=>i===n?{...r,...v}:r))
 function moved(n:number,d:number){
  const next=cfg.rounds.slice()
  ;[next[n],next[n+d]]=[next[n+d],next[n]]
  return next
 }
 const removed=(n:number)=>cfg.rounds.filter((_,i)=>i!==n)
 return <form className="setup" onSubmit={async e=>{
  e.preventDefault()
  const r=await send({type:'settings',settings:cfg})
  if(r.ok)close();else setError(r.error||'Error')
 }}>
  <div className="setupRow">
   <label>{pt?'Idioma':'Language'}<select value={cfg.lang} onChange={e=>change({...cfg,lang:e.target.value==='en'?'en':'pt-PT'})}><option value="en">English</option><option value="pt-PT">Português (Portugal)</option></select></label>
   <label>{pt?'Jogadores':'Players'}<select value={cfg.teams} onChange={e=>change({...cfg,teams:+e.target.value})}><option value={0}>{pt?'Individual':'Free-for-all'} · 1–8</option>{[2,3,4].map(t=><option key={t} value={t}>{t} {pt?'equipas':'teams'} · {t}–{t*4}</option>)}</select></label>
  </div>
  <button type="button" className="option pictureMix" onClick={()=>update(pictures.map(standardRound))}>
   <Images/> {pt?'Mistura visual':'Picture Mix'} <small>{pt?'Substituir por 3 rondas de imagens':'Replace with 3 picture rounds'}</small>
  </button>
  {cfg.rounds.map((r,n)=><fieldset key={n}>
   <legend>{pt?'Ronda':'Round'} {n+1}</legend>
   <div className="setupRow">
   <label>{pt?'Modo':'Mode'}<select value={r.mode} onChange={e=>{
    const mode=e.target.value as Regular
    patch(n,{mode,count:mode==='hit'?20:r.mode==='hit'?5:r.count,...(social(mode)||pictureMode(mode)!==pictureMode(r.mode)?{category:'all',topic:undefined,difficulty:'all'}:{})})
   }}>{availableModes.map(m=><option key={m} value={m} disabled={!modeAllowed(m,n)}>{modeName(m,pt)}{!modeAllowed(m,n)&&(pt?' (ronda 4+)':' (round 4+)')}</option>)}</select></label>
   <label>{r.mode==='hit'?(pt?'Limite':'Question cap'):r.mode==='bomb'?(pt?'Ciclos':'Cycles'):pt?'Perguntas':'Questions'}<input type="number" min={1} max={20} required value={r.count||''} onChange={e=>patch(n,{count:+e.target.value})}/></label>
   {r.mode!=='bomb'&&<label>{pt?'Segundos':'Seconds'}<input type="number" min={3} max={60} required value={r.seconds||''} onChange={e=>patch(n,{seconds:+e.target.value})}/></label>}
   </div>
   <div className="setupRow">
   <label>{pt?'Categoria':'Category'}<select disabled={social(r.mode)} value={r.category} onChange={e=>patch(n,{category:e.target.value,topic:undefined})}>{!social(r.mode)&&<option value="custom">{pt?'As minhas perguntas':'My questions'}</option>}{Object.entries(pictureMode(r.mode)?pictureSets:categories).map(([id,label])=><option value={id} key={id}>{label[pt?1:0]}</option>)}</select></label>
   <label>{pt?'Dificuldade':'Difficulty'}<select disabled={social(r.mode)} value={r.difficulty} onChange={e=>patch(n,{difficulty:e.target.value})}>{['all','easy','medium','hard'].map((c,i)=><option value={c} key={c}>{pt?['Todas','Fácil','Média','Difícil'][i]:c[0].toUpperCase()+c.slice(1)}</option>)}</select></label>
   <button type="button" className="icon" aria-label="Move up" disabled={!n||!validRoundOrder(moved(n,-1))} onClick={()=>update(moved(n,-1))}><ArrowUp/></button>
   <button type="button" className="icon" aria-label="Move down" disabled={n===cfg.rounds.length-1||!validRoundOrder(moved(n,1))} onClick={()=>update(moved(n,1))}><ArrowDown/></button>
   <button type="button" className="icon" aria-label="Remove round" disabled={cfg.rounds.length===1||!validRoundOrder(removed(n))} onClick={()=>update(removed(n))}><Trash2/></button>
   </div>
   {topicsFor(r.category).length>0&&<div className="setupRow">
    <label>{r.category==='nerd'?(pt?'Tema Nerd':'Nerd topic'):r.category==='movies'?(pt?'Filme':'Movie title'):(pt?'Série':'Series title')}<select value={r.topic??'all'} onChange={e=>patch(n,{topic:topicsFor(r.category).find(t=>t===e.target.value)})}>
     <option value="all">{pt?'Misturar todos os temas':'Mix all topics'}</option>
     {topicsFor(r.category).map(t=><option key={t} value={t}>{topics[t][pt?1:0]}</option>)}
    </select></label>
   </div>}
   <p>{modes[r.mode][pt?3:2]} {r.mode==='impostor'?'(3+)':''}</p>
   </fieldset>)}
   <div className="setupRow">
    <button className="option" type="button" disabled={cfg.rounds.length>=17} onClick={()=>update([...cfg.rounds,{mode:'point',seconds:12,count:5,category:'all',difficulty:'all'}])}><Plus/>{pt?'Adicionar ronda':'Add round'}</button>
    <button className="option" type="button" onClick={()=>update(randomRounds(cfg.rounds.length))}><Shuffle/>{pt?'Aleatório':'Randomize'}</button>
   </div>
   <p>{pt?'Final obrigatória · Banco de Tempo':'Mandatory final · Time Bank'}<br/>{pt?'Após as alterações, os jogadores têm de voltar a confirmar.':'Players must ready up again after changes.'}</p>
   {error&&<p role="alert">{error}</p>}
   <button className="arc gold"><Check/>{pt?'Guardar':'Save settings'}</button>
 </form>
}
export function Lobby({s,pt,send}:GameProps){
 const teams=s.settings.teams, capacity=teams?teams*4:8, people=s.players
 const free=Math.max(0,Math.min(capacity-people.length,4-people.length))
 const rounds=s.soloRounds??s.settings.rounds
 const reserve=s.remaining-rounds.reduce((sum,r)=>sum+(social(r.mode)||pictureMode(r.mode)?0:r.count),0)
 const origin=s.joinUrl?new URL(s.joinUrl).host:''
 return <main className="waiting">
  <section className="panel invite">
   <h1>{pt?'Lê o código QR':'Scan to join'}</h1>
   {origin?<><QRCodeSVG value={s.joinUrl} level="M" marginSize={4} size={350} title={s.joinUrl}/>
   <div>{pt?'Ou abre':'Or open'} <b>{origin}</b></div></>:<p>{pt?'Liga-te ao Wi-Fi e atualiza a página.':'Connect to Wi-Fi and refresh.'}</p>}
   <strong className="roomCode">{s.code}</strong>
   <small>{pt?'Usa o teu telemóvel como comando.':'Use your phone as a controller.'}</small>
  </section>
  <section className="panel seats">
   <div className="lobbyHeading flex items-center justify-between"><h2>{pt?'Jogadores':'Players'} <em>{people.length}/{capacity}</em></h2><span>{people.filter(p=>p.ready).length} {pt?'a postos':'ready'}</span></div>
   <div className={'roster '+(people.length>8?'packed':'')}>
   {people.map(p=><div key={p.id} className={'seat '+(p.ready?'on':'')}>
    <img alt="" src={p.avatar}/><div><b>{p.name}</b><small>{teams>0&&(p.team?(pt?'Equipa ':'Team ')+p.team+' · ':'')}{!p.connected?<WifiOff/>:p.ready?(pt?'Pronto':'Ready'):(pt?'A aguardar':'Waiting')}</small></div>
    <button title={pt?'Remover':'Remove'} aria-label={'Remove '+p.name} onClick={()=>send({type:'kick',id:p.id,offlineOnly:!p.connected})}><X/></button>
   </div>)}
   {Array.from({length:free},(_,i)=><div className="seat empty" key={i}><UserRoundPlus/>{pt?'Lugar livre':'Open slot'}</div>)}
   {people.length<=4&&<div className="lobbyStage" aria-hidden>
     {!people.length&&<Cabinet/>}
     {people.map(p=><div key={p.id} className={p.ready?'dancing':''}><Cabinet face={p.avatar}/></div>)}
   </div>}
   </div>
   <div className="lineup">{s.soloRounds&&<b>{pt?'A solo':'Solo'} · </b>}{rounds.map((r,i)=><span key={i}>{modeName(r.mode,pt)} <b>×{r.count}</b>{r.category!=='all'&&' · '+((r.topic?topics[r.topic]:pictureMode(r.mode)?pictureSets[r.category]:categories[r.category])?.[pt?1:0]??r.category)} <small>({s.available[i]} {pt?'disp.':'avail.'})</small></span>)}<span>★ {modeName('final',pt)}</span></div>
   <div className="startBox">
    <span role="status">{s.canStart?(pt?'Todos a postos!':'Everyone is ready!'):s.reason}{reserve<15&&<small> · {pt?'Reserva baixa para a final':'Low final reserve'} ({Math.max(0,reserve)})</small>}</span>
    <button className="arc gold" disabled={!s.canStart} onClick={()=>send({type:'start',phaseId:s.phaseId})}><Play fill="currentColor"/>{pt?'Começar':'Start game'}</button>
   </div>
  </section>
 </main>
}
