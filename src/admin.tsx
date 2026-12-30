import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowLeft,ArrowRight,ChartColumn,BookOpen,FileArchive,Gamepad2,History,MessageCircle,Mic,Monitor} from 'lucide-react'
import '@fontsource/outfit/latin-500.css'
import '@fontsource/outfit/latin-700.css'
import '@fontsource/outfit/latin-900.css'
import '@fontsource/press-start-2p/latin-400.css'
import './styles.css'
import './library.css'
import './admin.css'
import {PresenterSprite} from './Presenters'
import {refreshCatalog,restrictVoiceLibrary} from './voiceCatalog'
import {useVoiceAccount} from './voicePack'
import Host from './HostStudio'
import Library from './Library'
import ImportPage from './ImportPage'
import SponsorManager from './SponsorManager'
import GameConfig from './GameConfig'
import GameHistory from './GameHistory'
import BubbleEditor from './BubbleEditor'
import Rotation from './Rotation'

const initial=localStorage.getItem('lang')==='pt-PT'?'pt-PT':'en'
const route=location.pathname.replace(/\/$/,'').toLowerCase()
const root=createRoot(document.getElementById('root')!)

type Role='admin'|'questions'|'voices'
function Admin({role}:{role:Role}){
 const [pt,setPt]=useState(initial==='pt-PT')
 const t=(en:string,port:string)=>pt?port:en
 const pages=[
  {href:'/admin/capacity/',Icon:Monitor,name:t('Server capacity','Capacidade do servidor'),description:t('Monitor rooms, waiting groups and server health. Password required.','Vê as salas, a fila e o estado do servidor. Requer palavra-passe.')},
  {href:'/game-history',Icon:History,name:t('Game history','Histórico de partidas'),description:t('See completed games, duration and host location.','Consulta as partidas concluídas, a duração e a localização do anfitrião.')},
  {href:'/bubbles',Icon:MessageCircle,name:t('Speech bubble','Balão de fala'),description:t('Edit the messages shown beside the presenter on the home screen.','Edita as mensagens do apresentador no ecrã inicial.')},
  {href:'/sponsors',Icon:Monitor,name:t('Sponsors','Patrocinadores'),description:t('Manage commercial breaks, sponsor audio and results.','Gere intervalos, áudio de patrocínio e resultados.')},
  {href:'/host',Icon:Mic,name:t('Host','Apresentador'),description:t('Choose a presenter, set voices and record phrases.','Escolhe o apresentador, configura as vozes e grava frases.')},
  {href:'/library',Icon:BookOpen,name:t('Library','Biblioteca'),description:t('Edit questions, pictures and categories.','Edita perguntas, imagens e categorias.')},
  {href:'/import',Icon:FileArchive,name:t('Import','Importar'),description:t('Download Creator or review and import a ZIP.','Descarrega o Creator ou revê e importa um ZIP.')},
  {href:'/rotation',Icon:ChartColumn,name:t('Question rotation','Rotação de perguntas'),description:t('View usage and adjust how soon questions can return.','Consulta as estatísticas e define o intervalo entre repetições.')},
  {href:'/game_config',Icon:Gamepad2,name:t('Game config','Configurar jogos'),description:t('Set question timers, option pacing and game explanations.','Define os tempos das perguntas e das opções e edita as regras de cada jogo.')}
 ]
 return <main className="lib admin"><div className="libwrap">
  <nav><a href="/"><ArrowLeft size={18}/>Buzz’a-mos</a>
   <form action="/api/admin/logout" method="post"><button>{t('Log out','Terminar sessão')}</button></form>
   <button onClick={()=>{
    const next=pt?'en':'pt-PT'
    document.documentElement.lang=next
    localStorage.setItem('lang',next)
    setPt(!pt)
   }}>{pt?'EN':'PT'}</button>
  </nav>
  <header>
   <div><small><Monitor size={18}/>{t('BUZZ’A-MOS','BUZZ’A-MOS')}</small><h1>Admin</h1></div>
   <div className="adminCast" aria-hidden="true">
    <PresenterSprite avatar="ines" pose="idle"/><PresenterSprite avatar="gabriel" pose="present"/><PresenterSprite avatar="bruno" pose="idle"/>
   </div>
  </header>
  <section className="adminLinks">
   {pages.filter(p=>role==='admin'||p.href===(role==='questions'?'/library':'/host')).map(({href,Icon,name,description})=><a href={href} key={href} aria-label={name}>
    <Icon aria-hidden="true" size={32}/><strong>{name}<ArrowRight/></strong><span>{role==='questions'?t('Add and edit your questions.','Adiciona e edita as tuas perguntas.'):role==='voices'?t('Create and edit your voice packs.','Cria e edita os teus pacotes de voz.'):description}</span>
   </a>)}
  </section>
 </div></main>
}

async function render(){
 document.documentElement.lang=initial
 const response=await fetch('/api/admin/session')
 if(!response.ok)throw Error()
 const {role,name}:{role:Role;name:string}=await response.json()
 if(role==='voices'){
  restrictVoiceLibrary()
  useVoiceAccount(name)
 }
 if(route==='/sponsors'){
  document.title='Sponsors · Buzz’a-mos'
  await refreshCatalog()
  root.render(<SponsorManager pt={initial==='pt-PT'}/>)
 }else if(route==='/host'){
  document.title='Host · Buzz’a-mos'
  root.render(<div className="connecting">{initial==='en'?'Loading…':'A carregar…'}</div>)
  await refreshCatalog()
  root.render(<Host initial={initial}/>)
 }else if(route==='/library'){
  document.title='Library · Buzz’a-mos'
  root.render(<Library initial={initial} contributor={role==='questions'}/>)
 }else if(route==='/import'){
  document.title='Import · Buzz’a-mos'
  root.render(<ImportPage initial={initial}/>)
 }else if(route==='/bubbles'){
  document.title=initial==='en'?'Speech bubble':'Balão de fala'
  root.render(<BubbleEditor lang={initial}/>)
 }else if(route==='/game-history'){
  document.title=initial==='en'?'Game history':'Histórico de partidas'
  root.render(<GameHistory lang={initial}/>)
 }else if(route==='/rotation'){
  document.title=initial==='en'?'Question rotation':'Rotação de perguntas'
  root.render(<Rotation lang={initial}/>)
 }else if(route==='/game_config'){
  document.title='Game config · Buzz’a-mos'
  root.render(<GameConfig initial={initial}/>)
 }else root.render(<Admin role={role}/>)
}
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
void render().catch(()=>root.render(<div role="alert" className="connecting">
 {initial==='en'?'Could not open this page.':'Não foi possível abrir esta página.'} <a href="/admin">Admin</a>
</div>))
