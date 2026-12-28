import type {HostState,PhoneState} from './shared'

export type View=HostState|PhoneState
export interface ViewPatch {
  fields:Record<string,unknown>
  remove:string[]
  players?:Record<number,Partial<HostState['players'][number]>>
}

// Socket.IO orders packets. Every attach (including restore) starts with a
// complete view, so a patch never depends on a previous connection.
export function applyPatch<T extends View>(view:T,patch:ViewPatch):T {
  const next={...view,...patch.fields}
  for(const key of patch.remove) Reflect.deleteProperty(next,key)
  if(patch.players && 'players' in view){
    return {...next,players:view.players.map((player,i)=>patch.players![i]?{...player,...patch.players![i]}:player)}
  }
  return next
}
