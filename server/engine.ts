import {defaultDeduction,activeModes,inCategory,categories,pictureSets,pictureMode,modes,multiplayerOnly,standardRound,optionInterval,gameTiming,type GameConfig} from '../shared'
import {inWindow,videoFile,type Spot} from '../sponsors'
import {digest} from './config'
import {pictureFrame,pictureRotation} from './pictures'
import {minQuestions,minSeconds,reelOrder,optionIndex,pictureStep,revealText,countdownPrize,picturePrize} from '../shared'
import {matches,mixGroups,type Rotation} from './content'
import {debugCount,pictureModes,reel,social,defaultPoints,answerPoints,validRoundOrder,type Regular} from '../shared'
import {randomInt, randomUUID } from "node:crypto"
import { defaults, type Cmd, type Contestant, type HostState, type Lang, type Mode, type Phase, type PhoneState, type Player, type Settings } from "../shared"
import { plan, prepare, prepareQuestion, type Bank } from "./content"
import { rules, reject, tr, shuffle, type Rules } from "./config"

interface Member extends Player {
  shields?:number;stake?:number;previous?:number;streak?:number;roundHits?:number;roundMs?:number;target?:string;order?:number
  auth:string
  disconnectedAt:number|null
  score:number
  correct:number
  responseMs:number
  delta:number
  bank:number
  outAt:number|null
  seedOrder:number
  pick:{choice:number; elapsed:number}|null
}
interface Entry {
  player:string
  choice:number|null
  elapsed:number
  correct:boolean
  points:number
  balance:number
  bank:number
  eliminated:number|null
}
interface EventRecord {
  round:number
  number:number
  mode:Mode
  question:(ReturnType<typeof prepare>&{images?:string[];order?:number[]})
  resolvedAt:number
  details?:Special
  answers:Entry[]
}
interface Special {actor?:string;note?:string;spy?:string;minority?:string;friend?:string;fuse?:number;explosion?:HostState['explosion'];elapsed?:number;votes?:number[];winners?:number[]}
interface CategoryOption {id:string;name:string;count:number}
export interface Room {
  debug?:{botAt?:number}
  games?:GameConfig
  singleDevice?:boolean
  teamFinal?:Record<number,{points:number;used:string[];actor?:string;choice?:number}>
  originalSettings?:Settings
  results?:Contestant[]
  special:Special
  code:string
  host:string
  hostGoneAt:number|null
  gameId:string
  hostOrigin?:string|null
  startedAt:number
  finishedAt:number|null
  settings:Settings
  tuning:Rules
  players:Member[]
  spotOutcome?:'skip'|'failed'|'return'
  spots?:Record<number,Spot>
  returning?:'skip'|'return'
  phase:Phase
  phaseId:string
  round:number
  number:number
  timer:number|null
  began:number
  paused:boolean
  at:number
  rotation?:Rotation
  presentations?:{id:string;at:number}[]
  used:string[]
  deck:string[]
  ballot?:{options:CategoryOption[]; chooser?:string; votes:Record<string,number>}
  selected?:{id:string;name:string;draw?:'tie'|'timeout'}
  lastCorrectColor?:number
  current:(ReturnType<typeof prepare>&{images?:string[];order?:number[];rotation?:number})|null
  log:EventRecord[]
}

// All five games accept the same four answer buttons and use the text bank.
const soloModes:Regular[]=["point","speed","countdown","leap","streak"]
const soloCount=5
function finalReserve(r:Room){
 return r.games?.final?.active===false?0:r.debug?debugCount:r.singleDevice?0:1
}
function soloCategories(bank:Bank,count:number) {
  const counts=new Map<string,number>()
  for(const q of bank.values()){
    for(const id of new Set([q.category,...q.alsoIn??[]])) counts.set(id,(counts.get(id)??0)+1)
  }
  counts.set('general',bank.size)
  return Object.fromEntries(Object.entries({...categories,...bank.customCategories})
    .filter(([id])=>id!=="all" && (counts.get(id)??0)>=soloCount*count))
}

export function createRoom(code:string, host:string, lang:Lang, at:number, singleDevice:boolean|'debug'=false, games:GameConfig={}):Room {
  const room:Room = {
    special:{},code, host, hostGoneAt:null, gameId:"", startedAt:0, finishedAt:null, games, settings:defaults(lang,games),
    tuning: {...rules}, players:[], phase:"lobby", phaseId:randomUUID(),
    round:1, number:0, timer:null, began:at, paused:false, at,
    used:[], deck:[], current:null, log:[],
  }
  if(singleDevice){
    addPlayer(room,tr(lang,"You","Tu"),"/bolt.svg",0,"").ready=true
    if(singleDevice==='debug'){
      room.debug={}
      const regular=(Object.keys(modes) as Regular[]).filter(m=>!pictureMode(m))
      room.settings.rounds=[...regular,...pictureModes].filter(m=>games[m]?.active!==false).map(mode=>({...standardRound(mode,games),count:debugCount}))
      addPlayer(room,tr(lang,"Computer","Computador"),"/cpu.svg",0,"").ready=true
    }else{
      room.settings.rounds=soloModes.filter(m=>games[m]?.active!==false).map(mode=>({...standardRound(mode,games),count:soloCount}))
    }
    room.singleDevice=true
  }
  if(!room.settings.rounds.length)reject(lang,'No active modes available for this game.','Não há modos ativos disponíveis para este jogo.')
  return room
}

export const inPlay = (room:Room) => !["lobby","podium","ended","exhausted"].includes(room.phase)
export const mode = (room:Room):Mode => room.settings.rounds[room.round-1]?.mode ?? "final"
export const teamCounts = (room:Room) =>
  Array.from({length:room.settings.teams},(_,i)=>room.players.filter(p=>p.team===i+1).length)

export function findByName(room:Room, name:string) {
  return room.players.find(p=>p.name.toLowerCase()===name.toLowerCase())
}
function smallestTeam(r:Room){
 const sizes=teamCounts(r)
 const smallest=sizes.flatMap((size,i)=>size===Math.min(...sizes)?[i+1]:[])
 return smallest[randomInt(smallest.length)]
}
function balanceLobby(r:Room){
 if(!r.settings.teamPreset)return
 for(const p of shuffle([...r.players]))if(!p.team)p.team=smallestTeam(r)
 for(;;){
  const sizes=teamCounts(r)
  if(Math.max(...sizes)-Math.min(...sizes)<=1)return
  const large=sizes.indexOf(Math.max(...sizes))+1
  const moved=shuffle(r.players.filter(p=>p.team===large))[0]
  moved.team=smallestTeam(r)
  moved.ready=false
 }
}

function ensureTeam(r:Room, team:number, member?:Member) {
  if (team<0 || team>r.settings.teams || (team!==0 && member?.team!==team && teamCounts(r)[team-1]>=4))
    reject(r.settings.lang,"Choose a team with a free spot.","Escolhe uma equipa com uma vaga.")
}

