import {useEffect,useRef,useState} from 'react'
import type {Lang} from '../shared'
import {mediaUrl,type Spot} from '../sponsors'

export function useSponsorVoice(ad:Spot,presenter:string,lang:Lang,returning:boolean,volume:number,paused:boolean,elapsed:number,ended:()=>void){
 const [talk,setTalk]=useState(false)
 const finish=useRef(ended)
 finish.current=ended
 const line=returning?'return':'intro'
 const matches=ad.takes.filter(t=>t.presenter===presenter&&t.lang===lang&&t.line===line)
 const file=(matches.filter(t=>t.campaign===ad.id).at(-1)??matches.filter(t=>!t.campaign).at(-1))?.file
 const enabled=ad.presenter&&(returning?ad.outro:ad.intro)&&!!volume
 // Each phase has its own component. Keep the same player and position across pauses.
 const player=useRef<HTMLAudioElement>()
 useEffect(()=>{
  if(paused)return
  if(!enabled||!file){
   if(!returning)return
   const timer=setTimeout(()=>finish.current(),Math.max(0,1600-elapsed))
   return ()=>clearTimeout(timer)
  }
  if(!returning&&!player.current&&elapsed>800)return
  const src=mediaUrl(file)
  if(player.current?.getAttribute('src')!==src)player.current=new Audio(src)
  const audio=player.current
  audio.volume=volume
  let active=true
  let watchdog:ReturnType<typeof setTimeout>
  function done(){
   if(!active)return
   active=false
   clearTimeout(watchdog)
   audio.pause()
   setTalk(false)
   if(returning)finish.current()
  }
  // Recover from a stalled download without putting a time limit on playback.
  function progress(){
   clearTimeout(watchdog)
   watchdog=setTimeout(done,15000)
  }
  audio.ontimeupdate=progress
  audio.onplaying=()=>setTalk(true)
  audio.onwaiting=()=>setTalk(false)
  audio.onended=audio.onerror=done
  progress()
  audio.play().catch(done)
  return ()=>{
   active=false
   clearTimeout(watchdog)
   audio.ontimeupdate=audio.onplaying=audio.onwaiting=audio.onended=audio.onerror=null
   audio.pause()
   setTalk(false)
  }
 },[paused,enabled,file,returning])
 useEffect(()=>{if(player.current)player.current.volume=volume},[volume])
 return talk
}
