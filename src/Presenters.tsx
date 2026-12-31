import {createContext,useContext,useState} from 'react'
import {ChevronLeft,ChevronRight,Plus,Bot,Trash2} from 'lucide-react'
import type {Lang} from '../shared'
import {catalogChanged,languages,saveHost,useCatalog,type Pack} from './voiceCatalog'
import {avatars,type Avatar,type Profile,type HostSettings} from '../hostSettings'
import {silence} from './sound'
import './presenters.css'

export type Pose='idle'|'talk'|'present'|'win'
const key='buzzamosPresenters'
const chosen='selectedPresenter'
function browserProfiles():Profile[]{
 // Older profiles have a data URL. Keep the name and voice and use the original animated host.
 try{
  const rows:(Profile & {lang?:Lang;pack?:string})[]=JSON.parse(localStorage.getItem(key)||'[]')
  return rows.filter(p=>typeof p?.name==='string').map(({name,avatar,voices,lang,pack})=>({
   name,avatar:Object.hasOwn(avatars,avatar)?avatar:'gabriel',
   voices:voices??(lang&&pack?{[lang]:pack}:{})
  }))
 }catch{return []}
}
function profiles(project:Profile[]){
 return [...project,...browserProfiles().filter(p=>!project.some(q=>q.name.toLowerCase()===p.name.toLowerCase()))]
}
type Choice={id:string;name:string;avatar:Avatar;lang?:Lang;pack?:string}
const profileId=(name:string,lang:Lang)=>JSON.stringify(['profile',name,lang])
const builtIns=Object.keys(avatars) as Avatar[]
export function presenterChoices({profiles:saved,inactiveHosts=[]}:HostSettings,packs:Pack[]){
 const robots:Choice[]=builtIns.map(avatar=>({
  id:avatars[avatar],name:avatars[avatar],avatar
 }))
 const ready=new Set(packs.filter(p=>p.complete).map(p=>p.lang+':'+p.name))
 const voiced:Choice[]=[]
 for(const {name,avatar,voices} of saved){
  for(const lang of languages){
   const pack=voices[lang]
   if(pack&&ready.has(lang+':'+pack))voiced.push({id:profileId(name,lang),name,avatar,lang,pack})
  }
 }
 const active=[robots[0],...voiced,...robots.slice(1)].filter(p=>p.lang||!inactiveHosts.includes(p.avatar))
 // A recording may become unavailable after the last built-in host was disabled.
 return active.length?active:[robots[0]]
}
export function defaultChoice(list:Choice[],host:HostSettings){
 const matches=list.filter(p=>p.name===host.presenter)
 return matches.find(p=>p.lang&&host.voices[p.lang]===p.pack)??matches[0]??list[0]
}
export function PresenterSprite({avatar,name,pose,burglar=false}:{avatar:Avatar;name?:string;pose:Pose;burglar?:boolean}){
 return <div aria-label={name} aria-hidden={!name} role={name?'img':undefined}
  className={'gabriel '+pose+(burglar?' burglar':'')} data-avatar={avatar}><div/></div>
}
export const Presenter=createContext<Choice|null>(null)
export function PresenterName(){
 return <>{(useContext(Presenter)?.name||'Gabriel').toUpperCase()}</>
}
export function usePresenters(persist=true){
 const {host,packs}=useCatalog()
 const list=presenterChoices({...host,profiles:profiles(host.profiles)},packs)
 const initial=defaultChoice(list,host)
 const [id,setId]=useState(()=>localStorage.getItem('presenterDefault')===initial.id?localStorage.getItem(chosen):null)
 const current=list.find(p=>p.id===id)??initial
 function cycle(step:number){
  const next=list[(list.indexOf(current)+step+list.length)%list.length]
  silence()
  if(persist){
   localStorage.setItem('presenterDefault',initial.id)
   localStorage.setItem(chosen,next.id)
  }
  setId(next.id)
 }
 return {current,cycle,empty:list.length<2,list}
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
  <strong aria-live="polite">{person?.lang?<Flag lang={person.lang}/>:<Bot className="presenterFlag" role="img" aria-label={pt?'Algaraviada':'Gibberish'}/>}<span>{person?.name||'Gabriel'}</span></strong>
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
 const {packs,host,writable}=useCatalog()
 const list=profiles(host.profiles)
 const [saving,setSaving]=useState(false)
 const [editing,edit]=useState<number>()
 const [avatar,setAvatar]=useState<Avatar|''>('')
 const [name,setName]=useState('')
 const [voices,setVoices]=useState<Profile['voices']>({})
 const [error,setError]=useState('')
 const t=(en:string,port:string)=>pt?port:en
 const automatic=t('No pack','Sem pacote')
 const duplicate=[{name:'Gabriel'},...list.filter((_,i)=>i!==editing)].some(p=>p.name.toLowerCase()===name.trim().toLowerCase())
 const choices=presenterChoices(host,packs)
 const locked=saving||editing!==undefined
 async function changePresenters(next:HostSettings,removed?:string){
  setSaving(true)
  setError('')
  try{
   const available=presenterChoices(next,packs)
   const current=defaultChoice(choices,host)
   const selected=available.find(p=>p.id===current.id)??available[0]
   if(!selected.lang&&next.inactiveHosts?.includes(selected.avatar)){
    next.inactiveHosts=next.inactiveHosts.filter(id=>id!==selected.avatar)
   }
   if(selected.id!==current.id||next.presenter===removed||!available.some(p=>p.name===next.presenter)){
    next.presenter=selected.name
    next.voices={en:'','pt-PT':''}
    if(selected.lang)next.voices[selected.lang]=selected.pack??''
   }
   await saveHost(next)
  }catch{setError(t('Could not update presenters.','Não foi possível atualizar os apresentadores.'));return false}
  finally{setSaving(false)}
  return true
 }
 async function removeProfile(p:Profile,local:boolean){
  if(!confirm(t('Delete presenter "'+p.name+'"? Voice packs will be kept.','Eliminar o apresentador "'+p.name+'"? Os pacotes de voz serão mantidos.')))return
  if(!local&&!await changePresenters({...host,profiles:host.profiles.filter(item=>item!==p)},p.name))return
  localStorage.setItem(key,JSON.stringify(browserProfiles().filter(item=>item.name.toLowerCase()!==p.name.toLowerCase())))
  if(local)await catalogChanged()
 }
 function start(i:number){
  const p=list[i]
  setName(p?.name||'');setAvatar(p?.avatar||'');setError('')
  setVoices(p?.voices??{})
  edit(i)
 }
 return <section className="presenterLibrary">
  <div className="packsTitle"><h2>{t('Presenters','Apresentadores')}</h2>
   {editing===undefined&&<button className="primary" disabled={saving} onClick={()=>start(list.length)}><Plus/>{t('New presenter','Novo apresentador')}</button>}
  </div>
  <h3>{t('Built-in presenters','Apresentadores de origem')}</h3>
  <div className="builtInList">{builtIns.map(id=>{
   const active=choices.some(p=>!p.lang&&p.avatar===id)
   return <button key={id} role="switch" aria-label={avatars[id]} aria-checked={active}
    disabled={locked||!writable||(active&&choices.length===1)}
    onClick={()=>{
     const inactiveHosts=builtIns.filter(other=>other===id?active:!choices.some(p=>!p.lang&&p.avatar===other))
     void changePresenters({...host,inactiveHosts})
    }}>
    <PresenterSprite avatar={id} pose="idle"/>
    <span><b>{avatars[id]}</b><span>{t('Gibberish','Algaraviada')}</span>
     <span className="hostState">{active?t('Active','Ativo'):t('Inactive','Inativo')}</span></span>
   </button>
  })}</div>
  {choices.length===1&&!choices[0].lang&&<p>{t('Keep one presenter active until a custom presenter has a complete voice pack.','Mantém um apresentador ativo até um apresentador personalizado ter um pacote de voz completo.')}</p>}
  {editing===undefined&&error&&<p role="alert">{error}</p>}
  <h3>{t('Custom presenters','Apresentadores personalizados')}</h3>
  <p>{t('Assign a complete voice pack to appear on the home screen. Each linked language shows the presenter’s name and its flag.','Associa um pacote de voz completo para o apresentador aparecer no menu principal. Cada idioma associado mostra o nome do apresentador e a respetiva bandeira.')}</p>
  {editing!==undefined&&<form className="newPack profileForm" onSubmit={async e=>{
   e.preventDefault()
   if(!avatar||!name.trim()||duplicate||saving||!writable)return
   const previous=list[editing]?.name
   const next=host.profiles.slice()
   next[Math.min(editing,next.length)]={voices,name:name.trim(),avatar}
   setSaving(true)
   try{
    await saveHost({...host,profiles:next,presenter:host.presenter===previous?name.trim():host.presenter})
    if(previous){
     localStorage.setItem(key,JSON.stringify(browserProfiles().filter(p=>p.name!==previous)))
     for(const lang of languages){
      if(localStorage.getItem(chosen)===profileId(previous,lang))localStorage.setItem(chosen,profileId(name.trim(),lang))
     }
    }
    edit(undefined)
   }catch{setError(t('Could not save this presenter to the project.','Não foi possível guardar o apresentador no projeto.'))}
   finally{setSaving(false)}
  }}>
   <AvatarGallery pt={pt} avatar={avatar} choose={setAvatar}/>
   <label>{t('Presenter name','Nome do apresentador')}<input maxLength={24} required value={name} onChange={e=>setName(e.target.value)}/></label>
   {languages.map(lang=><label key={lang}>{t('Voice pack','Pacote de voz')} · {lang==='en'?'EN':'PT'}
    <select value={voices[lang]||''} onChange={e=>setVoices({...voices,[lang]:e.target.value})}>
     <option value="">{automatic}</option>
     {packs.filter(p=>p.lang===lang&&p.complete).map(p=><option key={p.name}>{p.name}</option>)}
    </select>
   </label>)}
   <button className="primary" disabled={!avatar||!name.trim()||duplicate||!writable||saving}>{t('Save presenter','Guardar apresentador')}</button>
   <button type="button" disabled={saving} onClick={()=>edit(undefined)}>{t('Cancel','Cancelar')}</button>
   {(error||duplicate)&&<p role="alert">{error||t('Name already used','Nome já utilizado')}</p>}
  </form>}
  <div className="profileList">{list.map((p,i)=><article key={p.name}>
   <button disabled={locked} onClick={()=>start(i)}>
   <PresenterSprite avatar={p.avatar} pose="present"/><span><b>{p.name}</b><br/>{languages.map(lang=><span key={lang}><Flag lang={lang}/> {p.voices[lang]||automatic}<br/></span>)}
   {i>=host.profiles.length&&<small>{t('Browser only','Apenas no navegador')}</small>}</span>
   </button>
   <button className="removeProfile" disabled={locked||(!writable&&i<host.profiles.length)}
    aria-label={t('Delete presenter ','Eliminar apresentador ')+p.name} onClick={()=>void removeProfile(p,i>=host.profiles.length)}>
    <Trash2/>{t('Delete','Eliminar')}
   </button>
  </article>)}</div>
 </section>
}
