import {test,expect} from '@playwright/test'
import {once} from 'node:events'
import {cpSync,mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {unzipSync,zipSync} from 'fflate'
import sharp from 'sharp'
import {makeApp} from '../server/app'
import type {LibraryEntry} from '../shared'

async function start(dir:string){
 mkdirSync(dir,{recursive:true})
 const app=await makeApp(0,join(dir,'questions.db'))
 app.http.listen(0,'127.0.0.1')
 await once(app.http,'listening')
 const address=app.http.address()
 if(!address||typeof address==='string')throw Error('Missing local address')
 const origin='http://127.0.0.1:'+address.port
 return {origin,url:origin+'/api/library',close:app.close}
}
test('project library exports a reusable ZIP on mobile in Portuguese',async({page,request},info)=>{
 const root=info.outputPath('copy')
 cpSync('data/library',join(root,'library'),{recursive:true})
 const server=await start(root)
 try{
  await page.setViewportSize({width:360,height:740})
  await page.goto(server.origin+'/import')
  await page.getByRole('link',{name:/Import a question database/}).click()
  await page.getByRole('button',{name:'PT',exact:true}).click()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Exportar base de perguntas'}).click()
  const path=info.outputPath('project.zip')
  await (await download).saveAs(path)
  await page.getByLabel('ZIP da base de perguntas').setInputFiles(path)
  await expect(page.getByRole('button',{name:'Confirmar importação'})).toBeDisabled()
  await expect(page.locator('.databaseReview')).toContainText('0 novas · 0 alteradas')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
  const api=server.url+'/database'
  const response=await request.post(api,{headers:{'X-Library':'1','Content-Type':'application/zip'},data:Buffer.from('bad archive')})
  expect(response.status()).toBe(422)
 }finally{await server.close()}
})
test('question database ZIP transfers the library, protects edits and survives restart',async({page,request},info)=>{
 test.setTimeout(120000)
 const headers={'X-Library':'1'}
 const source=await start(info.outputPath('source'))
 const target=info.outputPath('target')
 const text={kind:'text',difficulty:'easy',category:'general',title:'Which colour?',answers:['Green','Blue','Orange','Pink'],correct:2,detail:'Orange.'}
 const image=await sharp({create:{width:64,height:64,channels:3,background:'orange'}}).png().toBuffer()
 const path=info.outputPath('questions.zip')
 let picture='',custom='',original=''
 try{
  const {url,origin}=source
  expect((await request.get(url+'/database')).status()).toBe(403)
  const category=(await (await request.post(url+'/categories',{headers,data:{name:'Database sample'}})).json()).id
  custom=(await (await request.post(url,{headers,data:{...text,category,alsoIn:['games'],translations:{
   en:text,'pt-PT':{title:'Que cor?',answers:['Verde','Azul','Laranja','Rosa'],detail:'Laranja.'}
  }}})).json()).id
  picture=(await (await request.post(url,{headers,data:{kind:'picture',category,difficulty:'easy',title:'Orange square',prompt:'Which shape?',image:image.toString('base64')}})).json()).id
  const rows:LibraryEntry[]=await (await request.get(url,{headers})).json()
  original=rows.find(x=>x.id===picture)!.image!
  expect((await request.put(url+'/general-0001',{headers,data:{...text,title:'Updated builtin?'}})).ok()).toBe(true)
  await page.goto(origin+'/library')
  await page.getByRole('searchbox').fill('Orange square')
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Export question database'}).click()
  await (await download).saveAs(path)
  const files=unzipSync(readFileSync(path))
  const db=JSON.parse(new TextDecoder().decode(files['database.json']))
  expect(db.questions.length+db.social.length).toBe(rows.length)
  expect(db.social.length).toBeGreaterThan(0)
  expect(Object.keys(files).length).toBe(rows.filter(x=>x.kind==='picture').length+1)
  expect(Buffer.from(files['images/'+picture+'.png']).toString('base64')).toBe(original.split(',')[1])
 }finally{await source.close()}
 const dest=await start(target)
 try{
  const {url,origin}=dest
  const zip=readFileSync(path)
  const files=unzipSync(zip)
  delete files['images/'+picture+'.png']
  const post=(data:Buffer,query='')=>request.post(url+'/database'+query,{headers:{...headers,'Content-Type':'application/zip'},data})
  expect((await post(Buffer.from(zipSync(files,{level:0})))).status()).toBe(422)
  const review=await (await post(zip)).json()
  expect(review).toMatchObject({added:2,updates:1,categories:1})
  expect((await request.delete(url+'/social-0',{headers})).ok()).toBe(true)
  expect((await post(zip,'?apply='+review.token)).status()).toBe(409)
  const local=(await (await request.post(url,{headers,data:{...text,title:'Only on destination?'}})).json()).id
  await page.goto(origin+'/library')
  const upload=page.getByLabel('Question database ZIP')
  await upload.setInputFiles(path)
  await page.getByRole('button',{name:'Confirm import'}).click()
  await expect(page.getByRole('status')).toContainText('2 questions')
  const live=async():Promise<LibraryEntry[]>=> (await request.get(url,{headers})).json()
  const rows=await live()
  expect(rows.find(x=>x.id==='general-0001')!.title).not.toBe('Updated builtin?')
  expect(rows.some(x=>x.id==='social-0')).toBe(false)
  expect(rows.some(x=>x.id===local)).toBe(true)
  await upload.setInputFiles(path)
  await page.getByRole('checkbox',{name:/Overwrite matching/}).check()
  await page.getByRole('button',{name:'Confirm import'}).click()
  await expect(page.getByRole('status')).toContainText('Import complete')
 }finally{await dest.close()}
 const restarted=await start(target)
 try{
  const rows:LibraryEntry[]=await (await request.get(restarted.url,{headers})).json()
  expect(rows.find(r=>r.id===picture)?.image).toBe(original)
  expect(rows.find(r=>r.id===custom)?.translations['pt-PT'].title).toBe('Que cor?')
  expect(rows.find(r=>r.id==='general-0001')?.title).toBe('Updated builtin?')
  expect(rows.some(r=>r.id==='social-0')).toBe(true)
  const review=await request.post(restarted.url+'/database',{headers:{...headers,'Content-Type':'application/zip'},data:readFileSync(path)})
  expect(await review.json()).toMatchObject({added:0,updates:0,categories:0})
 }finally{await restarted.close()}
})
