// Dragão do Trovão (lendária do Cajado Elétrico, 29/11/2026): combat.dragon = DragonKit. Números em l1bless.js
// (L1.dragon), modelo em dragon.js.
// Fases: (pegou a bênção) -> intro (o cajado racha e brilha, explode em raios, o dragão sai serpenteando, sobe, dá uma
// volta e se enrola na Maga; título "Dragão do Trovão / LENDÁRIA") -> play (o resto da partida).
// No play o dragão voa sozinho (só a cabeça é guiada; o corpo segue o rastro dela, como uma cobra):
// - sem inimigos: dá voltas em volta da Maga;
// - com inimigos: escolhe o alvo (magos > arqueiros > guardas > esqueletinhos > chefe) e dá botes (60); a cada ~3 s
//   cospe raio (50 em área) ou se enrola no inimigo (choque contínuo e tonto; chefe não é enrolado, leva a cuspida);
// - a Maga atacou: o ataque normal dela sai (com as bênçãos) e o dragão passa voando pela sala na direção da mira,
//   80 em cada inimigo no caminho (intervalo mínimo entre passadas).
// Intocável: os inimigos não miram nele e nada o machuca. O dano dele é fixo: passa por damage() com "striking" ligado
// (combat.killed não chama Sede de Sangue, Ceifador etc.), como o Gigante de Aço.
// Ganchos: player.js (dragonOnAttack no startAttack; dragonReset), combat.js (tick, clear, killed), main.js (Backspace).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { makeDragon, DRAGON_COLORS } from './dragon.js';
import { MechFx } from './mechfx.js';

const D = L1.dragon, I = D.intro;
const BLUE = DRAGON_COLORS.glow, PALE = DRAGON_COLORS.pale, GOLD = DRAGON_COLORS.gold;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rnd = (a, b) => a + Math.random() * (b - a);
const rank = (e) => (e.data.boss ? 5 : e.type === 'mage' ? 1 : e.type === 'archer' ? 2 : e.type === 'warrior' ? 3 : 4);
const tA = new THREE.Vector3(), tB = new THREE.Vector3();
const isElectric = (p) => !!(p && p.heroId === 'mage' && p.hero && p.hero.weaponId === 'eletrico');

let C = null;

export const dragonOn = (p) => !!(p && p.dragon && p.dragon.phase === 'play');

export function dragonReset(p) {
  const m = p && p.dragon;
  if (!m) return;
  if (m.phase === 'intro' && p.state === 'cine') p.exitCine();
  if (m.v) m.v.dispose();
  p.dragon = null;
  if (C && C.ui.owner === p) { C.ui.letterbox(false); C.ui.owner = null; }
}

// Chamado pelo herói em todo ataque que começa (player.startAttack, depois de virar para a mira).
export function dragonOnAttack(p) {
  const m = p && p.dragon;
  if (!m || m.phase !== 'play') return;
  m.wantSweep = p.facing;
}

