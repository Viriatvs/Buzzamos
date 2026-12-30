import type {Lang} from '../shared'
import {mediaUrl,type Spot,type Take} from '../sponsors'

// Sponsor clips never enter the presenter pack catalog or its playback queue.
export function sponsorVoice(ad:Spot,presenter:string,lang:Lang,line:Take['line'],volume:number,talk:(on:boolean)=>void){
 const matches=ad.takes.filter(t=>t.presenter===presenter&&t.lang===lang&&t.line===line)
 const custom=matches.filter(t=>t.campaign===ad.id)
 const pool=custom.length?custom:matches.filter(t=>!t.campaign)
 const take=pool[Math.floor(Math.random()*pool.length)]
 let stopped=false,utterance:SpeechSynthesisUtterance|undefined
 const done=()=>{if(!stopped)talk(false)}
 function fallback(){
  if(stopped||utterance||!window.speechSynthesis)return done()
  const pt=lang==='pt-PT'
  utterance=new SpeechSynthesisUtterance(line==='intro'?
   pt?'Uma palavra dos nossos patrocinadores!':'A word from our sponsors!':
   pt?'Vamos jogar!':'Back to the game!')
  utterance.lang=pt?lang:'en-US'
  utterance.volume=volume
  utterance.onend=utterance.onerror=done
  window.speechSynthesis.speak(utterance)
 }
 talk(true)
 const audio=take?new Audio(mediaUrl(take.file)):undefined
 if(audio){
  audio.volume=volume
  audio.onended=done
  audio.play().catch(fallback)
 }else fallback()
 return ()=>{
  stopped=true
  audio?.pause()
  if(utterance)window.speechSynthesis.cancel()
  talk(false)
 }
}
