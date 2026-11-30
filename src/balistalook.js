// Balista do Cerco (lendária da Besta de Mão): visual e tela. Regras em balistakit.js.
// Tudo feito em código: base de madeira em cruz com estacas de ferro cravadas no chão, coluna, cabeça que gira com a coronha
// comprida, dois braços de arco presos em feixes de corda torcida, corda que estica ao armar, manivelas atrás e a lança gigante
// (haste de madeira, ponta de ferro larga e penas de couro). Frente = +Z.
import * as THREE from 'three';
import { glowSprite } from './genielook.js';

export const GOLD = 0xffc65a, EMBER = 0xff8a3a, BRONZE = 0xc98a3a;
export const BAL_SCALE = 1.35, SPEAR_SCALE = 1.3; // tamanho da balista (o Ladino tem ~2,5 de altura) e da lança voando

const mat = (c, r = 0.8, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const WOOD = () => mat(0x7a4f2c, 0.85), WOOD2 = () => mat(0x5a3a20, 0.9), IRON = () => mat(0x5c6068, 0.45, 0.7), BRASS = () => mat(0xc99a4a, 0.35, 0.75), ROPE = () => mat(0xb89a6a, 0.95);
const glowMat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });
const box = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
const cyl = (r1, r2, h, m, n = 10) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), m);

// A lança (pronta na coronha e voando). Ponta para +Z, comprimento ~3,2.
export function makeSpear() {
  const g = new THREE.Group();
  const wood = WOOD(), iron = IRON(), leather = mat(0x8a2a1a, 0.9);
  const shaft = cyl(0.075, 0.075, 2.9, wood, 8); shaft.rotation.x = Math.PI / 2; shaft.position.z = 0.15; g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.62, 4), iron); head.rotation.x = Math.PI / 2; head.position.z = 1.88; g.add(head);
  const collar = cyl(0.11, 0.11, 0.16, iron, 8); collar.rotation.x = Math.PI / 2; collar.position.z = 1.55; g.add(collar);
  for (const z of [0.9, 0.3, -0.3]) { const b = cyl(0.085, 0.085, 0.05, BRASS(), 8); b.rotation.x = Math.PI / 2; b.position.z = z; g.add(b); }
  for (let i = 0; i < 3; i++) {
    const f = box(0.02, 0.26, 0.5, leather);
    const a = (i / 3) * Math.PI * 2;
    f.position.set(Math.sin(a) * 0.15, Math.cos(a) * 0.15, -1.08); f.rotation.z = -a; g.add(f);
  }
  const glow = glowSprite(GOLD, 1.0, 0); glow.position.z = 1.9; g.add(glow);
  g.userData = { glow };
  return g;
}

