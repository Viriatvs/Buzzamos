import {clientAddress,hostOrigin} from './clientAddress'
import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {io,type Socket} from 'socket.io-client'
import {capacity,capacitySettings} from './capacity'
import {makeApp} from './app'

const password=randomUUID()
const auth='Basic '+Buffer.from('admin:'+password).toString('base64')
async function fixture(t:import('node:test').TestContext,env:Record<string,string>){
  const original=process.env
  process.env={...original,BUZZ_ADMIN_PASSWORD:password,BUZZ_MAX_ROOMS:'1',...env}
  t.after(()=>{process.env=original})
  const app=await makeApp(0,':memory:')
  app.http.listen(0,'127.0.0.1')
  await once(app.http,'listening')
  const address=app.http.address()
  assert.ok(address&&typeof address==='object')
  const url='http://127.0.0.1:'+address.port
  const sockets:Socket[]=[]
  t.after(async()=>{for(const socket of sockets)socket.disconnect();await app.close()})
  return {url,connect(){
    const socket=io(url,{forceNew:true,reconnection:false,transports:['websocket']})
    sockets.push(socket)
    return socket
  }}
}
test('production exposes the password protected admin tools through the HTTPS proxy',async t=>{
  const {url}=await fixture(t,{NODE_ENV:'production',PUBLIC_URL:'https://127.0.0.1'})
  // Use the fixture port as part of the public host in a second server.
  const second=await makeTestProxy(t)
  const headers={'X-Forwarded-Proto':'https',Authorization:auth}
  assert.equal((await fetch(url+'/admin/capacity/status',{headers})).status,404)
  const get=(path:string,extra:Record<string,string>={})=>fetch(second+path,{headers:{...headers,...extra},redirect:'manual'})
  for(const path of ['/admin','/library','/game_config','/host','/rotation','/import','/Buzzamos-Creator.zip','/admin-assets/example.js','/api/library','/api/library/import','/api/rotation','/api/game_config']){
    assert.equal((await get(path,{Authorization:''})).status,401,path)
  }
  assert.equal((await get('/admin',{Authorization:'Basic invalid'})).status,401)
  for(const path of ['/admin/capacity/','/admin/capacity/status','/admin/capacity/monitor.js']){
    assert.equal((await get(path,{Authorization:''})).status,401)
    assert.equal((await get(path,{Authorization:'Basic invalid'})).status,401)
    assert.equal((await get(path,{'X-Forwarded-Proto':'http'})).status,404)
    assert.equal((await get(path)).status,200)
  }
  for(const [path,key] of [['library','Library'],['library/import','Library'],['rotation','Rotation'],['game_config','Game-Config']]){
    assert.equal((await get('/api/'+path,{['X-'+key]:'1'})).status,200,path)
  }
  assert.equal((await get('/api/voices',{Authorization:''})).headers.get('X-Project-Writable'),'0')
  assert.equal((await get('/api/voices',{'X-Host':'1'})).headers.get('X-Project-Writable'),'1')
  const save=(Origin:string,Authorization=auth)=>fetch(second+'/api/host',{method:'PUT',
    headers:{...headers,Authorization,Origin,'X-Host':'1','Content-Type':'application/json'},
    body:JSON.stringify({profiles:[],presenter:'Nad',voices:{en:'','pt-PT':''}})})
  const origin=second.replace('http:','https:')
  assert.equal((await save(origin,'')).status,401)
  assert.equal((await save('https://other.invalid')).status,403)
  assert.equal((await save(origin)).status,204)
  assert.equal((await (await get('/api/voices',{Authorization:''})).json()).host.presenter,'Nad')
  const put=(origin:string,rooms:number)=>fetch(second+'/admin/capacity/limit',{method:'PUT',headers:{...headers,Origin:origin,'Content-Type':'application/json','X-Buzz-Capacity':'1'},body:JSON.stringify({rooms})})
  assert.equal((await put('https://other.invalid',10)).status,403)
  assert.equal((await put(second.replace('http:','https:'),0)).status,400)
  assert.equal((await put(second.replace('http:','https:'),5)).status,204)
  assert.equal((await (await get('/admin/capacity/status')).json()).settings.rooms,5)
})
async function makeTestProxy(t:import('node:test').TestContext){
  const {createServer}=await import('node:http')
  const proxy=createServer()
  proxy.listen(0,'127.0.0.1')
  await once(proxy,'listening')
  const address=proxy.address()
  assert.ok(address&&typeof address==='object')
  const url='http://127.0.0.1:'+address.port
  process.env.PUBLIC_URL=url.replace('http:','https:')
  const app=await makeApp(0,':memory:')
  proxy.on('request',(req,res)=>app.http.emit('request',req,res))
  t.after(async()=>{proxy.close();await app.close()})
  return url
}
test('invalid optional contributor settings keep the game online without granting partial access',async t=>{
  const users=[{name:'writer',role:'questions',password},{name:'actor',role:'voices',password:'short'}]
  for(const config of ['[bad JSON',JSON.stringify(users)]){
    await t.test(config.startsWith('[bad')?'invalid JSON':'invalid second account',async t=>{
      const {url}=await fixture(t,{BUZZ_CONTRIBUTORS:config})
      assert.equal((await fetch(url+'/health')).status,200)
      const session=(Authorization:string)=>fetch(url+'/api/admin/session',{headers:{Authorization}})
      assert.equal((await session('')).status,401)
      assert.equal((await session('Basic '+Buffer.from('writer:'+password).toString('base64'))).status,401)
      assert.equal((await session(auth)).status,200)
    })
  }
})
test('contributors cannot enable administration without a valid admin password',async t=>{
  const {url}=await fixture(t,{BUZZ_ADMIN_PASSWORD:'',BUZZ_CONTRIBUTORS:JSON.stringify([{name:'writer',role:'questions',password}])})
  assert.equal((await fetch(url+'/health')).status,200)
  assert.equal((await fetch(url+'/api/admin/session')).status,503)
})
test('contributors can edit only their own content and cannot change admin settings',async t=>{
  const users=['writer','writer2','actor','actor2'].map(name=>({name,password,role:name.startsWith('w')?'questions':'voices'}))
  const {url}=await fixture(t,{BUZZ_CONTRIBUTORS:JSON.stringify(users)})
  function call(name:string,path:string,method='GET',body?:object){
    const Authorization='Basic '+Buffer.from(name+':'+password).toString('base64')
    return fetch(url+path,{method,headers:{Authorization,Origin:url,'X-Library':'1','X-Host':'1','X-Gabriel':'1',
      'Content-Type':Buffer.isBuffer(body)?'audio/wav':'application/json'},
      body:Buffer.isBuffer(body)?new Uint8Array(body):JSON.stringify(body)})
  }
  for(const name of ['writer','actor']){
    assert.equal((await call(name,'/api/admin/session')).status,200)
    for(const path of ['/admin/capacity/status','/api/library/import','/api/game-history','/import',name==='writer'?'/host':'/library'])
      assert.equal((await call(name,path)).status,403,path)
    assert.equal((await call(name,'/api/host','PUT',{})).status,403)
  }
  const question={kind:'text',title:'Who owns this question?',category:'general',difficulty:'easy',answers:['A','B','C','D'],correct:1,detail:''}
  const library='/api/library'
  assert.equal((await call('actor',library,'POST',question)).status,403)
  const created=await call('writer',library,'POST',question)
  assert.equal(created.status,201)
  const path=library+'/'+(await created.json()).id
  assert.deepEqual(await (await call('writer2',library)).json(),[])
  assert.equal((await call('writer2',path,'PUT',question)).status,403)
  assert.equal((await call('writer',path,'DELETE')).status,403)
  assert.equal((await call('writer',path+'/categories','PUT',{})).status,403)
  for(const name of ['writer','admin','writer'])assert.equal((await call(name,path,'PUT',{...question,title:name+' question?'})).status,200)

  const pack={lang:'en',name:'Test voice'}
  const register=(user:string)=>call(user,'/api/voices','POST',pack)
  assert.equal((await register('writer')).status,403)
  assert.equal((await register('actor')).status,201)
  assert.equal((await register('actor2')).status,409)
  const clip='/api/gabriel/en.welcome.1-2-3-4.'+Buffer.from(pack.name).toString('hex')+'.wav'
  const wav=Buffer.from('524946462600000057415645666d74201000000001000100c05d000080bb00000200100064617461020000000000','hex')
  assert.equal((await call('actor',clip,'PUT',wav)).status,204)
  for(const name of ['writer','actor2']){
    assert.equal((await call(name,clip,'PUT',wav)).status,403)
    assert.equal((await call(name,clip,'DELETE')).status,403)
  }
  assert.equal((await call('actor','/api/gabriel/en.welcome.1-2-3-4.wav','PUT',wav)).status,403)
  const other=await (await call('actor2','/api/voices')).json()
  assert.deepEqual(other.registered,[])
  assert.deepEqual(other.clips,[])
  assert.deepEqual((await (await call('admin','/api/voices')).json()).registered,[{...pack,owner:'actor'}])
  assert.equal((await (await fetch(url+'/api/voices')).json()).registered,undefined)
  const voices={en:pack.name,'pt-PT':''}
  assert.equal((await call('admin','/api/host','PUT',{profiles:[{name:'Test',avatar:'ines',voices}],presenter:'Test',voices})).status,204)
  const rename={...pack,newName:'Renamed'}
  assert.equal((await call('writer','/api/voices','PATCH',rename)).status,403)
  assert.equal((await call('actor2','/api/voices','PATCH',{...pack,newName:'Gabriel'})).status,400)
  assert.equal((await call('actor2','/api/voices','PATCH',rename)).status,403)
  assert.equal((await call('actor2','/api/voices','DELETE',pack)).status,403)
  const second={...pack,name:'Second'}
  assert.equal((await call('actor','/api/voices','POST',second)).status,201)
  assert.equal((await call('actor','/api/voices','PATCH',rename)).status,204)
  const moved='/api/gabriel/en.welcome.1-2-3-4.'+Buffer.from(rename.newName).toString('hex')+'.wav'
  assert.equal((await call('actor',clip)).status,404)
  assert.deepEqual(Buffer.from(await (await call('actor',moved)).arrayBuffer()),wav)
  const adminCatalog=async()=>await (await call('admin','/api/voices')).json()
  const catalog=async()=>await (await call('actor','/api/voices')).json()
  assert.equal((await adminCatalog()).host.profiles[0].voices.en,rename.newName)
  assert.equal((await adminCatalog()).host.voices.en,rename.newName)
  assert.equal((await call('actor','/api/voices','DELETE',{...pack,name:rename.newName})).status,204)
  assert.deepEqual((await catalog()).registered,[second])
  assert.equal((await call('admin','/api/voices','PATCH',{...second,newName:'Other'})).status,204)
  assert.deepEqual((await catalog()).registered,[{...second,name:'Other'}])
  assert.equal((await call('admin','/api/voices','DELETE',{...second,name:'Other'})).status,204)
  assert.equal((await call('actor',moved)).status,404)
  assert.equal((await adminCatalog()).host.profiles[0].voices.en,'')
  assert.deepEqual((await catalog()).registered,[])
})
test('admin logout revokes the browser session',async t=>{
  const {url}=await fixture(t,{})
  const page=await fetch(url+'/admin',{headers:{Accept:'text/html'}})
  assert.match(await page.text(),/Sign in/)
  const login=await fetch(url+'/api/admin/login',{method:'POST',redirect:'manual',headers:{Origin:url},
    body:new URLSearchParams({name:'admin',password,next:'/host'})})
  assert.equal(login.headers.get('location'),'/host')
  const Cookie=login.headers.get('set-cookie')!.split(';')[0]
  const session=()=>fetch(url+'/api/admin/session',{headers:{Cookie}})
  assert.equal((await session()).status,200)
  const logout=await fetch(url+'/api/admin/logout',{method:'POST',redirect:'manual',headers:{Cookie,Origin:url}})
  assert.equal(logout.status,303)
  assert.equal((await session()).status,401)
})
test('missing credentials disable remote access',async t=>{
  const {url}=await fixture(t,{NODE_ENV:'production',BUZZ_ADMIN_PASSWORD:''})
  assert.equal((await fetch(url+'/admin/capacity/status',{headers:{'X-Forwarded-Proto':'https'}})).status,404)
})
test('overload gates new rooms until three healthy samples',()=>{
  const gate=capacity(()=>0,{...capacitySettings(),rooms:2,memory:500,cpu:90,lag:100,response:500})
  try{
    const healthy={memory:100,cpu:1,lag:20,response:15}
    for(const high of [{cpu:95},{lag:140},{response:600},{memory:501}]){
      for(let i=0;i<3;i++)gate.sample({...healthy,...high})
      assert.equal(gate.status().available,0)
      gate.sample(healthy);gate.sample(healthy)
      assert.equal(gate.status().state,'Paused')
      gate.sample(healthy)
      assert.equal(gate.status().available,2)
    }
  }finally{gate.close()}
})
test('restore keeps the room, abandoned hosts and idle lobbies release slots',async t=>{
  const {connect}=await fixture(t,{BUZZ_ABSENT_SECONDS:'1',BUZZ_IDLE_SECONDS:'3'})
  const create={type:'create',lang:'en'}
  const a=connect(),b=connect(),c=connect()
  const {code,token}=await a.timeout(4000).emitWithAck('cmd',create)
  const waiting=new Promise<number>(resolve=>b.once('queue',resolve))
  const next=b.timeout(8000).emitWithAck('cmd',create)
  assert.equal(await waiting,1)
  a.disconnect()
  const restored=connect()
  assert.ok((await restored.timeout(4000).emitWithAck('cmd',{type:'restore',role:'host',code,token})).ok)
  await sleep(1200)
  assert.ok((await restored.timeout(4000).emitWithAck('cmd',{type:'inspect',code})).ok)
  restored.disconnect()
  const promoted=await next
  assert.ok(promoted.ok)
  assert.notEqual(promoted.code,code)
  const queued=new Promise<number>(resolve=>c.once('queue',resolve))
  const afterIdle=c.timeout(7000).emitWithAck('cmd',create)
  assert.equal(await queued,1)
  assert.ok((await afterIdle).ok)
})

test('player addresses require explicit private proxy mode and a valid forwarded IP',t=>{
  const original=process.env
  t.after(()=>{process.env=original})
  process.env={...original,BUZZ_CONTAINER:'1',BUZZ_PRIVATE_NGINX:'0'}
  const req={socket:{remoteAddress:'172.20.0.2'},headers:{
    host:'buzzamos.party','x-forwarded-proto':'https','x-real-ip':'203.0.113.8'
  }} as unknown as import('node:http').IncomingMessage
  assert.equal(clientAddress(req),'172.20.0.2')
  req.headers['x-host-country']='PT'
  assert.equal(hostOrigin(req),null)
  process.env.BUZZ_PRIVATE_NGINX='1'
  assert.equal(hostOrigin(req),'PT')
  req.headers['x-host-country']='XX'
  assert.equal(hostOrigin(req),null)
  assert.equal(clientAddress(req),'203.0.113.8')
  req.headers['x-real-ip']='2001:db8::8'
  assert.equal(clientAddress(req),'2001:db8::8')
  req.headers['x-real-ip']='203.0.113.8, 203.0.113.9'
  assert.equal(clientAddress(req),'172.20.0.2')
})
