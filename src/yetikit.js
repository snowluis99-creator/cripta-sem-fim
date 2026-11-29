// Coração do Inverno (lendária do Cajado de Gelo, 29/11/2026): combat.yeti = YetiKit. Números em l1bless.js (L1.yeti).
// Todo ataque da Maga congela. Acertar um inimigo que JÁ estava congelado: ele estoura em gelo e vira um Yeti que luta
// do lado dela (morto-vivo da Maga com dados próprios, opts.data). Chefe não vira Yeti: leva um estouro de gelo e o gelo
// quebra (depois fica uns segundos sem congelar de novo).
// Decisões do dono: o Yeti fica até a vida dele acabar (os inimigos batem nele e ele passa de sala em sala com a vida que
// tinha); sem limite de Yetis; chefe = estouro de gelo.
// Visual do Yeti: o próprio esqueleto (mesmas animações) coberto por uma "pele" de pelo branco (cópia inflada da malha,
// presa ao mesmo esqueleto), chifres, olhos azuis e bafo gelado. Cena de entrada: nevasca em volta da Maga que congela a sala.
// Ganchos: magic.js (spellHit: yetiBefore / yetiAfter), undead.js (golpe, morte, não desmorona, cores),
// combat.js (tick, clear, chefe final não derruba os Yetis), player.js (yetiReset), main.js (Backspace).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { ENEMIES } from './enemies.js';
import { isIce } from './icekit.js';
import { MechFx } from './mechfx.js';
import { getGlowTexture } from './dungeon/builder.js';

const Y = L1.yeti, I = Y.intro;
const ICE = 0x8fe3ff, PALE = 0xe8f8ff, DEEP = 0x2f7dff;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
let C = null;

export const yetiOn = (p) => !!(W(p).yetiForm && isIce(p));

// Partida nova / outra arma: tira os Yetis e a cena.
export function yetiReset(p) {
  if (!p) return;
  if (p.yetis && C) for (const r of p.yetis) if (r.e && C.c.enemies.includes(r.e)) { r.e.yeti = null; r.e.undeadGone = true; if (r.e.alive) r.e.die(); r.e.group.visible = false; }
  if (p.yetiIntro && p.state === 'cine') p.exitCine();
  if (p.yetiIntro && p.yetiIntro.snow && C) C.c.vfx.scene.remove(p.yetiIntro.snow);
  p.yetis = null; p.yetiIntro = null; p.yetiDone = false; p.yetiWait = 0;
  if (C && C.ui.owner === p) { C.ui.letterbox(false); C.ui.owner = null; }
}

// ---------- Dados do Yeti (o esqueletinho por baixo, sem arma, sem salto) ----------
function yetiData() {
  const { leap, ...base } = ENEMIES.minion;
  return {
    ...base, name: 'Yeti', weapons: {}, voice: undefined, yeti: true,
    hp: Y.hp, damage: Y.dmg, radius: Y.radius, speed: Y.speed, walkAnimSpeed: 1.05, turnSpeed: 9, scale: Y.scale,
    attackRange: 2.8, contact: 0, knockback: 0.2, stagger: 0.12, staggerOnlyHeavy: true, cooldown: [0.7, 1.2],
    attack: { clip: 'Melee_2H_Attack_Chop', speed: 1.15, hit: 0.5, aim: 0.3, end: 0.88, reach: 3.0, arc: 130, lunge: 0.7, glow: false },
  };
}

