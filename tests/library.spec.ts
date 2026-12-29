import {test,expect} from '@playwright/test'
import {makeApp} from '../server/app'
import {once} from 'node:events'
import sharp from 'sharp'
import type {LibraryEntry} from '../shared'

test('delete questions with confirmation and keep them removed after restart',async({page,request},info)=>{
 const db=info.outputPath('delete.db')
 const headers={'X-Library':'1'}
 const removed:string[]=[]
 for(const restart of [false,true]){
  const server=await makeApp(0,db)
  server.http.listen(0,'127.0.0.1')
  await once(server.http,'listening')
  try{
   const address=server.http.address()
   if(!address||typeof address==='string')throw Error('Missing local address')
   const origin='http://127.0.0.1:'+address.port
   const url=origin+'/api/library'
   const entries:LibraryEntry[]=await (await request.get(url,{headers})).json()
   if(restart){
    for(const id of removed)expect(entries.some(x=>x.id===id)).toBe(false)
    continue
   }
   await page.goto(origin+'/library')
   const dialog=page.getByRole('dialog')
   for(const kind of ['text','picture','social']){
    const item=entries.find(x=>x.kind===kind)!
    await page.getByRole('button',{name:kind==='picture'?/^Pictures/:kind==='text'?/^Text/:/^Social/}).click()
    await page.getByRole('searchbox').fill(item.title)
    const card=page.locator('.libgrid button').filter({has:page.getByText(item.title,{exact:true})})
    await card.first().click()
    const del=dialog.getByRole('button',{name:'Delete question'})
    await del.click()
    await dialog.getByRole('button',{name:'Cancel'}).click()
    await expect(dialog.locator('h2')).toHaveText(item.title)
    await del.click()
    await dialog.getByRole('button',{name:'Delete permanently'}).click()
    await expect(dialog).not.toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Question deleted.')
    await expect(card).toHaveCount(0)
    removed.push(item.id)
   }
  }finally{await server.close()}
 }
})

test('shared categories and localized titles filter the built-in Library',async({page})=>{
 await page.goto('/library')
 const category=page.getByLabel('Category',{exact:true})
 const query=page.getByRole('searchbox')
 const cards=page.locator('.libgrid button')
 await query.fill('Harry Potter')
 for(const name of ['movies','nerd']){
  await category.selectOption(name)
  await expect(cards).toHaveCount(15)
 }
 await query.fill('O Senhor dos Anéis')
 await expect(cards).toHaveCount(11)
 await category.selectOption('animals')
 await query.fill('Raças de cães')
 await expect(cards).toHaveCount(24)
 await category.selectOption('technology')
 await query.fill('BackRub')
 await expect(cards).toHaveCount(1)
 await page.getByRole('button',{name:/Pictures/}).click()
 await query.fill('Bicycle')
 for(const name of ['travel','sports']){
  await category.selectOption(name)
  await expect(cards).toHaveCount(1)
 }
 await page.getByRole('button',{name:/Social/}).click()
 await category.selectOption('food')
 await expect(cards).toHaveCount(3)
})

test('browse, add and reopen text and picture questions',async({page})=>{
 // Keep test additions out of other matches' random final pools.
 const server=await makeApp(0,':memory:')
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
 const address=server.http.address()
 if(!address||typeof address==='string')throw Error('Missing local address')
 await page.goto('http://127.0.0.1:'+address.port+'/library')
 const dialog=page.getByRole('dialog')
 await page.getByRole('button',{name:'Add question'}).click()
 await dialog.locator('[name=title]').fill('Library test question?')
 for(let i=0;i<4;i++)await dialog.locator('[name=a'+i+']').fill('Option '+i)
 await dialog.getByLabel('Correct 2').check()
 await dialog.getByRole('button',{name:'Português'}).click()
 await expect(dialog.locator('[name=title]')).toHaveValue('')
 await dialog.getByRole('button',{name:'Save question'}).click()
 await page.getByRole('button',{name:/Library test question/}).click()
 await expect(dialog.locator('.right')).toHaveText('Option 1')
 await dialog.getByRole('button',{name:'Português'}).click()
 await expect(dialog.locator('h2')).toHaveText('Library test question?')
 await page.keyboard.press('Escape')
 const response=await page.request.post(new URL('/api/library/categories',page.url()).href,{
  headers:{'X-Library':'1'},data:{name:'Film night'}
 })
 expect(response.ok()).toBeTruthy()
 const custom=(await response.json()).id
 await page.reload()
 for(const manual of [true,false]){
  const category=manual?'movies':custom
  await page.getByRole('button',{name:'Add question'}).click()
  await dialog.getByRole('button',{name:'Picture',exact:true}).click()
  await dialog.locator('[name=category]').selectOption(category)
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
  await page.getByLabel('Category',{exact:true}).selectOption(category)
  await page.getByRole('searchbox').fill(label)
  await page.locator('.libgrid button').first().click()
  await expect(dialog.locator('img')).toBeVisible()
  await expect(dialog.locator('.right')).toHaveText(label)
  await expect(dialog.locator('article div')).toHaveCount(manual?4:1)
  if(manual){
   await dialog.getByRole('button',{name:'Edit question'}).click()
   await expect(dialog.locator('[name=a2]')).toHaveValue('Other 2')
   await dialog.locator('[name=a2]').fill('Edited option')
   await dialog.getByRole('button',{name:'Save changes'}).click()
   await expect(page.getByRole('status')).toBeVisible()
   await page.getByRole('button',{name:/Example A/}).click()
   await expect(dialog.locator('article div')).toHaveText([label,'Other 1','Edited option','Other 3'])
  }
  await page.keyboard.press('Escape')
 }
 }finally{await server.close()}
})

