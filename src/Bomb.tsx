import {useLayoutEffect,useRef,type CSSProperties} from 'react'
import {WifiOff} from 'lucide-react'
import type {HostState} from '../shared'
import './bomb.css'

export function LitBomb(){
 return <svg className="litBomb" viewBox="0 0 36 36" aria-hidden="true" shapeRendering="crispEdges">
  <path fill="none" stroke="#351330" strokeWidth="5" d="M19 14V8h4V5h6"/>
  <path fill="none" stroke="#ffb132" strokeWidth="3" d="M19 14V8h4V5h6"/>
  <path fill="none" stroke="#fff491" strokeWidth="1.5" d="M19 12V8h4V5h6"/>
  <path fill="#130b2e" stroke="#ffeb91" strokeWidth="1" d="M13 11h2V9h8v8h2v3h2v9h-2v3h-3v2H9v-2H6v-3H4V18h2v-3h3v-2h4Z"/>
  <path fill="#4a4579" d="M10 15h9v2h3v3h2v8h-3v2H10v-2H7v-9h3Z"/>
  <path fill="#201b44" d="M17 17h3v3h3v8h-3v3h-9v-2H8v-3h6v-3h3Z"/>
  <path fill="#d2eaff" d="M11 17h5v2h-4v4H9v-4h2Z"/>
  <path fill="#ff8645" d="M16 11h5v2h-5zM24 24h1v5h-2v2h-3v-2h2v-2h2Z"/>
  <g className="fuseSpark">
   <path fill="#ff521c" d="M27 0h4v3h4v5h-4v4h-4V8h-4V3h4Z"/>
   <path fill="#ffdf32" d="M28 0h2v4h5v2h-5v5h-2V6h-4V4h4Z"/>
   <path fill="white" d="M27 3h4v4h-4Z"/>
  </g>
  <path className="fuseEmbers" fill="#ffdc46" d="M22 1h2v2h-2zM34 9h2v2h-2zM32 0h2v2h-2z"/>
 </svg>
}

export function BombPlayers({s,pt}:{s:HostState;pt:boolean}){
 const row=useRef<HTMLDivElement>(null)
 const previous=useRef<string>()
 // Measure the stationary portraits, so passes also work across rows and on wraparound.
 useLayoutEffect(()=>{
  const from=previous.current
  previous.current=s.bombHolder
  const marker=row.current?.querySelector<HTMLElement>('.bombMarker')
  if(!marker||!from)return
  const source=Array.from(row.current!.querySelectorAll<HTMLElement>('.bombPortrait')).find(el=>el.dataset.id===from)
  if(!source)return
  const a=source.getBoundingClientRect(), b=marker.parentElement!.getBoundingClientRect()
  marker.style.setProperty('--dx',a.left-b.left+'px')
  marker.style.setProperty('--dy',a.top-b.top+'px')
  marker.classList.add('passing')
 },[s.bombHolder])
 return <div ref={row} className={'bombPlayers'+(s.players.length>8?' crowded':'')}>
  {s.players.map(p=>{
   const active=p.id===s.bombHolder
   return <div key={p.id} className={'bombSeat'+(active?' holding':'')}>
    <div className="bombPortrait" data-id={p.id}>
     <img src={p.avatar} alt={p.name}/>
     {active&&<div className="bombMarker" role="img" aria-label={pt?'Tem a bomba':'Holding the bomb'}><LitBomb/></div>}
    </div>
    <div className="bombLabel">
     <span>{!p.connected&&<WifiOff/>}{p.team?'T'+p.team+' ':''}{p.name}</span>
     <b>{p.score.toLocaleString(s.settings.lang)}</b>
    </div>
   </div>
  })}
 </div>
}

export function Explosion({blast,pt}:{blast:NonNullable<HostState['explosion']>;pt:boolean}){
 return <div className="bombBlast" role="status">
  <div className="blastRing"/>
  <div className="blastStar"/>
  {Array.from({length:24},(_,i)=><i key={i} style={{'--angle':i*15+'deg','--reach':(39+i%5*7)+'vmin'} as CSSProperties}/>)}
  <div className="blastResult">
   <strong>{pt?'BUM!':'BOOM!'}</strong>
   <span>{blast.name}</span>
   <b>{blast.loss?'-'+blast.loss:0} pts</b>
  </div>
 </div>
}
