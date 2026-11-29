// Rei Skullbone (lendária do Cajado das Trevas, 29/11/2026): combat.skull = SkullKit. Números em l1bless.js (L1.skull).
// A Maga evoca o Rei Skullbone (o 1º chefe) em roxo. Ele é o próprio chefe (combat.spawn('guardian')) como morto-vivo
// da Maga (opts.undead): golpes, giro, Lâmina dos Mortos, invocar, círculos, arremesso e a fúria (2ª forma) vêm do
// mesmo código do chefe; abilities.js / toss.js / undead.js chamam este kit no lado "aliado" (acerta inimigos).
// Fases: (pegou a bênção) -> intro (círculo de trevas, ele sai do chão, ruge; título) -> play -> boom (vida acabou:
// brilha e explode em energia roxa) -> gone. Uma vez por partida (p.skullUsed).
// Troca de sala: vai junto com a vida que tinha (e na 2ª forma, se já tinha virado).
// Sem inimigos: anda atrás da Maga. Dano fixo (sem bênçãos da Maga): passa por hitFoe com "striking" ligado.
// Ganchos: player.js (skullReset), combat.js (tick, killed, pickTarget), undead.js, abilities.js, toss.js, main.js.
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { setFlash } from './characters.js';
import { sayLine } from './voice.js';
import { getGlowTexture } from './dungeon/builder.js';

const S = L1.skull, I = S.intro;
const PURPLE = 0x9a4dff, PALE = 0xe2c8ff, DEEP = 0x5a1aa8, MAGENTA = 0xd060ff;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const isDark = (p) => !!(p && p.heroId === 'mage' && p.hero && p.hero.weaponId === 'trevas');

let C = null;

export const skullOn = (p) => !!(p && p.skull && p.skull.phase === 'play');

// Partida nova / outra arma: tira o Rei e libera de novo.
export function skullReset(p) {
  const m = p && p.skull;
  if (m) {
    if (m.phase === 'intro' && p.state === 'cine') p.exitCine();
    const e = m.e;
    if (e && C && C.c.enemies.includes(e)) { e.skullKing = null; if (e.alive) { e.die(); e.group.visible = false; } }
    if (m.circle) m.circle.visible = false;
  }
  p.skull = null;
  p.skullUsed = false;
  if (C) { if (C.ui.owner === p) { C.ui.letterbox(false); C.ui.owner = null; } C.ui.bar(null); }
}

