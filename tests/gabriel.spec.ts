import {situations} from '../src/voicePack'
import {voiceLines,scriptText} from '../src/voiceScript'
import {zipSync} from 'fflate'
import {readFileSync} from 'node:fs'
import {test as base,expect,type Page} from '@playwright/test'
import {once} from 'node:events'
import {makeApp} from '../server/app'

// Each voice test now creates project files visible to every browser on its server.
const test=base.extend({
 baseURL:async({},use,info)=>{
  const server=await makeApp(0,info.outputPath('studio.db'))
  server.http.listen(0,'127.0.0.1')
  await once(server.http,'listening')
  try{
   const address=server.http.address()
   if(!address||typeof address==='string')throw Error('Missing local address')
   await use('http://127.0.0.1:'+address.port)
  }finally{await server.close()}
 }
})

function tone(seconds:number){
 const rate=16000,size=rate*seconds*2
 const b=Buffer.alloc(44+size)
 b.write('RIFF');b.writeUInt32LE(size+36,4);b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
 b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
 b.write('data',36);b.writeUInt32LE(size,40)
 for(let i=0;i<size/2;i++)b.writeInt16LE(Math.round(6000*Math.sin(i*.1)),44+2*i)
 return b
}

async function create(page:Page,name:string,lang='en'){
 await page.getByRole('button',{name:'New voice pack'}).click()
 const save=page.getByRole('button',{name:'Create pack'})
 await expect(save).toBeDisabled()
 await page.getByLabel('Pack name').fill(name)
 await expect(save).toBeDisabled()
 await page.getByLabel('Pack language').selectOption(lang)
 await save.click()
 await expect(page.getByRole('heading',{name,exact:true})).toBeVisible()
}

test('Gabriel ZIP matches actor scripts, rejects duplicates and imports alternative MP3 takes',async({page})=>{
 for(const pt of [true,false]){
  const rows=voiceLines(pt)
  expect(new Set(rows.map(r=>r.stem)).size).toBe(52)
  expect(readFileSync('docs/Gabriel-'+(pt?'pt-PT':'en')+'.txt','utf8').replace(/\r/g,'')).toBe(('\uFEFF'+scriptText(pt)).replace(/\r/g,''))
 }
 await page.goto('/gabriel')
 await page.getByText('New voice pack').click()
 await page.getByLabel('Pack name').fill('Ator')
 await page.getByLabel('Pack language').selectOption('pt-PT')
 const input=page.locator('input[type=file]')
 // MPEG-1 Layer III silent frames, 128 kbps at 44.1 kHz.
 const frame=Buffer.alloc(417)
 frame.set([255,251,144,0])
 const audio=Buffer.concat(Array(12).fill(frame))
 const upload=(files:Record<string,Uint8Array>)=>input.setInputFiles({name:'Gabriel.zip',mimeType:'application/zip',buffer:Buffer.from(zipSync(files))})
 await upload({'oops.mp3':audio})
 await expect(page.getByRole('alert')).toContainText('oops.mp3')
 await upload({'sala_de_espera.mp3':audio,'sala_de_espera_1.mp3':audio})
 await expect(page.getByRole('alert')).toContainText('Duplicate')
 await upload({'sala_de_espera.mp3':audio})
 await expect(page.getByRole('status')).toContainText('1 / 52')
 const files=Object.fromEntries(voiceLines(true).map(r=>['PT/'+r.stem+'_1.mp3',audio]))
 await upload({...files,'boas_vindas_teste_de_som_2.mp3':audio})
 await expect(page.getByRole('status')).toContainText('53 MP3 · 52 / 52')
 await page.getByText('Create pack').click()
 await expect(page.locator('.studioTake')).toHaveCount(2,{timeout:20000})
 expect(await (await page.request.get('/api/gabriel')).json()).toHaveLength(53)
 await expect(page.getByText('Aplicar pacote')).toBeEnabled()
 await page.goto('/presenter')
 await page.getByText('New presenter').click()
 await page.getByRole('button',{name:'Nad'}).click()
 await page.getByLabel('Presenter name').fill('Rita')
 await page.getByLabel('Voice pack · PT').selectOption('Ator')
 await page.getByText('Save presenter').click()
 await page.goto('/')
 await page.getByLabel('Next presenter').click()
 await page.getByLabel('Sound and motion').click()
 await expect(page.getByText('EN · Automatic voice')).toBeVisible()
 await page.keyboard.press('Escape')
 await page.locator('.language').click()
 await page.getByText('Português (Portugal)').click()
 await page.getByLabel('Som e movimento').click()
 await expect(page.getByText('PT · Ator')).toBeVisible()
 await page.evaluate(()=>{
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer)document.body.dataset.clip=String(this.buffer.duration)
   return start.apply(this,args)
  }
 })
 await page.getByText('Ouvir Rita').click()
 await expect(page.locator('body')).toHaveAttribute('data-clip',/^0\.3/)
 await page.keyboard.press('Escape')
 await page.locator('.language').click()
 await page.getByText('English',{exact:true}).click()
 await page.goto('/gabriel')
 await page.reload()
 await expect(page.getByLabel('Voice · Português').locator('option')).toHaveCount(2)
})

