// Câmara dos Jarros de Alma, Fosso dos Ossos (Montes de Ossos) e Capela das Velas Negras — andar 2, 14/12.
import * as THREE from 'three';
import { audio } from './audio.js';
import { glow, model, solid, unsolid, hittable, spawnFoe, rand, setGhost } from './necro_kit.js';

// ---------- Jarros de Alma ----------
// Jarros roxos com uma alma brilhando dentro. Quebrar (qualquer golpe, magia ou flecha) solta a alma:
// 60% alma boa (voa até o herói e cura 10), 40% um Espectro inimigo (rápido, fraco, meio transparente).
// Depois que a sala é limpa, os jarros que sobraram só curam.
export const JAR = { heal: 10, good: 0.6, color: 0xb050ff, goodColor: 0x9dffc8 };

const urnGeo = new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.42, 0.14], [0.53, 0.5], [0.5, 0.86], [0.32, 1.08], [0.26, 1.2], [0.36, 1.28], [0.32, 1.34], [0, 1.34]]
  .map(([x, y]) => new THREE.Vector2(x, y)), 16);
const urnMat = new THREE.MeshStandardMaterial({ color: 0x4a2766, roughness: 0.45, metalness: 0.15 });
const bandMat = new THREE.MeshStandardMaterial({ color: 0xc89a3a, roughness: 0.4, metalness: 0.6 });
const bandGeo = new THREE.TorusGeometry(0.52, 0.035, 6, 20);

export class Jars {
  constructor(ctx) {
    this.ctx = ctx;
    this.souls = [];
    this.list = ctx.room.jars.map(([x, z]) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = Math.random() * Math.PI * 2;
      const urn = new THREE.Mesh(urnGeo, urnMat);
      urn.scale.setScalar(1.15);
      const band = new THREE.Mesh(bandGeo, bandMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.62;
      band.scale.setScalar(1.12);
      const soul = glow(JAR.color, 0.9, 0.7);
      soul.position.y = 1.62;
      g.add(urn, band, soul);
      ctx.group.add(g);
      const j = { x, z, g, soul, rect: solid(ctx, x, z, 0.5, 0.5), broken: false, seed: Math.random() * 9 };
      hittable(ctx, x, z, 0.65, (by) => this.smash(j, by), 'jar');
      return j;
    });
  }

  smash(j, by) {
    if (j.broken) return;
    const C = this.ctx;
    j.broken = true;
    j.g.visible = false;
    unsolid(C, j.rect);
    const at = new THREE.Vector3(j.x, 0.7, j.z);
    C.vfx.sparks(at, 0x8a5aa8, 14);
    C.vfx.dust(at, new THREE.Vector3(0, 0, 0), 6);
    audio.play('clang', j.x, j.z);
    if (!C.live || Math.random() < JAR.good) {
      const s = glow(JAR.goodColor, 1.1, 0.95);
      s.position.copy(at);
      C.group.add(s);
      const to = by && by.hero && by.state !== 'dead' ? by : C.combat.nearestPlayer(j.x, j.z);
      this.souls.push({ s, to, t: 0 });
      C.text.add('Alma boa!', new THREE.Vector3(j.x, 0, j.z), 'heal', 3);
    } else {
      const e = spawnFoe(C, 'specter', j.x, j.z, { awake: false });
      e.noGrave = true;
      setGhost(e, 0.55);
      C.vfx.smoke(at, JAR.color, 12);
      C.text.add('Um espectro!', new THREE.Vector3(j.x, 0, j.z), 'crit', 3);
    }
  }

  update(dt) {
    const C = this.ctx, t = performance.now() / 1000;
    for (const j of this.list) if (!j.broken) j.soul.material.opacity = 0.45 + 0.3 * Math.sin(t * 3 + j.seed);
    for (let i = this.souls.length - 1; i >= 0; i--) {
      const s = this.souls[i];
      s.t += dt;
      const p = s.to.position, dx = p.x - s.s.position.x, dz = p.z - s.s.position.z, d = Math.hypot(dx, dz);
      const step = Math.min(d, (6 + s.t * 14) * dt);
      s.s.position.x += (dx / (d || 1)) * step;
      s.s.position.z += (dz / (d || 1)) * step;
      s.s.position.y = 1.2 + Math.sin(s.t * 10) * 0.15;
      if (d < 0.5 || s.t > 3) {
        if (s.to.state !== 'dead') { const h = s.to.heal(JAR.heal); if (h) C.text.add(`+${h}`, s.to.position, 'heal'); }
        C.vfx.sparks(s.s.position.clone(), JAR.goodColor, 10);
        C.group.remove(s.s);
        this.souls.splice(i, 1);
      }
    }
    // Espectros: continuam meio transparentes (o tremido do ar).
    for (const e of C.combat.enemies) if (e.type === 'specter' && e.alive) setGhost(e, 0.5 + 0.08 * Math.sin(t * 7 + e.id));
  }
}

