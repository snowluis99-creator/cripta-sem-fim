// A Fera da Lua de Sangue (lendária das Garras): visual do lobisomem e a tela (cena, lua de sangue, uivo, Banquete).
// Regras em wolfkit.js. Visual original feito em código por cima do modelo do Ladino: corpo coberto de pelo escuro, cabeça de
// lobo (crânio, focinho, mandíbula com presas, orelhas pontudas, olhos âmbar que ficam vermelhos no frenesi), juba no peito e
// nos ombros e uma cauda peluda. A cabeça e a capa do Ladino somem.
import * as THREE from 'three';
import { L1 } from './l1bless.js';
import { getGlowTexture } from './dungeon/builder.js';
import { findBone, holder, glowSprite } from './genielook.js';

const Wf = L1.wolf;
export const BLOOD = 0xd0102a, BLOOD2 = 0xff4a4a, AMBER = 0xffb02a, FUR = 0x524238;
const FURC = new THREE.Color(0x66544a);

const furMat = (c = FUR) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true });
// Tufo de pelo: cone fino apontando para (dx, dy, dz).
function tuft(g, mat, x, y, z, r, h, dx, dy, dz) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mat);
  m.position.set(x, y, z);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
  g.add(m); return m;
}

// Cabeça de lobo, no espaço do holder da cabeça (x lado, y altura, z frente; a cabeça do Ladino fica em volta de y ≈ 0,45).
function makeHead() {
  const g = new THREE.Group();
  const fur = furMat(), light = furMat(0x7a6656), dark = furMat(0x1c1715);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), fur);
  skull.scale.set(1, 0.92, 1.05); skull.position.set(0, 0.46, -0.02); g.add(skull);
  // Focinho (afunila para a frente) e ponte do nariz.
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.5, 8), fur);
  snout.rotation.x = Math.PI / 2; snout.position.set(0, 0.38, 0.5); g.add(snout);
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.17, 0.44, 8), light);
  muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, 0.32, 0.52); muzzle.scale.set(1, 1, 0.8); g.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshStandardMaterial({ color: 0x0a0808, roughness: 0.3 }));
  nose.position.set(0, 0.42, 0.76); nose.scale.set(1.2, 0.8, 1); g.add(nose);
  // Mandíbula aberta com presas.
  const jaw = new THREE.Group(); jaw.position.set(0, 0.27, 0.3); g.add(jaw);
  const jm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.38, 8), dark);
  jm.rotation.x = Math.PI / 2; jm.position.set(0, -0.02, 0.2); jm.scale.set(1, 1, 0.6); jaw.add(jm);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.34), new THREE.MeshBasicMaterial({ color: 0x4a0408 }));
  mouth.position.set(0, 0.04, 0.22); jaw.add(mouth);
  const teeth = new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.4 });
  for (const sx of [-1, 1]) {
    tuft(g, teeth, 0.07 * sx, 0.27, 0.66, 0.025, 0.11, 0, -1, 0.15);      // presas de cima
    tuft(jaw, teeth, 0.06 * sx, 0.05, 0.3, 0.02, 0.09, 0, 1, 0.1);         // presas de baixo
  }
  jaw.rotation.x = 0.22;
  // Orelhas pontudas (com o miolo mais claro).
  for (const sx of [-1, 1]) {
    const e = tuft(g, fur, 0.22 * sx, 0.84, -0.04, 0.16, 0.5, 0.4 * sx, 1, 0.05);
    const ei = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.32, 4), furMat(0x8a5a50));
    ei.position.set(0, -0.03, 0.06); e.add(ei);
  }
  // Pelo das bochechas e da nuca.
  for (const sx of [-1, 1]) {
    tuft(g, fur, 0.33 * sx, 0.36, 0.1, 0.1, 0.3, sx, -0.4, -0.2);
    tuft(g, fur, 0.3 * sx, 0.5, -0.2, 0.1, 0.3, sx, 0.1, -0.6);
  }
  for (let i = 0; i < 4; i++) tuft(g, fur, (i - 1.5) * 0.12, 0.68 - i * 0.02, -0.36, 0.09, 0.32, (i - 1.5) * 0.2, 0.4, -1);
  // Sobrancelhas carrancudas e olhos acesos.
  const eyes = [];
  for (const sx of [-1, 1]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.06), dark);
    br.position.set(0.13 * sx, 0.58, 0.33); br.rotation.z = -0.35 * sx; g.add(br);
    const eb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: AMBER }));
    eb.position.set(0.13 * sx, 0.52, 0.35); g.add(eb);
    const gl = glowSprite(AMBER, 0.32, 0.8); gl.position.set(0.13 * sx, 0.52, 0.4); g.add(gl);
    eyes.push({ eb, gl });
  }
  g.userData = { eyes, jaw };
  return g;
}

