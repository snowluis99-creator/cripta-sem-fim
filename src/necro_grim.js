// Biblioteca do Necromante (Grimório Flutuante) e Cemitério das Mãos (Mãos da Cova) — andar 2, 14/12.
import * as THREE from 'three';
import { audio } from './audio.js';
import { glow, floorRing, rand, trapHit } from './necro_kit.js';

// ---------- Grimório Flutuante ----------
// Um livro aberto flutua no meio da sala e se vira para o herói. A cada poucos segundos lança:
//  - Maldição: um círculo roxo aparece embaixo de cada herói; quem ainda estiver dentro quando ele fecha fica
//    lento por 3 s (e leva um pouco de dano). Rolar para fora (ou rolar na hora) escapa.
//  - Páginas: um leque de orbes roxos.
// Três golpes (qualquer arma, magia ou flecha) fecham o livro: ele cai no chão por 7 s e depois desperta de novo.
export const GRIM = { hp: 3, closed: 7, every: [4.2, 5.6], first: 3, curseR: 2.3, curseWarn: 1.1, curseT: 3, curseDmg: 6,
  orbs: 6, orbSpread: 1.2, orbSpeed: 9, orbDmg: 11, y: 2.3, color: 0xb050ff };

const leather = new THREE.MeshStandardMaterial({ color: 0x3a1656, roughness: 0.7 });
const paper = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 });
const gold = new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.4, metalness: 0.6 });

function makeBook() {
  const g = new THREE.Group();
  const half = (side) => {
    const h = new THREE.Group();
    const cover = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 1.55), leather);
    cover.position.x = side * 0.58;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 1.42), paper);
    pages.position.set(side * 0.55, 0.11, 0);
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.18), gold);
    corner.position.set(side * 1.08, 0.01, 0.7);
    h.add(cover, pages, corner);
    return h;
  };
  const L = half(-1), R = half(1);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.55), leather);
  g.add(L, R, spine);
  const rune = glow(GRIM.color, 1.6, 0.9);
  rune.position.y = 0.45;
  g.add(rune);
  return { g, L, R, rune };
}

export class Grimoire {
  constructor(ctx) {
    this.ctx = ctx;
    const [x, z] = ctx.room.book;
    Object.assign(this, { x, z });
    const b = makeBook();
    this.book = b;
    b.g.position.set(x, GRIM.y, z);
    ctx.group.add(b.g);
    this.shadow = floorRing(0.01, 1.2, 0x5a10aa, 0.35);
    this.shadow.position.set(x, 0.04, z);
    ctx.group.add(this.shadow);
    this.state = 'open'; // open | closed | dead
    this.hp = GRIM.hp;
    this.next = GRIM.first;
    this.turn = 0;
    this.t = 0;
    this.curses = [];
    this.marks = new Map(); // herói amaldiçoado -> brilho roxo em volta
    ctx.combat.props.list.push(this.hb = { name: 'necro:book', obj: { visible: true }, x, z, r: 1.1, colIdx: -1, rect: null, broken: false, riders: [], onHit: () => this.hit() });
    ctx.hittables.push(this.hb);
  }

  hit() {
    const C = this.ctx, at = this.book.g.position.clone();
    C.vfx.sparks(at, this.state === 'open' ? GRIM.color : 0xaaaaaa, this.state === 'open' ? 12 : 4);
    if (this.state !== 'open' || this.hitCd > 0) return;
    this.hitCd = 0.15;
    this.hp--;
    this.jolt = 1;
    audio.play('clang', this.x, this.z);
    if (this.hp > 0) { C.text.add(`Grimório ${GRIM.hp - this.hp}/${GRIM.hp}`, new THREE.Vector3(this.x, 0, this.z), 'block', 3.4); return; }
    this.close(GRIM.closed);
    C.text.add('Grimório fechado!', new THREE.Vector3(this.x, 0, this.z), 'crit', 3.4);
  }

  close(t) {
    this.state = t ? 'closed' : 'dead';
    this.t = t || 0;
    for (const c of this.curses) this.ctx.group.remove(c.m);
    this.curses = [];
    audio.play('boom', this.x, this.z);
    this.ctx.vfx.smoke(new THREE.Vector3(this.x, 0.5, this.z), GRIM.color, 10);
  }

