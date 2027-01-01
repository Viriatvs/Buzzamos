import { ballotCategories } from "./ballots"
import {imagePool,pictureFrame,pictureQuestion,pictures} from './pictures'
import movies from '../data/pictures/movies.json'
import anime from '../data/pictures/anime.json'
import animals from '../data/pictures/animals.json'
import science from '../data/pictures/science.json'
import {pictureModes} from '../shared'
import test from "node:test"
import assert from "node:assert/strict"
import { input } from "./input"
import { defaultGame, defaults, topicsFor, type Cmd, type Regular, multiplayerOnly, modes } from "../shared"
import { matches, plan, readBank } from "./content"
import { refreshTeamTurns, addPlayer, advance, asHost, asPhone, command, configure, createRoom, mode, nextWake, speedPoints, standings, type Room } from "./engine"
import { RuleError } from "./config"

import {schedule as sponsorSchedule} from './sponsors'
import {sponsorDefaults,type Campaign} from '../sponsors'
const bank=readBank()

const campaign:Campaign={id:'a',name:'Test',media:'test.png',url:'https://example.com/sale',lang:'both',seconds:10,skip:5,
 active:true,weight:1,start:'',end:'',sound:false}
const ads={...sponsorDefaults,enabled:true,campaigns:[campaign]}
test('sponsor placement excludes short games, adjacent breaks, duplicate campaigns and the finale',()=>{
 const r=lobby()
 assert.equal(sponsorSchedule(ads,r),undefined)
 r.settings.rounds=Array(6).fill(r.settings.rounds[0])
 assert.deepEqual(Object.keys(sponsorSchedule(ads,r)!),['3'])
 assert.equal(sponsorSchedule({...ads,enabled:false},r),undefined)
 assert.equal(sponsorSchedule({...ads,campaigns:[{...campaign,lang:'pt-PT'},{...campaign,start:'2030-01-01'}]},r),undefined)
 const c={...ads,campaigns:['a','b','c'].map(id=>({...campaign,id})),limit:3}
 const plan=sponsorSchedule({...c,frequency:'custom',rounds:[2,3,4,6]},r)!
 assert.deepEqual(Object.keys(plan),['2','4'])
 assert.notEqual(plan[2].id,plan[4].id)
})

function commercial(){
 const r=lobby()
 r.settings.rounds.push({...r.settings.rounds[0]})
 act(r,{type:'start',phaseId:r.phaseId})
 r.spots=sponsorSchedule(ads,r)
 for(let i=0;i<2;i++){
  open(r)
  choose(r,0);choose(r,1)
  wake(r)
  assert.equal(r.phase,'standings')
  wake(r)
 }
 assert.equal(r.phase,'sponsor')
 return r
}
test('only the host can skip after five seconds, pause freezes the remaining time',()=>{
 const r=commercial()
 const scores=r.players.map(p=>p.score)
 const phaseId=r.phaseId
 const skip={type:'skipSponsor',phaseId} as const
 assert.ok(input.safeParse(skip).success)
 assert.equal(host(r).spot?.name,'Test')
 const phone=()=>asPhone(r,r.players[0].id,r.at)
 assert.deepEqual(phone().sponsorLink,{name:'Test',url:campaign.url,skipAt:r.at+5000})
 assert.equal('spot' in asPhone(r,r.players[0].id,r.at),false)
 assert.throws(()=>act(r,skip))
 advance(r,r.at+4999,bank)
 act(r,{type:'pause',phaseId})
 command(r,null,{type:'resume',phaseId},bank,r.at+10000)
 assert.equal(host(r).spotElapsed,4999)
 assert.equal(phone().sponsorLink!.skipAt-phone().serverNow,1)
 assert.throws(()=>act(r,skip))
 advance(r,r.at+1,bank)
 assert.throws(()=>act(r,skip,0))
 act(r,skip)
 assert.equal(host(r).returning,'skip')
 assert.equal(phone().sponsorLink,undefined)
 assert.throws(()=>act(r,skip))
 wake(r)
 assert.equal(r.phase,'category')
 assert.equal(r.round,3)
 assert.deepEqual(r.players.map(p=>p.score),scores)
})
test('normal and skipped ads wait for host audio completion before the next round',()=>{
 for(const skip of [false,true]){
  const r=commercial()
  r.spots![r.round].takes.push({line:'return',lang:'en',presenter:'Gabriel',file:'back.wav'})
  assert.throws(()=>act(r,{type:'sponsorEnded',phaseId:r.phaseId}))
  if(skip){
   advance(r,r.at+5000,bank)
   act(r,{type:'skipSponsor',phaseId:r.phaseId})
  }else wake(r)
  advance(r,r.at+65000,bank)
  assert.equal(host(r).returning,skip?'skip':'return')
  const done={type:'sponsorEnded',phaseId:r.phaseId} as const
  assert.throws(()=>act(r,done,0))
  act(r,done)
  assert.equal(r.phase,'category')
  assert.equal(r.round,3)
  assert.throws(()=>act(r,done))
 }
})
test('sponsor times out automatically or advances immediately on failed media',()=>{
 for(const failed of [false,true]){
  const r=commercial()
  if(failed)act(r,{type:'sponsorFailed',phaseId:r.phaseId})
  else {wake(r);assert.equal(host(r).returning,'return');wake(r)}
  assert.equal(r.phase,'category')
  assert.equal(r.round,3)
  assert.equal(host(r).spot,undefined)
 }
})

