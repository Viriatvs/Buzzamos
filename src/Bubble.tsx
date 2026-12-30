import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import type {BubblePhrase,BubbleSettings} from '../shared'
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
 useEffect(()=>{
  const controller=new AbortController()
  fetch('/api/bubbles',{signal:controller.signal}).then(r=>r.ok?r.json():undefined).then(setConfig).catch(()=>{})
  return ()=>controller.abort()
 },[])
 const lang=pt?'pt-PT':'en'
 if(!config?.enabled||!config[lang].length)return null
 return <Rotation key={lang} lines={config[lang]} durationSeconds={config.durationSeconds} randomize={config.randomize}/>
}

function shuffle(lines:BubblePhrase[],last?:BubblePhrase){
 const order=[...lines]
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1))
  ;[order[i],order[j]]=[order[j],order[i]]
 }
 if(order.length>1&&order[0]===last){
  const j=1+Math.floor(Math.random()*(order.length-1))
  ;[order[0],order[j]]=[order[j],order[0]]
 }
 return order
}

function Rotation({lines,durationSeconds,randomize}:{lines:BubblePhrase[];durationSeconds:number;randomize:boolean}){
 const [paused,setPaused]=useState(false)
 const [order,setOrder]=useState(()=>randomize?shuffle(lines):lines)
 const [index,setIndex]=useState(0)
 const phrase=order[index]
 useEffect(()=>{
  if(paused||lines.length<2)return
  const timer=setTimeout(()=>{
   const next=(index+1)%lines.length
   if(next===0&&randomize)setOrder(shuffle(lines,phrase))
   setIndex(next)
  },durationSeconds*1000)
  return ()=>clearTimeout(timer)
 },[lines,paused,index,randomize,durationSeconds,phrase])
 const content=<Bubble text={phrase.text}/>
 return <div className="homeBubble" onMouseEnter={()=>setPaused(true)} onMouseLeave={()=>setPaused(false)}
  onFocus={()=>setPaused(true)} onBlur={()=>setPaused(false)}>
  {phrase.url?<a href={phrase.url} target="_blank" rel="noopener noreferrer">{content}</a>:content}
 </div>
}
