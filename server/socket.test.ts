import test from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import { mkdtemp, rmdir, unlink } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import type { AddressInfo } from "node:net"
import { setTimeout as sleep } from "node:timers/promises"
import { io, type Socket } from "socket.io-client"
import sharp from "sharp"
import { defaults, type Cmd, type HostState, type PhoneState, type Reply } from "../shared"

process.env.BUZZ_FAST="1"
process.env.BUZZ_RECOVERY="name"
const {makeApp}=await import("./app")
const {readBank}=await import("./content")
const bank=readBank()
const png=await sharp({create:{width:8,height:8,channels:3,background:"red"}}).png().toBuffer()
const avatar="data:image/png;base64,"+png.toString("base64")

async function suite(file=":memory:") {
  const app=await makeApp(0,file)
  app.http.listen(0,"127.0.0.1")
  await once(app.http,"listening")
  const url="http://127.0.0.1:"+(app.http.address() as AddressInfo).port
  const sockets:Socket[]=[]
  return {
    url,
    async client(extraHeaders?:Record<string,string>) {
      const sock=io(url,{forceNew:true,reconnection:false,transports:["websocket"],extraHeaders})
      sockets.push(sock)
      let host:HostState
      let phone:PhoneState
      let replaced=false
      sock.on("host",state=>{host=state})
      sock.on("phone",state=>{phone=state})
      sock.on("replaced",()=>{replaced=true})
      await new Promise<void>((ready,failed)=>{
        sock.once("connect",ready)
        sock.once("connect_error",failed)
      })
      return {
        sock,
        get host(){return host},get phone(){return phone},get replaced(){return replaced},
        async send(cmd:Cmd,ok=true) {
          const result:Reply=await sock.timeout(2500).emitWithAck("cmd",cmd)
          assert.equal(result.ok,ok,cmd.type+" "+(result.error??""))
          return result
        }
      }
    },
    async stop() {sockets.forEach(s=>s.disconnect());await app.close()}
  }
}
async function until(check:()=>boolean) {
  for (let i=0;i<200;i++) {
    if (check()) return
    await sleep(10)
  }
  assert.fail("State change not received")
}

test("Debug creation and recovery require a direct local socket",async t=>{
  const site=await suite()
  t.after(()=>site.stop())
  const local=await site.client()
  const create={type:"create",debug:true,lang:"en"} as const
  const {code,token}=await local.send(create)
  assert.ok(local.host.debug)
  assert.equal(local.host.joinUrl,"")
  const cases:Record<string,string>[]=[{Host:"game.example.org"},{"X-Forwarded-For":"192.168.1.2"}]
  for(const headers of cases){
    const remote=await site.client(headers)
    await remote.send(create,false)
    await remote.send({type:"restore",code:code!,token:token!,role:"host"},false)
  }
  const phone=await site.client()
  await phone.send({type:"inspect",code:code!},false)
  await phone.send({type:"join",code:code!,name:"Guest",team:0,avatar},false)
})

test("Single-device controls stay with the host and a disconnected game resumes paused",async t=>{
  const site=await suite()
  t.after(()=>site.stop())
  const [host,phone]=await Promise.all([site.client(),site.client()])
  const created=await host.send({type:"create",solo:true,lang:"en"})
  const code=created.code!,token=created.token!
  assert.equal(host.host.joinUrl,"")
  await phone.send({type:"inspect",code},false)
  await phone.send({type:"join",code,name:"Guest",team:0,avatar},false)
  await host.send({type:"start",name:"   ",phaseId:host.host.phaseId},false)
  await host.send({type:"start",name:"  Ana   Sofia ",phaseId:host.host.phaseId})
  await phone.send({type:"replace",code,name:"Ana Sofia"},false)
  await phone.send({type:"restore",code,token,role:"phone"},false)
  await until(()=>host.host.phase==="answer")
  const phaseId=host.host.phaseId
  host.sock.disconnect()
  await sleep(100)
  const restored=await site.client()
  await restored.send({type:"restore",code,token,role:"host"})
  assert.equal(restored.host.paused,true)
  assert.equal(restored.host.players[0].name,"Ana Sofia")
  assert.equal(restored.host.phaseId,phaseId)
  await restored.send({type:"resume",phaseId})
  await restored.send({type:"answer",phaseId,choice:0})
  assert.equal(restored.host.phase,"reveal")
  await restored.send({type:"end",phaseId:restored.host.phaseId})
})

