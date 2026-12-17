// O Cajado do Necromante com vida própria (17/12, pedido do dono): o modelo flutuando, as peças que caem e a
// destruição da sala (cratera). Só visual + dados: as regras ficam em necrofinale.js.
// Usado pelo anfitrião e pela tela do Jogador 2 (replica.js), que montam tudo igual (por isso nmKnown: o espelho
// do co-op não manda de novo o que as duas telas já fazem sozinhas).
import * as THREE from 'three';
import { instance } from './assets.js';
import { glow, glowTexture } from './necro_kit.js';

export const GREEN = 0x4dff8a;
const STAFF = 'weapons/skeletons/Skeleton_Staff.gltf';
const SLICES = 7;
const UP = new THREE.Vector3(0, 1, 0);
const known = (o) => { o.traverse((c) => { c.userData.nmKnown = true; }); return o; };
const rnd = (a, b) => a + Math.random() * (b - a);

// Corta o cajado em fatias de baixo para cima (cada fatia é uma malha que pode cair sozinha).
let sliceCache = null;
function slices() {
  if (sliceCache) return sliceCache;
  const src = instance(STAFF);
  src.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(src);
  const h = box.max.y - box.min.y, mid = box.getCenter(new THREE.Vector3());
  const lists = Array.from({ length: SLICES }, () => new Map());
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  src.traverse((o) => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    const P = g.attributes.position, names = Object.keys(g.attributes);
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2);
      const k = Math.min(SLICES - 1, Math.max(0, Math.floor(((a.y + b.y + c.y) / 3 - box.min.y) / h * SLICES)));
      let L = lists[k].get(o.material);
      if (!L) lists[k].set(o.material, L = { names, src: g, idx: [] });
      L.idx.push(i, i + 1, i + 2);
    }
  });
  sliceCache = { h, parts: [] };
  lists.forEach((m, k) => {
    const cy = box.min.y + (k + 0.5) / SLICES * h;
    for (const [mat, L] of m) {
      const g = new THREE.BufferGeometry();
      for (const n of L.names) {
        const A = L.src.attributes[n], it = A.itemSize, arr = new A.array.constructor(L.idx.length * it);
        L.idx.forEach((s, j) => { for (let q = 0; q < it; q++) arr[j * it + q] = A.array[s * it + q]; });
        g.setAttribute(n, new THREE.BufferAttribute(arr, it, A.normalized));
      }
      g.translate(-mid.x, -cy, -mid.z);
      sliceCache.parts.push({ k, y: cy - mid.y, geo: g, mat });
    }
  });
  return sliceCache;
}

// Corpo do cajado: o esqueleto que carrega a lógica fica invisível e o cajado flutua no lugar dele.
export const STAFF_SCALE = 2.3;
// Brilho bem singelo (pedido do dono, 17/12): antes o halo cobria a cena inteira.
export const STAFF_GLOW = { halo: 0.62, haloA: 0.2, core: 0.24, coreA: 0.35 };
export function dressStaff(e) {
  e.model.traverse((o) => { if (o.isMesh) o.visible = false; });
  const S = slices(), g = new THREE.Group();
  g.scale.setScalar(STAFF_SCALE);
  const mats = new Map(), parts = [];
  for (const p of S.parts) {
    if (!mats.has(p.mat)) {
      const m = p.mat.clone();
      m.emissive = new THREE.Color(GREEN); m.emissiveIntensity = 0.25;
      mats.set(p.mat, m);
    }
    const m = new THREE.Mesh(p.geo, mats.get(p.mat));
    m.position.y = p.y; m.castShadow = true;
    g.add(m);
    parts.push({ k: p.k, m, y: p.y, gone: false });
  }
  const halo = glow(GREEN, STAFF_GLOW.halo, STAFF_GLOW.haloA);
  halo.position.y = S.h * 0.36;
  g.add(halo);
  const core = glow(0x9dffc0, STAFF_GLOW.core, STAFF_GLOW.coreA);
  core.position.y = S.h * 0.36;
  g.add(core);
  g.position.y = 0.4;
  e.group.add(g);
  e.staff = { g, parts, mats: [...mats.values()], halo, core, h: S.h, t: 0, die: -1, cd: 0 };
  e.model.position.y = 0;
}