test('create a category and file a bilingual question under three categories',async({page})=>{
 const server=await makeApp(0,':memory:')
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
  const address=server.http.address()
  if(!address||typeof address==='string')throw Error('Missing local address')
  const origin='http://127.0.0.1:'+address.port
  await page.goto(origin+'/library')
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  await button('New category').click()
  await page.getByLabel('Category name').fill('Family favourites')
  await button('Create category').click()
  const category=page.getByLabel('Category',{exact:true})
  await expect(category.locator('option:checked')).toHaveText('Family favourites')
  await category.selectOption('games')
  await page.getByRole('searchbox').fill('Pokémon')
  await expect(page.locator('.libgrid button')).toHaveCount(2)
  await page.locator('.libgrid button').first().click()
  const dialog=page.getByRole('dialog')
  const original=await dialog.locator('h2').innerText()
  await button('Português').click()
  await button('Edit question').click()
  await dialog.locator('[name=title]').fill('Pergunta sobre Pokémon?')
  await dialog.locator('[name=a0]').fill('Primeira opção')
  await button('English').click()
  await expect(dialog.locator('[name=title]')).toHaveValue(original)
  await dialog.locator('[name=detail]').fill('English explanation')
  await expect(page.getByRole('checkbox',{name:'Games & sports'})).toBeChecked()
  await page.getByRole('checkbox',{name:'Family favourites'}).check()
  await button('Save changes').click()
  await expect(page.locator('.libgrid button').first()).toContainText('Family favourites')
  await page.reload()
  await category.selectOption({label:'Family favourites'})
  await expect(page.locator('.libgrid button')).toHaveCount(1)
  await page.locator('.libgrid button').click()
  await expect(dialog.locator('h2')).toHaveText(original)
  await expect(dialog).toContainText('English explanation')
  await button('Português').click()
  await expect(dialog.locator('h2')).toHaveText('Pergunta sobre Pokémon?')
  await expect(dialog.locator('article div').first()).toHaveText('Primeira opção')
 }finally{await server.close()}
})

test('replace a built-in picture and customize all four answers',async({page})=>{
 const server=await makeApp(0,':memory:')
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
  const address=server.http.address()
  if(!address||typeof address==='string')throw Error('Missing local address')
  await page.goto('http://127.0.0.1:'+address.port+'/library')
  await page.getByRole('button',{name:/Pictures/}).click()
  await page.getByRole('button',{name:/\bLion\b/}).click()
  const dialog=page.getByRole('dialog')
  await dialog.getByRole('button',{name:'Edit question'}).click()
  await expect(dialog.locator('[name=title]')).toHaveValue('Lion')
  const buffer=await sharp({create:{width:4000,height:2000,channels:3,background:'blue'}}).jpeg().toBuffer()
  await dialog.locator('input[type=file]').setInputFiles({buffer,name:'wide.jpg',mimeType:'image/jpeg'})
  await dialog.locator('[name=title]').fill('Blue rectangle')
  await dialog.getByRole('checkbox').check()
  const wrong=['Square','Circle','Triangle']
  for(const [i,answer] of wrong.entries())await dialog.getByPlaceholder('Wrong answer '+(i+1)).fill(answer)
  await dialog.getByRole('button',{name:'Português'}).click()
  await expect(dialog.locator('[name=title]')).toHaveValue('Leão')
  await dialog.locator('[name=title]').fill('Retângulo azul')
  await dialog.locator('[name=prompt]').fill('Que forma é esta?')
  await dialog.getByRole('checkbox').check()
  const ptWrong=['Quadrado','Círculo','Triângulo']
  for(const [i,answer] of ptWrong.entries())await dialog.getByPlaceholder('Wrong answer '+(i+1)).fill(answer)
  await dialog.getByRole('button',{name:'English'}).click()
  await expect(dialog.locator('[name=a2]')).toHaveValue('Circle')
  await dialog.getByRole('button',{name:'Save changes'}).click()
  await expect(page.getByRole('status')).toBeVisible()
  await page.reload()
  await page.getByRole('button',{name:/Pictures/}).click()
  await page.getByRole('button',{name:'My questions'}).click()
  await expect(page.locator('.libgrid button')).toHaveCount(1)
  await page.getByRole('button',{name:/Blue rectangle/}).click()
  await expect(dialog.locator('article div')).toHaveText(['Blue rectangle',...wrong])
  await expect(dialog.locator('.right')).toHaveText('Blue rectangle')
  const src=await dialog.locator('img').getAttribute('src')
  await dialog.getByRole('button',{name:'Português'}).click()
  await expect(dialog.locator('article div')).toHaveText(['Retângulo azul',...ptWrong])
  await expect(dialog).toContainText('Que forma é esta?')
  expect(await dialog.locator('img').getAttribute('src')).toBe(src)
  const picture=sharp(Buffer.from(src!.split(',')[1],'base64'))
  const {info}=await picture.trim().toBuffer({resolveWithObject:true})
  expect([info.width,info.height]).toEqual([432,216])
 }finally{await server.close()}
})
