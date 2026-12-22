import {expect,test} from '@playwright/test'
import {modes} from '../shared'

for(const pt of [false,true]){
 test('game mode guide '+(pt?'PT':'EN'),async({page})=>{
  await page.addInitScript(lang=>localStorage.setItem('lang',lang),pt?'pt-PT':'en')
  await page.goto('/')
  const name=pt?'Modos de jogo':'Game modes'
  const link=page.getByRole('link',{name})
  for(const [width,height] of [[1366,768],[844,390],[390,844]]){
   await page.setViewportSize({width,height})
   await link.click({trial:true})
   const footer=await page.locator('.coffeeFooter').boundingBox()
   expect((await link.boundingBox())!.y+(await link.boundingBox())!.height).toBeLessThan(footer?.y??height)
  }
  await link.click()
  await expect(page.getByRole('heading',{name,exact:true})).toBeVisible()
  for(const mode of Object.values(modes)){
   await expect(page.getByRole('heading',{name:mode[pt?1:0],exact:true})).toBeVisible()
  }
  await expect(page.getByRole('heading',{name:/Time Bank|Banco de Tempo/})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('link',{name:pt?'Voltar ao início':'Back to home'}).last().click()
  await expect(link).toBeVisible()
 })
}
