import { mkdirSync } from "node:fs"
import { dirname } from "node:path"
import { standings, type Room } from "./engine"
import {gameHistoryPageSize,type HistoryItem,type Settings,type GameRecord} from "../shared"
import type { Bank } from "./content"

import {usageStore,usageChanges,postgresSQL} from './usage'

interface Store extends ReturnType<typeof usageStore> {
  load():Promise<Room[]>
  commit(room:Room,previous:Room):Promise<void>
  history(owner:string):Promise<HistoryItem[]>
  gameHistory(offset:number):Promise<GameRecord[]>
  close():Promise<void>
}

const day = 86_400_000
const recent = () => Date.now()-90*day
const snapshot = (r:Room) => JSON.stringify(r)
function summary(r:Room):HistoryItem {
  return {
    code:r.code, date:new Date(r.finishedAt!).toISOString(),
    players:standings(r).map(({name,team,rank,score})=>({name,team,rank,score})).sort((a,b)=>a.rank-b.rank)
  }
}

function gameRecord(row:Record<string,unknown>):GameRecord {
  const startedAt=Number(row.started)
  const rounds:Settings['rounds']=JSON.parse(String(row.rounds??'[]'))
  const players:HistoryItem['players']=JSON.parse(String(row.players??'[]'))
  const scores=players.sort((a,b)=>b.score-a.score||a.rank-b.rank).map(({name,score})=>({name,score}))
  return {code:String(row.code),startedAt,duration:Math.max(0,Number(row.finished)-startedAt),
    players:scores.length,scores,origin:typeof row.origin==='string'?row.origin:null,
    modes:rounds.map(round=>round.mode)}
}
function transcript(r:Room) {
  return {
    origin:r.hostOrigin??null,
    startedAt:r.startedAt, finishedAt:r.finishedAt, settings:r.settings, tuning:r.tuning, games:r.games,
    players:r.players.map(({id,name,team,seedOrder,outAt,score,correct,responseMs})=>
      ({id,name,team,seedOrder,outAt,score,correct,responseMs})), challenges:r.log,
  }
}

