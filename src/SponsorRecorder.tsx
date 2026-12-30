import {useEffect,useRef,useState} from 'react'
import {Mic,Square} from 'lucide-react'

type Props={pt:boolean,label:string,limit:number,add:(file:File)=>Promise<boolean>}

export default function SponsorRecorder({pt,label,limit,add}:Props){
 const t=(en:string,port:string)=>pt?port:en
 const dialog=useRef<HTMLDialogElement>(null)
 const active=useRef<MediaRecorder>()
 const attempt=useRef(0)
 const [elapsed,time]=useState(0)
 const [state,set]=useState<'request'|'recording'|'review'|'saving'|'error'>('request')
 const [clip,review]=useState<{file:File,url:string}>()
 const [error,warn]=useState('')
 function release(){
  attempt.current++
  const rec=active.current
  active.current=undefined
  if(rec?.state==='recording')rec.stop()
  rec?.stream.getTracks().forEach(track=>track.stop())
 }
 useEffect(()=>()=>release(),[])
 useEffect(()=>()=>{if(clip)URL.revokeObjectURL(clip.url)},[clip])
 useEffect(()=>{
  if(state!=='recording')return
  const start=performance.now()
  const clock=setInterval(()=>time((performance.now()-start)/1000),100)
  const end=setTimeout(stop,limit*1000)
  return ()=>{clearInterval(clock);clearTimeout(end)}
 },[state,limit])
 function stop(){
  if(active.current?.state==='recording')active.current.stop()
 }
 function close(){
  release()
  review(undefined)
  dialog.current?.close()
 }
 async function record(){
  release()
  const id=attempt.current
  review(undefined);warn('');time(0);set('request')
  if(!dialog.current?.open)dialog.current?.showModal()
  const failed=()=>{
   if(id!==attempt.current)return
   release()
   set('error')
   warn(t('Check microphone access and use HTTPS or localhost. You can also upload a clip.',
    'Verifica o acesso ao microfone e usa HTTPS ou localhost. Também podes enviar um ficheiro.'))
  }
  try{
   const formats=['audio/webm','audio/ogg','audio/mp4']
   const mimeType=formats.find(type=>MediaRecorder.isTypeSupported(type))
   if(!mimeType)return failed()
   const stream=await navigator.mediaDevices.getUserMedia({audio:true})
   const free=()=>stream.getTracks().forEach(track=>track.stop())
   if(id!==attempt.current){free();return}
   let rec:MediaRecorder
   try{rec=new MediaRecorder(stream,{mimeType})}catch{free();return failed()}
   active.current=rec
   const parts:Blob[]=[]
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
   rec.onerror=failed
   rec.onstop=()=>{
    free()
    if(id!==attempt.current)return
    active.current=undefined
    if(!parts.length)return failed()
    const ext=mimeType==='audio/mp4'?'m4a':mimeType.split('/')[1]
    const file=new File(parts,'sponsor.'+ext,{type:mimeType})
    review({file,url:URL.createObjectURL(file)})
    set('review')
   }
   rec.start()
   set('recording')
  }catch{failed()}
 }
 async function keep(){
  if(!clip)return
  set('saving')
  if(await add(clip.file))close()
  else {set('review');warn(t('Upload failed. Try again.','Erro de envio. Tenta novamente.'))}
 }
 return <>
  <button type="button" className="spotMic" onClick={record}><Mic size={18}/>{t('Record','Gravar')}</button>
  <dialog ref={dialog} className="spotRecorder" aria-label={t('Sponsor recording','Gravação de patrocínio')}
   onCancel={e=>{e.preventDefault();if(state!=='saving')close()}}>
   <h2>{label}</h2>
   {state==='request'&&<p>{t('Waiting for microphone access…','A aguardar acesso ao microfone…')}</p>}
   {state==='recording'&&<button type="button" className="spotMic" onClick={stop}>
    <Square size={16} fill="currentColor"/>{t('Stop','Parar')} · {elapsed.toFixed(1)} / {limit} s
   </button>}
   {clip&&<><audio controls src={clip.url}/>
    <p>{t('Choose Use recording, then Save to publish it.','Escolhe Usar gravação e depois Guardar para publicar.')}</p></>}
   {error&&<p role="alert">{error}</p>}
   <div>
    {state==='review'&&<button type="button" onClick={keep}>{t('Use recording','Usar gravação')}</button>}
    {(state==='review'||state==='error')&&<button type="button" onClick={record}>{t('Record again','Gravar novamente')}</button>}
    <button type="button" disabled={state==='saving'} onClick={close}>{t('Cancel','Cancelar')}</button>
   </div>
  </dialog>
 </>
}
