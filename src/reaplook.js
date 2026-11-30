// O Ceifador (lendária das Duas Adagas): visual do Ladino transformado e a tela (cena, Hora da Colheita, contador de almas).
// Regras em reapkit.js. Visual original e bem diferente do chefe final (Ceifador Sombrio = esqueleto gigante com alabarda):
// aqui é o próprio Ladino, escurecido, com capuz e manto negro esfarrapado no lugar das pernas, flutuando, olhos verde-
// -espectrais e uma foice gigante de sombra (feita em código) com o fio brilhando no mesmo verde das almas.
import * as THREE from 'three';
import { L1 } from './l1bless.js';
import { getGlowTexture } from './dungeon/builder.js';
import { findBone, holder, add, glowSprite } from './genielook.js';

const R = L1.reap;
export const SOUL = 0x7dffd8, SOUL2 = 0xc8fff0, DARK = 0x0b0910, VIOLET = 0x6a4aa8;
const TINT = new THREE.Color(0.17, 0.15, 0.21), ONE = new THREE.Color(1, 1, 1);

// Foice: cabo comprido + lâmina em meia-lua. No espaço da arma (+Y = para onde a arma aponta, a mão fica em y = 0).
function makeScythe() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x17131f, roughness: 0.8, metalness: 0.2, emissive: 0x08060c });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.8, 8), wood);
  shaft.position.y = 0.55; g.add(shaft);
  for (const y of [-0.85, 1.85]) { // ponteiras
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x2a2436, metalness: 0.8, roughness: 0.35 }));
    cap.position.y = y; g.add(cap);
  }
  // Lâmina: sai do alto do cabo para a frente e curva para baixo.
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.1);
  sh.quadraticCurveTo(0.95, 0.42, 1.75, -0.55);   // fio de fora (curva grande)
  sh.quadraticCurveTo(0.95, -0.02, 0, -0.18);     // de volta pelo lado de dentro (meia-lua)
  sh.lineTo(0, 0.1);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.02, bevelSegments: 1, curveSegments: 16 });
  geo.translate(0, 0, -0.0175);
  const blade = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.35, metalness: 0.6, emissive: 0x150d24, emissiveIntensity: 1 }));
  const edge = new THREE.Mesh(geo, add(SOUL, 0.45, null, THREE.DoubleSide));
  edge.scale.set(1.05, 1.12, 1.6); edge.renderOrder = 3;
  const bl = new THREE.Group(); bl.add(blade, edge); bl.position.y = 1.78;
  g.add(bl);
  const tipGlow = glowSprite(SOUL, 0.9, 0.55); tipGlow.position.set(1.5, 1.4, 0); g.add(tipGlow);
  g.userData = { edge, bl, tipGlow };
  return g;
}

// Manto esfarrapado: cone aberto com a barra recortada (no espaço do modelo: cintura até um pouco abaixo dos pés).
function makeCloak() {
  const top = 1.18, bot = -0.38, seg = 28;
  const geo = new THREE.CylinderGeometry(0.3, 0.78, top - bot, seg, 4, true);
  geo.translate(0, (top + bot) / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), k = (top - y) / (top - bot); // 0 em cima, 1 na barra
    const a = Math.atan2(pos.getX(i), pos.getZ(i));
    const tear = (Math.sin(a * 7) * 0.5 + Math.sin(a * 13 + 1.3) * 0.35 + Math.sin(a * 23) * 0.15); // farrapos
    pos.setY(i, y + (k > 0.99 ? tear * 0.32 + 0.12 : 0));
    const w = 1 + Math.sin(a * 5 + y * 3) * 0.06 * k; // dobras
    pos.setX(i, pos.getX(i) * w); pos.setZ(i, pos.getZ(i) * w);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x0d0b12, roughness: 0.95, side: THREE.DoubleSide, emissive: 0x05040a }));
  return m;
}

