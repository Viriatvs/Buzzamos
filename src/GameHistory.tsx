import {useEffect,useState} from 'react'
import {ArrowLeft,RefreshCw} from 'lucide-react'
import {modeName,modes,type GameRecord,type Lang} from '../shared'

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
     <td>{dates.format(game.startedAt)}</td><td>{elapsed(game.duration)}</td><td>{game.players}</td><td>{location(game.origin)}</td>
    </tr>)}
   </tbody></table>
  </div>)}
  {data&&(data.page>0||data.more)&&<div className="libactions">
   <button disabled={busy||!data.page} onClick={()=>load(data.page-1)}>{t('Newer','Mais recentes')}</button>
   <span>{data.page+1}</span>
   <button disabled={busy||!data.more} onClick={()=>load(data.page+1)}>{t('Older','Mais antigas')}</button>
  </div>}
 </div></main>
}
