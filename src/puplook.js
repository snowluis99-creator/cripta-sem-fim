// O Titereiro dos Corvos (lendária das Kunais): visual do Ladino transformado, os corvos de metal e a tela (cena, cortinas
// do Grande Espetáculo, contador de marionetes). Regras em pupkit.js. Tudo feito em código (nenhum modelo novo).
// - Corvo: corpo, cabeça, bico, cauda e duas asas que batem; metal escuro com olhos vermelhos.
// - Ladino: máscara branca de teatro (sorriso fixo, olhos vazados com brilho vermelho), gola e capa de penas de metal.
import * as THREE from 'three';
import { getGlowTexture } from './dungeon/builder.js';
import { findBone, holder, glowSprite } from './genielook.js';

export const STEEL = 0x30353f, SILVER = 0xdfe9ff, CRIMSON = 0xff3048, VELVET = 0x8a0f22;
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Corvo de metal ----------
let CG = null;
function wingGeo() {
  // Asa vista de cima: raiz larga, ponta fina e a borda de trás recortada em penas (x = para fora, y = para a frente).
  const pts = [[0, 0.13], [0.2, 0.15], [0.42, 0.1], [0.7, -0.02], [0.6, -0.1], [0.54, -0.05], [0.47, -0.17], [0.39, -0.09], [0.31, -0.2], [0.22, -0.11], [0.12, -0.2], [0.04, -0.12], [0, -0.13]];
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) sh.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false });
  g.rotateX(Math.PI / 2); g.translate(0, 0.011, 0);
  return g;
}
function crowGeo() {
  if (CG) return CG;
  const body = new THREE.SphereGeometry(0.2, 10, 8); body.scale(0.8, 0.72, 1.55);
  const head = new THREE.SphereGeometry(0.13, 10, 8); head.translate(0, 0.07, 0.34);
  const beak = new THREE.ConeGeometry(0.05, 0.22, 6); beak.rotateX(Math.PI / 2); beak.translate(0, 0.05, 0.53);
  const ts = new THREE.Shape(); ts.moveTo(-0.06, 0); ts.lineTo(0.06, 0); ts.lineTo(0.17, -0.36); ts.lineTo(0.05, -0.3); ts.lineTo(0, -0.38); ts.lineTo(-0.05, -0.3); ts.lineTo(-0.17, -0.36);
  const tail = new THREE.ExtrudeGeometry(ts, { depth: 0.02, bevelEnabled: false }); tail.rotateX(Math.PI / 2); tail.translate(0, 0.03, -0.22);
  const eye = new THREE.SphereGeometry(0.03, 6, 4);
  CG = { body, head, beak, tail, wing: wingGeo(), eye,
    metal: new THREE.MeshStandardMaterial({ color: 0x474d5a, metalness: 0.7, roughness: 0.36, emissive: 0x161b26, emissiveIntensity: 1, side: THREE.DoubleSide }),
    wingMat: new THREE.MeshStandardMaterial({ color: 0x5d6575, metalness: 0.75, roughness: 0.3, emissive: 0x1b2130, emissiveIntensity: 1, side: THREE.DoubleSide }),
    shine: new THREE.MeshStandardMaterial({ color: 0xb8c2d2, metalness: 0.9, roughness: 0.22, emissive: 0x2a3040 }),
    eyeMat: new THREE.MeshBasicMaterial({ color: CRIMSON }) };
  return CG;
}
export const CROW_SCALE = 0.8;
export function makeCrow() {
  const G = crowGeo();
  const g = new THREE.Group();
  g.add(new THREE.Mesh(G.body, G.metal), new THREE.Mesh(G.head, G.metal), new THREE.Mesh(G.beak, G.shine), new THREE.Mesh(G.tail, G.wingMat));
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(G.eye, G.eyeMat); e.position.set(0.075 * sx, 0.11, 0.42); g.add(e); }
  const glow = glowSprite(CRIMSON, 0.32, 0.75); glow.position.set(0, 0.12, 0.4); g.add(glow);
  const wings = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.09 * sx, 0.05, 0.02);
    const w = new THREE.Mesh(G.wing, G.wingMat); w.scale.x = sx; w.rotation.z = 0.12 * sx; piv.add(w);
    g.add(piv); wings.push(piv);
  }
  g.userData = { wings, ph: Math.random() * 6.28 };
  return g;
}
// Bate as asas (k = velocidade da batida; glide = 0..1 asas abertas paradas).
export function flap(g, t, k = 1, glide = 0) {
  const u = g.userData, a = Math.sin(t * 14 * k + u.ph) * 0.85 * (1 - glide) + 0.15;
  u.wings[0].rotation.z = -a; u.wings[1].rotation.z = a;
}
// Aponta o corvo para a direção (dx, dy, dz).
export function aimCrow(g, dx, dy, dz) {
  const h = Math.hypot(dx, dz);
  if (h < 1e-4 && Math.abs(dy) < 1e-4) return;
  g.rotation.set(0, 0, 0);
  g.rotation.order = 'YXZ';
  g.rotation.y = Math.atan2(dx, dz);
  g.rotation.x = -Math.atan2(dy, h) * 0.8;
}

