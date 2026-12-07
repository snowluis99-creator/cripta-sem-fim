// Sala do Duelo (X1, 06/12, pedido do dono): o herói enfrenta um RIVAL sorteado entre Cavaleiro, Maga e Ladino,
// com o mesmo número de bênçãos que o herói tem. Cada bênção do rival vira força (vida, dano, ritmo) e,
// a cada 2 bênçãos, um golpe novo do kit dele (lista RIVAL_KITS, na ordem). Com 6+ bênçãos ele ganha o
// "Segundo Fôlego" na metade da vida.
// - Esquiva: quando o herói ataca perto (ou a Maga lança de longe), ele pode rolar de lado (Dodge_Left/Right),
//   sem levar dano, e já contra-ataca.
// - Combo: golpes em sequência (data.combo, enemies.js).
// Vencer: recompensa depois do duelo + o rival ajuda na próxima luta de chefe (run.js). Perder: o herói não morre
// (fica com 25% da vida), sem recompensa, e o jogo segue.
import * as THREE from 'three';
import { instance } from './assets.js';
import { getGlowTexture } from './dungeon/builder.js';
import { audio } from './audio.js';

export const RIVAL_CLASSES = ['knight', 'mage', 'rogue'];
export const RIVAL_TYPE = { knight: 'rivalKnight', mage: 'rivalMage', rogue: 'rivalRogue' };
export const RIVAL_NAME = { knight: 'O Cavaleiro Rival', mage: 'A Maga Rival', rogue: 'O Ladino Rival' };
export const RIVAL_SHORT = { knight: 'Cavaleiro Rival', mage: 'Maga Rival', rogue: 'Ladino Rival' };

// Números gerais (fácil de balancear).
export const DUEL = {
  hpPer: 0.07,        // +7% de vida por bênção
  dmgPer: 0.035,      // +3,5% de dano por bênção
  cdPer: 0.02,        // -2% no tempo entre golpes por bênção (mínimo 55%)
  cdMin: 0.55,
  kitEvery: 2,        // 1 golpe novo a cada 2 bênçãos
  phaseAt: 6,         // a partir de 6 bênçãos: Segundo Fôlego com metade da vida
  dodge: { chance: 0.32, per: 0.025, max: 0.7, cd: [1.6, 2.6], time: 0.34, dist: 4.6 },
  loseHp: 0.25,       // perdeu o duelo: fica com 25% da vida
  allyHp: 1.0,        // ajudante na luta do chefe: vida cheia do duelo
};

const CRIMSON = 0xc0283a;
const SPARK = 0xffd36a;

// Roupa do rival: a mesma textura do herói, puxada para o vermelho-sangue (rosto normal).
const tintCache = new Map();
export function crimsonCloth(tex) {
  if (!tex || !tex.image) return null;
  if (tintCache.has(tex)) return tintCache.get(tex);
  const img = tex.image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], gg = a[i + 1], b = a[i + 2];
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    const skin = r > gg && gg > b && r - b > 40 && r - b < 130 && mx > 120; // tons de pele: ficam
    if (skin) continue;
    const l = 0.3 * r + 0.55 * gg + 0.15 * b, sat = mx - mn;
    if (sat < 22 && l > 150) { a[i] = Math.min(255, l * 1.0); a[i + 1] = l * 0.82; a[i + 2] = l * 0.62; continue; } // metal claro: dourado velho
    a[i] = Math.min(255, l * 1.25 + 18); a[i + 1] = l * 0.32; a[i + 2] = l * 0.36;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = tex.colorSpace; t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.magFilter = tex.magFilter; t.minFilter = tex.minFilter;
  tintCache.set(tex, t);
  return t;
}

const HERO_ANIMS = { spawn: 'Spawn_Air', idle: 'Idle_B', walk: 'Running_A', hit: 'Hit_A', death: 'Death_A', block: 'Melee_Block_Hit', taunt: 'Melee_Block_Attack' };

