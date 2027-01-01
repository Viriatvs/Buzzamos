import { networkInterfaces } from "node:os"
import sharp from "sharp"
import { z } from "zod"
import { codePattern, RuleError } from "./config"
import { teamRoundMode,minQuestions,minSeconds,topicIds,topicsFor,modes,pictureMode,pictureSets,type Regular } from "../shared"

const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/)
const lang = z.enum(["en","pt-PT"])
const code = z.string().trim().toUpperCase().regex(codePattern)
const name = z.string().max(80)
  .transform(s=>s.normalize("NFKC").trim().replace(/\s+/gu," "))
  .refine(s=>!!s && Array.from(s).length<=16 && !/[\p{Cc}\p{Cf}<>]/u.test(s))
const team = z.number().int().min(0).max(4)
const phaseId = z.string().uuid()
const category = z.string().regex(/^[a-z0-9_-]{1,32}$/)
const settings = z.object({
  lang, teamPreset:z.literal(true).optional(), teams:team.refine(n=>n!==1),
  rounds:z.array(z.object({
    mode:z.enum(Object.keys(modes) as [Regular,...Regular[]]),
    count:z.number().int().min(1).max(20),
    seconds:z.number().int().min(3).max(60),
    category,
    topic:z.enum(topicIds).optional(),
    difficulty:z.enum(["all","easy","medium","hard"])
  }).refine(r=>r.count>=minQuestions(r.mode)&&r.seconds>=minSeconds(r.mode)).refine(r=>!pictureMode(r.mode)||r.category==="custom"||/^cat-[a-f0-9]{16}$/.test(r.category)||Object.hasOwn(pictureSets,r.category)).refine(r=>!r.topic || topicsFor(r.category).includes(r.topic))).min(1).max(17)
}).refine(s=>!s.teamPreset || (s.teams>=2 && s.rounds.length===5 && s.rounds.every(r=>r.count===6&&teamRoundMode(r.mode))))
export const input = z.union([
  z.object({type:z.literal("create"),lang,hostToken:token.optional(),solo:z.boolean().optional(),debug:z.boolean().optional()}),
  z.object({type:z.literal("restore"),code,token,role:z.enum(["host","phone"])}),
  z.object({type:z.literal("inspect"),code}),
  z.object({type:z.literal("join"),code,name,team,avatar:z.string().min(32).max(175000)}),
  z.object({type:z.literal("replace"),code,name}),
  z.object({type:z.literal("ready"),ready:z.boolean()}),
  z.object({type:z.literal("team"),team}),
  z.object({type:z.literal("select"),id:z.string().uuid(),phaseId}),
  z.object({type:z.literal("answer"),choice:z.number().int().min(0).max(3),phaseId}),
  z.object({type:z.literal("start"),phaseId,category:category.optional(),name:name.optional()}),
  z.object({type:z.enum(["ok","sponsorClick","skipSponsor","sponsorEnded","sponsorFailed","skip","pause","resume","end","replay"]),phaseId}),
  z.object({type:z.literal("kick"),id:z.string().uuid(),offlineOnly:z.boolean().optional()}),
  z.object({type:z.literal("settings"),settings}),
  z.object({type:z.literal("history"),hostToken:token}),
])

export async function avatarPng(value:string) {
  try {
    if (!/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(value)) throw new Error()
    const bytes=Buffer.from(value.slice(value.indexOf(",")+1),"base64")
    if (bytes.length>131072 || !bytes.subarray(0,8).equals(Buffer.from("89504e470d0a1a0a","hex"))) throw new Error()
    const png=sharp(bytes,{limitInputPixels:1024*1024})
    const meta=await png.metadata()
    if (!meta.width || !meta.height || meta.width>1024 || meta.height>1024) throw new Error()
    const result=await png.resize(128,128,{fit:"inside",withoutEnlargement:true,kernel:"nearest"}).png({palette:true}).toBuffer()
    return "data:image/png;base64,"+result.toString("base64")
  } catch {
    throw new RuleError("Invalid drawing. Try a default avatar. / Desenho inválido. Escolhe outro avatar.")
  }
}

export function lanIp() {
  const candidates = Object.entries(networkInterfaces()).flatMap(([name,entries])=>
    (entries??[]).filter(f=>!f.internal && f.family==="IPv4" && !f.address.startsWith("169.254."))
      .map(f=>({ip:f.address,priority:
        (/virtual|wsl|hyper-v|vmware|docker|vethernet|vpn|tun/i.test(name) ? -100 : 0)
        + (/wi-?fi|wlan|wireless/i.test(name) ? 30 : 0)
        + (/^192\.168\.[01]\./.test(f.address) ? 20 : 0)
        + (/^(192\.168\.|10\.)/.test(f.address) ? 10 : 0)})))
  return candidates.sort((a,b)=>b.priority-a.priority)[0]?.ip
}

export function publicOrigin(host:string|undefined,port:number) {
  const candidate=process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || "http://"+(host||"localhost:"+port)
  const url = new URL(candidate)
  if (url.protocol!=="http:" && url.protocol!=="https:") throw new Error("PUBLIC_URL must use HTTP or HTTPS")
  if (/^(localhost|127\..*|0\.0\.0\.0|\[::1\])$/i.test(url.hostname)) {
    // Container interfaces are unreachable from most phones on the host LAN.
    if (process.env.BUZZ_CONTAINER==="1") return ""
    const ip=lanIp()
    if (!ip) return ""
    url.hostname=ip
  }
  return url.origin
}

