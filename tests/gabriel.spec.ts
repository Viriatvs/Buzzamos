import {playable,situation,situations} from '../src/voicePack'
import {modes,type HostState} from '../shared'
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

test('All spoken phases have recording slots and legacy packs stay playable',()=>{
 const covered=new Set(['welcome','support'])
 function cue(phase:HostState['phase'],mode:string,extra:object={},result='correct'){
  const id=situation({phase,mode,players:[{id:'a'},{id:'b'}],...extra} as HostState,result)
  covered.add(id)
  return id
 }
 expect(cue('category','point')).toBe('category-vote')
 expect(cue('category','point',{chooser:'a'})).toBe('category-pick')
 for(const phase of ['lobby','exhausted','standings','podium'] as const)cue(phase,'point')
 for(const mode of [...Object.keys(modes),'final']){
  for(const phase of ['intro','preview','answer','reveal'] as const)cue(phase,mode)
 }
 for(const phase of ['intro','podium'] as const)cue(phase,'final',{players:[{id:'a'}]})
 for(const mode of ['friend','hit','steal'])cue('target',mode)
 for(const mode of ['double','stakes'])cue('bet',mode)
 for(const mode of ['bomb','hit','steal'])cue('reveal',mode,{note:'result'})
 for(const result of ['timeout','wrong','mixed'])cue('reveal','point',{},result)
 cue('reveal','bomb',{explosion:true})
 cue('vote','impostor')
 for(const pt of [true,false])expect(new Set(voiceLines(pt).map(l=>l.id))).toEqual(covered)
 covered.delete('category-vote')
 covered.delete('category-pick')
 expect(playable(covered)).toBe(true)
 covered.delete('welcome')
 expect(playable(covered)).toBe(false)
})

test('Host ZIP matches actor scripts and shares the selected voice with a fresh display',async({page,browser,baseURL})=>{
 for(const pt of [true,false]){
  const rows=voiceLines(pt)
  expect(new Set(rows.map(r=>r.stem)).size).toBe(54)
  expect(readFileSync('docs/Gabriel-'+(pt?'pt-PT':'en')+'.txt','utf8').replace(/\r/g,'')).toBe(('\uFEFF'+scriptText(pt)).replace(/\r/g,''))
 }
 await page.goto('/host')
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
 await expect(page.getByRole('status')).toContainText('1 / 54')
 const files=Object.fromEntries(voiceLines(true).map(r=>['PT/'+r.stem+'_1.mp3',audio]))
 await upload({...files,'boas_vindas_teste_de_som_2.mp3':audio})
 await expect(page.getByRole('status')).toContainText('55 MP3 · 54 / 54')
 await page.getByText('Create pack').click()
 await expect(page.locator('.studioTake')).toHaveCount(2,{timeout:20000})
 expect(await (await page.request.get('/api/gabriel')).json()).toHaveLength(55)
 await expect(page.locator('.packHeading')).toContainText('54 / 54')
 await page.goto('/presenter')
 await page.getByText('New presenter').click()
 await page.getByRole('button',{name:'Nad'}).click()
 await page.getByLabel('Presenter name').fill('Rita')
 await page.getByLabel('Voice pack · PT').selectOption('Ator')
 await page.getByText('Save presenter').click()
 await expect(page.locator('.profileList')).toContainText('Rita')
 await expect(page.getByLabel('Default presenter').locator('option')).toHaveCount(6)
 await page.goto('/')
 await page.getByLabel('Next presenter').click()
 await expect(page.locator('.frontman')).toContainText('Rita')
 await expect(page.locator('.frontman .gabriel')).toHaveAttribute('data-avatar','ines')
 await expect(page.locator('.frontman').getByLabel('Português')).toBeVisible()
 await page.getByLabel('Sound and motion').click()
 await expect(page.getByRole('combobox')).toHaveCount(0)
 await page.keyboard.press('Escape')
 await page.locator('.language').click()
 await page.getByText('Português (Portugal)').click()
 await page.getByLabel('Som e movimento').click()
 await expect(page.locator('.frontman')).toContainText('Rita')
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
 await page.goto('/host')
 await page.reload()
 await page.getByLabel('Default presenter').selectOption({label:'Rita · pt-PT'})
 await page.getByRole('button',{name:'Save defaults'}).click()
 await expect(page.getByRole('status')).toContainText('data/host.json')
 const display=await browser.newPage({baseURL})
 try{
  await display.goto('/')
  await display.locator('.language').click()
  await display.getByText('Português (Portugal)').click()
  await display.getByLabel('Som e movimento').click()
  await expect(display.locator('.frontman')).toContainText('Rita')
 }finally{await display.close()}
 const switches=page.locator('.builtInList').getByRole('switch')
 await expect(switches).toHaveCount(5)
 for(const toggle of await switches.all()){
  await toggle.click()
  await expect(toggle).not.toBeChecked()
 }
 await page.reload()
 await expect(page.getByLabel('Default presenter').locator('option')).toHaveCount(1)
 await expect(page.getByLabel('Default presenter')).toContainText('Rita')
 await page.goto('/')
 await expect(page.locator('.frontman')).toContainText('Rita')
 await expect(page.getByLabel('Next presenter')).toBeDisabled()
 await page.goto('/host')
 const remove=page.getByRole('button',{name:'Delete presenter Rita'})
 page.once('dialog',dialog=>dialog.dismiss())
 await remove.click()
 await expect(remove).toBeVisible()
 page.once('dialog',dialog=>dialog.accept())
 await remove.click()
 await expect(remove).toHaveCount(0)
 await page.reload()
 await expect(page.locator('.profileList article')).toHaveCount(0)
 await expect(page.locator('.openPack')).toContainText('Ator')
 await expect(page.getByRole('switch',{name:'Gabriel'})).toBeChecked()
 await expect(page.getByRole('switch',{name:'Gabriel'})).toBeDisabled()
 await page.getByRole('switch',{name:'Nad'}).click()
 await expect(page.getByRole('switch',{name:'Nad'})).toBeChecked()
 await page.getByRole('switch',{name:'Gabriel'}).click()
 await expect(page.getByLabel('Default presenter')).toHaveValue('Nad')
 await page.goto('/')
 await expect(page.locator('.frontman')).toContainText('Nad')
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
  for(let i=0;i<['ines','amadeu','faisca','bruno'].indexOf(id)+1;i++)await page.getByLabel('Next presenter').click()
  await expect(page.locator('.frontman .gabriel')).toHaveAttribute('data-avatar',id)
  await expect(page.locator('.frontman').getByLabel('Gibberish')).toBeVisible()
 })
}

