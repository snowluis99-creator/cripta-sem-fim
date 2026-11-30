// O Titereiro dos Corvos (lendária das Kunais, 30/11/2026): combat.pup = PupKit. Números em l1bless.js (L1.pup).
// As kunais viram corvos de metal e o Ladino vira um titereiro (visual em puplook.js). O ataque manda o bando mergulhar na
// mira; cada corvo que acerta crava um fio e fica pousado em cima do inimigo segurando o fio. Com fios suficientes o inimigo
// vira marionete (morto-vivo do Ladino, com os golpes dele) e segue o Ladino de sala em sala. Chefe: fica lento e, a cada 6
// fios, preso por um instante. Rolamento = revoada. Com 5 marionetes, segurar o ataque = Grande Espetáculo.
// Decisões do dono: dura o resto da partida; marionetes seguem para a próxima sala; chefe perde 40% no Espetáculo; bênçãos
// das Kunais adaptadas aos corvos (Afiada, Corrente Forte, Bolsa Extra, Ricochete de Aço, Ponta Envenenada, Pregar a Sombra,
// Faísca na Pegada, Pegada Heroica, Sanguessuga, Kunai Gelada, Mira Treinada; as outras não aparecem mais: blessings.js).
// Ganchos: player.js (rebuild → applyPup; startDodge → pupStartDodge; pupReset nos 3 resets), combat.js (construção, tick,
// clear, playerStrike → strike, chefe final não derruba marionetes), undead.js (não desmorona, morte, cores), r2kit.js
// (arma escondida), main.js (Backspace), blessings.js (filtro).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { addBleed } from './wbhooks.js';
import { setFlash } from './characters.js';
import { makeCrow, flap, aimCrow, featherFx, dress, undress, lookTick, handPos, PupUi, SILVER, CRIMSON, CROW_SCALE } from './puplook.js';

const P = L1.pup, I = P.intro, S = P.show, F = P.flight;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - (1 - k) ** 3;
const TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3();
let C = null;

const isKunaiHero = (p) => !!(p && p.heroId === 'rogue' && p.weaponId === 'kunai');
export const pupOn = (p) => !!(W(p).pupForm && isKunaiHero(p));
const pupLive = (p) => pupOn(p) && p.pup && p.pup.phase === 'play';
const headY = (e) => 2.15 * ((e.data && e.data.scale) || 1);
const needOf = (e) => P.need[e.type] || P.need.other;

// Ataque do titereiro: o gesto de mão da magia (sem munição).
const CROW_STEP = { clip: 'Ranged_Magic_Shoot', speed: 1.35, hit: 0.26, end: 0.6, window: 0.34, lunge: 0, damage: P.dmg, pupCrow: true };
export function applyPup(p) {
  if (!pupLive(p)) return;
  const h = p.hero;
  if (h.pupped) return;
  h.pupped = true;
  h.ammo = null; // sem kunais: os corvos não acabam
  h.combo = [{ ...CROW_STEP }];
  h.attackCancel = 0.45;
  p.ammo = [];
}
export function pupStartDodge(p) {
  if (!pupLive(p) || !C || (p.pup && p.pup.show)) return false;
  return C.flight(p);
}
export function pupReset(p) {
  if (!p) return;
  if (p.pup && p.pup.phase === 'intro' && p.state === 'cine') p.exitCine();
  if (C) {
    if (p.pup) { C.endShow(p, true); for (const k of p.pup.flock || []) C.free(k.g); for (const r of p.pup.mar || []) if (r.e && C.c.enemies.includes(r.e)) { r.e.pupMar = null; r.e.undeadGone = true; if (r.e.alive) r.e.die(); r.e.group.visible = false; } }
    C.dropOwned(p);
    if (C.ui.owner === p) { C.ui.letterbox(false); C.ui.curtain(null); C.ui.owner = null; }
    if (C.mine(p)) C.ui.count(null);
  }
  undress(p);
  if (p.model) p.model.visible = true;
  p.pup = null; p.pupWait = 0; p.pupHideT = 0;
}