// ---------- Visual: corpo de pelo montado nos ossos (o esqueleto por baixo fica escondido) ----------
// Bolas de pelo "desgrenhadas" presas em cada osso: mexem junto com as animações do esqueleto.
let FUR_GEO = null;
function furGeo() {
  if (FUR_GEO) return FUR_GEO;
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let m = seen.get(k);
    if (m == null) { m = 0.9 + Math.random() * 0.28; seen.set(k, m); } // tufos de pelo (mesmo ponto = mesmo tufo, sem buracos)
    p.setXYZ(i, p.getX(i) * m, p.getY(i) * m, p.getZ(i) * m);
  }
  g.computeVertexNormals();
  return (FUR_GEO = g);
}
// Prende obj no osso, posicionado em coordenadas do personagem (x lado, y altura, z frente) a partir do osso, sem depender dos eixos do osso.
function pinTo(group, bone, obj, x, y, z, rotY = 0, rotZ = 0) {
  group.updateMatrixWorld(true);
  const bp = bone.getWorldPosition(new THREE.Vector3());
  const local = group.worldToLocal(bp.clone()).add(v3(x, y, z));
  const wp = group.localToWorld(local);
  const gq = group.getWorldQuaternion(new THREE.Quaternion()), bq = bone.getWorldQuaternion(new THREE.Quaternion());
  const gs = group.getWorldScale(new THREE.Vector3()).x, bs = bone.getWorldScale(new THREE.Vector3()).x || 1;
  obj.position.copy(bone.worldToLocal(wp));
  obj.quaternion.copy(bq.invert().multiply(gq).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, rotZ))));
  obj.scale.multiplyScalar(gs / bs);
  bone.add(obj);
}
function dressYeti(u) {
  const model = u.model || u.group;
  const bones = {};
  model.traverse((o) => { if (o.isBone) bones[o.name.replace(/[^a-z]/gi, '').toLowerCase()] = o; if (o.isMesh) o.visible = false; });
  const fur = new THREE.MeshStandardMaterial({ color: 0xf2f6fb, emissive: 0x2a3440, roughness: 1, flatShading: true });
  const fur2 = new THREE.MeshStandardMaterial({ color: 0xd8e4ef, emissive: 0x222c38, roughness: 1, flatShading: true });
  const skin = new THREE.MeshStandardMaterial({ color: 0x7fa6c2, roughness: 0.75, flatShading: true });
  const ivory = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.55, flatShading: true });
  const dark = new THREE.MeshBasicMaterial({ color: 0x0b1a2c });
  u.bodyMats = [fur, fur2, skin]; // pisca ao apanhar e fica azul congelado como os outros
  const blob = (bone, mat, x, y, z, sx, sy, sz) => {
    const b = bones[bone]; if (!b) return null;
    const m = new THREE.Mesh(furGeo(), mat); m.scale.set(sx, sy, sz); m.castShadow = true;
    const h = new THREE.Group(); h.add(m);
    pinTo(u.group, b, h, x, y, z);
    return h;
  };
  // Tronco: barriga, peito largo e ombros peludos.
  blob('hips', fur2, 0, 0.1, 0.02, 0.36, 0.3, 0.32);
  blob('spine', fur, 0, 0.2, 0, 0.42, 0.34, 0.36);
  blob('chest', fur, 0, 0.04, -0.02, 0.5, 0.36, 0.4);
  blob('chest', fur2, 0.3, 0.12, -0.02, 0.22, 0.2, 0.22);
  blob('chest', fur2, -0.3, 0.12, -0.02, 0.22, 0.2, 0.22);
  // Braços compridos e grossos, punhos grandes.
  for (const [s, k] of [['l', 1], ['r', -1]]) {
    blob('upperarm' + s, fur, 0.13 * k, -0.01, 0, 0.2, 0.17, 0.17);
    blob('lowerarm' + s, fur, 0.14 * k, -0.01, 0, 0.21, 0.2, 0.2);
    const fist = blob('hand' + s, skin, 0.04 * k, -0.02, 0, 0.15, 0.14, 0.15);
    if (fist) for (let i = 0; i < 3; i++) { // garras
      const cl = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 5), ivory);
      cl.position.set(0.12 * k, -0.04, -0.07 + i * 0.07); cl.rotation.z = -1.4 * k;
      fist.add(cl);
    }
    blob('upperleg' + s, fur, 0, -0.1, 0, 0.17, 0.19, 0.17);
    blob('lowerleg' + s, fur2, 0, -0.06, 0.01, 0.15, 0.13, 0.15);
    blob('foot' + s, skin, 0, -0.08, 0.06, 0.14, 0.08, 0.22);
  }
  // Cabeça: bola de pelo, focinho azulado, boca com presas, olhos brilhando, chifres.
  const parts = { eyes: [], head: bones.head || null };
  const head = blob('head', fur, 0, 0.27, -0.02, 0.34, 0.31, 0.32);
  if (head) {
    const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); head.add(mesh); return mesh; };
    const face = add(new THREE.Mesh(furGeo(), skin), 0, -0.03, 0.2); face.scale.set(0.24, 0.2, 0.16);
    const mouth = add(new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), dark), 0, -0.11, 0.33); mouth.scale.set(0.12, 0.045, 0.03);
    for (const sx of [-1, 1]) {
      const fang = add(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 5), ivory), 0.07 * sx, -0.1, 0.35); fang.rotation.x = Math.PI;
      const brow = add(new THREE.Mesh(furGeo(), fur2), 0.09 * sx, 0.1, 0.26); brow.scale.set(0.09, 0.05, 0.06);
      const eye = add(new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbff6ff })), 0.085 * sx, 0.04, 0.33);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: 0x5fd0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
      g.scale.setScalar(0.3); eye.add(g); parts.eyes.push(g);
      const horn = new THREE.Group();
      const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.3, 6), ivory); h1.position.y = 0.13; horn.add(h1);
      const h2 = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), ivory); h2.position.set(0, 0.32, -0.05); h2.rotation.x = -0.6; horn.add(h2);
      horn.position.set(0.25 * sx, 0.16, -0.02); horn.rotation.z = -0.8 * sx;
      head.add(horn);
    }
  }
  // Cristais de gelo nas costas.
  const cm = new THREE.MeshStandardMaterial({ color: 0xa8e6ff, emissive: 0x1d6fb0, emissiveIntensity: 0.7, roughness: 0.2, flatShading: true, transparent: true, opacity: 0.92 });
  for (const [x, y, z, rz] of [[-0.22, 0.24, -0.36, -0.45], [0.22, 0.24, -0.36, 0.45], [0, 0.32, -0.4, 0], [-0.12, 0.05, -0.42, -0.2], [0.13, 0.02, -0.42, 0.25]]) {
    if (!bones.chest) break;
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), cm); cr.scale.set(0.7, 1.8, 0.7);
    const hd = new THREE.Group(); hd.add(cr);
    pinTo(u.group, bones.chest, hd, x, y, z, 0, rz);
  }
  u.yetiParts = parts;
}

