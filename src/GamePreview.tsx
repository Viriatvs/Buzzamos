import {CountdownPrize} from './CountdownPrize'
import {useEffect,useRef,useState} from 'react'
import {Check,CheckCircle2,Pause,Play,RotateCcw,X} from 'lucide-react'
import {gameTiming,answerPoints,defaultDeduction,defaultPoints,reelOrder,countdownPrize,picturePrize,modeName,optionIndex,optionInterval,pictureStep,revealText,reel,social,
 type Mode,type ModeConfig,type SampleQuestion} from '../shared'
import './gamePreview.css'

type Props={mode:Mode;config:ModeConfig;pt:boolean;close:()=>void}

export default function GamePreview({mode,config,pt,close}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const [sample,setSample]=useState<SampleQuestion>()
 const [error,setError]=useState(false)
 const lang=pt?'pt-PT':'en'
 useEffect(()=>{
  const el=dialog.current!
  el.showModal()
  const controller=new AbortController()
  async function load(){
   const response=await fetch('/api/game_config/sample/'+mode+'?lang='+lang,{
    headers:{'X-Game-Config':'1'},signal:controller.signal
   })
   if(!response.ok)throw Error()
   const question:SampleQuestion=await response.json()
   // Load every frame before starting the timer, including the later zoom steps.
   await Promise.all((question.frames??[]).map(src=>{
    const img=new Image()
    img.src=src
    return img.decode()
   }))
   if(!controller.signal.aborted)setSample(question)
  }
  void load().catch(()=>{if(!controller.signal.aborted)setError(true)})
  return ()=>{controller.abort();el.close()}
 },[mode,lang])

 return <dialog className="gamePreview" ref={dialog} aria-labelledby="sampleTitle" onCancel={close}>
  <header>
   <div><small>{pt?'PRÉ-VISUALIZAÇÃO':'PREVIEW'}</small><h2 id="sampleTitle">{modeName(mode,pt)}</h2></div>
   <button className="sampleClose" onClick={close} aria-label={pt?'Fechar pré-visualização':'Close preview'}><X/></button>
  </header>
  <p className="sampleInstructions">{config.explanation[lang]}</p>
  {error?<p role="alert">{pt?'Não foi possível carregar uma pergunta. Verifica a biblioteca e tenta novamente.':'Could not load a sample question. Check the library and try again.'}</p>:
   sample?<Sample {...{mode,config,pt,close,sample}}/>:<p role="status">{pt?'A carregar pergunta…':'Loading question…'}</p>}
 </dialog>
}

