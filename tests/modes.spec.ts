import {test, expect} from '@playwright/test'
import {modes,pictureModes,type Regular} from '../shared'

test('Reopen game modes without losing the room or players',async({page,browser,baseURL})=>{
 const button=(name:string|RegExp)=>page.getByRole('button',{name})
 await page.goto('/')
 await button('Create room').click()
 await expect(button(/^Pictor/)).toHaveCount(0)
 await button(/^Teams/).click()
 await button('2 teams').click()
 const code=await page.locator('.roomCode').innerText()
 const phone=await browser.newPage({baseURL})
 try{
  await phone.goto('/join?code='+code)
  await phone.locator('#phone-name').fill('Rita')
  await phone.getByRole('button',{name:'Join room'}).click()
  await expect(button('Remove Rita')).toBeVisible()
  await button('Game modes').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.lineup > span')).toHaveCount(6)
  await expect(phone.getByRole('button',{name:/Team/})).toHaveCount(0)
  const team=phone.getByText(/^Team [12]$/)
  await expect(team).toBeVisible()
  await expect(page.locator('.seat small').first()).toContainText(await team.innerText())
  await phone.getByRole('button',{name:'Ready'}).click()
  await expect(button('Start game')).toBeDisabled()
  await button('Game modes').click()
  await button(/^Casual/).click()
  await expect(page.locator('.lineup > span')).toHaveText([/Point Builder/,/Fastest Finger/,/Time Bank/])
  await expect(page.locator('.roomCode')).toHaveText(code)
  await phone.getByRole('button',{name:'Ready'}).click()
  await expect(button('Start game')).toBeEnabled()
  await button('Game settings').click()
  await expect(page.locator('fieldset')).toHaveCount(2)
  await expect(button(/Picture Mix/)).toHaveCount(0)
 }finally{await phone.close()}
})

for(const preset of ['Casual','Classic','2 teams','3 teams','4 teams','5 random rounds','10 random rounds']){
 test(preset+' configures the waiting room and survives reload',async({page})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Create room'}).click()
  if(preset.endsWith('teams'))await page.getByRole('button',{name:/^Teams/}).click()
  await page.getByRole('button',{name:new RegExp('^'+preset)}).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Start game'})).toBeDisabled()
  const lineup=page.locator('.lineup > span')
  const names=(await lineup.allTextContents()).map(text=>text.split(' ×')[0])
  expect(names.pop()).toContain('Time Bank')
  if(preset==='Casual')expect(names).toEqual(['Point Builder','Fastest Finger'])
  else if(preset==='Classic'){
   const special=['Pass the Bomb','Point Stealer']
   expect(names).toHaveLength(5)
   expect(special).toContain(names.splice(3,1)[0])
   expect(names.filter(n=>special.includes(n))).toEqual([])
   expect(new Set(names).size).toBe(4)
  }else if(preset.endsWith('random rounds')){
   expect(names).toHaveLength(parseInt(preset))
   expect(new Set(names).size).toBe(names.length)
   expect(names.slice(0,3)).not.toContain('Point Stealer')
  }else {
   expect(new Set(names).size).toBe(5)
   await expect(lineup.locator('b')).toHaveText(Array(5).fill('×6'))
   await expect(page.locator('.lobbyHeading')).toContainText(preset)
  }
  const saved=await lineup.allTextContents()
  await page.reload()
  await expect(lineup).toHaveText(saved)
  await expect(page.getByRole('dialog')).toHaveCount(0)
 })
}

test('Generate editable rounds in Custom and replace them in Game settings',async({page})=>{
 const button=(name:string|RegExp)=>page.getByRole('button',{name,exact:true})
 await page.goto('/')
 await button('Create room').click()
 await button(/^Custom/).click()
 for(const [count,questions] of [[17,2],[4,8]]){
  await page.getByRole('combobox',{name:'Rounds',exact:true}).selectOption(String(count))
  await page.getByRole('combobox',{name:'Questions per round'}).selectOption(String(questions))
  await button('Random').click()
  const rows=page.locator('fieldset')
  await expect(rows).toHaveCount(count)
  expect(await rows.evaluateAll(items=>items.map(row=>row.querySelector('input')!.valueAsNumber))).toEqual(Array(count).fill(questions))
  await rows.first().locator('input').first().fill('6')
  await button('Save settings').click()
  await expect(page.locator('.lineup > span')).toHaveCount(count+1)
  await expect(page.locator('.lineup > span').first()).toContainText('×6')
  if(count===17)await button('Game settings').click()
 }
})

