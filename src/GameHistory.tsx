import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,RefreshCw,Trophy,Users} from 'lucide-react'
import {gameHistoryPageSize,modeName,modes,type GameRecord,type Lang} from '../shared'

function PlayerScores({game,lang}:{game:GameRecord;lang:Lang}){
 const [open,show]=useState(false)
 const id=useId()
 const button=useRef<HTMLButtonElement>(null)
 const panel=useRef<HTMLDivElement>(null)
 const soloName=game.players===1?game.scores?.[0]?.name:undefined
 const pt=lang==='pt-PT'
 useLayoutEffect(()=>{
  const anchor=button.current,box=panel.current
  if(!open||!anchor||!box)return
  const position=()=>{
   const r=anchor.getBoundingClientRect()
   const above=r.top>innerHeight-r.bottom
   box.style.maxHeight=Math.max(0,(above?r.top:innerHeight-r.bottom)-8)+'px'
   box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,r.right-box.offsetWidth))+'px'
   box.style.top=(above?r.top-box.offsetHeight:r.bottom)+'px'
  }
  position()
  const dismiss=(e:Event)=>{
   if(!(e.target instanceof Node)||(!box.contains(e.target)&&!anchor.contains(e.target)))show(false)
  }
  function escape(e:KeyboardEvent){if(e.key==='Escape')show(false)}
  window.addEventListener('keydown',escape)
  window.addEventListener('pointerdown',dismiss)
  window.addEventListener('scroll',dismiss,true)
  window.addEventListener('resize',position)
  return ()=>{
   window.removeEventListener('keydown',escape)
   window.removeEventListener('pointerdown',dismiss)
   window.removeEventListener('scroll',dismiss,true)
   window.removeEventListener('resize',position)
  }
 },[open])
 if(!game.scores?.length)return <>{game.players}</>
 return <div className="historyPlayers" onMouseLeave={()=>show(false)}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))show(false)}}>
  <button ref={button} aria-expanded={open} aria-controls={open?id:undefined}
   aria-label={(pt?'Jogadores':'Players')+' · '+game.players+' · '+game.code+(soloName?' · '+soloName:'')}
   onMouseEnter={()=>show(true)} onFocus={()=>show(true)} onClick={()=>show(true)}>
   <Users size={16}/>{game.players}{soloName&&' · '+soloName}
  </button>
  {open&&<div className="historyScores" ref={panel} id={id} role="region" aria-label={pt?'Pontuações':'Player scores'} tabIndex={0}>
   <strong>{game.code} · {pt?'Pontuações':'Player scores'}</strong>
   <ol>{game.scores.map(({name,score},i)=><li key={i}>
    {i===0?<Trophy size={17} aria-label={pt?'Melhor pontuação':'Top score'}/>:<span>{i+1}</span>}
    <span>{name}</span><b>{score.toLocaleString(lang)} pts</b>
   </li>)}</ol>
  </div>}
 </div>
}

function elapsed(ms:number){
 const seconds=Math.floor(ms/1000)
 return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}

export default function GameHistory({lang}:{lang:Lang}){
 const t=(en:string,pt:string)=>lang==='en'?en:pt
 const [data,setData]=useState<{games:GameRecord[];more:boolean;page:number}>()
 const [busy,setBusy]=useState(true)
 const [error,setError]=useState(false)
 const countries=new Intl.DisplayNames(lang,{type:'region'})
 const dates=new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'medium'})
 function location(origin:string|null){
  if(origin==='local')return t('Server device','Dispositivo do servidor')
  if(origin==='lan')return t('Local network','Rede local')
  return origin&&/^[A-Z]{2}$/.test(origin)?countries.of(origin):t('Unknown','Desconhecida')
 }
 async function load(page:number){
  setBusy(true)
  setError(false)
  try{
   const response=await fetch('/api/game-history?page='+page)
   if(!response.ok)throw Error()
   setData({...await response.json(),page})
  }catch{setError(true)}
  finally{setBusy(false)}
 }
 useEffect(()=>{void load(0)},[])
 return <main className="lib rotation"><div className="libwrap">
  <nav><a href="/admin"><ArrowLeft size={18}/>Admin</a><button disabled={busy} onClick={()=>load(0)}><RefreshCw size={16}/>{t('Refresh','Atualizar')}</button></nav>
  <header><div><small>{t('LAST 90 DAYS','ÚLTIMOS 90 DIAS')}</small><h1>{t('Game history','Histórico de partidas')}</h1></div></header>
  <p>{t('Completed games across all hosts. Duration includes pauses. Host country is approximate.','Partidas concluídas por todos os anfitriões. A duração inclui pausas. O país do anfitrião é aproximado.')}</p>
  {busy&&<p role="status">{t('Loading…','A carregar…')}</p>}
  {error&&<p role="alert">{t('Could not load history. Try refreshing.','Não foi possível carregar o histórico. Tenta atualizar.')}</p>}
  {data&&(data.games.length===0?<section>{t('No completed games yet.','Ainda não há partidas concluídas.')}</section>:<div className="rotationTable" key={data.page}>
   <table><thead><tr>
    <th>{t('Room and rounds','Sala e rondas')}</th><th>{t('Started','Início')} ({dates.resolvedOptions().timeZone})</th>
    <th>{t('Duration','Duração')}</th><th>{t('Players','Jogadores')}</th><th>{t('Host location','Localização do anfitrião')}</th>
   </tr></thead><tbody>
    {data.games.map((game,i)=><tr key={i}>
     <td><strong>{game.code}</strong><small>{game.modes.map(m=>m==='final'||Object.hasOwn(modes,m)?modeName(m,lang!=='en'):m).join(' · ')}</small></td>
     <td>{dates.format(game.startedAt)}</td><td>{elapsed(game.duration)}</td><td><PlayerScores game={game} lang={lang}/></td><td>{location(game.origin)}</td>
    </tr>)}
   </tbody></table>
  </div>)}
  {data&&(data.page>0||data.more)&&<div className="libactions">
   <button disabled={busy||!data.page} onClick={()=>load(data.page-1)}>{t('Newer','Mais recentes')}</button>
   <span>{t('Page','Página')} {data.page+1} · {data.page*gameHistoryPageSize+1}–{data.page*gameHistoryPageSize+data.games.length}</span>
   <button disabled={busy||!data.more} onClick={()=>load(data.page+1)}>{t('Older','Mais antigas')}</button>
  </div>}
 </div></main>
}
