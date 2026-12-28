import test from 'node:test'
import assert from 'node:assert/strict'
import {addPlayer,createRoom,configure,command,advance,asPhone,asHost,nextWake,type Room} from './engine'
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
 command(r,null,{type:'start',phaseId:r.phaseId},bank,r.at)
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
test('Passing choices mix extra distractors, keep rotating and include the target',()=>{
 for(const mode of ['snap','visual','steal'] as const){
  const r=setup(mode)
  step(r)
  assert.equal(r.timer!-r.at,mode==='steal'?12000:20000)
  const q=r.current!,order=q.order!
  assert.ok(new Set(order).size>4)
  assert.ok(order.includes(q.correct))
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
 advance(r,r.timer!,bank)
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
test('Point Stealer transfers exactly 200 when the target has enough points',()=>{
 const r=setup('steal')
 step(r)
 r.current!.correct=r.current!.order![0]
 for(const i of [0,1,2,3])press(r,i,0)
 advance(r,r.timer!,bank)
 choose(r,0,2)
 assert.deepEqual(r.players.map(p=>p.delta),[200,1000,800,1000])
})
test('buzzer timing, single lock and steal cap',()=>{
 for(const mode of ['snap','steal'] as const){
  const r=setup(mode);step(r)
  r.current!.correct=r.current!.order![1]
  assert.deepEqual(phone(r,0).mask,[0])
  assert.throws(()=>press(r,0,1))
  press(r,0,0)
  assert.throws(()=>press(r,0,0))
  step(r)
  for(const i of [1,2,3])press(r,i,0)
  assert.equal(r.phase,'answer')
  assert.ok(tv(r).players.every(p=>!p.locked&&p.choice===null))
  assert.equal(tv(r).question!.options.length,1)
  advance(r,r.timer!,bank)
  if(mode==='steal'){
   assert.throws(()=>choose(r,1,0))
   r.players[2].score=123
   choose(r,1,2)
   assert.equal(r.players[1].score,2123)
   assert.equal(r.players[2].score,0)
  }else assert.equal(r.players[0].score,1750)
  assert.equal(r.players[3].score,3000)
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
 const h=setup('hit',2);step(h)
 assert.equal(h.players[3].shields,2)
 for(const i of [1,0,2,3])press(h,i,h.current!.correct)
 assert.throws(()=>choose(h,1,0))
 choose(h,1,3)
 assert.equal(h.players[3].shields,1)
 step(h);step(h)
 for(const i of [1,0,2,3])press(h,i,h.current!.correct)
 choose(h,1,3)
 assert.equal(h.players[3].out,true)
})
test('timed reveals and streak multiplier',()=>{
 const l=setup('leap');step(l)
 assert.throws(()=>press(l,0,2))
 step(l);step(l);press(l,0,2)
 const c=setup('countdown');step(c)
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
 advance(r,r.timer!,bank)
 assert.equal(r.phase,'reveal')
 assert.equal(r.players[0].delta,1000)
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