// ---------- Dados base (sem bênçãos). As habilidades do kit entram com as bênçãos (RIVAL_KITS). ----------
export const RIVAL_ENEMIES = {
  rivalKnight: {
    name: 'O Cavaleiro Rival', short: 'O Cavaleiro Rival',
    model: 'heroes/Knight.glb',
    rival: 'knight', human: true, crimson: true,
    weapons: {
      right: { model: 'weapons/heroes/sword_1handed.gltf', rot: [0, 0, 0] },
      left: { model: 'weapons/heroes/shield_badge_color.gltf', rot: [0, 0, 0], pos: [0, 0, 0.18] },
    },
    hp: 380, radius: 0.6, speed: 5.4, walkAnimSpeed: 1.0, turnSpeed: 10,
    attackRange: 2.4, damage: 9,
    attack: { clip: 'Melee_1H_Attack_Slice_Horizontal', speed: 1.15, hit: 0.24, aim: 0.14, end: 0.62, reach: 2.7, arc: 120, lunge: 0.7 },
    combo: [
      { clip: 'Melee_1H_Attack_Slice_Horizontal', speed: 1.15, hit: 0.24, aim: 0.14, end: 0.62, reach: 2.7, arc: 120, lunge: 0.7 },
      { clip: 'Melee_1H_Attack_Stab', speed: 1.3, hit: 0.28, aim: 0.18, end: 0.55, reach: 2.9, arc: 90, lunge: 1.1 },
      { clip: 'Melee_1H_Attack_Chop', speed: 1.1, hit: 0.59, aim: 0.4, end: 0.85, reach: 2.9, arc: 120, lunge: 0.7, mul: 1.6 },
    ],
    cooldown: [0.7, 1.3], contact: 4,
    shield: { arc: 120 },
    knockback: 0.45, stagger: 0.45, staggerOnlyHeavy: true,
    boss: true, noGrave: true,
    shieldRecoil: { push: 12, stun: 0.6, wait: 0.8 },
    anims: HERO_ANIMS,
  },
  rivalMage: {
    name: 'A Maga Rival', short: 'A Maga Rival',
    model: 'heroes/Mage.glb',
    rival: 'mage', human: true, crimson: true,
    weapons: { right: { model: 'weapons/heroes/staff.gltf', rot: [0, 0, 0] } },
    hp: 280, radius: 0.6, speed: 5.0, walkAnimSpeed: 1.0, turnSpeed: 10,
    attackRange: 2.2, damage: 10,
    attack: { clip: 'Melee_1H_Attack_Chop', speed: 1.3, hit: 0.55, aim: 0.3, end: 0.85, reach: 2.5, arc: 120, lunge: 0.6 },
    cooldown: [1.0, 1.6], contact: 4,
    // Orbes vermelhos que seguem um pouco; foge se o herói chega perto (e some com o teleporte).
    ranged: { max: 14, keep: 8.5, flee: 3.6, back: 2.6, aim: 0.42, aimClip: 'Ranged_Magic_Spellcasting', shootClip: 'Ranged_Magic_Shoot', recover: 0.35,
      speed: 13, damage: 9, kind: 'orb', homing: 0.55, count: 1, spread: 0.3, scale: 1.1, color: 0xff3a5a },
    teleport: { near: 3.6, cooldown: [4.5, 6], first: [2, 3] },
    knockback: 0.9, stagger: 0.35, staggerOnlyHeavy: false,
    boss: true, noGrave: true,
    anims: HERO_ANIMS,
  },
  rivalRogue: {
    name: 'O Ladino Rival', short: 'O Ladino Rival',
    model: 'heroes/Rogue.glb',
    rival: 'rogue', human: true, crimson: true,
    weapons: {
      right: { model: 'weapons/heroes/dagger.gltf', rot: [0, 0, 0], scale: 1.1 },
      left: { model: 'weapons/heroes/dagger.gltf', rot: [0, 0, 0], scale: 1.1 },
      alt: { model: 'weapons/heroes/crossbow_1handed.gltf', rot: [0, 0, 0] },
    },
    hp: 320, radius: 0.55, speed: 6.2, walkAnimSpeed: 1.1, turnSpeed: 12,
    attackRange: 2.1, damage: 7,
    attack: { clip: 'Melee_Dualwield_Attack_Stab', speed: 1.7, hit: 0.25, aim: 0.14, end: 0.5, reach: 2.4, arc: 110, lunge: 0.6 },
    combo: [
      { clip: 'Melee_Dualwield_Attack_Stab', speed: 1.7, hit: 0.25, aim: 0.14, end: 0.5, reach: 2.4, arc: 110, lunge: 0.6 },
      { clip: 'Melee_Dualwield_Attack_Slice', speed: 1.9, hit: 0.64, aim: 0.3, end: 0.82, reach: 2.4, arc: 130, lunge: 0.5 },
      { clip: 'Melee_Dualwield_Attack_Chop', speed: 1.5, hit: 0.45, aim: 0.25, end: 0.72, reach: 2.6, arc: 130, lunge: 0.8, mul: 1.7 },
    ],
    cooldown: [0.5, 1.0], contact: 3,
    dagger: { near: 4.6 }, // perto: adagas; longe: besta de mão
    ranged: { max: 15, keep: 8, flee: 0, back: 2.4, aim: 0.38, aimClip: 'Ranged_1H_Aiming', shootClip: 'Ranged_1H_Shoot', recover: 0.3, speed: 26, damage: 8,
      roll: { dist: 4.5, time: 0.42, behind: 2.4, reach: 7, hop: 7, hopTime: 0.5, hopHeight: 1.6, reload: 0.55, clip: 'Ranged_1H_Reload', again: 3.0 } },
    knockback: 0.9, stagger: 0.35, staggerOnlyHeavy: false,
    boss: true, noGrave: true,
    anims: HERO_ANIMS,
  },
};

