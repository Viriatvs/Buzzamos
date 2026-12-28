import express from 'express'
import {createHash,timingSafeEqual} from 'node:crypto'
import {resolve} from 'node:path'
import {localAdmin} from './localAdmin'
import {clientAddress} from './clientAddress'
import type {Capacity} from './capacity'

const path='/admin/capacity'
const hash=(value:string)=>createHash('sha256').update(value).digest()
export function mountMonitor(web:express.Express,gate:Capacity,counts:()=>{players:number;hosts:number}){
  const password=process.env.BUZZ_ADMIN_PASSWORD
  const expected=password&&password.trim().length>=16?hash('Basic '+Buffer.from('admin:'+password).toString('base64')):null
  const url=process.env.PUBLIC_URL?new URL(process.env.PUBLIC_URL):null
  const attempts=new Map<string,{until:number;failures:number}>()
  // The HTTPS proxy must overwrite forwarded headers and exclusively own
  // access to the private HTTP port. Never infer the public host from input.
  function online(req:express.Request){
    return expected&&url?.protocol==='https:'&&req.headers.host===url.host&&req.get('x-forwarded-proto')==='https'
  }
  web.get('/admin',(req,res,next)=>{
    if(!localAdmin(req)&&online(req)){res.redirect(path+'/');return}
    next()
  })
  web.use(path,(req,res,next)=>{
    res.set({'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
    if(!localAdmin(req)&&!online(req)){res.sendStatus(404);return}
    if(!expected){res.status(503).send('Set BUZZ_ADMIN_PASSWORD (at least 16 characters) and restart the server.');return}
    const now=Date.now(),ip=clientAddress(req)
    const old=attempts.get(ip)
    if(old&&old.until>now&&old.failures>=10){res.set('Retry-After','60').sendStatus(429);return}
    if(!timingSafeEqual(hash(req.headers.authorization||''),expected)){
      if(req.headers.authorization){
        for(const [key,item] of attempts)if(item.until<=now)attempts.delete(key)
        const record=attempts.get(ip)??{until:now+60000,failures:0}
        record.failures++
        attempts.set(ip,record)
      }
      res.set('WWW-Authenticate','Basic realm="Buzzamos capacity", charset="UTF-8"').sendStatus(401)
      return
    }
    next()
  })
  web.get(path,(_req,res)=>res.sendFile(resolve('server/monitor.html')))
  web.get(path+'/monitor.js',(_req,res)=>res.sendFile(resolve('server/monitor-client.js')))
  web.get(path+'/status',(_req,res)=>res.json({...gate.status(),...counts()}))
  web.put(path+'/limit',express.json({limit:'1kb'}),(req,res)=>{
    const origin=localAdmin(req)?'http://'+req.headers.host:url?.origin
    if(req.get('Origin')!==origin||req.get('X-Buzz-Capacity')!=='1'){res.sendStatus(403);return}
    const limit=req.body?.rooms
    if(!Number.isInteger(limit)||limit<1||limit>10000){res.sendStatus(400);return}
    gate.settings.rooms=limit
    gate.pump()
    res.sendStatus(204)
  })
}
