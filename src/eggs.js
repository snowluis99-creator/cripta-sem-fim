// Ovo do Ninho Escondido (06/12, pedido do dono: "gostei muito do visual do ovo, faça um ovo diferente para cada pet").
// O pet que vai nascer é sorteado quando o ninho aparece (pets.roll), e o ovo já tem a cara dele: cores, desenho da
// casca (escamas, listras, pintas, placas de ferro, pedra, gelo...), cor das veias que brilham, formato e enfeites
// (chifres, espinhos, cristais, pedras, penas-espinho). Sem pet definido (testes antigos) fica o ovo roxo original.
import * as THREE from 'three';
import { getGlowTexture } from './dungeon/builder.js';

// bg: degradê de cima para baixo · pat: desenho da casca · pc: cor do desenho · vein: cor do brilho ·
// vs: tipo das veias · ext: enfeites · w/h: formato · r/m: aspereza/metal
export const EGG_LOOK = {
  _: { bg: ['#2b2340', '#1c2a3a', '#141820'], pat: 'spots', pc: 'rgba(214,170,80,0.85)', vein: 0x8a6cff, base: '#7a5cff' },
  lobo: { bg: ['#4a4a5a', '#2e2e3c', '#18181f'], pat: 'stripes', pc: 'rgba(8,8,14,0.6)', vein: 0x8a5cff, base: '#6a4cc0' },
  corvo: { bg: ['#5a6270', '#3a404c', '#1e2228'], pat: 'plates', pc: '#b8c0cc', vein: 0xffa030, base: '#c07020', m: 0.65, r: 0.35 },
  golem: { bg: ['#8a857a', '#625e56', '#3a3834'], pat: 'rocks', pc: 'rgba(20,18,16,0.75)', vein: 0x5ad8ff, base: '#3a90c0', vs: 'runes', ext: 'rocks', r: 0.95, w: 1.06 },
  grifo: { bg: ['#9ab4d8', '#4a6a9a', '#1a2a48'], pat: 'scales', pc: 'rgba(10,20,40,0.7)', vein: 0x8fd8ff, base: '#4aa0e0', vn: 4, m: 0.25 }, // 06/12: Cragle (azul)
  javali: { bg: ['#5a3426', '#3a2018', '#1a0c08'], pat: 'cracks', pc: 'rgba(10,4,2,0.7)', vein: 0xff3a14, base: '#c02008', ext: 'horns' },
  pangolim: { bg: ['#d8aa50', '#a87838', '#5a3a18'], pat: 'scales', pc: 'rgba(60,36,12,0.85)', vein: 0xb9a2ff, base: '#8a70e0', m: 0.6, r: 0.35 },
  escorpiao: { bg: ['#2a5a6e', '#1e3a52', '#0a141c'], pat: 'bands', pc: 'rgba(4,10,16,0.75)', vein: 0x7dff4a, base: '#4ac020', ext: 'spikes' },
  gorila: { bg: ['#77716a', '#4e4a46', '#262422'], pat: 'rocks', pc: 'rgba(16,14,12,0.7)', vein: 0xffc84a, base: '#d0a030', vs: 'runes', r: 0.9, w: 1.1, h: 0.94 },
  coruja: { bg: ['#8a6a54', '#5a3e30', '#241612'], pat: 'stars', pc: 'rgba(230,210,255,0.9)', vein: 0xd080ff, base: '#a050e0' }, // 06/12: Corujurso (penas marrons + estrelas arcanas)
  raposa: { bg: ['#2e5278', '#1e3a66', '#0a1428'], pat: 'speckle', pc: 'rgba(200,230,255,0.35)', vein: 0x7fd8ff, base: '#60c0ff', vs: 'zig' },
  gato: { bg: ['#3a1418', '#1e0a10', '#080204'], pat: 'cracks', pc: 'rgba(200,30,40,0.6)', vein: 0x9a4dff, base: '#7a30e0', m: 0.3, r: 0.22, ext: 'horns' }, // 06/12: Cão Infernal
  lince: { bg: ['#f4faff', '#c8e4f4', '#7aa8c8'], pat: 'frost', pc: 'rgba(255,255,255,0.9)', vein: 0x8fe3ff, base: '#60c8ff', ext: 'crystals', r: 0.15, vn: 5 },
  dragonete: { bg: ['#b03418', '#701a0e', '#300804'], pat: 'scales', pc: 'rgba(30,6,2,0.8)', vein: 0xff6a1a, base: '#ff8a20', ext: 'horns', h: 1.05 },
  pantera: { bg: ['#2a2a36', '#121218', '#040406'], pat: 'rosettes', pc: 'rgba(0,0,0,0.75)', vein: 0xd8e4ff, base: '#b0c0e0', m: 0.35, r: 0.22, vn: 5 },
  falcao: { bg: ['#e2d6bc', '#bca684', '#7a6040'], pat: 'speckle', pc: 'rgba(90,50,20,0.8)', vein: 0x6fe3ff, base: '#40b0d0', vn: 5, sp: 2.4 },
  carcaju: { bg: ['#5a4030', '#3a2418', '#160c06'], pat: 'stripes', pc: 'rgba(8,4,2,0.5)', vein: 0xff3a4a, base: '#c01a2a', vs: 'claws' },
  louva: { bg: ['#d8c8a0', '#a08a60', '#5a4a30'], pat: 'speckle', pc: 'rgba(60,40,20,0.75)', vein: 0xffe27a, base: '#e0c040', w: 0.9, h: 1.12, vn: 4, sp: 2.0 }, // 06/12: Raptor
  ourico: { bg: ['#e8dcc4', '#b8a484', '#6a5a40'], pat: 'scales', pc: 'rgba(90,60,30,0.55)', vein: 0x9aff4a, base: '#4ac020', vn: 5, w: 0.86, h: 1.12 }, // 06/12: Naja (ovo de couro)
};
const lookOf = (id) => EGG_LOOK[id] || EGG_LOOK._;

