import express from 'express'
import {resolve} from 'node:path'
import {localAdmin} from './localAdmin'
import type {Capacity} from './capacity'

const path='/admin/capacity'
export function mountMonitor(web:express.Express,gate:Capacity,counts:()=>{players:number;hosts:number}){
  const url=process.env.PUBLIC_URL?new URL(process.env.PUBLIC_URL):null
  web.use(path,(_req,res,next)=>{
    res.set({'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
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
