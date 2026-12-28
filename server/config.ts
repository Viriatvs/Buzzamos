import { randomBytes, randomInt, createHash } from "node:crypto"
import { gameTiming, type Lang } from "../shared"

export const rules = {
  bonus:500, miss:250, shields:2, regularPoints: 1000, speedMin: 200, speedMax: 1000, penaltyMs: 10000,
  ... (process.env.BUZZ_FAST === "1" ? {
    targetMs:600,voteMs:800,fuseMin:1000,fuseMax:1500,previewMs: 100, revealMs: 200, standingsMs: 250, finalQuestionMs: 1200,
    msPerPoint: 0.5, disconnectedGraceMs: 450, screenGraceMs: 400, regularMs: 1200,
  } : {
    targetMs:8000,voteMs:14000,fuseMin:gameTiming.fuseMinSeconds*1000,fuseMax:gameTiming.fuseMaxSeconds*1000,finalQuestionMs:gameTiming.seconds*1000,
    previewMs:gameTiming.previewMs, revealMs:gameTiming.revealMs, standingsMs:6000,
    msPerPoint: 10, disconnectedGraceMs: 20_000, screenGraceMs: 5000, regularMs: 0,
  }),
}
export type Rules = typeof rules
export const codePattern = /^[A-Z0-9]{6}$/
const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
export const freshCode = () => Array.from({length:6}, () => letters[randomInt(letters.length)]).join("")
export const secret = () => randomBytes(32).toString("base64url")
export const digest = (token:string) => createHash("sha256").update(token).digest("hex")
export function shuffle<T>(input: readonly T[]) {
  const values = [...input]
  for (let i=values.length-1;i>0;i--) {
    const j = randomInt(i+1)
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  return values
}

export const tr = (lang:Lang, en:string, pt:string) => lang === "en" ? en : pt
export class RuleError extends Error {}
export function reject(lang:Lang, en:string, pt:string): never {
  throw new RuleError(tr(lang, en, pt))
}

