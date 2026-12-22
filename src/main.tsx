import React,{Suspense,useCallback,useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {io} from 'socket.io-client'
import type {HostState,PhoneState,Reply,Send,Cmd,Lang} from '../shared'
import '@fontsource/outfit/latin-500.css'
import '@fontsource/outfit/latin-700.css'
import '@fontsource/outfit/latin-900.css'
import '@fontsource/press-start-2p/latin-400.css'
import './styles.css'
import Display from './Display'
import {unlock} from './sound'
import {refreshCatalog} from './voiceCatalog'
const Phone=React.lazy(()=>import('./Phone'))
const socket=io({autoConnect:false})
const route=location.pathname.replace(/\/$/,'')
const initialCode=new URLSearchParams(location.search).get('code')?.toUpperCase()||''
const role=route==='/join'?'phone':'host'
const tokenKey=(code:string)=>role==='host'?'hostToken':'phone-'+code
const home=()=>location.assign('/')
const storedLang=localStorage.getItem('lang')==='pt-PT'?'pt-PT':'en'
const request=(cmd:Cmd):Promise<Reply>=>new Promise(resolve=>{
 const failed={ok:false,error:document.documentElement.lang==='pt-PT'?'Sem ligação. Tenta novamente.':'Connection lost. Please try again.'}
 if(!socket.connected)return resolve(failed)
 socket.timeout(7500).emit('cmd',cmd,(error:Error|null,result:Reply)=>resolve(error?failed:result))
})
function App(){
 const [lang,setLang]=useState<Lang>(storedLang)
 const [connected,setConnected]=useState(false)
 const [host,setHost]=useState<HostState|null>(null)
 const [phone,setPhone]=useState<PhoneState|null>(null)
 const [replaced,setReplaced]=useState(false)
 const [lost,setLost]=useState('')
 const [restoring,setRestoring]=useState(!!initialCode && !!localStorage.getItem(tokenKey(initialCode)))
 const currentLang=host?.settings.lang||phone?.settings.lang||lang
 document.documentElement.lang=currentLang
 const send=useCallback<Send>(async cmd=>{
  const reply=await request(cmd)
  if(reply.ok && reply.token && (cmd.type==='join'||cmd.type==='replace'||cmd.type==='create')){
   const code=reply.code || ('code' in cmd?cmd.code:'')
   localStorage.setItem(tokenKey(code),reply.token)
   history.replaceState(null,'','/'+(role==='host'?'room':'join')+'?code='+code)
  }
  return reply
 },[])
 useEffect(()=>{
  socket.on('host',setHost);socket.on('phone',setPhone)
  socket.on('disconnect',()=>setConnected(false))
  socket.on('replaced',()=>{
   if(role==='phone')localStorage.removeItem(tokenKey(new URLSearchParams(location.search).get('code')||''))
   setReplaced(true)
  })
  socket.on('connect',async()=>{
   const code=new URLSearchParams(location.search).get('code')?.toUpperCase()
   const token=code&&localStorage.getItem(tokenKey(code))
   if(code&&token){
    const reply=await request({type:'restore',code,role,token})
    if(!reply.ok){
     if(role==='phone'){setPhone(null);localStorage.removeItem(tokenKey(code))}
     else setLost(reply.error||'Room closed')
    }else if(reply.token)localStorage.setItem(tokenKey(code),reply.token)
   }
   setRestoring(false)
   setConnected(socket.connected)
  })
  socket.connect()
  if(role==='host'){
   document.addEventListener('pointerdown',unlock)
   document.addEventListener('keydown',unlock)
  }
  return ()=>{socket.removeAllListeners();socket.disconnect()}
 },[])
 const loading=<div className="connecting">{lang==='en'?'Connecting…':'A ligar…'}</div>
 if(restoring)return loading
 if(role==='phone')return <Suspense fallback={loading}><Phone {...{state:phone,initialCode,lang,send,connected,replaced,home}}/></Suspense>
 if(lost||replaced)return <div className="connecting"><p>{lost||(lang==='en'?'Display moved to another tab':'Ecrã aberto noutro separador')}</p><a href="/">Buzz’a-mos</a></div>
 return <Display {...{host,connected,send,home}} lang={currentLang} setLang={value=>{setLang(value);localStorage.setItem('lang',value)}}/>
}
const Library=React.lazy(()=>import('./Library'))
const GabrielStudio=React.lazy(()=>import('./GabrielStudio'))
async function render(){
 if(route==='/modes'){
  const {default:ModeGuide}=await import('./ModeGuide')
  document.documentElement.lang=storedLang
  createRoot(document.getElementById('root')!).render(<ModeGuide pt={storedLang==='pt-PT'}/>)
  return
 }
 if(role==='host'&&route!=='/library')await refreshCatalog().catch(()=>{})
 createRoot(document.getElementById('root')!).render(['/presenter','/gabriel'].includes(route)?<Suspense><GabrielStudio initial={storedLang}/></Suspense>:route==='/library'?<Suspense><Library initial={storedLang}/></Suspense>:<App/>)
}
void render()
