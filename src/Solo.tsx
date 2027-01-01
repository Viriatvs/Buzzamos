import {CountdownPrize} from './CountdownPrize'
import {useEffect,useMemo,useRef,useState,type ComponentProps} from 'react'
import {Check,ChevronDown,Clock3,Home,Play,RotateCcw,Shuffle,Star,X} from 'lucide-react'
import {countdownPrize,debugCount,modes,modeName,type HostState} from '../shared'
import {Gabriel,Title} from './Art'
import {Commentator} from './Commentator'
import type {GameProps} from './Display'
import {cue} from './sound'
import './solo.css'

type Props=GameProps & Pick<ComponentProps<typeof Commentator>,'pick'|'reducedMotion'> & {
 connected:boolean
 quit:()=>void
}

export function SoloScore({s}:{s:HostState}){
 if(s.phase==='lobby'||s.phase==='podium')return <Title/>
 const score=s.players[0].score
 return <strong className="soloScore"><Star fill="currentColor"/><span key={score}>{score.toLocaleString(s.settings.lang)}</span> pts</strong>
}

function Timer({s}:{s:HostState}){
 const start=useMemo(()=>performance.now(),[s])
 const [,refresh]=useState(0)
 const open=s.phase==='answer'&&!s.paused
 useEffect(()=>{
  if(!open)return
  const timer=setInterval(()=>refresh(i=>i+1),80)
  return ()=>clearInterval(timer)
 },[open])
 const duration=open&&s.durationMs?s.durationMs:s.settings.rounds[s.round-1].seconds*1000
 const left=open?Math.max(0,(s.deadline??s.serverNow)-s.serverNow-(performance.now()-start)):s.phase==='preview'?duration:0
 const seconds=Math.ceil(left/1000)
 useEffect(()=>{if(open&&seconds>0&&seconds<=3)cue('tick')},[seconds,open])
 return <>
  <div className={'rail '+(open&&seconds<=3?'danger':'')}><div style={{width:left/duration*100+'%'}}/></div>
  {s.phase!=='reveal'&&<strong className="soloTimer"><Clock3/>{seconds}s</strong>}
 </>
}

export function useAnswerKeys(enabled:boolean,answer:(choice:number)=>void){
 useEffect(()=>{
  if(!enabled)return
  function keydown(event:KeyboardEvent){
   if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('dialog[open]'))return
   const key=event.key.toUpperCase()
   const choice=Math.max('ABCD'.indexOf(key),'1234'.indexOf(key))
   if(choice>=0)answer(choice)
  }
  window.addEventListener('keydown',keydown)
  return ()=>window.removeEventListener('keydown',keydown)
 },[enabled,answer])
}

function Prize({s}:{s:HostState}){
 const [value,setValue]=useState(s.prize)
 useEffect(()=>{
  setValue(s.prize)
  if(s.paused||!s.durationMs||!s.deadline)return
  const duration=s.durationMs
  const start=performance.now()-(duration-(s.deadline-s.serverNow))
  let timer:number
  function update(){
   const elapsed=Math.max(0,performance.now()-start)
   const current=countdownPrize(elapsed,s.modePoints)
   setValue(current)
   if(current>0&&elapsed<duration)timer=window.setTimeout(update,Math.ceil(1000-elapsed%1000))
  }
  update()
  return ()=>clearTimeout(timer)
 },[s])
 return value===undefined?null:<CountdownPrize value={value} maximum={s.modePoints}/>
}

function Question({s,pt,send,pick,reducedMotion,connected}:Props){
 const q=s.question!,player=s.players[0],round=s.settings.rounds[s.round-1]
 const reveal=s.phase==='reveal',open=s.phase==='answer'&&!s.paused&&connected
 const hit=player.choice===q.correct
 const result=hit?(pt?'Certo!':'Correct!')+' +'+player.delta.toLocaleString(s.settings.lang)+' pts':
  player.choice===null?(pt?'Tempo esgotado!':'Time’s up!'):(pt?'Resposta errada':'Incorrect')
 function hint(){
  if(reveal)return q.explanation
  if(s.mode==='point'&&!s.gameExplanation)return pt?'Cada acerto vale 1 000 pontos.':'Each correct answer earns 1,000 points.'
  if(s.prize!==undefined)return <Prize s={s}/>
  if(s.mode==='streak'&&player.streak)return '×'+Math.min(2,1+player.streak*.25)+(pt?' no próximo acerto':' on your next hit')
  return s.gameExplanation?.[s.settings.lang]??modes[round.mode][pt?3:2]
 }
 const [pending,setPending]=useState(false)
 const lock=useRef(false)
 async function answer(choice:number){
  if(lock.current||!open||!q.options[choice])return
  lock.current=true
  setPending(true)
  const reply=await send({type:'answer',choice,phaseId:s.phaseId})
  if(!reply.ok){lock.current=false;setPending(false)}
 }
 useAnswerKeys(open,answer)
 return <main className="soloPlay">
  <div className="soloMode">
   <Commentator {...{s,pick,reducedMotion}}/>
   <div><div className="soloKicker">{pt?'Jogo':'Game'} {s.round}/{s.settings.rounds.length} · {s.categoryName}</div>
    <h2>{modeName(s.mode,pt)}</h2></div>
  </div>
  <section className="panel soloQuestion">
   <div className="soloMeta">
    <span>{pt?'Pergunta':'Question'} {s.number}/{round.count}</span>
    <Timer s={s}/>
    {reveal&&<strong className={hit?'hit':'miss'} role="status">{result}</strong>}
   </div>
   <h1 aria-live="polite">{q.text}</h1>
   <p>{hint()}</p>
  </section>
  <div className={'soloButtons'+(reveal?' solved':'')}>
   {[0,1,2,3].map(i=>{
    const option=q.options[i],correct=q.correct===i,wrong=reveal&&player.choice===i&&!correct
    return <button key={i} className={'choice c'+i+(correct?' correct':wrong?' wrong':'')+(!option?' waitingChoice':'')}
      disabled={!open||pending||!option} onClick={()=>answer(i)} aria-keyshortcuts={'ABCD'[i]+' '+(i+1)}>
     <span>{'ABCD'[i]}</span><b key={option}>{option||'…'}</b>
     {correct?<Check aria-label={pt?'Certa':'Correct'}/>:wrong?<X aria-label={pt?'Errada':'Incorrect'}/>:null}
    </button>
   })}
  </div>
 </main>
}

