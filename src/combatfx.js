// Efeitos de combate (01/12): rastro da arma no golpe, faíscas riscadas e lascas de osso no impacto,
// morte com estouro de ossos + alma verde subindo.
import * as THREE from 'three';

const GHOST = 0x3dff8a; // mesmo verde das bolinhas da sala (atmos.js)
const CHIP_GEO = new THREE.IcosahedronGeometry(0.07, 0);
const CHIP_MATS = [0xeee6cc, 0xd8ccae, 0xfaf4e2].map((c) => new THREE.MeshLambertMaterial({ color: c }));
const TMP = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3();

// ---------- Rastro da arma ----------
const MAX = 16;          // amostras guardadas
const AGE = 0.14;        // quanto tempo cada pedaço do rastro dura (s)
const tipCache = new WeakMap();

// Altura da ponta da arma (no espaço da própria arma).
function weaponTip(w, cfg) {
  if (cfg.tip) return cfg.tip;
  if (tipCache.has(w)) return tipCache.get(w);
  w.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(w.matrixWorld).invert();
  const box = new THREE.Box3();
  w.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  const tip = box.isEmpty() ? 1 : Math.max(0.3, box.max.y);
  tipCache.set(w, tip);
  return tip;
}

export class SwingTrail {
  constructor() {
    this.samples = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 2 * 3);
    this.col = new Float32Array(MAX * 2 * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < MAX - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
    this.mesh.visible = false;
    this.color = new THREE.Color();
  }

  // Pode ter rastro? Armas de corte/impacto (não magia, besta, mangual, arremessos, golpes especiais).
  active(p) {
    if (p.state !== 'attack' || !p.weapon || p.xstep) return false;
    const cfg = p.hero.weapons && p.hero.weapons.right;
    if (!cfg || cfg.flail || cfg.forward || cfg.fx) return false;
    const step = p.hero.combo[p.combo];
    if (!step || step.cast || step.throw) return false;
    for (let o = p.weapon; o; o = o.parent) if (!o.visible) return false;
    return step;
  }

  update(p, dt) {
    if (!this.mesh.parent) { let r = p.model; while (r && r.parent) r = r.parent; if (!r || !r.isScene) return; r.add(this.mesh); }
    for (const s of this.samples) s.age += dt;
    while (this.samples.length && this.samples[this.samples.length - 1].age > AGE) this.samples.pop();
    const step = dt > 0 ? this.active(p) : null;
    if (step) {
      const cfg = p.hero.weapons.right;
      const tip = weaponTip(p.weapon, cfg);
      p.weapon.updateWorldMatrix(true, false);
      const t = p.weapon.localToWorld(new THREE.Vector3(0, tip * 1.02, 0));
      const b = p.weapon.localToWorld(new THREE.Vector3(0, tip * (cfg.tip && cfg.tip < 0.6 ? 0.1 : 0.4), 0));
      const prev = this.samples[0];
      this.acc = (this.acc || 0) + dt;
      const dist = prev ? t.distanceTo(prev.t) : 1;
      // A animação pode não ter andado desde a última chamada (passos da simulação): só guarda quando a ponta mexeu.
      if (!prev || dist > 1e-3) {
        const speed = prev && prev.age < AGE ? dist / Math.max(this.acc, 1e-3) : 0;
        this.acc = 0;
        this.spd = prev ? this.spd * 0.6 + speed * 0.4 : 0; // média: tira o "tracejado" quando a animação anda aos trancos
        this.samples.unshift({ t, b, age: 0, w: Math.min(1, Math.max(0, (this.spd - 3) / 7)) });
        if (this.samples.length > MAX) this.samples.length = MAX;
      }
      this.color.setHex(step.heavy ? 0xffb35c : 0xcfe8ff);
    }
    this.draw();
  }

  draw() {
    const n = this.samples.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    const c = this.color;
    for (let i = 0; i < MAX; i++) {
      const s = this.samples[Math.min(i, n - 1)];
      const k = i < n ? 0.6 * (1 - s.age / AGE) * (1 - i / n) * s.w : 0;
      this.pos.set([s.t.x, s.t.y, s.t.z, s.b.x, s.b.y, s.b.z], i * 6);
      this.col.set([c.r * k, c.g * k, c.b * k, c.r * k * 0.12, c.g * k * 0.12, c.b * k * 0.12], i * 6);
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
  }

  dispose() {
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    this.mesh.geometry.dispose(); this.mesh.material.dispose();
  }
}

// ---------- Faíscas riscadas, lascas de osso, morte ----------
export class CombatFx {
  constructor(scene, vfx) {
    this.scene = scene;
    this.vfx = vfx;
    this.chips = [];
    this.streaks = [];
  }

