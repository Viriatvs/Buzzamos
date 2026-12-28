import {expect,test} from '@playwright/test'
import {modes} from '../shared'

test('Debug plays all modes on one screen',async({page})=>{
 test.setTimeout(110000)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/')
 await page.getByRole('button',{name:'Debug'}).click()
 await expect(page.locator('.soloCard')).toContainText('21 modes · 2 questions each')
 await page.getByRole('button',{name:'Start game'}).click()
 await expect(page.locator('.debug.answer button.choice').first()).toBeEnabled()
 await page.keyboard.press('a')
 const seen=await page.evaluate(async()=>{
  const reveals=new Set<string>()
  const clicked=new Set<string>()
  while(!document.querySelector('.debug.podium')){
   const title=document.querySelector('.debug.reveal .gameTitle')?.textContent
   if(title)reveals.add(title)
   const button=document.querySelector<HTMLButtonElement>('.debug button:is(.choice,.punch,.debugTarget):enabled')
   if(button){
    clicked.add(button.classList[0])
    button.click()
   }
   await new Promise(resolve=>setTimeout(resolve,30))
  }
  return {reveals:[...reveals],clicked:[...clicked]}
 })
 expect(seen.reveals).toHaveLength(42)
 for(const name of [...Object.values(modes).map(m=>m[0]),'Time Bank'])expect(seen.reveals.some(x=>x.startsWith(name))).toBeTruthy()
 expect(seen.clicked).toEqual(expect.arrayContaining(['choice','punch','icon']))
 await page.getByRole('button',{name:'Play again'}).click()
 await expect(page.getByRole('button',{name:'Start game'})).toBeEnabled()
 expect(errors).toEqual([])
})
