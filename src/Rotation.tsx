import {useEffect,useState} from 'react'
import {ArrowLeft,RefreshCw} from 'lucide-react'
import type {Lang} from '../shared'

type Row={id:string;label:string;total:number;latest:number;hits:number;misses:number}
type Stats={games:number;cooldown:number;rows:Row[]}

export default function Rotation({lang}:{lang:Lang}){
 const t=(en:string,pt:string)=>lang==='en'?en:pt
 const [data,setData]=useState<Stats>()
 const [value,setValue]=useState('')
 const [query,setQuery]=useState('')
 const [unused,setUnused]=useState(false)
 const [sort,setSort]=useState('total')
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [limit,setLimit]=useState(50)
 const percent=new Intl.NumberFormat(lang,{style:'percent',maximumFractionDigits:2})
 const pct=(n:number,d:number)=>d?percent.format(n/d):'—'
 async function load(method='GET'){
  if(method==='DELETE'&&!confirm(t('Clear statistics and rotation history for every host? Match results will be kept.','Apagar as estatísticas e o histórico de rotação de todos os anfitriões? Os resultados das partidas serão mantidos.')))return
  setBusy(true)
  setMessage('')
  const url='/api/rotation?lang='+lang
  const headers={'X-Rotation':'1','Content-Type':'application/json'}
  try{
   if(method!=='GET'){
    const response=await fetch(url,{headers,method,body:method==='PUT'?JSON.stringify({cooldown:Number(value)}):undefined})
    if(response.status===409){setMessage(t('Finish active games first.','Termina primeiro as partidas em curso.'));return}
    if(!response.ok)throw Error()
   }
   const response=await fetch(url,{headers})
   if(!response.ok)throw Error()
   const stats:Stats=await response.json()
   setData(stats)
   setValue(String(stats.cooldown))
   if(method!=='GET')setMessage(method==='PUT'?t('Saved for new matches.','Guardado para as próximas partidas.'):t('Statistics reset.','Estatísticas reiniciadas.'))
  }catch{setMessage(t('Could not update statistics. Try again.','Não foi possível atualizar as estatísticas. Tenta novamente.'))}
  finally{setBusy(false)}
 }
 useEffect(()=>{void load()},[])
 const search=query.trim().toLocaleLowerCase(lang)
 const rows=(data?.rows??[]).filter(r=>(!unused||!r.total)&&(r.label+' '+r.id).toLocaleLowerCase(lang).includes(search))
 rows.sort((a,b)=>(sort==='latest'?b.latest-a.latest:sort==='least'?a.total-b.total:b.total-a.total)||a.label.localeCompare(b.label,lang))
 return <main className="lib rotation"><div className="libwrap">
  <nav><a href="/admin"><ArrowLeft size={18}/>Admin</a><button disabled={busy} onClick={()=>load()}><RefreshCw size={16}/>{t('Refresh','Atualizar')}</button></nav>
  <header><div><small>{t('ALL HOSTS','TODOS OS ANFITRIÕES')}</small><h1>{t('Question rotation','Rotação de perguntas')}</h1></div></header>
  <div role="status">{message}</div>
  {data&&<>
   <section>
    <form className="libactions" onSubmit={e=>{e.preventDefault();void load('PUT')}}>
     <label>{t('Avoid questions from the last','Evitar perguntas das últimas')} <input type="number" required min="0" max="100" value={value} onChange={e=>setValue(e.target.value)}/> {t('matches','partidas')}</label>
     <button className="libgold" disabled={busy||Number(value)===data.cooldown}>{t('Save','Guardar')}</button>
     <button type="button" className="libdelete" disabled={busy||!data.games} onClick={()=>load('DELETE')}>{t('Reset statistics','Reiniciar estatísticas')}</button>
    </form>
    <p>{t('Each host gets unseen questions first. Recent questions can return if there are too few alternatives. Set 0 to use frequency and last appearance only.','Cada anfitrião recebe primeiro perguntas inéditas. As recentes podem voltar se faltarem alternativas. Usa 0 para considerar apenas a frequência e a última utilização.')}</p>
   </section>
   <h2>{data.games} {t('matches','partidas')} · {data.rows.filter(r=>!r.total).length} {t('unseen questions','perguntas inéditas')}</h2>
   <p>{t('Frequency is the share of matches that showed the question. Accuracy includes submitted answers only, excluding polls.','A frequência indica a percentagem de partidas em que a pergunta apareceu. Os acertos e erros consideram apenas respostas dadas e excluem votações.')}</p>
   <div className="libfilters">
    <input type="search" aria-label={t('Search','Pesquisar')} placeholder={t('Question or ID','Pergunta ou ID')} value={query} onChange={e=>setQuery(e.target.value)}/>
    <select aria-label={t('Order','Ordenar')} value={sort} onChange={e=>setSort(e.target.value)}>
     <option value="total">{t('Most used','Mais utilizadas')}</option><option value="least">{t('Least used','Menos utilizadas')}</option><option value="latest">{t('Most recent','Mais recentes')}</option>
    </select>
    <label><input type="checkbox" checked={unused} onChange={e=>setUnused(e.target.checked)}/>{t('Never shown','Nunca apresentadas')}</label>
    <b>{rows.length} / {data.rows.length}</b>
   </div>
   <div className="rotationTable"><table><thead><tr>
    {[t('Question','Pergunta'),t('Times shown','Vezes'),t('Frequency','Frequência'),t('Last shown','Última utilização'),t('Correct','Certas'),t('Wrong','Erradas')].map(h=><th key={h}>{h}</th>)}
   </tr></thead><tbody>
    {rows.slice(0,limit).map(r=><tr key={r.id}>
     <td>{r.label}<small>{r.id}</small></td><td>{r.total}</td><td>{pct(r.total,data.games)}</td>
     <td>{r.latest?new Date(r.latest).toLocaleString(lang,{dateStyle:'short',timeStyle:'short'}):t('Never','Nunca')}</td>
     <td>{pct(r.hits,r.hits+r.misses)}</td><td>{pct(r.misses,r.hits+r.misses)}</td>
    </tr>)}
   </tbody></table></div>
   {rows.length>limit&&<button onClick={()=>setLimit(limit+50)}>{t('Show more','Mostrar mais')}</button>}
  </>}
 </div></main>
}
