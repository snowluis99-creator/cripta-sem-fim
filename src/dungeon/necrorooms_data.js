// Salas novas do andar 2 (14/12, pedido do dono): tema de necromante, cada uma com uma mecânica própria
// (a mecânica fica em src/necrorooms.js e nos arquivos necro_*.js; aqui só a planta da sala).
// Todas em chão de terra, tochas roxas e sem espinhos. mech = qual mecânica; os outros campos são da mecânica.
// keepClear: [x, z, raio] onde os ossos de enfeite não caem (builder.js).

const T = 0x8a3ce8;
const row = (n, cracked = [], broken = []) => Array.from({ length: n }, (_, i) => (cracked.includes(i) ? 'wall_cracked' : broken.includes(i) ? 'wall_broken' : 'wall'));
const base = (w, d, o) => ({
  width: w, depth: d, floor: 'floor_dirt_large', floorSmall: 'floor_dirt_small_A', torchColor: T,
  floorDetails: [[0, 0, 1, 'floor_dirt_small_weeds'], [w - 1, d - 1, 2, 'floor_dirt_small_D']],
  walls: { N: row(w - 1, [2]), S: row(w - 1), W: row(d - 1, [1]), E: row(d - 1, [d - 3]) },
  ...o,
});

export const NECRO_ROOMS = {
  // 1) Círculo de Invocação: passar por cima apaga; se sobrar pedaço quando a onda acaba, ele revive os mortos.
  n_circulo: base(8, 7, {
    name: 'Sala do Círculo de Invocação', mech: 'circle', circle: [0, -1.5, 6],
    doors: [2, 4], entrance: 3,
    torches: [['N', 1], ['N', 5], ['W', 1], ['W', 4], ['E', 1], ['E', 4]],
    wallDeco: [['banner_triple_white', 'N', 3, 0]],
    props: [['props/crypt/skull_candle', -14, -12, 30, true], ['props/crypt/skull_candle', 14, -12, -30, true],
      ['props/crypt/gravestone', -10.5, -12.2, 0, true], ['props/crypt/gravestone', 10.5, -12.2, 0, true],
      ['props/crypt/lantern_standing', -14, 11, 0, false], ['props/crypt/lantern_standing', 14, 11, 0, false],
      ['props/crypt/candle_triple', 0, -9.4, 0, false], ['props/crypt/candle_triple', 7.6, -4, 0, false], ['props/crypt/candle_triple', -7.6, -4, 0, false],
      ['props/crypt/candle_triple', 4.8, 5.4, 0, false], ['props/crypt/candle_triple', -4.8, 5.4, 0, false], ['trunk_large_A', -14, 4, 90, true]],
    keepClear: [[0, -1.5, 7.6]],
    reward: [0, -11],
  }),
  // 2) Altares de Almas: enquanto um altar está aceso, os inimigos perto dele ficam protegidos.
  n_altares: base(8, 6, {
    name: 'Altar das Almas', mech: 'altars', altars: [[-9, -5], [9, -5], [0, 2.5]],
    doors: [1, 5], entrance: 3,
    torches: [['N', 2], ['N', 4], ['W', 0], ['W', 3], ['E', 0], ['E', 3]],
    wallDeco: [['banner_patternA_white', 'N', 3, 0]],
    props: [['props/crypt/skull_candle', -14, -9.6, 30, true], ['props/crypt/skull_candle', 14, -9.6, -30, true],
      ['props/crypt/ribcage', -12, 6, 40, false], ['props/crypt/pillar', -6, 7, 0, true], ['props/crypt/pillar', 6, 7, 0, true],
      ['props/crypt/candle_melted', 3, -9.8, 0, false], ['trunk_large_C', 14, 8, -90, true]],
    keepClear: [[-9, -5, 3], [9, -5, 3], [0, 2.5, 3]],
    reward: [0, -7.5],
  }),
  // 3) Caixões que Abrem: tremem e soltam esqueletos; golpear enquanto treme lacra o caixão.
  n_caixoes: base(8, 6, {
    name: 'Cripta dos Caixões Vivos', mech: 'coffins',
    coffins: [[-13.2, -5, 90], [-13.2, 3, 90], [13.2, -5, -90], [13.2, 3, -90], [-4.5, -9.6, 0], [4.5, -9.6, 0]],
    doors: [1, 5], entrance: 3,
    torches: [['N', 0], ['N', 6], ['W', 1], ['W', 3], ['E', 1], ['E', 3]],
    wallDeco: [['banner_thin_white', 'N', 3, 0]],
    props: [['props/crypt/plaque_candles', 0, -10.6, 0, true], ['props/crypt/lantern_standing', -9.5, 9, 0, false],
      ['props/crypt/lantern_standing', 9.5, 9, 0, false], ['props/crypt/candle_triple', -9, -9.8, 0, false], ['trunk_medium_A', 13.6, 9.2, -90, true]],
    keepClear: [[-12, -5, 3], [-12, 3, 3], [12, -5, 3], [12, 3, 3], [-4.5, -8, 3], [4.5, -8, 3]],
    reward: [0, -4],
  }),
  // 4) Grimório Flutuante: livro no meio lança maldições e páginas; golpes fecham o livro por um tempo.
  n_grimorio: base(8, 7, {
    name: 'Biblioteca do Necromante', mech: 'grimoire', book: [0, -2],
    walls: { N: ['wall', 'wall_shelves', 'wall', 'wall', 'wall', 'wall_shelves', 'wall'], S: row(7), W: ['wall', 'wall_shelves', 'wall', 'wall', 'wall_shelves', 'wall'], E: ['wall', 'wall', 'wall_shelves', 'wall', 'wall', 'wall'] },
    doors: [2, 4], entrance: 3,
    torches: [['N', 0], ['N', 6], ['W', 2], ['W', 5], ['E', 1], ['E', 4]],
    wallDeco: [['banner_patternB_white', 'N', 3, 0]],
    props: [['props/crypt/pillar', -8, 5, 0, true], ['props/crypt/pillar', 8, 5, 0, true], ['props/crypt/pillar', -8, -8, 0, true], ['props/crypt/pillar', 8, -8, 0, true],
      ['shelf_small_candles', -14.6, 8, 90, false], ['props/crypt/candle_thin', 2, -11.4, 0, false], ['props/crypt/candle_thin', -2, -11.4, 0, false],
      ['props/crypt/skull_candle', 14, -12, -30, true], ['trunk_large_A', -14, -11, 90, true]],
    keepClear: [[0, -2, 3]],
    reward: [0, -10.5],
  }),
  // 5) Mãos da Cova: o chão brilha e mãos de esqueleto saem e prendem quem estiver ali (herói ou inimigo).
  n_maos: base(8, 6, {
    name: 'Cemitério das Mãos', mech: 'hands',
    floorDetails: [[0, 5, 0, 'floor_dirt_small_weeds'], [6, 0, 2, 'floor_dirt_small_weeds'], [1, 2, 1, 'floor_dirt_small_C'], [7, 4, 3, 'floor_dirt_small_B']],
    doors: [2, 4], entrance: 3,
    torches: [['N', 1], ['N', 5], ['W', 1], ['W', 3], ['E', 1], ['E', 3]],
    wallDeco: [['banner_thin_white', 'N', 3, 0]],
    props: [['props/crypt/grave_A', -12, -7, 0, true], ['props/crypt/grave_B', 12, -7, 0, true], ['props/crypt/gravemarker_A', -12, 2, 10, true],
      ['props/crypt/grave_A_destroyed', 12, 2, 0, true], ['props/crypt/tree_dead_large', -13.8, -9.8, 30, true], ['props/crypt/tree_dead_medium', 13.6, 9, -60, true],
      ['props/crypt/lantern_standing', 4.5, -9.5, 0, false], ['props/crypt/lantern_standing', -4.5, 8.5, 0, false], ['trunk_large_A', -14, 8.6, 90, true]],
    reward: [0, -6],
  }),
  // 6) Jarros de Alma: quebrar solta uma alma que cura OU vira um espectro inimigo.
  n_jarros: base(6, 6, {
    name: 'Câmara dos Jarros de Alma', mech: 'jars', jars: [[-7, -6.5], [7, -6.5], [-8.6, 1], [8.6, 1], [-4.5, 6.4], [4.5, 6.4], [0, -2.5]],
    doors: [1, 3], entrance: 2,
    torches: [['N', 0], ['N', 4], ['W', 1], ['W', 3], ['E', 1], ['E', 3]],
    wallDeco: [['banner_patternC_white', 'N', 2, 0]],
    props: [['props/crypt/shrine_candles', 0, -10.4, 0, true], ['props/crypt/skull_candle', -10, -10, 20, true], ['props/crypt/skull_candle', 10, -10, -20, true],
      ['trunk_large_C', 10, 9.4, -90, true]],
    keepClear: [[-7, -6.5, 2], [7, -6.5, 2], [-8.6, 1, 2], [8.6, 1, 2], [-4.5, 6.4, 2], [4.5, 6.4, 2], [0, -2.5, 2]],
    reward: [0, -7],
  }),
  // 7) Montes de Ossos: o monte em que ninguém mexe se junta e levanta como esqueleto; golpear espalha.
  n_ossos: base(8, 5, {
    name: 'Fosso dos Ossos', mech: 'bones', piles: [[-10, -4], [10, -4], [-5, 3.5], [5, 3.5], [0, -3]],
    doors: [1, 5], entrance: 3,
    torches: [['N', 0], ['N', 3], ['N', 6], ['W', 2], ['E', 2], ['W', 0]],
    wallDeco: [['sword_shield_broken', 'W', 1, 2.6], ['sword_shield_broken', 'E', 1, 2.6]],
    props: [['props/crypt/gravestone', -13, -8.4, 0, true], ['props/crypt/gravestone', 13, -8.4, 0, true],
      ['props/crypt/lantern_standing', -5.5, -8.8, 0, false], ['props/crypt/lantern_standing', 5.5, -8.8, 0, false], ['trunk_large_A', -14, 6.6, 90, true]],
    keepClear: [[-10, -4, 2.5], [10, -4, 2.5], [-5, 3.5, 2.5], [5, 3.5, 2.5], [0, -3, 2.5]],
    noBones: true, // os montes já são os ossos da sala
    reward: [0, -7],
  }),
  // 8) Velas da Escuridão: sala escura; só as velas iluminam. Longe da luz os inimigos quase somem. Encostar acende a vela.
  n_velas: base(6, 7, {
    name: 'Capela das Velas Negras', mech: 'candles',
    candles: [[-8.6, -10], [8.6, -10], [-9.6, 0.5], [9.6, 0.5], [-4.5, 9.4]], lit: [4], // 5 velas + a lanterna do herói = as 6 luzes da sala
    doors: [1, 3], entrance: 2,
    torches: [], // sem tochas: a luz da sala é das velas (velas usam as luzes das tochas)
    wallDeco: [['banner_triple_white', 'N', 2, 0]],
    props: [['props/crypt/bench_decorated', -4.5, -4, 180, true], ['props/crypt/bench_decorated', 4.5, -4, 180, true],
      ['props/crypt/bench_decorated', -4.5, 2.5, 180, true], ['props/crypt/bench_decorated', 4.5, 2.5, 180, true],
      ['props/crypt/pillar', -10, -6, 0, true], ['props/crypt/pillar', 10, -6, 0, true], ['trunk_large_C', 10, 6, -90, true]],
    keepClear: [[-8.6, -10, 2], [8.6, -10, 2], [-9.6, 0.5, 2], [9.6, 0.5, 2], [-4.5, 9.4, 2]],
    reward: [0, -9.5],
  }),
};
export const NECRO_ROOM_IDS = Object.keys(NECRO_ROOMS);

// Colisão fixa dos objetos das mecânicas (altares, caixões, velas): a tela do Jogador 2 monta igual (replica.js).
export function necroSolids(room) {
  const out = [];
  for (const [x, z] of room.altars || []) out.push([x - 0.55, z - 0.55, x + 0.55, z + 0.55]);
  for (const [x, z] of room.candles || []) out.push([x - 0.55, z - 0.55, x + 0.55, z + 0.55]);
  for (const [x, z, rot] of room.coffins || []) { const s = Math.abs(rot) === 90; const hw = s ? 1.45 : 0.95, hd = s ? 0.95 : 1.45; out.push([x - hw, z - hd, x + hw, z + hd]); }
  return out;
}