export class YetiKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new YetiUi();
    this.striking = false;
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.data.phantom); }
  anyFoe() { return this.c.enemies.some((e) => e.alive && !e.undead && !e.data.phantom); }
  freeSpot(x, z, r) {
    const w = this.c.world;
    for (const k of [0, 0.9, 1.8, 2.7, 3.6]) for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + k, px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k;
      if (!w || !w.blocked || !w.blocked(px, pz, r)) return { x: px, z: pz };
      if (k === 0) break;
    }
    return { x, z };
  }

  // ---------- Ataques da Maga (magic.js, spellHit) ----------
  // Antes do dano. 'yeti' = virou Yeti (o golpe não faz mais nada); senão devolve o estado para o depois.
  before(p, e, nx, nz) {
    if (!yetiOn(p) || !e || !e.alive || e.undead || e.data.phantom) return null;
    const was = e.frozenT > 0;
    if (was && !e.data.boss && e.targetable) { this.convert(p, e); return 'yeti'; }
    return { was, boss: !!e.data.boss };
  }
  // Depois do dano: chefe congelado = estouro de gelo; todo mundo congela.
  after(p, e, st, nx, nz) {
    if (!st || !e) return;
    if (st.boss && st.was && e.alive) {
      const n = Math.max(1, Math.round(Y.burst.dmg * (p.stats.damageMul || 1)));
      this.c.bonusDamage(e, n, nx, nz, 'crit', p);
      e.frozenT = Math.min(e.frozenT, 0.01); // o gelo quebra (derrete no próximo quadro)
      e.yetiCd = Y.burst.cd;
      this.shatterFx(e.position.x, e.position.z, 1.3);
      this.c.text.add('Estouro de Gelo!', e.position, 'crit', 3.6);
      this.log({ type: 'yetiBurst', enemy: e, dmg: n });
      return;
    }
    if (!e.alive || !e.freeze || (e.yetiCd > 0)) return;
    e.freeze(Y.freeze * (e.data.boss ? Y.bossFreeze : 1), this.c);
  }

  // ---------- Inimigo congelado vira Yeti ----------
  convert(p, e) {
    const x = e.position.x, z = e.position.z, facing = e.facing;
    e.frozenT = 0; if (e.iceBlock) e.iceBlock.visible = false;
    e.noGrave = true; e.noUltCharge = false; e.yetiTurned = true;
    e.lastHitBy = p;
    e.die();
    this.c.killed(e, 0, 1, p); // conta como derrotado (a sala termina normalmente)
    e.group.visible = false;
    this.shatterFx(x, z, 1);
    const u = this.makeYeti(p, x, z, facing);
    u.setState('yetiRoar'); u.yetiT = 0;
    u.anim.play('Skeletons_Taunt', { once: true, restart: true, speed: 1.25, fade: 0.05 });
    this.c.text.add('Yeti!', u.position, 'heal', 3.6);
    audio.play('rexRoar', x, z, { v: 0.5 }); audio.play('bigShatter', x, z);
    this.log({ type: 'yetiMade', from: e.type, yetis: p.yetis.length });
    return u;
  }
  makeYeti(p, x, z, facing, hp) {
    const s = this.freeSpot(x, z, Y.radius);
    const u = this.c.spawn('minion', s.x, s.z, { awake: true, undead: p, data: yetiData(), facing });
    u.yeti = p; u.noGrave = true; u.noUltCharge = true; u.revived = true;
    if (hp) u.hp = Math.min(u.maxHp, hp);
    dressYeti(u);
    if (!p.yetis) p.yetis = [];
    let rec = p.yetis.find((r) => r.e === u);
    if (!rec) { rec = { e: u, hp: u.hp }; p.yetis.push(rec); }
    u.yetiRec = rec;
    return u;
  }
  shatterFx(x, z, k) {
    const pos = v3(x, 1.2, z);
    this.c.vfx.sparks(pos, PALE, Math.round(22 * k));
    this.c.vfx.sparks(pos, ICE, Math.round(16 * k));
    this.c.vfx.smoke(pos, 0xdff4ff, Math.round(10 * k));
    this.c.vfx.ice(pos, 1.6 * k, 0.9);
    this.fx.shock(x, z, 4.5 * k, ICE, 0.45);
    audio.play('iceWave', x, z);
  }

  // ---------- Golpe do Yeti (undead.js): dano fixo, deixa lento, crédito da Maga ----------
  hitFoe(u, o, dmg) {
    if (!o || !o.alive || o.undead || !o.targetable || o.immune) return;
    const p = u.yeti;
    const dx = o.position.x - u.position.x, dz = o.position.z - u.position.z, d = Math.hypot(dx, dz) || 1;
    o.provokedBy = u;
    if (!u.drewAggro) {
      u.drewAggro = true;
      for (const x of this.c.enemies) if (!x.undead && x.alive && !(x.provokedBy && x.provokedBy.alive)) x.provokedBy = u;
    }
    if (p && p.hero) o.lastHitBy = p;
    const n = Math.max(1, Math.round(dmg * (o.frozenT > 0 ? 2 : 1)));
    this.striking = true;
    try {
      const died = o.takeDamage(n, dx / d, dz / d, o.data.boss ? 0.5 : 5, true);
      this.c.text.add(String(n), o.position, 'crit', 2.6);
      this.c.vfx.sparks(v3(o.position.x, 1.2, o.position.z), PALE, 8);
      audio.play('hitHeavy', o.position.x, o.position.z);
      if (!died) o.slow = Math.max(o.slow || 0, Y.slow);
      this.log({ type: 'yetiHit', enemy: o, dmg: n, died });
      if (died) this.c.killed(o, dx / d, dz / d, p && p.hero ? p : null);
    } finally { this.striking = false; }
  }
  // Vida acabou (undead.js, undeadDied): estoura em gelo.
  onDeath(u) {
    const p = u.yeti;
    if (p && p.yetis) p.yetis = p.yetis.filter((r) => r.e !== u);
    this.shatterFx(u.position.x, u.position.z, 1.4);
    this.c.text.add('O Yeti derreteu…', u.position, 'say', 3.6);
    u.group.visible = false;
    this.log({ type: 'yetiDied', left: p && p.yetis ? p.yetis.length : 0 });
  }

  // ---------- Cena de entrada: nevasca que congela a sala ----------
  canIntro(p) {
    return !p.yetiDone && !p.yetiIntro && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    p.yetiDone = true;
    const m = (p.yetiIntro = { t: 0, step: 0, snow: null });
    p.enterCine();
    p.anim.play('Ranged_Magic_Summon', { once: true, fade: 0.15, restart: true, speed: 0.55 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); }
    // Flocos girando em volta da Maga.
    const N = 220, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3);
    m.flakes = [];
    for (let i = 0; i < N; i++) m.flakes.push({ a: Math.random() * Math.PI * 2, r: 0.8 + Math.random() * 3.2, y: Math.random() * 3.5, s: 2 + Math.random() * 3 });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.snow = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: this.c.vfx.sparkTex, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.snow.frustumCulled = false;
    this.c.vfx.scene.add(m.snow);
    audio.play('iceWave', p.position.x, p.position.z); audio.play('spell', p.position.x, p.position.z);
    this.log({ type: 'yetiBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, px = p.position.x, pz = p.position.z;
    const T1 = I.swirl, T2 = T1 + I.after;
    // Flocos: giram e se juntam (até T1), depois explodem para a sala inteira.
    if (m.snow) {
      const arr = m.snow.geometry.attributes.position.array;
      const out = m.t > T1 ? (m.t - T1) / I.after : 0;
      m.flakes.forEach((f, i) => {
        f.a += dt * f.s * (m.t < T1 ? 1 + m.t : 2);
        const r = m.t < T1 ? f.r * (1 - 0.45 * m.t / T1) : f.r * 0.55 + out * I.r * (0.4 + f.r / 4);
        arr[i * 3] = px + Math.sin(f.a) * r; arr[i * 3 + 1] = 0.2 + (f.y + m.t * 0.6) % 3.6; arr[i * 3 + 2] = pz + Math.cos(f.a) * r;
      });
      m.snow.geometry.attributes.position.needsUpdate = true;
      m.snow.material.opacity = m.t < T1 ? 0.95 : Math.max(0, 0.95 * (1 - out));
    }
    if (m.t < T1 && Math.random() < dt * 16) c.vfx.sparks(v3(px + (Math.random() - 0.5) * 3, 0.4 + Math.random() * 2.4, pz + (Math.random() - 0.5) * 3), Math.random() < 0.5 ? PALE : ICE, 2);
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      // Explosão de nevasca: congela a sala (sem dano); chefe congela pouco.
      this.fx.shock(px, pz, I.r * 2, ICE, 0.8);
      this.fx.shock(px, pz, I.r * 1.2, PALE, 0.5, 0.2);
      this.fx.flare(v3(px, 1.4, pz), 9, PALE, 0.4);
      c.vfx.burst(p.position, ICE);
      c.cam.shake(0.7);
      audio.play('boom', px, pz); audio.play('iceWave', px, pz);
      let n = 0;
      for (const o of this.foes()) {
        if (Math.hypot(o.position.x - px, o.position.z - pz) > I.r + o.data.radius) continue;
        o.freeze(Y.freeze * (o.data.boss ? Y.bossFreeze : 1), c); n++;
      }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('Coração do Inverno', 'O INVERNO DESPERTA · LENDÁRIA'); }
      this.log({ type: 'yetiBlizzard', frozen: n });
    }
    if (m.t >= T2) {
      if (m.snow) { c.vfx.scene.remove(m.snow); m.snow.geometry.dispose(); m.snow.material.dispose(); }
      p.yetiIntro = null;
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.owner = null; }
      this.log({ type: 'yetiReady' });
    }
  }

  // ---------- Sala nova: os Yetis vão junto, com a vida que tinham ----------
  newRoom(p) {
    const list = p.yetis || [];
    p.yetis = [];
    list.forEach((r, i) => {
      if (!(r.hp > 0)) return;
      const a = p.facing + Math.PI + (i - (list.length - 1) / 2) * 0.7;
      const d = 2.6 + 0.4 * (i % 3);
      const u = this.makeYeti(p, p.position.x + Math.sin(a) * d, p.position.z + Math.cos(a) * d, p.facing, r.hp);
      u.setState('yetiRoar'); u.yetiT = 0.4;
      u.anim.play('Skeletons_Taunt', { once: true, restart: true, speed: 1.4, fade: 0 });
      this.c.vfx.smoke(u.position, 0xdff4ff, 10);
      this.c.vfx.ring(v3(u.position.x, 0, u.position.z), ICE, 2);
    });
    if (p.yetis.length) { audio.play('iceWave', p.position.x, p.position.z); this.log({ type: 'yetiCarry', n: p.yetis.length }); }
  }
  // Sem inimigos: vão atrás da Maga.
  follow(p, u, dt, i) {
    const F = Y.follow;
    const dx = p.position.x - u.position.x, dz = p.position.z - u.position.z, d = Math.hypot(dx, dz);
    const free = u.state === 'chase' || u.state === 'yetiFollow';
    if (!free) return;
    const want = F.near + 0.6 * (i % 4);
    if (u.state === 'chase' && d > want + F.far) { u.setState('yetiFollow'); u.anim.play(u.data.anims.walk, { speed: 1.4, fade: 0.2 }); }
    if (u.state !== 'yetiFollow') return;
    if (d <= want) { u.setState('chase'); u.anim.play(u.data.anims.idle, { fade: 0.25 }); return; }
    const sp = u.data.speed * F.speed * dt;
    u.position.x += (dx / d) * Math.min(sp, d - want);
    u.position.z += (dz / d) * Math.min(sp, d - want);
    const ang = Math.atan2(dx, dz), da = Math.atan2(Math.sin(ang - u.facing), Math.cos(ang - u.facing));
    u.facing += da * Math.min(1, dt * 6);
    u.group.rotation.y = u.facing;
  }
  // Cores próprias (undead.js, undeadLook): olhos pulsando e bafo gelado.
  look(u) {
    const P = u.yetiParts;
    if (!P) return;
    const k = 0.7 + 0.3 * Math.sin(performance.now() / 220 + u.id);
    for (const g of P.eyes) g.material.opacity = 0.85 * k;
    if (P.head && Math.random() < 0.04) {
      const hp = P.head.getWorldPosition(new THREE.Vector3());
      hp.x += Math.sin(u.facing) * 0.55; hp.z += Math.cos(u.facing) * 0.55;
      this.c.vfx.smoke(hp, 0xeaf8ff, 1);
    }
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    for (const e of c.enemies) if (e.yetiCd > 0) e.yetiCd -= dt;
    for (const p of c.players) {
      if (!yetiOn(p)) { if (p.yetis || p.yetiIntro || p.yetiDone) yetiReset(p); continue; }
      if (p.yetiIntro) { this.introTick(p, p.yetiIntro, dt); continue; }
      if (!p.yetiDone) {
        if (this.canIntro(p)) { p.yetiWait = (p.yetiWait || 0) + dt; if (p.yetiWait >= I.wait) { p.yetiWait = 0; this.startIntro(p); } } else p.yetiWait = 0;
        continue;
      }
      const b = c.world && c.world.bounds;
      if (b && p.yetiBounds !== b) { const first = !p.yetiBounds; p.yetiBounds = b; if (!first) this.newRoom(p); }
      if (!p.yetis) continue;
      const foe = this.anyFoe();
      p.yetis.forEach((r, i) => {
        const u = r.e;
        if (!u || !c.enemies.includes(u) || !u.alive) return;
        r.hp = u.hp;
        if (u.state === 'yetiRoar') {
          u.yetiT += dt;
          if (u.yetiT >= 1.0) { u.setState('chase'); u.anim.play(u.data.anims.idle, { fade: 0.15 }); }
          return;
        }
        if (!foe) this.follow(p, u, dt, i);
        else if (u.state === 'yetiFollow') { u.setState('chase'); u.anim.play(u.data.anims.idle, { fade: 0.15 }); }
      });
    }
  }
  clear() {}
}

// ---------- Tela: faixas de cinema, clarão, título ----------
class YetiUi {
  constructor() { this.cine = null; this.owner = null; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#yeticine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#yeticine .dim { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(0,20,40,0) 22%, rgba(0,14,30,.8) 82%); opacity:0; transition:opacity .4s; }
#yeticine .bars::before, #yeticine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#yeticine .bars::before { top:0; } #yeticine .bars::after { bottom:0; }
#yeticine.on .dim { opacity:1; } #yeticine.on .bars::before, #yeticine.on .bars::after { height:9vh; }
#yeticine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#yeticine .title .t1 { font-size:clamp(32px, 7.4vw, 86px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#ffffff, #e2f6ff 35%, #7fd0ff 65%, #1f5fb8); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 18px rgba(120,210,255,.95)) drop-shadow(0 3px 0 #04152a); }
#yeticine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffd36a; text-shadow:0 1px 3px #000, 0 0 10px #ffb030; }
#yeticine .title.go { animation:yetititle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#yeticine .flash { position:absolute; inset:0; background:#eaf8ff; opacity:0; }
#yeticine .flash.go { animation:yetiflash .55s ease-out; }
@keyframes yetititle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes yetiflash { 0% { opacity:.6; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'yeticine';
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