export function Solo(props:Props){
 const {s,pt,send,connected,quit}=props
 const [name,setName]=useState(()=>s.phase==='lobby'?'':s.players[0].name)
 const [category,setCategory]=useState('general')
 const [busy,setBusy]=useState(false)
 const rounds=s.settings.rounds
 const choices=s.solo?.categories??{}
 const selection=Object.hasOwn(choices,category)?category:'general'
 const setup=s.phase==='lobby',done=s.phase==='podium',intro=s.phase==='intro'
 const count=rounds.reduce((n,r)=>n+r.count,0)
 async function proceed(){
  if(busy||(setup&&!s.debug&&!name.trim()))return
  setBusy(true)
  const phaseId=s.phaseId
  await send(setup?{type:'start',name:s.debug?undefined:name.trim(),category:selection||undefined,phaseId}:{type:intro?'ok':'replay',phaseId})
  setBusy(false)
 }
 if(s.question)return <Question key={s.round+'-'+s.number} {...props}/>
 return <main className="soloStage" key={s.phaseId}>
  <Gabriel pose={done?'win':intro?'talk':'present'}/>
  <form className="panel soloCard" onSubmit={e=>{e.preventDefault();void proceed()}}>
   <div className="eye">{s.debug?'★ DEBUG ★':intro?(pt?'JOGO ':'GAME ')+s.round+'/'+rounds.length:done?(pt?'RESULTADO FINAL':'FINAL SCORE'):'★ SOLO ★'}</div>
   {s.debug?<><h1>{pt?'Tu contra o computador':'You vs. Computer'}</h1>
    <p>{rounds.length+(s.games?.final?.active===false?0:1)} {pt?'modos':'modes'} · {debugCount} {pt?'perguntas por modo':'questions each'}</p>
    <p>{pt?'Escolhe no ecrã ou usa A–D ou 1–4. O computador responde ao acaso.':'Click an option or press A–D or 1–4. The computer picks at random.'}</p>
    {s.reason&&<p role="alert">{s.reason}</p>}
   </>:setup?<><h1><label htmlFor="soloCategory">{pt?'Escolhe uma categoria':'Choose a category'}</label></h1>
    <p>{rounds.length} {pt?'jogos':'games'} · {rounds[0].count} {pt?'perguntas por jogo':'questions each'}</p>
    <label className="soloName">{pt?'Nome do jogador':'Player name'}
     <input required maxLength={16} autoComplete="off" spellCheck={false} value={name}
      placeholder={pt?'Introduz o teu nome':'Enter your name'} onChange={event=>setName(event.target.value)}/>
    </label>
    <div className="soloSelect">
     {selection==='general'?<Shuffle/>:<Star/>}
     <select id="soloCategory" value={selection} onChange={event=>setCategory(event.target.value)}>
      {Object.entries(choices).map(([id,label])=><option key={id} value={id}>{label[pt?1:0]}</option>)}
     </select>
     <ChevronDown/>
    </div>
    {s.reason&&<p role="alert">{s.reason}</p>}
   </>:intro?<><h1>{modeName(s.mode,pt)}</h1>
    <p>{s.gameExplanation?.[s.settings.lang]??modes[rounds[s.round-1].mode][pt?3:2]}</p>
   </>:done?<><h1>{s.players[0].score.toLocaleString(s.settings.lang)} pts</h1>
    <p>{s.categoryName} · {s.solo!.correct}/{count} {pt?'certas':'correct'}</p>
   </>:<h1>{pt?'Jogo terminado':'Game over'}</h1>}
   <button className="arc gold" type="submit" disabled={!connected||busy||(setup&&(!s.canStart||(!s.debug&&!name.trim())))}>
    {intro||setup?<Play fill="currentColor"/>:<RotateCcw/>}
    {intro?(pt?'Continuar':'Continue'):setup?(pt?'Começar':'Start game'):(pt?'Jogar outra vez':'Play again')}
   </button>
   {done&&<button type="button" className="arc" onClick={quit}><Home/>{pt?'Início':'Home'}</button>}
  </form>
 </main>
}
