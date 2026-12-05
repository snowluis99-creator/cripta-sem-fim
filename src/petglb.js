// Pets com modelo de artista (05/12, pedido do dono: "nada de low poly"). Por enquanto só o Lobo Sombrio:
// "Magic Wolf" de alice.duarte13 (Sketchfab, CC BY 4.0) — art/pets/lobo.json, com 15 animações próprias.
// O modelo é o mesmo nas 4 fases; muda tamanho (STAGE_SCALE), cor do pelo, brilho da juba/olhos e aura no Ápice.
// Enquanto o arquivo não carregou, o pet usa o modelo antigo feito por código (petparts.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const PET_CREDITS = ['"Magic Wolf" por alice.duarte13 (sketchfab.com/liiceduarte), licença CC BY 4.0'];

const FILES = { lobo: 'art/pets/lobo.json' };
const HEIGHT = 1.6; // altura do lobo (orelhas) no tamanho 1 → Filhote 1,0 · Jovem 1,36 · Ápice 2,1 (passada mais longa = patas no ritmo certo)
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
export function petGround(id) { return loaded[id] && loaded[id].ground; }
// Velocidade máxima natural (galope um pouco acelerado): o pet não corre mais rápido do que as patas mostram.
export function glbMaxSpeed(p) { const G = petGround(p.id); return G && G.run ? G.run * p.scale * 2.3 : 99; }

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
  // Velocidade do chão de cada passada (u/s no tamanho 1): quanto a pata que está apoiada anda para trás.
  // Com isso o jogo acerta a velocidade da animação com a do movimento (sem "patinar").
  const paws = ['FrontPawL', 'FrontPawR', 'HindPawL', 'HindPawR'].map((n) => { let r = null; scene.traverse((o) => { if (!r && o.name.startsWith(n)) r = o; }); return r; }).filter(Boolean);
  const ground = {};
  for (const n of ['walk', 'trot', 'run']) {
    const clip = clips[n]; if (!clip) continue;
    const a = mixer.clipAction(clip); a.play();
    const N = 60, tr = paws.map(() => []);
    for (let i = 0; i <= N; i++) {
      mixer.setTime(clip.duration * i / N); scene.updateMatrixWorld(true);
      paws.forEach((pw, j) => { const v = pw.getWorldPosition(new THREE.Vector3()); tr[j].push(v); });
    }
    a.stop();
    let sum = 0, cnt = 0;
    for (const t of tr) {
      const minY = Math.min(...t.map((v) => v.y));
      for (let i = 1; i < t.length; i++) if (t[i].y < minY + 6 && t[i - 1].y < minY + 6) { const dd = Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z); if (dd > 0.01) { sum += dd; cnt++; } }
    }
    ground[n] = cnt ? (sum / cnt) / (clip.duration / N) * norm : 2;
  }
  mixer.stopAllAction();
  const mats = new Map();
  scene.traverse((o) => { if (o.isMesh) mats.set(o.material.name, o.material); });
  return { scene, clips, yaw, norm, minY: box.min.y, mats, tex: {}, ground };
}

