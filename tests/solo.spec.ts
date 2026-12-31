import {expect,test,type Page} from '@playwright/test'

const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})
const answers=(page:Page)=>page.locator('.display.answer .soloButtons button')

test('one browser can play five games, see the score and play again',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.goto('/')
 const scene=page.locator('.display .scene')
 const background=await scene.evaluate(el=>getComputedStyle(el).backgroundImage)
 expect(background).toMatch(/\/(sky|dino-wizards|factory|neon-city)\.png/)
 await button(page,'Play solo').click()
 const category=page.getByLabel('Choose a category')
 await expect(category).toHaveValue('general')
 await expect(category.locator('option:checked')).toHaveText('General')
 await category.selectOption('geography')
 await button(page,'Start game').click()
 const games=new Set<string>()
 for(let game=1;game<=5;game++){
  if(game>1)await button(page,'Continue').click()
  await expect(page.locator('.soloKicker')).toHaveText('Game '+game+'/5 · Geography')
  games.add(await page.locator('.soloMode h2').innerText())
  for(let n=1;n<=5;n++){
   await expect(page.locator('.display.answer .soloMeta span')).toHaveText('Question '+n+'/5')
   await expect(answers(page)).toHaveCount(4)
   if(n===1)await expect(scene).toHaveCSS('background-image',background)
   if(game===4&&n===1){
    await expect(answers(page).last()).toBeEnabled()
    await page.keyboard.press('d')
   }else if(n===1)await page.keyboard.press('a')
   else if(n===2)await page.keyboard.press('1')
   else await answers(page).first().click()
   await expect(page.locator('.display.reveal .soloButtons .correct')).toHaveCount(1)
  }
 }
 expect(games.size).toBe(5)
 await expect(page.locator('.soloCard h1')).toHaveText(/pts$/)
 await expect(page.locator('.soloCard p')).toContainText('/25 correct')
 await button(page,'Play again').click()
 await expect(category).toHaveValue('geography')
 await button(page,'Start game').click()
 await expect(answers(page)).toHaveCount(4)
 await expect(page.locator('.soloScore')).toHaveText(/0 pts/)
 await button(page,'Pause').click()
 await page.getByRole('dialog').getByRole('button',{name:'Exit game'}).click()
 await page.getByRole('dialog').getByRole('button',{name:'Exit game'}).click()
 await expect(button(page,'Create room')).toBeVisible()
 await expect(scene).toHaveCSS('background-image',background)
 expect(errors).toEqual([])
})

test('Portuguese touch play starts with Geral on a single phone in either orientation',async({browser,baseURL})=>{
 const mobile=await browser.newPage({baseURL,isMobile:true,hasTouch:true,viewport:{width:320,height:568}})
 try{
  await mobile.addInitScript(()=>localStorage.setItem('lang','pt-PT'))
  await mobile.goto('/')
  await button(mobile,'Jogar a solo').tap()
  await expect(mobile.locator('option:checked')).toHaveText('Geral')
  await button(mobile,'Começar').tap()
  await expect(mobile.locator('.soloKicker')).toHaveText(/Jogo 1\/5 · .+/)
  for(const [width,height] of [[320,568],[844,390],[390,844]]){
   await mobile.setViewportSize({width,height})
   const tiles=answers(mobile)
   await expect(tiles).toHaveCount(4)
   await expect(tiles.last()).toBeInViewport({ratio:1})
   await expect(mobile.locator('.soloQuestion h1')).toBeInViewport({ratio:1})
   await tiles.last().tap()
   await expect(mobile.locator('.display.reveal .soloButtons .correct')).toHaveCount(1)
  }
  await expect(answers(mobile)).toHaveCount(4)
  await button(mobile,'Pausa').tap()
  await mobile.reload()
  await button(mobile,'Continuar').tap()
  await expect(answers(mobile)).toHaveCount(4)
 }finally{await mobile.context().close()}
})
