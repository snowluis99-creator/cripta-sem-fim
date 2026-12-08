// Sala de Apostas (07/12, pedido do dono): os personagens que podem aparecer nos retratos do "draft".
// Cada peça tem números próprios para a batalha automática (bet.js); "power" = força (1 a 10):
// quanto mais forte, mais rara (peso = 1 / power^1.3) e mais estrelas no retrato.
// src: { hero, weapon } = herói do jogo com a arma; { enemy } = inimigo do jogo (ENEMIES).
// style: 'melee' (corpo a corpo) ou 'shot' (atira: shot = { kind, speed, color, size, homing }).
// Extras: block (chance de defender metade), cleave (acerta todos nesse raio em volta do alvo), crit (chance de dano x2),
// bleed/burn [dano por s, s], slow [fator, s], chain (pula para mais N), lifesteal (parte do dano vira vida),
// stun (chance de atordoar 0,8 s), splash (raio do estouro do tiro), vanish (s: some e aparece nas costas do atirador),
// spin [s, raio, dano] (giro em volta), summon [s, quantos] (levanta Lacaios), volley (tiros por ataque), wave [s, dano] (foiçada em leque).

const HERO_ANIMS = { idle: 'Idle_A', walk: 'Running_A', hit: 'Hit_A', death: 'Death_A' };
const SKEL_ANIMS = { idle: 'Skeletons_Idle', walk: 'Skeletons_Walking', hit: 'Hit_A', death: 'Skeletons_Death' };

