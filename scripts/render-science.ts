import {writeFileSync} from 'node:fs'
import sharp from 'sharp'
import science from '../data/pictures/science.json'
import {anatomy} from './anatomy'
import {space} from './space'
import {makeFrames,uploadSide} from '../server/render'

// Draw the element symbols as paths so the offline build needs no system fonts.
const symbols={
 H:'M-16 -23V23 M16 -23V23 M-16 0H16',
 O:'M0 -24A20 24 0 1 1 0 24A20 24 0 1 1 0 -24',
 C:'M16 -17A21 24 0 1 0 16 17'
}
function atom(element:keyof typeof symbols,x:number,y:number,r:number){
 const ink=element==='H'?'#123453':'white'
 return `<g transform="translate(${x} ${y}) scale(${r/60})">
  <circle r="60" fill="url(#${element})" stroke="#132b46" stroke-width="5"/>
  <path d="${symbols[element]}" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round"/>
 </g>`
}
const molecules:Record<string,string>={
 'pic-molecule-water':`<path d="M80 274L216 169L352 274" stroke="#607e95" stroke-width="22" fill="none"/>`
   +atom('O',216,169,86)+atom('H',80,274,58)+atom('H',352,274,58),
 'pic-molecule-carbon-dioxide':`<path d="M70 202H362 M70 230H362" stroke="#607e95" stroke-width="14"/>`
   +atom('O',71,216,58)+atom('C',216,216,60)+atom('O',361,216,58),
 'pic-molecule-oxygen':`<path d="M112 198H320 M112 234H320" stroke="#607e95" stroke-width="18"/>`
   +atom('O',108,216,78)+atom('O',324,216,78),
 // A wedge and a dashed bond distinguish the front and back hydrogens.
 'pic-molecule-methane':`<path d="M216 64V219L76 300" stroke="#607e95" stroke-width="18" fill="none"/>
  <path d="M216 219L326 223L340 265Z" fill="#607e95"/>
  <path d="M216 219L244 353" stroke="#607e95" stroke-width="18" stroke-dasharray="9 7"/>`
   +atom('H',216,66,50)+atom('H',76,300,50)+atom('H',249,353,46)+atom('H',350,245,54)+atom('C',216,219,65)
}

// The pointer and the change in contrast both identify the target in Visual Snap.
const pointers:Record<string,[number,number,number]>={
 'pic-plant-roots':[114,352,0],
 'pic-plant-stem':[194,262,0],
 'pic-plant-leaves':[317,199,205],
 'pic-plant-flower':[300,87,180]
}
function plant(id:string){
 const [x,y,angle]=pointers[id]
 const colour=(part:string,fill:string)=>id==='pic-plant-'+part?fill:'#96adba'
 const petals=Array.from({length:8},(_,i)=>
  `<ellipse cy="-44" rx="23" ry="33" transform="rotate(${i*45})"/>`).join('')
 const leaves=[1,-1].map(side=>`<g transform="translate(216 ${side===1?222:241}) scale(${side} 1)">
  <path d="M0 0Q15 -98 132 -86Q111 18 0 0Z" fill="${colour('leaves','#2db76d')}"/>
  <path d="M0 0Q49 -38 104 -70M52 -37L54 -64M75 -52L99 -49" fill="none" stroke-width="6"/>
 </g>`).join('')
 return `<path d="M0 296Q120 282 217 294T432 296V432H0Z" fill="#e1cfb8"/>
 <g stroke="#28485c" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
  <g fill="none" stroke="${colour('roots','#8c4621')}">
   <path d="M216 288V401M216 303Q197 321 166 321L120 371M216 305Q242 328 277 319L348 360M216 341L176 388M216 334L278 394" stroke-width="15"/>
   <path d="M167 321L114 316L86 337M165 327L154 376M193 369L187 404M278 319L338 316L371 333M283 324L303 370M256 373L249 410" stroke-width="8"/>
  </g>
  <path d="M216 117V293" stroke-width="27"/>
  <path d="M216 117V293" stroke="${colour('stem','#42c05c')}" stroke-width="18"/>
  ${leaves}
  <g transform="translate(216 91)" fill="${colour('flower','#ff627c')}">
   ${petals}<circle r="33" fill="${colour('flower','#ffd34d')}"/>
  </g>
  <path transform="translate(${x} ${y}) rotate(${angle})" d="M0 0L-42 -32V-13H-97V13H-42V32Z" fill="#ffb400" stroke="#342e43" stroke-width="6"/>
 </g>`
}

const frames:Record<string,string[]>={}
for(const {id} of Object.values(science).flat()){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${uploadSide}" height="${uploadSide}" viewBox="0 0 432 432">
  <defs>
   <radialGradient id="H" cx=".35" cy=".25" r=".75"><stop stop-color="white"/><stop offset="1" stop-color="#b9dae8"/></radialGradient>
   <radialGradient id="O" cx=".35" cy=".25" r=".75"><stop stop-color="#ff675c"/><stop offset="1" stop-color="#be2044"/></radialGradient>
   <radialGradient id="C" cx=".35" cy=".25" r=".75"><stop stop-color="#516681"/><stop offset="1" stop-color="#182844"/></radialGradient>
  </defs>
  <rect width="432" height="432" fill="#edf8ff"/>
  ${id.startsWith('pic-space-')?space(id):molecules[id]??(id in pointers?plant(id):anatomy(id))}
 </svg>`
 frames[id]=await makeFrames(await sharp(Buffer.from(svg)).png().toBuffer())
}
writeFileSync('data/pictures/science-frames.json',JSON.stringify(frames))
