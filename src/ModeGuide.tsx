import {ArrowLeft, Users, Play, Settings2, Shuffle, Trophy} from 'lucide-react'
import {activeModes,teamRoundMode,modeAllowed,social,defaultGame,modeGroups,modeName,type Mode,type Lang} from '../shared'
import './modeGuide.css'

export default function ModeGuide({pt,explanations}:{pt:boolean;explanations:Partial<Record<Mode,Record<Lang,string>|null>>}){
 const explanation=(mode:Mode)=>(explanations[mode]??defaultGame(mode).explanation)[pt?'pt-PT':'en']
 const t=(en:string,ptText:string)=>pt?ptText:en
 const active=(m:Mode)=>explanations[m]!==null
 const customized=Object.values(explanations).includes(null)
 const pool=activeModes().filter(active)
 const specials=pool.filter(m=>m==='bomb'||m==='steal')
 const presets=[
  {Icon:Play,title:'Casual',text:!active('point')||!active('speed')?t('Play a short set of active rounds.','Joga uma sequência curta de rondas ativas.'):t('Start with Point Builder, then race the clock in Fastest Finger.','Começa com Soma Pontos e depois joga contra o relógio em Dedo Veloz.')},
  {Icon:Shuffle,title:t('Classic','Clássico'),hidden:!specials.length||pool.length-specials.length<4,text:specials.length===1?t('Four random rounds and ','Quatro rondas aleatórias e ')+modeName(specials[0],pt):t('Play three random rounds, then Pass the Bomb or Point Stealer, followed by one more random round.','Joga três rondas aleatórias, depois Passa a Bomba ou Rouba Pontos e mais uma ronda aleatória.')},
  {Icon:Users,title:t('Teams','Equipas'),hidden:!pool.some(m=>teamRoundMode(m)&&modeAllowed(m,0)),text:t('Choose 2, 3 or 4 teams. Players join balanced teams at random. After five rounds of six questions, team points buy shared time. One randomly selected teammate answers each Time Bank question.','Escolhe 2, 3 ou 4 equipas. As equipas são equilibradas por sorteio. Após cinco rondas de seis perguntas, os pontos da equipa valem tempo em conjunto. Em cada pergunta do Banco de Tempo, um jogador da equipa é sorteado para responder.')},
  {Icon:Shuffle,title:t('5 or 10 random rounds','5 ou 10 rondas aleatórias'),text:t('Draw from active modes with a random question count for each round.','Sorteia modos ativos e o número de perguntas de cada ronda.')},
  {Icon:Settings2,title:t('Custom','Personalizado'),text:t('Pick each round or generate a random set with your choice of rounds and questions per round.','Escolhe cada ronda ou gera rondas aleatórias com o número de rondas e de perguntas por ronda que quiseres.')}
 ]
 const back=<a href="/"><ArrowLeft aria-hidden/>{t('Back to home','Voltar ao início')}</a>
 return <main className="modeGuide">
  {back}
  <h1>{t('Game modes','Modos de jogo')}</h1>
  <p>{customized?t('Choose Play solo for a single category or create a room to pick from the active modes below.','Escolhe Jogar a solo para uma categoria ou cria uma sala para escolher entre os modos ativos abaixo.'):t('Choose Play solo to play five games in one category on this device. For a shared screen, create a room and pick a format below. Room games end with Time Bank.','Escolhe Jogar a solo para jogar cinco jogos de uma categoria neste dispositivo. Para partilhar o ecrã, cria uma sala e escolhe um dos formatos abaixo. Os jogos em sala terminam com Banco de Tempo.')}</p>
  <div className="guidePresets">
   {presets.filter(p=>!p.hidden).map(({Icon,title,text})=><article key={title}>
    <Icon aria-hidden/><h2>{title}</h2><p>{text}</p>
   </article>)}
  </div>
  {active('final')&&<section className="guideFinal">
   <h2><Trophy aria-hidden/>{t('Grand final','Grande final')} · {modeName('final',pt)}</h2>
   <p>{explanation('final')}</p>
  </section>}
  {modeGroups(pt).filter(group=>group.items.some(active)).map(({title,items})=><section key={title}>
   <h2>{title}</h2>
   <div className="guideRounds">{items.filter(active).map(m=><article key={m}>
    <h3>{modeName(m,pt)}</h3>
    <p>{explanation(m)}</p>
    {m==='steal'&&<small>{t('Round 4 or later','A partir da 4.ª ronda')}</small>}
    {social(m)&&<small>{t('At least 3 players','Mínimo de 3 jogadores')}</small>}
   </article>)}</div>
  </section>)}
  {back}
 </main>
}
