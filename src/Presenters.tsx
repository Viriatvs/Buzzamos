import {createContext,useContext,useState} from 'react'
import {ChevronLeft,ChevronRight,Plus} from 'lucide-react'
import type {Lang} from '../shared'
import {languages,useCatalog} from './voiceCatalog'
import {silence} from './sound'
import './presenters.css'

const avatars={gabriel:'Gabriel',ines:'Inês',amadeu:'Amadeu',faisca:'Faísca'} as const
type Avatar=keyof typeof avatars
export type Pose='idle'|'talk'|'present'|'win'
type Profile={name:string;avatar:Avatar;lang:Lang;pack:string}
const key='buzzamosPresenters'
const chosen='selectedPresenter'
function profiles():Profile[]{
 // Older profiles have a data URL. Keep the name and voice and use the original animated host.
 const rows:Profile[]=JSON.parse(localStorage.getItem(key)||'[]')
 return rows.map(p=>Object.hasOwn(avatars,p.avatar)?p:{...p,avatar:'gabriel'})
}
export function PresenterSprite({avatar,name,pose,burglar=false}:{avatar:Avatar;name?:string;pose:Pose;burglar?:boolean}){
 return <div aria-label={name} aria-hidden={!name} role={name?'img':undefined}
  className={'gabriel '+pose+(burglar?' burglar':'')} data-avatar={avatar}><div/></div>
}
export const Presenter=createContext<Profile|null>(null)
export function PresenterName(){
 return <>{(useContext(Presenter)?.name||'Gabriel').toUpperCase()}</>
}
export function usePresenters(){
 const [list]=useState(profiles)
 const [name,setName]=useState(()=>localStorage.getItem(chosen))
 const index=list.findIndex(p=>p.name===name)+1
 const current=list[index-1]??null
 function cycle(step:number){
  const next=(index+step+list.length+1)%(list.length+1)
  silence()
  const value=list[next-1]?.name||''
  localStorage.setItem(chosen,value)
  setName(value)
 }
 return {current,cycle,empty:!list.length}
}
function Flag({lang}:{lang:Lang}){
 const pt=lang==='pt-PT'
 return <svg className="presenterFlag" viewBox="0 0 30 20" role="img" aria-label={pt?'Português':'English'}>
  {pt?<><path fill="#ef253f" d="M0 0H30V20H0Z"/><path fill="#087649" d="M0 0H12V20H0Z"/>
   <circle cx="12" cy="10" r="5" fill="#fed342"/><path fill="white" stroke="#cf2339" d="M9 7H15V11Q12 16 9 11Z"/><circle fill="#16449a" cx="12" cy="10" r="1.4"/></>:
   <><path fill="#19377b" d="M0 0H30V20H0Z"/><path stroke="white" strokeWidth="4" d="M0 0L30 20M0 20L30 0"/><path stroke="#d02040" strokeWidth="1.6" d="M0 0L30 20M0 20L30 0"/>
    <path stroke="white" strokeWidth="7" d="M15 0V20M0 10H30"/><path stroke="#d02040" strokeWidth="4" d="M15 0V20M0 10H30"/></>}
 </svg>
}
export function PresenterPicker({pt,cycle,empty}:{pt:boolean;cycle:(n:number)=>void;empty:boolean}){
 const person=useContext(Presenter)
 return <div className="presenterPicker">
  <button disabled={empty} aria-label={pt?'Apresentador anterior':'Previous presenter'} onClick={()=>cycle(-1)}><ChevronLeft/></button>
  <strong aria-live="polite"><Flag lang={person?.lang??(pt?'pt-PT':'en')}/><span>{person?.name||'Gabriel'}</span></strong>
  <button disabled={empty} aria-label={pt?'Apresentador seguinte':'Next presenter'} onClick={()=>cycle(1)}><ChevronRight/></button>
 </div>
}
function AvatarGallery({pt,avatar,choose}:{pt:boolean;avatar:Avatar|'';choose:(avatar:Avatar)=>void}){
 const [pose,setPose]=useState<Pose>('present')
 const [burglar,disguise]=useState(false)
 const poses:Record<Pose,string>=pt?{idle:'Em espera',talk:'A falar',present:'A apresentar',win:'Vitória'}:
  {idle:'Idle',talk:'Speaking',present:'Presenting',win:'Victory'}
 return <div className="avatarGallery">
  <div className="avatarStage">
   <PresenterSprite key={pose} avatar={avatar||'gabriel'} pose={pose} burglar={burglar}/>
  </div>
  <div className="avatarControls">
   <small>{pt?'Escolhe um avatar':'Choose an avatar'}</small>
   <div className="avatarChoices">
    {(Object.keys(avatars) as Avatar[]).map(id=><button type="button" key={id}
     aria-pressed={avatar===id} onClick={()=>choose(id)}>
     <PresenterSprite avatar={id} pose="idle"/>{avatars[id]}
    </button>)}
   </div>
   <small>{pt?'Testar animações':'Preview animations'}</small>
   <div className="poseChoices">
    {(Object.keys(poses) as Pose[]).map(id=><button type="button" key={id}
     aria-pressed={id===pose} onClick={()=>setPose(id)}>{poses[id]}</button>)}
   </div>
   <label className="previewBurglar"><input type="checkbox" checked={burglar} onChange={e=>disguise(e.target.checked)}/>
    {pt?'Disfarce de Rouba Pontos':'Point Stealer disguise'}</label>
  </div>
 </div>
}
export function PresenterLibrary({pt}:{pt:boolean}){
 const {packs}=useCatalog()
 const [list,update]=useState(profiles)
 const [editing,edit]=useState<number>()
 const [avatar,setAvatar]=useState<Avatar|''>('')
 const [name,setName]=useState('')
 const [voice,setVoice]=useState('')
 const [error,setError]=useState('')
 const t=(en:string,port:string)=>pt?port:en
 const speech=t('Gibberish','Algaraviada')
 const options=languages.flatMap(lang=>['',...packs.filter(p=>p.lang===lang&&p.complete).map(p=>p.name)].map(pack=>({lang,pack})))
 const selected=options.find(o=>JSON.stringify(o)===voice)
 const duplicate=[{name:'Gabriel'},...list.filter((_,i)=>i!==editing)].some(p=>p.name.toLowerCase()===name.trim().toLowerCase())
 function start(i:number){
  const p=list[i]
  setName(p?.name||'');setAvatar(p?.avatar||'');setError('')
  setVoice(p?JSON.stringify({lang:p.lang,pack:p.pack}):'')
  edit(i)
 }
 return <section className="presenterLibrary">
  <div className="packsTitle"><h2>{t('Presenters','Apresentadores')}</h2>
   {editing===undefined&&<button className="primary" onClick={()=>start(list.length)}><Plus/>{t('New presenter','Novo apresentador')}</button>}
  </div>
  <p>{t('Saved in this browser. Each presenter speaks one language.','Guardados neste navegador. Cada apresentador fala um só idioma.')}</p>
  {editing!==undefined&&<form className="newPack profileForm" onSubmit={e=>{
   e.preventDefault()
   if(!selected||!avatar||!name.trim()||duplicate)return
   const next=list.slice()
   next[editing]={...selected,name:name.trim(),avatar}
   try{
    localStorage.setItem(key,JSON.stringify(next))
    if(list[editing]?.name===localStorage.getItem(chosen))localStorage.setItem(chosen,name.trim())
    update(next);edit(undefined)
   }catch{setError(t('Not enough browser storage.','Espaço insuficiente no navegador.'))}
  }}>
   <AvatarGallery pt={pt} avatar={avatar} choose={setAvatar}/>
   <label>{t('Presenter name','Nome do apresentador')}<input maxLength={24} required value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>{t('Voice pack','Pacote de voz')}<select required value={selected?voice:''} onChange={e=>setVoice(e.target.value)}>
    <option value="" disabled>{t('Choose a voice','Escolhe uma voz')}</option>
    {options.map(o=><option key={JSON.stringify(o)} value={JSON.stringify(o)}>{o.lang==='en'?'EN':'PT'} · {o.pack||speech}</option>)}
   </select></label>
   <button className="primary" disabled={!selected||!avatar||!name.trim()||duplicate}>{t('Save presenter','Guardar apresentador')}</button>
   <button type="button" onClick={()=>edit(undefined)}>{t('Cancel','Cancelar')}</button>
   {(error||duplicate)&&<p role="alert">{error||t('Name already used','Nome já utilizado')}</p>}
  </form>}
  <div className="profileList">{list.map((p,i)=><button key={p.name} disabled={editing!==undefined} onClick={()=>start(i)}>
   <PresenterSprite avatar={p.avatar} pose="present"/><span><b>{p.name}</b><br/><Flag lang={p.lang}/> {p.pack||speech}</span>
  </button>)}</div>
 </section>
}