// Pena de metal caindo (efeito).
let FEATHER = null;
export function featherFx(vfx, x, y, z, n = 1, spread = 1) {
  if (!FEATHER) FEATHER = { geo: new THREE.PlaneGeometry(0.09, 0.3), mat: new THREE.MeshStandardMaterial({ color: 0x2a2e38, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide, emissive: 0x0a0c12 }) };
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(FEATHER.geo, FEATHER.mat.clone()); // cópia: o vfx descarta o material no fim
    m.position.set(x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread * 0.6, z + (Math.random() - 0.5) * spread);
    const vx = (Math.random() - 0.5) * 2, vz = (Math.random() - 0.5) * 2, sp = 2 + Math.random() * 4, ph = Math.random() * 6;
    vfx.add(m, 1 + Math.random() * 0.8, (o, k, d) => {
      o.position.x += vx * d * (1 - k); o.position.z += vz * d * (1 - k); o.position.y = Math.max(0.05, o.position.y - d * 0.9);
      o.rotation.set(Math.sin(k * sp + ph) * 1.2, k * sp * 2, Math.cos(k * sp + ph) * 0.8);
      o.scale.setScalar(1 - k * 0.5);
    });
  }
}

// ---------- Máscara de teatro (textura feita em canvas) ----------
let MASK_TEX = null;
function maskTex() {
  if (MASK_TEX || typeof document === 'undefined') return MASK_TEX;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(128, 110, 20, 128, 128, 150);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#f1eee8'); gr.addColorStop(1, '#c9c3bb');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  // Olhos vazados (amêndoas inclinadas, pontas para cima: sorriso nos olhos).
  g.fillStyle = '#050307';
  for (const sx of [-1, 1]) {
    g.save(); g.translate(128 + sx * 46, 104); g.rotate(sx * -0.32);
    g.beginPath(); g.moveTo(-30, 6); g.quadraticCurveTo(0, -26, 30, 6); g.quadraticCurveTo(0, 10, -30, 6); g.fill();
    g.restore();
  }
  // Sobrancelhas finas e arqueadas.
  g.strokeStyle = '#1a1418'; g.lineWidth = 4; g.lineCap = 'round';
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(128 + sx * 18, 72); g.quadraticCurveTo(128 + sx * 48, 52, 128 + sx * 78, 76); g.stroke(); }
  // Sorriso fixo, largo e fino (lábio vermelho por dentro).
  g.fillStyle = '#120a0c';
  g.beginPath(); g.moveTo(58, 160); g.quadraticCurveTo(128, 228, 198, 160); g.quadraticCurveTo(128, 196, 58, 160); g.fill();
  g.strokeStyle = '#b0182c'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(66, 164); g.quadraticCurveTo(128, 214, 190, 164); g.stroke();
  // Pontas do sorriso subindo (covinhas) e uma lágrima escura sob o olho esquerdo.
  g.strokeStyle = '#120a0c'; g.lineWidth = 4;
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(128 + sx * 70, 162); g.quadraticCurveTo(128 + sx * 82, 154, 128 + sx * 80, 142); g.stroke(); }
  g.fillStyle = '#1a1020';
  g.beginPath(); g.moveTo(82, 124); g.quadraticCurveTo(76, 142, 82, 150); g.quadraticCurveTo(88, 142, 82, 124); g.fill();
  MASK_TEX = new THREE.CanvasTexture(cv);
  MASK_TEX.colorSpace = THREE.SRGBColorSpace;
  return MASK_TEX;
}
function makeMask() {
  const geo = new THREE.SphereGeometry(0.36, 24, 16, Math.PI * 0.5 - Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.16, Math.PI * 0.66);
  // Centrado em phi = 90° = de frente para +Z (a frente do personagem).
  const tex = maskTex();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.05 })); // porcelana: brilha um pouco sozinha
  m.scale.set(1.04, 1.12, 0.62);
  return m;
}

