import { once } from "node:events"
import { expect, test as base, type Page } from "@playwright/test"
import { readBank } from "../server/content"
import { categories, inCategory } from "../shared"

// Browser contexts isolate the controllers' origin storage and Socket.IO sessions.
const test = base.extend<{ phones: [Page, Page] }>({
  phones: async ({ browser, baseURL }, use) => {
    const mobile = (width: number, height: number) => browser.newPage({
      baseURL, hasTouch: true, isMobile: true, viewport: { width, height },
    })
    const pages = await Promise.all([mobile(390, 844), mobile(320, 568)])
    try { await use(pages) }
    finally { await Promise.all(pages.map(page => page.context().close())) }
  },
})

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true })
async function openRoom(tv: Page) {
  await tv.goto("/")
  await button(tv, "Create room").click()
  await tv.getByRole('button',{name:/^Casual/}).click()
  const code = (await tv.locator(".roomCode").innerText()).trim()
  expect(code).toMatch(/^[A-Z0-9]{6}$/)
  return code
}

async function join(phone: Page, path: string, name: string, manual?: string) {
  await phone.goto(path)
  if (manual) {
    await phone.getByLabel("Room code").fill(manual.toLowerCase())
    await button(phone, "Continue").tap()
  }
  await phone.getByLabel("Your name").fill(name)
  if (!manual) {
    await button(phone, "Draw my own").tap()
    const canvas = phone.locator("canvas")
    await canvas.tap()
    await button(phone, "Undo").tap()
    await expect(button(phone, "Save avatar")).toBeDisabled()
    await button(phone, "Redo").tap()
    await button(phone, "Save avatar").tap()
    await expect(button(phone, "My drawing")).toHaveAttribute("aria-pressed", "true")
  }
  await button(phone, "Join room").tap()
  await expect(phone.getByRole("heading", { name })).toBeVisible()
}

async function pick(tv:Page, phones:Page[], first=true){
 const options=tv.locator('.categoryList div')
 await expect(options).toHaveCount(3,{timeout:22000})
 const label=await options.first().innerText()
 for(const phone of phones)await expect(phone.locator('.ph-category')).toHaveCount(3)
 const eligible=await Promise.all(phones.map(p=>p.locator('.ph-category').first().isEnabled()))
 expect(eligible.filter(Boolean)).toHaveLength(first?phones.length:1)
 await Promise.all(phones.filter((_,i)=>eligible[i]).map(p=>p.locator('.ph-category').first().tap()))
 await expect(tv.locator('.categoryResult')).toHaveText(label)
 return Object.keys(categories).find(id=>categories[id][0]===label)!
}

async function both(phones: Page[], name: string) {
  await Promise.all(phones.map(phone => button(phone, name).tap()))
}

// Use the local bank only in the test runner. Look up the shuffled presentation
// by visible TV copy. Neither the phones nor the TV need a test-only API.
const answers = new Map(Array.from(readBank().values(), question => {
  const { prompt, options } = question.translations.en
  return [prompt, options.find(o => o.id === question.correctOptionId)!.text]
}))

async function readQuestion(tv: Page, seen: Set<string>) {
  const display = tv.locator(".display.answer")
  await display.locator(".choice").first().waitFor()
  const prompt = (await display.locator(".prompt").textContent())!.trim()
  expect(seen.has(prompt), prompt).toBe(false)
  seen.add(prompt)
  const text = answers.get(prompt)
  expect(text, prompt).toBeTruthy()
  const options = await display.locator(".choice").evaluateAll(nodes => nodes.map(n => ({
    label: n.querySelector("b")?.textContent?.trim(), index: Number(n.getAttribute("data-index")),
  })))
  expect(options.map(o => o.index).sort()).toEqual([0, 1, 2, 3])
  const answer = options.find(o => o.label === text)
  expect(answer, JSON.stringify({ prompt, text, options })).toBeDefined()
  return answer!.index
}

