// Pets com modelo de artista (05/12, pedido do dono: "nada de low poly"). Por enquanto só o Lobo Sombrio:
// "Magic Wolf" de alice.duarte13 (Sketchfab, CC BY 4.0) — art/pets/lobo.json, com 15 animações próprias.
// O modelo é o mesmo nas 4 fases; muda tamanho (STAGE_SCALE), cor do pelo, brilho da juba/olhos e aura no Ápice.
// Enquanto o arquivo não carregou, o pet usa o modelo antigo feito por código (petparts.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const PET_CREDITS = ['"Magic Wolf" por alice.duarte13 (sketchfab.com/liiceduarte), licença CC BY 4.0'];

const FILES = { lobo: 'art/pets/lobo.json' };
const HEIGHT = 1.25; // altura do lobo (orelhas) no tamanho 1 → Filhote 0,78 · Ápice 1,65
const loaded = {};

export function preloadPetModels() {
  for (const [id, url] of Object.entries(FILES)) {
    if (loaded[id]) continue;
    loaded[id] = { pending: true };
    new GLTFLoader().loadAsync(url).then((g) => { loaded[id] = prepare(g); })
      .catch((e) => { console.warn('pet glb', id, e); loaded[id] = null; });
  }
}
export function hasPetModel(id) { return !!(loaded[id] && loaded[id].scene); }

function prepare(g) {
  const scene = g.scene;
  scene.updateMatrixWorld(true);
  // tamanho real (pele animada na pose parada) e direção da cabeça
  const mixer = new THREE.AnimationMixer(scene);
  const idle = g.animations.find((a) => a.name.endsWith('|Idle'));
  if (idle) { mixer.clipAction(idle).play(); mixer.setTime(0.1); }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  scene.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const head = scene.getObjectByName('Head_029'), tail = scene.getObjectByName('tail_base_010');
  const hp = head.getWorldPosition(new THREE.Vector3()), tp = tail.getWorldPosition(new THREE.Vector3());
  mixer.stopAllAction();
  const yaw = -Math.atan2(hp.x - tp.x, hp.z - tp.z); // gira para a cabeça ficar em +Z (frente do pet no jogo)
  const norm = HEIGHT / (box.max.y - box.min.y);
  const clips = {};
  for (const a of g.animations) clips[a.name.split('|')[1]] = a;
  const mats = new Map();
  scene.traverse((o) => { if (o.isMesh) mats.set(o.material.name, o.material); });
  return { scene, clips, yaw, norm, minY: box.min.y, mats, tex: {} };
}

// Pelo do Lobo Sombrio: o cinza-claro vira cinza-escuro (olhos continuam azul-gelo, como na referência do dono) e o azul da juba vira cinza (pedido do dono, mais claro a cada fase).
const LOOK = [
  { fur: 0.52, furAdd: 26, mane: [0.50, 0.50, 0.53], glow: 0.0, eye: 0.8 },
  { fur: 0.48, furAdd: 24, mane: [0.56, 0.56, 0.59], glow: 0.06, eye: 1.2 },
  { fur: 0.44, furAdd: 21, mane: [0.62, 0.62, 0.66], glow: 0.15, eye: 1.8 },
  { fur: 0.40, furAdd: 18, mane: [0.70, 0.70, 0.74], glow: 0.28, eye: 2.6 },
];
function stageTextures(M, stage) {
  if (M.tex[stage]) return M.tex[stage];
  const src = M.mats.get('mat_test.002').map;
  const img = src.image, w = img.width, h = img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), a = d.data;
  const e = new ImageData(w, h), ea = e.data; // brilho só na juba
  const L = LOOK[stage];
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], gg = a[i + 1], b = a[i + 2];
    const lum = (r + gg + b) / 3, blue = b - (r + gg) / 2;
    const k = Math.min(1, Math.max(0, (blue - 18) / 60)); // 0 = pelo cinza, 1 = juba azul
    const fr = L.furAdd + lum * L.fur, fg = L.furAdd + lum * L.fur * 0.95, fb = L.furAdd * 1.25 + lum * L.fur * 1.12;
    const v = Math.max(b, 40);
    const mr = v * L.mane[0], mg = v * L.mane[1], mb = v * L.mane[2];
    a[i] = fr + (mr - fr) * k; a[i + 1] = fg + (mg - fg) * k; a[i + 2] = fb + (mb - fb) * k;
    const q = k * L.glow * (v / 255);
    ea[i] = mr * q; ea[i + 1] = mg * q; ea[i + 2] = mb * q; ea[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.flipY = src.flipY; map.anisotropy = 4;
  let emi = null;
  if (L.glow > 0) {
    const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; c2.getContext('2d').putImageData(e, 0, 0);
    emi = new THREE.CanvasTexture(c2); emi.colorSpace = THREE.SRGBColorSpace; emi.flipY = src.flipY;
  }
  return (M.tex[stage] = { map, emi });
}