// Golpes novos que o rival ganha com as bênçãos (um a cada DUEL.kitEvery), na ordem.
export const RIVAL_KITS = {
  knight: [
    { charge: { range: [4, 14], cooldown: [5, 7], first: [2, 3], wind: 0.5, speed: 24, distance: 14, damage: 15, push: 12, recover: 0.6 } },
    { leap: { range: [4, 11], cooldown: [6, 8], first: [3, 4], time: 0.55, height: 2.4, behind: 2.0, wind: 0.3,
      attack: { clip: 'Melee_1H_Attack_Chop', speed: 1.6, hit: 0.5, aim: 0.05, end: 0.85, reach: 3.0, arc: 160, lunge: 0.4, damage: 16, glow: false } } },
    { spin: { range: 3.4, radius: 3.8, cooldown: [6, 8], first: [3, 4], wind: 0.45, speed: 1.25, hit: 0.35, damage: 16, push: 10 } },
    { shield: { arc: 160 }, comboFast: 1.15 },
    { charge: { range: [3, 18], cooldown: [3.5, 5], first: [1.5, 2.5], wind: 0.38, speed: 30, distance: 18, damage: 18, push: 14, recover: 0.45 } },
    { volley: { range: 9, cooldown: [5, 7], first: [3, 4], aim: 0.4, aimClip: 'Ranged_Magic_Spellcasting', shootClip: 'Ranged_Magic_Shoot',
      recover: 0.4, count: 3, spread: 0.4, speed: 20, damage: 12, scale: 1.4, turn: 5, kind: 'wave', color: 0xff5a6a } },
  ],
  mage: [
    { nova: { range: 3.4, radius: 4.4, wind: 0.5, damage: 15, push: 12, cooldown: [5, 7], first: [1, 2] } },
    { rangedCount: 3 },
    { ring: { cooldown: [7, 9], first: [4, 5], time: 1.1, count: 12, speed: 9, damage: 11, waves: 1 } },
    { teleport: { near: 4.4, cooldown: [3, 4.2], first: [1.5, 2] }, rangedHoming: 0.9 },
    { rain: { cooldown: [7, 9], first: [3, 4], time: 1.6, count: 10, spread: 6, radius: 1.4, damage: 15, fall: 0.85, every: 0.09 } },
    { rangedCount: 5, ring: { cooldown: [5.5, 7], first: [3, 4], time: 1.2, count: 16, speed: 10, damage: 12, waves: 2 } },
  ],
  rogue: [
    { vanish: { range: [3, 16], cooldown: [5, 7], first: [2, 3], fade: 0.3, time: [1.1, 1.6], alpha: 0.06, speed: 9, behind: 1.7, wind: 0.3,
      attack: { clip: 'Melee_Dualwield_Attack_Chop', speed: 1.6, hit: 0.45, aim: 0.05, end: 0.8, reach: 2.6, arc: 150, lunge: 0.5, damage: 15, glow: false } } },
    { leap: { range: [3, 9], cooldown: [6, 8], first: [3, 4], time: 0.45, height: 2.0, behind: 1.8, wind: 0.25,
      attack: { clip: 'Melee_Dualwield_Attack_Slice', speed: 2.0, hit: 0.6, aim: 0.05, end: 0.82, reach: 2.6, arc: 170, lunge: 0.4, damage: 13, glow: false } } },
    { rangedCount: 3 },
    { vanish: { range: [3, 18], cooldown: [3.5, 5], first: [1.5, 2], fade: 0.25, time: [0.9, 1.3], alpha: 0.04, speed: 10, behind: 1.6, wind: 0.26,
      attack: { clip: 'Melee_Dualwield_Attack_Chop', speed: 1.8, hit: 0.45, aim: 0.05, end: 0.8, reach: 2.6, arc: 150, lunge: 0.5, damage: 18, glow: false } }, comboFast: 1.15 },
    { volley: { range: 8, cooldown: [5, 7], first: [3, 4], aim: 0.35, aimClip: 'Ranged_1H_Aiming', shootClip: 'Ranged_1H_Shoot',
      recover: 0.35, count: 5, spread: 0.6, speed: 26, damage: 9, scale: 1.0, turn: 6 } },
    { clones: null, dodgeBonus: 0.15 },
  ],
};

