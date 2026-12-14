// Peças comuns das salas de necromante do andar 2 (necrorooms.js): brilhos, objetos que levam golpe,
// colisão, inimigos que nascem no meio da onda e "armadilha" que machuca o herói.
import * as THREE from 'three';
import { instance } from './assets.js';
import { audio } from './audio.js';

export const PURPLE = 0xb050ff;
export const rand = (a, b) => a + Math.random() * (b - a);

// Brilho redondo branco (pinta com a cor do sprite).
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
export function glow(color = PURPLE, size = 1, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity }));
  s.scale.setScalar(size);
  return s;
}
// Disco/anel brilhando deitado no chão.
export function floorRing(r0, r1, color = PURPLE, opacity = 0.8) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.05;
  m.renderOrder = 2;
  return m;
}
export function model(path, x = 0, y = 0, z = 0, rotDeg = 0, scale = 1) {
  const o = instance(path);
  o.position.set(x, y, z);
  o.rotation.y = THREE.MathUtils.degToRad(rotDeg);
  o.scale.setScalar(scale);
  return o;
}

// Contexto de uma sala: tudo o que as mecânicas usam.
export function makeCtx(run, built) {
  const group = new THREE.Group();
  group.name = 'necro';
  run.scene.add(group);
  const c = run.combat;
  return {
    run, built, group, combat: c, waves: run.waves, world: run.world, hud: run.hud, vfx: c.vfx, text: c.text, cam: c.cam || run.cam,
    room: built.room,
    get players() { return c.alivePlayers; },
    get fighting() { return run.waves.active && run.waves.state !== 'wait' && c.aliveCount > 0; },
    get live() { return run.waves.active; },
    rects: [],
    hittables: [],
  };
}

// Retângulo de colisão (some junto com a sala).
export function solid(ctx, x, z, hw, hd) {
  ctx.world.addRect(x - hw, z - hd, x + hw, z + hd);
  const rect = ctx.world.rects[ctx.world.rects.length - 1];
  ctx.rects.push(rect);
  return rect;
}
export function unsolid(ctx, rect) {
  const i = ctx.world.rects.indexOf(rect);
  if (i >= 0) { ctx.world.rects.splice(i, 1); ctx.world.version = (ctx.world.version || 0) + 1; }
}

// Objeto que reage a golpes, magias, flechas e kunais (usa a lista de quebráveis da sala: props.js chama onHit).
export function hittable(ctx, x, z, r, onHit, name = 'necro') {
  const b = { name: `necro:${name}`, obj: { visible: true, position: new THREE.Vector3(x, 0, z) }, x, z, r, colIdx: -1, rect: null, chest: false, h: 1.5, broken: false, riders: [], onHit };
  ctx.combat.props.list.push(b);
  ctx.hittables.push(b);
  return b;
}

// Inimigo que nasce no meio da onda (com a mesma força dos outros da sala).
export function spawnFoe(ctx, type, x, z, opts = {}) {
  const w = ctx.waves.opts || {};
  const p = ctx.combat.nearestPlayer(x, z).position;
  const e = ctx.combat.spawn(type, x, z, { hpScale: w.hpScale || 1, dmgScale: w.dmgScale || 1, facing: Math.atan2(p.x - x, p.z - z), ...opts });
  audio.play('rise', x, z);
  if (ctx.waves.state === 'fighting' || ctx.waves.state === 'spawning') ctx.waves.state = 'fighting';
  return e;
}

// Dano de "armadilha" no herói (o escudo não protege: a origem fica atrás dele).
export function trapHit(ctx, p, dmg, push = 3) {
  const src = { position: new THREE.Vector3(p.position.x - Math.sin(p.facing), 0, p.position.z - Math.cos(p.facing)), alive: false, data: { boss: true } };
  return ctx.combat.hitPlayer(src, Math.round(dmg * ((ctx.waves.opts && ctx.waves.opts.dmgScale) || 1)), { push, noRepel: true, contact: true, target: p });
}

export function disposeCtx(ctx) {
  if (!ctx) return;
  ctx.run.scene.remove(ctx.group);
  for (const r of ctx.rects) unsolid(ctx, r);
  const L = ctx.combat.props.list;
  for (const b of ctx.hittables) { const i = L.indexOf(b); if (i >= 0) L.splice(i, 1); }
}

// Transparência do inimigo inteiro (mesma conta do shadow.js; copiada aqui para não criar import circular).
export function setGhost(e, a) {
  if (!e.ghostMats) {
    const own = new Set([...e.bodyMats, ...e.eyes]);
    e.ghostMats = [];
    e.model.traverse((o) => {
      if (!o.isMesh) return;
      if (!own.has(o.material)) o.material = o.material.clone();
      e.ghostMats.push(o.material);
    });
    e.shadowMesh = e.group.children.find((o) => o !== e.model && o.isMesh);
  }
  e.alpha = a;
  const t = a < 0.999;
  for (const m of e.ghostMats) {
    if (m.transparent !== t) { m.transparent = t; m.depthWrite = !t; m.needsUpdate = true; }
    m.opacity = a;
  }
  if (e.shadowMesh) e.shadowMesh.visible = a > 0.3;
}
