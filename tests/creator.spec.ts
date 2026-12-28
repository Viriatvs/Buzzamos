import {test,expect,type Page} from '@playwright/test'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {zipSync,unzipSync,strToU8} from 'fflate'
import sharp from 'sharp'
import {makeApp} from '../server/app'
import {readArchive,starter} from '../contributions'

const header={'X-Library':'1'}
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
function tone(){
 const b=Buffer.alloc(44+4800)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(24000,24);b.writeUInt32LE(48000,28)
 b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(4800,40)
 return b
}
async function exportZip(page:Page){
 const result=page.waitForEvent('download')
 await button(page,'Save New Zip File').click()
 const file=await result
 return readFileSync(await file.path())
}
async function content(page:Page,base:string){
 const rows=await (await page.request.get(base+'/api/library',{headers:header})).json()
 return rows.filter((x:{id:string})=>x.id.startsWith('user-'))
}
test('offline Creator, nested ZIP, mixed import, revision replacement and restart',async({page},info)=>{
 test.setTimeout(120000)
 const starterFiles=unzipSync(readFileSync('dist-admin/Buzzamos-Creator.zip'))
 expect(Object.keys(starterFiles)).toEqual(expect.arrayContaining(['Buzzamos Creator/Creator.html','Buzzamos Creator/package.json','Buzzamos Creator/images/','Buzzamos Creator/recordings/']))
 const html=info.outputPath('Creator.html')
 writeFileSync(html,starterFiles['Buzzamos Creator/Creator.html'])
 const network:string[]=[]
 page.on('request',req=>{if(/^https?:/.test(req.url()))network.push(req.url())})
 page.on('pageerror',err=>console.error(err))
 await page.goto(pathToFileURL(html).href)
 const hint='Open a previous ZIP or create a new one here.'
 await expect(button(page,'Load Previous Zip')).toHaveAttribute('title',hint)
 await expect(page.getByText(hint,{exact:true})).toHaveCount(0)
 await expect(page.locator('.workarea button').last()).toHaveText('Save New Zip File')
 await button(page,'PT').click()
 await expect(button(page,'Carregar ZIP anterior')).toHaveAttribute('title','Abre um ZIP anterior ou cria um novo aqui.')
 await expect(page.locator('.workarea button').last()).toHaveText('Guardar novo ficheiro ZIP')
 await button(page,'EN').click()
 await page.getByLabel('Package name').fill('Friday')
 await page.getByLabel('Contributor').fill('Rita')
 await button(page,'New category').click()
 await page.getByLabel('Category name').fill('From Rita')
 await button(page,'Create category').click()
 const dialog=page.getByRole('dialog')
 await button(page,'Add question').click()
 await dialog.locator('[name=category]').selectOption({label:'From Rita'})
 await dialog.locator('[name=title]').fill('Question from Rita?')
 for(let i=0;i<4;i++)await dialog.locator('[name=a'+i+']').fill('Answer '+i)
 await dialog.getByLabel('Correct 2').check()
 await button(page,'Save question').click()
 await button(page,'Add question').click()
 await button(page,'Picture').click()
 const sample=await sharp({create:{width:88,height:90,channels:3,background:'orange'}}).png().toBuffer()
 await dialog.locator('input[type=file]').setInputFiles({name:'one.png',mimeType:'image/png',buffer:sample})
 await dialog.locator('[name=title]').fill('Picture from Rita')
 await button(page,'Save question').click()
 await button(page,'New voice pack').click()
 await dialog.getByLabel('Pack name').fill('Rita voice')
 await button(page,'Open studio').click()
 await page.locator('input[type=file]').setInputFiles({name:'hello.wav',mimeType:'audio/wav',buffer:tone()})
 await button(page,'Save phrase').click()
 await expect(page.getByText('hello.wav')).toBeVisible()
 await button(page,'Back to package').click()
 await page.screenshot({path:info.outputPath('creator.png'),fullPage:true})
 const first=await exportZip(page)
 const parsed=readArchive(first)
 expect(parsed.pack.questions).toHaveLength(2)
 expect(parsed.pack.voice?.takes).toHaveLength(1)
 const zipped=unzipSync(first)
 for(const archive of [starterFiles,zipped]){
  for(const lang of ['en','pt-PT']){
   const file='Gabriel-'+lang+'.txt'
   expect(Buffer.from(archive['Buzzamos Creator/'+file]).toString().replace(/\r/g,'')).toBe(readFileSync('docs/'+file,'utf8').replace(/\r/g,''))
  }
 }
 const reopened=info.outputPath('Reopened.html')
 writeFileSync(reopened,zipped['Buzzamos Creator/Creator.html'])
 await page.goto(pathToFileURL(reopened).href)
 await page.locator('input[accept=".zip"]').setInputFiles({buffer:first,mimeType:'application/zip',name:'v1.zip'})
 await page.getByRole('button',{name:/Question from Rita/}).click()
 await button(page,'Edit question').click()
 await dialog.locator('[name=title]').fill('Updated question from Rita?')
 await button(page,'Save changes').click()
 await page.getByRole('button',{name:/Picture from Rita/}).click()
 page.once('dialog',d=>d.accept())
 await button(page,'Delete').click()
 await button(page,'Open studio').click()
 await page.getByRole('checkbox',{name:'Active'}).uncheck()
 await button(page,'Back to package').click()
 const second=await exportZip(page)
 expect(readArchive(second).pack.revision).toBe(2)
 expect(network).toEqual([])
 const db=info.outputPath('data','host.db')
 mkdirSync(info.outputPath('data'),{recursive:true})
 mkdirSync(info.outputPath('imports'),{recursive:true})
 // Windows zip utilities can change the outer folder name and separators.
 const windows=Object.fromEntries(Object.entries(zipped).map(([k,v])=>[k.replace('Buzzamos Creator/','Renamed/').replaceAll('/','\\'),v]))
 writeFileSync(info.outputPath('imports','Rita.zip'),zipSync(windows))
 for(let i=0;i<2;i++){
  const app=await makeApp(0,db)
  app.http.listen(0,'127.0.0.1')
  await once(app.http,'listening')
  try{
   const addr=app.http.address()
   if(typeof addr!=='object'||!addr)throw Error()
   const base='http://127.0.0.1:'+addr.port
   await page.goto(base+'/import')
   const clips=async()=>await (await page.request.get(base+'/api/gabriel')).json()
   if(i===0){
    expect((await page.request.get(base+'/api/library/import')).status()).toBe(403)
    await button(page,'Rita.zip').click()
    await expect(button(page,'Import package')).toBeVisible()
    await page.getByText('Review questions',{exact:false}).click()
    await expect(page.locator('.conReview img')).toBeVisible()
    await page.screenshot({path:info.outputPath('review.png'),fullPage:true})
    await button(page,'Import package').click()
    await expect(page.getByRole('status')).toContainText('Imported Friday')
    const rows=await content(page,base)
    expect(rows).toHaveLength(2)
    expect(rows.find((q:{image:string})=>q.image).image).toMatch(/^data:image/)
    expect(await clips()).toHaveLength(1)
    const text=rows.find((q:{kind:string})=>q.kind==='text')
    expect(text.correct).toBe(1)
    const localEdit=await page.request.put(base+'/api/library/'+text.id,{headers:header,data:{kind:'text',title:'Local edit',answers:text.answers,correct:1,category:'general',detail:'',difficulty:'easy'}})
    expect(localEdit.ok()).toBeTruthy()
    await page.locator('input[type=file]').setInputFiles({name:'renamed.zip',mimeType:'application/zip',buffer:second})
    await expect(page.getByText(/Questions to remove/)).toBeVisible()
    await button(page,'Replace previous version').click()
    await expect(page.getByRole('status')).toContainText('Imported Friday')
   }
   const rows=await content(page,base)
   expect(rows).toHaveLength(1)
   expect(rows[0].title).toBe('Updated question from Rita?')
   expect(rows[0].category).toMatch(/^cat-/)
   expect(await clips()).toHaveLength(0)
   await button(page,'Rita.zip').click()
   await expect(page.getByRole('alert')).toContainText('Already imported revision 2')
  }finally{await app.close()}
 }
})