const lobby=(count=2,teams=0)=>{
  const r=createRoom("X234YZ","host","en",10_000)
  r.tuning={...r.tuning,regularMs:0,msPerPoint:10,finalQuestionMs:12000}
  configure(r,{...defaults("en"),teams,rounds:defaults("en").rounds.map(row=>({...row,count:1}))})
  for (let i=0;i<count;i++) addPlayer(r,"Player "+i,"image",teams ? (i%teams)+1 : 0,"token"+i).ready=true
  return r
}
const act=(r:Room,cmd:Cmd,player?:number)=>command(r,player===undefined ? null : r.players[player].id,cmd,bank,r.at)
const host=(r:Room)=>asHost(r,bank,"url",r.at)
const wake=(r:Room)=>{const when=nextWake(r); assert.ok(Number.isFinite(when)); advance(r,when,bank)}
function open(r:Room) {
  if(r.phase==="category")wake(r)
  assert.equal(r.phase,"intro")
  for (const [i,p] of r.players.entries()) if (!p.out) act(r,{type:"ok",phaseId:r.phaseId},i)
  assert.equal(r.phase,"preview")
  wake(r)
  assert.equal(r.phase,"answer")
}
function choose(r:Room,i:number,good=true) {
  act(r,{type:"answer",phaseId:r.phaseId,choice:(r.current!.correct+(good?0:1))%4},i)
}
function final(clocks:number[],games?:Room['games']) {
  const r=lobby(clocks.length)
  if(games)r.games=games
  r.settings.rounds.length=1
  act(r,{type:"start",phaseId:r.phaseId})
  open(r)
  wake(r)
  r.players.forEach((p,i)=>{p.score=clocks[i]*100})
  wake(r)
  wake(r)
  return r
}

test("Debug runs exactly two questions in every mode and pauses computer turns",()=>{
  const r=createRoom("X234YZ","host","en",10000,"debug")
  assert.ok(host(r).canStart)
  assert.throws(()=>act(r,{type:"settings",settings:defaults("en")}),RuleError)
  act(r,{type:"start",phaseId:r.phaseId})
  act(r,{type:"ok",phaseId:r.phaseId})
  wake(r)
  const delay=r.debug!.botAt!-r.at
  assert.ok(delay>=2200&&delay<=3500)
  act(r,{type:"pause",phaseId:r.phaseId})
  assert.equal(nextWake(r),Infinity)
  command(r,null,{type:"resume",phaseId:r.phaseId},bank,r.at+10000)
  assert.equal(nextWake(r),r.at+delay)
  wake(r)
  assert.ok(r.players[1].locked)
  for(let i=0;i<600&&r.phase!=="podium";i++){
    const {debug,phaseId}=host(r)
    if(debug?.targets?.length)act(r,{type:"select",id:debug.targets[0].id,phaseId})
    else if(debug?.mask?.length)act(r,{type:"answer",choice:debug.mask[0],phaseId})
    else wake(r)
  }
  assert.equal(r.phase,"podium")
  for(const mode of [...Object.keys(modes),"final"]){
    const events=r.log.filter(e=>e.mode===mode)
    assert.deepEqual(events.map(e=>e.number),[1,2],mode)
    for(const e of events){
      assert.equal(e.answers.length,mode==="impostor"||mode==="majority"?3:2)
      const firstBuzzWins=mode==='steal'&&e.answers[0].correct
      assert.equal(e.answers.filter(a=>a.choice!==null).length,firstBuzzWins||["friend","bomb"].includes(mode)?1:e.answers.length,mode)
    }
  }
  assert.equal(new Set(r.used).size,42)
  act(r,{type:"replay",phaseId:r.phaseId})
  assert.ok(host(r).canStart)
  assert.equal(r.players.length,2)
  act(r,{type:"start",phaseId:r.phaseId})
  advance(r,r.at+3600000,bank)
  assert.equal(r.log.length,42)
})