  cast() {
    const C = this.ctx;
    this.turn++;
    this.jolt = 1;
    if (this.turn % 2 === 1) {
      // Maldição: um círculo embaixo de cada herói.
      for (const p of C.players) {
        const m = floorRing(0.01, GRIM.curseR, GRIM.color, 0.05);
        m.position.set(p.position.x, 0.05, p.position.z);
        const edge = floorRing(GRIM.curseR - 0.12, GRIM.curseR, 0xe0a0ff, 0.8);
        edge.rotation.x = 0; edge.position.y = 0.01;
        m.add(edge);
        C.group.add(m);
        this.curses.push({ m, x: p.position.x, z: p.position.z, t: 0 });
      }
      audio.play('spell', this.x, this.z);
      C.text.add('Maldição!', new THREE.Vector3(this.x, 0, this.z), 'crit', 3.6);
    } else {
      // Páginas: leque de orbes no herói mais perto.
      const p = C.combat.nearestPlayer(this.x, this.z).position;
      const a0 = Math.atan2(p.x - this.x, p.z - this.z), dmg = Math.round(GRIM.orbDmg * ((C.waves.opts && C.waves.opts.dmgScale) || 1));
      for (let i = 0; i < GRIM.orbs; i++) {
        const a = a0 + (i / (GRIM.orbs - 1) - 0.5) * GRIM.orbSpread;
        C.combat.projectiles.fire(this.x + Math.sin(a) * 1.2, this.z + Math.cos(a) * 1.2, a, { speed: GRIM.orbSpeed, damage: dmg, kind: 'orb', color: GRIM.color, scale: 1.2, height: 1.5 });
      }
    }
  }

  update(dt) {
    const C = this.ctx, b = this.book, t = performance.now() / 1000;
    this.hitCd = (this.hitCd || 0) - dt;
    this.jolt = Math.max(0, (this.jolt || 0) - dt * 3);
    // Maldição: o círculo se fecha; quem estiver dentro fica lento.
    for (let i = this.curses.length - 1; i >= 0; i--) {
      const c = this.curses[i];
      c.t += dt;
      const k = Math.min(1, c.t / GRIM.curseWarn);
      c.m.material.opacity = 0.08 + 0.4 * k;
      c.m.scale.setScalar(1 - 0.08 * k);
      if (c.t < GRIM.curseWarn) continue;
      for (const p of C.players) {
        if (p.state === 'dodge' || Math.hypot(p.position.x - c.x, p.position.z - c.z) > GRIM.curseR + p.hero.radius * 0.5) continue;
        p.curseT = GRIM.curseT;
        trapHit(C, p, GRIM.curseDmg, 1);
        C.text.add('Amaldiçoado!', p.position, 'crit', 3);
      }
      C.vfx.smoke(new THREE.Vector3(c.x, 0.2, c.z), GRIM.color, 8);
      C.group.remove(c.m);
      this.curses.splice(i, 1);
    }
    // Heróis amaldiçoados: brilho roxo em volta e a lentidão acaba sozinha.
    for (const p of C.combat.players) {
      if (p.curseT > 0) p.curseT -= dt;
      let m = this.marks.get(p);
      if (p.curseT > 0 && p.state !== 'dead') {
        if (!m) { m = glow(GRIM.color, 2.6, 0.55); C.group.add(m); this.marks.set(p, m); }
        m.visible = true;
        m.position.set(p.position.x, 1.1, p.position.z);
      } else if (m) m.visible = false;
    }
    // Livro: flutua e se vira; fechado = caído no chão.
    if (this.state === 'open') {
      b.g.position.y = GRIM.y + Math.sin(t * 1.8) * 0.25 + this.jolt * 0.3;
      const p = C.combat.nearestPlayer(this.x, this.z).position;
      const want = Math.atan2(p.x - this.x, p.z - this.z);
      b.g.rotation.y += Math.atan2(Math.sin(want - b.g.rotation.y), Math.cos(want - b.g.rotation.y)) * Math.min(1, dt * 3);
      const flap = 0.28 + Math.sin(t * 5) * 0.06 + this.jolt * 0.3;
      b.L.rotation.z = -flap; b.R.rotation.z = flap; // V aberto
      b.rune.visible = true;
      b.rune.material.opacity = 0.6 + 0.3 * Math.sin(t * 6);
      this.shadow.material.opacity = 0.35;
      if (!C.live && C.waves.state === 'idle') { this.close(0); return; }
      if (C.fighting && (this.next -= dt) <= 0) { this.next = rand(...GRIM.every); this.cast(); }
    } else {
      b.g.position.y += (0.35 - b.g.position.y) * Math.min(1, dt * 8);
      b.L.rotation.z += (-3.05 - b.L.rotation.z) * Math.min(1, dt * 6); // fecha: a capa da esquerda deita por cima da outra
      b.R.rotation.z += (0 - b.R.rotation.z) * Math.min(1, dt * 6);
      b.rune.visible = false;
      this.shadow.material.opacity = 0;
      if (this.state === 'closed' && (this.t -= dt) <= 0) {
        this.state = 'open';
        this.hp = GRIM.hp;
        this.next = 1.5;
        C.text.add('O grimório desperta!', new THREE.Vector3(this.x, 0, this.z), 'crit', 3.4);
        audio.play('summon', this.x, this.z);
      }
    }
  }

  dispose() { for (const p of this.ctx.combat.players) p.curseT = 0; }
}

