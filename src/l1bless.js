// Bênçãos LENDÁRIAS, lote 1 (pedido do dono, 12/11/2026): a primeira lendária nova de arma.
// Espada e Escudo — Forma Final: o Cavaleiro monta num robô gigante de espada e escudo. Os efeitos ficam em
// mechkit.js (combat.mech), o modelo em mech.js e os efeitos visuais em mechfx.js.
// Decisões do dono: uma vez por partida (destruído, não volta); segurar o bloqueio defende sem gastar e soltar
// depois de defender um golpe dá a pancada que atordoa; nenhuma outra bênção vale para os golpes do robô.

// Machado de Duas Mãos — Bênção de Odin (pedido do dono, 12/11/2026): o Cavaleiro vira o Deus do Trovão até o fim
// da partida. Efeitos em thorkit.js (combat.thor), visual em thorlook.js. Decisões do dono: dura a partida toda;
// o relâmpago de cada golpe tem o dano do golpe; a explosão ao apanhar sai no máximo 1 vez a cada 3 s; o machado
// arremessado não executa chefes (eles levam 150); todas as outras bênçãos continuam valendo.

// Mangual — Venham, Irmãos (pedido do dono, 12/11/2026): o Cavaleiro toca uma corneta e cavaleiros pulam para dentro da
// sala, sem parar, enquanto houver inimigos. Efeitos em brokit.js (combat.bro), quem é cada irmão em brolook.js.
// Decisões do dono: dano conforme a arma; máximo de 30 na sala ao mesmo tempo; 1 irmão por segundo; todos os
// inimigos (até chefes) podem atacar os irmãos. Os vivos seguem para a próxima sala. Nunca 2 iguais.

// Lança — Velocidade Rasga-Tempo (pedido do dono, 12/11/2026): o Cavaleiro gira a lança tão rápido que a tela trinca e
// abre um portal para uma floresta pré-histórica; sai um Tiranossauro Rex, lambe o Cavaleiro e ele monta. Regras em
// rexkit.js (combat.rex), modelo em rex.js, efeitos (portal, tela trincada, fogo) em rexfx.js.
// Decisões do dono: o T-Rex fica até a vida dele acabar (uma vez por partida); com inimigos ele anda sozinho e ataca;
// o Cavaleiro ataca lá de cima em qualquer direção e as bênçãos valem só nos golpes do Cavaleiro; com 250 de vida ele
// fica preto, cria asas, levita e passa a cuspir fogo; quando morre, o dragão explode em fogo.

// Manopla — Gigante de Aço (pedido do dono, 12/11/2026): o Cavaleiro chama um robô boxeador gigante que copia na hora
// os golpes dele (e também o escudo e o rolamento) e anda sozinho atrás dos inimigos, nesta ordem: magos, arqueiros,
// guardas, esqueletinhos e por último o chefe. Regras em giantkit.js (combat.giant), modelo em giant.js, ringue e tela
// em giantfx.js. Decisões do dono: 300 de vida; zerou, fica 30 s nocauteado, vai levantando aos poucos e volta com a
// vida cheia; soco do robô = 60 fixo; bênçãos valem só nos golpes do Cavaleiro; fica o resto da partida; chega num
// ringue de luz com sino; o último soco do combo é um cruzado que arremessa o inimigo nos outros (boliche).

// Cajado Arcano — Grimório Ancestral (pedido do dono, 12/11/2026): um livro antigo desce do teto, o cajado se desfaz e a
// Maga passa a conjurar com as mãos (sempre sai um círculo mágico das mãos). Cada ataque solta 1 magia sorteada entre
// as 50 do livro, sem mostrar qual vem. Regras em grimkit.js (combat.grim), visual em
// grimlook.js, magias em grimspells.js. Decisões do dono: dura o resto da partida; nenhuma outra bênção vale; escudo
// sempre ativo em 360°: flechas, virotes, orbes e magias voltam em quem atirou (sem gastar), só golpe corpo a corpo
// machuca; o rolamento vira teleporte. Pode ser absurdamente forte.

// Cajado Elétrico — Dragão do Trovão (pedido do dono, 29/11/2026): o cajado racha e de dentro sai um dragão oriental feito
// de raio, que se enrola na Maga e luta sozinho (bote, cuspida de raio, se enrola no inimigo e dá choque). Quando a Maga
// ataca, o ataque normal sai (com as bênçãos) e o dragão passa voando pela sala na direção da mira. Regras em
// dragonkit.js (combat.dragon), modelo em dragon.js. Decisões do dono: dura o resto da partida; intocável (é feito de
// raio, atravessa tudo e nunca morre); as bênçãos valem só nos ataques da Maga; bote 60 e passada 80 em cada inimigo.

// Cajado das Trevas — Rei Skullbone (pedido do dono, 29/11/2026): a Maga evoca o Rei Skullbone (o 1º chefe), roxo, idêntico ao
// chefe (golpes, giro, Lâmina dos Mortos, invocar, círculos, arremesso, fúria/2ª forma com salto, investida e flechas), mas
// lutando do lado dela. Regras em skullkit.js (combat.skull); as habilidades do chefe (abilities.js / toss.js) têm o lado
// "aliado". Decisões do dono: fica até a vida dele acabar (uma vez por partida); vida igual à do chefe e os inimigos (até
// chefes) batem nele; luta sozinho e a Maga ataca normal; quando a vida acaba, explode em energia roxa.

// Cajado de Gelo — Coração do Inverno (pedido do dono, 29/11/2026): uma nevasca sai do cajado e congela a sala. Depois, todo
// ataque da Maga congela, e acertar um inimigo que já estava congelado o transforma num Yeti que luta do lado dela. Regras e
// visual em yetikit.js (combat.yeti). Decisões do dono: o Yeti fica até a vida dele acabar (os inimigos batem nele e ele
// passa de sala em sala); sem limite de Yetis; chefe não vira Yeti: leva um estouro de gelo e o gelo quebra.