test("Single device plays five different games in one category, then goes straight to results",()=>{
  const r=createRoom("X234YZ","host","en",10_000,true)
  const options=host(r).solo!.categories!
  assert.ok(options.geography)
  assert.ok(!options.all)
  assert.throws(()=>act(r,{type:"settings",settings:defaults("en")}),RuleError)
  assert.throws(()=>act(r,{type:"start",phaseId:r.phaseId,name:"Ana",category:"unknown"}),RuleError)
  assert.throws(()=>act(r,{type:"start",phaseId:r.phaseId}),RuleError)
  act(r,{type:"start",phaseId:r.phaseId,name:"Ana",category:"geography"})
  assert.equal(host(r).players[0].name,"Ana")
  assert.equal(host(r).categoryName,"Geography")
  const played=new Set<string>()
  let previousColor:number|undefined
  for(let round=1;round<=5;round++){
    assert.equal(r.round,round)
    if(round>1){
      assert.equal(host(r).phase,"intro")
      act(r,{type:"ok",phaseId:r.phaseId})
    }
    played.add(mode(r))
    for(let n=1;n<=5;n++){
      assert.equal(host(r).phase,"preview")
      assert.equal(r.number,n)
      assert.ok(matches(bank.get(r.current!.id)!,r.settings.rounds[0]))
      assert.equal(host(r).question!.options.length,mode(r)==='leap'?4:0)
      wake(r)
      assert.equal(host(r).phase,"answer")
      assert.equal(host(r).question!.options.length,4)
      assert.equal(host(r).question!.correct,undefined)
      const current=r.current!, source=bank.get(current.id)!
      assert.notEqual(current.correct,previousColor)
      previousColor=current.correct
      assert.equal(current.options[current.correct],source.translations.en.options.find(o=>o.id===source.correctOptionId)!.text)
      if(mode(r)==='leap')assert.deepEqual(host(r).question!.options,current.options)
      const answer:Cmd={type:"answer",choice:r.current!.correct,phaseId:r.phaseId}
      if(round===1&&n===1)wake(r) // Timeout
      else act(r,answer)
      assert.equal(host(r).phase,"reveal")
      assert.equal(host(r).question!.correct,answer.choice)
      assert.throws(()=>act(r,answer),RuleError)
      wake(r)
    }
  }
  assert.equal(played.size,5)
  assert.equal(new Set(r.used).size,25)
  assert.equal(r.deck.length,0)
  assert.equal(host(r).phase,"podium")
  assert.equal(host(r).solo!.correct,24)
  assert.ok(r.players[0].score>0)
  act(r,{type:"replay",phaseId:r.phaseId})
  assert.equal(host(r).phase,"lobby")
  assert.equal(host(r).solo!.correct,0)
  assert.equal(r.players[0].score,0)
  act(r,{type:"start",phaseId:r.phaseId,name:"Sam"})
  assert.equal(host(r).players[0].name,"Sam")
  assert.ok(options[r.settings.rounds[0].category])
  assert.equal(new Set(r.settings.rounds.map(round=>round.category)).size,1)
})

test("General mixes categories inside every solo game, including the default start",()=>{
  for(const category of [undefined,'general']){
    const r=createRoom("X234YZ","host","en",10_000,true)
    act(r,{type:"start",phaseId:r.phaseId,name:"Ana",category})
    assert.equal(host(r).categoryName,"General")
    const ids=[r.current!.id,...r.deck]
    assert.equal(new Set(ids).size,25)
    for(let i=0;i<25;i+=5){
      assert.equal(new Set(ids.slice(i,i+5).map(id=>bank.get(id)!.category)).size,5)
    }
  }
})

test("General mixes eligible picture, social and text categories and reserves later rounds",()=>{
  const settings=defaults('en')
  const base={...settings.rounds[0],category:'general',count:4}
  settings.rounds=[{...base,mode:'zoom'},{...base,mode:'majority'},
    {...base,mode:'point',difficulty:'easy'},{...base,mode:'speed',category:'geography'}]
  const {deck,enough}=plan(bank,settings,[],true,0)
  assert.ok(enough)
  assert.equal(new Set(deck).size,16)
  assert.equal(new Set(deck.slice(0,4).map(id=>pictures(bank).cards.get(id)!.category)).size,4)
  assert.equal(new Set(deck.slice(4,8).map(id=>ballotCategories(id)[0])).size,4)
  assert.equal(new Set(deck.slice(8,12).map(id=>bank.get(id)!.category)).size,4)
  assert.ok(deck.slice(8,12).every(id=>bank.get(id)!.difficulty==='easy'))
  assert.ok(deck.slice(12).every(id=>matches(bank.get(id)!,settings.rounds[3])))
})

test("Single device accepts exactly 25 distinct questions including shared categories",()=>{
  const r=createRoom("X234YZ","host","pt-PT",100,true)
  const mini:typeof bank=new Map([...bank].slice(0,25).map(([id,q])=>[id,{...q,category:"general",alsoIn:["cat-a"]}]))
  mini.customCategories={"cat-a":["Custom","Personalizada"]}
  const lobby=()=>asHost(r,mini,"",r.at)
  assert.ok(lobby().solo!.categories!["cat-a"])
  const [id,q]=[...mini][0]
  mini.delete(id)
  assert.equal(lobby().canStart,false)
  assert.throws(()=>command(r,null,{type:"start",phaseId:r.phaseId,name:"Ana"},mini,r.at),RuleError)
  mini.set(id,q)
  command(r,null,{type:"start",category:"cat-a",name:"Ana",phaseId:r.phaseId},mini,r.at)
  assert.equal(lobby().categoryName,"Personalizada")
  assert.equal(lobby().remaining,24)
})