export const BET_ROSTER = [
  // ---------- Cavaleiro ----------
  { id: 'k_espada', name: 'Cavaleiro · Espada', src: { hero: 'knight', weapon: 'espada' }, power: 4, hp: 140, dmg: 11, cd: 0.75, range: 2.1, speed: 3.8,
    style: 'melee', clip: 'Melee_1H_Attack_Slice_Horizontal', hit: 0.3, cspeed: 1.1, block: 0.3 },
  { id: 'k_machado', name: 'Cavaleiro · Machado', src: { hero: 'knight', weapon: 'machado' }, power: 5, hp: 140, dmg: 21, cd: 1.25, range: 2.6, speed: 3.6,
    style: 'melee', clip: 'Melee_2H_Attack_Slice', hit: 0.38, cspeed: 1.0, cleave: 2.4, idle: 'Melee_2H_Idle' },
  { id: 'k_mangual', name: 'Cavaleiro · Mangual', src: { hero: 'knight', weapon: 'mangual' }, power: 5, hp: 140, dmg: 10, cd: 0.9, range: 3.1, speed: 3.6,
    style: 'melee', clip: 'Melee_1H_Attack_Slice_Diagonal', hit: 0.44, cspeed: 1.0, cleave: 3.0, block: 0.2 },
  { id: 'k_lanca', name: 'Cavaleiro · Lança', src: { hero: 'knight', weapon: 'lanca' }, power: 4, hp: 130, dmg: 16, cd: 0.9, range: 3.6, speed: 3.7,
    style: 'melee', clip: 'Melee_2H_Attack_Stab', hit: 0.4, cspeed: 1.1, idle: 'Melee_2H_Idle' },
  { id: 'k_manopla', name: 'Cavaleiro · Manopla', src: { hero: 'knight', weapon: 'manopla' }, power: 4, hp: 150, dmg: 7, cd: 0.45, range: 1.8, speed: 4.0,
    style: 'melee', clip: 'Melee_Unarmed_Attack_Punch_A', hit: 0.4, cspeed: 1.4, stun: 0.15, block: 0.2 },
  // ---------- Maga ----------
  { id: 'm_cajado', name: 'Maga · Cajado', src: { hero: 'mage', weapon: 'cajado' }, power: 4, hp: 70, dmg: 13, cd: 1.0, range: 10, speed: 3.6,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 1.2, shot: { kind: 'orb', speed: 15, color: 0xb070ff, size: 0.35, homing: 3 } },
  { id: 'm_eletrico', name: 'Maga · Elétrico', src: { hero: 'mage', weapon: 'eletrico' }, power: 5, hp: 70, dmg: 10, cd: 1.0, range: 10, speed: 3.6,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 1.2, shot: { kind: 'spark', speed: 26, color: 0x7fd8ff, size: 0.3, homing: 6 }, chain: 2 },
  { id: 'm_trevas', name: 'Maga · Trevas', src: { hero: 'mage', weapon: 'trevas' }, power: 4, hp: 70, dmg: 11, cd: 1.0, range: 9, speed: 3.6,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 1.2, shot: { kind: 'orb', speed: 13, color: 0x9a4dff, size: 0.42, homing: 3 }, lifesteal: 0.5 },
  { id: 'm_gelo', name: 'Maga · Gelo', src: { hero: 'mage', weapon: 'gelo' }, power: 4, hp: 70, dmg: 10, cd: 1.0, range: 9.5, speed: 3.6,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 1.2, shot: { kind: 'ice', speed: 18, color: 0x8fe3ff, size: 0.32, homing: 3 }, slow: [0.5, 2] },
  { id: 'm_fogo', name: 'Maga · Fogo', src: { hero: 'mage', weapon: 'fogo' }, power: 5, hp: 70, dmg: 9, cd: 0.9, range: 8.5, speed: 3.6,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 1.2, shot: { kind: 'fire', speed: 14, color: 0xff6a1a, size: 0.45, homing: 2 }, burn: [4, 3], splash: 1.8 },
  // ---------- Ladino ----------
  { id: 'r_adagas', name: 'Ladino · Adagas', src: { hero: 'rogue', weapon: 'adagas' }, power: 4, hp: 100, dmg: 8, cd: 0.45, range: 1.9, speed: 4.6,
    style: 'melee', clip: 'Melee_Dualwield_Attack_Slice', hit: 0.62, cspeed: 1.9, crit: 0.25 },
  { id: 'r_kunai', name: 'Ladino · Kunais', src: { hero: 'rogue', weapon: 'kunai' }, power: 4, hp: 95, dmg: 9, cd: 0.7, range: 8, speed: 4.4,
    style: 'shot', clip: 'Throw', hit: 0.35, cspeed: 1.6, shot: { kind: 'kunai', speed: 24, color: 0x6fe3ff, size: 0.3, homing: 1 } },
  { id: 'r_garras', name: 'Ladino · Garras', src: { hero: 'rogue', weapon: 'garras' }, power: 4, hp: 100, dmg: 7, cd: 0.4, range: 1.8, speed: 4.7,
    style: 'melee', clip: 'Melee_Dualwield_Attack_Stab', hit: 0.3, cspeed: 1.8, bleed: [3, 3] },
  { id: 'r_rapieira', name: 'Ladino · Rapieira', src: { hero: 'rogue', weapon: 'rapieira' }, power: 4, hp: 100, dmg: 13, cd: 0.7, range: 2.4, speed: 4.5,
    style: 'melee', clip: 'Melee_1H_Attack_Stab', hit: 0.3, cspeed: 1.4, crit: 0.3 },
  { id: 'r_besta', name: 'Ladino · Besta', src: { hero: 'rogue', weapon: 'besta' }, power: 4, hp: 95, dmg: 15, cd: 1.2, range: 11, speed: 4.2,
    style: 'shot', clip: 'Ranged_1H_Shoot', hit: 0.3, cspeed: 1.0, shot: { kind: 'bolt', speed: 30, color: 0xc99a5a, size: 0.3, homing: 0.5 } },
  // ---------- Inimigos ----------
  { id: 'e_minion', name: 'Lacaio', src: { enemy: 'minion' }, power: 1, hp: 40, dmg: 8, cd: 1.2, range: 2.0, speed: 3.6,
    style: 'melee', clip: 'Melee_1H_Attack_Chop', hit: 0.59, cspeed: 1.2 },
  { id: 'e_warrior', name: 'Guerreiro', src: { enemy: 'warrior' }, power: 2, hp: 85, dmg: 13, cd: 1.6, range: 2.2, speed: 3.0,
    style: 'melee', clip: 'Melee_1H_Attack_Chop', hit: 0.59, cspeed: 1.0, block: 0.4 },
  { id: 'e_archer', name: 'Arqueiro', src: { enemy: 'archer' }, power: 1.5, hp: 35, dmg: 8, cd: 1.6, range: 11, speed: 3.4,
    style: 'shot', clip: 'Ranged_2H_Shoot', hit: 0.3, cspeed: 1.0, shot: { kind: 'arrow', speed: 22, color: 0xd8c8a0, size: 0.3, homing: 0.5 } },
  { id: 'e_mage', name: 'Mago', src: { enemy: 'mage' }, power: 1.5, hp: 35, dmg: 9, cd: 1.7, range: 10, speed: 3.2,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 1.0, shot: { kind: 'orb', speed: 9, color: 0x9a50ff, size: 0.35, homing: 2 } },
  { id: 'e_assassin', name: 'Assassino Sombrio', src: { enemy: 'assassin' }, power: 2.5, hp: 55, dmg: 10, cd: 0.9, range: 2.0, speed: 4.6,
    style: 'melee', clip: 'Melee_Dualwield_Attack_Slice', hit: 0.55, cspeed: 1.5, vanish: 6 },
  { id: 'e_smuggler', name: 'O Contrabandista', src: { enemy: 'smuggler' }, power: 5, hp: 220, dmg: 12, cd: 0.7, range: 2.2, speed: 4.4,
    style: 'melee', clip: 'Melee_1H_Attack_Stab', hit: 0.42, cspeed: 1.4, crit: 0.2, anims: HERO_ANIMS },
  { id: 'e_guardian', name: 'Rei Skullbone', src: { enemy: 'guardian' }, power: 8, hp: 600, dmg: 24, cd: 1.6, range: 3.2, speed: 2.8,
    style: 'melee', clip: 'Melee_1H_Attack_Chop', hit: 0.59, cspeed: 0.9, cleave: 3.2, block: 0.3, spin: [7, 4.5, 22], boss: true },
  { id: 'e_necro', name: 'O Necromante', src: { enemy: 'necromancer' }, power: 9, hp: 520, dmg: 14, cd: 1.4, range: 10, speed: 2.8,
    style: 'shot', clip: 'Ranged_Magic_Shoot', hit: 0.35, cspeed: 0.9, shot: { kind: 'orb', speed: 11, color: 0xa040ff, size: 0.5, homing: 2 }, volley: 3,
    summon: [9, 2], boss: true },
  { id: 'e_reaper', name: 'O Ceifador Sombrio', src: { enemy: 'reaper' }, power: 10, hp: 750, dmg: 26, cd: 1.5, range: 4.4, speed: 3.2,
    style: 'melee', clip: 'Melee_2H_Attack_Slice', hit: 0.36, cspeed: 0.9, cleave: 4.2, wave: [8, 20], boss: true },
];
export const BET_HP_MUL = 3; // batalhas mais longas (com a vida do jogo elas acabavam em ~9 s)
for (const [i, d] of BET_ROSTER.entries()) {
  d.idx = i;
  d.hp = Math.round(d.hp * BET_HP_MUL);
  d.weight = 1 / Math.pow(d.power, 1.3);
  d.stars = Math.max(1, Math.min(5, Math.round(d.power / 2)));
  d.kind = d.style === 'shot' ? (d.shot.kind === 'orb' || d.shot.kind === 'spark' || d.shot.kind === 'ice' || d.shot.kind === 'fire' ? 'Magia' : 'À distância') : 'Corpo a corpo';
}
export const BET_BY_ID = Object.fromEntries(BET_ROSTER.map((d) => [d.id, d]));
export const BET_SKEL_ANIMS = SKEL_ANIMS;
export const BET_HERO_ANIMS = HERO_ANIMS;

// 20 retratos sorteados (podem repetir), com chance proporcional à fraqueza (os fortes são raros).
export function rollBetPool(n = 20, rng = Math.random) {
  const total = BET_ROSTER.reduce((s, d) => s + d.weight, 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    let r = rng() * total, pick = BET_ROSTER[0];
    for (const d of BET_ROSTER) { r -= d.weight; if (r <= 0) { pick = d; break; } }
    out.push(pick.idx);
  }
  return out;
}

// Ordem das escolhas: quem ganhou o jokenpô (0) escolhe 1; depois os dois alternam escolhendo 2 (começando pelo outro);
// o último que sobrar fica para quem começou. Devolve a lista de quem escolhe cada peça (0 = vencedor, 1 = perdedor).
export function betPickOrder(n = 20) {
  const out = [0];
  let who = 1, left = n - 1;
  while (left > 0) {
    const k = Math.min(2, left);
    for (let i = 0; i < k; i++) out.push(who);
    left -= k;
    who = 1 - who;
  }
  return out;
}
