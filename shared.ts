export type Lang = "en" | "pt-PT"
export const starterPictureSets:Record<string,[string,string]>={
 all:['All pictures','Todas as imagens'],animals:['Animals','Animais'],food:['Food','Comida'],
 flags:['Flags','Bandeiras'],travel:['Transport','Transportes'],sports:['Sports','Desporto'],objects:['Objects','Objetos']
}
export const categories:Record<string,[string,string]>={
 all:['All','Todas'],general:['General','Geral'],geography:['Geography','Geografia'],
 animals:['Animals','Animais'],technology:['Technology','Tecnologia'],
 science:['Science','Ciência'],maths:['Maths','Matemática'],language:['Language','Língua'],
 culture:['Culture','Cultura'],food:['Food','Comida'],games:['Games & sports','Jogos e desporto'],
 history:['History','História'],music:['Music','Música'],nerd:['Nerd','Nerd'],
 logic:['Logic','Lógica'],physics:['Physics','Física'],movies:['Movies','Filmes'],series:['TV series','Séries']
}
export const pictureSets:CategoryLabels={...categories,...starterPictureSets}
const filmTopics=["starwars","dune","interstellar","sparta","terminator","jurassic-park","goonies","predator","jaws","disney"] as const
const fantasyTopics=["lord-of-the-rings","harry-potter"] as const
const cartoonTopics=["ducktales","he-man","thundercats"] as const
const topicGroups={
 nerd:[...fantasyTopics,"anime","videogames","books",...filmTopics,"supernatural","bigbang","alf",...cartoonTopics],
 animals:["dog-breeds","wildlife"],
 movies:["nineties-movies","tmnt","other-movies",...filmTopics,"gladiator",...fantasyTopics],
 series:["nineties-cartoons","other-series","supernatural","friends","himym","bigbang","alf",...cartoonTopics,"anime"]
} as const
export const topicIds=[...topicGroups.nerd,...topicGroups.animals,"nineties-movies","tmnt","other-movies","nineties-cartoons","other-series","gladiator","friends","himym"] as const
export type CategoryLabels=Record<string,[string,string]>
export function inCategory(q:{category:string;alsoIn?:string[]},category:string){
 return q.category===category||!!q.alsoIn?.includes(category)
}
export type Topic=typeof topicIds[number]
export function topicsFor(category:string):readonly Topic[]{
 return Object.hasOwn(topicGroups,category)?topicGroups[category as keyof typeof topicGroups]:[]
}
export const topics:Record<Topic,[string,string]>={
 'dog-breeds':['Dog breeds','Raças de cães'],wildlife:['Wildlife','Animais selvagens'],
 'nineties-movies':['90s movies','Filmes dos anos 90'],tmnt:['Teenage Mutant Ninja Turtles','Tartarugas Ninja'],
 'other-movies':['Other movies','Outros filmes'],'other-series':['Other TV shows','Outros programas'],
 'nineties-cartoons':['90s cartoons','Desenhos animados dos anos 90'],
 'lord-of-the-rings':['The Lord of the Rings','O Senhor dos Anéis'],
 'harry-potter':['Harry Potter','Harry Potter'],books:['Other books','Outros livros'],
 anime:['Anime','Anime'],videogames:['Video games','Videojogos'],
 starwars:['Star Wars','Star Wars'],dune:['Dune (2021)','Dune (2021)'],
 interstellar:['Interstellar','Interstellar'],sparta:['300 (Sparta)','300 (Esparta)'],
 terminator:['The Terminator (1984)','O Exterminador Implacável (1984)'],
 'jurassic-park':['Jurassic Park (1993)','Parque Jurássico (1993)'],
 goonies:['The Goonies','Os Goonies'],predator:['Predator (1987)','Predador (1987)'],
 jaws:['Jaws','Tubarão'],gladiator:['Gladiator (2000)','Gladiador (2000)'],
 disney:['Disney movies','Filmes da Disney'],
 supernatural:['Supernatural','Supernatural'],friends:['Friends','Friends'],
 himym:['How I Met Your Mother','How I Met Your Mother'],bigbang:['The Big Bang Theory','The Big Bang Theory'],
 alf:['ALF','ALF'],ducktales:['DuckTales (1987)','DuckTales (1987)'],
 'he-man':['He-Man (1983)','He-Man (1983)'],thundercats:['ThunderCats (1985)','ThunderCats (1985)']
}
export type LibraryWording={title:string;answers:string[];detail:string}
export interface LibraryEntry {
 translations:Record<Lang,LibraryWording>
 alsoIn?:string[]
 id:string; kind:'text'|'picture'|'social'; category:string; difficulty:string; title:string
 answers:string[]; correct:number; detail:string; image?:string; topic?:Topic; customized?:boolean
}
export const stealLimit = 200
export const modes = {
 photoPoint:['Picture Points','Pontos Visuais','Identify the picture for 1,000 points.','Identifica a imagem para ganhar 1 000 pontos.'],
 photoCountdown:['Picture Countdown','Contagem Visual','Identify the picture before the prize drops from 1,000 to 200.','Identifica a imagem antes que o prémio desça de 1 000 para 200.'],
 photoStreak:['Picture Streak','Imagens em Série','Identify pictures in a row to multiply speed points up to ×2.','Identifica imagens seguidas para multiplicar os pontos de rapidez até ×2.'],
 point:['Point Builder','Soma Pontos','Match the color. Each correct answer earns 1,000 points.','Escolhe a cor certa. Cada acerto vale 1 000 pontos.'],
 speed:['Fastest Finger','Dedo Veloz','Answer quickly for 200 to 1,000 points.','Responde depressa para ganhar entre 200 e 1 000 pontos.'],
 snap:['Snap','À Vista','Tap red when the correct tile appears. One chance. A miss costs 250 points.','Prime o vermelho quando aparecer a resposta certa. Uma tentativa. Um erro custa 250 pontos.'],
 bomb:['Pass the Bomb','Passa a Bomba','Only the holder answers. Get it right to pass to the next player. Miss and try another question. No points earned. If it blows, you lose up to 500 points!','Só quem tem a bomba responde. Se acertares, passa ao próximo jogador. Se errares, tentas outra pergunta. Ninguém ganha pontos. Se rebentar contigo, perdes até 500!'],
 friend:['Ask a Friend','Pede Ajuda','Pick a friend on your phone. Only they answer. Both earn 500 if correct.','Escolhe um amigo no telemóvel. Só ele responde. Se acertar, ambos recebem 500.'],
 hit:['Hitman','Escudos','Three shields each. Fastest correct player removes a rival’s shield. All correct answers score. Last survivor wins.','Três escudos por jogador. O mais rápido a acertar tira um escudo a um rival. Todos os acertos pontuam.'],
 steal:['Point Stealer','Rouba Pontos',`Buzz red on the right tile. First correct steals up to ${stealLimit} points from a rival. Others score for speed.`,`Prime o vermelho na opção certa. O primeiro a acertar rouba até ${stealLimit} pontos. Os restantes pontuam por rapidez.`],
 leap:['Look Before You Leap','Olha Antes de Saltar','Choices appear one by one. Lock a visible color early for more points.','As opções aparecem uma a uma. Escolhe uma cor visível quanto antes para ganhar mais.'],
 stakes:['High Stakes','Grandes Apostas','Stake up to half your score before the question. Win 1,000 plus your stake or lose the stake.','Aposta até metade dos pontos antes da pergunta. Ganha 1 000 mais a aposta ou perde o valor apostado.'],
 majority:['Majority Rules','Maioria','Vote for the option you expect to win. Every joint favourite pays 500.','Vota na opção que achas mais popular. Todas as opções mais votadas valem 500.'],
 double:['Double or Nothing','Dobro ou Nada','Risk your last gain or play safe. A correct answer pays 1,000 plus the risk. A miss loses the risk.','Arrisca o último ganho ou joga pelo seguro. Um acerto vale 1 000 mais o risco. Se errares, perdes a aposta.'],
 countdown:['Countdown','Contagem Decrescente','The prize falls in steps from 1,000 to 200. Answer before the next drop!','O prémio desce de 1 000 até 200 por etapas. Responde antes da próxima descida!'],
 impostor:['The Impostor','O Impostor','Answer your secret prompt A or B. Discuss, then vote for the odd player. Find them for 500. Escape for 1,000.','Responde à pergunta secreta A ou B. Discutam e votem no intruso. Descobre-o para ganhar 500 ou escapa para ganhar 1 000.'],
 pixel:['Pixel Reveal','Pixel a Pixel','A blocky picture sharpens in eight steps. Pick its name early to earn up to 1,000 points.','A imagem ganha nitidez em oito etapas. Escolhe o nome certo o mais cedo possível para ganhar até 1 000 pontos.'],
 zoom:['Zoom Out','Zoom Inverso','Start close and watch the view widen. Match the picture to a color. Faster answers earn more.','Começa com um pormenor e vê a imagem a afastar-se. Escolhe a cor certa. Quanto mais rápido, melhor.'],
 visual:['Visual Snap','Imagem à Vista','Watch four pictures. Buzz RED when the target appears. One chance. A wrong buzz costs 250.','Vê quatro imagens. Prime o VERMELHO quando aparecer a imagem pedida. Uma tentativa. Um erro custa 250 pontos.'],
 streak:['Streak Hunter','Em Série','Consecutive hits multiply speed points up to ×2. A mistake or timeout breaks the streak.','Acertos seguidos multiplicam os pontos de rapidez até ×2. Um erro ou falta de resposta quebra a série.']
} as const
export type Regular=keyof typeof modes
export const modeAllowed=(mode:Regular,roundIndex:number)=>mode!=='steal'||roundIndex>=3
export const validRoundOrder=(rounds:Round[])=>rounds.every((r,i)=>modeAllowed(r.mode,i))
export type Mode=Regular|'final'
export const social=(mode:Mode)=>mode==='majority'||mode==='impostor'
export const pictureModes:Regular[]=['photoPoint','pixel','photoCountdown','zoom','photoStreak','visual']
export const pictureMode=(mode:Mode)=>mode!=='final'&&pictureModes.includes(mode)
export const multiplayerOnly=(mode:Regular)=>social(mode)||mode==='bomb'||mode==='friend'||mode==='hit'||mode==='steal'
export const reel=(mode:Mode)=>mode==='visual'||mode==='snap'||mode==='steal'
export type Target={id:string;name:string;avatar:string}
export type Phase = "category"|"bet"|"target"|"vote"|"lobby" | "intro" | "preview" | "answer" | "reveal" | "standings" | "podium" | "exhausted" | "ended"
export interface Round { mode: Regular; count:number; seconds:number; category:string; difficulty:string; topic?:Topic } // undefined topic mixes the category
export interface Settings { lang: Lang; teams:number; rounds:Round[] } // teams=0 for individual
export const defaults = (lang:Lang):Settings => ({lang,teams:0,rounds:[{mode:"point",count:5,seconds:12,category:"all",difficulty:"all"},{mode:"speed",count:5,seconds:12,category:"all",difficulty:"all"}]})
export interface Player {
 id:string; name:string; avatar:string; team:number; connected:boolean; ready:boolean; ok:boolean; locked:boolean; out:boolean
} // png data url; team=0 unassigned, teams 1..4
export interface Contestant extends Player {
 shields?:number; streak?:number; score:number; rank:number; bank:number; running:boolean; delta:number; choice:number|null
} // bank remaining ms at serverNow. choice public at reveal only. rank=final rank at podium
export interface Common {
 categoryOptions?:string[]
 chooser?:string
 categoryName?:string
 categoryDraw?:"tie"|"timeout"
 code:string;settings:Settings; phase:Phase; phaseId:string; paused:boolean; mode:Mode; round:number; number:number; serverNow:number; deadline:number|null} // round,number 1-based