test("Solo replaces multiplayer rounds once, keeps manual duplicates and restores settings on replay",()=>{
  const r=lobby(1)
  const list:Regular[]=['point','point','bomb','steal','friend','hit','majority','impostor']
  r.settings.rounds=list.map(mode=>({...r.settings.rounds[0],mode}))
  const preview=host(r)
  assert.ok(preview.canStart)
  act(r,{type:'start',phaseId:r.phaseId})
  assert.deepEqual(r.settings.rounds,preview.previewRounds)
  const selected=r.settings.rounds.map(x=>x.mode)
  assert.equal(selected.length,list.length)
  assert.deepEqual(selected.slice(0,2),['point','point'])
  assert.equal(new Set(selected).size,list.length-1)
  assert.ok(!selected.some(multiplayerOnly))
  for(let i=0;i<200&&r.phase!=='podium';i++){
    if(r.phase==='intro')act(r,{type:'ok',phaseId:r.phaseId},0)
    else wake(r)
  }
  assert.equal(r.phase,'podium')
  act(r,{type:'replay',phaseId:r.phaseId})
  assert.deepEqual(r.settings.rounds.map(x=>x.mode),list)
})
test("Two players get stable Majority and Impostor replacements without changing teams or the saved lineup",()=>{
  const r=lobby(2,2)
  const list:Regular[]=['impostor','speed','point','steal','majority']
  r.settings.rounds=list.map(mode=>({...r.settings.rounds[0],mode}))
  const preview=host(r)
  assert.ok(preview.canStart)
  const rounds=preview.previewRounds!
  assert.deepEqual(host(r).previewRounds,rounds)
  assert.equal(rounds.length,list.length)
  assert.equal(new Set(rounds.map(x=>x.mode)).size,list.length)
  assert.deepEqual(rounds.slice(1,4),r.settings.rounds.slice(1,4))
  assert.ok(!rounds.some(x=>x.mode==='impostor'||x.mode==='majority'||x.mode==='bomb'))
  const third=addPlayer(r,'Third','image',1,'third')
  assert.equal(host(r).previewRounds,undefined)
  assert.equal(host(r).settings.rounds[0].mode,'impostor')
  act(r,{type:'kick',id:third.id})
  act(r,{type:'start',phaseId:r.phaseId})
  assert.deepEqual(r.settings.rounds,rounds)
  assert.deepEqual(r.players.map(p=>p.team),[1,2])
  assert.equal(r.settings.teams,2)
  assert.deepEqual(r.originalSettings?.rounds.map(x=>x.mode),list)
})
test("Solo plays Time Bank until the clock runs out",()=>{
  const r=final([12])
  open(r)
  choose(r,0)
  wake(r)
  wake(r)
  assert.equal(r.phase,'answer')
  choose(r,0,false)
  assert.equal(r.players[0].bank,2000)
  wake(r)
  wake(r)
  wake(r)
  wake(r)
  assert.equal(r.phase,'podium')
})
test("All six picture modes show a clue and score in solo play",()=>{
  for(const mode of ['photoPoint','photoCountdown','photoStreak','pixel','zoom','visual'] as const){
    const r=lobby(1)
    r.settings.rounds=[{...r.settings.rounds[0],mode}]
    act(r,{type:'start',phaseId:r.phaseId})
    open(r)
    assert.ok(host(r).picture?.src,modes[mode][0])
    if(mode==='visual')for(let i=0;i<r.current!.order!.indexOf(r.current!.correct);i++)wake(r)
    act(r,{type:'answer',choice:mode==='visual'?0:r.current!.correct,phaseId:r.phaseId},0)
    if(mode==='visual')advance(r,r.timer!,bank)
    assert.equal(r.players[0].score,1000)
  }
})
test("Overlapping narrow and broad filters use unique IDs and preserve final stock",()=>{
  const settings=defaults("en")
  settings.rounds[1].category="geography"
  settings.rounds[1].difficulty="hard"
  const hard=[...bank.values()].filter(q=>matches(q,settings.rounds[1]))
  settings.rounds[1].count=hard.length
  const p=plan(bank,settings,[])
  assert.equal(p.enough,true)
  assert.equal(new Set(p.deck).size,bank.size)
  assert.deepEqual(p.deck.slice(5,5+hard.length).sort(),hard.map(q=>q.id).sort())
  assert.equal(plan(bank,settings,[hard[0].id]).enough,false)
  settings.rounds[0]={...settings.rounds[1],count:1}
  assert.equal(plan(bank,settings,[]).enough,false)
})
test("Lobby validation, capacity, team constraints, authorization and reset",()=>{
  const r=lobby(8)
  assert.equal(host(r).canStart,true)
  assert.throws(()=>addPlayer(r,"one too many","",0,"other"),RuleError)
  assert.throws(()=>act(r,{type:"start",phaseId:r.phaseId},0),RuleError)
  configure(r,{...r.settings,teams:4})
  assert.equal(host(r).canStart,false)
  assert.ok(r.players.every(p=>!p.ready))
  assert.throws(()=>act(r,{type:"ready",ready:true},0),RuleError)
  const teams=lobby(16,4)
  assert.equal(host(teams).canStart,true)
  assert.throws(()=>act(teams,{type:"team",team:1},2),RuleError)
  assert.throws(()=>addPlayer(teams,"overflow","",0,"other"),RuleError)
  act(teams,{type:"kick",id:teams.players[0].id})
  act(teams,{type:"team",team:1},1)
  assert.equal(teams.players[1].ready,false)
})
test("Full match with secret answers, stale inputs, fixed and speed points, final and replay",()=>{
  const r=lobby()
  act(r,{type:"start",phaseId:r.phaseId})
  open(r)
  const phaseId=r.phaseId
  assert.equal(host(r).question?.correct,undefined)
  const phone=asPhone(r,r.players[0].id,r.at)
  assert.ok(!("question" in phone) && !("score" in phone.me) && !("auth" in phone.me))
  choose(r,0)
  assert.equal(host(r).players[0].choice,null)
  assert.throws(()=>choose(r,0),RuleError)
  advance(r,r.at+4_000,bank)
  choose(r,1)
  assert.equal(host(r).question?.correct,r.current!.correct)
  assert.deepEqual(r.players.map(p=>p.score),[1000,1000])
  wake(r); wake(r); open(r)
  assert.equal(mode(r),"speed")
  assert.throws(()=>act(r,{type:"answer",phaseId,choice:0},0),RuleError)
  advance(r,r.at+3000,bank)
  choose(r,0)
  advance(r,r.at+6000,bank)
  choose(r,1)
  assert.deepEqual(r.players.map(p=>p.score),[1800,1400])
  wake(r); wake(r); open(r)
  assert.equal(mode(r),"final")
  choose(r,0)
  choose(r,1,false)
  assert.deepEqual(r.players.map(p=>p.bank),[18000,4000])
  wake(r); wake(r)
  choose(r,0)
  wake(r)
  assert.equal(r.phase,"reveal")
  wake(r)
  assert.equal(r.phase,"podium")
  assert.deepEqual(standings(r).map(p=>p.rank),[1,2])
  assert.deepEqual(r.players.map(p=>p.score),[1800,1400])
  assert.equal(r.log.length,4)
  const prior=[...r.used]
  act(r,{type:"replay",phaseId:r.phaseId})
  r.players.forEach(p=>{p.ready=true})
  act(r,{type:"start",phaseId:r.phaseId})
  assert.ok(r.deck.every(id=>!prior.includes(id)))
})
test("Time Bank converts points proportionally and charges the configured seconds once",()=>{
  for(const penalty of [0,3,20]){
    const r=final([20,15],{final:{...defaultGame('final'),pointsPerSecond:400,wrongAnswerSeconds:penalty}})
    assert.deepEqual(r.players.map(p=>p.bank),[5000,3750])
    open(r)
    assert.equal(host(r).pointsPerSecond,400)
    assert.equal(host(r).wrongAnswerSeconds,penalty)
    choose(r,0)
    choose(r,1,false)
    assert.deepEqual(r.players.map(p=>p.bank),[5000,Math.max(0,3750-penalty*1000)])
    assert.equal(r.players[1].out,penalty===20)
  }
})
test("Custom Time Bank speed changes clock drain and exact expiry, not the penalty",()=>{
  const r=final([20,20])
  r.games={final:{...defaultGame('final'),bankSpeedPercent:200}}
  open(r)
  assert.equal(host(r).bankSpeedPercent,200)
  choose(r,0,false)
  assert.equal(nextWake(r)-r.at,5000)
  advance(r,r.at+4999,bank)
  assert.equal(r.players[0].bank,2)
  wake(r)
  assert.equal(r.players[0].out,true)
  assert.equal(r.players[1].bank,10000)
})
test("Time Bank pauses, wrong answer locks and simultaneous expiries",()=>{
  const r=final([12,16,6])
  open(r)
  advance(r,r.at+2000,bank)
  choose(r,0)
  advance(r,r.at+1000,bank)
  choose(r,1,false)
  advance(r,r.at+1000,bank)
  act(r,{type:"pause",phaseId:r.phaseId})
  const resumeAt=r.at+80_000
  advance(r,resumeAt,bank)
  assert.equal(nextWake(r),Infinity)
  assert.throws(()=>choose(r,2),RuleError)
  assert.deepEqual(r.players.map(p=>p.bank),[9500,1000,1000])
  command(r,null,{type:"resume",phaseId:r.phaseId},bank,resumeAt)
  wake(r)
  assert.equal(r.players[1].outAt,r.players[2].outAt)
  assert.deepEqual(r.players.map(p=>p.bank),[9500,0,0])
  wake(r)
  assert.deepEqual(standings(r).map(p=>p.rank),[1,2,3])
})
test("Zero banks, sole eligible player, ties and inventory exhaustion",()=>{
  const empty=final([0,0,0])
  assert.equal(empty.phase,"podium")
  assert.equal(new Set(standings(empty).map(p=>p.rank)).size,3)
  assert.deepEqual(standings(empty),standings(structuredClone(empty)))
  const sole=final([0,1,0])
  assert.equal(sole.phase,"podium")
  assert.equal(standings(sole)[1].rank,1)
  const tie=final([1,1])
  open(tie); wake(tie); wake(tie)
  assert.equal(tie.phase,"podium")
  assert.equal(standings(tie).filter(p=>p.rank===1).length,1)
  const scarce=final([5,5])
  open(scarce)
  scarce.deck=[]
  choose(scarce,0); choose(scarce,1)
  wake(scarce)
  assert.equal(scarce.phase,"exhausted")
  assert.equal(nextWake(scarce),Infinity)
  assert.deepEqual(scarce.players.map(p=>p.bank),[5000,5000])
})
test("The exact deadline closes input first, and a late timer never doubles points",()=>{
  assert.equal(speedPoints(0,12000),1000)
  assert.equal(speedPoints(6000,12000),600)
  assert.equal(speedPoints(11999,12000),200)
  const r=lobby()
  act(r,{type:"start",phaseId:r.phaseId})
  open(r)
  advance(r,r.timer!-1,bank)
  choose(r,0)
  advance(r,r.timer!,bank)
  assert.throws(()=>choose(r,1),RuleError)
  assert.deepEqual(r.players.map(p=>p.score),[1000,0])
  advance(r,r.at+99_000,bank)
  assert.equal(r.phase,"intro")
  assert.equal(r.log.length,1)
})
test("Controller loss permits host skip after grace, screen loss auto-pauses",()=>{
  const r=lobby()
  act(r,{type:"start",phaseId:r.phaseId})
  wake(r)
  r.players[0].connected=false
  r.players[0].disconnectedAt=r.at
  act(r,{type:"ok",phaseId:r.phaseId},1)
  assert.equal(host(r).canSkip,false)
  wake(r)
  assert.equal(host(r).canSkip,true)
  act(r,{type:"skip",phaseId:r.phaseId})
  wake(r)
  r.hostGoneAt=r.at
  wake(r)
  assert.equal(r.paused,true)
})

