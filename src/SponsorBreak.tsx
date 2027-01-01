import {useContext,useEffect,useRef,useState} from 'react'
import {validWebURL} from '../shared'
import {ArrowRight,ExternalLink} from 'lucide-react'
import {mediaUrl,videoFile,type Spot} from '../sponsors'
import {Presenter,PresenterSprite} from './Presenters'
import {useSponsorVoice} from './sponsorAudio'
import './sponsor.css'

export function useSponsorPreload(file?:string){
 useEffect(()=>{
  if(!file)return
  const el=videoFile(file)?document.createElement('video'):new Image()
  if(el instanceof HTMLVideoElement)el.preload='auto'
  el.src=mediaUrl(file)
  return ()=>{el.removeAttribute('src')}
 },[file])
}

type Props={
 ad:Spot,pt:boolean,voice:boolean,volume:number,paused:boolean,elapsed:number,
 onLinkClick?:()=>void,returning?:'return'|'skip',skip:()=>void,ended:()=>void,failed:()=>void
}
export default function SponsorBreak({ad,pt,voice,volume,paused,elapsed,returning,skip,ended,failed,onLinkClick}:Props){
 const host=useContext(Presenter)
 const person=ad.speaker??host??{name:'Gabriel',avatar:'gabriel'}
 const talk=useSponsorVoice(ad,person.name,pt?'pt-PT':'en',!!returning,voice?volume:0,paused,elapsed,ended)
 const [time,setTime]=useState(elapsed)
 const image=useRef<HTMLImageElement>(null)
 const video=useRef<HTMLVideoElement>(null)
 const failure=useRef(failed)
 failure.current=failed
 const src=ad.media?mediaUrl(ad.media):'/sky.png'
 useEffect(()=>{
  setTime(elapsed)
  if(paused)return
  const start=performance.now()
  const clock=setInterval(()=>setTime(elapsed+performance.now()-start),100)
  return ()=>clearInterval(clock)
 },[elapsed,paused])
 useEffect(()=>{
  const el=video.current
  if(!el)return
  el.volume=volume*(talk?.15:1)
  el.muted=!ad.sound||!volume
 },[talk,volume,ad.sound])
 useEffect(()=>{
  const el=video.current
  if(!el||paused)return
  let active=true
  if(Math.abs(el.currentTime-elapsed/1000)>.5)el.currentTime=elapsed/1000
  el.play().catch(async()=>{
   if(!active)return
   el.muted=true
   try{await el.play()}catch{if(active)failure.current()}
  })
  return ()=>{active=false;el.pause()}
 },[paused,returning,elapsed])
 useEffect(()=>{
  if(paused||returning)return
  const timeout=setTimeout(()=>{
   const el=video.current
   if((el&&el.readyState<2)||(image.current&&!image.current.naturalWidth))failure.current()
  },2500)
  return ()=>clearTimeout(timeout)
 },[paused,returning])
 const wait=Math.max(0,Math.ceil(ad.skip-time/1000))
 return <main className="spotStage">
  <div className="spotTitle">
   <small>{pt?'PATROCÍNIO':'SPONSORED'} · {ad.name}</small>
   <h1>{returning?(pt?'De volta ao jogo!':'Back to the game!'):(pt?'Uma palavra dos nossos patrocinadores':'A word from our sponsors')}</h1>
  </div>
  <div className="spotBody">
   {!returning&&<div className={'spotScreen'+(ad.media?'':' spotSample')}>
    {videoFile(ad.media)?<video ref={video} onEnded={ended} playsInline src={src} onError={failed} aria-label={ad.name}/>:
     <img ref={image} src={src} alt={ad.name} onError={failed}/>}
    {ad.url&&validWebURL(ad.url)&&<a className="spotDestination" href={ad.url}
     onClick={onLinkClick} onAuxClick={e=>{if(e.button===1)onLinkClick?.()}} target="_blank" rel="noopener noreferrer">
     <span>{new URL(ad.url).host} <ExternalLink size={16}/></span>
    </a>}
    {!ad.media&&<strong>{pt?'O teu anúncio aqui':'Your ad here'}</strong>}
   </div>}
   {ad.presenter&&<div className="spotHost"><PresenterSprite name={person.name} avatar={person.avatar} pose={talk?'talk':returning?'win':'present'}/></div>}
  </div>
  {!returning&&<footer>
   <progress max={ad.seconds*1000} value={time}/>
   <button disabled={paused||wait>0} onClick={skip}>
    {wait?(pt?'Saltar em ':'Skip in ')+wait+'s':pt?'Saltar e continuar':'Skip & continue'} <ArrowRight/>
   </button>
  </footer>}
 </main>
}