// Monta o lobo para o Pet (mesmos campos que o pets.js usa do rig antigo: root, kind, fly, aura...).
export function buildPetGlb(id, stage, ghost, color) {
  const M = loaded[id];
  const model = SkeletonUtils.clone(M.scene);
  const T = stageTextures(M, stage), L = LOOK[stage];
  const ghostMat = ghost ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, transparent: true, opacity: 0.45, depthWrite: false }) : null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = !ghost;
    if (ghost) { o.material = ghostMat; return; }
    const m = o.material.clone();
    if (m.name === 'mat_test.002') {
      m.map = T.map;
      if (T.emi) { m.emissiveMap = T.emi; m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = 1; }
      m.roughness = 0.85;
    } else if (m.name === 'mat_test.001' && m.emissiveMap) {
      m.emissive = new THREE.Color(0xffffff); m.emissiveIntensity = L.eye; // olhos e garras
    }
    o.material = m;
  });
  const inner = new THREE.Group();
  inner.add(model);
  inner.rotation.y = M.yaw;
  inner.scale.setScalar(M.norm);
  inner.position.y = -M.minY * M.norm;
  const root = new THREE.Group();
  root.add(inner);
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const [n, clip] of Object.entries(M.clips)) act[n] = mixer.clipAction(clip);
  for (const n of ['claw attack', 'flame thrower', 'damage']) { act[n].setLoop(THREE.LoopOnce, 1); act[n].clampWhenFinished = true; }
  act.Idle.play();
  const rig = { kind: 'glb', glb: true, root, mixer, act, cur: act.Idle, loco: 'Idle', fly: false, legs: [], tails: [], tail: [], wings: [], eyeGlows: [], spin: [] };
  if (stage >= 3 && !ghost) addAura(rig, 0x8a5cff, HEIGHT * 1.3);
  return rig;
}

function addAura(rig, color, h) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  g.add(ring);
  const motes = [], tex = moteTex();
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(0.35); s.userData.ph = Math.random(); s.userData.a = Math.random() * 6.28; g.add(s); motes.push(s);
  }
  g.userData = { ring, motes, h };
  rig.root.add(g);
  rig.aura = g;
}
let mote = null;
function moteTex() {
  if (mote) return mote;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (mote = new THREE.CanvasTexture(c));
}

// Animação: parado / andar / trote / corrida pela velocidade real; golpe, uivo e "levou golpe" por cima.
function fadeTo(r, a, t = 0.18) {
  if (r.cur === a) return;
  a.reset().setEffectiveWeight(1).play();
  r.cur.crossFadeTo(a, t, false);
  r.cur = a;
}
export function animateGlb(p, dt) {
  const r = p.rig, A = r.act;
  const lx = p._lx ?? p.position.x, lz = p._lz ?? p.position.z;
  const sp = dt > 0 ? Math.hypot(p.position.x - lx, p.position.z - lz) / dt : 0;
  p._lx = p.position.x; p._lz = p.position.z;
  p.spd = (p.spd || 0) + (sp - (p.spd || 0)) * Math.min(1, dt * 10);
  const s = p.spd / Math.max(0.6, p.scale); // velocidade "do tamanho do lobo"
  // golpe / uivo: começa quando o ataque começa
  const atkNew = p.atkT > 0 && !(r.lastAtk > 0) ? p.atkKind : null;
  r.lastAtk = p.atkT;
  if (atkNew) {
    const n = atkNew === 'howl' || atkNew === 'breath' ? 'flame thrower' : 'claw attack';
    r.oneShot = A[n]; r.oneT = n === 'claw attack' ? 0.55 : 0.8;
    A[n].timeScale = n === 'claw attack' ? 2.1 : 1.0;
    fadeTo(r, A[n], 0.08);
  }
  if (r.oneShot) { r.oneT -= dt; if (r.oneT <= 0) r.oneShot = null; }
  if (!r.oneShot) {
    const loco = p.dash || s > 6.5 ? 'run' : s > 3.2 ? 'trot' : s > 0.5 ? 'walk' : 'Idle';
    const a = A[loco];
    if (loco === 'run') a.timeScale = p.dash ? 1.4 : Math.min(1.5, Math.max(0.8, s / 8));
    else if (loco === 'trot') a.timeScale = Math.min(1.4, Math.max(0.8, s / 4.5));
    else if (loco === 'walk') a.timeScale = Math.min(1.5, Math.max(0.6, s / 2));
    else a.timeScale = 1;
    fadeTo(r, a, 0.2);
  }
  r.mixer.update(dt);
  p.group.position.y = p.lift || 0;
  p.group.rotation.y += wrapA(p.facing - p.group.rotation.y) * Math.min(1, dt * 14);
  const t = p.time += dt;
  if (r.aura) {
    const U = r.aura.userData;
    U.ring.rotation.z += dt * 0.8;
    U.ring.material.opacity = 0.35 + Math.sin(t * 2.5) * 0.15;
    for (const m of U.motes) {
      m.userData.ph = (m.userData.ph + dt * 0.35) % 1;
      const q = m.userData.ph;
      m.position.set(Math.cos(m.userData.a + t * 0.5) * 0.9, q * U.h, Math.sin(m.userData.a + t * 0.5) * 0.9);
      m.material.opacity = Math.sin(q * Math.PI) * 0.85;
    }
  }
  if (p.evoFx > 0) { const sc = p.scale * (1 + Math.sin(p.evoFx * 20) * 0.08 * p.evoFx); r.root.scale.setScalar(sc); if (p.evoFx - dt <= 0) r.root.scale.setScalar(p.scale); }
  p.shadow.visible = true;
  p.shadow.position.y = 0.02 - p.group.position.y;
}
function wrapA(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
