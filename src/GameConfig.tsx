import {useEffect,useState,type FormEvent} from 'react'
import {ArrowLeft,Clock3,Gamepad2,Languages,Play,RotateCcw,Save} from 'lucide-react'
import GamePreview from './GamePreview'
import {defaultGame,gameTiming,maxExplanation,modeName,modeGroups,optionInterval,reel,
 type GameConfig,type Lang,type Mode,type ModeConfig} from '../shared'
import './gameConfig.css'

const endpoint='/api/game_config'
const headers={'X-Game-Config':'1'}
const fields=(g:ModeConfig)=>({
 fuseMin:String(g.fuseMinSeconds??gameTiming.fuseMinSeconds),fuseMax:String(g.fuseMaxSeconds??gameTiming.fuseMaxSeconds),
 speed:String(g.bankSpeedPercent??gameTiming.bankSpeedPercent),
 seconds:String(g.seconds),preview:String(g.previewMs/1000),interval:String(g.intervalMs/1000),
 reveal:String(g.revealMs/1000),explanation:g.explanation
})
const ms=(seconds:string)=>Math.round(Number(seconds)*1000)

export default function GameConfigPage({initial}:{initial:Lang}){
 const [pt,setPt]=useState(initial==='pt-PT')
 const t=(en:string,port:string)=>pt?port:en
 const [games,setGames]=useState<GameConfig>()
 const [mode,setMode]=useState<Mode>('point')
 const [draft,setDraft]=useState(()=>fields(defaultGame(mode)))
 const [loadingFailed,failLoad]=useState(false)
 const [busy,setBusy]=useState(false)
 const [preview,setPreview]=useState<ModeConfig>()
 const [status,setStatus]=useState<''|'saved'|'error'>('')
 const original=games?.[mode]??defaultGame(mode)
 const dirty=JSON.stringify(draft)!==JSON.stringify(fields(original))
 const groups:{title:string;items:Mode[]}[]=[
  ...modeGroups(pt),
  {title:t('Grand final','Grande final'),items:['final']}
 ]

 useEffect(()=>{
  async function load(){
   const response=await fetch(endpoint,{headers})
   if(!response.ok)throw Error()
   const data:GameConfig=await response.json()
   setGames(data)
   setDraft(fields(data.point??defaultGame('point')))
  }
  void load().catch(()=>failLoad(true))
 },[])
 useEffect(()=>{
  if(!dirty)return
  const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
  window.addEventListener('beforeunload',warn)
  return ()=>window.removeEventListener('beforeunload',warn)
 },[dirty])

 function change(patch:Partial<typeof draft>){
  setDraft({...draft,...patch})
  setStatus('')
 }
 function choose(next:Mode){
  if(dirty&&!confirm(t('Discard unsaved changes for this game?','Descartar as alterações por guardar neste jogo?')))return
  setMode(next)
  change(fields(games?.[next]??defaultGame(next)))
 }
 const untimed=mode==='bomb'&&draft.seconds==='0'
 const maxGap=untimed?30:Number(draft.seconds)/4
 const reversed=mode==='bomb'&&Number(draft.fuseMin)>Number(draft.fuseMax)
 const tooSlow=Number(draft.interval)>maxGap
 const blank=Object.values(draft.explanation).some(text=>!text.trim())
 const gap=optionInterval(mode,untimed?Infinity:ms(draft.seconds),ms(draft.interval))
 const times=[0,1,2,3].map(i=>(ms(draft.preview)+gap*i)/1000)
 const config:ModeConfig={
  ...(mode==='bomb'?{fuseMinSeconds:Number(draft.fuseMin),fuseMaxSeconds:Number(draft.fuseMax)}:{}),
  ...(mode==='final'?{bankSpeedPercent:Number(draft.speed)}:{}),
  seconds:Number(draft.seconds),previewMs:ms(draft.preview),
  intervalMs:ms(draft.interval),revealMs:ms(draft.reveal),explanation:draft.explanation}
 async function save(e:FormEvent){
  e.preventDefault()
  if(busy||tooSlow||reversed||blank)return
  setBusy(true)
  setStatus('')
  try{
   const response=await fetch(endpoint+'/'+mode,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(config)})
   if(!response.ok)throw Error()
   const next:GameConfig=await response.json()
   setGames(next)
   setDraft(fields(next[mode]??defaultGame(mode)))
   setStatus('saved')
  }catch{setStatus('error')}
  finally{setBusy(false)}
 }
 function timing(key:'fuseMin'|'fuseMax'|'speed'|'seconds'|'preview'|'interval'|'reveal',title:string,info:string,min:number,max:number){
  return <div>
   <label>{title}
    <span className="gameTime"><input type="number" min={min} max={max} step={['interval','preview','reveal'].includes(key)?0.05:1} required
     placeholder={key==='seconds'&&untimed?'—':undefined}
     disabled={key==='seconds'&&untimed} value={key==='seconds'&&untimed?'':draft[key]}
     onChange={event=>change({[key]:event.target.value})}/><span aria-hidden>{key==='speed'?'%':'s'}</span></span>
   </label>
   <small>{info}</small>
  </div>
 }

 return <><main className="lib gameConfig"><div className="libwrap">
  <nav><a href="/admin"><ArrowLeft size={18}/>Admin</a>
   <button onClick={()=>{
    const lang=pt?'en':'pt-PT'
    document.documentElement.lang=lang
    localStorage.setItem('lang',lang)
    setPt(!pt)
   }}>{pt?'EN':'PT'}</button>
  </nav>
  <header>
   <div><small><Gamepad2 size={20}/>{t('GAME MODES','MODOS DE JOGO')}</small>
    <h1>{t('Game config','Configurar jogos')}</h1>
    <p>{t('Changes apply to new rooms and solo games.','As alterações aplicam-se a novas salas e jogos a solo.')}</p>
   </div>
   {games&&<label>{t('Game','Jogo')}<select value={mode} disabled={busy} onChange={e=>choose(e.target.value as Mode)}>
    {groups.map(group=><optgroup key={group.title} label={group.title}>
     {group.items.map(m=><option key={m} value={m}>{modeName(m,pt)}</option>)}
    </optgroup>)}
   </select></label>}
  </header>
  {loadingFailed?<p role="alert">{t('Could not load settings. Reload to try again.','Não foi possível carregar as definições. Atualiza a página para tentar de novo.')}</p>:
   !games?<p role="status">{t('Loading…','A carregar…')}</p>:
   <form onSubmit={save}>
    <fieldset disabled={busy}>
     <section>
      <div className="timingHeading">
       <h2><Clock3/>{t('Question timing','Tempos da pergunta')}</h2>
       <button className="tryGame" type="button" disabled={tooSlow||reversed||blank} aria-haspopup="dialog"
        onClick={e=>{if(e.currentTarget.form?.reportValidity())setPreview(config)}}>
        <Play size={16} fill="currentColor"/>{t('Preview','Pré-visualizar')}
       </button>
      </div>
      {mode==='bomb'&&<label className="librow"><input type="checkbox" checked={untimed} onChange={e=>change({seconds:e.target.checked?'0':String(original.seconds||gameTiming.seconds)})}/>
       {t('No question limit. The hidden fuse always runs.','Sem limite por pergunta. O rastilho continua sempre a arder.')}</label>}
      <div className="gameTimes">
       {mode==='bomb'&&<>
        {timing('fuseMin',t('Minimum fuse','Rastilho mínimo'),t('Earliest explosion, 1–600 s.','Explosão mais cedo, 1–600 s.'),1,600)}
        {timing('fuseMax',t('Maximum fuse','Rastilho máximo'),t('Random time per cycle, up to 600 s.','Tempo aleatório por ciclo, até 600 s.'),1,600)}
       </>}
       {mode==='final'&&timing('speed',t('Clock speed','Velocidade do relógio'),t('100% is real time. Each mistake costs 10 s.','100% é tempo real. Cada erro custa 10 s.'),25,400)}
       {timing('seconds',t('Time per question','Tempo por pergunta'),t('From the first option, 3–60 s.','Desde a primeira opção, 3–60 s.'),3,60)}
       {timing('preview',t('Delay before options','Espera pelas opções'),t('Question alone, 0–30 s.','Só a pergunta, 0–30 s.'),0,30)}
       {timing('interval',t('Time between options','Intervalo entre opções'),reel(mode)?t('Use 0 for 0.9 s.','Usa 0 para 0,9 s.'):mode==='leap'?
         t('Use 0 for four equal intervals.','Usa 0 para quatro intervalos iguais.'):t('Use 0 to show all at once.','Usa 0 para mostrar todas de uma vez.'),0,maxGap)}
       {timing('reveal',t('Answer reading time','Leitura da resposta'),t('After answers lock, 0.5–30 s.','Após a resposta, 0,5–30 s.'),0.5,30)}
      </div>
      {reversed&&<p role="alert">{t('Minimum fuse must not exceed maximum.','O mínimo não pode exceder o máximo.')}</p>}
      {tooSlow?<p role="alert">{t('Use at most','Usa no máximo')} {maxGap} s {t('between options.','entre opções.')}</p>:
       reel(mode)?<small>{t('Choices rotate randomly until time runs out.','As opções mudam aleatoriamente até o tempo acabar.')}</small>:<div className="gameSequence">
        <span>{t('Options appear at','As opções aparecem aos')}</span>
        {times.map((time,i)=><span key={i}><b>{'ABCD'[i]}</b>{time.toLocaleString(pt?'pt-PT':'en')} s</span>)}
       </div>}
     </section>
     <section>
      <h2><Languages/>{t('Game explanation','Explicação do jogo')}</h2>
      <div className="gameTexts">
       {(['en','pt-PT'] as const).map(lang=><label key={lang}>
        <span>{lang==='en'?'English':'Português (Portugal)'}<small aria-hidden>{draft.explanation[lang].length}/{maxExplanation}</small></span>
        <textarea required maxLength={maxExplanation} rows={4} lang={lang} value={draft.explanation[lang]}
         onChange={e=>change({explanation:{...draft.explanation,[lang]:e.target.value}})}/>
       </label>)}
      </div>
      {blank&&<p role="alert">{t('Enter an explanation in both languages.','Introduz uma explicação nos dois idiomas.')}</p>}
     </section>
     <div className="gameActions">
      <button type="button" onClick={()=>change(fields(defaultGame(mode)))}><RotateCcw size={17}/>{t('Restore defaults','Repor predefinições')}</button>
      {status==='error'?<span role="alert">{t('Could not save. Try again.','Não foi possível guardar. Tenta de novo.')}</span>:
       <span role="status">{status==='saved'?t('Saved','Guardado')+' · '+modeName(mode,pt):dirty?t('Unsaved changes','Alterações por guardar'):''}</span>}
      <button className="libgold" disabled={!dirty||tooSlow||reversed||blank}><Save size={19}/>{busy?t('Saving…','A guardar…'):t('Save changes','Guardar alterações')}</button>
     </div>
    </fieldset>
   </form>}
 </div></main>
 {preview&&<GamePreview mode={mode} config={preview} pt={pt} close={()=>setPreview(undefined)}/>}
 </>
}