// Juba: tufos no peito e nos ombros (holder do peito).
function makeRuff() {
  const g = new THREE.Group(), fur = furMat(), light = furMat(0x5a4a40);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, x = Math.sin(a) * 0.36, z = Math.cos(a) * 0.3;
    tuft(g, i % 3 === 0 ? light : fur, x, 0.18, z, 0.13, 0.4, Math.sin(a), -0.5, Math.cos(a));
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) tuft(g, fur, 0.34 * sx + 0.06 * i * sx, 0.24 - i * 0.03, -0.05 + i * 0.07, 0.1, 0.34, sx, 0.4, 0.1);
  return g;
}

// Cauda: 3 segmentos de pelo que balançam (holder do quadril, saindo para trás).
function makeTail() {
  const g = new THREE.Group(), fur = furMat(), tip = furMat(0x6a5a50);
  const segs = [];
  let parent = g;
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Group();
    s.position.set(0, i === 0 ? 0 : 0.3, 0);
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.16 - i * 0.02, 8, 6), i === 2 ? tip : fur);
    m.scale.set(1, 1.9, 1); m.position.y = 0.16; s.add(m);
    parent.add(s); segs.push(s); parent = s;
  }
  g.rotation.x = -1.95; // para trás e um pouco para cima
  g.userData = { segs };
  return g;
}

export function dress(p) {
  if (p.wolfLook) return p.wolfLook;
  const L = (p.wolfLook = { t: 0, k: 0, mats: [], bodyMats: p.bodyMats, model: p.model, extra: [], hidden: [], heads: [], frenzy: 0 });
  for (const m of p.bodyMats || []) L.mats.push({ m, c: m.color ? m.color.clone() : null, map: m.map });
  p.bodyMats = [];
  // Corpo coberto de pelo: sem a roupa (textura), cor de pelo escuro.
  for (const r of L.mats) if (r.map) { r.m.map = null; r.m.needsUpdate = true; }
  for (const side of ['lowerarml', 'lowerarmr', 'upperlegl', 'upperlegr']) { // tufos nos antebraços e nas coxas
    const bn = findBone(p.model, side);
    if (!bn) continue;
    const h = holder(p.model, bn), fur = furMat(), sx = side.endsWith('l') ? 1 : -1, leg = side.startsWith('upperleg');
    for (let i = 0; i < 3; i++) tuft(h, fur, 0.12 * sx, (leg ? -0.1 : 0.02) - i * 0.1, -0.08, 0.08, 0.26, sx * 0.7, -0.5, -0.6);
    L.extra.push(h);
  }
  // A cabeça e a capa do Ladino somem (a cabeça de lobo fica no lugar).
  p.model.traverse((o) => { if (o.isMesh && /_(Head|Cape|Mask)$/.test(o.name) && o.visible) { o.visible = false; L.hidden.push(o); } });
  const head = findBone(p.model, 'head');
  if (head) { const h = holder(p.model, head); const wh = makeHead(); h.add(wh); L.head = h; L.wh = wh; }
  const chest = findBone(p.model, 'chest');
  if (chest) { const h = holder(p.model, chest, 0, 0.1, 0); h.add(makeRuff()); L.ruff = h; }
  const hips = findBone(p.model, 'hips');
  if (hips) { const h = holder(p.model, hips, 0, 0.05, -0.28); const tl = makeTail(); h.add(tl); L.tail = h; L.tl = tl; }
  for (const side of ['handr', 'handl']) { // brilho vermelho nas garras (forte no frenesi)
    const b = findBone(p.model, side);
    if (b) { const h = holder(p.model, b); const gl = glowSprite(BLOOD, 0.9, 0); h.add(gl); L.extra.push(h); (L.hands || (L.hands = [])).push(gl); }
  }
  L.aura = glowSprite(BLOOD, 4.2, 0); L.aura.position.y = 1.4; p.group.add(L.aura);
  L.light = new THREE.PointLight(BLOOD, 0, 9, 1.8); L.light.position.y = 3; p.group.add(L.light);
  return L;
}

export function undress(p) {
  const L = p.wolfLook;
  if (!L) return;
  for (const o of [L.head, L.ruff, L.tail, L.aura, L.light, ...L.extra]) if (o && o.parent) o.parent.remove(o);
  for (const o of L.hidden) o.visible = true;
  for (const r of L.mats) { if (r.c) r.m.color.copy(r.c); if (r.map && !r.m.map) { r.m.map = r.map; r.m.needsUpdate = true; } if (r.m.emissive) { r.m.emissive.setRGB(0, 0, 0); r.m.emissiveIntensity = 0; } }
  p.bodyMats = L.bodyMats;
  if (p.model) p.model.scale.setScalar(1);
  p.wolfLook = null;
}

