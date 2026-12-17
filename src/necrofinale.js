// Morte do Necromante (17/12, pedido do dono):
//  1) Ele cai e o cajado toma vida própria: flutua em cima do corpo e tenta revivê-lo. Leva 6 s.
//     3 golpes quebram o cajado (cada acerto vale 1, não importa o dano).
//     Se os 6 s acabarem, o Necromante levanta com parte da vida e, quando cair de novo, o cajado tenta outra vez.
//  2) Cajado derrotado: a sala treme, ele cai aos pedaços flutuando e os heróis não conseguem se mexer.
//     O Necromante se vira de bruços, rasteja 2 vezes até o herói, levanta a cabeça e a mão para o herói e conjura uma barreira verde.
//  3) Depois o cajado explode, destrói tudo o que está na sala e deixa uma cratera (necrostaff.js).
// O anfitrião roda tudo. O Jogador 2 recebe os códigos (8 caído, 9 mão levantada, 10 cajado caindo aos pedaços),
// o evento 'nf' (explosão) e o resto (feixe, anel, barreira) pelo espelho (netmirror.js).
import * as THREE from 'three';
import { audio } from './audio.js';
import { setFlash } from './characters.js';
import { initAbilities } from './abilities.js';
import { shatterBoss } from './finale.js';
import { glow, floorRing } from './necro_kit.js';
import { GREEN, CRATER, tickStaff, reachOut, wreckRoom, spotBody } from './necrostaff.js';