const scaleAtk = (a, k) => (a && a.damage ? { ...a, damage: Math.round(a.damage * k) } : a);
const scaleAbil = (o, k) => {
  if (!o || typeof o !== 'object') return o;
  const r = { ...o };
  if (r.damage) r.damage = Math.round(r.damage * k);
  if (r.attack) r.attack = scaleAtk(r.attack, k);
  return r;
};

// Monta os dados do rival com n bênçãos. Devolve também a lista de golpes novos (para o letreiro).
export function rivalData(cls, n) {
  const base = RIVAL_ENEMIES[RIVAL_TYPE[cls]];
  const hpK = 1 + DUEL.hpPer * n, dmgK = 1 + DUEL.dmgPer * n, cdK = Math.max(DUEL.cdMin, 1 - DUEL.cdPer * n);
  const d = { ...base, hp: Math.round(base.hp * hpK), damage: Math.round(base.damage * dmgK), contact: Math.round(base.contact * dmgK),
    cooldown: base.cooldown.map((c) => +(c * cdK).toFixed(2)), rivalN: n, dodgeChance: Math.min(DUEL.dodge.max, DUEL.dodge.chance + DUEL.dodge.per * n) };
  if (base.combo) d.combo = base.combo.map((a) => ({ ...a }));
  if (base.ranged) d.ranged = { ...base.ranged, damage: Math.round(base.ranged.damage * dmgK), recover: +(base.ranged.recover * cdK).toFixed(2) };
  const kit = RIVAL_KITS[cls], got = Math.min(kit.length, Math.floor(n / DUEL.kitEvery));
  for (let i = 0; i < got; i++) {
    const k = kit[i];
    for (const key in k) {
      if (key === 'rangedCount') d.ranged = { ...d.ranged, count: k[key], spread: 0.22 * k[key] };
      else if (key === 'rangedHoming') d.ranged = { ...d.ranged, homing: k[key] };
      else if (key === 'comboFast') d.combo = d.combo && d.combo.map((a) => ({ ...a, speed: a.speed * k[key] }));
      else if (key === 'dodgeBonus') d.dodgeChance = Math.min(0.85, d.dodgeChance + k[key]);
      else if (k[key] == null) continue;
      else d[key] = scaleAbil(k[key], dmgK);
    }
  }
  if (d.combo) d.combo = d.combo.map((a) => ({ ...a, damage: Math.round(d.damage * (a.mul || 1)) }));
  d.attack = d.combo ? d.combo[0] : d.attack;
  // Segundo Fôlego (6+ bênçãos): na metade da vida, ritmo bem mais rápido.
  if (n >= DUEL.phaseAt) {
    const fast = { cooldown: d.cooldown.map((c) => +(c * 0.7).toFixed(2)), speed: d.speed * 1.12, dodgeChance: Math.min(0.85, d.dodgeChance + 0.12) };
    if (d.ranged) fast.ranged = { ...d.ranged, aim: d.ranged.aim * 0.75, recover: d.ranged.recover * 0.75 };
    if (d.combo) fast.combo = d.combo.map((a) => ({ ...a, speed: a.speed * 1.15 }));
    if (d.combo) fast.attack = fast.combo[0];
    d.phases = [{ at: 0.5, banner: 'Segundo Fôlego!', grow: 1.0, time: 1.1, color: CRIMSON, stats: fast }];
  }
  return { data: d, moves: got };
}

// ---------- Esquiva (estado 'rdodge') ----------
const rnd = ([a, b]) => a + Math.random() * (b - a);