test("Shared categories reuse IDs and cannot reserve the same trivia twice",()=>{
 const settings=defaults("en")
 for(const topic of ["lord-of-the-rings","harry-potter"] as const){
  settings.rounds=settings.rounds.map((r,i)=>({...r,category:i?"nerd":"movies",topic,count:5}))
  assert.ok(input.safeParse({type:"settings",settings}).success)
  // Use exactly ten shared questions so removing one must leave a shortage as the bank grows.
  const excluded=[...bank.values()].filter(q=>settings.rounds.every(r=>matches(q,r))).slice(10).map(q=>q.id)
  const result=plan(bank,settings,excluded,true)
  assert.deepEqual(result.available,[10,10])
  assert.equal(result.enough,true)
  assert.equal(new Set(result.deck.slice(0,10)).size,10)
  assert.equal(plan(bank,settings,[...excluded,result.deck[0]]).enough,false)
 }
 for(const id of ["nerd-0032","nerd-0058"]){
  for(const category of ["games","nerd"])assert.ok(matches(bank.get(id)!,{...settings.rounds[0],category,topic:undefined}))
 }
})

test("Themed rounds draw independently and each movie and series can fill a ten-question round",()=>{
 const settings=defaults("pt-PT")
 const template=settings.rounds[0]
 settings.rounds=["movies","series","nerd","logic","physics"].map(category=>({...template,category}))
 const mixed=plan(bank,settings,[],true)
 assert.ok(mixed.enough)
 for(const [i,r] of settings.rounds.entries()){
  const draw=mixed.deck.slice(i*5,i*5+5).map(id=>bank.get(id)!)
  assert.ok(draw.every(q=>matches(q,r)))
  const titles=topicsFor(r.category)
  if(titles.length)assert.equal(new Set(draw.map(q=>q.tags[0])).size,Math.min(titles.length,r.count))
 }
 for(const category of ["movies","series","nerd","animals"]){
  for(const topic of topicsFor(category)){
   settings.rounds=[{...template,category,topic,count:10}]
   assert.ok(input.safeParse({type:"settings",settings}).success)
   const result=plan(bank,settings,[],true)
   assert.ok(result.enough)
   assert.ok(result.deck.slice(0,10).every(id=>bank.get(id)!.tags.includes(topic)))
   settings.rounds[0].category="general"
   assert.equal(input.safeParse({type:"settings",settings}).success,false)
  }
 }
})


