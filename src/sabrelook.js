// O Espadachim das Estrelas (lendária da Rapieira): visual e tela. Regras em sabrekit.js.
// Tudo feito em código e com desenho próprio do jogo (nada copiado de filme): a rapieira vira uma lâmina de energia
// azul-celeste com punho de metal; nas costas, uma mochila-foguete de dois bocais com chamas azuis; voando, a lâmina some
// e na mão aparece uma pistola de energia; segurando a defesa, um disco de luz gira na frente do Ladino.
import * as THREE from 'three';
import { getGlowTexture } from './dungeon/builder.js';
import { findBone, holder, glowSprite } from './genielook.js';

export const CYAN = 0x5ad8ff, CYAN2 = 0xc8f4ff, LASER = 0xff3a5a, FLAME = 0x6ab8ff;

const metal = (c = 0x9aa4b0, r = 0.45, m = 0.35) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const glowMat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending });

// Lâmina de energia ao longo do +Y da arma (igual à rapieira): punho, núcleo branco e brilho azul em volta.
function makeBlade() {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.42, 10), metal(0x8a929c));
  hilt.position.y = 0.0; g.add(hilt);
  for (const y of [-0.12, 0.0, 0.12]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.035, 10), metal(0x2a2e34, 0.6, 0.5)); r.position.y = y; g.add(r); }
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.08, 10), metal(0xb8c0c8, 0.25, 0.9));
  guard.position.y = 0.24; g.add(guard);
  const btn = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: CYAN }));
  btn.position.set(0, 0.05, 0.06); g.add(btn);
  const beam = new THREE.Group(); beam.position.y = 0.28; g.add(beam); // cresce no acender (scale.y)
  const L = 2.0;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, L, 10).translate(0, L / 2, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  beam.add(core);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.034, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  tip.position.y = L; beam.add(tip);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, L + 0.08, 12).translate(0, L / 2, 0), glowMat(CYAN, 0.55));
  beam.add(glow);
  const glow2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.17, L + 0.14, 12).translate(0, L / 2, 0), glowMat(CYAN, 0.18));
  beam.add(glow2);
  const sprites = [];
  for (let i = 0; i < 5; i++) { const s = glowSprite(CYAN, 0.75, 0.45); s.position.y = 0.2 + (i / 4) * (L - 0.2); beam.add(s); sprites.push(s); }
  g.userData = { beam, glow, glow2, sprites };
  return g;
}

// Pistola de energia (voando): corpo escuro, cano com anéis e um brilho na boca.
function makeBlaster() {
  const g = new THREE.Group();
  const dark = metal(0x2c3038, 0.5, 0.7), light = metal(0xa8b0ba, 0.3, 0.9);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.28, 0.12), dark); grip.position.set(0, -0.02, 0); g.add(grip);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.42), dark); body.position.set(0, 0.14, 0.14); g.add(body);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.4, 10), light); barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.16, 0.5); g.add(barrel);
  for (const z of [0.36, 0.46, 0.56]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), dark); r.position.set(0, 0.16, z); g.add(r); }
  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), light); scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.25, 0.12); g.add(scope);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.1), new THREE.MeshBasicMaterial({ color: LASER })); lamp.position.set(0.065, 0.14, 0.12); g.add(lamp);
  const muzzle = glowSprite(LASER, 0.6, 0); muzzle.position.set(0, 0.16, 0.74); g.add(muzzle);
  g.userData = { muzzle };
  return g;
}

// Mochila-foguete: dois tanques, um pequeno tampo no meio, bocais embaixo com chamas azuis (só voando).
function makeJetpack() {
  const g = new THREE.Group();
  const shell = metal(0xb8c4d0, 0.4, 0.3), dark = metal(0x3a404a, 0.6, 0.3), trim = metal(0xe0b050, 0.35, 0.4);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.08), dark); plate.position.set(0, 0, 0.04); g.add(plate);
  const flames = [];
  for (const sx of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.62, 12), shell); tank.position.set(0.16 * sx, 0.02, -0.08); g.add(tank);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), shell); cap.position.set(0.16 * sx, 0.33, -0.08); g.add(cap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.126, 0.126, 0.05, 12), trim); band.position.set(0.16 * sx, 0.14, -0.08); g.add(band);
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.14, 10), dark); noz.position.set(0.16 * sx, -0.36, -0.08); g.add(noz);
    const fl = new THREE.Group(); fl.position.set(0.16 * sx, -0.44, -0.08); g.add(fl);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.55, 10).translate(0, -0.275, 0).rotateX(Math.PI), glowMat(0xffffff, 0.9)); c1.rotation.x = Math.PI; fl.add(c1);
    const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 10).translate(0, -0.45, 0).rotateX(Math.PI), glowMat(FLAME, 0.6)); c2.rotation.x = Math.PI; fl.add(c2);
    const s = glowSprite(FLAME, 0.9, 0.8); s.position.y = -0.2; fl.add(s);
    fl.visible = false; flames.push(fl);
  }
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: CYAN })); lamp.position.set(0, 0.16, 0.085); g.add(lamp);
  g.userData = { flames };
  return g;
}