// Chamado a cada quadro (enemies.js). Devolve true se o rival está esquivando (o resto do quadro é pulado).
export function rivalTick(e, dt, ctx, dist) {
  if (e.rdCd > 0) e.rdCd -= dt;
  if (e.state === 'rdodge') { runDodge(e, dt, ctx); return true; }
  if (e.state !== 'chase' || !e.abilities || e.passive) return false;
  const p = ctx.player;
  if (!p || p.state !== 'attack' || e.rdCd > 0) return false;
  const reach = p.hero && p.hero.caster ? 11 : 4.4;
  if (dist > reach) return false;
  e.rdCd = 0.35; // não tenta de novo no mesmo golpe
  if (Math.random() > (e.data.dodgeChance || 0)) return false;
  return startDodge(e, ctx);
}

function startDodge(e, ctx) {
  const p = ctx.player, w = ctx.world, D = DUEL.dodge;
  const toP = Math.atan2(p.position.x - e.position.x, p.position.z - e.position.z);
  const sides = Math.random() < 0.5 ? [1, -1] : [-1, 1];
  let to = null, side = 1;
  for (const s of sides) {
    for (const k of [1, 0.7, 0.45]) {
      const a = toP + s * Math.PI / 2 * (0.85 + Math.random() * 0.3), x = e.position.x + Math.sin(a) * D.dist * k, z = e.position.z + Math.cos(a) * D.dist * k;
      if (!w || !w.blocked(x, z, e.data.radius)) { to = { x, z }; side = s; break; }
    }
    if (to) break;
  }
  if (!to) return false;
  e.releaseToken();
  e.rd = { fx: e.position.x, fz: e.position.z, tx: to.x, tz: to.z, face: toP };
  e.vel.set(0, 0, 0);
  e.facing = toP;
  e.setState('rdodge');
  // Dodge_Left/Right: desliza de lado olhando para o herói.
  e.anim.play(side > 0 ? 'Dodge_Left' : 'Dodge_Right', { once: true, restart: true, speed: 1.6, fade: 0.06 });
  const c = ctx.combat;
  if (c) {
    c.text.add('Esquivou!', e.position, 'miss', 2.6);
    c.vfx.dust(e.position, new THREE.Vector3(Math.sin(toP + side * Math.PI / 2), 0, Math.cos(toP + side * Math.PI / 2)), 6);
  }
  audio.play('dodge', e.position.x, e.position.z);
  return true;
}

function runDodge(e, dt, ctx) {
  const D = DUEL.dodge, r = e.rd, k = Math.min(1, e.t / D.time), s = 1 - (1 - k) * (1 - k);
  e.position.x = r.fx + (r.tx - r.fx) * s;
  e.position.z = r.fz + (r.tz - r.fz) * s;
  const p = ctx.player;
  if (p) e.facing = Math.atan2(p.position.x - e.position.x, p.position.z - e.position.z);
  e.group.rotation.y = e.facing;
  if (ctx.world) ctx.world.resolveCircle(e.position, e.data.radius);
  e.anim.update(dt);
  if (k >= 1) {
    e.rdCd = rnd(D.cd);
    e.cooldown = Math.min(e.cooldown, 0.05); // contra-ataque na hora
    e.setState('chase');
    e.anim.play(e.data.anims.idle, { fade: 0.1 });
  }
}

// ---------- Visual ----------
function glowSprite(color, size, op = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
  s.scale.setScalar(size);
  s.userData.noLight = true;
  return s;
}

// Aura vermelha no chão embaixo do rival (some quando ele cai).
export function rivalAura(e, color = CRIMSON) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: getGlowTexture(), color, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.06;
  m.userData.noLight = true;
  e.group.add(m);
  e.rivalAuraFx = m;
}

// Ícone da porta: duas espadas cruzadas com brilho vermelho.
export function duelIcon() {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const sw = instance('weapons/heroes/sword_1handed.gltf');
    sw.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      o.material.emissive = new THREE.Color(s > 0 ? 0x7a1020 : 0x60400a); o.material.emissiveIntensity = 0.5;
    });
    sw.scale.setScalar(1.25);
    sw.rotation.z = s * 0.75;
    sw.position.set(s * 0.32, -0.55, 0);
    g.add(sw);
  }
  g.add(glowSprite(CRIMSON, 2.0, 0.9));
  return g;
}

export const DUEL_MODELS = ['weapons/heroes/sword_1handed.gltf'];
export { CRIMSON, SPARK };
