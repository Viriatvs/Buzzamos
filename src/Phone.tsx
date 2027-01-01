import {CoffeeFooter} from './Support'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react"
import {
  ArrowLeft, ArrowRight, ExternalLink, Check, ChevronRight, Eye, Gamepad2, LoaderCircle, LockKeyhole,
  Pause, Pencil, Radio, Signal, Trophy, Tv, Users, WifiOff,
} from "lucide-react"
import { validWebURL, reel, type Cmd, type Lang, type PhoneState, type Reply, type Send } from "../shared"
import { Cabinet, Title, teamColor, PlayerIcon } from "./Art"
import { FaceEditor, faces } from "./PhoneAvatars"
import { LitBomb } from "./Bomb"
import "./phone.css"

type Props = {
  state: PhoneState | null
  initialCode: string
  lang: Lang
  send: Send
  connected: boolean
  replaced: boolean
  home: () => void
}

const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)

function useScreenAwake(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !navigator.wakeLock) return
    let disposed = false
    let held: WakeLockSentinel | undefined
    async function acquire() {
      if (document.visibilityState !== "visible" || (held && !held.released)) return
      try {
        held = await navigator.wakeLock.request("screen")
        if (disposed) await held.release()
      } catch {
        // Plain HTTP on LAN and low-power modes may not provide a wake lock.
      }
    }
    void acquire()
    document.addEventListener("visibilitychange", acquire)
    return () => {
      disposed = true
      document.removeEventListener("visibilitychange", acquire)
      void held?.release()
    }
  }, [enabled])
}

function vibrate() {
  navigator.vibrate?.(24)
}

function LinkStatus({ connected, pt }: { connected: boolean; pt: boolean }) {
  const text = connected ? (pt ? "Ligado" : "Connected") : (pt ? "A ligar…" : "Connecting…")
  return <span className={"ph-signal" + (connected ? "" : " ph-offline")} aria-label={text} role="status">
    {connected ? <Signal size={20} strokeWidth={3} /> : <WifiOff size={20} />} {text}
  </span>
}

function Brand() {
  return <div className="ph-brand"><Title /></div>
}

function Heading({ children, text }: { children: ReactNode; text?: string }) {
  return <div className="ph-heading"><h1>{children}</h1>{text && <p>{text}</p>}</div>
}

function Room({ code, pt }: { code: string; pt: boolean }) {
  return <div className="ph-id"><Radio aria-hidden size={19} />{pt ? "Sala" : "Room"} <b>{code}</b></div>
}

