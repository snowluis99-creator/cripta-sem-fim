// Bênçãos exclusivas do co-op (pedido do dono, 30/10): só aparecem com 2 heróis e funcionam com a interação
// entre eles. Mistura de 3 estilos: ficar perto, combos entre os dois e salvar o parceiro.
// Os números ficam em stats (s.cLaco etc.); as regras rodam no anfitrião (combat.js chama as funções daqui).
import * as THREE from 'three';
import { audio } from './audio.js';

export const CB = {
  near: 6,          // "perto" = até 6 de distância
  aura: { every: 50, heal: 5 },          // Aura Curativa: a cada 50 de dano do parceiro, cura 5 (×nível)
  rage: 0.5,                             // Vingança: +50% em tudo com o parceiro caído
  shared: { bonus: 50 },                 // Vida Partilhada: vida máx. somada + 50
  mess: { window: 2, stun: 2 },          // Bagunça: os dois acertam o mesmo inimigo em até 2 s = atordoado 2 s
  rescue: { radius: 2.6 },               // Mão Amiga: beber a poção perto do parceiro caído revive ele
};

const s0 = (s, k, v) => { s[k] = (s[k] || 0) + v; };
// 07/12 (pedido do dono): saíram Laço de Irmãos e Anjo da Guarda; Vingança antiga virou Descontar; novas Vingança,
// Vida Partilhada (era Escudo Partilhado) e Bagunça (era Elo de Raios); Marca sem tempo; Aura por dano; Mão Amiga com poção.
export const COOP_BLESSINGS = [
  { id: 'c_aura', name: 'Aura Curativa', icon: '✚', rarity: 'rare', max: 2,
    desc: (n) => `A cada ${CB.aura.every} de dano que o parceiro causa, você cura ${n * CB.aura.heal} de vida.`,
    apply: (s) => s0(s, 'cAura', CB.aura.heal) },
  { id: 'c_escudo', name: 'Vida Partilhada', icon: '❤', rarity: 'epic', max: 1,
    desc: () => `Sua vida máxima e a do parceiro são somadas e viram uma só, e vocês ganham +${CB.shared.bonus} de vida.`,
    apply: (s) => { s.cShared = 1; } },
  { id: 'c_marca', name: 'Marca do Caçador', icon: '⌖', rarity: 'common', max: 2,
    desc: (n) => `Seus golpes marcam o inimigo até o parceiro acertá-lo. O acerto do parceiro em quem está marcado causa +${n * 25}% de dano.`,
    apply: (s) => s0(s, 'cMarca', 0.25) },
  { id: 'c_vinganca', name: 'Descontar', icon: '⚡', rarity: 'rare', max: 1,
    desc: () => 'Quando o parceiro toma dano, o seu próximo golpe é crítico.',
    apply: (s) => { s.cVinganca = 1; } },
  { id: 'c_furia', name: 'Vingança', icon: '☠', rarity: 'epic', max: 1,
    desc: () => `Se o parceiro cair, você ganha +${CB.rage * 100}% de dano, de velocidade de ataque e de movimento, e recebe ${CB.rage * 100}% menos dano.`,
    apply: (s) => { s.cRage = 1; } },
  { id: 'c_elo', name: 'Bagunça', icon: '✶', rarity: 'epic', max: 1,
    desc: () => `Se você e o parceiro acertarem o mesmo inimigo em até ${CB.mess.window} s, ele fica atordoado por ${CB.mess.stun} s.`,
    apply: (s) => { s.cMess = 1; } },
  { id: 'c_mao', name: 'Mão Amiga', icon: '✋', rarity: 'rare', max: 1,
    desc: () => 'Beber uma poção em cima do parceiro caído revive ele, com a vida que a poção curaria.',
    apply: (s) => { s.cMao = 1; } },
];
for (const b of COOP_BLESSINGS) b.coop = true;

const near = (a, b, r = CB.near) => !!a && !!b && a.state !== 'dead' && b.state !== 'dead'
  && Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) <= r;
const partnerOf = (combat, p) => (combat.players.length > 1 ? combat.players.find((o) => o !== p) : null);

// Multiplicador de dano do herói p no inimigo e (Marca do Caçador, Vingança). Chamado em damageEnemy.
export function coopDamageMul(combat, p, e) {
  if (combat.players.length < 2) return 1;
  let m = coopRage(combat, p) ? 1 + CB.rage : 1;
  if (e.coopMark && e.coopMark.by !== p && combat.players.includes(e.coopMark.by)) { // a marca vale até o parceiro acertar
    m *= 1 + (e.coopMark.by.stats.cMarca || 0);
    e.coopMark = null;
    combat.text.add('Caçado!', e.position, 'crit', 2.8);
  }
  return m;
}
// Vingança: o parceiro está caído (e você não).
export function coopRage(combat, p) {
  if (!p.stats.cRage || !combat || combat.players.length < 2 || p.state === 'dead') return false;
  const o = partnerOf(combat, p);
  return !!o && o.state === 'dead';
}

