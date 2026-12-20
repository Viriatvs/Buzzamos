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
 if(s.phase!=='reveal'||social(s.mode))return 'neutral'
 const hit=s.players.some(p=>outcome(s,p)==='hit')
 const miss=s.players.some(p=>outcome(s,p)==='miss')
 return hit?(miss?'mixed':'correct'):miss?'wrong':'timeout'
}

export function Commentator({s,pick}:{s:HostState;pick:(result:Reaction)=>Phrase}){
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
 const happy=result==='correct'||result==='mixed'
 const sad=result==='wrong'||result==='mixed'
 return <div className={'commentator '+result} data-reaction={result} data-motion={current?.phrase.motion}
   style={{'--move':current?.phrase.motion} as CSSProperties}>
  <div className="portrait">
   <div className="portraitMotion">
    <Gabriel pose={happy?'win':'talk'}/>
   </div>
  </div>
  {sad&&<i className="blunder" aria-hidden="true">×</i>}
  {happy&&<i className="sparkle" aria-hidden="true">★</i>}
  {result==='timeout'&&<i className="late" aria-hidden="true">!</i>}
  {result==='neutral'&&!current&&<div className="voiceBars" aria-hidden="true"><i/><i/><i/><i/><i/></div>}
 </div>
}