test("category votes are private, lock once and give the lowest scorer the next pick",()=>{
 const r=lobby(3)
 act(r,{type:"start",phaseId:r.phaseId})
 const vote=(player:number,choice:number)=>act(r,{type:"answer",phaseId:r.phaseId,choice},player)
 assert.equal(r.phase,"category")
 const options=host(r).categoryOptions!
 assert.equal(new Set(options).size,3)
 vote(0,1)
 assert.equal(asPhone(r,r.players[0].id,r.at).categoryVote,1)
 assert.equal(asPhone(r,r.players[1].id,r.at).categoryVote,undefined)
 assert.throws(()=>vote(0,2),RuleError)
 assert.throws(()=>vote(1,3),RuleError)
 assert.equal(host(r).players[0].choice,null)
 vote(1,2)
 vote(2,1)
 assert.equal(host(r).categoryName,options[1])
 open(r)
 assert.ok(matches(bank.get(r.current!.id)!,{...r.settings.rounds[0],category:r.selected!.id}))
 choose(r,0);choose(r,1,false);choose(r,2)
 wake(r);wake(r)
 assert.equal(host(r).chooser,r.players[1].id)
 assert.throws(()=>vote(0,0),RuleError)
 const next=host(r).categoryOptions!
 vote(1,2)
 assert.equal(host(r).categoryName,next[2])
 open(r)
 assert.ok(matches(bank.get(r.current!.id)!,{...r.settings.rounds[1],category:r.selected!.id}))
})
test("a split first vote resolves to an offered category",()=>{
 const r=lobby()
 act(r,{type:"start",phaseId:r.phaseId})
 const options=host(r).categoryOptions!
 for(const i of [0,1])act(r,{type:"answer",phaseId:r.phaseId,choice:i},i)
 assert.equal(host(r).categoryDraw,"tie")
 assert.ok(options.includes(host(r).categoryName!))
})