for(const [id,name] of [['amadeu','Amadeu'],['faisca','Faísca'],['bruno','Hugo']]){
 test('Animated host and Point Stealer costume for '+name,async({page})=>{
  await page.goto('/presenter')
  await page.getByText('New presenter').click()
  await page.getByRole('button',{name,exact:true}).click()
  const frame=page.locator('.avatarStage .gabriel>div')
  await page.getByText('Speaking',{exact:true}).click()
  await expect(frame).toHaveCSS('animation-name','previewTalk')
  for(const costume of [false,true]){
   await page.getByLabel('Point Stealer disguise').setChecked(costume)
   const url='/'+id+(costume?'-burglar':'')+'.png'
   await expect(frame).toHaveCSS('background-image',new RegExp(url))
   await page.evaluate(async src=>{
    const sheet=new Image()
    sheet.src=src
    await sheet.decode()
   },url)
  }
  await page.getByLabel('Presenter name').fill(name)
  await page.getByText('Save presenter').click()
  await expect(page.locator('.profileList .gabriel')).toHaveAttribute('data-avatar',id)
  await page.goto('/')
  await page.getByLabel('Next presenter').click()
  await expect(page.locator('.frontman .gabriel')).toHaveAttribute('data-avatar',id)
 })
}

test('The page language controls speech for the selected built-in host',async({page})=>{
 await page.addInitScript(()=>{
  speechSynthesis.getVoices=()=>['en-US','pt-PT'].map(lang=>({lang,localService:true} as SpeechSynthesisVoice))
  Object.defineProperty(SpeechSynthesisUtterance.prototype,'voice',{set(value){this._voice=value},get(){return this._voice}})
  speechSynthesis.speak=line=>{document.body.dataset.spoken=line.lang+' '+line.text}
 })
 await page.goto('/')
 await page.getByLabel('Next presenter').click()
 const host=page.locator('.frontman')
 await expect(host).toContainText('Nad')
 await page.getByLabel('Sound and motion').click()
 await page.getByText('Preview Nad').click()
 await expect(page.locator('body')).toHaveAttribute('data-spoken',/en-US Hey there/)
 await page.keyboard.press('Escape')
 await page.locator('.language').click()
 await page.getByText('Português (Portugal)').click()
 await expect(host).toContainText('Nad')
 await expect(host.getByLabel('Português')).toBeVisible()
 await page.getByLabel('Som e movimento').click()
 await page.getByText('Ouvir Nad').click()
 await expect(page.locator('body')).toHaveAttribute('data-spoken',/pt-PT Olá/)
})

