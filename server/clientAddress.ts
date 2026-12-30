import type {IncomingMessage} from 'node:http'
import {isIP} from 'node:net'

// Enabled only by the Hetzner overlay. The game has no published host port
// and its private Nginx overwrites X-Real-IP after verifying Cloudflare mTLS.
function verifiedVisitor(req:IncomingMessage){
  const visitor=req.headers['x-real-ip']
  if(process.env.BUZZ_PRIVATE_NGINX==='1'&&process.env.BUZZ_CONTAINER==='1'&&
     req.headers['x-forwarded-proto']==='https'&&req.headers.host==='buzzamos.party'&&
     typeof visitor==='string'&&isIP(visitor))return visitor
}

export function clientAddress(req:IncomingMessage){
  return verifiedVisitor(req)??req.socket.remoteAddress??''
}

export function hostOrigin(req:IncomingMessage){
  if(verifiedVisitor(req)){
    const country=req.headers['x-host-country']
    return typeof country==='string'&&/^[A-Z]{2}$/.test(country)&&country!=='XX'?country:null
  }
  if(process.env.BUZZ_CONTAINER==='1'||req.headers.forwarded||req.headers['x-forwarded-for']||req.headers['x-real-ip'])return null
  const peer=clientAddress(req).replace(/^::ffff:/,'')
  if(peer==='::1'||peer.startsWith('127.'))return 'local'
  if(/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(peer)||/^(f[cd]..|fe[89ab].):/i.test(peer))return 'lan'
  return null
}
