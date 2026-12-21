import {test, expect} from '@playwright/test'
import {modes,type Regular} from '../shared'

test('Point Stealer stays out of the first three rounds when editing the lineup',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create room'}).click()
 await page.getByRole('button',{name:'Game settings'}).click()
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

test('all additional modes in one room with three phones',async({browser,page,baseURL})=>{
 test.setTimeout(180000)
 const errors:string[]=[]
 const phones=await Promise.all([0,1,2].map(()=>browser.newPage({viewport:{width:375,height:720},baseURL})))
 try{
  for(const p of [page,...phones])p.on('pageerror',err=>errors.push(err.message))
  await page.goto('/')
  await page.getByRole('button',{name:'Create room'}).click()
  const code=await page.locator('.roomCode').innerText()
  await page.getByRole('button',{name:'Game settings'}).click()
  const sequence=(Object.keys(modes) as Regular[]).filter(m=>m!=='point'&&m!=='speed')
  for(const [index,m] of sequence.entries()){
   if(index>=2)await page.getByRole('button',{name:'Add round'}).click()
   const row=page.locator('fieldset').nth(index)
   await row.locator('select').first().selectOption(m)
   if(m==='bomb')await expect(row.getByLabel('Seconds')).toHaveCount(0)
   await row.locator('input').first().fill('1')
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
    document.querySelector<HTMLButtonElement>('.ph-key:enabled, .picks button:enabled')?.click()
   },100)
  })
  for(const m of sequence){
   await expect(page.locator('.instructions h1')).toHaveText(modes[m][0],{timeout:15000})
   await Promise.all(phones.map(p=>p.locator('.ph-ok').click()))
  }
  await expect(page.locator('.instructions h1,.results h1')).toBeVisible({timeout:15000})
  const screens=await page.evaluate(()=>Array.from((window as any).screens) as string[])
  expect(screens).toEqual(expect.arrayContaining(['lit bomb','explosion']))
  for(const m of ['Pixel Reveal','Zoom Out','Visual Snap'])expect(screens.some(s=>s.startsWith(m))).toBe(true)
  expect(errors).toEqual([])
 }finally{await Promise.all(phones.map(p=>p.close()))}
})