test('editing a picture from All types keeps the picture editor and exports the ZIP',async({page},info)=>{
 const source=unzipSync(readFileSync('dist-admin/Buzzamos-Creator.zip'))
 const html=info.outputPath('Creator.html')
 writeFileSync(html,source['Buzzamos Creator/Creator.html'])
 await page.goto(pathToFileURL(html).href)
 await page.getByLabel('Package name').fill('GeekStuff_1')
 await page.getByLabel('Contributor').fill('Mauzinni')
 await button(page,'Add question').click()
 await button(page,'Picture').click()
 const dialog=page.getByRole('dialog')
 const sample=await sharp({create:{width:88,height:90,channels:3,background:'orange'}}).png().toBuffer()
 await dialog.locator('input[type=file]').setInputFiles({name:'one.png',mimeType:'image/png',buffer:sample})
 await dialog.locator('[name=category]').selectOption('nerd')
 await dialog.locator('[name=title]').fill('Fusion')
 await dialog.getByLabel('Choose the three wrong answers').check()
 for(let i=1;i<4;i++)await dialog.locator('[name=a'+i+']').fill('Choice '+i)
 await button(page,'Save question').click()
 await page.getByRole('button',{name:/Fusion/}).click()
 await button(page,'Edit question').click()
 await expect(dialog.locator('[name=prompt]')).toBeVisible()
 await dialog.locator('[name=a1]').fill('Alternative')
 await button(page,'Save changes').click()
 const exported=readArchive(await exportZip(page))
 const q=exported.pack.questions[0]
 expect(q.data.kind).toBe('picture')
 expect(q.translations.en.answers[1]).toBe('Alternative')
 expect(Buffer.from(exported.assets[q.image!])).toEqual(sample)
})

