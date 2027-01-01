import {capacity} from './capacity'
import {mountSponsors} from './sponsors'
import {adminAccess} from './adminAccess'
import {mountMonitor} from './monitor'
import {clientAddress,hostOrigin} from './clientAddress'
import {pictures} from './pictures'
import {ballot,socialIds} from './ballots'
import {mountLibrary} from './library'
import {mountBubbles} from './bubbles'
import {mountGameConfig} from './gameConfig'
import {mountGabriel} from './gabriel'
import {adminPages,localAdmin,oldHostPages} from './localAdmin'
import { createServer } from "node:http"
import { dirname, resolve } from "node:path"
import { existsSync } from "node:fs"
import express from "express"
import { Server, type Socket } from "socket.io"
import {gameHistoryPageSize,type Cmd,type Reply} from "../shared"
import { refreshTeamTurns, addPlayer, advance, asHost, asPhone, command, createRoom, findByName, inPlay, nextWake, teamCounts, type Room } from "./engine"
import { readBank } from "./content"
import { digest, freshCode, reject, RuleError, secret } from "./config"
import { input, avatarPng, publicOrigin } from "./input"
import { storage } from "./storage"
import {changes} from './views'
import type {View} from '../viewPatch'

interface Session { code:string; id:string|null }
interface Action {
  s:Socket;cmd:Cmd;now:number
  resolve:(reply:Reply)=>void
  reject:(error:unknown)=>void
}
// These arrays hold immutable strings. Avoid deep-copying the entire
// question bank on every answer. The engine can still splice the copy.
function draft(room:Room):Room {
  const {deck,used,rotation,games,...rest}=room
  return {...structuredClone(rest),deck:deck.slice(),used:used.slice(),rotation,games}
}
interface Cell {
  actions?:Action[]
  room:Room
  tail:Promise<void>
  sockets:Map<string|null,Socket>
  wake?:NodeJS.Timeout
  absentSince?:number
  lastUse:number
}
function serial<T>(cell:Cell,task:()=>Promise<T>) {
  delete cell.actions // Any other operation is an ordering barrier.
  const operation=cell.tail.then(task)
  cell.tail=operation.then(()=>{},()=>{})
  return operation
}
const missing = () => new RuleError("Room not found. / Sala não encontrada.")
const denied = () => new RuleError("Session expired. / Sessão expirada.")
function session(s:Socket):Session|undefined {return s.data.session}
function requireSession(cell:Cell,s:Socket) {
  const active=session(s)
  if (!active || active.code!==cell.room.code || cell.sockets.get(active.id)!==s) throw denied()
  return active
}
function detach(cell:Cell,id:string|null,replaced=false) {
  const previous=cell.sockets.get(id)
  if (!previous) return
  delete previous.data.session
  delete previous.data.view
  if (replaced) previous.emit("replaced")
  cell.sockets.delete(id)
}
function attach(cell:Cell,id:string|null,s:Socket) {
  if (cell.sockets.get(id)!==s) detach(cell,id,true)
  cell.sockets.set(id,s)
  s.data.session={code:cell.room.code,id}
  delete s.data.view
  if(id===null)s.data.origin=undefined
}

