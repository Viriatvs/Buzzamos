import {imagePool,pictureQuestion,pictures} from './pictures'
import {inCategory,pictureMode,social,type CategoryLabels,type Mode} from '../shared'
import {ballot,ballotCategories,socialIds} from './ballots'
import { readFileSync } from "node:fs"
import { z } from "zod"
import { topicsFor, type Lang, type Round, type Settings } from "../shared"
import { shuffle } from "./config"

const choice = z.object({ id:z.string().min(1), text:z.string().trim().min(1) })
const translation = z.object({
  prompt:z.string().trim().min(1),
  options:z.array(choice).length(4),
  explanation:z.string().trim().min(1),
})
const question = z.object({
  id:z.string().min(1),
  category:z.string().min(1),
  alsoIn:z.array(z.string()).optional(),
  tags:z.array(z.string()).default([]),
  type:z.literal("multiple_choice"),
  difficulty:z.enum(["easy","medium","hard"]),
  translations:z.object({ "en":translation, "pt-PT":translation }),
  correctOptionId:z.string().min(1)
}).passthrough()
export type Question = z.infer<typeof question>
export type Bank = Map<string,Question> & {customCategories?:CategoryLabels;deleted?:Set<string>}

export function readBank(path="data/questions/questions.json"):Bank {
  const records = z.array(question).min(1).parse(JSON.parse(readFileSync(path, "utf8")))
  const bank:Bank = new Map()
  for (const q of records) {
    if (bank.has(q.id)) throw new Error("Duplicate question ID "+q.id)
    for (const translation of Object.values(q.translations)) {
      const ids = new Set(translation.options.map(o=>o.id))
      const names = new Set(translation.options.map(o=>o.text.toLocaleLowerCase()))
      if (ids.size!==4 || !ids.has(q.correctOptionId) || names.size!==4) {
        throw new Error("Invalid choice set in "+q.id)
      }
    }
    bank.set(q.id,q)
  }
  return bank
}

export function matches(q:Question, round:Round) {
  return (round.category === "all" || round.category==="general" || (round.category==="custom" && q.id.startsWith("user-")) || inCategory(q,round.category))
      && (!round.topic || q.tags.includes(round.topic))
      && (round.difficulty === "all" || q.difficulty === round.difficulty)
}

// Draw once per group before repeating. Preserve the order within each group
// and keep every ID available for more constrained rounds.
export function mixGroups(ids:string[],groupFor:(id:string)=>string,rotation?:Rotation) {
  const groups = new Map<string,string[]>()
  for (const id of ids) {
    const key=groupFor(id)
    if (!groups.has(key)) groups.set(key,[])
    groups.get(key)!.push(id)
  }
  for(const group of groups.values())group.reverse()
  const result:string[]=[]
  while (result.length<ids.length) {
    for (const group of shuffle([...groups.values()])) {
      if (group.length) result.push(group.pop()!)
    }
  }
  return prioritize(result,rotation)
}

export type Rotation=Record<string,[recent:number,count:number,last:number]>

// Stable sorting preserves the category mix among equally ranked questions.
function prioritize(ids:string[],rotation?:Rotation){
  if(!rotation)return ids
  const rank=(id:string)=>Object.hasOwn(rotation,id)?rotation[id]:[0,0,0]
  return ids.sort((a,b)=>{
    const x=rank(a),y=rank(b)
    return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]
  })
}

// Each constrained slot needs a different ID. Augmenting paths let a more
// constrained round reclaim a question that an earlier mixed round can spare.
export function plan(bank:Bank, settings:Settings, used:string[], randomize=false, finalReserve=1, rotation?:Rotation) {
  const excluded = new Set(used)
  const remaining = Array.from(bank.values()).filter(q=>!excluded.has(q.id))
  const polls=socialIds.filter(id=>!excluded.has(id)&&!bank.deleted?.has(id))
  const mixed = new Map<string,string[]>()
  const pools = settings.rounds.map(round => {
    const general=round.category==='general'
    const draw=(ids:string[])=>randomize?prioritize(shuffle(ids),rotation):ids
    if(pictureMode(round.mode)){
      const ids=imagePool(round,excluded,bank)
      return draw(ids)
    }
    if(social(round.mode)){
      const ids=general||round.category==='all'?polls:polls.filter(id=>ballotCategories(id).includes(round.category))
      return draw(ids)
    }
    const matchesRound = remaining.filter(q=>matches(q,round))
    if (randomize && topicsFor(round.category).length && !round.topic) {
      const key=round.category+":"+round.difficulty
      if (!mixed.has(key)) mixed.set(key,mixGroups(shuffle(matchesRound.map(q=>q.id)),
        id=>topicsFor(round.category).find(tag=>bank.get(id)!.tags.includes(tag))??'other',rotation))
      return mixed.get(key)!
    }
    const ids = matchesRound.map(q=>q.id)
    return draw(ids)
  })
  const slots:string[][]=[]
  const allocation = new Map<string,number>()
  const reserve = (slot:number, visited:Set<string>):boolean => {
    for (const id of slots[slot]) {
      if (!allocation.has(id)) {
        allocation.set(id,slot)
        return true
      }
    }
    for (const id of slots[slot]) {
      if (visited.has(id)) continue
      visited.add(id)
      const owner = allocation.get(id)
      if (owner===undefined || reserve(owner,visited)) {
        allocation.set(id,slot)
        return true
      }
    }
    return false
  }
  const regularCount = settings.rounds.reduce((n,r)=>n+(social(r.mode)||pictureMode(r.mode)?0:r.count),0)
  const enough = regularCount + finalReserve <= remaining.length && settings.rounds.every((round,i)=>{
    // Mix each round after earlier rounds have taken their questions.
    let pool=pools[i]
    if(randomize&&round.category==='general'){
      const groupFor=(id:string)=>pictureMode(round.mode)?pictures(bank).cards.get(id)!.category:
        social(round.mode)?ballotCategories(id)[0]:bank.get(id)!.category
      const available=pool.filter(id=>!allocation.has(id))
      const reserved=pool.filter(id=>allocation.has(id))
      pool=mixGroups(available,groupFor,rotation).concat(reserved)
    }
    for(let n=0;n<round.count;n++){
      slots.push(pool)
      if(!reserve(slots.length-1,new Set()))return false
    }
    return true
  })
  const ordered = [...allocation].sort((a,b)=>a[1]-b[1]).map(([id])=>id)
  const finalPool = finalReserve || settings.rounds.some(r=>r.mode==='bomb') ? remaining.filter(q=>!allocation.has(q.id)).map(q=>q.id) : []
  return {
    enough, available:pools.map(p=>p.length), remaining:remaining.length,
    deck: enough ? ordered.concat(randomize ? prioritize(shuffle(finalPool),rotation) : finalPool) : []
  }
}

export function prepareQuestion(bank:Bank,id:string,mode:Mode,lang:Lang){
 if(pictureMode(mode))return pictureQuestion(id,lang,mode==='visual',bank)
 const q=bank.get(id)
 if(!q)return ballot(id,lang,mode==='impostor')
 return prepare(q,lang)
}

export function prepare(q:Question, lang:Lang) {
  const translated = q.translations[lang]
  const options = shuffle(translated.options)
  return {
    id:q.id, text:translated.prompt, options:options.map(o=>o.text),
    correct:options.findIndex(o=>o.id===q.correctOptionId), explanation:translated.explanation,
  }
}

