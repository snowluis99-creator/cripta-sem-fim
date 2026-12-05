// Sala Perdida dos Clandestinos (05/12): peças feitas em código e a lógica da sala que o run.js chama.
// - Cadeado na porta de saída (só abre com a chave que o Contrabandista deixa cair).
// - Chave dourada no chão; ninho com o ovo misterioso (choca um pet: pets.js).
// - Figura do Contrabandista para o ícone da porta.
import * as THREE from 'three';
import { instance } from './assets.js';
import { getGlowTexture } from './dungeon/builder.js';
import { getClip } from './animation.js';
import { attachWeapon } from './characters.js';
import { blackCloth } from './enemies.js';

export const SMUGGLER_MODELS = ['dungeon/key.gltf'];

function glowSprite(color, size, op = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
  s.scale.setScalar(size);
  s.userData.noLight = true;
  return s;
}

// Ícone da porta: o Contrabandista (roupa preta, máscara, besta de mão), pose parada.
export function smugglerFigure(scale = 0.8) {
  const m = instance('heroes/Rogue_Hooded.glb');
  m.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const tx = o.material.map && blackCloth(o.material.map);
    o.material = o.material.clone();
    if (tx) o.material.map = tx; else o.material.color.setHex(0x34343c);
  });
  attachWeapon(m, 'handslot.r', { model: 'weapons/heroes/crossbow_1handed.gltf', rot: [0, 0, 0] });
  try { const mixer = new THREE.AnimationMixer(m); mixer.clipAction(getClip('Idle_B')).play(); mixer.update(0.3); } catch (e) { /* pose padrão */ }
  m.scale.setScalar(scale);
  m.position.y = -1.3 * scale;
  const g = new THREE.Group();
  g.add(m, glowSprite(0x9a7bff, 1.9, 0.9));
  return g;
}

// Chave dourada (modelo da KayKit, dourado e brilhando).
export function keyModel(scale = 1.6) {
  const k = instance('dungeon/key.gltf');
  k.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.color.setHex(0xffcf4a); o.material.metalness = 0.6; o.material.roughness = 0.3;
    o.material.emissive = new THREE.Color(0xb57a10); o.material.emissiveIntensity = 0.55;
  });
  k.scale.setScalar(scale);
  k.position.x = -0.25 * scale; // pivô da peça fica perto da argola: centraliza
  const g = new THREE.Group();
  g.add(k, glowSprite(0xffc24a, 2.2, 0.85));
  return g;
}

// Cadeado de ferro com placa de latão (preso nas grades da porta). parts.shackle sobe ao abrir.
export function padlockModel() {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3a42, metalness: 0.8, roughness: 0.38 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9953a, metalness: 0.75, roughness: 0.3, emissive: 0x3a2400, emissiveIntensity: 0.4 });
  // Corpo: retângulo de cantos redondos com chanfro.
  const sh = new THREE.Shape(), w = 0.42, h = 0.5, r = 0.1;
  sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h);
  sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 8 }), iron);
  body.geometry.translate(0, 0, -0.11);
  g.add(body);
  // Placa da fechadura + buraco da chave.
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 20), brass);
  plate.rotation.x = Math.PI / 2; plate.position.set(0, -0.08, 0.17);
  g.add(plate);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12), new THREE.MeshBasicMaterial({ color: 0x050505 }));
  hole.rotation.x = Math.PI / 2; hole.position.set(0, -0.04, 0.19);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.05), hole.material);
  slot.position.set(0, -0.12, 0.19);
  g.add(hole, slot);
  // Rebites.
  for (const [x, y] of [[-0.3, 0.38], [0.3, 0.38], [-0.3, -0.38], [0.3, -0.38]]) {
    const rv = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), brass);
    rv.position.set(x, y, 0.17); g.add(rv);
  }
  // Alça (meia rosca + duas pernas).
  const shackle = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 10, 24, Math.PI), iron);
  arc.position.y = 0.62;
  shackle.add(arc);
  for (const x of [-0.27, 0.27]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.3, 10), iron);
    leg.position.set(x, 0.5, 0); shackle.add(leg);
  }
  g.add(shackle);
  g.userData.shackle = shackle;
  return g;
}