// ---------- Montes de Ossos ----------
// Montes de ossos espalhados pelo chão. O monte em que nenhum herói chega perto (3,2) vai juntando força: treme e
// brilha, e em 9 s levanta como um Lacaio (no máximo 2 de pé ao mesmo tempo). Golpear espalha os ossos (zera a
// contagem; voltam a se juntar em 6 s). O monte que levantou volta a se formar 18 s depois.
export const PILE = { rise: 9, near: 3.2, warnAt: 5.5, regather: 6, reform: 18, maxUp: 2, color: 0xb050ff };
const BONES = ['props/crypt/bone_A.gltf', 'props/crypt/bone_B.gltf', 'props/crypt/bone_C.gltf', 'props/crypt/skull.gltf', 'props/crypt/ribcage.gltf', 'props/crypt/bone_A.gltf', 'props/crypt/bone_C.gltf'];

export class BonePiles {
  constructor(ctx) {
    this.ctx = ctx;
    this.list = ctx.room.piles.map(([x, z]) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const parts = BONES.map((path, i) => {
        const a = (i / BONES.length) * Math.PI * 2 + Math.random() * 0.6, r = i === 3 ? 0 : 0.35 + Math.random() * 0.5;
        const o = model(path, Math.sin(a) * r, path.includes('bone') ? 0.12 + Math.random() * 0.2 : 0, Math.cos(a) * r, Math.random() * 360, path.includes('skull') ? 0.8 : 1);
        o.rotation.x = path.includes('bone') ? (Math.random() - 0.5) * 0.8 : 0;
        g.add(o);
        return { o, home: o.position.clone(), dir: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)) };
      });
      const gl = glow(PILE.color, 2.4, 0);
      gl.position.y = 0.7;
      g.add(gl);
      ctx.group.add(g);
      const pl = { x, z, g, gl, parts, state: 'idle', meter: Math.random() * 3, t: 0 };
      hittable(ctx, x, z, 1.1, () => this.hit(pl), 'bones');
      return pl;
    });
  }

  hit(pl) {
    const C = this.ctx;
    if (pl.state !== 'idle') return;
    pl.state = 'scattered';
    pl.t = PILE.regather;
    pl.meter = 0;
    pl.gl.material.opacity = 0;
    C.vfx.dust(new THREE.Vector3(pl.x, 0.3, pl.z), new THREE.Vector3(0, 0, 0), 8);
    audio.play('clang', pl.x, pl.z);
    C.text.add('Espalhou!', new THREE.Vector3(pl.x, 0, pl.z), 'block', 2.4);
  }

  update(dt) {
    const C = this.ctx;
    this.up = (this.up || []).filter((e) => e.alive);
    for (const pl of this.list) {
      if (pl.state === 'idle') {
        const near = C.players.some((p) => Math.hypot(p.position.x - pl.x, p.position.z - pl.z) < PILE.near);
        if (C.fighting) pl.meter = near ? Math.max(0, pl.meter - dt * 2) : pl.meter + dt;
        const k = Math.max(0, (pl.meter - PILE.warnAt) / (PILE.rise - PILE.warnAt));
        pl.gl.material.opacity = C.live ? k * 0.8 : 0;
        for (const pt of pl.parts) pt.o.position.set(pt.home.x + (Math.random() - 0.5) * 0.12 * k, pt.home.y + Math.random() * 0.1 * k, pt.home.z + (Math.random() - 0.5) * 0.12 * k);
        if (pl.meter >= PILE.rise && this.up.length >= PILE.maxUp) pl.meter = PILE.rise; // espera um dos que levantaram cair
        else if (pl.meter >= PILE.rise && C.live) {
          pl.state = 'gone';
          pl.t = PILE.reform;
          pl.g.visible = false;
          const e = spawnFoe(C, 'minion', pl.x, pl.z);
          this.up.push(e);
          C.vfx.smoke(new THREE.Vector3(pl.x, 0.3, pl.z), PILE.color, 10);
          C.text.add('Os ossos se levantaram!', e.position, 'crit', 3);
        }
      } else if (pl.state === 'scattered') {
        pl.t -= dt;
        const out = Math.min(1, (PILE.regather - pl.t) / 0.35), back = pl.t < 1.5 ? 1 - pl.t / 1.5 : 0;
        const k = out * (1 - back);
        for (const pt of pl.parts) pt.o.position.set(pt.home.x + pt.dir.x * 1.8 * k, pt.home.y, pt.home.z + pt.dir.z * 1.8 * k);
        if (pl.t <= 0) pl.state = 'idle';
      } else if (pl.state === 'gone' && (pl.t -= dt) <= 0) {
        pl.state = 'idle';
        pl.meter = 0;
        pl.g.visible = true;
        for (const pt of pl.parts) pt.o.position.copy(pt.home);
      }
    }
  }
}