// A cada quadro, nas duas telas. dying = caindo aos pedaços (a fatia de baixo cai primeiro).
export const FALL = { first: 1.2, every: 1.15, rise: 1.3, full: 7 };
export function tickStaff(e, dt, { scene, debris, dying = false, onPiece = null }) {
  const s = e.staff;
  if (!s) return;
  s.t += dt;
  s.hit = Math.max(0, (s.hit || 0) - dt * 4);
  if (dying && s.die < 0) s.die = 0;
  const rise = Math.min(1, s.t / 0.8), base = 0.4 + (2.5 - 0.4) * (1 - (1 - rise) ** 3);
  if (s.die < 0) {
    s.g.position.set(0, base + Math.sin(s.t * 2.6) * 0.16, 0);
    s.g.rotation.set(Math.sin(s.t * 1.7) * 0.1 + s.hit * 0.35, s.t * 1.5, Math.sin(s.t * 2.1) * 0.1 + (1 - rise) * 1.4);
  } else {
    s.die += dt;
    const k = Math.min(1, s.die / FALL.full), j = 0.05 + 0.2 * k;
    s.g.position.set(rnd(-j, j), base + FALL.rise * Math.min(1, s.die / 1.6) + rnd(-j, j) * 0.6, rnd(-j, j));
    s.g.rotation.set(Math.sin(s.die * 9) * 0.22 * (0.4 + k), s.g.rotation.y + dt * (2 + 12 * k), Math.sin(s.die * 7.3) * 0.25 * (0.4 + k));
    const n = Math.floor((s.die - FALL.first) / FALL.every);
    for (const p of s.parts) {
      if (p.gone || p.k > n || p.k >= SLICES - 2) continue; // as duas fatias de cima ficam até explodir
      p.gone = true;
      const o = known(new THREE.Mesh(p.m.geometry, p.m.material));
      p.m.updateWorldMatrix(true, false);
      p.m.matrixWorld.decompose(o.position, o.quaternion, o.scale);
      p.m.visible = false;
      const a = Math.random() * Math.PI * 2, sp = rnd(1.5, 3.5);
      debris.add(o, new THREE.Vector3(Math.cos(a) * sp, rnd(1, 3), Math.sin(a) * sp), new THREE.Vector3(rnd(-8, 8), rnd(-5, 5), rnd(-8, 8)), { x: Math.PI / 2, z: 0 }, 0.18, 9);
      if (onPiece) onPiece(p.k, o.position);
    }
  }
  const dk = s.die < 0 ? 0 : Math.min(1, s.die / FALL.full);
  s.beat = (s.beat || 0) + dt * (s.die < 0 ? 6 : 8 + 22 * dk);
  const beat = 0.5 + 0.5 * Math.sin(s.beat);
  const glowK = 1 + 0.12 * beat + s.hit * 0.5 + dk * 0.35;
  s.halo.scale.setScalar(STAFF_GLOW.halo * glowK);
  s.core.scale.setScalar(STAFF_GLOW.core * glowK);
  for (const m of s.mats) m.emissiveIntensity = 0.03 + 0.02 * beat + s.hit * 0.35 + 0.05 * dk;
}

