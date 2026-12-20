import {makeFrames} from '../server/render'
import {readFileSync, writeFileSync} from "node:fs"
import sharp from "sharp"
import cards from "../data/pictures/cards.json"
const base="data/pictures/"
async function render(icon:string){
 const src=readFileSync(base+'art/'+icon+'.svg')
 const full=await sharp(src,{density:576}).resize(144,144).png().toBuffer()
 return makeFrames(full,icon)
}
async function run(){
 const catalog:Record<string,string[]>={}
 for(const card of cards)catalog[card.id]=await render(card.icon)
 writeFileSync(base+'frames.json',JSON.stringify(catalog))
 console.log(cards.length+' pictures ready for offline play.')
}
void run()