async function sqlite(bank:Bank, file:string):Promise<Store> {
  const { DatabaseSync } = await import("node:sqlite")
  if (file!==":memory:") mkdirSync(dirname(file),{recursive:true})
  const db=new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS room(code TEXT PRIMARY KEY, updated INTEGER, state TEXT);
    CREATE TABLE IF NOT EXISTS result(id TEXT PRIMARY KEY, host TEXT, ended INTEGER, summary TEXT, log TEXT);
    CREATE INDEX IF NOT EXISTS result_host ON result(host, ended);
    CREATE TABLE IF NOT EXISTS question_play(
      game TEXT,question TEXT,host TEXT,started INTEGER,shown INTEGER,
      hits INTEGER DEFAULT 0,misses INTEGER DEFAULT 0,PRIMARY KEY(game,question));
    CREATE INDEX IF NOT EXISTS question_play_host_started_idx ON question_play(host,started);
    CREATE TABLE IF NOT EXISTS rotation_config(id INTEGER PRIMARY KEY,cooldown INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS question(id TEXT PRIMARY KEY, payload TEXT);
  `)
  const recordQuestion=db.prepare("INSERT INTO question VALUES(?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload")
  db.exec("BEGIN")
  for (const q of bank.values()) recordQuestion.run(q.id,JSON.stringify(q))
  db.prepare("DELETE FROM result WHERE ended<?").run(recent())
  db.prepare("DELETE FROM room WHERE updated<?").run(Date.now()-day)
  db.exec("COMMIT")
  const write=db.prepare("INSERT OR REPLACE INTO room VALUES(?,?,?)")
  const archive=db.prepare("INSERT OR IGNORE INTO result VALUES(?,?,?,?,?)")
  const history=db.prepare("SELECT summary FROM result WHERE host=? AND ended>=? ORDER BY ended DESC LIMIT 50")
  const games=db.prepare(`SELECT summary->>'$.code' AS code,log->>'$.startedAt' AS started,
    ended AS finished,summary->>'$.players' AS players,
    log->>'$.origin' AS origin,log->>'$.settings.rounds' AS rounds
    FROM result WHERE ended>=? ORDER BY ended DESC,id DESC LIMIT ? OFFSET ?`)
  // Commands within a room are serialized. Share the disk sync across
  // independent rooms, and acknowledge only after the outer COMMIT.
  type Pending={r:Room;previous:Room;done:()=>void;fail:(error:unknown)=>void}
  const pending:Pending[]=[]
  function flush(){
    const batch=pending.splice(0)
    try{
      db.exec("BEGIN")
      for(const item of batch){
        const {r,previous}=item
        db.exec("SAVEPOINT checkpoint")
        try{
          for(const {sql,args} of usageChanges(r,previous))db.prepare(sql).run(...args)
          if (r.phase==="ended") db.prepare("DELETE FROM room WHERE code=?").run(r.code)
          else write.run(r.code,Date.now(),snapshot(r))
          if (r.phase==="podium") archive.run(r.gameId,r.host,r.finishedAt,JSON.stringify(summary(r)),JSON.stringify(transcript(r)))
        }catch(error){
          db.exec("ROLLBACK TO checkpoint")
          item.fail(error)
        }
        db.exec("RELEASE checkpoint")
      }
      db.exec("COMMIT")
      for(const item of batch)item.done()
    }catch(error){
      try{db.exec("ROLLBACK")}catch{/* SQLite may already have rolled back. */}
      for(const item of batch)item.fail(error)
    }
  }
  return {
    async load() {
      return db.prepare("SELECT state FROM room").all().map(row=>JSON.parse(String(row.state)))
    },
    ...usageStore(async(sql,...args)=>db.prepare(sql).all(...args),async(sql,...args)=>db.prepare(sql).run(...args)),
    commit(r,previous) {
      return new Promise<void>((done,fail)=>{
        pending.push({r,previous,done,fail})
        if(pending.length===1)setImmediate(flush)
      })
    },
    async history(owner) {return history.all(owner,recent()).map(row=>JSON.parse(String(row.summary)))},
    async gameHistory(offset){return games.all(recent(),gameHistoryPageSize+1,offset).map(gameRecord)},
    async close() {db.close()},
  }
}

// Single process owns room commands. Redis mirrors live checkpoints only after
// the PostgreSQL transaction commits. Cold recovery reads the durable version.
async function postgres(bank:Bank):Promise<Store> {
  const { PrismaClient }=await import("@prisma/client")
  const db=new PrismaClient()
  const redis=process.env.REDIS_URL ? (await import("redis")).createClient({url:process.env.REDIS_URL}) : null
  redis?.on("error",()=>console.warn("Redis unavailable. Using PostgreSQL."))
  if (redis) await redis.connect()
  await db.$transaction([
    ...Array.from(bank.values(),q=>{
      const payload=JSON.parse(JSON.stringify(q))
      return db.question.upsert({where:{id:q.id}, create:{id:q.id,payload}, update:{payload}})
    }),
    db.matchResult.deleteMany({where:{endedAt:{lt:new Date(recent())}}}),
    db.roomSnapshot.deleteMany({where:{updatedAt:{lt:new Date(Date.now()-day)}}})
  ])
  return {
    async load() {
      const rows=await db.roomSnapshot.findMany()
      return rows.map(({state})=>state as unknown as Room)
    },
    ...usageStore((sql,...args)=>db.$queryRawUnsafe(postgresSQL(sql),...args),
      (sql,...args)=>db.$executeRawUnsafe(postgresSQL(sql),...args)),
    async commit(r,previous) {
      const changes=usageChanges(r,previous)
      const state=JSON.parse(snapshot(r))
      const code=r.code
      await db.$transaction(async tx=>{
        for(const {sql,args} of changes)await tx.$executeRawUnsafe(postgresSQL(sql),...args)
        if (r.phase==="ended") await tx.roomSnapshot.deleteMany({where:{code}})
        else await tx.roomSnapshot.upsert({where:{code},create:{code,state},update:{state}})
        if (r.phase==="podium") await tx.matchResult.upsert({
          where:{id:r.gameId},update:{},
          create:{id:r.gameId,host:r.host,endedAt:new Date(r.finishedAt!),
            summary:JSON.parse(JSON.stringify(summary(r))), log:JSON.parse(JSON.stringify(transcript(r)))}
        })
      })
      if (redis?.isReady) {
        const key="buzzamos:room:"+code
        const write=r.phase==="ended" ? redis.del(key) : redis.set(key,snapshot(r),{EX:86_400})
        void write.catch(()=>console.warn("Skipping Redis cache write"))
      }
    },
    async gameHistory(offset){
      const rows=await db.$queryRaw<Record<string,unknown>[]>`SELECT summary->>'code' AS code,
        log->>'startedAt' AS started,log->>'finishedAt' AS finished,
        summary->>'players' AS players,log->>'origin' AS origin,
        log->'settings'->>'rounds' AS rounds FROM "MatchResult"
        WHERE "endedAt">=${new Date(recent())} ORDER BY "endedAt" DESC,id DESC LIMIT ${gameHistoryPageSize+1} OFFSET ${offset}`
      return rows.map(gameRecord)
    },
    async history(host) {
      const rows=await db.matchResult.findMany({
        where:{host,endedAt:{gte:new Date(recent())}},select:{summary:true},orderBy:{endedAt:"desc"},take:50
      })
      return rows.map(row=>row.summary as unknown as HistoryItem)
    },
    async close() {if (redis?.isOpen) redis.destroy(); await db.$disconnect()},
  }
}
export async function storage(bank:Bank,file=process.env.BUZZ_DB) {
  return !file && process.env.DATABASE_URL ? postgres(bank) : sqlite(bank,file||".buzzamos/data.db")
}