// ---------- O Necromante caído levanta a cabeça e a mão ----------
// Depois da animação: w = 0..1. (x, z) = herói protegido.
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _id = new THREE.Quaternion();
const bone = (e, n) => e.model.getObjectByName(n) || e.model.getObjectByName(n.replace(/\./g, ''));
function turnBone(b, q) { // gira o osso (no mundo) por q
  b.getWorldQuaternion(_w); b.parent.getWorldQuaternion(_pq);
  b.quaternion.copy(_pq.invert().multiply(q.multiply(_w)));
  b.updateWorldMatrix(false, true);
}
export function reachOut(e, w, x, z) {
  if (w <= 0) return;
  e.model.updateMatrixWorld(true);
  if (!e.reachBones) { // o braço do lado do herói
    const far = (s) => { const b = bone(e, `upperarm.${s}`); if (!b) return 1e9; b.getWorldPosition(_a); return Math.hypot(_a.x - x, _a.z - z); };
    const s = far('l') <= far('r') ? 'l' : 'r';
    e.reachBones = [...['upperarm', 'lowerarm', 'wrist', 'hand'].map((n) => bone(e, `${n}.${s}`)), bone(e, 'head')];
    e.torso = ['spine', 'chest'].map((n) => bone(e, n)).filter(Boolean);
  }
  const [up, low, wrist, hand, head] = e.reachBones;
  if (!up || !low || !wrist || !head) return;
  // Tronco sobe um pouco do chão (apoiado, com esforço).
  for (const b of e.torso) {
    b.getWorldPosition(_a); head.getWorldPosition(_b);
    _b.sub(_a).normalize(); _d.copy(_b).lerp(UP, 0.12).normalize();
    _q.setFromUnitVectors(_b, _d); _q.slerpQuaternions(_id, _q.clone(), w);
    turnBone(b, _q);
  }
  const tremble = Math.sin(performance.now() / 45) * 0.03;
  for (const [p, c] of [[up, low], [low, wrist], [wrist, hand]]) {
    if (!p || !c) continue;
    p.getWorldPosition(_a); c.getWorldPosition(_b);
    _d.set(x - _a.x, 0, z - _a.z).normalize(); _d.y = 0.3 + tremble; _d.normalize();
    _q.setFromUnitVectors(_b.sub(_a).normalize(), _d);
    _q.slerpQuaternions(_id, _q.clone(), w);
    turnBone(p, _q);
  }
  // Cabeça: o rosto (frente do osso) vira para o herói, e o topo para cima.
  head.getWorldPosition(_a); head.getWorldQuaternion(_w);
  _d.set(x - _a.x, 0, z - _a.z).normalize(); _d.y = 1.5; _d.normalize(); // rosto meio para cima: a câmera vê o rosto, e o chapéu não cobre a mão
  const want = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(_d, new THREE.Vector3(), UP));
  const rest = e.headRest || (e.headRest = headRest(e, head));
  want.multiply(rest);
  _q.copy(want).multiply(_w.clone().invert());
  _q.slerpQuaternions(_id, _q.clone(), w * 0.9);
  turnBone(head, _q);
}
function headRest(e, head) { // rotação do osso da cabeça com o esqueleto de pé, olhando para a frente (+z)
  const q = new THREE.Quaternion();
  let done = false;
  e.model.traverse((o) => {
    if (done || !o.isSkinnedMesh) return;
    const i = o.skeleton.bones.indexOf(head);
    if (i < 0) return;
    q.setFromRotationMatrix(new THREE.Matrix4().extractRotation(o.skeleton.boneInverses[i].clone().invert()));
    done = true;
  });
  return q;
}

// Luz fraca em cima dele durante a cena (empresta a luz da tocha que vai apagar na explosão: sem criar luz nova).
export function spotBody(built, e, dt) {
  const t = built && !built.wrecked && (built.torches || [])[0];
  if (!t || !t.light) return;
  if (!t.spot) { t.spot = 0.001; t.home = null; t.light.color.setHex(0xcfc4ff); t.light.distance = 13; }
  t.spot = Math.min(1, t.spot + dt);
  t.base = 24 * t.spot;
  t.light.position.set(e.position.x + Math.sin(e.facing) * 1.5, 6.5, e.position.z + Math.cos(e.facing) * 1.5 + 1.8);
}

