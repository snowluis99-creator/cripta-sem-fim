// Gênio de Fogo (lendária do Cajado de Fogo, 29/11/2026): combat.genie = GenieKit. Números em l1bless.js (L1.genie).
// A Maga vira um gênio de fogo (original do jogo): fica com o dobro do tamanho, flutua, pele de brasa, cabelo de chamas,
// olhos acesos, braceletes de ouro e as pernas viram um redemoinho de fogo. O cajado some: as mãos ficam em chamas.
// Decisões do dono: dura o resto da partida; as outras bênçãos do Cajado de Fogo continuam valendo; tamanho ~2×;
// o rolamento vira um teleporte em chamas.
// Regras: todo fogo da Maga alcança muito mais longe; quem pega fogo queima até morrer (não apaga); o chão atingido
// pelos ataques fica em chamas por alguns segundos; o combo ganha um 4º golpe que explode a sala e deixa todos queimando.
// Ganchos: magic.js (castSpell: alcance, chão em chamas, golpe final; spellHit: queimadura eterna), player.js
// (rebuildHero → applyGenie; startDodge → genieStartDodge; genieReset nos 3 resets), combat.js (tick, clear), main.js (Backspace).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { getGlowTexture } from './dungeon/builder.js';
import { FIRE, HOT, WHITE, add, flameTex, dress, undress, lookTick, GenieUi } from './genielook.js'; // visual e tela
import { isFire } from './firekit.js';

const G = L1.genie, I = G.intro;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - (1 - k) ** 3;
let C = null;

export const genieOn = (p) => !!(W(p).genieForm && isFire(p));
// Pronto para lutar (depois da cena): as regras novas valem.
const genieLive = (p) => genieOn(p) && p.genie && p.genie.phase === 'play';

// O 4º golpe do combo (só com o Gênio): explosão de fogo na sala inteira.
export const GENIE_FINAL = { clip: 'Ranged_Magic_Summon', speed: G.final.speed, hit: G.final.hit, end: G.final.end, lunge: 0, damage: G.final.dmg, heavy: true,
  cast: { type: 'genieBoom', color: HOT, burn: G.final.burn } };

// player.js (rebuildHero): o combo do Cajado de Fogo ganha o golpe final.
export function applyGenie(p) {
  if (!genieOn(p)) return;
  const h = p.hero;
  if (h.combo.some((s) => s.cast && s.cast.type === 'genieBoom')) return;
  h.combo = h.combo.map((s, i) => (i === h.combo.length - 1 ? { ...s, window: s.window ?? 0.3 } : s));
  h.combo.push(GENIE_FINAL);
}
// player.js (startDodge): teleporte em chamas.
export function genieStartDodge(p) {
  if (!genieLive(p) || !C) return false;
  return C.blink(p);
}
// Partida nova / outra arma: desfaz o gênio.
export function genieReset(p) {
  if (!p) return;
  if (p.genie && p.genie.phase === 'intro' && p.state === 'cine') p.exitCine();
  if (C && C.ui.owner === p) { C.ui.letterbox(false); C.ui.owner = null; }
  undress(p);
  p.genie = null;
}

