// The same selection drives both the sprite and its musical phrase.
// A zero in a melody is a rest. Mixed results switch instruments mid-phrase.
export type Reaction='correct'|'wrong'|'mixed'|'timeout'|'neutral'
export type Phrase={motion:string;notes:number[];wave:OscillatorType;step:number;turn?:number}
export const phrases:Record<Reaction,Phrase[]>={
 correct:[
  {motion:'micCheer',notes:[72,76,79,84,91],wave:'square',step:.065},
  {motion:'micVictoryLap',notes:[79,84,0,81,84,88],wave:'triangle',step:.08},
  {motion:'micJackpot',notes:[76,79,83,86,88,91,95,100],wave:'sine',step:.055}
 ],
 wrong:[
  {motion:'micWince',notes:[53,46],wave:'sawtooth',step:.14},
  {motion:'micSink',notes:[65,62,58,55,50,43],wave:'triangle',step:.08},
  {motion:'micRecoil',notes:[60,61,0,49,48],wave:'square',step:.085}
 ],
 mixed:[
  {motion:'micBoth',notes:[53,46,0,72,76,79,84],wave:'sawtooth',step:.08,turn:3},
  {motion:'micDoubleTake',notes:[64,57,0,79,0,88],wave:'square',step:.092,turn:3},
  {motion:'micRecover',notes:[60,55,48,0,67,72,79,88],wave:'triangle',step:.07,turn:4}
 ],
 timeout:[
  {motion:'micTick',notes:[84,0,84,0,60],wave:'triangle',step:.11},
  {motion:'micSleep',notes:[69,65,0,62,57],wave:'sine',step:.11},
  {motion:'micAlarm',notes:[76,72,76,72,0,52],wave:'square',step:.085}
 ],
 neutral:[
  {motion:'micBow',notes:[67,72,76],wave:'triangle',step:.12},
  {motion:'micSwing',notes:[69,74,0,71,76],wave:'sine',step:.09},
  {motion:'micPresent',notes:[72,76,79,0,76],wave:'square',step:.085}
 ]
}

export function reactionPicker(){
 const pools=new Map<Reaction,{remaining:Phrase[];last?:Phrase}>()
 return (result:Reaction)=>{
  const pool:{remaining:Phrase[];last?:Phrase}=pools.get(result)??{remaining:[]}
  if(!pool.remaining.length)pool.remaining=[...phrases[result]]
  const choices=pool.remaining.filter(item=>item!==pool.last)
  const next=choices[Math.floor(Math.random()*choices.length)]
  pool.remaining.splice(pool.remaining.indexOf(next),1)
  pool.last=next
  pools.set(result,pool)
  return next
 }
}