// ---------- Penas de metal (gola e capa) ----------
let PG = null;
function featherGeo() {
  if (PG) return PG;
  const sh = new THREE.Shape();
  sh.moveTo(0, 0); sh.quadraticCurveTo(0.09, -0.18, 0.02, -0.5); sh.lineTo(0, -0.56); sh.lineTo(-0.02, -0.5); sh.quadraticCurveTo(-0.09, -0.18, 0, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false, curveSegments: 6 });
  PG = { geo,
    mat: new THREE.MeshStandardMaterial({ color: 0x262a33, metalness: 0.85, roughness: 0.34, emissive: 0x0b0d14, side: THREE.DoubleSide }),
    edge: new THREE.MeshStandardMaterial({ color: 0x8c95a6, metalness: 0.95, roughness: 0.2, emissive: 0x161a22, side: THREE.DoubleSide }) };
  return PG;
}
function feather(len, silver = false) {
  const G = featherGeo(), m = new THREE.Mesh(G.geo, silver ? G.edge : G.mat);
  m.scale.set(1, len, 1);
  return m;
}
// Gola: anel de penas em volta dos ombros, abertas para fora. Capa: fileiras de penas pelas costas.
function makeMantle() {
  const g = new THREE.Group(), N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, f = feather(0.62 + 0.18 * (i % 2), i % 3 === 0);
    const piv = new THREE.Group(); piv.rotation.y = a; piv.add(f);
    f.position.set(0, 0, 0.36); f.rotation.x = -0.95; // aberta para fora
    g.add(piv);
  }
  const cape = new THREE.Group();
  const rows = [[0.0, 9, 0.38, 0.8], [-0.32, 8, 0.36, 0.95], [-0.66, 7, 0.32, 1.05]];
  for (const [y, n, w, len] of rows) {
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * 2 * w, f = feather(len, (i + n) % 4 === 0);
      f.position.set(x, y, -0.34 - Math.abs(x) * 0.25 + y * 0.12); f.rotation.set(0.12, Math.PI + x * 0.6, x * 0.5);
      cape.add(f);
    }
  }
  g.add(cape);
  g.userData = { cape };
  return g;
}

