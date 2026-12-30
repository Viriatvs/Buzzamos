import type {IncomingMessage} from 'node:http'

export const adminPages=['/admin','/sponsors','/host','/library','/import','/game_config','/rotation','/game-history','/bubbles']
export const oldHostPages=['/gabriel','/presenter']

export function localToolsEnabled(){
 return process.env.NODE_ENV!=='production'&&process.env.BUZZ_CONTAINER!=='1'&&
  !process.env.RENDER&&!process.env.RENDER_EXTERNAL_URL
}

// Check the direct connection even if a reverse proxy rewrites Host to localhost.
export function localAdmin(req:IncomingMessage){
 const {host,origin}=req.headers
 return localToolsEnabled()&&
  ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')&&
  /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host??'')&&
  !Object.keys(req.headers).some(key=>key==='forwarded'||key.startsWith('x-forwarded-')||key==='x-real-ip')&&
  (!origin||origin==='http://'+host||origin==='https://'+host)
}
