import {monitorEventLoopDelay} from 'node:perf_hooks'
import {totalmem} from 'node:os'
import type {Socket} from 'socket.io'
import {RuleError} from './config'

function setting(name:string,fallback:number,min:number,max:number){
  const n=Number(process.env[name]||fallback)
  if(!Number.isInteger(n)||n<min||n>max)throw Error('Invalid '+name)
  return n
}
export function capacitySettings(){
  // Some Linux cgroups report an unlimited sentinel instead of zero.
  const memory=Math.min(process.constrainedMemory()||Infinity,totalmem())
  return {
    rooms:setting('BUZZ_MAX_ROOMS',100,1,10000),
    cpu:setting('BUZZ_CPU_PERCENT',90,1,100),
    memory:setting('BUZZ_MEMORY_MB',Math.min(1000000,Math.max(1,Math.floor(memory/1048576*.85))),1,1000000),
    lag:setting('BUZZ_LOOP_MS',200,1,60000),
    response:setting('BUZZ_RESPONSE_MS',1000,1,60000),
    absent:setting('BUZZ_ABSENT_SECONDS',600,1,86400)*1000,
    idle:setting('BUZZ_IDLE_SECONDS',1800,1,86400)*1000
  }
}
type Sample={cpu:number;memory:number;lag:number;response:number}
type Entry={socket:Socket;position:number;finish:(ok:boolean)=>void}
export function capacity(count:()=>number,settings=capacitySettings()){
  const queue=new Map<Socket,Entry>()
  let reserved=0,stopped=false,pressure='',bad=0,good=0,expired=0
  const history:(Sample & {time:number;rooms:number;waiting:number})[]=[]
  const delay=monitorEventLoopDelay({resolution:20})
  delay.enable()
  let previous=performance.now(),usage=process.cpuUsage()
  const responses:number[]=[]
  function free(){return pressure?0:Math.max(0,settings.rooms-count()-reserved)}
  function pump(){
    if(stopped)return
    let pos=0
    for(const entry of queue.values()){
      if(!entry.socket.connected||free()){
        queue.delete(entry.socket)
        if(entry.socket.connected)reserved++
        entry.finish(entry.socket.connected)
      }else if(entry.position!==++pos){
        entry.position=pos
        entry.socket.emit('queue',pos)
      }
    }
  }
  function cancel(socket:Socket){
    const entry=queue.get(socket)
    if(!entry)return
    queue.delete(socket)
    entry.finish(false)
    pump()
  }
  async function acquire(socket:Socket){
    if(stopped||!socket.connected)return false
    if(!queue.size&&free()){reserved++;return true}
    if(queue.size>=1000)throw new RuleError('Queue full. Try later. / Fila cheia. Tenta mais tarde.')
    return new Promise<boolean>(finish=>{
      const position=queue.size+1
      queue.set(socket,{position,socket,finish})
      socket.emit('queue',position)
    })
  }
  function sample(metrics:Sample){
    const reason=metrics.memory>=settings.memory?'Memory':metrics.cpu>=settings.cpu?'CPU':
      metrics.lag>=settings.lag?'Event loop':metrics.response>=settings.response?'Response time':''
    if(reason){
      good=0
      if(++bad>=3||reason==='Memory')pressure=reason
    }else{
      bad=0
      if(++good>=3)pressure=''
    }
    history.push({...metrics,time:Date.now(),rooms:count(),waiting:queue.size})
    if(history.length>300)history.shift()
    pump()
  }
  const timer=setInterval(()=>{
    const now=performance.now(),current=process.cpuUsage()
    const cpu=Math.round((current.user-usage.user+current.system-usage.system)/(now-previous)/10)
    previous=now;usage=current
    responses.sort((a,b)=>a-b)
    const response=responses[Math.ceil(responses.length*.95)-1]??0
    responses.length=0
    sample({cpu,response,memory:Math.ceil(process.memoryUsage.rss()/1048576),lag:Math.round(delay.percentile(99)/1e6)})
    delay.reset()
  },2000).unref()
  return {
    settings,acquire,cancel,pump,sample,
    waiting:(socket:Socket)=>queue.has(socket),
    release(){reserved--;pump()},
    expired(){expired++},
    record(ms:number){if(responses.length<10000)responses.push(ms)},
    status(){
      const ratio=count()/settings.rooms
      const state=pressure?'Paused':ratio>=1?'Full':ratio>=.95?'Near capacity':ratio>=.8?'Busy':'Healthy'
      return {state,pressure,expired,rooms:count(),available:free(),waiting:queue.size,settings,history}
    },
    close(){
      stopped=true
      clearInterval(timer);delay.disable()
      for(const entry of queue.values())entry.finish(false)
      queue.clear()
    }
  }
}
export type Capacity=ReturnType<typeof capacity>
