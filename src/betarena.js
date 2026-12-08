// Sala de Apostas: a "sala enorme vazia" da batalha, os bonecos das peças, o Homem de Terno e os retratos.
import * as THREE from 'three';
import { instance } from './assets.js';
import { Animator } from './animation.js';
import { makeCharacter, attachWeapon, makeFlashable } from './characters.js';
import { heroWith } from './heroes.js';
import { ENEMIES } from './enemies.js';
import { BET_ROSTER, BET_SKEL_ANIMS, BET_HERO_ANIMS } from './betdata.js';
import { getGlowTexture } from './dungeon/builder.js';

// A arena fica longe da masmorra (mesmo lugar nos dois computadores do co-op: efeitos e números viajam pela rede).
export const ARENA = { x: 0, z: -720, halfW: 22, halfD: 13 };
export const BET_MODELS = ['heroes/Rogue.glb', 'dungeon/floor_tile_large.gltf', 'dungeon/wall.gltf', 'dungeon/table_medium_tablecloth.gltf',
  'dungeon/coin_stack_large.gltf', 'dungeon/coin_stack_medium.gltf', 'dungeon/chair.gltf', 'dungeon/candle_lit.gltf', 'dungeon/banner_patternA_yellow.gltf'];

export const TEAM_COLORS = { solo: [0x4aa8ff, 0xff4a3a], coop: [0xffa040, 0x4aa0ff] };

// ---------- Arena ----------
export function buildArena() {
  const g = new THREE.Group();
  g.position.set(ARENA.x, 0, ARENA.z);
  const T = 4, nx = Math.round((ARENA.halfW * 2) / T), nz = Math.round((ARENA.halfD * 2 + 2) / T);
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const t = instance('dungeon/floor_tile_large.gltf');
      t.position.set(-ARENA.halfW + T / 2 + i * T, 0, -nz * T / 2 + T / 2 + j * T);
      g.add(t);
    }
  }
  // Parede no fundo (só ela: a câmera vê a sala de cima e de frente).
  for (let i = 0; i < nx; i++) {
    const w = instance('dungeon/wall.gltf');
    w.position.set(-ARENA.halfW + T / 2 + i * T, 0, -nz * T / 2);
    g.add(w);
  }
  // Linha do meio e as duas metades (cores dos times).
  const line = new THREE.Mesh(new THREE.PlaneGeometry(ARENA.halfW * 2, 0.22), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.85, depthWrite: false }));
  line.rotation.x = -Math.PI / 2; line.position.y = 0.08; g.add(line);
  const halves = [];
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ARENA.halfW * 2, ARENA.halfD), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.07, s * ARENA.halfD / 2);
    g.add(m); halves.push(m);
  }
  g.userData.halves = halves; // [0] = metade de baixo (time 0), [1] = de cima (time 1)
  // Marcador do mouse (onde a peça vai ficar)
  const ghost = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
  ghost.rotation.x = -Math.PI / 2; ghost.position.y = 0.1; ghost.visible = false; g.add(ghost);
  g.userData.ghost = ghost;
  g.traverse((o) => { o.userData.shell = true; if (o.isMesh) { o.castShadow = false; o.userData.shTag = true; } }); // chão e parede: não fazem sombra
  return g;
}

// ---------- Bonecos das peças ----------
const FORWARD_FIX = new Set(); // (reservado)
export function unitAnims(def) {
  if (def.anims) return def.anims;
  return def.src.hero ? BET_HERO_ANIMS : BET_SKEL_ANIMS;
}

export function makeUnitView(def, color) {
  let group, model;
  if (def.src.hero) {
    const h = heroWith(def.src.hero, def.src.weapon);
    ({ group, model } = makeCharacter(h.model));
    const ws = h.weapons || {};
    try { if (ws.right) attachWeapon(model, 'handslot.r', ws.right); } catch (e) { /* sem a arma */ }
    try { if (ws.left) attachWeapon(model, 'handslot.l', ws.left); } catch (e) { /* sem a arma */ }
  } else {
    const data = ENEMIES[def.src.enemy];
    ({ group, model } = makeCharacter(data.model));
    try { if (data.weapons.right) attachWeapon(model, 'handslot.r', data.weapons.right); } catch (e) { /* */ }
    try { if (data.weapons.left) attachWeapon(model, 'handslot.l', data.weapons.left); } catch (e) { /* */ }
    if (data.scale) model.scale.setScalar(1); // escala vem do def (abaixo)
  }
  const scale = def.src.enemy && ENEMIES[def.src.enemy].scale ? ENEMIES[def.src.enemy].scale : 1;
  model.scale.setScalar(scale);
  // Sem sombra e com recorte da câmera: a arena fica longe das tochas e 20 peças fariam o Ultra desenhar tudo 24 vezes.
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.shTag = true; o.frustumCulled = true; } });
  const { mats } = makeFlashable(model);
  const anim = new Animator(model);
  const A = unitAnims(def);
  try { anim.play(def.idle || A.idle, { fade: 0 }); } catch (e) { anim.play('Idle_A', { fade: 0 }); }
  // Anel do time no chão
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62 * scale, 0.86 * scale, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.09;
  group.add(ring);
  return { group, model, anim, mats, ring, scale, A, flash: 0 };
}

export function setUnitFlash(v, k) {
  for (const m of v.mats) { if (!m.emissive) continue; m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = k; }
}