test('Presenter settings, carousel, language and persistence',async({page})=>{
 await page.goto('/presenter')
 await page.getByText('New presenter').click()
 await page.getByLabel('Presenter name').fill('Rita')
 const save=page.getByText('Save presenter')
 await expect(save).toBeDisabled()
 await expect(page.locator('.profileForm input[type=file]')).toHaveCount(0)
 await page.getByRole('button',{name:'Nad'}).click()
 const preview=page.locator('.avatarStage .gabriel')
 await expect(preview).toHaveAttribute('data-avatar','ines')
 await page.getByText('Speaking',{exact:true}).click()
 await expect(preview.locator('div')).toHaveCSS('animation-name','previewTalk')
 await page.getByLabel('Point Stealer disguise').check()
 await expect(preview.locator('div')).toHaveCSS('background-image',/ines-burglar\.png/)
 await page.getByText('Victory',{exact:true}).click()
 await expect(preview).toHaveCSS('animation-name','hop')
 await expect(save).toBeEnabled()
 await save.click()
 await expect(page.locator('.profileList')).toContainText('Rita')
 await page.goto('/')
 await page.getByLabel('Next presenter').click()
 await expect(page.locator('.frontman')).toContainText('Rita')
 await expect(page.locator('.frontman .gabriel>div')).toHaveCSS('background-image',/ines\.png/)
 await expect(page.locator('.frontman svg[aria-label="English"]')).toBeVisible()
 await page.reload()
 await expect(page.locator('.frontman')).toContainText('Rita')
 await page.getByRole('button',{name:'Sound and motion'}).click()
 await page.getByRole('button',{name:'Preview Rita'}).click()
 await expect(page.locator('.frontman .voiced[data-avatar=ines]')).toBeVisible()
 await page.keyboard.press('Escape')
 await page.getByLabel('Previous presenter').click()
 await expect(page.locator('.frontman')).toContainText('Gabriel')
})

test('Older presenter profiles use the animated original and can switch characters',async({page})=>{
 await page.goto('/presenter')
 await page.evaluate(()=>localStorage.setItem('buzzamosPresenters',JSON.stringify([{name:'Luis',lang:'en',pack:'',avatar:'data:image/png;base64,abc'}])))
 await page.reload()
 await expect(page.locator('.profileList .gabriel')).toHaveAttribute('data-avatar','gabriel')
 await page.getByText('Luis').click()
 await page.getByRole('button',{name:'Nad'}).click()
 await page.getByText('Save presenter').click()
 await page.reload()
 await expect(page.locator('.profileList .gabriel')).toHaveAttribute('data-avatar','ines')
})

