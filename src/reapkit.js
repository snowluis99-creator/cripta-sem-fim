// O Ceifador (lendária das Duas Adagas, 29/11/2026): combat.reap = ReapKit. Números em l1bless.js (L1.reap).
// As adagas se fundem numa foice gigante de sombra e o Ladino vira a Morte (visual em reaplook.js). Cada golpe corta um arco
// enorme; todo inimigo que morre solta uma alma que gira em volta dele; com 13 almas o sino badala, a sala escurece e chega a
// Hora da Colheita: todos os inimigos da sala morrem e chefes perdem 40% da vida máxima.
// Decisões do dono: dura o resto da partida; as outras bênçãos das Adagas somam; rolamento = névoa (atravessa e corta).
// Ganchos: player.js (rebuildHero/setHero/setWeapon → applyReap; startDodge → reapStartDodge; reapReset nos 3 resets),
// combat.js (tick, clear, killed → onKill, playerStrike → onSwing), r2kit.js (adagas escondidas), main.js (Backspace).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { isDag } from './roguekit.js';
import { SOUL, SOUL2, dress, undress, lookTick, smoke, makeSoul, ReapUi } from './reaplook.js';

const R = L1.reap, I = R.intro, H = R.harvest;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - (1 - k) ** 3;
let C = null;

export const reapOn = (p) => !!(W(p).reapForm && isDag(p));
const reapLive = (p) => reapOn(p) && p.reap && p.reap.phase === 'play';

// Golpes da foice: os clipes de arma de duas mãos (corte, giro, golpe de cima), dano ×1,5, arco enorme.
const SWAP = {
  Melee_Dualwield_Attack_Stab: { clip: 'Melee_2H_Attack_Slice', speed: 1.3, hit: 0.38, end: 0.74, window: 0.42 },
  Melee_Dualwield_Attack_Slice: { clip: 'Melee_2H_Attack_Spinning', speed: 1.45, hit: 0.5, end: 1.0, window: 0.82, arc: 360 },
  Melee_Dualwield_Attack_Chop: { clip: 'Melee_2H_Attack_Chop', speed: 1.25, hit: 0.5, end: 0.82 },
};
export function applyReap(p) {
  if (!reapLive(p)) return;
  const h = p.hero;
  if (h.reaped) return;
  h.reaped = true;
  h.attackRange = R.range; h.attackArc = R.arc;
  h.anims = { ...h.anims, idle: 'Melee_2H_Idle' };
  h.combo = h.combo.map((s) => {
    if (s.throw || s.cast) return s;
    const sw = SWAP[s.clip];
    return { ...s, ...(sw || {}), damage: Math.round(s.damage * R.dmg), reapSwing: true };
  });
}
export function reapStartDodge(p) {
  if (!reapLive(p) || !C) return false;
  return C.mist(p);
}
export function reapReset(p) {
  if (!p) return;
  if (p.reap && p.reap.phase === 'intro' && p.state === 'cine') p.exitCine();
  if (C) {
    if (C.ui.owner === p) { C.ui.letterbox(false); C.ui.owner = null; }
    if (p.reap) { for (const s of p.reap.souls || []) C.dropSoul(s); if (p.reap.harvest && C.mine(p)) C.ui.dark(false); }
    if (C.mine(p)) C.ui.souls(null);
  }
  undress(p);
  p.reap = null;
}

const MIST_STEP = { damage: R.mist.dmg, heavy: false, reapMist: true };

