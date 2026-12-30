import express from 'express'
import {createHash,timingSafeEqual,randomUUID} from 'node:crypto'
import {adminPages,localAdmin} from './localAdmin'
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
  return ['POST','PATCH','DELETE'].includes(req.method)&&path==='/api/voices'||
    ['PUT','DELETE'].includes(req.method)&&/^\/api\/gabriel\/[^/]+$/.test(path)
}

export function adminAccess(web:express.Express){
  const password=process.env.BUZZ_ADMIN_PASSWORD
  const credential=(name:string,secret:string)=>hash('Basic '+Buffer.from(name+':'+secret).toString('base64'))
  const expected=password&&password.trim().length>=16?credential('admin',password):null
  const accounts:{name:string;role:Role;digest:Buffer}[]=[]
  if(expected)accounts.push({name:'admin',role:'admin',digest:expected})
  const contributors=process.env.BUZZ_CONTRIBUTORS?.trim()
  if(contributors){
    // Validate the entire list before enabling any account. Never log the input.
    const pending:typeof accounts=[]
    const names=new Set(['admin'])
    let problem='expected a JSON array'
    try{
      const users=JSON.parse(contributors)
      if(!Array.isArray(users))throw Error()
      problem='BUZZ_ADMIN_PASSWORD must have at least 16 characters'
      if(!expected)throw Error()
      for(const [index,entry] of users.entries()){
        const label='entry '+(index+1)
        const {name,role,password:secret}=entry??{}
        problem=label+' needs a valid, unique name other than admin'
        if(typeof name!=='string'||!/^\w[\w.-]{0,63}$/.test(name)||names.has(name))throw Error()
        names.add(name)
        problem=label+' role must be questions or voices'
        if(role!=='questions'&&role!=='voices')throw Error()
        problem=label+' password must have at least 16 characters'
        if(typeof secret!=='string'||secret.trim().length<16)throw Error()
        pending.push({name,role,digest:credential(name,secret)})
      }
      accounts.push(...pending)
    }catch{console.warn('Contributor logins disabled. Check BUZZ_CONTRIBUTORS — '+problem+'.')}
  }
  const url=process.env.PUBLIC_URL?new URL(process.env.PUBLIC_URL):null
  const attempts=new Map<string,{until:number;failures:number}>()
  // The HTTPS proxy must overwrite forwarded headers and exclusively own
  // access to the private HTTP port. Never infer the public host from input.
  function online(req:express.Request){
    return expected&&url?.protocol==='https:'&&req.headers.host===url.host&&req.get('x-forwarded-proto')==='https'
  }
  const sessions=new Map<string,{user:typeof accounts[number];expires:number}>()
  const cookie='buzzAdmin'
  const token=(req:express.Request)=>req.headers.cookie?.match(/(?:^|; *)buzzAdmin=([^;]+)/)?.[1]??''
  const login='/api/admin/login'
  const logout='/api/admin/logout'
  const guard:express.RequestHandler=(req,res,next)=>{
    const local=localAdmin(req)
    res.set({'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
    if(local&&!password&&!contributors&&!req.originalUrl.toLowerCase().startsWith('/admin/capacity')){next();return}
    if(!local&&!online(req)){res.sendStatus(req.originalUrl.toLowerCase().startsWith('/api/')?403:404);return}
    if(!local&&(req.headers.origin||!['GET','HEAD'].includes(req.method))&&req.headers.origin!==url?.origin){
      res.sendStatus(403);return
    }
    if(!expected){res.status(503).send('Set BUZZ_ADMIN_PASSWORD (at least 16 characters) and restart the server.');return}
    const signingIn=req.path===login&&req.method==='POST'
    const id=token(req)
    const options={httpOnly:true,secure:!local,sameSite:'lax' as const,path:'/'}
    if(signingIn||req.path===logout){
      if(!req.headers.origin){res.sendStatus(403);return}
      if(req.path===logout){
        sessions.delete(id)
        res.clearCookie(cookie,options).redirect(303,'/')
        return
      }
    }
    const now=Date.now(),ip=clientAddress(req)
    const session=sessions.get(id)
    if(session&&session.expires<=now)sessions.delete(id)
    const old=attempts.get(ip)
    if(old&&old.until>now&&old.failures>=10){res.set('Retry-After','60').sendStatus(429);return}
    const page=req.originalUrl.split('?')[0].replace(/\/$/,'').toLowerCase()
    const destination=signingIn?req.body?.next:page
    const nextPage=[...adminPages,'/admin/capacity'].includes(destination)?destination:'/admin'
    const basic=req.get('Sec-Fetch-Site')?undefined:req.headers.authorization
    const digest=signingIn?credential(String(req.body?.name??''),String(req.body?.password??'')):hash(basic||'')
    const user=signingIn||basic?accounts.find(a=>timingSafeEqual(digest,a.digest)):sessions.get(id)?.user
    if(!user){
      if(signingIn||basic){
        for(const [key,item] of attempts)if(item.until<=now)attempts.delete(key)
        const record=attempts.get(ip)??{until:now+60000,failures:0}
        record.failures++
        attempts.set(ip,record)
      }
      if(signingIn||req.method==='GET'&&req.accepts(['json','html'])==='html'){
        const pt=req.acceptsLanguages('en','pt')==='pt'
        res.status(401).type('html').send(`<!doctype html><html lang="${pt?'pt':'en'}"><meta charset="utf-8">
          <meta name="viewport" content="width=device-width,initial-scale=1"><title>Buzzamos Admin</title>
          <style>body{background:#160e36;color:white;font:18px system-ui}form{display:grid;gap:1em;max-width:320px;margin:12vh auto;padding:2em;background:#251650;border-radius:20px}input,button{box-sizing:border-box;width:100%;padding:.7em;border:0;border-radius:8px;font:inherit}button{background:#ffcf44;font-weight:bold;cursor:pointer}</style>
          <form method="post" action="${login}"><h2>Buzzamos Admin</h2>
          ${signingIn?'<div role="alert">'+(pt?'Dados incorretos.':'Incorrect username or password.')+'</div>':''}
          <input type="hidden" name="next" value="${nextPage}">
          <label>${pt?'Utilizador':'Username'}<input name="name" autocomplete="username" required autofocus></label>
          <label>${pt?'Palavra-passe':'Password'}<input name="password" type="password" autocomplete="current-password" required></label>
          <button>${pt?'Entrar':'Sign in'}</button></form></html>`)
      }else res.sendStatus(401)
      return
    }
    if(signingIn){
      for(const [key,value] of sessions)if(value.expires<=now)sessions.delete(key)
      sessions.delete(id)
      const key=randomUUID(),maxAge=12*60*60*1000
      sessions.set(key,{user,expires:now+maxAge})
      res.cookie(cookie,key,{...options,maxAge}).redirect(303,nextPage)
      return
    }
    if(!allowed(req,user.role)){res.sendStatus(403);return}
    res.locals.user={name:user.name,role:user.role}
    next()
  }
  web.post(login,express.urlencoded({extended:false,limit:'8kb'}),guard,(_req,res)=>res.redirect(303,'/admin'))
  web.post(logout,guard,(_req,res)=>res.redirect(303,'/'))
  return guard
}