function Intro({ initialCode, connected, lang, send, home }: Props) {
  const [code, setCode] = useState(cleanCode(initialCode))
  const [name, setName] = useState("")
  const [face, setFace] = useState(() => Math.floor(Math.random() * faces.length))
  const [drawing, setDrawing] = useState("")
  const [editor, setEditor] = useState(false)
  const [room, setRoom] = useState<Reply>()
  const [error, setError] = useState("")
  const [waiting, setWaiting] = useState(false)
  const [auto, setAuto] = useState(() => code.length === 6)
  const pt = (room?.settings?.lang ?? lang) === "pt-PT"
  const failed = pt ? "Não foi possível ligar. Tenta novamente." : "Can't reach the game. Try again."
  const active = room?.active
  const inspect = async () => {
    setWaiting(true)
    setError("")
    try {
      const reply = await send({ type: "inspect", code })
      if (reply.ok) setRoom(reply)
      else setError(reply.error || failed)
    } catch { setError(failed) }
    finally { setWaiting(false) }
  }
  useEffect(() => {
    if (connected && auto) {
      setAuto(false)
      void inspect()
    }
  }, [connected, auto])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (waiting || !connected) return
    if (!room) return inspect()
    setError("")
    setWaiting(true)
    try {
      const player = { name: name.trim(), code }
      const reply = await send(active
        ? { type: "replace", ...player }
        : { type: "join", ...player, avatar: face === -1 ? drawing : faces[face], team: 0 })
      if (!reply.ok) {
        setError(reply.error || failed)
        if (!active) {
          const updated = await send({ type: "inspect", code })
          if (updated.ok) setRoom(updated)
        }
      } else vibrate()
    } catch { setError(failed) }
    finally { setWaiting(false) }
  }

  return <div className="ph-wrap">
    <div className="ph-top">
      <button type="button" className="ph-back" aria-label={pt ? "Voltar" : "Back"} disabled={waiting}
              onClick={() => {
                if (editor) setEditor(false)
                else if (room) setRoom(undefined)
                else home()
                setError("")
              }}>
        <ArrowLeft size={22} />
      </button>
      <Brand />
      <LinkStatus connected={connected} pt={pt} />
    </div>
    <div className="ph-card">
      {editor ? <>
        <Heading text={pt ? "Pinta com o dedo." : "Paint with your finger."}>
          {pt ? "Desenha o teu avatar" : "Draw your avatar"}
        </Heading>
        <FaceEditor pt={pt} value={drawing} onSave={png => {
          setDrawing(png)
          setFace(-1)
          setEditor(false)
        }} />
      </> :
      <form className="ph-form" onSubmit={submit}>
        {!room ? <>
          <div className="ph-banner" aria-hidden>
            <Cabinet />
          </div>
          <Heading text={pt ? "Usa o código no ecrã da TV." : "Use the code on the TV."}>
            {pt ? "Entrar na sala" : "Join a room"}
          </Heading>
          <label>
            {pt ? "Código da sala" : "Room code"}
            <input id="phone-code" className="ph-code" required autoComplete="off" autoCorrect="off"
                   spellCheck={false} autoCapitalize="characters" enterKeyHint="go" value={code}
                   onChange={event => {
                     setCode(cleanCode(event.target.value))
                     setError("")
                   }} placeholder="ABC123" readOnly={waiting} />
          </label>
        </> : <>
          <Room code={code} pt={pt} />
          {active
            ? <Heading text={pt ? "A partida já começou. Usa o mesmo nome para substituir o comando anterior." :
              "The game is in progress. Enter your original name to replace your previous controller."}>
              {pt ? "Voltar à partida" : "Reconnect"}
            </Heading>
            : <Heading>{pt ? "Quem vai jogar?" : "Who’s playing?"}</Heading>}
          <label>
            {pt ? "O teu nome" : "Your name"}
            <input id="phone-name" maxLength={16} required spellCheck={false}
                   placeholder={pt ? "Nome de jogador" : "Player name"} autoComplete="nickname"
                   value={name} onChange={event => {
                     setName(event.target.value)
                     setError("")
                   }} />
          </label>
          {!active && <fieldset>
            <legend>{pt ? "Escolhe um avatar" : "Pick an avatar"}</legend>
            <div className="ph-faces">
              {faces.map((png, i) =>
                <button key={i} type="button" aria-label={"Avatar " + (i + 1)}
                        aria-pressed={i === face} onClick={() => setFace(i)}>
                  <img src={png} alt="" draggable={false} />
                </button>
              )}
              {drawing && <button type="button" aria-pressed={face < 0}
                        aria-label={pt ? "O meu desenho" : "My drawing"} onClick={() => setFace(-1)}>
                <img src={drawing} alt="" draggable={false} />
              </button>}
            </div>
            <button type="button" className="ph-alt" onClick={() => setEditor(true)}>
              <Pencil size={18} />
              {drawing ? pt ? "Editar desenho" : "Edit drawing" : pt ? "Desenhar avatar" : "Draw my own"}
            </button>
          </fieldset>}
        </>}
        {error && <p className="ph-error" role="alert">{error}</p>}
        <button type="submit" className="ph-main"
                disabled={!connected || waiting || (room ? !name.trim() : code.length !== 6)}>
          {waiting ? <LoaderCircle className="ph-spinner" /> :
           !room ? <>{pt ? "Continuar" : "Continue"}<ChevronRight /></> :
           active ? <>{pt ? "Substituir comando" : "Replace controller"}<Gamepad2 /></> :
           <>{pt ? "Entrar na sala" : "Join room"}<ArrowRight /></>}
        </button>
      </form>}
    </div>
  </div>
}

