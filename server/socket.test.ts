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
    async client() {
      const sock=io(url,{forceNew:true,reconnection:false,transports:["websocket"]})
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
 for(const data of [
  {kind:"text",title:"Test prompt?",category:"general",answers:["A","B","C","D"],correct:1,detail:""},
  {kind:"picture",title:"Example",category:"objects",prompt:"",image:png.toString("base64")}
 ]){
  const save=()=>fetch(site.url+"/api/library",{method:"POST",headers,body:JSON.stringify({...data,difficulty:"easy"})})
  const result=await save()
  assert.equal(result.status,201)
  ids.push((await result.json()).id)
  assert.equal((await save()).status,409)
 }
 await site.stop()
 site=await suite(file)
 const list=await (await fetch(site.url+"/api/library",{headers})).json()
 assert.deepEqual(list.filter((x:{id:string})=>ids.includes(x.id)).map((x:{title:string})=>x.title),["Test prompt?","Example"])
 const host=await site.client()
 await host.send({type:"create",lang:"en"})
 const settings=defaults("en")
 settings.rounds[1].mode="zoom"
 for(const round of settings.rounds){round.category="custom";round.count=1}
 await host.send({type:"settings",settings})
 await until(()=>host.host.available.join()==="1,1")
})

