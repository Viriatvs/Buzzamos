import {useRef,useState} from 'react'
import {Download,Upload} from 'lucide-react'

const api='/api/library/database'
const headers={'X-Library':'1'}
type Review={token:string;added:number;updates:number;categories:number;total:number;pictures:number}
export function QuestionDatabase({pt,writable,refresh}:{pt:boolean;writable:boolean;refresh:()=>void}){
 const t=(en:string,port:string)=>pt?port:en
 const input=useRef<HTMLInputElement>(null)
 const [busy,lock]=useState(false)
 const [error,warn]=useState('')
 const [message,info]=useState('')
 const [review,show]=useState<{file:File;summary:Review}>()
 const [replace,setReplace]=useState(false)
 async function run(file?:File,apply?:Review){
  lock(true);warn('');info('')
  try{
   if(!file){
    info(t('Preparing ZIP…','A preparar o ZIP…'))
    const response=await fetch(api,{headers})
    if(!response.ok)throw Error(String(response.status))
    const link=document.createElement('a')
    link.href=URL.createObjectURL(await response.blob())
    link.download='buzzamos-questions-'+new Date().toISOString().slice(0,10)+'.zip'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    info(t('Question database exported.','Base de perguntas exportada.'))
    return
   }
   if(file.size>200*1024*1024)throw Error('413')
   info(apply?t('Importing…','A importar…'):t('Checking ZIP…','A verificar o ZIP…'))
   const response=await fetch(api+(apply?'?apply='+apply.token+'&replace='+Number(replace):''),{
    method:'POST',headers:{...headers,'Content-Type':'application/zip'},body:file
   })
   if(!response.ok)throw Error(String(response.status))
   const result=await response.json()
   if(!apply){show({file,summary:result});setReplace(false);info('');return}
   show(undefined)
   info(t('Import complete','Importação concluída')+' · '+result.imported+t(' questions · ',' perguntas · ')+result.categories+t(' new categories',' novas categorias'))
   refresh()
  }catch(e){
   info('')
   const code=e instanceof Error?e.message:''
   if(code==='409')show(undefined)
   warn(code==='409'?t('Library changed. Choose the ZIP again to review.','A biblioteca mudou. Volta a escolher o ZIP.'):
    code==='423'?t('Finish active games before importing.','Termina os jogos em curso antes de importar.'):
    code==='413'?t('The database exceeds the 200 MB limit.','A base excede o limite de 200 MB.'):
    code==='422'?t('Invalid database or missing image. Choose a ZIP from Export question database.','Base inválida ou imagem em falta. Escolhe um ZIP de Exportar base de perguntas.'):
    t('Transfer failed. Check your connection and admin access.','A transferência falhou. Verifica a ligação e o acesso de administrador.'))
  }finally{lock(false)}
 }
 const r=review?.summary
 return <section className="questionDatabase" id="database">
  <div className="libactions">
   <button disabled={busy} onClick={()=>void run()}><Download size={18}/>{t('Export question database','Exportar base de perguntas')}</button>
   <button disabled={!writable||busy} onClick={()=>input.current?.click()}><Upload size={18}/>{t('Import question database','Importar base de perguntas')}</button>
   <input type="file" hidden ref={input} accept=".zip,application/zip" aria-label={t('Question database ZIP','ZIP da base de perguntas')} onChange={e=>{
    const file=e.target.files?.[0];e.target.value=''
    if(file){show(undefined);void run(file)}
   }}/>
  </div>
  <small>{t('All questions and images in one ZIP, up to 200 MB. Includes answers in both languages.','Todas as perguntas e imagens num ZIP até 200 MB. Inclui respostas nos dois idiomas.')}</small>
  {review&&r&&<div className="databaseReview">
   <strong>{review.file.name}</strong>
   <p>{r.total} {t('questions','perguntas')} · {r.pictures} {t('images','imagens')} · {r.categories} {t('new categories','novas categorias')}</p>
   <p>{r.added} {t('new','novas')} · {r.updates} {t('changed or deleted locally','alteradas ou apagadas localmente')} · {r.total-r.added-r.updates} {t('unchanged','sem alterações')}</p>
   {r.updates>0&&<label className="librow"><input type="checkbox" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)}/>
    {t('Overwrite matching questions and restore deleted questions from this ZIP','Substituir perguntas correspondentes e recuperar perguntas apagadas deste ZIP')}</label>}
   <p>{t('Questions missing from this ZIP will stay in your library.','As perguntas que não constam deste ZIP ficam na biblioteca.')}</p>
   <div className="libactions">
    <button disabled={busy} onClick={()=>{show(undefined);warn('')}}>{t('Cancel','Cancelar')}</button>
    <button className="libgold" disabled={busy||!(r.categories||r.added||replace&&r.updates)} onClick={()=>void run(review.file,r)}>
     {t('Confirm import','Confirmar importação')}</button>
   </div>
  </div>}
  {message&&<p role="status">{message}</p>}
  {error&&<p role="alert">{error}</p>}
 </section>
}
