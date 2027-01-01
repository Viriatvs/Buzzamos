export type Lang = "en" | "pt-PT"
export const starterPictureSets:Record<string,[string,string]>={
 all:['All pictures','Todas as imagens'],animals:['Animals','Animais'],anime:['Anime','Anime'],food:['Food','Comida'],
 flags:['Flags','Bandeiras'],travel:['Transport','Transportes'],sports:['Sports','Desporto'],objects:['Objects','Objetos']
}
export const categories:Record<string,[string,string]>={
 all:['All','Todas'],general:['General','Geral'],geography:['Geography','Geografia'],
 animals:['Animals','Animais'],technology:['Technology','Tecnologia'],
 science:['Science','Ciência'],maths:['Maths','Matemática'],language:['Language','Língua'],
 culture:['Culture','Cultura'],food:['Food','Comida'],games:['Games & sports','Jogos e desporto'],
 history:['History','História'],music:['Music','Música'],nerd:['Nerd','Nerd'],
 logic:['Logic','Lógica'],physics:['Physics','Física'],movies:['Movies','Filmes'],series:['TV series','Séries']
}
export const pictureSets:CategoryLabels={...categories,...starterPictureSets}
const filmTopics=["starwars","dune","interstellar","sparta","terminator","jurassic-park","goonies","predator","jaws","disney"] as const
const fantasyTopics=["lord-of-the-rings","harry-potter"] as const
const cartoonTopics=["ducktales","he-man","thundercats"] as const
const topicGroups={
 nerd:[...fantasyTopics,"anime","videogames","books",...filmTopics,"supernatural","bigbang","alf",...cartoonTopics],
 animals:["dog-breeds","wildlife"],
 movies:["nineties-movies","tmnt","other-movies",...filmTopics,"gladiator",...fantasyTopics],
 series:["nineties-cartoons","other-series","supernatural","friends","himym","bigbang","alf",...cartoonTopics,"anime"]
} as const
export const topicIds=[...topicGroups.nerd,...topicGroups.animals,"nineties-movies","tmnt","other-movies","nineties-cartoons","other-series","gladiator","friends","himym"] as const
export type CategoryLabels=Record<string,[string,string]>
export function inCategory(q:{category:string;alsoIn?:string[]},category:string){
 return q.category===category||!!q.alsoIn?.includes(category)
}
export type Topic=typeof topicIds[number]
export function topicsFor(category:string):readonly Topic[]{
 return Object.hasOwn(topicGroups,category)?topicGroups[category as keyof typeof topicGroups]:[]
}
export const topics:Record<Topic,[string,string]>={
 'dog-breeds':['Dog breeds','Raças de cães'],wildlife:['Wildlife','Animais selvagens'],
 'nineties-movies':['90s movies','Filmes dos anos 90'],tmnt:['Teenage Mutant Ninja Turtles','Tartarugas Ninja'],
 'other-movies':['Other movies','Outros filmes'],'other-series':['Other TV shows','Outros programas'],
 'nineties-cartoons':['90s cartoons','Desenhos animados dos anos 90'],
 'lord-of-the-rings':['The Lord of the Rings','O Senhor dos Anéis'],
 'harry-potter':['Harry Potter','Harry Potter'],books:['Other books','Outros livros'],
 anime:['Anime','Anime'],videogames:['Video games','Videojogos'],
 starwars:['Star Wars','Star Wars'],dune:['Dune (2021)','Dune (2021)'],
 interstellar:['Interstellar','Interstellar'],sparta:['300 (Sparta)','300 (Esparta)'],
 terminator:['The Terminator (1984)','O Exterminador Implacável (1984)'],
 'jurassic-park':['Jurassic Park (1993)','Parque Jurássico (1993)'],
 goonies:['The Goonies','Os Goonies'],predator:['Predator (1987)','Predador (1987)'],
 jaws:['Jaws','Tubarão'],gladiator:['Gladiator (2000)','Gladiador (2000)'],
 disney:['Disney movies','Filmes da Disney'],
 supernatural:['Supernatural','Supernatural'],friends:['Friends','Friends'],
 himym:['How I Met Your Mother','How I Met Your Mother'],bigbang:['The Big Bang Theory','The Big Bang Theory'],
 alf:['ALF','ALF'],ducktales:['DuckTales (1987)','DuckTales (1987)'],
 'he-man':['He-Man (1983)','He-Man (1983)'],thundercats:['ThunderCats (1985)','ThunderCats (1985)']
}
export type LibraryWording={title:string;answers:string[];detail:string}
export interface LibraryEntry {
 translations:Record<Lang,LibraryWording>
 alsoIn?:string[]
 id:string; kind:'text'|'picture'|'social'; category:string; difficulty:string; title:string
 answers:string[]; correct:number; detail:string; image?:string; topic?:Topic; customized?:boolean
}
export const stealLimit = 200
export const modes = {
 photoPoint:['Picture Points','Pontos Visuais','Only the first player to identify the picture correctly earns 1,000 points.','Só o primeiro jogador a identificar corretamente a imagem ganha 1 000 pontos.'],
 photoCountdown:['Picture Countdown','Contagem Visual','Identify the picture before the prize drops from 1,000 to 200.','Identifica a imagem antes que o prémio desça de 1 000 para 200.'],
 photoStreak:['Picture Streak','Imagens em Série','Identify pictures in a row to multiply speed points up to ×2.','Identifica imagens seguidas para multiplicar os pontos de rapidez até ×2.'],
 point:['Point Builder','Soma Pontos','Match the color. Each correct answer earns 1,000 points.','Escolhe a cor certa. Cada acerto vale 1 000 pontos.'],
 speed:['Fastest Finger','Dedo Veloz','Answer quickly for 200 to 1,000 points.','Responde depressa para ganhar entre 200 e 1 000 pontos.'],
 snap:['Snap','À Vista','Tap red when the correct tile appears. One chance. A miss costs 250 points.','Prime o vermelho quando aparecer a resposta certa. Uma tentativa. Um erro custa 250 pontos.'],
 bomb:['Pass the Bomb','Passa a Bomba','Only the holder answers. Get it right to pass to the next player. Miss and try another question. No points earned. If it blows, you lose up to 500 points!','Só quem tem a bomba responde. Se acertares, passa ao próximo jogador. Se errares, tentas outra pergunta. Ninguém ganha pontos. Se rebentar contigo, perdes até 500!'],
 friend:['Ask a Friend','Pede Ajuda','Pick a friend on your phone. Only they answer. Both earn 500 if correct.','Escolhe um amigo no telemóvel. Só ele responde. Se acertar, ambos recebem 500.'],
 hit:['Hitman','Escudos','Each correct answer earns 100 points. The fastest correct player throws a pie at a rival. Each pie costs one shield. Lose both shields and you’re out until the next round.','Cada resposta certa vale 100 pontos. O mais rápido a acertar atira uma tarte a um rival. Cada tarte tira um escudo. Se perderes os dois, ficas de fora até à próxima ronda.'],
 steal:['Point Stealer','Rouba Pontos',`Buzz once on the right tile. The first correct buzz ends the question. Only that player steals up to ${stealLimit} points from a rival.`,`Prime o vermelho uma única vez. O primeiro acerto termina a pergunta. Só quem acertou primeiro rouba até ${stealLimit} pontos a um rival.`],
 leap:['Look Before You Leap','Olha Antes de Saltar','All four answers are visible from the start. The question appears a little at a time. Answer correctly sooner to earn more points.','As quatro respostas estão visíveis desde o início. A pergunta aparece aos poucos. Quanto mais depressa acertares, mais pontos ganhas.'],
 stakes:['High Stakes','Grandes Apostas','Stake up to half your score before the question. Win 1,000 plus your stake or lose the stake.','Aposta até metade dos pontos antes da pergunta. Ganha 1 000 mais a aposta ou perde o valor apostado.'],
 majority:['Majority Rules','Maioria','Vote for the option you expect to win. Every joint favourite pays 500.','Vota na opção que achas mais popular. Todas as opções mais votadas valem 500.'],
 double:['Double or Nothing','Dobro ou Nada','Risk your last gain or play safe. A correct answer pays 1,000 plus the risk. A miss loses the risk.','Arrisca o último ganho ou joga pelo seguro. Um acerto vale 1 000 mais o risco. Se errares, perdes a aposta.'],
 countdown:['Countdown','Contagem Decrescente','The prize starts at 600 points and drops by 60 each second. Answer correctly before it reaches zero!','O prémio começa nos 600 pontos e desce 60 por segundo. Acerta antes que chegue a zero!'],
 impostor:['The Impostor','O Impostor','Answer your secret prompt A or B. Discuss, then vote for the odd player. Find them for 500. Escape for 1,000.','Responde à pergunta secreta A ou B. Discutam e votem no intruso. Descobre-o para ganhar 500 ou escapa para ganhar 1 000.'],
 pixel:['Pixel Reveal','Pixel a Pixel','A blocky picture sharpens in eight steps. Pick its name early to earn up to 1,000 points.','A imagem ganha nitidez em oito etapas. Escolhe o nome certo o mais cedo possível para ganhar até 1 000 pontos.'],
 zoom:['Zoom Out','Zoom Inverso','Start close and watch the view widen. Match the picture to a color. Faster answers earn more.','Começa com um pormenor e vê a imagem a afastar-se. Escolhe a cor certa. Quanto mais rápido, melhor.'],
 visual:['Visual Snap','Imagem à Vista','Buzz RED when the target appears. One chance. A wrong buzz costs 250.','Prime o VERMELHO quando aparecer a imagem pedida. Uma tentativa. Um erro custa 250 pontos.'],
 streak:['Streak Hunter','Em Série','Consecutive hits multiply speed points up to ×2. A mistake or timeout breaks the streak.','Acertos seguidos multiplicam os pontos de rapidez até ×2. Um erro ou falta de resposta quebra a série.']
} as const
export type Regular=keyof typeof modes
export const modeAllowed=(mode:Regular,roundIndex:number)=>mode!=='steal'||roundIndex>=3
export const validRoundOrder=(rounds:Round[])=>rounds.every((r,i)=>modeAllowed(r.mode,i))
export type Mode=Regular|'final'
export const debugCount=2
export const social=(mode:Mode)=>mode==='majority'||mode==='impostor'
export const pictureModes:Regular[]=['photoPoint','pixel','photoCountdown','zoom','photoStreak','visual']
export const pictureMode=(mode:Mode)=>mode!=='final'&&pictureModes.includes(mode)
export const multiplayerOnly=(mode:Regular)=>social(mode)||mode==='bomb'||mode==='friend'||mode==='hit'||mode==='steal'
export const reel=(mode:Mode)=>mode==='visual'||mode==='snap'||mode==='steal'
export function modeName(m:Mode,pt:boolean){
 return m==='final'?(pt?'Banco de Tempo':'Time Bank'):modes[m][pt?1:0]
}
const regularModes=Object.keys(modes) as Regular[]
export function modeGroups(pt:boolean){
 return [
  {title:pt?'Rondas de perguntas':'Quiz rounds',items:regularModes.filter(m=>!multiplayerOnly(m)&&!pictureMode(m))},
  {title:pt?'Rondas de imagens':'Picture rounds',items:pictureModes},
  {title:pt?'Rondas multijogador':'Multiplayer rounds',items:regularModes.filter(multiplayerOnly)}
 ]
}
export const minQuestions=(mode:Mode)=>mode==='hit'?8:1
// Bomb counts timed cycles, which can include extra questions.
export const teamRoundMode=(m:Regular)=>m!=='bomb'&&!social(m)&&minQuestions(m)<=6
export const minSeconds=(mode:Mode)=>reel(mode)?30:3
// Three separate target appearances and one of each other option.
export const minSlots=(mode:Mode)=>reel(mode)?6:4
export const gameTiming={fuseMinSeconds:20,fuseMaxSeconds:60,bankSpeedPercent:125,pointsPerSecond:100,wrongAnswerSeconds:10,reelMs:900,seconds:12,previewMs:2200,revealMs:4500,bombRevealMs:1800}
export const maxModePoints=100000
export const initialPrize=600
export function defaultPoints(mode:Mode):number{
 switch(mode){
  case 'final':case 'bomb':return 0
  case 'steal':return stealLimit
  case 'hit':return 100
  case 'countdown':return initialPrize
  case 'majority':case 'friend':case 'impostor':return 500
  default:return 1000
 }
}
export const defaultDeduction=(m:Mode)=>m==='bomb'?500:m==='snap'||m==='visual'?250:0
export const activeModes=(games?:GameConfig)=>regularModes.filter(m=>games?.[m]?.active!==false)
export type ModeConfig={
 active?:boolean
 deduction?:number
 points?:number
 seconds:number
 previewMs:number
 fuseMinSeconds?:number
 fuseMaxSeconds?:number
 bankSpeedPercent?:number
 pointsPerSecond?:number
 wrongAnswerSeconds?:number
 intervalMs:number
 revealMs:number
 explanation:Record<Lang,string>
}
export type GameConfig=Partial<Record<Mode,ModeConfig>>
export const maxExplanation=400
// Only regenerate built-in descriptions. An editor's own wording stays intact.
export function pointsExplanation(mode:Mode,points:number,lang:Lang,deduction=defaultDeduction(mode)){
 const text=rewardExplanation(mode,points,lang)
 if(deduction===defaultDeduction(mode)||mode==='final')return text
 const value=deduction.toLocaleString('en-US').replaceAll(',',lang==='en'?',':' ')
 if(mode==='bomb')return text.replace(/500(?= points[!.]?$| pontos\.$|!$)/,()=>value)
 if(mode==='snap'||mode==='visual')return text.replace('250',value)
 if(mode==='impostor')return text+(lang==='en'?` A wrong vote or getting caught costs ${value} points.`:` Um voto errado ou ser apanhado custa ${value} pontos.`)
 const vote=social(mode)
 return text+(lang==='en'?` A wrong ${vote?'vote':'answer'} costs ${value} points.`:` ${vote?'Um voto errado':'Uma resposta errada'} custa ${value} pontos.`)
}
function rewardExplanation(mode:Mode,points:number,lang:Lang){
 if(mode==='final')return defaultGame(mode).explanation[lang]
 const pt=lang==='pt-PT'
 const text=modes[mode][pt?3:2]
 if(points===defaultPoints(mode))return text
 const format=(n:number)=>n.toLocaleString('en-US').replaceAll(',',pt?' ':',')
 const value=format(points)
 switch(mode){
  case 'countdown':return pt?
   `O prémio começa nos ${value} pontos e desce 10% do valor inicial por segundo até zero.`:
   `The prize starts at ${value} points and drops by 10% of its starting value each second until zero.`
  case 'bomb':return pt?
   `Acerta para ganhar ${value} pontos e passar a bomba. Se errares, tentas outra pergunta. Se a bomba explodir contigo, perdes até 500 pontos.`:
   `Answer correctly to earn ${value} points and pass the bomb. A miss means another question. If it explodes on you, lose up to 500 points.`
  case 'snap':case 'visual':case 'leap':case 'zoom':case 'streak':case 'photoStreak':
   return text+(pt?' Prémio base até ':' Base prize up to ')+value+(pt?' pontos.':' points.')
  case 'speed':case 'photoCountdown':
   return text.replace(/1[ ,]000|200/g,n=>n==='200'?format(Math.round(points/5)):value)
  case 'impostor':return text.replace(/1[ ,]000|500/g,n=>n==='500'?value:format(2*points))
  default:return text.replace(/1[ ,]000|500|200|100/,value)
 }
}
export function bankExplanation(rate:number,penalty:number,lang:Lang){
 const en=lang==='en'
 const conversion=rate===1?(en?'Each point gives':'Cada ponto vale'):(en?`Every ${rate} points gives`:`Cada ${rate} pontos valem`)
 const cost=penalty===10?(en?'A mistake costs ten extra seconds.':'Um erro custa mais dez segundos.'):
  penalty===0?(en?'A mistake costs no extra time.':'Um erro não custa tempo extra.'):
  en?`A mistake costs ${penalty} extra second${penalty===1?'':'s'}.`:`Um erro custa mais ${penalty} segundo${penalty===1?'':'s'}.`
 return en?
  `${conversion} you one second. A correct answer stops your clock for that question. ${cost} The last player with time left wins. In a one-player room, keep answering until time runs out.`:
  `${conversion} um segundo. Um acerto para o relógio nessa pergunta. ${cost} Ganha o último jogador com tempo. Numa sala com um jogador, continua a responder até o tempo acabar.`
}
export function defaultGame(mode:Mode):ModeConfig{
 const explanation=mode==='final'?{
  en:bankExplanation(gameTiming.pointsPerSecond,gameTiming.wrongAnswerSeconds,'en'),
  'pt-PT':bankExplanation(gameTiming.pointsPerSecond,gameTiming.wrongAnswerSeconds,'pt-PT')
 }:{en:modes[mode][2],'pt-PT':modes[mode][3]}
 const {seconds,previewMs,revealMs,bombRevealMs}=gameTiming
 return {
  ...(mode==='final'?{}:{points:defaultPoints(mode)}),
  ...(mode==='bomb'?{fuseMinSeconds:gameTiming.fuseMinSeconds,fuseMaxSeconds:gameTiming.fuseMaxSeconds}:{}),
  ...(mode==='final'?{bankSpeedPercent:gameTiming.bankSpeedPercent}:{}),
  seconds:mode==='bomb'?0:reel(mode)?minSeconds(mode):seconds,previewMs,intervalMs:reel(mode)?gameTiming.reelMs:0,revealMs:mode==='bomb'?bombRevealMs:revealMs,explanation}
}
// Draw each tile independently among choices that still allow a valid finish.
export function reelOrder(q:SampleQuestion,slots:number,draw:(max:number)=>number){
 const choices=q.options.map((_,i)=>i)
 const needed=choices.map(i=>i===q.correct?3:1)
 const order:number[]=[]
 for(let left=slots;left>0;left--){
  const required=needed.reduce((sum,n)=>sum+n,0)
  const eligible=choices.filter(i=>{
   if(i===order.at(-1)||(!needed[i]&&required===left))return false
   // Leave enough intervening slots to separate repeated appearances.
   return needed.every((n,j)=>i===j?n-1<=Math.floor((left-1)/2):n<=Math.ceil((left-1)/2))
  })
  const next=eligible[draw(eligible.length)]
  if(needed[next])needed[next]--
  order.push(next)
 }
 return order
}
export function optionInterval(mode:Mode,durationMs:number,intervalMs=0){
 if(reel(mode))return Math.min(intervalMs||gameTiming.reelMs,Math.floor(durationMs/minSlots(mode)))
 if(!intervalMs)return mode==='leap'?durationMs/4:0
 return Math.min(intervalMs,durationMs/4)
}
export function optionIndex(elapsed:number,gap:number){
 return gap?Math.min(3,Math.floor(elapsed/gap)):3
}
export function revealText(mode:Mode,text:string,shown:number){
 if(mode!=='leap'||shown===3)return text
 const characters=Array.from(text)
 return characters.slice(0,Math.ceil(characters.length*(shown+2)/5)).join('')+'…'
}
export function pictureStep(mode:Mode,elapsed:number,duration:number,tile:number){
 return mode==='visual'?tile:mode==='pixel'||mode==='zoom'?Math.min(7,Math.floor(elapsed*8/duration)):7
}
export function countdownPrize(elapsed:number,points=initialPrize){
 return Math.round(points*Math.max(0,10-Math.floor(elapsed/1000))/10)
}
export function picturePrize(elapsed:number,duration:number,points=1000){
 return Math.round(points*(5-Math.min(4,Math.floor(elapsed*5/duration)))/5)
}
export function speedPoints(elapsed:number,duration:number,points=1000){
 const fraction=Math.max(0,Math.min(1,1-elapsed/duration))
 return Math.round(points*(1+4*fraction)/5)
}
// Amount before wagers, streaks and multiplayer eligibility are applied.
export function answerPoints(mode:Mode,points:number,elapsed:number,duration:number,gap:number){
 switch(mode){
  case 'countdown':return countdownPrize(elapsed,points)
  case 'photoCountdown':return picturePrize(elapsed,duration,points)
  case 'visual':case 'snap':return speedPoints(elapsed%gap,gap,points)
  case 'speed':case 'leap':case 'pixel':case 'zoom':case 'streak':case 'photoStreak':
   return speedPoints(elapsed,duration,points)
  default:return points
 }
}
export interface SampleQuestion {
 text:string; options:string[]; correct:number; explanation:string
 frames?:string[]
 rotation?:number
}
export type Target={id:string;name:string;avatar:string}
export type Phase = "category"|"bet"|"target"|"vote"|"lobby" | "intro" | "preview" | "answer" | "reveal" | "sponsor" | "standings" | "podium" | "exhausted" | "ended"
export const bubbleLimit=20,phraseLimit=36
export const coffeeURL='https://buymeacoffee.com/mauzinni'
export type BubblePhrase={text:string;url?:string}
export const bubbleDuration={min:1,max:3600,default:6.5}
export type BubbleSettings={enabled:boolean;durationSeconds:number;randomize:boolean;en:BubblePhrase[];'pt-PT':BubblePhrase[]}
export function validWebURL(value:string){
 try{
  const url=new URL(value)
  return /^https?:\/\//i.test(value)&&!url.username&&!url.password&&value.length<=2048
 }catch{return false}
}
export const validBubbleURL=validWebURL
export const gameHistoryPageSize=30
export type GameRecord={code:string;startedAt:number;duration:number;players:number;scores:{name:string;score:number}[];origin:string|null;modes:Mode[]}
export interface Round { mode: Regular; count:number; seconds:number; category:string; difficulty:string; topic?:Topic } // undefined topic mixes the category
export interface Settings { lang: Lang; teams:number; teamPreset?:boolean; rounds:Round[] } // teams=0 for individual
export const standardRound=(mode:Regular,games?:GameConfig):Round=>({
 mode,count:Math.max(5,minQuestions(mode)),seconds:Math.max(minSeconds(mode),games?.[mode]?.seconds||defaultGame(mode).seconds||gameTiming.seconds),category:'all',difficulty:'all'
})
export const defaults = (lang:Lang,games?:GameConfig):Settings => {
 const pool=activeModes(games).filter(m=>modeAllowed(m,0))
 const casual=pool.filter(m=>m==='point'||m==='speed')
 const rounds=(casual.length?casual:pool.slice(0,2)).map(m=>standardRound(m,games))
 return {lang,teams:0,rounds}
}
export interface Player {
 id:string; name:string; avatar:string; team:number; connected:boolean; ready:boolean; ok:boolean; locked:boolean; out:boolean
} // png data url; team=0 unassigned, teams 1..4
export interface Contestant extends Player {
 teamTurn?:boolean; teamPoints?:number
 shields?:number; streak?:number; score:number; rank:number; bank:number; running:boolean; delta:number; choice:number|null
} // bank remaining ms at serverNow. choice public at reveal only. rank=final rank at podium
export interface Common {
 categoryOptions?:string[]
 chooser?:string
 categoryName?:string
 categoryDraw?:"tie"|"timeout"
 code:string;settings:Settings; phase:Phase; phaseId:string; paused:boolean; mode:Mode; round:number; number:number; serverNow:number; deadline:number|null} // round,number 1-based
