// Schematic illustrations on the 432-unit science canvas. Keep the star field reproducible.
function dots(count:number,draw:(i:number)=>string){
 return Array.from({length:count},(_,i)=>draw(i)).join('')
}
const sky=`<rect width="432" height="432" fill="#0b1536"/>
 <g fill="#c6eaff">${dots(95,i=>`<circle cx="${(i*137)%431}" cy="${(i*i*73+17)%431}" r="${i%7===0?2:1}" opacity="${.3+i%5*.15}"/>`)}</g>
 <defs>
  <radialGradient id="shade" cx=".28" cy=".24" r=".8">
   <stop stop-color="#fff5c8" stop-opacity=".25"/><stop offset=".52" stop-opacity="0"/>
   <stop offset="1" stop-color="#080c32" stop-opacity=".8"/>
  </radialGradient>
  <radialGradient id="halo">
   <stop stop-color="white"/><stop offset=".22" stop-color="#bff7ff"/><stop offset="1" stop-color="#648dff" stop-opacity="0"/>
  </radialGradient>
 </defs>`

function planet(colour:string,surface:string){
 return `<defs><clipPath id="disc"><circle cx="216" cy="216" r="155"/></clipPath></defs>
 <g clip-path="url(#disc)">
  <rect width="432" height="432" fill="${colour}"/>${surface}
  <circle cx="216" cy="216" r="155" fill="url(#shade)" stroke="#fffae5" stroke-opacity=".4" stroke-width="5"/>
 </g>`
}

const earth=planet('#2074ca',`
 <path fill="#66c98b" d="M66 112L128 83L166 93L176 107L137 125L100 125L86 162L53 154Z
 M145 66L236 57L218 97L180 107Z
 M196 148L213 123L233 126L249 97L281 92L270 125L319 110L371 140L381 237L347 217L330 245L312 198L276 178L255 147L244 164L234 151L222 166L201 167Z
 M214 178L252 175L283 194L303 228L321 225L293 261L288 291L263 322L246 318L230 252L194 246L179 218L196 188Z
 M58 202L90 212L111 236L147 245L158 267L131 290L123 315L100 339L76 267Z"/>
 <path fill="#eaffff" d="M125 54H300L232 77L165 75Z M140 365L203 345L262 355L300 383H145Z"/>
 <path d="M69 173Q141 138 185 177M88 188Q114 168 148 176M137 309Q184 327 216 301M234 119Q314 80 350 158M307 281Q343 288 385 241"
 fill="none" stroke="#fff" stroke-opacity=".78" stroke-width="10" stroke-linecap="round"/>`)
const mars=planet('#e6653a',`
 <path fill="#973d31" d="M55 223Q109 202 163 226L211 265L253 243L305 208L332 131L399 177V329L328 315L293 279L236 316L176 283L120 278Z"/>
 <path d="M68 142Q134 95 181 138T299 140M98 301Q156 282 179 313" fill="none" stroke="#ffad68" stroke-width="22" opacity=".55"/>
 <path fill="#6c2831" d="M106 204L139 192L196 213L237 211L278 237L218 220L186 226L143 203Z"/>
 <path fill="#f3e8da" d="M131 77L163 90L203 82L242 90L290 67L204 42Z M156 365L184 349L225 358L258 350L302 373Z"/>
 <g fill="#b84831" stroke="#f08a55" stroke-width="5"><ellipse cx="145" cy="166" rx="26" ry="19"/>
 <ellipse cx="281" cy="288" rx="34" ry="24"/><circle cx="231" cy="126" r="12"/><circle cx="101" cy="241" r="13"/></g>`)
const jupiter=planet('#edc899',`<g transform="rotate(7 216 216)">
 ${['#976555','#ca8967','#fff2d6','#b85835','#d5814f','#fff2d6','#ffd8a9','#a14e38','#c0724b','#ffedd3','#ae6547','#8d665a'].map((c,i)=>
  `<path d="M35 ${65+i*26} q64 20 154 12t208 -13" stroke="${c}" stroke-width="${i%3===0?25:16}" fill="none"/>`).join('')}
 <ellipse cx="260" cy="263" rx="65" ry="32" fill="#ffe5ab"/>
 <ellipse cx="260" cy="263" rx="53" ry="26" fill="#ef5530"/>
 <path d="M218 268C243 226 331 264 274 275Q239 282 247 264" stroke="#a43a2c" fill="none" stroke-width="7"/></g>`)
function rings(front:boolean){
 return `<g fill="none" transform="rotate(-23 216 216)">
 ${[[-1,27,'#f1cc89'],[-22,9,'#bd9568'],[21,7,'#ffecb3']].map(([offset,width,c])=>
  `<path d="M${36-Number(offset)} 216a${180+Number(offset)} 48 0 0 ${front?0:1} ${360+Number(offset)*2} 0" stroke="${c}" stroke-width="${width}"/>`).join('')}</g>`
}
const saturn=rings(false)+`<g transform="translate(216 216) scale(.71) translate(-216 -216)">`+
 planet('#f3d089',`<g transform="rotate(-23 216 216)"><path d="M39 151H390M39 284H390" stroke="#ca9658" stroke-width="35"/>
 <path d="M39 186H390M39 254H390M39 103H390" stroke="#fff0bd" stroke-width="14"/></g>`)+`</g>`+rings(true)

