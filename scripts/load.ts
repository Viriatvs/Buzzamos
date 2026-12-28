import {fork} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {io,type Socket} from 'socket.io-client'
import sharp from 'sharp'
import type {Cmd,HostState,PhoneState,Reply} from '../shared'
import {applyPatch,type View,type ViewPatch} from '../viewPatch'

import {randomUUID} from 'node:crypto'
const count=100,size=8,extra=20
const password=randomUUID()
if(process.argv[2]==='server'){
  const {makeApp}=await import('../server/app')
  // Only this loopback fixture admits all simulated clients from one IP.
  const app=await makeApp(0,process.argv[3],{create:count+extra,lookup:count*size,join:count*size})
  app.http.listen(0,'127.0.0.1')
  await once(app.http,'listening')
  const delay=monitorEventLoopDelay({resolution:10})
  delay.enable()
  const cpu=process.cpuUsage()
  const start=performance.now()
  process.send!(app.http.address())
  process.once('disconnect',async()=>{
    const used=process.cpuUsage(cpu)
    console.log({serverSeconds:((performance.now()-start)/1000).toFixed(1),
      serverCpuSeconds:((used.user+used.system)/1e6).toFixed(2),
      peakRSSMiB:Math.round(process.resourceUsage().maxRSS/1024),
      loopP99ms:Math.round(delay.percentile(99)/1e6),loopMaxMs:Math.round(delay.max/1e6)})
    await app.close()
  })
}else{
  const dir=await mkdtemp(join(tmpdir(),'buzz-load-'))
  const child=fork(new URL(import.meta.url),['server',join(dir,'load.db')],{
    execArgv:['--import','tsx'],env:{...process.env,BUZZ_FAST:'0',PUBLIC_URL:'http://localhost:3000',BUZZ_CONTAINER:'0',NODE_ENV:'test',RENDER:'',RENDER_EXTERNAL_URL:'',BUZZ_MAX_ROOMS:'100',BUZZ_ADMIN_PASSWORD:password}})
  const exit=once(child,'exit')
  const sockets:Socket[]=[]
  const times=new Map<string,number[]>()
  let patches=0,full=0,bytes=0
  try{
    const [{port}]=await Promise.race([once(child,'message'),exit.then(()=>{throw Error('Server exited')})])
    const png=await sharp({create:{width:128,height:128,channels:3,background:'red'}}).png().toBuffer()
    const avatar='data:image/png;base64,'+png.toString('base64')
    async function client<T extends View>(role:'host'|'phone'){
      const socket=io('http://127.0.0.1:'+port,{forceNew:true,reconnection:false,transports:['websocket'],auth:{viewPatch:1}})
      sockets.push(socket)
      let view:T
      socket.on(role,(state:T)=>{view=state;full++;bytes+=Buffer.byteLength(JSON.stringify(state))})
      socket.on(role+'Patch',(patch:ViewPatch)=>{view=applyPatch(view,patch);patches++;bytes+=Buffer.byteLength(JSON.stringify(patch))})
      await new Promise<void>((resolve,reject)=>{
        socket.once('connect',resolve)
        socket.once('connect_error',reject)
      })
      return {
        socket,
        get state(){return view},
        async send(cmd:Cmd){
          const start=performance.now()
          const label=cmd.type==='answer'?view.phase:cmd.type
          const reply:Reply=await socket.timeout(7500).emitWithAck('cmd',cmd)
          assert.ok(reply.ok,label+' '+reply.error)
          if(!times.has(label))times.set(label,[])
          times.get(label)!.push(performance.now()-start)
          return reply
        }
      }
    }
    async function room(i:number){
      const host=await client<HostState>('host')
      const {code}=await host.send({type:'create',lang:'en'})
      assert.ok(code)
      const phones=await Promise.all(Array.from({length:size},async(_,j)=>{
        const phone=await client<PhoneState>('phone')
        await phone.send({type:'join',code,name:'R'+i+'P'+j,avatar,team:0})
        await phone.send({type:'ready',ready:true})
        return phone
      }))
      async function wait(phase:string){
        for(let n=0;n<1500;n++){
          if(host.state.phase===phase && phones.every(p=>p.state.phaseId===host.state.phaseId))return
          await sleep(10)
        }
        throw Error(code+' expected '+phase+' got '+host.state.phase)
      }
      return {code,host,phones,wait}
    }
    const rooms:Awaited<ReturnType<typeof room>>[]=[]
    for(let i=0;i<count;i+=10)rooms.push(...await Promise.all(Array.from({length:10},(_,j)=>room(i+j))))
    assert.equal(new Set(rooms.map(r=>r.code)).size,count)
    console.log('Ready:',rooms.length,'rooms,',sockets.length,'connections')
    const base='http://127.0.0.1:'+port
    const headers={Authorization:'Basic '+Buffer.from('admin:'+password).toString('base64')}
    const read=async()=> {
      const result=await fetch(base+'/admin/capacity/status',{headers})
      assert.equal(result.status,200)
      return result.json() as Promise<{rooms:number;waiting:number;players:number;available:number}>
    }
    const waiting=await Promise.all(Array.from({length:extra},()=>client<HostState>('host')))
    const positions=new Map<Socket,number>()
    const results=new Map<Socket,Reply>()
    for(const {socket} of waiting){
      socket.on('queue',(position:number)=>positions.set(socket,position))
      socket.emit('cmd',{type:'create',lang:'en'},(reply:Reply)=>results.set(socket,reply))
    }
    async function until(check:()=>boolean){
      for(let i=0;i<500;i++){if(check())return;await sleep(10)}
      assert.fail('Queue condition timed out')
    }
    await until(()=>positions.size===extra)
    const order=waiting.sort((a,b)=>positions.get(a.socket)!-positions.get(b.socket)!)
    assert.deepEqual(order.map(h=>positions.get(h.socket)),Array.from({length:extra},(_,i)=>i+1))
    const status=await read()
    assert.equal(status.rooms,count)
    assert.equal(status.waiting,extra)
    assert.equal(status.players,count*size)
    assert.equal(status.available,0)
    console.log('Verified 100 active rooms, 800 players and 20 waiting hosts')
    const all=(fn:(r:typeof rooms[number])=>Promise<unknown>)=>Promise.all(rooms.map(fn))
    await all(({host})=>{
      assert.ok(host.state.canStart)
      return host.send({type:'start',phaseId:host.state.phaseId})
    })
    for(const phase of ['category','intro','answer','answer','answer','answer','answer']){
      await all(({wait})=>wait(phase))
      await all(({phones,code})=>Promise.all(phones.map((p,j)=>{
        assert.equal(p.state.code,code)
        const phaseId=p.state.phaseId
        return p.send(phase==='intro'?{type:'ok',phaseId}:{type:'answer',choice:phase==='category'?0:j%4,phaseId})
      })))
      if(phase==='answer'){
        await all(({wait})=>wait('reveal'))
        for(const [i,{host}] of rooms.entries()){
          const players=host.state.players
          assert.equal(players.length,size)
          assert.equal(players.filter(p=>p.delta===1000).length,2)
          assert.ok(players.every(p=>p.name.startsWith('R'+i+'P')))
        }
        console.log('Verified question',rooms[0].host.state.number)
      }
    }
    await all(({wait})=>wait('standings'))
    assert.ok(sockets.every(s=>s.connected))
    assert.equal(full,count*(size+1))
    assert.equal(results.size,0)
    const limit=await fetch(base+'/admin/capacity/limit',{method:'PUT',headers:{...headers,Origin:base,'Content-Type':'application/json','X-Buzz-Capacity':'1'},body:JSON.stringify({rooms:110})})
    assert.equal(limit.status,204)
    await until(()=>results.size===10)
    assert.ok(order.slice(0,10).every(h=>results.get(h.socket)?.ok))
    assert.equal((await read()).rooms,110)
    assert.equal((await read()).waiting,10)
    assert.equal((await read()).players,800)
    console.log('Verified 110 simultaneous rooms and 10 waiting hosts')
    order[12].socket.emit('leaveQueue')
    order[15].socket.disconnect()
    await until(()=>positions.get(order[19].socket)===8)
    assert.ok(results.get(order[12].socket)?.cancelled)
    const remaining=order.slice(10).filter((_,i)=>i!==2&&i!==5)
    for(const [i,h] of remaining.entries()){
      const host=rooms[i].host
      await host.send({type:'end',phaseId:host.state.phaseId})
      await until(()=>results.has(h.socket))
      assert.equal(results.size,12+i)
      assert.ok(results.get(h.socket)?.ok)
      assert.equal((await read()).rooms,110)
    }
    assert.equal((await read()).waiting,0)
    console.log('Verified cancellation, disconnect, FIFO promotion and no oversubscription')
    console.log({full,patches,viewMiB:(bytes/1048576).toFixed(2)})
  }finally{
    for(const [cmd,list] of times){
      list.sort((a,b)=>a-b)
      const ms=(p:number)=>Math.round(list[Math.ceil(list.length*p)-1])
      console.log(cmd,list.length,{p50:ms(.5),p95:ms(.95),p99:ms(.99),max:ms(1)})
    }
    if(child.connected)child.disconnect()
    sockets.forEach(s=>s.disconnect())
    const [status]=await exit
    await rm(dir,{recursive:true,force:true})
    assert.equal(status,0)
  }
}