// A balista inteira: { g, head, string, nock, spear, wheels, stakes, ring }.
export function makeBalista() {
  const g = new THREE.Group();
  const wood = WOOD(), wood2 = WOOD2(), iron = IRON(), brass = BRASS(), rope = ROPE();
  // Base em cruz e estacas.
  const base = new THREE.Group(); g.add(base);
  const b1 = box(0.34, 0.26, 3.0, wood2); b1.position.y = 0.13; base.add(b1);
  const b2 = box(2.2, 0.24, 0.34, wood2); b2.position.y = 0.14; base.add(b2);
  for (const [x, z] of [[0, 1.5], [0, -1.5], [1.1, 0], [-1.1, 0]]) { const c = box(0.4, 0.06, 0.4, iron); c.position.set(x, 0.29, z); base.add(c); }
  const stakes = [];
  for (const [x, z] of [[0, 1.62], [0, -1.62], [1.24, 0], [-1.24, 0]]) {
    const s = new THREE.Group(); s.position.set(x, 0, z); base.add(s);
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.9, 6), iron); pin.rotation.x = Math.PI; pin.position.y = 0.1; s.add(pin);
    const cap = cyl(0.13, 0.13, 0.08, brass, 8); cap.position.y = 0.52; s.add(cap);
    s.userData.y0 = 0; stakes.push(s);
  }
  const post = box(0.42, 0.6, 0.42, wood); post.position.y = 0.55; base.add(post);
  for (const y of [0.35, 0.75]) { const r = box(0.46, 0.06, 0.46, iron); r.position.y = y; base.add(r); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.1, 40), glowMat(GOLD, 0.3)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  // Cabeça (gira).
  const head = new THREE.Group(); head.position.y = 0.95; g.add(head);
  const pivot = cyl(0.26, 0.3, 0.16, iron, 12); pivot.position.y = -0.05; head.add(pivot);
  const stock = box(0.4, 0.26, 3.2, wood); stock.position.set(0, 0.12, 0.2); head.add(stock);
  const groove = box(0.12, 0.03, 3.1, brass); groove.position.set(0, 0.26, 0.2); head.add(groove);
  for (const z of [-1.2, -0.4, 0.6, 1.5]) { const band = box(0.44, 0.3, 0.07, iron); band.position.set(0, 0.12, z); head.add(band); }
  // Feixes de corda torcida + braços do arco.
  const arms = [];
  const tips = [];
  for (const sd of [-1, 1]) {
    const frame = box(0.16, 0.6, 0.3, wood2); frame.position.set(sd * 0.34, 0.15, 1.3); head.add(frame);
    const bundle = cyl(0.12, 0.12, 0.62, rope, 10); bundle.position.set(sd * 0.34, 0.15, 1.3); head.add(bundle);
    for (const y of [-0.12, 0.42]) { const cap = cyl(0.15, 0.15, 0.06, brass, 10); cap.position.set(sd * 0.34, y, 1.3); head.add(cap); }
    const arm = new THREE.Group(); arm.position.set(sd * 0.36, 0.15, 1.3); head.add(arm);
    const beam = box(1.6, 0.14, 0.16, wood); beam.position.x = sd * 0.8; arm.add(beam);
    const cap = box(0.18, 0.18, 0.2, iron); cap.position.x = sd * 1.58; arm.add(cap);
    const tip = new THREE.Object3D(); tip.position.set(sd * 1.6, 0, -0.06); arm.add(tip);
    arm.userData.sd = sd; arms.push(arm); tips.push(tip);
  }
  // Corda (linha que liga as pontas passando pelo encaixe da lança).
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const string = new THREE.Line(sgeo, new THREE.LineBasicMaterial({ color: 0xeadcb0 }));
  head.add(string);
  const nock = new THREE.Object3D(); nock.position.set(0, 0.3, -1.1); head.add(nock);
  // Lança pronta.
  const spear = makeSpear(); spear.position.set(0, 0.36, 0.25); spear.scale.setScalar(0.92); head.add(spear);
  // Manivelas e cabos atrás.
  const wheels = [];
  for (const sd of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sd * 0.32, 0.12, -1.25); w.rotation.z = Math.PI / 2; head.add(w);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 6, 14), iron); rim.rotation.x = Math.PI / 2; w.add(rim);
    for (let i = 0; i < 3; i++) { const sp = box(0.56, 0.04, 0.05, wood2); sp.rotation.y = (i / 3) * Math.PI; w.add(sp); }
    wheels.push(w);
    const handle = box(0.06, 0.06, 0.4, iron); handle.position.set(sd * 0.2, 0.1, -1.58); handle.rotation.y = sd * 0.25; head.add(handle);
    const knob = cyl(0.06, 0.06, 0.14, brass, 8); knob.position.set(sd * 0.25, 0.1, -1.78); head.add(knob);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  g.scale.setScalar(BAL_SCALE);
  g.userData = { head, string, nock, spear, wheels, stakes, ring, arms, tips, base, draw: 1 };
  setDraw(g, 1);
  return g;
}

// draw: 1 = armada (corda puxada, braços dobrados para trás, lança na coronha); 0 = disparada.
export function setDraw(g, draw) {
  const U = g.userData;
  U.draw = draw;
  for (const a of U.arms) a.rotation.y = a.userData.sd * (-0.06 - 0.36 * draw);
  U.nock.position.z = 1.05 - 2.1 * draw;
  U.spear.visible = draw > 0.98;
  U.head.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(U.head.matrixWorld).invert();
  const pts = [U.tips[0], U.nock, U.tips[1]].map((o) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return v.applyMatrix4(inv); });
  const pos = U.string.geometry.attributes.position;
  pts.forEach((v, i) => pos.setXYZ(i, v.x, v.y, v.z));
  pos.needsUpdate = true;
}

// Cena: a balista cai do céu (y), as estacas cravam (stake 0..1).
export function setStakes(g, k) { for (const s of g.userData.stakes) s.position.y = 0.45 * (1 - k); }

