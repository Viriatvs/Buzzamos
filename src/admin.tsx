import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowLeft,ArrowRight,BookOpen,FileArchive,Mic,Monitor} from 'lucide-react'
import '@fontsource/outfit/latin-500.css'
import '@fontsource/outfit/latin-700.css'
import '@fontsource/outfit/latin-900.css'
import '@fontsource/press-start-2p/latin-400.css'
import './styles.css'
import './library.css'
import './admin.css'
import {PresenterSprite} from './Presenters'
import {refreshCatalog} from './voiceCatalog'
import Host from './HostStudio'
import Library from './Library'
import ImportPage from './ImportPage'

const initial=localStorage.getItem('lang')==='pt-PT'?'pt-PT':'en'
const route=location.pathname.replace(/\/$/,'').toLowerCase()
const root=createRoot(document.getElementById('root')!)

function Admin(){
 const [pt,setPt]=useState(initial==='pt-PT')
 const t=(en:string,port:string)=>pt?port:en
 const pages=[
  {href:'/host',Icon:Mic,name:t('Host','Apresentador'),description:t('Choose a presenter, set voices and record phrases.','Escolhe o apresentador, configura as vozes e grava frases.')},
  {href:'/library',Icon:BookOpen,name:t('Library','Biblioteca'),description:t('Edit questions, pictures and categories.','Edita perguntas, imagens e categorias.')},
  {href:'/import',Icon:FileArchive,name:t('Import','Importar'),description:t('Download Creator or review and import a ZIP.','Descarrega o Creator ou revê e importa um ZIP.')}
 ]
 return <main className="lib admin"><div className="libwrap">
  <nav><a href="/"><ArrowLeft size={18}/>Buzz’a-mos</a>
   <button onClick={()=>{
    const next=pt?'en':'pt-PT'
    document.documentElement.lang=next
    localStorage.setItem('lang',next)
    setPt(!pt)
   }}>{pt?'EN':'PT'}</button>
  </nav>
  <header>
   <div><small><Monitor size={18}/>{t('THIS COMPUTER ONLY','APENAS NESTE COMPUTADOR')}</small><h1>Admin</h1></div>
   <div className="adminCast" aria-hidden="true">
    <PresenterSprite avatar="ines" pose="idle"/><PresenterSprite avatar="gabriel" pose="present"/><PresenterSprite avatar="bruno" pose="idle"/>
   </div>
  </header>
  <section className="adminLinks">
   {pages.map(({href,Icon,name,description})=><a href={href} key={href} aria-label={name}>
    <Icon aria-hidden="true" size={32}/><strong>{name}<ArrowRight/></strong><span>{description}</span>
   </a>)}
  </section>
 </div></main>
}

async function render(){
 document.documentElement.lang=initial
 if(route==='/host'){
  document.title='Host · Buzz’a-mos'
  root.render(<div className="connecting">{initial==='en'?'Loading…':'A carregar…'}</div>)
  await refreshCatalog()
  root.render(<Host initial={initial}/>)
 }else if(route==='/library'){
  document.title='Library · Buzz’a-mos'
  root.render(<Library initial={initial}/>)
 }else if(route==='/import'){
  document.title='Import · Buzz’a-mos'
  root.render(<ImportPage initial={initial}/>)
 }else root.render(<Admin/>)
}
void render().catch(()=>root.render(<div role="alert" className="connecting">
 {initial==='en'?'Could not open this page.':'Não foi possível abrir esta página.'} <a href="/admin">Admin</a>
</div>))
