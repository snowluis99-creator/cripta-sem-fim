// Andar 2 com cara de necromante (14/12, pedido do dono): TODAS as salas do andar 2 (até Mercador, Tesouro,
// Descanso, Clandestinos, Duelo e Apostas) ficam em roxo escuro, com chão de terra, sem espinhos e com
// enfeites de cripta no lugar de barris e caixas. A sala original não muda: é feita uma cópia (guardada).
// Usado pelo anfitrião (run.js) e pela tela do Jogador 2 (replica.js), então as duas montam igual.

export const NECRO_TORCH = 0x8a3ce8;   // fogo roxo das tochas do andar 2
export const NECRO_BLOOD = 0xd0288a;   // Sala Carmesim no andar 2: fogo magenta (roxo puxado para o vermelho)

// Salas que já têm o chão certo (o trono do Necromante continua de pedra decorada).
const KEEP_FLOOR = new Set(['trono']);
// Objetos comuns que viram coisas de cripta (mesmo lugar, mesmo "sólido ou não").
const PROP_MAP = {
  bed_floor: 'props/crypt/coffin_decorated',      // Descanso: dorme num sarcófago
  crates_stacked: 'props/crypt/grave_B',
  barrel_small_stack: 'props/crypt/shrine_candles',
  keg: 'props/crypt/coffin',
  keg_decorated: 'props/crypt/coffin_decorated',
  barrel_large: 'props/crypt/skull_candle',
  barrel_small: 'props/crypt/skull_candle',
  box_large: 'props/crypt/coffin',
  box_small: 'props/crypt/candle_triple',
  box_small_decorated: 'props/crypt/skull_candle',
  candle_lit: 'props/crypt/candle_melted',
  table_medium: 'props/crypt/plaque_candles',
};
const FLOOR_DETAIL = (p) => (/broken/.test(p) ? 'floor_dirt_small_B' : /weeds/.test(p) ? 'floor_dirt_small_weeds'
  : /decorated/.test(p) ? 'floor_dirt_small_C' : /^floor_dirt/.test(p) ? p : 'floor_dirt_small_D');
// Estandartes: a cor vira branca (com a luz roxa das tochas fica lilás).
const BANNER = (p) => p.replace(/^(banner(?:_\w+?)?)_(red|green|yellow|blue|brown)$/, '$1_white');

const cache = new WeakMap();

// room: a sala já pronta (normal ou a versão maior do co-op). id: chave em ROOMS. floor: andar atual.
export function themedRoom(room, id, floor) {
  if (!room || floor !== 2 || room.special === 'tavern' || room.special === 'arena2x2') return room;
  if (cache.has(room)) return cache.get(room);
  const keep = KEEP_FLOOR.has(id) || /^floor_dirt/.test(room.floor);
  const r = {
    ...room,
    necro: true,
    torchColor: NECRO_TORCH,
    spikes: undefined, // sem espinhos no andar 2
    floor: keep ? room.floor : 'floor_dirt_large',
    floorSmall: keep ? room.floorSmall : 'floor_dirt_small_A',
    floorDetails: keep ? room.floorDetails : room.floorDetails.map(([x, z, q, p]) => [x, z, q, FLOOR_DETAIL(p)]),
    wallDeco: (room.wallDeco || []).map(([p, ...rest]) => [BANNER(p), ...rest]),
    props: (room.props || []).map(([p, ...rest]) => [PROP_MAP[p] || p, ...rest]),
  };
  cache.set(room, r);
  return r;
}