// ---------- A explosão destrói a sala ----------
export const CRATER = { r: 3.1, depth: 1.9, scorch: 8.5 };
let scorchTex = null;
function scorch() {
  if (scorchTex) return scorchTex;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(256, 256, 60, 256, 256, 250);
  gr.addColorStop(0, 'rgba(8,5,10,0.95)'); gr.addColorStop(0.42, 'rgba(10,7,12,0.8)'); gr.addColorStop(0.75, 'rgba(14,10,16,0.35)'); gr.addColorStop(1, 'rgba(14,10,16,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26; i++) { // riscos de queimado saindo do meio
    const a = i / 26 * Math.PI * 2 + rnd(-0.1, 0.1), l = rnd(150, 245);
    g.strokeStyle = `rgba(6,4,8,${rnd(0.35, 0.7)})`; g.lineWidth = rnd(3, 10); g.lineCap = 'round';
    g.beginPath(); g.moveTo(256 + Math.cos(a) * 80, 256 + Math.sin(a) * 80);
    g.quadraticCurveTo(256 + Math.cos(a + 0.08) * l * 0.6, 256 + Math.sin(a + 0.08) * l * 0.6, 256 + Math.cos(a) * l, 256 + Math.sin(a) * l); g.stroke();
  }
  scorchTex = new THREE.CanvasTexture(c); scorchTex.colorSpace = THREE.SRGBColorSpace;
  return scorchTex;
}
const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
const rockMats = [0x4a4450, 0x3a3540, 0x5a5360].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));

// Buraco de verdade: a tigela é desenhada primeiro e uma tampa invisível (só profundidade) impede o piso de cobri-la.
function makeCrater(x, z, top) {
  const G = new THREE.Group();
  G.name = 'cratera';
  const N = 40, rings = 7, edge = [];
  const s1 = rnd(0, 6), s2 = rnd(0, 6);
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; edge.push(CRATER.r * (1 + 0.07 * Math.sin(a * 5 + s1) + 0.05 * Math.sin(a * 11 + s2) + rnd(-0.02, 0.02))); }
  const pos = [], col = [], idx = [], c = new THREE.Color();
  for (let r = 0; r <= rings; r++) {
    const k = r / rings; // 0 = fundo, 1 = borda
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, rr = edge[i] * k, bump = r && r < rings ? rnd(-0.09, 0.09) : 0;
      pos.push(Math.cos(a) * rr, -CRATER.depth * (1 - k * k) + bump, Math.sin(a) * rr);
      c.setHex(k > 0.85 ? 0x5a4e58 : k > 0.5 ? 0x352a36 : 0x1c1620).multiplyScalar(rnd(0.8, 1.15));
      col.push(c.r, c.g, c.b);
      if (r) { const j = (i + 1) % N, A = (r - 1) * N + i, B = (r - 1) * N + j, C = r * N + i, D = r * N + j; idx.push(A, B, C, B, D, C); }
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  bg.setIndex(idx); bg.computeVertexNormals();
  const bowl = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: 0x191418 }));
  bowl.renderOrder = -10;
  bowl.position.y = top;
  const shape = new THREE.Shape(edge.map((r, i) => { const a = i / N * Math.PI * 2; return new THREE.Vector2(Math.cos(a) * r, -Math.sin(a) * r); }));
  const lid = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ colorWrite: false }));
  lid.rotation.x = -Math.PI / 2; lid.position.y = top + 0.03; lid.renderOrder = -9;
  const burn = new THREE.Mesh(new THREE.RingGeometry(CRATER.r * 0.93, CRATER.scorch, 64, 1), new THREE.MeshBasicMaterial({ map: scorch(), transparent: true, depthWrite: false }));
  const uv = burn.geometry.attributes.uv, bp = burn.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + bp.getX(i) / CRATER.scorch / 2, 0.5 + bp.getY(i) / CRATER.scorch / 2);
  burn.rotation.x = -Math.PI / 2; burn.position.y = top + 0.04; burn.renderOrder = 1;
  G.add(bowl, lid, burn);
  // Pedras na borda (sem brilho no buraco: parecia uma barreira verde tampando a cratera).
  for (let i = 0; i < 22; i++) {
    const a = i / 22 * Math.PI * 2 + rnd(-0.1, 0.1), rr = CRATER.r + rnd(0.05, 0.75);
    const m = new THREE.Mesh(rockGeo, rockMats[i % 3]);
    m.position.set(Math.cos(a) * rr, top + rnd(0, 0.18), Math.sin(a) * rr);
    m.scale.set(rnd(0.6, 1.5), rnd(0.5, 1.1), rnd(0.6, 1.3)); m.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); m.castShadow = true;
    G.add(m);
  }
  G.position.set(x, 0, z);
  return known(G);
}

