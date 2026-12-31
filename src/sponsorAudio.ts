import type {Lang} from '../shared'
import {mediaUrl,type Spot,type Take} from '../sponsors'

// Sponsor clips never enter the presenter pack catalog or its playback queue.
export function sponsorVoice(ad:Spot,presenter:string,lang:Lang,line:Take['line'],volume:number,talk:(on:boolean)=>void){
 const matches=ad.takes.filter(t=>t.presenter===presenter&&t.lang===lang&&t.line===line)
 const custom=matches.filter(t=>t.campaign===ad.id)
 const pool=custom.length?custom:matches.filter(t=>!t.campaign)
 if(!pool.length)return
 const take=pool[Math.floor(Math.random()*pool.length)]
 const audio=new Audio(mediaUrl(take.file))
 audio.volume=volume
 let stopped=false
 const done=()=>{if(!stopped)talk(false)}
 audio.onplaying=()=>{if(!stopped)talk(true)}
 audio.onended=audio.onerror=done
 audio.play().catch(done)
 return ()=>{
  stopped=true
  audio.pause()
  talk(false)
 }
}