function resetScores(p:Member) {
  Object.assign(p,{score:0, correct:0, responseMs:0, bank:0, delta:0, outAt:null, seedOrder:0,
    pick:null, ready:false, ok:false, locked:false, out:false})
}
export function addPlayer(r:Room, name:string, avatar:string, team:number, auth:string) {
  const {lang,teams} = r.settings
  if (r.phase!=="lobby" || (r.singleDevice && r.players.length)) reject(lang,"Game already started.","O jogo já começou.")
  if (findByName(r,name)) reject(lang,"That name is taken.","Esse nome já está a ser usado.")
  if (r.players.length >= (teams ? teams*4 : 8)) reject(lang,"Room full.","A sala está cheia.")
  if(r.settings.teamPreset)team=smallestTeam(r)
  ensureTeam(r,team)
  const p=member(name,avatar,team,auth)
  r.players.push(p)
  return p
}
function member(name:string, avatar:string, team:number, auth:string):Member {
  return {
    id:randomUUID(), name, avatar, team, auth, connected:true, disconnectedAt:null,
    score:0, correct:0, responseMs:0, bank:0, delta:0, outAt:null, seedOrder:0,
    pick:null, ready:false, ok:false, locked:false, out:false,
  }
}

const roundOrderError=["Point Stealer is available from round 4.","Rouba Pontos está disponível a partir da 4.ª ronda."] as const

export function configure(r:Room, settings:Settings) {
  const {teams,lang} = settings
  if (r.phase!=="lobby" || r.singleDevice) reject(lang,"Settings locked.","Configuração bloqueada.")
  if (settings.rounds.some(x=>r.games?.[x.mode]?.active===false)) reject(lang,'This mode is inactive.','Este modo está inativo.')
  if (!validRoundOrder(settings.rounds)) reject(lang,...roundOrderError)
  if (r.players.length > (teams ? teams*4 : 8))
    reject(lang,"Too many players in the room.","Demasiados jogadores na sala.")
  if (!settings.teamPreset && teams && r.players.some(p=>p.team>teams))
    reject(lang,"Move players out of the removed teams first.","Primeiro, muda os jogadores das equipas a remover.")
  if (JSON.stringify(r.settings)!==JSON.stringify(settings)) {
    const redraw=settings.teamPreset&&(!r.settings.teamPreset||teams!==r.settings.teams)
    r.settings = settings
    r.players.forEach(p=>{p.ready=false; if (!teams||redraw) p.team=0})
    balanceLobby(r)
  }
}

// The random lobby ID keeps replacements stable across updates, reloads and Start.
function startSettings(r:Room):Settings {
  if(r.settings.teamPreset)return r.settings
  const solo=r.players.length===1
  const incompatible=(mode:Regular)=>solo?multiplayerOnly(mode):social(mode)
  if(!solo&&(r.players.length!==2||!r.settings.rounds.some(x=>incompatible(x.mode))))return r.settings
  const taken=new Set(r.settings.rounds.map(round=>round.mode))
  // Classic reserves Bomb and Point Stealer for its special fourth round.
  const pool=activeModes(r.games)
    .filter(m=>!incompatible(m)&&m!=='bomb'&&m!=='steal')
    .map(mode=>({mode,key:digest(r.phaseId+mode)}))
    .sort((a,b)=>a.key.localeCompare(b.key))
  const unused=pool.filter(x=>!taken.has(x.mode))
  let repeat=0
  const rounds=r.settings.rounds.flatMap(round=>{
    if(!incompatible(round.mode))return [round]
    const replacement=unused.pop()??(solo?undefined:!taken.has('bomb')&&r.games?.bomb?.active!==false?{mode:'bomb' as const}:pool[repeat++%pool.length])
    if(!replacement)return []
    taken.add(replacement.mode)
    const next=standardRound(replacement.mode,r.games)
    if(round.mode!=='bomb'&&round.seconds!==standardRound(round.mode,r.games).seconds)next.seconds=Math.max(minSeconds(next.mode),round.seconds)
    return [{...next,count:Math.max(minQuestions(next.mode),round.count)}]
  })
  return {...r.settings,teams:solo?0:r.settings.teams,rounds}
}

function blocker(r:Room, settings:Settings, inventory:ReturnType<typeof plan>) {
  const {lang, teams} = settings
  if (!validRoundOrder(settings.rounds)) return tr(lang,...roundOrderError)
  if (!settings.rounds.length&&!finalReserve(r))return tr(lang,'Choose an active mode for this player count.','Escolhe um modo ativo para este número de jogadores.')
  if (!inventory.enough) return tr(lang,"Not enough distinct questions. Shorten the rounds or broaden filters.","Faltam perguntas diferentes. Reduz as rondas ou alarga os filtros.")
  if (!r.players.length) return tr(lang,"Waiting for a player","À espera de um jogador")
  if (teams && (settings.teamPreset || r.players.length>1)){
    if(r.players.some(p=>!p.team)) return tr(lang,"Everyone must choose a team","Todos têm de escolher uma equipa")
    if(teamCounts(r).includes(0)) return tr(lang,"Every team needs a player","Cada equipa precisa de um jogador")
  }
  if (r.players.some(p=>!p.connected)) return tr(lang,"Waiting for players to reconnect","À espera que os jogadores voltem a ligar-se")
  if (r.players.some(p=>!p.ready)) return tr(lang,"Waiting for everyone to be ready","À espera que todos estejam prontos")
  return ""
}

