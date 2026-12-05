// Feno no chão (Sala Perdida dos Clandestinos e Ninho Escondido, 05/12). Feito em código: textura de palha
// (canvas) embaixo + milhares de talos 3D (um InstancedMesh = 1 desenho) por cima, e fardos de feno amarrados.
// room.hay = { patches: [[x, z, raio], ...] } (montinhos espalhados) ou { full: true, bales: [[x, z, rotGraus]] } (chão todo).
import * as THREE from 'three';

const STRAW = ['#f2dc7c', '#e6cf6a', '#d8bc58', '#f8e8a0', '#c8a848', '#ead070', '#b89838'];
const texCache = {};

// Textura de palha. alpha = true: mancha redonda com borda esfarrapada (para os montinhos).
function strawTexture(alpha) {
  const key = alpha ? 'a' : 'f';
  if (texCache[key]) return texCache[key];
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (!alpha) { g.fillStyle = '#9a7a34'; g.fillRect(0, 0, S, S); }
  const inside = (x, y) => {
    if (!alpha) return 1;
    const dx = x / S - 0.5, dy = y / S - 0.5, a = Math.atan2(dy, dx);
    const r = 0.42 + 0.05 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 11);
    const d = Math.hypot(dx, dy) / r;
    return d < 1 ? 1 - d * d * 0.6 : 0;
  };
  // Camadas: sombra escura embaixo, palha média, fios claros por cima.
  for (const [n, light] of [[2600, -1], [5200, 0], [2200, 1]]) {
    for (let i = 0; i < n; i++) {
      const x = Math.random() * S, y = Math.random() * S, k = inside(x, y);
      if (k <= 0 || Math.random() > k) continue;
      const a = Math.random() * Math.PI, L = 8 + Math.random() * 26;
      const col = light < 0 ? '#6a5018' : light > 0 ? STRAW[3] : STRAW[Math.floor(Math.random() * STRAW.length)];
      g.strokeStyle = col;
      g.globalAlpha = light < 0 ? 0.55 : 0.85;
      g.lineWidth = light < 0 ? 3 : 1 + Math.random() * 1.6;
      g.beginPath();
      const bend = (Math.random() - 0.5) * 6;
      g.moveTo(x - Math.cos(a) * L / 2, y - Math.sin(a) * L / 2);
      g.quadraticCurveTo(x + bend, y - bend, x + Math.cos(a) * L / 2, y + Math.sin(a) * L / 2);
      g.stroke();
      // Sem emenda visível quando repete (chão todo): desenha também do outro lado.
      if (!alpha && (x < L || x > S - L || y < L || y > S - L)) {
        for (const [ox, oy] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
          g.beginPath();
          g.moveTo(x + ox - Math.cos(a) * L / 2, y + oy - Math.sin(a) * L / 2);
          g.quadraticCurveTo(x + ox + bend, y + oy - bend, x + ox + Math.cos(a) * L / 2, y + oy + Math.sin(a) * L / 2);
          g.stroke();
        }
      }
    }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (!alpha) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (texCache[key] = t);
}

// Talos de palha (uma caixa fininha, comprida no eixo x), todos num InstancedMesh.
const bladeGeo = new THREE.BoxGeometry(0.55, 0.022, 0.05);
bladeGeo.translate(0, 0.011, 0);
const bladeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0 });
function blades(list) {
  const im = new THREE.InstancedMesh(bladeGeo, bladeMat, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  list.forEach((b, i) => {
    e.set((Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.7 + (b.y > 0.08 ? (Math.random() - 0.5) * 0.9 : 0));
    q.setFromEuler(e);
    s.set(0.6 + Math.random() * 0.9, 1, 0.7 + Math.random() * 0.6);
    p.set(b.x, b.y, b.z);
    im.setMatrixAt(i, m.compose(p, q, s));
    col.set(STRAW[Math.floor(Math.random() * STRAW.length)]).multiplyScalar(0.45 + Math.random() * 0.25 + b.y * 0.9);
    im.setColorAt(i, col);
  });
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = false;
  im.receiveShadow = true;
  im.name = 'feno';
  im.userData.shell = true; // Ultra: talos só recebem sombra
  return im;
}

// Montinho: mancha de palha + talos empilhados num domo baixo.
function heap(x, z, r, out) {
  const n = Math.round(r * r * 70);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r;
    const k = 1 - d / r;
    out.push({ x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: 0.02 + Math.pow(k, 1.4) * (0.32 + r * 0.06) * Math.random() });
  }
}

function decal(w, d, tex, rep = 1) {
  const t = rep !== 1 ? tex.clone() : tex;
  if (rep !== 1) { t.repeat.set(w / 4 * rep, d / 4 * rep); t.needsUpdate = true; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({
    map: t, color: 0xa09070, transparent: tex === texCache.a, alphaTest: tex === texCache.a ? 0.05 : 0, roughness: 0.95, depthWrite: true,
    polygonOffset: true, polygonOffsetFactor: -2,
  }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  m.userData.shell = true;
  return m;
}

// Fardo de feno amarrado com duas cordas.
function bale(x, z, rot) {
  const g = new THREE.Group();
  const tex = strawTexture(false).clone();
  tex.repeat.set(0.6, 0.35); tex.needsUpdate = true;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.95, 1.05, 4, 2, 2), new THREE.MeshStandardMaterial({ map: tex, color: 0xf0d48a, roughness: 0.95 }));
  // Cantos um pouco arredondados (empurra os vértices dos cantos para dentro).
  const pos = body.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const ex = Math.abs(vx) > 0.84, ey = Math.abs(vy) > 0.46, ez = Math.abs(vz) > 0.51;
    if ((ex && ey) || (ey && ez) || (ex && ez)) pos.setXYZ(i, vx * 0.94, vy * 0.9, vz * 0.92);
  }
  body.geometry.computeVertexNormals();
  body.position.y = 0.475;
  g.add(body);
  const rope = new THREE.MeshStandardMaterial({ color: 0x6b4a22, roughness: 0.8 });
  for (const ox of [-0.42, 0.42]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.99, 1.09), rope);
    r.position.set(ox, 0.475, 0);
    g.add(r);
  }
  g.position.set(x, 0, z);
  g.rotation.y = THREE.MathUtils.degToRad(rot || 0);
  return g;
}

export function addHay(group, room, halfW, halfD) {
  const H = room.hay, root = new THREE.Group();
  root.name = 'feno';
  const list = [];
  if (H.full) {
    const f = decal(halfW * 2 - 0.6, halfD * 2 - 0.6, strawTexture(false), 1.4);
    f.position.y = 0.03;
    root.add(f);
    // Talos por todo o chão + alguns montinhos mais altos.
    for (let i = 0; i < 4200; i++) list.push({ x: (Math.random() * 2 - 1) * (halfW - 0.8), z: (Math.random() * 2 - 1) * (halfD - 0.8), y: 0.035 + Math.random() * 0.05 });
    for (let i = 0; i < 7; i++) heap((Math.random() * 2 - 1) * (halfW - 3), (Math.random() * 2 - 1) * (halfD - 3), 1.4 + Math.random() * 1.2, list);
  }
  for (const [x, z, r] of H.patches || []) {
    const d = decal(r * 2.6, r * 2.6, strawTexture(true));
    d.position.set(x, 0.035, z);
    d.rotation.z = Math.random() * Math.PI * 2;
    root.add(d);
    heap(x, z, r, list);
  }
  root.add(blades(list));
  for (const [x, z, rot] of H.bales || []) root.add(bale(x, z, rot));
  group.add(root);
  return root;
}

export { strawTexture };