test('Point Stealer stays out of the first three rounds when editing the lineup',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create room'}).click()
 await page.getByRole('button',{name:/^Custom/}).click()
 const add=page.getByRole('button',{name:'Add round'})
 await add.click()
 await add.click()
 const rows=page.locator('fieldset')
 for(let i=0;i<3;i++)await expect(rows.nth(i).locator('option[value="steal"]')).toHaveJSProperty('disabled',true)
 const fourth=rows.nth(3)
 await fourth.getByLabel('Mode').selectOption('steal')
 await expect(fourth).toContainText('200 points')
 await expect(fourth.getByLabel('Move up')).toBeDisabled()
 await expect(rows.nth(2).getByLabel('Move down')).toBeDisabled()
 for(let i=0;i<3;i++)await expect(rows.nth(i).getByLabel('Remove round')).toBeDisabled()
 await add.click()
 await fourth.getByLabel('Move down').click()
 await rows.first().getByLabel('Remove round').click()
 await expect(fourth.getByLabel('Mode')).toHaveValue('steal')
 await page.getByRole('button',{name:'Save settings'}).click()
 await expect(page.locator('.lineup')).toContainText('Point Stealer')
})

for(const via of ['manual removal','automatic replacement']){
 test('two players can start Classic with The Impostor via '+via,async({browser,page,baseURL})=>{
  await page.goto('/')
  await page.getByRole('button',{name:'Create room'}).click()
  await page.getByRole('button',{name:/^Classic/}).click()
  const code=await page.locator('.roomCode').innerText()
  const settings=page.getByRole('button',{name:'Game settings'})
  const save=page.getByRole('button',{name:'Save settings'})
  const rows=page.locator('fieldset')
  await settings.click()
  for(const [i,mode] of ['impostor','speed','point','steal','majority'].entries())
   await rows.nth(i).getByLabel('Mode').selectOption(mode)
  await save.click()
  const phones=await Promise.all([0,1].map(()=>browser.newPage({baseURL})))
  try{
   for(const [i,phone] of phones.entries()){
    await phone.goto('/join?code='+code)
    await phone.locator('#phone-name').fill('Player '+i)
    await phone.getByRole('button',{name:'Join room'}).click()
    await phone.getByRole('button',{name:'Ready'}).click()
   }
   const start=page.getByRole('button',{name:'Start game'})
   await expect(start).toBeEnabled()
   await expect(page.locator('.lineup')).toContainText('2 players')
   await expect(page.locator('.lineup')).not.toContainText(/The Impostor|Majority Rules/)
   await expect(page.locator('.lineup > span')).toHaveCount(6)
   if(via==='manual removal'){
    await settings.click()
    await rows.first().getByLabel('Remove round').click()
    await save.click()
    await expect(page.getByRole('status')).toContainText('Waiting for everyone to be ready')
    for(const phone of phones)await phone.getByRole('button',{name:'Ready',exact:true}).click()
   }
   await expect(page.locator('.lineup > span').nth(3)).toContainText('Point Stealer')
   await expect(start).toBeEnabled()
   await start.click()
   await expect(phones[0].locator('.ph-category').first()).toBeVisible()
  }finally{await Promise.all(phones.map(phone=>phone.close()))}
 })
}

test('Randomize draws distinct modes and solo Classic starts with five playable rounds',async({browser,page,baseURL})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create room'}).click()
 await page.getByRole('button',{name:/^Classic/}).click()
 const code=await page.locator('.roomCode').innerText()
 const phone=await browser.newPage({baseURL})
 try{
  await phone.goto('/join?code='+code)
  await phone.locator('#phone-name').fill('Solo')
  await phone.getByRole('button',{name:'Join room'}).click()
  await phone.getByRole('button',{name:'Ready'}).click()
  const start=page.getByRole('button',{name:'Start game'})
  await expect(start).toBeEnabled()
  const lineup=page.locator('.lineup')
  await expect(lineup).toContainText('Solo')
  await expect(lineup).not.toContainText(/Pass the Bomb|Point Stealer|Hitman|The Impostor|Majority Rules|Ask a Friend/)
  const names=(await lineup.locator('span').allTextContents()).slice(0,-1).map(s=>s.split(' ×')[0])
  expect(new Set(names).size).toBe(5)
  await page.getByRole('button',{name:'Game settings'}).click()
  for(let i=5;i<17;i++)await page.getByRole('button',{name:'Add round'}).click()
  await page.getByRole('button',{name:'Randomize'}).click()
  const choices=await page.locator('fieldset').evaluateAll(rows=>rows.map(row=>row.querySelector('select')!.value))
  expect(new Set(choices).size).toBe(17)
  expect(choices.slice(0,3)).not.toContain('steal')
  await page.keyboard.press('Escape')
  await start.click()
  await phone.locator('.ph-category').first().click()
  await expect(page.locator('.instructions h1')).toHaveText(names[0])
 }finally{await phone.close()}
})