test("Live sockets, recovery, isolation, final, private history and replay",{timeout:20_000},async t=>{
  const site=await suite()
  t.after(()=>site.stop())
  assert.equal((await fetch(site.url+"/health")).status,200)
  const [host,a,b,c,other]=await Promise.all(Array.from({length:5},()=>site.client()))
  const {code:room,token:hostToken}=await host.send({type:"create",lang:"en"})
  const code=room!
  const otherRoom=await other.send({type:"create",lang:"pt-PT"})
  assert.notEqual(otherRoom.code,code)
  assert.equal(other.host.settings.lang,"pt-PT")
  const settings=defaults("en")
  settings.rounds=settings.rounds.slice(0,1)
  settings.rounds[0].count=1
  await host.send({type:"settings",settings})
  const inspect=await a.send({type:"inspect",code})
  assert.equal(inspect.active,false)
  const ana=await a.send({type:"join",code,name:"Ana",team:0,avatar})
  await b.send({type:"join",code,name:"  aNA ",team:0,avatar},false)
  const rui=await b.send({type:"join",code,name:"Rui",team:0,avatar})
  assert.equal(other.host.players.length,0)
  await Promise.all([a.send({type:"ready",ready:true}),b.send({type:"ready",ready:true})])
  await until(()=>host.host.canStart)
  await a.send({type:"start",phaseId:host.host.phaseId},false)
  await host.send({type:"start",phaseId:host.host.phaseId})
  await c.send({type:"join",code,name:"Mia",team:0,avatar},false)
  await c.send({type:"restore",code,token:ana.token!,role:"host"},false)
  await c.send({type:"replace",code,name:"ana"})
  await until(()=>a.replaced)
  await a.send({type:"restore",code,token:ana.token!,role:"phone"},false)
  await a.send({type:"ok",phaseId:host.host.phaseId},false)
  assert.equal(c.phone.me.id,a.phone.me.id)
  b.sock.disconnect()
  const b2=await site.client()
  await b2.send({type:"restore",code,token:rui.token!,role:"phone"})
  assert.equal(b2.phone.me.id,b.phone.me.id)
  const screen=await site.client()
  await screen.send({type:"restore",code,token:hostToken!,role:"host"})
  await until(()=>host.replaced)
  const barrier=async()=>{
    await until(()=>screen.host.phase==="category")
    const ballot=screen.host
    await Promise.all([c,b2].filter(p=>!ballot.chooser||p.phone.me.id===ballot.chooser).map(p=>p.send({type:"answer",phaseId:ballot.phaseId,choice:0})))
    await until(()=>screen.host.phase==="intro")
    const phaseId=screen.host.phaseId
    await Promise.all([c.send({type:"ok",phaseId}),b2.send({type:"ok",phaseId})])
    await until(()=>screen.host.phase==="answer")
    const q=screen.host.question!
    assert.equal(q.correct,undefined)
    assert.equal(q.explanation,undefined)
    assert.equal(JSON.stringify(c.phone).includes(q.text),false)
    const source=[...bank.values()].find(record=>record.translations.en.prompt===q.text)!
    const answer=source.translations.en.options.find(o=>o.id===source.correctOptionId)!.text
    const choice=q.options.indexOf(answer)
    assert.ok(choice>=0)
    return {type:"answer" as const,choice,phaseId:screen.host.phaseId}
  }
  const ordinary=await barrier()
  await c.send(ordinary)
  await c.send(ordinary,false)
  await b2.send(ordinary)
  await until(()=>screen.host.phase==="reveal")
  assert.equal(screen.host.question?.correct,ordinary.choice)
  assert.deepEqual(screen.host.players.map(p=>p.score),[1000,1000])
  const final=await barrier()
  assert.equal(screen.host.mode,"final")
  await c.send(final)
  await b2.send({...final,choice:(final.choice+1)%4})
  await until(()=>screen.host.phase==="podium")
  assert.deepEqual(screen.host.players.map(p=>p.rank),[1,2])
  const history=await screen.send({type:"history",hostToken:hostToken!})
  assert.equal(history.history?.[0].players[0].name,"Ana")
  const games=await (await fetch(site.url+'/api/game-history')).json()
  assert.equal(games.games.length,1)
  const [game]=games.games
  assert.ok(game.startedAt>0&&game.duration>0)
  assert.equal(game.startedAt+game.duration,Date.parse(history.history![0].date))
  const scores=history.history![0].players.map(({name,score})=>({name,score})).sort((a,b)=>b.score-a.score)
  assert.deepEqual(game,{code,startedAt:game.startedAt,duration:game.duration,players:2,scores,origin:'local',modes:[settings.rounds[0].mode]})
  assert.equal((await fetch(site.url+'/api/game-history',{headers:{'x-forwarded-for':'10.0.0.1'}})).status,403)
  assert.equal((await other.send({type:"history",hostToken:otherRoom.token!})).history?.length,0)
  await screen.send({type:"replay",phaseId:screen.host.phaseId})
  assert.equal(screen.host.remaining,bank.size-2)
  assert.equal(screen.host.players.filter(p=>p.ready || p.score).length,0)
  await screen.send({type:"end",phaseId:screen.host.phaseId})
  await until(()=>c.phone.phase==="ended")
  await a.send({type:"inspect",code},false)
})