// k = 0..1 (quanto já virou fera); frenzy = 0..1 (brilho vermelho do frenesi).
export function lookTick(p, dt, k, frenzy = 0) {
  const L = p.wolfLook;
  if (!L) return;
  L.t += dt; L.k = k;
  L.frenzy += (frenzy - L.frenzy) * Math.min(1, dt * 6);
  const t = L.t, fz = L.frenzy;
  if (p.model) p.model.scale.setScalar(1 + (Wf.scale - 1) * k);
  for (const x of [L.head, L.ruff, L.tail]) if (x) { if (x.userData.base == null) x.userData.base = x.scale.x; x.scale.setScalar(Math.max(0.01, k) * x.userData.base); }
  const hurt = Math.max(p.hurtFlash || 0, p.iframes > 0 && p.state !== 'dodge' && p.state !== 'cine' ? 0.3 * (Math.sin(t * 40) > 0 ? 1 : 0) : 0);
  for (const r of L.mats) {
    if (r.c && r.m.color) r.m.color.copy(r.c).lerp(FURC, Math.max(k, r.map ? 1 : 0));
    if (r.m.emissive) {
      if (hurt > 0.05) { r.m.emissive.setRGB(1, 0.15, 0.1); r.m.emissiveIntensity = hurt * 1.5; }
      else { r.m.emissive.setRGB(0.6, 0.02, 0.05); r.m.emissiveIntensity = 0.25 * fz * (0.7 + 0.3 * Math.sin(t * 10)); }
    }
  }
  if (L.wh) {
    const u = L.wh.userData, col = new THREE.Color(AMBER).lerp(new THREE.Color(0xff2020), fz);
    for (const e of u.eyes) { e.eb.material.color.copy(col); e.gl.material.color.copy(col); e.gl.material.opacity = (0.7 + 0.3 * Math.sin(t * 5)) * k; e.gl.scale.setScalar(0.32 + 0.2 * fz); }
    // Rosnado: a mandíbula abre no golpe e no uivo.
    const open = p.state === 'attack' || p.wolfHowlOpen ? 0.55 : 0.22 + 0.04 * Math.sin(t * 3);
    u.jaw.rotation.x += (open - u.jaw.rotation.x) * Math.min(1, dt * 14);
  }
  if (L.tl) { const s = L.tl.userData.segs; s.forEach((g, i) => { g.rotation.z = Math.sin(t * (p.state === 'run' ? 9 : 2.5) - i * 0.6) * (0.25 + 0.1 * i); g.rotation.x = 0.15 * i; }); }
  for (const h of L.hands || []) h.material.opacity = (0.15 + 0.7 * fz) * k * (p.state === 'attack' ? 1.4 : 1);
  L.aura.material.opacity = 0.55 * fz * (0.8 + 0.2 * Math.sin(t * 8));
  if (L.light) L.light.intensity = (0.4 + 2.2 * fz) * k;
}

// Gota/espirro de sangue (sprite vermelho que voa e cai).
export function blood(vfx, x, y, z, n = 6, sp = 4, s = 0.35) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: Math.random() < 0.5 ? 0x9a0618 : 0xd0102a, transparent: true, opacity: 0.95, depthWrite: false }));
    m.position.set(x, y, z); m.scale.setScalar(s * (0.6 + Math.random() * 0.8));
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6), vx = Math.sin(a) * v, vz = Math.cos(a) * v;
    let vy = 2 + Math.random() * 3;
    vfx.add(m, 0.6 + Math.random() * 0.4, (o, k, d) => { vy -= 14 * d; o.position.x += vx * d; o.position.z += vz * d; o.position.y = Math.max(0.05, o.position.y + vy * d); o.material.opacity = 0.95 * (1 - k * k); });
  }
}
// Mancha de sangue no chão que some devagar.
export function stain(vfx, x, z, r = 1) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6a0410, transparent: true, opacity: 0.75, depthWrite: false }));
  m.position.set(x, 0.04 + Math.random() * 0.01, z); m.scale.set(1, 1, 0.7 + Math.random() * 0.5); m.rotation.y = Math.random() * 6;
  vfx.add(m, 2.5, (o, k) => { o.material.opacity = 0.75 * (1 - k); });
}

