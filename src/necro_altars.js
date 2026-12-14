// Altar das Almas e Cripta dos Caixões Vivos (andar 2, pedido do dono 14/12).
import * as THREE from 'three';
import { audio } from './audio.js';
import { glow, floorRing, model, solid, hittable, spawnFoe, rand } from './necro_kit.js';

// ---------- Altares de Almas ----------
// Enquanto um altar está aceso, os inimigos a menos de "range" dele ficam com uma bolha roxa e levam só 25% do dano
// (enemies.js: soulShield). Cada altar aguenta "hp" golpes (qualquer arma, magia ou flecha) e apaga quando quebra.
export const ALTAR = { hp: 4, range: 5.5, color: 0xb050ff };

export class Altars {
  constructor(ctx) {
    this.ctx = ctx;
    this.bubbles = new Map();
    this.list = ctx.room.altars.map(([x, z]) => {
      const o = model('props/crypt/shrine.gltf', x, 0, z, 0);
      ctx.group.add(o);
      const fl = glow(ALTAR.color, 1.7);
      fl.position.set(x, 2.7, z);
      ctx.group.add(fl);
      const ring = floorRing(ALTAR.range - 0.35, ALTAR.range, 0x9040ff, 0.16);
      ring.position.set(x, 0.05, z);
      ctx.group.add(ring);
      solid(ctx, x, z, 0.55, 0.55);
      const a = { x, z, o, fl, ring, hp: ALTAR.hp, lit: true, cd: 0, seed: Math.random() * 10 };
      hittable(ctx, x, z, 0.75, () => this.hit(a), 'altar');
      return a;
    });
    this.hintT = 1.6;
  }

  hit(a) {
    const C = this.ctx;
    const at = new THREE.Vector3(a.x, 1.6, a.z);
    if (!a.lit || a.cd > 0) { C.vfx.sparks(at, 0xcccccc, 4); return; }
    a.cd = 0.15;
    a.hp--;
    C.vfx.sparks(at, ALTAR.color, 12);
    audio.play('clang', a.x, a.z);
    a.fl.scale.setScalar(2.6);
    if (a.hp > 0) { C.text.add(`Altar ${ALTAR.hp - a.hp}/${ALTAR.hp}`, new THREE.Vector3(a.x, 0, a.z), 'block', 3.2); return; }
    a.lit = false;
    a.fl.visible = false;
    a.ring.visible = false;
    a.o.rotation.z = 0.22;
    a.o.position.y = -0.35;
    C.vfx.smoke(new THREE.Vector3(a.x, 0, a.z), ALTAR.color, 14);
    C.vfx.heavyImpact(new THREE.Vector3(a.x, 0, a.z), 0.7);
    C.cam.shake(0.25);
    audio.play('boom', a.x, a.z);
    C.text.add('Altar destruído!', new THREE.Vector3(a.x, 0, a.z), 'crit', 3.2);
    if (this.list.every((o) => !o.lit)) C.hud.banner('Os altares caíram!', 'small');
  }

  bubble(e) {
    let b = this.bubbles.get(e);
    if (!b) {
      b = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: ALTAR.color, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }));
      b.position.y = 1.15;
      b.scale.set(1.05, 1.35, 1.05);
      e.group.add(b);
      this.bubbles.set(e, b);
    }
    return b;
  }

  update(dt) {
    const C = this.ctx;
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) C.text.add('Quebre os altares!', new THREE.Vector3(0, 0, 0), 'block', 3);
    const t = performance.now() / 1000;
    for (const a of this.list) {
      a.cd -= dt;
      if (!a.lit) continue;
      a.fl.scale.setScalar(Math.max(1.7, a.fl.scale.x - dt * 4) + 0.12 * Math.sin(t * 9 + a.seed));
    }
    const lit = this.list.filter((a) => a.lit);
    for (const e of C.combat.enemies) {
      if (!e.alive || e.undead || e.data.boss) { if (e.soulShield) { e.soulShield = false; const b = this.bubbles.get(e); if (b) b.visible = false; } continue; }
      const on = lit.some((a) => Math.hypot(a.x - e.position.x, a.z - e.position.z) < ALTAR.range);
      if (on !== !!e.soulShield) { e.soulShield = on; this.bubble(e).visible = on; }
      if (on) this.bubble(e).material.opacity = 0.16 + 0.06 * Math.sin(t * 6 + e.id);
    }
  }

  dispose() {
    for (const [e, b] of this.bubbles) { e.group.remove(b); e.soulShield = false; }
    this.bubbles.clear();
  }
}