test("category timeout counts received votes and a tied last place has one chooser",()=>{
 const r=lobby(3)
 act(r,{type:"start",phaseId:r.phaseId})
 const options=host(r).categoryOptions!
 act(r,{type:"answer",phaseId:r.phaseId,choice:2},0)
 wake(r)
 assert.equal(host(r).categoryName,options[2])
 assert.equal(host(r).categoryDraw,undefined)
 open(r)
 choose(r,0);choose(r,1,false);choose(r,2,false)
 wake(r);wake(r)
 const chooser=host(r).chooser!
 assert.ok(r.players.slice(1).some(p=>p.id===chooser))
 assert.deepEqual(r.players.filter(p=>asPhone(r,p.id,r.at).mask?.length).map(p=>p.id),[chooser])
 const next=host(r).categoryOptions!
 wake(r)
 assert.equal(host(r).categoryDraw,"timeout")
 assert.ok(next.includes(host(r).categoryName!))
})
test("a social mix starts with a matching prompt and reserves the next round",()=>{
 const r=lobby(3)
 r.settings.rounds[0]={...r.settings.rounds[0],mode:"majority",count:5}
 act(r,{type:"start",phaseId:r.phaseId})
 const options=host(r).categoryOptions!
 assert.equal(options.length,3)
 const choice=options.findIndex(name=>name.endsWith("+ mix"))
 assert.ok(choice>=0)
 for(const i of [0,1,2])act(r,{type:"answer",phaseId:r.phaseId,choice},i)
 assert.ok(ballotCategories(r.deck[0]).includes(r.selected!.id))
 assert.equal(new Set(r.deck.slice(0,5)).size,5)
 assert.ok(bank.has(r.deck[5]))
})

for(const [category,photos] of [
 ['movies',movies.map(({id,title,wrong})=>({id,en:[title,...wrong],'pt-PT':[title,...wrong]}))],
 ['anime',anime.map(({id,title,wrong})=>({id,en:[title,...wrong],'pt-PT':[title,...wrong]}))],
 ['animals',animals],
 ['science',Object.values(science).flat()]
] as const)test(category+' pictures keep their labels and distinct choices across picture rounds',()=>{
 const round={...defaults('en').rounds[0],category,difficulty:'all' as const}
 for(const mode of pictureModes){
  const ids=imagePool({...round,mode},new Set(),bank)
  if(category==='anime')for(const other of ['series','nerd','all']){
   const pool=imagePool({...round,mode,category:other},new Set(),bank)
   for(const {id} of anime)assert.equal(pool.filter(candidate=>candidate===id).length,1)
  }
  for(const photo of photos){
   const {id}=photo
   assert.ok(ids.includes(id))
   for(const lang of ['en','pt-PT'] as const){
    const [title,...wrong]=photo[lang]
    const q=pictureQuestion(id,lang,mode==='visual',bank)
    assert.equal(q.options[q.correct],title)
    assert.equal(q.images[q.correct],id)
    if(mode==='visual'){
     assert.equal(new Set(q.options).size,4)
     assert.deepEqual(q.images.map(i=>pictures(bank).cards.get(i)![lang]),q.options)
    }else{
     assert.deepEqual(new Set(q.options),new Set([title,...wrong]))
    }
    assert.equal(pictureFrame(q,mode,0,true,lang,bank).alt,title)
   }
  }
 }
})

test("A first picture in a custom category has four distinct choices in every picture mode",()=>{
 const library=readBank()
 const category='cat-1234567890abcdef'
 library.customCategories={[category]:['Film night','Cinema']}
 const {cards}=pictures(library)
 const card={...cards.get('pic-lion')!,category}
 cards.set(card.id,card)
 for(const snap of [false,true]){
  const q=pictureQuestion(card.id,'pt-PT',snap,library)
  assert.equal(new Set(q.options).size,4)
  assert.equal(new Set(q.images).size,4)
  assert.equal(q.images[q.correct],card.id)
  if(!snap)assert.equal(q.explanation,'Cinema · Leão')
 }
})

test('Rotation prefers unseen, then infrequent and older questions, keeping recent ones for shortages',()=>{
 const settings=defaults('en')
 settings.rounds=[{...settings.rounds[0],category:'all',count:4}]
 const small=new Map([...bank].slice(0,5))
 const [a,b,c,d,e]=[...small.keys()]
 const result=plan(small,settings,[],true,1,{[a]:[1,1,1],[b]:[0,2,2],[c]:[0,1,4],[d]:[0,1,3]})
 assert.deepEqual(result.deck,[e,d,c,b,a])
 settings.rounds[0].mode='zoom'
 const ids=[...pictures(bank).cards.keys()]
 const rotation:import('./content').Rotation={}
 for(const id of ids.slice(1))rotation[id]=[1,1,1]
 assert.equal(plan(bank,settings,[],true,1,rotation).deck[0],ids[0])
})