export async function makeApp(port=3000, file?:string, admission={create:60,lookup:300,join:100}) {
  const bank=readBank()
  const db=await storage(bank,file)
  const rooms=new Map<string,Cell>()
  const gate=capacity(()=>rooms.size)
  const limits=new Map<string,{count:number; until:number}>()
  let closing=false
  const newCell=(room:Room):Cell=>({room,tail:Promise.resolve(),sockets:new Map(),lastUse:Date.now()})
  for (const room of await db.load()) {
    room.hostGoneAt=room.at
    for (const p of room.players) {
      if (room.singleDevice) continue // This player shares the host connection.
      p.disconnectedAt=room.at
      p.connected=false
      if (room.phase==="lobby") p.ready=false
    }
    if (inPlay(room)) room.paused=true
    rooms.set(room.code,{...newCell(room),absentSince:Date.now()})
  }

  const web=express()
  web.disable("x-powered-by")
  // The normal server shares authored content through Git. Embedded test servers
  // use their own temporary directory or memory, never the working tree.
  const contentRoot=(file??process.env.BUZZ_DB)===':memory:'?null:file?dirname(file):resolve(process.env.BUZZ_CONTENT_DIR||'data')
  const requireAdmin=adminAccess(web)
  web.use([...adminPages,...oldHostPages,'/admin-assets','/Buzzamos-Creator.zip',
    '/api/sponsors','/api/library','/api/game_config','/api/rotation','/api/host','/api/game-history'],requireAdmin)
  web.get('/api/admin/session',requireAdmin,(_req,res)=>{res.json(res.locals.user??{name:'admin',role:'admin'})})
  web.route('/api/voices').post(requireAdmin).patch(requireAdmin).delete(requireAdmin)
  web.get('/api/game-history',async(req,res)=>{
    const page=Number(req.query.page??0)
    if(!Number.isSafeInteger(page)||page<0||page>1_000_000){res.sendStatus(400);return}
    const rows=await db.gameHistory(page*gameHistoryPageSize)
    res.json({games:rows.slice(0,gameHistoryPageSize),more:rows.length>gameHistoryPageSize})
  })
  web.use('/api/gabriel/:file',(req,res,next)=>{
    if(req.method==='GET'||req.method==='HEAD')next()
    else requireAdmin(req,res,next)
  })
  web.get('/api/voices',(req,res,next)=>{
    if(req.get('X-Host')!=='1'){next();return}
    requireAdmin(req,res,()=>{res.locals.voiceEditor=true;next()})
  })
  mountMonitor(web,gate,()=>{
    let players=0,hosts=0
    for(const cell of rooms.values()){
      for(const [id,s] of cell.sockets)if(s.connected){
        if(id===null)hosts++
        else players++
      }
    }
    return {players,hosts}
  })
  mountBubbles(web,contentRoot,requireAdmin)
  const sponsors=mountSponsors(web,contentRoot)
  const gameConfig=mountGameConfig(web,contentRoot,bank)
  web.get("/health",(_req,res)=>{res.json({ok:true})})
  const pendingGames=new Set<Room>()
  const imports=mountLibrary(web,bank,contentRoot,
    ()=>{for(const cell of rooms.values())if(cell.room.phase==='lobby')notify(cell)},
    id=>[...rooms.values()].some(({room})=>["preview","answer","reveal"].includes(room.phase)&&room.current?.images?.includes(id)),
    ()=>pendingGames.size>0||[...rooms.values()].some(({room})=>inPlay(room)))
  mountGabriel(web,contentRoot,imports)
  web.use('/api/rotation',(req,res,next)=>{
    if(req.headers['x-rotation']!=='1'||(req.method!=='GET'&&!req.headers.origin)){res.sendStatus(403);return}
    next()
  })
  web.get('/api/rotation',async(req,res)=>{
    const lang=req.query.lang==='pt-PT'?'pt-PT':'en'
    const {counts,games,cooldown}=await db.statistics()
    const row=(id:string,label:string)=>({id,label,total:0,latest:0,hits:0,misses:0,...counts.get(id)})
    res.json({games,cooldown,rows:[
      ...Array.from(bank.values(),q=>row(q.id,q.translations[lang].prompt)),
      ...Array.from(pictures(bank).cards.values(),c=>row(c.id,(lang==='en'?'Picture · ':'Imagem · ')+c[lang])),
      ...socialIds.filter(id=>!bank.deleted?.has(id)).map(id=>row(id,ballot(id,lang,false).text))
    ]})
  })
  web.put('/api/rotation',express.json({limit:'1kb'}),async(req,res)=>{
    const n=req.body?.cooldown
    if(!Number.isInteger(n)||n<0||n>100){res.sendStatus(400);return}
    await db.setCooldown(n)
    res.sendStatus(204)
  })
  web.delete('/api/rotation',async(_req,res)=>{
    if(pendingGames.size||[...rooms.values()].some(({room})=>inPlay(room))){res.sendStatus(409);return}
    await db.reset()
    res.sendStatus(204)
  })
  web.get(oldHostPages,(_req,res)=>res.redirect("/host"))
  web.get(adminPages,(_req,res)=>{
    const index=resolve("dist-admin/admin.html")
    if(existsSync(index))res.sendFile(index)
    else res.status(503).send("Run npm run build to install the admin tools.")
  })
  web.use("/admin-assets",express.static(resolve("dist-admin/admin-assets")))
  web.get("/Buzzamos-Creator.zip",(_req,res)=>res.sendFile(resolve("dist-admin/Buzzamos-Creator.zip")))
  web.use('/assets',express.static(resolve('dist/assets'),{immutable:true,maxAge:'1y'}))
  web.use(express.static(resolve("dist")))
  web.get(["/","/modes","/join","/play","/history","/room","/room/:code"],(_req,res)=>{
    const index=resolve("dist/index.html")
    if (existsSync(index)) res.sendFile(index)
    else res.status(503).send("Run npm run build first.")
  })
  const http=createServer(web)
  const io=new Server(http,{
    maxHttpBufferSize:200_000,
    pingInterval:6000, pingTimeout:8000,
    allowRequest(request,accept) {
      const origin=request.headers.origin
      try {
        const ok=!origin || new URL(origin).host===request.headers.host ||
          (!!process.env.PUBLIC_URL && new URL(process.env.PUBLIC_URL).origin===origin)
        accept(null,ok)
      } catch {accept(null,false)}
    }
  })
  function throttle(key:string,max:number,window:number) {
    const now=Date.now()
    const old=limits.get(key)
    const limit=old && old.until>now ? old : {count:0,until:now+window}
    limits.set(key,limit)
    if (++limit.count>max) throw new RuleError("Try again shortly. / Tenta novamente em breve.")
  }
  function notify(cell:Cell) {
    const r=cell.room
    const now=Date.now()
    for (const [id,s] of cell.sockets) {
      const event=id===null?'host':'phone'
      const origin=id===null?(s.data.origin??=publicOrigin(s.handshake.headers.host,port)):''
      const view=id===null?asHost(r,bank,origin ? origin+"/join?code="+r.code : "",now):asPhone(r,id,now)
      if(s.handshake.auth?.viewPatch!==1){s.emit(event,view);continue}
      const previous:View|undefined=s.data.view
      s.data.view=view
      if(!previous)s.emit(event,view)
      else {
        const patch=changes(previous,view)
        if(patch)s.emit(event+'Patch',patch)
      }
    }
  }
  function schedule(cell:Cell,retry=false) {
    clearTimeout(cell.wake)
    if (closing) return
    // Modern displays animate prize drops locally. The server still
    // enforces all deadlines and computes the actual award on receipt.
    const localPrize=cell.sockets.get(null)?.handshake.auth?.viewPatch===1
    const due=nextWake(cell.room,localPrize)
    if (!Number.isFinite(due)) return
    cell.wake=setTimeout(()=>{
      const now=Date.now()
      void serial(cell,async()=>{
        if (closing) return
        // A platform timer may wake a millisecond early. Keep the deadline
        // armed, including when a newer command moved it while we waited.
        if (nextWake(cell.room,localPrize)>now) {
          schedule(cell)
          return
        }
        const copy=draft(cell.room)
        advance(copy,now,bank)
        await commit(cell,copy)
      }).catch(()=>{
        console.warn("Timer could not be committed. Retrying.")
        schedule(cell,true)
      })
    },Math.max(retry ? 1000 : 1,due-Date.now()))
  }
  async function commit(cell:Cell,r:Room,bind?:()=>void) {
    if(inPlay(r))pendingGames.add(r)
    // Debug runs are local to this process and never appear in match history.
    try{if(!r.debug)await db.commit(r,cell.room)}finally{pendingGames.delete(r)}
    sponsors.record(cell.room,r)
    cell.room=r
    cell.lastUse=Date.now()
    bind?.()
    if(cell.sockets.has(null))delete cell.absentSince
    else cell.absentSince??=Date.now()
    notify(cell)
    if (r.phase==="ended") {
      for (const id of cell.sockets.keys()) detach(cell,id)
      rooms.delete(r.code)
      gate.pump()
    }
    schedule(cell)
  }
  async function unplug(s:Socket) {
    const active=session(s)
    if (!active) return
    const cell=rooms.get(active.code)
    if (!cell) return
    const now=Date.now()
    await serial(cell,async()=>{
      if (cell.sockets.get(active.id)!==s) return
      const r=draft(cell.room)
      advance(r,now,bank)
      if (active.id===null) {
        r.hostGoneAt=r.at
        if (r.singleDevice && inPlay(r)) r.paused=true
      }
      else {
        const p=r.players.find(member=>member.id===active.id)
        if (p) {
          p.connected=false
          p.disconnectedAt=r.at
          refreshTeamTurns(r)
          if (r.phase==="lobby") p.ready=false
        }
      }
      await commit(cell,r,()=>detach(cell,active.id))
    })
  }
  // Gather adjacent player inputs for one event loop turn. Each action
  // keeps its receipt timestamp and can fail without mutating the others.
  function enqueue(cell:Cell,action:Action){
    if(cell.actions){cell.actions.push(action);return}
    const batch=[action]
    const ready=new Promise<void>(resolve=>setImmediate(resolve))
    void serial(cell,async()=>{
      await ready
      if(cell.actions===batch)delete cell.actions
      let room=cell.room
      const accepted:Action[]=[]
      for(const item of batch){
        try{
          if(room.phase==='ended')throw missing()
          const {id}=requireSession(cell,item.s)
          const next=draft(room)
          advance(next,item.now,bank)
          command(next,id,item.cmd,bank,item.now)
          room=next
          accepted.push(item)
        }catch(error){item.reject(error)}
      }
      if(accepted.length)await commit(cell,room)
      for(const item of accepted)item.resolve({ok:true})
    }).catch(error=>{for(const item of batch)item.reject(error)})
    cell.actions=batch
  }
  async function handle(s:Socket,cmd:Cmd,now:number):Promise<Reply> {
    const ip=clientAddress(s.request)
    if (cmd.type==="history") return {ok:true,history:await db.history(digest(cmd.hostToken))}
    if (cmd.type==="create") {
      throttle("create:"+ip,admission.create,60_000)
      if (cmd.debug && !s.data.local) throw denied()
      await unplug(s)
      if(!await gate.acquire(s))return {ok:false,cancelled:true}
      let claimed=false
      try {
        if(!s.connected||closing)return {ok:false,cancelled:true}
        let code=freshCode()
        while (rooms.has(code)) code=freshCode()
        const token=cmd.hostToken || secret()
        const r=createRoom(code,digest(token),cmd.lang,Date.now(),cmd.debug?"debug":cmd.solo,gameConfig())
        const cell=newCell(r)
        rooms.set(code,cell)
        claimed=true
        gate.release()
        try {
          await serial(cell,()=>commit(cell,r,()=>attach(cell,null,s)))
        } catch (e) {rooms.delete(code); gate.pump(); throw e}
        return {ok:true,code,token}
      } finally {if(!claimed)gate.release()}
    }
    // Include failed lookups in the budget for anonymous requests.
    if ("code" in cmd) throttle("lookup:"+ip,admission.lookup,60_000)
    const code="code" in cmd ? cmd.code : session(s)?.code
    if (!code) throw denied()
    const cell=rooms.get(code)
    if (!cell || (cell.room.debug && !s.data.local)) throw missing()
    // A single-device game has no controller or public room to inspect.
    if (cell.room.singleDevice && "code" in cmd && !(cmd.type==="restore" && cmd.role==="host")) throw missing()
    if (cmd.type==="inspect") {
      const r=cell.room
      return {ok:true,code,settings:r.settings,teamCounts:teamCounts(r),active:r.phase!=="lobby"}
    }
    if (cmd.type==="replace") throttle("replace:"+ip+":"+code,20,60_000)
    if (cmd.type==="join") throttle("join:"+ip,admission.join,60_000)
    if(cmd.type==='answer'||cmd.type==='ok'||cmd.type==='ready')
      return new Promise<Reply>((resolve,reject)=>enqueue(cell,{s,cmd,now,resolve,reject}))
    return serial(cell,async()=>{
      if (cell.room.phase==="ended") throw missing()
      if(cmd.type==='sponsorClick'){
        requireSession(cell,s)
        sponsors.click(cell.room,cmd.phaseId,now)
        return {ok:true}
      }
      const r=draft(cell.room)
      advance(r,now,bank)
      const lang=r.settings.lang
      if (cmd.type==="join" || cmd.type==="replace" || cmd.type==="restore") {
        const active=session(s)
        if (active && (active.code!==code || cmd.type!=="restore")) throw denied()
        let id:string|null
        const token=cmd.type==="restore" ? cmd.token : secret()
        const hash=digest(token)
        if (cmd.type==="restore" && cmd.role==="host") {
          if (r.host!==hash || (active && active.id!==null)) throw denied()
          id=null
          r.hostGoneAt=null
        } else {
          const member=cmd.type==="join" ?
            addPlayer(r,cmd.name,await avatarPng(cmd.avatar),cmd.team,hash) :
            cmd.type==="replace" ? findByName(r,cmd.name) : r.players.find(p=>p.auth===hash)
          if (cmd.type==="replace" && (r.phase==="lobby" || !member))
            reject(lang,"Use the exact name you joined with.","Usa o nome com que entraste.")
          if (cmd.type==="replace" && process.env.BUZZ_RECOVERY==="token")
            reject(lang,"Use your original controller.","Usa o teu comando original.")
          if (!member || (active && active.id!==member.id)) throw denied()
          id=member.id
          member.auth=hash
          member.connected=true
          member.disconnectedAt=null
          refreshTeamTurns(r)
        }
        await commit(cell,r,()=>attach(cell,id,s))
        return {ok:true,token,code}
      }
      const active=requireSession(cell,s)
      if(cmd.type==='start'&&active.id===null&&r.phase==='lobby'&&!r.debug)r.rotation=await db.rotation(r.host)
      command(r,active.id,cmd,bank,now)
      if(cmd.type==='start'){
        r.hostOrigin=hostOrigin(s.request)
        r.spots=sponsors.schedule(r)
      }
      await commit(cell,r,cmd.type==="kick" ? ()=>detach(cell,cmd.id,true) : undefined)
      return {ok:true}
    })
  }

  io.on("connection",s=>{
    s.data.local=localAdmin(s.request)
    let pending=Promise.resolve()
    s.on('leaveQueue',()=>gate.cancel(s))
    s.on("cmd",(payload:unknown,ack:unknown)=>{
      const now=Date.now()
      if (typeof ack!=="function") return
      let cmd:Cmd
      try {
        if(gate.waiting(s))throw denied()
        throttle("socket:"+s.id,40,1000)
        cmd=input.parse(payload)
      } catch {
        ack({ok:false,error:"Check your input. / Verifica os dados."})
        return
      }
      pending=pending.then(async()=>{
        if (closing || !s.connected) return
        let result:Reply
        try {result=await handle(s,cmd,now)}
        catch (error) {
          if (!(error instanceof RuleError)) console.error("Could not save room command",cmd.type)
          result={ok:false,error:error instanceof RuleError ? error.message : "Server busy. / Servidor ocupado."}
        }
        if(cmd.type!=='create')gate.record(Date.now()-now)
        ack(result)
      })
    })
    s.on("disconnect",()=>{
      gate.cancel(s)
      void pending.then(()=>unplug(s)).catch(()=>console.warn("Could not save controller disconnect."))
    })
  })
  function abandoned(cell:Cell,now:number){
    if(cell.room.phase==='ended')return false
    if(cell.absentSince!==undefined)return now-cell.absentSince>=gate.settings.absent
    const r=cell.room
    return (r.phase==='lobby'||r.phase==='podium'||r.phase==='exhausted'||r.paused||
      (r.phase==='intro'&&cell.sockets.size===1))&&now-cell.lastUse>=gate.settings.idle
  }
  const cleanup=setInterval(()=>{
    const now=Date.now()
    for (const [key,value] of limits) if (value.until<=now) limits.delete(key)
    for (const cell of rooms.values()) {
      if (!abandoned(cell,now)) continue
      void serial(cell,async()=>{
        if (!closing&&abandoned(cell,Date.now())){
          const room=draft(cell.room)
          command(room,null,{type:'end',phaseId:room.phaseId},bank,Date.now())
          await commit(cell,room)
          gate.expired()
        }
      }).catch(()=>console.warn("Room cleanup deferred."))
    }
  },Math.min(15000,gate.settings.absent,gate.settings.idle)).unref()
  return {
    http,
    async close() {
      closing=true
      gate.close()
      clearInterval(cleanup)
      for (const cell of rooms.values()) clearTimeout(cell.wake)
      await io.close()
      await Promise.all([...rooms.values()].map(cell=>cell.tail))
      await db.close()
    }
  }
}