const texCache = {};
function eggTextures(id) {
  const key = EGG_LOOK[id] ? id : '_';
  if (texCache[key]) return texCache[key];
  const L = lookOf(key), S = 256;
  const base = document.createElement('canvas'), glowC = document.createElement('canvas');
  base.width = base.height = glowC.width = glowC.height = S;
  const b = base.getContext('2d'), e = glowC.getContext('2d');
  let seed = 1 + key.length * 977 + key.charCodeAt(0) * 31; const R = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const grd = b.createLinearGradient(0, 0, 0, S);
  grd.addColorStop(0, L.bg[0]); grd.addColorStop(0.5, L.bg[1]); grd.addColorStop(1, L.bg[2]);
  b.fillStyle = grd; b.fillRect(0, 0, S, S);
  e.fillStyle = '#000'; e.fillRect(0, 0, S, S);
  const wrapDraw = (fn) => { for (const dx of [-S, 0, S]) fn(dx); }; // a casca dá a volta: desenha também nas bordas
  // ---- desenho da casca ----
  b.fillStyle = b.strokeStyle = L.pc;
  switch (L.pat) {
    case 'spots': for (let i = 0; i < 70; i++) { const x = R() * S, y = R() * S, r = 2 + R() * 7, a = R() * 3; wrapDraw((dx) => { b.beginPath(); b.ellipse(x + dx, y, r * 1.4, r, a, 0, 7); b.fill(); }); } break;
    case 'speckle': for (let i = 0; i < 700; i++) { const x = R() * S, y = R() * S, r = 0.6 + R() * 2.2 * (L.sp || 1); b.beginPath(); b.arc(x, y, r, 0, 7); b.fill(); } break;
    case 'rosettes': for (let i = 0; i < 45; i++) { const x = R() * S, y = R() * S, r = 5 + R() * 6; b.lineWidth = 2.5; wrapDraw((dx) => { for (let k = 0; k < 5; k++) { const a = k * 1.25 + R() * 0.4; b.beginPath(); b.arc(x + dx + Math.cos(a) * r, y + Math.sin(a) * r, 1.6 + R() * 1.6, 0, 7); b.fill(); } }); } break;
    case 'stripes': b.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = R() * S, y = R() * S, len = 18 + R() * 40, w = 2 + R() * 5; b.lineWidth = w; wrapDraw((dx) => { b.beginPath(); b.moveTo(x + dx, y); b.quadraticCurveTo(x + dx + (R() - 0.5) * 20, y + len / 2, x + dx + (R() - 0.5) * 12, y + len); b.stroke(); }); } break;
    case 'scales': { const sw = 18, sh = 12; b.lineWidth = 2;
      for (let row = -1; row * sh < S + sh; row++) for (let col = -1; col * sw < S + sw; col++) {
        const x = col * sw + (row % 2 ? sw / 2 : 0), y = row * sh;
        b.fillStyle = `rgba(255,255,255,${0.04 + R() * 0.06})`; b.beginPath(); b.arc(x, y, sw / 2, 0, Math.PI); b.fill();
        b.strokeStyle = L.pc; b.beginPath(); b.arc(x, y, sw / 2, 0, Math.PI); b.stroke();
      } break; }
    case 'plates': { b.lineWidth = 2.5; const pw = 32, ph = 26;
      for (let row = 0; row * ph < S; row++) for (let col = 0; col * pw < S; col++) {
        const x = col * pw + (row % 2 ? pw / 2 : 0), y = row * ph;
        b.strokeStyle = 'rgba(0,0,0,0.6)'; b.strokeRect(x, y, pw, ph);
        b.fillStyle = `rgba(255,255,255,${R() * 0.07})`; b.fillRect(x + 2, y + 2, pw - 4, ph - 4);
        b.fillStyle = L.pc; for (const [ox, oy] of [[4, 4], [pw - 4, 4], [4, ph - 4], [pw - 4, ph - 4]]) { b.beginPath(); b.arc(x + ox, y + oy, 1.8, 0, 7); b.fill(); }
      } break; }
    case 'bands': for (let y = 10; y < S; y += 26) { b.fillStyle = L.pc; b.fillRect(0, y, S, 4); b.fillStyle = 'rgba(255,255,255,0.08)'; b.fillRect(0, y + 5, S, 6); } break;
    case 'cracks': case 'rocks': { b.lineWidth = L.pat === 'rocks' ? 3 : 2; b.lineCap = 'round';
      for (let i = 0; i < (L.pat === 'rocks' ? 55 : 30); i++) { let x = R() * S, y = R() * S, a = R() * 6.28; const n = 3 + Math.floor(R() * 4); b.beginPath(); b.moveTo(x, y); for (let k = 0; k < n; k++) { a += (R() - 0.5) * 1.6; x += Math.cos(a) * 12; y += Math.sin(a) * 12; b.lineTo(x, y); } b.stroke(); }
      if (L.pat === 'rocks') for (let i = 0; i < 90; i++) { b.fillStyle = `rgba(${R() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + R() * 0.08})`; b.fillRect(R() * S, R() * S, 4 + R() * 12, 4 + R() * 12); }
      break; }
    case 'stars': for (let i = 0; i < 160; i++) { const x = R() * S, y = R() * S; b.globalAlpha = 0.3 + R() * 0.7; b.beginPath(); b.arc(x, y, 0.6 + R() * 1.2, 0, 7); b.fill(); }
      b.globalAlpha = 1; for (let i = 0; i < 9; i++) { const x = R() * S, y = R() * S, r = 4 + R() * 4; for (const ctx of [b, e]) { ctx.strokeStyle = ctx === b ? L.pc : '#fff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke(); } } break;
    case 'frost': b.lineCap = 'round'; for (let i = 0; i < 14; i++) { const x = R() * S, y = R() * S, r = 8 + R() * 14; b.lineWidth = 1.5; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); b.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); b.lineTo(x + Math.cos(a + 0.5) * r * 0.8, y + Math.sin(a + 0.5) * r * 0.8); b.stroke(); } } break;
    case 'leaf': b.lineWidth = 2; for (let c = 0; c < 4; c++) { const x0 = (c + 0.5) * S / 4; b.beginPath(); b.moveTo(x0, 0); b.lineTo(x0, S); b.stroke(); for (let y = 8; y < S; y += 16) for (const sx of [-1, 1]) { b.beginPath(); b.moveTo(x0, y); b.quadraticCurveTo(x0 + sx * 12, y + 4, x0 + sx * 26, y + 16); b.stroke(); } } break;
  }
  // ---- veias que brilham ----
  const vein = (x, y, a, len, w, zig) => {
    for (const ctx of [b, e]) { ctx.strokeStyle = ctx === b ? L.base : '#ffffff'; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = zig ? 'miter' : 'round'; ctx.beginPath(); ctx.moveTo(x, y); }
    let px = x, py = y;
    for (let i = 0; i < len; i++) {
      a += zig ? (i % 2 ? 1.1 : -1.1) + (R() - 0.5) * 0.5 : (R() - 0.5) * 0.9;
      px += Math.cos(a) * (zig ? 11 : 9); py += Math.sin(a) * (zig ? 11 : 9);
      for (const ctx of [b, e]) ctx.lineTo(((px % S) + S) % S, py);
      if (R() < 0.12 && w > 1.2) vein(px, py, a + (R() < 0.5 ? 1 : -1), len / 2, w * 0.6, zig);
    }
    for (const ctx of [b, e]) ctx.stroke();
  };
  const vn = L.vn ?? 7;
  if (L.vs === 'runes') { // runas: linhas retas e símbolos
    for (const ctx of [b, e]) { ctx.strokeStyle = ctx === b ? L.base : '#fff'; ctx.lineWidth = 2.4; ctx.lineCap = 'square'; }
    for (let i = 0; i < 16; i++) {
      const x = R() * S, y = S * (0.15 + R() * 0.7), s = 7 + R() * 6, k = Math.floor(R() * 4);
      for (const ctx of [b, e]) { ctx.beginPath();
        if (k === 0) { ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.moveTo(x, y - s * 0.3); ctx.lineTo(x + s * 0.7, y - s); }
        else if (k === 1) { ctx.moveTo(x - s * 0.6, y + s); ctx.lineTo(x, y - s); ctx.lineTo(x + s * 0.6, y + s); ctx.moveTo(x - s * 0.3, y + s * 0.1); ctx.lineTo(x + s * 0.3, y + s * 0.1); }
        else if (k === 2) { ctx.rect(x - s * 0.5, y - s * 0.5, s, s); ctx.moveTo(x - s * 0.5, y - s * 0.5); ctx.lineTo(x + s * 0.5, y + s * 0.5); }
        else { ctx.moveTo(x - s * 0.6, y - s); ctx.lineTo(x + s * 0.6, y); ctx.lineTo(x - s * 0.6, y + s); }
        ctx.stroke(); }
    }
    for (let i = 0; i < 3; i++) { const y = S * (0.3 + i * 0.2); for (const ctx of [b, e]) { ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y + (R() - 0.5) * 20); ctx.stroke(); } }
  } else if (L.vs === 'claws') { // três arranhões que brilham
    for (const [cx, cy] of [[S * 0.25, S * 0.45], [S * 0.72, S * 0.55]]) for (let k = 0; k < 3; k++) for (const ctx of [b, e]) {
      ctx.strokeStyle = ctx === b ? L.base : '#fff'; ctx.lineWidth = 4 - k * 0.6; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(cx - 26 + k * 14, cy - 44); ctx.quadraticCurveTo(cx - 10 + k * 14, cy, cx + 6 + k * 14, cy + 44); ctx.stroke();
    }
    for (let i = 0; i < 3; i++) vein(R() * S, S * (0.3 + R() * 0.5), -Math.PI / 2 + (R() - 0.5), 8, 1.4);
  } else for (let i = 0; i < vn; i++) vein(R() * S, S * (0.3 + R() * 0.5), -Math.PI / 2 + (R() - 0.5), L.vs === 'zig' ? 12 : 14, L.vs === 'zig' ? 2.8 : 2.4, L.vs === 'zig');
  const t1 = new THREE.CanvasTexture(base), t2 = new THREE.CanvasTexture(glowC);
  t1.colorSpace = THREE.SRGBColorSpace; t1.wrapS = t2.wrapS = THREE.RepeatWrapping; t1.anisotropy = 4;
  return (texCache[key] = { map: t1, glow: t2 });
}

