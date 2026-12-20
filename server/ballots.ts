import {shuffle} from './config'
import type {Lang} from '../shared'

// Each shared option set supports an opinion ballot or two contrasting prompts.
const rows=[
['Best pet','Melhor animal de estimação','Noisiest neighbour','Vizinho mais barulhento','Dog|Cat|Parrot|Hamster','Cão|Gato|Papagaio|Hamster'],
['Best holiday','Melhores férias','Worst place to lose a phone','Pior sítio para perder o telemóvel','Beach|Mountain|City|Forest','Praia|Montanha|Cidade|Floresta'],
['Best pizza topping','Melhor ingrediente de pizza','Best snack on its own','Melhor petisco por si só','Pineapple|Olives|Cheese|Mushrooms','Ananás|Azeitonas|Queijo|Cogumelos'],
['Best superpower','Melhor superpoder','Most dangerous power','Poder mais perigoso','Flight|Invisibility|Time travel|Mind reading','Voar|Invisibilidade|Viajar no tempo|Ler mentes'],
['Best movie genre','Melhor género de cinema','Best genre for a date','Melhor género para um encontro','Comedy|Horror|Action|Fantasy','Comédia|Terror|Ação|Fantasia'],
['Best time to study','Melhor altura para estudar','Best time to exercise','Melhor altura para treinar','Dawn|Noon|Evening|Midnight','Amanhecer|Meio-dia|Fim da tarde|Meia-noite'],
['Best birthday gift','Melhor prenda de anos','Easiest gift to wrap','Prenda mais fácil de embrulhar','Book|Bicycle|Headphones|Cash','Livro|Bicicleta|Auscultadores|Dinheiro'],
['Best party music','Melhor música para uma festa','Best music for a road trip','Melhor música para uma viagem','Rock|Pop|Jazz|Dance','Rock|Pop|Jazz|Eletrónica'],
['Most fun to play','Mais divertido de praticar','Most fun to watch','Mais divertido de ver','Football|Tennis|Golf|Basketball','Futebol|Ténis|Golfe|Basquetebol'],
['Best season','Melhor estação','Best season for camping','Melhor estação para acampar','Winter|Spring|Summer|Autumn','Inverno|Primavera|Verão|Outono'],
['Best dessert','Melhor sobremesa','Hardest to make','Mais difícil de preparar','Cake|Ice cream|Mousse|Pie','Bolo|Gelado|Mousse|Tarte'],
['Best way to commute','Melhor transporte diário','Best way to explore a city','Melhor forma de explorar uma cidade','Bus|Bike|Car|Walking','Autocarro|Bicicleta|Carro|A pé'],
['Most useful skill','Talento mais útil','Hardest skill to learn','Talento mais difícil de aprender','Cooking|Drawing|Dancing|Coding','Cozinhar|Desenhar|Dançar|Programar'],
['Most relaxing sound','Som mais relaxante','Best alarm sound','Melhor som para o despertador','Rain|Birds|Waves|Piano','Chuva|Pássaros|Ondas|Piano'],
['Best room in a house','Melhor divisão da casa','Hardest room to clean','Divisão mais difícil de limpar','Kitchen|Bedroom|Bathroom|Living room','Cozinha|Quarto|Casa de banho|Sala'],
['Most elegant animal','Animal mais elegante','Best team mascot','Melhor mascote de equipa','Tiger|Penguin|Horse|Eagle','Tigre|Pinguim|Cavalo|Águia'],
['Best colour for a car','Melhor cor para um carro','Best colour for a sofa','Melhor cor para um sofá','Orange|Black|White|Pink','Laranja|Preto|Branco|Rosa'],
['Best breakfast','Melhor pequeno-almoço','Best midnight snack','Melhor ceia','Toast|Fruit|Pancakes|Cereal','Torradas|Fruta|Panquecas|Cereais'],
['Best place for a party','Melhor sítio para uma festa','Best place for a first date','Melhor sítio para um primeiro encontro','Museum|Park|Restaurant|Arcade','Museu|Parque|Restaurante|Salão de jogos'],
['Most exciting job','Profissão mais emocionante','Most stressful job','Profissão mais stressante','Pilot|Chef|Actor|Teacher','Piloto|Chef|Ator|Professor']
]
export const socialIds=rows.map((_,i)=>'social-'+i)
export function ballot(id:string,lang:Lang,paired:boolean){
 const row=rows[socialIds.indexOf(id)], k=lang==='en'?0:1
 return {id,text:paired?'A · '+row[k]+'    /    B · '+row[k+2]:row[k],options:shuffle(row[k+4].split('|')),correct:-1,explanation:''}
}
