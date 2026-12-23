import {ArrowLeft, Images, Play, Settings2, Shuffle, Trophy} from 'lucide-react'
import {modes, multiplayerOnly, pictureMode, pictureModes, type Regular} from '../shared'
import {modeName} from './Lobby'
import './modeGuide.css'

export default function ModeGuide({pt}:{pt:boolean}){
 const t=(en:string,ptText:string)=>pt?ptText:en
 const rounds=Object.keys(modes) as Regular[]
 const presets=[
  {Icon:Play,title:'Casual',text:t('Start with Point Builder, then race the clock in Fastest Finger.','Começa com Soma Pontos e depois joga contra o relógio em Dedo Veloz.')},
  {Icon:Shuffle,title:t('Classic','Clássico'),text:t('Play three random rounds, then Pass the Bomb or Point Stealer, followed by one more random round.','Joga três rondas aleatórias, depois Passa a Bomba ou Rouba Pontos e mais uma ronda aleatória.')},
  {Icon:Images,title:"Pictor'a'ma",text:t('Play all six picture rounds. Spot details, identify images and time your buzz.','Joga as seis rondas de imagens. Repara nos pormenores, identifica as imagens e prime o botão no momento certo.')},
  {Icon:Settings2,title:t('Custom','Personalizado'),text:t('Choose the rounds, their order, the number of questions and the time to answer.','Escolhe as rondas, a ordem, o número de perguntas e o tempo de resposta.')}
 ]
 const groups=[
  {title:t('Quiz rounds','Rondas de perguntas'),items:rounds.filter(m=>!pictureMode(m)&&!multiplayerOnly(m))},
  {title:t('Picture rounds','Rondas de imagens'),items:pictureModes},
  {title:t('Multiplayer rounds','Rondas multijogador'),items:rounds.filter(multiplayerOnly)}
 ]
 const back=<a href="/"><ArrowLeft aria-hidden/>{t('Back to home','Voltar ao início')}</a>
 return <main className="modeGuide">
  {back}
  <h1>{t('Game modes','Modos de jogo')}</h1>
  <p>{t('Choose Play solo to play five games in one category on this device. For a shared screen, create a room and pick a format below. Room games end with Time Bank.','Escolhe Jogar a solo para jogar cinco jogos de uma categoria neste dispositivo. Para partilhar o ecrã, cria uma sala e escolhe um dos formatos abaixo. Os jogos em sala terminam com Banco de Tempo.')}</p>
  <div className="guidePresets">
   {presets.map(({Icon,title,text})=><article key={title}>
    <Icon aria-hidden/><h2>{title}</h2><p>{text}</p>
   </article>)}
  </div>
  <section className="guideFinal">
   <h2><Trophy aria-hidden/>{t('Grand final','Grande final')} · {modeName('final',pt)}</h2>
   <p>{t('Every 100 points gives you one second. A correct answer stops your clock for that question. A mistake costs three extra seconds. The last player with time left wins. In a one-player room, keep answering until time runs out.','Cada 100 pontos valem um segundo. Um acerto para o relógio nessa pergunta. Um erro custa mais três segundos. Ganha o último jogador com tempo. Numa sala com um jogador, continua a responder até o tempo acabar.')}</p>
  </section>
  {groups.map(({title,items})=><section key={title}>
   <h2>{title}</h2>
   <div className="guideRounds">{items.map(m=><article key={m}>
    <h3>{modeName(m,pt)}</h3>
    <p>{modes[m][pt?3:2]}</p>
    {m==='steal'&&<small>{t('Round 4 or later','A partir da 4.ª ronda')}</small>}
    {m==='impostor'&&<small>{t('At least 3 players','Mínimo de 3 jogadores')}</small>}
   </article>)}</div>
  </section>)}
  {back}
 </main>
}