function spiral(){
 // Vary the distance from each arm's centre line to suggest star-forming regions.
 const stars=dots(1700,i=>{
  const r=14+(i%425)*.43, angle=Math.floor(i/425)*Math.PI/2+Math.log(r)*1.84+.16*Math.sin(i*37)
  const x=216+r*Math.cos(angle),y=216+r*Math.sin(angle)
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${1+i%4}" fill="${['#94dfff','#6e83fd','#ffa8ec','#f2fbff','#83a9ff'][i%5]}" opacity="${.3+i%6*.1}"/>`
 })
 return stars+'<circle cx="216" cy="216" r="87" fill="url(#halo)"/><circle cx="216" cy="216" r="14" fill="#fff3b1"/>'
}
const objects:Record<string,string>={
 earth,mars,jupiter,saturn,spiral:spiral(),
 comet:`<path d="M103 298Q161 141 421 22Q205 180 140 332Z" fill="#6b99ff" opacity=".55"/>
  <path d="M101 303Q192 132 388 52Q198 164 129 321Z" fill="#b7cfff"/>
  <path d="M101 308L410 94L128 335Z" fill="#51e5ff"/>
  <path d="M112 319L383 115" stroke="#e5feff" stroke-width="7"/>
  <circle cx="119" cy="312" r="110" fill="url(#halo)"/>
  <path d="M82 309L105 282L145 287L153 321L120 346L89 336Z" fill="#85baca" stroke="white" stroke-width="6"/>
  <path d="M82 309L115 320L145 287L153 321L120 346L89 336Z" fill="#4262a0"/>`,
 'black-hole':`<g transform="rotate(-12 216 216)">
  <circle cx="216" cy="216" r="180" fill="url(#halo)" opacity=".5"/>
  ${dots(9,i=>`<circle cx="216" cy="216" r="${90+4*i}" stroke="${i<3?'#fff5b2':'#ff7939'}" stroke-width="5" opacity="${1-i/10}" fill="none"/>`)}
  <circle cx="216" cy="216" r="89" fill="#020315"/>
  ${dots(10,i=>`<path d="M7 208Q216 ${245+i*12} 425 208Q216 ${205+i*5} 7 208" fill="${i<4?'#fff6b8':'#ff702a'}" opacity=".24"/>`)}
  <path d="M8 208Q216 264 424 208" stroke="#fff4b6" stroke-width="7" fill="none"/></g>`,
 pulsar:`<g fill="none" stroke="#ff82ca" stroke-width="4" transform="rotate(34 216 216)">
  ${dots(4,i=>`<ellipse cx="216" cy="216" rx="${87+i*32}" ry="${36+i*14}" opacity="${.85-i*.13}"/>`)}
  <path d="M176 0H256L218 216L256 432H176L214 216Z" fill="#76e8ff" stroke="none"/>
  <path d="M216 0V432" stroke="white" stroke-width="9"/>
  <circle cx="216" cy="216" r="96" fill="url(#halo)" stroke="none"/>
  <circle cx="216" cy="216" r="37" fill="white" stroke="#92f3ff"/></g>
  <path d="M216 60V367" stroke="#eee" stroke-dasharray="11 10" stroke-width="4"/>
  <path d="M157 92C112 52 323 48 280 90" fill="none" stroke="#ffcd52" stroke-width="7"/>
  <path d="M268 102L280 70L302 91Z" fill="#ffcd52"/> `
}

const targets:Record<string,[number,number,number]>={
 fairing:[278,61,180],payload:[166,114,0],tanks:[275,211,180],nozzle:[165,381,0]
}
function rocket(part:string){
 const [x,y,angle]=targets[part]
 const fill=(name:string)=>part===name?'#ff7850':'#b0c9dc'
 return `<g stroke="#223655" stroke-width="5" stroke-linejoin="round">
  <rect x="154" y="146" width="124" height="196" rx="8" fill="#ecf7ff"/>
  <path d="M176 296V323H256V240M216 320V352" fill="none" stroke-width="9"/>
  <g fill="${fill('tanks')}"><rect x="169" y="158" width="94" height="75" rx="28"/>
   <rect x="169" y="239" width="94" height="72" rx="28"/></g>
  <path d="M184 193V215M184 267V290" stroke="white" opacity=".8" stroke-linecap="round"/>
  <rect x="188" y="326" width="56" height="32" rx="8" fill="#7e98b5"/>
  <path d="M194 356H238Q242 380 265 407H167Q190 380 194 356Z" fill="${fill('nozzle')}"/>
  <path d="M144 145V104Q144 47 216 12Q288 47 288 104V145H267V104Q267 65 216 37Q165 65 165 104V145Z" fill="${fill('fairing')}"/>
  <path d="M175 146H259L244 131H188Z" fill="#738fad"/>
  <g fill="${fill('payload')}">
   <rect x="196" y="86" width="40" height="47" rx="5"/>
   <path d="M216 86V73M200 65Q216 86 232 65Z" stroke="#f4f9ff"/>
   <path d="M173 94H196V126H173ZM236 94H259V126H236Z"/>
   <path d="M174 110H194M237 110H258" stroke-width="3"/>
  </g>
  <path transform="translate(${x} ${y}) rotate(${angle})" d="M0 0L-42 -31V-13H-105V13H-42V31Z" fill="#ffcf4b" stroke="#fff4be"/>
 </g>`
}

export function space(id:string){
 const key=id.slice('pic-space-'.length)
 if(key in targets)return sky+rocket(key)
 if(!Object.hasOwn(objects,key))throw Error('Missing space diagram: '+id)
 return sky+objects[key]
}
