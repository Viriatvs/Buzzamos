// Gabriel speaks an invented language. Only the rhythm, pitch and pauses
// depend on the displayed line. There is no dictionary or speech service.
export const sampleRate=16000
const vowels=[
 [740,1190,2500],[340,2200,2970],[500,890,2450],
 [520,1810,2580],[360,780,2150],[630,1470,2410]
]
export function babble(text:string,limit:number){
 let seed=17
 for(const c of text)seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const words=text.trim().split(/\s+/).filter(Boolean)
 const beats=words.flatMap(word=>{
  const count=Math.max(1,Math.min(4,Math.round(word.length/3.6)))
  return Array.from({length:count},(_,i)=>({
   stress:i===0, vowel:Math.floor(random()*vowels.length),
   attack:Math.floor(random()*5),length:.095+random()*.048+(i===0?.033:0),
   pause:i<count-1?.004:/[.!?…]$/.test(word)?.18:/[,·:;]$/.test(word)?.11:.031
  }))
 })
 // Sample across the whole line for long instructions so the ending still has expression.
 const count=Math.min(beats.length,Math.max(1,Math.floor(limit/.175)))
 const samples=new Float32Array(Math.ceil(sampleRate*limit))
 const mouth:{start:number;end:number}[]=[]
 let offset=0
 const phrase=Array.from({length:count},(_,i)=>beats[Math.round(i*(beats.length-1)/Math.max(1,count-1))])
 const tempo=Math.min(1,limit/phrase.reduce((s,b)=>s+b.length+b.pause,.068))
 for(let i=0;i<count;i++){
  const beat=phrase[i]
  const last=i===count-1
  const size=Math.min(samples.length-offset,Math.floor(sampleRate*tempo*(beat.length+(last?.068:0))))
  if(size<sampleRate*.05)break
  mouth.push({start:offset/sampleRate,end:(offset+size*.81)/sampleRate})
  const base=156+(beat.stress?24:0)+random()*27+15*Math.sin(i*1.6)
  const lift=last?(/\?\s*$/.test(text)?77:-46):random()*42-23
  const vowel=vowels[beat.vowel]
  const onset=beat.attack===0?[260,1040,2180]:vowels[(beat.vowel+2)%vowels.length]
  // Three resonances turn a glottal pulse train into vowel sounds.
  const filters=[95,135,210].map(width=>({r:Math.exp(-Math.PI*width/sampleRate),a:0,b:0,c:0}))
  let phase=0,previous=0
  for(let n=0;n<size;n++){
   const t=n/size
   phase=(phase+(base+lift*t+12*Math.sin(t*Math.PI))/sampleRate)%1
   const pulse=phase<.26?1-phase/.26:0
   const air=random()*2-1
   const hiss=beat.attack===1&&t<.22
   const plosive=beat.attack===3&&t<.08
   const input=hiss?air*.18:plosive?air*.38:pulse-previous+air*.009
   previous=pulse
   let out=0
   for(let j=0;j<3;j++){
    const f=filters[j]
    if(n%16===0){
     const hz=onset[j]+(vowel[j]-onset[j])*Math.min(1,t*3.6)
     f.c=2*f.r*Math.cos(2*Math.PI*hz/sampleRate)
    }
    const y=input+f.c*f.a-f.r*f.r*f.b
    f.b=f.a;f.a=y
    out+=y*[.39,.24,.14][j]
   }
   const env=Math.min(1,t*(beat.attack===2?40:10),(1-t)*4)
   samples[offset+n]=Math.round(96*Math.tanh(out*.74)*env*(beat.stress?1:.8))/96
  }
  offset+=size+Math.floor(sampleRate*beat.pause*tempo)
 }
 return {samples:samples.subarray(0,Math.min(offset,samples.length)),mouth}
}