// Pelo do Lobo Sombrio: o cinza-claro vira cinza-escuro (olhos continuam azul-gelo, como na referência do dono) e o azul da juba vira cinza (pedido do dono, mais claro a cada fase).
const LOOK = [
  { fur: 0.74, furAdd: 30, mane: [0.86, 0.86, 0.90], glow: 0.0, eye: 0.8 },
  { fur: 0.70, furAdd: 28, mane: [0.90, 0.90, 0.94], glow: 0.06, eye: 1.2 },
  { fur: 0.66, furAdd: 26, mane: [0.94, 0.94, 0.98], glow: 0.15, eye: 1.8 },
  { fur: 0.62, furAdd: 24, mane: [1.00, 1.00, 1.04], glow: 0.28, eye: 2.6 },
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
  const tilt = new THREE.Group(); // inclinação nas curvas e no bote (eixos do pet: X = lado, Z = frente)
  tilt.position.y = HEIGHT * 0.45; inner.position.y -= HEIGHT * 0.45;
  tilt.add(inner);
  const root = new THREE.Group();
  root.add(tilt);
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const [n, clip] of Object.entries(M.clips)) act[n] = mixer.clipAction(clip);
  for (const n of ['claw attack', 'flame thrower', 'damage']) { act[n].setLoop(THREE.LoopOnce, 1); act[n].clampWhenFinished = true; }
  act.Idle.play();
  const bone = (n) => { let r = null; model.traverse((o) => { if (!r && o.name.startsWith(n)) r = o; }); return r; };
  const rig = { kind: 'glb', glb: true, root, inner, tilt, mixer, act, cur: act.Idle, loco: 'Idle', fly: false, legs: [], tails: [], tail: [], wings: [], eyeGlows: [], spin: [],
    head: bone('Head_029'), jaw: bone('jaw_033'), neck: bone('Spine006'), ground: M.ground, look: 0, jawOpen: 0, lean: 0 };
  rig.rest = [rig.head, rig.jaw, rig.neck].filter(Boolean).map((b) => [b, b.quaternion.clone()]);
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