export function dress(p) {
  if (p.reapLook) return p.reapLook;
  const L = (p.reapLook = { t: 0, k: 0, eyes: [], mats: [], bodyMats: p.bodyMats, model: p.model, extra: [] });
  for (const m of p.bodyMats || []) L.mats.push({ m, c: m.color ? m.color.clone() : null });
  p.bodyMats = [];
  // Sem pernas: o manto cobre tudo da cintura para baixo.
  L.hidden = [];
  p.model.traverse((o) => { if (o.isMesh && /_(LegLeft|LegRight)$/.test(o.name) && o.visible) { o.visible = false; L.hidden.push(o); } });
  const cloak = makeCloak(); p.model.add(cloak); L.extra.push(cloak); L.cloak = cloak;
  // Capuz e olhos acesos.
  const head = findBone(p.model, 'head');
  if (head) {
    const h = holder(p.model, head);
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), new THREE.MeshStandardMaterial({ color: 0x0e0c14, roughness: 0.95, side: THREE.DoubleSide }));
    hood.scale.set(1.05, 1.15, 1.1); hood.position.set(0, 0.42, -0.06); hood.rotation.x = -0.35;
    h.add(hood);
    const shade = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.82, depthWrite: false }));
    shade.position.set(0, 0.42, 0.33); h.add(shade); // rosto na sombra do capuz
    for (const sx of [-1, 1]) {
      const e = glowSprite(SOUL2, 0.2, 1); e.position.set(0.11 * sx, 0.44, 0.5); h.add(e);
      const e2 = glowSprite(SOUL, 0.5, 0.9); e2.position.copy(e.position); h.add(e2);
      L.eyes.push(e, e2);
    }
    L.head = h;
  }
  // A foice na mão direita (no lugar da adaga); a da esquerda some.
  if (p.weapon && p.weapon.parent) {
    const sc = makeScythe();
    sc.position.copy(p.weapon.position); sc.quaternion.copy(p.weapon.quaternion); sc.scale.copy(p.weapon.scale);
    p.weapon.parent.add(sc);
    L.scythe = sc; L.extra.push(sc);
  }
  if (p.weapon) p.weapon.visible = false;
  if (p.offhand) p.offhand.visible = false;
  L.aura = glowSprite(VIOLET, 3.4, 0.0); L.aura.material.blending = THREE.NormalBlending; L.aura.material.color.setHex(0x000000); L.aura.position.y = 1.6; p.group.add(L.aura); // sombra em volta
  L.light = new THREE.PointLight(SOUL, 0, 8, 1.8); L.light.position.y = 2.6; p.group.add(L.light);
  return L;
}

export function undress(p) {
  const L = p.reapLook;
  if (!L) return;
  if (L.head && L.head.parent) L.head.parent.remove(L.head);
  for (const o of L.extra) if (o.parent) o.parent.remove(o);
  for (const o of L.hidden || []) o.visible = true;
  for (const o of [L.aura, L.light]) if (o && o.parent) o.parent.remove(o);
  for (const r of L.mats) { if (r.c) r.m.color.copy(r.c); if (r.m.emissive) { r.m.emissive.setRGB(0, 0, 0); r.m.emissiveIntensity = 0; } }
  p.bodyMats = L.bodyMats;
  if (p.model) { p.model.scale.setScalar(1); p.model.position.y = 0; }
  if (p.weapon) p.weapon.visible = true;
  if (p.offhand) p.offhand.visible = true;
  p.reapLook = null;
}

// k = 0..1 (quanto já virou o Ceifador). fx = vfx do combate (fumaça saindo da barra do manto).
export function lookTick(p, dt, k, vfx) {
  const L = p.reapLook;
  if (!L) return;
  L.t += dt; L.k = k;
  const t = L.t;
  if (p.weapon && p.weapon.visible) p.weapon.visible = false; // arma refeita: some de novo
  if (p.offhand && p.offhand.visible) p.offhand.visible = false;
  const sc = 1 + (R.scale - 1) * k;
  if (p.model) {
    p.model.scale.setScalar(sc);
    p.model.position.y = (R.float + Math.sin(t * 1.8) * 0.1) * k;
  }
  if (L.cloak) { L.cloak.scale.set(k, 1, k); L.cloak.rotation.y = Math.sin(t * 1.3) * 0.08; }
  const hurt = Math.max(p.hurtFlash || 0, p.iframes > 0 && p.state !== 'dodge' && !(p.reapMistT > 0) ? 0.3 * (Math.sin(t * 40) > 0 ? 1 : 0) : 0);
  for (const r of L.mats) {
    if (r.c && r.m.color) r.m.color.copy(r.c).multiply(TINT.clone().lerp(ONE, 1 - k));
    if (r.m.emissive) {
      if (hurt > 0.05) { r.m.emissive.setRGB(1, 0.15, 0.1); r.m.emissiveIntensity = hurt * 1.5; }
      else { r.m.emissive.setRGB(0.25, 0.15, 0.45); r.m.emissiveIntensity = 0.06 * k; }
    }
  }
  for (const e of L.eyes) e.material.opacity = (0.8 + 0.2 * Math.sin(t * 6)) * k;
  if (L.scythe) {
    L.scythe.scale.copy(p.weapon ? p.weapon.scale : L.scythe.scale).multiplyScalar(Math.max(0.05, k));
    const u = L.scythe.userData, swing = p.state === 'attack';
    u.edge.material.opacity = (swing ? 0.8 : 0.4) + 0.12 * Math.sin(t * 7);
    u.tipGlow.material.opacity = (swing ? 0.8 : 0.4) * k;
  }
  L.aura.material.opacity = 0.35 * k;
  if (L.light) L.light.intensity = 1.6 * k * (0.85 + 0.15 * Math.sin(t * 4));
  // Fumaça negra saindo da barra do manto.
  if (vfx && k > 0.3 && Math.random() < dt * 14) smoke(vfx, p.position.x + (Math.random() - 0.5) * 1.3, p.position.z + (Math.random() - 0.5) * 1.3, 0.2 + Math.random() * 0.4, 0.9 + Math.random() * 0.6);
}

