import {useState} from 'react'
import type {Lang} from '../shared'
import {Gabriel} from './Art'
import './gabriel.css'
import {catalogChanged,useCatalog,type Pack} from './voiceCatalog'
import {PackLibrary} from './PackLibrary'
import {VoiceEditor} from './VoiceEditor'

export default function HostStudio({initial}:{initial:Lang}){
 const {packs,writable}=useCatalog()
 const [ui,setUI]=useState(initial)
 const [editing,edit]=useState<Pick<Pack,'lang'|'name'>>()
 const pack=packs.find(p=>p.lang===editing?.lang&&p.name===editing.name)
 return pack?<VoiceEditor pack={pack} project={{writable,refresh:catalogChanged,
  portrait:burglar=><Gabriel pose="present" burglar={burglar}/>}} back={()=>edit(undefined)}/>:<PackLibrary ui={ui} setUI={setUI} edit={edit}/>
}