// ---------- Tela: faixas de cinema, clarão, título ----------
class DragonUi {
  constructor() { this.cine = null; this.owner = null; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#dragoncine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#dragoncine .dim { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(0,10,30,0) 22%, rgba(0,6,20,.8) 82%); opacity:0; transition:opacity .4s; }
#dragoncine .bars::before, #dragoncine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#dragoncine .bars::before { top:0; } #dragoncine .bars::after { bottom:0; }
#dragoncine.on .dim { opacity:1; } #dragoncine.on .bars::before, #dragoncine.on .bars::after { height:9vh; }
#dragoncine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#dragoncine .title .t1 { font-size:clamp(32px, 7.4vw, 86px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#ffffff, #d8f4ff 35%, #6fd0ff 65%, #2a5cff); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 18px rgba(110,200,255,.95)) drop-shadow(0 3px 0 #061a40); }
#dragoncine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffd36a; text-shadow:0 1px 3px #000, 0 0 10px #ffb030; }
#dragoncine .title.go { animation:dragontitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#dragoncine .flash { position:absolute; inset:0; background:#e8f6ff; opacity:0; }
#dragoncine .flash.go { animation:dragonflash .5s ease-out; }
@keyframes dragontitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes dragonflash { 0% { opacity:.9; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'dragoncine';
    cine.innerHTML = '<div class="dim"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
  }
  letterbox(on) { this.build(); if (this.cine) this.cine.classList.toggle('on', on); }
  flash() { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
}

export class DragonKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new DragonUi();
    this.striking = false;
  }
  log(o) { if (this.c.log) this.c.log(o); }
  get scene() { return this.c.vfx.scene; }
  mine(p) { return p === this.c.player; }
  text(t, pos, cls, h) { this.c.text.add(t, pos, cls, h); }
  shake(p, a) { this.c.shakeFor(p, a); }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.data.phantom); }
  bounds() { return (this.c.world && this.c.world.bounds) || { x: 14, z: 14 }; }
  inRoom(q, pad = 1.2) {
    const B = this.bounds();
    q.x = Math.max(-B.x + pad, Math.min(B.x - pad, q.x)); q.z = Math.max(-B.z + pad, Math.min(B.z - pad, q.z));
    return q;
  }
  // Ponta do cajado (de onde o dragão sai).
  staffTip(p, out) {
    const w = p.weapon;
    if (w) { w.updateMatrixWorld(true); const tip = (p.hero && p.hero.weapons && p.hero.weapons.right && p.hero.weapons.right.tip) || 1.07; return out.set(0, tip, 0).applyMatrix4(w.matrixWorld); }
    return out.set(p.position.x + Math.sin(p.facing) * 0.5, 1.6, p.position.z + Math.cos(p.facing) * 0.5);
  }

  // ---------- Dano fixo do dragão (sem bênçãos) ----------
  damage(p, e, dmg, nx, nz, opts = {}) {
    if (!e.targetable || e.immune || !e.alive) return false;
    if (this.c.kit2 && this.c.kit2.duelBlocks && this.c.kit2.duelBlocks(p, e)) return false;
    e.lastHitBy = p;
    this.striking = true;
    let died = false;
    try {
      died = e.takeDamage(dmg, nx, nz, opts.push ?? (e.data.boss ? 0.5 : 2.5), true, !!opts.noStagger);
      this.text(String(dmg), e.position, opts.cls || 'crit', 2.8);
      this.c.vfx.sparks(v3(e.position.x, 1.2, e.position.z), PALE, 6);
      this.log({ type: 'dragonHit', enemy: e, dmg, died, kind: opts.kind || 'bite' });
      if (died) this.c.killed(e, nx, nz, p);
    } finally { this.striking = false; }
    return true;
  }

  // ---------- Chamada e cena ----------
  canSummon(p) {
    return !!W(p).dragonForm && !p.dragon && isElectric(p) && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world;
  }
  summon(p) {
    const m = (p.dragon = {
      p, phase: 'intro', t: 0, step: 0, v: null, pos: v3(0, 0, 0), vel: v3(0, 0, 0), ang: p.facing, bounds: this.bounds(),
      mode: 'idle', act: null, target: null, retarget: 0, special: D.special * 0.5, cd: 0, sweepCd: 0, wantSweep: null, zapT: 0, n: 0,
    });
    p.enterCine();
    p.anim.play('Ranged_Magic_Summon', { once: true, fade: 0.15, restart: true, speed: 0.55 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); }
    audio.play('charge', p.position.x, p.position.z, { v: 1 });
    this.text('O cajado está rachando!', p.position, 'block', 3.4);
    this.log({ type: 'dragonCall' });
  }
  // Caminho da cena: sai do cajado, sobe numa espiral larga, volta e se enrola na Maga.
  introPath(p, m, t, out) {
    const px = p.position.x, pz = p.position.z;
    const t0 = I.crack, t1 = t0 + I.emerge, t2 = t1 + I.coil;
    if (t < t1) {
      const u = clamp01((t - t0) / I.emerge);
      const a = m.ang + u * Math.PI * 2.6;
      const r = 0.5 + 5.2 * Math.sin(u * Math.PI) + 2 * u;
      const y = 1.7 + 5.5 * Math.sin(u * Math.PI) + 0.9 * u;
      return this.inRoom(out.set(px + Math.sin(a) * r, y, pz + Math.cos(a) * r));
    }
    const u = clamp01((t - t1) / I.coil), a = m.ang + Math.PI * 2.6 + u * Math.PI * 3.2;
    const r = lerp(2.5, 1.5, u), y = lerp(2.6, 1.4, u);
    return out.set(px + Math.sin(a) * r, y, pz + Math.cos(a) * r);
  }
  introTick(p, m, dt) {
    const c = this.c, t0 = I.crack, t1 = t0 + I.emerge, t2 = t1 + I.coil;
    m.t += dt;
    if (m.t < t0) { // o cajado racha: faíscas, raiozinhos, brilho crescendo
      const tip = this.staffTip(p, tA).clone(), k = m.t / t0;
      if (Math.random() < 0.6) c.vfx.sparks(tip, Math.random() < 0.5 ? BLUE : PALE, 2 + Math.round(k * 4));
      if (Math.random() < 0.15 + k * 0.5) c.vfx.lightning(tip, tip.clone().add(v3(rnd(-1.4, 1.4), rnd(-1, 1.2), rnd(-1.4, 1.4))), BLUE, 0.08 + k * 0.08);
      if (Math.random() < k * 0.4) this.fx.flare(tip, 0.6 + k * 1.6, PALE, 0.12);
      return;
    }
    if (m.step < 1) { // estourou: o dragão sai
      m.step = 1;
      const tip = this.staffTip(p, tA).clone();
      if (this.mine(p)) this.ui.flash();
      this.fx.flare(tip, 5, PALE, 0.35); this.fx.shock(p.position.x, p.position.z, 9, BLUE, 0.6); this.fx.shock(p.position.x, p.position.z, 4, 0xffffff, 0.35, 0.3);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; c.vfx.lightning(tip, v3(p.position.x + Math.sin(a) * rnd(4, 8), rnd(0, 2), p.position.z + Math.cos(a) * rnd(4, 8)), i % 2 ? BLUE : PALE, 0.25); }
      audio.play('thunder', p.position.x, p.position.z, { v: 1.1 }); audio.play('bigShatter', p.position.x, p.position.z, { v: 0.6 });
      this.shake(p, 0.6); c.addHitstop(0.06);
      for (const e of this.foes()) { // a explosão empurra e deixa todos tontos (sem dano)
        const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z, d = Math.hypot(dx, dz) || 0.01;
        if (d > 9) continue;
        if (e.vel && !e.data.boss) e.vel.set(dx / d, 0, dz / d).multiplyScalar(12 * Math.max(0.4, 1 - d / 9));
        if (e.daze) e.daze(e.data.boss ? 0.5 : 1.3);
      }
      const v = (m.v = makeDragon({ segments: D.segments, spacing: D.spacing, scale: D.scale }));
      this.scene.add(v.g);
      m.pos.copy(tip);
      v.reset(tip, v3(0, 1, 0));
      p.anim.play('Ranged_Magic_Spellcasting', { once: true, fade: 0.12, restart: true, speed: 0.5 });
      this.log({ type: 'dragonBurst' });
    }
    const last = m.pos.clone();
    this.introPath(p, m, m.t, m.pos);
    m.vel.subVectors(m.pos, last).divideScalar(Math.max(dt, 1e-4));
    const show = clamp01((m.t - t0) / 0.6);
    m.v.update(dt, m.pos, { show, jaw: m.step === 2 ? 0.8 : 0.15, glow: 0.4 * (1 - show) });
    this.crackle(m, dt);
    if (m.step < 2 && m.t > t0 + I.emerge * 0.5) { // no alto: ruge, título
      m.step = 2;
      audio.play('rexRoar', m.pos.x, m.pos.z, { v: 0.55 }); audio.play('thunder', m.pos.x, m.pos.z, { v: 0.7 });
      if (this.mine(p)) this.ui.title('Dragão do Trovão', 'LENDÁRIA');
      this.text('DRAGÃO DO TROVÃO!', p.position, 'big', 3.8);
      this.shake(p, 0.35);
    }
    if (m.step === 2 && m.t > t0 + I.emerge * 0.75) m.step = 3;
    if (m.t >= t2) this.startPlay(p, m);
  }
  startPlay(p, m) {
    m.phase = 'play'; m.t = 0; m.mode = 'idle'; m.act = null;
    m.orbitA = Math.atan2(m.pos.x - p.position.x, m.pos.z - p.position.z);
    if (p.state === 'cine') p.exitCine();
    if (this.mine(p)) this.ui.letterbox(false);
    this.log({ type: 'dragonReady' });
  }
  // Faíscas e raiozinhos entre os segmentos (o corpo é feito de raio).
  crackle(m, dt) {
    m.zapT -= dt;
    if (m.zapT > 0 || !m.v) return;
    m.zapT = rnd(0.06, 0.16);
    const v = m.v, i = Math.floor(rnd(0, v.N - 3));
    v.segPos(i, tA); v.segPos(i + 2 + Math.floor(rnd(0, 3)), tB);
    this.c.vfx.lightning(tA.clone(), tB.clone().add(v3(rnd(-0.4, 0.4), rnd(-0.3, 0.3), rnd(-0.4, 0.4))), Math.random() < 0.3 ? PALE : BLUE, 0.07);
    if (Math.random() < 0.3) this.c.vfx.sparks(tA.clone(), BLUE, 2);
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    for (const p of c.players) {
      if (p.dragon && (!W(p).dragonForm || !isElectric(p))) { dragonReset(p); continue; }
      if (!p.dragon) {
        if (this.canSummon(p)) { p.dragonWait = (p.dragonWait || 0) + dt; if (p.dragonWait >= I.wait) { p.dragonWait = 0; this.summon(p); } } else p.dragonWait = 0;
        continue;
      }
      const m = p.dragon;
      if (m.phase === 'intro') { this.introTick(p, m, dt); continue; }
      if (c.world && c.world.bounds && m.bounds !== c.world.bounds) this.newRoom(p, m);
      this.brain(p, m, dt);
      this.crackle(m, dt);
    }
  }
  newRoom(p, m) {
    m.bounds = this.c.world.bounds;
    m.act = null; m.target = null; m.mode = 'idle'; m.wantSweep = null;
    m.pos.set(p.position.x, 1.8, p.position.z - 1.5);
    m.v.reset(m.pos, v3(0, 0, -1));
    m.orbitA = Math.PI;
    this.c.vfx.lightning(v3(p.position.x, 9, p.position.z), m.pos.clone(), PALE, 0.3);
  }
  pickTarget(m, foes) {
    let best = null, bs = Infinity;
    for (const e of foes) { const s = rank(e) * 1000 + Math.hypot(e.position.x - m.pos.x, e.position.z - m.pos.z); if (s < bs) { bs = s; best = e; } }
    return best;
  }
  // Voa a cabeça em direção a um ponto (curva suave, com um leve ondular de serpente).
  steer(m, gx, gy, gz, speed, turn, dt) {
    tA.set(gx - m.pos.x, gy - m.pos.y, gz - m.pos.z);
    const d = tA.length();
    if (d > 1e-4) tA.multiplyScalar(Math.min(speed, d / Math.max(dt, 1e-3) * 0.9) / d);
    m.vel.lerp(tA, 1 - Math.exp(-turn * dt));
    m.n += dt;
    const wig = Math.sin(m.n * 7) * 0.12 * Math.min(1, m.vel.length() / 6);
    m.pos.x += (m.vel.x + m.vel.z * wig) * dt; m.pos.y += m.vel.y * dt; m.pos.z += (m.vel.z - m.vel.x * wig) * dt;
    m.pos.y = Math.max(0.6, Math.min(7, m.pos.y));
    this.inRoom(m.pos, 0.8);
    return d;
  }

  brain(p, m, dt) {
    const c = this.c;
    m.cd -= dt; m.sweepCd -= dt; m.special -= dt;
    let jaw = 0.1, charge = 0, glow = 0;
    // A Maga atacou: passada pela sala.
    if (m.wantSweep != null) {
      if (m.sweepCd <= 0 && !(m.act && m.act.kind === 'sweep')) this.startSweep(p, m, m.wantSweep);
      m.wantSweep = null;
    }
    const foes = this.foes();
    m.retarget -= dt;
    if (!m.target || !m.target.alive || !m.target.targetable || m.retarget <= 0) { if (!m.act || m.act.kind === 'sweep') m.target = foes.length ? this.pickTarget(m, foes) : null; m.retarget = 0.3; }
    const a = m.act, t = m.target;
    if (a && a.kind === 'sweep') {
      const done = this.sweepTick(p, m, a, dt);
      jaw = 0.7; glow = 0.5;
      if (done) m.act = null;
    } else if (a && a.kind === 'bite') {
      a.t += dt;
      const e = a.e;
      if (!e.alive) { m.act = null; }
      else if (a.t < D.bite.wind) { // recua e abre a boca
        const dx = m.pos.x - e.position.x, dz = m.pos.z - e.position.z, d = Math.hypot(dx, dz) || 1;
        this.steer(m, e.position.x + (dx / d) * 3, 2.4, e.position.z + (dz / d) * 3, 10, 9, dt);
        jaw = a.t / D.bite.wind;
      } else if (!a.hit) { // bote
        const d = this.steer(m, e.position.x, 1.0, e.position.z, 34, 22, dt);
        jaw = 1;
        if (d < 1.0 || a.t > D.bite.wind + D.bite.strike + 0.15) this.biteHit(p, m, a);
      } else { // volta para cima
        this.steer(m, m.pos.x - m.vel.x * 0.2, 2.6, m.pos.z - m.vel.z * 0.2, 9, 5, dt);
        jaw = Math.max(0, 0.3 - (a.t - a.hitT) * 2);
        if (a.t - a.hitT > D.bite.back) { m.act = null; m.cd = D.bite.cd; }
      }
    } else if (a && a.kind === 'spit') {
      a.t += dt;
      const e = a.e;
      if (!e.alive) m.act = null;
      else {
        const dx = m.pos.x - e.position.x, dz = m.pos.z - e.position.z, d = Math.hypot(dx, dz) || 1;
        this.steer(m, e.position.x + (dx / d) * D.spit.dist * 0.8, 3.2, e.position.z + (dz / d) * D.spit.dist * 0.8, 8, 6, dt);
        charge = clamp01(a.t / D.spit.charge); jaw = 0.4 + charge * 0.6;
        if (Math.random() < 0.5) c.vfx.sparks(m.v.mouthPos(tA).clone(), PALE, 2);
        if (a.t >= D.spit.charge) { this.spitHit(p, m, e); m.act = null; m.cd = 0.4; }
      }
    } else if (a && a.kind === 'coil') {
      this.coilTick(p, m, a, dt);
      jaw = 0.5; glow = 0.4;
    } else if (t) { // vai atrás do alvo
      const d = this.steer(m, t.position.x, 1.8, t.position.z, D.speed, D.turn, dt);
      if (m.special <= 0 && d < 9) { // especial: cuspida ou enrolar
        m.special = D.special;
        if (!t.data.boss && !t.finale && Math.random() < 0.5) m.act = { kind: 'coil', e: t, t: 0, tt: 0, a: Math.atan2(m.pos.x - t.position.x, m.pos.z - t.position.z) };
        else { m.act = { kind: 'spit', e: t, t: 0 }; audio.play('charge', m.pos.x, m.pos.z, { v: 0.6 }); }
      } else if (m.cd <= 0 && Math.hypot(t.position.x - m.pos.x, t.position.z - m.pos.z) < D.bite.reach) {
        m.act = { kind: 'bite', e: t, t: 0, hit: false };
      }
    } else { // sem inimigos: voltas em volta da Maga
      const O = D.orbit;
      m.orbitA = (m.orbitA || 0) + dt * O.spin;
      const gx = p.position.x + Math.sin(m.orbitA) * O.r, gz = p.position.z + Math.cos(m.orbitA) * O.r;
      this.steer(m, gx, O.h + Math.sin(m.orbitA * 2) * 0.5, gz, 11, 6, dt);
    }
    m.v.update(dt, m.pos, { jaw, charge, glow });
  }

  biteHit(p, m, a) {
    a.hit = true; a.hitT = a.t;
    const mouth = m.v.mouthPos(tB).clone();
    let n = 0;
    for (const e of this.foes()) {
      const dx = e.position.x - mouth.x, dz = e.position.z - mouth.z, d = Math.hypot(dx, dz) || 0.01;
      if (e !== a.e && d > D.bite.r + e.data.radius) continue;
      if (e === a.e && d > D.bite.r + e.data.radius + 1.2) continue;
      if (this.damage(p, e, D.bite.dmg, dx / d, dz / d, { kind: 'bite' })) n++;
    }
    this.fx.flare(mouth, n ? 2.4 : 1.2, PALE, 0.2);
    this.c.vfx.sparks(mouth, BLUE, n ? 12 : 4);
    audio.play('zap', mouth.x, mouth.z, { v: 0.8 }); if (n) audio.play('hitHeavy', mouth.x, mouth.z, { v: 0.6 });
    if (n) { this.c.addHitstop(0.03); this.shake(p, 0.1); }
    this.log({ type: 'dragonBite', hits: n });
  }
  spitHit(p, m, e) {
    const mouth = m.v.mouthPos(tB).clone(), at = v3(e.position.x, 1, e.position.z);
    this.c.vfx.lightning(mouth, at.clone(), PALE, 0.45); this.c.vfx.lightning(mouth, at.clone(), BLUE, 0.25);
    this.fx.shock(at.x, at.z, D.spit.r * 1.2, BLUE, 0.4); this.fx.flare(at, 3, PALE, 0.25);
    let n = 0;
    for (const o of this.foes()) {
      const dx = o.position.x - at.x, dz = o.position.z - at.z, d = Math.hypot(dx, dz) || 0.01;
      if (d > D.spit.r + o.data.radius) continue;
      if (this.damage(p, o, D.spit.dmg, dx / d, dz / d, { kind: 'spit', push: o.data.boss ? 0.3 : 4 })) n++;
      if (o.alive && o.daze && !o.data.boss) o.daze(D.spit.daze);
      if (o !== e) this.c.vfx.lightning(at.clone(), v3(o.position.x, 1, o.position.z), BLUE, 0.15);
    }
    audio.play('thunder', at.x, at.z, { v: 0.55 }); audio.play('zap', at.x, at.z);
    this.shake(p, 0.15);
    this.log({ type: 'dragonSpit', hits: n });
  }
  coilTick(p, m, a, dt) {
    const e = a.e, K = D.coil;
    a.t += dt;
    if (!e.alive || a.t >= K.dur) { m.act = null; m.cd = 0.3; return; }
    // Gira em volta do inimigo, descendo numa espiral apertada: o corpo se enrola nele.
    a.a += dt * 9;
    const gx = e.position.x + Math.sin(a.a) * K.r, gz = e.position.z + Math.cos(a.a) * K.r, gy = 0.8 + 0.9 * Math.abs(Math.sin(a.a * 0.5));
    if (a.t < 0.25) this.steer(m, gx, gy, gz, 30, 14, dt);
    else { m.vel.set((gx - m.pos.x) / Math.max(dt, 1e-3), (gy - m.pos.y) / Math.max(dt, 1e-3), (gz - m.pos.z) / Math.max(dt, 1e-3)); m.pos.set(gx, gy, gz); }
    if (e.vel) e.vel.set(0, 0, 0);
    a.tt += dt;
    while (a.tt >= K.tick) {
      a.tt -= K.tick;
      if (e.daze) e.daze(0.5);
      this.damage(p, e, K.dmg, 0, 0, { kind: 'coil', push: 0, noStagger: false, cls: 'hit' });
      this.c.vfx.lightning(v3(e.position.x + rnd(-0.6, 0.6), 2.2, e.position.z + rnd(-0.6, 0.6)), v3(e.position.x, 0.4, e.position.z), Math.random() < 0.5 ? PALE : BLUE, 0.12);
      audio.play('zap', e.position.x, e.position.z, { v: 0.45 });
      if (!e.alive) break;
    }
    if (a.t < dt * 1.5) { this.text('ENROLOU!', e.position, 'crit', 3.4); this.log({ type: 'dragonCoil', enemy: e }); }
  }

  // ---------- Passada pela sala ----------
  startSweep(p, m, ang) {
    const fx = Math.sin(ang), fz = Math.cos(ang), B = this.bounds();
    // Começa logo atrás da Maga e vai até a parede na direção da mira.
    const s = v3(p.position.x - fx * 1.2, 1.4, p.position.z - fz * 1.2);
    let len = D.sweep.max;
    if (fx > 1e-3) len = Math.min(len, (B.x - 1 - s.x) / fx); else if (fx < -1e-3) len = Math.min(len, (-B.x + 1 - s.x) / fx);
    if (fz > 1e-3) len = Math.min(len, (B.z - 1 - s.z) / fz); else if (fz < -1e-3) len = Math.min(len, (-B.z + 1 - s.z) / fz);
    len = Math.max(4, len);
    this.inRoom(s, 0.8);
    m.act = { kind: 'sweep', t: 0, line: true, from: m.pos.clone(), s, fx, fz, len, dist: 0, hit: new Set() };
    m.sweepCd = D.sweep.cd;
    audio.play('rexWhirl', s.x, s.z, { v: 0.5 });
    this.log({ type: 'dragonSweep', len });
  }
  sweepTick(p, m, a, dt) {
    const c = this.c, S = D.sweep;
    a.t += dt;
    if (a.line) { // vai rápido para trás da Maga
      const k = clamp01(a.t / S.line);
      const last = m.pos.clone();
      m.pos.lerpVectors(a.from, a.s, k * k * (3 - 2 * k));
      m.vel.subVectors(m.pos, last).divideScalar(Math.max(dt, 1e-4));
      if (k >= 1) { a.line = false; m.vel.set(a.fx * S.speed, 0, a.fz * S.speed); audio.play('thunder', m.pos.x, m.pos.z, { v: 0.45 }); }
      return false;
    }
    const step = Math.min(S.speed * dt, a.len - a.dist);
    m.pos.x += a.fx * step; m.pos.z += a.fz * step; m.pos.y = 1.4 + Math.sin(a.dist * 0.9) * 0.25;
    m.vel.set(a.fx * S.speed, 0, a.fz * S.speed);
    a.dist += step;
    for (const e of this.foes()) {
      if (a.hit.has(e)) continue;
      const dx = e.position.x - m.pos.x, dz = e.position.z - m.pos.z;
      if (Math.hypot(dx, dz) > S.r + e.data.radius) continue;
      a.hit.add(e);
      const side = (dx * a.fz - dz * a.fx) >= 0 ? 1 : -1;
      this.damage(p, e, S.dmg, a.fx * 0.5 + a.fz * side * 0.85, a.fz * 0.5 - a.fx * side * 0.85, { kind: 'sweep', push: e.data.boss ? 0.5 : 5 });
      c.vfx.lightning(m.pos.clone(), v3(e.position.x, 0.8, e.position.z), PALE, 0.2);
    }
    if (Math.random() < dt * 40) c.vfx.sparks(m.pos.clone(), Math.random() < 0.5 ? BLUE : PALE, 2);
    if (Math.random() < dt * 14) { m.v.segPos(Math.floor(rnd(2, 10)), tA); c.vfx.lightning(tA.clone(), v3(tA.x + rnd(-1.5, 1.5), 0.1, tA.z + rnd(-1.5, 1.5)), BLUE, 0.1); }
    if (a.dist >= a.len - 1e-3) {
      if (a.hit.size >= 3) this.text(`${a.hit.size}x!`, m.pos, 'big', 3.4);
      this.log({ type: 'dragonSweepEnd', hits: a.hit.size });
      m.vel.multiplyScalar(0.35);
      return true;
    }
    return false;
  }

  clear() {
    for (const p of this.c.players) { const m = p.dragon; if (m) { m.act = null; m.target = null; m.wantSweep = null; } }
  }
}
