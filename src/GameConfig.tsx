import {useEffect,useState,type FormEvent} from 'react'
import {ArrowLeft,Clock3,Trophy,Gamepad2,Languages,Play,RotateCcw,Save} from 'lucide-react'
import GamePreview from './GamePreview'
import {bankExplanation,defaultDeduction,maxModePoints,pointsExplanation,minSlots,minSeconds,defaultGame,gameTiming,maxExplanation,modeName,modeGroups,optionInterval,reel,
 type GameConfig,type Lang,type Mode,type ModeConfig} from '../shared'
import './gameConfig.css'

const endpoint='/api/game_config'
const headers={'X-Game-Config':'1'}
const fields=(g:ModeConfig,m:Mode)=>({
 active:g.active!==false,deduction:String(g.deduction??defaultDeduction(m)),
 fuseMin:String(g.fuseMinSeconds??gameTiming.fuseMinSeconds),fuseMax:String(g.fuseMaxSeconds??gameTiming.fuseMaxSeconds),
 points:String(g.points??0),
 rate:String(g.pointsPerSecond??gameTiming.pointsPerSecond),penalty:String(g.wrongAnswerSeconds??gameTiming.wrongAnswerSeconds),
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
 const [draft,setDraft]=useState(()=>fields(defaultGame(mode),mode))
 const [loadingFailed,failLoad]=useState(false)
 const [busy,setBusy]=useState(false)
 const [preview,setPreview]=useState<ModeConfig>()
 const [status,setStatus]=useState<''|'saved'|'error'>('')
 const original=games?.[mode]??defaultGame(mode)
 const dirty=JSON.stringify(draft)!==JSON.stringify(fields(original,mode))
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
   setDraft(fields(data.point??defaultGame('point'),'point'))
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
 function setScoring(points:string,deduction:string){
  const explanation={...draft.explanation}
  for(const lang of ['en','pt-PT'] as const){
   if(explanation[lang]===pointsExplanation(mode,Number(draft.points),lang,Number(draft.deduction))){
    explanation[lang]=pointsExplanation(mode,Number(points),lang,Number(deduction))
   }
  }
  change({points,deduction,explanation})
 }
 function setBank(rate:string,penalty:string){
  const explanation={...draft.explanation}
  for(const lang of ['en','pt-PT'] as const){
   if(explanation[lang]===bankExplanation(Number(draft.rate),Number(draft.penalty),lang)){
    explanation[lang]=bankExplanation(Number(rate),Number(penalty),lang)
   }
  }
  change({rate,penalty,explanation})
 }
 function pointsHint(){
  switch(mode){
   case 'bomb':return t('Awarded for passing the bomb. Set to 0 for no reward.','Por passar a bomba. Usa 0 para jogar sem prémio.')
   case 'steal':return t('Maximum stolen by the first correct player, limited by the rival’s balance.','Máximo que o primeiro a acertar pode roubar, até ao saldo do rival.')
   case 'impostor':return t('For finding the impostor. An impostor who escapes earns double.','Por descobrir o impostor. Se escapar, o impostor ganha o dobro.')
   case 'majority':return t('For each player who picks a winning option.','Para cada jogador que escolher uma das opções mais votadas.')
   case 'friend':return t('Both players earn this amount if the friend answers correctly.','Ambos ganham este valor se o amigo acertar.')
   case 'photoPoint':return t('Only the first correct player earns these points.','Só o primeiro a acertar ganha estes pontos.')
   case 'countdown':return t('Starting prize. Drops by 10% of this value every second.','Prémio inicial. Desce 10% deste valor por segundo.')
   case 'photoCountdown':return t('Starting prize. Drops in five steps to 20%.','Prémio inicial. Desce em cinco etapas até 20%.')
   case 'stakes':case 'double':return t('Base reward before adding the winning stake.','Prémio base antes de somar a aposta ganha.')
   case 'streak':case 'photoStreak':return t('Maximum speed reward before the streak multiplier (up to ×2).','Máximo por rapidez antes do multiplicador de série (até ×2).')
   case 'speed':case 'snap':case 'visual':case 'leap':case 'pixel':case 'zoom':
    return t('Maximum for a correct answer. Slower answers earn as little as 20%.','Máximo por resposta certa. O valor desce até 20% conforme o tempo de resposta.')
   case 'final':return t('The final uses time instead of awarding points.','Na final, os pontos acumulados convertem-se em tempo. Os acertos param o relógio.')
   default:return t('For each correct answer.','Por cada resposta certa.')
  }
 }
 function choose(next:Mode){
  if(dirty&&!confirm(t('Discard unsaved changes for this game?','Descartar as alterações por guardar neste jogo?')))return
  setMode(next)
  change(fields(games?.[next]??defaultGame(next),next))
 }
 const leap=mode==='leap'
 const untimed=mode==='bomb'&&draft.seconds==='0'
 const maxGap=untimed?30:Number(draft.seconds)/minSlots(mode)
 const reversed=mode==='bomb'&&Number(draft.fuseMin)>Number(draft.fuseMax)
 const tooSlow=Number(draft.interval)>maxGap
 const blank=Object.values(draft.explanation).some(text=>!text.trim())
 const gap=optionInterval(mode,untimed?Infinity:ms(draft.seconds),ms(draft.interval))
 const times=[0,1,2,3].map(i=>(ms(draft.preview)+gap*i)/1000)
 const config:ModeConfig={
  ...(!draft.active?{active:false}:{}),
  ...(mode!=='final'&&Number(draft.deduction)!==defaultDeduction(mode)?{deduction:Number(draft.deduction)}:{}),
  ...(mode==='final'?{}:{points:Number(draft.points)}),
  ...(mode==='bomb'?{fuseMinSeconds:Number(draft.fuseMin),fuseMaxSeconds:Number(draft.fuseMax)}:{}),
  ...(mode==='final'?{bankSpeedPercent:Number(draft.speed),
   ...(Number(draft.rate)!==gameTiming.pointsPerSecond?{pointsPerSecond:Number(draft.rate)}:{}),
   ...(Number(draft.penalty)!==gameTiming.wrongAnswerSeconds?{wrongAnswerSeconds:Number(draft.penalty)}:{})}:{}),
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
   setDraft(fields(next[mode]??defaultGame(mode),mode))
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
     {group.items.map(m=><option key={m} value={m}>{modeName(m,pt)}{games[m]?.active===false?t(' (inactive)',' (inativo)'):''}</option>)}
    </optgroup>)}
   </select></label>}
  </header>
  {loadingFailed?<p role="alert">{t('Could not load settings. Reload to try again.','Não foi possível carregar as definições. Atualiza a página para tentar de novo.')}</p>:
   !games?<p role="status">{t('Loading…','A carregar…')}</p>:
   <form onSubmit={save}>
    <fieldset disabled={busy}>
     <section className="gamePoints">
      <label>{t('Mode status','Estado do modo')}
       <select value={draft.active?'active':'inactive'} onChange={e=>change({active:e.target.value==='active'})}>
        <option value="active">{t('Active','Ativo')}</option>
        <option value="inactive">{t('Inactive','Inativo')}</option>
       </select>
      </label>
      <p>{mode==='final'?t('When inactive, the highest score wins after the last round.','Se estiver inativo, ganha quem tiver mais pontos após a última ronda.'):t('Inactive modes are excluded from new games.','Os modos inativos ficam excluídos dos novos jogos.')}</p>
     </section>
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
       {mode==='final'&&timing('speed',t('Clock speed','Velocidade do relógio'),t('100% is real time.','100% é tempo real.'),25,400)}
       {timing('seconds',t('Time per question','Tempo por pergunta'),reel(mode)?t('At least 30 s. The correct choice appears at least three times.','Mínimo de 30 s. A opção certa aparece pelo menos três vezes.'):leap?t('All four buttons unlock together, 3–60 s.','As quatro cores ficam disponíveis ao mesmo tempo, 3–60 s.'):t('From the first option, 3–60 s.','Desde a primeira opção, 3–60 s.'),minSeconds(mode),60)}
       {timing('preview',leap?t('Reading time','Tempo de leitura'):t('Delay before options','Espera pelas opções'),leap?t('Partial question and full answers, 0–30 s.','Início da pergunta e respostas completas, 0–30 s.'):t('Question alone, 0–30 s.','Só a pergunta, 0–30 s.'),0,30)}
       {timing('interval',leap?t('Time between stages','Intervalo entre etapas'):t('Time between options','Intervalo entre opções'),reel(mode)?t('Use 0 for 0.9 s.','Usa 0 para 0,9 s.'):leap?
         t('Use 0 for four equal intervals.','Usa 0 para quatro intervalos iguais.'):t('Use 0 to show all at once.','Usa 0 para mostrar todas de uma vez.'),0,maxGap)}
       {timing('reveal',t('Answer reading time','Leitura da resposta'),t('After answers lock, 0.5–30 s.','Após a resposta, 0,5–30 s.'),0.5,30)}
      </div>
      {reversed&&<p role="alert">{t('Minimum fuse must not exceed maximum.','O mínimo não pode exceder o máximo.')}</p>}
      {tooSlow?<p role="alert">{t('Use at most','Usa no máximo')} {maxGap} s {leap?t('between stages.','entre etapas.'):t('between options.','entre opções.')}</p>:
       reel(mode)?<small>{t('Choices rotate randomly until time runs out.','As opções mudam aleatoriamente até o tempo acabar.')}</small>:<div className="gameSequence">
        <span>{leap?t('More of the question appears at','A pergunta avança aos'):t('Options appear at','As opções aparecem aos')}</span>
        {times.map((time,i)=><span key={i}><b>{leap?(i+2)*20+'%':'ABCD'[i]}</b>{time.toLocaleString(pt?'pt-PT':'en')} s</span>)}
       </div>}
     </section>
     <section>
      <h2><Trophy/>{t('Scoring','Pontuação')}</h2>
      <div className="gamePoints">
       {mode!=='final'&&<label>{t('Points','Pontos')}
        <input type="number" min={0} max={maxModePoints} step={1} required value={draft.points}
         aria-describedby="pointsHint" onChange={event=>setScoring(event.target.value,draft.deduction)}/>
       </label>}
       <p id="pointsHint">{mode!=='final'&&<strong>{t('Base reward. ','Prémio base. ')}</strong>}{pointsHint()}</p>
      </div>
      {mode==='final'&&<>
       <div className="gamePoints">
        <label>{t('Points per second','Pontos por segundo')}
         <input type="number" min={1} max={maxModePoints} required value={draft.rate} onChange={e=>setBank(e.target.value,draft.penalty)}/>
        </label>
        <p>{t('Points needed for one second of starting time.','Pontos necessários para um segundo de tempo inicial.')}</p>
       </div>
       <div className="gamePoints">
        <label>{t('Seconds deducted','Segundos a descontar')}
         <input type="number" min={0} max={600} required value={draft.penalty} onChange={e=>setBank(draft.rate,e.target.value)}/>
        </label>
        <p>{t('Extra seconds lost per wrong answer. Use 0 for no penalty.','Segundos extra perdidos por resposta errada. Usa 0 para não penalizar.')}</p>
       </div>
      </>}
      {mode!=='final'&&<div className="gamePoints">
       <label>{t('Points deducted','Pontos a descontar')}
        <input type="number" min={0} max={maxModePoints} step={1} required value={draft.deduction}
         aria-describedby="deductionHint" onChange={event=>setScoring(draft.points,event.target.value)}/>
       </label>
       <p id="deductionHint">{mode==='bomb'?t('When the bomb explodes.','Quando a bomba explode.'):
        mode==='impostor'?t('For a wrong vote or getting caught as the impostor.','Por um voto errado ou por ser apanhado como impostor.'):
        mode==='majority'?t('For an incorrect vote.','Por um voto errado.'):
        mode==='double'||mode==='stakes'?t('For a wrong answer, in addition to the lost stake.','Por uma resposta errada, além da aposta perdida.'):
        t('For a wrong answer.','Por uma resposta errada.')} {t('Use 0 for no deduction. Scores cannot go below zero.','Usa 0 para não descontar. A pontuação mínima é zero.')}</p>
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
      <button type="button" onClick={()=>change(fields(defaultGame(mode),mode))}><RotateCcw size={17}/>{t('Restore defaults','Repor predefinições')}</button>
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
