import express from 'express'
import {createHash,timingSafeEqual} from 'node:crypto'
import {localAdmin} from './localAdmin'
import {clientAddress} from './clientAddress'
const hash=(value:string)=>createHash('sha256').update(value).digest()
export function adminAccess(){
  const password=process.env.BUZZ_ADMIN_PASSWORD
  const expected=password&&password.trim().length>=16?hash('Basic '+Buffer.from('admin:'+password).toString('base64')):null
  const url=process.env.PUBLIC_URL?new URL(process.env.PUBLIC_URL):null
  const attempts=new Map<string,{until:number;failures:number}>()
  // The HTTPS proxy must overwrite forwarded headers and exclusively own
  // access to the private HTTP port. Never infer the public host from input.
  function online(req:express.Request){
    return expected&&url?.protocol==='https:'&&req.headers.host===url.host&&req.get('x-forwarded-proto')==='https'
  }
  const guard:express.RequestHandler=(req,res,next)=>{
    const local=localAdmin(req)
    res.set({'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
    if(local&&!password&&!req.originalUrl.toLowerCase().startsWith('/admin/capacity')){next();return}
    if(!local&&!online(req)){res.sendStatus(req.originalUrl.toLowerCase().startsWith('/api/')?403:404);return}
    if(!local&&(req.headers.origin||!['GET','HEAD'].includes(req.method))&&req.headers.origin!==url?.origin){
      res.sendStatus(403);return
    }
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
      res.set('WWW-Authenticate','Basic realm="Buzzamos admin", charset="UTF-8"').sendStatus(401)
      return
    }
    next()
  }
  return guard
}
