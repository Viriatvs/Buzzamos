import {isDeepStrictEqual as equal} from 'node:util'
import type {View,ViewPatch} from '../viewPatch'

// Compare only the public, role-specific projection. Room secrets and other
// controllers' private state never enter the transport cache.
export function changes(before:View,after:View):ViewPatch|undefined {
  const fields:Record<string,unknown>={}
  const remove:string[]=[]
  const patch:ViewPatch={fields,remove}
  for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
    const old=Reflect.get(before,key),value=Reflect.get(after,key)
    if(key==='serverNow'||equal(old,value))continue
    if(key==='players' && 'players' in before && 'players' in after &&
        before.players.length===after.players.length &&
        after.players.every((p,i)=>p.id===before.players[i].id)){
      const updates:NonNullable<ViewPatch['players']>={}
      // Optional contestant properties disappear on mode changes. Replace
      // the list then, otherwise send only the changed fields per seat.
      if(after.players.every((player,i)=>{
        const prev=before.players[i]
        if(Object.keys(prev).some(k=>Reflect.get(prev,k)!==undefined && Reflect.get(player,k)===undefined))return false
        const diff=Object.entries(player).filter(([k,v])=>v!==Reflect.get(prev,k))
        if(diff.length)updates[i]=Object.fromEntries(diff)
        return true
      })){
        patch.players=updates
        continue
      }
    }
    if(value===undefined)remove.push(key)
    else fields[key]=value
  }
  if(!patch.players&&!remove.length&&!Object.keys(fields).length)return
  fields.serverNow=after.serverNow
  return patch
}