function enter(r:Room, phase:Phase, ms?:number) {
  r.phase = phase
  r.phaseId = randomUUID()
  r.began = r.at
  r.timer = ms===undefined ? null : r.at+ms
  if(r.debug){
    delete r.debug.botAt
    if(phase==='answer'||phase==='bet'||phase==='vote'||phase==='target'){
      // Sample a visible tile on a reel. Other turns take about three seconds.
      const gap=phase==='answer'&&reel(mode(r))?interval(r):0
      const delay=gap?Math.floor((randomInt(Math.floor(duration(r)/gap))+.65)*gap):Math.min(randomInt(2200,3501),(ms??Infinity)/2)
      r.debug.botAt=r.at+Math.max(1,Math.floor(delay))
    }
  }
}
function finish(r:Room) {
  enter(r,"podium")
  r.finishedAt = r.at
}
function eliminate(r:Room,p:Member) {
  p.out=true
  p.outAt=r.at
  p.bank=0
}
const activeRound=(r:Room)=>r.settings.rounds[r.round-1]
const alive=(r:Room)=>r.players.filter(p=>!p.out)
// Each member mirrors the team's remaining time for the existing clock and reconnect views.
export function refreshTeamTurns(r:Room){
 if(!r.teamFinal||!['preview','answer'].includes(r.phase))return
 for(const [team,turn] of Object.entries(r.teamFinal)){
  const online=alive(r).filter(p=>p.team===Number(team)&&p.connected)
  if(turn.choice!==undefined||online.some(p=>p.id===turn.actor))continue
  if(!online.length){delete turn.actor;continue}
  let eligible=online.filter(p=>!turn.used.includes(p.id))
  if(!eligible.length){
   const last=turn.used.at(-1)
   turn.used=[]
   eligible=online.length>1?online.filter(p=>p.id!==last):online
  }
  turn.actor=eligible[randomInt(eligible.length)].id
  turn.used.push(turn.actor)
 }
}
const gameOver=(r:Room)=>r.teamFinal?new Set(alive(r).map(p=>p.team)).size<=1:alive(r).length<=(r.players.length===1?0:1)
const isCountdown=(m:Mode)=>m==='countdown'||m==='photoCountdown'
const isStreak=(m:Mode)=>m==='streak'||m==='photoStreak'
const running=(r:Room,p:Member)=>r.phase==="answer"&&mode(r)==="final"&&!p.out&&(r.teamFinal?r.teamFinal[p.team].choice:p.pick?.choice)!==r.current?.correct
const game=(r:Room)=>r.games?.[mode(r)]
const modeDeduction=(r:Room)=>game(r)?.deduction??defaultDeduction(mode(r))
const modePoints=(r:Room)=>game(r)?.points??defaultPoints(mode(r))
const bankPenaltyMs=(r:Room)=>(r.games?.final?.wrongAnswerSeconds??r.tuning.penaltyMs/1000)*1000
const bankSpeedPercent=(r:Room)=>r.games?.final?.bankSpeedPercent??gameTiming.bankSpeedPercent
function duration(r:Room) {
 const m=mode(r),config=game(r)
 if(m==='final')return config?config.seconds*1000:r.tuning.finalQuestionMs
 if(m==='bomb')return config?.seconds?config.seconds*1000:Infinity
 return r.tuning.regularMs||Math.max(minSeconds(m),activeRound(r).seconds)*1000
}
function openAnswers(r:Room){
 const ms=duration(r)
 enter(r,'answer',Number.isFinite(ms)?ms:undefined)
}
function showQuestion(r:Room){
 if(!r.debug)(r.presentations??=[]).push({id:r.current!.id,at:r.at})
 const delay=game(r)?.previewMs??r.tuning.previewMs
 if(delay)enter(r,'preview',delay)
 else openAnswers(r)
}
export {speedPoints} from '../shared'
const say=(r:Room,en:string,pt:string)=>tr(r.settings.lang,en,pt)
function lowest(r:Room){
 const eligible=alive(r)
 const min=Math.min(...eligible.map(p=>p.score))
 return shuffle(eligible.filter(p=>p.score===min))[0].id
}

// Reserve the chosen questions first, then any mixed remainder and future rounds.
function categoryPlan(r:Room,bank:Bank,category:string,count:number,randomize=false){
 const round=activeRound(r)
 const rounds=[{...round,category,count}]
 if(count<round.count)rounds.push({...round,count:round.count-count})
 return plan(bank,{...r.settings,rounds:[...rounds,...r.settings.rounds.slice(r.round)]},r.used,randomize,finalReserve(r),r.rotation)
}

function offerCategories(r:Room,bank:Bank){
 const round=activeRound(r)
 const labels={...pictureMode(mode(r))?pictureSets:categories,...bank.customCategories}
 const options:CategoryOption[]=[]
 const partial:CategoryOption[]=[]
 for(const id of shuffle(Object.keys(labels))){
  if(id==='all')continue
  const name=labels[id][r.settings.lang==='en'?0:1]
  if(!round){
   if(id==='general'?r.deck.length:r.deck.some(key=>inCategory(bank.get(key)!,id)))
    options.push({id,name,count:1})
  }else{
   const result=categoryPlan(r,bank,id,round.count)
   if(result.enough)options.push({id,name,count:round.count})
   else if(result.available[0])partial.push({id,name,count:Math.min(round.count-1,result.available[0])})
  }
  if(options.length===3)break
 }
 // Small pools (especially social prompts) can still offer themed opening questions.
 for(const option of partial){
  if(options.length===3)break
  while(option.count&&!categoryPlan(r,bank,option.id,option.count).enough)option.count--
  if(option.count)options.push({...option,name:option.name+say(r,' + mix',' + mistura')})
 }
 if(!options.length)return
 r.ballot={options,chooser:r.round===1?undefined:lowest(r),votes:{}}
 enter(r,'category',20000)
}

function decideCategory(r:Room,bank:Bank){
 const {options,votes}=r.ballot!
 const totals=options.map(()=>0)
 for(const choice of Object.values(votes))totals[choice]++
 const best=Math.max(...totals)
 const leader=totals.indexOf(best)
 // A split vote opens the draw to every option, including those with no votes.
 const draw=!best?'timeout':leader!==totals.lastIndexOf(best)?'tie':undefined
 const selected=options[draw?randomInt(options.length):leader]
 r.selected={id:selected.id,name:selected.name,draw}
 if(mode(r)==='final'&&selected.id==='general'){
  r.deck=mixGroups(r.deck,id=>bank.get(id)!.category,r.rotation)
 }else if(mode(r)==='final'){
  // Time Bank has no fixed length. Use the other categories only after this one runs out.
  const preferred=(id:string)=>Number(inCategory(bank.get(id)!,selected.id))
  r.deck.sort((a,b)=>preferred(b)-preferred(a))
 }else r.deck=categoryPlan(r,bank,selected.id,selected.count,true).deck
 delete r.ballot
 clearLocks(r)
 enter(r,'intro')
}

