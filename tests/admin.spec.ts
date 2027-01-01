import {expect,test} from '@playwright/test'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {makeApp} from '../server/app'
import {defaultGame,modes,standardRound,type HostState} from '../shared'
import {io} from 'socket.io-client'
import sharp from 'sharp'

function sponsorWav(seconds:number){
  const size=8000*seconds
  const wav=Buffer.alloc(44+size)
  wav.write('RIFF');wav.writeUInt32LE(36+size,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(8000,28)
  wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);wav.write('data',36);wav.writeUInt32LE(size,40);wav.fill(128,44)
  return {name:'take.wav',mimeType:'audio/wav',buffer:wav}
}

test('sponsor break preview works before upload, replays and preserves the draft',async({page},info)=>{
 const editor=await start(info.outputPath('sample.db'))
 try{
  await page.goto(editor.origin+'/sponsors')
  await page.evaluate(()=>{speechSynthesis.speak=()=>{document.body.dataset.spoken='yes'}})
  await page.getByRole('button',{name:'Preview sponsor break'}).click()
  await expect(page.locator('.spotPreview .scene')).toBeVisible()
  await expect(page.locator('.spotSample')).toContainText('Your ad here')
  await expect(page.locator('.spotHost .gabriel')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button',{name:'New sponsor'}).click()
  const name=page.getByLabel('Name',{exact:true})
  await name.fill('Draft sponsor')
  await page.getByLabel('Skip after (s)').fill('0')
  await page.getByRole('button',{name:'Preview',exact:true}).click()
  await expect(page.locator('.spotTitle')).toContainText('Draft sponsor')
  await page.getByRole('button',{name:'Skip & continue'}).click()
  await expect(page.locator('.spotTitle h1')).toHaveText('Back to the game!')
  await page.getByRole('button',{name:'Replay'}).click()
  await expect(page.locator('.spotSample')).toBeVisible()
  await page.getByRole('button',{name:'Close preview'}).click()
  await expect(name).toHaveValue('Draft sponsor')
  expect(await page.locator('body').getAttribute('data-spoken')).toBeNull()
 }finally{await editor.close()}
})

test('sponsor recorder reviews, retries and saves a take alongside GIF media',async({page},info)=>{
 const editor=await start(info.outputPath('recorder.db'))
 try{
  await page.goto(editor.origin+'/sponsors')
  await page.evaluate(()=>{
   const context=new AudioContext()
   const source=context.createConstantSource()
   source.offset.value=0
   source.start()
   navigator.mediaDevices.getUserMedia=async()=>{
    await context.resume()
    const output=context.createMediaStreamDestination()
    source.connect(output)
    output.stream.getAudioTracks()[0].addEventListener('ended',()=>source.disconnect(output))
    return output.stream
   }
  })
  await expect(page.locator('#spotFormats')).toContainText('1920 × 1080')
  await page.getByRole('button',{name:'New sponsor'}).click()
  await page.getByLabel('Name',{exact:true}).fill('GIF test')
  await page.getByLabel('Media',{exact:true}).setInputFiles({
   name:'test.gif',mimeType:'image/gif',buffer:Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==','base64')
  })
  await expect(page.locator('.spotDetails')).toContainText('GIF · 1 × 1 px · 1 KB')
  await page.getByRole('combobox',{name:'Campaign',exact:true}).selectOption({label:'GIF test'})
  await expect(page.locator('.spotPhrases section')).toHaveCount(2)
  const speaker=page.getByRole('combobox',{name:'Presenter'})
  await speaker.selectOption('Nad')
  await page.getByRole('region',{name:'Introduction'}).getByRole('button',{name:'Record',exact:true}).click()
  const dialog=page.getByRole('dialog')
  await expect(dialog).toContainText('GIF test')
  await expect(dialog.getByText(/Stop · 0\.[3-9]/)).toBeVisible()
  await dialog.getByRole('button',{name:/Stop/}).click()
  await expect(dialog.locator('audio')).toHaveJSProperty('readyState',4)
  await dialog.getByText('Record again').click()
  await dialog.getByText('Cancel').click()
  await expect(page.locator('audio')).toHaveCount(0)
  await page.getByRole('region',{name:'Back to the game'}).getByRole('button',{name:'Record',exact:true}).click()
  await expect(dialog.getByText(/Stop · 0\.[3-9]/)).toBeVisible()
  await dialog.getByRole('button',{name:/Stop/}).click()
  await dialog.getByRole('button',{name:'Use recording'}).click()
  await expect(dialog).not.toBeVisible()
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.reload()
  await expect(page.locator('.spotDetails')).toContainText('GIF · 1 × 1 px')
  await expect(page.locator('summary')).toContainText('Other recordings (1)')
  await page.getByRole('combobox',{name:'Campaign',exact:true}).selectOption({label:'GIF test'})
  await expect(speaker).toHaveValue('Nad')
  await expect(page.locator('audio')).toHaveJSProperty('readyState',4)
  await page.getByRole('button',{name:'Preview',exact:true}).click()
  await expect(page.locator('.spotScreen img')).toHaveJSProperty('naturalWidth',1)
  await expect(page.locator('.spotHost .gabriel')).toHaveAttribute('data-avatar','ines')
  await page.keyboard.press('Escape')
  page.once('dialog',d=>d.accept())
  await page.getByRole('button',{name:/Delete Nad/}).click()
  await expect(page.locator('audio')).toHaveCount(0)
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.reload()
  await expect(page.locator('.spotDetails')).toBeVisible()
  await expect(page.locator('audio')).toHaveCount(0)
 }finally{await editor.close()}
})

test('sponsor editor, preview and solo break share a skippable presenter page',async({page},info)=>{
 const editor=await start(info.outputPath('sponsor.db'))
 try{
  const timing=await page.request.put(editor.origin+'/api/game_config/point',{
   headers:{'X-Game-Config':'1',Origin:editor.origin},
   data:{...defaultGame('point'),previewMs:100,intervalMs:0,revealMs:500}
  })
  expect(timing.ok()).toBeTruthy()
  await page.goto(editor.origin+'/sponsors')
  await page.getByRole('combobox',{name:'Presenter'}).selectOption('Amadeu')
  await page.getByLabel('Enabled').check()
  await page.getByLabel('Frequency').selectOption('custom')
  await page.getByLabel('After rounds').fill('1')
  await page.getByRole('button',{name:'New sponsor'}).click()
  await page.getByLabel('Name',{exact:true}).fill('Test campaign')
  const link=page.getByLabel('Sponsor link (optional)')
  await link.fill('javascript:alert(1)')
  await expect(link).toHaveJSProperty('willValidate',true)
  expect(await link.evaluate((el:HTMLInputElement)=>el.checkValidity())).toBe(false)
  await link.fill(editor.origin+'/health')
  await page.getByLabel('Media',{exact:true}).setInputFiles('public/sky.png')
  const preview=page.getByRole('button',{name:'Preview',exact:true})
  await expect(preview).toBeVisible()
  await page.getByLabel('Skip after (s)').fill('2')
  await page.getByLabel('Upload Back to the game').setInputFiles(sponsorWav(3))
  await expect(page.locator('audio')).toHaveCount(1)
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await expect(page.locator('article')).toContainText('Link clicks 0')
  const visit=async()=>{
   const tab=page.waitForEvent('popup')
   await page.locator('.spotDestination').click()
   const target=await tab
   await expect(target).toHaveURL(editor.origin+'/health')
   await target.close()
  }
  await preview.click()
  await expect(page.locator('.spotHost .gabriel')).toBeVisible()
  await expect(page.locator('.spotScreen img')).toHaveJSProperty('complete',true)
  await expect(page.locator('.spotDestination')).toHaveAttribute('href',editor.origin+'/health')
  await visit()
  await page.goto(editor.origin+'/')
  await page.getByRole('button',{name:'Play solo'}).click()
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('button',{name:'Start game'}).click()
  for(let n=1;n<=5;n++){
   await expect(page.locator('.display.answer .soloMeta span')).toHaveText('Question '+n+'/5')
   await page.locator('.soloButtons button').first().click()
  }
  await expect(page.locator('.spotStage button')).toBeDisabled()
  await expect(page.locator('.spotHost .gabriel')).toHaveAttribute('data-avatar','amadeu')
  await page.screenshot({path:info.outputPath('sponsor.png')})
  await visit()
  await visit()
  await page.getByRole('button',{name:'Skip & continue'}).click()
  await expect(page.locator('.spotTitle h1')).toHaveText('Back to the game!')
  const mouth=page.locator('.spotHost .gabriel.talk>div')
  await expect(mouth).toHaveCSS('animation-name','previewTalk')
  await page.waitForTimeout(1850)
  await expect(mouth).toBeVisible()
  await expect(page.getByRole('button',{name:'Continue',exact:true})).toBeVisible()
  await page.goto(editor.origin+'/sponsors')
  await expect(page.locator('article')).toContainText('Skipped 1')
  await expect(page.locator('article')).toContainText('Link clicks 2')
  await expect(link).toHaveValue(editor.origin+'/health')
 }finally{await editor.close()}
})

test('sponsor preview plays a short video with dedicated audio and exits on video end',async({page},info)=>{
 const editor=await start(info.outputPath('video.db'))
 try{
  await page.goto(editor.origin+'/sponsors')
  await page.getByRole('button',{name:'New sponsor'}).click()
  const bytes=await page.evaluate(async()=>{
   const canvas=document.createElement('canvas')
   const ctx=canvas.getContext('2d')!
   const stream=canvas.captureStream(12)
   const recorder=new MediaRecorder(stream,{mimeType:'video/webm'})
   const file=new Promise<Blob>(resolve=>recorder.ondataavailable=e=>resolve(e.data))
   recorder.start()
   for(let i=0;i<18;i++){
    ctx.fillRect(i*10,0,10,50)
    await new Promise(resolve=>setTimeout(resolve,90))
   }
   recorder.stop()
   return Array.from(new Uint8Array(await (await file).arrayBuffer()))
  })
  await page.getByLabel('Media',{exact:true}).setInputFiles({name:'spot.webm',mimeType:'video/webm',buffer:Buffer.from(bytes)})
  const preview=page.getByRole('button',{name:'Preview',exact:true})
  await expect(preview).toBeEnabled()
  await page.getByLabel('Upload Introduction',{exact:true}).setInputFiles(sponsorWav(1))
  await expect(page.locator('audio')).toHaveCount(1)
  await page.getByLabel('Upload Back to the game').setInputFiles(sponsorWav(3))
  await expect(page.locator('audio')).toHaveCount(2)
  await page.evaluate(()=>{
   const play=HTMLMediaElement.prototype.play
   HTMLMediaElement.prototype.play=function(){
    if(this instanceof HTMLAudioElement)document.documentElement.dataset.take=this.src
    return play.call(this)
   }
  })
  await preview.click()
  await expect(page.locator('.spotScreen video')).toHaveJSProperty('paused',false)
  await expect(page.locator('html')).toHaveAttribute('data-take',/sponsor-media.*wav$/)
  await expect(page.locator('.spotTitle h1')).toHaveText('Back to the game!')
  await expect(page.locator('.spotHost .talk')).toBeVisible()
  await page.waitForTimeout(1850)
  await expect(page.locator('.spotHost .talk')).toBeVisible()
  await expect(preview).toBeVisible()
 }finally{await editor.close()}
})

test('sponsor phone link opens separately and skip dismisses only this phone',async({page},info)=>{
 const site=await start(info.outputPath('mobile.db'))
 const host=io(site.origin,{transports:['websocket']})
 const player=io(site.origin,{transports:['websocket']})
 let state:HostState
 host.on('host',data=>state=data)
 try{
  await page.goto(site.origin+'/sponsors')
  await page.getByLabel('Enabled').check()
  await page.getByLabel('Frequency').selectOption('custom')
  await page.getByLabel('After rounds').fill('1')
  await page.getByRole('button',{name:'New sponsor'}).click()
  await page.getByLabel('Name',{exact:true}).fill('Coffee shop')
  await page.getByLabel('Sponsor link (optional)').fill(site.origin+'/health')
  await page.getByLabel('Skip after (s)').fill('3')
  await page.getByLabel('Duration (s)').fill('20')
  await page.getByLabel('Media',{exact:true}).setInputFiles('public/sky.png')
  await expect(page.locator('.spotDetails')).toContainText('PNG')
  await page.getByLabel('Duration (s)').fill('20')
  await page.getByRole('button',{name:'Save',exact:true}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  const send=async(socket:typeof host,cmd:object)=>{
   const reply=await socket.timeout(4000).emitWithAck('cmd',cmd)
   expect(reply.ok,reply.error).toBe(true)
   return reply
  }
  const {code}=await send(host,{type:'create',lang:'en'})
  const rounds=Array(3).fill({...standardRound('point'),category:'geography',count:1})
  await send(host,{type:'settings',settings:{lang:'en',teams:0,rounds}})
  const png=await sharp({create:{width:8,height:8,channels:3,background:'red'}}).png().toBuffer()
  const {token}=await send(player,{type:'join',code,name:'Sam',avatar:'data:image/png;base64,'+png.toString('base64'),team:0})
  await send(player,{type:'ready',ready:true})
  await expect.poll(()=>state.canStart).toBe(true)
  await send(host,{type:'start',phaseId:state!.phaseId})
  await send(player,{type:'ok',phaseId:state!.phaseId})
  await expect.poll(()=>state.phase,{timeout:10000}).toBe('answer')
  await send(player,{type:'answer',choice:0,phaseId:state!.phaseId})
  await page.evaluate(({code,token})=>localStorage.setItem('phone-'+code,token),{code,token})
  player.disconnect()
  await page.setViewportSize({width:360,height:740})
  await page.goto(site.origin+'/join?code='+code)
  const popup=page.getByRole('dialog',{name:'Coffee shop'})
  await expect(popup).toBeVisible({timeout:18000})
  await expect(popup.getByRole('button')).toBeDisabled()
  const tab=page.waitForEvent('popup')
  await popup.getByRole('link').click()
  const sponsor=await tab
  await expect(sponsor).toHaveURL(site.origin+'/health')
  await sponsor.close()
  await popup.getByRole('button',{name:'Skip',exact:true}).click()
  await expect(popup).toBeHidden()
  await expect(page.getByText('Commercial break')).toBeVisible()
  expect(state!.phase).toBe('sponsor')
  await send(host,{type:'sponsorClick',phaseId:crypto.randomUUID()})
  await page.goto(site.origin+'/sponsors')
  await expect(page.locator('article')).toContainText('Link clicks 1')
 }finally{host.disconnect();player.disconnect();await site.close()}
})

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
 for(const [name,title] of [['Game history','Game history'],['Host','Host'],['Library','Question library'],['Import','Import'],['Game config','Game config']]){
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

test('Game config persists bilingual settings per mode and applies them to new rooms and solo games',async({page,request},info)=>{
 const db=info.outputPath('game.db')
 const editor=await start(db)
 const en='Choose the matching colour for 1,000 points.'
 const pt='Escolhe a cor certa e ganha mil pontos.'
 const game=page.getByRole('combobox',{name:'Game',exact:true})
 const save=page.getByRole('button',{name:'Save changes'})
 try{
  await page.goto(editor.origin+'/game_config')
  await expect(game.locator('option')).toHaveCount(Object.keys(modes).length+1)
  await page.getByLabel('Time per question').fill('8')
  await page.getByLabel('Delay before options').fill('0.4')
  await page.getByLabel('Time between options').fill('3')
  await expect(save).toBeDisabled()
  await page.getByLabel('Time between options').fill('1.5')
  await page.getByLabel('Answer reading time').fill('6')
  await page.getByRole('textbox',{name:'English'}).fill(en)
  await page.getByRole('textbox',{name:'Português (Portugal)'}).fill(pt)
  await save.click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.screenshot({path:info.outputPath('game-config.png'),fullPage:true})
  await game.selectOption('speed')
  await expect(page.getByLabel('Time per question')).toHaveValue('12')
  await page.getByLabel('Time per question').fill('15')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await game.selectOption('bomb')
  await expect(page.getByLabel('Time per question')).toBeDisabled()
  await page.setViewportSize({width:360,height:740})
  await page.getByRole('button',{name:'PT',exact:true}).click()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
  await page.screenshot({path:info.outputPath('game-config-pt.png'),fullPage:true})
  await page.goto(editor.origin+'/modes')
  await expect(page.getByText(pt,{exact:true})).toBeVisible()
  const saved=JSON.parse(readFileSync(info.outputPath('game_config.json'),'utf8'))
  expect(saved).toMatchObject({point:{seconds:8,previewMs:400,intervalMs:1500,revealMs:6000,explanation:{en,'pt-PT':pt}},speed:{seconds:15}})
 }finally{await editor.close()}

 const server=await start(db)
 try{
  await page.setViewportSize({width:1366,height:768})
  await page.goto(server.origin+'/game_config')
  await expect(page.getByLabel('Time per question')).toHaveValue('8')
  await page.goto(server.origin)
  await page.getByRole('button',{name:'Create room'}).click()
  await page.getByRole('button',{name:/^Casual/}).click()
  await page.getByRole('button',{name:'Game settings'}).click()
  await expect(page.getByLabel('Seconds').first()).toHaveValue('8')
  await expect(page.getByLabel('Seconds').last()).toHaveValue('15')
  await expect(page.getByRole('dialog')).toContainText(en)
  await page.getByRole('combobox',{name:'Mode',exact:true}).first().selectOption('speed')
  await expect(page.getByLabel('Seconds').first()).toHaveValue('15')
  await page.goto(server.origin)
  await page.getByRole('button',{name:'Play solo'}).click()
  await page.getByLabel('Player name').fill('Alex')
  await page.getByRole('button',{name:'Start game'}).click()
  await expect(page.locator('.soloQuestion p')).toHaveText(en)
  await expect(page.locator('.soloButtons button').first()).toBeEnabled()
  await expect(page.locator('.soloButtons button').last()).toBeDisabled()
  await page.locator('.soloButtons button').first().click()
  await expect(page.locator('.soloButtons .correct')).toHaveCount(1)
  await page.goto(server.origin+'/game_config')
  await page.getByRole('button',{name:'Restore defaults'}).click()
  await save.click()
  await expect(page.getByRole('status')).toContainText('Saved')
  const headers={'X-Game-Config':'1'}
  const response=await request.get(server.origin+'/api/game_config',{headers})
  expect(await response.json()).toEqual({speed:{...defaultGame('speed'),seconds:15}})
 }finally{await server.close()}
})

test('Points are saved per mode and automatic explanations respect custom text',async({page},info)=>{
 const server=await start(info.outputPath('points.db'))
 try{
  await page.goto(server.origin+'/game_config')
  await page.getByRole('button',{name:'PT',exact:true}).click()
  const game=page.getByRole('combobox',{name:'Jogo',exact:true})
  const points=page.getByRole('spinbutton',{name:'Pontos',exact:true})
  const save=page.getByRole('button',{name:'Guardar alterações'})
  await expect(points).toHaveValue('1000')
  await game.selectOption('hit')
  await expect(points).toHaveValue('100')
  await page.getByRole('textbox',{name:'English'}).fill('Earn points for a correct answer.')
  await points.fill('375')
  const deduction=page.getByLabel('Pontos a descontar')
  const status=page.getByLabel('Estado do modo')
  await deduction.fill('75')
  await status.selectOption('inactive')
  await expect(page.getByRole('textbox',{name:'Português (Portugal)'})).toHaveValue(/375/)
  await expect(page.getByRole('textbox',{name:'English'})).toHaveValue('Earn points for a correct answer.')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Guardado')
  await page.reload()
  await expect(points).toHaveValue('1000')
  await game.selectOption('hit')
  await expect(points).toHaveValue('375')
  await expect(deduction).toHaveValue('75')
  await expect(status).toHaveValue('inactive')
  await page.screenshot({path:info.outputPath('points.png'),fullPage:true})
  await page.getByRole('button',{name:'Repor predefinições'}).click()
  await expect(deduction).toHaveValue('0')
  await expect(status).toHaveValue('active')
  await expect(points).toHaveValue('100')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Guardado')
  await game.selectOption('final')
  await expect(points).toHaveCount(0)
 }finally{await server.close()}
})

test('Game config saves fuse limits and Time Bank speed',async({page},info)=>{
 const server=await start(info.outputPath('timing.db'))
 try{
  await page.goto(server.origin+'/game_config')
  const game=page.getByRole('combobox',{name:'Game',exact:true})
  const save=page.getByRole('button',{name:'Save changes'})
  await game.selectOption('snap')
  await expect(page.getByLabel('Time per question')).toHaveValue('30')
  await expect(page.getByLabel('Time per question')).toHaveAttribute('min','30')
  await expect(page.getByLabel('Time between options')).toHaveValue('0.9')
  await game.selectOption('bomb')
  const min=page.getByLabel('Minimum fuse'),max=page.getByLabel('Maximum fuse')
  await expect(min).toHaveValue('20')
  await expect(max).toHaveValue('60')
  await min.fill('70')
  await expect(save).toBeDisabled()
  await max.fill('80')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await game.selectOption('final')
  const speed=page.getByLabel('Clock speed')
  await expect(speed).toHaveValue('125')
  const rate=page.getByLabel('Points per second')
  const penalty=page.getByLabel('Seconds deducted')
  await expect(rate).toHaveValue('100')
  await expect(penalty).toHaveValue('10')
  await rate.fill('250')
  await penalty.fill('4')
  await expect(page.getByRole('textbox',{name:'English'})).toHaveValue(/250 points.*4 extra seconds/)
  await expect(page.getByRole('textbox',{name:'Português'})).toHaveValue(/250 pontos.*4 segundos/)
  await speed.fill('150')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.reload()
  await game.selectOption('final')
  await expect(speed).toHaveValue('150')
  await expect(rate).toHaveValue('250')
  await expect(penalty).toHaveValue('4')
  await page.getByRole('button',{name:'Restore defaults'}).click()
  await expect(rate).toHaveValue('100')
  await expect(penalty).toHaveValue('10')
  await save.click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await game.selectOption('bomb')
  await expect(min).toHaveValue('70')
  await expect(max).toHaveValue('80')
 }finally{await server.close()}
})

test('Preview uses unsaved timings for one question and preserves the draft without creating a room',async({page},info)=>{
 const writes:string[]=[]
 page.on('request',r=>{if(r.method()!=='GET'||r.url().includes('socket.io'))writes.push(r.url())})
 await page.clock.install({time:new Date('2026-01-01T10:00:00Z')})
 await page.goto('/game_config')
 const preview=page.getByRole('button',{name:'Preview',exact:true})
 await page.getByLabel('Time per question').fill('4')
 await page.getByLabel('Delay before options').fill('1')
 await page.getByLabel('Time between options').fill('2')
 await expect(preview).toBeDisabled()
 await page.getByLabel('Time between options').fill('0.5')
 await page.getByLabel('Answer reading time').fill('2.05')
 const explanation='Test the question before saving.'
 await page.getByRole('textbox',{name:'English'}).fill(explanation)
 await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'))
 const response=page.waitForResponse(r=>r.url().endsWith('/api/game_config/sample/point?lang=en'))
 await preview.click()
 const sample=await (await response).json()
 const dialog=page.getByRole('dialog',{name:'Point Builder'})
 const phase=(id:string)=>expect(dialog.locator('[data-phase]')).toHaveAttribute('data-phase',id)
 const choices=dialog.locator('button.choice')
 await phase('preview')
 await expect(dialog).toContainText(explanation)
 await expect(dialog).toContainText(sample.text)
 await expect(dialog.locator('.sampleStages b').last()).toHaveText('2.05 s')
 await page.clock.runFor(975)
 await expect(choices).toHaveCount(0)
 await page.clock.runFor(25)
 await phase('answer')
 await expect(choices).toHaveCount(1)
 await page.clock.runFor(500)
 await expect(choices).toHaveCount(2)
 await dialog.getByRole('button',{name:'Pause'}).click()
 await page.clock.runFor(6000)
 await expect(choices).toHaveCount(2)
 await expect(choices.first()).toBeDisabled()
 await dialog.getByRole('button',{name:'Resume'}).click()
 await page.clock.runFor(1000)
 await expect(choices).toHaveCount(4)
 await page.screenshot({path:info.outputPath('preview.png')})
 await choices.nth(sample.correct).click()
 await phase('reveal')
 await expect(dialog.locator('.correct')).toContainText(sample.options[sample.correct])
 await expect(dialog).toContainText(sample.explanation)
 await page.clock.runFor(2025)
 await phase('reveal')
 await page.clock.runFor(25)
 await phase('done')
 await expect(choices).toHaveCount(0)
 await dialog.getByRole('button',{name:'Replay'}).click()
 await phase('preview')
 await expect(dialog).toContainText(sample.text)
 await page.clock.runFor(4975)
 await phase('answer')
 await page.clock.runFor(25)
 await phase('reveal')
 await expect(dialog).toContainText('Time’s up!')
 await page.keyboard.press('Escape')
 await expect(dialog).toHaveCount(0)
 await expect(page.getByRole('textbox',{name:'English'})).toHaveValue(explanation)
 await expect(page.getByLabel('Time per question')).toHaveValue('4')
 await expect(page.getByRole('status')).toContainText('Unsaved changes')
 await expect(page).toHaveURL(/\/game_config$/)
 expect(writes).toEqual([])
})

test('Countdown preview animates the prize each second down to zero',async({page})=>{
 await page.clock.install({time:new Date('2026-01-01T10:00:00Z')})
 await page.goto('/game_config')
 await page.getByRole('combobox',{name:'Game',exact:true}).selectOption('countdown')
 await page.getByLabel('Points',{exact:true}).fill('800')
 await page.getByLabel('Delay before options').fill('0')
 await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'))
 await page.getByRole('button',{name:'Preview',exact:true}).click()
 const prize=page.locator('.countdownPrize b')
 await expect(prize).toHaveText('800 pts')
 await page.clock.runFor(1000)
 await expect(prize).toHaveText('720 pts')
 await expect(prize).toHaveCSS('animation-name','prizeDrop')
 await page.clock.runFor(9250)
 await expect(prize).toHaveText('0 pts')
})

test('Leap preview shows full answers from the start and accepts D at the first opportunity',async({page})=>{
 await page.clock.install({time:new Date('2026-01-01T10:00:00Z')})
 await page.goto('/game_config')
 await page.getByRole('combobox',{name:'Game',exact:true}).selectOption('leap')
 await page.getByRole('spinbutton',{name:'Reading time',exact:true}).fill('1')
 await page.getByLabel('Time between stages').fill('0.5')
 await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'))
 const response=page.waitForResponse(r=>r.url().endsWith('/api/game_config/sample/leap?lang=en'))
 await page.getByRole('button',{name:'Preview',exact:true}).click()
 const sample=await (await response).json()
 const dialog=page.getByRole('dialog')
 const buttons=dialog.locator('button.choice')
 const texts=dialog.locator('.sampleBoard h3,button.choice b')
 const full=[sample.text,...sample.options]
 const partial=(step:number)=>[Array.from(sample.text).slice(0,Math.ceil(Array.from(sample.text).length*step/5)).join('')+'…',...sample.options]
 await expect(texts).toHaveText(partial(1))
 await expect(buttons.last()).toBeDisabled()
 await page.clock.runFor(1000)
 await expect(texts).toHaveText(partial(2))
 await expect(dialog.locator('button.choice:enabled')).toHaveCount(4)
 await buttons.last().click()
 await expect(texts).toHaveText(full)
 await expect(buttons.last()).toHaveClass(/selected/)
})

test('Portuguese preview supports picture reels, progressive frames and mobile controls',async({page},info)=>{
 await page.setViewportSize({width:360,height:740})
 await page.goto('/game_config')
 await page.getByRole('button',{name:'PT',exact:true}).click()
 const game=page.getByRole('combobox',{name:'Jogo',exact:true})
 await game.selectOption('visual')
 await page.getByRole('button',{name:'Pré-visualizar'}).click()
 const dialog=page.getByRole('dialog',{name:modes.visual[1]})
 await expect(dialog.locator('img')).toBeVisible()
 expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true)
 await page.screenshot({path:info.outputPath('preview-pt.png')})
 await dialog.getByRole('button',{name:'Responder'}).click()
 await expect(dialog.locator('.sampleTarget')).toBeVisible()
 await dialog.getByRole('button',{name:'Voltar às definições'}).click()
 await game.selectOption('pixel')
 await page.getByLabel('Espera pelas opções').fill('0')
 await page.getByRole('button',{name:'Pré-visualizar'}).click()
 const picture=page.getByRole('dialog').locator('img')
 await expect(picture).toBeVisible()
 const initial=await picture.getAttribute('src')
 await expect.poll(()=>picture.getAttribute('src')).not.toBe(initial)
 await page.getByRole('button',{name:'Fechar pré-visualização'}).click()
 await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Game config rejects unknown modes, invalid times, missing translations and untrusted writes',async({request,baseURL})=>{
 const headers={Origin:baseURL!,'X-Game-Config':'1'}
 const path='/api/game_config/point'
 expect((await request.get('/api/game_config/sample/unknown?lang=en',{headers})).status()).toBe(400)
 expect((await request.get('/api/game_config/sample/speed?lang=xx',{headers})).status()).toBe(400)
 expect((await request.get('/api/game_config/sample/point?lang=en')).status()).toBe(403)
 for(const id of ['snap','visual','steal'] as const){
  const config=defaultGame(id)
  for(const patch of [{seconds:29},{intervalMs:5001}]){
   expect((await request.put('/api/game_config/'+id,{headers,data:{...config,...patch}})).status()).toBe(400)
  }
 }
 const data=defaultGame('point')
 expect((await request.put(path,{data})).status()).toBe(403)
 expect((await request.put('/api/game_config/unknown',{headers,data})).status()).toBe(400)
 for(const patch of [{pointsPerSecond:0},{pointsPerSecond:1.5},{wrongAnswerSeconds:-1},{wrongAnswerSeconds:601}]){
  expect((await request.put('/api/game_config/final',{headers,data:{...defaultGame('final'),...patch}})).status()).toBe(400)
 }
 for(const patch of [{pointsPerSecond:200},{wrongAnswerSeconds:0},{points:-1},{points:0.5},{points:100001},{seconds:0},{seconds:61},{previewMs:-1},{revealMs:0},{intervalMs:3001},{explanation:{en:' '}}]){
  expect((await request.put(path,{headers,data:{...data,...patch}})).status()).toBe(400)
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
   await display.addInitScript(()=>{
    localStorage.setItem('selectedPresenter','Hugo')
    localStorage.setItem('presenterDefault','Gabriel')
   })
   await display.goto(game.origin)
   await expect(display.locator('.frontman')).toContainText('Nad')
   await expect(display.getByRole('link',{name:'Admin'})).toHaveCount(0)
   await expect(display.getByRole('button',{name:'Debug'})).toHaveCount(0)
   await expect(display.getByRole('button',{name:'Create room'})).toBeEnabled()
   const headers={Origin:game.origin,'X-Library':'1','X-Host':'1','X-Gabriel':'1','X-Game-Config':'1'}
   const asset=readFileSync('dist-admin/admin.html','utf8').match(/src="(\/admin-assets\/[^"]+)"/)![1]
   for(const path of ['/admin','/Host/','/library','/import','/game_config','/gabriel','/presenter','/admin.html',asset,'/Buzzamos-Creator.zip']){
    expect((await request.get(game.origin+path,{maxRedirects:0})).status(),path).toBe(404)
   }
   for(const path of ['/api/library','/api/library/import']){
    expect((await request.get(game.origin+path,{headers})).status()).toBe(403)
    expect((await request.post(game.origin+path,{headers})).status()).toBe(403)
   }
   expect((await request.put(game.origin+'/api/host',{headers,data:{}})).status()).toBe(403)
   expect((await request.get(game.origin+'/api/game_config',{headers})).status()).toBe(403)
   expect((await request.get(game.origin+'/api/game_config/sample/point?lang=en',{headers})).status()).toBe(403)
   expect((await request.put(game.origin+'/api/game_config/point',{headers,data:{}})).status()).toBe(403)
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
  const headers={Origin:baseURL!,'X-Host':'1','X-Library':'1','X-Game-Config':'1',...extra}
  for(const path of ['/admin','/host','/library','/import','/game_config','/gabriel','/presenter','/Buzzamos-Creator.zip']){
   expect((await request.get(path,{headers,maxRedirects:0})).status(),path).toBe(404)
  }
  expect((await request.get('/api/library',{headers})).status()).toBe(403)
  expect((await request.get('/api/game_config',{headers})).status()).toBe(403)
  expect((await request.get('/api/game_config/sample/point?lang=en',{headers})).status()).toBe(403)
  expect((await request.put('/api/game_config/point',{headers,data:{}})).status()).toBe(403)
  expect((await request.put('/api/host',{headers,data:{}})).status()).toBe(403)
 }
 expect((await request.get('/Buzzamos-Creator.zip')).status()).toBe(200)
 const headers={Origin:baseURL!,'X-Host':'1'}
 expect((await request.put('/api/host',{headers,data:{presenter:'unknown',profiles:[],voices:{en:'','pt-PT':''}}})).status()).toBe(400)
})

test('Question rotation is configurable from Admin',async({page})=>{
 await page.goto('/admin')
 await page.getByRole('link',{name:'Question rotation'}).click()
 const field=page.getByRole('spinbutton')
 await expect(field).toHaveValue('3')
 await field.fill('5')
 await page.getByRole('button',{name:'Save',exact:true}).click()
 await expect(page.getByRole('status')).toContainText('Saved')
 await page.reload()
 await expect(field).toHaveValue('5')
 await page.getByRole('checkbox').check()
 await page.getByRole('searchbox').fill('Picture ·')
 await expect(page.locator('tbody tr').first()).toContainText('Picture ·')
 await page.setViewportSize({width:360,height:740})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(360)
})

test('Game history pages show 30 newest games and player scores on hover or focus',async({page},info)=>{
 const file=info.outputPath('history.db')
 const editor=await start(file)
 try{
  const {DatabaseSync}=await import('node:sqlite')
  const db=new DatabaseSync(file)
  try{
   const insert=db.prepare('INSERT INTO result VALUES(?,?,?,?,?)')
   const now=Date.now()
   const players=[{name:'Ana',score:50,rank:1},{name:'Sam',score:200,rank:2},{name:'Leo',score:200,rank:3}]
   for(let i=0;i<31;i++){
    const ended=now-i*60000
    insert.run(String(i),'host',ended,JSON.stringify({code:'ROOM'+String(i).padStart(2,'0'),players}),JSON.stringify({startedAt:ended-30000}))
   }
  }finally{db.close()}
  await page.goto(editor.origin+'/game-history')
  const rows=page.locator('tbody tr')
  await expect(rows).toHaveCount(30)
  await expect(rows.first()).toContainText('ROOM00')
  await expect(rows.last()).toContainText('ROOM29')
  const count=rows.first().getByRole('button')
  await count.hover()
  const scores=page.getByRole('region',{name:'Player scores'})
  await expect(scores.locator('li')).toHaveText([/Sam.*200 pts/,/Leo.*200 pts/,/Ana.*50 pts/])
  await page.keyboard.press('Escape')
  await expect(scores).toBeHidden()
  await page.getByRole('button',{name:'Older'}).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('ROOM30')
  await expect(page.getByRole('button',{name:'Older'})).toBeDisabled()
  await count.focus()
  await expect(scores).toBeVisible()
  await page.getByRole('button',{name:'Newer'}).click()
  await expect(rows).toHaveCount(30)
 }finally{await editor.close()}
})

test('Game history shows elapsed time and host country',async({page})=>{
 await page.route('**/api/game-history?*',route=>route.fulfill({json:{more:false,games:[
  {code:'ABCD',startedAt:1700000000000,duration:3723000,players:4,modes:['point'],origin:'PT'},
  {code:'EFGH',startedAt:1699990000000,duration:55000,players:1,modes:['speed'],origin:null}
 ]}}))
 await page.goto('/game-history')
 const row=page.getByRole('row').filter({hasText:'ABCD'})
 await expect(row).toContainText('01:02:03')
 await expect(row).toContainText('Portugal')
 await expect(row).toContainText('Point Builder')
 await expect(page.getByText('Unknown')).toBeVisible()
})

test('Speech bubble saves, rotates and can be hidden',async({page,request},info)=>{
 const db=info.outputPath('messages.db')
 let game=await start(db)
 try{
  await page.goto(game.origin+'/admin')
  await page.getByRole('link',{name:'Speech bubble'}).click()
  await expect(page.getByLabel('English URL 1')).toHaveValue('https://buymeacoffee.com/mauzinni')
  await page.getByLabel('English 1').fill('Welcome!')
  await page.getByLabel('English URL 1').fill('https://example.org/welcome')
  await page.getByLabel('Português 1').fill('Olá!')
  const duration=page.getByLabel('Seconds per message')
  await expect(duration).toHaveValue('6.5')
  await expect(page.getByLabel('Randomize message order')).not.toBeChecked()
  await duration.fill('0')
  await page.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('status')).toContainText('Enter a duration')
  await duration.fill('1.5')
  await page.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await game.close()
  game=await start(db)
  await page.goto(game.origin)
  const bubble=page.locator('.homeBubble')
  await expect(bubble).toHaveText('Welcome!')
  await expect(bubble.getByRole('link')).toHaveAttribute('href','https://example.org/welcome')
  await expect(bubble.getByRole('link')).toHaveAttribute('target','_blank')
  await expect(bubble).toHaveText('New questions added!',{timeout:4000})
  await expect(bubble.getByRole('link')).toHaveCount(0)
  for(const [width,height] of [[1366,768],[390,844],[900,900],[1842,887]]){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(600)
   await page.screenshot({path:info.outputPath('bubble'+width+'.jpg')})
  }
  await page.goto(game.origin+'/bubbles')
  await expect(duration).toHaveValue('1.5')
  await page.getByLabel('Randomize message order').check()
  await page.getByRole('button',{name:'Add message'}).first().click()
  await page.getByLabel('English 3').fill('Third!')
  await page.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  await page.addInitScript(()=>{Math.random=()=>0.1})
  await page.goto(game.origin)
  await expect(bubble).toHaveText('New questions added!')
  await expect(bubble).toHaveText('Third!')
  await expect(bubble).toHaveText('Welcome!')
  await page.goto(game.origin+'/bubbles')
  await expect(page.getByLabel('Randomize message order')).toBeChecked()
  await page.getByLabel('Show on home screen').uncheck()
  await page.getByRole('button',{name:'Save'}).click()
  await expect(page.getByRole('status')).toContainText('Saved')
  expect(await (await request.get(game.origin+'/api/bubbles')).json()).toEqual({enabled:false,en:[],'pt-PT':[]})
  expect((await request.get(game.origin+'/api/admin/bubbles',{headers:{'x-forwarded-for':'10.0.0.1'}})).status()).toBe(403)
 }finally{await game.close()}
})