// Disco de luz do giro (defesa): anel + rastro, gira na frente do Ladino.
function makeDisc() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 6, 40), glowMat(CYAN2, 0.9)); g.add(ring);
  const blur = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), glowMat(CYAN, 0.16)); g.add(blur);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.02), glowMat(0xffffff, 0.95)); g.add(bar);
  const bar2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.02), glowMat(CYAN, 0.45)); g.add(bar2);
  g.userData = { bar, bar2 };
  g.visible = false;
  return g;
}

export function dress(p) {
  if (p.sabLook) return p.sabLook;
  const L = (p.sabLook = { t: 0, k: 0, model: p.model, extra: [] });
  if (p.weapon && p.weapon.parent) {
    const b = makeBlade();
    b.position.copy(p.weapon.position); b.quaternion.copy(p.weapon.quaternion); b.scale.copy(p.weapon.scale);
    p.weapon.parent.add(b); L.blade = b; L.extra.push(b);
    const gun = makeBlaster();
    // A pistola fica na mesma mão, apontando para a frente do Ladino (ajustada no lookTick).
    p.weapon.parent.add(gun); gun.visible = false; L.gun = gun; L.extra.push(gun);
  }
  if (p.weapon) p.weapon.visible = false;
  // As peças presas nos ossos são posicionadas com o esqueleto na pose de repouso (senão ficam tortas quando a
  // animação do momento mexe o peito); a animação volta no próximo quadro.
  p.model.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.pose(); });
  // A capa do Ladino some (a mochila fica nas costas, por cima do cabelo).
  L.hidden = [];
  p.model.traverse((o) => { if (o.isMesh && /_Cape$/.test(o.name) && o.visible) { o.visible = false; L.hidden.push(o); } });
  const chest = findBone(p.model, 'chest');
  if (chest) { const h = holder(p.model, chest, 0, -0.12, -0.52); const jp = makeJetpack(); jp.scale.setScalar(1.15); h.add(jp); L.jet = jp; L.jetH = h; L.extra.push(h); }
  const disc = makeDisc(); disc.position.set(0, 1.3, 0.95); p.group.add(disc); L.disc = disc;
  // Sombra no chão (voando, mostra a altura).
  L.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
  p.group.add(L.shadow);
  L.light = new THREE.PointLight(CYAN, 0, 7, 1.8); L.light.position.y = 1.8; p.group.add(L.light);
  L.aura = glowSprite(CYAN, 3.2, 0); L.aura.position.y = 1.3; p.group.add(L.aura);
  return L;
}

export function undress(p) {
  const L = p.sabLook;
  if (!L) return;
  for (const o of [...L.extra, L.disc, L.light, L.aura, L.shadow]) if (o && o.parent) o.parent.remove(o);
  for (const o of L.hidden || []) o.visible = true;
  if (p.weapon) p.weapon.visible = true;
  p.sabLook = null;
}

