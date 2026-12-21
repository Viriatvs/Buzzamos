import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {playReaction} from './sound'
import type {Phrase,Reaction} from './reactions'
import {Gabriel} from './Art'
import {social,type HostState,type Contestant} from '../shared'

export function outcome(s:HostState,p:Contestant){
 if(s.phase!=='reveal')return
 if(social(s.mode))return p.delta>0?'hit':undefined
 if(p.choice==null)return
 return p.choice===s.question?.correct?'hit':'miss'
}

export function reaction(s:HostState){
 if(s.explosion)return 'wrong'
 if(s.phase!=='reveal'||social(s.mode))return 'neutral'
 const hit=s.players.some(p=>outcome(s,p)==='hit')
 const miss=s.players.some(p=>outcome(s,p)==='miss')
 return hit?(miss?'mixed':'correct'):miss?'wrong':'timeout'
}

const burglarTips=[
 ['Psst!','Psst!'],
 ['One buzz!','Só uma vez!'],
 ['Buzz red!','No vermelho!'],
 ['Think fast!','Sê rápido!'],
 ['Watch your points!','Olho nos pontos!']
]
function visit(first:boolean){
 return {
  side:Math.random()<.5?'left':'right',
  bottom:28+Math.random()*9,
  delay:first?Math.random()*.25:2+Math.random()*3,
  tip:Math.floor(Math.random()*burglarTips.length)
 }
}
function Burglar({s}:{s:HostState}){
 const [peek,setPeek]=useState(()=>visit(true))
 const pt=s.settings.lang==='pt-PT'
 const line=s.phase==='target'?(pt?'Escolhe um rival!':'Pick a rival!'):
  s.phase==='reveal'?(s.note?(pt?'Apanhei-te!':'Gotcha!'):(pt?'Escaparam!':'They got away!')):
  burglarTips[peek.tip][pt?1:0]
 return <div className={'burglarEdge '+peek.side} style={{bottom:peek.bottom+'%'}} data-paused={s.paused}>
  <div className="burglarPeek" key={peek.delay} style={{animationDelay:peek.delay+'s'}}
   onAnimationEnd={e=>{if(e.target===e.currentTarget)setPeek(visit(false))}}>
   <strong>{line}</strong>
   <Gabriel burglar pose={s.phase==='reveal'&&s.note?'win':'talk'}/>
  </div>
 </div>
}

export function Commentator({s,pick,reducedMotion}:{s:HostState;pick:(result:Reaction)=>Phrase;reducedMotion:boolean}){
 const [take,setTake]=useState<{id:string;result:Reaction;phrase:Phrase}>()
 const played=useRef<string>('')
 const current=take?.id===s.phaseId?take:undefined
 const result=current?.result??reaction(s)
 useLayoutEffect(()=>{
  if(s.phase!=='reveal'||s.paused||played.current===s.phaseId)return
  played.current=s.phaseId
  const phrase=pick(result)
  setTake({id:s.phaseId,result,phrase})
  playReaction(phrase)
 },[s.phase,s.phaseId,s.paused,result,pick])
 if(s.mode==='steal'&&!reducedMotion){
  // Keep the speaking sprite mounted as the first answer tile appears.
  const scene=s.phase==='preview'||s.phase==='answer'?s.round+'-'+s.number:s.phaseId
  return <Burglar key={scene} s={s}/>
 }
 const happy=result==='correct'||result==='mixed'
 const sad=result==='wrong'||result==='mixed'
 return <div className={'commentator '+result} data-reaction={result} data-motion={current?.phrase.motion}
   style={{'--move':current?.phrase.motion} as CSSProperties}>
  <div className="portrait">
   <div className="portraitMotion">
    <Gabriel pose={happy?'win':'talk'} burglar={s.mode==='steal'}/>
   </div>
  </div>
  {sad&&<i className="blunder" aria-hidden="true">×</i>}
  {happy&&<i className="sparkle" aria-hidden="true">★</i>}
  {result==='timeout'&&<i className="late" aria-hidden="true">!</i>}
  {result==='neutral'&&!current&&<div className="voiceBars" aria-hidden="true"><i/><i/><i/><i/><i/></div>}
 </div>
}