// Fumaça negra (sprite escuro que sobe e espalha).
export function smoke(vfx, x, z, y = 0.3, s = 1, life = 0.9) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: Math.random() < 0.3 ? 0x1c1428 : 0x050407, transparent: true, opacity: 0.7, depthWrite: false }));
  sp.position.set(x, y, z);
  const dx = (Math.random() - 0.5) * 0.6, dz = (Math.random() - 0.5) * 0.6;
  vfx.add(sp, life * (0.8 + Math.random() * 0.4), (o, kk, d) => { o.position.x += dx * d; o.position.z += dz * d; o.position.y += d * 0.7; o.scale.setScalar(s * (0.6 + kk * 1.2)); o.material.opacity = 0.7 * (1 - kk); });
}

// Alma: brilho verde com um rastro curto (2 sprites).
export function makeSoul() {
  const g = new THREE.Group();
  const core = glowSprite(SOUL2, 0.42, 1), halo = glowSprite(0x2affb0, 1.25, 0.75), tail = glowSprite(0x2affb0, 0.7, 0.45);
  tail.position.y = -0.25;
  g.add(halo, core, tail);
  g.userData = { core, halo, tail };
  return g;
}

// ---------- Tela: faixas, título, escuridão da Colheita, contador de almas ----------
export class ReapUi {
  constructor() { this.cine = null; this.owner = null; this.n = -1; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#reapcine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#reapcine .dim { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(0,10,8,0) 22%, rgba(0,6,6,.8) 82%); opacity:0; transition:opacity .4s; }
#reapcine .bars::before, #reapcine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#reapcine .bars::before { top:0; } #reapcine .bars::after { bottom:0; }
#reapcine.on .dim { opacity:1; } #reapcine.on .bars::before, #reapcine.on .bars::after { height:9vh; }
#reapcine .night { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 50%, rgba(4,12,12,.55) 0%, rgba(0,0,0,.93) 70%); opacity:0; transition:opacity .45s ease-in; }
#reapcine.dark .night { opacity:1; }
#reapcine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#reapcine .title .t1 { font-size:clamp(32px, 7.4vw, 86px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#f2fffb, #9effdf 40%, #3a9c86 70%, #0c2a26); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 16px rgba(90,255,200,.75)) drop-shadow(0 3px 0 #000); }
#reapcine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#d8fff3; text-shadow:0 1px 3px #000, 0 0 10px #3affc0; }
#reapcine .title.go { animation:reaptitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#reapcine .flash { position:absolute; inset:0; background:#e8fff8; opacity:0; }
#reapcine .flash.go { animation:reapflash .6s ease-out; }
#reapsouls { position:fixed; left:50%; bottom:92px; transform:translateX(-50%); pointer-events:none; z-index:5; font:bold 18px Georgia, serif; color:#c8fff0; text-shadow:0 0 8px #2affb8, 0 1px 2px #000; letter-spacing:.06em; padding:3px 14px; border-radius:14px; background:rgba(0,12,10,.55); border:1px solid rgba(125,255,216,.35); display:none; }
#reapsouls.full { color:#fff; border-color:#7dffd8; box-shadow:0 0 14px #3affc0; }
@keyframes reaptitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes reapflash { 0% { opacity:.55; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'reapcine';
    cine.innerHTML = '<div class="dim"></div><div class="night"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
    const cnt = (this.cnt = document.createElement('div')); cnt.id = 'reapsouls';
    document.body.appendChild(cnt);
  }
  letterbox(on) { this.build(); if (this.cine) this.cine.classList.toggle('on', on); }
  dark(on) { this.build(); if (this.cine) this.cine.classList.toggle('dark', on); }
  flash() { this.build(); if (!this.cine) return; const f = this.cine.querySelector('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  title(t1, t2) {
    this.build(); if (!this.cine) return;
    const t = this.cine.querySelector('.title');
    t.querySelector('.t1').textContent = t1; t.querySelector('.t2').textContent = t2;
    t.classList.remove('go'); void t.offsetWidth; t.classList.add('go');
  }
  // n = almas (null = esconde).
  souls(n, max) {
    if (n === this.n) return;
    this.n = n; this.build(); if (!this.cnt) return;
    if (n == null) { this.cnt.style.display = 'none'; return; }
    this.cnt.style.display = 'block';
    this.cnt.textContent = `☠ Almas ${n} / ${max}`;
    this.cnt.classList.toggle('full', n >= max);
  }
}
