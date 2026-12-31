import {readFileSync} from 'node:fs'
import {randomInt} from 'node:crypto'
import {inCategory,pictureSets,type LibraryWording,type Lang,type Round,type Mode} from '../shared'
import type {Bank} from './content'
import {shuffle} from './config'
import movies from '../data/pictures/movies.json' with {type:'json'}
import anime from '../data/pictures/anime.json' with {type:'json'}
import animals from '../data/pictures/animals.json' with {type:'json'}
import science from '../data/pictures/science.json' with {type:'json'}

export type Picture=typeof import('../data/pictures/cards.json')[number] & {translations?:Record<Lang,LibraryWording>; customized?:boolean; alsoIn?:string[]}
const pack:Picture[]=JSON.parse(readFileSync('data/pictures/cards.json','utf8'))
const frames:Record<string,string[]>=JSON.parse(readFileSync('data/pictures/frames.json','utf8'))
Object.assign(frames,JSON.parse(readFileSync('data/pictures/movie-frames.json','utf8')))
Object.assign(frames,JSON.parse(readFileSync('data/pictures/animal-frames.json','utf8')))
Object.assign(frames,JSON.parse(readFileSync('data/pictures/anime-frames.json','utf8')))
Object.assign(frames,JSON.parse(readFileSync('data/pictures/science-frames.json','utf8')))
function photoWording(id:string,answers:string[],detail:string):LibraryWording{
 if(answers.length!==4||new Set(answers.map(s=>s.trim().toLowerCase())).size!==4||
    answers.some(s=>!s.trim()||s.length>56))throw Error('Invalid picture choices '+id)
 return {title:answers[0],answers,detail}
}
for(const [category,photos,en,pt] of [
 ['movies',movies,'Which film is this scene from?','De que filme é esta cena?'],
 ['anime',anime,'Which anime is this?','Que anime é este?']
] as const)for(const {id,title,wrong,difficulty} of photos){
 const answers=[title,...wrong]
 const alsoIn=category==='anime'?['series','nerd']:undefined
 pack.push({id,category,alsoIn,difficulty,icon:'',en:title,'pt-PT':title,translations:{
  en:photoWording(id,answers,en),
  'pt-PT':photoWording(id,answers,pt)
 }})
}
for(const [category,items,promptEn,promptPt] of [
 ['animals',animals,'Which animal is this?','Que animal é este?'],
 ['science',science.molecules,'Which molecule does this model show?','Que molécula representa este modelo?'],
 ['science',science.plants,'Which part of the plant is highlighted?','Que parte da planta está em destaque?'],
 ['science',science.organs,'Which organ or pair of organs is highlighted?','Que órgão ou par de órgãos está em destaque?'],
 ['science',science.bones,'Which bone is highlighted?','Que osso está em destaque?'],
 ['science',science.neurons,'Which part of the neuron is highlighted?','Que parte do neurónio está em destaque?'],
 ['science',science.planets,'Which planet is shown?','Que planeta está representado?'],
 ['science',science.objects,'What does this illustration show?','O que representa esta ilustração?'],
 ['science',science.rockets,'What is highlighted in this rocket cutaway?','O que está em destaque neste corte do foguetão?']
] as const)for(const item of items){
 const {id,difficulty}=item
 const en=photoWording(id,item.en,promptEn)
 const pt=photoWording(id,item['pt-PT'],promptPt)
 pack.push({id,category,difficulty,icon:'',en:en.title,'pt-PT':pt.title,translations:{en,'pt-PT':pt}})
}
const byId=new Map(pack.map(c=>[c.id,c]))
if(byId.size!==pack.length)throw Error('Repeated picture ID')
for(const card of pack){
 if(!pictureSets[card.category]||!card.en||!card['pt-PT']||frames[card.id]?.length!==15||
    frames[card.id].some(s=>!s.startsWith('iVBORw0KGgo'))||
    pack.filter(c=>c.category===card.category).length<4)throw Error('Invalid picture '+card.id)
}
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
 return [...pictures(bank).cards.values()].filter(c=>!excluded.has(c.id)&&(round.category==='all'||round.category==='general'||(round.category==='custom'&&c.customized)||inCategory(c,round.category))
  &&(round.difficulty==='all'||round.difficulty===c.difficulty)).map(c=>c.id)
}
export function pictureQuestion(id:string,lang:Lang,snap:boolean,bank?:Bank){
 const {cards:byId}=pictures(bank??pack)
 const card=byId.get(id)!
 // New categories can start with one picture. Prefer local alternatives, then fill any gaps.
 const limit=3
 const others:Picture[]=[]
 const seen=new Set([card[lang].toLowerCase()])
 function addChoices(pool:Picture[]){
  for(const other of shuffle(pool)){
   const key=other[lang].toLowerCase()
   if(seen.has(key))continue
   seen.add(key)
   others.push(other)
   if(others.length===limit)break
  }
 }
 const all=[...byId.values()]
 addChoices(all.filter(c=>c.category===card.category))
 if(others.length<limit)addChoices(all)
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
 const explanation=group+' · '+card[lang]
 return {id,text,options:options.map(c=>c[lang]),correct,explanation,images:options.map(c=>c.id)}
}
export function pictureRotation(mode:Mode){
 return mode==='pixel'||mode==='zoom'?randomInt(4)*90:undefined
}
// Only export the displayed crop or thumbnail. The unrevealed art and labels stay server-side.
export function pictureFrame(q:{id:string;images?:string[];correct:number;rotation?:number},m:Mode,step:number,reveal:boolean,lang:Lang,bank:object=pack){
 const {cards:byId,frames}=pictures(bank)
 const snap=m==='visual',total=snap?undefined:8
 const id=snap?q.images![reveal?q.correct:step]:q.id
 const slot=reveal||snap||step===7?7:m==='pixel'?step:step+8
 const alt=reveal?byId.get(id)![lang]:snap?(lang==='en'?'Picture':'Imagem'):(lang==='en'?'Picture ':'Imagem ')+(step+1)+' / '+total
 return {src:'data:image/png;base64,'+frames[id][slot],step:snap?0:reveal?7:step,total,alt,rotation:reveal?undefined:q.rotation}
}
