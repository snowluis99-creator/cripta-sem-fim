// Desenhos dos símbolos de condição (estilo desenho animado: contorno preto grosso).
// Cada símbolo vira uma textura de 128x128, feita uma vez e reaproveitada.
import * as THREE from 'three';

const S = 128;
const cache = new Map();
const OUT = '#141018';

function canvas() {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  return [c, g];
}
function ink(g, fill, w = 8) {
  g.lineWidth = w; g.strokeStyle = OUT; g.stroke();
  if (fill) { g.fillStyle = fill; g.fill(); }
}
function shine(g, x, y, r) {
  g.beginPath(); g.ellipse(x, y, r, r * 0.6, -0.6, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
}
function starPath(g, cx, cy, r1, r2, n = 5, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = rot + (i * Math.PI) / n;
    g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  g.closePath();
}
function drop(g, cx, cy, r, fill) {
  g.beginPath();
  g.moveTo(cx, cy - r * 1.75);
  g.bezierCurveTo(cx + r * 0.35, cy - r * 1.1, cx + r, cy - r * 0.55, cx + r, cy + r * 0.05);
  g.arc(cx, cy + r * 0.05, r, 0, Math.PI);
  g.bezierCurveTo(cx - r, cy - r * 0.55, cx - r * 0.35, cy - r * 1.1, cx, cy - r * 1.75);
  g.closePath();
  ink(g, fill);
  g.fill();
  shine(g, cx - r * 0.4, cy - r * 0.15, r * 0.22);
}
function badge(g, n) {
  if (!n) return;
  const t = n > 9 ? '9+' : String(n);
  g.beginPath(); g.arc(96, 96, 28, 0, Math.PI * 2); ink(g, '#2a1a22', 6); g.fill();
  g.fillStyle = '#ffffff'; g.font = `bold ${t.length > 1 ? 30 : 38}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(t, 98, 100);
}

// ---------- símbolos ----------
const DRAW = {
  stunStar(g) { starPath(g, 64, 66, 52, 24); ink(g, '#e7e83a', 9); g.fill(); shine(g, 50, 52, 8); },
  bird(g) {
    g.beginPath(); g.ellipse(60, 70, 30, 22, 0, 0, Math.PI * 2); ink(g, '#8fd3ff'); g.fill();
    g.beginPath(); g.arc(86, 50, 17, 0, Math.PI * 2); ink(g, '#8fd3ff'); g.fill();
    g.beginPath(); g.moveTo(100, 48); g.lineTo(122, 54); g.lineTo(101, 60); g.closePath(); ink(g, '#ffb02e', 6); g.fill();
    g.beginPath(); g.moveTo(44, 62); g.quadraticCurveTo(30, 28, 64, 40); g.quadraticCurveTo(62, 58, 44, 62); ink(g, '#5cb4ee', 6); g.fill();
    g.beginPath(); g.moveTo(32, 74); g.lineTo(8, 64); g.lineTo(14, 86); g.closePath(); ink(g, '#5cb4ee', 6); g.fill();
    g.beginPath(); g.arc(89, 46, 4, 0, Math.PI * 2); g.fillStyle = OUT; g.fill();
  },
  frozen(g) {
    g.lineWidth = 20; g.strokeStyle = OUT;
    const arms = (w, col) => {
      g.lineWidth = w; g.strokeStyle = col; g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a);
        g.moveTo(64, 64); g.lineTo(64 + c * 50, 64 + s * 50);
        const bx = 64 + c * 30, by = 64 + s * 30;
        for (const d of [-1, 1]) { const b = a + d * 0.75; g.moveTo(bx, by); g.lineTo(bx + Math.cos(b) * 17, by + Math.sin(b) * 17); }
      }
      g.stroke();
    };
    arms(20, OUT); arms(9, '#bff0ff');
    g.beginPath(); g.arc(64, 64, 11, 0, Math.PI * 2); ink(g, '#e8fbff', 6); g.fill();
  },
  burn(g) {
    g.beginPath();
    g.moveTo(64, 10); g.bezierCurveTo(78, 38, 108, 52, 104, 86); g.bezierCurveTo(100, 112, 80, 122, 64, 122);
    g.bezierCurveTo(44, 122, 24, 110, 24, 86); g.bezierCurveTo(24, 66, 40, 56, 44, 40); g.bezierCurveTo(52, 54, 56, 58, 60, 60);
    g.bezierCurveTo(60, 42, 58, 26, 64, 10); g.closePath(); ink(g, '#ff6a1a', 9); g.fill();
    g.beginPath(); g.moveTo(64, 58); g.bezierCurveTo(74, 76, 88, 84, 84, 100); g.bezierCurveTo(80, 114, 48, 114, 44, 100); g.bezierCurveTo(42, 88, 56, 80, 64, 58);
    g.fillStyle = '#ffd23a'; g.fill();
  },
  bleed(g) { drop(g, 60, 74, 36, '#d01b2a'); },
  poison(g) {
    g.beginPath(); g.arc(84, 34, 16, 0, Math.PI * 2); ink(g, '#8de04a', 6); g.fill();
    g.beginPath(); g.arc(60, 76, 42, 0, Math.PI * 2); ink(g, '#56c22a', 9); g.fill();
    g.fillStyle = OUT;
    for (const x of [44, 76]) { g.save(); g.translate(x, 70); g.lineWidth = 6; g.beginPath(); g.moveTo(-8, -8); g.lineTo(8, 8); g.moveTo(8, -8); g.lineTo(-8, 8); g.strokeStyle = OUT; g.stroke(); g.restore(); }
    g.beginPath(); g.moveTo(42, 98); g.quadraticCurveTo(50, 90, 58, 98); g.quadraticCurveTo(66, 106, 74, 98); g.lineWidth = 5; g.stroke();
    shine(g, 40, 50, 9);
  },
  slow(g) { // caracol
    g.beginPath(); g.moveTo(10, 104); g.lineTo(108, 104); g.quadraticCurveTo(122, 104, 120, 86); g.quadraticCurveTo(118, 70, 104, 64); g.lineTo(96, 88); g.lineTo(20, 92); g.closePath(); ink(g, '#c9e6a2', 7); g.fill();
    g.beginPath(); g.moveTo(108, 68); g.lineTo(100, 30); g.moveTo(116, 70); g.lineTo(122, 34); g.lineWidth = 6; g.strokeStyle = OUT; g.stroke();
    for (const [x, y] of [[100, 28], [122, 32]]) { g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fillStyle = OUT; g.fill(); }
    g.beginPath(); g.arc(56, 62, 38, 0, Math.PI * 2); ink(g, '#c7781f', 8); g.fill();
    g.beginPath(); let r = 30, a = 0; g.moveTo(56, 62);
    for (let i = 0; i < 60; i++) { a += 0.22; r = 2 + i * 0.5; g.lineTo(56 + Math.cos(a) * r, 62 + Math.sin(a) * r); }
    g.lineWidth = 6; g.strokeStyle = OUT; g.stroke();
  },
  mark(g) {
    for (const [r, c] of [[54, '#e8262f'], [38, '#fff4e8'], [22, '#e8262f']]) { g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); ink(g, c, 7); g.fill(); }
    g.beginPath(); g.arc(64, 64, 7, 0, Math.PI * 2); g.fillStyle = OUT; g.fill();
    g.lineWidth = 7; g.strokeStyle = OUT; g.beginPath();
    for (const [x, y] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { g.moveTo(64 + x * 46, 64 + y * 46); g.lineTo(64 + x * 62, 64 + y * 62); }
    g.stroke();
  },
  blind(g) {
    g.font = 'bold 118px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = OUT; g.strokeText('?', 64, 70); g.fillStyle = '#c9a8ff'; g.fillText('?', 64, 70);
  },
  wet(g) { drop(g, 64, 76, 34, '#3ea2ff'); },
  fear(g) { // caveira roxa
    g.beginPath(); g.arc(64, 54, 42, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(90, 96); g.lineTo(84, 112); g.lineTo(44, 112); g.lineTo(38, 96); g.closePath(); ink(g, '#b07cff', 9); g.fill();
    g.fillStyle = OUT;
    for (const x of [46, 82]) { g.beginPath(); g.ellipse(x, 62, 12, 15, 0, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.moveTo(64, 76); g.lineTo(58, 88); g.lineTo(70, 88); g.closePath(); g.fill();
    g.lineWidth = 5; g.strokeStyle = OUT; g.beginPath(); for (const x of [52, 64, 76]) { g.moveTo(x, 98); g.lineTo(x, 112); } g.stroke();
  },
  root(g) { // cadeado
    g.beginPath(); g.arc(64, 54, 26, Math.PI, 0); g.lineWidth = 22; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 10; g.strokeStyle = '#b8c0cc'; g.stroke();
    g.beginPath(); g.roundRect(26, 54, 76, 62, 12); ink(g, '#e8b43a', 9); g.fill();
    g.beginPath(); g.arc(64, 78, 9, 0, Math.PI * 2); g.fillStyle = OUT; g.fill(); g.fillRect(60, 80, 8, 20);
  },
  para(g) {
    g.beginPath(); g.moveTo(76, 6); g.lineTo(26, 72); g.lineTo(58, 72); g.lineTo(44, 122); g.lineTo(104, 50); g.lineTo(70, 50); g.lineTo(88, 6); g.closePath(); ink(g, '#ffe23a', 9); g.fill();
  },
  disarm(g) { // espada quebrada
    g.save(); g.translate(64, 64); g.rotate(-0.78);
    g.beginPath(); g.rect(-8, -56, 16, 40); ink(g, '#dfe6ee', 7); g.fill();
    g.beginPath(); g.moveTo(-8, -6); g.lineTo(8, -10); g.lineTo(8, 18); g.lineTo(-8, 18); g.closePath(); ink(g, '#dfe6ee', 7); g.fill();
    g.beginPath(); g.rect(-24, 18, 48, 10); ink(g, '#c7781f', 7); g.fill();
    g.beginPath(); g.rect(-6, 28, 12, 26); ink(g, '#7a4a22', 7); g.fill();
    g.restore();
  },
  exposed(g) { // escudo rachado
    g.beginPath(); g.moveTo(64, 10); g.lineTo(108, 24); g.quadraticCurveTo(108, 92, 64, 120); g.quadraticCurveTo(20, 92, 20, 24); g.closePath(); ink(g, '#9aa6b8', 9); g.fill();
    g.beginPath(); g.moveTo(60, 12); g.lineTo(72, 44); g.lineTo(54, 62); g.lineTo(70, 86); g.lineTo(60, 118); g.lineWidth = 8; g.strokeStyle = OUT; g.stroke();
  },
  silence(g) {
    g.beginPath(); g.roundRect(12, 14, 104, 76, 26); ink(g, '#fff4e0', 8); g.fill();
    g.beginPath(); g.moveTo(36, 88); g.lineTo(28, 116); g.lineTo(58, 90); ink(g, '#fff4e0', 8); g.fill();
    g.lineWidth = 12; g.strokeStyle = '#e8262f'; g.beginPath(); g.moveTo(44, 32); g.lineTo(84, 72); g.moveTo(84, 32); g.lineTo(44, 72); g.stroke();
  },
  grab(g) { // mão
    g.beginPath(); g.roundRect(30, 58, 66, 58, 22); ink(g, '#f0c08a', 8); g.fill();
    for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(30 + i * 17, 16 + Math.abs(i - 1.5) * 6, 15, 52, 7); ink(g, '#f0c08a', 6); g.fill(); }
    g.beginPath(); g.roundRect(88, 62, 30, 15, 7); ink(g, '#f0c08a', 6); g.fill();
  },
  shackle(g) {
    g.lineWidth = 24; g.strokeStyle = OUT;
    for (const [x, y] of [[42, 64], [86, 64]]) { g.beginPath(); g.arc(x, y, 28, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 11; g.strokeStyle = '#b8c0cc';
    for (const [x, y] of [[42, 64], [86, 64]]) { g.beginPath(); g.arc(x, y, 28, 0, Math.PI * 2); g.stroke(); }
  },
  shaken(g) {
    g.lineWidth = 18; g.strokeStyle = OUT;
    const w = () => { for (const y of [36, 64, 92]) { g.beginPath(); g.moveTo(12, y); for (let x = 12; x <= 116; x += 13) g.lineTo(x, y + ((x / 13) % 2 ? -10 : 10)); g.stroke(); } };
    w(); g.lineWidth = 8; g.strokeStyle = '#ff9a3a'; w();
  },
  buried(g) {
    g.beginPath(); g.moveTo(8, 112); g.quadraticCurveTo(64, 20, 120, 112); g.closePath(); ink(g, '#8a5a2e', 9); g.fill();
    for (const [x, y] of [[50, 86], [76, 92], [64, 70]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fillStyle = '#5e3a1a'; g.fill(); }
  },
  pinned(g) { // prego
    g.save(); g.translate(64, 64); g.rotate(0.6);
    g.beginPath(); g.rect(-34, -56, 68, 16); ink(g, '#b8c0cc', 8); g.fill();
    g.beginPath(); g.moveTo(-9, -40); g.lineTo(9, -40); g.lineTo(9, 34); g.lineTo(0, 58); g.lineTo(-9, 34); g.closePath(); ink(g, '#b8c0cc', 8); g.fill();
    g.restore();
  },
  skewer(g) { // ponta de lança
    g.save(); g.translate(64, 64); g.rotate(0.78);
    g.beginPath(); g.rect(-7, 0, 14, 62); ink(g, '#8a5a2e', 7); g.fill();
    g.beginPath(); g.moveTo(0, -60); g.lineTo(22, -8); g.lineTo(0, 4); g.lineTo(-22, -8); g.closePath(); ink(g, '#dfe6ee', 8); g.fill();
    g.restore();
  },
  love(g) {
    g.beginPath(); g.moveTo(64, 116); g.bezierCurveTo(10, 78, 6, 30, 38, 22); g.bezierCurveTo(54, 18, 62, 30, 64, 40);
    g.bezierCurveTo(66, 30, 74, 18, 90, 22); g.bezierCurveTo(122, 30, 118, 78, 64, 116); g.closePath(); ink(g, '#ff5fa8', 9); g.fill();
    shine(g, 40, 44, 10);
  },
  shrink(g) {
    g.lineWidth = 9; g.strokeStyle = OUT;
    for (let i = 0; i < 4; i++) {
      g.save(); g.translate(64, 64); g.rotate(Math.PI / 4 + (i * Math.PI) / 2);
      g.beginPath(); g.moveTo(0, -18); g.lineTo(16, -38); g.lineTo(6, -38); g.lineTo(6, -58); g.lineTo(-6, -58); g.lineTo(-6, -38); g.lineTo(-16, -38); g.closePath(); ink(g, '#ffd23a', 7); g.fill();
      g.restore();
    }
  },
  anchor(g) {
    g.lineWidth = 22; g.strokeStyle = OUT;
    const a = () => { g.beginPath(); g.arc(64, 22, 12, 0, Math.PI * 2); g.moveTo(64, 34); g.lineTo(64, 112); g.moveTo(40, 48); g.lineTo(88, 48); g.moveTo(18, 74); g.quadraticCurveTo(24, 112, 64, 112); g.quadraticCurveTo(104, 112, 110, 74); g.stroke(); };
    a(); g.lineWidth = 10; g.strokeStyle = '#8a98ac'; a();
  },
  chill(g) { DRAW.frozen(g); },
};

// Textura de um símbolo (n = número no canto, ex. acúmulos de sangramento).
export function iconTex(key, n = 0) {
  const id = n ? `${key}:${Math.min(n, 10)}` : key;
  let t = cache.get(id);
  if (t) return t;
  const [c, g] = canvas();
  (DRAW[key] || DRAW.mark)(g);
  badge(g, n);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(id, t);
  return t;
}

// Texturas das partículas do corpo.
export function partTex(kind) {
  const id = `p:${kind}`;
  let t = cache.get(id);
  if (t) return t;
  const [c, g] = canvas();
  if (kind === 'flame') {
    const gr = g.createRadialGradient(64, 78, 4, 64, 70, 58);
    gr.addColorStop(0, 'rgba(255,240,150,1)'); gr.addColorStop(0.35, 'rgba(255,150,30,0.95)'); gr.addColorStop(0.75, 'rgba(230,60,10,0.6)'); gr.addColorStop(1, 'rgba(200,30,0,0)');
    g.beginPath(); g.moveTo(64, 4); g.bezierCurveTo(84, 40, 116, 70, 100, 104); g.quadraticCurveTo(64, 132, 28, 104); g.bezierCurveTo(12, 70, 44, 40, 64, 4); g.fillStyle = gr; g.fill();
  } else if (kind === 'smoke' || kind === 'cloud') {
    const col = kind === 'smoke' ? '90,84,80' : '30,22,40';
    for (const [x, y, r] of [[44, 70, 30], [80, 64, 34], [62, 46, 30], [64, 80, 28]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},0.9)`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'blood') { drop(g, 64, 76, 30, '#c0141f'); }
  else if (kind === 'water') { drop(g, 64, 76, 30, '#5ab4ff'); }
  else if (kind === 'sweat') { drop(g, 64, 76, 30, '#bfe6ff'); }
  else if (kind === 'splat') {
    g.fillStyle = 'rgba(150,10,20,0.85)';
    for (const [x, y, r] of [[64, 64, 30], [30, 52, 10], [98, 74, 12], [76, 28, 8], [46, 98, 9]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  } else if (kind === 'bubble') {
    g.beginPath(); g.arc(64, 64, 44, 0, Math.PI * 2); g.lineWidth = 10; g.strokeStyle = '#2f7a14'; g.stroke(); g.fillStyle = 'rgba(120,230,70,0.85)'; g.fill(); shine(g, 48, 48, 12);
  } else if (kind === 'spark') {
    g.beginPath(); g.moveTo(70, 4); g.lineTo(40, 62); g.lineTo(62, 62); g.lineTo(52, 124); g.lineTo(92, 52); g.lineTo(70, 52); g.lineTo(84, 4); g.closePath();
    g.fillStyle = '#fff6a0'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#ffcc1a'; g.stroke();
  } else if (kind === 'heart') { DRAW.love(g); }
  else if (kind === 'swirl' || kind === 'chain') { // anéis no chão (vistos de cima)
    if (kind === 'swirl') {
      g.beginPath(); let a = 0; g.moveTo(64, 64);
      for (let i = 0; i < 120; i++) { a += 0.16; const r = 4 + i * 0.48; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      g.lineWidth = 7; g.strokeStyle = 'rgba(90,170,255,0.9)'; g.stroke();
    } else {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2, x = 64 + Math.cos(a) * 50, y = 64 + Math.sin(a) * 50;
        g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
        g.beginPath(); g.ellipse(0, 0, i % 2 ? 5 : 12, i % 2 ? 12 : 6, 0, 0, Math.PI * 2);
        g.lineWidth = 9; g.strokeStyle = OUT; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#c8d0dc'; g.stroke();
        g.restore();
      }
    }
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(id, t);
  return t;
}