test('recover a v0 browser draft with two pictures accidentally stored as text',async({page},info)=>{
 const html=info.outputPath('Creator.html')
 writeFileSync(html,unzipSync(readFileSync('dist-admin/Buzzamos-Creator.zip'))['Buzzamos Creator/Creator.html'])
 await page.goto(pathToFileURL(html).href)
 const original=await sharp({create:{width:88,height:90,channels:3,background:'orange'}}).png().toBuffer()
 const second=await sharp({create:{width:80,height:80,channels:3,background:'blue'}}).webp().toBuffer()
 const id=randomUUID()
 const images=['images/'+randomUUID()+'.png','images/'+randomUUID()+'.webp']
 const questions=['Which option is correct?','Swat Kats','Fusion'].map((title,i)=>{
  const answers=i===0?['A','B','C','D']:i===1?[title,'Other','Third','Fourth']:[title]
  const en={title,answers,detail:''}
  const pt=i===1?{...en,detail:'Qual é a série?'}:en
  const data={...en,kind:'text',difficulty:i===2?'easy':'medium',correct:i===0?2:0,
   category:['series','cat-0123456789abcdef','nerd'][i],alsoIn:[]}
  return {id:randomUUID(),data,translations:{en,'pt-PT':pt},image:i?images[i-1]:undefined}
 })
 const pack={...starter,id,name:'GeekStuff_1',author:'Mauzinni',questions,categories:{'cat-0123456789abcdef':'Cartoons'}}
 await page.evaluate(async({pack,images,bytes})=>{
  const assets=Object.fromEntries(images.map((name,i)=>[name,new Uint8Array(bytes[i])]))
  await new Promise<void>((done,fail)=>{
   const open=indexedDB.open('buzzamos-creator',1)
   open.onupgradeneeded=()=>{open.result.createObjectStore('projects');open.result.createObjectStore('names')}
   open.onerror=()=>fail(open.error)
   open.onsuccess=()=>{
    const tx=open.result.transaction(['projects','names'],'readwrite')
    tx.objectStore('projects').put({pack,assets},pack.id)
    tx.objectStore('names').put({name:pack.name,id:pack.id,revision:0},pack.id)
    tx.oncomplete=()=>{open.result.close();done()}
    tx.onabort=()=>fail(tx.error)
   }
  })
 },{pack,images,bytes:[Array.from(original),Array.from(second)]})
 await button(page,'My packages').click()
 await button(page,'GeekStuff_1 · v0').click()
 await expect(page.getByRole('status')).toContainText('Swat Kats, Fusion')
 await expect(page.locator('.libgrid button')).toHaveCount(3)
 await page.getByLabel('Type',{exact:true}).selectOption('picture')
 await expect(page.locator('.libgrid img')).toHaveCount(2)
 const saved=readArchive(await exportZip(page))
 expect(saved.pack).toMatchObject({id,name:pack.name,author:pack.author,revision:1,categories:pack.categories})
 expect(saved.pack.questions.map(q=>q.data.kind)).toEqual(['text','picture','picture'])
 expect(saved.pack.questions.map(q=>q.translations)).toEqual(questions.map(q=>q.translations))
 expect(saved.pack.questions[0].data).toEqual(questions[0].data)
 expect(Buffer.from(saved.assets[images[0]])).toEqual(original)
 expect(Buffer.from(saved.assets[images[1]])).toEqual(second)
})