  // Lascas de osso: pedacinhos brancos que voam, quicam e somem.
  chipsAt(pos, nx, nz, n, force = 1) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(CHIP_GEO, CHIP_MATS[i % CHIP_MATS.length]);
      m.castShadow = false; m.receiveShadow = false; m.userData.shTag = true;
      m.position.set(pos.x + (Math.random() - 0.5) * 0.3, pos.y + (Math.random() - 0.5) * 0.4, pos.z + (Math.random() - 0.5) * 0.3);
      m.scale.set(0.6 + Math.random() * 1.1, 0.5 + Math.random() * 0.6, 0.6 + Math.random() * 1.4);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      const a = Math.atan2(nx, nz) + (Math.random() - 0.5) * 2.2, sp = (2.5 + Math.random() * 4.5) * force;
      const vel = new THREE.Vector3(Math.sin(a) * sp, 2.5 + Math.random() * 4 * force, Math.cos(a) * sp);
      const spin = new THREE.Vector3((Math.random() - 0.5) * 25, (Math.random() - 0.5) * 25, (Math.random() - 0.5) * 25);
      this.scene.add(m);
      this.chips.push({ m, vel, spin, age: 0, life: 0.9 + Math.random() * 0.6, s0: m.scale.clone() });
    }
  }

  // Faíscas riscadas (traços que voam para fora do golpe).
  streaksAt(pos, nx, nz, n, color, speed = 1) {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 6 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.renderOrder = 16;
    const parts = [];
    const base = Math.atan2(nx, nz);
    for (let i = 0; i < n; i++) {
      const a = base + (Math.random() - 0.5) * 2.6, sp = (7 + Math.random() * 9) * speed;
      parts.push({ p: pos.clone(), v: new THREE.Vector3(Math.sin(a) * sp, (Math.random() - 0.2) * 7 * speed, Math.cos(a) * sp), w: 0.03 + Math.random() * 0.03 });
    }
    this.scene.add(mesh);
    this.streaks.push({ mesh, parts, arr, age: 0, life: 0.2 + Math.random() * 0.08 });
  }

  // Golpe acertou um esqueleto. kill = golpe que matou.
  hit(pos, nx, nz, { heavy = false, crit = false, kill = false } = {}) {
    const big = heavy || crit || kill;
    this.streaksAt(pos, nx, nz, crit ? 16 : big ? 12 : 7, crit ? 0xff3a2a : heavy ? 0xffb050 : 0xfff2d0, crit ? 1.5 : big ? 1.2 : 1);
    this.chipsAt(pos, nx, nz, kill ? 9 : (big ? 6 : 3), kill ? 1.3 : 1);
    const v = this.vfx;
    const flash = v.sprite(v.sparkTex);
    flash.position.copy(pos);
    flash.material.color.setHex(big ? 0xffe0a0 : 0xffffff);
    const s0 = big ? 1.6 : 1.0;
    v.add(flash, 0.1, (o, k) => { o.scale.setScalar(s0 * (1 + k * 0.8)); o.material.opacity = 1 - k; });
  }

  // Acerto crítico (13/12): estrela branca, clarão vermelho, anel no ar e faíscas vermelhas para trás do inimigo.
  // Co-op: a tela do J2 faz a própria (pelo número crítico que chega), então o espelho não copia (nmSkip).
  critBurst(pos, nx = 0, nz = 0) {
    const v = this.vfx, skip = (o) => { o.userData.nmSkip = true; o.material.depthTest = false; o.renderOrder = 5; return o; }; // por cima do corpo
    const star = skip(v.sprite(v.sparkTex));
    star.position.copy(pos); star.material.color.setHex(0xffffff);
    v.add(star, 0.16, (o, k) => { o.scale.setScalar(3.2 * (0.6 + k * 0.9)); o.material.opacity = 1 - k; });
    const red = skip(v.sprite(v.sparkTex));
    red.position.copy(pos); red.material.color.setHex(0xff2a1a);
    v.add(red, 0.4, (o, k) => { o.scale.setScalar(5 * (0.45 + k)); o.material.opacity = (1 - k) ** 1.5; });
    const red2 = skip(v.sprite(v.sparkTex)); red2.position.copy(pos); red2.material.color.setHex(0xff0000);
    v.add(red2, 0.4, (o, k) => { o.scale.setScalar(3 * (0.5 + k * 0.6)); o.material.opacity = (1 - k) ** 2; });
    const ring = skip(new THREE.Mesh(v.ringGeo, new THREE.MeshBasicMaterial({ map: v.ringTex, color: 0xff3020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
    ring.position.copy(pos);
    ring.lookAt(pos.x + nx, pos.y, pos.z + nz); // de frente para a direção do golpe
    v.add(ring, 0.35, (o, k) => { o.scale.setScalar(3.6 * (0.2 + 0.8 * (1 - (1 - k) ** 3))); o.material.opacity = 1 - k; });
    this.streaksAt(pos, nx, nz, 10, 0xffffff, 1.7);
  }
  // Clarão vermelho nas bordas da tela de quem acertou o crítico (bem rápido).
  critScreen() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('critflash');
    if (!el) return;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }

  // Esqueleto desmontando: estouro de lascas, poeira, anel verde no chão e a alma subindo.
  death(pos, dx, dz, big = false) {
    const v = this.vfx;
    const at = new THREE.Vector3(pos.x, 1.0, pos.z);
    this.chipsAt(at, dx, dz, big ? 16 : 11, 1.2);
    for (let i = 0; i < 3; i++) this.chipsAt(at, Math.sin(i * 2.1), Math.cos(i * 2.1), 2, 0.8);
    v.ring(pos, GHOST, big ? 2.4 : 1.8);
    // Alma: brilho verde que sobe balançando e some.
    const soul = v.sprite(v.sparkTex);
    soul.material.color.setHex(GHOST);
    soul.position.set(pos.x, 1.1, pos.z);
    const ph = Math.random() * 6;
    v.add(soul, 1.1, (o, k) => {
      o.position.y = 1.1 + k * 3.2;
      o.position.x = pos.x + Math.sin(ph + k * 9) * 0.25;
      o.scale.set(0.9 * (1 - k * 0.5), 1.5 * (1 - k * 0.3), 1);
      o.material.opacity = k < 0.15 ? k / 0.15 : (1 - k) / 0.85;
    });
    // Fagulhas verdes espiralando para cima.
    for (let i = 0; i < 8; i++) {
      const s = v.sprite(v.sparkTex);
      s.material.color.setHex(i % 3 ? GHOST : 0xc8ffd8);
      const a0 = (i / 8) * Math.PI * 2, r0 = 0.4 + Math.random() * 0.4, up = 2 + Math.random() * 2, sz = 0.18 + Math.random() * 0.15;
      v.add(s, 0.8 + Math.random() * 0.4, (o, k) => {
        const a = a0 + k * 5, r = r0 * (1 - k * 0.5);
        o.position.set(pos.x + Math.cos(a) * r, 0.5 + k * up, pos.z + Math.sin(a) * r);
        o.scale.setScalar(sz * (1 - k * 0.5));
        o.material.opacity = 1 - k;
      });
    }
    // Clarão esverdeado (luz reaproveitada dos golpes pesados).
    v.flash.color.setHex(0x7dffb0);
    v.flash.position.set(pos.x, 1.4, pos.z);
    v.flashTime = 0.11; // um pouco mais fraco que o do golpe pesado
  }

  update(dt) {
    for (let i = this.chips.length - 1; i >= 0; i--) {
      const c = this.chips[i], m = c.m;
      c.age += dt;
      c.vel.y -= 24 * dt;
      m.position.addScaledVector(c.vel, dt);
      m.rotation.x += c.spin.x * dt; m.rotation.y += c.spin.y * dt; m.rotation.z += c.spin.z * dt;
      if (m.position.y < 0.06) {
        m.position.y = 0.06;
        c.vel.y *= -0.35; c.vel.x *= 0.55; c.vel.z *= 0.55; c.spin.multiplyScalar(0.5);
      }
      const k = c.age / c.life;
      if (k > 0.6) m.scale.copy(c.s0).multiplyScalar(Math.max(0.001, 1 - (k - 0.6) / 0.4));
      if (k >= 1) { this.scene.remove(m); this.chips.splice(i, 1); }
    }
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.age += dt;
      const k = s.age / s.life;
      if (k >= 1) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); this.streaks.splice(i, 1); continue; }
      let o = 0;
      for (const q of s.parts) {
        q.v.y -= 18 * dt;
        q.p.addScaledVector(q.v, dt);
        q.v.multiplyScalar(1 - 3 * dt);
        const tail = TMP.copy(q.p).addScaledVector(q.v, -0.035);
        SIDE.copy(q.v).cross(UP);
        if (SIDE.lengthSq() < 1e-4) SIDE.set(1, 0, 0);
        SIDE.normalize().multiplyScalar(q.w * (1 - k * 0.5));
        const h = q.p, a = s.arr;
        // dois triângulos: cabeça larga, cauda fina
        a.set([h.x + SIDE.x, h.y + SIDE.y, h.z + SIDE.z, h.x - SIDE.x, h.y - SIDE.y, h.z - SIDE.z, tail.x, tail.y, tail.z,
          h.x + SIDE.x, h.y + SIDE.y, h.z + SIDE.z, tail.x, tail.y, tail.z, h.x - SIDE.x, h.y - SIDE.y, h.z - SIDE.z], o);
        o += 18;
      }
      s.mesh.geometry.attributes.position.needsUpdate = true;
      s.mesh.material.opacity = 1 - k * k;
    }
  }

  clear() {
    for (const c of this.chips) this.scene.remove(c.m);
    for (const s of this.streaks) { this.scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); }
    this.chips.length = 0; this.streaks.length = 0;
  }
}