type Action = (cmd: Cmd) => void

function Lobby({ state, pt, action, disabled, error }: {
  state: PhoneState; pt: boolean; action: Action; disabled: boolean; error: string
}) {
  const { me, settings, teamCounts } = state
  const needsTeam = !!settings.teams && !me.team
  return <div className="ph-card ph-lobby">
    <Room code={state.code} pt={pt} />
    <div className="ph-banner">
      {settings.teamPreset?<Cabinet player={me}/>:<img className={"ph-mascot" + (me.ready ? " ph-lit" : "")} alt="" src={me.avatar} />}
    </div>
    <Heading text={me.ready ? pt ? "Tudo pronto! Aguarda pelo anfitrião." : "You’re ready! Waiting for the host."
      : needsTeam ? pt ? "Escolhe uma equipa." : "Choose a team."
      : pt ? "Pronto para jogar?" : "Ready to play?"}>{me.name}</Heading>
    {settings.teamPreset && <strong style={{color:teamColor(me.team)}}>{pt?'Equipa ':'Team '}{me.team}</strong>}
    {!!settings.teams && !settings.teamPreset && <div className="ph-teams">
      {Array.from({ length: settings.teams }, (_, i) =>
        <button key={i} disabled={disabled || (teamCounts[i] >= 4 && me.team !== i+1)}
                style={{color:teamColor(i+1),borderColor:teamColor(i+1)}} aria-pressed={me.team === i+1} type="button"
                onClick={() => { if (me.team !== i+1) action({type:"team", team:i+1}) }}>
          {pt ? "Equipa" : "Team"} {i + 1}
          <small><Users size={14} /> {teamCounts[i] || 0}/4</small>
        </button>
      )}
    </div>}
    {error && <p className="ph-error" role="alert">{error}</p>}
    <button className={me.ready ? "ph-alt" : "ph-main"} disabled={disabled || needsTeam}
            onClick={() => action({type:"ready", ready:!me.ready})}>
      {me.ready ? (pt ? "Cancelar" : "Unready") : <><Check />{pt ? "Pronto" : "Ready"}</>}
    </button>
  </div>
}

const keySymbols = [
  "M9 2H15V6H17V10H19V14H21V18H23V22H1V18H3V14H5V10H7V6H9Z",
  "M10 0H14V2H16V4H18V6H20V8H22V10H24V14H22V16H20V18H18V20H16V22H14V24H10V22H8V20H6V18H4V16H2V14H0V10H2V8H4V6H6V4H8V2H10Z",
  "M7 1H17V3H20V5H22V8H23V16H22V19H20V21H17V23H7V21H4V19H2V16H1V8H2V5H4V3H7Z",
  "M2 2H22V22H2Z",
]

