import {pictureMode,modes,type Lang,type HostState,type Regular} from '../shared'
import type {HostSettings} from '../hostSettings'

export function situations(pt:boolean){
 const t=(en:string,ptText:string)=>pt?ptText:en
 const groups:{group:string;items:{id:string;title:string;example:string}[]}[]=[]
 function group(name:string){
  const items:{id:string;title:string;example:string}[]=[]
  groups.push({group:name,items})
  return (id:string,title:string,example:string)=>items.push({id,title,example})
 }
 const show=group(t('The show','O programa'))
 show('welcome',t('Welcome & sound preview','Boas-vindas e teste de som'),t('Hey there! Ready to play?','Olá! Vamos jogar?'))
 show('lobby',t('Waiting room','Sala de espera'),t('Scan the code to join!','Lê o código para entrar!'))
 show('category-vote',t('Category vote','Votação da categoria'),t('Vote for a category!','Votem na categoria!'))
 show('category-pick',t('Individual category choice','Escolha individual da categoria'),t('Pick a category!','Escolhe a categoria!'))
 show('standings',t('Round standings','Classificação da ronda'),t('Let’s see the scores!','Vamos ver os resultados!'))
 show('podium',t('Winner','Vitória'),t('We have a winner!','Temos um vencedor!'))
 show('solo',t('Solo results','Resultado a solo'),t('Time’s up! Here’s your score.','Acabou o tempo! Aqui está a tua pontuação.'))
 show('support',t('Coffee invitation','Convite para um café'),t('Enjoyed the game? Treat the creator to a coffee!','Gostaste do jogo? Oferece um café ao criador!'))
 show('exhausted',t('Out of questions','Sem perguntas'),t('We’re out of fresh questions!','Esgotaram-se as perguntas!'))
 const play=group(t('During play','Durante o jogo'))
 play('question',t('New question','Nova pergunta'),t('Here comes the next one!','Aí vem a próxima!'))
 play('picture',t('Picture question','Pergunta com imagem'),t('Eyes on the screen!','Olhos no ecrã!'))
 play('buzz',t('Snap & Visual Snap','À Vista e Imagem à Vista'),t('Get ready to buzz!','Prepara-te para carregar!'))
 play('burglar',t('Point Stealer · burglar','Rouba Pontos · ladrão'),t('Psst! Watch your points!','Psst! Olho nos pontos!'))
 play('bomb',t('Bomb ticking','Bomba a contar'),t('Quick, pass it on!','Depressa, passa a bomba!'))
 play('final',t('Time Bank question','Pergunta do Banco de Tempo'),t('Beat the clock!','Vence o relógio!'))
 play('stakes',t('Place a bet','Fazer uma aposta'),t('Choose your stake!','Escolhe a tua aposta!'))
 play('double',t('Safe or risk','Seguro ou arriscar'),t('Feeling lucky?','Sentes-te com sorte?'))
 play('friend',t('Choose a friend','Escolher um amigo'),t('Who can help you?','Quem te pode ajudar?'))
 play('hit',t('Choose a shield','Escolher um escudo'),t('Pick a rival!','Escolhe um rival!'))
 play('steal',t('Choose a theft target','Escolher a quem roubar'),t('Whose points will you take?','A quem vais roubar pontos?'))
 play('vote',t('Vote for the impostor','Votar no impostor'),t('Who’s the impostor?','Quem é o impostor?'))
 const result=group(t('Reactions','Reações'))
 result('correct',t('Correct answers','Respostas certas'),t('Nicely done!','Muito bem!'))
 result('mixed',t('Mixed answers','Respostas variadas'),t('Some of you got it!','Alguns acertaram!'))
 result('wrong',t('Wrong answers','Respostas erradas'),t('Better luck next time!','Mais sorte para a próxima!'))
 result('timeout',t('No answers','Sem respostas'),t('Time’s up!','Acabou o tempo!'))
 result('explosion',t('Bomb explodes','Explosão'),t('Boom!','Bum!'))
 result('pass',t('Bomb passed','Bomba passada'),t('Over to you!','Agora é contigo!'))
 result('shield',t('Shield lost','Escudo perdido'),t('There goes a shield!','Lá se foi um escudo!'))
 result('stolen',t('Points stolen','Pontos roubados'),t('Gotcha!','Apanhei-te!'))
 result('escaped',t('Theft missed','Roubo falhado'),t('They got away!','Escaparam!'))
 result('majority',t('Majority results','Resultado da maioria'),t('The votes are in!','Já temos os votos!'))
 result('impostor',t('Impostor revealed','Impostor revelado'),t('The secret is out!','Acabou o segredo!'))
 const intro=group(t('Round introductions','Apresentação das rondas'))
 for(const m of Object.keys(modes) as Regular[])intro('intro-'+m,modes[m][pt?1:0],modes[m][pt?3:2])
 intro('intro-final',t('Time Bank','Banco de Tempo'),t('Last player standing wins!','Ganha quem resistir até ao fim!'))
 intro('intro-solo',t('Solo Time Bank','Banco de Tempo a solo'),t('Keep going until time runs out!','Joga até o tempo acabar!'))
 return groups
}