// Depois da explosão (17/12, pedido do dono): o chão da sala inteira com um leve brilho verde e faíscas verdes caindo.
export const AFTER = { floor: 0.075, sparks: 110, high: 6.5, size: 0.3, fade: 2.5 };
let glowFloorTex = null;
function floorTex() { // manchas suaves que se repetem
  if (glowFloorTex) return glowFloorTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#777'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 22; i++) {
    const px = rnd(0, 256), py = rnd(0, 256), r = rnd(35, 80), v = i % 2 ? 255 : 40;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) {
      const gr = g.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
      gr.addColorStop(0, `rgba(${v},${v},${v},0.4)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }
  }
  glowFloorTex = new THREE.CanvasTexture(c);
  glowFloorTex.wrapS = glowFloorTex.wrapT = THREE.RepeatWrapping;
  return glowFloorTex;
}
function makeAfterglow(built, x, z, top) {
  const G = new THREE.Group(), W = built.halfW, D = built.halfD;
  G.name = 'brilhoVerde';
  const shape = new THREE.Shape([[-W, -D], [W, -D], [W, D], [-W, D]].map(([a, b]) => new THREE.Vector2(a, b)));
  const hole = new THREE.Path(); hole.absarc(x, -z, CRATER.r * 1.02, 0, Math.PI * 2, true); shape.holes.push(hole); // o buraco fica de fora
  const geo = new THREE.ShapeGeometry(shape, 32), uv = geo.attributes.uv, P = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 11, P.getY(i) / 11);
  const fl = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: floorTex(), color: 0x2fd46c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = top + 0.06; fl.renderOrder = 2;
  const n = AFTER.sparks, pos = new Float32Array(n * 3), S = [];
  const put = (i, y) => { S[i] = { x: rnd(-W + 0.5, W - 0.5), z: rnd(-D + 0.5, D - 0.5), v: rnd(0.7, 1.5), a: rnd(0, 6.28), w: rnd(0.1, 0.35) }; pos[i * 3 + 1] = y; };
  for (let i = 0; i < n; i++) put(i, rnd(0.3, AFTER.high));
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTexture(), color: 0x6dffa0, size: AFTER.size, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; pts.renderOrder = 6;
  G.add(fl, pts);
  built.group.add(known(G));
  let t = 0;
  const tick = (dt) => {
    t += dt;
    const k = Math.min(1, t / AFTER.fade);
    fl.material.opacity = AFTER.floor * k * (0.88 + 0.12 * Math.sin(t * 1.3));
    pts.material.opacity = 0.9 * k;
    for (let i = 0; i < n; i++) {
      const s = S[i]; let y = pos[i * 3 + 1] - s.v * dt;
      if (y < 0.2) { put(i, AFTER.high); y = AFTER.high; }
      pos[i * 3] = S[i].x + Math.sin(t * 1.4 + S[i].a) * S[i].w; pos[i * 3 + 1] = y; pos[i * 3 + 2] = S[i].z + Math.cos(t * 1.1 + S[i].a) * S[i].w;
    }
    pg.attributes.position.needsUpdate = true;
  };
  tick(0);
  return { tick, group: G };
}

// Destrói tudo o que está na sala: móveis, caixões, altares, pilares, estandartes; metade das tochas apaga.
// Roda igual nas duas telas. Sem mexer nas paredes e nas portas (a saída continua).
export function wreckRoom(built, world, { vfx, debris }, x, z) {
  if (!built || built.wrecked) return;
  built.wrecked = true;
  const dropRect = (b) => {
    if (!b.rect || !world) return;
    const k = world.rects.indexOf(b.rect);
    if (k >= 0) { world.rects.splice(k, 1); world.version = (world.version || 0) + 1; }
  };
  const chunk = (px, py, pz, s, mat, pow = 1) => {
    const m = known(new THREE.Mesh(rockGeo, mat));
    m.scale.set(s * rnd(0.6, 1.4), s * rnd(0.5, 1), s * rnd(0.6, 1.4));
    m.position.set(px + rnd(-0.5, 0.5), py, pz + rnd(-0.5, 0.5));
    const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz) || 1, v = rnd(3, 8) * pow;
    debris.add(m, new THREE.Vector3(dx / d * v + rnd(-2, 2), rnd(4, 9) * pow, dz / d * v + rnd(-2, 2)), new THREE.Vector3(rnd(-12, 12), rnd(-8, 8), rnd(-12, 12)), { x: 0, z: 0 }, 0.12, rnd(14, 40));
  };
  const seen = new Set();
  for (const b of built.breakables || []) { if (!b.broken && b.obj.visible) seen.add(b.obj); b.broken = true; b.obj.visible = false; dropRect(b); for (const r of b.riders || []) r.obj.visible = false; }
  for (const s of built.solids || []) { if (!s.down && s.obj.visible) seen.add(s.obj); s.down = true; s.obj.visible = false; dropRect(s); }
  for (const o of built.propObjs || []) { if (o.visible) seen.add(o); o.visible = false; }
  const box = new THREE.Box3();
  for (const o of seen) {
    o.visible = true; box.setFromObject(o); o.visible = false;
    if (box.isEmpty()) continue;
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, h = box.max.y - box.min.y;
    const n = Math.min(6, 2 + Math.round(h * 1.2));
    for (let i = 0; i < n; i++) chunk(cx, box.min.y + h * rnd(0.2, 0.9), cz, rnd(0.45, 0.9), rockMats[i % 3]);
    vfx.puff(new THREE.Vector3(cx, 0, cz));
  }
  // Tochas: metade apaga; as outras queimam mais fracas.
  (built.torches || []).forEach((t, i) => {
    if (i % 2) { t.base *= 0.75; return; }
    if (t.sprite) { t.sprite.visible = false; }
    t.base *= 0.18;
  });
  const t0 = (built.torches || [])[0];
  if (t0 && t0.light) { // a luz de uma tocha apagada vira uma luz verde fraca no alto, para a sala toda (sem criar luz nova)
    t0.light.position.set(x, 5, z); t0.light.color.setHex(GREEN); t0.light.distance = 24; t0.home = null; t0.base = 9; t0.light.intensity = 2;
  }
  debris.pit = { x, z, r: CRATER.r * 0.92 }; // pedaços que caem no buraco somem lá dentro
  const C = makeCrater(x, z, 0.12);
  built.group.add(C);
  built.crater = { x, z, r: CRATER.r, group: C };
  built.afterglow = makeAfterglow(built, x, z, 0.12); // atmos.js chama o tick
  if (world) for (const [hw, hd] of [[2.85, 1.2], [2.4, 2.0], [1.4, 2.75]]) world.addRect(x - hw, z - hd, x + hw, z + hd);
  for (let i = 0; i < 26; i++) chunk(x, 0.4, z, rnd(0.4, 1.2), rockMats[i % 3], 1.25);
}