test("Eight individual and sixteen team controllers in concurrent live rooms",{timeout:20_000},async t=>{
  const site=await suite()
  t.after(()=>site.stop())
  await Promise.all([8,16].map(async capacity=>{
    const host=await site.client()
    const {code:room}=await host.send({type:"create",lang:"en"})
    const code=room!
    if (capacity===16) await host.send({type:"settings",settings:{...defaults("en"),teams:4}})
    const phones=await Promise.all(Array.from({length:capacity+1},()=>site.client()))
    await Promise.all(phones.slice(0,capacity).map(async (phone,i)=>{
      await phone.send({type:"join",code,team:capacity===16 ? 1+i%4 : 0,name:"Player "+i,avatar})
      await phone.send({type:"ready",ready:true})
    }))
    await phones.at(-1)!.send({type:"join",code,team:0,name:"Overflow",avatar},false)
    await until(()=>host.host.canStart)
    assert.equal(host.host.players.length,capacity)
    await host.send({type:"start",phaseId:host.host.phaseId})
    await until(()=>host.host.phase==="category")
    await Promise.all(phones.slice(0,capacity).map(p=>p.send({type:"answer",choice:0,phaseId:host.host.phaseId})))
    await until(()=>host.host.phase==="intro")
    await Promise.all(phones.slice(0,capacity).map(phone=>phone.send({type:"ok",phaseId:host.host.phaseId})))
    await until(()=>host.host.phase==="answer")
    const phaseId=host.host.phaseId
    await Promise.all(phones.slice(0,capacity).map((phone,i)=>phone.send({type:"answer",choice:i%4,phaseId})))
    await until(()=>host.host.phase==="reveal")
    assert.equal(host.host.players.filter(p=>p.score===1000).length,capacity/4)
  }))
})

test("A disk checkpoint restores the phase, locks and hosts across a process restart",{timeout:15_000},async t=>{
  const folder=await mkdtemp(join(tmpdir(),"buzzamos-test-"))
  const file=join(folder,"game.db")
  let site=await suite(file)
  t.after(async()=>{
    await site.stop()
    await unlink(file)
    await rmdir(folder)
  })
  const [host,a,b]=await Promise.all([site.client(),site.client(),site.client()])
  const owner=await host.send({type:"create",lang:"en"})
  const code=owner.code!
  const ana=await a.send({type:"join",code,team:0,name:"Ana",avatar})
  const rui=await b.send({type:"join",code,team:0,name:"Rui",avatar})
  await Promise.all([a.send({type:"ready",ready:true}),b.send({type:"ready",ready:true})])
  await until(()=>host.host.canStart)
  await host.send({type:"start",phaseId:host.host.phaseId})
  await until(()=>host.host.phase==="category")
  await Promise.all([a,b].map(p=>p.send({type:"answer",choice:0,phaseId:host.host.phaseId})))
  await until(()=>host.host.phase==="intro")
  const intro=host.host.phaseId
  await Promise.all([a.send({type:"ok",phaseId:intro}),b.send({type:"ok",phaseId:intro})])
  await until(()=>host.host.phase==="answer")
  const phaseId=host.host.phaseId
  await a.send({type:"answer",phaseId,choice:1})
  await site.stop()
  site=await suite(file)
  const [screen,first,second]=await Promise.all([site.client(),site.client(),site.client()])
  await screen.send({type:"restore",code,token:owner.token!,role:"host"})
  await first.send({type:"restore",code,token:ana.token!,role:"phone"})
  await second.send({type:"restore",code,token:rui.token!,role:"phone"})
  assert.equal(screen.host.paused,true)
  assert.equal(first.phone.me.locked,true)
  assert.equal(second.phone.me.locked,false)
  assert.equal(screen.host.phaseId,phaseId)
  assert.deepEqual(screen.host.question,host.host.question)
  await screen.send({type:"resume",phaseId})
  await first.send({type:"answer",phaseId,choice:2},false)
  await second.send({type:"answer",phaseId,choice:3})
  await until(()=>screen.host.phase==="reveal")
  assert.deepEqual(screen.host.players.map(p=>p.choice),[1,3])
})