function Keypad({ state, connected, pt, send }: {
  state: PhoneState; connected: boolean; pt: boolean; send: Send
}) {
  const { phase, phaseId, me, paused } = state
  const [press, setPress] = useState<{ index: number; accepted: boolean }>()
  const [error, setError] = useState("")
  const busy = useRef(false)
  const playing = phase==="answer" || phase==="bet"
  const {snapAnswer} = state
  const locked = snapAnswer !== undefined || (playing && (me.locked || press?.accepted))
  const active = connected && playing && !!state.mask?.length && !paused && !locked && !press
  const colours = pt ? ["Vermelho", "Azul", "Verde", "Amarelo"] : ["Red", "Blue", "Green", "Yellow"]

  async function answer(choice: number) {
    if (busy.current || !active) return
    busy.current = true
    setPress({ index: choice, accepted: false })
    setError("")
    try {
      const ack = await send({ type: "answer", phaseId, choice })
      if (ack.ok) {
        setPress({ index: choice, accepted: true })
        if (!reel(state.mode)) vibrate()
        return
      }
      setError(ack.error || "")
    } catch { setError(pt ? "Tenta novamente" : "Try again") }
    setPress(undefined)
    busy.current = false
  }

  const status =
    !connected ? <><WifiOff /> {pt ? "A restabelecer ligação…" : "Reconnecting…"}</> :
    paused ? <><Pause /> {pt ? "Em pausa" : "Game paused"}</> :
    locked ? <><LockKeyhole /> {pt ? "Resposta registada" : "Answer locked"}</> :
    press ? <><LoaderCircle className="ph-spinner" />{pt ? "A enviar…" : "Sending…"}</> :
    error ? <>{error}</> :
    state.teamResponder && (phase==='preview'||phase==='answer') && state.teamResponder!==me.name ?
      <><Tv />{pt?'Responde '+state.teamResponder:state.teamResponder+' is answering'}</> :
    state.teamResponder && phase==='preview' ? <><Gamepad2 />{pt?'É a tua vez!':'Your turn!'}</> :
    active && reel(state.mode) ? <><Gamepad2 />{pt ? "Olha para a TV" : "Watch the TV"}</> :
    active ? <><Gamepad2 />{pt ? "Responde agora!" : "Answer now!"}</> :
    phase === "preview" ? <><Tv />{pt ? "Prepara-te" : "Get ready"}</> :
    <><Tv />{pt ? "Olha para a TV" : "Watch the TV"}</>
  return <div className="ph-remote">
    <div role="status" className={"ph-state" + (active ? " ph-live" : locked ? " ph-locked" : "")}>
      {state.letter && <b>{pt?"Pergunta":"Prompt"} {state.letter} · </b>}{status}
    </div>
    <div className="ph-grid">
      {(reel(state.mode) ? colours.slice(0, 1) : colours).map((col, i) => <button key={i} type="button"
          className={"ph-key ph-key-" + i + (state.mode!=="visual" && state.mode!=="steal" && (snapAnswer !== undefined || i === press?.index) ? " ph-chosen" : "")}
          aria-describedby={snapAnswer ? "snap-answer" : undefined}
          disabled={!active||!state.mask?.includes(i)} aria-label={"ABCD"[i] + " " + col}
          onPointerDown={event => {
            if (event.isPrimary && event.button === 0) void answer(i)
          }}
          onClick={event => {
            // Keyboard and assistive-technology activation without a pointer.
            if (event.detail === 0) void answer(i)
          }}>
        {snapAnswer ? <strong id="snap-answer" aria-live="polite">{snapAnswer}</strong> : <>
        <span>{"ABCD"[i]}</span>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={keySymbols[i]} /></svg>
        {locked && press?.index === i && (reel(state.mode) ? <LockKeyhole size={26}/> : <Check size={26} strokeWidth={4} />)}
        </>}
      </button>)}
    </div>
  </div>
}

function SponsorPopup({link,serverNow,pt,dismiss,onLinkClick}:{
 link:NonNullable<PhoneState['sponsorLink']>;onLinkClick:()=>void;serverNow:number;pt:boolean;dismiss:()=>void
}){
 const remaining=link.skipAt-serverNow
 const [wait,setWait]=useState(Math.max(0,Math.ceil(remaining/1000)))
 useEffect(()=>{
  const unlock=performance.now()+remaining
  let timer:number
  function tick(){
   const ms=unlock-performance.now()
   setWait(Math.max(0,Math.ceil(ms/1000)))
   if(ms>0)timer=window.setTimeout(tick,ms%1000||1000)
  }
  tick()
  return ()=>clearTimeout(timer)
 },[remaining])
 return <div className="ph-card ph-sponsor" role="dialog" aria-labelledby="ph-sponsor-title">
  <small>{pt?'PATROCÍNIO':'SPONSORED'}</small>
  <h2 id="ph-sponsor-title">{link.name}</h2>
  <a href={link.url} onClick={onLinkClick} onAuxClick={e=>{if(e.button===1)onLinkClick()}} target="_blank" rel="noopener noreferrer">
   <span>{new URL(link.url).host}</span><ExternalLink size={19}/>
  </a>
  <button type="button" disabled={wait>0} onClick={dismiss}>
   {wait?(pt?'Saltar em ':'Skip in ')+wait+'s':pt?'Saltar':'Skip'} <ArrowRight size={18}/>
  </button>
 </div>
}

