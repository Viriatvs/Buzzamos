import {situations} from './voicePack'

// Stable file names are independent of changes to the text shown in the studio.
const files:Record<string,[string,string]> = {
 welcome:['welcome_sound_test','boas_vindas_teste_de_som'],
 lobby:['waiting_room','sala_de_espera'],
 'category-vote':['vote_for_category','votar_na_categoria'],
 'category-pick':['pick_category','escolher_categoria'],
 standings:['round_standings','classificacao_da_ronda'],
 podium:['winner','vitoria'],
 solo:['solo_results','resultado_a_solo'],
 support:['coffee_invitation','convite_para_um_cafe'],
 exhausted:['out_of_questions','sem_perguntas'],
 question:['new_question','nova_pergunta'],
 picture:['picture_question','pergunta_com_imagem'],
 buzz:['snap_visual_snap','a_vista_e_imagem_a_vista'],
 burglar:['point_stealer_burglar','rouba_pontos_ladrao'],
 bomb:['bomb_ticking','bomba_a_contar'],
 final:['time_bank_question','pergunta_do_banco_de_tempo'],
 stakes:['place_a_bet','fazer_uma_aposta'],
 double:['safe_or_risk','seguro_ou_arriscar'],
 friend:['choose_a_friend','escolher_um_amigo'],
 hit:['choose_a_shield','escolher_um_escudo'],
 steal:['choose_theft_target','escolher_a_quem_roubar'],
 vote:['vote_for_impostor','votar_no_impostor'],
 correct:['correct_answers','respostas_certas'],
 mixed:['mixed_answers','respostas_variadas'],
 wrong:['wrong_answers','respostas_erradas'],
 timeout:['no_answers','sem_respostas'],
 explosion:['bomb_explodes','explosao'],
 pass:['bomb_passed','bomba_passada'],
 shield:['shield_lost','escudo_perdido'],
 stolen:['points_stolen','pontos_roubados'],
 escaped:['theft_missed','roubo_falhado'],
 majority:['majority_results','resultado_da_maioria'],
 impostor:['impostor_revealed','impostor_revelado'],
 'intro-photoPoint':['picture_points','pontos_visuais'],
 'intro-photoCountdown':['picture_countdown','contagem_visual'],
 'intro-photoStreak':['picture_streak','imagens_em_serie'],
 'intro-point':['point_builder','soma_pontos'],
 'intro-speed':['fastest_finger','dedo_veloz'],
 'intro-snap':['snap','a_vista'],
 'intro-bomb':['pass_the_bomb','passa_a_bomba'],
 'intro-friend':['ask_a_friend','pede_ajuda'],
 'intro-hit':['hitman','escudos'],
 'intro-steal':['point_stealer','rouba_pontos'],
 'intro-leap':['look_before_you_leap','olha_antes_de_saltar'],
 'intro-stakes':['high_stakes','grandes_apostas'],
 'intro-majority':['majority_rules','maioria'],
 'intro-double':['double_or_nothing','dobro_ou_nada'],
 'intro-countdown':['countdown','contagem_decrescente'],
 'intro-impostor':['the_impostor','o_impostor'],
 'intro-pixel':['pixel_reveal','pixel_a_pixel'],
 'intro-zoom':['zoom_out','zoom_inverso'],
 'intro-visual':['visual_snap','imagem_a_vista'],
 'intro-streak':['streak_hunter','em_serie'],
 'intro-final':['time_bank','banco_de_tempo'],
 'intro-solo':['solo_time_bank','banco_de_tempo_a_solo']
}
export function voiceLines(pt:boolean){
 return situations(pt).flatMap(({group,items})=>items.map(item=>{
  const intro=item.id.startsWith('intro-')
  const stem=(intro?'intro_':'')+files[item.id][pt?1:0]
  return {...item,group,stem}
 }))
}

const spoken:Record<string,[string,string]>={
 'intro-bomb':['Get it right to pass the bomb. If it goes off in your hands, you lose up to five hundred points!','Acerta para passares a bomba. Se te rebentar nas mãos, perdes até quinhentos pontos!'],
 'intro-photoStreak':['Keep guessing pictures correctly to earn up to double points!','Acerta em várias imagens seguidas e podes ganhar o dobro dos pontos!'],
 'intro-streak':['Keep your streak going for up to double points. Miss a question and you start over!','Acerta várias vezes seguidas para ganhares até ao dobro dos pontos. Se falhares, recomeças do zero!'],
 'intro-final':['Every hundred points gives you one second. A mistake costs ten seconds. Last player standing wins!','Cada cem pontos dão-te um segundo. Cada erro custa dez segundos. Ganha quem resistir até ao fim!'],
 'intro-solo':['Correct answers stop the clock. Each mistake costs ten seconds. How long can you last?','Acerta para parares o relógio. Cada erro custa dez segundos. Quanto tempo vais aguentar?']
}
export function scriptText(pt:boolean){
 const lines=voiceLines(pt)
 const first=lines[0].stem
 const output=pt?[
  'BUZZ’A-MOS   /   GABRIEL   /   PORTUGUÊS DE PORTUGAL',
  'Guião de gravação   •   '+lines.length+' situações',
  '',
  'Voz de apresentador de concurso. Fala diretamente com quem joga, com energia e um sorriso.',
  'Grava apenas a segunda frase entre aspas. O primeiro texto identifica a situação.',
  'Nas apresentações, anuncia o nome da ronda e explica a regra no mesmo ficheiro.',
  'Mantém as reações breves. Deixa a voz limpa, sem música, efeitos ou silêncios longos.',
  '',
  'Entrega um ZIP com pelo menos um MP3 por situação. Substitui X pelo número da versão.',
  'Exemplo para duas versões da primeira fala',
  first+'_1.mp3   e   '+first+'_2.mp3',
  'Para uma versão única, também podes omitir _1. Não uses a letra X no nome final.',
  'Nas variantes, podes mudar a entoação ou as palavras, mantendo o sentido e as regras.'
 ]:[
  'BUZZ’A-MOS   /   GABRIEL   /   ENGLISH',
  'Recording script   •   '+lines.length+' situations',
  '',
  'Sound like a warm, energetic quiz host. Read only the second quoted text.',
  'For introductions, announce the round and explain the rule in one file.',
  'Keep reactions short. Record clean speech without music, effects or long silences.',
  '',
  'Deliver one ZIP with at least one MP3 per situation. Replace X with the take number.',
  first+'_1.mp3   and   '+first+'_2.mp3',
  'For a single take you may omit _1. Do not use a literal X.',
  'For extra takes, vary the delivery or wording while preserving the rules.'
 ]
 let section=''
 for(const line of lines){
  if(line.group!==section){
   section=line.group
   output.push('','────  '+section.toUpperCase()+'  ────','')
  }
  const speech=(line.id.startsWith('intro-')?line.title+'! ':'')+(spoken[line.id]?.[pt?1:0]??line.example)
  output.push('“'+line.title+'”  “'+speech+'”  —  '+line.stem+'_X.mp3','')
 }
 return output.join('\r\n')
}