// ---------- Vestir / tirar ----------
export function dress(p) {
  if (p.pupLook) return p.pupLook;
  const L = (p.pupLook = { t: 0, model: p.model, extra: [], eyes: [], hands: [] });
  const head = findBone(p.model, 'head');
  if (head) {
    const h = holder(p.model, head);
    const mask = makeMask(); mask.position.set(0, 0.42, 0.34); h.add(mask);
    for (const sx of [-1, 1]) {
      const e = glowSprite(CRIMSON, 0.1, 0.95); e.position.set(0.115 * sx, 0.47, 0.585); h.add(e);
      const e2 = glowSprite(0xff6a7a, 0.2, 0.4); e2.position.copy(e.position); h.add(e2);
      L.eyes.push(e, e2);
    }
    L.head = h; L.mask = mask;
  }
  const chest = findBone(p.model, 'chest');
  if (chest) {
    const h = holder(p.model, chest, 0, 0.32, 0);
    const m = makeMantle(); h.add(m);
    L.chest = h; L.mantle = m;
  }
  for (const n of ['handslot.r', 'handslot.l']) { const b = findBone(p.model, n); if (b) L.hands.push(b); }
  if (p.weapon) p.weapon.visible = false;
  if (p.offhand) p.offhand.visible = false;
  L.light = new THREE.PointLight(0xc8d8ff, 0, 7, 1.8); L.light.position.y = 2.4; p.group.add(L.light);
  // Co-op: a tela do J2 veste o próprio titereiro (netDress, pelo 'wid' do herói), não peça por peça pelo espelho.
  for (const o of [L.head, L.chest, L.light]) if (o) o.userData.nmSkip = true;
  return L;
}
export function undress(p) {
  const L = p.pupLook;
  if (!L) return;
  for (const o of [L.head, L.chest, L.light, ...L.extra]) if (o && o.parent) o.parent.remove(o);
  if (p.weapon) p.weapon.visible = true;
  if (p.offhand) p.offhand.visible = true;
  if (p.model) p.model.visible = true;
  p.pupLook = null;
}
// Ponta dos dedos (onde saem os fios): i = 0 direita, 1 esquerda.
export function handPos(p, i, out = new THREE.Vector3()) {
  const L = p.pupLook, b = L && L.hands[i % Math.max(1, L.hands.length)];
  if (b) return b.getWorldPosition(out);
  return out.set(p.position.x + (i ? -0.4 : 0.4), 1.3, p.position.z);
}
export function lookTick(p, dt, k = 1) {
  const L = p.pupLook;
  if (!L) return;
  L.t += dt; L.k = k;
  const t = L.t;
  if (p.weapon && p.weapon.visible) p.weapon.visible = false;
  if (p.offhand && p.offhand.visible) p.offhand.visible = false;
  for (const e of L.eyes) e.material.opacity = (0.75 + 0.25 * Math.sin(t * 5)) * k;
  if (L.mantle) { L.mantle.scale.setScalar(Math.max(0.01, k)); L.mantle.userData.cape.rotation.x = Math.sin(t * 2.1) * 0.05 + (p.state === 'run' ? 0.25 : 0); }
  if (L.mask) L.mask.scale.set(1.04 * k, 1.12 * k, 0.62 * k);
  if (L.light) L.light.intensity = 1.1 * k * (0.85 + 0.15 * Math.sin(t * 3));
}

// Tela do Jogador 2: veste/despe o titereiro (máscara, olhos, manto de penas, luz) conforme o anfitrião manda (k = 0..1).
export function netDress(p, k, dt) {
  if (!(k > 0)) { if (p.pupLook) undress(p); return; }
  if (p.pupLook && p.pupLook.model !== p.model) undress(p); // herói refeito: veste de novo
  if (!p.pupLook) dress(p);
  lookTick(p, dt, k);
}