function Connected({ state, connected, send, home }: Props & { state: PhoneState }) {
  const { me, phase, paused, phaseId, sponsorLink } = state
  const [dismissed,dismiss]=useState<string>()
  const pt = state.settings.lang === "pt-PT"
  const [error, setError] = useState("")
  const [waiting, setWaiting] = useState(false)
  const disabled = !connected || waiting || paused

  useEffect(() => setError(""), [phaseId])
  async function action(cmd: Cmd) {
    if (disabled) return
    setError("")
    setWaiting(true)
    try {
      const reply = await send(cmd)
      if (reply.ok) vibrate()
      else setError(reply.error || "")
    } catch { setError(pt ? "Tenta novamente." : "Try again.") }
    finally { setWaiting(false) }
  }

  const lobby = phase === "lobby"
  const remote = !me.out && ["answer","bet", "reveal", "preview", "standings"].includes(phase)
  const ended = phase === "ended"
  const podium = phase === "podium"
  return <div className={"ph-wrap" + (remote ? " ph-inplay" : "")}>
    <div className="ph-top">
      {lobby ? <Brand /> : <div className="ph-player"><PlayerIcon player={me}/><span>{me.name}{!!me.team&&<small style={{color:teamColor(me.team)}}>{pt?"Equipa ":"Team "}{me.team}</small>}</span></div>}
      <LinkStatus connected={connected} pt={pt} />
      {state.hasBomb && <span className="ph-bomb" role="img" aria-label={pt ? "Tens a bomba" : "You have the bomb"}><LitBomb/></span>}
    </div>
    {lobby ? <Lobby state={state} pt={pt} disabled={disabled} action={action} error={error} /> :
    (phase==="vote"||phase==="target")&&!paused&&!me.out?<Picker key={phaseId} {...{state,disabled,pt,action,error}}/>:
    remote ? <Keypad key={phaseId} state={state} connected={connected} send={send} pt={pt} /> :
    phase==='sponsor'&&connected&&!paused&&dismissed!==phaseId&&sponsorLink&&validWebURL(sponsorLink.url)?
    <SponsorPopup key={phaseId} link={sponsorLink} onLinkClick={()=>void send({type:'sponsorClick',phaseId})} serverNow={state.serverNow} pt={pt} dismiss={()=>dismiss(phaseId)}/>:
    <div className="ph-card ph-message" role="status">
      {ended ? <>
        <Tv />
        <Heading>{pt ? "A sala foi fechada" : "Room closed"}</Heading>
        <button className="ph-main" onClick={home}>{pt ? "Início" : "Home"}</button>
      </> : !connected ? <>
        <WifiOff /><Heading>{pt ? "A restabelecer ligação…" : "Reconnecting…"}</Heading>
      </> : podium ? <>
        <Trophy />
        <Heading text={pt ? "Fica aqui para uma nova partida." : "Stay here for a rematch."}>
          {pt ? "Fim da partida" : "Game over"}
        </Heading>
        <CoffeeFooter pt={pt}/>
      </> : paused || phase === "exhausted" ? <>
        <Pause /><Heading>{pt ? "Em pausa" : "Game paused"}</Heading>
      </> : phase==="sponsor" ? <>
        <Tv/>
        <Heading text={pt?'Voltamos já!':'We’ll be right back!'}>{pt?'Intervalo publicitário':'Commercial break'}</Heading>
        <strong>{pt?'Pontuação':'Your score'} · {state.breakScore}</strong>
      </> : phase==="category" ? <>
        <Heading>{me.locked?(pt?"Voto registado":"Vote locked"):state.chooser&&state.chooser!==me.id?
          (pt?"À espera da escolha":"Waiting for the pick"):state.chooser?(pt?"Escolhe a categoria":"Choose a category"):(pt?"Vota na categoria":"Vote for a category")}</Heading>
        {state.categoryOptions?.map((name,choice)=><button className="ph-main ph-category" key={choice}
          aria-pressed={state.categoryVote===choice} disabled={disabled||!state.mask?.includes(choice)} onClick={()=>action({type:"answer",phaseId,choice})}>{state.categoryVote===choice&&"✓ "}{name}</button>)}
      </> : me.out ? <>
        <Eye />
        <Heading text={state.mode==="hit"?(pt?"Voltas na próxima ronda.":"Back next round."):(pt?"Acompanha a final na TV.":"Follow the final on TV.")}>
          {pt ? "Espectador" : "Spectator"}
        </Heading>
      </> : me.ok ? <>
        <Check /><Heading>{pt ? "À espera dos outros" : "Waiting for the others"}</Heading>
      </> : <>
        <Tv />
        <Heading text={pt ? "Prime OK quando souberes as regras." : "Tap OK when you know the rules."}>
          {pt ? "Olha para a TV" : "Watch the TV"}
        </Heading>
        <button className="ph-main ph-ok" disabled={disabled} onClick={() => action({type:"ok", phaseId})}>OK</button>
      </>}
      {error && <p className="ph-error">{error}</p>}
    </div>}
  </div>
}

