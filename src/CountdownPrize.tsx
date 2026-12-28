import {initialPrize} from '../shared'
import './countdownPrize.css'

export function CountdownPrize({value,maximum=initialPrize}:{value:number;maximum?:number}){
 return <strong className="countdownPrize" data-empty={value===0}>
  <i aria-hidden="true" style={{transform:'scaleX('+(maximum?value/maximum:0)+')'}}/>
  <b key={value}>{value} pts</b>
 </strong>
}
