import { makeApp } from "./app"
import { publicOrigin } from "./input"
const port=Number(process.env.PORT || 3000)
const app=await makeApp(port)
app.http.listen(port,"0.0.0.0",()=>{
  console.log("Buzz’a-mos display    http://localhost:"+port)
  const origin=publicOrigin(undefined,port)
  console.log(origin ? "TV and phones        "+origin : "Connect to Wi-Fi to enable phone joining.")
  if (process.env.BUZZ_FAST==="1") console.warn("Fast test timing enabled")
})
for (const signal of ["SIGINT","SIGTERM"]) {
  process.once(signal,async()=>{
    await app.close()
    process.exit(0)
  })
}