// Cajado de Fogo — Gênio de Fogo (pedido do dono, 29/11/2026): a Maga vira um gênio de fogo (visual original do jogo: dobro do
// tamanho, flutua, pele de brasa, cabelo de chamas, pernas viram redemoinho de fogo). Regras e visual em geniekit.js (combat.genie).
// Todo fogo alcança muito mais longe; quem pega fogo queima até morrer; o chão atingido fica em chamas; o combo ganha um 4º golpe
// que explode a sala e deixa todos queimando. Decisões do dono: dura o resto da partida; as outras bênçãos valem; ~2× de tamanho;
// rolamento = teleporte em chamas.

// Duas Adagas — O Ceifador (pedido do dono, 29/11/2026): as adagas se fundem numa foice gigante de sombra e o Ladino vira a
// Morte (manto negro esfarrapado, flutua, olhos acesos; visual bem diferente do chefe final). Regras em reapkit.js (combat.reap),
// visual e tela em reaplook.js. Cada golpe corta um arco enorme; todo inimigo que morre solta uma alma que gira em volta dele;
// com 13 almas o sino badala, a sala escurece e chega a Hora da Colheita. Decisões do dono: a Colheita mata todos os inimigos da
// sala e chefes perdem 40% da vida máxima; dura o resto da partida; as outras bênçãos somam; rolamento = névoa que atravessa e corta.

// Kunais — O Titereiro dos Corvos (pedido do dono, 30/11/2026): as kunais viram corvos de metal e o Ladino vira um titereiro
// (máscara branca de teatro, capa de penas de metal, fios de aço nos dedos). Regras em pupkit.js (combat.pup), visual e tela em
// puplook.js. O ataque manda o bando mergulhar; o corvo que acerta crava um fio; com fios suficientes o inimigo vira marionete e
// luta do lado do Ladino. Com 5 marionetes, segurar o ataque começa o Grande Espetáculo. Decisões do dono: dura o resto da
// partida; as marionetes seguem para a próxima sala; no Espetáculo o chefe perde 40% da vida máxima; as bênçãos das Kunais que
// fazem sentido valem para os corvos (adaptadas).

// Garras — A Fera da Lua de Sangue (pedido do dono, 30/11/2026): o Ladino vira um lobisomem (visual original feito em código: pelo
// escuro, cabeça de lobo, orelhas, cauda, olhos acesos, garras maiores). Regras em wolfkit.js (combat.wolf), visual e tela em
// wolflook.js. As garras rasgam em leque e todo golpe faz sangrar; o sangue enche a Lua de Sangue; com a lua cheia ele uiva, a sala
// fica vermelha, todos sangram e ele entra em frenesi; no fim do frenesi vem o Banquete: todo inimigo da sala morre (chefe perde
// 40% da vida máx.). Rolamento = bote. Decisões do dono: dura o resto da partida; 1,5× de tamanho; todas as bênçãos das Garras
// continuam valendo; chefe perde 40% da vida máxima na Lua Cheia.

// Rapieira — O Espadachim das Estrelas (pedido do dono, 30/11/2026): a rapieira vira uma lâmina de energia e o Ladino ganha uma
// mochila-foguete (visual próprio do jogo, feito em código). Regras em sabrekit.js (combat.sabre), visual e tela em sabrelook.js.
// Todos os golpes são críticos; segurar o ataque levita os inimigos na reta da mira (alcance sem limite) e soltar arremessa;
// a defesa gira a lâmina e rebate todo tiro; a esquiva voa (só projéteis acertam e o ataque vira tiro laser).
// Decisões do dono: arremessa e dá dano ao soltar (chefe só fica preso um instante); barra de combustível (~4 s, recarrega no
// chão; esquiva de novo pousa); o giro vale enquanto segurar, andando devagar (golpe de perto ainda acerta); bênçãos somam.

// Besta de Mão — Balista do Cerco (pedido do dono, 30/11/2026): o Ladino crava no chão uma balista gigante (feita em código) e
// monta nela. Regras em balistakit.js (combat.balista), visual e tela em balistalook.js. Decisões do dono: botão direito crava e
// monta; apertar de novo chama de volta (perto dela = monta de novo); a lança gigante atravessa a linha e arrasta todos os
// inimigos até esmagá-los na parede; tiro lento e devastador (~1,5 s); a esquiva pula da balista (ela fica no chão); sem o Ladino
// em cima, ela atira sozinha num inimigo aleatório sempre que termina de recarregar; as bênçãos da Besta somam; dura a partida.

