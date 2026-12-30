import {useEffect,useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {Coffee,RotateCcw,Trophy} from 'lucide-react'
import {Gabriel} from './Art'
import {PresenterName} from './Presenters'
import './support.css'

import {coffeeURL as url} from '../shared'
const address=url.slice('https://'.length)

const external={href:url,target:'_blank',rel:'noopener noreferrer'}
const title=(pt:boolean)=>pt?'Paga-me um café':'Buy me a coffee'
const pitch=(pt:boolean)=>pt?'Gostaste do jogo? Oferece um café a quem criou o Buzz’a-mos!':'Enjoyed the game? Treat the creator of Buzz’a-mos to a coffee!'
export const supportLine=(pt:boolean)=>pitch(pt)+' '+title(pt)+'!'

export function CoffeeFooter({pt}:{pt:boolean}){
 return <footer className="coffeeFooter"><a {...external}><Coffee size={18}/><strong>{title(pt)}</strong><span>{address}</span></a></footer>
}

function PixelCup(){
 return <svg className="pixelCup" aria-hidden="true" viewBox="0 0 34 34" shapeRendering="crispEdges">
  <g fill="#fff3cd">{[8,14,20].map(x=><path key={x} className="steam" d={`M${x} 9v-3h2V4h-2V1h2v2h2v4h-2v2z`}/>)}</g>
  <path fill="#220832" fillRule="evenodd" d="M3 10H26V12H31V14H33V22H31V24H25V27H22V30H29V33H2V30H7V27H4V24H3ZM26 16V20H29V16Z"/>
  <path fill="#ffb02e" d="M5 12H24V24H22V26H20V28H9V26H7V24H5ZM26 14H30V16H26ZM30 16H31V20H30ZM26 20H30V22H26ZM4 30H27V31H4Z"/>
  <path fill="#fff1a1" d="M5 12H22V23H20V25H9V23H5Z"/>
  <path fill="#b45332" d="M7 12H22V14H7Z"/>
  <path fill="#ed366b" d="M10 17H12V16H14V18H16V16H18V17H20V20H18V22H16V24H14V22H12V20H10Z"/>
 </svg>
}

export function Support({pt,back,replay}:{pt:boolean;back:()=>void;replay:()=>void}){
 const [seconds,setSeconds]=useState(3)
 useEffect(()=>{
  const timers=[2,1,0].map(n=>window.setTimeout(()=>setSeconds(n),(3-n)*1000))
  return ()=>timers.forEach(id=>window.clearTimeout(id))
 },[])
 const countdown=seconds>0?<span className="supportCountdown" aria-hidden="true">{seconds}</span>:null
 return <main className="supportStage">
  <div className="coffeeHost">
   <Gabriel pose="present"/>
   <span aria-hidden="true">♥</span><span aria-hidden="true">♥</span><span aria-hidden="true">♥</span>
  </div>
  <section className="coffeePanel panel">
   <div className="coffeeIntro"><PixelCup/><div><div className="eye">★ <PresenterName/> ★</div><h1>{title(pt)}</h1></div></div>
   <p>{pitch(pt)}</p>
   <a className="coffeeScan" {...external}>
    <QRCodeSVG value={url} size={208} level="M" marginSize={4} fgColor="#18092f" title={address}/>
    <div><small>{pt?'Lê o código ou abre o link':'Scan the code or open the link'}</small><strong>{address}</strong></div>
   </a>
  </section>
  <div className="resultActions">
   <button className="arc" disabled={seconds>0} onClick={back}>{countdown??<Trophy/>}{pt?'Ver resultados':'Back to results'}</button>
   <button className="arc gold" disabled={seconds>0} onClick={replay}>{countdown??<RotateCcw/>}{pt?'Jogar outra vez':'Play again'}</button>
  </div>
 </main>
}
