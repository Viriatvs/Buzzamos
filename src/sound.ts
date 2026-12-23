import type {Phrase} from './reactions'
import {babble,sampleRate} from './babble'
import type { Phase,Lang } from "../shared"
import {packOn,recording} from './voiceCatalog'

let ctx:AudioContext|undefined, master:GainNode|undefined
let volume=Number(localStorage.getItem('volume')??.4)
let loop: ReturnType<typeof setInterval> | undefined
export function unlock(){
 if (!window.AudioContext) return
 if(!ctx){
   ctx=new AudioContext()
   master=ctx.createGain()
   master.gain.value=volume*.26
   master.connect(ctx.destination)
 }
 if(ctx.state==='suspended') void ctx.resume().catch(()=>{})
}
export function level(v?:number){
 if(v!==undefined){
  volume=v; localStorage.setItem('volume',String(v))
  if(!v)silence()
  if(master) master.gain.value=volume*.26
 }
 return volume
}
function note(midi:number,start=0,len=.11,amp=.32,type:OscillatorType='square'){
 if(!ctx || !master || !volume || ctx.state==='closed') return
 const at=ctx.currentTime+start, gain=ctx.createGain(), o=ctx.createOscillator()
 o.type=type
 o.frequency.value=440*2**((midi-69)/12)
 gain.gain.setValueAtTime(.0001,at)
 gain.gain.linearRampToValueAtTime(amp,at+.009)
 gain.gain.exponentialRampToValueAtTime(.0001,at+len+.06)
 o.connect(gain);gain.connect(master);o.start(at);o.stop(at+len+.08)
}
export function playReaction({notes,wave,step,turn}:Phrase){
 notes.forEach((midi,i)=>{
  if(!midi)return
  const type=turn!==undefined&&i>=turn?'sine':wave
  const amp=type==='square'?.21:type==='sawtooth'?.29:.46
  const last=i===notes.length-1
  note(midi,i*step,last?.21:step*1.35,amp,type)
  if(last)note(midi-12,i*step,.23,.32,'triangle')
 })
}
export function cue(event:string){
 const tunes:Record<string,number[]>={join:[72,76,79],ready:[76,84],create:[60,64,67,72,76],intro:[60,72,71,67,74],answer:[67,79],standings:[65,69,72,77,81],podium:[60,64,67,72,0,76,77,79,0,79,84,88],tick:[84],lock:[72],click:[69]}
 tunes[event]?.forEach((m,i)=>{if(m) note(m,i*.095,event==='podium'?.44:.15,event==='lock'?.13:.31)})
}
export function music(phase:Phase|'off'){
 clearInterval(loop)
 if(!['lobby','podium','intro','answer'].includes(phase))return
 const bass=[48,43,45,41],line=[12,19,24,16,19,24,26,19,12,24,19,16,24,19,16,19]
 let step=0
 loop=setInterval(()=>{
  const root=bass[(step>>4)%4],minor=root===45
  if(step%4===0)note(root-12,0,.32,.6,'triangle')
  if(step%4===2)note(root-5,0,.15,.23,'triangle')
  if(phase!=='answer'){
   const n=line[step%16]
   note(root+n-(minor&&n===16?1:0),0,.14,step%4?.065:.105)
  }else if(step%2===0)note(root+12,0,.08,.08,'triangle')
  step++
 },phase==='answer'?160:142)
}

let stopVoice:(()=>void)|undefined
let generation=0
export function silence(){
 generation++
 stopVoice?.()
}
// Load installed voices early. Some browsers populate the list asynchronously.
window.speechSynthesis?.getVoices()
function deviceSpeech(lang:Lang,text:string,delay:number){
 const synth=window.speechSynthesis
 if(!synth||!window.SpeechSynthesisUtterance)return false
 const locale=lang==='en'?'en-US':'pt-PT'
 const voices=synth.getVoices().filter(v=>v.localService&&v.lang.split(/[-_]/)[0]===locale.slice(0,2))
 const exact=voices.filter(v=>v.lang===locale)
 const choices=exact.length?exact:voices
 if(!choices.length)return false
 const sprite=document.querySelector<HTMLElement>('.display .gabriel')
 const index=Math.max(0,['gabriel','ines','amadeu','faisca','bruno'].indexOf(sprite?.dataset.avatar||''))
 const line=new SpeechSynthesisUtterance(text)
 line.voice=choices[index%choices.length]
 line.lang=line.voice.lang
 line.pitch=[1,1.15,.85,1.25,.95][index]
 line.volume=volume
 const timer=setTimeout(()=>synth.speak(line),delay*1000)
 line.onstart=()=>sprite?.classList.add('voiced')
 function cleanup(){
  clearTimeout(timer)
  line.onstart=line.onend=line.onerror=null
  sprite?.classList.remove('voiced')
  stopVoice=undefined
 }
 line.onend=line.onerror=cleanup
 stopVoice=()=>{cleanup();synth.cancel()}
 return true
}
export async function speak(lang:Lang,scene:string,text:string,seconds=3,delay=0,pack?:string){
 silence()
 if(!ctx||!master||!volume||ctx.state==='closed')return
 const audio=ctx
 const token=generation
 let clip:AudioBuffer|undefined
 let mouth:{start:number;end:number}[]=[]
 if(pack??packOn(lang)){
  try{
   const blob=await recording(lang,scene,pack)
   if(blob&&generation===token)clip=await audio.decodeAudioData(await blob.arrayBuffer())
  }catch{ /* Missing storage or an unsupported codec falls back to the device voice. */ }
  if(token!==generation)return
 }
 if(clip){
  const samples=clip.getChannelData(0)
  const step=Math.ceil(clip.sampleRate*.06)
  for(let i=0;i<samples.length;i+=step){
   if(samples.subarray(i,i+step).some(v=>Math.abs(v)>.035))
    mouth.push({start:i/clip.sampleRate,end:(i+step)/clip.sampleRate})
  }
 }else{
  if(!text.trim())return
  if(deviceSpeech(lang,text,delay))return
  const speech=babble(text,seconds)
  mouth=speech.mouth
  clip=audio.createBuffer(1,speech.samples.length,sampleRate)
  clip.getChannelData(0).set(speech.samples)
 }
 const source=audio.createBufferSource(), gain=audio.createGain()
 source.buffer=clip
 source.connect(gain)
 gain.gain.value=.93
 gain.connect(master)
 const start=audio.currentTime+delay
 const sprite=document.querySelector<HTMLElement>('.display .gabriel')
 let frame=0,index=0
 function animate(){
  if(!sprite)return
  const elapsed=audio.currentTime-start
  while(index<mouth.length&&elapsed>=mouth[index].end)index++
  sprite.classList.toggle('voiced',index<mouth.length&&elapsed>=mouth[index].start)
  if(index<mouth.length)frame=requestAnimationFrame(animate)
 }
 function cleanup(){
  cancelAnimationFrame(frame)
  sprite?.classList.remove('voiced')
  stopVoice=undefined
  source.onended=null
 }
 stopVoice=()=>{
  cleanup()
  gain.gain.setTargetAtTime(0,audio.currentTime,.005)
  source.stop(audio.currentTime+.03)
 }
 source.onended=cleanup
 source.start(start)
 animate()
}
