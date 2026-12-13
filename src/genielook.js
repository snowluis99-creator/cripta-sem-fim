// Gênio de Fogo (lendária do Cajado de Fogo): visual da Maga transformada e a tela da cena. Regras em geniekit.js.
// Visual original do jogo: dobro do tamanho, flutua, pele de brasa (multiplica a textura), sem chapéu e com cabelo de
// chamas, olhos acesos, braceletes de ouro, mãos em chamas; as pernas somem e viram um redemoinho de fogo.
import * as THREE from 'three';
import { L1 } from './l1bless.js';
import { getGlowTexture } from './dungeon/builder.js';

const G = L1.genie;
export const FIRE = 0xff6a1a, HOT = 0xffb84a, GOLDC = 0xffd76a, WHITE = 0xfff3d0, RED = 0xd8301a;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TINT = new THREE.Color(1.3, 0.52, 0.34), ONE = new THREE.Color(1, 1, 1); // pele de brasa (multiplica a textura)
// ---------- Visual ----------
export function findBone(model, name) {
  let b = null; const key = name.replace(/[^a-z]/gi, '').toLowerCase();
  model.traverse((o) => { if (!b && o.isBone && o.name.replace(/[^a-z]/gi, '').toLowerCase() === key) b = o; });
  return b;
}
// Segura um objeto no osso, posicionado em coordenadas do personagem (x lado, y altura, z frente) a partir do osso,
// sem depender dos eixos do osso nem herdar a escala dele (igual ao Yeti).
export function holder(group, bone, x = 0, y = 0, z = 0) {
  const h = new THREE.Group();
  group.updateMatrixWorld(true);
  const bp = bone.getWorldPosition(new THREE.Vector3());
  const wp = group.localToWorld(group.worldToLocal(bp.clone()).add(v3(x, y, z)));
  const gq = group.getWorldQuaternion(new THREE.Quaternion()), bq = bone.getWorldQuaternion(new THREE.Quaternion());
  const gs = group.getWorldScale(new THREE.Vector3()).x, bs = bone.getWorldScale(new THREE.Vector3()).x || 1;
  h.position.copy(bone.worldToLocal(wp));
  h.quaternion.copy(bq.invert().multiply(gq));
  h.scale.setScalar(gs / bs);
  h.userData.ws = 1;
  bone.add(h);
  return h;
}
export const add = (color, opacity, map = null, side = THREE.FrontSide, blend = THREE.AdditiveBlending) =>
  new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, blending: blend, side });
export const glowSprite = (color, s, o = 0.9) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }));
  sp.scale.setScalar(s); return sp;
};
// Textura de chama (gota vertical) feita em canvas.
let FLAME_TEX = null;
export function flameTex() {
  if (FLAME_TEX || typeof document === 'undefined') return FLAME_TEX;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 92, 2, 32, 80, 60);
  gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,200,80,.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,.6)'); gr.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(60, 50, 62, 90, 32, 126); g.bezierCurveTo(2, 90, 4, 50, 32, 2); g.fill();
  FLAME_TEX = new THREE.CanvasTexture(cv);
  return FLAME_TEX;
}
// Redemoinho (cone) com listras de fogo que giram.
let SWIRL_TEX = null;
function swirlTex() {
  if (SWIRL_TEX || typeof document === 'undefined') return SWIRL_TEX;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const lg = g.createLinearGradient(0, 0, 0, 128);
  lg.addColorStop(0, 'rgba(255,230,140,1)'); lg.addColorStop(0.5, 'rgba(255,120,30,.9)'); lg.addColorStop(1, 'rgba(200,30,0,0.05)');
  g.fillStyle = lg; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) { // listras diagonais transparentes = parece que gira
    g.fillStyle = 'rgba(0,0,0,.75)';
    g.beginPath(); const x = i * 20; g.moveTo(x, 0); g.lineTo(x + 8, 0); g.lineTo(x + 8 - 40, 128); g.lineTo(x - 40, 128); g.fill();
  }
  SWIRL_TEX = new THREE.CanvasTexture(cv);
  SWIRL_TEX.wrapS = SWIRL_TEX.wrapT = THREE.RepeatWrapping;
  return SWIRL_TEX;
}