// k = 0..1 (lâmina acesa); mode: 'ground' | 'fly' | 'spin' | 'lift'.
export function lookTick(p, dt, k, mode = 'ground') {
  const L = p.sabLook;
  if (!L) return;
  L.t += dt; L.k = k;
  const t = L.t, fly = mode === 'fly';
  if (p.weapon && p.weapon.visible) p.weapon.visible = false; // arma refeita: some de novo
  if (L.blade) {
    L.blade.visible = !fly;
    const u = L.blade.userData, fl = 0.92 + 0.08 * Math.sin(t * 47) * Math.sin(t * 13);
    u.beam.scale.set(1, Math.max(0.001, k), 1);
    u.glow.material.opacity = 0.55 * fl * (p.state === 'attack' ? 1.25 : 1);
    u.glow2.material.opacity = 0.18 * fl * (p.state === 'attack' ? 1.6 : 1);
    for (const s of u.sprites) s.material.opacity = 0.45 * fl * k;
  }
  if (L.gun) {
    L.gun.visible = fly;
    if (fly && L.blade) { L.gun.position.copy(L.blade.position); L.gun.quaternion.copy(L.blade.quaternion); L.gun.scale.copy(L.blade.scale); L.gun.rotateX(-Math.PI / 2); }
    const m = L.gun.userData.muzzle; m.material.opacity = Math.max(0, m.material.opacity - dt * 6);
  }
  if (L.jet) for (const f of L.jet.userData.flames) { f.visible = fly; if (fly) f.scale.set(1, 0.8 + 0.35 * Math.random(), 1); }
  if (L.disc) {
    L.disc.visible = mode === 'spin';
    if (L.disc.visible) { L.disc.userData.bar.rotation.z += dt * 34; L.disc.userData.bar2.rotation.z = L.disc.userData.bar.rotation.z; }
  }
  if (L.shadow) { L.shadow.position.y = 0.04 - (p.position.y || 0); L.shadow.material.opacity = fly ? 0.45 : 0; }
  if (L.light) L.light.intensity = (0.6 + (mode === 'spin' ? 1.6 : 0) + (mode === 'lift' ? 1.2 : 0) + (fly ? 0.8 : 0)) * k;
  if (L.aura) L.aura.material.opacity = (mode === 'lift' ? 0.35 + 0.1 * Math.sin(t * 9) : 0) * k;
}
export function muzzleFlash(p) { const L = p.sabLook; if (L && L.gun) L.gun.userData.muzzle.material.opacity = 1; }

// Tiro laser: cápsula vermelha brilhante.
export function makeLaser() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  g.add(core);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 8).rotateX(Math.PI / 2), glowMat(LASER, 0.75));
  g.add(glow);
  const s = glowSprite(LASER, 0.9, 0.7); g.add(s);
  return g;
}

// Feixe da levitação: faixa de luz no chão + no ar ao longo da mira.
export function makeLiftBeam(w) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), glowMat(CYAN, 0.16));
  floor.position.y = 0.06; g.add(floor);
  const air = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.45, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), glowMat(CYAN2, 0.12));
  air.position.y = 1.4; g.add(air);
  g.userData = { floor, air };
  return g;
}
// Anel embaixo de quem está levitando.
export function makeLiftRing(r) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 28).rotateX(-Math.PI / 2), glowMat(CYAN, 0.6));
  m.position.y = 0.07;
  return m;
}
// Faísca azul (sprite que voa e some).
export function spark(vfx, x, y, z, n = 6, sp = 4, color = CYAN2) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z); m.scale.setScalar(0.25 + Math.random() * 0.2);
    const a = Math.random() * Math.PI * 2, v = sp * (0.4 + Math.random() * 0.6), vx = Math.sin(a) * v, vz = Math.cos(a) * v;
    let vy = 1 + Math.random() * 3;
    vfx.add(m, 0.35 + Math.random() * 0.3, (o, k, d) => { vy -= 9 * d; o.position.x += vx * d; o.position.z += vz * d; o.position.y = Math.max(0.05, o.position.y + vy * d); o.material.opacity = 1 - k; });
  }
}