export interface PhoneState extends Common {categoryVote?:number; hasBomb?:boolean; mask?:number[]; targets?:Target[]; letter?:string; me:Player; teamCounts:number[] } // teamCounts[0]=team1
export interface HostState extends Common {
 solo?:{categories?:CategoryLabels;correct:number}
 customCategories?:CategoryLabels
 previewRounds?:Round[]
 bombHolder?:string
 explosion?:{name:string;loss:number}
 picture?:{src:string;step:number;total:number;alt:string};actor?:string; note?:string; tile?:number; prize?:number; votes?:number[]; winners?:number[]; players:Contestant[]; results?:Contestant[]; joinUrl:string; question?:{text:string;options:string[];correct?:number;explanation?:string}; canStart:boolean; reason:string; canSkip:boolean; available:number[]; remaining:number
} // reason localized start blocker, canSkip = host may continue intro without disconnected. available per round
export interface HistoryItem { date:string; code:string; players:{name:string;score:number;rank:number;team:number}[] }
export type Cmd =
 | {type:"create"; lang:Lang; hostToken?:string; solo?:boolean}
 | {type:"restore";code:string;token:string; role:"host"|"phone"}
 | {type:"inspect";code:string}
 | {type:"join";code:string;name:string;avatar:string;team:number}
 | {type:"replace";code:string;name:string}
 | {type:"team";team:number}
 | {type:"ready";ready:boolean}
 | {type:"select";id:string;phaseId:string}
 | {type:"answer"; choice:number;phaseId:string}
 | {type:"start";phaseId:string;category?:string}
 | {type:"ok"|"skip"|"pause"|"resume"|"end"|"replay";phaseId:string}
 | {type:"kick";id:string;offlineOnly?:boolean}
 | {type:"settings";settings:Settings}
 | {type:"history";hostToken:string}
export type Reply = {ok:boolean; error?:string;token?:string;code?:string; settings?:Settings;teamCounts?:number[];active?:boolean;history?:HistoryItem[]}
export type Send = (cmd:Cmd)=>Promise<Reply>
// socket events "cmd" (Cmd,ack Reply); "host" HostState, "phone" PhoneState, "replaced" ()