test('Robot hosts keep gibberish across page language changes',async({page})=>{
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
 await expect(host.locator('.voiced')).toBeVisible()
 await page.keyboard.press('Escape')
 await page.locator('.language').click()
 await page.getByText('Português (Portugal)').click()
 await expect(host).toContainText('Nad')
 await expect(host.getByLabel('Algaraviada')).toBeVisible()
 await page.getByLabel('Som e movimento').click()
 await page.getByText('Ouvir Nad').click()
 await expect(host.locator('.voiced')).toBeVisible()
 await expect(page.locator('body')).not.toHaveAttribute('data-spoken',/.+/)
})

test('Both presenter arrows greet immediately, interrupt playback and respect mute',async({page})=>{
 await page.addInitScript(()=>{
  const start=AudioBufferSourceNode.prototype.start
  const stop=AudioBufferSourceNode.prototype.stop
  AudioBufferSourceNode.prototype.start=function(...args){
   document.body.dataset.starts=String(Number(document.body.dataset.starts||0)+1)
   return start.apply(this,args)
  }
  AudioBufferSourceNode.prototype.stop=function(...args){
   document.body.dataset.stops=String(Number(document.body.dataset.stops||0)+1)
   return stop.apply(this,args)
  }
 })
 await page.goto('/')
 const body=page.locator('body')
 await page.getByLabel('Next presenter').click()
 await expect(body).toHaveAttribute('data-starts','1')
 await page.getByLabel('Previous presenter').press('Enter')
 await expect(body).toHaveAttribute('data-starts','2')
 await expect(body).toHaveAttribute('data-stops','1')
 await page.getByLabel('Sound and motion').click()
 await page.getByRole('button',{name:'Mute',exact:true}).click()
 await page.keyboard.press('Escape')
 await page.getByLabel('Next presenter').click()
 await expect(page.locator('.frontman')).toContainText('Nad')
 await expect(body).toHaveAttribute('data-starts','2')
})