test("Saved library entries survive restart and qualify for custom rounds",async t=>{
 const folder=await mkdtemp(join(tmpdir(),"buzzamos-library-"))
 const file=join(folder,"game.db")
 let site=await suite(file)
 const ids:string[]=[]
 t.after(async()=>{
  await site.stop()
  for(const id of ids)await unlink(join(folder,"library",id+".json"))
  if(ids.length)await rmdir(join(folder,"library"))
  await unlink(file)
  await rmdir(folder)
 })
 const headers={"X-Library":"1","Content-Type":"application/json"}
 assert.equal((await fetch(site.url+"/api/library")).status,403)
 const createCategory=(name:string)=>fetch(site.url+"/api/library/categories",{method:"POST",headers,body:JSON.stringify({name})})
 assert.equal((await createCategory(" Nerd ")).status,409)
 const category=await createCategory("Family favourites")
 assert.equal(category.status,201)
 const {id:family}=await category.json()
 assert.equal((await createCategory("family FAVOURITES")).status,409)
 const assign=(alsoIn:string[])=>fetch(site.url+"/api/library/nerd-0001/categories",{method:"PUT",headers,body:JSON.stringify({category:"nerd",alsoIn})})
 assert.equal((await assign(["unknown"])).status,400)
 assert.equal((await assign(["nerd"])).status,400)
 assert.equal((await assign(["movies",family])).status,204)
 for(const data of [
  {kind:"text",title:"Test prompt?",category:"general",alsoIn:[family],answers:["A","B","C","D"],correct:1,detail:""},
  {kind:"picture",title:"Example",category:"objects",prompt:"",image:png.toString("base64")}
 ]){
  const save=()=>fetch(site.url+"/api/library",{method:"POST",headers,body:JSON.stringify({...data,difficulty:"easy"})})
  const result=await save()
  assert.equal(result.status,201)
  ids.push((await result.json()).id)
  assert.equal((await save()).status,409)
 }
 const edit=(id:string,title:string,image?:string)=>fetch(site.url+"/api/library/"+id,{method:"PUT",headers,body:JSON.stringify({
  kind:"picture",title,category:"animals",alsoIn:[family],difficulty:"medium",prompt:"Which animal?",wrong:["One","Two","Three"],image
 })})
 ids.push("categories")
 assert.equal((await edit(ids[0],"Bad target")).status,404)
 assert.equal((await edit(ids[1],"Lion")).status,409)
 assert.equal((await edit(ids[1],"Example","invalid")).status,422)
 assert.equal((await edit(ids[1],"Example")).status,200)
 assert.equal((await edit("pic-lion","Lion")).status,200)
 ids.push("pic-lion")
 await site.stop()
 site=await suite(file)
 const list=await (await fetch(site.url+"/api/library?lang=pt-PT",{headers})).json()
 const lion=list.find((x:{id:string})=>x.id==="pic-lion")
 assert.deepEqual(lion.alsoIn,[family])
 assert.deepEqual(list.find((x:{id:string})=>x.id==="nerd-0001").alsoIn,["movies",family])
 assert.deepEqual(lion.answers,["Leão","One","Two","Three"])
 assert.equal(lion.detail,"Which animal?")
 assert.equal(list.filter((x:{id:string})=>x.id===ids[1]).length,1)
 assert.deepEqual(list.find((x:{id:string})=>x.id===ids[1]).answers,["Example","One","Two","Three"])
 assert.deepEqual(list.filter((x:{id:string})=>x.id.startsWith("user-")).map((x:{title:string})=>x.title),["Test prompt?","Example"])
 const host=await site.client()
 const {code}=await host.send({type:"create",lang:"en"})
 const settings=defaults("en")
 settings.rounds[1].mode="zoom"
 assert.equal(host.host.customCategories?.[family][0],"Family favourites")
 for(const round of settings.rounds){round.category=family;round.count=1}
 await host.send({type:"settings",settings})
 await until(()=>host.host.available.join()==="2,2")
 for(const round of settings.rounds){round.category="custom";round.count=1}
 await host.send({type:"settings",settings})
 await until(()=>host.host.available.join()==="1,2")
 settings.rounds=settings.rounds.slice(1)
 await host.send({type:"settings",settings})
 const players=await Promise.all([site.client(),site.client()])
 for(const [i,p] of players.entries()){
  await p.send({type:"join",code:code!,name:"Player "+i,team:0,avatar})
  await p.send({type:"ready",ready:true})
 }
 await until(()=>host.host.canStart)
 await host.send({type:"start",phaseId:host.host.phaseId})
 await until(()=>host.host.phase==="intro")
 await Promise.all(players.map(p=>p.send({type:"ok",phaseId:host.host.phaseId})))
 await until(()=>host.host.phase==="answer")
 const question=host.host.question!
 assert.equal(question.text,"Which animal?")
 const correct=question.options.find(name=>name==="Lion"||name==="Example")!
 assert.deepEqual(question.options.slice().sort(),[correct,"One","Two","Three"].sort())
 assert.equal((await edit(correct==="Lion"?"pic-lion":ids[1],correct)).status,423)
 await Promise.all(players.map(p=>p.send({type:"answer",phaseId:host.host.phaseId,choice:question.options.indexOf(correct)})))
 await until(()=>host.host.phase==="reveal")
 assert.equal(host.host.picture!.alt,correct)
 assert.equal(host.host.picture!.src,list.find((x:{id:string})=>x.id===(correct==="Lion"?"pic-lion":ids[1])).image)
})


