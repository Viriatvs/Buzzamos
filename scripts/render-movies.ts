import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import sharp from 'sharp'
import movies from '../data/pictures/movies.json'
import animals from '../data/pictures/animals.json'
import anime from '../data/pictures/anime.json'
import {makeFrames,uploadSide} from '../server/render'

async function render(directory:string){
 if(!directory)throw Error('Supply the folder containing the original pictures')
 const packs={'--animals':['animal',animals],'--anime':['anime',anime],'--movies':['movie',movies]} as const
 const flag=process.argv[3]??'--movies'
 if(!Object.hasOwn(packs,flag))throw Error('Unknown picture pack '+flag)
 const [name,photos]=packs[flag as keyof typeof packs]
 const frames:Record<string,string[]>={}
 for(const photo of photos){
  const full=await sharp(join(directory,photo.file)).rotate()
   .resize(uploadSide,uploadSide,{fit:'contain',background:'#00000000'}).png().toBuffer()
  frames[photo.id]=await makeFrames(full)
 }
 writeFileSync('data/pictures/'+name+'-frames.json',JSON.stringify(frames))
 console.log(photos.length+' pictures ready for offline play.')
}
void render(process.argv[2])