test('save and reopen a folder through browser filesystem handles',async({page})=>{
 const source=unzipSync(readFileSync('dist-admin/Buzzamos-Creator.zip'))
 // Chrome's private file system requires an origin. Only the picker is stubbed.
 await page.route('**/creator-test.html',route=>route.fulfill({contentType:'text/html',body:Buffer.from(source['Buzzamos Creator/Creator.html'])}))
 await page.addInitScript(async template=>{
  Object.assign(window,{showDirectoryPicker:async()=>{
   const folder=await navigator.storage.getDirectory()
   const description=await folder.getFileHandle('package.json',{create:true})
   if(!(await description.getFile()).size){
    const stream=await description.createWritable()
    await stream.write(JSON.stringify(template));await stream.close()
   }
   return folder
  }})
 },starter)
 await page.goto('/creator-test.html')
 await button(page,'Open folder').click()
 await expect(page.getByRole('status')).toContainText('Folder connected')
 await page.getByLabel('Package name').fill('Folder quiz')
 await page.getByLabel('Contributor').fill('Ana')
 await button(page,'Add question').click()
 await button(page,'Picture').click()
 const sample=await sharp({create:{width:88,height:90,channels:3,background:'orange'}}).png().toBuffer()
 const dialog=page.getByRole('dialog')
 await dialog.locator('input[type=file]').setInputFiles({name:'one.png',mimeType:'image/png',buffer:sample})
 await dialog.locator('[name=title]').fill('Saved picture')
 await button(page,'Save question').click()
 await button(page,'Save to folder').click()
 await expect(page.getByRole('status')).toContainText('Saved.')
 await page.reload()
 await button(page,'Open folder').click()
 await expect(page.getByLabel('Package name')).toHaveValue('Folder quiz')
 await expect(page.getByText('v1',{exact:true})).toBeVisible()
 await expect(page.locator('.libgrid img')).toBeVisible()
 await page.getByRole('button',{name:/Saved picture/}).click()
 page.once('dialog',d=>d.accept())
 await button(page,'Delete').click()
 await button(page,'Save to folder').click()
 await expect(page.getByText('v2',{exact:true})).toBeVisible()
 const files=await page.evaluate(async()=>{
  const dir=await (await navigator.storage.getDirectory()).getDirectoryHandle('images')
  const names:string[]=[]
  for await(const key of (dir as unknown as {keys:()=>AsyncIterable<string>}).keys())names.push(key)
  return names
 })
 expect(files).toEqual([])
})
test('reject unrelated, ambiguous or unsafe archives',()=>{
 const empty=strToU8('{}')
 expect(()=>readArchive(zipSync({'../package.json':empty}))).toThrow(/path/)
 expect(()=>readArchive(zipSync({'a/package.json':empty,'b/package.json':empty}))).toThrow(/one Creator/)
 expect(()=>readArchive(zipSync({'plain.txt':empty}))).toThrow(/one Creator/)
})

test('package ownership isolates updates, duplicates, damaged media and stale reviews',async({request},info)=>{
 const server=await makeApp(0,info.outputPath('game.db'))
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
  const address=server.http.address()
  if(!address||typeof address!=='object')throw Error()
  const base='http://127.0.0.1:'+address.port+'/api/library'
  function question(title:string,id=randomUUID()){
   const wording={title,answers:['A','B','C','D'],detail:''}
   return {id,data:{kind:'text',difficulty:'easy',category:'general',...wording,correct:1},translations:{en:wording,'pt-PT':wording}}
  }
  const one=question('First contributor'),two=question('Second contributor')
  const a={...starter,name:'Friday',author:'A',revision:1,id:randomUUID(),questions:[one],categories:{}}
  const b={...a,id:randomUUID(),author:'B',questions:[one,two]}
  const submit=async(pack:unknown,token?:string)=>{
   const bytes=zipSync({'package.json':strToU8(JSON.stringify(pack))})
   return request.post(base+'/import'+(token?'?apply='+token:''),{headers:{...header,'Content-Type':'application/zip'},data:Buffer.from(bytes)})
  }
  async function approve(pack:unknown){
   const review=await (await submit(pack)).json()
   expect(review.token).toBeTruthy()
   expect((await submit(pack,review.token)).ok()).toBeTruthy()
   return review
  }
  const stale=await (await submit(b)).json()
  await approve(a)
  expect((await submit(b,stale.token)).status()).toBe(409)
  const review=await approve(b)
  expect(review.rows.map((r:{action:string})=>r.action)).toEqual(['duplicate','add'])
  const updated={...a,revision:2,questions:[question('Replacement',one.id)]}
  const missing={...updated,voice:{name:'Missing',lang:'en',takes:[{id:randomUUID(),scene:'welcome',enabled:true,name:'First'}]}}
  expect((await submit(missing)).status()).toBe(400)
  expect((await submit({...updated,questions:[question('Second contributor',one.id)]})).status()).toBe(400)
  const get=async()=>{
   const all=await (await request.get(base,{headers:header})).json()
   return all.filter((x:{id:string})=>x.id.startsWith('user-')).map((x:{title:string})=>x.title).sort()
  }
  expect(await get()).toEqual(['First contributor','Second contributor'])
  await approve(updated)
  expect(await get()).toEqual(['Replacement','Second contributor'])
  expect((await submit(updated)).status()).toBe(400)
 }finally{await server.close()}
})