// ---------- Tela: faixas de cinema, clarão, título, barra de vida ----------
class SkullUi {
  constructor() { this.cine = null; this.owner = null; this.barEl = null; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#skullcine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#skullcine .dim { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(20,0,30,0) 22%, rgba(14,0,24,.82) 82%); opacity:0; transition:opacity .4s; }
#skullcine .bars::before, #skullcine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#skullcine .bars::before { top:0; } #skullcine .bars::after { bottom:0; }
#skullcine.on .dim { opacity:1; } #skullcine.on .bars::before, #skullcine.on .bars::after { height:9vh; }
#skullcine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#skullcine .title .t1 { font-size:clamp(32px, 7.4vw, 86px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#ffffff, #ecd8ff 35%, #b070ff 65%, #5a1aa8); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 18px rgba(170,90,255,.95)) drop-shadow(0 3px 0 #1a0630); }
#skullcine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffd36a; text-shadow:0 1px 3px #000, 0 0 10px #ffb030; }
#skullcine .title.go { animation:skulltitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#skullcine .flash { position:absolute; inset:0; background:#f0e0ff; opacity:0; }
#skullcine .flash.go { animation:skullflash .5s ease-out; }
@keyframes skulltitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes skullflash { 0% { opacity:.5; } 100% { opacity:0; } }
#skullbar { position:fixed; left:50%; bottom:74px; transform:translate(-50%, 30px); width:min(460px, 74vw); opacity:0; pointer-events:none; z-index:7; transition:opacity .35s, transform .35s; font-family:Georgia, serif; }
#skullbar.show { opacity:1; transform:translate(-50%, 0); }
#skullbar .top { display:flex; justify-content:space-between; align-items:flex-end; margin-bottom:4px; color:#ead8ff; text-shadow:0 1px 2px #000, 0 0 10px rgba(170,90,255,.7); }
#skullbar .name { font:bold 15px Georgia, serif; letter-spacing:.22em; text-transform:uppercase; }
#skullbar .name b { color:#ffd36a; margin-right:8px; font-size:17px; }
#skullbar .hp { font:bold 13px Georgia, serif; }
#skullbar .bb { height:12px; border:2px solid #2a0c44; border-radius:7px; background:rgba(10,0,18,.75); overflow:hidden; box-shadow:0 0 12px rgba(150,70,255,.45); }
#skullbar .bf { height:100%; width:100%; background:linear-gradient(90deg, #5a1aa8, #a35bff 60%, #e2c8ff); transition:width .15s; }
#skullbar.rage .bf { background:linear-gradient(90deg, #7a0f6e, #d060ff 60%, #ffc8f4); }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'skullcine';
    cine.innerHTML = '<div class="dim"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
    const b = (this.barEl = document.createElement('div')); b.id = 'skullbar';
    b.innerHTML = '<div class="top"><span class="name"><b>♛</b>Rei Skullbone</span><span class="hp"></span></div><div class="bb"><div class="bf"></div></div>';
    document.body.appendChild(b);
  }
  letterbox(on) { this.build(); if (this.cine) this.cine.classList.toggle('on', on); }
  flash() { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
  // e = o Rei (ou null para esconder).
  bar(e) {
    if (!e) { if (this.barEl) this.barEl.classList.remove('show'); return; }
    this.build(); if (!this.barEl) return;
    this.barEl.classList.add('show');
    this.barEl.classList.toggle('rage', !!e.raged);
    this.barEl.querySelector('.bf').style.width = `${Math.max(0, e.hp / e.maxHp) * 100}%`;
    this.barEl.querySelector('.hp').textContent = `${Math.max(0, Math.ceil(e.hp))} / ${e.maxHp}`;
  }
}

export class SkullKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new SkullUi();
    this.striking = false;
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  text(t, pos, cls, h) { this.c.text.add(t, pos, cls, h); }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.data.phantom); }
  anyFoe() { return this.c.enemies.some((e) => e.alive && !e.undead && !e.data.phantom); }
  bounds() { return (this.c.world && this.c.world.bounds) || null; }
  // Ponto livre perto de (x, z), dentro da sala.
  freeSpot(x, z, r) {
    const w = this.c.world;
    for (const k of [0, 0.8, 1.6, 2.4, 3.2]) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k;
      if (!w || !w.blocked(px, pz, r)) return { x: px, z: pz };
      if (k === 0) break;
    }
    return { x, z };
  }

  // ---------- Golpe do Rei num inimigo: dano fixo, crédito da Maga, sem bênçãos ----------
  hitFoe(u, o, dmg, opts = {}) {
    if (!o || !o.alive || o.undead || (!o.targetable && !opts.force) || o.immune) return false;
    const p = u.skullKing || u.undead;
    const dx = o.position.x - u.position.x, dz = o.position.z - u.position.z, d = Math.hypot(dx, dz) || 1;
    o.provokedBy = u;
    if (!u.drewAggro) { // 1º golpe: todos os inimigos da sala passam a ir atrás dele (como os mortos-vivos da Maga)
      u.drewAggro = true;
      for (const x of this.c.enemies) if (!x.undead && x.alive && !(x.provokedBy && x.provokedBy.alive)) x.provokedBy = u;
    }
    if (p && p.hero) o.lastHitBy = p;
    dmg = Math.max(1, Math.round(dmg));
    this.striking = true;
    let died = false;
    try {
      died = o.takeDamage(dmg, dx / d, dz / d, opts.push ?? (o.data.boss ? 0.6 : 3), true);
      this.text(String(dmg), o.position, 'crit', 2.6);
      this.c.vfx.sparks(v3(o.position.x, 1.2, o.position.z), PALE, 7);
      audio.play('hit', o.position.x, o.position.z);
      this.log({ type: 'skullHit', enemy: o, dmg, died, kind: opts.kind || 'melee' });
      if (died) this.c.killed(o, dx / d, dz / d, p && p.hero ? p : null);
    } finally { this.striking = false; }
    return true;
  }

  // ---------- Habilidades do chefe, lado aliado (chamadas por abilities.js / toss.js) ----------
  // Giro: em volta dele (enfurecido: a sala inteira).
  spinHit(e, Sp) {
    const dmg = Math.round(Sp.damage * (e.dmgScale || 1));
    let n = 0;
    for (const o of this.foes()) {
      const dd = Math.hypot(o.position.x - e.position.x, o.position.z - e.position.z);
      if (Sp.global || dd <= Sp.radius + o.data.radius) { if (this.hitFoe(e, o, dmg, { kind: 'spin', push: o.data.boss ? 1 : 6 })) n++; }
    }
    this.fx.shock(e.position.x, e.position.z, Sp.global ? 16 : Sp.radius + 1, PURPLE, 0.6);
    this.log({ type: 'skullSpin', hits: n, global: !!Sp.global });
  }
  // Invocar: só conta os esqueletos que ele mesmo levantou.
  canRaise(e) {
    const mine = this.c.enemies.filter((o) => o.alive && o.skullMinion === e).length;
    return mine < e.data.summon.cap;
  }
  summon(e, list) {
    const p = e.skullKing || e.undead;
    let k = 0;
    const room = e.data.summon.cap - this.c.enemies.filter((o) => o.alive && o.skullMinion === e).length;
    for (const [type, n] of list) for (let i = 0; i < n && k < room; i++, k++) {
      const a = e.facing + Math.PI + (k - 1) * 0.9 + (Math.random() - 0.5) * 0.4, r = 2.2 + (e.data.radius || 1) + Math.random();
      const s = this.freeSpot(e.position.x + Math.sin(a) * r, e.position.z + Math.cos(a) * r, 0.6);
      const u = this.c.spawn(type, s.x, s.z, { undead: p, spawnAnim: 'Skeletons_Awaken_Floor', facing: e.facing, dmgScale: e.dmgScale });
      u.skullMinion = e; u.noGrave = true; u.noUltCharge = true; u.revived = true;
      this.c.vfx.smoke(u.position, PURPLE, 10);
      this.c.vfx.ring(v3(u.position.x, 0, u.position.z), PURPLE, 1.4);
    }
    if (k) { audio.play('rise', e.position.x, e.position.z); this.text('Levantem-se, pela Maga!', e.position, 'heal', 2.6 + 2.2 * (e.data.scale || 1)); }
    this.log({ type: 'skullSummon', n: k });
  }
  // Círculos que prendem: embaixo dos inimigos (enfurecido: embaixo de todos e espalhados pela sala).
  cast(e, target, Cs) {
    const foes = this.foes(), spots = [];
    if (Cs.fill) {
      for (const o of foes) spots.push({ x: o.position.x, z: o.position.z });
      const B = this.bounds();
      if (B) for (let i = 0; i < 8; i++) spots.push({ x: (Math.random() * 2 - 1) * (B.x - 2), z: (Math.random() * 2 - 1) * (B.z - 2) });
    } else {
      const t = target && target.position ? target : foes[0];
      if (t) spots.push({ x: t.position.x, z: t.position.z });
      const others = foes.filter((o) => o !== t).sort((a, b) => Math.hypot(a.position.x - e.position.x, a.position.z - e.position.z) - Math.hypot(b.position.x - e.position.x, b.position.z - e.position.z));
      for (const o of others.slice(0, (Cs.count || 3) - 1)) spots.push({ x: o.position.x, z: o.position.z });
    }
    for (const s of spots) this.circles.push(this.makeCircle(s.x, s.z, Cs));
    this.log({ type: 'skullCast', n: spots.length });
  }
  makeCircle(x, z, Cs) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.c.hazards.tex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.15, z);
    this.c.vfx.scene.add(m);
    return { m, x, z, r: Cs.radius, t: 0, warn: Math.min(Cs.warn, 0.35), life: Cs.life, hit: new Set() };
  }
  get circles() { return this._circles || (this._circles = []); }
  circlesTick(dt) {
    const L = this.circles;
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]; c.t += dt; c.m.rotation.z += dt * 0.8;
      if (c.t < c.warn) { c.m.material.opacity = c.t / c.warn; c.m.scale.setScalar(c.r * 2 * (0.6 + 0.4 * c.t / c.warn)); continue; }
      const left = c.warn + c.life - c.t;
      if (left <= 0) { this.c.vfx.scene.remove(c.m); c.m.material.dispose(); c.m.geometry.dispose(); L.splice(i, 1); continue; }
      c.m.material.opacity = Math.min(1, left / 0.4) * (0.85 + 0.15 * Math.sin(c.t * 6));
      c.m.scale.setScalar(c.r * 2);
      for (const o of this.foes()) {
        if (c.hit.has(o) || Math.hypot(o.position.x - c.x, o.position.z - c.z) > c.r + o.data.radius * 0.5) continue;
        c.hit.add(o);
        if (o.daze(o.data.boss ? 0.6 : S.circleFoes)) {
          this.text('Preso!', o.position, 'block', 3.0);
          this.c.vfx.burst(o.position, PURPLE);
          this.log({ type: 'skullRoot', enemy: o });
        }
      }
    }
  }
  // Arremesso: o inimigo agarrado é jogado no inimigo mais perto dele (ou para a frente).
  tossAim(e, v) {
    let best = null, bd = Infinity;
    for (const o of this.foes()) {
      if (o === v) continue;
      const d = Math.hypot(o.position.x - v.position.x, o.position.z - v.position.z);
      if (d > 1.5 && d < bd) { bd = d; best = o; }
    }
    if (best) return { x: best.position.x, z: best.position.z };
    return { x: v.position.x + Math.sin(e.facing) * 8, z: v.position.z + Math.cos(e.facing) * 8 };
  }
  tossLand(v, by, T) {
    const dmg = Math.round(T.damage * (by.dmgScale || 1));
    let n = 0;
    for (const o of this.foes()) {
      if (Math.hypot(o.position.x - v.position.x, o.position.z - v.position.z) <= T.radius + o.data.radius) { if (this.hitFoe(by, o, dmg, { kind: 'toss', push: 5 })) n++; }
    }
    this.fx.shock(v.position.x, v.position.z, T.radius + 1.5, PURPLE, 0.5);
    this.log({ type: 'skullToss', hits: n });
  }

  // ---------- Visual: roxo, olhos acesos, aura ----------
  paint(e) {
    const tint = (m) => { if (m && m.color) { m.color.multiply(new THREE.Color(0.62, 0.36, 1.0)); } };
    for (const m of e.bodyMats) tint(m);
    for (const w of e.weapons) w.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); tint(o.material); if (o.material.emissive) { o.material.emissive.setHex(DEEP); o.material.emissiveIntensity = 0.5; } } });
    // Aura no chão (gira com ele) e brilho em volta.
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.c.hazards.tex, color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.scale.setScalar(2.4);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: PURPLE, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = 1.3; glow.scale.setScalar(3.2);
    const light = new THREE.PointLight(PURPLE, 2.2, 7, 1.6); light.position.y = 2;
    e.group.add(ring, glow, light);
    e.skullAura = { ring, glow, light };
  }
  look(e) {
    const t = performance.now() / 1000;
    if (!(e.flash > 0)) setFlash(e.bodyMats, (e.raged ? 0.24 : 0.22) + 0.07 * Math.sin(t * 3), e.raged ? 0.75 : 0.5, 0.1, e.raged ? 0.85 : 1);
    setFlash(e.eyes, 4, e.raged ? 1 : 0.85, 0.3, 1);
    const A = e.skullAura;
    if (A) {
      A.ring.rotation.z += 0.012;
      A.ring.material.opacity = 0.42 + 0.15 * Math.sin(t * 2.2);
      A.glow.material.opacity = 0.28 + 0.1 * Math.sin(t * 3.1);
      A.light.intensity = (e.raged ? 3 : 2.2) + 0.5 * Math.sin(t * 4);
    }
    if (Math.random() < 0.18) {
      const sc = e.group.scale.x || 1, a = Math.random() * Math.PI * 2, r = Math.random() * 0.8 * sc;
      this.c.vfx.sparks(v3(e.position.x + Math.cos(a) * r, 0.4 + Math.random() * 1.6 * sc, e.position.z + Math.sin(a) * r), Math.random() < 0.5 ? PURPLE : MAGENTA, 1);
    }
  }

  // ---------- Evocação ----------
  canSummon(p) {
    return !!W(p).skullForm && !p.skull && !p.skullUsed && isDark(p) && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  // Onde ele sai: à frente da Maga, dentro da sala e fora dos obstáculos.
  introSpot(p) {
    const B = this.bounds();
    let x = p.position.x + Math.sin(p.facing) * I.dist, z = p.position.z + Math.cos(p.facing) * I.dist;
    if (B) { x = Math.max(-B.x + 2.2, Math.min(B.x - 2.2, x)); z = Math.max(-B.z + 2.2, Math.min(B.z - 2.2, z)); }
    return this.freeSpot(x, z, 1.1);
  }
  makeKing(p, x, z, facing, opts = {}) {
    const e = this.c.spawn('guardian', x, z, { awake: true, undead: p, dmgScale: S.dmgScale, facing });
    e.skullKing = p;
    e.noGrave = true; e.noUltCharge = true; e.revived = true;
    e.data = { ...e.data, voice: true };
    this.paint(e);
    if (opts.hp) e.hp = Math.min(e.maxHp, opts.hp);
    if (opts.raged) this.quietRage(e);
    return e;
  }
  // Já tinha virado a 2ª forma (sala nova): volta enfurecido, sem a cena.
  quietRage(e) {
    const R = e.data.rage;
    e.raged = true;
    e.data = { ...e.data, ...R.stats };
    e.damage = Math.round(e.data.damage * (e.dmgScale || 1));
    e.group.scale.setScalar(R.stats.scale);
    for (const k in e.cd) e.cd[k] = Math.random() * 3;
  }
  summonKing(p) {
    const s = this.introSpot(p);
    const facing = Math.atan2(p.position.x - s.x, p.position.z - s.z); // olha para a Maga
    const m = (p.skull = { p, phase: 'intro', t: 0, step: 0, e: null, hp: 0, raged: false, bounds: this.c.world.bounds, x: s.x, z: s.z, facing, boom: null });
    p.skullUsed = true;
    p.enterCine();
    p.facing = Math.atan2(s.x - p.position.x, s.z - p.position.z); p.group.rotation.y = p.facing;
    p.anim.play('Ranged_Magic_Summon', { once: true, fade: 0.15, restart: true, speed: 0.5 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); }
    // Círculo de trevas no chão (o mesmo dos círculos do chefe, grande).
    const circle = (m.circle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.c.hazards.tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
    circle.rotation.x = -Math.PI / 2; circle.position.set(s.x, 0.13, s.z);
    this.c.vfx.scene.add(circle);
    this.fx.crack(s.x, s.z, 3.4, 8, PURPLE);
    audio.play('summon', s.x, s.z);
    audio.play('spell', p.position.x, p.position.z);
    this.c.vfx.smoke(v3(p.position.x, 1.4, p.position.z), PURPLE, 8);
    this.log({ type: 'skullBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, s = { x: m.x, z: m.z };
    const T1 = I.open, T2 = T1 + I.rise, T3 = T2 + I.roar;
    // Círculo crescendo e girando; raios de trevas da ponta do cajado até ele.
    if (m.circle) {
      const k = clamp01(m.t / T1);
      m.circle.scale.setScalar(7.5 * (1 - (1 - k) ** 3));
      m.circle.rotation.z += dt * (1.5 + 3 * k);
      m.circle.material.opacity = m.t < T2 + 0.4 ? Math.min(1, k * 1.4) : Math.max(0, 1 - (m.t - T2 - 0.4) / 0.6);
    }
    if (m.t < T2 && Math.random() < dt * 14) {
      const w = p.weapon, tip = v3(p.position.x, 2.2, p.position.z);
      if (w) { w.updateMatrixWorld(true); tip.set(0, 1.05, 0).applyMatrix4(w.matrixWorld); }
      c.vfx.lightning(tip, v3(s.x + (Math.random() - 0.5) * 2, 0.2, s.z + (Math.random() - 0.5) * 2), Math.random() < 0.5 ? PURPLE : MAGENTA, 0.12);
    }
    if (m.t < T2 && Math.random() < dt * 10) c.vfx.smoke(v3(s.x + (Math.random() - 0.5) * 4, 0.3, s.z + (Math.random() - 0.5) * 4), PURPLE, 2);
    // Passo 1: o Rei sobe do chão de dentro do círculo.
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      const e = (m.e = this.makeKing(p, s.x, s.z, m.facing));
      e.setState('skullIntro');
      e.group.position.y = -4.6;
      e.anim.play('Skeletons_Idle', { fade: 0 });
      this.fx.pillar(s.x, s.z, 14, 2.6, PURPLE, 1.4);
      this.fx.rocks(s.x, s.z, 14, 1);
      c.cam.shake(0.5);
      audio.play('rise', s.x, s.z); audio.play('creak', s.x, s.z);
    }
    if (m.step === 1 && m.e) {
      const k = clamp01((m.t - T1) / (I.rise * 0.8));
      m.e.group.position.y = -4.6 * (1 - k) ** 2;
      if (Math.random() < dt * 20) c.vfx.dust(m.e.position, v3(Math.random() - 0.5, 0, Math.random() - 0.5), 2);
      if (m.t >= T2) {
        // Passo 2: ruge; onda empurra e deixa tontos (sem dano); título.
        m.step = 2;
        m.e.group.position.y = 0;
        m.e.anim.play('Skeletons_Taunt', { once: true, restart: true, speed: 1.0, fade: 0.15 });
        sayLine('rage', (Math.random() * 1e9) | 0, m.e, c);
        this.fx.shock(s.x, s.z, 18, PURPLE, 0.8);
        this.fx.shock(s.x, s.z, 11, PALE, 0.5, 0.26);
        c.vfx.burst(m.e.position, PURPLE);
        c.cam.shake(0.8);
        audio.play('boom', s.x, s.z);
        for (const o of this.foes()) {
          const dx = o.position.x - s.x, dz = o.position.z - s.z, d = Math.hypot(dx, dz) || 1;
          if (d > I.dazeR) continue;
          if (!o.data.boss) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
          o.daze(o.data.boss ? 0.5 : I.daze);
        }
        if (this.mine(p)) { this.ui.flash(); this.ui.title('Rei Skullbone', 'ERGUIDO PELAS TREVAS · LENDÁRIA'); }
        this.log({ type: 'skullRoar' });
      }
    }
    if (m.t >= T3) this.startPlay(p, m);
  }
  startPlay(p, m) {
    m.phase = 'play'; m.t = 0;
    if (m.circle) { this.c.vfx.scene.remove(m.circle); m.circle.material.dispose(); m.circle = null; }
    if (p.state === 'cine') p.exitCine();
    if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.owner = null; }
    const e = m.e;
    if (e && e.alive) { e.group.position.y = 0; e.setState('chase'); e.anim.play(e.data.anims.idle, { fade: 0.2 }); }
    this.log({ type: 'skullReady' });
  }

  // ---------- Troca de sala: vai junto ----------
  newRoom(p, m) {
    m.bounds = this.c.world.bounds;
    if (m.e && this.c.enemies.includes(m.e) && m.e.alive) return;
    const a = p.facing + Math.PI;
    const s = this.freeSpot(p.position.x + Math.sin(a) * 3, p.position.z + Math.cos(a) * 3, 1.2);
    const e = (m.e = this.makeKing(p, s.x, s.z, p.facing, { hp: m.hp, raged: m.raged }));
    e.setState('spawn');
    e.anim.play(e.data.anims.spawn, { once: true, speed: 1.5, fade: 0 });
    this.c.vfx.smoke(e.position, PURPLE, 14);
    this.c.vfx.ring(v3(e.position.x, 0, e.position.z), PURPLE, 3);
    audio.play('rise', e.position.x, e.position.z);
    this.log({ type: 'skullCarry', hp: e.hp, raged: !!e.raged });
  }

  // ---------- Sem inimigos: vai atrás da Maga ----------
  follow(p, e, dt) {
    const F = S.follow;
    const dx = p.position.x - e.position.x, dz = p.position.z - e.position.z, d = Math.hypot(dx, dz);
    const free = e.state === 'chase' || e.state === 'skullFollow';
    if (!free) return;
    const want = (e.data.radius || 1) + F.near;
    if (e.state === 'chase' && d > (e.data.radius || 1) + F.far) {
      e.setState('skullFollow');
      e.anim.play(e.data.anims.walk, { speed: (e.data.walkAnimSpeed || 1) * 1.3, fade: 0.2 });
    }
    if (e.state !== 'skullFollow') return;
    if (d <= want) { e.setState('chase'); e.anim.play(e.data.anims.idle, { fade: 0.25 }); return; }
    const sp = (e.data.speed || 2.5) * F.speed * dt;
    e.position.x += (dx / d) * Math.min(sp, d - want);
    e.position.z += (dz / d) * Math.min(sp, d - want);
    const ang = Math.atan2(dx, dz), da = Math.atan2(Math.sin(ang - e.facing), Math.cos(ang - e.facing));
    e.facing += da * Math.min(1, dt * 6);
  }

  // ---------- Vida acabou: brilha e explode ----------
  onDeath(e) {
    const p = e.skullKing;
    const m = p && p.skull;
    if (!m || m.e !== e || m.phase === 'boom' || m.phase === 'gone') return;
    m.phase = 'boom'; m.t = 0;
    m.boom = { x: e.position.x, z: e.position.z, sc: e.group.scale.x || 1 };
    m.hp = 0;
    this.ui.bar(null);
    this.text('Pelas trevas…', e.position, 'say big', 3 + 2.5 * m.boom.sc);
    audio.play('charge', e.position.x, e.position.z);
    this.log({ type: 'skullDying' });
  }
  boomTick(p, m, dt) {
    m.t += dt;
    const B = S.boom, b = m.boom, e = m.e;
    if (m.t < B.delay) {
      if (e) {
        if (e.skullAura) { e.skullAura.light.intensity = 3 + 14 * m.t / B.delay; e.skullAura.glow.scale.setScalar(3.2 + 6 * m.t / B.delay); e.skullAura.glow.material.opacity = 0.5; }
        setFlash(e.bodyMats, 1 + 3 * m.t / B.delay, 0.75, 0.3, 1);
      }
      if (Math.random() < dt * 30) this.c.vfx.sparks(v3(b.x + (Math.random() - 0.5) * 2 * b.sc, 0.5 + Math.random() * 2 * b.sc, b.z + (Math.random() - 0.5) * 2 * b.sc), Math.random() < 0.5 ? PURPLE : PALE, 2);
      return;
    }
    // Explode.
    m.phase = 'gone';
    if (e) e.group.visible = false;
    const pos = v3(b.x, 1.2, b.z);
    this.fx.flare(pos, 12, PALE, 0.35);
    this.fx.flare(pos, 8, PURPLE, 0.6);
    this.fx.shock(b.x, b.z, B.r * 2.2, PURPLE, 0.7);
    this.fx.shock(b.x, b.z, B.r * 1.4, PALE, 0.45, 0.26);
    this.fx.crack(b.x, b.z, 4.2, 6, PURPLE);
    this.fx.pillar(b.x, b.z, 16, 3.4, PURPLE, 0.8);
    this.fx.rocks(b.x, b.z, 16, 1.2);
    this.c.vfx.burst(pos, PURPLE);
    this.c.vfx.smoke(pos, PURPLE, 22);
    this.c.vfx.sparks(pos, PALE, 24);
    this.c.vfx.sparks(pos, MAGENTA, 20);
    this.c.cam.shake(1.0);
    audio.play('boom', b.x, b.z);
    audio.play('crunch', b.x, b.z);
    if (this.mine(p)) this.ui.flash();
    let n = 0;
    const src = { position: v3(b.x, 0, b.z), skullKing: p, undead: p, drewAggro: true };
    for (const o of this.foes()) {
      const dx = o.position.x - b.x, dz = o.position.z - b.z, d = Math.hypot(dx, dz);
      if (d > B.r + o.data.radius) continue;
      if (this.hitFoe(src, o, B.dmg, { kind: 'boom', push: o.data.boss ? 1 : 9 })) n++;
      if (o.alive) o.daze(o.data.boss ? 0.5 : B.daze);
    }
    for (const o of this.c.enemies) if (o.skullMinion === e && o.alive) { o.die(); this.c.killed(o, 0, 1); } // os esqueletos dele desmoronam juntos
    this.log({ type: 'skullBoom', hits: n });
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    this.circlesTick(dt);
    for (const p of c.players) {
      const m = p.skull;
      if (m && (!W(p).skullForm || !isDark(p))) { skullReset(p); p.skullUsed = true; continue; }
      if (!m) {
        if (this.canSummon(p)) { p.skullWait = (p.skullWait || 0) + dt; if (p.skullWait >= I.wait) { p.skullWait = 0; this.summonKing(p); } } else p.skullWait = 0;
        continue;
      }
      if (m.phase === 'intro') { this.introTick(p, m, dt); continue; }
      if (m.phase === 'boom') { this.boomTick(p, m, dt); continue; }
      if (m.phase !== 'play') continue;
      if (c.world && c.world.bounds && m.bounds !== c.world.bounds) this.newRoom(p, m);
      const e = m.e;
      if (!e || !c.enemies.includes(e)) continue;
      if (!e.alive) { this.onDeath(e); continue; }
      m.hp = e.hp; m.raged = !!e.raged;
      if (!this.anyFoe()) this.follow(p, e, dt);
      else if (e.state === 'skullFollow') { e.setState('chase'); e.anim.play(e.data.anims.idle, { fade: 0.15 }); }
      if (this.mine(p)) this.ui.bar(p.state === 'dead' ? null : e);
    }
  }

  clear() {
    for (const c of this.circles) { this.c.vfx.scene.remove(c.m); c.m.material.dispose(); c.m.geometry.dispose(); }
    this.circles.length = 0;
  }
}