// ---------- Tela: faixas, céu estrelado, título, medidor do combustível ----------
export class SabreUi {
  constructor() { this.cine = null; this.owner = null; this.v = -1; }
  build() {
    if (this.cine || typeof document === 'undefined') return;
    const st = document.createElement('style');
    st.textContent = `
#sabcine { position:fixed; inset:0; pointer-events:none; z-index:6; }
#sabcine .bars::before, #sabcine .bars::after { content:""; position:absolute; left:0; right:0; height:0; background:#000; transition:height .4s cubic-bezier(.2,.8,.2,1); }
#sabcine .bars::before { top:0; } #sabcine .bars::after { bottom:0; }
#sabcine.on .bars::before, #sabcine.on .bars::after { height:9vh; }
#sabcine .night { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(0,20,60,.05) 25%, rgba(0,8,30,.72) 90%); opacity:0; transition:opacity .6s; }
#sabcine.dark .night { opacity:1; }
#sabcine .stars { position:absolute; inset:0; opacity:0; transition:opacity .8s; background-image:
  radial-gradient(1.5px 1.5px at 12% 18%, #fff, transparent), radial-gradient(1px 1px at 27% 8%, #cfefff, transparent), radial-gradient(2px 2px at 41% 22%, #fff, transparent),
  radial-gradient(1px 1px at 58% 12%, #fff, transparent), radial-gradient(1.5px 1.5px at 73% 26%, #bfe8ff, transparent), radial-gradient(1px 1px at 88% 9%, #fff, transparent),
  radial-gradient(1.5px 1.5px at 8% 72%, #fff, transparent), radial-gradient(1px 1px at 93% 64%, #dff4ff, transparent), radial-gradient(2px 2px at 81% 84%, #fff, transparent),
  radial-gradient(1px 1px at 19% 90%, #fff, transparent), radial-gradient(1.5px 1.5px at 64% 92%, #cfefff, transparent), radial-gradient(1px 1px at 35% 78%, #fff, transparent); }
#sabcine.dark .stars { opacity:.9; animation:sabtwinkle 1.6s ease-in-out infinite alternate; }
@keyframes sabtwinkle { from { filter:brightness(.7); } to { filter:brightness(1.4); } }
#sabcine .title { position:absolute; left:0; right:0; top:15%; text-align:center; opacity:0; font-family:"Titulo", Georgia, serif; }
#sabcine .title .t1 { font-size:clamp(24px, 4.6vw, 62px); letter-spacing:.08em; text-transform:uppercase; background:linear-gradient(#ffffff, #c8f4ff 38%, #4ab8ff 68%, #0a2a5a); -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; filter:drop-shadow(0 0 16px rgba(90,200,255,.85)) drop-shadow(0 3px 0 #000); }
#sabcine .title .t2 { margin-top:2px; font:bold clamp(12px, 1.9vw, 20px) Georgia, serif; letter-spacing:.5em; color:#e0f6ff; text-shadow:0 1px 3px #000, 0 0 10px #3ab0ff; }
#sabcine .title.go { animation:sabtitle 2.4s cubic-bezier(.15,.85,.25,1) forwards; }
#sabcine .flash { position:absolute; inset:0; background:#bfefff; opacity:0; }
#sabcine .flash.go { animation:sabflash .55s ease-out; }
#sabfuel { position:fixed; left:50%; bottom:88px; transform:translateX(-50%); pointer-events:none; z-index:5; display:none; align-items:center; gap:8px; padding:4px 14px 4px 8px; border-radius:18px; background:rgba(0,10,24,.62); border:1px solid rgba(90,200,255,.35); font:bold 16px Georgia, serif; color:#dff4ff; text-shadow:0 0 8px #2a9cff, 0 1px 2px #000; letter-spacing:.04em; }
#sabfuel .bar { width:120px; height:10px; border-radius:6px; background:#0a1a2c; box-shadow:inset 0 0 4px #000; overflow:hidden; }
#sabfuel .bar i { display:block; height:100%; width:0; background:linear-gradient(90deg, #2a7cff, #6ad8ff, #e0faff); }
#sabfuel.low .bar i { background:linear-gradient(90deg, #ff4a4a, #ffa04a); }
#sabfuel.fly { border-color:#6ad8ff; box-shadow:0 0 14px #2a9cff; }
@keyframes sabtitle { 0% { opacity:0; transform:scale(2.2); } 12% { opacity:1; transform:scale(1); } 78% { opacity:1; transform:scale(1.04); } 100% { opacity:0; transform:scale(1.1); } }
@keyframes sabflash { 0% { opacity:.55; } 100% { opacity:0; } }`;
    document.head.appendChild(st);
    const cine = (this.cine = document.createElement('div')); cine.id = 'sabcine';
    cine.innerHTML = '<div class="night"></div><div class="stars"></div><div class="bars"></div><div class="flash"></div><div class="title"><div class="t1"></div><div class="t2"></div></div>';
    document.body.appendChild(cine);
    const m = (this.meter = document.createElement('div')); m.id = 'sabfuel';
    m.innerHTML = '<span class="ico">🚀</span><div class="bar"><i></i></div><span class="txt"></span>';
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
  // v = 0..1 (null = esconde); label = texto ao lado; fly = voando.
  meterSet(v, label, fly = false) {
    const key = v == null ? null : `${Math.round(v * 100)}|${label}|${fly}`;
    if (key === this.v) return;
    this.v = key; this.build(); if (!this.meter) return;
    if (v == null) { this.meter.style.display = 'none'; return; }
    this.meter.style.display = 'flex';
    this.meter.querySelector('i').style.width = `${Math.round(v * 100)}%`;
    this.meter.querySelector('.txt').textContent = label;
    this.meter.classList.toggle('fly', fly);
    this.meter.classList.toggle('low', v < 0.25);
  }
  clearAll() { if (!this.cine) return; for (const c of ['on', 'dark']) this.cine.classList.remove(c); }
}