export default function Phone(props: Props) {
  const { state, replaced, lang, home } = props
  const pt = (state?.settings.lang || lang) === "pt-PT"
  useScreenAwake(!!state && !replaced && state.phase !== "ended")
  return <main className="phone" lang={pt ? "pt-PT" : "en"}>
    {replaced ? <div className="ph-wrap"><div className="ph-card ph-message">
      <WifiOff />
      <Heading text={pt ? "Este comando já não está ativo." : "This controller is no longer active."}>
        {pt ? "Sessão terminada" : "Session ended"}
      </Heading>
      <button className="ph-main" onClick={home}>{pt ? "Início" : "Home"}</button>
    </div></div> : state ? <Connected {...props} state={state} /> : <Intro {...props} />}
  </main>
}
function Picker({state,pt,disabled,action,error}:{state:PhoneState;pt:boolean;disabled:boolean;action:Action;error:string}){
 const options=state.targets||[]
 const [still,toggle]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches||localStorage.getItem('staticTargets')==='true')
 const [paths]=useState(()=>options.map(()=>({animationDuration:(1.5+Math.random()*2)+'s',animationDelay:(-Math.random()*2)+'s'})))
 if(!options.length)return <div className="ph-card ph-message"><Tv/>{state.me.locked?(pt?'Voto registado':'Vote locked'):(pt?'Olha para a TV':'Watch the TV')}</div>
 const label=state.phase==='vote'?(pt?'Vota no impostor':'Vote for the impostor'):state.mode==='friend'?(pt?'Escolhe um amigo':'Pick a friend'):(pt?'Escolhe um rival':'Pick a rival')
 return <div className="picker ph-card">
  <b>{label}</b>
  <div className={'picks '+(still?'static':'')} style={{gridTemplateColumns:'repeat('+Math.ceil(Math.sqrt(options.length))+',minmax(0,1fr))'}}>
   {options.map((p,i)=>{
    const choose=()=>action({type:'select',id:p.id,phaseId:state.phaseId})
    return <button key={p.id} style={paths[i]} disabled={disabled}
      onPointerDown={e=>{if(e.isPrimary&&e.button===0)choose()}} onClick={e=>{if(!e.detail)choose()}}>
      <img src={p.avatar} alt=""/><span>{p.name}</span>
    </button>
   })}
  </div>
  {error&&<p>{error}</p>}
  <label><input type="checkbox" checked={still} onChange={()=>{localStorage.setItem('staticTargets',String(!still));toggle(!still)}}/> {pt?'Alvos fixos':'Keep targets still'}</label>
 </div>
}