// ---------- Ovo e ninho ----------
let eggTex = null;
function eggTextures() {
  if (eggTex) return eggTex;
  const S = 256;
  const base = document.createElement('canvas'), glowC = document.createElement('canvas');
  base.width = base.height = glowC.width = glowC.height = S;
  const b = base.getContext('2d'), e = glowC.getContext('2d');
  const grd = b.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, '#2b2340'); grd.addColorStop(0.5, '#1c2a3a'); grd.addColorStop(1, '#141820');
  b.fillStyle = grd; b.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  // Escamas/pintas escuras e douradas.
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 1 + Math.random() * 5;
    b.fillStyle = Math.random() < 0.18 ? 'rgba(214,170,80,0.85)' : 'rgba(8,8,14,0.5)';
    b.beginPath(); b.ellipse(x, y, r * 1.4, r, Math.random() * 3, 0, Math.PI * 2); b.fill();
  }
  // Veias que brilham (rachaduras de energia).
  const vein = (x, y, a, len, w) => {
    for (const ctx of [b, e]) { ctx.strokeStyle = ctx === b ? '#7a5cff' : '#ffffff'; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); }
    let px = x, py = y;
    for (let i = 0; i < len; i++) {
      a += (Math.random() - 0.5) * 0.9;
      px += Math.cos(a) * 9; py += Math.sin(a) * 9;
      for (const ctx of [b, e]) ctx.lineTo(((px % S) + S) % S, py);
      if (Math.random() < 0.12 && w > 1.2) vein(px, py, a + (Math.random() < 0.5 ? 1 : -1), len / 2, w * 0.6);
    }
    for (const ctx of [b, e]) ctx.stroke();
  };
  for (let i = 0; i < 7; i++) vein(Math.random() * S, S * (0.3 + Math.random() * 0.5), -Math.PI / 2 + (Math.random() - 0.5), 14, 2.4);
  const t1 = new THREE.CanvasTexture(base), t2 = new THREE.CanvasTexture(glowC);
  t1.colorSpace = THREE.SRGBColorSpace; t1.wrapS = t2.wrapS = THREE.RepeatWrapping;
  return (eggTex = { map: t1, glow: t2 });
}

// Forma do ovo (perfil girado): base larga, ponta mais fina. Altura ~1,25.
function eggGeometry() {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, a = -Math.PI / 2 + t * Math.PI;
    const y = Math.sin(a), k = y < 0 ? 1 : 1 - y * 0.18;
    pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * 0.46 * k), 0.6 + y * (y < 0 ? 0.52 : 0.68)));
  }
  return new THREE.LatheGeometry(pts, 40);
}

export function nestWithEgg() {
  const g = new THREE.Group();
  // Ninho: anel de galhos entrelaçados (cilindros finos tortos) + feno dentro.
  const barks = [0x5a3b1f, 0x6e4a26, 0x4a3018, 0x7a5a32].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const twig = new THREE.CylinderGeometry(0.035, 0.05, 1, 6);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2 * 3 + Math.random() * 0.4, layer = (i % 5) / 5;
    const R = 0.95 + Math.random() * 0.22 - layer * 0.12;
    const m = new THREE.Mesh(twig, barks[i % barks.length]);
    m.scale.set(1, 0.9 + Math.random() * 0.8, 1);
    m.position.set(Math.cos(a) * R, 0.1 + layer * 0.42 + Math.random() * 0.06, Math.sin(a) * R);
    m.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.5, 0, 0);
    m.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), -a + (Math.random() - 0.5) * 0.6);
    m.castShadow = true;
    g.add(m);
  }
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.6, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xc9a050, roughness: 1 }));
  inner.position.y = 0.16; g.add(inner);
  const T = eggTextures();
  const egg = new THREE.Mesh(eggGeometry(), new THREE.MeshStandardMaterial({
    map: T.map, emissiveMap: T.glow, emissive: 0x8a6cff, emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.2,
  }));
  egg.position.y = 0.26;
  egg.castShadow = true;
  g.add(egg);
  const halo = glowSprite(0x8a6cff, 3.2, 0.5);
  halo.position.y = 0.95;
  g.add(halo);
  const light = new THREE.PointLight(0x9a7bff, 6, 7, 1.6);
  light.position.y = 1.4;
  g.add(light);
  g.userData = { egg, halo, light };
  return g;
}