// Forma do ovo (perfil girado): base larga, ponta mais fina. Altura ~1,25 (w/h mudam o formato).
function profile(a, L) { // a de -π/2 (base) a π/2 (ponta) → [raio, altura]
  const y = Math.sin(a), k = y < 0 ? 1 : 1 - y * 0.18;
  return [Math.max(0.001, Math.cos(a) * 0.46 * k * (L.w || 1)), 0.6 * (L.h || 1) + y * (y < 0 ? 0.52 : 0.68) * (L.h || 1)];
}
function eggGeometry(L) {
  const pts = [];
  for (let i = 0; i <= 24; i++) { const [r, y] = profile(-Math.PI / 2 + (i / 24) * Math.PI, L); pts.push(new THREE.Vector2(r, y)); }
  return new THREE.LatheGeometry(pts, 40);
}
// Ponto da casca (a = altura no perfil, th = ângulo em volta) e a direção para fora.
function shell(L, a, th) {
  const [r, y] = profile(a, L), n = new THREE.Vector3(Math.cos(a) * Math.sin(th), Math.sin(a) * 0.9, Math.cos(a) * Math.cos(th)).normalize();
  return [new THREE.Vector3(Math.sin(th) * r, y, Math.cos(th) * r), n];
}
const UP = new THREE.Vector3(0, 1, 0);
function addExtras(egg, L, mat) {
  let seed = 5; const R = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const put = (mesh, a, th, out = 0) => { const [p, n] = shell(L, a, th); mesh.position.copy(p).addScaledVector(n, out); mesh.quaternion.setFromUnitVectors(UP, n); mesh.castShadow = true; egg.add(mesh); return mesh; };
  const vein = new THREE.Color(L.vein);
  switch (L.ext) {
    case 'horns': { // dois chifres curvos saindo dos lados de cima
      const hm = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.45, emissive: vein, emissiveIntensity: 0.15 });
      for (const sx of [1, -1]) {
        const pts = [[0, 0, 0], [sx * 0.08, 0.1, 0], [sx * 0.2, 0.2, 0.02], [sx * 0.26, 0.34, 0.06]].map((v) => new THREE.Vector3(...v));
        const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.055, 7, false);
        const pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(), curve = new THREE.CatmullRomCurve3(pts);
        for (let i = 0; i <= 10; i++) { curve.getPointAt(i / 10, c); const k = 1 - (i / 10) * 0.9; for (let j = 0; j <= 7; j++) { const idx = i * 8 + j; v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c); pos.setXYZ(idx, v.x, v.y, v.z); } }
        g.computeVertexNormals();
        const h = new THREE.Mesh(g, hm); const [p] = shell(L, 0.75, sx * Math.PI / 2 * 0.8); h.position.copy(p); h.position.y -= 0.02; h.castShadow = true; egg.add(h);
      }
      break; }
    case 'spikes': { const sm = new THREE.MeshStandardMaterial({ color: 0x9ad8ff, roughness: 0.3, metalness: 0.4 });
      for (let k = 0; k < 8; k++) put(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 6), sm), 0.15, (k / 8) * Math.PI * 2, 0.06);
      for (let k = 0; k < 5; k++) put(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), sm), 0.55 + k * 0.18, 0, 0.05);
      break; }
    case 'crystals': { const cm = new THREE.MeshStandardMaterial({ color: 0xd8f4ff, roughness: 0.1, metalness: 0.1, emissive: vein, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
      for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), cm); c.scale.set(1, 2.6 + R() * 1.6, 1); c.geometry.translate(0, 0, 0); put(c, -0.2 + R() * 1.3, R() * 6.28, 0.07); }
      break; }
    case 'rocks': { const rm = new THREE.MeshStandardMaterial({ color: 0x6a665e, roughness: 0.95, flatShading: true });
      for (let k = 0; k < 10; k++) { const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07 + R() * 0.06, 0), rm); put(s, -0.4 + R() * 1.4, R() * 6.28, 0.01); }
      break; }
    case 'quills': { const qm = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.5 }), tm = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.5 });
      for (let k = 0; k < 34; k++) { const g = new THREE.Group(), L2 = 0.16 + R() * 0.12; const q = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.016, L2, 5), qm); q.position.y = L2 / 2; const t = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.05, 5), tm); t.position.y = L2 + 0.02; g.add(q, t); put(g, 0.05 + R() * 1.3, R() * 6.28, -0.02); }
      break; }
  }
}