// ---------- Mãos da Cova ----------
// De tempos em tempos o chão brilha embaixo de cada herói e de 1–2 inimigos (um pouco ao lado: ficar parado é
// perigoso). 1,1 s depois saem mãos de esqueleto: quem estiver ali fica preso (herói 1,1 s + dano; inimigo
// atordoado e com dano). Rolar escapa. Dá para atrair os inimigos para as mãos.
export const HANDS = { every: [3.0, 4.4], first: 2.2, warn: 1.1, up: 1.3, r: 1.35, rootT: 1.1, heroDmg: 8, foeDmg: 14, foeStun: 1.6, max: 6, color: 0xb050ff };

const bone = new THREE.MeshStandardMaterial({ color: 0xe6dcc6, roughness: 0.8 });
const fingerGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.95, 6);
const tipGeo = new THREE.CylinderGeometry(0.04, 0.1, 0.6, 6);
function makeHand() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.random() * 0.3, r = 0.7 + Math.random() * 0.2;
    const f = new THREE.Group();
    const s1 = new THREE.Mesh(fingerGeo, bone);
    s1.position.y = 0.47;
    const s2 = new THREE.Mesh(tipGeo, bone);
    s2.position.set(0, 0.95 + 0.24, -0.12);
    s2.rotation.x = 0.55;
    f.add(s1, s2);
    f.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    f.rotation.y = a + Math.PI;
    f.rotation.x = -0.25;
    f.scale.setScalar(1.15 + Math.random() * 0.4);
    g.add(f);
  }
  return g;
}

export class Hands {
  constructor(ctx) {
    this.ctx = ctx;
    this.next = HANDS.first;
    this.list = [];
  }

  spawnAt(x, z) {
    const C = this.ctx, b = C.built;
    x = THREE.MathUtils.clamp(x, -b.halfW + 1.6, b.halfW - 1.6);
    z = THREE.MathUtils.clamp(z, -b.halfD + 1.6, b.halfD - 1.6);
    const ring = floorRing(0.01, HANDS.r, HANDS.color, 0.05);
    ring.position.set(x, 0.05, z);
    const hand = makeHand();
    hand.position.set(x, -2, z);
    hand.visible = false;
    C.group.add(ring, hand);
    this.list.push({ x, z, ring, hand, t: 0, done: false });
  }

  erupt(h) {
    const C = this.ctx, at = new THREE.Vector3(h.x, 0, h.z);
    h.hand.visible = true;
    C.vfx.dust(at, new THREE.Vector3(0, 0, 0), 8);
    C.vfx.groundCrack(at, 0.6);
    audio.play('rise', h.x, h.z);
    for (const p of C.players) {
      if (p.state === 'dodge' || p.state === 'rooted' || Math.hypot(p.position.x - h.x, p.position.z - h.z) > HANDS.r + p.hero.radius * 0.4) continue;
      trapHit(C, p, HANDS.heroDmg, 0);
      if (p.state !== 'dead') { p.root(HANDS.rootT, 'grab'); C.text.add('Preso!', p.position, 'crit', 3); }
    }
    for (const e of C.combat.enemies) {
      if (!e.alive || e.undead || e.data.boss || e.state === 'spawn' || Math.hypot(e.position.x - h.x, e.position.z - h.z) > HANDS.r + e.data.radius * 0.5) continue;
      const died = e.takeDamage(HANDS.foeDmg, 0, 0, 0, false, true);
      C.text.add(String(HANDS.foeDmg), e.position, 'dmg');
      if (died) C.combat.killed(e, 0, 1);
      else { e.daze(HANDS.foeStun); C.text.add('Preso!', e.position, 'block', 2.6); }
    }
  }

  update(dt) {
    const C = this.ctx;
    if (C.fighting && (this.next -= dt) <= 0) {
      this.next = rand(...HANDS.every);
      const spots = [];
      for (const p of C.players) { const a = Math.random() * Math.PI * 2, r = Math.random() * 0.9; spots.push([p.position.x + Math.sin(a) * r, p.position.z + Math.cos(a) * r]); }
      const foes = C.combat.enemies.filter((e) => e.alive && !e.undead && !e.data.boss && e.state !== 'spawn');
      for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n && foes.length; i++) { const e = foes.splice(Math.floor(Math.random() * foes.length), 1)[0]; spots.push([e.position.x, e.position.z]); }
      for (const [x, z] of spots) if (this.list.length < HANDS.max) this.spawnAt(x, z);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const h = this.list[i];
      h.t += dt;
      if (h.t < HANDS.warn) {
        const k = h.t / HANDS.warn;
        h.ring.material.opacity = 0.08 + 0.5 * k + 0.1 * Math.sin(h.t * 30);
        continue;
      }
      if (!h.done) { h.done = true; this.erupt(h); }
      const u = h.t - HANDS.warn;
      h.hand.position.y = u < 0.15 ? -2 + (u / 0.15) * 2 : u > HANDS.up ? -((u - HANDS.up) / 0.35) * 2 : 0;
      h.hand.rotation.y += dt * 0.6;
      h.ring.material.opacity = Math.max(0, 0.6 - u * 0.5);
      if (u > HANDS.up + 0.35) { C.group.remove(h.ring, h.hand); this.list.splice(i, 1); }
    }
  }
}