test('17 modes in one room with three phones',async({browser,page,baseURL},info)=>{
 test.setTimeout(180000)
 const errors:string[]=[]
 const phones=await Promise.all([0,1,2].map(()=>browser.newPage({viewport:{width:375,height:720},baseURL})))
 try{
  for(const p of [page,...phones])p.on('pageerror',err=>errors.push(err.message))
  await page.goto('/')
  await page.getByRole('button',{name:'Create room'}).click()
  await page.getByRole('button',{name:/^Casual/}).click()
  const code=await page.locator('.roomCode').innerText()
  await page.getByRole('button',{name:'Game settings'}).click()
  const sequence=(Object.keys(modes) as Regular[]).filter(m=>m!=='point'&&m!=='speed'&&m!=='streak')
  for(const [index,m] of sequence.entries()){
   if(index>=2)await page.getByRole('button',{name:'Add round'}).click()
   const row=page.locator('fieldset').nth(index)
   await row.locator('select').first().selectOption(m)
   if(m==='bomb')await expect(row.getByLabel('Seconds')).toHaveCount(0)
   if(m==='hit'){
    await expect(row.getByLabel('Question cap')).toHaveValue('8')
    await expect(row.getByLabel('Question cap')).toHaveAttribute('min','8')
   }else await row.locator('input').first().fill('1')
  }
  await page.getByRole('button',{name:'Save settings'}).click()
  await Promise.all(phones.map(async(p,i)=>{
   await p.goto('/join?code='+code)
   await p.locator('#phone-name').fill('Tester '+i)
   await p.getByRole('button',{name:'Join room'}).click()
   await p.getByRole('button',{name:'Ready'}).click()
  }))
  await page.getByRole('button',{name:'Start game'}).click()
  await page.evaluate(()=>{
    const seen=new Set<string>()
    ;(window as any).screens=seen
    new MutationObserver(()=>{
      const bomb=document.querySelector('.bombBoard')
      if(bomb&&!bomb.querySelector('.rail,.digits')&&bomb.querySelectorAll('.bombPortrait img').length===3&&
         bomb.querySelectorAll('.holding .litBomb').length===1)seen.add('lit bomb')
      if(bomb?.querySelector('.blastResult b')?.textContent?.endsWith(' pts'))seen.add('explosion')
      const img=document.querySelector<HTMLImageElement>(".pictureClue")
      if(img?.src.startsWith("data:image/png"))seen.add(document.querySelector(".gameTitle")!.textContent!.split(" Q")[0].trim())
    }).observe(document.body,{subtree:true,childList:true})
  })
  for(const p of phones)await p.evaluate(()=>{
   // Drive only legal on-screen controls, leaving the OK barrier for the test.
   setInterval(()=>{
    const button=document.querySelector<HTMLButtonElement>('.ph-category:enabled, .ph-key:enabled, .picks button:enabled')
    if(!button?.matches('.ph-key')||!document.body.hasAttribute('data-wait-for-buzz'))button?.click()
   },100)
  })
  for(const m of sequence){
   await expect(page.locator('.instructions h1')).toHaveText(modes[m][0],{timeout:15000})
   // Keep one buzzer available while checking the first phone's locked state.
   const waiting=m==='steal'?phones:m==='snap'||m==='visual'?phones.slice(-1):[]
   await Promise.all(waiting.map(p=>p.evaluate(()=>document.body.setAttribute('data-wait-for-buzz',''))))
   await Promise.all(phones.map(p=>p.locator('.ph-ok').click()))
   if(m==='hit'){
    await expect(page.locator('.playerName .shields svg')).toHaveCount(6)
    await page.locator('.contestants').screenshot({path:info.outputPath('shields.png')})
   }
   if(['snap','visual','steal'].includes(m)){
    const grid=phones[0].locator('.ph-grid')
    await expect(grid.locator('.ph-key')).toHaveCount(1)
    const red=grid.getByRole('button',{name:'A Red'})
    await expect(red).toBeVisible()
    if(m==='visual'){
     await expect(phones[0].locator('.ph-locked')).toHaveText('Answer locked')
     await expect(red).toBeDisabled()
    }
    if(m==='snap'){
     await expect(red.locator('#snap-answer')).toHaveText(/\S/)
     await expect(red).toBeDisabled()
     await expect(phones[0].locator('.ph-locked')).toHaveText('Answer locked')
    }
    expect(await red.evaluate(button=>button instanceof HTMLButtonElement &&
      button.offsetWidth===button.parentElement!.clientWidth &&
      button.offsetHeight===button.parentElement!.clientHeight)).toBe(true)
    await Promise.all(waiting.map(p=>p.evaluate(()=>document.body.removeAttribute('data-wait-for-buzz'))))
   }
  }
  await expect(page.locator('.instructions h1,.results h1')).not.toHaveText(modes[sequence.at(-1)!][0])
  await expect(page.locator('.instructions h1,.results h1')).toBeVisible({timeout:15000})
  const screens=await page.evaluate(()=>Array.from((window as any).screens) as string[])
  expect(screens).toEqual(expect.arrayContaining(['lit bomb','explosion']))
  for(const m of pictureModes)expect(screens).toContainEqual(expect.stringMatching('^'+modes[m][0]))
  expect(errors).toEqual([])
 }finally{await Promise.all(phones.map(p=>p.close()))}
})
