// Efeitos visuais simples e baratos: onda de choque, faíscas, poeira, clarão.
import * as THREE from 'three';
import { CombatFx } from './combatfx.js';

function softCircleTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Labareda em textura (cinza, a cor vem do material): gota macia, mais forte embaixo e afinando para cima.
function flameTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 96;
  const g = c.getContext('2d');
  g.translate(32, 62); g.scale(1, 1.6);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(235,235,235,0.85)');
  grad.addColorStop(0.7, 'rgba(200,200,200,0.35)');
  grad.addColorStop(1, 'rgba(160,160,160,0)');
  g.fillStyle = grad;
  g.fillRect(-32, -40, 64, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Anel desenhado em textura (borda clara, centro vazio).
function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,200,120,0)');
  grad.addColorStop(0.7, 'rgba(255,170,70,0.35)');
  grad.addColorStop(0.88, 'rgba(255,235,180,1)');
  grad.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Libera material (e geometria de grupos, como o raio) de um efeito que acabou.
function disposeObj(o) {
  if (o.material) { o.material.dispose(); return; }
  const mats = new Set();
  o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) mats.add(m.material); });
  for (const m of mats) m.dispose();
}

export class Vfx {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.sparkTex = softCircleTexture('rgba(255,240,190,1)', 'rgba(255,120,20,0)');
    this.dustTex = softCircleTexture('rgba(200,180,160,0.7)', 'rgba(120,100,90,0)');
    this.ringTex = ringTexture();
    this.flameTex = flameTexture();
    this.iceTex = softCircleTexture('rgba(150,220,255,0.9)', 'rgba(60,140,255,0)');
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    // Uma luz reaproveitada para os clarões (não cria luzes novas durante o jogo).
    this.flash = new THREE.PointLight(0xffa040, 0, 9, 1.6);
    scene.add(this.flash);
    this.flashTime = 0;
    this.cfx = new CombatFx(scene, this); // rastro/lascas/faíscas riscadas/morte (combatfx.js)
  }

  add(obj, life, tick) {
    this.scene.add(obj);
    this.items.push({ obj, life, age: 0, tick });
  }

  sprite(tex, additive = true) {
    return new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
  }

  // Golpe pesado: onda de choque no chão + faíscas + clarão.
  heavyImpact(pos, scale = 1, soft = false) { // soft: sem o clarão grande e a luz (fogo da Maga)
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
      map: this.ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.25, pos.z); // um pouco acima do piso (os pisos têm relevo)
    this.add(ring, 0.35, (o, k) => {
      o.scale.setScalar((0.6 + 4.2 * (1 - (1 - k) ** 3)) * scale);
      o.material.opacity = (soft ? 0.45 : 0.5) * (1 - k); // anel do golpe forte mais suave (era 1)
    });
    for (let i = 0; i < (soft ? 8 : 14); i++) {
      const s = this.sprite(this.sparkTex);
      if (soft) s.material.color.setHex(0xffb050);
      const a = Math.random() * Math.PI * 2;
      const sp = 4 + Math.random() * 6;
      const vel = new THREE.Vector3(Math.cos(a) * sp, 3 + Math.random() * 5, Math.sin(a) * sp);
      s.position.set(pos.x, 0.6, pos.z);
      const size = 0.4 + Math.random() * 0.4;
      this.add(s, 0.3 + Math.random() * 0.25, (o, k, dt) => {
        vel.y -= 22 * dt;
        o.position.addScaledVector(vel, dt);
        if (o.position.y < 0.1) { o.position.y = 0.1; vel.y *= -0.3; }
        o.scale.setScalar(size * (1 - k * 0.7));
        o.material.opacity = 1 - k;
      });
    }
    if (soft) return;
    // Clarão no ponto do impacto (brilho grande que some rápido).
    const burst = this.sprite(this.sparkTex);
    burst.position.set(pos.x, 0.8, pos.z);
    this.add(burst, 0.22, (o, k) => {
      o.scale.setScalar(1.1 + 1.6 * k);
      o.material.opacity = 0.45 * (1 - k); // clarão mais suave (era 1.0)
    });
    this.flash.color.setHex(0xffa040);
    this.flash.position.set(pos.x, 1.5, pos.z);
    this.flashTime = 0.18;
  }

  // Terremoto: rachaduras escuras que saem do impacto + pedras que pulam do chão + poeira.
  groundCrack(pos, scale = 1) {
    if (!this.crackMat) {
      this.crackMat = new THREE.MeshBasicMaterial({ color: 0x120c08, transparent: true, depthWrite: false });
      this.rockMat = new THREE.MeshLambertMaterial({ color: 0x6d655c });
      this.crackGeo = new THREE.BoxGeometry(1, 0.02, 1);
      this.rockGeo = new THREE.DodecahedronGeometry(0.12, 0);
    }
    const n = 6 + Math.floor(Math.random() * 3), R = 2.6 * scale;
    for (let i = 0; i < n; i++) { // cada rachadura: 3 pedaços em zigue-zague, finos na ponta
      let a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5, x = pos.x, z = pos.z;
      const segs = 3, len = R * (0.6 + Math.random() * 0.5) / segs;
      for (let k = 0; k < segs; k++) {
        a += (Math.random() - 0.5) * 0.7;
        const nx = x + Math.sin(a) * len, nz = z + Math.cos(a) * len;
        const m = new THREE.Mesh(this.crackGeo, this.crackMat.clone());
        m.position.set((x + nx) / 2, 0.24 + k * 0.001, (z + nz) / 2);
        m.rotation.y = a; m.scale.set(0.16 * (1 - k * 0.28), 1, len * 1.05);
        const delay = k * 0.05;
        this.add(m, 1.8, (o, kk, dt, age) => {
          const t = kk * 1.8;
          o.visible = t >= delay;
          o.material.opacity = t < 1.2 ? 0.85 : 0.85 * (1 - (t - 1.2) / 0.6);
        });
        x = nx; z = nz;
      }
    }
    for (let i = 0; i < 10; i++) { // pedras que pulam
      const r = new THREE.Mesh(this.rockGeo, this.rockMat.clone());
      const a = Math.random() * Math.PI * 2, d = Math.random() * R * 0.6, sp = 2 + Math.random() * 3;
      r.position.set(pos.x + Math.sin(a) * d, 0.3, pos.z + Math.cos(a) * d);
      r.scale.setScalar(0.7 + Math.random() * 0.9);
      const vel = new THREE.Vector3(Math.sin(a) * sp, 4 + Math.random() * 4, Math.cos(a) * sp);
      const spin = new THREE.Vector3(Math.random() * 10, Math.random() * 10, 0);
      this.add(r, 0.9, (o, k, dt) => {
        vel.y -= 22 * dt; o.position.addScaledVector(vel, dt);
        o.rotation.x += spin.x * dt; o.rotation.y += spin.y * dt;
        if (o.position.y < 0.3) { o.position.y = 0.3; vel.y *= -0.3; vel.x *= 0.6; vel.z *= 0.6; }
        o.scale.multiplyScalar(k > 0.7 ? 0.9 : 1);
      });
    }
    this.dust(pos, { x: 0, z: 0 }, 10);
  }

  // Poeira no chão (começo e fim do rolamento).
  dust(pos, dir, count = 6) {
    for (let i = 0; i < count; i++) {
      const s = this.sprite(this.dustTex, false);
      const vel = new THREE.Vector3(
        -dir.x * 1.5 + (Math.random() - 0.5) * 3, 0.6 + Math.random(), -dir.z * 1.5 + (Math.random() - 0.5) * 3);
      s.position.set(pos.x + (Math.random() - 0.5) * 0.6, 0.3, pos.z + (Math.random() - 0.5) * 0.6);
      const size = 0.6 + Math.random() * 0.5;
      this.add(s, 0.45 + Math.random() * 0.2, (o, k, dt) => {
        o.position.addScaledVector(vel, dt);
        vel.multiplyScalar(1 - 4 * dt);
        o.scale.setScalar(size * (1 + k * 1.2));
        o.material.opacity = 0.55 * (1 - k);
      });
    }
  }

  // Faíscas pequenas no ponto do golpe.
  sparks(pos, color = 0xffffff, count = 6) {
    for (let i = 0; i < count; i++) {
      const s = this.sprite(this.sparkTex);
      s.material.color.setHex(color);
      const vel = new THREE.Vector3((Math.random() - 0.5) * 9, 1 + Math.random() * 5, (Math.random() - 0.5) * 9);
      s.position.copy(pos);
      const size = 0.25 + Math.random() * 0.25;
      this.add(s, 0.18 + Math.random() * 0.15, (o, k, dt) => {
        vel.y -= 20 * dt;
        o.position.addScaledVector(vel, dt);
        o.scale.setScalar(size * (1 - k * 0.6));
        o.material.opacity = 1 - k;
      });
    }
    const burst = this.sprite(this.sparkTex);
    burst.material.color.setHex(color);
    burst.position.copy(pos);
    this.add(burst, 0.12, (o, k) => { o.scale.setScalar(0.8 + 1.4 * k); o.material.opacity = 1 - k; });
  }

  // Nuvem de poeira em volta (esqueleto virando ossos).
  puff(pos) {
    for (let i = 0; i < 10; i++) {
      const s = this.sprite(this.dustTex, false);
      const a = (i / 10) * Math.PI * 2;
      const vel = new THREE.Vector3(Math.cos(a) * 2.5, 0.5 + Math.random() * 1.5, Math.sin(a) * 2.5);
      s.position.set(pos.x, 0.5 + Math.random() * 0.8, pos.z);
      const size = 0.9 + Math.random() * 0.6;
      this.add(s, 0.5 + Math.random() * 0.3, (o, k, dt) => {
        o.position.addScaledVector(vel, dt);
        vel.multiplyScalar(1 - 3 * dt);
        o.scale.setScalar(size * (1 + k));
        o.material.opacity = 0.6 * (1 - k);
      });
    }
  }

  // Círculo roxo no chão avisando onde um esqueleto vai nascer.
  spawnMarker(pos, life) {
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
      map: this.ringTex, color: 0xb070ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.22, pos.z);
    this.add(ring, life, (o, k) => {
      o.scale.setScalar(2.6 - k * 0.8);
      o.material.opacity = Math.min(1, k * 4) * (0.6 + 0.4 * Math.sin(k * 30));
    });
  }

  // Poça de gelo (Rastro de Gelo) no chão.
  ice(pos, r, life) {
    const disc = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
      map: this.iceTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    disc.rotation.x = -Math.PI / 2;
    disc.rotation.z = Math.random() * 6;
    disc.position.set(pos.x, 0.2, pos.z);
    disc.scale.setScalar(r * 2.2);
    this.add(disc, life, (o, k) => { o.material.opacity = Math.min(1, k * 8) * (1 - k * k) * 0.8; });
  }

  // Anel subindo em volta de um ponto (cura, bênção).
  burst(pos, color) {
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
      map: this.ringTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.25, pos.z);
    this.add(ring, 0.6, (o, k) => { o.scale.setScalar(1 + 4 * k); o.position.y = 0.25 + k * 1.5; o.material.opacity = 1 - k; });
    this.sparks(new THREE.Vector3(pos.x, 1.2, pos.z), color, 14);
  }

  // Raio em zigue-zague entre dois pontos (Corrente de Raios).
  bolt(a, b, color = 0xbfe6ff) {
    const pts = [];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const p = a.clone().lerp(b, i / n);
      if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7));
      pts.push(p);
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.add(line, 0.22, (o, k) => { o.material.opacity = 1 - k; });
    this.sparks(b, color, 6);
  }

  // Raio elétrico (Cajado Elétrico): linha fina em zigue-zague (miolo claro + contorno na cor do raio) cheia de ramificações.
  // width = "grossura" do golpe: não engrossa a linha, só aumenta quantos galhos saem dela.
  lightning(a, b, color = 0x7fd8ff, width = 0.22) {
    const jag = (p0, p1, step, amp) => { // zigue-zague entre dois pontos
      const n = Math.max(2, Math.round(p0.distanceTo(p1) / step)), out = [p0.clone()];
      for (let i = 1; i < n; i++) out.push(p0.clone().lerp(p1, i / n).add(new THREE.Vector3((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp * 0.5, (Math.random() - 0.5) * amp)));
      out.push(p1.clone());
      return out;
    };
    const up = new THREE.Vector3(0, 1, 0);
    const outC = new THREE.Color(color), inC = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.75);
    const layers = [{ r: 0.05, c: outC, ro: 21 }, { r: 0.022, c: inC, ro: 22 }];
    const mats = layers.map((L) => new THREE.MeshBasicMaterial({ color: L.c, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide }));
    // Todos os pedacinhos de cada camada viram uma malha só (raio com muitos galhos sem pesar).
    const bufs = layers.map(() => []), mtx = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    const path = (pts, scale) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1], d = p0.distanceTo(p1);
        const q = new THREE.Quaternion().setFromUnitVectors(up, p1.clone().sub(p0).normalize());
        mtx.compose(p0.clone().add(p1).multiplyScalar(0.5), q, one);
        layers.forEach((L, j) => {
          const r = L.r * scale, geo = new THREE.CylinderGeometry(r, r, d + r * 1.5, 4, 1, true).toNonIndexed();
          geo.applyMatrix4(mtx); bufs[j].push(geo.attributes.position.array); geo.dispose();
        });
      }
    };
    const main = jag(a, b, 0.45, 0.6);
    path(main, 1);
    // Galhos: quanto mais grosso o golpe, mais galhos (largura padrão 0,22 = 8 galhos).
    const dir = b.clone().sub(a); dir.y = 0; const len = dir.length() || 1; dir.normalize();
    const nb = Math.max(4, Math.round(8 * width / 0.22) + Math.round(len / 3));
    const branch = (from, depth, size) => {
      const ang = (Math.random() - 0.5) * 2.2, cs = Math.cos(ang), sn = Math.sin(ang);
      const bd = new THREE.Vector3(dir.x * cs - dir.z * sn, -0.2 - Math.random() * 0.5, dir.x * sn + dir.z * cs).normalize();
      const end = from.clone().addScaledVector(bd, size * (0.6 + Math.random() * 0.6));
      const pts = jag(from, end, 0.3, 0.35);
      path(pts, depth ? 0.5 : 0.75);
      if (!depth && Math.random() < 0.6) branch(pts[1 + Math.floor(Math.random() * (pts.length - 2))] || end, 1, size * 0.5);
    };
    for (let k = 0; k < nb; k++) branch(main[1 + Math.floor(Math.random() * (main.length - 2))], 0, 0.8 + Math.random() * 0.8);
    const group = new THREE.Group();
    bufs.forEach((list, j) => {
      const arr = new Float32Array(list.reduce((n, x) => n + x.length, 0));
      let off = 0; for (const x of list) { arr.set(x, off); off += x.length; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const m = new THREE.Mesh(geo, mats[j]); m.renderOrder = layers[j].ro; m.frustumCulled = false; group.add(m);
    });
    this.add(group, 0.26, (o, k) => {
      const f = (k < 0.6 && Math.random() < 0.25 ? 0.4 : 1) * (k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45);
      mats.forEach((m) => { m.opacity = f; });
    });
    const flash = this.sprite(this.iceTex);
    if (flash) {
      flash.material.color.set(color);
      flash.position.copy(b); flash.scale.setScalar(1.4);
      this.add(flash, 0.2, (o, k) => { o.material.opacity = 1 - k; o.scale.setScalar(1.4 + k * 1.0); });
    }
    this.sparks(b, color, 8);
  }

  // Fumaça roxa (Necromante sumindo/aparecendo, Mago revivendo).
  smoke(pos, color = 0x9a40ff, count = 14) {
    for (let i = 0; i < count; i++) {
      const s = this.sprite(this.dustTex, true);
      s.material.color.setHex(color);
      const a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 2.5;
      const vel = new THREE.Vector3(Math.cos(a) * sp, 1 + Math.random() * 2.5, Math.sin(a) * sp);
      s.position.set(pos.x, 0.4 + Math.random() * 1.6, pos.z);
      const size = 1.2 + Math.random() * 0.8;
      this.add(s, 0.6 + Math.random() * 0.3, (o, k, dt) => {
        o.position.addScaledVector(vel, dt);
        vel.multiplyScalar(1 - 2.5 * dt);
        o.scale.setScalar(size * (1 + k));
        o.material.opacity = 0.9 * (1 - k);
      });
    }
  }

  // Feixe subindo de um ponto (revivendo um esqueleto).
  beam(pos, color = 0x7dff8a) {
    const geo = new THREE.CylinderGeometry(0.5, 0.8, 6, 12, 1, true);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(pos.x, 3, pos.z);
    this.add(m, 0.9, (o, k) => { o.material.opacity = 0.6 * (1 - k); o.scale.set(1 - k * 0.6, 1, 1 - k * 0.6); });
  }

  // Raio reto de magia (Grimório): feixe brilhante de a até b que afina e some.
  beamLine(a, b, color = 0x4dff9a, width = 0.8, op = 1, core = 0xffffff) {
    const len = a.distanceTo(b);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const mk = (w, c, op) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, len, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.position.copy(mid);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return m;
    };
    this.add(mk(width * 0.5, color, 0.55 * op), 0.32, (o, k) => { o.material.opacity = 0.55 * op * (1 - k); o.scale.set(1 + k, 1, 1 + k); });
    this.add(mk(width * 0.16, core, op), 0.22, (o, k) => { o.material.opacity = op * (1 - k); o.scale.set(1 - k * 0.8, 1, 1 - k * 0.8); });
    if (op < 1) return; // versão suave (fogo da Maga): sem os clarões das faíscas, que acendiam o chão inteiro
    for (let i = 0; i < 8; i++) this.sparks(a.clone().lerp(b, Math.random()), color, 1);
    this.sparks(b, color, 6);
  }

  // Sopro de fogo em cone (Cajado de Fogo): chamas saindo do herói na direção do ângulo.
  // Labaredas com mistura normal (não somam brilho, então nunca estouram a tela) + poucas faíscas que brilham.
  flameCone(pos, angle, range, half, color = 0xff7a2a, big = false, accent = 0xffd060) {
    const n = big ? 14 : 9, sparks = big ? 6 : 4;
    const deep = new THREE.Color(color).multiplyScalar(0.75);
    for (let i = 0; i < n + sparks; i++) {
      const spark = i >= n;
      const s = spark ? this.sprite(this.sparkTex) : this.sprite(this.flameTex, false);
      const a = angle + (Math.random() * 2 - 1) * half;
      const sp = range * (2.2 + Math.random() * 1.3);
      const vel = new THREE.Vector3(Math.sin(a) * sp, 0.8 + Math.random() * 1.4, Math.cos(a) * sp);
      if (spark) s.material.color.setHex(accent);
      else if (Math.random() < 0.3) s.material.color.setHex(accent);
      else s.material.color.copy(Math.random() < 0.5 ? deep : new THREE.Color(color));
      s.position.set(pos.x + Math.sin(angle) * 0.6, pos.y, pos.z + Math.cos(angle) * 0.6);
      const size = spark ? 0.25 + Math.random() * 0.15 : (big ? 0.85 : 0.65) + Math.random() * 0.35;
      const op = spark ? 0.7 : 0.8, rot = (Math.random() - 0.5) * 0.6;
      s.material.rotation = rot;
      this.add(s, (spark ? 0.35 : 0.28) + Math.random() * 0.12, (o, k, dt) => {
        o.position.addScaledVector(vel, dt);
        vel.multiplyScalar(1 - 2.5 * dt);
        o.scale.set(size * (0.6 + k * 0.9), size * (0.8 + k * 1.4), 1);
        o.material.opacity = (1 - k * k) * op;
      });
    }
  }

  // Uma labareda pequena que sobe do chão (fogo no chão: rastro, lava, poça).
  flameLick(x, z, r, color = 0xff7a2a, accent = 0xffc050) {
    const s = this.sprite(this.flameTex, false);
    s.material.color.setHex(Math.random() < 0.35 ? accent : color);
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r * 0.85;
    s.position.set(x + Math.sin(a) * rr, 0.25, z + Math.cos(a) * rr);
    const vy = 0.9 + Math.random() * 0.8, size = 0.35 + Math.random() * 0.3;
    s.material.rotation = (Math.random() - 0.5) * 0.4;
    this.add(s, 0.45 + Math.random() * 0.2, (o, k, dt) => {
      o.position.y += vy * dt;
      o.scale.set(size * (1 - k * 0.4), size * (1.3 + k * 0.6), 1);
      o.material.opacity = Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.85;
    });
  }

  // Leque (cone) brilhante no chão: mostra a área do cone do Grimório.
  sector(pos, angle, range, half, color) {
    const key = Math.round(half * 100);
    this.sectorGeo = this.sectorGeo || {};
    const geo = this.sectorGeo[key] || (this.sectorGeo[key] = new THREE.CircleGeometry(1, 28, -Math.PI / 2 - half, half * 2).rotateX(-Math.PI / 2));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.position.set(pos.x, 0.25, pos.z);
    m.rotation.y = angle;
    this.add(m, 0.35, (o, k) => { o.scale.setScalar(range * (0.35 + 0.65 * (1 - (1 - k) ** 3))); o.material.opacity = 0.55 * (1 - k); });
  }

  // Anel colorido que se abre no chão (explosão de magia).
  ring(pos, color, radius = 2, op = 1) {
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({
      map: this.ringTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.3, pos.z);
    this.add(ring, 0.4, (o, k) => { o.scale.setScalar(radius * 2.2 * (0.3 + 0.7 * (1 - (1 - k) ** 2))); o.material.opacity = op * (1 - k); });
  }

  // Remove tudo (troca de sala).
  clear() {
    this.cfx.clear();
    for (const it of this.items) { this.scene.remove(it.obj); disposeObj(it.obj); }
    this.items.length = 0;
  }

  update(dt) {
    this.cfx.update(dt);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      const k = Math.min(it.age / it.life, 1);
      it.tick(it.obj, k, dt);
      if (k >= 1) {
        this.scene.remove(it.obj);
        disposeObj(it.obj);
        this.items.splice(i, 1);
      }
    }
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      this.flash.intensity = Math.max(0, this.flashTime / 0.18) * 12; // luz do golpe forte (era 30)
    } else this.flash.intensity = 0;
  }
}