test('Unvoiced profiles stay in the studio and robot choices persist',async({page})=>{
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
 await expect(page.locator('.frontman')).toContainText('Nad')
 await expect(page.locator('.frontman .gabriel>div')).toHaveCSS('background-image',/ines\.png/)
 await expect(page.locator('.frontman svg[aria-label="Gibberish"]')).toBeVisible()
 await page.reload()
 await expect(page.locator('.frontman')).toContainText('Nad')
 await page.getByRole('button',{name:'Sound and motion'}).click()
 await page.getByRole('button',{name:'Preview Nad'}).click()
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
 await create(page,'Alice')
 for(const n of [1,2]){
  await page.locator('input[type=file]').setInputFiles({name:n+'.wav',mimeType:'audio/wav',buffer:tone(n)})
  await button('Save phrase').click()
  await expect(page.locator('.studioTake')).toHaveCount(n)
 }
 await expect(page.locator('.studioList .recorded')).toHaveCount(1)
 await button('Voice packs').click()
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
 await expect(page.getByLabel('Default presenter')).not.toContainText('Alice')
 await expect(page.getByLabel('Default presenter')).not.toContainText('Rui')
 await page.locator('.packCards').getByRole('button',{name:/Alice/}).click()
 await expect(page.locator('.studioTake')).toHaveCount(2)
 await expect(page.locator('.studioList .recorded')).toHaveCount(ids.length-1)
 await page.getByRole('button',{name:/Waiting room/}).click()
 await page.locator('input[type=file]').setInputFiles({name:'lobby.wav',mimeType:'audio/wav',buffer:tone(4)})
 await button('Save phrase').click()
 await button('Voice packs').click()
 await button('New presenter').click()
 await button('Nad').click()
 await page.getByLabel('Presenter name').fill('Alex')
 await page.getByLabel('Voice pack · EN').selectOption('Alice')
 await page.getByLabel('Voice pack · PT').selectOption('Rui')
 await button('Save presenter').click()
 await expect(page.locator('.profileList')).toContainText('Alex')
 await expect(page.getByLabel('Default presenter').locator('option')).toHaveCount(7)
 await page.getByRole('link',{name:'Buzz’a-mos'}).click()
 await button('Next presenter').click()
 await expect(page.locator('.frontman')).toContainText('Alex')
 await expect(page.locator('.frontman').getByLabel('Português')).toBeVisible()
 await expect(page.locator('body')).toHaveAttribute('data-clip',/^[12]$/)
 await page.evaluate(()=>delete document.body.dataset.clip)
 await button('Next presenter').click()
 await expect(page.locator('.frontman')).toContainText('Alex')
 await expect(page.locator('.frontman').getByLabel('English')).toBeVisible()
 await expect(page.locator('body')).toHaveAttribute('data-clip',/^[12]$/)
 await page.reload()
 await expect(page.locator('.frontman').getByLabel('English')).toBeVisible()
 await button('Sound and motion').click()
 const audio=page.locator('body')
 await expect(audio).toHaveAttribute('data-clip',/^[12]$/)
 const first=await audio.getAttribute('data-clip')
 await button('Preview Alex').click()
 await expect(audio).toHaveAttribute('data-clip',first==='1'?'2':'1')
 await button('Preview Alex').click()
 await expect(page.locator('.frontman .voiced')).toBeVisible()
 await page.keyboard.press('Escape')
 await button('Create room').click()
 await expect(audio).toHaveAttribute('data-clip','4')
 await page.goto('/gabriel')
 await page.locator('.packCards').getByRole('button',{name:/Alice/}).click()
 await page.getByRole('button',{name:/Waiting room/}).click()
 await page.getByRole('checkbox').click()
 await expect(page.locator('.studioList .recorded')).toHaveCount(ids.length)
 await button('Voice packs').click()
 await page.locator('.packCards').getByRole('button',{name:/Alice/}).click()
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
  await page.getByRole('button',{name:/Add all to project/}).click()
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
 await page.getByRole('button',{name:/Add all to project/}).click()
 await expect(page.locator('.packSync')).toContainText('All active recordings saved')
 await page.getByRole('button',{name:/Recovery/}).click()
 await expect(page.getByRole('button',{name:'Remove from project'})).toBeEnabled()
 expect(await (await page.request.get('/api/gabriel')).json()).toMatchObject([{pack:'Recovery',scene:'welcome'}])
})

test('Copy an entire pack, retry only missing active takes and exclude other packs',async({page})=>{
 await page.goto('/host')
 await create(page,'Jorge','pt-PT')
 await page.locator('input[type=file]').setInputFiles({name:'one.wav',mimeType:'audio/wav',buffer:tone(1)})
 await page.getByText('Guardar frase',{exact:true}).click()
 await expect(page.locator('.studioTake')).toHaveCount(1)
 await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
  const req=indexedDB.open('buzzamos-gabriel')
  req.onsuccess=()=>{
   const tx=req.result.transaction('takes','readwrite')
   const store=tx.objectStore('takes')
   const rows=store.getAll()
   rows.onsuccess=()=>['lobby','question','buzz','wrong','correct'].forEach((scene,i)=>{
    store.put({...rows.result[0],id:(i+1)+'-1-2-3',scene,enabled:i!==3,pack:i===4?'Other':'Jorge'})
   })
   tx.oncomplete=()=>{req.result.close();resolve()}
   tx.onabort=()=>reject(tx.error)
  }
 }))
 await page.reload()
 await page.getByLabel('Page language').selectOption('pt-PT')
 const card=page.locator('.packCards article').filter({hasText:'Jorge'})
 const add=card.getByRole('button',{name:/Adicionar tudo ao projeto/})
 await expect(add).toContainText('(3)')
 await page.route('**/api/gabriel/pt-PT.question.*',r=>r.fulfill({status:503}),{times:1})
 await add.click()
 await expect(card.getByRole('alert')).toBeVisible()
 await expect(add).toContainText('(2)')
 await add.click()
 await expect(card).toContainText('4 gravações no projeto')
 await expect(add).toHaveCount(0)
 const clips=await (await page.request.get('/api/gabriel')).json()
 expect(clips.map((c:{scene:string})=>c.scene).sort()).toEqual(['buzz','lobby','question','welcome'])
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
 await expect(page.locator('.packCards article')).toHaveCount(2)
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

