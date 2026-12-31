import {useContext,useId,type CSSProperties} from 'react'
import {Presenter,PresenterSprite,type Pose} from './Presenters'

const glyph:Record<string,string[]> = {
 B:['1111110','1100011','1100011','1111110','1111110','1100011','1100011','1100011','1111110'],
 U:['1100011','1100011','1100011','1100011','1100011','1100011','1100011','1100011','0111110'],
 Z:['1111111','1111111','0000111','0001110','0011100','0111000','1110000','1111111','1111111'],
 A:['0111110','1110111','1100011','1100011','1111111','1111111','1100011','1100011','1100011'],
 M:['110000011','111000111','111101111','111111111','110111011','110010011','110000011','110000011','110000011'],
 O:['0111110','1110111','1100011','1100011','1100011','1100011','1100011','1110111','0111110'],
 S:['0111111','1111111','1100000','1100000','0111110','0000011','0000011','1111111','1111110'],
 '-':['0000','0000','0000','1111','1111'],
 '’':['11','11','01','10']
}
function letters(){
 let x=0,base='',shine=''
 for(const c of 'BUZZ’A-MOS'){
  const rows=glyph[c]
  rows.forEach((row,y)=>[...row].forEach((v,i)=>{
   if(v==='0')return
   base+='M'+(x+i)+' '+y+'h1v1h-1Z'
   if(rows[y-1]?.[i]!=='1')shine+='M'+(x+i)+' '+y+'h1v.37h-1Z'
  }))
  x+=rows[0].length+1
 }
 return {base,shine,width:x-1}
}
const logo=letters()
export function Title(){
 const id=useId().replaceAll(':','')
 return <svg className="wordmark" aria-label="Buzz’a-mos" role="img" viewBox={`-3 -2 ${logo.width+7} 16`} xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id={id} x2="0" y2="100%"><stop stopColor="#fffccc"/><stop offset=".18" stopColor="#fff66c"/><stop offset=".49" stopColor="#ffde23"/><stop offset=".5" stopColor="#ffbd13"/><stop offset="1" stopColor="#ff841b"/></linearGradient>
   <path d={logo.base} id={id+"title"}/>
  </defs>
  <g transform="skewX(-6)" strokeLinejoin="miter">
   {[2.7,1.35,0].map(y=><use key={y} href={'#'+id+'title'} y={y} stroke="#10052e" strokeWidth="2.35"/>)}
   {[2,1.5,1,.5,0].map(y=><use key={y} href={'#'+id+'title'} y={y} stroke="#280837" strokeWidth="1.25"/>)}
   {[1.95,1.45,.95,.45].map(y=><use key={y} href={'#'+id+'title'} y={y} fill={y>1?'#bd1652':'#ff4538'} stroke={y>1?'#bd1652':'#ff4538'} strokeWidth=".08"/>)}
   <use href={'#'+id+'title'} fill={`url(#${id})`} stroke={`url(#${id})`} strokeWidth=".06"/>
   <path d={logo.shine} fill="#fffbd3"/>
  </g>
 </svg>
}
export function Gabriel({pose='idle',burglar=false}:{pose?:Pose;burglar?:boolean}){
 const person=useContext(Presenter)
 return <PresenterSprite avatar={person?.avatar??'gabriel'} name={person?.name||'Gabriel'} pose={pose} burglar={burglar}/>
}
const hues=[0,344,198,148,42]
export const teamColor=(team:number)=>team?'hsl('+hues[team]+' 95% 70%)':undefined
type CabinetPlayer={id:string;avatar:string;team:number}
export function PlayerIcon({player}:{player:CabinetPlayer}){
 return player.team?<span className="teamIcon"><Cabinet player={player}/></span>:<img alt="" src={player.avatar}/>
}
export function Cabinet({player,team=player?.team}:{player?:CabinetPlayer;team?:number}){
 const face=player?.avatar
 // UUIDs give each cabinet a stable shade across devices and reconnects.
 const offset=player?(parseInt(player.id.slice(0,4),16)%11-5)||0:0
 const paint=(original:string,light:number)=>team?'hsl('+(hues[team]+offset)+' 86% '+light+'%)':original
 return <svg className="cabinet" aria-hidden viewBox="0 0 84 98" shapeRendering="crispEdges">
  <ellipse cx="42" cy="94" rx="33" ry="3" fill="#180536" opacity=".58"/>
  <g stroke="#130b36" strokeWidth="3" fill={paint("#8552ef",53)}>
   <path d="M25 79v10h-6v5h17V79zm23 0v15h17v-5h-6V79z"/>
   <path d="M14 54H6v5H3v9h4v4h7zM69 54h8v4h4v10h-4v4h-8z"/>
   <path d="M11 13h62v19h-4v18l5 8v22h-4v4H14v-4h-4V58l5-8V32h-4z"/>
   <path d="M28 12L19 3M56 12L65 3"/>
   <path fill={paint("#fa5286",70)} d="M16 1h6v6h-6zM62 1h6v6h-6z"/>
  </g>
  <path fill={paint("#49258d",29)} d="M15 29h54v24H15zM12 64h60v15h-4v3H16v-3h-4z"/>
  <path fill={paint("#ff579a",59)} d="M13 15h58v12H13z"/>
  <path fill="#ffbb6c" d="M13 15h58v2H13z"/>
  <path fill="#ffec65" d="M25 19h4v5h-4zm8 0h4v5h-4zm8 0h4v5h-4zm8 0h4v5h-4zm8 0h4v5h-4z"/>
  <path fill="#35deff" d="M18 29h48v24H18z"/>
  <path fill="#171043" d="M20 30h44v22H20z"/>
  {face?<><path fill="#130935" d="M17 23h50v32H17z"/><path fill={paint("#39f8e2",78)} d="M19 24h46v30H19z"/><path fill="#201443" d="M21 25h42v28H21z"/><image href={face} x={28} y={25} width={28} height={28}/></>:<>
   <path fill="#36ffe1" className="blink" d="M29 34h5v9h-5zM50 34h5v9h-5z"/>
   <path fill="#36ffe1" d="M37 43h2v2h6v-2h2v3h-2v2h-6v-2h-2z"/>
   <path fill="#ff5594" d="M26 44h6v2h-6zM52 44h6v2h-6z"/>
  </>}
  <path fill={paint("#b983ff",74)} d="M16 55h52l4 5H12z"/>
  <path fill="#54eaff" d="M12 61h60v2H12z"/>
  <path fill="#1e0e49" d="M24 50h3v7h-3zM28 68h28v12H28z"/>
  <path fill="#ff366b" d="M21 47h9v7h-9zM43 56h6v3h-6z"/>
  <path fill="#fff599" d="M22 48h4v2h-4zM53 56h6v3h-6zM35 72h14v2H35z"/>
  <path fill={paint("#ea55bd",56)} d="M12 65h60v2H12zM17 69h6v8h-6zM61 69h6v8h-6z"/>
 </svg>
}
const stages = ['/sky.png', '/dino-wizards.png', '/factory.png', '/neon-city.png']
// Returning home after a game loads a new document in the same tab.
function chooseStage(){
 const saved = sessionStorage.getItem('buzzamos.stage')
 if(saved && stages.includes(saved))return saved
 const selected = stages[Math.floor(Math.random() * stages.length)]
 sessionStorage.setItem('buzzamos.stage',selected)
 return selected
}
const stage = chooseStage()

export function Scene({party=false}:{party?:boolean}){
 return <div className={stage === '/sky.png' ? 'scene' : 'scene framed'} style={{backgroundImage:`url(${stage})`}} aria-hidden>
  <div className="beam"/><div className="beam right"/>
  {Array.from({length:32},(_,i)=><i key={i} style={{left:(i*57%97)+'%',top:(i*23%56)+'%',animationDelay:-(i%10)*.68+'s'}}/>)}
  <b className="comet"/>
  {party&&[0,1,2,3].map(n=><div key={'burst'+n} className={'firework f'+n}>
    {Array.from({length:18},(_,i)=><span key={i} style={{transform:'rotate('+(i*20)+'deg)'}}><b/></span>)}
  </div>)}
  {party&&Array.from({length:65},(_,i)=><u key={i} style={{'--n':i,left:(i*37%100)+'%',background:['#ffce17','#ff5eae','#8e7aff','#28ffec'][i%4],animationDelay:-(i%17)*.32+'s',animationDuration:(3+i%5*.6)+'s'} as CSSProperties}/>)}
 </div>
}
