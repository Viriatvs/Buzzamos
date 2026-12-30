import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {BubbleSettings} from '../shared'
import './bubble.css'

export function Bubble({text}:{text:string}){
 const ref=useRef<HTMLElement>(null)
 useLayoutEffect(()=>{
  const el=ref.current!
  function fit(){
   let size=el.clientWidth*.14
   el.style.fontSize=size+'px'
   while(size>6&&(el.scrollHeight>el.clientHeight||el.scrollWidth>el.clientWidth)){
    size-=.5
    el.style.fontSize=size+'px'
   }
  }
  const observer=new ResizeObserver(fit)
  observer.observe(el)
  fit()
  void document.fonts.ready.then(fit)
  return ()=>observer.disconnect()
 },[text])
 return <div className="comicBubble" key={text}>
  <svg aria-hidden="true" viewBox="0 0 200 112" preserveAspectRatio="none">
   <path fill="#fff9df" stroke="#210938" strokeWidth="5" strokeLinejoin="round" d="M161 88 Q198 78 195 47 Q192 4 100 4 Q5 4 5 49 Q5 100 133 94 Q153 110 193 108 Q171 102 161 88Z"/>
   <path fill="none" stroke="#ffcd5c" strokeWidth="5" strokeLinecap="round" d="M19 54 Q24 85 109 85"/>
  </svg>
  <strong ref={ref}>{text}</strong>
 </div>
}

export default function HomeBubble({pt}:{pt:boolean}){
 const [config,setConfig]=useState<BubbleSettings>()
 const [paused,setPaused]=useState(false)
 const [index,setIndex]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  fetch('/api/bubbles',{signal:controller.signal}).then(r=>r.ok?r.json():undefined).then(setConfig).catch(()=>{})
  return ()=>controller.abort()
 },[])
 const lines=config?.[pt?'pt-PT':'en']??[]
 useEffect(()=>{
  if(paused||lines.length<2)return
  const timer=setInterval(()=>setIndex(i=>i+1),6500)
  return ()=>clearInterval(timer)
 },[lines.length,paused])
 const phrase=lines[index%lines.length]
 if(!phrase)return null
 const content=<Bubble text={phrase.text}/>
 return <div className="homeBubble" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
  onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
  {phrase.url?<a href={phrase.url} target="_blank" rel="noopener noreferrer">{content}</a>:content}
 </div>
}
