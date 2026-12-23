import type {Lang} from '../shared'
import {selectPack,useCatalog} from './voiceCatalog'
import {silence} from './sound'

export function VoiceSelector({lang,pt}:{lang:Lang;pt:boolean}){
 const {packs,selection}=useCatalog()
 const title=lang==='en'?'English':'Português'
 return <label className="voiceSelector">
  <span>{title}</span>
  <select aria-label={(pt?'Voz':'Voice')+' · '+title} value={selection[lang]} onChange={e=>{
   silence()
   selectPack(lang,e.target.value)
  }}>
   <option value="">{pt?'Voz automática':'Automatic voice'}</option>
   {packs.filter(p=>p.lang===lang&&p.complete).map(p=><option key={p.name} value={p.name}>{p.name}</option>)}
  </select>
 </label>
}
