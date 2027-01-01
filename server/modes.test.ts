import test from 'node:test'
import assert from 'node:assert/strict'
import {addPlayer,createRoom,configure,command,advance,asPhone,asHost,nextWake,type Room} from './engine'
import {input} from './input'
import {readBank} from './content'
import {defaultGame,modes,standardRound,type GameConfig,type Regular} from '../shared'
import {changes} from './views'
import {applyPatch,type View} from '../viewPatch'
const bank=readBank()
const phone=(r:Room,i:number)=>asPhone(r,r.players[i].id,r.at)
const tv=(r:Room)=>asHost(r,bank,'',r.at)
const step=(r:Room)=>advance(r,nextWake(r),bank)
const press=(r:Room,i:number,choice:number)=>command(r,r.players[i].id,{type:'answer',choice,phaseId:r.phaseId},bank,r.at)
const choose=(r:Room,i:number,j:number)=>command(r,r.players[i].id,{type:'select',id:r.players[j].id,phaseId:r.phaseId},bank,r.at)
function setup(mode:Regular,count=1,games:GameConfig={}){
 const r=createRoom('ABCDEF','h','en',1000,false,games)
 const round={...standardRound(mode,games),count}
 const preceding=mode==='steal'?Array.from({length:3},()=>({...round,mode:'point' as const,count:1})):[]
 configure(r,{lang:'en',teams:2,rounds:[...preceding,round]})
 for(let i=0;i<4;i++)addPlayer(r,'p'+i,'avatar',1+Math.floor(i/2),'x'+i).ready=true
 command(r,null,{type:'start',phaseId:r.phaseId},bank,r.at)
 if(tv(r).phase==='category')step(r)
 for(const _ of preceding){
  for(const p of r.players)command(r,p.id,{type:'ok',phaseId:r.phaseId},bank,r.at)
  for(let i=0;i<4;i++)step(r)
  if(tv(r).phase==='category')step(r)
  assert.equal(r.phase,'intro')
 }
 for(const p of r.players){p.score=2000;command(r,p.id,{type:'ok',phaseId:r.phaseId},bank,r.at)}
 return r
}
test('Each mode uses its own configured award without changing winner or transfer rules',()=>{
 for(const mode of Object.keys(modes) as Regular[]){
  const points=350
  const r=setup(mode,mode==='hit'?8:1,{[mode]:{...defaultGame(mode),points}})
  if(mode==='friend')choose(r,0,1)
  if(mode==='stakes'||mode==='double')for(let i=0;i<4;i++)press(r,i,0)
  step(r)
  assert.equal(tv(r).modePoints,points,mode)
  const q=r.current!
  if(mode==='bomb'){
   const i=r.players.findIndex(p=>p.id===r.special.actor)
   press(r,i,q.correct)
   assert.equal(r.players[i].delta,points,mode)
   continue
  }
  if(mode==='friend'){
   press(r,1,q.correct)
   assert.deepEqual(r.players.map(p=>p.delta),[points,points,0,0])
   continue
  }
  if(mode==='impostor'){
   const spy=r.players.findIndex(p=>p.id===r.special.spy)
   for(let i=0;i<4;i++)press(r,i,0)
   for(let i=0;i<4;i++)choose(r,i,i===spy?(spy+1)%4:spy)
   assert.equal(r.players[(spy+1)%4].delta,points)
   continue
  }
  if(q.order)q.correct=q.order[0]
  if(mode==='countdown'||mode==='photoCountdown'){
   assert.equal(tv(r).prize,points)
   step(r)
  }
  for(let i=0;i<4&&r.phase==='answer';i++)press(r,i,q.order||mode==='majority'?0:q.correct)
  if(mode==='steal')choose(r,0,2)
  assert.notEqual(r.phase,'answer',mode)
  assert.equal(r.players[0].delta,mode==='countdown'?315:mode==='photoCountdown'?280:points,mode)
  if(mode==='steal')assert.equal(r.players[2].delta,-points)
  if(mode==='photoPoint')assert.equal(r.players[1].delta,0)
 }
})
test('Inactive modes are excluded from new games and rejected by the host settings',()=>{
 const games={point:{...defaultGame('point'),active:false}}
 for(const device of [false,true,'debug'] as const){
  const room=createRoom('ABCDEF','h','en',1000,device,games)
  assert.ok(room.settings.rounds.every(round=>round.mode!=='point'))
  if(!device)assert.throws(()=>configure(room,{...room.settings,rounds:[standardRound('point')]}),/inactive/)
 }
})
test('Configured deductions apply to wrong answers only and games can end on points',()=>{
 const r=setup('point',1,{point:{...defaultGame('point'),points:350,deduction:125},final:{...defaultGame('final'),active:false}})
 step(r)
 const right=r.current!.correct
 for(const p of r.players)p.score=200
 r.players[2].score=50
 press(r,0,right)
 press(r,1,(right+1)%4)
 press(r,2,(right+1)%4)
 advance(r,r.timer!,bank)
 assert.deepEqual(r.players.map(p=>p.score),[550,75,0,200])
 step(r)
 step(r)
 assert.equal(r.phase,'podium')
 assert.equal(tv(r).players[0].rank,1)
})
test('Zero points is an explicit setting',()=>{
 const r=setup('point',1,{point:{...defaultGame('point'),points:0}})
 step(r)
 for(let i=0;i<4;i++)press(r,i,r.current!.correct)
 assert.ok(r.players.every(p=>p.delta===0&&p.correct===1))
})
test('configured windows, visible options and locks stay in sync through pause and early reveal',()=>{
 const point={...defaultGame('point'),seconds:8,previewMs:1250,intervalMs:600,revealMs:7200}
 const r=setup('point',1,{point})
 assert.equal(r.timer!-r.at,1250)
 assert.deepEqual(tv(r).question!.options,[])
 step(r)
 assert.equal(tv(r).durationMs,8000)
 assert.deepEqual(phone(r,0).mask,[0])
 assert.equal(tv(r).question!.options.filter(Boolean).length,1)
 assert.throws(()=>press(r,0,1))
 assert.equal(nextWake(r)-r.at,600)
 step(r)
 command(r,null,{type:'pause',phaseId:r.phaseId},bank,r.at)
 command(r,null,{type:'resume',phaseId:r.phaseId},bank,r.at+1500)
 assert.deepEqual(phone(r,0).mask,[0,1])
 assert.equal(nextWake(r)-r.at,600)
 step(r);step(r)
 assert.deepEqual(phone(r,0).mask,[0,1,2,3])
 assert.equal(nextWake(r),r.timer)
 for(let i=0;i<4;i++)press(r,i,0)
 assert.equal(r.phase,'reveal')
 assert.equal(r.timer!-r.at,7200)
 assert.equal(tv(r).question!.explanation,r.current!.explanation)
 step(r)
 assert.equal(tv(r).phase,'standings')
})
test('solo uses per-mode defaults, a zero preview and a full review after timeout',()=>{
 const point={...defaultGame('point'),seconds:6,previewMs:0,revealMs:8100}
 const r=createRoom('ABCDEF','h','en',1000,true,{point})
 assert.deepEqual(r.settings.rounds.map(s=>s.seconds),[6,12,12,12,12])
 command(r,null,{type:'start',name:'Ana',phaseId:r.phaseId},bank,r.at)
 assert.equal(r.phase,'answer')
 assert.equal(nextWake(r)-r.at,6000)
 step(r)
 assert.equal(tv(r).phase,'reveal')
 assert.equal(nextWake(r)-r.at,8100)
})
test('Bomb uses a random default fuse and accepts a custom range',()=>{
 const r=setup('bomb')
 const fuse=r.special.fuse!-r.at
 assert.ok(fuse>=20000&&fuse<=60000)
 const custom=setup('bomb',1,{bomb:{...defaultGame('bomb'),fuseMinSeconds:7,fuseMaxSeconds:7}})
 assert.equal(custom.special.fuse!-custom.at,7000)
})
test('Passing choices use only four options and show the target at least three times',()=>{
 for(const mode of ['snap','visual','steal'] as const){
  const r=setup(mode)
  step(r)
  assert.equal(r.timer!-r.at,30000)
  const q=r.current!,order=q.order!
  assert.equal(q.options.length,4)
  assert.deepEqual(new Set(order),new Set([0,1,2,3]))
  assert.ok(order.filter(i=>i===q.correct).length>=3)
  if(mode==='visual')assert.equal(q.images!.length,4)
  else assert.deepEqual(new Set(q.options),new Set(bank.get(q.id)!.translations.en.options.map(o=>o.text)))
  for(const [index,choice] of order.entries()){
   assert.equal(r.at-r.began,index*900)
   assert.notEqual(choice,order[index-1])
   if(mode==='visual')assert.equal(tv(r).picture!.alt,'Picture')
   else assert.deepEqual(tv(r).question!.options,[q.options[choice]])
   step(r)
  }
  assert.equal(r.phase,'reveal')
 }
})
test('Short saved timers and slow intervals still allow three distinct chances',()=>{
 for(const intervalMs of [2000,5000,7500]){
  const snap={...defaultGame('snap'),seconds:20,intervalMs}
  const r=setup('snap',1,{snap})
  step(r)
  assert.equal(r.timer!-r.at,30000)
  const q=r.current!,order=q.order!
  assert.equal(order.length,intervalMs===2000?15:6)
  assert.ok(order.filter(i=>i===q.correct).length>=3)
  assert.ok(order.every((choice,i)=>choice!==order[i-1]))
  assert.equal(new Set(order).size,4)
 }
})
test('custom reel intervals control scoring and do not replace picture or prize updates',()=>{
 const snap={...defaultGame('snap'),intervalMs:1250}
 const r=setup('snap',1,{snap})
 step(r)
 r.current!.correct=r.current!.order![1]
 step(r)
 assert.equal(r.at-r.began,1250)
 press(r,0,0)
 advance(r,r.at+625,bank)
 for(let i=1;i<4;i++)press(r,i,0)
 assert.equal(r.phase,'reveal')
 assert.deepEqual(r.players.map(p=>p.delta),[1000,600,600,600])
 const pic=setup('pixel',1,{pixel:{...defaultGame('pixel'),intervalMs:1000}})
 step(pic);step(pic)
 assert.equal(pic.at-pic.began,1000)
 assert.equal(tv(pic).picture!.step,0)
 step(pic)
 assert.equal(pic.at-pic.began,1500)
 assert.equal(tv(pic).picture!.step,1)
 assert.deepEqual(phone(pic,0).mask,[0,1])
})
test('optional bomb timeout keeps the holder and fuse, and Time Bank uses its own settings',()=>{
 const bomb={...defaultGame('bomb'),seconds:4,previewMs:0,revealMs:2400}
 const b=setup('bomb',1,{bomb})
 const {actor,fuse}=b.special
 assert.equal(nextWake(b)-b.at,4000)
 step(b)
 assert.equal(b.phase,'reveal')
 assert.equal(nextWake(b)-b.at,2400)
 step(b)
 assert.equal(b.special.actor,actor)
 assert.equal(b.special.fuse,fuse)
 const final={...defaultGame('final'),seconds:7,previewMs:750,revealMs:6400}
 const r=setup('point',1,{final})
 step(r);step(r);step(r);step(r)
 if(tv(r).phase==='category')step(r)
 assert.equal(tv(r).mode,'final')
 for(const p of r.players)command(r,p.id,{type:'ok',phaseId:r.phaseId},bank,r.at)
 assert.equal(nextWake(r)-r.at,750)
 step(r)
 assert.equal(nextWake(r)-r.at,7000)
 for(let i=0;i<4;i++)press(r,i,r.current!.correct)
 assert.equal(nextWake(r)-r.at,6400)
})
for(const mode of Object.keys(modes) as Regular[])test(mode+' handles inactivity through standings',()=>{
 const r=setup(mode)
 for(let i=0;r.phase!=='standings'&&i<100;i++){
  assert.ok(nextWake(r)>r.at&&Number.isFinite(nextWake(r)))
  step(r)
 }
 assert.equal(r.phase,'standings')
 assert.equal(new Set(r.used).size,r.used.length)
 assert.ok(r.players.every(p=>p.score>=0))
 step(r)
 if(tv(r).phase==='category')step(r)
 assert.equal(r.phase,'intro')
 assert.ok(r.players.every(p=>!p.out))
})
test('Point Stealer is rejected in rounds 1–3 and accepted from round 4',()=>{
 const r=createRoom('ABCDEF','h','en',1000)
 const point=r.settings.rounds[0]
 const steal={...point,mode:'steal' as const}
 for(let i=0;i<3;i++){
  const rounds=Array(i).fill(point).concat(steal)
  assert.throws(()=>configure(r,{...r.settings,rounds}),/round 4/)
 }
 configure(r,{...r.settings,rounds:[point,point,point,steal,steal]})
 assert.equal(r.settings.rounds[3].mode,'steal')
})
test('Point Stealer stops at the first correct buzz, including simultaneous presses',()=>{
 const r=setup('steal')
 step(r)
 r.current!.correct=r.current!.order![0]
 const {phaseId,at}=r
 press(r,1,0)
 assert.equal(r.phase,'target')
 assert.equal(r.at,at)
 assert.equal(r.special.actor,r.players[1].id)
 for(const i of [0,2,3]){
  assert.throws(()=>command(r,r.players[i].id,{type:'answer',choice:0,phaseId},bank,at))
  assert.deepEqual(phone(r,i).targets,[])
  assert.deepEqual(phone(r,i).mask,[])
 }
 choose(r,1,2)
 assert.equal(r.phase,'reveal')
 assert.deepEqual(r.players.map(p=>p.delta),[0,200,-200,0])
 assert.deepEqual(r.players.map(p=>p.score),[2000,2200,1800,2000])
})
test('Point Stealer closes without a transfer when everyone misses',()=>{
 const r=setup('steal')
 step(r)
 r.current!.correct=r.current!.order![1]
 for(const i of [0,1,2,3])press(r,i,0)
 assert.equal(r.phase,'reveal')
 assert.ok(r.players.every(p=>p.delta===0))
})
for(const mode of ['snap','visual'] as const)test(mode+' reveals immediately when the last player buzzes or is removed',()=>{
 for(const last of ['buzz','leave']){
  const r=setup(mode)
  step(r)
  const deadline=r.timer!
  for(let i=0;i<3;i++)press(r,i,0)
  assert.equal(r.phase,'answer')
  assert.equal(r.timer,deadline)
  assert.ok(tv(r).players.every(p=>!p.locked&&p.choice===null))
  if(last==='buzz')press(r,3,0)
  else kick(r,r.players[3].id)
  assert.equal(r.phase,'reveal')
  assert.ok(r.at<deadline)
 }
})
test('Snap locks the first answer privately until the next question',()=>{
 const r=setup('snap',2)
 step(r)
 const answer=tv(r).question!.options[0]
 const before=tv(r)
 press(r,0,0)
 assert.deepEqual(tv(r),before)
 assert.equal(phone(r,0).snapAnswer,answer)
 assert.equal(phone(r,1).snapAnswer,undefined)
 assert.deepEqual(phone(r,0).mask,[])
 step(r)
 assert.notEqual(tv(r).question!.options[0],answer)
 assert.throws(()=>press(r,0,0))
 assert.equal(phone(r,0).snapAnswer,answer)
 advance(r,r.timer!,bank)
 assert.equal(phone(r,0).snapAnswer,answer)
 step(r);step(r)
 assert.equal(phone(r,0).snapAnswer,undefined)
 assert.deepEqual(phone(r,0).mask,[0])
})
test('buzzer timing, single lock and steal cap',()=>{
 for(const mode of ['snap','steal'] as const){
  const r=setup(mode);step(r)
  r.current!.correct=r.current!.order![1]
  assert.deepEqual(phone(r,0).mask,[0])
  assert.throws(()=>press(r,0,1))
  press(r,0,0)
  assert.throws(()=>press(r,0,0))
  assert.deepEqual(phone(r,0).mask,[])
  assert.equal(phone(r,0).me.locked,true)
  assert.deepEqual(phone(r,1).mask,[0])
  assert.equal(r.phase,'answer')
  assert.ok(tv(r).players.every(p=>!p.locked&&p.choice===null))
  assert.equal(tv(r).question!.options.length,1)
  step(r)
  press(r,1,0)
  if(mode==='steal'){
   assert.equal(r.phase,'target')
   assert.throws(()=>choose(r,1,0))
   r.players[2].score=123
   choose(r,1,2)
   assert.equal(r.players[1].score,2123)
   assert.equal(r.players[2].score,0)
   assert.equal(r.players[3].score,2000)
  }else{
   for(const i of [2,3])press(r,i,0)
   assert.equal(r.phase,'reveal')
   assert.equal(r.players[0].score,1750)
   assert.equal(r.players[3].score,3000)
  }
 }
})
test('bets reserve once and timeout forfeits',()=>{
 for(const mode of ['stakes','double'] as const){
  const r=setup(mode,2)
  for(let n=0;n<2;n++){
   assert.equal(tv(r).question,undefined)
   for(let i=0;i<4;i++)press(r,i,1)
   step(r)
   press(r,0,r.current!.correct)
   if(!n)press(r,1,r.current!.correct)
   step(r)
   if(!n)step(r)
  }
  assert.equal(r.players[0].score,mode==='stakes'?4520:5000)
  assert.equal(r.players[1].score,mode==='stakes'?2880:2000)
 }
})
test('friend, shields and team protection',()=>{
 const r=setup('friend')
 choose(r,0,1);step(r)
 assert.throws(()=>press(r,0,0))
 press(r,1,r.current!.correct)
 assert.deepEqual(r.players.map(p=>p.delta),[500,500,0,0])
 const round=standardRound('hit')
 assert.equal(round.count,8)
 const valid=(count:number)=>input.safeParse({type:'settings',settings:{lang:'en',teams:0,rounds:[{...round,count}]}}).success
 assert.ok(valid(8)&&valid(20)&&!valid(7))
 const h=setup('hit',round.count);step(h)
 assert.equal(h.players[3].shields,2)
 press(h,1,h.current!.correct)
 advance(h,h.at+500,bank)
 for(const i of [0,3])press(h,i,h.current!.correct)
 press(h,2,(h.current!.correct+1)%4)
 assert.deepEqual(h.players.map(p=>p.delta),[100,100,0,100])
 assert.throws(()=>choose(h,1,0))
 choose(h,1,3)
 assert.equal(h.players[3].shields,1)
 step(h);step(h)
 for(const i of [1,0,2,3])press(h,i,h.current!.correct)
 choose(h,1,3)
 assert.equal(h.players[3].out,true)
 assert.equal(tv(h).players[3].shields,0)
 assert.equal(h.players[3].score,2200)
 step(h);step(h)
 assert.deepEqual(phone(h,3).mask,[])
 assert.throws(()=>press(h,3,h.current!.correct))
 for(const i of [1,0,2])press(h,i,h.current!.correct)
 assert.throws(()=>choose(h,1,3))
 choose(h,1,2)
 step(h);step(h)
 for(const i of [1,0,2])press(h,i,h.current!.correct)
 choose(h,1,2)
 step(h)
 assert.equal(h.phase,'standings')
})
test('Leap shows full answers while revealing the prompt and unlocks all colors at once',()=>{
 for(const intervalMs of [0,750]){
  const r=setup('leap',1,{leap:{...defaultGame('leap'),intervalMs}})
  const q=r.current!
  q.text='Which city is this?'
  q.options=['São Paulo','Lisboa','Porto','Barcelona']
  assert.deepEqual(phone(r,0).mask,[])
  assert.throws(()=>press(r,0,3))
  for(let n=1;n<=5;n++){
   const fragment=(s:string)=>n===5?s:s.slice(0,Math.ceil(s.length*n/5))+'…'
   assert.equal(tv(r).question!.text,fragment(q.text))
   assert.deepEqual(tv(r).question!.options,q.options)
   assert.equal(tv(r).question!.correct,undefined)
   if(n===2){
    assert.deepEqual(phone(r,0).mask,[0,1,2,3])
    press(r,0,3)
    assert.throws(()=>press(r,0,1))
   }
   if(n>=2&&n<5)assert.equal(nextWake(r)-r.at,intervalMs||3000)
   if(n<5)step(r)
  }
  advance(r,r.timer!,bank)
  assert.deepEqual(tv(r).question!.options,q.options)
 }
})
test('timed reveals and streak multiplier',()=>{
 const c=setup('photoCountdown');step(c)
 assert.equal(nextWake(c,true),c.timer)
 step(c)
 assert.equal(tv(c).prize,800);press(c,1,c.current!.correct)
 advance(c,c.timer!,bank);assert.equal(c.players[1].delta,800)
 const s=setup('streak',2)
 for(let n=0;n<2;n++){
  step(s);press(s,0,s.current!.correct);step(s)
  assert.equal(s.players[0].delta,1000+n*250);step(s)
 }
})
test('Countdown pays 600 less 60 per second, excluding pauses and never going negative',()=>{
 const c=setup('countdown')
 step(c)
 const correct=c.current!.correct
 assert.equal(tv(c).prize,600)
 assert.equal(nextWake(c,true),c.timer)
 assert.equal(nextWake(c),c.began+1000)
 advance(c,c.began+999,bank)
 press(c,0,correct)
 command(c,null,{type:'pause',phaseId:c.phaseId},bank,c.at)
 command(c,null,{type:'resume',phaseId:c.phaseId},bank,c.at+6000)
 step(c)
 assert.equal(tv(c).prize,540)
 press(c,1,correct)
 advance(c,c.began+9999,bank)
 assert.equal(tv(c).prize,60)
 press(c,2,correct)
 advance(c,c.began+11000,bank)
 assert.equal(tv(c).prize,0)
 press(c,3,correct)
 assert.deepEqual(c.players.map(p=>p.delta),[600,540,60,0])
})
test('Picture Points pays only the first correct player, including a same-time tie',()=>{
 const r=setup('photoPoint')
 step(r)
 const right=r.current!.correct
 press(r,0,(right+1)%4)
 press(r,2,right)
 press(r,1,right)
 advance(r,r.at+100,bank)
 press(r,3,right)
 assert.deepEqual(r.players.map(p=>p.delta),[0,0,1000,0])
})
test('vote tie, hidden assignment and detection',()=>{
 const m=setup('majority');step(m)
 for(let i=0;i<4;i++)press(m,i,i%2)
 assert.deepEqual(tv(m).winners,[0,1])
 assert.equal(m.players[3].delta,500)
 const r=setup('impostor')
 const letters=r.players.map((_,i)=>phone(r,i).letter)
 const spy=letters.findIndex(l=>letters.filter(x=>x===l).length===1)
 assert.ok(spy>=0)
 assert.equal(JSON.stringify(tv(r)).includes('minority'),false)
 step(r)
 for(let i=0;i<4;i++)press(r,i,i)
 for(let i=0;i<4;i++)choose(r,i,i===spy?(i+1)%4:spy)
 assert.equal(r.players[spy].delta,0)
 assert.equal(r.players[(spy+1)%4].delta,500)
})
test('only the holder can answer, with no deadline, until a pass or explosion',()=>{
 const r=setup('bomb');step(r)
 const i=r.players.findIndex(p=>p.id===r.special.actor)
 const next=(i+1)%4
 const fuse=r.special.fuse!
 assert.equal(tv(r).deadline,null)
 assert.equal(phone(r,i).deadline,null)
 assert.equal(nextWake(r),fuse)
 assert.equal(tv(r).bombHolder,r.players[i].id)
 assert.throws(()=>press(r,next,0))
 const first=r.current!.id
 press(r,i,(r.current!.correct+1)%4)
 assert.equal(r.special.actor,r.players[i].id)
 assert.equal(phone(r,i).hasBomb,true)
 step(r);step(r)
 assert.notEqual(r.current!.id,first)
 press(r,i,r.current!.correct)
 assert.ok(r.players.every(p=>p.delta===0&&p.score===2000))
 assert.equal(tv(r).bombHolder,r.players[next].id)
 assert.equal(phone(r,i).hasBomb,false)
 assert.equal(phone(r,next).hasBomb,true)
 assert.ok(!JSON.stringify(tv(r)).includes('fuse'))
 assert.equal(r.special.fuse,fuse)
 command(r,null,{type:'pause',phaseId:r.phaseId},bank,r.at)
 command(r,null,{type:'resume',phaseId:r.phaseId},bank,r.at+9000)
 assert.equal(r.special.fuse,fuse+9000)
 advance(r,fuse+9000,bank)
 assert.deepEqual(tv(r).explosion,{name:r.players[next].name,loss:500})
 assert.equal(r.players[next].score,1500)
 assert.equal(tv(r).bombHolder,undefined)
 assert.ok(r.players.every((_,j)=>!phone(r,j).hasBomb))
})
test('bomb wraps in screen order and explodes during a pass for the actual loss only',()=>{
 const r=setup('bomb',2)
 r.special.actor=r.players[3].id
 r.players[0].score=123
 const reserved=r.deck[0]
 step(r)
 advance(r,r.special.fuse!-1,bank)
 press(r,3,r.current!.correct)
 assert.equal(phone(r,0).hasBomb,true)
 step(r)
 assert.deepEqual(tv(r).explosion,{name:'p0',loss:123})
 assert.equal(r.log.length,1)
 assert.deepEqual(r.log[0].answers.map(a=>a.points),[-123,0,0,0])
 step(r)
 assert.equal(r.number,2)
 assert.equal(r.current!.id,reserved)
 assert.equal(tv(r).bombHolder,r.players[1].id)
 assert.equal(tv(r).explosion,undefined)
 r.players[2].connected=false
 step(r)
 press(r,1,r.current!.correct)
 assert.equal(phone(r,3).hasBomb,true)
 r.players[3].score=0
 advance(r,r.special.fuse!,bank)
 assert.deepEqual(tv(r).explosion,{name:'p3',loss:0})
 step(r)
 assert.equal(r.phase,'standings')
})
for(const m of ['pixel','zoom','visual'] as const)test(m+' limits image delivery and preserves the clue on pause',()=>{
 const r=setup(m,2)
 assert.equal(tv(r).picture,undefined)
 step(r)
 const original=tv(r).picture!
 assert.equal(original.step,0)
 assert.equal(tv(r).question?.correct,undefined)
 assert.equal(JSON.stringify(phone(r,0)).includes('base64'),false)
 assert.equal(original.total,m==='visual'?undefined:8)
 if(m==='visual')assert.equal(original.rotation,undefined)
 else {
  assert.ok([0,90,180,270].includes(original.rotation!))
 }
 const first=r.current!.id
 const answer=m==='visual'?0:r.current!.correct
 if(m==='visual'){
  assert.deepEqual(phone(r,0).mask,[0])
  assert.throws(()=>press(r,0,1))
  assert.equal(tv(r).question?.options.length,0)
  for(let i=0;i<r.current!.order!.indexOf(r.current!.correct);i++)step(r)
 }
 press(r,0,answer)
 assert.throws(()=>press(r,0,answer))
 const snapshot=tv(r).picture
 command(r,null,{type:'pause',phaseId:r.phaseId},bank,r.at)
 command(r,null,{type:'resume',phaseId:r.phaseId},bank,r.at+3000)
 assert.deepEqual(tv(r).picture,snapshot)
 if(m!=='visual'){
  const start=r.began,end=r.timer!
  for(let i=1;i<8;i++){
   advance(r,start+Math.ceil((end-start)*i/8),bank)
   assert.equal(tv(r).picture!.step,i)
   assert.equal(tv(r).picture!.rotation,original.rotation)
  }
 }
 advance(r,r.timer!,bank)
 assert.equal(r.phase,'reveal')
 assert.equal(r.players[0].delta,1000)
 assert.equal(tv(r).picture!.rotation,undefined)
 assert.equal(tv(r).picture!.alt,r.current!.options[r.current!.correct])
 assert.ok(tv(r).picture!.src.startsWith('data:image/png;base64,'))
 step(r)
 assert.notEqual(first,r.current!.id)
})
function kick(r:Room,id:string){
 const member=r.players.find(p=>p.id===id)!
 member.connected=false
 member.disconnectedAt=r.at
 command(r,null,{type:'kick',id,offlineOnly:true},bank,r.at)
 assert.ok(!r.players.includes(member))
}
test('only the host can kick offline players, including during pause and podium',()=>{
 const r=setup('point')
 step(r)
 const id=r.players[3].id
 assert.throws(()=>command(r,null,{type:'kick',id},bank,r.at))
 assert.throws(()=>command(r,r.players[0].id,{type:'kick',id},bank,r.at))
 press(r,0,0)
 command(r,null,{type:'pause',phaseId:r.phaseId},bank,r.at)
 kick(r,id)
 assert.equal(r.phase,'answer')
 assert.ok(r.paused)
 command(r,null,{type:'resume',phaseId:r.phaseId},bank,r.at+500)
 press(r,1,1)
 kick(r,r.players[2].id)
 assert.equal(r.phase,'reveal')
 step(r);step(r)
 if(tv(r).phase==='category')step(r)
 assert.equal(r.phase,'intro')
 kick(r,r.players[1].id)
 assert.equal(r.phase,'podium')
 kick(r,r.players[0].id)
 assert.equal(tv(r).results?.length,1)
 command(r,null,{type:'replay',phaseId:r.phaseId},bank,r.at)
 assert.equal(tv(r).players.length,0)
 assert.equal(tv(r).results,undefined)
})
test('removing an offline actor, spy or responder cannot stall a special round',()=>{
 for(const mode of Object.keys(modes) as Regular[]){
  const r=setup(mode)
  kick(r,r.special.spy??r.special.actor??r.players[0].id)
  for(let i=0;r.phase!=='standings'&&i<100;i++)step(r)
  assert.equal(r.phase,'standings',mode)
 }
})
test('removal releases the last OK barrier and skips undersized impostor rounds',()=>{
 const r=setup('impostor',2)
 kick(r,r.players[0].id)
 kick(r,r.players[0].id)
 assert.equal(r.phase,'standings')
 step(r)
 if(tv(r).phase==='category')step(r)
 assert.equal(r.phase,'intro')
 const other=setup('point')
 step(other);step(other);step(other);step(other)
 if(other.phase==='category')step(other)
 assert.equal(other.phase,'intro')
 for(const p of other.players.slice(1))command(other,p.id,{type:'ok',phaseId:other.phaseId},bank,other.at)
 kick(other,other.players[0].id)
 assert.equal(other.phase,'preview')
})

test('browser patches reconstruct private views through locks, reveal and standings',()=>{
 const wire=(value:unknown)=>JSON.parse(JSON.stringify(value))
 const r=setup('point')
 const views=()=>[tv(r),...r.players.map((_,i)=>phone(r,i))]
 let before:View[]=views()
 let browser:View[]=wire(before)
 function verify(){
  const next=views()
  browser=next.map((view,i)=>{
   const patch=changes(before[i],view)
   const result=patch?applyPatch(browser[i],wire(patch)):browser[i]
   assert.deepEqual({...result,serverNow:view.serverNow},wire(view))
   return result
  })
  before=next
 }
 step(r);verify()
 const untouched=browser[2]
 press(r,0,0);verify()
 assert.equal(browser[2],untouched)
 for(let i=1;i<4;i++){press(r,i,i);verify()}
 assert.equal(r.phase,'reveal')
 step(r);verify()
 assert.equal(r.phase,'standings')
})
