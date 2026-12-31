import {CountdownPrize} from './CountdownPrize'
import {outcome} from './Commentator'
import {gameTiming,countdownPrize,picturePrize,debugCount,pictureMode,modes,modeName,reel} from '../shared'
import {useAnswerKeys} from './Solo'
import './modes.css'
import './pictures.css'
import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,X,Check,Clock3,Home,RotateCcw,Trophy,WifiOff} from 'lucide-react'
import type {Contestant,HostState} from '../shared'
import type {GameProps} from './Display'
import {Gabriel,Cabinet,PlayerIcon,teamColor} from './Art'
import {PresenterName} from './Presenters'
import {cue} from './sound'
import {BombPlayers,Explosion} from './Bomb'
function teamResults(s:HostState,pt:boolean){
 const teams=Array.from({length:s.settings.teams},(_,n)=>{
  const members=s.players.filter(p=>p.team===n+1)
  return {team:n+1,name:(pt?'Equipa ':'Team ')+(n+1),score:members[0]?.teamPoints??members.reduce((a,p)=>a+p.score,0),rank:members[0]?.rank??Infinity}
 }).filter(t=>t.rank!==Infinity)
 if(s.settings.teamPreset&&s.mode==='final'&&s.phase==='podium')return teams.sort((a,b)=>a.rank-b.rank)
 return teams.sort((a,b)=>b.score-a.score).map((t,i,ts)=>({...t,rank:ts.findIndex(v=>v.score===t.score)+1}))
}
function Teams({s,pt}:Pick<GameProps,'s'|'pt'>){
 if(!s.settings.teams)return null
 return <div className="teams">{teamResults(s,pt).map(t=><span key={t.name} style={{color:teamColor(t.team)}}>{t.name} <b>{t.score}</b></span>)}</div>
}
function instructions(s:HostState,pt:boolean){
 if(s.debug&&s.mode==='final'){
  const penalty=s.wrongAnswerSeconds??gameTiming.wrongAnswerSeconds
  return pt?`Acerta para parar o relógio. Penalização por erro: ${penalty} s. Ganha quem tiver mais tempo após duas perguntas.`:`A correct answer stops your clock. Wrong answer penalty: ${penalty} s. Most time left after two questions wins.`
 }
 if(s.debug&&s.mode==='bomb')return pt?'Uma pergunta para cada jogador. Acerta para passar a bomba antes de explodir!':'One question per player. Answer correctly to pass the bomb before it explodes!'
 if(s.debug&&s.mode==='friend'&&!s.gameExplanation)return pt?'Escolhe quem responde por ti. Se acertar, ambos ganham 500 pontos.':'Choose who answers for you. If they get it right, you both earn 500 points.'
 if(s.mode==='final'&&s.settings.teamPreset)return pt?'Os pontos da equipa dão tempo a todos. Em cada pergunta, só joga quem for sorteado. Acerta para parar o relógio da equipa. Ganha a última equipa com tempo!':'Team points buy shared time. One teammate is picked at random for each question. Answer correctly to stop your clock. The last team with time left wins!'
 if(s.gameExplanation)return s.gameExplanation[pt?'pt-PT':'en']
 if(s.mode==='final'&&s.players.length===1)return pt?'Cada 100 pontos valem 1 segundo. Acerta para parar o relógio. Cada erro custa 10 segundos. Joga até o tempo acabar!':'Every 100 points buys 1 second. Correct answers stop the clock. Each mistake costs 10 seconds. Keep going until time runs out!'
 return s.mode==='final'?(pt?'Cada 100 pontos valem 1 segundo. Acerta para parar o relógio. Se errares, perdes mais 10 segundos. Ganha quem resistir até ao fim!':'Every 100 points buys 1 second. Get it right to stop your clock. A wrong answer costs 10 extra seconds. Last player standing wins!'):
 modes[s.mode][pt?3:2]
}

