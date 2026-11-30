// A Fera da Lua de Sangue (lendária das Garras, 30/11/2026): combat.wolf = WolfKit. Números em l1bless.js (L1.wolf).
// Uma lua vermelha nasce e o Ladino vira lobisomem (visual em wolflook.js). As garras rasgam em leque e todo golpe faz sangrar;
// o sangue enche a Lua de Sangue; lua cheia + inimigos na sala = uivo (sala vermelha, todos tontos e sangrando) e frenesi de 6 s
// (ataque e movimento mais rápidos, cura a cada golpe). No fim do frenesi vem o Banquete: todos os inimigos da sala morrem
// (chefe perde 40% da vida máxima). Rolamento = bote que derruba quem estiver no caminho.
// Decisões do dono: dura o resto da partida; 1,5×; todas as bênçãos das Garras continuam valendo; chefe −40% na lua cheia.
// A épica Lua Cheia (Garras) não aparece mais depois desta; se já tinha, a lua dela some e a Lua de Sangue enche 1,5× mais rápido.
// Ganchos: player.js (rebuildHero/setHero/setWeapon → applyWolf; startDodge → wolfStartDodge; wolfReset nos 3 resets; atkSpeed e
// moveMul × wolfAtkMul/wolfMoveMul), combat.js (tick, clear, damageEnemy → onHit, killed → onKill), e2kit.js (Lua Cheia
// desligada), blessings.js (épica não aparece), main.js (Backspace).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { isClaw } from './clawkit.js';
import { knockDown } from './axekit3.js';
import { BLOOD, BLOOD2, dress, undress, lookTick, blood, stain, WolfUi } from './wolflook.js';

const Wf = L1.wolf, I = Wf.intro, F = Wf.frenzy, B = Wf.pounce;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - (1 - k) ** 3;
let C = null;

export const wolfOn = (p) => !!(W(p).wolfForm && isClaw(p));
const wolfLive = (p) => wolfOn(p) && p.wolf && p.wolf.phase === 'play';
const frenzyOn = (p) => wolfLive(p) && p.wolf.frenzy > 0;
export const wolfAtkMul = (p) => (frenzyOn(p) ? 1 + F.atk : 1);
export const wolfMoveMul = (p) => (frenzyOn(p) ? 1 + F.move : 1);

// Garras da fera: mesmos 5 golpes, alcance e leque maiores, dano ×1,6 e todo golpe faz sangrar (o 5º soma 2).
export function applyWolf(p) {
  if (!wolfLive(p)) return;
  const h = p.hero;
  if (h.wolfed) return;
  h.wolfed = true;
  h.attackRange = Wf.range; h.attackArc = Wf.arc;
  h.combo = h.combo.map((s) => (s.throw || s.cast ? s : { ...s, damage: Math.round(s.damage * Wf.dmg), bleed: { stacks: (s.bleed ? s.bleed.stacks : 0) + 1 }, wolfSwing: true }));
}
export function wolfStartDodge(p) {
  if (!wolfLive(p) || !C) return false;
  return C.pounce(p);
}
export function wolfReset(p) {
  if (!p) return;
  if (p.wolf && (p.wolf.phase === 'intro' || p.wolf.howl || p.wolf.leap) && p.state === 'cine') p.exitCine();
  if (C && C.mine(p)) { if (C.ui.owner === p || (p.wolf && p.wolf.howl)) C.c.cam.setCine(1); C.ui.clearAll(); C.ui.meterSet(null); C.ui.owner = null; }
  p.wolfHowlOpen = false;
  undress(p);
  p.wolf = null;
}

const POUNCE_STEP = { damage: B.dmg, heavy: false, eleFx: true, wolfPounce: true, bleed: { stacks: 1 } }; // vem do alto: passa pelo escudo

