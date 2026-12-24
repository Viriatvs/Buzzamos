import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {adminPages,localAdmin,oldHostPages} from './server/localAdmin'

export default defineConfig(({mode})=>({
 plugins:[react(),{
  name:'local-admin',
  configureServer(server){
   // The Vite proxy connects to Express over loopback. Check the original client first.
   server.middlewares.use((req,res,next)=>{
    if(!localAdmin(req)){res.writeHead(404).end();return}
    const path=req.url?.split('?')[0].replace(/\/$/,'').toLowerCase()??''
    if(oldHostPages.includes(path)){res.writeHead(302,{Location:'/host'}).end();return}
    if(adminPages.includes(path))req.url='/admin.html'
    next()
   })
  }
 }],
 server:{host:'localhost',proxy:{
  '/api':'http://127.0.0.1:3000',
  '/Buzzamos-Creator.zip':'http://127.0.0.1:3000',
  '/socket.io':{target:'http://127.0.0.1:3000',ws:true}
 }},
 build:{target:'es2020',...mode==='admin'?{
  outDir:'dist-admin',assetsDir:'admin-assets',copyPublicDir:false,
  rollupOptions:{input:'admin.html'}
 }:{}}
}))