function Sample({mode,config,pt,close,sample:q}:Props&{sample:SampleQuestion}){
 const t=(en:string,port:string)=>pt?port:en
 const [start,setStart]=useState(()=>performance.now())
 const [elapsed,setElapsed]=useState(0)
 const [paused,setPaused]=useState(false)
 const [pick,setPick]=useState<{index:number;at:number}>()
 const {previewMs,seconds,intervalMs,revealMs}=config
 const points=config.points??defaultPoints(mode)
 const limit=seconds?seconds*1000:Infinity
 const gap=optionInterval(mode,limit,intervalMs)
 const answerEnd=pick?.at??previewMs+limit
 const phase=elapsed<previewMs?'preview':elapsed<answerEnd?'answer':elapsed<answerEnd+revealMs?'reveal':'done'
 const done=phase==='done',open=phase==='answer',reveal=phase==='reveal'
 const answerTime=Math.max(0,elapsed-previewMs)
 const buzz=reel(mode)
 const [order]=useState(()=>buzz?reelOrder(q,Math.floor(limit/gap),max=>Math.floor(Math.random()*max)):[])
 const tile=buzz?order[Math.min(order.length-1,Math.floor(answerTime/gap))]:optionIndex(answerTime,gap)
 const visual=mode==='visual'
 const step=reveal?(visual?q.correct:7):pictureStep(mode,answerTime,limit,tile)
 const frame=q.frames?.[q.frames.length===1?0:step]
 const rotation=reveal?0:q.rotation??0
 const shown=reveal?3:open?tile:-1
 const prize=mode==='countdown'?<CountdownPrize value={countdownPrize(answerTime,points)} maximum={points}/>:mode==='photoCountdown'?<strong>{picturePrize(answerTime,limit,points)} pts</strong>:null

 useEffect(()=>{
  if(paused||done)return
  const timer=setInterval(()=>setElapsed(performance.now()-start),25)
  return ()=>clearInterval(timer)
 },[start,paused,done])
 function pause(){
  if(paused)setStart(performance.now()-elapsed)
  else setElapsed(performance.now()-start)
  setPaused(!paused)
 }
 function replay(){
  setStart(performance.now())
  setElapsed(0)
  setPaused(false)
  setPick(undefined)
 }
 function answer(index:number){
  const at=performance.now()-start
  if(!open||paused||pick||at>=answerEnd||(mode!=='leap'&&index>tile))return
  setPick({index,at})
  setElapsed(at)
 }

 const format=(ms:number)=>Number.isFinite(ms)?(ms/1000).toLocaleString(pt?'pt-PT':'en')+' s':'∞'
 const stages=[
  {id:'preview',label:t('Question','Pergunta'),from:0,ms:previewMs},
  {id:'answer',label:t('Answer','Resposta'),from:previewMs,ms:limit},
  {id:'reveal',label:t('Read answer','Leitura'),from:answerEnd,ms:revealMs}
 ]
 function feedback(){
  if(reveal){
   if(social(mode))return pick?t('Vote recorded. The result depends on the other players.','Voto registado. O resultado depende dos outros jogadores.'):t('No vote recorded.','Sem voto registado.')
   const result=!pick?t('Time’s up!','Tempo esgotado!'):pick.index===q.correct?t('Correct!','Certo!'):t('Incorrect.','Resposta errada.')
   const reward=pick?.index===q.correct&&mode!=='final'?answerPoints(mode,points,pick.at-previewMs,limit,gap):undefined
   const penalty=mode==='final'?config.wrongAnswerSeconds??gameTiming.wrongAnswerSeconds:config.deduction??defaultDeduction(mode)
   const loss=pick&&pick.index!==q.correct&&mode!=='bomb'?penalty:0
   return <><strong>{result}{loss>0&&<> · −{loss}{mode==='final'?'s':' pts'}</>}{reward!==undefined&&<> · {mode==='steal'?t('Up to ','Até '):'+'}{reward} pts</>}</strong> {q.explanation}</>
  }
  if(paused)return t('Paused','Em pausa')
  if(!open)return t('Get ready…','Prepara-te…')
  if(buzz)return t('Buzz when the right option appears.','Prime o botão quando aparecer a opção certa.')
  if(mode==='bomb')return t('Choose an answer. The bomb fuse is off in preview.','Escolhe uma resposta. O rastilho está desligado na pré-visualização.')
  if(mode==='impostor')return t('Answer prompt A. Group voting is skipped in preview.','Responde à pergunta A. A pré-visualização não inclui a votação em grupo.')
  if(mode==='majority')return t('Vote for the most popular choice.','Vota na opção mais popular.')
  return <>{prize} {t('Choose an answer or let the timer run out.','Escolhe uma resposta ou espera que o tempo acabe.')}</>
 }
 return <div data-phase={phase}>
  <div className="sampleStages">
   {stages.map(({id,label,ms,from})=>{
    const active=phase===id
    const left=active?ms-(elapsed-from):ms
    const progress=active&&Number.isFinite(ms)?left/ms:1
    return <div key={id} aria-current={active?'step':undefined}>
     <span>{label}</span><b>{format(Math.min(ms,Math.ceil(left/100)*100))}</b><i style={{transform:'scaleX('+progress+')'}}/>
    </div>
   })}
  </div>
  {done?<div className="sampleDone" role="status">
   <CheckCircle2 size={46}/><h3>{t('Preview complete','Fim da pré-visualização')}</h3>
   <p>{t('Replay this question or return to adjust the timing.','Repete a pergunta ou volta para ajustar os tempos.')}</p>
  </div>:<>
   <div className={'samplePlay'+(frame?' withPicture':'')}>
    {frame&&<div className="samplePicture">
     {open||reveal?<img src={frame} className={rotation%180?'sideways':undefined} style={{rotate:rotation+'deg'}} alt={reveal?q.options[q.correct]:t('Picture clue','Pista visual')}/>:<span>?</span>}
     <small>Twemoji · Twitter &amp; contributors · CC BY 4.0</small>
    </div>}
    <div className="sampleBoard">
     <h3>{revealText(mode,q.text,shown)}</h3>
     {buzz&&!reveal?<div className="sampleBuzz">
      {open&&<button disabled={paused} className="choice c0" onClick={()=>answer(tile)}>
       <span>▲</span><b>{visual?t('Buzz','Responder'):q.options[tile]}</b>
      </button>}
     </div>:buzz?<strong className="sampleTarget">{q.options[q.correct]}</strong>:
      <div className={'sampleChoices'+(reveal&&!social(mode)?' solved':'')}>
       {q.options.map((option,i)=>{
        const correct=reveal&&q.correct===i,selected=pick?.index===i
        return mode!=='leap'&&i>shown?<div key={i} className="sampleSlot" aria-hidden/>:
         <button key={i} disabled={!open||paused} onClick={()=>answer(i)}
          className={'choice c'+i+(correct?' correct':'')+(selected?' selected':'')}>
          <span>{'ABCD'[i]}</span><b>{option}</b>
          {correct||selected&&social(mode)?<Check/>:selected?<X/>:null}
         </button>
       })}
      </div>}
    </div>
   </div>
   <p className="sampleFeedback" role="status">{feedback()}</p>
  </>}
  <footer>
   <button onClick={replay}><RotateCcw size={17}/>{t('Replay','Repetir')}</button>
   {!done&&<button onClick={pause}>{paused?<Play size={17}/>:<Pause size={17}/>}{paused?t('Resume','Continuar'):t('Pause','Pausa')}</button>}
   <button className="sampleBack" onClick={close}>{t('Back to settings','Voltar às definições')}</button>
  </footer>
 </div>
}
