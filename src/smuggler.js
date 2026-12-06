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

// ---------- Ovo e ninho: eggs.js (06/12: um ovo diferente para cada pet) ----------
export { nestWithEgg, shakeEgg, eggShards, eggColor } from './eggs.js';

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
