import type {Room} from './engine'
import type {Rotation} from './content'
import {social} from '../shared'

type Query=(sql:string,...args:(string|number)[])=>Promise<Record<string,unknown>[]>
type Write=(sql:string,...args:(string|number)[])=>Promise<unknown>

export function usageStore(query:Query,write:Write){
 return {
  async rotation(host:string):Promise<Rotation>{
   const rows=await query(`WITH plays AS (
    SELECT question,shown,DENSE_RANK() OVER (ORDER BY started DESC,game DESC) AS position
    FROM question_play WHERE host=?
   )
   SELECT question,COUNT(*) AS total,MAX(shown) AS latest,
     CASE WHEN MIN(position)<=COALESCE((SELECT cooldown FROM rotation_config WHERE id=1),3)
       THEN 1 ELSE 0 END AS blocked
   FROM plays GROUP BY question`,host)
   return Object.fromEntries(rows.map(row=>[row.question,[Number(row.blocked),Number(row.total),Number(row.latest)]]))
  },
  async statistics(){
   const [summary]=await query(`SELECT COUNT(DISTINCT game) AS games,
    COALESCE((SELECT cooldown FROM rotation_config WHERE id=1),3) AS cooldown FROM question_play`)
   const rows=await query(`SELECT question,COUNT(*) AS total,MAX(shown) AS latest,
    SUM(hits) AS hits,SUM(misses) AS misses FROM question_play GROUP BY question`)
   return {games:Number(summary.games),cooldown:Number(summary.cooldown),
    counts:new Map(rows.map(row=>[String(row.question),{total:Number(row.total),latest:Number(row.latest),hits:Number(row.hits),misses:Number(row.misses)}]))}
  },
  setCooldown:(n:number)=>write('INSERT INTO rotation_config(id,cooldown) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET cooldown=excluded.cooldown',n),
  reset:()=>write('DELETE FROM question_play')
 }
}

// Keep the presentation and its room checkpoint in the same transaction.
// Answers may arrive in a later checkpoint or never arrive for abandoned games.
export function usageChanges(r:Room,previous:Room){
 const changes:{sql:string;args:(string|number)[]}[]=[]
 for(const {id,at} of r.presentations??[])changes.push({
  sql:'INSERT INTO question_play(game,question,host,started,shown) VALUES(?,?,?,?,?) ON CONFLICT(game,question) DO NOTHING',
  args:[r.gameId,id,r.host,r.startedAt,at]
 })
 delete r.presentations
 for(const event of r.log.slice(previous.gameId===r.gameId?previous.log.length:0)){
  if(social(event.mode))continue
  const answered=event.answers.filter(a=>a.choice!==null)
  const hits=answered.filter(a=>a.correct).length
  changes.push({sql:'UPDATE question_play SET hits=?,misses=? WHERE game=? AND question=?',
   args:[hits,answered.length-hits,r.gameId,event.question.id]})
 }
 return changes
}

// SQL text comes exclusively from the constants above. Values stay bound.
export function postgresSQL(sql:string){
 let index=0
 return sql.replace(/\?/g,()=>'$'+(++index))
}