// ---------- Tela: faixas, lua, céu vermelho, título, medidor da Lua de Sangue ----------
export class WolfUi {
  constructor() { this.cine = null; this.owner = null; this.v = -1; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#wolfcine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#wolfcine .bars::before, #wolfcine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#wolfcine .bars::before { top:0; } #wolfcine .bars::after { bottom:0; }
#wolfcine.on .bars::before, #wolfcine.on .bars::after { height:9vh; }
#wolfcine .red { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(120,0,10,.08) 20%, rgba(90,0,8,.7) 85%); mix-blend-mode:multiply; opacity:0; transition:opacity .5s; }
#wolfcine.blood .red { opacity:1; }
#wolfcine .tint { position:absolute; inset:0; background:rgba(200,10,30,.16); opacity:0; transition:opacity .5s; }
#wolfcine.blood .tint { opacity:1; }
#wolfcine .edge { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(170,0,20,.45) 100%); opacity:0; transition:opacity .4s; }
#wolfcine.frenzy .edge { opacity:1; animation:wolfpulse .7s ease-in-out infinite alternate; }
@keyframes wolfpulse { from { filter:brightness(.8); } to { filter:brightness(1.3); } }
#wolfcine .moon { position:absolute; left:50%; top:13%; width:22vh; height:22vh; margin-left:-11vh; border-radius:50%; background:radial-gradient(circle at 42% 40%, #ff8a7a 0%, #e8283a 38%, #8a0614 75%, #4a0008 100%); box-shadow:0 0 60px 20px rgba(255,30,50,.55), 0 0 140px 50px rgba(200,0,20,.35); opacity:0; transform:translateY(30vh) scale(.6); transition:opacity .8s, transform 1.1s cubic-bezier(.2,.8,.2,1); }
#wolfcine .moon::after { content:""; position:absolute; inset:0; border-radius:50%; background:radial-gradient(circle at 30% 62%, rgba(80,0,8,.35) 0 9%, transparent 10%), radial-gradient(circle at 64% 34%, rgba(80,0,8,.3) 0 7%, transparent 8%), radial-gradient(circle at 58% 70%, rgba(80,0,8,.25) 0 5%, transparent 6%); }
#wolfcine.moonup .moon { opacity:1; transform:translateY(0) scale(1); }
#wolfcine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#wolfcine .title .t1 { font-size:clamp(24px, 4.6vw, 62px); letter-spacing:.06em; text-transform:uppercase; background:linear-gradient(#fff2f0, #ff8a80 38%, #c8102e 68%, #3a0008); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 16px rgba(255,40,60,.8)) drop-shadow(0 3px 0 #000); }
#wolfcine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffe0dc; text-shadow:0 1px 3px #000, 0 0 10px #ff2040; }
#wolfcine .title.go { animation:wolftitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#wolfcine .flash { position:absolute; inset:0; background:#ff2a3a; opacity:0; }
#wolfcine .flash.go { animation:wolfflash .6s ease-out; }
#wolfmoon { position:fixed; left:50%; bottom:88px; transform:translateX(-50%); pointer-events:none; z-index:5; display:none; align-items:center; gap:8px; padding:3px 14px 3px 4px; border-radius:18px; background:rgba(20,0,4,.6); border:1px solid rgba(255,60,80,.35); font:bold 17px Georgia, serif; color:#ffd8d4; text-shadow:0 0 8px #ff2040, 0 1px 2px #000; letter-spacing:.04em; }
#wolfmoon .disc { width:28px; height:28px; border-radius:50%; background:#2a0a0e; box-shadow:inset 0 0 4px #000; position:relative; overflow:hidden; }
#wolfmoon .disc i { position:absolute; left:0; right:0; bottom:0; height:0; background:radial-gradient(circle at 40% 30%, #ff8a7a, #d0102a 60%, #7a0010); }
#wolfmoon.full { border-color:#ff4a5a; box-shadow:0 0 16px #ff2040; color:#fff; }
#wolfmoon.full .disc { box-shadow:0 0 12px #ff3040; }
@keyframes wolftitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes wolfflash { 0% { opacity:.5; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'wolfcine';
    cine.innerHTML = '<div class="red"></div><div class="tint"></div><div class="edge"></div><div class="moon"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
    const m = (this.meter = document.createElement('div')); m.id = 'wolfmoon';
    m.innerHTML = '<div class="disc"><i></i></div><span></span>';
    document.body.appendChild(m);
  }
  cls(c, on) { this.build(); if (this.cine) this.cine.classList.toggle(c, on); }
  letterbox(on) { this.cls('on', on); }
  moon(on) { this.cls('moonup', on); }
  blood(on) { this.cls('blood', on); }
  frenzy(on) { this.cls('frenzy', on); }
  flash() { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
  // v = 0..1 (null = esconde); label = texto ao lado.
  meterSet(v, label) {
    const key = v == null ? null : `${Math.round(v * 100)}|${label}`;
    if (key === this.v) return;
    this.v = key; this.build(); if (!this.meter) return;
    if (v == null) { this.meter.style.display = 'none'; return; }
    this.meter.style.display = 'flex';
    this.meter.querySelector('i').style.height = `${Math.round(v * 100)}%`;
    this.meter.querySelector('span').textContent = label;
    this.meter.classList.toggle('full', v >= 1);
  }
  clearAll() { if (!this.cine) return; for (const c of ['on', 'moonup', 'blood', 'frenzy']) this.cine.classList.remove(c); }
}