export function gabrielLine(s:HostState,pt:boolean){
 switch(s.phase){
  case 'category':return categoryPrompt(s,pt)
  case 'intro':return modeName(s.mode,pt)+'. '+instructions(s,pt)
  case 'lobby':return pt?'Lê o código QR!':'Scan to join!'
  case 'bet':return pt?'Escolhe a tua aposta!':'Choose your stake!'
  case 'target':return (s.actor||'')+(s.mode==='friend'?(pt?' escolhe um amigo!':' pick a friend!'):(pt?' escolhe um rival!':' pick a rival!'))
  case 'vote':return pt?'Discutam e votem no impostor!':'Discuss and vote for the impostor!'
  case 'preview':case 'answer':return s.question?.text||''
  case 'reveal':return s.explosion?s.note||'':[s.note,s.question?.explanation].filter(Boolean).join('. ')
  case 'standings':return modeName(s.mode,pt)+(pt?' Classificação!':' Standings!')
  case 'podium':{
   if(s.settings.teamPreset){
    const teams=teamResults(s,pt)
    return teams[1]?.rank===1?(pt?'Empate!':'It’s a tie!'):teams[0].name+(pt?' venceu!':' wins!')
   }
   return s.solo?(pt?'Pontuação final!':'Here’s your score!'):(s.players.find(p=>p.rank===1)?.name||'')+(pt?' Vitória!':' wins!')
  }
 case 'exhausted':return pt?'Esgotaram-se as perguntas!':'Out of fresh questions!'
  default:return ''
 }
}
function categoryPrompt(s:HostState,pt:boolean){
 const chooser=s.players.find(p=>p.id===s.chooser)
 return chooser?chooser.name+(pt?', escolhe a categoria!':', pick a category!'):(pt?'Votem na categoria!':'Vote for a category!')
}
function Category({s,pt}:GameProps){
 const start=useMemo(()=>performance.now(),[s])
 const [,refresh]=useState(0)
 useEffect(()=>{
  const timer=setInterval(()=>refresh(n=>n+1),250)
  return ()=>clearInterval(timer)
 },[])
 return <main className="explain">
  <div className="explainer"><Gabriel pose="talk"/><label><PresenterName/></label></div>
  <div className="panel instructions categoryPanel">
   <div className="eye">{modeName(s.mode,pt)} {s.deadline&&' · '+Math.max(0,Math.ceil((s.deadline-s.serverNow-(performance.now()-start))/1000))+'s'}</div>
   <h1>{categoryPrompt(s,pt)}</h1>
   <div className="categoryList">{s.categoryOptions?.map((name,i)=><div key={i}>{name}</div>)}</div>
   <div className="confirm">{s.chooser?(pt?'Escolhe no telemóvel':'Choose on your phone'):
    (pt?'Votos':'Votes')+' · '+s.players.filter(p=>p.locked).length+'/'+s.players.length}</div>
  </div>
 </main>
}
function Intro({s,pt,send}:GameProps){
 const final=s.mode==='final'
 const text=instructions(s,pt)
 return <main className={'explain '+(s.players.length>8?'crowd':'')}>
  <div className="explainer"><Gabriel pose="talk" burglar={s.mode==='steal'}/><label><PresenterName/></label></div>
  <div className="panel instructions">
   <div className="eye">{final?(pt?'GRANDE FINAL':'GRAND FINAL'):(pt?'RONDA ':'ROUND ')+s.round+' / '+s.settings.rounds.length}</div>
   <h1>{modeName(s.mode,pt)}</h1>
   {s.categoryName&&<strong className="categoryResult">
    {s.categoryDraw==='tie'?(pt?'Empate · Sorteio · ':'Tie · Random pick · '):s.categoryDraw==='timeout'?(pt?'Tempo esgotado · Sorteio · ':'Time up · Random pick · '):''}
    {s.categoryName}
   </strong>}
   <p>{text}</p>
   {s.debug?<button className="arc gold debugNext" onClick={()=>send({type:'ok',phaseId:s.phaseId})}>{pt?'Continuar':'Continue'}<ArrowRight/></button>:
    <div className="confirm">{pt?'Carrega em OK no telemóvel':'Press OK on your phone'} · {s.players.filter(p=>p.ok&&!p.out).length}/{s.players.filter(p=>!p.out).length}</div>}
   <div className="checks">{s.players.map(p=><div key={p.id} className={p.ok?'done':''}><PlayerIcon player={p}/>{!p.connected?<WifiOff/>:p.ok?<Check/>:null}<small>{p.name}</small>{final&&<b>{p.out?(pt?'FIM':'OUT'):(p.bank/1000).toFixed(1)+'s'}</b>}</div>)}</div>
   {s.canSkip&&<button className="option" onClick={()=>send({type:'skip',phaseId:s.phaseId})}>{pt?'Continuar sem os jogadores desligados':'Continue without disconnected players'}</button>}
  </div>
 </main>
}
function Shields({left,pt}:{left:number;pt:boolean}){
 const previous=useRef(left)
 const [breaking,setBreaking]=useState(false)
 useEffect(()=>{
  const lost=left<previous.current
  previous.current=left
  setBreaking(lost)
  if(lost){
   const timer=setTimeout(()=>setBreaking(false),850)
   return ()=>clearTimeout(timer)
  }
 },[left])
 const label=pt?(left===1?'1 escudo':left+' escudos'):(left===1?'1 shield':left+' shields')
 return <div className="shields" role="img" aria-label={label} title={label}>
  {[0,1].map(i=><svg key={i} viewBox="0 0 20 22" aria-hidden="true" className={i<left?'full':'spent'}>
   <path fill="currentColor" d="M8 1h4v1h4v1h3v10h-2v3h-2v2h-2v2h-2v1H9v-1H7v-2H5v-2H3v-3H1V3h3V2h4Z"/>
   <path fill="#191337" d="M8 4h4v1h4v7h-2v3h-2v2H8v-2H6v-3H4V5h4Z"/>
   {i<left&&<path fill="#49dfff" d="M10 5v10H8v-2H6V7h2V5Z"/>}
   {i<left&&<path fill="#1880de" d="M10 5h2v2h2v6h-2v2h-2Z"/>}
   {breaking&&i===left&&<g className="shieldBreak">
    <g className="shieldLeft">
     <path fill="#ffe36a" d="M10 1H8v1H4v1H1v10h2v3h2v2h2v2h2v1h1v-8h2V9H8V6h2Z"/>
     <path fill="#49dfff" stroke="#191337" d="M8 5H4v7h2v3h2v2h2v-4h2V9H8Z"/>
    </g>
    <g className="shieldRight">
     <path fill="#ffe36a" d="M10 1h2v1h4v1h3v10h-2v3h-2v2h-2v2h-2v1h-1v-8h2V9H8V6h2Z"/>
     <path fill="#1880de" stroke="#191337" d="M10 4h2v1h4v7h-2v3h-2v2h-2v-4h2V9H8V6h2Z"/>
    </g>
    <path className="shieldSparks" fill="#fff49c" d="M-5 9h5v2h-5zM20 9h5v2h-5zM0 0h3v3H0zM17 0h3v3h-3zM9-5h2v5H9zM0 18h3v3H0zM17 18h3v3h-3z"/>
   </g>}
  </svg>)}
 </div>
}
function ScoreStrip({s,pt,elapsed}:{s:HostState;pt:boolean;elapsed:number}){
 const final=s.mode==='final'
 const penalty=s.wrongAnswerSeconds??gameTiming.wrongAnswerSeconds
 const players=final&&s.settings.teamPreset?teamResults(s,pt).map(t=>{
  const members=s.players.filter(p=>p.team===t.team)
  return members.find(p=>p.teamTurn)??members[0]
 }):s.players
 return <div className={'strip '+(players.length>8?'large':'')}>
  {!final&&<Teams s={s} pt={pt}/>}
  <div className="contestants">
  {players.map(p=>{
   const time=Math.max(0,p.bank-(p.running?elapsed*(s.bankSpeedPercent??125)/100:0))
   const reveal=s.phase==='reveal'
   const result=outcome(s,p),right=result==='hit'
   return <div key={p.id} className={'person '+(p.out?'out':right?'hit':p.locked&&!reveal?'locked':result==='miss'?'miss':'')}>
    <PlayerIcon player={p}/>
    <div><div className="playerName"><span style={{color:teamColor(p.team)}}>{p.team?(p.teamPoints!==undefined?(pt?'Equipa ':'Team '):'T')+p.team+' · ':''}{p.name}</span>
     {p.shields!==undefined&&<Shields left={p.shields} pt={pt}/>}</div>
    <b>{p.streak?'×'+Math.min(2,.75+p.streak*.25)+' ':''}{final?(p.out?(pt?'FIM':'OUT'):(time/1000).toFixed(1)+'s'):p.score.toLocaleString(s.settings.lang)}</b></div>
    {!p.connected?<WifiOff/>:right||p.locked&&!reveal?<Check/>:result==='miss'?<X/>:null}
    {reveal&&!!p.delta&&!final&&<strong className={p.delta<0?'loss':''}>{p.delta>0?'+':''}{p.delta}</strong>}
    {reveal&&final&&penalty>0&&!right&&p.choice!==null&&<strong className="loss">−{penalty}s</strong>}
    {p.locked&&final&&!p.running&&!p.out&&s.phase==='answer'&&<small>❄</small>}
    {final&&!p.out&&<i style={{width:Math.min(100,time/Math.max(1,(p.teamPoints??p.score)*1000/(s.pointsPerSecond??gameTiming.pointsPerSecond))*100)+'%'}}/>}
   </div>
  })}
  </div>
 </div>
}
function Playfield({s,pt,send}:GameProps){
 const start=useMemo(()=>performance.now(),[s])
 const [,refresh]=useState(0)
 const bet=s.phase==='bet',target=s.phase==='target',vote=s.phase==='vote'
 const open=s.phase==='answer'||bet||target||vote, reveal=s.phase==='reveal', final=s.mode==='final'
 const bomb=s.mode==='bomb'
 const elapsed=open&&!s.paused?Math.max(0,performance.now()-start):0
 const left=Math.max(0,(s.deadline||s.serverNow)-s.serverNow-elapsed)
 const duration=s.durationMs||1
 const spent=Math.max(0,duration-left)
 const prize=s.prize===undefined||s.paused?s.prize:s.mode==='countdown'?countdownPrize(spent,s.modePoints):picturePrize(spent,duration,s.modePoints)
 const timed=!bomb||open&&!!s.durationMs
 const seconds=Math.ceil(left/1000)
 useEffect(()=>{
  if(!open||s.paused||!timed)return
  const t=setInterval(()=>refresh(i=>i+1),80)
  return ()=>clearInterval(t)
 },[open,s.paused,timed])
 useEffect(()=>{if(open&&seconds>0&&seconds<=3)cue('tick')},[seconds,open])
 const q=s.question??{text:bet?(pt?'Escolhe a tua aposta':'Choose your stake'):s.actor+' · '+(s.mode==='friend'?(pt?'Escolhe um amigo':'Pick a friend'):(pt?'Escolhe um rival':'Choose a rival')),options:bet?(s.mode==='double'?(pt?['Seguro','Arriscar']:['Safe','Risk']):['0%','10%','25%','50%']):[],correct:undefined,explanation:''}
 const buzz=reel(s.mode)&&(open||reveal)
 const debug=s.debug
 const pending=useRef('')
 async function choose(value:number|string){
  if(!debug||s.paused||pending.current===s.phaseId)return
  if(typeof value==='number'&&!debug.mask?.includes(value))return
  const phaseId=s.phaseId
  pending.current=phaseId
  const reply=await send(typeof value==='number'?{type:'answer',choice:value,phaseId}:{type:'select',id:value,phaseId})
  if(!reply.ok&&pending.current===phaseId)pending.current=''
 }
 useAnswerKeys(!!debug?.mask?.length,choose)
 const Tile=debug&&(s.phase==='answer'||bet)?'button':'div'
 const controls=(i:number)=>Tile==='button'?{
  disabled:!debug?.mask?.includes(i),onClick:()=>choose(i),'aria-keyshortcuts':'ABCD'[i]+' '+(i+1)
 }:{}
 const targets=debug?.targets?.map(p=><button key={p.id} className="icon configure debugTarget" onClick={()=>choose(p.id)}><img alt="" src={p.avatar}/>{p.name}</button>)
 const status=debug?.letter?(pt?'A tua pergunta é ':'Your prompt is ')+debug.letter:
  debug&&target?'':debug&&vote?(pt?'Quem é o impostor?':'Who is the impostor?'):
  bomb?s.actor+(pt?', é a tua vez!':", it's your turn!"):vote?(pt?'Discutam e votem no impostor':'Discuss and vote for the impostor'):target?(pt?'Escolhe no telemóvel':'Choose on your phone'):bet?(pt?'Aposta com as cores':'Bet with the color buttons'):buzz?(pt?'Prime o vermelho para responder':'Tap RED to buzz'):prize!==undefined?<CountdownPrize value={prize} maximum={s.modePoints}/>:s.actor?'★ '+s.actor:''
 const highlight=(i:number)=>buzz&&reveal||q.correct===i||s.winners?.includes(i)
 const image=s.picture
 const snap=s.mode==='visual'
 if(pictureMode(s.mode))return <main className="board photoBoard">
  <div className="gameTitle">{modeName(s.mode,pt)} <span>{s.number} / {s.settings.rounds[s.round-1].count}</span></div>
  <section className="photoStage" key={s.round+'-'+s.number}>
    <div className="panel viewer">
     <div className="screenGlass">
      {image?<img className="pictureClue" key={snap?image.step:0} src={image.src} alt={image.alt} style={{rotate:(image.rotation??0)+'deg'}} />:<span className="unknown">?</span>}
      <i/><i/><i/><i/>
     </div>
     {!snap&&<div className="filmMeter">{Array.from({length:8},(_,i)=><span key={i} className={image&&image.step>=i?'lit':''}/>)}</div>}
    </div>
    <div className="photoSide">
     <div className="panel qbox">
      <div className={'rail '+(open&&seconds<=3?'danger':'')}><div style={{width:(open?left/duration*100:reveal?0:100)+'%'}}/></div>
      <h1 className="prompt">{q.text}</h1>
      <div className="digits">{open?seconds:reveal?<Check/>:'?'}</div>
     </div>
     {snap?<div className="snapCard panel">
       {reveal?<><strong>{image?.alt}</strong><b>{q.explanation}</b></>:<>
        <Tile className="punch" {...controls(0)} aria-label={debug?(pt?'Responder':'Buzz'):undefined}><span>▲</span></Tile>
        <b>{pt?'Prime o vermelho quando vires a imagem pedida.':'Tap red when you see the target.'}</b>
        <small>{pt?`Uma tentativa · −${s.modeDeduction??250} se errares`:`One try · −${s.modeDeduction??250} for a wrong buzz`}</small>
       </>}
     </div>:<div className={'answers '+(reveal?'solved':'')}>
       {q.options.map((o,i)=><Tile key={i} data-index={i} {...controls(i)} className={'choice c'+i+(!o?' hiddenTile':'')+(highlight(i)?' correct':'')}>
         <span>{'ABCD'[i]} <i>{'▲◆●■'[i]}</i></span><b>{o}</b>{highlight(i)&&<Check/>}
       </Tile>)}
       {!q.options.length&&<div className="before eye">{pt?'PREPARA-TE…':'GET READY…'}</div>}
     </div>}
     <div className="caption">{prize!==undefined&&<b>{prize} pts · </b>}{reveal&&!snap?q.explanation:open&&!snap?(s.players.filter(p=>p.locked).length+' / '+s.players.length+(pt?' responderam':' answered')):reveal?(pt?'Resposta certa':'Correct picture'):(pt?'Olha para o ecrã':'Watch the screen')}</div>
    </div>
    <small className="artCredit">Twemoji · Twitter &amp; contributors · CC BY 4.0</small>
  </section>
  <ScoreStrip {...{s,pt,elapsed}}/>
 </main>
 return <main className={'board '+(final?'timebank':bomb?'bombBoard':s.mode==='steal'?'stealBoard':'')} data-paused={s.paused}>
  <div className="gameTitle">{modeName(s.mode,pt)} <span>{bomb?'':pt?'P':'Q'} {s.number}{debug?' / '+debugCount:!final&&' / '+s.settings.rounds[s.round-1].count}</span></div>
  <section className="questionBody" key={s.round+'-'+s.number}>
   <div className="panel qbox">
    {timed&&<div className={'rail '+(seconds<=3?'danger':'')}><div style={{width:open?left/duration*100+'%':reveal?0:'100%'}}/></div>}
    <h1 className={'prompt '+(q.text.length>74?'long':'')}>{q.text}</h1>
    {timed&&<div className="digits">{open?<><Clock3/>{seconds}</>:reveal?<Check/>:'?'}</div>}
   </div>
   <div className={'answers '+(reveal?'solved':'')}>
    {q.options.map((o,i)=>buzz&&!o?null:<Tile key={i} data-index={i} {...controls(buzz?0:i)} className={'choice c'+(buzz?0:i)+(buzz?' reel':'')+(!o?' hiddenTile':'')+(highlight(i)?' correct':'')}>
      {buzz?<span>▲</span>:<span>{'ABCD'[i]} <i>{'▲◆●■'[i]}</i></span>}<b>{o}</b>{s.votes&&<span>{s.votes[i]}</span>}{highlight(i)&&<Check/>}
    </Tile>)}
    {target&&debug?<div className="before debugTargets">{targets?.length?targets:(pt?'O computador está a escolher…':'Computer is choosing…')}</div>:
     !q.options.length&&<div className="before eye">{target?(pt?'ESCOLHE UM AVATAR':'PICK AN AVATAR'):status||(pt?'PREPARA-TE…':'GET READY…')}</div>}
   </div>
   <div className="reason">{debug&&vote?<>{targets?.length?status:(pt?'Voto registado':'Vote locked')}{targets}</>:reveal?<>{s.note&&<b>{s.note} · </b>}{!buzz&&q.correct!==undefined&&q.correct>=0&&<span>{'ABCD'[q.correct]}</span>}{q.explanation}</>:open?<small>{status} {!buzz&&(!s.actor||vote)&&<>{s.players.filter(p=>p.locked&&!p.out).length} / {s.players.filter(p=>!p.out).length} {pt?'responderam':'answered'}</>}</small>:null}</div>
  </section>
  {bomb?<div className="bombStrip"><Teams s={s} pt={pt}/><BombPlayers s={s} pt={pt}/></div>:<ScoreStrip {...{s,pt,elapsed}}/>}
  {s.explosion&&<Explosion blast={s.explosion} pt={pt}/>}
 </main>
}
function Ranking({s,pt}:GameProps){
 const sorted=[...s.players].sort((a,b)=>a.rank-b.rank)
 return <main className="panel ranks">
  {sorted.length<=4&&<div className="leader"><Cabinet player={sorted[0]}/></div>}
  <div className="eye">{pt?'RONDA':'ROUND'} {s.round} · {modeName(s.mode,pt)}</div>
  <h1>{pt?'Classificação':'Standings'}</h1>
  {s.mode==='hit'&&<b>{s.note}</b>}<Teams s={s} pt={pt}/>
  <div className={'rankList '+(sorted.length>5?'double':'')} style={{gridTemplateRows:'repeat('+Math.ceil(sorted.length/(sorted.length>5?2:1))+', 1fr)'}}>
  {sorted.map((p,i)=><div key={p.id} style={{animationDelay:i*.055+'s'}}><b>#{p.rank}</b><PlayerIcon player={p}/><span>{p.name}{!!p.team&&' · T'+p.team}</span><b>{p.score.toLocaleString(s.settings.lang)}</b></div>)}
  </div>
 </main>
}
function Podium({s,pt,send,next}:GameProps&{next?:()=>void}){
 const [team,setTeam]=useState(!!s.settings.teamPreset)
 const people=[...s.players].sort((a,b)=>a.rank-b.rank)
 const winners=team?teamResults(s,pt):people
 return <main className="results">
   <div className="eye">{team?(pt?'PÓDIO DAS EQUIPAS':'TEAM PODIUM'):(pt?'RESULTADO FINAL':'FINAL RESULTS')}</div>
   <h1>{winners[1]?.rank===1?(pt?'Empate!':'It’s a tie!'):pt?'Vitória de '+winners[0].name+'!':winners[0].name+' wins!'}</h1>
   <div className="podiumRow">
    {winners.slice(0,3).map((p,i)=><div key={p.name} className={'place place'+i}>
     {i===0&&<Trophy/>}
     {team?<Cabinet team={p.team}/>:<PlayerIcon player={p as Contestant}/>}
     <strong style={{color:teamColor(p.team)}}>{p.name}</strong><span>{p.score.toLocaleString(s.settings.lang)} pts</span>
     <div>#{p.rank}</div>
    </div>)}
   </div>
   <div className="resultActions">
    {!!s.settings.teams&&<button className="arc" onClick={()=>setTeam(!team)}><Trophy/>{team?(pt?'Individual':'Individuals'):(pt?'Equipas':'Team podium')}</button>}
    {next?<button className="arc gold" onClick={next}>{pt?'Continuar':'Continue'}<ArrowRight/></button>:
     <button className="arc gold" onClick={()=>send({type:'replay',phaseId:s.phaseId})}><RotateCcw/>{pt?'Jogar outra vez':'Play again'}</button>}
   </div>
   <Gabriel pose="win"/>
 </main>
}
export function Show(props:GameProps&{home:()=>void;next?:()=>void}){
 const {s,pt,send,home}=props
 if(s.phase==='category')return <Category {...props}/>
 if(s.phase==='intro')return <Intro {...props}/>
 if(s.question||s.phase==="bet"||s.phase==="target")return <Playfield {...props}/>
 if(s.phase==='standings')return <Ranking {...props}/>
 if(s.phase==='podium')return <Podium {...props} s={s.results?{...s,players:s.results}:s}/>
 const exhausted=s.phase==='exhausted'
 return <main className="panel ranks"><h1>{exhausted?(pt?'Esgotaram-se as perguntas':'Out of fresh questions'):(pt?'Sala fechada':'Room closed')}</h1>
 {exhausted?<><p>{pt?'Jogo interrompido. Abre uma sala nova para repor as perguntas.':'Game interrupted. Create a new room for a fresh set of questions.'}</p><button className="arc" onClick={()=>send({type:'replay',phaseId:s.phaseId})}>Lobby</button></>:null}
 <button className="arc gold" onClick={home}><Home/>{pt?'Início':'Home'}</button></main>
}
