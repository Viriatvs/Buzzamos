import {CoffeeFooter,Support,supportLine} from './Support'
import {reactionPicker} from './reactions'
import {Commentator,reaction} from './Commentator'
import {BookOpen,Mic} from 'lucide-react'
import {situation} from './voicePack'
import {useCatalog,languages} from './voiceCatalog'
import {VoiceSelector} from './VoiceSelector'
import {Presenter,PresenterPicker,usePresenters} from './Presenters'
import './commentator.css'
import { createContext,useContext,useState,useRef,useEffect,type ReactNode } from 'react'
import { WifiOff,UserMinus,Check,ChevronDown,Globe2,History,Maximize,Minimize,Pause,Play,Settings2,Smartphone,Volume2,VolumeX,X,Monitor,LogOut,RotateCcw } from 'lucide-react'
import type {Lang,HostState,Send,HistoryItem} from '../shared'
import {Title,Scene,Gabriel,Cabinet} from './Art'
import {cue,music,level,silence,speak} from './sound'
import {Lobby,Setup,ModePicker} from './Lobby'
import {Show,gabrielLine} from './Show'

type Props={host:HostState|null;lang:Lang;setLang:(lang:Lang)=>void;send:Send;connected:boolean;home:()=>void}
export type GameProps={s:HostState;pt:boolean;send:Send}
type Modal='history'|'audio'|'setup'|'presets'|'language'|'leave'|'voices'|null
const OfflineControl=createContext<ReactNode>(null)
function Dialog({close,title,children,wide=false}:{close?:()=>void;title:string;children:ReactNode;wide?:boolean}){
 const offline=useContext(OfflineControl)
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
 return <dialog ref={ref} className={'panel dialog '+(wide?'wide':'')} onCancel={e=>{e.preventDefault();close?.()}} onClick={e=>{if(e.target===ref.current)close?.()}}>
   <div><div className="dialogHead flex items-center justify-between"><h2>{title}</h2>
   {close&&<button className="icon" aria-label="Close" onClick={close}><X/></button>}</div>
   {offline}
   {children}</div>
 </dialog>
}
function Home({pt,create,busy,people}:{pt:boolean;create:()=>void;busy:boolean;people:ReturnType<typeof usePresenters>}){
 return <main className="home">
  <div className="marquee">
    <Title/>
    <div className="tag"><span>★</span>{pt?'O QUIZ DA FESTA':'THE PARTY QUIZ SHOW'}<span>★</span></div>
  </div>
  <div className="homeActions">
   <button className="arc gold" onClick={create} disabled={busy}><Play fill="currentColor"/>{pt?'Criar sala':'Create room'}</button>
   <button className="arc" onClick={()=>location.assign('/join')}><Smartphone/>{pt?'Entrar na sala':'Join room'}</button>
   <a className="guideLink" href="/modes"><BookOpen aria-hidden/>{pt?'Modos de jogo':'Game modes'}</a>
  </div>
  <div className="sidekick"><Cabinet/></div><div className="frontman"><Gabriel pose="present"/><PresenterPicker pt={pt} {...people}/></div>
 </main>
}
export default function Display({host:s,lang,setLang,send,connected,home}:Props){
 const pt=lang==='pt-PT', [modal,setModal]=useState<Modal>(null), [error,setError]=useState(''), [busy,setBusy]=useState(false)
 const [items,setItems]=useState<HistoryItem[]>([])
 const [volume,setVolume]=useState(level())
 const [full,setFull]=useState(!!document.fullscreenElement)
 const [pickReaction]=useState(reactionPicker)
 const [voice,setVoice]=useState(()=>localStorage.getItem('gabrielVoice')!=='off')
 const people=usePresenters()
 const person=people.current
 const speechLang=person?.lang??lang
 const catalog=useCatalog()
 const pack=person?catalog.packs.find(p=>p.complete&&p.lang===person.lang&&p.name===person.pack)?.name||'':catalog.selection[lang]
 const welcome=()=>speak(speechLang,'welcome',pt?'Olá! Vamos jogar?':'Hey there! Ready to play?',3,0,pack)
 useEffect(()=>{
  if(s||!voice||!volume||!pack)return
  const greet=()=>{cleanup();welcome()}
  function cleanup(){
   window.removeEventListener('pointerdown',greet)
   window.removeEventListener('keydown',greet)
  }
  window.addEventListener('pointerdown',greet)
  window.addEventListener('keydown',greet)
  return cleanup
 },[s,voice,!!volume,pack,lang,speechLang])
 const [support,setSupport]=useState<{id:string;visible:boolean}>()
 const podium=s?.phase==='podium'?s.phaseId:undefined
 const visited=!!podium&&support?.id===podium
 const asking=visited&&support?.visible
 const [managing,manage]=useState(false)
 useEffect(()=>{
  if(!podium||visited||modal||managing||!connected)return
  const timer=setTimeout(()=>setSupport({id:podium,visible:true}),6000)
  return ()=>clearTimeout(timer)
 },[podium,visited,modal,managing,connected])
 const lastSpeech=useRef<HostState['phase']|undefined>(undefined)
 useEffect(()=>()=>silence(),[])
 useEffect(()=>{
  if(!s||s.paused||!connected||!voice||!volume){
   silence()
   lastSpeech.current=undefined
   return
  }
  if(asking){speak(speechLang,'support',supportLine(pt),5,.4,pack);return}
  if(visited){silence();return}
  const previousPhase=lastSpeech.current
  lastSpeech.current=s.phase
  // The prompt stays on the TV as the choices appear. Keep the same utterance
  // running across this boundary, ignoring controller and picture updates.
  if(s.phase==='answer'&&previousPhase==='preview')return
  const duration=s.phase==='intro'?6:s.phase==='reveal'?2.8:s.phase==='preview'?3.4:2.2
  const delay=s.phase==='intro'?.48:s.phase==='podium'?.85:s.phase==='reveal'?.65:.08
  speak(speechLang,situation(s,reaction(s)),gabrielLine(s,pt),duration,delay,pack)
 },[s?.phaseId,s?.paused,connected,voice,!!volume,asking,visited,lang])
 const [motion,setMotion]=useState(()=>localStorage.getItem('motion')==='low'||matchMedia('(prefers-reduced-motion: reduce)').matches)
 const previous=useRef<HostState|null>(null)
 const creating=useRef(false)
 const current=s?.phase
 const onAir=s&&['preview','answer','reveal','target','vote','bet'].includes(s.phase)
 const active=s&&!['lobby','podium','ended','exhausted'].includes(s.phase)
 const close=()=>setModal(null)
 const act:Send=async cmd=>{
  const result=await send(cmd)
  if(!result.ok) setError(result.error||'Error')
  return result
 }
 async function create(){
   if(busy)return
   setBusy(true);cue('create')
   creating.current=true
   const result=await act({type:'create',lang,hostToken:localStorage.getItem('hostToken')||undefined})
   if(!result.ok)creating.current=false
   setBusy(false)
 }
 async function showHistory(){
  const token=localStorage.getItem('hostToken')
  if(token)setItems((await act({type:'history',hostToken:token})).history||[])
  setModal('history')
 }
 useEffect(()=>{if(!error)return;const t=setTimeout(()=>setError(''),4400);return ()=>clearTimeout(t)},[error])
 useEffect(()=>{
  const changed=()=>setFull(!!document.fullscreenElement)
  document.addEventListener('fullscreenchange',changed)
  return ()=>document.removeEventListener('fullscreenchange',changed)
 },[])
 useEffect(()=>{
  music(s&&!s.paused&&connected?s.phase:'off')
  return ()=>music('off')
 },[current,s?.paused,connected])
 useEffect(()=>{
  const last=previous.current
  previous.current=s
  if(!s||s.paused)return
  if(last?.phaseId!==s.phaseId){
   setModal(creating.current&&s.phase==='lobby'?'presets':null)
   creating.current=false
   if(s.phase!=='reveal')cue(s.phase)
  }else if(last.players.length<s.players.length)cue('join')
  else if(s.players.some((p,i)=>!last.players[i]?.ready&&p.ready))cue('ready')
  else if(s.players.some((p,i)=>!last.players[i]?.locked&&p.locked))cue('lock')
 },[s])
 // Directional navigation for displays controlled by a TV remote.
 useEffect(()=>{
  function arrow(e:KeyboardEvent){
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
   if((e.target as HTMLElement)?.matches('input,select,textarea'))return
   const root=Array.from(document.querySelectorAll('dialog[open]')).pop()||document
   const buttons=Array.from(root.querySelectorAll<HTMLElement>('button:enabled,select:enabled,input:enabled,a[href]')).filter(el=>el.offsetWidth)
   const start=document.activeElement as HTMLElement
   let next=buttons[0]
   if(buttons.includes(start)){
    const rect=start.getBoundingClientRect()
    let min=Infinity
    for(const el of buttons){
     const r=el.getBoundingClientRect()
     const x=r.left+r.width/2-rect.left-rect.width/2, y=r.top+r.height/2-rect.top-rect.height/2
     const along=e.key==='ArrowLeft'?-x:e.key==='ArrowRight'?x:e.key==='ArrowUp'?-y:y
     const across=/Left|Right/.test(e.key)?y:x
     if(along>3 && along+Math.abs(across)*2<min){next=el;min=along+Math.abs(across)*2}
    }
    if(!isFinite(min))return
   }else if(!modal)next=document.querySelector<HTMLElement>('.gold:enabled')||buttons[0]
   if(next){e.preventDefault();next.focus()}
  }
  window.addEventListener('keydown',arrow)
  return ()=>window.removeEventListener('keydown',arrow)
 },[modal])
 const toggleFull=async()=>{
  try{if(full)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{setError(pt?'Ecrã inteiro indisponível':'Fullscreen unavailable on this device')}
 }
 function tool(icon:ReactNode,title:string,action:()=>void){
  return <button className="icon" title={title} aria-label={title} onClick={action}>{icon}</button>
 }
 const hostAction=(type:'pause'|'resume'|'end'|'replay')=>act({type,phaseId:s!.phaseId})
 const end=()=>setModal('leave')
 const offline=s?.players.filter(p=>!p.connected)??[]
 const showOffline=offline.length>0&&s?.phase!=='ended'
 useEffect(()=>{if(!showOffline)manage(false)},[showOffline])
 const kickLabel=pt?'Remover desligados':'Kick offline'
 const control=showOffline?<button className="icon kickOffline" aria-label={kickLabel+' ('+offline.length+')'} title={offline.map(p=>p.name).join(', ')} onClick={()=>manage(true)}>
  <WifiOff/><span>{kickLabel}</span> {offline.length}
 </button>:null
 return <Presenter.Provider value={person}><div className={'display '+(showOffline?'hasOffline ':'')+(motion?'low ':'')+(current||'start')}>
  <Scene party={current==='podium'}/>
  <header className="bar flex items-center justify-between">
   {!s?<div className="tools flex items-center">
    <button className="icon language" onClick={()=>setModal('language')}><Globe2/>{pt?'PT':'EN'}<ChevronDown/></button>
    {!person&&<button className="icon configure voiceMenu" aria-label={pt?'Pacotes de voz':'Voice packs'} onClick={()=>setModal('voices')}><Mic/><span>{pack||(pt?'Algaraviada':'Gibberish')}</span><ChevronDown/></button>}
   </div>:
    <div className={'brandline'+(onAir&&(s.mode!=='steal'||motion)?' onAir':'')}>{onAir&&<Commentator s={s} pick={pickReaction} reducedMotion={motion}/>}{!active&&<Title/>}<span>{pt?'SALA':'ROOM'} <b>{s.code}</b></span></div>}
   <div className="tools flex items-center">
    {control}
    {!s&&tool(<History/>,pt?'Histórico':'Game history',showHistory)}
    {s?.phase==='lobby'&&<button className="icon configure" onClick={()=>setModal('setup')}><Settings2/>{pt?'Configurar':'Game settings'}</button>}
    {active&&tool(<Pause fill="currentColor"/>,pt?'Pausa':'Pause',()=>hostAction('pause'))}
    {tool(volume?<Volume2/>:<VolumeX/>,pt?'Som e movimento':'Sound and motion',()=>setModal('audio'))}
    {document.fullscreenEnabled&&tool(full?<Minimize/>:<Maximize/>,pt?'Ecrã inteiro':'Fullscreen',toggleFull)}
    {s&&s.phase!=='ended'&&tool(<LogOut/>,pt?'Fechar sala':'Close room',end)}
   </div>
  </header>
  {!s?<Home pt={pt} busy={busy} create={create} people={people}/>:s.phase==='lobby'?<Lobby s={s} pt={pt} send={act}/>:asking?
   <Support pt={pt} back={()=>setSupport({id:s.phaseId,visible:false})} replay={()=>hostAction('replay')}/>:
   <Show s={s} pt={pt} send={act} home={home} next={podium&&!visited?()=>setSupport({id:s.phaseId,visible:true}):undefined}/>}
  {(!s||s.phase==='lobby'||(podium&&!asking))&&<CoffeeFooter pt={pt}/>}
  <OfflineControl.Provider value={control}>
  {modal==='presets'&&s&&<Dialog wide title={pt?'Escolhe o modo de jogo':'Choose a game mode'}><ModePicker s={s} pt={pt} send={send} custom={()=>setModal('setup')} close={close}/></Dialog>}
  {modal==='setup'&&s&&<Dialog wide title={pt?'Configurar jogo':'Game settings'} close={close}><Setup s={s} pt={pt} send={act} close={close}/></Dialog>}
  {modal==='language'&&<Dialog title="Language / Idioma" close={close}>
   {(['en','pt-PT'] as const).map(l=><button key={l} className="option" onClick={()=>{setLang(l);close()}}>{l==='en'?'English':'Português (Portugal)'}{lang===l&&<Check/>}</button>)}
  </Dialog>}
  {modal==='voices'&&<Dialog title={pt?'Pacotes de voz':'Voice packs'} close={close}>
   {languages.map(l=><VoiceSelector key={l} lang={l} pt={pt}/>)}
  </Dialog>}
  {modal==='audio'&&<Dialog title={pt?'Som e movimento':'Sound and motion'} close={close}>
   <label className="range">{pt?'Volume':'Volume'} · {Math.round(volume*100)}%<input type="range" min="0" max="1" step=".05" value={volume} onChange={e=>{setVolume(level(+e.target.value));cue('click')}}/></label>
   <button className="option" onClick={()=>{setVolume(level(volume?0:.4));cue('ready')}}>{volume?(pt?'Silenciar':'Mute'):(pt?'Ativar som':'Unmute')}{volume?<Volume2/>:<VolumeX/>}</button>
   <button className="option" aria-pressed={voice} onClick={()=>{
    localStorage.setItem('gabrielVoice',voice?'off':'on')
    setVoice(!voice)
   }}>{person?(pt?'Voz de '+person.name:person.name+'’s voice'):(pt?'Voz do Gabriel':'Gabriel’s voice')}{voice?<Check/>:<VolumeX/>}</button>
   {person?<p>{speechLang==='en'?'EN':'PT'} · {pack||(pt?'Algaraviada':'Gibberish')}</p>:<VoiceSelector lang={lang} pt={pt}/>}
   <button className="option" disabled={!voice||!volume} onClick={welcome}>{(pt?'Ouvir ':'Preview ')+(person?.name||'Gabriel')}<Play/></button>
   <button className="option" aria-pressed={motion} onClick={()=>{localStorage.setItem('motion',!motion?'low':'full');setMotion(!motion)}}>{pt?'Reduzir movimento':'Reduce motion'}{motion&&<Check/>}</button>
  </Dialog>}
  {modal==='history'&&<Dialog title={pt?'Histórico':'Game history'} close={close}>
   {!items.length&&<p>{pt?'Os jogos terminados neste dispositivo aparecem aqui.':'Games you finish on this display will appear here.'}</p>}
   {items.map((item,i)=><details key={i}><summary>{new Date(item.date).toLocaleString(lang)} · {item.code}</summary>{[...item.players].sort((a,b)=>a.rank-b.rank).map(p=><div key={p.name}>#{p.rank} {p.name} · {p.score} pts</div>)}</details>)}
  </Dialog>}
  {s?.paused&&!modal&&<Dialog title={pt?'Em pausa':'Game paused'}>
    <button className="arc gold" onClick={()=>hostAction('resume')}><Play/>{pt?'Continuar':'Resume'}</button>
    <button className="option" onClick={end}>{pt?'Fechar sala':'Close room'}<LogOut/></button>
  </Dialog>}
  {modal==='leave'&&<Dialog close={close} title={pt?'Fechar sala?':'Close this room?'}>
   <p>{pt?'Todos os jogadores serão desligados.':'This disconnects all the players.'}</p>
   <button className="arc gold" onClick={async()=>{if((await hostAction('end')).ok)home()}}><LogOut/>{pt?'Fechar sala':'Close room'}</button>
   <button className="option" onClick={close}>{pt?'Cancelar':'Cancel'}<RotateCcw/></button>
  </Dialog>}
  </OfflineControl.Provider>
  {showOffline&&managing&&s&&<Dialog title={pt?'Jogadores desligados':'Offline players'} close={()=>manage(false)}>
    {active&&s.players.length===2&&<p>{pt?'Remover um jogador termina o jogo.':'Removing a player ends this match.'}</p>}
    {offline.map(p=><button className="option removeOffline" key={p.id} disabled={!connected}
      onClick={()=>act({type:'kick',id:p.id,offlineOnly:true})}>
      <img src={p.avatar} alt=""/><span>{p.name}</span><UserMinus/>{pt?'Remover':'Kick'}
    </button>)}
  </Dialog>}
  {(!connected||error)&&<div className="toast" role="alert">{error||(pt?'A ligar ao servidor…':'Connecting to the game server…')}</div>}
 </div></Presenter.Provider>
}