export class WolfKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new WolfUi();
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.yeti && !e.skullKing && !e.ally && !e.pupMar); }
  fill(p, n) {
    const m = p.wolf;
    if (!m || m.frenzy > 0 || m.howl || m.feast) return;
    m.moon = Math.min(Wf.moon.max, m.moon + n * (W(p).e2Lua ? Wf.moon.epic : 1));
  }

  // ---------- Golpes (combat.damageEnemy, depois do sangramento) ----------
  onHit(p, e, step, died) {
    if (!wolfLive(p) || !(step.wolfSwing || step.wolfPounce)) return;
    const at = e.position;
    blood(this.c.vfx, at.x, 1.1 * ((e.data && e.data.scale) || 1), at.z, died ? 10 : 4, died ? 5 : 3);
    if (Math.random() < 0.35) stain(this.c.vfx, at.x + (Math.random() - 0.5), at.z + (Math.random() - 0.5), 0.5 + Math.random() * 0.5);
    this.fill(p, Wf.moon.hit);
    if (p.wolf.frenzy > 0 && p.wolf.healSeq !== p.swingSeq) { // cura 1 vez por golpe (não por inimigo)
      p.wolf.healSeq = p.swingSeq;
      if (p.hp < p.maxHp) { p.heal(F.heal); this.c.text.add(`+${F.heal}`, p.position, 'heal', 2.6); }
    }
  }
  // combat.killed: inimigo sangrando que morre enche mais a lua (vai para a fera mais perto).
  onKill(e) {
    if (!e || !(e.bleedStacks > 0) || e.wolfFeast) return;
    let best = null, bd = 1e9;
    for (const p of this.c.players) {
      if (!wolfLive(p) || p.state === 'dead') continue;
      const d = Math.hypot(p.position.x - e.position.x, p.position.z - e.position.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return;
    this.fill(best, Wf.moon.kill);
    blood(this.c.vfx, e.position.x, 1, e.position.z, 8, 4);
    stain(this.c.vfx, e.position.x, e.position.z, 1.1);
  }
  // Rastro vermelho do leque das garras.
  onSwing(p, step, range, arc) {
    if (!wolfLive(p) || !step.wolfSwing) return;
    const half = Math.min(Math.PI, arc), c = this.c;
    c.vfx.sector(p.position, p.facing, range, half, p.wolf.frenzy > 0 ? BLOOD2 : BLOOD);
    for (const off of [-0.18, 0, 0.18]) this.clawMark(p.position.x + Math.sin(p.facing) * range * 0.7, p.position.z + Math.cos(p.facing) * range * 0.7, p.facing + Math.PI / 2 + off, range * 0.5);
  }
  // Três riscos de garra (somem rápido).
  clawMark(x, z, a, len) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, len).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: BLOOD2, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, 0.18, z); m.rotation.y = a;
    this.c.vfx.add(m, 0.32, (o, k) => { o.material.opacity = 0.85 * (1 - k); o.scale.set(1, 1, 1 + k * 0.4); });
  }

  // ---------- Bote (rolamento) ----------
  pounce(p) {
    const wd = this.c.world;
    if (p.ctl) p.ctl.moveDir(p.dodgeDir);
    if (p.dodgeDir.lengthSq() === 0) p.dodgeDir.set(Math.sin(p.facing), 0, Math.cos(p.facing)); else p.dodgeDir.normalize();
    const dx = p.dodgeDir.x, dz = p.dodgeDir.z, x0 = p.position.x, z0 = p.position.z, r = p.hero.radius * 0.8;
    let x = x0, z = z0;
    for (let s = 0.25; s <= B.dist + 1e-6; s += 0.25) {
      const nx = x0 + dx * s, nz = z0 + dz * s;
      if (wd && wd.blocked(nx, nz, r)) break;
      x = nx; z = nz;
    }
    p.facing = Math.atan2(dx, dz); p.group.rotation.y = p.facing;
    p.enterCine();
    p.wolf.leap = { t: 0, x0, z0, x1: x, z1: z, dx, dz, hit: new Set() };
    p.anim.play('Jump_Full_Long', { once: true, fade: 0.05, restart: true, speed: 1.6 });
    p.dodgeCooldown = p.hero.dodge.cooldown;
    audio.play('growl', x0, z0); audio.play('dodge', x0, z0);
    if (p.onDodge) p.onDodge(p, 'start');
    return true;
  }
  leapTick(p, dt) {
    const L = p.wolf.leap, c = this.c;
    L.t += dt;
    const k = clamp01(L.t / B.time);
    p.position.x = L.x0 + (L.x1 - L.x0) * k; p.position.z = L.z0 + (L.z1 - L.z0) * k;
    p.position.y = Math.sin(k * Math.PI) * B.h;
    if (Math.random() < dt * 30) blood(c.vfx, p.position.x, p.position.y + 1, p.position.z, 1, 1, 0.25);
    // Derruba e rasga quem estiver no caminho.
    for (const e of this.foes()) {
      if (L.hit.has(e)) continue;
      if (Math.hypot(e.position.x - p.position.x, e.position.z - p.position.z) > B.r + e.data.radius) continue;
      L.hit.add(e);
      const nx = -L.dz, nz = L.dx, side = (e.position.x - p.position.x) * nx + (e.position.z - p.position.z) * nz >= 0 ? 1 : -1;
      const res = c.damageEnemy(p, e, POUNCE_STEP, nx * side, nz * side);
      if (res === 'hit' && !e.data.boss) { if (!knockDown(e, L.dx, L.dz) && e.daze) e.daze(B.daze); }
    }
    if (k >= 1) {
      p.wolf.leap = null;
      p.position.y = 0;
      if (c.world) c.world.resolveCircle(p.position, p.hero.radius);
      p.exitCine(); p.iframes = Math.max(p.iframes, 0.25);
      this.fx.shock(p.position.x, p.position.z, 3.4, BLOOD, 0.35);
      blood(c.vfx, p.position.x, 0.3, p.position.z, 6, 3);
      c.cam.shake(0.25);
      audio.play('boom', p.position.x, p.position.z, { v: 0.3 });
      if (p.onDodge) p.onDodge(p, 'end');
      this.log({ type: 'wolfPounce', d: Math.hypot(p.position.x - L.x0, p.position.z - L.z0), hits: L.hit.size });
    }
  }

  // ---------- Lua cheia: uivo → frenesi → Banquete ----------
  howlStart(p) {
    const m = p.wolf, c = this.c;
    m.howl = { t: 0 };
    p.enterCine(); p.wolfHowlOpen = true;
    if (this.mine(p)) c.cam.setCine(0.72);
    p.anim.play('Cheering', { once: true, fade: 0.12, restart: true, speed: 0.9 });
    audio.play('howl', p.position.x, p.position.z, { v: 1.2 });
    c.cam.shake(0.5);
    if (this.mine(p)) { this.ui.moon(true); this.ui.blood(true); this.ui.flash(); this.ui.title('Lua de Sangue', 'A FERA UIVOU'); }
    const foes = this.foes();
    for (const e of foes) {
      if (e.daze) e.daze(e.data.boss ? 0.6 : Wf.howl.daze);
      e.bleedStacks = (e.bleedStacks || 0) + Wf.howl.bleed; e.bleedBy = p;
      c.text.add(`Sangramento ×${e.bleedStacks}`, e.position, 'bleed', 3.0);
      blood(c.vfx, e.position.x, 1.2, e.position.z, 5, 2);
    }
    for (let i = 0; i < 3; i++) this.fx.shock(p.position.x, p.position.z, 10 + i * 7, BLOOD, 0.5 + i * 0.15, i * 0.12);
    c.text.add('AUUUU!', p.position, 'big', 4.2);
    this.log({ type: 'wolfHowl', foes: foes.length });
  }
  howlTick(p, dt) {
    const m = p.wolf;
    m.howl.t += dt;
    if (m.howl.t < Wf.howl.t) return;
    m.howl = null; p.wolfHowlOpen = false;
    if (p.state === 'cine') p.exitCine();
    if (this.mine(p)) { this.ui.moon(false); this.ui.blood(false); this.ui.frenzy(true); }
    this.c.cam.setCine(1);
    m.frenzy = F.time;
    this.log({ type: 'wolfFrenzy' });
  }
  feast(p) {
    const m = p.wolf, c = this.c, px = p.position.x, pz = p.position.z;
    m.frenzy = 0; m.moon = 0;
    m.feast = { t: 0 };
    if (this.mine(p)) { this.ui.frenzy(false); this.ui.blood(true); this.ui.flash(); this.ui.title('Banquete', 'A LUA SE FARTOU'); }
    c.cam.shake(1.0);
    audio.play('boom', px, pz, { v: 0.6 }); audio.play('growl', px, pz, { v: 1.3 });
    let killed = 0, bosses = 0;
    for (const e of this.foes()) {
      if (!e.alive) continue;
      const dx = e.position.x - px, dz = e.position.z - pz, d = Math.hypot(dx, dz) || 1;
      blood(c.vfx, e.position.x, 1.2, e.position.z, 16, 6, 0.45);
      stain(c.vfx, e.position.x, e.position.z, 1.6);
      this.fx.pillar(e.position.x, e.position.z, 5, 0.8, BLOOD, 0.45);
      for (const off of [-0.3, 0, 0.3]) this.clawMark(e.position.x, e.position.z, Math.atan2(dx, dz) + Math.PI / 2 + off, 2.2);
      if (e.data.boss) {
        if (e.immune) continue;
        const dmg = Math.max(1, Math.round(e.maxHp * Wf.feast.boss));
        e.lastHitBy = p;
        const died = e.takeDamage(dmg, dx / d, dz / d, 0, true, true);
        c.text.add(String(dmg), e.position, 'crit', 3.4);
        bosses++;
        if (died && !e.alive) c.killed(e, dx / d, dz / d, p);
      } else {
        e.wolfFeast = true; e.noGrave = true; e.lastHitBy = p;
        e.hp = 0; e.die(); c.killed(e, dx / d, dz / d, p);
        killed++;
      }
    }
    c.text.add('Banquete!', p.position, 'big', 3.6);
    this.log({ type: 'wolfFeast', killed, bosses });
  }

  // ---------- Cena de entrada ----------
  canIntro(p) {
    return !p.wolf && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    p.wolf = { phase: 'intro', t: 0, step: 0, moon: 0, frenzy: 0 };
    if (p.e2s && p.e2s.beastT > 0) p.e2s.beastT = 0; // épica Lua Cheia no meio: acaba
    p.enterCine();
    p.anim.play('Hit_B', { fade: 0.15, restart: true, speed: 0.45 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); this.ui.moon(true); this.ui.blood(true); this.c.cam.setCine(0.72); }
    audio.play('growl', p.position.x, p.position.z, { v: 0.7 });
    this.log({ type: 'wolfBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, px = p.position.x, pz = p.position.z;
    const T1 = I.moon, T2 = T1 + I.grow, T3 = T2 + I.after;
    // 1) A lua vermelha nasce; o Ladino se contorce; respingos de sangue sobem do chão.
    if (m.t < T1 && Math.random() < dt * 14) blood(c.vfx, px + (Math.random() - 0.5) * 2, 0.2, pz + (Math.random() - 0.5) * 2, 1, 1.2, 0.3);
    // 2) Vira fera: pelo, cabeça de lobo, cresce.
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      dress(p);
      this.fx.flare(v3(px, 1.6, pz), 5, BLOOD2, 0.35);
      blood(c.vfx, px, 1.4, pz, 20, 5);
      audio.play('growl', px, pz, { v: 1.1 });
      if (this.mine(p)) this.ui.flash();
      p.anim.play('Crouching', { fade: 0.2, restart: true, speed: 0.8 });
      this.log({ type: 'wolfTurn' });
    }
    if (m.step >= 1) lookTick(p, dt, ease(clamp01((m.t - T1) / I.grow)), 0.6);
    // 3) Uiva para a lua: onda empurra e deixa tontos (sem dano), título.
    if (m.step === 1 && m.t >= T2) {
      m.step = 2; p.wolfHowlOpen = true;
      p.anim.play('Cheering', { once: true, fade: 0.15, restart: true, speed: 0.8 });
      this.fx.shock(px, pz, I.r * 2, BLOOD, 0.8);
      this.fx.shock(px, pz, I.r * 1.2, 0x3a0008, 0.5, 0.15);
      c.cam.shake(0.7);
      audio.play('howl', px, pz); audio.play('boom', px, pz, { v: 0.5 });
      for (const o of this.foes()) {
        const dx = o.position.x - px, dz = o.position.z - pz, d = Math.hypot(dx, dz) || 1;
        if (d > I.r) continue;
        if (!o.data.boss && o.vel) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
        if (o.daze) o.daze(o.data.boss ? 0.5 : I.daze);
      }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('A Fera da Lua de Sangue', 'O UIVO VERMELHO · LENDÁRIA'); }
      this.log({ type: 'wolfRise' });
    }
    if (m.t >= T3) {
      m.phase = 'play'; p.wolfHowlOpen = false;
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.moon(false); this.ui.blood(false); this.ui.owner = null; this.c.cam.setCine(1); }
      p.rebuildHero();
      p.anim.play(p.hero.anims.idle, { fade: 0.2 });
      this.log({ type: 'wolfReady' });
    }
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    for (const p of c.players) {
      if (!wolfOn(p)) { if (p.wolf || p.wolfLook) wolfReset(p); continue; }
      if (!p.wolf) {
        if (this.canIntro(p)) { p.wolfWait = (p.wolfWait || 0) + dt; if (p.wolfWait >= I.wait) { p.wolfWait = 0; this.startIntro(p); } } else p.wolfWait = 0;
        continue;
      }
      const m = p.wolf;
      if (m.phase === 'intro') { this.introTick(p, m, dt); continue; }
      if (p.wolfLook && p.wolfLook.model !== p.model) { const o = p.wolfLook; for (const x of [o.aura, o.light]) if (x && x.parent) x.parent.remove(x); p.wolfLook = null; } // modelo novo
      if (!p.wolfLook) dress(p);
      if (!p.hero.wolfed) p.rebuildHero();
      if (p.state === 'dead' && (m.leap || m.howl || m.frenzy > 0)) { m.leap = null; m.howl = null; p.wolfHowlOpen = false; m.frenzy = 0; if (this.mine(p)) { this.ui.frenzy(false); this.ui.blood(false); this.ui.moon(false); c.cam.setCine(1); } }
      if (m.leap) this.leapTick(p, dt);
      if (m.howl) this.howlTick(p, dt);
      else if (m.frenzy > 0) {
        m.frenzy -= dt;
        if (Math.random() < dt * 10) blood(c.vfx, p.position.x + (Math.random() - 0.5), 0.8 + Math.random(), p.position.z + (Math.random() - 0.5), 1, 1, 0.25);
        if (m.frenzy <= 0) this.feast(p);
      } else if (!m.feast && !m.leap && m.moon >= Wf.moon.max && p.state !== 'dead' && p.state !== 'cine' && this.foes().length) this.howlStart(p);
      if (m.feast) { m.feast.t += dt; if (m.feast.t >= Wf.feast.t) { m.feast = null; if (this.mine(p)) this.ui.blood(false); this.log({ type: 'wolfFeastEnd' }); } }
      lookTick(p, dt, 1, m.frenzy > 0 || m.howl ? 1 : 0);
      if (this.mine(p)) {
        const v = m.frenzy > 0 ? m.frenzy / F.time : m.howl ? 1 : m.moon / Wf.moon.max;
        this.ui.meterSet(v, m.frenzy > 0 ? `Frenesi ${Math.ceil(m.frenzy)} s` : m.howl ? 'Lua de Sangue!' : `Lua de Sangue ${Math.floor(v * 100)}%`);
      }
    }
  }
  clear() {
    // Sala nova: a lua continua cheia como estava; um bote no meio termina no lugar.
    for (const p of this.c.players) if (p.wolf && p.wolf.leap) { p.wolf.leap = null; p.position.y = 0; if (p.state === 'cine') p.exitCine(); }
  }
}