test("TV and two touch controllers complete both rounds, Time Bank, podium and replay", async ({ page: tv, phones }) => {
  const errors: string[] = []
  for (const page of [tv, ...phones]) page.on("pageerror", error => errors.push(error.message))
  const code = await openRoom(tv)
  await button(tv, "Game settings").click()
  await expect(tv.getByLabel(/^Category/)).toHaveCount(0)
  await button(tv, "Save settings").click()
  const records = [...readBank().values()]
  const [ana, rui] = phones
  const start = button(tv, "Start game")
  await expect(start).toBeDisabled()

  // Use the QR destination's path on the test server, even on offline hosts.
  const label = await tv.locator(".invite svg title").first().textContent({timeout: 1000}).catch(() => null)
  const target = new URL(label || ("/join?code=" + code), tv.url())
  expect(target.pathname).toBe("/join")
  expect(target.searchParams.get("code")).toBe(code)
  await Promise.all([
    join(ana, target.pathname + target.search, "Ana"),
    join(rui, "/join", "Rui", code),
  ])
  await button(ana, "Ready").tap()
  await expect(start).toBeDisabled()
  await button(rui, "Ready").tap()
  await start.click()
  let category=await pick(tv,phones)
  await expect(tv.getByRole("heading", { name: "Point Builder" })).toBeVisible()
  await button(ana, "OK").tap()
  await ana.reload()
  await expect(ana.getByText("Waiting for the others")).toBeVisible()
  await expect(ana.getByText("Ana")).toBeVisible()
  await button(tv, "Pause").click()
  await expect(rui.getByText("Game paused")).toBeVisible()
  await button(tv, "Resume").click()
  await button(rui, "OK").tap()

  const seen = new Set<string>()
  const key = (page: Page, i: number) => page.locator(".ph-key").nth(i)
  for (let round = 0; round < 2; round++) {
    if (round === 1) {
      category=await pick(tv,phones,false)
      await expect(tv.getByRole("heading", { name: "Fastest Finger" })).toBeVisible()
      await both(phones, "OK")
    }
    for (let n = 0; n < 5; n++) {
      const correct = await readQuestion(tv, seen)
      const record = records.find(q=>q.translations.en.prompt===[...seen].at(-1))!
      expect(inCategory(record,category)).toBe(true)
      // Give both players a time bank but keep Rui below one wrong-answer penalty.
      await key(ana, correct).tap()
      if (n === 0) {
        await expect(ana.getByText("Answer locked")).toBeVisible()
        await expect(ana.locator(".ph-key:enabled")).toHaveCount(0)
      }
      await key(rui, round ? (correct + 1) % 4 : correct).tap()
      await tv.locator(".display.answer").waitFor({ state: "detached" })
    }
  }

  await pick(tv,phones,false)
  await expect(tv.getByRole("heading", { name: "Time Bank" })).toBeVisible()
  await both(phones, "OK")
  const correct = await readQuestion(tv, seen)
  await key(ana, correct).tap()
  await key(rui, (correct + 1) % 4).tap()
  await expect(ana.getByText("Game over")).toBeVisible()
  await expect(rui.getByText("Game over")).toBeVisible()
  await expect(tv.getByRole("heading", { name: "Ana wins!" })).toBeVisible()
  await button(tv, "Continue").click()
  const support=tv.locator(".supportStage")
  await expect(support.locator(".coffeeScan")).toHaveAttribute("href","https://buymeacoffee.com/mauzinni")
  await expect(support.locator(".coffeeScan svg")).toBeVisible()
  await expect(support.locator(".gabriel.voiced")).toBeAttached()
  await button(tv,"Back to results").click()
  await expect(tv.getByRole("heading",{name:"Ana wins!"})).toBeVisible()
  await button(tv, "Play again").click()
  await expect(tv.locator(".roomCode")).toHaveText(code)
  await expect(start).toBeDisabled()
  await both(phones, "Ready")
  await start.click()
  await pick(tv,phones)
  await both(phones, "OK")
  await readQuestion(tv, seen)
  expect(seen.size).toBe(12)
  await button(tv, "Close room").click()
  await tv.getByRole("dialog").getByRole("button", {name: "Close room", exact: true}).click()
  await button(tv, "Game history").click()
  await expect(tv.getByRole("dialog")).toContainText("#1 Ana")
  expect(errors).toEqual([])
})

test("team selection, language changes and replacement during a round introduction", async ({ page: tv, phones, browser, baseURL }) => {
  const code = await openRoom(tv)
  const url = "/join?code=" + code
  await Promise.all(phones.map((p, index) => join(p, url, index ? "João" : "Luís")))
  await both(phones, "Ready")
  await expect(button(tv, "Start game")).toBeEnabled()
  await button(tv, "Game settings").click()
  await tv.getByLabel("Players").selectOption("2")
  await tv.getByLabel(/^Language/).selectOption("pt-PT")
  await button(tv, "Save settings").click()
  const start = button(tv, "Começar")
  await expect(start).toBeDisabled()
  await expect(button(phones[0], "Pronto")).toBeDisabled()
  await Promise.all(phones.map((p, index) => p.getByRole("button", {name: "Equipa " + (index + 1)}).tap()))
  await both(phones, "Pronto")
  await start.click()
  const spare = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 844, height: 390 } })
  try {
    await spare.goto(url)
    await spare.getByLabel("O teu nome").fill("luís")
    await button(spare, "Substituir comando").tap()
    await expect(phones[0].getByText("Sessão terminada")).toBeVisible()
    await expect(spare.getByText("Luís")).toBeVisible()
    await pick(tv,[spare,phones[1]])
    await both([spare, phones[1]], "OK")
    await expect(spare.locator(".ph-key:enabled")).toHaveCount(4)
    await button(spare, "A Vermelho").tap()
    await expect(spare.getByText("Resposta registada")).toBeVisible()
  } finally { await spare.context().close() }
})