// ---------- Caixões que Abrem ----------
// De tempos em tempos um caixão treme (brilho roxo crescendo). Golpear enquanto treme = lacrado (dourado) para
// o resto da sala. Se ninguém bater, a tampa abre e sai um esqueleto. Um caixão aberto fecha de novo depois.
export const COFFIN = { every: [3.5, 5.5], first: 2.5, shake: 2.6, again: 7, maxOut: 3, warrior: 0.3 };

export class Coffins {
  constructor(ctx) {
    this.ctx = ctx;
    this.next = COFFIN.first;
    this.out = [];
    this.list = ctx.room.coffins.map(([x, z, rot]) => {
      const o = model('props/crypt/coffin.gltf', x, 0, z, rot);
      ctx.group.add(o);
      const lid = o.getObjectByName('coffin_lid');
      const side = Math.abs(rot) === 90;
      solid(ctx, x, z, side ? 1.45 : 0.95, side ? 0.95 : 1.45);
      const g = glow(0xb050ff, 2.6, 0);
      g.position.set(x, 1.3, z);
      ctx.group.add(g);
      const seal = floorRing(1.5, 1.85, 0xffd86a, 0.0);
      seal.position.set(x, 0.06, z);
      ctx.group.add(seal);
      // Para onde o esqueleto sai: para o meio da sala.
      const d = Math.hypot(x, z) || 1;
      const c = { x, z, o, lid, lid0: lid ? lid.position.clone() : null, g, seal, state: 'closed', t: 0, out: { x: x - (x / d) * 2.6, z: z - (z / d) * 2.6 } };
      hittable(ctx, x, z, 1.4, () => this.hit(c), 'coffin');
      return c;
    });
  }

  hit(c) {
    const C = this.ctx, at = new THREE.Vector3(c.x, 1, c.z);
    if (c.state !== 'shaking') { C.vfx.sparks(at, 0xbbbbbb, 4); return; }
    c.state = 'sealed';
    c.o.rotation.z = 0;
    if (c.lid) c.lid.position.copy(c.lid0);
    c.g.material.color.setHex(0xffd86a);
    c.g.material.opacity = 0.55;
    c.g.scale.setScalar(1.6);
    c.seal.material.opacity = 0.75;
    C.vfx.sparks(at, 0xffd86a, 16);
    audio.play('clang', c.x, c.z);
    C.text.add('Lacrado!', new THREE.Vector3(c.x, 0, c.z), 'gold', 3);
  }

  open(c) {
    const C = this.ctx;
    c.state = 'open';
    c.t = 0;
    c.o.rotation.z = 0;
    c.g.material.opacity = 0;
    if (c.lid) { c.lid.position.set(c.lid0.x + 0.9, c.lid0.y + 0.15, c.lid0.z); c.lid.rotation.z = -0.35; }
    C.vfx.smoke(new THREE.Vector3(c.x, 0.5, c.z), 0xa040ff, 12);
    if (!C.live) return;
    const e = spawnFoe(C, Math.random() < COFFIN.warrior ? 'warrior' : 'minion', c.out.x, c.out.z);
    this.out.push(e);
    C.text.add('Saiu do caixão!', e.position, 'block', 3);
  }

  update(dt) {
    const C = this.ctx;
    this.out = this.out.filter((e) => e.alive);
    if (C.fighting && (this.next -= dt) <= 0) {
      this.next = rand(...COFFIN.every);
      const free = this.list.filter((c) => c.state === 'closed');
      if (free.length && this.out.length < COFFIN.maxOut) {
        const c = free[Math.floor(Math.random() * free.length)];
        c.state = 'shaking'; c.t = 0;
        audio.play('rise', c.x, c.z);
      }
    }
    for (const c of this.list) {
      if (c.state === 'shaking') {
        c.t += dt;
        const k = c.t / COFFIN.shake;
        c.o.rotation.z = Math.sin(c.t * 38) * 0.035 * (1 + k * 2);
        if (c.lid) c.lid.position.y = c.lid0.y + Math.abs(Math.sin(c.t * 22)) * 0.1 * (0.5 + k);
        c.g.material.opacity = 0.2 + 0.6 * k;
        if (!C.live) { c.state = 'closed'; c.o.rotation.z = 0; c.g.material.opacity = 0; if (c.lid) c.lid.position.copy(c.lid0); }
        else if (c.t >= COFFIN.shake) this.open(c);
      } else if (c.state === 'open' && (c.t += dt) >= COFFIN.again) {
        c.state = 'closed';
        if (c.lid) { c.lid.position.copy(c.lid0); c.lid.rotation.z = 0; }
      }
    }
  }
}