export function dress(p) {
  if (p.genieLook) return p.genieLook;
  const L = (p.genieLook = { t: 0, k: 0, flames: [], eyes: [], hands: [], swirl: [], mats: [], bodyMats: p.bodyMats, model: p.model });
  // Pele de brasa: troca a cor dos materiais (o pisca-pisca do herói passa a ser feito aqui).
  for (const m of p.bodyMats || []) { L.mats.push({ m, c: m.color ? m.color.clone() : null }); }
  p.bodyMats = [];
  // Sem chapéu (o cabelo vira fogo) e sem pernas (viram o redemoinho de fogo).
  L.hidden = [];
  p.model.traverse((o) => { if (o.isMesh && /_(Hat|LegLeft|LegRight)$/.test(o.name) && o.visible) { o.visible = false; L.hidden.push(o); } });
  const ft = flameTex();
  // Cabelo de chamas: várias labaredas presas na cabeça.
  const head = findBone(p.model, 'head');
  if (head) {
    const h = holder(p.model, head);
    // Labaredas: uma grande no alto e uma coroa em volta e atrás da cabeça.
    const spots = [[0, 0.62, -0.05, 1.25], [0.22, 0.52, 0.05, 1.0], [-0.22, 0.52, 0.05, 1.0], [0.3, 0.4, -0.15, 0.95], [-0.3, 0.4, -0.15, 0.95],
      [0.12, 0.55, -0.25, 1.15], [-0.12, 0.55, -0.25, 1.15], [0, 0.45, -0.32, 1.2], [0, 0.58, 0.14, 0.85]];
    spots.forEach(([x, y, z, k], i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: i % 3 ? FIRE : HOT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.center.set(0.5, 0.05); s.position.set(x, y, z);
      h.add(s);
      L.flames.push({ s, base: k, ph: Math.random() * 6 });
    });
    const crown = glowSprite(FIRE, 1.6, 0.5); crown.position.set(0, 0.6, -0.1); h.add(crown);
    // Olhos acesos (frente da cabeça).
    for (const sx of [-1, 1]) {
      const e = glowSprite(WHITE, 0.16, 1); e.position.set(0.1 * sx, 0.5, 0.36); h.add(e);
      const e2 = glowSprite(GOLDC, 0.36, 0.8); e2.position.copy(e.position); h.add(e2);
      L.eyes.push(e, e2);
    }
    L.head = h;
  }
  // Mãos em chamas e braceletes de ouro.
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc040, emissive: 0x8a4a00, emissiveIntensity: 0.8, metalness: 0.9, roughness: 0.3 });
  for (const side of ['r', 'l']) {
    const hb = findBone(p.model, 'handslot.' + side);
    if (hb) {
      const h = holder(p.model, hb);
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, color: HOT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      f.center.set(0.5, 0.15); h.add(f);
      const gl = glowSprite(FIRE, 0.7, 0.8); h.add(gl);
      L.hands.push({ f, gl });
    }
    const arm = findBone(p.model, 'lowerarm' + side);
    if (arm) { // bracelete: segue o osso do antebraço (gira junto), então fica no próprio osso
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 18), gold);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.16; ring.userData.ws = 1; arm.add(ring);
      const ring2 = ring.clone(); ring2.position.y = 0.22; ring2.scale.setScalar(0.92); arm.add(ring2);
    }
  }
  // Redemoinho de fogo no lugar das pernas (preso no grupo do herói, não nos ossos).
  const sw = new THREE.Group();
  const st = swirlTex();
  const cones = [
    { r: 0.62, h: 1.45, col: 0xff7a22, o: 0.95, spin: 5, blend: THREE.NormalBlending },
    { r: 0.75, h: 1.55, col: HOT, o: 0.75, spin: -7, blend: THREE.AdditiveBlending },
    { r: 0.8, h: 1.5, col: RED, o: 0.35, spin: 9, blend: THREE.AdditiveBlending },
  ];
  for (const c of cones) {
    const geo = new THREE.ConeGeometry(c.r, c.h, 20, 1, true);
    geo.rotateX(Math.PI); geo.translate(0, c.h / 2, 0); // ponta embaixo
    const map = st.clone(); map.needsUpdate = true; map.repeat.set(2, 1);
    const m = new THREE.Mesh(geo, add(c.col, c.o, map, THREE.DoubleSide, c.blend));
    m.renderOrder = 3;
    sw.add(m);
    L.swirl.push({ m, map, spin: c.spin });
  }
  const tip = glowSprite(HOT, 1.4, 0.9); tip.position.y = 0.15; sw.add(tip);
  const aura = glowSprite(FIRE, 3, 0.2); aura.position.y = 1.6; sw.add(aura);
  L.aura = aura;
  sw.scale.setScalar(0.001);
  p.group.add(sw);
  L.swirlG = sw;
  L.light = new THREE.PointLight(0xff7a2a, 0, 9, 1.6); L.light.position.y = 2.6; p.group.add(L.light);
  if (p.weapon) p.weapon.visible = false;
  return L;
}
export function undress(p) {
  const L = p.genieLook;
  if (!L) return;
  if (L.head && L.head.parent) L.head.parent.remove(L.head);
  for (const o of L.hidden || []) o.visible = true;
  for (const o of [L.swirlG, L.light]) if (o && o.parent) o.parent.remove(o);
  const hs = []; if (p.model) p.model.traverse((o) => { if (o.userData && o.userData.ws && o !== L.head) hs.push(o); });
  for (const o of hs) if (o.parent) o.parent.remove(o);
  for (const r of L.mats) { if (r.c) r.m.color.copy(r.c); if (r.m.emissive) { r.m.emissive.setRGB(0, 0, 0); r.m.emissiveIntensity = 0; } }
  p.bodyMats = L.bodyMats;
  if (p.model) { p.model.scale.setScalar(1); p.model.position.y = 0; }
  if (p.weapon) p.weapon.visible = true;
  p.genieLook = null;
}
// Tela do Jogador 2: o corpo da Maga gênio (cor de brasa, tamanho, flutuar, sem chapéu/pernas/arma). Chamas, olhos,
// braceletes e redemoinho já chegam pelo espelho (netmirror.js); aqui só o que mexe nas peças do próprio herói.
export function netBody(p, k, dt) {
  let N = p.__gnet;
  if (N && N.model !== p.model) N = p.__gnet = null; // herói refeito: mede de novo
  if (!(k > 0)) {
    if (!N) return;
    for (const [m, c] of N.mats) m.color.copy(c);
    for (const o of N.hidden) o.visible = true;
    if (p.model) { p.model.scale.setScalar(1); p.model.position.y = 0; }
    if (p.weapon) p.weapon.visible = true;
    p.__gnet = null; return;
  }
  if (!N) {
    N = p.__gnet = { model: p.model, t: 0, mats: (p.bodyMats || []).filter((m) => m.color).map((m) => [m, m.color.clone()]), hidden: [] };
    p.model.traverse((o) => { if (o.isMesh && /_(Hat|LegLeft|LegRight)$/.test(o.name) && o.visible) { o.visible = false; N.hidden.push(o); } });
  }
  N.t += dt;
  const tint = TINT.clone().lerp(ONE, 1 - k);
  for (const [m, c] of N.mats) m.color.copy(c).multiply(tint);
  p.model.scale.setScalar(1 + (G.scale - 1) * k);
  p.model.position.y = (G.float + Math.sin(N.t * 2.2) * 0.12) * k;
  if (p.weapon && p.weapon.visible) p.weapon.visible = false;
}
// k = 0..1 (quanto já virou gênio). Também cuida da piscada vermelha ao apanhar.
export function lookTick(p, dt, k, fx) {
  const L = p.genieLook;
  if (!L) return;
  L.t += dt; L.k = k;
  const t = L.t;
  if (p.weapon && p.weapon.visible) p.weapon.visible = false; // arma refeita (troca de sala): some de novo
  const sc = 1 + (G.scale - 1) * k;
  if (p.model) {
    p.model.scale.setScalar(sc);
    p.model.position.y = (G.float + Math.sin(t * 2.2) * 0.12) * k;
  }
  // Pele de brasa + pisca ao apanhar.
  const hurt = Math.max(p.hurtFlash || 0, p.iframes > 0 && p.state !== 'dodge' ? 0.3 * (Math.sin(t * 40) > 0 ? 1 : 0) : 0);
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  for (const r of L.mats) {
    if (r.c && r.m.color) r.m.color.copy(r.c).multiply(TINT.clone().lerp(ONE, 1 - k));
    if (r.m.emissive) {
      if (hurt > 0.05) { r.m.emissive.setRGB(1, 0.15, 0.1); r.m.emissiveIntensity = hurt * 1.5; }
      else { r.m.emissive.setRGB(1, 0.3, 0.05); r.m.emissiveIntensity = (0.16 + 0.08 * pulse) * k; }
    }
  }
  for (const f of L.flames) {
    const w = f.base * (0.8 + 0.3 * Math.sin(t * 13 + f.ph)) * k;
    f.s.scale.set(w * 0.5, w, 1);
    f.s.material.opacity = 0.9 * k;
  }
  for (const e of L.eyes) e.material.opacity = (0.75 + 0.25 * Math.sin(t * 7)) * k;
  const casting = p.state === 'attack';
  for (const h of L.hands) {
    const w = (casting ? 0.75 : 0.5) * (0.85 + 0.25 * Math.sin(t * 15)) * k;
    h.f.scale.set(w * 0.6, w, 1); h.gl.scale.setScalar((casting ? 1.0 : 0.6) * k);
  }
  if (L.swirlG) {
    L.swirlG.scale.set(k * (G.scale * 0.62), k * (G.scale * 0.95), k * (G.scale * 0.62));
    for (const s of L.swirl) { s.map.offset.x += dt * s.spin * 0.12; s.m.rotation.y += dt * s.spin * 0.25; }
    L.aura.material.opacity = 0.16 + 0.06 * pulse;
  }
  if (L.light) L.light.intensity = 2.2 * k * (0.85 + 0.15 * Math.sin(t * 11));
  // Fagulhas subindo do redemoinho.
  if (fx && k > 0.5 && Math.random() < dt * 18) {
    const a = Math.random() * Math.PI * 2;
    fx.embers(v3(p.position.x + Math.sin(a) * 0.6, 0.4 + Math.random() * 1.5, p.position.z + Math.cos(a) * 0.6), 1, 0.3, Math.random() < 0.5 ? HOT : FIRE, 3);
  }
}


