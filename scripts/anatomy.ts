// Original teaching diagrams. Coordinates use the same 432-unit canvas as the other science cards.
type Pointer = [x:number,y:number,angle:number]
const ink='#294862'
const inactive='#bacedb'
const highlight='#ff765d'

function diagram(body:string,[x,y,angle]:Pointer){
 return `<g stroke="${ink}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
  ${body}
  <path transform="translate(${x} ${y}) rotate(${angle})" d="M0 0L-36 -27V-11H-83V11H-36V27Z"
    fill="#ffbf13" stroke="#262e47" stroke-width="6"/>
 </g>`
}

// Front view. The person's right side is on the viewer's left.
const organs:Record<string,Pointer>={
 'pic-body-heart':[278,181,180],
 'pic-body-lungs':[342,184,180],
 'pic-body-liver':[99,291,0],
 'pic-body-stomach':[330,314,180]
}
function torso(id:string){
 const fill=(part:string)=>id==='pic-body-'+part?highlight:inactive
 return diagram(`
  <path d="M169 -5V32Q169 46 118 55Q48 62 44 131L36 291L29 440H86L98 290
    Q109 327 94 440H338Q323 327 334 290L346 440H403L396 291L388 131
    Q384 62 314 55Q263 46 263 32V-5" fill="#dae9f2" stroke="#a1bccc"/>
  <path d="M98 290L91 152M334 290L341 152M178 57L209 69M253 57L222 69" stroke="#a1bccc"/>
  <path d="M228 -4V216L246 270" stroke="#839fb2" stroke-width="15" fill="none"/>
  <g fill="none" stroke-width="23">
   <path d="M213 -5V120L162 161M213 120L272 161"/>
   <path d="M213 -5V120L162 161M213 120L272 161" stroke="#bacedb" stroke-width="14"/>
  </g>
  <path d="M207 25H219M207 42H219M207 59H219M207 76H219M207 93H219" stroke="#7894aa" stroke-width="3"/>
  <g fill="${fill('lungs')}">
   <path d="M185 84C148 70 100 156 99 219Q98 246 126 237L172 224Q198 214 197 183L196 111Q196 90 185 84Z"/>
   <path d="M244 84C282 70 333 156 333 219Q334 246 306 237L276 227Q260 219 265 197
    Q271 169 239 156L233 111Q233 90 244 84Z"/>
  </g>
  <path d="M103 191Q145 188 193 162M115 153L161 177M276 188L324 195" stroke-width="4" fill="none"/>
  <path d="M212 172V146Q212 122 236 126Q259 127 251 158M185 169L180 141M227 166L258 141"
    stroke-width="15" fill="none"/>
  <path d="M206 154C180 149 170 184 185 205Q204 228 253 238
    C277 240 277 178 254 163Q242 152 228 156Z" fill="${fill('heart')}"/>
  <path d="M224 159Q206 185 242 222M222 196L248 183" fill="none" stroke-width="4"/>
  <path d="M239 234L244 279L264 270L255 231M207 317Q163 304 162 356H180Q181 331 201 341" fill="${inactive}"/>
  <path d="M244 276Q251 291 233 310Q221 322 203 315L201 341C258 381 322 346 319 290
    Q315 241 274 257L262 266" fill="${fill('stomach')}"/>
  <path d="M275 338Q303 326 303 293" fill="none" stroke-width="4"/>
  <path d="M111 272Q116 239 159 236C202 232 219 258 264 252
    Q267 279 209 285Q169 294 137 324Q99 350 111 272Z" fill="${fill('liver')}"/>
  <path d="M189 242Q204 260 195 288" fill="none" stroke-width="4"/>`,organs[id])
}

const bones:Record<string,Pointer>={
 'pic-leg-femur':[226,111,180],
 'pic-leg-patella':[252,199,180],
 'pic-leg-tibia':[253,310,180],
 'pic-leg-fibula':[150,319,0]
}
function leg(id:string){
 const fill=(part:string)=>id==='pic-leg-'+part?highlight:inactive
 return diagram(`
  <path d="M164 39Q153 63 171 78C180 98 195 148 182 168
   Q159 197 190 210L249 209Q270 193 248 164
   C231 150 215 98 213 75L235 54C270 74 288 28 257 15
   Q229 5 225 33L204 43Q199 48 193 37Q178 20 164 39Z" fill="${fill('femur')}"/>
  <path d="M166 245Q164 226 179 226Q193 226 191 246
   C179 276 176 360 189 385L178 414Q154 407 162 383Q177 319 166 245Z" fill="${fill('fibula')}"/>
  <path d="M181 218Q172 234 192 249C211 274 203 357 193 377
   Q182 401 200 401L233 401Q245 418 254 406L251 385
   C236 368 231 277 251 247Q267 222 256 216Q219 223 181 218Z" fill="${fill('tibia')}"/>
  <path d="M206 249Q218 261 219 308M197 61L200 69" stroke-width="4" fill="none"/>
  <path d="M195 188Q196 174 217 174Q241 173 242 190
   Q244 206 220 222Q195 210 195 188Z" fill="${fill('patella')}"/>`,bones[id])
}

const neurons:Record<string,Pointer>={
 'pic-neuron-dendrites':[195,53,180],
 'pic-neuron-soma':[122,223,-90],
 'pic-neuron-axon':[212,206,135],
 'pic-neuron-myelin':[269,246,180]
}
function neuron(id:string){
 const colour=(part:string)=>id==='pic-neuron-'+part?highlight:inactive
 const branches=`M124 145L82 107L72 66L44 43M72 66L92 23M82 107L40 102L17 78M40 102L17 123
  M130 132L140 79L126 47L135 15M140 79L168 60L187 26M168 60L188 83
  M115 161L64 171L36 158L17 166M64 171L52 215L23 236M52 215L66 244
  M160 132L206 113L220 81M206 113L250 122`
 const axon='M160 177L303 320'
 const endings='M303 320L337 354L379 360L406 346M337 354L345 401M337 354L311 384L307 412M379 360L400 388'
 const sheaths=[234,276].map(x=>
  `<rect x="-24" y="-17" width="48" height="34" rx="14" transform="translate(${x} ${x+17}) rotate(45)"/>`
 ).join('')
 return diagram(`
  <g fill="none">
   <path d="${branches}" stroke-width="14"/>
   <path d="${branches}" stroke="${colour('dendrites')}" stroke-width="6"/>
   <path d="${endings}" stroke-width="10"/>
   <path d="${axon}" stroke-width="22"/>
   <path d="${axon}" stroke="${colour('axon')}" stroke-width="13"/>
  </g>
  <g fill="${inactive}">
   <circle cx="406" cy="346" r="9"/><circle cx="345" cy="401" r="9"/>
   <circle cx="307" cy="412" r="9"/><circle cx="400" cy="388" r="9"/>
  </g>
  <path d="M92 122Q98 139 133 94Q136 130 185 122Q154 151 184 191
   Q155 179 143 199Q123 215 107 191Q100 173 79 168Q109 146 92 122Z" fill="${colour('soma')}"/>
  <circle cx="131" cy="157" r="20" fill="#6684a2"/>
  <circle cx="124" cy="150" r="5" fill="#edf8ff" stroke="none"/>
  <g fill="${colour('myelin')}">${sheaths}</g>`,neurons[id])
}

export function anatomy(id:string){
 if(id in organs)return torso(id)
 if(id in bones)return leg(id)
 if(id in neurons)return neuron(id)
 throw Error('Missing science diagram: '+id)
}
