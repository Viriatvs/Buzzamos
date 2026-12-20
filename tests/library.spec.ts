import {test,expect} from '@playwright/test'
import {makeApp} from '../server/app'
import {once} from 'node:events'
import sharp from 'sharp'

test('browse, add and reopen text and picture questions',async({page})=>{
 // Keep test additions out of other matches' random final pools.
 const server=await makeApp(0,':memory:')
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
 const address=server.http.address()
 if(!address||typeof address==='string')throw Error('Missing local address')
 await page.goto('http://127.0.0.1:'+address.port+'/')
 await page.getByRole('button',{name:'Question library'}).click()
 const dialog=page.getByRole('dialog')
 await page.getByRole('button',{name:'Add question'}).click()
 await dialog.locator('[name=title]').fill('Library test question?')
 for(let i=0;i<4;i++)await dialog.locator('[name=a'+i+']').fill('Option '+i)
 await dialog.getByLabel('Correct 2').check()
 await dialog.getByRole('button',{name:'Save question'}).click()
 await page.getByRole('button',{name:/Library test question/}).click()
 await expect(dialog.locator('.right')).toHaveText('Option 1')
 await page.keyboard.press('Escape')
 for(const manual of [true,false]){
  await page.getByRole('button',{name:'Add question'}).click()
  await dialog.getByRole('button',{name:'Picture',exact:true}).click()
  const buffer=await sharp({create:{width:128,height:90,channels:3,background:'orange'}}).png().toBuffer()
  await dialog.locator('input[type=file]').setInputFiles({buffer,name:'sample.png',mimeType:'image/png'})
  const label=manual?'Example A':'Example B'
  await dialog.locator('[name=title]').fill(label)
  if(manual){
   await dialog.getByRole('checkbox').check()
   for(let i=1;i<4;i++)await dialog.locator('[name=a'+i+']').fill('Other '+i)
  }
  await dialog.getByRole('button',{name:'Save question'}).click()
  await expect(page.getByRole('status')).toBeVisible()
  await page.reload()
  await page.getByRole('button',{name:/Pictures/}).click()
  await page.getByRole('searchbox').fill(label)
  await page.locator('.libgrid button').first().click()
  await expect(dialog.locator('img')).toBeVisible()
  await expect(dialog.locator('.right')).toHaveText(label)
  await expect(dialog.locator('article div')).toHaveCount(manual?4:1)
  await page.keyboard.press('Escape')
 }
 }finally{await server.close()}
})
