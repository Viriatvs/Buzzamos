import sharp from "sharp"
export const uploadSide=432
export async function makeFrames(full:Buffer,icon=""){
 const {width,height}=await sharp(full).metadata()
 if(!width||width!==height)throw Error('Expected square picture')
 const sizes=[4,6,9,13,20,32,56,width]
 const encode=async(img:sharp.Sharp)=>(await img.png({palette:true,colours:64}).toBuffer()).toString("base64")
 const frames=await Promise.all(sizes.map(size=>encode(sharp(full).resize(size,size))))
 for(const units of [16,24,34,48,66,88,114]){
  const side=Math.round(width*units/144)
  const offset=Math.floor((width-side)/2)
  // The golf pin sits left of centre, so follow its pole as the crop opens.
  const left=icon==='flag-in-hole'?Math.round(offset*.58):offset
  const crop=sharp(full).extract({left,top:offset,width:side,height:side})
  const rgba=await crop.clone().ensureAlpha().raw().toBuffer()
  if(!rgba.some((b,i)=>i%4===3&&b>64))throw Error('Empty picture crop: '+icon)
  frames.push(await encode(crop))
 }
 return frames
}
