import {readFileSync} from 'node:fs'
import {inCategory,pictureSets,type LibraryWording,type Lang,type Round,type Mode} from '../shared'
import type {Bank} from './content'
import {shuffle} from './config'

const pack:typeof import('../data/pictures/cards.json')=JSON.parse(readFileSync('data/pictures/cards.json','utf8'))
const frames:Record<string,string[]>=JSON.parse(readFileSync('data/pictures/frames.json','utf8'))
const byId=new Map(pack.map(c=>[c.id,c]))
if(byId.size!==pack.length)throw Error('Repeated picture ID')
for(const card of pack){
 if(!pictureSets[card.category]||!card.en||!card['pt-PT']||frames[card.id]?.length!==15||
    frames[card.id].some(s=>!s.startsWith('iVBORw0KGgo'))||
    pack.filter(c=>c.category===card.category).length<4)throw Error('Invalid picture '+card.id)
}
export type Picture=typeof pack[number] & {translations?:Record<Lang,LibraryWording>; customized?:boolean; alsoIn?:string[]}
const libraries=new WeakMap<object,{cards:Map<string,Picture>;frames:Record<string,string[]>}>()
export function pictures(bank:object){
 let library=libraries.get(bank)
 if(!library){
  library={cards:new Map(byId),frames:{...frames}}
  libraries.set(bank,library)
 }
 return library
}
export function imagePool(round:Round,excluded:Set<string>,bank:object=pack){
 return [...pictures(bank).cards.values()].filter(c=>!excluded.has(c.id)&&(round.category==='all'||(round.category==='custom'&&c.customized)||inCategory(c,round.category))
  &&(round.difficulty==='all'||round.difficulty===c.difficulty)).map(c=>c.id)
}
export function pictureQuestion(id:string,lang:Lang,snap:boolean,bank?:Bank){
 const {cards:byId}=pictures(bank??pack)
 const card=byId.get(id)!
 // New categories can start with one picture. Prefer local alternatives, then fill any gaps.
 const others:Picture[]=[]
 const seen=new Set([card[lang].toLowerCase()])
 function addChoices(pool:Picture[]){
  for(const other of shuffle(pool)){
   const key=other[lang].toLowerCase()
   if(seen.has(key))continue
   seen.add(key)
   others.push(other)
   if(others.length===3)break
  }
 }
 const all=[...byId.values()]
 addChoices(all.filter(c=>c.category===card.category))
 if(others.length<3)addChoices(all)
 const wording=card.translations?.[lang]
 const wrong=wording?.answers.slice(1)
 const options=shuffle([card,...(!snap&&wrong?.length?wrong.map((label,i)=>({...others[i],en:label,'pt-PT':label})):others)])
 const pt=lang==='pt-PT'
 const group=(bank?.customCategories?.[card.category]??pictureSets[card.category])[pt?1:0]
 const text=snap?(pt?'Procura · ':'Find · ')+card[lang]:
   wording?.detail?wording.detail:card.category==='flags'?(pt?'De que país é a bandeira?':'Which country flies this flag?'):
   card.category==='sports'?(pt?'Que desporto é este?':'Which sport is this?'):
   (pt?'O que vês?':'What do you see?')
 const correct=options.indexOf(card)
 const explanation=snap?(pt?'A imagem certa apareceu na posição ':'The matching picture was number ')+(correct+1)+'.':group+' · '+card[lang]
 return {id,text,options:options.map(c=>c[lang]),correct,explanation,images:options.map(c=>c.id)}
}
// Only export the displayed crop or thumbnail. The unrevealed art and labels stay server-side.
export function pictureFrame(q:{id:string;images?:string[];correct:number},m:Mode,step:number,reveal:boolean,lang:Lang,bank:object=pack){
 const {cards:byId,frames}=pictures(bank)
 const snap=m==='visual',total=snap?4:8
 const id=snap?q.images![reveal?q.correct:step]:q.id
 const slot=reveal||snap||step===7?7:m==='pixel'?step:step+8
 const alt=reveal?byId.get(id)![lang]:(lang==='en'?'Picture ':'Imagem ')+(step+1)+' / '+total
 return {src:'data:image/png;base64,'+frames[id][slot],step:reveal?(snap?q.correct:7):step,total,alt}
}
