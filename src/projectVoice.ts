import {projectUrl,type ProjectTake,type Take} from './voicePack'

// Store just the voice samples in a consistent, browser-independent format.
export async function wav(blob:Blob){
 const rate=24000
 const decoded=await new OfflineAudioContext(1,1,rate).decodeAudioData(await blob.arrayBuffer())
 const context=new OfflineAudioContext(1,decoded.length,rate)
 const source=context.createBufferSource()
 source.buffer=decoded
 source.connect(context.destination)
 source.start()
 const audio=(await context.startRendering()).getChannelData(0)
 const bytes=new ArrayBuffer(44+2*audio.length)
 const view=new DataView(bytes)
 const tag=(i:number,text:string)=>new Uint8Array(bytes,i,text.length).set(new TextEncoder().encode(text))
 tag(0,'RIFF')
 view.setUint32(4,bytes.byteLength-8,true)
 tag(8,'WAVEfmt ')
 view.setUint32(16,16,true)
 view.setUint16(20,1,true)
 view.setUint16(22,1,true)
 view.setUint32(24,rate,true)
 view.setUint32(28,rate*2,true)
 view.setUint16(32,2,true)
 view.setUint16(34,16,true)
 tag(36,'data')
 view.setUint32(40,audio.length*2,true)
 audio.forEach((v,i)=>view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,v))*32767),true))
 return new Blob([bytes],{type:'audio/wav'})
}

export async function editProject(take:ProjectTake,blob?:Blob){
 const response=await fetch(projectUrl(take),{
  method:blob?'PUT':'DELETE',headers:{'X-Gabriel':'1'},body:blob?await wav(blob):undefined
 })
 if(!response.ok)throw Error('Project write failed')
}

// Decode one at a time so large imported packs don't hold every WAV in memory.
export async function copyPhrases(clips:Take[],progress?:(text:string)=>void){
 for(const [index,clip] of clips.entries()){
  progress?.((index+1)+' / '+clips.length)
  await editProject(clip,clip.blob)
 }
}