export interface PhoneState extends Common {
 sponsorLink?:{name:string;url:string;skipAt:number}
 teamResponder?:string; breakScore?:number; snapAnswer?:string; categoryVote?:number; hasBomb?:boolean; mask?:number[]; targets?:Target[]; letter?:string; me:Player; teamCounts:number[] } // teamCounts[0]=team1
export interface HostState extends Common {
 spotElapsed?:number
 spot?:import('./sponsors').Spot
 returning?:'skip'|'return'
 preloadSpot?:string
 debug?:Pick<PhoneState,'mask'|'targets'|'letter'>
 games?:GameConfig
 bankSpeedPercent?:number
 pointsPerSecond?:number
 wrongAnswerSeconds?:number
 modePoints?:number
 modeDeduction?:number
 gameExplanation?:Record<Lang,string>
 durationMs?:number
 solo?:{categories?:CategoryLabels;correct:number}
 customCategories?:CategoryLabels
 previewRounds?:Round[]
 bombHolder?:string
 explosion?:{name:string;loss:number}
 picture?:{src:string;step:number;total?:number;alt:string;rotation?:number};actor?:string; note?:string; tile?:number; prize?:number; votes?:number[]; winners?:number[]; players:Contestant[]; results?:Contestant[]; joinUrl:string; question?:{text:string;options:string[];correct?:number;explanation?:string}; canStart:boolean; reason:string; canSkip:boolean; available:number[]; remaining:number
} // reason localized start blocker, canSkip = host may continue intro without disconnected. available per round
export interface HistoryItem { date:string; code:string; players:{name:string;score:number;rank:number;team:number}[] }
export type Cmd =
 | {type:"create"; lang:Lang; hostToken?:string; solo?:boolean; debug?:boolean}
 | {type:"restore";code:string;token:string; role:"host"|"phone"}
 | {type:"inspect";code:string}
 | {type:"join";code:string;name:string;avatar:string;team:number}
 | {type:"replace";code:string;name:string}
 | {type:"team";team:number}
 | {type:"ready";ready:boolean}
 | {type:"select";id:string;phaseId:string}
 | {type:"answer"; choice:number;phaseId:string}
 | {type:"start";phaseId:string;category?:string;name?:string}
 | {type:"ok"|"sponsorClick"|"skipSponsor"|"sponsorEnded"|"sponsorFailed"|"skip"|"pause"|"resume"|"end"|"replay";phaseId:string}
 | {type:"kick";id:string;offlineOnly?:boolean}
 | {type:"settings";settings:Settings}
 | {type:"history";hostToken:string}
export type Reply = {ok:boolean;cancelled?:boolean; error?:string;token?:string;code?:string; settings?:Settings;teamCounts?:number[];active?:boolean;history?:HistoryItem[]}
export type Send = (cmd:Cmd)=>Promise<Reply>
// socket events "cmd" (Cmd,ack Reply); "host" HostState, "phone" PhoneState, "replaced" ()