test("host can remove a disconnected player from the pause dialog",async({page:tv,phones})=>{
 const code=await openRoom(tv)
 await Promise.all(phones.map((p,i)=>join(p,"/join",["Ana","Rui"][i],code)))
 await both(phones,"Ready")
 await button(tv,"Start game").click()
 await phones[1].close()
 await expect(button(tv,"Kick offline (1)")).toBeVisible()
 await button(tv,"Pause").click()
 const pause=tv.getByRole("dialog")
 await pause.getByRole("button",{name:"Kick offline (1)"}).click()
 await button(tv,"Rui Kick").click()
 await expect(tv.getByRole("heading",{name:"Ana wins!"})).toBeVisible()
 await expect(button(tv,"Kick offline (1)")).toHaveCount(0)
 await expect(tv.locator(".supportStage")).toBeVisible({timeout:9500})
 const actions=tv.locator(".supportStage .resultActions")
 await expect(actions.locator("button:disabled")).toHaveCount(2)
 await expect(actions.locator(".supportCountdown")).toHaveText(["1","1"])
 await expect(actions.locator("button:enabled")).toHaveCount(2,{timeout:2000})
 await button(tv,"Play again").click()
 await expect(button(tv,"Remove Rui")).toHaveCount(0)
 await expect(button(tv,"Remove Ana")).toBeVisible()
})

test("Gabriel speaks on the display, respects voice settings and stops when paused",async({page:tv,phones})=>{
 await tv.goto("/")
 const voice=tv.getByRole("button",{name:/Gabriel’s voice/})
 await button(tv,"Sound and motion").click()
 await button(tv,"Preview Gabriel").click()
 await expect(tv.locator(".gabriel.voiced")).toBeAttached()
 await voice.click()
 await expect(tv.locator(".gabriel.voiced")).toHaveCount(0)
 await expect(button(tv,"Preview Gabriel")).toBeDisabled()
 await tv.reload()
 await button(tv,"Sound and motion").click()
 await expect(voice).toHaveAttribute("aria-pressed","false")
 await voice.click()
 await button(tv,"Mute").click()
 await expect(button(tv,"Preview Gabriel")).toBeDisabled()
 await button(tv,"Unmute").click()
 const code=await openRoom(tv)
 await Promise.all(phones.map((p,i)=>join(p,"/join",["Ana","Rui"][i],code)))
 await both(phones,"Ready")
 await button(tv,"Start game").click()
 await pick(tv,phones)
 await expect(tv.locator(".gabriel.talk.voiced")).toBeAttached()
 await button(tv,"Pause").click()
 await expect(tv.getByRole("dialog")).toBeVisible()
 await expect(tv.locator(".gabriel.voiced")).toHaveCount(0)
 await button(tv,"Resume").click()
 await expect(tv.locator(".gabriel.talk.voiced")).toBeAttached()
})