// Depois do acerto: Marca do Caçador e Bagunça.
export function coopAfterHit(combat, p, e) {
  if (combat.players.length < 2 || !e.alive) return;
  if (p.stats.cMarca && !(e.coopMark && e.coopMark.by === p)) {
    e.coopMark = { by: p };
    combat.text.add('Marcado!', e.position, 'miss', 2.8);
  }
  const o = partnerOf(combat, p);
  if (!o) return;
  const hits = (e.coopHits ||= new Map());
  hits.set(p, combat.coopT || 0);
  const other = hits.get(o);
  if ((p.stats.cMess || o.stats.cMess) && other != null && (combat.coopT || 0) - other <= CB.mess.window && !e.data.boss) {
    hits.clear();
    if (e.daze(CB.mess.stun)) {
      combat.text.add('Bagunça!', e.position, 'crit', 3.2);
      combat.vfx.sparks(new THREE.Vector3(e.position.x, 1.8, e.position.z), 0xffe46a, 10);
      if (combat.log) combat.log({ type: 'coopMess', enemy: e });
    }
  }
}
// Aura Curativa: conta o dano que p causou; quem tem a bênção é o parceiro dele.
export function coopDealt(combat, p, dmg) {
  if (!p || !combat || combat.players.length < 2 || !(dmg > 0)) return;
  const o = partnerOf(combat, p);
  if (!o || !o.stats.cAura || o.state === 'dead') return;
  o.auraDmg = (o.auraDmg || 0) + dmg;
  let heal = 0;
  while (o.auraDmg >= CB.aura.every) { o.auraDmg -= CB.aura.every; heal += o.stats.cAura; }
  if (heal) {
    const got = o.heal(heal);
    if (got) { combat.text.add(`+${got}`, o.position, 'heal', 2.2); combat.vfx.sparks(new THREE.Vector3(o.position.x, 1.5, o.position.z), 0x7dff8a, 4); }
  }
}
export function coopTakeCrit(p) {
  if (!p.coopVengeance) return false;
  p.coopVengeance = false;
  return true;
}

// Dano no herói (Vingança: recebe menos com o parceiro caído). Chamado em hitPlayer antes do dano.
export function coopTakenMul(combat, p) {
  return coopRage(combat, p) ? 1 - CB.rage : 1;
}
// (Anjo da Guarda saiu em 07/12.) Mantida para não mexer em combat.js.
export function coopAngel(combat, p, dmg) { return dmg; }
function setTimeout0(combat, fn) { (combat.coopLater ||= []).push(fn); }

// Mão Amiga: bebendo a poção perto do parceiro caído, a cura vai para ele e ele levanta. Chamado em player.js.
export function coopPotionRevive(p, amount) {
  const combat = curCombat;
  if (!combat || combat.players.length < 2 || !p.stats.cMao) return false;
  const o = partnerOf(combat, p);
  if (!o || o.state !== 'dead' || !o.group.visible || o.e1Dying) return false;
  if (Math.hypot(p.position.x - o.position.x, p.position.z - o.position.z) > CB.rescue.radius) return false;
  o.revive();
  o.hp = Math.max(1, Math.min(o.maxHp, Math.round(amount)));
  combat.vfx.burst(o.position, 0x8ad8ff);
  combat.text.add('De pé!', o.position, 'heal', 3.4);
  audio.play('heal', o.position.x, o.position.z);
  if (combat.log) combat.log({ type: 'coopRescue' });
  return true;
}
let curCombat = null;

// Parceiro tomou dano: quem tem Vingança fica com o próximo golpe crítico.
export function coopOnHurt(combat, p) {
  const o = partnerOf(combat, p);
  if (o && o.state !== 'dead' && o.stats.cVinganca && !o.coopVengeance) {
    o.coopVengeance = true;
    combat.text.add('Vingança!', o.position, 'crit', 3.0);
  }
}

// A cada quadro (anfitrião): Vida Partilhada, reinício por sala.
export function coopUpdate(combat, run, dt) {
  curCombat = combat;
  combat.coopT = (combat.coopT || 0) + dt;
  if (combat.coopLater && combat.coopLater.length) { const l = combat.coopLater; combat.coopLater = []; l.forEach((f) => f()); }
  for (const p of combat.players) p.coopRage = coopRage(combat, p); // Vingança (player.js: ataque e movimento)
  if (combat.players.length < 2) return;
  if (run && run.roomVersion !== combat.coopRoom) combat.coopRoom = run.roomVersion;
  if (combat.pvp) { combat.sharedHp = null; for (const p of combat.players) p.sharedMax = 0; return; } // Duelo J1 × J2: cada um com a sua vida
  sharedLife(combat);
}

// Vida Partilhada: uma vida só para os dois (soma das vidas máximas + 50). As mudanças de vida de cada um
// (dano e cura) entram no total, e os dois ficam com o mesmo valor. Total zerado = os dois caem.
function sharedLife(combat) {
  const [a, b] = combat.players;
  const on = !!(a.stats.cShared || b.stats.cShared);
  if (!on) { if (a.sharedMax || b.sharedMax) { a.sharedMax = b.sharedMax = 0; a.hp = Math.min(a.hp, a.maxHp); b.hp = Math.min(b.hp, b.maxHp); combat.sharedHp = null; } return; }
  const max = Math.max(10, a.rawMaxHp + b.rawMaxHp + CB.shared.bonus);
  if (combat.sharedHp == null) { // começou agora: soma o que os dois têm + o bônus
    combat.sharedHp = Math.min(max, (a.state !== 'dead' ? a.hp : 0) + (b.state !== 'dead' ? b.hp : 0) + CB.shared.bonus);
    a.lastShared = a.hp; b.lastShared = b.hp;
  }
  a.sharedMax = b.sharedMax = max;
  // dano e cura de cada um desde o último quadro entram no total (quem caiu: a vida foi a 0, então o total também vai)
  const hp = Math.max(0, Math.min(max, combat.sharedHp + (a.hp - a.lastShared) + (b.hp - b.lastShared)));
  combat.sharedHp = hp;
  for (const h of [a, b]) {
    if (hp > 0) {
      if (h.state === 'dead' && h.group.visible && !h.e1Dying) h.revive();
      if (h.state !== 'dead') h.hp = hp;
    } else if (h.state !== 'dead') { h.hp = 0; h.die(); }
    h.lastShared = h.state === 'dead' ? 0 : h.hp;
  }
}