test('Gabriel packs persist per language, play alternate takes and fall back when disabled',async({page})=>{
 await page.addInitScript(()=>{
  const original=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer)document.body.dataset.clip=String(this.buffer.duration)
   return original.apply(this,args)
  }
 })
 const button=(name:string)=>page.getByRole('button',{name,exact:true})
 await page.goto('/')
 await expect(button('Voice packs')).toHaveCount(0)
 await expect(button('Gabriel')).toHaveCount(0)
 await expect(button('Question library')).toHaveCount(0)
 await page.goto('/gabriel')
 await expect(page.getByLabel('Voice · English')).toHaveValue('')
 await create(page,'Alice')
 await expect(button('Apply pack')).toBeDisabled()
 for(const n of [1,2]){
  await page.locator('input[type=file]').setInputFiles({name:n+'.wav',mimeType:'audio/wav',buffer:tone(n)})
  await button('Save phrase').click()
  await expect(page.locator('.studioTake')).toHaveCount(n)
 }
 await expect(page.locator('.studioList .recorded')).toHaveCount(1)
 await button('Voice packs').click()
 await expect(page.getByLabel('Voice · English').locator('option')).toHaveCount(1)
 await create(page,'Second')
 await expect(page.locator('.studioList .recorded')).toHaveCount(0)
 await button('Voice packs').click()
 // Seed the remaining scenes in this isolated browser to exercise the exact completion boundary.
 const ids=situations(false).flatMap(g=>g.items.map(i=>i.id))
 await page.evaluate(async ids=>{
  await new Promise<void>((resolve,reject)=>{
   const req=indexedDB.open('buzzamos-gabriel')
   req.onsuccess=()=>{
    const tx=req.result.transaction('takes','readwrite')
    const store=tx.objectStore('takes')
    const rows=store.getAll()
    rows.onsuccess=()=>{
     for(const scene of ids){
      if(scene!=='welcome'&&scene!=='lobby')store.put({...rows.result[0],id:'a'+scene,scene})
      store.put({...rows.result[0],id:'p'+scene,scene,pack:'Rui',lang:'pt-PT'})
     }
     store.put({...rows.result[0],pack:undefined,id:'old',scene:'welcome'})
    }
    tx.oncomplete=()=>{req.result.close();resolve()}
    tx.onabort=()=>reject(tx.error)
   }
  })
 },ids)
 await page.reload()
 await expect(page.locator('.packCards')).toContainText('Gabriel')
 await expect(page.getByLabel('Voice · English').locator('option')).toHaveCount(1)
 await page.getByLabel('Voice · Português').selectOption('Rui')
 await page.getByRole('button',{name:/Alice/}).click()
 await expect(page.locator('.studioTake')).toHaveCount(2)
 await expect(page.locator('.studioList .recorded')).toHaveCount(ids.length-1)
 await expect(button('Apply pack')).toBeDisabled()
 await page.getByRole('button',{name:/Waiting room/}).click()
 await page.locator('input[type=file]').setInputFiles({name:'lobby.wav',mimeType:'audio/wav',buffer:tone(4)})
 await button('Save phrase').click()
 await button('Apply pack').click()
 await button('Voice packs').click()
 await expect(page.getByLabel('Voice · English')).toHaveValue('Alice')
 await expect(page.getByLabel('Voice · Português')).toHaveValue('Rui')
 await page.getByRole('link',{name:'Buzz’a-mos'}).click()
 await button('Sound and motion').click()
 const audio=page.locator('body')
 await expect(audio).toHaveAttribute('data-clip',/^[12]$/)
 const first=await audio.getAttribute('data-clip')
 await button('Preview Gabriel').click()
 await expect(audio).toHaveAttribute('data-clip',first==='1'?'2':'1')
 await page.getByLabel('Voice · English').selectOption('')
 await button('Preview Gabriel').click()
 await expect(page.locator('.frontman .voiced')).toBeVisible()
 await page.getByLabel('Voice · English').selectOption('Alice')
 await page.keyboard.press('Escape')
 await button('Create room').click()
 await expect(audio).toHaveAttribute('data-clip','4')
 await page.goto('/gabriel')
 await page.getByRole('button',{name:/Alice/}).click()
 await page.getByRole('button',{name:/Waiting room/}).click()
 await page.getByRole('checkbox').click()
 await expect(button('Apply pack')).toBeDisabled()
 await expect(page.locator('.studioList .recorded')).toHaveCount(ids.length)
 await button('Voice packs').click()
 await expect(page.getByLabel('Voice · English')).toHaveValue('')
 await expect(page.getByLabel('Voice · Português')).toHaveValue('Rui')
 await page.getByRole('button',{name:/Alice/}).click()
 page.once('dialog',d=>d.accept())
 await page.getByRole('button',{name:/Delete /}).first().click()
 await expect(page.locator('.studioTake')).toHaveCount(1)
})

test('Gabriel saves project audio automatically and can copy existing browser phrases',async({page,browser,baseURL},info)=>{
 await page.goto('/gabriel')
 await create(page,'São Miguel')
 await page.locator('input[type=file]').setInputFiles({name:'private.wav',mimeType:'audio/wav',buffer:tone(2)})
 await page.getByRole('button',{name:'Save phrase'}).click()
 const add=page.getByRole('button',{name:'Add to project'})
 page.on('dialog',d=>d.accept())
 const remove=page.getByRole('button',{name:'Remove from project'})
 await expect(remove).toBeVisible()
 const other=await browser.newPage({baseURL})
 try{
  await other.goto('/gabriel')
  await expect(other.locator('.packCards')).toContainText('São Miguel')
  await expect(other.getByLabel('Voice · English').locator('option')).toHaveCount(1)
  await other.getByRole('button',{name:/São Miguel/}).click()
  const file=await other.locator('audio[preload=none]').getAttribute('src')
  const bytes=await (await other.request.get(file!)).body()
  expect(readFileSync(info.outputPath('gabriel',file!.split('/').pop()!)).equals(bytes)).toBe(true)
  expect(bytes.readUInt32LE(24)).toBe(24000)
  expect(bytes.length).toBe(96044)
  expect((await other.request.delete(file!)).status()).toBe(403)
  await remove.click()
  await expect(add).toBeEnabled()
  expect(await (await page.request.get('/api/gabriel')).json()).toEqual([])
  await page.getByRole('button',{name:/Copy active phrases to project/}).click()
  await expect(remove).toBeEnabled()
  expect(await (await page.request.get('/api/gabriel')).json()).toHaveLength(1)
  await page.getByRole('button',{name:/Delete private/}).click()
  await expect(page.locator('.studioTake')).toHaveCount(0)
  expect(await (await page.request.get('/api/gabriel')).json()).toEqual([])
 }finally{await other.close()}
})