// Older packs predate category selection. Missing prompts stay silent.
const optional=new Set(['category-vote','category-pick'])
const required=situations(false).flatMap(g=>g.items.map(i=>i.id)).filter(id=>!optional.has(id))
export const optionalScene=(id:string)=>optional.has(id)
export const playable=(active:Set<string>)=>required.every(id=>active.has(id))

export function situation(s:HostState,reaction:string){
 const m=s.mode
 switch(s.phase){
  case 'category':return s.players.some(p=>p.id===s.chooser)?'category-pick':'category-vote'
  case 'intro':return 'intro-'+(m==='final'&&s.players.length===1?'solo':m)
  case 'bet':case 'target':return m
  case 'preview':case 'answer':
   if(m==='steal')return 'burglar'
   if(m==='visual'||m==='snap')return 'buzz'
   if(m==='bomb'||m==='final')return m
   return pictureMode(m)?'picture':'question'
  case 'reveal':
   if(s.explosion)return 'explosion'
   if(m==='majority'||m==='impostor')return m
   if(m==='steal')return s.note?'stolen':'escaped'
   if(m==='bomb'&&s.note)return 'pass'
   if(m==='hit'&&s.note)return 'shield'
   return reaction
  case 'podium':return s.players.length===1?'solo':'podium'
  default:return s.phase
 }
}

export type Take={id:string;lang:Lang;pack?:string;scene:string;name:string;enabled:boolean;duration:number;blob:Blob}
export type ProjectTake=Pick<Take,'lang'|'scene'|'id'|'pack'>
// Older recordings did not have a pack name. Keep their original URLs and IDs.
export const packName=(c:ProjectTake)=>c.pack??'Gabriel'
export function projectUrl(c:ProjectTake){
 const suffix=c.pack?'.'+Array.from(new TextEncoder().encode(c.pack),n=>n.toString(16).padStart(2,'0')).join(''):''
 return '/api/gabriel/'+[c.lang,c.scene,c.id].join('.')+suffix+'.wav'
}
export async function loadProject(){
 const response=await fetch('/api/voices',{headers:location.pathname.toLowerCase().replace(/\/$/,'')==='/host'?{'X-Host':'1'}:{},signal:AbortSignal.timeout(4000)})
 if(!response.ok)throw Error('Voice library unavailable')
 const catalog=await response.json() as {clips:ProjectTake[];host?:HostSettings;registered?:{lang:Lang;name:string;owner?:string;author?:string}[]}
 return {...catalog,writable:response.headers.get('X-Project-Writable')==='1'}
}
let databaseName='buzzamos-gabriel'
export function useVoiceAccount(name:string){databaseName='buzzamos-gabriel-'+name}
let database:Promise<IDBDatabase>|undefined
function open(){
 return database??=new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open(databaseName,1)
  req.onupgradeneeded=()=>req.result.createObjectStore('takes',{keyPath:'id'}).createIndex('scene',['lang','scene'])
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
}
export async function takes():Promise<Take[]>{
 const db=await open()
 return new Promise((resolve,reject)=>{
  const req=db.transaction('takes').objectStore('takes').getAll()
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
}
export async function saveTake(take:Take,remove=false){
 return saveTakes([take],remove)
}
export async function saveTakes(rows:Take[],remove=false){
 const db=await open()
 return new Promise<void>((resolve,reject)=>{
  const tx=db.transaction('takes','readwrite')
  tx.oncomplete=()=>resolve()
  tx.onabort=()=>reject(tx.error)
  const store=tx.objectStore('takes')
  for(const take of rows){
   if(remove)store.delete(take.id)
   else store.put(take)
  }
 })
}