export class ReapKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new ReapUi();
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.yeti && !e.skullKing && !e.ally); }

  // ---------- Almas ----------
  // combat.killed: todo inimigo que morre solta uma alma (vai para o Ceifador mais perto).
  onKill(e) {
    if (!e || e.reapNoSoul || e.yeti || e.skullKing || e.ally) return;
    let best = null, bd = 1e9;
    for (const p of this.c.players) {
      if (!reapLive(p) || p.state === 'dead') continue;
      const d = Math.hypot(p.position.x - e.position.x, p.position.z - e.position.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    const g = makeSoul();
    const from = v3(e.position.x, 1.2 * ((e.data && e.data.scale) || 1), e.position.z);
    g.position.copy(from);
    this.c.vfx.scene.add(g);
    best.reap.souls.push({ g, st: 'fly', t: 0, from, ph: Math.random() * 6 });
    audio.play('soul', e.position.x, e.position.z);
    this.log({ type: 'reapSoul', n: best.reap.souls.length });
  }
  dropSoul(s) { if (s.g && s.g.parent) s.g.parent.remove(s.g); }
  soulsTick(p, dt) {
    const m = p.reap, L = m.souls, orbitN = Math.max(1, L.length);
    const sc = 1 + (R.scale - 1), px = p.position.x, pz = p.position.z;
    m.spin = (m.spin || 0) + dt * 1.7;
    L.forEach((s, i) => {
      s.t += dt;
      const a = m.spin + (i / orbitN) * Math.PI * 2, r = 1.55 * sc + 0.15 * Math.sin(s.t * 3 + s.ph);
      const ox = px + Math.sin(a) * r, oz = pz + Math.cos(a) * r, oy = 1.5 * sc + 0.35 * Math.sin(s.t * 2.3 + s.ph);
      if (s.st === 'fly') { // sai do corpo, sobe e vai até o Ceifador
        const k = clamp01(s.t / 0.7), e = ease(k);
        s.g.position.set(s.from.x + (ox - s.from.x) * e, s.from.y + (oy - s.from.y) * e + Math.sin(k * Math.PI) * 1.6, s.from.z + (oz - s.from.z) * e);
        if (k >= 1) s.st = 'orbit';
      } else if (s.st === 'orbit') s.g.position.set(ox, oy, oz);
      else if (s.st === 'seek') { // Colheita: cada alma voa até um inimigo
        const k = clamp01(s.t / (H.strike - 0.1)), e = k * k, tg = s.target;
        const tx = tg ? tg.position.x : ox, tz = tg ? tg.position.z : oz;
        s.g.position.set(s.sx + (tx - s.sx) * e, s.sy + (1.3 - s.sy) * e + Math.sin(k * Math.PI) * 2.2, s.sz + (tz - s.sz) * e);
      }
      const u = s.g.userData, pulse = 0.85 + 0.15 * Math.sin(s.t * 9 + s.ph);
      u.halo.scale.setScalar(1.25 * pulse); u.core.material.opacity = pulse;
      if (Math.random() < dt * 3) this.fx.embers(s.g.position.clone(), 1, 0.2, SOUL, 2);
    });
  }

  // ---------- Hora da Colheita ----------
  harvestStart(p) {
    const m = p.reap, c = this.c;
    m.harvest = { t: 0, done: false };
    const foes = this.foes();
    const used = m.souls.slice(0, R.souls);
    used.forEach((s, i) => { s.st = 'seek'; s.t = 0; s.sx = s.g.position.x; s.sy = s.g.position.y; s.sz = s.g.position.z; s.target = foes.length ? foes[i % foes.length] : null; });
    for (const e of foes) if (e.daze) e.daze(e.data.boss ? 0.6 : H.daze);
    audio.play('deathBell', p.position.x, p.position.z, { v: 1.2 });
    c.cam.shake(0.5);
    if (this.mine(p)) { this.ui.dark(true); this.ui.title('Hora da Colheita', 'O SINO BADALOU'); }
    c.text.add('Hora da Colheita!', p.position, 'big', 3.8);
    this.log({ type: 'reapHarvest', foes: foes.length });
  }
  harvestTick(p, dt) {
    const m = p.reap, hv = m.harvest, c = this.c;
    hv.t += dt;
    if (!hv.done && hv.t >= H.strike) {
      hv.done = true;
      const px = p.position.x, pz = p.position.z;
      const b = c.world && c.world.bounds, RR = b ? Math.hypot(b.x, b.z) + 4 : 30;
      this.fx.shock(px, pz, RR * 2, SOUL, 0.8);
      this.fx.flare(v3(px, 2.2, pz), 12, SOUL2, 0.4);
      if (this.mine(p)) this.ui.flash();
      c.cam.shake(1.0);
      audio.play('boom', px, pz, { v: 0.6 }); audio.play('swingHeavy', px, pz);
      let killed = 0, bosses = 0;
      for (const e of this.foes()) {
        if (!e.alive) continue;
        const dx = e.position.x - px, dz = e.position.z - pz, d = Math.hypot(dx, dz) || 1;
        const at = v3(e.position.x, 1.2, e.position.z);
        this.fx.pillar(e.position.x, e.position.z, 7, 0.9, SOUL, 0.5);
        this.fx.flare(at, 2.4, SOUL2, 0.3);
        this.slashMark(e.position.x, e.position.z, Math.random() * Math.PI);
        if (e.data.boss) {
          const dmg = Math.max(1, Math.round(e.maxHp * H.boss));
          if (e.immune) continue;
          e.lastHitBy = p;
          const died = e.takeDamage(dmg, dx / d, dz / d, 0, true, true);
          c.text.add(String(dmg), e.position, 'crit', 3.4);
          bosses++;
          if (died && !e.alive) c.killed(e, dx / d, dz / d, p);
        } else {
          e.reapNoSoul = true; e.noGrave = true; e.lastHitBy = p;
          e.hp = 0; e.die(); c.killed(e, dx / d, dz / d, p);
          killed++;
        }
      }
      // As almas usadas estouram.
      const used = m.souls.filter((s) => s.st === 'seek');
      for (const s of used) { this.fx.embers(s.g.position.clone(), 8, 0.6, SOUL, 5); this.dropSoul(s); }
      m.souls = m.souls.filter((s) => s.st !== 'seek');
      c.text.add('Colheita!', p.position, 'big', 3.6);
      this.log({ type: 'reapReaped', killed, bosses });
    }
    if (hv.t >= H.strike + H.hold) {
      if (this.mine(p)) this.ui.dark(false);
      m.harvest = null;
      this.log({ type: 'reapHarvestEnd' });
    }
  }
  // Risco de corte no chão (meia-lua verde que some).
  slashMark(x, z, a) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 24, 1, 0, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: SOUL, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(x, 0.2, z); m.rotation.y = a;
    this.c.vfx.add(m, 0.5, (o, k) => { o.scale.setScalar(1 + k * 1.2); o.material.opacity = 0.9 * (1 - k); });
  }

  // ---------- Golpe da foice (combat.playerStrike) ----------
  onSwing(p, step, range, arc) {
    if (!reapLive(p) || !step.reapSwing) return;
    const c = this.c, half = Math.min(Math.PI, arc);
    c.vfx.sector(p.position, p.facing, range, half, SOUL);
    if (half < Math.PI) c.vfx.sector(p.position, p.facing, range * 0.92, half * 0.9, 0x2a6a5c);
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = p.facing + (i / (n - 1) - 0.5) * 2 * half * 0.95, d = range * (0.75 + Math.random() * 0.2);
      smoke(c.vfx, p.position.x + Math.sin(a) * d, p.position.z + Math.cos(a) * d, 0.4 + Math.random() * 0.6, 1.1, 0.6);
    }
    audio.play('mechSwing', p.position.x, p.position.z, { v: 0.45 });
  }

  // ---------- Névoa (rolamento) ----------
  mist(p) {
    const wd = this.c.world, M = R.mist, c = this.c;
    if (p.ctl) p.ctl.moveDir(p.dodgeDir);
    if (p.dodgeDir.lengthSq() === 0) p.dodgeDir.set(Math.sin(p.facing), 0, Math.cos(p.facing)); else p.dodgeDir.normalize();
    const dx = p.dodgeDir.x, dz = p.dodgeDir.z, x0 = p.position.x, z0 = p.position.z, r = p.hero.radius * 0.8;
    let x = x0, z = z0;
    for (let s = 0.25; s <= M.dist + 1e-6; s += 0.25) {
      const nx = x0 + dx * s, nz = z0 + dz * s;
      if (wd && wd.blocked(nx, nz, r)) break;
      x = nx; z = nz;
    }
    p.position.x = x; p.position.z = z;
    if (wd) wd.resolveCircle(p.position, p.hero.radius);
    const x1 = p.position.x, z1 = p.position.z, len = Math.hypot(x1 - x0, z1 - z0);
    // Corta quem estiver no caminho (atravessa os inimigos).
    let hits = 0;
    for (const e of this.foes()) {
      const ex = e.position.x - x0, ez = e.position.z - z0;
      const k = len > 0.01 ? clamp01((ex * (x1 - x0) + ez * (z1 - z0)) / (len * len)) : 0;
      const qx = x0 + (x1 - x0) * k, qz = z0 + (z1 - z0) * k;
      if (Math.hypot(e.position.x - qx, e.position.z - qz) > M.r + e.data.radius) continue;
      const nx = -dz, nz = dx, side = (e.position.x - qx) * nx + (e.position.z - qz) * nz >= 0 ? 1 : -1;
      const res = c.damageEnemy(p, e, MIST_STEP, nx * side, nz * side);
      if (res) { hits++; this.slashMark(e.position.x, e.position.z, p.facing + Math.PI / 2); }
    }
    // Fumaça negra no caminho todo.
    const n = Math.max(3, Math.round(len / 0.45));
    for (let i = 0; i <= n; i++) {
      const k = i / n, px = x0 + (x1 - x0) * k, pz = z0 + (z1 - z0) * k;
      for (let j = 0; j < 2; j++) smoke(c.vfx, px + (Math.random() - 0.5) * 1.1, pz + (Math.random() - 0.5) * 1.1, 0.4 + Math.random() * 1.4, 1.4 + Math.random() * 0.8, 0.8);
      if (i % 2 === 0) this.fx.embers(v3(px, 1.2, pz), 1, 0.3, SOUL, 2);
    }
    for (const [qx, qz] of [[x0, z0], [x1, z1]]) this.fx.shock(qx, qz, 3.2, 0x1a1424, 0.35);
    p.facing = Math.atan2(dx, dz); p.group.rotation.y = p.facing;
    p.iframes = Math.max(p.iframes || 0, M.iframes); p.reapMistT = M.iframes + 0.05;
    p.combo = 0; p.queued = false; p.clearRoll(); p.setGlow(0);
    if (p.state !== 'idle' && p.state !== 'run') p.setState('idle');
    p.anim.play(p.hero.anims.idle, { fade: 0.08 });
    p.dodgeCooldown = p.hero.dodge.cooldown;
    audio.play('mist', p.position.x, p.position.z);
    if (hits) audio.play('hit', p.position.x, p.position.z);
    if (p.onDodge) { p.onDodge(p, 'start'); p.onDodge(p, 'end'); }
    this.log({ type: 'reapMist', d: len, hits });
    return true;
  }

  // ---------- Cena de entrada ----------
  canIntro(p) {
    return !p.reap && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    p.reap = { phase: 'intro', t: 0, step: 0, souls: [] };
    p.enterCine();
    p.anim.play('Ranged_Magic_Summon', { once: true, fade: 0.15, restart: true, speed: 0.5 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); }
    audio.play('mist', p.position.x, p.position.z); audio.play('spell', p.position.x, p.position.z, { v: 0.6 });
    this.log({ type: 'reapBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, px = p.position.x, pz = p.position.z;
    const T1 = I.merge, T2 = T1 + I.rise, T3 = T2 + I.after;
    // 1) Fumaça negra gira em volta do Ladino e as adagas brilham.
    if (m.t < T1 + 0.2) {
      const k = m.t / T1;
      for (let i = 0; i < 3; i++) {
        const a = m.t * 7 + i * 2.1, r = 2.4 - 1.4 * Math.min(1, k);
        if (Math.random() < dt * 26) smoke(c.vfx, px + Math.sin(a) * r, pz + Math.cos(a) * r, 0.2 + ((m.t * 2 + i) % 2.5), 1.2 + k);
      }
      if (Math.random() < dt * 12) this.fx.embers(v3(px, 1.2, pz), 2, 0.8, SOUL, 4);
    }
    // 2) As adagas se fundem: clarão verde e a foice aparece.
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      const hand = v3(px + Math.sin(p.facing) * 0.5, 1.4, pz + Math.cos(p.facing) * 0.5);
      this.fx.flare(hand, 5, SOUL2, 0.4);
      this.fx.embers(hand, 24, 1.1, SOUL, 6);
      dress(p);
      audio.play('deathBell', px, pz, { v: 0.8 });
      if (this.mine(p)) this.ui.flash();
      this.log({ type: 'reapMerge' });
    }
    if (m.step >= 1) lookTick(p, dt, ease(clamp01((m.t - T1) / I.rise)), c.vfx);
    // 3) Pronto: onda de sombra empurra e deixa tontos (sem dano), título.
    if (m.step === 1 && m.t >= T2) {
      m.step = 2;
      this.fx.shock(px, pz, I.r * 2, SOUL, 0.8);
      this.fx.shock(px, pz, I.r * 1.2, 0x1a1424, 0.5, 0.15);
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; smoke(c.vfx, px + Math.sin(a) * 2.5, pz + Math.cos(a) * 2.5, 0.4, 2.2, 1.1); }
      c.cam.shake(0.7);
      audio.play('boom', px, pz, { v: 0.7 }); audio.play('swingHeavy', px, pz);
      for (const o of this.foes()) {
        const dx = o.position.x - px, dz = o.position.z - pz, d = Math.hypot(dx, dz) || 1;
        if (d > I.r) continue;
        if (!o.data.boss && o.vel) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
        if (o.daze) o.daze(o.data.boss ? 0.5 : I.daze);
      }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('O Ceifador', 'A COLHEITA SOMBRIA · LENDÁRIA'); }
      this.log({ type: 'reapRise' });
    }
    if (m.t >= T3) {
      m.phase = 'play';
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.owner = null; }
      p.rebuildHero(); // foice: arco enorme, golpes de duas mãos
      p.anim.play(p.hero.anims.idle, { fade: 0.2 });
      this.log({ type: 'reapReady' });
    }
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    for (const p of c.players) {
      if (!reapOn(p)) { if (p.reap || p.reapLook) reapReset(p); continue; }
      if (!p.reap) {
        if (this.canIntro(p)) { p.reapWait = (p.reapWait || 0) + dt; if (p.reapWait >= I.wait) { p.reapWait = 0; this.startIntro(p); } } else p.reapWait = 0;
        continue;
      }
      if (p.reap.phase === 'intro') { this.introTick(p, p.reap, dt); continue; }
      if (p.reapLook && p.reapLook.model !== p.model) { const o = p.reapLook; for (const x of [o.aura, o.light]) if (x && x.parent) x.parent.remove(x); p.reapLook = null; } // modelo novo
      if (p.reapLook && p.weapon && p.reapLook.scythe && p.reapLook.scythe.parent !== p.weapon.parent) { undress(p); } // arma refeita: foice de novo
      if (!p.reapLook) dress(p);
      if (p.reapMistT > 0) p.reapMistT -= dt;
      lookTick(p, dt, 1, c.vfx);
      if (!p.hero.reaped) p.rebuildHero();
      this.soulsTick(p, dt);
      if (p.reap.harvest) this.harvestTick(p, dt);
      else if (p.reap.souls.filter((s) => s.st === 'orbit').length >= R.souls && p.state !== 'dead' && this.foes().length) this.harvestStart(p);
      if (this.mine(p)) this.ui.souls(Math.min(R.souls, p.reap.souls.length), R.souls);
    }
  }
  clear() {
    // Sala nova: as almas continuam girando (são do Ceifador); só a escuridão some se estiver no meio.
    for (const p of this.c.players) if (p.reap && p.reap.harvest) { p.reap.harvest = null; if (this.mine(p)) this.ui.dark(false); for (const s of p.reap.souls) if (s.st === 'seek') s.st = 'orbit'; }
  }
}