// ---------- Tiros ----------
export function makeShotMesh(kind, color, size) {
  const g = new THREE.Group();
  if (kind === 'arrow' || kind === 'bolt' || kind === 'kunai') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, kind === 'kunai' ? 0.55 : 0.9), new THREE.MeshBasicMaterial({ color }));
    g.add(m);
  } else {
    const m = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 8), new THREE.MeshBasicMaterial({ color }));
    g.add(m);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.scale.setScalar(size * 5);
    g.add(s);
  }
  return g;
}

// ---------- O Homem de Terno ----------
const suitCache = new Map();
function suitCloth(tex) {
  if (!tex || !tex.image || !tex.image.width) return null;
  if (suitCache.has(tex)) return suitCache.get(tex);
  const img = tex.image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], gg = a[i + 1], b = a[i + 2];
    const mx = Math.max(r, gg, b);
    const skin = r > gg && gg > b && r - b > 40 && r - b < 130 && mx > 120;
    if (skin) continue;
    const l = 0.3 * r + 0.55 * gg + 0.15 * b;
    const v = 14 + l * 0.22; // terno preto (um pouco azulado)
    a[i] = v; a[i + 1] = v; a[i + 2] = v * 1.18;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = tex.colorSpace; t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.magFilter = tex.magFilter; t.minFilter = tex.minFilter;
  suitCache.set(tex, t);
  return t;
}

export function makeSuitMan() {
  const { group, model } = makeCharacter('heroes/Rogue.glb');
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (/Cape/i.test(o.name)) { o.visible = false; return; }
    o.material = o.material.clone();
    const t = suitCloth(o.material.map);
    if (t) o.material.map = t;
  });
  const bone = (n) => model.getObjectByName(n);
  // Cartola
  const head = bone('head');
  if (head) {
    const black = new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.5, metalness: 0.1 });
    const hat = new THREE.Group();
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 24), black);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.62, 24), black);
    top.position.y = 0.33;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x8a1020, roughness: 0.6 }));
    band.position.y = 0.09;
    hat.add(brim, top, band);
    hat.position.set(0, 0.82, 0);
    head.add(hat);
  }
  // Camisa branca e gravata vermelha no peito
  const chest = bone('chest');
  if (chest) {
    const shirt = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.42), new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.8, side: THREE.DoubleSide }));
    shirt.position.set(0, 0.32, 0.36);
    const tie = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.36), new THREE.MeshStandardMaterial({ color: 0xb01020, roughness: 0.5, side: THREE.DoubleSide }));
    tie.position.set(0, 0.3, 0.372);
    chest.add(shirt, tie);
  }
  const anim = new Animator(model);
  anim.play('Idle_B', { fade: 0 });
  return { group, model, anim };
}

// Mesa de apostas (no meio da sala de apostas): mesa, cadeira, moedas e velas.
export function makeBetTable() {
  const g = new THREE.Group();
  const t = instance('dungeon/table_medium_tablecloth.gltf'); g.add(t);
  const c1 = instance('dungeon/coin_stack_large.gltf'); c1.position.set(-0.6, 1.0, 0.1); g.add(c1);
  const c2 = instance('dungeon/coin_stack_medium.gltf'); c2.position.set(0.55, 1.0, -0.15); g.add(c2);
  const cd = instance('dungeon/candle_lit.gltf'); cd.position.set(0.1, 1.0, -0.35); g.add(cd);
  return g;
}

// ---------- Retratos (desenhados uma vez com o próprio renderizador do jogo) ----------
const portraits = new Map();
let pScene = null, pCam = null;
export function portraitOf(renderer, def) {
  if (portraits.has(def.idx)) return portraits.get(def.idx);
  if (!pScene) {
    pScene = new THREE.Scene();
    pScene.background = new THREE.Color(0x1d1712);
    pScene.add(new THREE.HemisphereLight(0xffe6c4, 0x2a1e14, 1.7));
    const key = new THREE.DirectionalLight(0xffd7a0, 2.4); key.position.set(3, 5, 4); pScene.add(key);
    const rim = new THREE.DirectionalLight(0x9fb6ff, 1.2); rim.position.set(-4, 3, -4); pScene.add(rim);
    pCam = new THREE.PerspectiveCamera(30, 0.8, 0.1, 50);
  }
  const v = makeUnitView(def, 0xffffff);
  v.ring.visible = false;
  v.model.scale.setScalar(1);
  v.group.rotation.y = 0.45;
  v.anim.update(0.4);
  pScene.add(v.group);
  pCam.position.set(0, 1.55, 4.3); pCam.lookAt(0, 1.05, 0);
  const W = 120, H = 150;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  try {
    const size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio();
    const oldVp = renderer.getViewport(new THREE.Vector4()), oldSc = renderer.getScissor(new THREE.Vector4()), oldTest = renderer.getScissorTest();
    const oldTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setScissorTest(true);
    renderer.render(pScene, pCam);
    const can = renderer.domElement;
    out.getContext('2d').drawImage(can, 0, can.height - H * pr, W * pr, H * pr, 0, 0, W, H);
    renderer.setViewport(oldVp); renderer.setScissor(oldSc); renderer.setScissorTest(oldTest);
    renderer.setRenderTarget(oldTarget);
    void size;
  } catch (e) { console.error(e); }
  pScene.remove(v.group);
  const url = out.toDataURL('image/png');
  portraits.set(def.idx, url);
  return url;
}
export function allPortraits(renderer, idxs) {
  for (const i of new Set(idxs)) portraitOf(renderer, BET_ROSTER[i]);
  return portraits;
}
export const portraitUrl = (i) => portraits.get(i) || '';
void FORWARD_FIX;