// ---------- Tela: faixas de cinema, clarão, título, explosão ----------
export class GenieUi {
  constructor() { this.cine = null; this.owner = null; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#geniecine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#geniecine .dim { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(40,10,0,0) 22%, rgba(30,6,0,.8) 82%); opacity:0; transition:opacity .4s; }
#geniecine .bars::before, #geniecine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#geniecine .bars::before { top:0; } #geniecine .bars::after { bottom:0; }
#geniecine.on .dim { opacity:1; } #geniecine.on .bars::before, #geniecine.on .bars::after { height:9vh; }
#geniecine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#geniecine .title .t1 { font-size:clamp(32px, 7.4vw, 86px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#fffbe6, #ffd76a 35%, #ff7a22 65%, #a8200c); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 18px rgba(255,120,30,.95)) drop-shadow(0 3px 0 #2a0800); }
#geniecine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffe9b0; text-shadow:0 1px 3px #000, 0 0 10px #ff6a1a; }
#geniecine .title.go { animation:genietitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#geniecine .flash { position:absolute; inset:0; background:#fff1d0; opacity:0; }
#geniecine .flash.go { animation:genieflash .55s ease-out; }
#geniecine .blast { position:absolute; inset:0; background:radial-gradient(circle at 50% 50%, rgba(255,240,200,.95), rgba(255,120,30,.75) 40%, rgba(160,20,0,.0) 85%); opacity:0; }
#geniecine .blast.go { animation:genieblast .7s ease-out; }
@keyframes genietitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes genieflash { 0% { opacity:.6; } 100% { opacity:0; } }
@keyframes genieblast { 0% { opacity:.85; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'geniecine';
    cine.innerHTML = '<div class="dim"></div><div class="bars"></div><div class="blast"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
  }
  letterbox(on) { this.build(); if (this.cine) this.cine.classList.toggle('on', on); }
  anim(cls) { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.' + cls); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  flash() { this.anim('flash'); }
  blast() { this.anim('blast'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
}