function intro(r:Room,bank:Bank){
 if(!r.singleDevice)delete r.selected
 delete r.ballot
 // Both voting modes need a third player in debug games.
 if(r.debug&&social(mode(r)))r.players.push(member(say(r,'Guest CPU','CPU extra'),'/cpu.svg',0,''))
 while(social(mode(r))&&r.players.length<3){
  r.deck.splice(0,activeRound(r).count)
  r.round++
 }
 if(mode(r)==='final'&&!finalReserve(r)){finish(r);return}
 enter(r,'intro',r.debug?r.tuning.standingsMs:undefined)
 r.current=null
 r.number=0
 r.special={}
 if(mode(r)==='final'&&r.settings.teamPreset){
  r.teamFinal={}
  for(const p of r.players){
   const team=r.teamFinal[p.team]??={points:0,used:[]}
   team.points+=p.score
  }
 }
 for(const p of r.players){
  Object.assign(p,{out:false,ok:false,locked:false,pick:null,delta:0,streak:0,stake:0,previous:0,roundHits:0,roundMs:0,shields:r.tuning.shields})
  if(r.debug&&p!==r.players[0])p.ok=true
  if(mode(r)==='final'){
   const rate=r.games?.final?.pointsPerSecond
   const points=r.teamFinal?.[p.team].points??p.score
   p.bank=Math.round(rate===undefined?points*r.tuning.msPerPoint:points*1000/rate)
   // Give both players enough time to play both questions, even at zero points.
   if(r.debug)p.bank=Math.max(p.bank,debugCount*(duration(r)*bankSpeedPercent(r)/100+bankPenaltyMs(r)))
   if(!p.bank)eliminate(r,p)
  }
 }
 if(gameOver(r))finish(r)
 else if(!r.debug&&(!activeRound(r)||activeRound(r).category==='all'))offerCategories(r,bank)
}
function targets(r:Room,p:Member){
 const m=mode(r)
 if(p.out || p.locked || !(r.phase==='vote'||r.phase==='target'&&p.id===r.special.actor))return []
 return alive(r).filter(x=>x!==p&&(m==='friend'||m==='impostor'||!x.team||x.team!==p.team))
}
const interval=(r:Room)=>optionInterval(mode(r),duration(r),game(r)?.intervalMs)
function tile(r:Room){
 const gap=interval(r),elapsed=r.at-r.began,order=r.current?.order
 if(!order)return optionIndex(elapsed,gap)
 return order[Math.min(order.length-1,Math.floor(elapsed/gap))]
}
function prize(r:Room){
 return mode(r)==='countdown'?countdownPrize(r.at-r.began,modePoints(r)):picturePrize(r.at-r.began,duration(r),modePoints(r))
}
function isAnswerer(r:Room,p:Member){
 const m=mode(r)
 if(m==='friend'||m==='bomb')return p.id===r.special.actor
 return !r.teamFinal||r.teamFinal[p.team].actor===p.id
}
function mask(r:Room,p:Member){
 if(p.out||p.locked||r.paused)return []
 const m=mode(r)
 if(r.phase==='category')return !r.ballot!.chooser||r.ballot!.chooser===p.id?r.ballot!.options.map((_,i)=>i):[]
 if(r.phase==='bet')return m==='double'?[0,1]:[0,1,2,3]
 if(r.phase!=='answer'||!isAnswerer(r,p))return []
 if(reel(m))return [0]
 if(m==='leap')return [0,1,2,3]
 return [0,1,2,3].slice(0,tile(r)+1)
}
function clearLocks(r:Room){for(const p of r.players){p.locked=false;p.target=undefined}}
// The order on the TV is also the order of play, including in team games.
function nextHolder(r:Room,id:string){
 const index=r.players.findIndex(p=>p.id===id)
 const others=r.players.slice(index+1).concat(r.players.slice(0,index))
 return others.find(p=>p.connected)??others[0]
}
function preview(r:Room,bank:Bank,extra=false){
 const m=mode(r), spec=r.special
 if(!extra){
  r.number++
  r.special={}
  if(m==='bomb'&&r.debug){
   // One question per fuse, one turn per player.
   r.special.actor=r.players[r.number-1].id
   r.special.fuse=r.at+(game(r)?.previewMs??r.tuning.previewMs)+(game(r)?.seconds?duration(r):r.tuning.regularMs||12000)
  }else if(m==='bomb'){
   const eligible=alive(r).filter(p=>p.connected)
   r.special.actor=spec.actor?nextHolder(r,spec.actor).id:shuffle(eligible.length?eligible:alive(r))[0].id
   const config=game(r)
   const min=config?.fuseMinSeconds?config.fuseMinSeconds*1000:r.tuning.fuseMin
   const max=config?.fuseMaxSeconds?config.fuseMaxSeconds*1000:r.tuning.fuseMax
   r.special.fuse=r.at+randomInt(min,max+1)
  }
 }else{
  r.special={actor:spec.actor,fuse:spec.fuse}
 }
 // Extra bomb questions must leave the scheduled cycles and later rounds intact.
 const future=extra?activeRound(r).count-r.number+r.settings.rounds.slice(r.round).reduce((n,x)=>n+x.count,0):0
 const findExtra=(category:string)=>r.deck.findIndex((id,i)=>i>=future&&matches(bank.get(id)!,{...activeRound(r),category}))
 let index=extra?findExtra(r.selected?.id??activeRound(r).category):0
 if(index<0&&r.selected)index=findExtra('all')
 const id=r.deck[index], q=bank.get(id)
 if(!id||r.used.includes(id)||(!q&&!social(m)&&!pictureMode(m))){
  r.current=null
  r.special={}
  enter(r,'exhausted')
  return
 }
 r.current=prepareQuestion(bank,id,m,r.settings.lang)
 if(pictureMode(m))r.current.rotation=pictureRotation(m)
 if(!reel(m)&&!social(m)){
  const q=r.current
  if(q.correct===r.lastCorrectColor){
   const from=q.correct, to=(from+randomInt(1,q.options.length))%q.options.length
   for(const items of [q.options,q.images]){
    if(items)[items[from],items[to]]=[items[to],items[from]]
   }
   q.correct=to
  }
  r.lastCorrectColor=q.correct
 }
 if(reel(m))r.current.order=reelOrder(r.current,Math.floor(duration(r)/interval(r)),randomInt)
 r.deck.splice(index,1)
 r.used.push(id)
 clearLocks(r)
 for(const p of r.players){p.pick=null;p.delta=0;p.stake=0}
 if(m==='impostor'){
  const online=alive(r).filter(p=>p.connected)
  r.special.spy=shuffle(online.length?online:alive(r))[0].id
  r.special.minority=randomInt(2)?'A':'B'
 }
 if(m==='friend'){
  r.special.actor=r.players[(r.number-1)%r.players.length].id
  enter(r,'target',r.tuning.targetMs)
 }else if(m==='stakes'||m==='double')enter(r,'bet',r.tuning.targetMs)
 else showQuestion(r)
 if(r.teamFinal){
  for(const turn of Object.values(r.teamFinal)){delete turn.actor;delete turn.choice}
  refreshTeamTurns(r)
 }
}
function award(p:Member,value:number){
 const actual=Math.max(-p.score,value)
 p.delta+=actual
 p.score+=actual
}
function settle(r:Room){
 const m=mode(r),q=r.current!, spec=r.special
 r.log.push({round:r.round,number:r.number,mode:m,question:q,resolvedAt:r.at,
  details:{...spec,fuse:undefined},answers:r.players.map(p=>({
    player:p.id,choice:p.pick?.choice??null,elapsed:p.pick?.elapsed??spec.elapsed??0,
    correct:p.pick?.choice===q.correct,points:p.delta,balance:p.score,bank:p.bank,eliminated:p.outAt,stake:p.stake,target:p.target
  }))})
 const readMs=game(r)?.revealMs??(m==='bomb'?Math.min(gameTiming.bombRevealMs,r.tuning.revealMs):r.tuning.revealMs)
 enter(r,'reveal',spec.explosion?r.tuning.revealMs:readMs)
}
function select(r:Room){
 const a=r.players.find(p=>p.id===r.special.actor)!
 const chosen=r.players.find(p=>p.id===a.target)
 const options=targets(r,a)
 const b=chosen??shuffle(options.filter(p=>p.connected))[0]??shuffle(options)[0]
 if(!b){settle(r);return}
 a.target=b.id
 const m=mode(r)
 const auto=chosen?'':say(r,'Auto · ','Automático · ')
 if(m==='friend'){
  r.special.friend=a.id
  r.special.actor=b.id
  r.special.note=auto+a.name+' → '+b.name
  clearLocks(r)
  showQuestion(r)
  return
 }
 if(m==='hit'){
  b.shields!--
  if(!b.shields)b.out=true
  r.special.note=auto+a.name+' → '+b.name+say(r,' −1 shield',' −1 escudo')
 }else{
  const n=Math.min(modePoints(r),b.score)
  award(a,n);award(b,-n)
  r.special.note=auto+b.name+' → '+a.name+' · '+n+' pts'
 }
 settle(r)
}
function expire(r:Room){
 const p=r.players.find(x=>x.id===r.special.actor)!
 const inReveal=r.phase==='reveal'
 const balance=p.score
 award(p,-modeDeduction(r))
 const loss=balance-p.score
 r.special.explosion={name:p.name,loss}
 delete r.special.fuse
 r.special.note=say(r,'Boom! ','Bum! ')+p.name+(loss?' −'+loss:' 0')+' pts'
 if(inReveal)r.log.pop()
 settle(r)
}
function voteResult(r:Room){
 const counts=r.players.map(p=>r.players.filter(x=>x.target===p.id).length)
 const spy=r.players.find(p=>p.id===r.special.spy)!
 const top=Math.max(...counts)
 const caught=top>0&&counts.indexOf(top)===counts.lastIndexOf(top)&&r.players[counts.indexOf(top)]===spy
 for(const p of r.players)if(p!==spy&&p.target)award(p,p.target===spy.id?modePoints(r):-modeDeduction(r))
 if(spy.pick)award(spy,caught?-modeDeduction(r):2*modePoints(r))
 r.current!.explanation=spy.name+' ('+r.special.minority+') '+(caught?say(r,'was caught!','foi apanhado!'):say(r,'escaped!','escapou!'))
 r.special.note=say(r,'Impostor · ','Impostor · ')+spy.name
 settle(r)
}
function resolve(r:Room){
 const m=mode(r),q=r.current!,sp=r.special,t=r.tuning
 const points=modePoints(r)
 sp.elapsed=r.at-r.began
 if(social(m)){
  const counts=q.options.map((_,i)=>r.players.filter(p=>p.pick?.choice===i).length)
  sp.votes=counts
  if(m==='impostor'){
   clearLocks(r)
   enter(r,'vote',t.voteMs)
   return
  }
  const max=Math.max(...counts)
  sp.winners=counts.flatMap((n,i)=>n&&n===max?[i]:[])
  for(const p of r.players)if(p.pick)award(p,sp.winners.includes(p.pick.choice)?points:-modeDeduction(r))
  q.explanation=max?say(r,'Most popular choices earn '+points+' points.','As opções mais votadas valem '+points+' pontos.'):say(r,'No votes.','Sem votos.')
 }else if(m!=='final'){
  const correct=alive(r).filter(p=>p.pick?.choice===q.correct).sort((a,b)=>a.pick!.elapsed-b.pick!.elapsed||a.order!-b.order!)
  for(const p of alive(r)){
   const hit=correct.includes(p)
   const elapsed=p.pick?.elapsed??sp.elapsed
   const gap=reel(m)?interval(r):0
   const base=answerPoints(m,points,elapsed,duration(r),gap)
   if(hit){p.correct++;p.responseMs+=elapsed;p.roundHits!++;p.roundMs!+=elapsed}
   if(isStreak(m))p.streak=hit?(p.streak||0)+1:0
   let reward=base
   if(isStreak(m))reward=Math.round(base*Math.min(2,.75+p.streak!*.25))
   if(m==='stakes'||m==='double')reward+=p.stake!
   // Point Stealer transfers the actual amount only after a target is selected.
   if(m==='steal'||(m==='photoPoint'&&p!==correct[0]))reward=0
   const deduction=p.pick&&m!=='bomb'?modeDeduction(r):0
   award(p,hit?reward:-(p.stake||0)-deduction)
   p.previous=Math.max(0,p.delta)
  }
  if(m==='friend'&&correct.length){
   const friend=r.players.find(p=>p.id===sp.friend)!
   if(friend?.connected)award(friend,points)
  }
  if(m==='bomb'&&correct.length){
   const holder=correct[0]
   const next=nextHolder(r,holder.id)
   sp.actor=next.id
   sp.note=holder.name+' → '+next.name
  }
  if(m==='bomb'&&r.debug){expire(r);return}
  if((m==='hit'||m==='steal')&&correct.length){
   sp.actor=correct[0].id
   clearLocks(r)
   enter(r,'target',t.targetMs)
   if(targets(r,correct[0]).length)return
  }
 }
 settle(r)
}
function checkAnswered(r:Room){
 const m=mode(r)
 if(m==='steal'&&alive(r).some(p=>p.pick?.choice===r.current!.correct)){
  resolve(r)
  return
 }
 if(gameOver(r)||!alive(r).some(p=>mask(r,p).length))resolve(r)
}
function betweenRounds(r:Room,bank:Bank){
 const ad=r.spots?.[r.round]
 const next=r.settings.rounds[r.round]
 if(ad&&next&&inWindow(ad,r.at)&&(!social(next.mode)||r.players.length>=3||r.debug)){
  r.special={}
  delete r.spotOutcome
  enter(r,'sponsor',ad.seconds*1000)
 }else nextRound(r,bank)
}
function nextRound(r:Room,bank:Bank){
 delete r.returning
 if(!finalReserve(r)&&r.round===r.settings.rounds.length)finish(r)
 else {r.round++;intro(r,bank)}
}
function leaveSpot(r:Room,bank:Bank,line:'return'|'skip'|'failed'){
 r.spotOutcome=line
 const ad=r.spots![r.round]
 if(!r.returning&&line!=='failed'&&ad.presenter&&ad.outro){
  r.returning=line
  // The host signals completion when its return clip finishes. Silent breaks still advance on their own.
  enter(r,'sponsor',ad.takes.some(t=>t.line==='return')?undefined:1600)
 }else nextRound(r,bank)
}
function transition(r:Room,bank:Bank){
 switch(r.phase){
  case 'intro':preview(r,bank);return
  case 'category':decideCategory(r,bank);return
  case 'bet':clearLocks(r);showQuestion(r);return
  case 'vote':voteResult(r);return
  case 'target':select(r);return
  case 'preview':openAnswers(r);return
  case 'answer':resolve(r);return
  case 'reveal':{
   const m=mode(r)
   if(m==='final'){
    if(gameOver(r)||(r.debug&&r.number>=debugCount))finish(r)
    else preview(r,bank)
    return
   }
   if(m==='bomb'&&r.special.fuse!==undefined){preview(r,bank,true);return}
   const last=m==='hit'&&new Set(alive(r).map(p=>p.team||p.id)).size<=1
   if(last||r.number>=activeRound(r).count){
    if(r.singleDevice){
     if(r.debug&&social(m))r.players.pop()
     betweenRounds(r,bank)
     return
    }
    if(m==='hit'){
     const stats=new Map<string,{name:string;lives:number;hits:number;ms:number}>()
     for(const p of r.players){
      const id=String(p.team||p.id)
      const x=stats.get(id)??{name:p.team?say(r,'Team ','Equipa ')+p.team:p.name,lives:0,hits:0,ms:0}
      x.lives+=p.shields!;x.hits+=p.roundHits!;x.ms+=p.roundMs!
      stats.set(id,x)
     }
     const sorted=[...stats.values()].sort((a,b)=>b.lives-a.lives||b.hits-a.hits||a.ms-b.ms)
     const first=sorted[0]
     r.special.note='🛡 '+sorted.filter(x=>x.lives===first.lives&&x.hits===first.hits&&x.ms===first.ms).map(x=>x.name).join(' · ')
    }
    enter(r,'standings',r.tuning.standingsMs)
   }else preview(r,bank)
   return
  }
  case 'standings':betweenRounds(r,bank);return
  case 'sponsor':leaveSpot(r,bank,'return');return
 }
}
function disconnectedDeadline(r:Room) {
  if (r.phase!=="intro") return Infinity
  const absent=alive(r).filter(p=>!p.connected && !p.ok)
  if (!absent.length) return Infinity
  return Math.max(r.began,...absent.map(p=>p.disconnectedAt??r.at))+r.tuning.disconnectedGraceMs
}
function canSkip(r:Room) {
  return !r.paused && disconnectedDeadline(r)<=r.at && alive(r).every(p=>p.ok || !p.connected)
}
function displayDeadline(r:Room) {
  return r.hostGoneAt===null || !inPlay(r) ? Infinity : r.hostGoneAt+r.tuning.screenGraceMs
}
function due(r:Room,localPrize=false) {
  const steps=mode(r)==='pixel'||mode(r)==='zoom'?8:!localPrize&&mode(r)==='photoCountdown'?5:1
  const drop=!localPrize&&r.phase==='answer'&&mode(r)==='countdown'&&prize(r)>0
    ?r.began+(Math.floor((r.at-r.began)/1000)+1)*1000:Infinity
  const edge=r.phase==='answer'&&steps>1?r.began+Math.ceil((Math.floor((r.at-r.began)*steps/duration(r))+1)*duration(r)/steps):Infinity
  const gap=r.phase==='answer'?interval(r):0
  const next=gap?Math.floor((r.at-r.began)/gap)+1:Infinity
  const nextChoice=next<(r.current?.order?.length??4)?r.began+next*gap:Infinity
  return Math.min(r.debug?.botAt??Infinity,r.special?.fuse??Infinity,drop,edge,nextChoice,r.timer??Infinity,displayDeadline(r),...r.players.filter(p=>running(r,p)).map(p=>r.at+Math.ceil(Math.round(p.bank*100)/bankSpeedPercent(r))))
}