// Números (lidos pelo kit).
export const L1 = {
  grim: {
    cast: { speed: 1.0, hit: 0.34, end: 0.66 },   // cada conjuração (Spellcasting / Shoot alternados)
    blink: { dist: 7.5, iframes: 0.25 },           // teleporte (rolamento)
    intro: { wait: 0.35, book: 1.1, open: 0.7, staff: 0.6, pages: 0.9 },
    reach: 15,                                       // até onde as magias miram sozinhas
    meteor: { dmg: 260, r: 4.5, fall: 0.8, burn: 3.5, burnDmg: 15, tick: 0.5 },
    inferno: { dmg: 40, dur: 6, tick: 0.4, tickDmg: 14 },
    ice: { dmg: 50, freeze: 4, boss: 1.5 },
    judgment: { dmg: 170 },
    hole: { dur: 2.6, pull: 10, tick: 0.3, tickDmg: 12, boom: 260, r: 9, boomR: 6 },
    erase: { dur: 1.3, boss: 0.25 },
    nova: { charge: 0.55, dmg: 240, r: 11, push: 16 },
    swords: { n: 20, dmg: 70, over: 1.1, r: 1.3 },
    tornado: { dur: 5, speed: 5, r: 2.8, tick: 0.25, tickDmg: 10, toss: 80 },
    hand: { dmg: 320, r: 5.5, fall: 0.95 },
    // Lote 2 (13/11/2026)
    rain: { n: 12, over: 2.2, fall: 0.6, dmg: 150, r: 3.2, burn: 2, burnDmg: 10, tick: 0.5, big: 1.6 },  // Chuva de Meteoros (o 12º é gigante)
    sun: { rise: 0.6, dur: 5, r: 6, tick: 0.3, tickDmg: 16, follow: 2.5, boom: 300, boomR: 8.5 },     // Sol em Miniatura
    phoenix: { hits: 6, dmg: 170, speed: 12, turn: 5, r: 1.7, burn: 3, burnDmg: 10, maxT: 7, final: 140, finalR: 4.5 }, // Fênix
    pillars: { step: 1.9, delay: 0.075, r: 2.1, dmg: 200, h: 6.5, burn: 2.5, tick: 0.5, tickDmg: 12, endR: 4, endDmg: 160 }, // Pilares de Chamas
    comet: { speed: 17, r: 2.6, dmg: 150, freeze: 3.5, boss: 1.2, boom: 140, boomR: 4.5 },             // Cometa Gelado
    prison: { dur: 2.2, boss: 1.2, dmg: 350, shards: 26, shardDmg: 110, r: 10 },                       // Prisão de Cristal
    blizzard: { dur: 6, r: 5.5, tick: 0.25, tickDmg: 14, chill: 1.5, freeze: 1.6, swirl: 1.8 },         // Nevasca
    spears: { rows: 7, first: 1.8, step: 1.6, half: 0.8, gap: 1.15, delay: 0.075, dmg: 220, r: 1.15, freeze: 1.5, stay: 2.4 }, // Floresta de Lanças
    storm: { dur: 6, every: 0.17, dmg: 90, r: 2.2, bigEvery: 6, big: 2, bigR: 3.6 },                    // Tempestade
    chain: { dmg: 90, grow: 8, every: 0.09, range: 14, max: 60 },                                      // Raio Sem Fim
    // Lote 3 (14/11/2026)
    dragon: { speed: 14, r: 2.6, dmg: 230, burn: 3, burnDmg: 12, segs: 26, gap: 0.62, amp: 2.4 },      // Dragão de Fogo
    plasma: { speed: 3.4, maxT: 7, r: 6, tick: 0.25, dmg: 34, pull: 1.6, boom: 220, boomR: 5.5 },       // Esfera de Plasma
    abyss: { rise: 0.35, hold: 0.35, sink: 1.0, dmg: 400, boss: 220, stagger: 0.05 },                  // Mãos do Abismo
    army: { max: 12, min: 3, hp: 170, dmg: 45 },                                                         // Exército das Sombras
    eclipse: { dur: 5, mul: 3, boss: 2 },                                                                // Eclipse
    scythe: { appear: 0.4, dur: 2.2, turns: 2, dmg: 210 },                                               // Foice do Ceifador
    beam: { charge: 0.45, dur: 1.6, w: 1.7, tick: 0.1, dmg: 38, push: 2.5, len: 60 },                   // Raio Arcano
    stars: { dur: 4, every: 0.06, fall: 0.35, r: 2, dmg: 75, aimed: 0.55 },                             // Chuva de Estrelas
    portal: { r: 5, pull: 9, dur: 1.5, h: 8.5, dmg: 260, landR: 2.2, landDmg: 80, boss: 220 },        // Portal
    zero: { rise: 1, dur: 4, h: 3.2, dmg: 300, r: 2.4, splash: 60, boss: 180 },                         // Gravidade Zero
    // Lote 4 (22/11/2026)
    crush: { dur: 2.2, pulses: 3, squash: 0.3, dmg: 380, boss: 260 },                                  // Gravidade Esmagadora
    mirror: { n: 6, r: 3, dur: 8, every: 0.55, dmg: 50, speed: 24, range: 15, shatter: 80, shatterR: 3 }, // Salão de Espelhos
    rift: { open: 0.35, stay: 1.1, w: 1.5, dmg: 420, close: 140, pull: 5 },                             // Rasgo na Realidade
    ring: { dur: 6, n: 9, r: 3.4, spin: 3.4, dmg: 70, cd: 0.35, push: 9, boom: 110, boomR: 2.4 },        // Anel Planetário
    quake: { tremors: 3, every: 0.4, tremorDmg: 35, sink: 0.9, hold: 0.5, dmg: 380, boss: 240 },        // Terremoto
    roots: { grow: 0.5, hold: 2.2, squeezes: 3, dmg: 360, boss: 240 },                                  // Raízes Ancestrais
    wave: { speed: 12, h: 4.5, dmg: 320, boss: 220 },                                                    // Tsunami
    fog: { dur: 7, tick: 0.5, dmg: 22, rise: 1 },                                                        // Névoa Venenosa
    swarm: { n: 48, dur: 5, tick: 0.25, bite: 2 },                                                       // Enxame (mordida por morcego)
    golem: { rise: 1.2, speed: 4.6, turn: 6, reach: 2.8, punch: 130, slamEvery: 4, slam: 220, slamR: 3.8, cd: 0.8, max: 2, scale: 1.35 }, // Golem Ancestral
    // Lote 5 (22/11/2026): as absurdas
    mini: { shrink: 0.7, scale: 0.35, dmgMul: 0.2, boss: 0.2, bossScale: 0.75, bossDur: 6 },          // Miniatura (1 de vida; chefe perde 20%)
    puppet: { dur: 6, boss: 2, h: 5.2 },                                                                // Marionetes (golpe ×3 como o Eclipse)
    convert: { beam: 0.5, hpMul: 2, dmg: 80, boss: 250 },                                               // Conversão (golpe fixo do convertido)
    bomb: { fuse: 2, dmg: 300, boss: 250, r: 3.5, splash: 120 },                                        // Bomba-Relógio
    ceiling: { n: 14, over: 1.8, fall: 0.55, stay: 1.6, r: 2.4, dmg: 240 },                             // Teto Desabando
    hammer: { fall: 0.9, stay: 0.9, dmg: 450, r: 6, dazeR: 12, daze: 1.5 },                             // Martelo dos Deuses
    doom: { warn: 0.5, speed: 10, w: 2.4, dmg: 400, boss: 300 },                                        // Dia do Juízo
    fount: { waves: 3, every: 0.5, r: 13, speed: 14, dmg: 120 },                                        // Fonte da Vida
    chaos: { spin: 1.0, n: 3, gap: 0.3 },                                                               // Roleta do Caos
    apoc: { dur: 6.2, final: 350, finalBoss: 250 },                                                     // APOCALIPSE
  },
  dragon: {
    speed: 13, turn: 5,                  // voo normal (por segundo) e quanto ele vira (mais = curva mais fechada)
    orbit: { r: 2.3, h: 1.9, spin: 1.9 }, // sem inimigos: dá voltas em volta da Maga
    bite: { dmg: 60, r: 1.5, wind: 0.22, strike: 0.14, back: 0.32, cd: 0.35, reach: 3.2 }, // bote
    spit: { dmg: 50, r: 2.4, charge: 0.45, daze: 0.6, dist: 6 },      // cuspida de raio (área em volta do alvo)
    coil: { dur: 1.6, tick: 0.2, dmg: 12, r: 1.25 },                   // se enrola no inimigo (chefe não): choque e tonto
    special: 3.2,                        // a cada ~3 s, em vez do bote, cospe raio ou se enrola
    sweep: { dmg: 80, r: 1.8, speed: 40, line: 0.2, cd: 0.9, max: 40 }, // passada pela sala na direção da mira
    segments: 26, spacing: 0.42, scale: 1.15,
    intro: { wait: 0.35, crack: 0.75, emerge: 1.25, coil: 0.65 },
  },
  genie: {
    scale: 2, float: 0.55,              // tamanho (×) e quanto flutua acima do chão
    range: 3, arc: 1.6, width: 1.7,     // alcance de todo fogo (×), abertura do cone (×) e largura da linha (×)
    burnMul: 2, burnMin: 3,             // queimadura eterna: dano por segundo × 2 (mínimo 3 × dano da Maga)
    ground: { r: 1.4, life: 4, tick: 0.5, dmg: 4, max: 60 }, // chão em chamas: raio de cada mancha, dura 4 s, 4 de dano a cada 0,5 s
    final: { dmg: 14, burn: 3, push: 9, spots: 14, speed: 0.75, hit: 0.42, end: 0.8 }, // 4º golpe: explosão na sala inteira
    blink: { dist: 7.5, iframes: 0.25, r: 2.6, push: 7 }, // teleporte em chamas: quem está perto da saída/chegada pega fogo
    intro: { wait: 0.35, spiral: 1.2, grow: 0.8, after: 1.2, r: 12, push: 7, daze: 1.2 },
  },
  reap: {
    scale: 1.3, float: 0.5,             // tamanho (×) e quanto flutua acima do chão
    range: 6.2, arc: 240, dmg: 1.5,     // foice: alcance (Adagas: 2,3), abertura do arco em graus (Adagas: 110) e dano dos golpes (×)
    souls: 13,                          // almas para a Hora da Colheita
    harvest: { boss: 0.4, dark: 0.45, strike: 1.15, hold: 1.0, daze: 1.3 }, // chefe perde 40% da vida máx.; escurece em 0,45 s, ceifa aos 1,15 s, clareia 1 s depois
    mist: { dist: 7.5, r: 1.5, dmg: 10, iframes: 0.3 }, // névoa (rolamento): distância, largura do corte e dano (× dano do Ladino, com bênçãos)
    intro: { wait: 0.35, merge: 1.1, rise: 0.8, after: 1.2, r: 12, push: 7, daze: 1.2 },
  },
  wolf: {
    scale: 1.5,                         // tamanho (×)
    range: 3.6, arc: 170, dmg: 1.6,     // garras: alcance (Garras: 2,7), abertura (Garras: 120°) e dano dos golpes (×)
    move: 0.2,                          // +20% de velocidade de movimento (sempre)
    moon: { max: 40, hit: 1, kill: 4, epic: 1.5 }, // Lua de Sangue: cada golpe que faz sangrar enche 1; inimigo sangrando que morre enche 4; com a épica Lua Cheia enche 1,5× mais rápido
    howl: { t: 1.3, daze: 1.4, bleed: 3 }, // uivo: dura 1,3 s, inimigos tontos 1,4 s e com +3 sangramentos
    frenzy: { time: 6, atk: 0.8, move: 0.4, heal: 2 }, // frenesi: 6 s, +80% vel. de ataque, +40% de movimento, cura 2 por golpe que acerta
    feast: { boss: 0.4, t: 0.9 },       // Banquete (fim do frenesi): comuns morrem, chefe perde 40% da vida máx.; a sala volta ao normal em 0,9 s
    pounce: { dist: 7.5, time: 0.34, h: 1.5, r: 1.7, dmg: 10, daze: 0.8 }, // bote (rolamento): distância, duração, altura do pulo, largura, dano (× bênçãos) e tontura
    intro: { wait: 0.35, moon: 1.1, grow: 0.9, after: 1.3, r: 12, push: 7, daze: 1.2 },
  },
  sabre: {
    range: 3.9, arc: 100, dmg: 1.4,     // lâmina: alcance (Rapieira: 3,4), leque (acerta todos na frente) e dano dos golpes (×); todo golpe é crítico
    lift: { hold: 0.28, w: 1.3, len: 60, h: 2.4, rise: 0.35, turn: 6, boss: 1.0, bossCd: 2.5, throwSpeed: 24, throwDist: 9, dmg: 18, stun: 0.9 }, // levitação: segurar 0,28 s; meia largura da reta; até onde vai; altura; chefe preso 1 s; arremesso (dano × bênçãos, crítico)
    spin: { move: 0.45, anim: 1.5, mul: 2 }, // giro (defesa): anda a 45%; o tiro rebatido volta com o dobro do dano
    fly: { fuel: 4, refill: 2.5, delay: 0.4, min: 0.8, h: 2.4, up: 0.25, move: 1.2, cd: 0.2 }, // mochila: 4 s de voo; enche do zero em 2,5 s no chão; precisa de 0,8 s para decolar; altura; +20% de velocidade no ar
    laser: { dmg: 8, speed: 42, cd: 0.2, r: 0.5, range: 40, max: 30 }, // tiro laser (voando): dano (× bênçãos, crítico), velocidade, 5 tiros/s
    intro: { wait: 0.35, charge: 1.0, ignite: 0.8, after: 1.3, r: 12, push: 7, daze: 1.2 },
  },
  balista: {
    reload: 1.5,                        // segundos entre tiros (÷ velocidade de ataque)
    spear: { dmg: 46, crush: 40, speed: 40, r: 0.9, len: 60, stun: 1.4, boss: 0.5, stick: 3 }, // lança: dano ao atravessar, dano do esmagamento na parede (× bênçãos), velocidade, largura, alcance, tontura; chefe: tonto 0,5 s e a lança para nele; fica cravada 3 s
    bless: 0.08,                        // +8% de dano para cada bênção da Besta que o Ladino tiver
    seat: 2.55, mount: 3.4,             // o Ladino fica 2,55 m atrás do centro (atrás das manivelas); botão direito a até 3,2 m do banco = monta de novo
    turn: 4.5, autoTurn: 7,             // giro da balista com o Ladino (rad/s) e sozinha
    auto: { range: 40, aim: 0.12 },     // tiro sozinho: alcance e quanto precisa estar mirando (rad)
    hurt: 0.35,                         // tempo da tremida ao apanhar montado
    intro: { wait: 0.35, toss: 0.9, fall: 0.75, settle: 0.6, board: 0.55, after: 0.7, sky: 16, r: 12, push: 7, daze: 1.2 },
  },
  pup: {
    crows: 3, dmg: 7, range: 18, cone: 55,  // corvos por ataque; dano de cada um (× bênçãos); até onde vão; ângulo de busca (graus, para cada lado)
    speed: 26, minT: 0.22,              // voo do mergulho (por segundo) e tempo mínimo de voo
    need: { minion: 1, warrior: 2, archer: 2, mage: 3, assassin: 3, other: 3 }, // fios para virar marionete
    max: 8,                             // marionetes ao mesmo tempo
    flock: 8,                           // corvos girando em volta do Ladino
    boss: { slow: 0.45, every: 6, hold: 1.2 }, // chefe: fios deixam lento; a cada 6 fios fica preso 1,2 s
    jump: 6,                            // marionete destruída: o fio pula para um inimigo até 6 m dali
    flight: { dist: 7.5, r: 1.6, iframes: 0.35, hide: 0.24 }, // revoada (rolamento): distância, largura, invencível, some por um instante
    show: { need: 5, hold: 0.45, close: 0.7, dance: 2.6, hop: 0.42, hopDmg: 24, lift: 0.75, top: 4.6, drop: 0.28, after: 1.3, boss: 0.4, zoom: 1.35 }, // Grande Espetáculo
    intro: { wait: 0.35, swirl: 1.2, burst: 0.7, after: 1.2, r: 12, push: 7, daze: 1.2 },
  },
  yeti: {
    freeze: 4.4, bossFreeze: 0.25,      // todo ataque congela por 4,4 s (chefe: 1/4 = 1,1 s)
    hp: 220, dmg: 26, slow: 2,          // vida e golpe de cada Yeti (fixo, sem bênçãos; em congelado ×2); deixa lento 2 s
    speed: 4.4, radius: 1.0, scale: 1.9,
    burst: { dmg: 140, cd: 3 },         // chefe congelado atingido: estouro de gelo (× dano da Maga); 3 s sem congelar de novo
    follow: { far: 4.5, near: 2.4, speed: 1.6 },
    intro: { wait: 0.35, swirl: 1.4, after: 1.1, r: 16 }, // cena: nevasca gira (1,4 s) e explode congelando a sala
  },
  skull: {
    dmgScale: 1.6,                      // força dos golpes (×; o chefe bate assim nos heróis no andar 2)
    boom: { dmg: 220, r: 8, daze: 1.2, delay: 0.9 }, // vida acabou: brilha e explode em energia roxa
    follow: { far: 5.5, near: 3, speed: 1.4 },  // sem inimigos: vai atrás da Maga (× velocidade dele)
    circleFoes: 1.6,                    // círculos: quanto tempo o inimigo fica preso (tonto)
    intro: { wait: 0.35, open: 0.95, rise: 1.75, roar: 1.5, dist: 3.6, push: 7, dazeR: 9, daze: 1.2 },
  },
  giant: {
    hp: 300, ko: 30, dmg: 60,           // vida; segundos de nocaute; dano de cada soco (fixo)
    rise: [17, 29],                     // durante o nocaute: começa a levantar aos 17 s e fica de pé aos 29 s
    speed: 6.2, turn: 9,                // anda 6,2 por segundo (o Cavaleiro anda 7)
    scale: 1.2,                         // tamanho do modelo (≈ 6 de altura; o Cavaleiro tem 2,5)
    body: 1.3, wall: 0.95,              // raio do corpo (inimigos e flechas) e para paredes (passa em vãos de 2)
    reach: 3.5, arc: 42,                // alcance dos socos a partir do centro do robô; meio ângulo (graus)
    punch: [0.42, 0.42, 0.5, 0.72],     // duração de jab, direto, gancho de baixo e cruzado
    hitAt: 0.42, lunge: 0.55,           // momento do impacto (fração); passo à frente no soco
    bowl: { speed: 26, max: 13, r: 0.85, push: 9, daze: 0.9 }, // cruzado: o inimigo voa e derruba quem estiver no caminho
    weave: { dur: 0.42, dist: 1.4 },    // esquiva (copia o rolamento): invencível
    follow: { back: 3.2, side: 1.6, near: 2.0 }, // sem inimigos: fica atrás do Cavaleiro
    zoom: 1.12,
    intro: { wait: 0.35, ring: 1.0, drop: 0.6, rise: 0.55, bump: 1.25, out: 0.8, dist: 3.4, sky: 22 },
  },
  rex: {
    hp: 500, morphAt: 250,              // vida própria; com 250 vira o dragão negro
    speed: 1.15, flySpeed: 1.3, turn: 6, // × velocidade do Cavaleiro (7): anda 8, voando 9
    scale: 1.25, radius: 1.7, wall: 0.95, zoom: 1.22, // tamanho do modelo; para golpes/flechas; para paredes (passa em vãos de 2); câmera mais longe
    reach: 1.35,                         // a lança lá de cima alcança 35% mais longe
    bite: { dmg: 60, dur: 0.62, hit: 0.48, side: 1.5 }, // mordida: em quem estiver na frente, até a boca
    shred: { every: 3, dmg: 150, dur: 1.1, hits: 3 },  // a cada 3 mordidas, abocanha e sacode (chefe não é erguido)
    spit: { dmg: 70, r: 2.8, speed: 22, cd: 0.95, dur: 0.6, hit: 0.42, keep: 9.5, max: 17, burn: 3, burnDps: 6 }, // dragão: cuspida de fogo
    boom: { dmg: 150, r: 7.5, burn: 4 }, // morreu: explosão de fogo
    intro: { wait: 0.35, spin: 1.25, crack: 0.55, emerge: 1.35, roar: 0.75, lick: 0.95, board: 0.85 },
    morph: 1.5, dying: 1.25, fly: 0.75,
  },
  bro: {
    hp: 100, max: 30, every: 1.0,       // vida de cada irmão; quantos ao mesmo tempo; 1 a cada 1 s durante a luta
    dmg: { '1h': 12, fist: 10, dual: 10, '2h': 18, spear: 16, bow: 10, xbow: 12, magic: 12, boss: 25 }, // dano por golpe/tiro (arma de chefe: 25)
    speed: { foot: 5.6, mounted: 8.4 },
    mountChance: 0.3, horseScale: 1.15, seat: 0.98,
    jump: { h: 3.2, top: 4.2, base: 0.75, perM: 0.035, land: 2.2, daze: 0.6 }, // pulo por cima do muro; pouso: área e tontura
    answer: 3,                           // irmãos que respondem à corneta na hora (mesmo sem inimigos)
    intro: { horn: 0.35, title: 0.55, answer: 1.0, end: 2.3 },
    hornCd: 3,                           // horda nova depois de uma pausa: o Cavaleiro toca a corneta de novo (só o som)
  },
  thor: {
    dmg: 1, atk: 1, move: 1, hp: 100,  // +100% de dano, velocidade de ataque e de movimento; +100 de vida
    zapR: 6.5,                         // relâmpago de cada golpe: raio em volta do Cavaleiro
    boom: { dmg: 150, cd: 3 },         // apanhou: explosão na sala inteira (no máximo 1 a cada 3 s)
    blink: { iframes: 0.18 },          // rolamento instantâneo (mesma distância do rolamento)
    throw: { speed: 36, back: 46, max: 40, r: 1.5, boss: 150, catch: 1.1 }, // machado arremessado
    intro: { call: 1.0, end: 1.9, push: 8, daze: 1.2 }, // cena da transformação
  },
  mech: {
    hp: 300, dmg: 150,
    range: 7.2, arc: 200,            // cortes largos (graus)
    speed: 0.72, turn: 7,            // um pouco mais lento que o Cavaleiro (7 × 0,72 = 5 por segundo)
    radius: 1.5, wall: 0.95,         // tamanho para golpes/flechas e para paredes (passa em vãos de 2)
    scale: 0.92, zoom: 1.24,          // tamanho do modelo e quanto a câmera se afasta
    steps: [{ dur: 0.8, hit: 0.45 }, { dur: 0.76, hit: 0.45 }, { dur: 1.05, hit: 0.56 }],
    slam: { ahead: 4.8, r: 3.9, len: 12, half: 1.7 },   // 3º golpe: impacto à frente + fenda em linha reta
    block: { arc: 180, move: 0.45, armed: 6 },
    bash: { r: 9, daze: 2.5, boss: 1, push: 11, dur: 0.9, hit: 0.48 },
    land: { r: 5.5 }, boom: { r: 6.5 },
    summon: { wait: 0.4, call: 1.2, drop: 0.5, board: 0.95, rise: 1.9 },
    dying: { burn: 1.3, fly: 0.7 },
  },
};

