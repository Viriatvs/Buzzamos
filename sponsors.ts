import type {Lang} from './shared'
import type {Profile} from './hostSettings'

type Speaker=Pick<Profile,'name'|'avatar'>
export type Take={presenter:string,lang:Lang,line:'intro'|'return'|'skip',file:string,campaign?:string}
export type Campaign={
 speaker?:Speaker,
 id:string,name:string,media:string,url?:string,seconds:number,skip:number,sound:boolean,
 lang:Lang|'both',weight:number,active:boolean,start:string,end:string
}
export type SponsorConfig={
 speaker?:Speaker,
 enabled:boolean,party:boolean,solo:boolean,debug:boolean,frequency:'once'|'every'|'custom',
 interval:number,rounds:number[],limit:number,minimum:number,imageSeconds:number,
 presenter:boolean,intro:boolean,outro:boolean,campaigns:Campaign[],takes:Take[]
}
export const sponsorDefaults:SponsorConfig={
 enabled:false,party:true,solo:true,debug:false,frequency:'once',interval:3,rounds:[],
 limit:1,minimum:3,imageSeconds:10,presenter:true,intro:true,outro:true,campaigns:[],takes:[]
}
export type Spot=Pick<Campaign,'id'|'name'|'media'|'url'|'seconds'|'skip'|'sound'|'start'|'end'|'speaker'> &
 Pick<SponsorConfig,'presenter'|'intro'|'outro'|'takes'>
export type Report={clicks?:number,views:number,audience:number,completed:number,skipped:number,failed:number,ms:number}
export const videoFile=(file:string)=>/\.(mp4|webm)$/.test(file)
export const mediaUrl=(file:string)=>'/api/sponsor-media/'+file
export function makeSpot(c:Campaign,config:SponsorConfig,lang:Lang):Spot{
 const {presenter,intro,outro,takes}=config
 return {...c,speaker:c.speaker??config.speaker,presenter,intro,outro,takes:takes.filter(t=>t.lang===lang&&(!t.campaign||t.campaign===c.id))}
}
export function inWindow(c:Spot|Campaign,now:number){
 const day=new Date(now).toISOString().slice(0,10)
 return (!c.start||c.start<=day)&&(!c.end||c.end>=day)
}