test('Rotation survives restarts and counts only shown questions and submitted answers',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'buzz-rotation-'))
 const file=join(dir,'test.db')
 let site=await suite(file)
 t.after(async()=>{await site.stop();await unlink(file);await rmdir(dir)})
 const api=(method='GET',body?:string)=>fetch(site.url+'/api/rotation',{method,body,
  headers:{origin:site.url,'x-rotation':'1','content-type':'application/json'}})
 const read=async()=>{
  const data=await (await api()).json()
  return {...data,rows:data.rows.filter((row:{total:number})=>row.total)}
 }
 const first=await site.client()
 const {token}=await first.send({type:'create',solo:true,lang:'en'})
 await first.send({type:'start',name:'Alex',category:'movies',phaseId:first.host.phaseId})
 await until(()=>first.host.phase==='answer')
 await first.send({type:'answer',choice:0,phaseId:first.host.phaseId})
 assert.equal((await api('DELETE')).status,409)
 await first.send({type:'end',phaseId:first.host.phaseId})
 assert.equal((await api('PUT',JSON.stringify({cooldown:5}))).status,204)
 await site.stop()
 site=await suite(file)
 const saved=await read()
 assert.equal(saved.cooldown,5)
 assert.equal(saved.games,1)
 assert.equal(saved.rows.length,1)
 assert.equal(saved.rows[0].hits+saved.rows[0].misses,1)
 const second=await site.client()
 await second.send({type:'create',solo:true,lang:'en',hostToken:token})
 await second.send({type:'start',name:'Alex',category:'movies',phaseId:second.host.phaseId})
 await second.send({type:'end',phaseId:second.host.phaseId})
 const stats=await read()
 assert.equal(stats.games,2)
 assert.equal(stats.rows.length,2)
 assert.equal((await api('DELETE')).status,204)
 assert.equal((await read()).games,0)
})
