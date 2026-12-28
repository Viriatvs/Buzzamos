import type {IncomingMessage} from 'node:http'
import {isIP} from 'node:net'

// Enabled only by the Hetzner overlay. The game has no published host port
// and its private Nginx overwrites X-Real-IP after verifying Cloudflare mTLS.
export function clientAddress(req:IncomingMessage){
  const peer=req.socket.remoteAddress??''
  const visitor=req.headers['x-real-ip']
  if(process.env.BUZZ_PRIVATE_NGINX==='1'&&process.env.BUZZ_CONTAINER==='1'&&
     req.headers['x-forwarded-proto']==='https'&&req.headers.host==='buzzamos.party'&&
     typeof visitor==='string'&&isIP(visitor))return visitor
  return peer
}
