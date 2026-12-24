import {expect,test} from '@playwright/test'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {makeApp} from '../server/app'

async function start(db:string){
 const app=await makeApp(0,db)
 app.http.listen(0,'127.0.0.1')
 await once(app.http,'listening')
 const address=app.http.address()
 if(!address||typeof address==='string')throw Error('Missing local address')
 return {origin:'http://127.0.0.1:'+address.port,close:app.close}
}

test('Admin links to each local tool and keeps old Host bookmarks working',async({page},info)=>{
 await page.goto('/')
 await page.getByRole('link',{name:'Admin'}).click()
 await expect(page.getByRole('heading',{name:'Admin'})).toBeVisible()
 await page.screenshot({path:info.outputPath('admin.png')})
 for(const [name,title] of [['Host','Host'],['Library','Question library'],['Import','Import']]){
  await page.getByRole('link',{name,exact:true}).click()
  await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible()
  if(name==='Host')await expect(page.locator('.studioPortrait')).toHaveCSS('width','104px')
  await page.getByRole('link',{name:'Admin'}).click()
 }
 await page.setViewportSize({width:360,height:740})
 await page.getByRole('button',{name:'PT'}).click()
 await expect(page.getByRole('link',{name:'Apresentador'})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
 await page.screenshot({path:info.outputPath('admin-pt.png')})
 for(const path of ['/Gabriel/','/presenter']){
  await page.goto(path)
  await expect(page).toHaveURL(/\/host$/)
  await expect(page.getByRole('heading',{name:'Apresentador',exact:true})).toBeVisible()
 }
})

test('Host settings travel with the project while production only serves gameplay',async({page,browser,request},info)=>{
 const db=info.outputPath('game.db')
 const editor=await start(db)
 try{
  await page.goto(editor.origin+'/host')
  await page.getByRole('button',{name:'New presenter'}).click()
  await page.getByRole('button',{name:'Nad',exact:true}).click()
  await page.getByLabel('Presenter name').fill('Rita')
  await page.getByRole('button',{name:'Save presenter'}).click()
  await expect(page.locator('.profileList')).toContainText('Rita')
  await expect(page.getByLabel('Default presenter')).not.toContainText('Rita')
  await page.getByLabel('Default presenter').selectOption('Nad')
  await page.getByRole('button',{name:'Save defaults'}).click()
  await expect(page.getByRole('status')).toContainText('data/host.json')
  await page.screenshot({path:info.outputPath('host.png'),fullPage:true})
  expect(JSON.parse(readFileSync(info.outputPath('host.json'),'utf8'))).toMatchObject({
   profiles:[{name:'Rita',avatar:'ines'}],presenter:'Nad'
  })
 }finally{await editor.close()}

 const previous=process.env.NODE_ENV
 process.env.NODE_ENV='production'
 try{
  const game=await start(db)
  const display=await browser.newPage()
  try{
   await display.goto(game.origin)
   await expect(display.locator('.frontman')).toContainText('Nad')
   await expect(display.getByRole('link',{name:'Admin'})).toHaveCount(0)
   await expect(display.getByRole('button',{name:'Create room'})).toBeEnabled()
   const headers={Origin:game.origin,'X-Library':'1','X-Host':'1','X-Gabriel':'1'}
   const asset=readFileSync('dist-admin/admin.html','utf8').match(/src="(\/admin-assets\/[^"]+)"/)![1]
   for(const path of ['/admin','/Host/','/library','/import','/gabriel','/presenter','/admin.html',asset,'/Buzzamos-Creator.zip']){
    expect((await request.get(game.origin+path,{maxRedirects:0})).status(),path).toBe(404)
   }
   for(const path of ['/api/library','/api/library/import']){
    expect((await request.get(game.origin+path,{headers})).status()).toBe(403)
    expect((await request.post(game.origin+path,{headers})).status()).toBe(403)
   }
   expect((await request.put(game.origin+'/api/host',{headers,data:{}})).status()).toBe(403)
   const wav=game.origin+'/api/gabriel/en.welcome.0-0-0-1.wav'
   expect((await request.put(wav,{headers})).status()).toBe(403)
   expect((await request.delete(wav,{headers})).status()).toBe(403)
   expect((await request.get(game.origin+'/api/voices')).headers()['x-project-writable']).toBe('0')
  }finally{await display.close();await game.close()}
 }finally{
  if(previous===undefined)delete process.env.NODE_ENV
  else process.env.NODE_ENV=previous
 }
})

test('non-local hosts, proxies and foreign origins cannot open tools or edit content',async({request,baseURL})=>{
 const cases:Record<string,string>[]=[
  {Host:'game.example.org'},{Origin:'https://example.org'},{'X-Forwarded-For':'127.0.0.1'},{Forwarded:'for=192.0.2.1'}
 ]
 for(const extra of cases){
  const headers={Origin:baseURL!,'X-Host':'1','X-Library':'1',...extra}
  for(const path of ['/admin','/host','/library','/import','/gabriel','/presenter','/Buzzamos-Creator.zip']){
   expect((await request.get(path,{headers,maxRedirects:0})).status(),path).toBe(404)
  }
  expect((await request.get('/api/library',{headers})).status()).toBe(403)
  expect((await request.put('/api/host',{headers,data:{}})).status()).toBe(403)
 }
 expect((await request.get('/Buzzamos-Creator.zip')).status()).toBe(200)
 const headers={Origin:baseURL!,'X-Host':'1'}
 expect((await request.put('/api/host',{headers,data:{presenter:'unknown',profiles:[],voices:{en:'','pt-PT':''}}})).status()).toBe(400)
})