test('a failed project save keeps the browser take available for retry',async({page})=>{
 await page.goto('/gabriel')
 await create(page,'Recovery')
 await page.route('**/api/gabriel/*.wav',route=>route.fulfill({status:503}),{times:1})
 await page.locator('input[type=file]').setInputFiles({name:'retry.wav',mimeType:'audio/wav',buffer:tone(1)})
 await page.getByRole('button',{name:'Save phrase'}).click()
 await expect(page.getByRole('alert')).toContainText('only in this browser')
 await page.reload()
 await page.getByRole('button',{name:/Recovery/}).click()
 await page.getByRole('button',{name:/Copy active phrases to project/}).click()
 await expect(page.getByRole('button',{name:'Remove from project'})).toBeEnabled()
 expect(await (await page.request.get('/api/gabriel')).json()).toMatchObject([{pack:'Recovery',scene:'welcome'}])
})

test('Studio keeps the page language and prevents duplicate names within one language',async({page})=>{
 await page.goto('/gabriel')
 await page.getByLabel('Page language').selectOption('pt-PT')
 await page.getByRole('button',{name:'Novo pacote de voz'}).click()
 await page.getByLabel('Nome do pacote').fill('   ')
 await page.getByLabel('Idioma do pacote').selectOption('en')
 const createButton=page.getByRole('button',{name:'Criar pacote'})
 await expect(createButton).toBeDisabled()
 await page.getByLabel('Nome do pacote').fill('Alex')
 await createButton.click()
 await page.getByRole('button',{name:'Voice packs'}).click()
 await page.getByRole('button',{name:'Novo pacote de voz'}).click()
 await page.getByLabel('Nome do pacote').fill('Alex')
 await page.getByLabel('Idioma do pacote').selectOption('en')
 await expect(createButton).toBeDisabled()
 await page.getByLabel('Idioma do pacote').selectOption('pt-PT')
 await createButton.click()
 await page.getByRole('button',{name:'Pacotes de voz'}).click()
 await expect(page.locator('.packCards button')).toHaveCount(2)
})

test('Gabriel records a microphone stream, releases it and saves a Portuguese lobby phrase',async({page})=>{
 await page.addInitScript(()=>{
  navigator.mediaDevices.getUserMedia=async()=>{
   const context=new AudioContext(),osc=context.createOscillator(),dest=context.createMediaStreamDestination()
   osc.connect(dest);osc.start()
   Object.assign(window,{mockVoice:dest.stream})
   return dest.stream
  }
 })
 await page.goto('/gabriel')
 await create(page,'Marta','pt-PT')
 await page.getByRole('button',{name:/Sala de espera/}).click()
 await page.getByRole('button',{name:'Gravar',exact:true}).click()
 await page.getByRole('button',{name:/Parar · 1s/}).click()
 await page.getByRole('button',{name:'Guardar frase'}).click()
 await expect(page.locator('.studioTake audio')).toHaveCount(1)
 expect(await (await page.request.get('/api/gabriel')).json()).toMatchObject([{lang:'pt-PT',pack:'Marta',scene:'lobby'}])
 expect(await page.evaluate(()=>(window as any).mockVoice.active)).toBe(false)
 await page.reload()
 await expect(page.locator('.studioTake')).toHaveCount(0)
 await page.getByRole('button',{name:/Marta/}).click()
 await page.getByRole('button',{name:/Sala de espera/}).click()
 await expect(page.locator('.studioTake audio')).toHaveCount(1)
})