// Ovo chocando: tremendo cada vez mais, brilho subindo; k = 0..1. Devolve o deslocamento do ovo.
export function shakeEgg(nest, k, t) {
  const { egg, halo, light } = nest.userData;
  const amp = 0.04 + k * k * 0.22;
  egg.rotation.z = Math.sin(t * (14 + k * 30)) * amp;
  egg.rotation.x = Math.cos(t * (11 + k * 26)) * amp * 0.6;
  egg.material.emissiveIntensity = 1.2 + k * 5;
  halo.material.opacity = 0.5 + k * 0.5;
  halo.scale.setScalar(3.2 + k * 2.5);
  light.intensity = 6 + k * 30;
}

// Cascas voando quando o ovo quebra.
export function eggShards(vfx, pos) {
  const T = eggTextures();
  const mat = new THREE.MeshStandardMaterial({ map: T.map, emissiveMap: T.glow, emissive: 0x8a6cff, emissiveIntensity: 2, roughness: 0.4, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.46, 6, 4, Math.random() * 6, 0.9, Math.random() * 2, 0.8), mat);
    m.position.set(pos.x, 0.9, pos.z);
    const a = Math.random() * Math.PI * 2, sp = 3 + Math.random() * 4;
    const vel = new THREE.Vector3(Math.cos(a) * sp, 5 + Math.random() * 5, Math.sin(a) * sp);
    const spin = new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10);
    vfx.add(m, 1.6, (o, k, dt) => {
      vel.y -= 20 * dt;
      o.position.addScaledVector(vel, dt);
      if (o.position.y < 0.08) { o.position.y = 0.08; vel.set(vel.x * 0.5, -vel.y * 0.3, vel.z * 0.5); spin.multiplyScalar(0.5); }
      o.rotation.x += spin.x * dt; o.rotation.y += spin.y * dt; o.rotation.z += spin.z * dt;
      if (k > 0.75) o.scale.setScalar(1 - (k - 0.75) * 4);
    });
  }
}

// Cadeado abrindo: a alça pula para cima, o cadeado gira, cai no chão e some. done() no fim.
export function padlockOpen(p, vfx, done) {
  const body = p.body, sh = body.userData.shackle, y0 = body.position.y;
  const vel = new THREE.Vector3(0.6, 2.5, 1.6);
  let fallen = false;
  vfx.sparks(new THREE.Vector3(p.pos.x, y0 + 0.4, p.pos.z + 0.3), 0xffd36a, 12);
  vfx.add(new THREE.Object3D(), 1.6, (o, k, dt) => {
    if (k < 0.15) { sh.position.y = (k / 0.15) * 0.28; return; }
    if (!fallen) {
      vel.y -= 14 * dt;
      body.position.addScaledVector(vel, dt);
      body.rotation.z -= dt * 5; body.rotation.x += dt * 3;
      if (body.position.y < 0.3) { body.position.y = 0.3; fallen = true; }
    }
    if (k > 0.7) body.scale.setScalar(Math.max(0.01, 1 - (k - 0.7) / 0.3));
    if (k > 0.98 && done) { done(); done = null; }
  });
}