// ---------- Tela ----------
export class PupUi {
  constructor() { this.cine = null; this.owner = null; this.n = -1; this.hint = null; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#pupcine { position:fixed; inset:0; pointer-events:none; z-index:6; overflow:hidden; }
#pupcine .dim { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(10,8,14,0) 22%, rgba(6,4,10,.82) 82%); opacity:0; transition:opacity .4s; }
#pupcine .bars::before, #pupcine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#pupcine .bars::before { top:0; } #pupcine .bars::after { bottom:0; }
#pupcine.on .dim { opacity:1; } #pupcine.on .bars::before, #pupcine.on .bars::after { height:9vh; }
#pupcine .spot { position:absolute; inset:0; background:radial-gradient(circle at 50% 52%, rgba(255,246,220,.12) 0, rgba(255,246,220,.05) 12%, rgba(0,0,0,.22) 24%, rgba(0,0,0,.45) 60%, rgba(0,0,0,.6) 100%); opacity:0; transition:opacity .5s; }
#pupcine.show .spot { opacity:1; }
#pupcine .cur { position:absolute; top:0; bottom:0; width:52vw; transition:transform .7s cubic-bezier(.5,0,.2,1);
  background:repeating-linear-gradient(90deg, #4a0612 0, #8a1428 2.2vw, #b31d36 3.4vw, #7a0f22 4.6vw, #3c040d 6vw);
  box-shadow: inset 0 -40px 60px rgba(0,0,0,.55); }
#pupcine .cur::after { content:""; position:absolute; left:0; right:0; bottom:0; height:22px; background:repeating-linear-gradient(90deg,#e0b040 0 6px,#8a6410 6px 9px); }
#pupcine .cur.l { left:0; transform:translateX(-100%); border-right:6px solid #d4a23a; }
#pupcine .cur.r { right:0; transform:translateX(100%); border-left:6px solid #d4a23a; }
#pupcine.show .cur.l { transform:translateX(-80%); } #pupcine.show .cur.r { transform:translateX(80%); }
#pupcine.closed .cur.l { transform:translateX(-4%); } #pupcine.closed .cur.r { transform:translateX(4%); }
#pupcine .val { position:absolute; left:0; right:0; top:0; height:7vh; transform:translateY(-110%); transition:transform .6s cubic-bezier(.5,0,.2,1);
  background:radial-gradient(ellipse at 50% 0, #b31d36 0 40%, #6a0a1a 75%); border-bottom:5px solid #d4a23a; border-radius:0 0 50% 50% / 0 0 60% 60%; box-shadow:0 8px 20px rgba(0,0,0,.6); }
#pupcine.show .val, #pupcine.closed .val { transform:translateY(0); }
#pupcine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#pupcine .title .t1 { font-size:clamp(30px, 6.8vw, 80px); letter-spacing:.06em; text-transform:uppercase; background:linear-gradient(#ffffff, #e6ecf8 38%, #9aa6bc 66%, #2a2f3c); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 14px rgba(255,60,80,.6)) drop-shadow(0 3px 0 #000); }
#pupcine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffd36a; text-shadow:0 1px 3px #000, 0 0 10px #ff3048; }
#pupcine .title.go { animation:puptitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#pupcine .flash { position:absolute; inset:0; background:#f4f6ff; opacity:0; }
#pupcine .flash.go { animation:pupflash .6s ease-out; }
#pupcount { position:fixed; left:50%; bottom:92px; transform:translateX(-50%); pointer-events:none; z-index:5; font:bold 18px Georgia, serif; color:#eef2ff; text-shadow:0 0 8px #ff3048, 0 1px 2px #000; letter-spacing:.05em; padding:3px 14px; border-radius:14px; background:rgba(14,6,10,.6); border:1px solid rgba(255,80,100,.35); display:none; text-align:center; }
#pupcount small { display:block; font:bold 12px Georgia, serif; color:#ffd36a; letter-spacing:.08em; }
#pupcount.full { border-color:#ffd36a; box-shadow:0 0 14px #ff3048; }
@keyframes puptitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes pupflash { 0% { opacity:.6; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'pupcine';
    cine.innerHTML = '<div class="dim"></div><div class="spot"></div><div class="cur l"></div><div class="cur r"></div><div class="val"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
    const cnt = (this.cnt = document.createElement('div')); cnt.id = 'pupcount';
    document.body.appendChild(cnt);
  }
  letterbox(on) { this.build(); if (this.cine) this.cine.classList.toggle('on', on); }
  // Cortinas: 'show' = descem pelos lados (palco aberto, holofote); 'closed' = fecham quase tudo; null = sobem.
  curtain(mode) { this.build(); if (!this.cine) return; this.cine.classList.toggle('show', mode === 'show'); this.cine.classList.toggle('closed', mode === 'closed'); }
  flash() { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
  // n = marionetes (null = esconde).
  count(n, need) {
    const key = n == null ? null : `${n}/${need}`;
    if (key === this.n) return;
    this.n = key; this.build(); if (!this.cnt) return;
    if (n == null) { this.cnt.style.display = 'none'; return; }
    this.cnt.style.display = 'block';
    this.cnt.innerHTML = `🎭 ${Math.min(n, need)} / ${need}`;
    this.cnt.classList.toggle('full', n >= need);
  }
}
export { v3, getGlowTexture };
