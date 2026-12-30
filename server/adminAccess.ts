import express from 'express'
import {createHash,timingSafeEqual} from 'node:crypto'
import {localAdmin} from './localAdmin'
import {clientAddress} from './clientAddress'
const hash=(value:string)=>createHash('sha256').update(value).digest()
type Role='admin'|'questions'|'voices'
function allowed(req:express.Request,role:Role){
  if(role==='admin')return true
  const path=req.originalUrl.split('?')[0].replace(/\/$/,'').toLowerCase()
  const read=req.method==='GET'||req.method==='HEAD'
  if(read&&(path==='/admin'||path==='/api/admin/session'||path.startsWith('/admin-assets/')))return true
  if(role==='questions'){
    if(read)return ['/library','/api/library','/api/library/categories'].includes(path)
    return req.method==='POST'&&path==='/api/library'||
      req.method==='PUT'&&/^\/api\/library\/user-[\da-f-]+$/.test(path)
  }
  if(read)return path==='/host'||path==='/api/voices'
  return req.method==='POST'&&path==='/api/voices'||
    ['PUT','DELETE'].includes(req.method)&&/^\/api\/gabriel\/[^/]+$/.test(path)
}

export function adminAccess(){
  const password=process.env.BUZZ_ADMIN_PASSWORD
  const credential=(name:string,secret:string)=>hash('Basic '+Buffer.from(name+':'+secret).toString('base64'))
  const expected=password&&password.trim().length>=16?credential('admin',password):null
  const accounts:{name:string;role:Role;digest:Buffer}[]=[]
  if(expected)accounts.push({name:'admin',role:'admin',digest:expected})
  if(process.env.BUZZ_CONTRIBUTORS){
    try{
      const users=JSON.parse(process.env.BUZZ_CONTRIBUTORS)
      if(!expected||!Array.isArray(users))throw Error()
      for(const {name,role,password:secret} of users){
        if(typeof name!=='string'||!/^\w[\w.-]{0,63}$/.test(name)||accounts.some(a=>a.name===name)||
          !['questions','voices'].includes(role)||typeof secret!=='string'||secret.trim().length<16)throw Error()
        accounts.push({name,role,digest:credential(name,secret)})
      }
    }catch{throw Error('Check BUZZ_CONTRIBUTORS and BUZZ_ADMIN_PASSWORD. See README for the required format.')}
  }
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
    const digest=hash(req.headers.authorization||'')
    const user=accounts.find(a=>timingSafeEqual(digest,a.digest))
    if(!user){
      if(req.headers.authorization){
        for(const [key,item] of attempts)if(item.until<=now)attempts.delete(key)
        const record=attempts.get(ip)??{until:now+60000,failures:0}
        record.failures++
        attempts.set(ip,record)
      }
      res.set('WWW-Authenticate','Basic realm="Buzzamos admin", charset="UTF-8"').sendStatus(401)
      return
    }
    if(!allowed(req,user.role)){res.sendStatus(403);return}
    res.locals.user={name:user.name,role:user.role}
    next()
  }
  return guard
}