test('A replay can use a depleted room pool without repeating within the match',()=>{
 const r=lobby()
 r.used=[...bank.keys()]
 assert.ok(host(r).canStart)
 act(r,{type:'start',phaseId:r.phaseId})
 assert.equal(new Set(r.deck).size,r.deck.length)
 assert.ok(r.deck.length>0)
})

test('Cooldown counts distinct matches per host and can be disabled independently of counts',async t=>{
 const {storage}=await import('./storage')
 const db=await storage(bank,':memory:')
 t.after(()=>db.close())
 const record=async(host:string,at:number,...ids:string[])=>{
  const r=createRoom('X234YZ',host,'en',at)
  await db.commit({...r,gameId:String(at),startedAt:at,presentations:ids.map(id=>({id,at}))},r)
 }
 await db.setCooldown(1)
 await record('a',100,'x','y')
 await record('a',200,'y','z')
 await record('b',300,'x')
 assert.deepEqual(await db.rotation('a'),{x:[0,1,100],y:[1,2,200],z:[1,1,200]})
 assert.deepEqual(await db.rotation('b'),{x:[1,1,300]})
 await db.setCooldown(0)
 assert.deepEqual((await db.rotation('a')).y,[0,2,200])
 assert.equal((await db.statistics()).counts.get('x')?.total,2)
})

function teamRoom(count:number,teams=2){
 const r=lobby(count)
 const rounds=Array.from({length:5},()=>({...r.settings.rounds[0],count:6}))
 configure(r,{...r.settings,teams,teamPreset:true,rounds})
 return r
}
test('Teams assigns and rebalances automatically, ignoring requested seats',()=>{
 for(const n of [2,3,4]){
  const r=teamRoom(1,n)
  const balanced=()=>{
   const sizes=Array.from({length:n},(_,i)=>r.players.filter(p=>p.team===i+1).length)
   assert.equal(sizes.reduce((a,b)=>a+b),r.players.length)
   assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1)
  }
  for(let i=1;i<n*4;i++){
   addPlayer(r,'New '+i,'',1,'new'+i)
   balanced()
  }
  assert.throws(()=>act(r,{type:'team',team:1},0),RuleError)
  for(let i=0;i<3;i++){
   act(r,{type:'kick',id:r.players.find(p=>p.team===1)!.id})
   balanced()
  }
 }
})
function teamTimeBank(){
 const r=teamRoom(6)
 for(const p of r.players)p.ready=true
 act(r,{type:'start',phaseId:r.phaseId})
 let questions=0
 for(let step=0;step<150&&mode(r)!=='final';step++){
  if(r.phase==='intro')for(const i of r.players.keys())act(r,{type:'ok',phaseId:r.phaseId},i)
  else {
   if(r.phase==='answer')questions++
   if(r.phase==='standings')for(const p of r.players)p.score=p.team===1?2000:1000
   wake(r)
  }
 }
 assert.equal(questions,30)
 assert.equal(mode(r),'final')
 for(const p of r.players)assert.equal(p.bank,p.team===1?60000:30000)
 open(r)
 return r
}
const responders=(r:Room)=>r.players.flatMap((p,i)=>asPhone(r,p.id,r.at).mask?.length?[i]:[])
test('Teams rotates a single controller per team and freezes the whole team clock',()=>{
 const r=teamTimeBank()
 const turns:number[][]=[[],[],[]]
 for(let q=0;q<7;q++){
  const playing=responders(r)
  assert.deepEqual(playing.map(i=>r.players[i].team).sort(),[1,2])
  const benched=r.players.findIndex((_,i)=>!playing.includes(i))
  assert.throws(()=>choose(r,benched),RuleError)
  for(const i of playing){
   const history=turns[r.players[i].team]
   assert.notEqual(history.at(-1),i)
   history.push(i)
   if(history.length%3===0)assert.equal(new Set(history.slice(-3)).size,3)
   choose(r,i)
   advance(r,r.at+100,bank)
   assert.equal(new Set(r.players.filter(p=>p.team===r.players[i].team).map(p=>p.bank)).size,1)
  }
  wake(r)
  wake(r)
 }
})
test('Time Bank hands off a disconnect, applies one shared penalty and ranks by survival',()=>{
 const r=teamTimeBank()
 const i=responders(r).find(i=>r.players[i].team===1)!
 r.players[i].connected=false
 refreshTeamTurns(r)
 const replacement=responders(r).find(j=>r.players[j].team===1)!
 assert.notEqual(i,replacement)
 r.players[i].connected=true
 refreshTeamTurns(r)
 assert.ok(!responders(r).includes(i))
 choose(r,replacement,false)
 for(const p of r.players.filter(p=>p.team===1))assert.equal(p.bank,60000-r.tuning.penaltyMs)
 choose(r,responders(r)[0])
 while(r.phase!=='podium'){
  wake(r)
  if(String(r.phase)==='answer')for(const j of responders(r))if(r.players[j].team===2)choose(r,j)
 }
 for(const p of standings(r))assert.equal(p.rank,p.team===2?1:2)
 act(r,{type:'replay',phaseId:r.phaseId})
 assert.equal(r.teamFinal,undefined)
})