// ---------- Velas da Escuridão ----------
// Sala bem escura: a luz vem de 5 altares de velas e da lanterna do herói. Inimigo longe de qualquer luz
// fica quase invisível. Ficar encostado numa vela apagada (0,35 s) acende. De tempos em tempos um sopro gelado
// apaga uma vela acesa longe dos heróis (sempre sobram pelo menos 2 acesas).
export const CANDLE = { power: 18, range: 13, litR: 7.5, heroR: 3.6, touch: 1.9, touchT: 0.35, blow: [10, 14], keep: 2, dark: 0.12, hidden: 0.08, color: 0xc28aff };

export class Candles {
  constructor(ctx) {
    this.ctx = ctx;
    const b = ctx.built;
    b.darkness = CANDLE.dark;
    this.blowT = rand(...CANDLE.blow);
    const lights = b.torches.map((tc) => tc.light);
    this.list = ctx.room.candles.map(([x, z], i) => {
      ctx.group.add(model('props/crypt/shrine_candles.gltf', x, 0, z, 0));
      const fl = glow(0xffb0ff, 1.3, 0.9);
      fl.position.set(x, 2.0, z);
      ctx.group.add(fl);
      solid(ctx, x, z, 0.55, 0.55);
      const light = lights[i];
      light.position.set(x, 2.6, z);
      light.color.setHex(CANDLE.color);
      light.distance = CANDLE.range;
      light.decay = 1.6;
      return { x, z, fl, light, lit: (ctx.room.lit || []).includes(i), touch: 0 };
    });
    this.lantern = lights[ctx.room.candles.length] || null; // a lanterna do herói (a 6ª luz)
    if (this.lantern) { this.lantern.color.setHex(0xe2c4ff); this.lantern.distance = 9; this.lantern.decay = 1.4; }
    for (const c of this.list) this.setLit(c, c.lit, true);
    this.hintT = 1.8;
  }

  setLit(c, on, quiet = false) {
    c.lit = on;
    c.fl.visible = on;
    c.light.intensity = on ? CANDLE.power : 0;
    if (quiet) return;
    const C = this.ctx, at = new THREE.Vector3(c.x, 2, c.z);
    if (on) { C.vfx.sparks(at, 0xffc0ff, 10); audio.play('spell', c.x, c.z); C.text.add('Vela acesa!', new THREE.Vector3(c.x, 0, c.z), 'heal', 3); }
    else { C.vfx.smoke(at, 0x8a7aa0, 8); audio.play('dodge', c.x, c.z); C.text.add('Um sopro apagou a vela!', new THREE.Vector3(c.x, 0, c.z), 'crit', 3); }
  }

  update(dt) {
    const C = this.ctx, t = performance.now() / 1000;
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) C.text.add('Encoste nas velas para acender!', C.combat.nearestPlayer(0, 0).position, 'block', 3.4);
    for (const c of this.list) {
      if (c.lit) { c.fl.scale.setScalar(1.25 + 0.1 * Math.sin(t * 11 + c.x)); c.light.intensity = CANDLE.power * (0.92 + 0.08 * Math.sin(t * 9 + c.z)); continue; }
      const near = C.players.some((p) => Math.hypot(p.position.x - c.x, p.position.z - c.z) < CANDLE.touch);
      c.touch = near ? c.touch + dt : 0;
      if (c.touch >= CANDLE.touchT) this.setLit(c, true);
    }
    // Lanterna do herói (o 1º herói vivo).
    const lead = C.players[0];
    if (this.lantern) {
      this.lantern.intensity = lead ? 7 : 0;
      if (lead) this.lantern.position.set(lead.position.x, 2.4, lead.position.z + 0.6);
    }
    // Sopro gelado.
    if (C.fighting && (this.blowT -= dt) <= 0) {
      this.blowT = rand(...CANDLE.blow);
      const lit = this.list.filter((c) => c.lit);
      const far = lit.filter((c) => !C.players.some((p) => Math.hypot(p.position.x - c.x, p.position.z - c.z) < 4.5));
      if (lit.length > CANDLE.keep && far.length) this.setLit(far[Math.floor(Math.random() * far.length)], false);
    }
    // Inimigos longe da luz quase somem.
    const lit = this.list.filter((c) => c.lit);
    for (const e of C.combat.enemies) {
      if (!e.alive || e.undead) continue;
      const seen = lit.some((c) => Math.hypot(c.x - e.position.x, c.z - e.position.z) < CANDLE.litR)
        || C.players.some((p) => Math.hypot(p.position.x - e.position.x, p.position.z - e.position.z) < CANDLE.heroR);
      const goal = seen ? 1 : CANDLE.hidden;
      const a = e._candleA ?? 1;
      const na = a + (goal - a) * Math.min(1, dt * 5);
      if (Math.abs(na - a) > 0.002 || e._candleA === undefined) { e._candleA = na; setGhost(e, na); }
    }
  }

  dispose() {
    this.ctx.built.darkness = null;
    for (const e of this.ctx.combat.enemies) if (e._candleA !== undefined && e.alive) { e._candleA = undefined; setGhost(e, 1); }
  }
}