// b(arma, id, nome, ícone, raridade, máximo, texto(n), efeito(s))
export function addLegendaryLote1(b, add) {
  const M = L1.mech;
  b('knight.espada', 'l1e1', 'Forma Final', '♜', 'legendary', 1, () => `O Cavaleiro monta num robô gigante de espada e escudo. O robô tem ${M.hp} de vida própria, causa ${M.dmg} de dano por golpe, alcança muito longe e varre uma área enorme, mas é um pouco mais lento e não rola. Segurar o bloqueio defende sem gastar; soltar depois de defender um golpe dá uma pancada que atordoa todos em volta. Dura até o robô ser destruído (uma vez por partida).`, (s) => add(s, 'mechForm', 1));
  const T = L1.thor;
  b('knight.machado', 'l1m1', 'Bênção de Odin', 'ϟ', 'legendary', 1, () => `Você recebe os poderes de Thor e vira o Deus do Trovão até o fim da partida: +${T.dmg * 100}% de dano, +${T.move * 100}% de velocidade de movimento, +${T.atk * 100}% de velocidade de ataque e +${T.hp} de vida. Todo golpe chama um relâmpago que atinge todos os inimigos perto (mesmo dano do golpe). O rolamento vira um raio instantâneo. Levar um golpe solta uma explosão de raio na sala inteira (${T.boom.dmg} de dano; no máximo 1 a cada ${T.boom.cd} s). Atacar sem ninguém no alcance arremessa o machado: ele empurra todos que encostar até a parede e os executa com uma explosão de raio (chefes levam ${T.throw.boss}), e volta sozinho para a mão.`,
    (s, p) => { add(s, 'thorForm', 1); s.damageMul += T.dmg; s.attackSpeed += T.atk; s.speedMul += T.move; s.bonusHp += T.hp; if (p) p.heal(T.hp); });
  const R = L1.bro;
  b('knight.mangual', 'l1f1', 'Venham, Irmãos', '♞', 'legendary', 1, () => `O Cavaleiro toca a corneta da Ordem e cavaleiros começam a pular de fora da sala para dentro, um por segundo, sem parar enquanto houver inimigos (até ${R.max} ao mesmo tempo). Cada irmão tem ${R.hp} de vida e uma arma sorteada entre todas do jogo (de heróis, de esqueletos e até de chefes), com o dano dessa arma; nenhum é igual ao outro e alguns vêm a cavalo. Os que sobreviverem seguem com você para as próximas salas, e a cada horda nova chegam mais.`,
    (s) => add(s, 'brothers', 1));
  const X = L1.rex;
  b('knight.lanca', 'l1l1', 'Velocidade Rasga-Tempo', '✺', 'legendary', 1, () => `O Cavaleiro gira a lança tão rápido que a tela trinca e se abre um portal para uma floresta de outra era. De lá sai um Tiranossauro Rex, que dá uma lambida no Cavaleiro, e ele monta. Com inimigos na sala o T-Rex anda sozinho, morde (${X.bite.dmg}) e de vez em quando abocanha e estraçalha (${X.shred.dmg}); lá de cima você ataca com a lança para qualquer lado (suas bênçãos valem nos seus golpes). Ele tem ${X.hp} de vida própria e não se defende: com ${X.morphAt} ele fica preto, cria asas, levita e passa a cuspir fogo (${X.spit.dmg} em área). Quando a vida acaba, explode em fogo (${X.boom.dmg}). Uma vez por partida.`,
    (s) => add(s, 'rexForm', 1));
  b('mage.cajado', 'l1c1', 'Grimório Ancestral', '✧', 'legendary', 1, () => `Um grimório ancestral desce do teto e se abre para a Maga até o fim da partida. O cajado se desfaz e ela passa a conjurar com as mãos: cada ataque solta uma magia diferente, sorteada entre as do livro, como meteoros, buracos negros, a sala inteira em chamas, raios do céu e até apagar um inimigo da existência. Um escudo arcano envolve a Maga por todos os lados: flechas, virotes e magias voltam em quem atirou, e só golpes corpo a corpo a machucam. O rolamento vira teleporte. Nenhuma outra bênção vale junto com o Grimório.`,
    (s) => add(s, 'grimForm', 1));
  const D = L1.dragon;
  b('mage.eletrico', 'l1t1', 'Dragão do Trovão', '🐉', 'legendary', 1, () => `O Cajado Elétrico racha e de dentro sai um dragão feito de raio, comprido como uma serpente, que se enrola na Maga e luta do seu lado até o fim da partida. Sozinho, ele dá botes nos inimigos (${D.bite.dmg} de dano), cospe raio (${D.spit.dmg} em área) e se enrola nos inimigos para dar choque sem parar. Ele vai primeiro nos magos, depois arqueiros, guardas, esqueletinhos e por último o chefe. Quando a Maga ataca, o dragão passa voando pela sala na direção da mira e acerta todos no caminho (${D.sweep.dmg} em cada um). Ele é feito de raio: atravessa tudo e nunca morre. Suas bênçãos valem só nos seus ataques.`,
    (s) => add(s, 'dragonForm', 1));
  b('mage.trevas', 'l1s1', 'Rei Skullbone', '♛', 'legendary', 1, () => `A Maga abre um círculo de trevas no chão e evoca o Rei Skullbone, roxo e brilhando, para lutar do seu lado. Ele é igual ao chefe: golpe de machado, giro, círculos que prendem, invoca esqueletos para o seu lado, agarra inimigos e arremessa nos outros. Com pouca vida ele se enfurece e vira a 2ª forma: cresce, ganha salto, investida e flechas e monta a Lâmina dos Mortos, que gira pela sala inteira. Ele tem a vida do chefe e os inimigos também batem nele. Quando a vida dele acaba, explode em energia roxa (${L1.skull.boom.dmg} de dano em volta). Uma vez por partida.`,
    (s) => add(s, 'skullForm', 1));
  const Yt = L1.yeti;
  b('mage.gelo', 'l1i1', 'Coração do Inverno', '❄', 'legendary', 1, () => `Uma nevasca sai do Cajado de Gelo e congela a sala inteira. Até o fim da partida, todo ataque da Maga congela o inimigo atingido (${Yt.freeze} s). Acertar um inimigo que já está congelado faz ele estourar em gelo e virar um Yeti, que luta do seu lado: ${Yt.hp} de vida, socos de ${Yt.dmg} (o dobro em congelados) que deixam lento. Os inimigos também batem nos Yetis; eles seguem você de sala em sala até a vida acabar, e não há limite de Yetis. Chefes não viram Yeti: levam um estouro de gelo (${Yt.burst.dmg} de dano) e o gelo quebra.`,
    (s) => add(s, 'yetiForm', 1));
  const Gn = L1.genie;
  b('mage.fogo', 'l1h1', 'Gênio de Fogo', '🔥', 'legendary', 1, () => `O Cajado de Fogo se desfaz em chamas e a Maga vira um Gênio de Fogo até o fim da partida: fica com o dobro do tamanho e flutua sobre um redemoinho de fogo. Todos os ataques de fogo alcançam ${Gn.range} vezes mais longe. Quem pega fogo queima até morrer: as queimaduras nunca apagam. O chão atingido pelos ataques fica em chamas por ${Gn.ground.life} s. O combo ganha um 4º golpe que explode a sala inteira e deixa todos os inimigos queimando. O rolamento vira um teleporte em chamas. Suas outras bênçãos continuam valendo.`,
    (s) => add(s, 'genieForm', 1));
  const Rp = L1.reap;
  b('rogue.adagas', 'l1r1', 'O Ceifador', '☠', 'legendary', 1, () => `As duas adagas se fundem numa foice gigante de sombra e o Ladino vira a própria Morte até o fim da partida: manto negro esfarrapado, flutuando, com os olhos acesos. Cada golpe da foice corta um arco enorme pela sala (alcance quase 3 vezes maior e ${Rp.arc}° de abertura) e bate ${Math.round((Rp.dmg - 1) * 100)}% mais forte. Todo inimigo que morre solta uma alma que fica girando em volta dele. Com ${Rp.souls} almas, um sino badala, a sala escurece e chega a Hora da Colheita: todos os inimigos da sala morrem, e chefes perdem ${Math.round(Rp.harvest.boss * 100)}% da vida máxima. O rolamento vira névoa: ele se desfaz em fumaça negra, atravessa os inimigos e corta quem estiver no caminho. Suas outras bênçãos continuam valendo.`,
    (s) => add(s, 'reapForm', 1));
  const Pp = L1.pup;
  b('rogue.kunai', 'l1k1', 'O Titereiro dos Corvos', '🎭', 'legendary', 1, () => `As kunais viram corvos de metal e explodem em revoada; o Ladino volta como um titereiro, com máscara branca de teatro, capa de penas de metal e fios de aço nos dedos, até o fim da partida. O ataque manda o bando mergulhar na mira (${Pp.crows} corvos por vez): cada corvo que acerta crava um fio no inimigo. Com fios suficientes (esqueletinho 1, guerreiro e arqueiro 2, mago 3) o inimigo vira sua marionete e luta contra os amigos dele, e as marionetes seguem você de sala em sala (até ${Pp.max}). Marionete destruída: o fio pula para quem estiver perto. Chefes não viram marionete: os fios deixam o chefe lento e, a cada ${Pp.boss.every}, preso por um instante. O rolamento vira revoada: o Ladino se desfaz em corvos e reaparece à frente, cravando fios em quem estiver no caminho. Com ${Pp.show.need} marionetes, segure o ataque para o Grande Espetáculo: as cortinas descem, as marionetes dançam batendo em todos e, no fim, os corvos levantam todo mundo e soltam: ninguém sobrevive à queda (chefes perdem ${Math.round(Pp.show.boss * 100)}% da vida máxima). As bênçãos das Kunais que combinam passam para os corvos.`,
    (s) => add(s, 'pupForm', 1));
  const Wf = L1.wolf;
  b('rogue.garras', 'l1w1', 'A Fera da Lua de Sangue', '🐺', 'legendary', 1, () => `Uma lua vermelha nasce no céu e o Ladino vira um lobisomem até o fim da partida: ${Wf.scale}× maior, coberto de pelo escuro, com cabeça de lobo e olhos acesos, e ${Math.round(Wf.move * 100)}% mais rápido. As garras rasgam em leque (alcance maior e ${Wf.arc}° de abertura), batem ${Math.round((Wf.dmg - 1) * 100)}% mais forte e todo golpe faz sangrar. O sangue dos inimigos enche a Lua de Sangue. Com a lua cheia, ele uiva: a sala fica vermelha, todos os inimigos ficam tontos e sangrando, e ele entra em frenesi por ${Wf.frenzy.time} s (ataca muito mais rápido e cura a cada golpe). No fim do frenesi vem o Banquete: todos os inimigos da sala morrem, e chefes perdem ${Math.round(Wf.feast.boss * 100)}% da vida máxima. O rolamento vira um bote que derruba quem estiver no caminho. Suas outras bênçãos das Garras continuam valendo.`,
    (s) => { add(s, 'wolfForm', 1); s.speedMul += Wf.move; });
  const Sb = L1.sabre;
  b('rogue.rapieira', 'l1j1', 'O Espadachim das Estrelas', '✦', 'legendary', 1, () => `A rapieira se acende numa lâmina de energia azul e o Ladino ganha uma mochila-foguete nas costas até o fim da partida. Todos os golpes são críticos e a lâmina corta todos na frente. Segure o ataque para levitar todos os inimigos na reta da mira, sem limite de distância; ao soltar, eles são arremessados e se machucam ao bater em paredes e em outros inimigos (o chefe só fica preso um instante). Segure a defesa para girar a lâmina: todo tiro, flecha ou magia volta para quem atirou. A esquiva liga a mochila e o Ladino voa (${Sb.fly.fuel} s de combustível, que recarrega no chão; esquiva de novo pousa): no ar só projéteis o acertam e o ataque vira tiro laser. As outras bênçãos da Rapieira continuam valendo.`,
    (s) => add(s, 'sabreForm', 1));
  const Bl = L1.balista;
  b('rogue.besta', 'l1b1', 'Balista do Cerco', '🏹', 'legendary', 1, () => `O Ladino crava no chão uma balista de cerco gigante e monta nela até o fim da partida. Botão direito crava a balista onde você está e monta; apertar de novo chama ela de volta (perto dela, você monta de novo). Montado, você gira a balista com a mira e dispara uma lança enorme a cada ${Bl.reload} s: ela atravessa a sala e arrasta todos os inimigos no caminho até esmagá-los na parede (${Bl.spear.dmg} ao atravessar e ${Bl.spear.crush} no esmagamento). Chefes não são arrastados: a lança para neles. A esquiva pula da balista na hora; sozinha, ela continua atirando num inimigo aleatório sempre que termina de recarregar. Cada bênção da Besta deixa a lança ${Math.round(Bl.bless * 100)}% mais forte, e as outras bênçãos de dano também valem.`,
    (s) => add(s, 'balForm', 1));
  const G = L1.giant;
  b('knight.manopla', 'l1g1', 'Gigante de Aço', '✊', 'legendary', 1, () => `O sino toca, um ringue de luz aparece e um robô boxeador gigante cai do céu para lutar do seu lado até o fim da partida. Ele copia na hora todos os seus golpes (${G.dmg} de dano por soco; o último soco do combo é um cruzado que arremessa o inimigo contra os outros, como num boliche), levanta a guarda quando você defende e esquiva quando você rola. Ele anda sozinho atrás dos inimigos, nesta ordem: magos, arqueiros, guardas, esqueletinhos e, por último, o chefe. Tem ${G.hp} de vida: se for nocauteado, fica ${G.ko} s no chão, vai levantando aos poucos e volta com a vida cheia. Suas bênçãos valem só nos seus golpes.`,
    (s) => add(s, 'giantForm', 1));
}
