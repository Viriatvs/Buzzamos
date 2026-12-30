import type {Lang} from './shared'

export const avatars={gabriel:'Gabriel',ines:'Nad',amadeu:'Amadeu',faisca:'Faísca',bruno:'Hugo'} as const
export type Avatar=keyof typeof avatars
export type Profile={name:string;avatar:Avatar;voices:Partial<Record<Lang,string>>}
export type HostSettings={inactiveHosts?:Avatar[];profiles:Profile[];presenter:string;voices:Record<Lang,string>}
export const defaultHost:HostSettings={profiles:[],presenter:'Gabriel',voices:{en:'','pt-PT':''}}
