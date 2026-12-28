import {test,expect} from '@playwright/test'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {makeApp} from '../server/app'

test('hosts can leave and rejoin the queue, then open a room automatically when the limit rises',async({browser})=>{
  const password=randomUUID()
  const original=process.env
  process.env={...original,BUZZ_ADMIN_PASSWORD:password,BUZZ_MAX_ROOMS:'1'}
  const app=await makeApp(0,':memory:')
  app.http.listen(0,'127.0.0.1')
  await once(app.http,'listening')
  const addr=app.http.address()
  if(!addr||typeof addr==='string')throw Error('Missing local server')
  const url='http://127.0.0.1:'+addr.port
  const host=await browser.newPage()
  const next=await browser.newPage()
  const admin=await browser.newPage({httpCredentials:{username:'admin',password}})
  try{
    await host.goto(url)
    await host.getByRole('button',{name:'Create room'}).click()
    await host.getByRole('button',{name:/^Casual/}).click()
    await expect(host.locator('.roomCode')).toBeVisible()
    await next.goto(url)
    const create=next.getByRole('button',{name:'Create room'})
    await create.click()
    await expect(next.getByRole('dialog')).toContainText('#1')
    await next.getByRole('button',{name:'Leave queue'}).click()
    await expect(create).toBeEnabled()
    await create.click()
    await expect(next.getByRole('dialog')).toContainText('#1')
    await admin.goto(url+'/admin/capacity/')
    await expect(admin.locator('#state')).toHaveText('Full')
    await expect(admin.locator('#counts')).toContainText('Waiting groups1')
    await admin.getByLabel('Room limit').fill('2')
    await admin.getByRole('button',{name:'Apply limit'}).click()
    await expect(admin.locator('#result')).toContainText('Limit set to 2')
    await expect(next.getByRole('dialog',{name:'Waiting for a room'})).toHaveCount(0)
    await next.getByRole('button',{name:/^Casual/}).click()
    await expect(next.locator('.roomCode')).toBeVisible()
    await expect(next).toHaveURL(/room\?code=/)
    await expect(admin.locator('#rooms')).toHaveText('2 / 2 rooms')
  }finally{
    await Promise.all([host.close(),next.close(),admin.close()])
    await app.close()
    process.env=original
  }
})