export function nextWake(r:Room,localPrize=false) {
  if (r.paused || !inPlay(r)) return Infinity
  const barrier = disconnectedDeadline(r)
  return Math.min(due(r,localPrize),barrier>r.at ? barrier : Infinity)
}

// Expiries precede inputs at exactly the same instant, including when a timer
// callback arrives late. Every running clock advances from the same anchor.
export function advance(r:Room, now:number, bank:Bank) {
  r.special??={}
  if (r.paused) return
  while (r.at<now || due(r)<=r.at) {
    const stop=Math.max(r.at, Math.min(now,due(r)))
    const ticking=r.players.filter(p=>running(r,p))
    const elapsed=stop-r.at
    r.at=stop
    let eliminated=false
    for (const p of ticking) {
      p.bank=(Math.round(p.bank*100)-elapsed*bankSpeedPercent(r))/100
      if (p.bank<=0) {
        eliminate(r,p)
        eliminated=true
      }
    }
    if (eliminated) checkAnswered(r)
    if(r.special?.fuse && r.special.fuse<=stop)expire(r)
    else if (r.timer!==null && r.timer<=stop) transition(r,bank)
    else if(r.debug?.botAt!==undefined&&r.debug.botAt<=stop)playComputers(r,bank)
    if (displayDeadline(r)<=r.at) {
      r.paused=true
      return
    }
  }
}