// Animação: parado / andar / trote / galope com a velocidade da animação igual à do chão (patas não patinam);
// golpes com deslocamento de verdade (o pets.js faz o bote: p.pounce); camada por código por cima:
// cabeça olha para o alvo, mandíbula abre na mordida, corpo inclina nas curvas e no salto.
function fadeTo(r, a, t = 0.18) {
  if (r.cur === a) return;
  a.reset().setEffectiveWeight(1).play();
  r.cur.crossFadeTo(a, t, false);
  r.cur = a;
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3(), _v = new THREE.Vector3();
function rotWorld(bone, axis, ang) { // gira o osso em torno de um eixo do mundo (não depende dos eixos do osso)
  if (!bone || !ang) return;
  bone.parent.getWorldQuaternion(_q2);
  _q.setFromAxisAngle(axis, ang);
  bone.quaternion.premultiply(_q2.clone().invert().multiply(_q).multiply(_q2));
}
export function animateGlb(p, dt) {
  const r = p.rig, A = r.act, G = r.ground || {};
  const lx = p._lx ?? p.position.x, lz = p._lz ?? p.position.z;
  const sp = dt > 0 ? Math.hypot(p.position.x - lx, p.position.z - lz) / dt : 0;
  p._lx = p.position.x; p._lz = p.position.z;
  p.spd = (p.spd || 0) + (Math.min(sp, 40) - (p.spd || 0)) * Math.min(1, dt * 12);
  const sc = Math.max(0.3, p.scale);
  // golpes (começam quando o pets.js liga atkT)
  const atkNew = p.atkT > 0 && !(r.lastAtk > 0) ? p.atkKind : null;
  r.lastAtk = p.atkT;
  if (atkNew) {
    if (atkNew === 'howl' || atkNew === 'breath') { r.oneShot = A['flame thrower']; r.oneT = 0.8; A['flame thrower'].timeScale = 1; fadeTo(r, A['flame thrower'], 0.1); }
    else if (atkNew === 'leap') { r.oneShot = A.run; r.oneT = 0.42; A.run.timeScale = 1.15; fadeTo(r, A.run, 0.06); A.run.time = 0.05; r.biteT = 0.42; }
    else { r.oneShot = A['claw attack']; r.oneT = 0.74; A['claw attack'].timeScale = 1.55; fadeTo(r, A['claw attack'], 0.08); r.biteT = 0.5; }
  }
  if (r.oneShot) { r.oneT -= dt; if (r.oneT <= 0 || (r.oneShot !== A.run && !p.pounce && p.spd > 2.2 * sc)) r.oneShot = null; } // voltou a correr: larga o golpe (sem patinar)
  if (!r.oneShot) {
    const s = p.spd;
    const gW = (G.walk || 2) * sc, gT = (G.trot || 2.6) * sc, gR = (G.run || 4) * sc;
    let loco, base;
    if (p.dash) { loco = 'run'; base = gR; }
    else if (s > gT * 1.35) { loco = 'run'; base = gR; }
    else if (s > gW * 1.25) { loco = 'trot'; base = gT; }
    else if (s > 0.25 * sc) { loco = 'walk'; base = gW; }
    else loco = p.target && p.target.alive && Math.hypot(p.target.position.x - p.position.x, p.target.position.z - p.position.z) < 7 ? 'Idle.002' : 'Idle';
    const a = A[loco];
    a.timeScale = base ? Math.min(2.6, Math.max(0.55, (p.dash ? Math.max(s, gR * 1.6) : s) / base)) : 1;
    fadeTo(r, a, loco === 'Idle' || loco === 'Idle.002' ? 0.3 : 0.22);
  }
  for (const [b, q] of r.rest) b.quaternion.copy(q); // a camada por código não acumula em ossos sem animação
  r.mixer.update(dt);
  // ---- camada por código ----
  const t = p.time += dt;
  const turn = wrapA(p.facing - p.group.rotation.y);
  const turnRate = Math.min(1, dt * (p.pounce ? 10 : 7));
  p.group.rotation.y += turn * turnRate;
  p.group.position.y = p.lift || 0;
  // inclina para dentro da curva quando corre; empina/abaixa no bote
  const leanWant = Math.max(-0.22, Math.min(0.22, -turn * Math.min(1, p.spd / (4 * sc)) * 0.5));
  r.lean += (leanWant - r.lean) * Math.min(1, dt * 6);
  r.tilt.rotation.z = r.lean;
  const P = p.pounce, pitchWant = P ? -Math.sin(Math.min(1, P.t / P.dur) * Math.PI) * 0.25 + (P.t / P.dur > 0.6 ? 0.08 : 0) : 0;
  r.tilt.rotation.x += (pitchWant - r.tilt.rotation.x) * Math.min(1, dt * 14);
  // cabeça vira para o alvo (até ~40°), suave
  let lookWant = 0;
  const tg = p.target && p.target.alive ? p.target : null;
  if (tg) lookWant = Math.max(-0.7, Math.min(0.7, wrapA(Math.atan2(tg.position.x - p.position.x, tg.position.z - p.position.z) - p.group.rotation.y)));
  r.look += (lookWant - r.look) * Math.min(1, dt * 6);
  _ax.set(0, 1, 0);
  if (r.neck) rotWorld(r.neck, _ax, r.look * 0.4);
  if (r.head) rotWorld(r.head, _ax, r.look * 0.6);
  // mordida: a boca abre no começo do bote e fecha com força no acerto
  if (r.biteT > 0) r.biteT -= dt;
  const bk = r.biteT > 0 ? r.biteT : 0;
  const jawWant = bk > 0.18 ? 0.75 : bk > 0 ? 0.75 * (bk / 0.18) : 0;
  r.jawOpen += (jawWant - r.jawOpen) * Math.min(1, dt * (jawWant > r.jawOpen ? 18 : 30));
  if (r.jaw && r.jawOpen > 0.01 && r.head) { r.head.updateWorldMatrix(true, false); _v.set(1, 0, 0).applyQuaternion(r.head.getWorldQuaternion(_q2)); rotWorld(r.jaw, _v, r.jawOpen * (r.jawSign || 1)); }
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
  if (p.evoFx > 0) { const k = p.scale * (1 + Math.sin(p.evoFx * 20) * 0.08 * p.evoFx); r.root.scale.setScalar(k); if (p.evoFx - dt <= 0) r.root.scale.setScalar(p.scale); }
  p.shadow.visible = true;
  p.shadow.position.y = 0.02 - p.group.position.y;
}
function wrapA(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
