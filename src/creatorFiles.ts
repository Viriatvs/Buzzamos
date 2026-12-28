import {scriptText} from './voiceScript'
import {strToU8,zipSync,type Zippable} from 'fflate'
import {limit,manifest,MB,paths,readManifest,starter,type Assets,type Project} from '../contributions'
import type {Lang,LibraryWording} from '../shared'

export const folderName='Buzzamos Creator'
export function recordingScripts(){
 return {
  'Gabriel-en.txt':strToU8('\uFEFF'+scriptText(false)),
  'Gabriel-pt-PT.txt':strToU8('\uFEFF'+scriptText(true))
 }
}
export const instructions=`BUZZAMOS CREATOR

See Gabriel-en.txt and Gabriel-pt-PT.txt for all voice prompts.
1. Unzip the entire folder and open Creator.html in a desktop browser.
2. Choose Open folder and select this folder. Allow editing when asked.
3. Create your questions or record your voice pack. Return to the package and
   click Save to folder. Wait for the saved revision before closing.
4. Zip this whole folder and send it back. Keep the folder to make updates.

If your browser does not support folder access, use Save New Zip File instead.
Open that ZIP inside Creator to continue editing. Only send the latest revision.
The ZIP contains your drawings or photos and all recordings, even inactive takes.
Remove any private media before sharing. Only active takes go into the game.
Do not start a new package to update an old one.

PORTUGUÊS

Consulta os guiões Gabriel-en.txt e Gabriel-pt-PT.txt para todas as falas.
1. Extrai a pasta completa e abre Creator.html num navegador de computador.
2. Escolhe Abrir pasta e seleciona esta pasta. Permite a edição.
3. Cria perguntas ou grava a tua voz. Volta ao pacote, escolhe Guardar na pasta
   e aguarda a confirmação.
4. Comprime a pasta toda em ZIP e envia-a. Guarda a pasta para atualizações.

Se o navegador não permitir acesso à pasta, escolhe Guardar novo ficheiro ZIP e volta
a abrir esse ZIP no Creator para fazeres alterações. Envia só a última versão.
O ZIP inclui todas as imagens e gravações, mesmo as inativas. Remove os ficheiros
privados antes de enviar. Só as gravações ativas são importadas pelo jogo.
`
type Picker=(options:{mode:'readwrite'})=>Promise<FileSystemDirectoryHandle>
const picker=()=> (window as Window & {showDirectoryPicker?:Picker}).showDirectoryPicker
export function canPick(){return !!picker()}
export async function selectFolder(){
 const choose=picker()
 if(!choose)throw Error('Use Save New Zip File in this browser.')
 return choose.call(window,{mode:'readwrite'})
}
async function file(dir:FileSystemDirectoryHandle,path:string,create=false){
 const parts=path.split('/')
 const filename=parts.pop()!
 if(parts.length)dir=await dir.getDirectoryHandle(parts[0],{create})
 return dir.getFileHandle(filename,{create})
}
async function read(dir:FileSystemDirectoryHandle,path:string){
 const source=await (await file(dir,path)).getFile()
 if(source.size>5*MB)throw Error('File exceeds 5 MB. '+path)
 return new Uint8Array(await source.arrayBuffer())
}
async function description(dir:FileSystemDirectoryHandle){
 const bytes=await read(dir,'package.json')
 const raw=JSON.parse(new TextDecoder().decode(bytes))
 if(raw.format===starter.format&&raw.version===1&&raw.revision===0&&!raw.id)return null
 return readManifest(bytes)
}
export async function openFolder(dir:FileSystemDirectoryHandle){
 const pack=await description(dir)
 if(!pack)return null
 const assets:Assets={}
 let total=0
 for(const path of paths(pack)){
  const data=await read(dir,path)
  if((total+=data.length)>limit)throw Error('Package exceeds 200 MB.')
  assets[path]=data
 }
 return {pack,assets}
}
// Older versions opened pictures as text under "All types". They retained
// the original media path and both translations in browser drafts. Only
// recover those drafts, never relax validation of incoming ZIP files.
export function recoverPictures(project:Project){
 const {pack,assets}=project
 const restored:string[]=[]
 const questions=pack.questions.map(q=>{
  if(q.data.kind!=='text'||!q.image||!assets[q.image])return q
  const {category,alsoIn,difficulty,correct}=q.data
  function picture(w:LibraryWording){
   const index=w.answers.length===1?0:correct
   const title=w.answers[index]??w.title
   const answers=[title,...w.answers.filter((_,i)=>i!==index)]
   const detail=[w.title.trim()===title.trim()?'':w.title,w.detail].filter(Boolean).join(' ')
   return {title,answers,detail}
  }
  const en=picture(q.translations.en)
  const translations={en,'pt-PT':picture(q.translations['pt-PT'])}
  restored.push(en.title)
  return {...q,translations,data:{kind:'picture' as const,category,alsoIn,difficulty,title:en.title,
   prompt:en.detail,wrong:en.answers.length===4?en.answers.slice(1):undefined}}
 })
 return {project:restored.length?{pack:{...pack,questions},assets}:project,restored}
}
export function ready(project:Project,lang:Lang='en'){
 const parsed=manifest.safeParse({...project.pack,revision:project.pack.revision+1})
 if(!parsed.success){
  const issue=parsed.error.issues[0], [field,index]=issue.path
  const pt=lang==='pt-PT'
  if(field==='questions'&&typeof index==='number'){
   const q=project.pack.questions[index]
   const title=q.translations[lang].title
   const hint=q.data.kind==='picture'&&Object.values(q.translations).some(w=>w.detail.length>120)
    ?pt?'Reduz a pergunta para 120 caracteres.':'Shorten the prompt to 120 characters.'
    :pt?'Verifica os campos e as respostas nos dois idiomas.':'Check the fields and answers in both languages.'
   throw Error((pt?'Pergunta ':'Question ')+(index+1)+' «'+title+'». '+hint)
  }
  if(field==='name'||field==='author'){
   const label=field==='name'?(pt?'Nome do pacote':'Package name'):(pt?'Autor':'Contributor')
   throw Error(label+(pt?' inválido. Usa até 64 caracteres e evita < e >.':' is invalid. Use up to 64 characters and avoid < and >.'))
  }
  throw Error((pt?'Verifica o pacote':'Check the package')+' ('+(issue.path.join('.')||'package.json')+'). '+issue.message)
 }
 const pack=parsed.data
 for(const path of paths(pack))if(!project.assets[path]?.length)throw Error((lang==='pt-PT'?'Falta o ficheiro ':'Missing file ')+path)
 const size=paths(pack).reduce((n,key)=>n+project.assets[key].length,0)
 const descriptionSize=strToU8(JSON.stringify(pack,null,2)).length
 if(descriptionSize>5*MB)throw Error('Package description exceeds 5 MB.')
 if(size+descriptionSize>limit-2*MB)throw Error('Keep the package under 198 MB.')
 return {pack,assets:project.assets}
}
async function write(dir:FileSystemDirectoryHandle,path:string,bytes:Uint8Array){
 const stream=await (await file(dir,path,true)).createWritable()
 try{await stream.write(new Uint8Array(bytes));await stream.close()}
 catch(error){await stream.abort().catch(()=>{});throw error}
}
export async function saveFolder(dir:FileSystemDirectoryHandle,{pack,assets}:Project){
 const previous=await description(dir)
 if(previous&&(previous.id!==pack.id||previous.revision>=pack.revision))
  throw Error('This folder contains a different or newer package. Open it first or download a ZIP.')
 const next=new Set(paths(pack))
 // Media uses immutable IDs. Publish the new manifest last so interruptions
 // cannot leave an older version referring to partially replaced media.
 for(const path of next)await write(dir,path,assets[path])
 await write(dir,'package.json',strToU8(JSON.stringify(pack,null,2)))
 if(previous)for(const path of paths(previous))if(!next.has(path)){
  const [folder,name]=path.split('/')
  try{await (await dir.getDirectoryHandle(folder)).removeEntry(name)}
  catch(e){if(!(e instanceof DOMException&&e.name==='NotFoundError'))return false}
 }
 return true
}
export function download({pack,assets}:Project,html:string){
 const folder:Zippable={...recordingScripts(),'Creator.html':strToU8(html),'README.txt':strToU8(instructions),
  'package.json':strToU8(JSON.stringify(pack,null,2)),'images/':new Uint8Array(),'recordings/':new Uint8Array()}
 for(const path of paths(pack))folder[path]=[assets[path],{level:0}]
 const bytes=zipSync({[folderName]:folder},{level:4})
 if(bytes.length>limit)throw Error('Package exceeds 200 MB.')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'}))
 a.download='Buzzamos-'+pack.name.replace(/[^\p{L}\p{N}-]+/gu,'-')+'-v'+pack.revision+'.zip'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

// Recovery is optional on file://. The folder or ZIP is the portable copy.
export function draftStore(action:'save'|'list'|'open'|'remove',id?:string,project?:Project){
 return new Promise<Project|{id:string;name:string;revision:number}[]|undefined>((resolve,reject)=>{
  const req=indexedDB.open('buzzamos-creator',1)
  req.onupgradeneeded=()=>{
   req.result.createObjectStore('projects')
   req.result.createObjectStore('names')
  }
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result
   const tx=db.transaction(['projects','names'],action==='save'||action==='remove'?'readwrite':'readonly')
   const names=tx.objectStore('names'),projects=tx.objectStore('projects')
   const result=action==='list'?names.getAll():action==='open'?projects.get(id!):undefined
   if(project&&action==='save'){
    projects.put(project,id!)
    const {name,revision}=project.pack
    names.put({id,name,revision},id!)
   }
   if(action==='remove'){projects.delete(id!);names.delete(id!)}
   tx.oncomplete=()=>{db.close();resolve(result?.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