test('admin logout and contributor voice pack ownership',async({page},info)=>{
 const original=process.env
 const password='local-test-password'
 process.env={...original,BUZZ_ADMIN_PASSWORD:password,BUZZ_CONTRIBUTORS:JSON.stringify([{name:'actor',password,role:'voices'}])}
 const server=await makeApp(0,info.outputPath('accounts.db')).finally(()=>{process.env=original})
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
  const address=server.http.address()
  if(!address||typeof address==='string')throw Error()
  const origin='http://127.0.0.1:'+address.port
  async function login(name:string){
   await page.goto(origin+'/admin')
   await page.getByLabel('Username').fill(name)
   await page.getByLabel('Password').fill(password)
   await page.getByRole('button',{name:'Sign in'}).click()
   await page.getByRole('link',{name:'Host',exact:true}).click()
  }
  await login('admin')
  await create(page,'Admin pack')
  await page.getByRole('button',{name:'Voice packs'}).click()
  await page.getByRole('link',{name:'Admin'}).click()
  await page.getByRole('button',{name:'Log out'}).click()
  await expect(page).toHaveURL(origin+'/')
  await login('actor')
  const adminCard=page.locator('.packCards article').filter({hasText:'Admin pack'})
  await expect(page.locator('.emptyPacks')).toBeVisible()
  await expect(adminCard).toHaveCount(0)
  await create(page,'Spare')
  await page.getByRole('button',{name:'Voice packs'}).click()
  await create(page,'Example')
  const clip=(name:string)=>origin+'/api/gabriel/en.welcome.1-2-3-4.'+Buffer.from(name).toString('hex')+'.wav'
  const wav=Buffer.from('524946462600000057415645666d74201000000001000100c05d000080bb00000200100064617461020000000000','hex')
  expect((await page.request.put(clip('Example'),{headers:{Origin:origin,'X-Gabriel':'1','Content-Type':'audio/wav'},data:wav})).status()).toBe(204)
  await page.getByRole('button',{name:'Voice packs'}).click()
  const card=page.locator('.packCards article').filter({hasText:'Example'})
  const field=page.getByLabel('New pack name')
  for(const width of [1366,360]){
   await page.setViewportSize({width,height:768})
   await card.getByRole('button',{name:'Rename'}).click()
   await expect(field).toBeFocused()
   await expect(field).toHaveValue('Example')
   await expect(field).toHaveCSS('color','rgb(255, 255, 255)')
   await expect(field).toHaveCSS('background-color','rgb(17, 9, 48)')
   await expect(page.locator('.renamePack input + progress')).toBeVisible()
   expect(await field.evaluate(input=>input.getBoundingClientRect().right<=innerWidth)).toBe(true)
   await field.press('Escape')
   await expect(card).toBeVisible()
  }
  await card.getByRole('button',{name:'Rename'}).click()
  await page.getByLabel('New pack name').fill('Updated')
  await page.getByRole('button',{name:'Save',exact:true}).click()
  const updated=page.locator('.packCards article').filter({hasText:'Updated'})
  await expect(updated).toBeVisible()
  expect(await (await page.request.get(clip('Updated'))).body()).toEqual(wav)
  expect((await page.request.get(clip('Example'))).status()).toBe(404)
  page.once('dialog',dialog=>dialog.accept())
  await updated.getByRole('button',{name:'Delete'}).click()
  await expect(updated).toHaveCount(0)
  expect((await page.request.get(clip('Updated'))).status()).toBe(404)
  await page.reload()
  await expect(page.locator('.openPack')).toHaveText(/Spare/)
  await expect(adminCard).toHaveCount(0)
  await page.getByRole('link',{name:'Admin'}).click()
  await page.getByRole('button',{name:'Log out'}).click()
  await expect(page).toHaveURL(origin+'/')
  await login('admin')
  await expect(adminCard).toContainText('Created by admin')
  await expect(page.locator('.packCards article').filter({hasText:'Spare'})).toContainText('Created by actor')
 }finally{await server.close()}
})