export function resume(r:Room, now:number) {
  const shift=Math.max(0,now-r.at)
  r.at+=shift
  r.began+=shift
  if(r.debug?.botAt!==undefined)r.debug.botAt+=shift
  if(r.special?.fuse)r.special.fuse+=shift
  if (r.timer!==null) r.timer+=shift
  for (const p of r.players) if (p.disconnectedAt!==null) p.disconnectedAt+=shift
  r.paused=false
}
function stale(r:Room):never {
  reject(r.settings.lang,"That action is no longer available.","Essa ação já não está disponível.")
}
// A host may remove an offline controller without restarting the current round.
function removePlayer(r:Room,id:string,bank:Bank,offlineOnly=false){
 const player=r.players.find(p=>p.id===id)
 if(!player||r.phase==='ended'||(player.connected&&(offlineOnly||r.phase!=='lobby')))stale(r)
 if(r.phase==='podium')r.results??=standings(r)
 const m=mode(r),sp=r.special
 if(m==='bomb'&&sp.actor===id&&r.players.length>2){
  if(sp.fuse!==undefined){
   const next=nextHolder(r,id)
   sp.actor=next.id
   sp.note=say(r,'Bomb passed to ','Bomba passada a ')+next.name
  }else if(r.phase==='reveal'){
   // The next cycle advances one seat, so keep its starting point before the gap.
   sp.actor=r.players.at(r.players.indexOf(player)-1)!.id
  }
 }
 r.players=r.players.filter(p=>p!==player)
 if(r.phase==='lobby')balanceLobby(r)
 if(!inPlay(r))return
 refreshTeamTurns(r)

 if(r.players.length<2||(m==='final'&&gameOver(r))){
  r.special={}
  r.paused=false
  finish(r)
  return
 }
 if(r.phase==='standings'||r.phase==='sponsor')return
 if(social(m)&&r.players.length<3){
  // Drop only the unused slots belonging to this round.
  r.deck.splice(0,activeRound(r).count-r.number)
  r.special={note:say(r,'Round skipped · needs three players','Ronda ignorada · requer três jogadores')}
  enter(r,'standings',r.tuning.standingsMs)
  return
 }
 if(r.phase==='category'){
  const ballot=r.ballot!
  delete ballot.votes[id]
  if(ballot.chooser===id)ballot.chooser=lowest(r)
  if(alive(r).every(p=>p.locked))decideCategory(r,bank)
  return
 }
 if(r.phase==='intro'){
  if(alive(r).every(p=>p.ok))preview(r,bank)
  return
 }
 if(r.phase==='reveal')return
 if(m==='impostor'&&sp.spy===id){
  r.current!.explanation=say(r,'Impostor left · no points','O impostor saiu · sem pontos')
  settle(r)
  return
 }
 if(m==='friend'&&sp.actor===id){
  const candidates=alive(r).filter(p=>p.id!==sp.friend)
  const next=candidates.find(p=>p.connected)??candidates[0]
  sp.actor=next.id
  sp.note=next.name
 }
 if(r.phase==='target'){
  const actor=r.players.find(p=>p.id===sp.actor)
  if(!actor||!targets(r,actor).length)settle(r)
 }else if(r.phase==='vote'||r.phase==='bet'){
  if(r.phase==='vote')for(const p of r.players){
   if(p.target===id){p.target=undefined;p.locked=false}
  }
  if(alive(r).every(p=>p.locked))transition(r,bank)
 }else if(r.phase==='answer'){
  // The host can remove a player while paused. Check locks, not the disabled phone inputs.
  const waiting=alive(r).some(p=>!p.locked&&isAnswerer(r,p))
  if(!waiting||(m==='hit'&&alive(r).length<=1))resolve(r)
 }
}
function playComputers(r:Room,bank:Bank){
  delete r.debug!.botAt
  const phaseId=r.phaseId
  for(const p of r.players.slice(1)){
    if(r.phaseId!==phaseId)break
    const choices=mask(r,p), opponents=targets(r,p)
    if(choices.length)applyCommand(r,p.id,{type:'answer',choice:choices[randomInt(choices.length)],phaseId},bank,r.at)
    else if(opponents.length)applyCommand(r,p.id,{type:'select',id:opponents[randomInt(opponents.length)].id,phaseId},bank,r.at)
  }
}
export function command(r:Room, playerId:string|null, cmd:Cmd, bank:Bank, now:number) {
  if ("phaseId" in cmd && cmd.phaseId!==r.phaseId) stale(r)
  if (r.paused && !["resume","end","kick"].includes(cmd.type)) stale(r)
  if(r.singleDevice){
    if(playerId!==null || cmd.type==="kick") stale(r)
    if(cmd.type==="answer" || cmd.type==="ok" || (r.debug&&cmd.type==="select")) playerId=r.players[0].id
  }
  applyCommand(r,playerId,cmd,bank,now)
}
function applyCommand(r:Room,playerId:string|null,cmd:Cmd,bank:Bank,now:number) {
  const lang=r.settings.lang
  if (playerId!==null) {
    const p=r.players.find(member=>member.id===playerId)
    if (!p?.connected) stale(r)
    switch (cmd.type) {
      case "team":
        if (r.phase!=="lobby"||r.settings.teamPreset) stale(r)
        ensureTeam(r,cmd.team,p)
        p.team=cmd.team
        p.ready=false
        return
      case "ready":
        if (r.phase!=="lobby") stale(r)
        if (r.settings.teams && !p.team && cmd.ready)
          reject(lang,"Please choose a team first.","Escolhe primeiro uma equipa.")
        p.ready=cmd.ready
        return
      case "ok":
        if (r.phase!=="intro" || p.out) stale(r)
        p.ok=true
        if (alive(r).every(member=>member.ok)) preview(r,bank)
        return
      case 'select':
        if(!targets(r,p).some(x=>x.id===cmd.id))stale(r)
        p.target=cmd.id
        p.locked=true
        if(r.phase==='target') select(r)
        else if(alive(r).every(x=>x.locked))voteResult(r)
        return
      case "answer":
        if(!mask(r,p).includes(cmd.choice))stale(r)
        if(r.phase==='category'){
          r.ballot!.votes[p.id]=cmd.choice
          p.locked=true
          if(r.ballot!.chooser||alive(r).every(x=>x.locked))decideCategory(r,bank)
          return
        }
        if(r.phase==='bet'){
          p.stake=mode(r)==='double'?(cmd.choice?Math.min(p.previous||0,p.score):0):Math.floor(p.score*[0,.1,.25,.5][cmd.choice])
          p.locked=true
          if(alive(r).every(x=>x.locked))transition(r,bank)
          return
        }
        p.order=alive(r).filter(x=>x.locked).length
        p.pick={choice:reel(mode(r))?tile(r):cmd.choice,elapsed:r.at-r.began}
        p.locked=true
        if(r.teamFinal)r.teamFinal[p.team].choice=cmd.choice
        if (mode(r)==="final" && cmd.choice!==r.current?.correct) {
          for(const member of r.teamFinal?r.players.filter(x=>x.team===p.team):[p]){
            member.bank-=bankPenaltyMs(r)
            if(member.bank<=0)eliminate(r,member)
          }
        }
        checkAnswered(r)
        return
      default: stale(r)
    }
  }
  switch (cmd.type) {
    case "kick":
      removePlayer(r,cmd.id,bank,cmd.offlineOnly)
      return
    case "settings": configure(r,cmd.settings); return
    case "pause":
      if (!inPlay(r)) stale(r)
      r.paused=true
      return
    case "resume":
      if (!r.paused) stale(r)
      resume(r,now)
      return
    case "end":
      if (r.phase==="ended") stale(r)
      r.paused=false
      r.special={}
      enter(r,"ended")
      return
    case 'sponsorEnded':
      if(r.phase!=='sponsor')stale(r)
      if(r.returning){nextRound(r,bank);return}
      if(!videoFile(r.spots![r.round].media))stale(r)
      leaveSpot(r,bank,'return')
      return
    case 'skipSponsor':
    case 'sponsorFailed':
      if(r.phase!=='sponsor'||r.returning)stale(r)
      if(cmd.type==='skipSponsor'&&r.at-r.began<r.spots![r.round].skip*1000)stale(r)
      leaveSpot(r,bank,cmd.type==='skipSponsor'?'skip':'failed')
      return
    case "skip":
      if (!canSkip(r)) stale(r)
      preview(r,bank)
      return
    case "start": {
      if (r.phase!=="lobby") stale(r)
      if(r.singleDevice&&!r.debug){
        if(!cmd.name?.trim())reject(lang,'Enter your name.','Introduz o teu nome.')
        const options=soloCategories(bank,r.settings.rounds.length)
        const id=cmd.category??'general'
        if(!Object.hasOwn(options,id)) reject(lang,"Choose an available category.","Escolhe uma categoria disponível.")
        r.players[0].name=cmd.name.trim()
        r.selected={id,name:options[id][lang==="en"?0:1]}
        for(const round of r.settings.rounds)round.category=id
      }
      const settings=r.singleDevice?r.settings:startSettings(r)
      const reserve=finalReserve(r)
      // Retain room exclusions while feasible, then allow ranked reuse on replay.
      if(r.used.length&&!plan(bank,settings,r.used,false,reserve).enough)r.used=[]
      const schedule=plan(bank,settings,r.used,true,reserve,r.rotation)
      const reason=blocker(r,settings,schedule)
      if (reason) reject(lang,reason,reason)
      if(settings!==r.settings){
        r.originalSettings=r.settings
        r.settings=settings
        if(r.players.length===1)r.players[0].team=0
      }
      r.deck=schedule.deck
      r.gameId=randomUUID()
      delete r.lastCorrectColor
      r.startedAt=r.at
      shuffle(r.players).forEach((p,index)=>{resetScores(p);p.seedOrder=index})
      intro(r,bank)
      if(r.singleDevice&&!r.debug) preview(r,bank)
      return
    }
    case "replay":
      if (r.phase!=="podium" && r.phase!=="exhausted") stale(r)
      delete r.spots
      delete r.returning
      delete r.results
      delete r.selected
      delete r.ballot
      if(r.originalSettings){
        r.settings=r.originalSettings
        delete r.originalSettings
      }
      delete r.teamFinal
      r.players.forEach(resetScores)
      balanceLobby(r)
      if(r.singleDevice){
        for(const p of r.players)p.ready=true
        r.used=[]
        for(const round of r.settings.rounds)round.category="all"
      }
      delete r.rotation
      r.gameId=""
      r.special={}
      r.log=[]
      r.deck=[]
      r.round=1
      r.number=0
      r.startedAt=0
      r.finishedAt=null
      r.current=null
      r.tuning={...rules}
      enter(r,"lobby")
      return
    default: stale(r)
  }
}