test("Gabriel sneaks in and out at the edges during Point Stealer",async({page:tv,phones},info)=>{
 test.setTimeout(100000)
 // Use normal timings so there is time for two separate visits during one question.
 const {makeApp}=await import('../server/app')
 const server=await makeApp(0,':memory:')
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
  const address=server.http.address()
  if(!address||typeof address==='string')throw Error('Missing local address')
  const origin='http://127.0.0.1:'+address.port
  await tv.goto(origin)
  await button(tv,"Create room").click()
  await tv.getByRole('button',{name:/^Casual/}).click()
  const code=(await tv.locator('.roomCode').innerText()).trim()
  await button(tv,'Game settings').click()
  for(let i=0;i<2;i++)await button(tv,'Add round').click()
  const rounds=tv.locator('fieldset')
  for(let i=0;i<3;i++){
   await rounds.nth(i).getByLabel('Questions',{exact:true}).fill('1')
   await rounds.nth(i).getByLabel('Seconds').fill('3')
  }
  await rounds.last().getByLabel('Mode').selectOption('steal')
  await button(tv,'Save settings').click()
  await expect(tv.locator('.lineup')).toContainText('Point Stealer')
  await Promise.all(phones.map((p,i)=>join(p,origin+"/join",["Ana","Rui"][i],code)))
  await both(phones,'Ready')
  await button(tv,'Start game').click()
  for(let i=0;i<3;i++){
   await pick(tv,phones,i===0)
   await expect(tv.locator('.instructions .eye')).toContainText('ROUND '+(i+1),{timeout:22000})
   await expect(tv.locator('.burglar')).toHaveCount(0)
   await both(phones,'OK')
  }
  await pick(tv,phones,false)
  await expect(tv.locator('.explainer .burglar.voiced')).toBeAttached({timeout:22000})
  await tv.screenshot({path:info.outputPath('intro.png')})
  await both(phones,'OK')
  const peek=tv.locator('.burglarPeek')
  await expect(peek.locator('.burglar.voiced')).toBeAttached()
  await expect(tv.locator('.stealBoard .reel')).toBeVisible()
  await expect(peek).toBeInViewport({ratio:.95})
  const edge=await tv.locator('.burglarEdge').boundingBox()
  const tile=await tv.locator('.reel').boundingBox()
  expect(edge&&tile&&(edge.x+edge.width<=tile.x||edge.x>=tile.x+tile.width)).toBeTruthy()
  await tv.screenshot({path:info.outputPath('visit.png')})
  await expect(peek).not.toBeInViewport()
  await expect(peek).toBeInViewport({ratio:.95,timeout:7500})
  await button(tv,'Sound and motion').click()
  await button(tv,'Reduce motion').click()
  await expect(peek).toHaveCount(0)
  await expect(tv.locator('.commentator .burglar')).toBeVisible()
  const prompt=await tv.locator('.stealBoard .prompt').innerText()
  const correct=answers.get(prompt.trim())
  expect(correct).toBeTruthy()
  const nextTile=async(right:boolean)=>{
   const previous=await tv.locator('.reel b').textContent()
   await tv.waitForFunction(({previous,correct,right})=>{
    const current=document.querySelector('.stealBoard .reel b')?.textContent
    return current&&current!==previous&&(current===correct)===right
   },{previous,correct,right},{timeout:22000})
  }
  await nextTile(false)
  const red=phones[0].locator('.ph-key')
  await red.tap()
  await expect(red).toBeDisabled()
  await expect(phones[0].locator('.ph-locked')).toBeVisible()
  await expect(phones[1].locator('.ph-key')).toBeEnabled()
  await nextTile(true)
  await phones[1].locator('.ph-key').tap()
  await expect(phones[1].locator('.picks button')).toBeVisible({timeout:2000})
  await expect(tv.locator('.display.target')).toBeVisible()
  await expect(phones[0].locator('.picks button')).toHaveCount(0)
 }finally{await server.close()}
})

test("Gabriel reads the prompt and reacts only at reveal",async({page:tv,phones},info)=>{
 // Use regular TV timings to check the animated reveal and the switch from preview to answer.
 const {makeApp}=await import('../server/app')
 const server=await makeApp(0,':memory:')
 server.http.listen(0,'127.0.0.1')
 await once(server.http,'listening')
 try{
  const address=server.http.address()
  if(!address||typeof address==='string')throw Error('Missing local address')
  const origin='http://127.0.0.1:'+address.port
  await tv.setViewportSize({width:1280,height:720})
  await tv.goto(origin)
  await button(tv,"Create room").click()
  await tv.getByRole('button',{name:/^Casual/}).click()
  const code=(await tv.locator('.roomCode').innerText()).trim()
  await Promise.all(phones.map((p,i)=>join(p,origin+"/join",["Ana","Rui"][i],code)))
  await both(phones,"Ready")
  await button(tv,"Start game").click()
  await pick(tv,phones)
  await both(phones,"OK")
  const seen=new Set<string>()
  const corner=tv.locator(".commentator")
  await expect(corner.locator(".gabriel.voiced")).toBeAttached()
  for(const result of ["mixed","correct","wrong"]){
   const correct=await readQuestion(tv,seen)
   await expect(corner).toHaveAttribute("data-reaction","neutral")
   await phones[0].locator(".ph-key").nth(result==="wrong"?(correct+1)%4:correct).tap()
   await expect(corner).toHaveAttribute("data-reaction","neutral")
   await phones[1].locator(".ph-key").nth(result==="correct"?correct:(correct+1)%4).tap()
   await expect(corner).toHaveAttribute("data-reaction",result)
   await expect(tv.locator(".person.miss")).toHaveCount(result==="mixed"?1:result==="wrong"?2:0)
   await tv.waitForTimeout(700)
   await tv.screenshot({path:info.outputPath(result+".png")})
  }
 }finally{await server.close()}
})