export function nestWithEgg(petId) {
  const L = lookOf(petId);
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
  const T = eggTextures(petId);
  const mat = new THREE.MeshStandardMaterial({ map: T.map, emissiveMap: T.glow, emissive: L.vein, emissiveIntensity: 1.2, roughness: L.r ?? 0.35, metalness: L.m ?? 0.2 });
  const egg = new THREE.Mesh(eggGeometry(L), mat);
  egg.position.y = 0.26;
  egg.castShadow = true;
  addExtras(egg, L, mat);
  g.add(egg);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: L.vein, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
  halo.scale.setScalar(3.2); halo.userData.noLight = true;
  halo.position.y = 0.95;
  g.add(halo);
  const light = new THREE.PointLight(L.vein, 6, 7, 1.6);
  light.position.y = 1.4;
  g.add(light);
  g.userData = { egg, halo, light, petId };
  return g;
}

// Ovo chocando: tremendo cada vez mais, brilho subindo; k = 0..1.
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

// Cascas voando quando o ovo quebra (com a casca do mesmo pet).
export function eggShards(vfx, pos, petId) {
  const T = eggTextures(petId), L = lookOf(petId);
  const mat = new THREE.MeshStandardMaterial({ map: T.map, emissiveMap: T.glow, emissive: L.vein, emissiveIntensity: 2, roughness: 0.4, side: THREE.DoubleSide });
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
// Cor do brilho do ovo de um pet (explosão quando choca).
export const eggColor = (petId) => lookOf(petId).vein;