export class GenieKit {
  constructor(c) {
    this.c = c; C = this;
    this.vfx = c.vfx;
    this.fx = new MechFx(c.vfx);
    this.ui = new GenieUi();
    this.fields = []; // chão em chamas
    this.striking = false;
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.data.phantom); }

  // ---------- magic.js ----------
  rangeMul(p) { return genieLive(p) ? G.range : 1; }
  arcMul(p) { return genieLive(p) ? G.arc : 1; }
  widthMul(p) { return genieLive(p) ? G.width : 1; }
  // Quem pega fogo do gênio queima até morrer (o fogo não apaga e queima mais forte).
  onBurn(p, e) {
    if (!genieLive(p) || !e || !e.alive) return;
    this.eternal(e, p, e.burnDps * G.burnMul);
  }
  eternal(e, p, dps) {
    if (!e.alive || e.undead || e.immune) return;
    if (!e.genieBurn) this.log({ type: 'genieIgnite', enemy: e });
    e.burn = 9999; e.genieBurn = true; e.burnBy = p;
    e.burnDps = Math.max(e.burnDps || 0, dps || 0, G.burnMin * (p.stats.damageMul || 1));
    if (!(e.burnTick > 0)) e.burnTick = 0.5;
  }
  // Depois de cada ataque de fogo: o chão atingido fica em chamas.
  afterCast(p, type, o, size, half) {
    if (!genieLive(p)) return;
    const R = G.ground.r;
    if (type === 'cone') {
      const rows = Math.max(2, Math.round(size / (R * 1.6)));
      for (let i = 1; i <= rows; i++) {
        const d = (size * i) / rows - R * 0.4, wide = Math.max(1, Math.round((2 * d * Math.sin(half)) / (R * 1.8)));
        for (let j = 0; j < wide; j++) {
          const a = o.a + (wide > 1 ? (j / (wide - 1) - 0.5) * 2 * half * 0.85 : 0);
          this.field(p, p.position.x + Math.sin(a) * d, p.position.z + Math.cos(a) * d, R);
        }
      }
    } else if (type === 'fireline') {
      const n = Math.max(2, Math.round(size / (R * 1.5)));
      for (let i = 0; i <= n; i++) { const d = 0.8 + ((size - 0.8) * i) / n; this.field(p, o.x + Math.sin(o.a) * d, o.z + Math.cos(o.a) * d, R); }
    } else if (type === 'nova') {
      this.field(p, p.position.x, p.position.z, R * 1.3);
      const n = 8;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; for (const d of [size * 0.45, size * 0.85]) this.field(p, p.position.x + Math.sin(a) * d, p.position.z + Math.cos(a) * d, R); }
    }
  }
  inRoom(x, z) {
    const b = this.c.world && this.c.world.bounds, wd = this.c.world;
    if (b && (Math.abs(x) > b.x - 0.6 || Math.abs(z) > b.z - 0.6)) return false;
    return !(wd && wd.blocked && wd.blocked(x, z, 0.3));
  }
  field(p, x, z, r) {
    if (!this.inRoom(x, z)) return;
    const F = G.ground;
    const old = this.fields.find((f) => Math.hypot(f.x - x, f.z - z) < Math.min(f.r, r) * 0.8);
    if (old) { old.age = 0; old.r = Math.max(old.r, r); old.by = p; return; }
    while (this.fields.length >= F.max) this.dropField(0);
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), add(FIRE, 0, getGlowTexture()));
    m.position.set(x, 0.06, z); m.scale.setScalar(r * 1.5); m.renderOrder = 1;
    this.c.vfx.scene.add(m);
    this.fields.push({ x, z, r, age: 0, tick: Math.random() * 0.3, by: p, m, ph: Math.random() * 6 });
  }
  dropField(i) {
    const f = this.fields[i];
    if (f.m) { this.c.vfx.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); }
    this.fields.splice(i, 1);
  }
  fieldsTick(dt) {
    const F = G.ground;
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.age += dt; f.tick -= dt;
      if (f.age >= F.life) { this.dropField(i); continue; }
      const k = f.age < 0.15 ? f.age / 0.15 : f.age > F.life - 0.6 ? (F.life - f.age) / 0.6 : 1;
      f.m.material.opacity = (0.7 + 0.15 * Math.sin(f.age * 9 + f.ph)) * k;
      if (Math.random() < dt * 5 * f.r) { // labaredas subindo do chão
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * f.r * 0.8;
        this.flame(f.x + Math.sin(a) * rr, f.z + Math.cos(a) * rr, 0.7 + Math.random() * 0.6);
      }
      if (f.tick > 0) continue;
      f.tick = F.tick;
      const p = f.by, dmg = Math.max(1, Math.round(F.dmg * ((p && p.stats && p.stats.damageMul) || 1)));
      for (const e of this.foes()) {
        if (Math.hypot(e.position.x - f.x, e.position.z - f.z) > f.r + e.data.radius) continue;
        e.burnBy = p;
        this.c.burnDamage(e, dmg);
        if (e.alive) this.eternal(e, p, 0);
      }
    }
  }
  // Labareda (sprite de chama que sobe e some).
  flame(x, z, s = 1, y = 0.1) {
    const t = flameTex();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: Math.random() < 0.4 ? HOT : FIRE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.center.set(0.5, 0); sp.position.set(x, y, z);
    const life = 0.45 + Math.random() * 0.25;
    this.c.vfx.add(sp, life, (o, k, d) => { o.position.y += d * 1.6; const w = s * Math.sin(Math.PI * Math.min(1, k * 1.2)); o.scale.set(w * 0.6, w * 1.2, 1); o.material.opacity = 1 - k; });
  }
  // Inimigos queimando para sempre: labaredas no corpo.
  burnersTick(dt) {
    for (const e of this.c.enemies) {
      if (!e.genieBurn) continue;
      if (!e.alive) { e.genieBurn = false; continue; }
      if (e.burn < 9000) e.burn = 9999; // nada apaga
      if (Math.random() < dt * 9) {
        const s = (e.data.scale || 1);
        this.flame(e.position.x + (Math.random() - 0.5) * 0.7 * s, e.position.z + (Math.random() - 0.5) * 0.7 * s, (0.6 + Math.random() * 0.5) * s, 0.3 + Math.random() * 1.2 * s);
      }
    }
  }

  // ---------- 4º golpe: explosão na sala inteira ----------
  roomBoom(p, step, hitFn) {
    const c = this.c, px = p.position.x, pz = p.position.z;
    const b = c.world && c.world.bounds, R = b ? Math.hypot(b.x, b.z) + 4 : 30;
    this.fx.shock(px, pz, R * 2, FIRE, 0.9);
    this.fx.shock(px, pz, R * 1.2, HOT, 0.6, 0.25);
    this.fx.flare(v3(px, 2.4, pz), 16, WHITE, 0.45);
    this.fx.pillar(px, pz, 14, 3.4, HOT, 0.6);
    c.vfx.burst(p.position, FIRE);
    c.vfx.heavyImpact(v3(px, 0, pz), 3);
    c.cam.shake(1.0);
    audio.play('boom', px, pz); audio.play('fireRoar', px, pz); audio.play('rexExplode', px, pz, { v: 0.6 });
    if (this.mine(p)) this.ui.blast();
    if (c.props && c.props.hitCircle) c.props.hitCircle(px, pz, R, p);
    // Explosões espalhadas pela sala + chão em chamas.
    const bx = b ? b.x - 1.5 : 10, bz = b ? b.z - 1.5 : 10;
    for (let i = 0; i < G.final.spots; i++) {
      const x = (Math.random() * 2 - 1) * bx, z = (Math.random() * 2 - 1) * bz, d = Math.hypot(x - px, z - pz);
      this.delayed(d / 28, () => {
        c.vfx.heavyImpact(v3(x, 0, z), 1.1);
        this.fx.flare(v3(x, 1, z), 3, HOT, 0.3);
        for (let j = 0; j < 3; j++) this.flame(x + (Math.random() - 0.5) * 1.5, z + (Math.random() - 0.5) * 1.5, 1.6);
        this.field(p, x, z, G.ground.r * 1.2);
      });
    }
    let hits = 0;
    this.striking = false;
    for (const e of this.foes()) {
      const dx = e.position.x - px, dz = e.position.z - pz, d = Math.hypot(dx, dz) || 1;
      if (hitFn(e, dx / d, dz / d)) hits++;
      if (e.alive) {
        this.eternal(e, p, 0);
        if (!e.data.boss && e.vel) e.vel.set(dx / d, 0, dz / d).multiplyScalar(G.final.push);
      }
      for (let j = 0; j < 4; j++) this.flame(e.position.x + (Math.random() - 0.5), e.position.z + (Math.random() - 0.5), 1.8, 0.2);
      this.field(p, e.position.x, e.position.z, G.ground.r);
    }
    c.text.add('Explosão do Gênio!', p.position, 'big', 3.6);
    this.log({ type: 'genieBoom', hits });
    return hits;
  }
  delayed(t, fn) { (this.later || (this.later = [])).push({ t, fn }); }

  // ---------- Teleporte em chamas (rolamento) ----------
  blink(p) {
    const wd = this.c.world, B = G.blink;
    if (p.ctl) p.ctl.moveDir(p.dodgeDir);
    if (p.dodgeDir.lengthSq() === 0) p.dodgeDir.set(Math.sin(p.facing), 0, Math.cos(p.facing)); else p.dodgeDir.normalize();
    const dx = p.dodgeDir.x, dz = p.dodgeDir.z, x0 = p.position.x, z0 = p.position.z, r = p.hero.radius * 0.8;
    let x = x0, z = z0;
    for (let s = 0.25; s <= B.dist + 1e-6; s += 0.25) {
      const nx = x0 + dx * s, nz = z0 + dz * s;
      if (wd && wd.blocked(nx, nz, r)) break;
      x = nx; z = nz;
    }
    p.position.x = x; p.position.z = z;
    if (wd) wd.resolveCircle(p.position, p.hero.radius);
    // Some numa explosão de fogo e reaparece em outra.
    for (const [px, pz, out] of [[x0, z0, true], [p.position.x, p.position.z, false]]) {
      this.fx.pillar(px, pz, 6, 1.4, out ? FIRE : HOT, 0.4);
      this.fx.flare(v3(px, 1.4, pz), 3.4, out ? FIRE : WHITE, 0.3);
      this.fx.shock(px, pz, B.r * 2, FIRE, 0.4);
      this.fx.embers(v3(px, 1, pz), 12, 0.8, HOT, 4);
      for (let j = 0; j < 5; j++) this.flame(px + (Math.random() - 0.5) * 1.6, pz + (Math.random() - 0.5) * 1.6, 1.4);
      this.field(p, px, pz, G.ground.r * 1.15);
      // Quem estiver perto pega fogo (sem dano direto).
      for (const e of this.foes()) {
        const ex = e.position.x - px, ez = e.position.z - pz, d = Math.hypot(ex, ez) || 1;
        if (d > B.r + e.data.radius) continue;
        this.eternal(e, p, 0);
        if (!e.data.boss && e.vel) e.vel.set(ex / d, 0, ez / d).multiplyScalar(B.push);
      }
    }
    const n = Math.max(2, Math.round(Math.hypot(p.position.x - x0, p.position.z - z0) / 0.9));
    for (let i = 1; i < n; i++) { const k = i / n; this.flame(x0 + (p.position.x - x0) * k, z0 + (p.position.z - z0) * k, 0.9, 0.5); }
    p.facing = Math.atan2(dx, dz); p.group.rotation.y = p.facing;
    p.iframes = Math.max(p.iframes || 0, B.iframes);
    p.combo = 0; p.queued = false; p.clearRoll(); p.setGlow(0);
    if (p.state !== 'idle' && p.state !== 'run') p.setState('idle');
    p.anim.play(p.hero.anims.idle, { fade: 0.08 });
    p.dodgeCooldown = p.hero.dodge.cooldown;
    audio.play('fireRoar', p.position.x, p.position.z, { v: 0.6 }); audio.play('boom', x0, z0, { v: 0.4 });
    if (p.onDodge) { p.onDodge(p, 'start'); p.onDodge(p, 'end'); }
    this.log({ type: 'genieBlink', d: Math.hypot(p.position.x - x0, p.position.z - z0) });
    return true;
  }

  // ---------- Cena de entrada ----------
  canIntro(p) {
    return !p.genie && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    p.genie = { phase: 'intro', t: 0, step: 0 };
    p.enterCine();
    p.anim.play('Ranged_Magic_Summon', { once: true, fade: 0.15, restart: true, speed: 0.5 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); }
    audio.play('fireRoar', p.position.x, p.position.z); audio.play('spell', p.position.x, p.position.z);
    this.log({ type: 'genieBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, px = p.position.x, pz = p.position.z;
    const T1 = I.spiral, T2 = T1 + I.grow, T3 = T2 + I.after;
    // 1) Espiral de fogo subindo em volta da Maga.
    if (m.t < T1 + 0.3) {
      const k = m.t / T1;
      for (let i = 0; i < 3; i++) {
        const a = m.t * 9 + i * 2.1, r = 2.2 - 1.2 * Math.min(1, k);
        if (Math.random() < dt * 30) this.flame(px + Math.sin(a) * r, pz + Math.cos(a) * r, 0.8 + k, 0.1 + ((m.t * 2 + i) % 3));
      }
      if (Math.random() < dt * 10) this.fx.embers(v3(px, 0.5, pz), 3, 1.6, HOT, 5);
    }
    // 2) O cajado estoura em chamas e ela começa a crescer.
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      const tip = v3(px + Math.sin(p.facing) * 0.4, 2.0, pz + Math.cos(p.facing) * 0.4);
      this.fx.flare(tip, 5, WHITE, 0.4);
      this.fx.embers(tip, 26, 1.2, HOT, 6);
      c.vfx.burst(tip, FIRE);
      dress(p);
      audio.play('boom', px, pz, { v: 0.7 }); audio.play('fireSpit', px, pz);
      if (this.mine(p)) this.ui.flash();
      this.log({ type: 'genieStaff' });
    }
    if (m.step >= 1) lookTick(p, dt, ease(clamp01((m.t - T1) / I.grow)), this.fx);
    // 3) Pronta: onda de fogo empurra e deixa tontos (sem dano), título.
    if (m.step === 1 && m.t >= T2) {
      m.step = 2;
      this.fx.shock(px, pz, I.r * 2, FIRE, 0.8);
      this.fx.shock(px, pz, I.r * 1.2, HOT, 0.5, 0.2);
      this.fx.pillar(px, pz, 12, 2.6, HOT, 0.6);
      c.vfx.burst(p.position, HOT);
      c.cam.shake(0.8);
      audio.play('boom', px, pz); audio.play('fireRoar', px, pz);
      for (const o of this.foes()) {
        const dx = o.position.x - px, dz = o.position.z - pz, d = Math.hypot(dx, dz) || 1;
        if (d > I.r) continue;
        if (!o.data.boss) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
        o.daze(o.data.boss ? 0.5 : I.daze);
      }
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; this.flame(px + Math.sin(a) * 3, pz + Math.cos(a) * 3, 2.2); }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('Gênio de Fogo', 'A CHAMA ETERNA · LENDÁRIA'); }
      this.log({ type: 'genieRise' });
    }
    if (m.t >= T3) {
      m.phase = 'play';
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.owner = null; }
      p.rebuildHero(); // ganha o golpe final no combo
      this.log({ type: 'genieReady' });
    }
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    if (this.later && this.later.length) {
      for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; l.t -= dt; if (l.t <= 0) { this.later.splice(i, 1); l.fn(); } }
    }
    for (const p of c.players) {
      if (!genieOn(p)) { if (p.genie || p.genieLook) genieReset(p); continue; }
      if (!p.genie) {
        if (this.canIntro(p)) { p.genieWait = (p.genieWait || 0) + dt; if (p.genieWait >= I.wait) { p.genieWait = 0; this.startIntro(p); } } else p.genieWait = 0;
        continue;
      }
      if (p.genie.phase === 'intro') { this.introTick(p, p.genie, dt); continue; }
      if (p.genieLook && p.genieLook.model !== p.model) { const o = p.genieLook; for (const x of [o.swirlG, o.light]) if (x && x.parent) x.parent.remove(x); p.genieLook = null; } // modelo novo
      if (!p.genieLook) dress(p); // (ex.: herói refeito)
      lookTick(p, dt, 1, this.fx);
      if (!p.hero.combo.some((s) => s.cast && s.cast.type === 'genieBoom')) p.rebuildHero();
    }
    this.fieldsTick(dt);
    this.burnersTick(dt);
  }
  clear() {
    while (this.fields.length) this.dropField(0);
    this.later = [];
  }
}