const regularRanking = (a:Member,b:Member) =>
  b.score-a.score || b.correct-a.correct || a.responseMs-b.responseMs
const finalRanking = (a:Member,b:Member) =>
  (b.outAt??Infinity)-(a.outAt??Infinity) || regularRanking(a,b) || a.seedOrder-b.seedOrder
function asPlayer(p:Member):Player {
  const {id,name,avatar,team,connected,ready,ok,locked,out}=p
  return {id,name,avatar,team,connected,ready,ok,locked,out}
}
function common(r:Room,now:number) {
  const {code,settings,phase,phaseId,paused,round,number}=r
  return {code,settings,phase,phaseId,paused,mode:mode(r),round,number,
    categoryOptions:phase==='category'?r.ballot?.options.map(o=>o.name):undefined,
    chooser:phase==='category'?r.ballot?.chooser:undefined,
    categoryName:r.selected?.name,categoryDraw:r.selected?.draw,
    serverNow: r.paused ? now : r.at, deadline: r.paused ? null : r.timer}
}
export function asPhone(r:Room,id:string,now:number):PhoneState {
  const p=r.players.find(p=>p.id===id)!
  const letter=mode(r)==='impostor'&&['preview','answer'].includes(r.phase)?
    (id===r.special.spy?r.special.minority:r.special.minority==='A'?'B':'A'):undefined
  const ad=r.phase==='sponsor'&&!r.returning?r.spots?.[r.round]:undefined
  return {...common(r,now),me:asPlayer(p),teamResponder:r.teamFinal&&r.players.find(x=>x.id===r.teamFinal![p.team].actor)?.name,
    sponsorLink:ad?.url?{name:ad.name,url:ad.url,skipAt:r.began+ad.skip*1000}:undefined,
    breakScore:r.phase==="sponsor"?p.score:undefined,categoryVote:r.phase==='category'?r.ballot?.votes[id]:undefined,teamCounts:teamCounts(r),mask:mask(r,p),letter,
    snapAnswer:mode(r)==='snap'&&p.pick&&(r.phase==='answer'||r.phase==='reveal')?r.current?.options[p.pick.choice]:undefined,
    hasBomb:mode(r)==='bomb'&&r.special.fuse!==undefined&&id===r.special.actor,
    targets:targets(r,p).map(({id,name,avatar})=>({id,name,avatar}))}
}
export function standings(r:Room):Contestant[] {
  const ranking = r.phase==="podium" && mode(r)==='final' ? (r.debug?(a:Member,b:Member)=>b.bank-a.bank||finalRanking(a,b):finalRanking) : regularRanking
  const teams=r.teamFinal
  const teamRank=(p:Member)=>1+new Set(r.players.filter(x=>{
    const a=x.outAt??Infinity,b=p.outAt??Infinity
    return a>b||(a===b&&teams![x.team].points>teams![p.team].points)
  }).map(x=>x.team)).size
  return r.players.map(p=>({
    teamTurn:teams?.[p.team].actor===p.id,teamPoints:teams?.[p.team].points,
    ...asPlayer(p),locked:reel(mode(r))?false:p.locked,shields:mode(r)==='hit'?p.shields:undefined,streak:isStreak(mode(r))?p.streak:undefined,score:p.score,delta:p.delta,bank:p.bank,
    running:!r.paused && running(r,p),
    rank:teams&&r.phase==="podium"?teamRank(p):1+r.players.filter(other=>ranking(other,p)<0).length,
    choice:r.phase==="reveal" ? p.pick?.choice??null : null,
  }))
}
export function asHost(r:Room,bank:Bank,joinUrl:string,now:number):HostState {
  const partyLobby=r.phase==="lobby" && !r.singleDevice
  const settings=partyLobby?startSettings(r):r.settings
  let inventory=partyLobby || (r.debug&&r.phase==='lobby') ? plan(bank,settings,r.used,false,finalReserve(r)) : null
  if(inventory&&!inventory.enough&&r.used.length)inventory=plan(bank,settings,[],false,finalReserve(r))
  const reason=inventory ? blocker(r,settings,inventory) : ""
  const state:HostState = {
    pointsPerSecond:mode(r)==='final'?game(r)?.pointsPerSecond??gameTiming.pointsPerSecond:undefined,
    wrongAnswerSeconds:mode(r)==='final'?bankPenaltyMs(r)/1000:undefined,
    bankSpeedPercent:mode(r)==='final'?bankSpeedPercent(r):undefined,
    games:partyLobby||r.debug&&r.phase==='lobby'?r.games:undefined,
    modePoints:modePoints(r),modeDeduction:modeDeduction(r),gameExplanation:game(r)?.explanation,
    spotElapsed:r.phase==='sponsor'?r.at-r.began:undefined,
    spot:r.phase==='sponsor'?r.spots?.[r.round]:undefined,
    returning:r.phase==='sponsor'?r.returning:undefined,
    preloadSpot:inPlay(r)&&r.phase!=='sponsor'?r.spots?.[r.round]?.media:undefined,
    durationMs:r.timer===null?undefined:r.timer-r.began,
    customCategories:inventory?bank.customCategories:undefined,
    ...common(r,now),players:standings(r),results:r.results,joinUrl,reason,canStart:!!inventory&&!reason,canSkip:canSkip(r),
    previewRounds:settings!==r.settings?settings.rounds:undefined,
    available:inventory?.available??[],remaining:inventory?.remaining??r.deck.length
  }
  const m=mode(r)
  if(r.debug){
    const {mask,targets,letter}=asPhone(r,r.players[0].id,now)
    state.debug={mask,targets,letter}
    state.joinUrl=""
  }else if(r.singleDevice){
    const options=r.phase==="lobby"?soloCategories(bank,r.settings.rounds.length):undefined
    state.solo={categories:options,correct:r.players[0].correct}
    state.joinUrl=""
    state.canStart=!!options && Object.keys(options).length>0
    if(options&&!state.canStart)state.reason=say(r,"No category has enough questions.","Nenhuma categoria tem perguntas suficientes.")
  }
  const special=r.special||{}
  state.actor=r.players.find(p=>p.id===special.actor)?.name
  if(m==='bomb'&&special.fuse!==undefined)state.bombHolder=special.actor
  if(m==='bomb'&&r.phase==='reveal')state.explosion=special.explosion
  state.note=special.note
  state.votes=special.votes
  state.winners=special.winners
  if(r.phase==='answer'){
   if(interval(r)&&!reel(m))state.tile=tile(r)
   if(isCountdown(m))state.prize=prize(r)
  }
  if (r.current && ["preview","answer","reveal","vote"].includes(r.phase)) {
    const {text,options,correct,explanation}=r.current
    if(pictureMode(m)&&r.phase!=='preview'){
      const step=pictureStep(m,r.at-r.began,duration(r),tile(r))
      state.picture=pictureFrame(r.current,m,step,r.phase==='reveal',r.settings.lang,bank)
    }
    const shown=state.tile
    const stage=r.phase==='reveal'?3:shown??-1
    const prompt=revealText(m,text,stage)
    const visible=m==='leap'?options:
      r.phase==='preview'||m==='visual'?[]:
      reel(m)?[options[r.phase==='reveal'?correct:tile(r)]]:
      options.map((o,i)=>shown===undefined||i<=shown?o:'')
    state.question={text:prompt,options:visible,...(r.phase==='reveal'?{correct,explanation}:{})}
  }
  return state
}