export function lookTick(g, dt, t, ringOn) {
  const U = g.userData;
  U.ring.material.opacity = ringOn ? 0.22 + 0.14 * Math.sin(t * 5) : Math.max(0, U.ring.material.opacity - dt * 2);
  U.ring.visible = U.ring.material.opacity > 0.01;
}

// Rastro de poeira/faíscas douradas atrás da lança (usa o vfx do jogo).
export function sparkAt(vfx, x, y, z, n = 6, color = GOLD) { if (vfx && vfx.sparks) vfx.sparks(new THREE.Vector3(x, y, z), color, n); }

export function dispose(o) {
  if (!o) return;
  if (o.parent) o.parent.remove(o);
  o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.dispose) m.material.dispose(); });
}

// Tela: faixas de cinema, vinheta de madeira queimada, título dourado e o medidor de recarga.
export class BalUi {
  constructor() { this.cine = null; this.owner = null; this.v = -1; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#balcine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#balcine .bars::before, #balcine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#balcine .bars::before { top:0; } #balcine .bars::after { bottom:0; }
#balcine.on .bars::before, #balcine.on .bars::after { height:9vh; }
#balcine .dusk { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(60,30,0,.04) 25%, rgba(30,12,0,.7) 92%); opacity:0; transition:opacity .6s; }
#balcine.dark .dusk { opacity:1; }
#balcine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#balcine .title .t1 { font-size:clamp(24px, 4.6vw, 62px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#fff6d8, #ffd27a 40%, #c8761e 70%, #4a2208); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 14px rgba(255,170,60,.8)) drop-shadow(0 3px 0 #000); }
#balcine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#ffe8c0; text-shadow:0 1px 3px #000, 0 0 10px #ff9a2a; }
#balcine .title.go { animation:baltitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#balcine .flash { position:absolute; inset:0; background:#ffe2a8; opacity:0; }
#balcine .flash.go { animation:balflash .5s ease-out; }
#balreload { position:fixed; left:50%; bottom:88px; transform:translateX(-50%); pointer-events:none; z-index:5; display:none; align-items:center; gap:8px; padding:4px 14px 4px 8px; border-radius:18px; background:rgba(24,12,2,.66); border:1px solid rgba(255,190,90,.4); font:bold 16px Georgia, serif; color:#ffeccc; text-shadow:0 0 8px #c86a10, 0 1px 2px #000; letter-spacing:.04em; }
#balreload .bar { width:120px; height:10px; border-radius:6px; background:#2a1606; box-shadow:inset 0 0 4px #000; overflow:hidden; }
#balreload .bar i { display:block; height:100%; width:0; background:linear-gradient(90deg, #8a4a10, #ffb04a, #fff0c0); }
#balreload.ready { border-color:#ffc65a; box-shadow:0 0 14px #c87a1a; }
#balreload.off { opacity:.75; }
@keyframes baltitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes balflash { 0% { opacity:.5; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'balcine';
    cine.innerHTML = '<div class="dusk"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
    const m = (this.meter = document.createElement('div')); m.id = 'balreload';
    m.innerHTML = '<span class="ico">🏹</span><div class="bar"><i></i></div><span class="txt"></span>';
    document.body.appendChild(m);
  }
  cls(c, on) { this.build(); if (this.cine) this.cine.classList.toggle(c, on); }
  letterbox(on) { this.cls('on', on); }
  dark(on) { this.cls('dark', on); }
  flash() { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
  // v = 0..1 (null = esconde); label = texto; mode = 'ready' | 'off' | ''.
  meterSet(v, label, mode = '') {
    const key = v == null ? null : `${Math.round(v * 100)}|${label}|${mode}`;
    if (key === this.v) return;
    this.v = key; this.build(); if (!this.meter) return;
    if (v == null) { this.meter.style.display = 'none'; return; }
    this.meter.style.display = 'flex';
    this.meter.querySelector('i').style.width = `${Math.round(v * 100)}%`;
    this.meter.querySelector('.txt').textContent = label;
    this.meter.classList.toggle('ready', mode === 'ready');
    this.meter.classList.toggle('off', mode === 'off');
  }
  clearAll() { if (!this.cine) return; for (const c of ['on', 'dark']) this.cine.classList.remove(c); }
}