export const NFIN = {
  wake: 0.9,         // s até o cajado estar de pé no ar (o tempo de reviver começa depois)
  revive: 6,         // s para reviver o Necromante
  hits: 3,           // golpes para derrotar o cajado
  hitGap: 0.22,      // s entre um golpe e outro (golpes múltiplos no mesmo instante contam 1)
  backHp: 0.3,       // vida com que o Necromante volta
  // Cena (s depois do cajado derrotado). 17/12: mais longa, ele rasteja 2 vezes antes da barreira (pedido do dono).
  turn: 1.1,         // vira de bruços, de frente para o herói
  crawl: [2.3, 3.8], // começo de cada arrastada
  crawlT: 1.15,      // quanto dura cada uma
  crawlMax: 1.5,     // distância máxima de cada uma
  crawlGap: 5.2,     // não chega mais perto do herói do que isso
  reach: 5.3,        // levanta a cabeça e a mão
  barrier: 6.5,      // a barreira verde aparece
  blast: 8,          // o cajado explode
  end: 11,           // s: os heróis voltam a se mexer
  safe: 5.6,         // distância mínima do herói até o meio da cratera
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class NecroFinale {
  constructor(combat) { this.c = combat; this.cur = null; this.built = null; this.onBlast = null; }
  get active() { return !!this.cur; }

  // O Necromante acabou de cair.
  start(e, by) {
    const c = this.c;
    this.cancel(true);
    e.finale = { code: 8 };
    e.vel.set(0, 0, 0);
    const w = e.weapons[0];
    if (w) w.visible = false;
    const lie = 0.65 * (e.group.scale.x || 1); // ele cai de costas: o meio do corpo fica atrás de onde estava
    const mx = e.position.x - Math.sin(e.facing) * lie, mz = e.position.z - Math.cos(e.facing) * lie;
    const staff = c.spawn('necroStaff', mx, mz, { awake: true, passive: true, abilities: false, facing: e.facing });
    this.arm(staff);
    const F = this.cur = { e, staff, by, phase: 'staff', t: 0, mx, mz, objs: [], sec: -1, shakeT: 0, w: 0, domes: [] };
    // Anel de alma enchendo no chão e feixe do cajado até o corpo.
    F.rim = this.put(floorRing(2.5, 2.66, GREEN, 0.75), mx, 0.24, mz);
    F.fill = this.put(floorRing(0.01, 1, GREEN, 0.28), mx, 0.23, mz);
    F.beam = this.put(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.42, 1, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), mx, 1, mz);
    F.orbs = Array.from({ length: 6 }, () => this.put(glow(GREEN, 0.45, 0.9), mx, 1, mz));
    c.hud.showBoss(staff);
    c.hud.banner('O cajado tomou vida própria: destrua-o!', 'small');
    c.vfx.burst(e.position, GREEN);
    c.vfx.smoke(e.position, GREEN, 12);
    c.cam.shake(0.5);
    audio.play('summon', e.position.x, e.position.z);
    if (c.log) c.log({ type: 'staffAlive', enemy: staff });
  }

  put(o, x, y, z) {
    o.position.set(x, y, z);
    this.c.scene.add(o);
    (this.cur ? this.cur.objs : (this.loose ||= [])).push(o);
    return o;
  }

  // O cajado conta GOLPES, não dano: todo jeito de tirar vida passa pelo "hp" e vale 1 (com uma folga entre um e outro).
  arm(s) {
    let left = NFIN.hits, gap = 0;
    const hit = () => {
      if (!s.alive || gap > 0 || (this.cur && this.cur.t < NFIN.wake * 0.5)) return false;
      gap = NFIN.hitGap;
      left--;
      s.flash = 1;
      if (s.staff) s.staff.hit = 1;
      this.c.vfx.sparks(V(s.position.x, 2.6, s.position.z), GREEN, 16);
      this.c.text.add(`Cajado ${NFIN.hits - left}/${NFIN.hits}`, s.position, 'block', 6.4);
      this.c.cam.shake(0.25);
      audio.play('clang', s.position.x, s.position.z);
      return true;
    };
    s.maxHp = NFIN.hits;
    Object.defineProperty(s, 'hp', { configurable: true, get: () => left, set: (v) => { if (v < left) hit(); } });
    s.takeDamage = () => { hit(); if (left <= 0 && s.alive) { s.die(); return true; } return false; };
    // Nada prende, congela, atordoa ou empurra o cajado.
    for (const k of ['daze', 'hitReact', 'offBalance']) s[k] = () => false;
    for (const k of ['freeze', 'repelled', 'blockHit']) s[k] = () => {};
    s.gapTick = (dt) => { gap = Math.max(0, gap - dt); s.burn = 0; s.bleedStacks = 0; s.bleedPending = 0; s.slow = 0; s.vel.set(0, 0, 0); };
  }

  // combat.killed: o cajado levou o 3º golpe.
  staffDown(s) {
    const F = this.cur, c = this.c;
    if (!F || F.staff !== s || F.phase !== 'staff') return;
    F.phase = 'doom';
    F.t = 0;
    s.finale = { code: 10 };
    for (const o of F.objs) o.visible = false;
    c.hud.hideBoss();
    c.projectiles.clear(); c.hazards.clear();
    // Onde fica a cratera: longe das paredes, das portas e da entrada (o cajado desliza até lá enquanto treme).
    const b = this.built || c.hazards.bounds || { halfW: 20, halfD: 16 };
    F.from = { x: s.position.x, z: s.position.z };
    // Sai de cima do corpo (para o lado), para dar para ver o Necromante levantar a mão.
    const near = c.nearestPlayer(F.mx, F.mz).position, vx = near.x - F.mx, vz = near.z - F.mz, vd = Math.hypot(vx, vz) || 1;
    const spot = (k) => ({ x: clamp(F.mx - vz / vd * 3.4 * k, -b.halfW + 6, b.halfW - 6), z: clamp(F.mz + vx / vd * 3.4 * k, -b.halfD + 7, b.halfD - 7) });
    const s1 = spot(1), s2 = spot(-1), gap = (q) => Math.hypot(q.x - F.mx, q.z - F.mz) - 0.02 * Math.hypot(q.x, q.z);
    F.at = gap(s1) >= gap(s2) ? s1 : s2;
    F.heroes = c.alivePlayers.map((p, i) => {
      p.enterCine();
      if (p.vel) p.vel.set(0, 0, 0);
      p.anim.play(p.hero.anims.idle, { fade: 0.2 });
      return { p, from: p.position.clone(), to: this.safeSpot(p, F.at, b, i) };
    });
    c.addHitstop(0.2);
    c.cam.shake(0.9);
    c.vfx.heavyImpact(V(s.position.x, 0, s.position.z), 1.6);
    audio.play('bigShatter', s.position.x, s.position.z);
    audio.play('rexCrack', s.position.x, s.position.z);
    c.hud.banner('O cajado está se partindo!', 'small');
    if (c.log) c.log({ type: 'staffDown' });
  }

  // O tremor joga o herói para longe do meio (nunca para dentro de uma parede ou obstáculo).
  safeSpot(p, at, b, i) {
    const a0 = Math.atan2(p.position.x - at.x, p.position.z - at.z) + i * 0.3, body = this.cur.e.position;
    const d = Math.max(NFIN.safe, Math.min(9, Math.hypot(p.position.x - at.x, p.position.z - at.z)));
    // 1ª volta: também longe do corpo, para ele ter chão para rastejar.
    for (const [room, dd] of [[8, d], [8, d + 2], [8, d + 4], [6.8, d], [6.8, d + 2], [6.8, d + 4], [5.6, d], [5.6, d + 2], [0, d]]) for (const off of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.1]) {
      const x = at.x + Math.sin(a0 + off) * dd, z = at.z + Math.cos(a0 + off) * dd;
      if (Math.hypot(x - body.x, z - body.z) < room) continue;
      if (Math.abs(x) > b.halfW - 1.6 || Math.abs(z) > b.halfD - 1.6 || this.c.world.blocked(x, z, p.hero.radius + 0.1)) continue;
      return V(x, 0, z);
    }
    return V(at.x + Math.sin(a0) * d, 0, at.z + Math.cos(a0) * d);
  }

  update(dt) {
    const F = this.cur;
    if (!F) return;
    F.t += dt;
    if (F.phase === 'staff') this.reviving(F, dt); else this.doom(F, dt);
  }

  reviving(F, dt) {
    const { e, staff } = F, c = this.c;
    staff.position.set(F.mx, 0, F.mz);
    staff.gapTick(dt);
    tickStaff(staff, dt, { debris: c.debris });
    e.deathTimer = 0;
    const t = F.t - NFIN.wake, k = clamp(t / NFIN.revive, 0, 1), now = F.t;
    F.rim.material.opacity = 0.5 + 0.25 * Math.sin(now * 8);
    F.fill.scale.setScalar(Math.max(0.01, 2.5 * k));
    F.beam.material.opacity = t > 0 ? 0.1 + 0.14 * k + 0.03 * Math.sin(now * 20) : 0;
    F.beam.scale.set(1 + k, 2.3, 1 + k); F.beam.position.y = 1.3;
    F.orbs.forEach((o, i) => { // almas girando do cajado para o corpo, cada vez mais rápido
      const q = (now * (0.35 + 0.5 * k) + i / F.orbs.length) % 1, a = now * 2 + i * 1.05, r = 2.3 * (1 - q) + 0.2;
      o.position.set(F.mx + Math.cos(a) * r, 3.1 - 2.6 * q, F.mz + Math.sin(a) * r);
      o.visible = t > 0; o.material.opacity = 0.9 * Math.sin(q * Math.PI);
    });
    if (e.eyes.length) setFlash(e.eyes, 0.4 + 3 * k * (0.6 + 0.4 * Math.sin(now * 14)), 0.2, 1, 0.45);
    if (t > 0 && t < NFIN.revive) {
      const left = Math.ceil(NFIN.revive - t);
      if (left !== F.sec) { F.sec = left; c.text.add(`Revivendo… ${left}`, e.position, 'heal', 7.4); audio.play('spell', e.position.x, e.position.z, { v: 0.5 + 0.6 * k }); }
    }
    if (t >= NFIN.revive) this.riseAgain(F);
  }

  // Ninguém derrotou o cajado a tempo.
  riseAgain(F) {
    const { e, staff } = F, c = this.c;
    this.drop(F);
    this.cur = null;
    const i = c.enemies.indexOf(staff);
    if (i >= 0) c.enemies.splice(i, 1);
    c.scene.remove(staff.group);
    staff.state = 'dead';
    e.finale = null;
    e.deathTimer = 0;
    e.hp = Math.max(1, Math.round(e.maxHp * NFIN.backHp));
    e.burn = 0; e.bleedStacks = 0; e.frozenT = 0; e.slow = 0;
    const w = e.weapons[0];
    if (w) w.visible = true;
    initAbilities(e);
    e.cooldown = 1.2;
    e.setState('spawn');
    e.anim.play('Skeletons_Death_Resurrect', { once: true, restart: true, speed: 1.3, fade: 0.1 });
    c.hud.showBoss(e);
    c.hud.banner('O Necromante voltou!', 'small');
    c.vfx.beam(e.position); c.vfx.burst(e.position, GREEN); c.vfx.smoke(e.position, GREEN, 18);
    c.cam.shake(0.7);
    audio.play('boom', e.position.x, e.position.z);
    audio.play(`laugh:${(Math.random() * 1e9) | 0}`, e.position.x, e.position.z);
    if (c.log) c.log({ type: 'necroBack', enemy: e, hp: e.hp });
  }

  doom(F, dt) {
    const { e, staff } = F, c = this.c, t = F.t;
    e.deathTimer = 0; staff.deathTimer = 0;
    // Tremor crescente (a sala inteira).
    F.shakeT -= dt;
    if (F.shakeT <= 0 && t < NFIN.blast) {
      F.shakeT = 0.09;
      const k = t / NFIN.blast;
      c.cam.shake(0.07 + 0.4 * k * k);
      const b = this.built || c.hazards.bounds;
      if (b && Math.random() < 0.45) c.vfx.dust(V((Math.random() * 2 - 1) * (b.halfW - 1), 0, (Math.random() * 2 - 1) * (b.halfD - 1)), V(0, 0, 0), 2); // poeira caindo do teto
      if (Math.random() < 0.3) audio.play('creak', F.at.x, F.at.z);
    }
    F.rumble = (F.rumble || 0) - dt;
    if (F.rumble <= 0 && t < NFIN.blast - 0.4) { F.rumble = 0.8; audio.play('quake', F.at.x, F.at.z, { v: 0.7 + 0.5 * t / NFIN.blast }); }
    // Cajado: desliza para o meio e cai aos pedaços.
    const sk = Math.min(1, t / 1.8), se = sk * sk * (3 - 2 * sk);
    if (!F.blown) {
      staff.position.set(F.from.x + (F.at.x - F.from.x) * se, 0, F.from.z + (F.at.z - F.from.z) * se);
      tickStaff(staff, dt, { debris: c.debris, dying: true, onPiece: (k, pos) => { c.vfx.sparks(V(pos.x, pos.y, pos.z), GREEN, 10); audio.play('crunch', pos.x, pos.z); } });
    }
    // Heróis: jogados para longe pelo tremor e presos no lugar, olhando para o cajado.
    for (const h of F.heroes) {
      const p = h.p;
      if (p.state !== 'cine' && t < NFIN.end) { if (p.state === 'dead') continue; p.enterCine(); }
      p.camFocus = V((p.position.x + F.at.x + e.position.x) / 3, 0, (p.position.z + F.at.z + e.position.z) / 3 - 0.6); // câmera no meio: herói, Necromante e cajado na tela
      const k = Math.min(1, t / 0.55), q = 1 - (1 - k) ** 3;
      if (!F.blown) p.position.lerpVectors(h.from, h.to, q);
      p.facing = Math.atan2(F.at.x - p.position.x, F.at.z - p.position.z);
      p.group.rotation.y = p.facing;
    }
    if (!F.blown) { this.crawl(F, dt, t); spotBody(this.built, e, dt); }
    // O Necromante levanta a cabeça e a mão.
    if (t >= NFIN.reach && !F.blown) {
      if (!F.reaching) {
        F.reaching = true; e.finale.code = 9;
        F.near = F.heroes.reduce((a, h) => (!a || e.position.distanceTo(h.p.position) < e.position.distanceTo(a.position) ? h.p : a), null);
        audio.play('creak', e.position.x, e.position.z);
      }
      F.w = Math.min(1, (t - NFIN.reach) / 0.7);
      if (F.near) reachOut(e, F.w * F.w * (3 - 2 * F.w), F.near.position.x, F.near.position.z);
      if (e.eyes.length) setFlash(e.eyes, 2 + 2 * F.w, 0.2, 1, 0.45);
      setFlash(e.bodyMats, 0.012 * F.w, 0.25, 1, 0.5); // a magia verde ilumina o corpo dele
      if (!F.palm) F.palm = this.put(glow(GREEN, 0.1, 0.55), 0, 0, 0);
      const hb = e.reachBones && (e.reachBones[3] || e.reachBones[2]);
      if (hb) hb.getWorldPosition(F.palm.position);
      F.palm.scale.setScalar(0.2 + 0.8 * F.w + 0.2 * Math.sin(t * 22));
    }
    // Barreira verde em volta de cada herói.
    if (t >= NFIN.barrier && !F.domes.length) {
      for (const h of F.heroes) F.domes.push(this.dome(h.p, e));
      audio.play('ward', F.heroes[0] ? F.heroes[0].p.position.x : 0, F.heroes[0] ? F.heroes[0].p.position.z : 0);
      c.hud.banner('O Necromante protege você!', 'small');
      if (c.log) c.log({ type: 'necroWard' });
    }
    for (const D of F.domes) {
      D.t += dt;
      const p = D.p, pop = Math.min(1, D.t / 0.28), over = 1 + 0.18 * Math.sin(pop * Math.PI);
      const left = NFIN.end - 0.5 - t, out = left < 0 ? Math.max(0, 1 + left / 0.5) : 1;
      const shock = F.blown ? Math.max(0, 1 - (t - NFIN.blast) / 0.9) : 0;
      D.g.position.set(p.position.x, 0, p.position.z);
      D.g.scale.setScalar(pop * over * (1 - 0.06 * shock * Math.sin(t * 60)));
      D.shell.material.opacity = (0.34 + 0.06 * Math.sin(t * 9) + 0.4 * shock) * out;
      D.wire.material.opacity = (0.3 + 0.5 * shock) * out; D.wire.rotation.y += dt * 0.9;
      D.ring.material.opacity = 0.85 * out;
      if (D.line) { D.line.material.opacity = F.blown ? 0 : 0.5 * (1 - Math.min(1, D.t / 1.1)) + 0.15; }
    }
    if (t >= NFIN.blast && !F.blown) this.blast(F);
    if (F.blown && t < NFIN.blast + 1.1) { F.shake2 = (F.shake2 || 0) - dt; if (F.shake2 <= 0) { F.shake2 = 0.09; c.cam.shake(0.9 * (1 - (t - NFIN.blast) / 1.1)); } }
    if (t >= NFIN.end) this.finish();
  }

  // Ele se vira de bruços e se arrasta 2 vezes na direção do herói (o Jogador 2 recebe a posição e a animação).
  crawl(F, dt, t) {
    const e = F.e, c = this.c;
    if (t < NFIN.turn || !F.heroes.length) return;
    if (!F.crawling) {
      F.crawling = true;
      F.prey = F.heroes.reduce((a, h) => (!a || e.position.distanceTo(h.p.position) < e.position.distanceTo(a.position) ? h.p : a), null);
      F.pull = -1; F.f0 = e.facing;
      e.anim.play('Crawling', { speed: 0.12, fade: 0.9, restart: true });
      audio.play('creak', e.position.x, e.position.z);
    }
    const dx = F.prey.position.x - e.position.x, dz = F.prey.position.z - e.position.z, d = Math.hypot(dx, dz) || 1;
    const turn = Math.min(1, (t - NFIN.turn) / 0.9), want = Math.atan2(dx, dz);
    e.facing = F.f0 + Math.atan2(Math.sin(want - F.f0), Math.cos(want - F.f0)) * turn * turn * (3 - 2 * turn);
    e.group.rotation.y = e.facing;
    for (let i = 0; i < NFIN.crawl.length; i++) {
      const q = (t - NFIN.crawl[i]) / NFIN.crawlT;
      if (q < 0) continue;
      if (F.pull < i) {
        F.pull = i; F.gone = 0;
        F.step = Math.min(NFIN.crawlMax, Math.max(0.3, (d - NFIN.crawlGap) / (NFIN.crawl.length - i)));
        e.anim.play('Crawling', { speed: 1 });
        audio.play('creak', e.position.x, e.position.z);
        if (c.log) c.log({ type: 'necroCrawl', step: F.step });
      }
      if (F.pull !== i) continue;
      if (q >= 1 && e.anim.netSpeed > 0.1) { e.anim.play('Crawling', { speed: 0.05 }); c.vfx.puff(e.position.clone()); }
      const s = Math.min(1, q), go = F.step * s * s * (3 - 2 * s);
      e.position.x += dx / d * (go - F.gone); e.position.z += dz / d * (go - F.gone);
      F.gone = go;
    }
  }

  dome(p, e) {
    const g = new THREE.Group(), add = (geo, op, extra = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, ...extra })); g.add(m); return m; };
    const shell = add(new THREE.SphereGeometry(1.75, 24, 16), 0.2, { color: 0x18c45a });
    const wire = add(new THREE.IcosahedronGeometry(1.78, 1), 0.3, { wireframe: true, color: 0x2ee673 });
    shell.position.y = wire.position.y = 0.95;
    const ring = floorRing(1.55, 1.8, GREEN, 0.85); ring.position.y = 0.26; g.add(ring);
    g.scale.setScalar(0.01);
    this.put(g, p.position.x, 0, p.position.z);
    const hand = V(0, 0, 0);
    if (e.reachBones && e.reachBones[2]) e.reachBones[2].getWorldPosition(hand); else hand.copy(e.position).setY(1.2);
    const a = hand, b = V(p.position.x, 1.2, p.position.z), len = a.distanceTo(b);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, len, 8, 1, true), new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    line.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    this.put(line, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    this.c.vfx.burst(p.position, GREEN);
    this.c.vfx.sparks(hand, GREEN, 14);
    return { p, g, shell, wire, ring, line, t: 0 };
  }

  blast(F) {
    const { e, staff } = F, c = this.c, { x, z } = F.at;
    F.blown = true;
    staff.group.visible = false; staff.shattered = true; staff.finale.code = 2;
    const at = V(x, 0, z);
    c.vfx.groundCrack(at, 2.6);
    for (const s of [1.2, 2.4, 4]) c.vfx.heavyImpact(at, s);
    c.vfx.ring(at, GREEN, 9, 1);
    c.vfx.smoke(V(x, 0.6, z), GREEN, 26); c.vfx.smoke(V(x, 1.5, z), 0x6a5a70, 24);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; c.vfx.puff(V(x + Math.sin(a) * 4, 0, z + Math.cos(a) * 4)); }
    wreckRoom(this.built, c.world, { vfx: c.vfx, debris: c.debris }, x, z);
    if (this.onBlast) this.onBlast(x, z); // recompensas no caminho; co-op: destrói também na tela do Jogador 2
    // O Necromante se desfaz na explosão.
    const dx = e.position.x - x, dz = e.position.z - z, d = Math.hypot(dx, dz) || 1;
    e.finale.code = 2; e.shattered = true;
    shatterBoss(e, c.debris, c.vfx, d > 0.2 ? dx / d : 0, d > 0.2 ? dz / d : 1);
    c.hud.flash('radial-gradient(circle, #f4fff8 0%, #7dffb0 45%, #0a5a30 100%)', 1.1);
    c.cam.shake(1.6);
    c.addHitstop(0.12);
    audio.play('mechExplode', x, z); audio.play('rexExplode', x, z); audio.play('bigShatter', x, z);
    c.hud.banner('O Necromante foi destruído!', 'big');
    if (c.log) c.log({ type: 'necroBlast', x, z });
  }

  finish() {
    const F = this.cur;
    if (!F) return;
    for (const h of F.heroes || []) { h.p.camFocus = null; if (h.p.state === 'cine') h.p.exitCine(); }
    for (const D of F.domes) this.c.vfx.sparks(V(D.p.position.x, 1.2, D.p.position.z), GREEN, 16);
    this.drop(F);
    for (const o of [F.e, F.staff]) { o.shattered = true; o.group.visible = false; o.finale = null; o.deathTimer = 0.9; }
    this.cur = null;
  }

  drop(F) { for (const o of F.objs) this.c.scene.remove(o); F.objs.length = 0; }

  // Sala trocada / partida nova no meio da cena.
  cancel() {
    const F = this.cur;
    if (!F) return;
    for (const h of F.heroes || []) { h.p.camFocus = null; if (h.p.state === 'cine') h.p.exitCine(); }
    this.drop(F);
    for (const o of [F.e, F.staff]) { o.finale = null; o.shattered = true; o.deathTimer = 9; o.group.visible = false; if (o === F.staff && o.alive) o.state = 'dead'; }
    this.cur = null;
  }
}

// Tela do Jogador 2: pose e cajado pelos códigos do anfitrião (replica.js, a cada quadro).
export function netNecro(R, e, dt) {
  if (e.staff && e.code !== 2) tickStaff(e, dt, { debris: R.debris, dying: e.code === 10 });
  if (e.staff && e.code === 10) for (const o of R.enemies.values()) if (o.data.staffFinale) spotBody(R.built, o, dt);
  if (e.code === 9) {
    e.reachW = Math.min(1, (e.reachW || 0) + dt / 0.7);
    let near = null, bd = Infinity;
    for (const h of R.heroes) { if (!h.group.visible) continue; const d = h.position.distanceTo(e.position); if (d < bd) { bd = d; near = h; } }
    if (near) reachOut(e, e.reachW, near.position.x, near.position.z);
  } else e.reachW = 0;
}
