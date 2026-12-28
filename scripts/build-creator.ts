import {build} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import {strToU8,zipSync} from 'fflate'
import sharp from 'sharp'
import {starter} from '../contributions'
import {folderName,instructions,recordingScripts} from '../src/creatorFiles'

// The distributable works from file://. Inline scripts, fonts and background,
// and keep the game, answers and private project recordings out of the bundle.
const result=await build({
 configFile:false,define:{'process.env.NODE_ENV':'"production"'},
 esbuild:{jsx:'automatic'},build:{write:false,target:'es2020',cssCodeSplit:false,
  lib:{entry:'src/Creator.tsx',formats:['iife'],name:'BuzzamosCreator'}}
})
const bundle=Array.isArray(result)?result[0]:result
if(!bundle||!('output' in bundle))throw Error('Unexpected Creator output')
const script=bundle.output.find(item=>item.type==='chunk')
const css=bundle.output.find(item=>item.type==='asset'&&item.fileName.endsWith('.css'))
if(!script||!css||css.type!=='asset')throw Error('Missing Creator assets')
const sky=await sharp('public/sky.png').resize(1100).webp({quality:72}).toBuffer()
const styles=String(css.source).replaceAll('/sky.png','data:image/webp;base64,'+sky.toString('base64'))
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
 '<title>Buzzamos Creator</title><style>'+styles+'</style></head><body><div id="root"></div><script>'+
 script.code.replace(/<\\?\/script/gi,'<\\/script')+'</script></body></html>'
mkdirSync('dist-admin',{recursive:true})
writeFileSync('dist-admin/Creator.html',html)
const zip=zipSync({[folderName]:{
 ...recordingScripts(),'Creator.html':strToU8(html),'README.txt':strToU8(instructions),
 'package.json':strToU8(JSON.stringify(starter,null,2)),images:{},recordings:{}
}})
writeFileSync('dist-admin/Buzzamos-Creator.zip',zip)
console.log('Buzzamos Creator · '+Math.round(zip.length/1024)+' KB')