export class PupKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new PupUi();
    this.pool = [];      // corvos guardados para reaproveitar
    this.birds = [];     // corvos voando/pousados: { g, p, mode: 'dive'|'perch'|'back'|'ctrl'|'fx', ... }
    this.t = 0;
    this.lines = null;
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.data.phantom); }
  anyFoe() { return this.c.enemies.some((e) => e.alive && !e.undead && !e.data.phantom); }
  marList(p) { return (p.pup && p.pup.mar || []).filter((r) => r.e && r.e.alive && this.c.enemies.includes(r.e)); }

  // ---------- Corvos (reaproveitados) ----------
  get(x, y, z) {
    const g = this.pool.pop() || makeCrow();
    g.position.set(x, y, z); g.scale.setScalar(CROW_SCALE); g.visible = true;
    if (!g.parent) this.c.vfx.scene.add(g);
    return g;
  }
  free(g) { if (!g) return; if (g.parent) g.parent.remove(g); if (this.pool.length < 60) this.pool.push(g); }
  bird(o) { this.birds.push(o); return o; }
  dropOwned(p) {
    for (let i = this.birds.length - 1; i >= 0; i--) if (this.birds[i].p === p) { this.free(this.birds[i].g); this.birds.splice(i, 1); }
  }
  // Volta para o bando (voa até o Ladino e some no meio dos outros).
  sendBack(b) { b.mode = 'back'; b.t = 0; b.from = b.g.position.clone(); b.target = null; }

  // ---------- Ataque: o bando mergulha (combat.playerStrike) ----------
  strike(p, step) {
    if (!pupLive(p) || !step.pupCrow) return false;
    const w = W(p), n = P.crows + (w.ammo || 0), a = p.facing, cone = P.cone * Math.PI / 180;
    const list = [];
    for (const e of this.foes()) {
      const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z, d = Math.hypot(dx, dz);
      if (d > P.range) continue;
      const da = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - a), Math.cos(Math.atan2(dx, dz) - a)));
      if (da > cone && d > 2.5) continue;
      list.push({ e, s: d + da * 6 });
    }
    list.sort((x, y) => x.s - y.s);
    const fl = p.pup.flock;
    for (let i = 0; i < n; i++) {
      const src = fl.length ? fl[(p.pup.next = ((p.pup.next || 0) + 1) % fl.length)].g.position : v3(p.position.x, 2.6, p.position.z);
      const g = this.get(src.x, src.y, src.z);
      const tg = list.length ? list[i % list.length].e : null;
      const side = (i % 2 ? 1 : -1) * (0.8 + Math.random() * 1.2);
      const far = v3(p.position.x + Math.sin(a + side * 0.12) * 11, 1.2, p.position.z + Math.cos(a + side * 0.12) * 11);
      this.bird({ g, p, mode: 'dive', t: -i * 0.06, from: src.clone(), target: tg, spot: tg ? null : far, side, hits: 1 + (w.kPierce || 0), done: new Set() });
    }
    if (Math.random() < 0.6) audio.play('caw', p.position.x, p.position.z, { v: 0.6 });
    audio.play('flock', p.position.x, p.position.z, { v: 0.7 });
    this.log({ type: 'pupDive', n, targets: Math.min(n, list.length) });
    return true;
  }
  diveTick(b, dt) {
    b.t += dt;
    if (b.t < 0) { b.g.position.copy(b.from); return; }
    const e = b.target;
    if (e && (!e.alive || !e.targetable || e.undead)) { // alvo morreu no caminho: procura outro perto, senão volta
      const nx = this.near(b.g.position.x, b.g.position.z, 6, b.done);
      if (nx) { b.target = nx; b.from = b.g.position.clone(); b.t = 0; } else { this.sendBack(b); return; }
    }
    const tx = b.target ? b.target.position.x : b.spot.x, tz = b.target ? b.target.position.z : b.spot.z, ty = b.target ? 1.25 * ((b.target.data && b.target.data.scale) || 1) : 1.0;
    const dist = Math.hypot(tx - b.from.x, tz - b.from.z) + Math.abs(ty - b.from.y);
    const dur = Math.max(P.minT, dist / P.speed), k = clamp01(b.t / dur);
    // Curva: sobe um pouco e mergulha, abrindo para o lado.
    const mx = (b.from.x + tx) / 2, mz = (b.from.z + tz) / 2;
    const ox = -(tz - b.from.z) / (dist || 1) * b.side, oz = (tx - b.from.x) / (dist || 1) * b.side;
    const cx = mx + ox, cz = mz + oz, cy = Math.max(b.from.y, ty) + 1.6;
    const u = 1 - k, x = u * u * b.from.x + 2 * u * k * cx + k * k * tx, y = u * u * b.from.y + 2 * u * k * cy + k * k * ty, z = u * u * b.from.z + 2 * u * k * cz + k * k * tz;
    TMP.set(x - b.g.position.x, y - b.g.position.y, z - b.g.position.z);
    b.g.position.set(x, y, z);
    aimCrow(b.g, TMP.x, TMP.y, TMP.z);
    flap(b.g, this.t, 1.4, k > 0.6 ? 0.8 : 0);
    if (k >= 1) {
      if (b.target) this.hit(b);
      else { this.c.vfx.sparks(v3(x, 0.6, z), SILVER, 3); this.sendBack(b); }
    }
  }
  near(x, z, r, skip) {
    let best = null, bd = r;
    for (const o of this.foes()) {
      if (skip && skip.has(o)) continue;
      const d = Math.hypot(o.position.x - x, o.position.z - z);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  hit(b) {
    const p = b.p, e = b.target, c = this.c, w = W(p);
    b.done.add(e);
    const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z, d = Math.hypot(dx, dz) || 1;
    const at = v3(e.position.x, 1.3, e.position.z);
    let ok = true;
    if (!b.noDmg) {
      const mira = !!(w.rcMira && e.pupCrowBy === p && this.t - (e.pupCrowAt || -9) <= 1); // Mira Treinada: 2º corvo em menos de 1 s = crítico
      e.pupCrowBy = p; e.pupCrowAt = this.t;
      const step = { damage: P.dmg + (w.kBase || 0) + (w.kPer || 0) * (e.pupFios || 0), heavy: false, eleFx: true, pupCrow: true }; // Kunai Afiada / Corrente Forte; vêm do alto: passam pelo escudo
      const r = c.damageEnemy(p, e, step, dx / d, dz / d, { ranged: true, forceCrit: mira });
      ok = !!r && r !== 'immune';
      if (ok && e.alive) {
        if (w.kBleed) addBleed(c, p, e, 1); // Ponta Envenenada
        if (w.rcGelada && c.rc && c.rc.chill) c.rc.chill(e); // Kunai Gelada: corvo gelado
      }
    }
    c.vfx.sparks(at, SILVER, 5);
    audio.play('peck', e.position.x, e.position.z, { v: 0.7 });
    // Ricochete de Aço: o corvo crava o fio e segue para mais um.
    const nx = --b.hits > 0 ? this.near(e.position.x, e.position.z, 8, b.done) : null;
    if (e.alive && !e.undead && ok) this.plant(p, e, nx ? null : b);
    if (nx) { b.mode = 'dive'; b.target = nx; b.from = b.g.position.clone(); b.t = 0; this.log({ type: 'pupRicochet' }); }
    else if (b.mode === 'dive') this.sendBack(b);
  }
  // Golpe de uma marionete (undead.js): Sanguessuga cura o Ladino.
  onMarHit(u, o) {
    const p = u.pupMar;
    if (!p || !W(p).kLeech || p.state === 'dead') return;
    const h = p.heal(1);
    if (h) this.c.text.add(`+${h}`, p.position, 'heal small', 1.6);
  }

  // ---------- Fios ----------
  plant(p, e, b = null) {
    const c = this.c, w = W(p);
    if (!e.alive || e.undead || e.data.phantom) { if (b) this.sendBack(b); return; }
    e.pupFios = (e.pupFios || 0) + 1; e.pupBy = p;
    audio.play('pluck', e.position.x, e.position.z, { v: 0.6 });
    if (w.kPin && e.daze) e.daze(e.data.boss ? 0.3 : 1); // Pregar a Sombra
    const crows = (e.pupCrows || (e.pupCrows = []));
    if (b && crows.length < 3) { b.mode = 'perch'; b.e = e; b.slot = crows.length; b.t = 0; crows.push(b); } else if (b) this.sendBack(b);
    if (e.data.boss) {
      if (e.pupFios % P.boss.every === 0) {
        if (e.daze) e.daze(P.boss.hold);
        c.text.add('Preso nos fios!', e.position, 'crit', 3.4);
        this.fx.shock(e.position.x, e.position.z, 3, SILVER, 0.4);
        this.log({ type: 'pupBossHold', enemy: e });
      } else c.text.add(`Fio ${e.pupFios % P.boss.every}/${P.boss.every}`, e.position, 'block', 2.6);
      this.log({ type: 'pupFio', enemy: e, n: e.pupFios, boss: true });
      return;
    }
    const need = needOf(e);
    this.log({ type: 'pupFio', enemy: e, n: e.pupFios, need });
    if (e.pupFios >= need) {
      if (this.marList(p).length >= P.max) { if (!e.pupFull) { e.pupFull = true; c.text.add('Mãos cheias!', e.position, 'miss', 2.6); } return; }
      this.convert(p, e);
    } else c.text.add(`Fio ${e.pupFios}/${need}`, e.position, 'block', 2.4);
  }
  release(e) { // tira os corvos pousados num inimigo (morreu, virou marionete)
    for (const b of e.pupCrows || []) if (b.mode === 'perch' && b.e === e) this.sendBack(b);
    e.pupCrows = null;
  }

  // ---------- Marionete ----------
  convert(p, e) {
    const c = this.c, w = W(p);
    const x = e.position.x, z = e.position.z, facing = e.facing, type = e.type;
    const crows = e.pupCrows || [];
    e.noGrave = true; e.pupTurned = true; e.lastHitBy = p; e.reapNoSoul = true;
    if (e.frozenT > 0) { e.frozenT = 0; if (e.iceBlock) e.iceBlock.visible = false; }
    e.die();
    c.killed(e, 0, 1, p); // conta como derrotado (a sala termina normalmente)
    e.group.visible = false;
    const u = this.makeMar(p, type, x, z, facing, null, e.hpScale, e.dmgScale);
    // Um dos corvos vira o "controle" da marionete; os outros voltam para o bando.
    const ctrl = crows.shift();
    for (const b of crows) this.sendBack(b);
    e.pupCrows = null;
    if (ctrl) { ctrl.mode = 'ctrl'; ctrl.e = u; ctrl.t = 0; u.pupCtrl = ctrl; } else this.ctrlFor(p, u);
    u.setState('hurt'); u.stunTime = 0.45;
    u.anim.play('Skeletons_Taunt', { once: true, restart: true, speed: 1.4, fade: 0.05 });
    this.fx.flare(v3(x, 1.6, z), 3.4, SILVER, 0.3); this.fx.shock(x, z, 2.6, CRIMSON, 0.4);
    c.vfx.sparks(v3(x, 1.4, z), SILVER, 14);
    c.text.add('Marionete!', u.position, 'heal', 3.4);
    audio.play('pluck', x, z, { v: 1 }); audio.play('caw', x, z, { v: 0.8 });
    if (w.kHeal && p.state !== 'dead') { const h = p.heal(3); if (h) c.text.add(`+${h}`, p.position, 'heal small'); } // Pegada Heroica
    if (w.kSpark) { // Faísca na Pegada: choque em volta da nova marionete
      for (const o of this.foes()) { const dx = o.position.x - x, dz = o.position.z - z, dd = Math.hypot(dx, dz) || 1; if (dd <= 2.6 + o.data.radius) c.bonusDamage(o, Math.round(6 * (p.stats.damageMul || 1)), dx / dd, dz / dd, 'burn', p); }
      this.fx.shock(x, z, 2.6, 0x9fe8ff, 0.3);
    }
    this.log({ type: 'pupMar', from: type, n: this.marList(p).length });
    return u;
  }
  makeMar(p, type, x, z, facing, hp, hpScale, dmgScale) {
    const s = this.freeSpot(x, z, 0.6);
    const u = this.c.spawn(type, s.x, s.z, { awake: true, undead: p, hpScale, dmgScale, facing });
    u.pupMar = p; u.noGrave = true; u.noUltCharge = true; u.revived = true;
    if (hp) u.hp = Math.min(u.maxHp, hp);
    if (!p.pup.mar) p.pup.mar = [];
    p.pup.mar.push({ e: u, type, hp: u.hp, hpScale, dmgScale });
    u.pupRec = p.pup.mar[p.pup.mar.length - 1];
    return u;
  }
  ctrlFor(p, u) {
    const g = this.get(p.position.x, 2.8, p.position.z);
    u.pupCtrl = this.bird({ g, p, mode: 'ctrl', e: u, t: 0 });
  }
  freeSpot(x, z, r) {
    const w = this.c.world;
    for (const k of [0, 0.9, 1.8, 2.7]) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + k, px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k;
      if (!w || !w.blocked || !w.blocked(px, pz, r)) return { x: px, z: pz };
      if (k === 0) break;
    }
    return { x, z };
  }
  // Marionete destruída (undead.js, undeadDied): os fios arrebentam e o corvo crava o fio em quem estiver perto.
  onMarDeath(u) {
    const p = u.pupMar, c = this.c;
    if (!p) return;
    if (p.pup && p.pup.mar) p.pup.mar = p.pup.mar.filter((r) => r.e !== u);
    const b = u.pupCtrl;
    u.pupCtrl = null;
    c.vfx.sparks(v3(u.position.x, 2, u.position.z), SILVER, 10);
    featherFx(c.vfx, u.position.x, 2.4, u.position.z, 3, 0.8);
    audio.play('snap', u.position.x, u.position.z, { v: 0.8 });
    if (!b) return;
    const o = !u.pupNoJump && this.near(u.position.x, u.position.z, P.jump);
    if (o) { b.mode = 'dive'; b.noDmg = true; b.target = o; b.from = b.g.position.clone(); b.t = 0; b.side = 1; b.hits = 1; b.done = new Set(); c.text.add('O fio pulou!', u.position, 'say', 2.6); this.log({ type: 'pupJump', to: o }); }
    else this.sendBack(b);
  }
  // Cores e trancos da marionete (undead.js, undeadLook).
  look(u) {
    if (!(u.flash > 0)) setFlash(u.bodyMats, 0.15, 0.78, 0.78, 0.95); // porcelana
    setFlash(u.eyes, 3, 1, 0.12, 0.2);
    if (u.model && u.state !== 'lanceFly') {
      const t = this.t + u.id * 0.37;
      u.model.rotation.z = 0.1 * Math.sin(t * 5.5) * (u.state === 'chase' || u.state === 'pupFollow' ? 1 : 0.4);
    }
  }
  follow(p, u, dt, i) {
    const dx = p.position.x - u.position.x, dz = p.position.z - u.position.z, d = Math.hypot(dx, dz);
    if (u.state !== 'chase' && u.state !== 'pupFollow') return;
    const want = 2.4 + 0.6 * (i % 4);
    if (u.state === 'chase' && d > want + 4) { u.setState('pupFollow'); u.anim.play(u.data.anims.walk, { speed: 1.3, fade: 0.2 }); }
    if (u.state !== 'pupFollow') return;
    if (d <= want) { u.setState('chase'); u.anim.play(u.data.anims.idle, { fade: 0.25 }); return; }
    const sp = (u.data.speed || 4) * 1.5 * dt;
    u.position.x += (dx / d) * Math.min(sp, d - want);
    u.position.z += (dz / d) * Math.min(sp, d - want);
    const ang = Math.atan2(dx, dz), da = Math.atan2(Math.sin(ang - u.facing), Math.cos(ang - u.facing));
    u.facing += da * Math.min(1, dt * 6); u.group.rotation.y = u.facing;
  }
  // Sala nova: as marionetes vão junto, com a vida que tinham.
  newRoom(p) {
    const list = (p.pup.mar || []).filter((r) => r.hp > 0);
    p.pup.mar = [];
    for (let i = this.birds.length - 1; i >= 0; i--) { const b = this.birds[i]; if (b.p === p && b.mode !== 'fx') { this.free(b.g); this.birds.splice(i, 1); } }
    list.forEach((r, i) => {
      const a = p.facing + Math.PI + (i - (list.length - 1) / 2) * 0.6, d = 2.6 + 0.5 * (i % 3);
      const u = this.makeMar(p, r.type, p.position.x + Math.sin(a) * d, p.position.z + Math.cos(a) * d, p.facing, r.hp, r.hpScale, r.dmgScale);
      this.ctrlFor(p, u);
      u.setState('hurt'); u.stunTime = 0.5;
      u.anim.play('Skeletons_Taunt', { once: true, restart: true, speed: 1.4, fade: 0 });
      this.c.vfx.sparks(v3(u.position.x, 1.5, u.position.z), SILVER, 8);
    });
    if (list.length) { audio.play('flock', p.position.x, p.position.z); this.log({ type: 'pupCarry', n: list.length }); }
  }

  // ---------- Revoada (rolamento) ----------
  flight(p) {
    const wd = this.c.world, c = this.c;
    if (p.ctl) p.ctl.moveDir(p.dodgeDir);
    if (p.dodgeDir.lengthSq() === 0) p.dodgeDir.set(Math.sin(p.facing), 0, Math.cos(p.facing)); else p.dodgeDir.normalize();
    const dx = p.dodgeDir.x, dz = p.dodgeDir.z, x0 = p.position.x, z0 = p.position.z, r = p.hero.radius * 0.8;
    let x = x0, z = z0;
    for (let s = 0.25; s <= F.dist + 1e-6; s += 0.25) {
      const nx = x0 + dx * s, nz = z0 + dz * s;
      if (wd && wd.blocked(nx, nz, r)) break;
      x = nx; z = nz;
    }
    p.position.x = x; p.position.z = z;
    if (wd) wd.resolveCircle(p.position, p.hero.radius);
    const x1 = p.position.x, z1 = p.position.z, len = Math.hypot(x1 - x0, z1 - z0);
    // Fio em quem estiver no caminho.
    let hits = 0;
    for (const e of this.foes()) {
      const ex = e.position.x - x0, ez = e.position.z - z0;
      const k = len > 0.01 ? clamp01((ex * (x1 - x0) + ez * (z1 - z0)) / (len * len)) : 0;
      if (Math.hypot(e.position.x - (x0 + (x1 - x0) * k), e.position.z - (z0 + (z1 - z0) * k)) > F.r + e.data.radius) continue;
      const g = this.get(x0 + (x1 - x0) * k, 1.6, z0 + (z1 - z0) * k);
      this.plant(p, e, this.bird({ g, p, mode: 'perch', t: 0 }));
      hits++;
    }
    // Bando atravessando o caminho (os corvos voam de onde ele estava até onde ele aparece).
    const n = 12;
    for (let i = 0; i < n; i++) {
      const g = this.get(x0 + (Math.random() - 0.5) * 1.2, 0.8 + Math.random() * 1.6, z0 + (Math.random() - 0.5) * 1.2);
      this.bird({ g, p, mode: 'fx', t: -i * 0.012, from: g.position.clone(), to: v3(x1 + (Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 1.4, z1 + (Math.random() - 0.5) * 1.4), dur: F.hide + 0.1, side: (Math.random() - 0.5) * 3 });
    }
    featherFx(c.vfx, x0, 1.4, z0, 6, 1.2);
    this.fx.shock(x0, z0, 2.6, 0x1a1c24, 0.3);
    p.facing = Math.atan2(dx, dz); p.group.rotation.y = p.facing;
    p.iframes = Math.max(p.iframes || 0, F.iframes); p.pupHideT = F.hide;
    if (p.model) p.model.visible = false;
    p.combo = 0; p.queued = false; p.clearRoll(); p.setGlow(0);
    if (p.state !== 'idle' && p.state !== 'run') p.setState('idle');
    p.anim.play(p.hero.anims.idle, { fade: 0.08 });
    p.dodgeCooldown = p.hero.dodge.cooldown;
    audio.play('flock', x0, z0, { v: 1 }); audio.play('caw', x1, z1, { v: 0.5 });
    if (p.onDodge) { p.onDodge(p, 'start'); p.onDodge(p, 'end'); }
    this.log({ type: 'pupFlight', d: len, hits });
    return true;
  }

  // ---------- Grande Espetáculo ----------
  canShow(p) {
    const m = p.pup;
    return !m.show && p.state !== 'dead' && (p.state === 'idle' || p.state === 'run' || p.state === 'attack') && this.marList(p).length >= S.need && this.foes().length > 0;
  }
  startShow(p) {
    const c = this.c, m = p.pup;
    const foes = this.foes(), mars = this.marList(p).map((r) => r.e);
    m.show = { t: 0, step: 0, foes, mars, hop: new Map(), lift: [] };
    p.enterCine();
    p.anim.play('Ranged_Magic_Spellcasting_Long', { fade: 0.15, restart: true, speed: 1.1 });
    for (const e of foes) if (e.daze) e.daze(S.close + S.dance + S.lift + 0.6);
    for (const u of mars) { this.grab(u); m.show.hop.set(u, { t: Math.random() * 0.3 - 0.3, from: u.position.clone(), to: null, foe: null }); }
    if (this.mine(p)) { this.ui.owner = p; this.ui.curtain('show'); this.ui.title('O Grande Espetáculo', 'QUE COMECE O SHOW'); this.ui.count(null); if (c.cam && c.cam.setMech) c.cam.setMech(S.zoom); } // câmera afasta: o palco inteiro aparece
    audio.play('curtain', p.position.x, p.position.z); audio.play('drumroll', p.position.x, p.position.z);
    c.text.add('O Grande Espetáculo!', p.position, 'big', 3.8);
    this.log({ type: 'pupShow', foes: foes.length, mars: mars.length });
  }
  grab(e) {
    if (!e.alive || e.immune) return false;
    e.releaseToken && e.releaseToken();
    if (e.atk && e.state === 'attack' && e.endAttack) e.endAttack();
    if (e.vel) e.vel.set(0, 0, 0);
    e.setState('lanceFly');
    return true;
  }
  ungrab(e) {
    if (!e.alive || e.state !== 'lanceFly') return;
    e.position.y = 0;
    if (e.model) { e.model.rotation.x = 0; e.model.rotation.z = 0; }
    e.setState('hurt'); e.stunTime = 0.5;
    if (this.c.world) this.c.world.resolveCircle(e.position, e.data.radius);
  }
  showTick(p, dt) {
    const c = this.c, m = p.pup, sh = m.show, px = p.position.x, pz = p.position.z;
    sh.t += dt;
    const T1 = S.close, T2 = T1 + S.dance, T3 = T2 + S.lift, T4 = T3 + S.drop, T5 = T4 + S.after;
    // 1) Dança: as marionetes pulam de inimigo em inimigo batendo em todos.
    if (sh.t >= T1 && sh.t < T2) {
      const foes = sh.foes.filter((e) => e.alive);
      for (const u of sh.mars) {
        if (!u.alive) continue;
        const h = sh.hop.get(u);
        h.t += dt;
        if (!h.to || h.t >= S.hop) {
          if (h.to && h.foe && h.foe.alive) { // pousou: golpe
            const dx = h.foe.position.x - u.position.x, dz = h.foe.position.z - u.position.z, d = Math.hypot(dx, dz) || 1;
            c.bonusDamage(h.foe, Math.round(S.hopDmg * (p.stats.damageMul || 1)), dx / d, dz / d, 'dmg', p, true);
            c.vfx.sparks(v3(h.foe.position.x, 1.2, h.foe.position.z), SILVER, 6);
            audio.play('hit', h.foe.position.x, h.foe.position.z, { v: 0.6 });
          }
          const foe = foes.length ? foes[Math.floor(Math.random() * foes.length)] : null;
          h.from = u.position.clone(); h.t = 0; h.foe = foe;
          const a = Math.random() * Math.PI * 2, rr = foe ? foe.data.radius + 0.9 : 0;
          h.to = foe ? v3(foe.position.x + Math.sin(a) * rr, 0, foe.position.z + Math.cos(a) * rr) : v3(px + Math.sin(a) * 3, 0, pz + Math.cos(a) * 3);
          const clip = (u.data.attack && u.data.attack.clip) || 'Melee_1H_Attack_Chop';
          u.anim.play(clip, { once: true, restart: true, speed: 1.6, fade: 0.05 });
        }
        const k = clamp01(h.t / S.hop);
        u.position.set(h.from.x + (h.to.x - h.from.x) * k, Math.sin(k * Math.PI) * 1.8, h.from.z + (h.to.z - h.from.z) * k);
        if (h.foe) { u.facing = Math.atan2(h.foe.position.x - u.position.x, h.foe.position.z - u.position.z); u.group.rotation.y = u.facing; }
        if (u.model) u.model.rotation.z = Math.sin(sh.t * 9 + u.id) * 0.25;
      }
    }
    // 2) O Ladino fecha as mãos: os corvos levantam todo mundo.
    if (sh.step === 0 && sh.t >= T2) {
      sh.step = 1;
      p.anim.play('Ranged_Magic_Raise', { once: true, fade: 0.1, restart: true, speed: 0.9 });
      audio.play('flock', px, pz, { v: 1.2 }); audio.play('caw', px, pz, { v: 1 });
      for (const e of [...sh.foes, ...sh.mars]) {
        if (!e.alive) continue;
        const boss = !!e.data.boss && !e.undead;
        if (!boss && !this.grab(e)) continue;
        if (!boss) e.position.y = Math.max(0, e.position.y);
        const g = this.get(e.position.x, 4, e.position.z);
        const b = this.bird({ g, p, mode: 'lift', e, t: 0 });
        sh.lift.push({ e, boss, y0: boss ? 0 : e.position.y, my0: e.model ? e.model.position.y : 0, h: boss ? 1.2 : S.top * (0.85 + Math.random() * 0.3), spin: (Math.random() - 0.5) * 3, b });
      }
      this.log({ type: 'pupLift', n: sh.lift.length });
    }
    if (sh.step >= 1 && sh.step < 3) {
      for (const L of sh.lift) {
        const e = L.e;
        if (!e.alive) continue;
        let y;
        if (sh.t < T3) y = L.y0 + (L.h - L.y0) * ease(clamp01((sh.t - T2) / S.lift));
        else y = L.h * (1 - clamp01((sh.t - T3) / S.drop) ** 2);
        if (L.boss) { if (e.model) e.model.position.y = L.my0 + y / ((e.group.scale.x) || 1); }
        else { e.position.y = y; e.group.rotation.y += dt * L.spin; if (e.model) e.model.rotation.x = Math.sin(sh.t * 3 + e.id) * 0.5; }
        L.b.g.position.set(e.position.x, (L.boss ? y : e.position.y) + headY(e) + 0.7, e.position.z);
        flap(L.b.g, this.t, 1.6); L.b.g.rotation.set(0, sh.t * 2, 0);
      }
    }
    // 3) Soltou: ninguém sobrevive à queda (chefe perde 40%).
    if (sh.step === 1 && sh.t >= T4) {
      sh.step = 3;
      const b = c.world && c.world.bounds, RR = b ? Math.hypot(b.x, b.z) + 4 : 30;
      this.fx.shock(px, pz, RR * 2, SILVER, 0.7);
      c.cam.shake(1.1);
      if (this.mine(p)) this.ui.flash();
      audio.play('boom', px, pz, { v: 1 }); audio.play('mechSlam', px, pz, { v: 0.8 });
      let killed = 0, bosses = 0, mars = 0;
      for (const L of sh.lift) {
        const e = L.e;
        this.free(L.b.g); L.b.dead = true;
        if (!e.alive) continue;
        const x = e.position.x, z = e.position.z;
        this.fx.shock(x, z, 2.4, 0x8a7a68, 0.4); this.fx.rocks(x, z, 6, 0.8); c.vfx.dust(v3(x, 0.2, z), v3(0, 1, 0), 6);
        if (e.model) { e.model.position.y = L.my0; e.model.rotation.x = 0; e.model.rotation.z = 0; }
        if (e.undead) { // marionete: os fios arrebentam junto
          e.position.y = 0; e.pupNoJump = true; e.hp = 0; e.die(); c.killed(e, 0, 1, p); mars++;
        } else if (L.boss) {
          if (e.immune) continue;
          const dmg = Math.max(1, Math.round(e.maxHp * S.boss));
          e.lastHitBy = p;
          const died = e.takeDamage(dmg, 0, 1, 0, true, true);
          c.text.add(String(dmg), e.position, 'crit', 3.4);
          bosses++;
          if (died && !e.alive) c.killed(e, 0, 1, p);
        } else {
          e.position.y = 0; e.reapNoSoul = true; e.noGrave = true; e.lastHitBy = p;
          e.hp = 0; e.die(); c.killed(e, 0, 1, p); killed++;
        }
      }
      c.text.add('Bravo!', p.position, 'big', 3.6);
      this.log({ type: 'pupFinale', killed, bosses, mars });
    }
    // 4) Agradecimento: as cortinas fecham um instante depois da queda e sobem no fim.
    if (sh.step === 3 && sh.t >= T4 + 0.3) { sh.step = 4; if (this.mine(p)) this.ui.curtain('closed'); }
    if (sh.t >= T5) this.endShow(p);
  }
  endShow(p, quiet = false) {
    const m = p.pup;
    if (!m || !m.show) return;
    const sh = m.show;
    m.show = null;
    for (const L of sh.lift || []) { if (!L.b.dead) this.free(L.b.g); L.b.dead = true; if (L.boss && L.e.model) L.e.model.position.y = L.my0; }
    for (const e of [...sh.foes, ...sh.mars]) { if (e.alive && e.state === 'lanceFly') this.ungrab(e); }
    for (const u of sh.mars) if (u.alive && u.model) u.model.rotation.z = 0;
    if (p.state === 'cine') p.exitCine();
    if (this.ui.owner === p) { this.ui.curtain(null); this.ui.owner = null; if (this.c.cam && this.c.cam.setMech) this.c.cam.setMech(1); }
    if (!quiet) audio.play('curtain', p.position.x, p.position.z, { v: 0.7 });
    this.log({ type: 'pupShowEnd' });
  }

  // ---------- Cena de entrada ----------
  canIntro(p) {
    return !p.pup && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    p.pup = { phase: 'intro', t: 0, step: 0, flock: [], mar: [], show: null, holdT: 0 };
    p.enterCine();
    p.anim.play('Ranged_Magic_Summon', { once: true, fade: 0.15, restart: true, speed: 0.5 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); }
    this.c.rogue && this.c.rogue.removeOwned && this.c.rogue.removeOwned(p); // as kunais no chão/no ar somem: viraram corvos
    audio.play('caw', p.position.x, p.position.z, { v: 0.8 });
    this.log({ type: 'pupBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, px = p.position.x, pz = p.position.z;
    const T1 = I.swirl, T2 = T1 + I.burst, T3 = T2 + I.after;
    // 1) Os corvos vão aparecendo e girando cada vez mais rápido em volta do Ladino.
    while (m.step === 0 && m.flock.length < Math.min(P.flock, Math.floor((m.t / T1) * P.flock) + 1)) {
      const g = this.get(px, 1.2, pz);
      m.flock.push({ g, a: Math.random() * 6.28, r: 1.6 + Math.random() * 0.8, y: 1.2 + Math.random() * 1.6, s: 2.2 + Math.random() });
      featherFx(c.vfx, px, 1.2, pz, 1, 0.6);
      if (m.flock.length % 3 === 0) audio.play('caw', px, pz, { v: 0.4 });
    }
    if (m.step === 0) {
      const k = m.t / T1;
      for (const f of m.flock) {
        f.a += dt * f.s * (1 + k * 2.5);
        const r = f.r * (1 - 0.35 * k), x = px + Math.sin(f.a) * r, z = pz + Math.cos(f.a) * r, y = f.y + Math.sin(m.t * 4 + f.a) * 0.3;
        aimCrow(f.g, Math.cos(f.a), 0.1, -Math.sin(f.a)); f.g.position.set(x, y, z); flap(f.g, this.t, 1.3);
      }
      if (Math.random() < dt * 10) c.vfx.sparks(v3(px, 1.4, pz), SILVER, 2);
    }
    // 2) Revoada: o bando explode para fora, o Ladino some numa nuvem de penas e se veste.
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      if (p.model) p.model.visible = false;
      featherFx(c.vfx, px, 1.4, pz, 18, 1.8);
      this.fx.flare(v3(px, 1.4, pz), 6, SILVER, 0.35);
      this.fx.shock(px, pz, 6, 0x12141c, 0.5);
      audio.play('flock', px, pz, { v: 1.3 }); audio.play('caw', px, pz, { v: 1 });
      if (this.mine(p)) this.ui.flash();
      for (const f of m.flock) { f.out = v3(px + Math.sin(f.a) * 8, 2 + Math.random() * 3, pz + Math.cos(f.a) * 8); f.from = f.g.position.clone(); }
      dress(p);
      this.log({ type: 'pupBurst' });
    }
    if (m.step === 1) {
      const k = clamp01((m.t - T1) / I.burst), back = k > 0.5 ? (k - 0.5) * 2 : 0, outK = ease(Math.min(1, k * 2));
      for (const f of m.flock) {
        const ox = f.from.x + (f.out.x - f.from.x) * outK, oy = f.from.y + (f.out.y - f.from.y) * outK, oz = f.from.z + (f.out.z - f.from.z) * outK;
        const hx = px + Math.sin(f.a) * 2, hz = pz + Math.cos(f.a) * 2;
        const x = ox + (hx - ox) * ease(back), y = oy + (2.8 - oy) * ease(back), z = oz + (hz - oz) * ease(back);
        aimCrow(f.g, x - f.g.position.x, y - f.g.position.y, z - f.g.position.z); f.g.position.set(x, y, z); flap(f.g, this.t, 1.5);
      }
      lookTick(p, dt, ease(clamp01(back)));
    }
    // 3) Ele volta mascarado: onda que empurra e deixa tontos (sem dano), título.
    if (m.step === 1 && m.t >= T2) {
      m.step = 2;
      if (p.model) p.model.visible = true;
      this.fx.shock(px, pz, I.r * 2, SILVER, 0.8);
      this.fx.shock(px, pz, I.r * 1.2, CRIMSON, 0.5, 0.15);
      featherFx(c.vfx, px, 2, pz, 12, 3);
      c.cam.shake(0.7);
      audio.play('boom', px, pz, { v: 0.6 }); audio.play('curtain', px, pz, { v: 0.8 });
      for (const o of this.foes()) {
        const dx = o.position.x - px, dz = o.position.z - pz, d = Math.hypot(dx, dz) || 1;
        if (d > I.r) continue;
        if (!o.data.boss && o.vel) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
        if (o.daze) o.daze(o.data.boss ? 0.5 : I.daze);
      }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('O Titereiro dos Corvos', 'O GRANDE ESPETÁCULO · LENDÁRIA'); }
      this.log({ type: 'pupRise' });
    }
    if (m.step === 2) { lookTick(p, dt, 1); this.flockTick(p, dt); }
    if (m.t >= T3) {
      m.phase = 'play';
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.owner = null; }
      p.rebuildHero(); // corvos no lugar das kunais
      p.anim.play(p.hero.anims.idle, { fade: 0.2 });
      this.log({ type: 'pupReady' });
    }
  }

  // ---------- Bando em volta do Ladino ----------
  flockTick(p, dt) {
    const m = p.pup, px = p.position.x, pz = p.position.z;
    m.spin = (m.spin || 0) + dt * 0.9;
    m.flock.forEach((f, i) => {
      const a = m.spin * (i % 2 ? 1 : -0.8) + (i / m.flock.length) * Math.PI * 2, r = 1.5 + 0.5 * (i % 3) + 0.2 * Math.sin(this.t * 1.3 + i);
      const tx = px + Math.sin(a) * r, tz = pz + Math.cos(a) * r, ty = 2.5 + 0.4 * (i % 3) + 0.25 * Math.sin(this.t * 2 + i * 1.7);
      const k = Math.min(1, dt * 6);
      const x = f.g.position.x + (tx - f.g.position.x) * k, y = f.g.position.y + (ty - f.g.position.y) * k, z = f.g.position.z + (tz - f.g.position.z) * k;
      aimCrow(f.g, x - f.g.position.x + Math.cos(a) * 0.01 * (i % 2 ? 1 : -1), 0, z - f.g.position.z - Math.sin(a) * 0.01 * (i % 2 ? 1 : -1));
      f.g.position.set(x, y, z);
      flap(f.g, this.t, 1, 0.3);
    });
  }

  // ---------- Corvos voando, pousados e os fios ----------
  birdsTick(dt) {
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      if (b.dead) { this.birds.splice(i, 1); continue; }
      const p = b.p;
      if (!p || !p.pup) { this.free(b.g); this.birds.splice(i, 1); continue; }
      if (b.mode === 'dive') this.diveTick(b, dt);
      else if (b.mode === 'perch') {
        const e = b.e;
        if (!e || !e.alive || !this.c.enemies.includes(e) || e.undead) { this.sendBack(b); continue; }
        b.t += dt;
        const a = this.t * 1.6 + (b.slot || 0) * 2.1, r = 0.45, y = headY(e) + 0.75 + 0.15 * Math.sin(this.t * 3 + b.slot);
        const tx = e.position.x + Math.sin(a) * r, tz = e.position.z + Math.cos(a) * r;
        const k = Math.min(1, dt * 10);
        TMP.set(tx - b.g.position.x, 0, tz - b.g.position.z);
        b.g.position.set(b.g.position.x + TMP.x * k, b.g.position.y + (y - b.g.position.y) * k, b.g.position.z + TMP.z * k);
        aimCrow(b.g, Math.cos(a), 0, -Math.sin(a)); flap(b.g, this.t, 1.2, 0.2);
      } else if (b.mode === 'ctrl') {
        const u = b.e;
        if (!u || !u.alive || !this.c.enemies.includes(u)) { this.sendBack(b); continue; }
        const y = headY(u) + 1.35 + 0.18 * Math.sin(this.t * 2.4 + u.id), k = Math.min(1, dt * 8);
        b.g.position.set(b.g.position.x + (u.position.x - b.g.position.x) * k, b.g.position.y + (y + u.position.y - b.g.position.y) * k, b.g.position.z + (u.position.z - b.g.position.z) * k);
        b.g.rotation.set(0, u.facing + Math.sin(this.t + u.id) * 0.4, 0); flap(b.g, this.t, 1.1, 0.25);
      } else if (b.mode === 'back') {
        b.t += dt;
        const k = clamp01(b.t / 0.45), tx = p.position.x, tz = p.position.z, ty = 2.8;
        const x = b.from.x + (tx - b.from.x) * ease(k), y = b.from.y + (ty - b.from.y) * ease(k) + Math.sin(k * Math.PI) * 1.2, z = b.from.z + (tz - b.from.z) * ease(k);
        aimCrow(b.g, x - b.g.position.x, y - b.g.position.y, z - b.g.position.z); b.g.position.set(x, y, z); flap(b.g, this.t, 1.3);
        if (k >= 1) { this.free(b.g); this.birds.splice(i, 1); }
      } else if (b.mode === 'fx') {
        b.t += dt;
        if (b.t < 0) continue;
        const k = clamp01(b.t / b.dur), e = ease(k);
        const x = b.from.x + (b.to.x - b.from.x) * e + Math.sin(k * Math.PI) * b.side * 0.6, y = b.from.y + (b.to.y - b.from.y) * e + Math.sin(k * Math.PI) * 0.8, z = b.from.z + (b.to.z - b.from.z) * e;
        aimCrow(b.g, x - b.g.position.x, y - b.g.position.y, z - b.g.position.z); b.g.position.set(x, y, z); flap(b.g, this.t, 1.8);
        if (k >= 1) { this.free(b.g); this.birds.splice(i, 1); }
      }
    }
  }
  linesTick() {
    const MAX = 700;
    if (!this.lines) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 6), 3));
      this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: SILVER, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      this.lines.frustumCulled = false; this.lines.renderOrder = 4;
    }
    if (!this.lines.parent) this.c.vfx.scene.add(this.lines);
    const arr = this.lines.geometry.attributes.position.array;
    let n = 0;
    const seg = (a, b) => { if (n >= MAX) return; arr.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6); n++; };
    const hands = new Map();
    const hand = (p, i) => { let h = hands.get(p); if (!h) { h = [handPos(p, 0, new THREE.Vector3()), handPos(p, 1, new THREE.Vector3())]; hands.set(p, h); } return h[i % 2]; };
    for (const p of this.c.players) {
      if (!p.pup || !p.pupLook || (p.model && !p.model.visible)) continue;
      // Fios curtos dos dedos até os corvos do bando.
      (p.pup.flock || []).forEach((f, i) => { if (i < 4) seg(hand(p, i), f.g.position); });
    }
    for (const b of this.birds) {
      const p = b.p;
      if (!p || !p.pupLook) continue;
      if (b.mode === 'perch' && b.e) {
        TMP2.set(b.e.position.x, headY(b.e) - 0.1, b.e.position.z);
        seg(b.g.position, TMP2);
        if (p.model && p.model.visible) seg(hand(p, b.slot || 0), b.g.position);
      } else if (b.mode === 'ctrl' && b.e) {
        const u = b.e, s = (u.data && u.data.scale) || 1, a = u.facing, cx = Math.cos(a), sx = Math.sin(a);
        seg(b.g.position, TMP2.set(u.position.x, u.position.y + headY(u) - 0.1, u.position.z));
        seg(b.g.position, TMP2.set(u.position.x + cx * 0.55 * s, u.position.y + 1.25 * s, u.position.z - sx * 0.55 * s));
        seg(b.g.position, TMP2.set(u.position.x - cx * 0.55 * s, u.position.y + 1.25 * s, u.position.z + sx * 0.55 * s));
        if (p.model && p.model.visible) seg(hand(p, u.id), b.g.position);
      } else if (b.mode === 'lift' && b.e) {
        seg(b.g.position, TMP2.set(b.e.position.x, (b.e.model ? b.e.model.position.y * (b.e.group.scale.x || 1) : 0) + b.e.position.y + headY(b.e) - 0.1, b.e.position.z));
        if (p.model && p.model.visible) seg(hand(p, b.e.id || 0), b.g.position);
      }
    }
    this.lines.geometry.setDrawRange(0, n * 2);
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.material.opacity = 0.55 + 0.15 * Math.sin(this.t * 6);
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    this.t += dt;
    let any = false;
    for (const p of c.players) {
      if (!pupOn(p)) { if (p.pup || p.pupLook) pupReset(p); continue; }
      any = true;
      if (!p.pup) {
        if (this.canIntro(p)) { p.pupWait = (p.pupWait || 0) + dt; if (p.pupWait >= I.wait) { p.pupWait = 0; this.startIntro(p); } } else p.pupWait = 0;
        continue;
      }
      if (p.pup.phase === 'intro') { this.introTick(p, p.pup, dt); continue; }
      const m = p.pup;
      if (p.pupLook && p.pupLook.model !== p.model) { undress(p); } // modelo novo: veste de novo
      if (!p.pupLook) dress(p);
      lookTick(p, dt, 1);
      if (!p.hero.pupped) p.rebuildHero();
      if (p.pupHideT > 0) { p.pupHideT -= dt; if (p.pupHideT <= 0 && p.model) { p.model.visible = true; featherFx(c.vfx, p.position.x, 1.4, p.position.z, 5, 1); } }
      // Bando: sempre 8 corvos em volta (repõe os que faltarem).
      while (m.flock.length < P.flock) { const g = this.get(p.position.x, 2.6, p.position.z); m.flock.push({ g }); }
      this.flockTick(p, dt);
      // Sala nova: as marionetes vão junto.
      const bnd = c.world && c.world.bounds;
      if (bnd && m.bounds !== bnd) { const first = !m.bounds; m.bounds = bnd; if (!first) this.newRoom(p); }
      // Marionetes: guardam a vida; sem inimigos, seguem o Ladino.
      const foe = this.anyFoe(), mars = this.marList(p);
      mars.forEach((r, i) => {
        const u = r.e;
        r.hp = u.hp;
        if (!u.pupCtrl && !m.show) this.ctrlFor(p, u);
        if (m.show) return;
        if (!foe) this.follow(p, u, dt, i);
        else if (u.state === 'pupFollow') { u.setState('chase'); u.anim.play(u.data.anims.idle, { fade: 0.15 }); }
      });
      // Grande Espetáculo: segurar o ataque com 5 marionetes.
      if (m.show) this.showTick(p, dt);
      else {
        const held = !!(p.ctl && p.ctl.attackHeld && p.ctl.attackHeld()) || p.pupForceShow;
        if (held && this.canShow(p)) { m.holdT += dt; if (m.holdT >= S.hold) { m.holdT = 0; p.pupForceShow = false; this.startShow(p); } } else m.holdT = 0;
      }
      if (this.mine(p) && !m.show) this.ui.count(mars.length, S.need);
    }
    // Chefes com fios: lentos.
    for (const e of c.enemies) if (e.pupFios > 0 && e.alive && e.data.boss) e.slow = Math.max(e.slow || 0, 0.15);
    // Inimigos com fios que morreram: os corvos voltam.
    if (any || this.birds.length) { this.birdsTick(dt); this.linesTick(); }
    else if (this.lines && this.lines.parent) this.lines.parent.remove(this.lines);
  }
  clear() {
    // Sala nova: corvos mergulhando/pousados voltam (as marionetes são refeitas no tick quando a sala muda).
    for (const p of this.c.players) if (p.pup && p.pup.show) this.endShow(p, true);
    for (let i = this.birds.length - 1; i >= 0; i--) { const b = this.birds[i]; if (b.mode !== 'ctrl') { this.free(b.g); this.birds.splice(i, 1); } }
  }
}
