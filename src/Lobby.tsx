import {useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {ArrowUp,ArrowDown,Check,Play,Plus,Shuffle,Trash2,UserRoundPlus,WifiOff,X} from 'lucide-react'
import type {GameProps} from './Display'
import {Users,Settings2} from "lucide-react"
import {teamRoundMode,minQuestions,minSeconds,pictureSets,pictureMode,modes,activeModes,modeName,social,standardRound,type GameConfig,type Regular,type Round,type Mode} from '../shared'
import {Cabinet,teamColor,PlayerIcon} from './Art'
import {defaults,categories,topics,modeAllowed,validRoundOrder} from '../shared'
function classicRounds(games?:GameConfig){
 const pool=activeModes(games).filter(m=>m!=='bomb'&&m!=='steal')
 const draw=()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0]
 const specials=activeModes(games).filter(m=>m==='bomb'||m==='steal')
 const special=specials[Math.floor(Math.random()*specials.length)]
 return [draw(),draw(),draw(),special,draw()].map(m=>standardRound(m,games))
}
export function ModePicker({s,pt,send,custom,close}:GameProps&{custom:()=>void;close:()=>void}){
 const [saving,setSaving]=useState(false)
 const [error,setError]=useState('')
 const [pickingTeams,setPickingTeams]=useState(false)
 async function choose(rounds:Round[],teams=0){
  setSaving(true)
  const result=await send({type:'settings',settings:{lang:s.settings.lang,teams,rounds,teamPreset:teams?true:undefined}})
  if(result.ok)close()
  else {setError(result.error||'Error');setSaving(false)}
 }
 const name=(m:Mode)=>modeName(m,pt)
 const pool=activeModes(s.games)
 const teamPool=pool.filter(teamRoundMode)
 const canPlayTeams=teamPool.some(m=>modeAllowed(m,0))
 if(pickingTeams)return <>
  <h2>{pt?'Quantas equipas?':'How many teams?'}</h2>
  <div className="modePicker">{[2,3,4].map(n=>
   <button key={n} className="option" disabled={saving} onClick={()=>choose(randomRounds(5,s.games,6,teamPool),n)}>
    <strong>{n} {pt?'equipas':'teams'}</strong>
    <span aria-hidden style={{display:"flex",gap:8}}>{Array.from({length:n},(_,i)=><Users key={i} style={{color:teamColor(i+1)}}/>)}</span>
   </button>)}
   <button className="option" disabled={saving} onClick={()=>{setPickingTeams(false);setError('')}}>{pt?'Voltar':'Back'}</button>
  </div>
  {error&&<p role="alert">{error}</p>}
 </>
 const special=pool.filter(m=>m==='bomb'||m==='steal')
 const casual=defaults(s.settings.lang,s.games).rounds
 const ending=s.games?.final?.active===false?'':' → '+name('final')
 const options=[
  {label:'Casual',icon:Play,description:casual.map(r=>name(r.mode)).join(' → ')+ending,select:()=>choose(casual)},
  ...(special.length&&pool.length-special.length>=4?[{label:pt?'Clássico':'Classic',icon:Shuffle,description:(pt?'3 rondas aleatórias':'3 random rounds')+' → '+special.map(name).join(pt?' ou ':' or ')+(pt?' → 1 ronda aleatória':' → 1 random round')+ending,select:()=>choose(classicRounds(s.games))}]:[]),
  ...(canPlayTeams?[{label:pt?'Equipas':'Teams',icon:Users,description:(pt?'2 a 4 equipas · 5 rondas aleatórias de 6 perguntas':'2–4 teams · 5 random rounds of 6 questions')+ending,select:()=>setPickingTeams(true)}]:[]),
  ...[5,10].map(count=>({
   label:count+(pt?' rondas aleatórias':' random rounds'),icon:Shuffle,
   description:(pt?'Modos e número de perguntas aleatórios':'Random modes and question counts')+ending,
   select:()=>choose(randomRounds(count,s.games))
  })),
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
function randomRounds(count:number,games?:GameConfig,questions?:number,poolModes=activeModes(games)){
 const available=poolModes.filter(m=>questions===undefined||minQuestions(m)<=questions)
 const pool=[...available]
 return Array.from({length:count},(_,index)=>{
  if(!pool.some(m=>modeAllowed(m,index)))pool.splice(0,pool.length,...available)
  const choices=pool.filter(m=>modeAllowed(m,index))
  const mode=choices[Math.floor(Math.random()*choices.length)]
  pool.splice(pool.indexOf(mode),1)
  return {...standardRound(mode,games),count:questions??Math.max(minQuestions(mode),3+Math.floor(Math.random()*3))}
 })
}
function removeRound(rounds:Round[],index:number){
 const next=rounds.filter((_,i)=>i!==index)
 // Keep Point Stealer in round four by bringing the next eligible round forward.
 const early=next.findIndex((r,i)=>!modeAllowed(r.mode,i))
 if(early>=0){
  const replacement=next.findIndex((r,i)=>i>early&&modeAllowed(r.mode,early))
  if(replacement>=0)next.splice(early,0,...next.splice(replacement,1))
 }
 return next
}
export function Setup({s,pt,send,close}:GameProps&{close:()=>void}){
 const availableModes=activeModes(s.games)
 const first=availableModes.includes('point')?'point':availableModes.find(m=>modeAllowed(m,0))!
 const [cfg,change]=useState(s.settings)
 const minimum=Math.min(...availableModes.filter(m=>modeAllowed(m,0)).map(minQuestions))
 const [roundCount,setRoundCount]=useState(cfg.rounds.length)
 const [questions,setQuestions]=useState(Math.max(minimum,cfg.rounds[0].count))
 const [error,setError]=useState('')
 const keepPreset=cfg.teamPreset&&cfg.teams>0&&cfg.rounds.length===5&&cfg.rounds.every(r=>r.count===6&&teamRoundMode(r.mode))
 const update=(rounds:Round[])=>change({...cfg,rounds})
 const patch=(n:number,v:Partial<Round>)=>update(cfg.rounds.map((r,i)=>i===n?{...r,...v}:r))
 function moved(n:number,d:number){
  const next=cfg.rounds.slice()
  ;[next[n],next[n+d]]=[next[n+d],next[n]]
  return next
 }
 const removed=(n:number)=>removeRound(cfg.rounds,n)
 return <form className="setup" onSubmit={async e=>{
  e.preventDefault()
  const r=await send({type:'settings',settings:{...cfg,teamPreset:keepPreset||undefined}})
  if(r.ok)close();else setError(r.error||'Error')
 }}>
  <section className="randomSetup">
   <h3>{pt?'Gerar rondas aleatórias':'Generate random rounds'}</h3>
   <div className="setupRow">
    <label>{pt?'Rondas':'Rounds'}<select value={roundCount} onChange={e=>setRoundCount(+e.target.value)}>
     {Array.from({length:17},(_,i)=><option key={i}>{i+1}</option>)}
    </select></label>
    <label>{pt?'Perguntas por ronda':'Questions per round'}<select value={questions} onChange={e=>setQuestions(+e.target.value)}>
     {Array.from({length:21-minimum},(_,i)=><option key={i}>{minimum+i}</option>)}
    </select></label>
    <button className="option" type="button" onClick={()=>update(randomRounds(roundCount,s.games,questions))}><Shuffle aria-hidden/>{pt?'Aleatório':'Random'}</button>
   </div>
   <small>{pt?'Substitui as rondas abaixo. Podes editá-las antes de guardar.':'Replaces the rounds below. You can edit them before saving.'}</small>
  </section>
  <div className="setupRow">
   <label>{pt?'Idioma':'Language'}<select value={cfg.lang} onChange={e=>change({...cfg,lang:e.target.value==='en'?'en':'pt-PT'})}><option value="en">English</option><option value="pt-PT">Português (Portugal)</option></select></label>
   <label>{pt?'Jogadores':'Players'}<select value={cfg.teams} onChange={e=>change({...cfg,teams:+e.target.value})}><option value={0}>{pt?'Individual':'Free-for-all'} · 1–8</option>{[2,3,4].map(t=><option key={t} value={t}>{t} {pt?'equipas':'teams'} · {t}–{t*4}</option>)}</select></label>
  </div>
  <p>{pt?'Na primeira ronda todos votam na categoria. Depois escolhe quem tiver menos pontos.':'Everyone votes on the first category. After that, the player with the fewest points chooses.'}</p>
  {cfg.rounds.map((r,n)=><fieldset key={n}>
   <legend>{pt?'Ronda':'Round'} {n+1}</legend>
   <div className="setupRow">
   <label>{pt?'Modo':'Mode'}<select value={r.mode} onChange={e=>{
    const mode=e.target.value as Regular
    patch(n,{mode,seconds:standardRound(mode,s.games).seconds,count:mode==='hit'||r.mode==='hit'?standardRound(mode,s.games).count:r.count,...(social(mode)||pictureMode(mode)!==pictureMode(r.mode)?{category:'all',topic:undefined,difficulty:'all'}:{})})
   }}>{availableModes.map(m=><option key={m} value={m} disabled={!modeAllowed(m,n)}>
    {pictureMode(m)?'🖼️':'📄'} {modeName(m,pt)}{!modeAllowed(m,n)&&(pt?' (ronda 4+)':' (round 4+)')}
   </option>)}</select></label>
   <label>{r.mode==='hit'?(pt?'Limite':'Question cap'):r.mode==='bomb'?(pt?'Ciclos':'Cycles'):pt?'Perguntas':'Questions'}<input type="number" min={minQuestions(r.mode)} max={20} required value={r.count||''} onChange={e=>patch(n,{count:+e.target.value})}/></label>
   {r.mode!=='bomb'&&<label>{pt?'Segundos':'Seconds'}<input type="number" min={minSeconds(r.mode)} max={60} required value={r.seconds||''} onChange={e=>patch(n,{seconds:+e.target.value})}/></label>}
   </div>
   <div className="setupRow">
   <label>{pt?'Dificuldade':'Difficulty'}<select disabled={social(r.mode)} value={r.difficulty} onChange={e=>patch(n,{difficulty:e.target.value})}>{['all','easy','medium','hard'].map((c,i)=><option value={c} key={c}>{pt?['Todas','Fácil','Média','Difícil'][i]:c[0].toUpperCase()+c.slice(1)}</option>)}</select></label>
   <button type="button" className="icon" aria-label="Move up" disabled={!n||!validRoundOrder(moved(n,-1))} onClick={()=>update(moved(n,-1))}><ArrowUp/></button>
   <button type="button" className="icon" aria-label="Move down" disabled={n===cfg.rounds.length-1||!validRoundOrder(moved(n,1))} onClick={()=>update(moved(n,1))}><ArrowDown/></button>
   <button type="button" className="icon" aria-label="Remove round" disabled={cfg.rounds.length===1||!validRoundOrder(removed(n))} onClick={()=>update(removed(n))}><Trash2/></button>
   </div>
   <p>{s.games?.[r.mode]?.explanation[cfg.lang]??modes[r.mode][cfg.lang==='pt-PT'?3:2]} {social(r.mode)?'(3+)':''}</p>
   </fieldset>)}
   <div className="setupRow">
    <button className="option" type="button" disabled={cfg.rounds.length>=17} onClick={()=>update([...cfg.rounds,standardRound(first,s.games)])}><Plus/>{pt?'Adicionar ronda':'Add round'}</button>
    <button className="option" type="button" onClick={()=>update(randomRounds(cfg.rounds.length,s.games))}><Shuffle/>{pt?'Baralhar modos e perguntas':'Randomize'}</button>
   </div>
   <p>{s.games?.final?.active===false?(pt?'Ganha quem tiver mais pontos':'Highest score wins'):(pt?'Final obrigatória · Banco de Tempo':'Mandatory final · Time Bank')}<br/>{pt?'Após as alterações, os jogadores têm de voltar a confirmar.':'Players must ready up again after changes.'}</p>
   {error&&<p role="alert">{error}</p>}
   <button className="arc gold"><Check/>{pt?'Guardar':'Save settings'}</button>
 </form>
}
export function Lobby({s,pt,send}:GameProps){
 const teams=s.settings.teams, capacity=teams?teams*4:8, people=s.players
 const free=Math.max(0,Math.min(capacity-people.length,4-people.length))
 const rounds=s.previewRounds??s.settings.rounds
 const previewLabel=people.length===1?(pt?'A solo':'Solo'):(pt?'2 jogadores':'2 players')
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
   <div className="lobbyHeading flex items-center justify-between"><h2>{teams?teams+(pt?' equipas':' teams'):pt?'Jogadores':'Players'} <em>{people.length}/{capacity}</em></h2><span>{people.filter(p=>p.ready).length} {pt?'a postos':'ready'}</span></div>
   <div className={'roster '+(people.length>8?'packed':'')}>
   {people.map(p=><div key={p.id} className={'seat '+(p.ready?'on':'')}>
    {people.length>4?<PlayerIcon player={p}/>:<img alt="" src={p.avatar}/>}<div><b>{p.name}</b><small style={{color:teamColor(p.team)}}>{teams>0&&(p.team?(pt?'Equipa ':'Team ')+p.team+' · ':'')}{!p.connected?<WifiOff/>:p.ready?(pt?'Pronto':'Ready'):(pt?'A aguardar':'Waiting')}</small></div>
    <button title={pt?'Remover':'Remove'} aria-label={'Remove '+p.name} onClick={()=>send({type:'kick',id:p.id,offlineOnly:!p.connected})}><X/></button>
   </div>)}
   {Array.from({length:free},(_,i)=><div className="seat empty" key={i}><UserRoundPlus/>{pt?'Lugar livre':'Open slot'}</div>)}
   {people.length<=4&&<div className="lobbyStage" aria-hidden>
     {!people.length&&<Cabinet/>}
     {people.map(p=><div key={p.id} className={p.ready?'dancing':''}><Cabinet player={p}/></div>)}
   </div>}
   </div>
   <div className="lineup">{s.previewRounds&&<b>{previewLabel} · </b>}{rounds.map((r,i)=><span key={i}>{modeName(r.mode,pt)} <b>×{r.count}</b>{r.category!=='all'&&' · '+((r.topic?topics[r.topic]:s.customCategories?.[r.category]??(pictureMode(r.mode)?pictureSets[r.category]:categories[r.category]))?.[pt?1:0]??r.category)} <small>({s.available[i]} {pt?'disp.':'avail.'})</small></span>)}{s.games?.final?.active!==false&&<span>★ {modeName('final',pt)}</span>}</div>
   <div className="startBox">
    <span role="status">{s.canStart?(pt?'Todos a postos!':'Everyone is ready!'):s.reason}{s.games?.final?.active!==false&&reserve<15&&<small> · {pt?'Reserva baixa para a final':'Low final reserve'} ({Math.max(0,reserve)})</small>}</span>
    <button className="arc gold" disabled={!s.canStart} onClick={()=>send({type:'start',phaseId:s.phaseId})}><Play fill="currentColor"/>{pt?'Começar':'Start game'}</button>
   </div>
  </section>
 </main>
}
