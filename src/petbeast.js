// Enfeites por fase dos pets de modelo (06/12, pedido do dono: "o touro ficou muito bom, coloque esses upgrades
// visuais nos outros pets também"). Mesma ideia do Touro Demônio (petglb.js addBull): peças presas aos ossos (seguem
// as animações), que crescem a cada fase — crina, coleira, espinhos, ombreiras, chifres, cristais, coroa, e no Ápice
// um efeito saindo do corpo (névoa, brasas, gelo, veneno, faíscas) e um nome novo (MODELS.names no petglb.js).
// As medidas vêm do próprio modelo: para cada osso, a caixa dos vértices que ele move (topo do dorso, largura do
// pescoço, frente do focinho). Assim cada peça encaixa no corpo sem medir à mão.
import * as THREE from 'three';

let mote = null;
function moteTex() {
  if (mote) return mote;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (mote = new THREE.CanvasTexture(c));
}
const _pinM = new THREE.Matrix4();
function pinTo(rig, b, obj) { // obj desenhado em coordenadas do pet → filho do osso, no mesmo lugar
  if (!b) return;
  rig.root.updateMatrixWorld(true);
  obj.updateMatrix();
  _pinM.copy(b.matrixWorld).invert().multiply(rig.root.matrixWorld).multiply(obj.matrix);
  _pinM.decompose(obj.position, obj.quaternion, obj.scale);
  b.add(obj);
}
function hornGeo(pts, r0) { // tubo ao longo de uma curva, afinando até a ponta
  const curve = new THREE.CatmullRomCurve3(pts.map((v) => (v.isVector3 ? v.clone() : new THREE.Vector3(...v))));
  const seg = 18, rad = 8, g = new THREE.TubeGeometry(curve, seg, r0, rad, false);
  const pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, k = Math.max(0.04, 1 - Math.pow(t, 0.9) * 0.96);
    curve.getPointAt(t, c);
    for (let j = 0; j <= rad; j++) { const idx = i * (rad + 1) + j; v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c); pos.setXYZ(idx, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return g;
}
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e || 0, emissiveIntensity: o.ei ?? 0,
  transparent: o.op !== undefined, opacity: o.op ?? 1, depthWrite: o.op === undefined, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, flatShading: !!o.flat });
const glowMat = (c, op = 0.8) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });

// Caixa dos vértices de cada osso (peso principal ≥ 0,45), no espaço do pet. Calculada uma vez por modelo.
function surfaces(rig, M) {
  if (M.surf) return M.surf;
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert(), v = new THREE.Vector3(), S = {};
  rig.root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
    for (let i = 0; i < pos.count; i++) {
      let bi = -1, bw = 0;
      for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; bi = si.getComponent(i, c); } }
      if (bw < 0.45 || !o.skeleton.bones[bi]) continue;
      const nm = o.skeleton.bones[bi].name;
      o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      (S[nm] || (S[nm] = new THREE.Box3())).expandByPoint(v);
    }
  });
  return (M.surf = S);
}

function kit(rig, M, stage, bone) {
  const S = surfaces(rig, M);
  rig.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(rig.root.matrixWorld).invert();
  const K = {
    rig, S: stage, H: rig.H, at: (...v) => v[Math.min(stage, v.length - 1)],
    b: (n) => (typeof n === 'string' ? bone(n) : n),
    p: (n) => { const b = K.b(n); return b ? b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv) : null; },
    box: (n) => { const b = K.b(n); return b && S[b.name] ? S[b.name].clone() : null; },
    boxes: (ns) => { const bx = new THREE.Box3(); for (const n of ns) { const b = K.box(n); if (b) bx.union(b); } return bx.isEmpty() ? null : bx; },
    pin: (n, obj) => pinTo(rig, K.b(n), obj),
    inv,
  };
  return K;
}

// Pontos no topo do corpo ao longo de uma corrente de ossos (frente → trás).
function ridge(K, names, n, from = 0, to = 1) {
  const pts = [];
  for (const nm of names) {
    const bx = K.box(nm), p = K.p(nm); if (!p) continue;
    pts.push({ nm, x: bx ? (bx.min.x + bx.max.x) / 2 : p.x, y: bx ? bx.max.y : p.y, z: bx ? (bx.min.z + bx.max.z) / 2 : p.z });
  }
  if (!pts.length) return [];
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z));
  const L = acc[acc.length - 1] || 1, out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? (from + to) / 2 : from + (to - from) * i / (n - 1), d = t * L;
    let j = 0; while (j < pts.length - 2 && acc[j + 1] < d) j++;
    const a = pts[j], b = pts[Math.min(j + 1, pts.length - 1)], k = b === a ? 0 : Math.max(0, Math.min(1, (d - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j])));
    out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, nm: k < 0.5 ? a.nm : b.nm, t: n === 1 ? 0.5 : i / (n - 1) });
  }
  return out;
}

// ---------------- peças ----------------
function spikes(K, names, n, len, mat, o = {}) { // espinhos no dorso (inclinados para trás)
  const geo = new THREE.ConeGeometry(1, 1, o.sides ?? 6);
  for (const q of ridge(K, names, n, o.from ?? 0, o.to ?? 1)) {
    const L = len * (1 - Math.abs(q.t - (o.peak ?? 0)) * (o.shrink ?? 0.45));
    const th = L * (o.thick ?? 0.2);
    for (const sx of o.pair ? [-1, 1] : [0]) {
      const sp = new THREE.Mesh(geo, mat); sp.scale.set(th, L, th);
      sp.position.set(q.x + sx * (o.pair || 0), q.y + L * 0.36 - (o.sink ?? 0) * K.H, q.z); sp.rotation.set(o.tilt ?? -0.45, 0, -sx * 0.35); sp.castShadow = true;
      K.pin(q.nm, sp);
      if (o.base) { const g = new THREE.Mesh(geo, o.base); g.scale.set(th * 1.15, L * 0.32, th * 1.15); g.position.set(sp.position.x, q.y + L * 0.06, q.z); g.rotation.copy(sp.rotation); K.pin(q.nm, g); }
    }
  }
}
function mane(K, names, n, len, mat, o = {}) { // tufos de pelo apontando para trás
  const cone = new THREE.ConeGeometry(1, 1, 5);
  let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (const q of ridge(K, names, n, o.from ?? 0, o.to ?? 1)) for (const sx of o.flat ? [0] : [-1, 0, 1]) {
    const L = len * (0.65 + Math.sin(q.t * Math.PI) * 0.5) * (sx ? 0.72 : 1), w = L * (o.thick ?? 0.26);
    const m = new THREE.Mesh(cone, mat); m.scale.set(w, L, w);
    m.position.set(q.x + sx * (o.w ?? 0.06) * K.H, q.y + L * 0.12 - (o.sink ?? 0.02) * K.H, q.z - L * 0.1);
    m.rotation.set(-(o.lay ?? 1.15) - rnd() * 0.25, 0, sx * 0.55 + (rnd() - 0.5) * 0.3); m.castShadow = true;
    let t = null;
    if (o.tip) { t = new THREE.Mesh(cone, o.tip); t.scale.set(w * 0.6, L * 0.38, w * 0.6); m.updateMatrix(); t.position.set(0, 0.34, 0).applyMatrix4(m.matrix); t.rotation.copy(m.rotation); }
    K.pin(q.nm, m); if (t) K.pin(q.nm, t);
  }
}
// Coleira em volta do pescoço (osso nm, apontando para o osso toward), com cravos e uma gema na frente.
function collar(K, nm, toward, mat, o = {}) {
  const bx = o.box || K.box(nm), p = K.p(nm), q = K.p(toward); if (!bx || !p || !q) return;
  const c = bx.getCenter(new THREE.Vector3()), sz = bx.getSize(new THREE.Vector3());
  const dir = q.clone().sub(p); if (o.flatDir) dir.y *= o.flatDir; dir.normalize();
  const rx = sz.x / 2 * (o.k ?? 1.05), ry = Math.min(sz.y / 2, rx * (o.maxY ?? 1.35)) * (o.k ?? 1.05);
  const G = new THREE.Group(); G.position.copy(c); G.position.y += (o.dy ?? 0) * K.H; G.position.z += (o.dz ?? 0) * K.H;
  G.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, o.tube ?? 0.16, 8, 26), mat); ring.scale.set(rx, ry, rx * 1.4); ring.castShadow = true; G.add(ring);
  if (o.studs) {
    const cone = new THREE.ConeGeometry(1, 1, 6), n = o.studs;
    for (let k = 0; k < n; k++) {
      const a = o.full ? (k / n) * Math.PI * 2 : Math.PI * (0.1 + 0.8 * k / (n - 1));
      const s = new THREE.Mesh(cone, o.studMat || mat), L = rx * (o.studLen ?? 0.45);
      s.scale.set(L * 0.28, L, L * 0.28); s.position.set(Math.cos(a) * (rx + L * 0.35), Math.sin(a) * (ry + L * 0.35), 0); s.rotation.z = a - Math.PI / 2; G.add(s);
    }
  }
  if (o.gem) {
    const g = new THREE.Mesh(new THREE.OctahedronGeometry(rx * 0.32), std(o.gem, { r: 0.15, m: 0.3, e: o.gem, ei: 1.6 }));
    g.scale.set(0.8, 1.3, 0.6); g.position.set(0, -ry - rx * 0.32, rx * 0.15); G.add(g);
  }
  K.pin(nm, G);
  return G;
}
// Ombreira: concha de metal sobre o ombro, com cravos.
function pauldron(K, nm, side, r, mat, o = {}) {
  const bx = o.box || K.box(nm), p = K.p(nm); if (!bx || !p) return;
  const G = new THREE.Group();
  G.position.set(side > 0 ? bx.max.x - r * 0.45 : bx.min.x + r * 0.45, (o.y ?? bx.max.y) - r * 0.35 + (o.dy ?? 0) * K.H, (o.z ?? (bx.min.z + bx.max.z) / 2) + (o.dz ?? 0) * K.H);
  G.rotation.z = -side * (o.tilt ?? 0.7);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), mat); cap.scale.set(1, 0.55, 1.25); cap.castShadow = true; G.add(cap);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, r * 0.07, 6, 20), o.rim || mat); rim.rotation.x = Math.PI / 2; rim.position.y = r * 0.2; rim.scale.set(1, 1.25, 1); G.add(rim);
  const n = o.spikes ?? 0, cone = new THREE.ConeGeometry(r * 0.13, r * (o.spikeLen ?? 0.8), 6);
  for (let k = 0; k < n; k++) { const s = new THREE.Mesh(cone, o.spikeMat || mat); s.position.set(0, r * 0.75 + r * 0.25, (k - (n - 1) / 2) * r * 0.55); s.rotation.x = -0.25; G.add(s); }
  K.pin(nm, G);
}
// Cristais (gelo, runas): pontas de cristal em grupos de 2–3.
function crystals(K, nm, at, n, size, mat, o = {}) {
  let seed = 11 + n * 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const geo = new THREE.OctahedronGeometry(1, 0);
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(geo, mat), L = size * (0.6 + rnd() * 0.7);
    c.scale.set(L * 0.22, L, L * 0.22);
    c.position.set(at.x + (rnd() - 0.5) * size * 0.5, at.y + L * 0.55, at.z + (rnd() - 0.5) * size * 0.5);
    c.rotation.set((rnd() - 0.5) * 0.9 + (o.tilt ?? 0), rnd() * 3, (rnd() - 0.5) * 0.9 + (o.side ?? 0));
    c.castShadow = true; K.pin(nm, c);
  }
}
// Chifres: curva relativa à cabeça (x lado, y alto, z frente), espelhada.
function horns(K, nm, base, pts, r0, mat, tipMat) {
  for (const sx of [1, -1]) {
    const P = pts.map(([x, y, z]) => new THREE.Vector3(sx * (base.x + x), base.y + y, base.z + z));
    const h = new THREE.Mesh(hornGeo(P, r0), mat); h.castShadow = true; K.pin(nm, h);
    if (tipMat) { const n = P.length, a = P[n - 2], b = P[n - 1]; const tip = new THREE.Mesh(hornGeo([a, a.clone().lerp(b, 0.5), b], r0 * 0.42), tipMat); K.pin(nm, tip); }
  }
}
// Efeito que sai de um ponto do corpo (boca, ferrão, asas): névoa, brasas, fumaça, gelo, veneno.
function emitter(K, nm, pos, kind, color, o = {}) {
  const m = new THREE.Object3D(); m.position.copy(pos); K.pin(nm, m);
  const rig = K.rig;
  (rig.emit || (rig.emit = [])).push({ m, kind, color, t: Math.random(), rate: o.rate ?? 1, size: (o.size ?? 0.14) * K.H, vel: o.vel || [0, 0.5, 0.5], list: [] });
}
// Peça que acompanha um osso mas gira/flutua no espaço do pet (coroa flutuante).
function follower(K, nm, obj, offset, fn) {
  const b = K.b(nm); if (!b) return;
  K.rig.root.add(obj);
  (K.rig.anim || (K.rig.anim = [])).push({ b, obj, off: offset, fn });
}
function onAnim(K, fn) { (K.rig.anim || (K.rig.anim = [])).push({ fn }); }

// ---------------- receitas ----------------
const RECIPES = {
  // Lobo Sombrio → Lobo do Eclipse: crina escura, coleira de couro com cravos, espinhos de osso; Ápice com
  // espinhos de base roxa, crina com pontas roxas e névoa roxa saindo da boca.
  lobo(K) {
    const S = K.S, at = K.at;
    if (S >= 1) mane(K, ['Neck3', 'Neck2', 'Neck1', 'Torso3', 'Torso2'], at(0, 8, 10, 12), at(0, 0.34, 0.42, 0.52), std(at(0, 0x3a3844, 0x2c2a36, 0x1c1a26), { r: 0.95 }),
      { tip: S >= 3 ? std(0x1a0c30, { e: 0x6a2cd0, ei: 1.1 }) : null, lay: 0.95, thick: 0.3, w: 0.07 });
    if (S >= 2) collar(K, 'Neck1', 'Head', std(0x3a2a22, { r: 0.7 }), { studs: at(0, 0, 7, 9), studMat: std(0xc8c8d0, { r: 0.3, m: 0.7 }), gem: S >= 3 ? 0x9a6cff : null, dy: 0.0 });
    if (S >= 2) spikes(K, ['Torso3', 'Torso2', 'Torso', 'Back'], at(0, 0, 4, 6), at(0, 0, 0.34, 0.44), std(S >= 3 ? 0x2a2230 : 0xd8d0c0, { r: 0.45 }),
      { base: S >= 3 ? std(0x2a1450, { e: 0x8a4cff, ei: 1.8 }) : null, sink: 0.02, from: 0.2 });
    if (S >= 3) { const bx = K.box('Head'); if (bx) emitter(K, 'Head', new THREE.Vector3(0, bx.min.y + (bx.max.y - bx.min.y) * 0.3, bx.max.z - 0.04), 'mist', 0x8a4cff, { vel: [0, 0.35, 0.6], size: 0.13, rate: 1.4 }); }
  },
  // Raposa-Trovão → Raposa-Tempestade: colar com gema elétrica, crista de raios na nuca e, no Ápice, duas caudas de energia.
  raposa(K) {
    const S = K.S, at = K.at;
    if (S >= 1) collar(K, 'Neck1', 'Head', std(0x2a3a4e, { r: 0.4, m: 0.5 }), { gem: 0x7fe4ff, studs: S >= 2 ? 6 : 0, studMat: std(0xd8f4ff, { e: 0x7fe4ff, ei: 0.8 }), studLen: 0.32 });
    if (S >= 2) spikes(K, ['Neck3', 'Neck2', 'Neck1', 'Torso3', 'Torso2', 'Torso'], at(0, 0, 5, 8), at(0, 0, 0.2, 0.26), std(0xd8f4ff, { e: 0x58c8ff, ei: 1.4, r: 0.3 }),
      { sides: 3, thick: 0.18, tilt: -0.7, shrink: 0.5 });
    if (S >= 3) {
      const t1 = K.p('Tail1'), t8 = K.p('Tail8'); if (!t1 || !t8) return;
      const mat = new THREE.MeshBasicMaterial({ color: 0x58c8ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
      for (const sx of [1, -1]) {
        const L = t1.distanceTo(t8);
        const pts = [t1.clone(), new THREE.Vector3(sx * L * 0.18, t1.y + L * 0.12, t1.z - L * 0.3), new THREE.Vector3(sx * L * 0.42, t1.y + L * 0.28, t1.z - L * 0.62), new THREE.Vector3(sx * L * 0.6, t1.y + L * 0.5, t1.z - L * 0.88)];
        const tail = new THREE.Mesh(hornGeo(pts, 0.13 * K.H), mat); K.pin('Tail2', tail);
        onAnim(K, (dt, t) => { mat.opacity = 0.45 + Math.sin(t * 9 + sx) * 0.12 + (Math.random() < 0.05 ? 0.3 : 0); });
      }
    }
  },
  // Urso Feroz → Urso Berserker: pelo eriçado no cangote, ombreiras de ferro, espinhos de osso; Ápice com bafo vermelho.
  carcaju(K) {
    const S = K.S, at = K.at;
    if (S >= 1) mane(K, ['RigNeck2', 'RigNeck1', 'RigChest', 'RigSpine2'], at(0, 7, 9, 11), at(0, 0.3, 0.36, 0.44), std(at(0, 0x5a3c28, 0x4a2e1e, 0x3a2216), { r: 0.95 }),
      { tip: S >= 3 ? std(0x2a0808, { e: 0xc01a20, ei: 1.0 }) : null, lay: 0.8, thick: 0.3, w: 0.08, sink: 0.04 });
    if (S >= 2) {
      const iron = std(S >= 3 ? 0x4a3c3c : 0x7a7a84, { r: 0.55, m: 0.45, flat: true }), stud = std(0xe8dcc8, { r: 0.35 });
      for (const [nm, sx] of [['RigLFLegCollarbone', 1], ['RigRFLegCollarbone', -1]]) {
        const box = K.boxes([nm, sx > 0 ? 'RigLFLeg1' : 'RigRFLeg1']), top = K.box(nm); if (!box || !top) continue;
        pauldron(K, nm, sx, 0.15 * K.H, iron, { y: top.max.y - 0.04 * K.H, z: (top.min.z + top.max.z) / 2, box, spikes: at(0, 0, 2, 3), spikeMat: stud, tilt: 0.55, rim: std(0xb08a40, { r: 0.4, m: 0.6 }) });
      }
      spikes(K, ['RigChest', 'RigSpine2', 'RigSpine1', 'RigPelvis'], at(0, 0, 4, 6), at(0, 0, 0.24, 0.3), std(0xe8dcc8, { r: 0.45 }),
        { base: S >= 3 ? std(0x4a0a0a, { e: 0xff2a3a, ei: 1.6 }) : null, from: 0.15 });
    }
    if (S >= 3) { const bx = K.box('RigJaw') || K.box('RigHead'); if (bx) emitter(K, 'RigHead', new THREE.Vector3(0, bx.max.y - 0.02, bx.max.z), 'mist', 0xff2a2a, { vel: [0, 0.3, 0.7], size: 0.12, rate: 1.3 }); }
  },
  // Lince Glacial → Lince da Nevasca: cristais de gelo nos ombros e no dorso, colar de gelo, coroa de gelo e neve no Ápice.
  lince(K) {
    const S = K.S, at = K.at;
    const ice = std(0xd8f4ff, { r: 0.12, m: 0.1, e: 0x6ad0ff, ei: at(0.2, 0.35, 0.6, 1.0), op: 0.88 });
    if (S >= 1) for (const nm of ['shoulderL', 'shoulderR']) { const bx = K.box(nm) || K.box('spine004'), p = K.p(nm); if (bx && p) crystals(K, nm, new THREE.Vector3(p.x * 2.2, bx.max.y - 0.03, p.z), at(0, 2, 3, 3), at(0, 0.16, 0.19, 0.22) * K.H, ice, { side: -Math.sign(p.x) * 0.6 }); }
    if (S >= 2) spikes(K, ['spine004', 'spine003', 'spine002', 'spine001', 'spine'], at(0, 0, 5, 7), at(0, 0, 0.22, 0.3) * K.H, ice, { sides: 4, thick: 0.24, tilt: -0.3, sink: 0.01 });
    if (S >= 3) {
      const bx = K.box('spine006'); if (bx) {
        const crown = new THREE.Group(), cone = new THREE.ConeGeometry(0.022 * K.H, 0.12 * K.H, 4);
        for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, s = new THREE.Mesh(cone, ice); s.position.set(Math.cos(a) * 0.09 * K.H, (k % 2 ? 0.02 : 0.05) * K.H, Math.sin(a) * 0.09 * K.H); crown.add(s); }
        const c = bx.getCenter(new THREE.Vector3());
        follower(K, 'spine006', crown, new THREE.Vector3(0, bx.max.y - c.y + 0.1 * K.H, 0), (o, dt) => { o.rotation.y += dt * 0.9; });
      }
      for (const nm of ['spine004', 'spine001']) { const p = K.p(nm), bx = K.box(nm); if (p) emitter(K, nm, new THREE.Vector3(0, (bx ? bx.max.y : p.y) + 0.04, p.z), 'frost', 0xcff4ff, { vel: [0, 0.25, -0.1], size: 0.1, rate: 2.2 }); }
    }
  },
  // Draco Infernal → Dragão Infernal: chifres longos para trás, espinhos no dorso e na cauda, brasas saindo da boca.
  dragonete(K) {
    const S = K.S, at = K.at;
    const bx = K.box('topjaw'), hp = K.p('topjaw');
    if (S >= 1 && bx && hp) {
      const L = at(0, 0.3, 0.4, 0.52) * K.H, base = new THREE.Vector3((bx.max.x - bx.min.x) * 0.22, bx.max.y - 0.02 * K.H, hp.z - 0.02 * K.H);
      horns(K, 'topjaw', base, [[0, 0, 0], [0.05 * L, 0.18 * L, -0.25 * L], [0.12 * L, 0.32 * L, -0.6 * L], [0.16 * L, 0.32 * L, -0.95 * L], [0.12 * L, 0.42 * L, -1.15 * L]],
        at(0, 0.035, 0.042, 0.05) * K.H, std(at(0, 0x3a2a22, 0x2a1c16, 0x140c0a), { r: 0.4 }), S >= 3 ? std(0x3a0a04, { e: 0xff5a10, ei: 2.2 }) : null);
    }
    if (S >= 2) spikes(K, ['neck2', 'neck1', 'back', 'spine2', 'spine1', 'hip', 'tail2', 'tail3', 'tail4', 'tail5', 'tail6', 'tail7', 'tail8', 'tail9', 'tail10', 'tail11'],
      at(0, 0, 10, 14), at(0, 0, 0.17, 0.22) * K.H, std(at(0, 0, 0x2a1a14, 0x140c0a), { r: 0.45 }), { base: S >= 3 ? std(0x4a0a04, { e: 0xff5a10, ei: 1.8 }) : null, shrink: 0.75, peak: 0.25, sink: 0.01 });
    if (S >= 3 && bx) emitter(K, 'topjaw', new THREE.Vector3(0, bx.min.y + (bx.max.y - bx.min.y) * 0.3, bx.max.z), 'ember', 0xff6a1a, { vel: [0, 0.5, 0.7], rate: 2.2 });
    if (S >= 3 && bx) emitter(K, 'topjaw', new THREE.Vector3(0, bx.max.y, bx.max.z - 0.05 * K.H), 'smoke', 0x2a2222, { vel: [0, 0.6, 0.3], rate: 1 });
  },
  // Escorpião Rei → Escorpião Imperador: espinhos na carapaça, ferrão que brilha, coroa e veneno pingando no Ápice.
  escorpiao(K) {
    const S = K.S, at = K.at;
    const shell = std(at(0, 0x9ad8ff, 0x7fd6ff, 0x1a2a3a), { r: 0.3, m: 0.4, e: S >= 3 ? 0x2a6a8a : 0, ei: 0.6 });
    if (S >= 1) spikes(K, ['body_00', 'bodySeg1', 'bodySeg2', 'bodySeg3', 'bodySeg4', 'bodySeg5', 'bodySeg6'], at(0, 4, 6, 7), at(0, 0.14, 0.17, 0.22) * K.H, shell, { pair: 0.12 * K.H, tilt: -0.6, shrink: 0.3 });
    if (S >= 2) {
      const st = K.p('Stringer_end') || K.p('Stringer');
      if (st) { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex(), color: 0x7dff4a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); g.position.copy(st); g.scale.setScalar(at(0, 0, 0.35, 0.5) * K.H); K.pin('Stringer', g); }
    }
    if (S >= 3) {
      const bx = K.box('body_00'), p = K.p('body_00');
      if (bx && p) { const crown = new THREE.Group(), gold = std(0xffd36a, { r: 0.3, m: 0.8, e: 0x7fd6ff, ei: 0.2 }), cone = new THREE.ConeGeometry(0.04 * K.H, 0.22 * K.H, 5);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.15 * K.H, 0.025 * K.H, 6, 18), gold); band.rotation.x = Math.PI / 2; crown.add(band);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, s = new THREE.Mesh(cone, gold); s.position.set(Math.cos(a) * 0.15 * K.H, 0.1 * K.H, Math.sin(a) * 0.15 * K.H); crown.add(s); }
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05 * K.H), std(0x7fd6ff, { e: 0x7fd6ff, ei: 2 })); gem.position.set(0, 0.06 * K.H, 0.16 * K.H); crown.add(gem);
        crown.position.set(p.x, bx.max.y + 0.01 * K.H, (bx.min.z + bx.max.z) / 2 + 0.06 * K.H); K.pin('body_00', crown); }
      const st = K.p('Stringer_end'); if (st) emitter(K, 'Stringer', st, 'drip', 0x7dff4a, { vel: [0, -0.2, 0], rate: 1.6, size: 0.12 });
    }
  },
  // Golem de Runas → Colosso de Runas: cristais nos ombros e nas costas; no Ápice uma coroa de runas flutuando e girando.
  golem(K) {
    const S = K.S, at = K.at;
    const cr = std(0x9aeaff, { r: 0.15, m: 0.1, e: 0x3ab0ff, ei: at(0.6, 0.9, 1.3, 1.8), op: 0.9 });
    if (S >= 1) for (const nm of ['Shoulderl', 'Shoulderr']) { const bx = K.box(nm), p = K.p(nm); if (bx && p) crystals(K, nm, new THREE.Vector3(p.x, bx.max.y - 0.08 * K.H, p.z - 0.05 * K.H), at(0, 2, 3, 4), at(0, 0.14, 0.18, 0.22) * K.H, cr, { side: -Math.sign(p.x) * 0.4 }); }
    if (S >= 2) { const bx = K.box('Torso'), p = K.p('Torso'); if (bx && p) { crystals(K, 'Torso', new THREE.Vector3(p.x - 0.12 * K.H, bx.max.y - 0.1 * K.H, bx.min.z + 0.08 * K.H), at(0, 0, 3, 4), at(0, 0, 0.16, 0.2) * K.H, cr, { tilt: -0.5 }); crystals(K, 'Torso', new THREE.Vector3(p.x + 0.15 * K.H, bx.max.y - 0.14 * K.H, bx.min.z + 0.1 * K.H), at(0, 0, 2, 3), at(0, 0, 0.13, 0.17) * K.H, cr, { tilt: -0.5 }); } }
    if (S >= 3) {
      const bx = K.box('Head'); if (!bx) return;
      const ring = new THREE.Group(), stone = std(0x4a4a52, { r: 0.8, flat: true }), rune = glowMat(0x7af0ff, 0.9);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2, g = new THREE.Group();
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 * K.H, 0), stone); g.add(s);
        const r2 = new THREE.Mesh(new THREE.PlaneGeometry(0.06 * K.H, 0.06 * K.H), rune); r2.position.z = 0.062 * K.H; g.add(r2);
        g.position.set(Math.cos(a) * 0.22 * K.H, 0, Math.sin(a) * 0.22 * K.H); g.rotation.y = -a + Math.PI / 2; ring.add(g);
      }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22 * K.H, 0.008 * K.H, 6, 40), glowMat(0x5ad8ff, 0.7)); halo.rotation.x = Math.PI / 2; ring.add(halo);
      const c = bx.getCenter(new THREE.Vector3());
      follower(K, 'Head', ring, new THREE.Vector3(0, bx.max.y - c.y + 0.12 * K.H, 0), (o, dt, t) => { o.rotation.y += dt * 0.7; o.position.y += Math.sin(t * 2) * 0.02 * K.H; });
    }
  },
  // Corvo de Ferro → Corvo do Juízo: elmo de ferro, lâminas de aço nas asas, crista de penas de ferro em brasa e brasas caindo das asas.
  corvo(K) {
    const S = K.S, at = K.at;
    const iron = std(at(0, 0x6a7280, 0x5a6270, 0x2a2e36), { r: 0.35, m: 0.75 }), edge = S >= 3 ? std(0x4a2a14, { e: 0xff8a20, ei: 0.9, m: 0.6, r: 0.3 }) : std(0xa8b4c0, { r: 0.3, m: 0.8 });
    const hb = K.box('CROW__Head'), hp = K.p('CROW__Head');
    if (S >= 1 && hb && hp) {
      const r = (hb.max.x - hb.min.x) * 0.58;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), iron); cap.scale.set(1, 0.7, 1.35);
      cap.position.set(hp.x, hb.max.y - r * 0.55, (hb.min.z + hb.max.z) / 2); cap.castShadow = true; K.pin('CROW__Head', cap);
      if (S >= 2) { const n = at(0, 0, 4, 6), cone = new THREE.ConeGeometry(r * 0.16, r * 1.3, 4);
        for (let k = 0; k < n; k++) { const s = new THREE.Mesh(cone, edge); s.position.set(hp.x, hb.max.y + r * 0.25, cap.position.z - r * (0.1 + k * 0.32)); s.rotation.x = -1.0 - k * 0.12; K.pin('CROW__Head', s); } }
    }
    // Penas de aço: uma lâmina ao longo de cada pena grande da asa (do osso da pena até a ponta), presa à pena.
    if (S >= 2) for (const side of ['Left', 'Right']) {
      const sh = K.p(`CROW__${side[0]}_UpperArm`); if (!sh) continue;
      const list = 'ABCDEFGH'.split('').map((c) => [`Wing${side}${c}_`, K.p(`Wing${side}${c}_`)]).filter((x) => x[1]);
      list.sort((u, v) => Math.abs(v[1].x) - Math.abs(u[1].x)); // penas mais de fora primeiro
      for (const [nm, a] of list.slice(0, at(0, 0, 4, 6))) {
        const dir = a.clone().sub(sh); dir.y *= 0.3; dir.normalize();
        const L = at(0, 0, 0.12, 0.15) * K.H, blade = new THREE.Mesh(new THREE.ConeGeometry(L * 0.14, L, 4), edge);
        blade.scale.z = 0.3; blade.position.copy(a).addScaledVector(dir, L * 0.1); blade.position.y += 0.012 * K.H;
        blade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        K.pin(nm, blade);
      }
      if (S >= 3 && list[0]) emitter(K, list[0][0], list[0][1], 'ember', 0xffa030, { vel: [0, -0.3, -0.4], rate: 1.6, size: 0.06 });
    }
    if (S >= 2) { const pb = K.box('CROW__Spine') || K.box('CROW__Pelvis'), pp = K.p('CROW__Spine'); if (pb && pp) { const r = (pb.max.x - pb.min.x) * 0.45;
      const plate = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), iron); plate.scale.set(1, 0.5, 1.4); plate.rotation.x = Math.PI; plate.position.set(pp.x, pb.min.y + r * 0.2, (pb.min.z + pb.max.z) / 2); K.pin('CROW__Spine', plate); } }
  },
  // Falcão Ninja → Falcão Sombra: faixa ninja na cabeça (pontas esvoaçando), máscara de metal e rastro azul nas asas.
  falcao(K) {
    const S = K.S, at = K.at;
    const hbox = K.boxes(['Bip01_Head', 'Bone01', 'Bone02', 'Bip01_HeadNub']);
    const cloth = std(at(0xc02030, 0xc02030, 0xc02030, 0x1a4a8a), { r: 0.85, ds: true, e: S >= 3 ? 0x2a8aff : 0, ei: 0.6 });
    if (S >= 1 && hbox) {
      const sz = hbox.getSize(new THREE.Vector3()), c = hbox.getCenter(new THREE.Vector3());
      const band = collar(K, 'Bip01_Head', 'Bip01_HeadNub', cloth, { box: new THREE.Box3(new THREE.Vector3(c.x - sz.x / 2, c.y - sz.y * 0.3, c.z - sz.z * 0.3), new THREE.Vector3(c.x + sz.x / 2, c.y + sz.y * 0.45, c.z + sz.z * 0.1)), k: 1.0, tube: 0.24, dy: 0.01 });
      if (S >= 2 && band) { const plate = new THREE.Mesh(new THREE.BoxGeometry(sz.x * 0.34, sz.x * 0.22, sz.x * 0.06), std(0xc8d0d8, { r: 0.25, m: 0.85 })); plate.position.set(0, sz.x * 0.52, sz.x * 0.08); plate.rotation.x = -0.2; band.add(plate); }
      const back = new THREE.Vector3(c.x, c.y + sz.y * 0.1, hbox.min.z + sz.z * 0.15);
      for (const sx of [1, -1]) {
        const L = at(0, 0.3, 0.38, 0.48) * K.H, geo = new THREE.BoxGeometry(L * 0.12, L * 0.012, L); geo.translate(0, 0, -L / 2);
        const rib = new THREE.Mesh(geo, cloth); rib.position.copy(back); rib.position.x += sx * sz.x * 0.12; rib.rotation.set(-0.1, sx * 0.6, sx * 0.3); K.pin('Bip01_Head', rib);
        const q0 = rib.quaternion.clone(), qq = new THREE.Quaternion(), ax = new THREE.Vector3(1, 0, 0);
        onAnim(K, (dt, t) => { rib.quaternion.copy(q0).multiply(qq.setFromAxisAngle(ax, Math.sin(t * 11 + sx * 1.3) * 0.3)); });
      }
    }
    if (S >= 3) for (const nm of ['Bone09', 'Bone09(mirrored)']) { const p = K.p(nm); if (p) emitter(K, nm, p, 'trail', 0x6fe3ff, { vel: [0, 0, -0.2], rate: 6, size: 0.1 }); }
  },
  // ---- 06/12: pets novos (gorila, pantera, pangolim, louva-a-deus) ----
  // Gorila de Pedra → Titã de Pedra: ombreiras e manoplas de rocha, cristais âmbar nas costas; no Ápice brasas âmbar e poeira.
  gorila(K) {
    const S = K.S, at = K.at, H = K.H;
    const rock = std(at(0, 0x7a746a, 0x6a6560, 0x4e4a48), { r: 0.95, flat: true }), amber = std(0xffc860, { r: 0.2, e: 0xff9a20, ei: at(0.5, 0.8, 1.2, 1.9), op: 0.92 });
    if (S >= 1) for (const nm of ['Bip01_L_UpperArm', 'Bip01_R_UpperArm']) { // ombros de rocha (pedras pontudas)
      const bx = K.box(nm), p = K.p(nm); if (bx && p) crystals(K, nm, new THREE.Vector3(p.x * 1.05 + (p.x > 0 ? 0.03 : -0.03) * H, bx.max.y - 0.03 * H, p.z), at(0, 4, 5, 6), at(0, 0.12, 0.15, 0.18) * H, rock, { side: -Math.sign(p.x) * 0.5 });
      if (S >= 3 && bx && p) crystals(K, nm, new THREE.Vector3(p.x, bx.max.y + 0.02 * H, p.z), 2, 0.2 * H, amber, { side: -Math.sign(p.x) * 0.4 });
    }
    if (S >= 1) for (const nm of ['Bip01_L_Hand', 'Bip01_R_Hand']) { const bx = K.box(nm), p = K.p(nm); if (bx && p) crystals(K, nm, new THREE.Vector3(p.x, bx.max.y - 0.04 * H, (bx.min.z + bx.max.z) / 2), at(0, 3, 4, 5), at(0, 0.07, 0.09, 0.11) * H, rock, { tilt: 0.3 }); }
    if (S >= 2) for (const [nm, n] of [['Bip01_Spine2', at(0, 0, 4, 5)], ['Bip01_Spine1', at(0, 0, 3, 4)], ['Bip01_Spine', at(0, 0, 0, 3)]]) {
      const bx = K.box(nm), p = K.p(nm); if (bx && p && n) crystals(K, nm, new THREE.Vector3(p.x, bx.max.y - 0.05 * H, (bx.min.z + bx.max.z) / 2), n, at(0, 0, 0.17, 0.22) * H, amber, { tilt: -0.5 });
    }
    if (S >= 3) {
      const p = K.p('Bip01_Spine2'), bx = K.box('Bip01_Spine2'); if (p && bx) emitter(K, 'Bip01_Spine2', new THREE.Vector3(p.x, bx.max.y + 0.05 * H, p.z), 'ember', 0xffa030, { vel: [0, 0.6, -0.2], rate: 1.8 });
      glowEyes(K, 'Bip01_Head', 0xffb030, 0.05);
    }
  },
  // Pantera Negra → Pantera Fantasma: lâminas de prata no dorso, coleira com lâminas; no Ápice rastro de névoa prateada.
  pantera(K) {
    const S = K.S, at = K.at, H = K.H;
    const steel = std(0xd8dde8, { r: 0.2, m: 0.85, e: S >= 3 ? 0x8a9aff : 0, ei: 0.5 });
    glowEyes(K, 'Bip001_Head', at(0xd8e4ff, 0xd8e4ff, 0xb8c8ff, 0xa89aff), at(0.035, 0.04, 0.045, 0.055));
    if (S >= 1) collar(K, 'Bip001_Neck1', 'Bip001_Head', std(0x1a1a22, { r: 0.6 }), { studs: at(0, 5, 7, 9), studMat: steel, studLen: 0.5, gem: S >= 2 ? 0xb8c8ff : null });
    if (S >= 2) spikes(K, ['Bip001_Neck', 'Bip001_Spine3', 'Bip001_Spine2', 'Bip001_Spine1', 'Bip001_Spine', 'Bone001', 'Bone002'], at(0, 0, 6, 9), at(0, 0, 0.16, 0.2) * H, steel,
      { sides: 3, thick: 0.14, tilt: -0.85, sink: 0.015, shrink: 0.6, peak: 0.35 });
    if (S >= 3) { const t = K.p('Bone006'); if (t) emitter(K, 'Bone006', t, 'mist', 0xb8c8ff, { vel: [0, 0.2, -0.3], rate: 2.5, size: 0.12 });
      const p = K.p('Bip001_Spine2'), bx = K.box('Bip001_Spine2'); if (p && bx) emitter(K, 'Bip001_Spine2', new THREE.Vector3(p.x, bx.max.y, p.z), 'mist', 0x9a8aff, { vel: [0, 0.3, -0.4], rate: 1.2, size: 0.15 }); }
  },
  // Pangolim de Bronze → Pangolim Colosso: olhos roxos, coleira de bronze, ponta da cauda com cravos; no Ápice névoa roxa dos cristais.
  pangolim(K) {
    const S = K.S, at = K.at, H = K.H;
    const bronze = std(0xd8a050, { r: 0.35, m: 0.7 });
    glowEyes(K, 'Head_04', 0xc8a8ff, at(0.04, 0.045, 0.05, 0.06), { front: 0.45, up: 0.55, side: 0.42 });
    if (S >= 1) collar(K, 'Neck_03', 'Head_04', bronze, { studs: at(0, 0, 5, 7), studMat: std(0xc8a8ff, { e: 0x9a6cff, ei: 1.2 }), k: 1.0, tube: 0.14 });
    if (S >= 2) { const t = K.p('Tail5'), bx = K.box('Tail5'); if (t && bx) crystals(K, 'Tail5', new THREE.Vector3(t.x, bx.max.y - 0.04 * H, t.z), at(0, 0, 4, 6), at(0, 0, 0.18, 0.24) * H, bronze, { tilt: -0.8 }); }
    if (S >= 3) for (const nm of ['Spine_02', 'Tail1']) { const p = K.p(nm), bx = K.box(nm); if (p) emitter(K, nm, new THREE.Vector3(p.x, (bx ? bx.max.y : p.y) + 0.05 * H, p.z), 'mist', 0x9a6cff, { vel: [0, 0.4, -0.1], rate: 1.4, size: 0.12 }); }
  },
  // ---- 06/12 (tarde): os 5 que eram feitos por código viraram modelos de artista ----
  // Cragle → Cragle Ancestral: coleira de ouro com gema, cristais azuis no dorso; no Ápice olhos e névoa azul.
  grifo(K) {
    const S = K.S, at = K.at, H = K.H;
    const gold = std(0xffd36a, { r: 0.25, m: 0.85 }), ice = std(0xbfe8ff, { r: 0.15, e: 0x6ab8ff, ei: at(0.4, 0.6, 0.9, 1.4), op: 0.92 });
    if (S >= 1) collar(K, 'spine005', 'spine006', gold, { studs: at(0, 0, 5, 7), studMat: gold, gem: 0x8fd8ff, k: 1.0, tube: 0.12 });
    if (S >= 2) spikes(K, ['spine008', 'spine004', 'spine009', 'spine003', 'spine002'], at(0, 0, 5, 7), at(0, 0, 0.16, 0.22) * H, ice, { sides: 4, thick: 0.18, tilt: -0.6, sink: 0.02 });
    if (S >= 3) { glowEyes(K, 'spine006', 0x8fd8ff, 0.05, { up: 0.6, front: 0.8 });
      const p = K.p('spine003'), bx = K.box('spine003'); if (p) emitter(K, 'spine003', new THREE.Vector3(p.x, (bx ? bx.max.y : p.y) + 0.04 * H, p.z), 'mist', 0x8fd8ff, { vel: [0, 0.4, -0.3], rate: 1.6, size: 0.14 }); }
  },
  // Corujurso Arcano → Corujurso Ancestral: cristais de ametista nos ombros, coleira de runas; no Ápice olhos roxos e névoa arcana nas garras.
  coruja(K) {
    const S = K.S, at = K.at, H = K.H;
    const ame = std(0xd8b0ff, { r: 0.15, e: 0xa050ff, ei: at(0.5, 0.7, 1.0, 1.5), op: 0.92 });
    if (S >= 1) for (const nm of ['Shoulder_Left', 'Shoulder_Right']) { const bx = K.box(nm), p = K.p(nm); if (bx && p) crystals(K, nm, new THREE.Vector3(p.x, bx.max.y - 0.03 * H, p.z), at(0, 2, 3, 4), at(0, 0.1, 0.13, 0.16) * H, ame, { side: -Math.sign(p.x) * 0.6 }); }
    if (S >= 2) collar(K, 'Neck_05', 'Head_06', std(0x3a2a4a, { r: 0.5, m: 0.3 }), { studs: 6, studMat: ame, gem: 0xd080ff, k: 1.0, tube: 0.12 });
    if (S >= 3) { glowEyes(K, 'Head_06', 0xd080ff, 0.06, { up: 0.6, front: 0.9, side: 0.25 });
      for (const nm of ['Hand_Left', 'Hand_Right']) { const p = K.p(nm); if (p) emitter(K, nm, p, 'mist', 0xb070ff, { vel: [0, 0.4, 0.1], rate: 2, size: 0.12 }); } }
  },
  // Cão Infernal → Cérbero das Sombras: espinhos de osso no dorso; Adulto com cristais roxos; no Ápice olhos e névoa roxa saindo da boca.
  gato(K) {
    const S = K.S, at = K.at, H = K.H;
    const bone = std(0x2a1a24, { r: 0.5 }), vio = std(0xc890ff, { r: 0.15, e: 0x9a4dff, ei: at(0.6, 0.8, 1.1, 1.6), op: 0.92 });
    if (S >= 1) spikes(K, ['Neck_017', 'Body_01'], at(0, 4, 6, 8), at(0, 0.13, 0.16, 0.2) * H, S >= 2 ? vio : bone, { sides: 5, thick: 0.18, tilt: -0.7, sink: 0.02 });
    if (S >= 3) { glowEyes(K, 'Head_018', 0xc070ff, 0.06, { up: 0.6 });
      const p = K.p('MandibleTop'); if (p) emitter(K, 'MandibleTop', p, 'mist', 0x9a4dff, { vel: [0, 0.2, 0.6], rate: 2.2, size: 0.14 }); }
  },
  // Raptor Duelista → Raptor Mestre-de-Lâminas: lâminas de ouro nos antebraços, crista de espinhos dourados; no Ápice olhos e rastro dourado nas garras.
  louva(K) {
    const S = K.S, at = K.at, H = K.H;
    const gold = std(0xffd86a, { r: 0.25, m: 0.85, e: S >= 3 ? 0xffb020 : 0, ei: 0.6 });
    if (S >= 1) for (const nm of ['LowerArmL', 'LowerArmR']) { const p = K.p(nm); if (p) crystals(K, nm, p.clone(), at(0, 2, 3, 3), at(0, 0.08, 0.1, 0.12) * H, gold, { side: -Math.sign(p.x) * 1.0, tilt: -0.5 }); }
    if (S >= 2) spikes(K, ['Neck_2', 'Neck_1', 'Spine_3', 'Spine_2', 'Spine_1', 'Tail_1', 'Tail_2'], at(0, 0, 7, 10), at(0, 0, 0.12, 0.16) * H, gold, { sides: 4, thick: 0.2, tilt: -0.8, sink: 0.015, peak: 0.25 });
    if (S >= 3) { glowEyes(K, 'Head_09', 0xffd86a, 0.045, { up: 0.65, front: 0.7 });
      for (const nm of ['HandL', 'HandR']) { const p = K.p(nm); if (p) emitter(K, nm, p, 'trail', 0xffd86a, { vel: [0, 0, -0.1], rate: 5, size: 0.08 }); } }
  },
  // Naja Atiradora → Naja Rainha: os ossos deste modelo não ficam onde a malha está desenhada (enfeites presos a eles
  // flutuavam longe do corpo); a evolução vem do material (escamas escurecem e brilham em verde, MODELS.ourico) e da aura.
};

// Dois pontos de luz na frente da cabeça (olhos que brilham). Posição relativa à caixa da cabeça (0–1).
function glowEyes(K, nm, color, size, o = {}) {
  const bx = K.box(nm); if (!bx) return;
  const sz = bx.getSize(new THREE.Vector3()), c = bx.getCenter(new THREE.Vector3());
  const mat = new THREE.SpriteMaterial({ map: moteTex(), color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sx of [1, -1]) {
    const s = new THREE.Sprite(mat); s.scale.setScalar(size * K.H);
    s.position.set(c.x + sx * sz.x * (o.side ?? 0.3), bx.min.y + sz.y * (o.up ?? 0.62), bx.min.z + sz.z * (o.front ?? 0.86)); s.renderOrder = 6;
    K.pin(nm, s);
  }
}

const EYES0 = new Set(['pantera', 'pangolim']); // já nascem com olhos brilhando
export function addBeast(rig, id, stage, M, bone) {
  const R = RECIPES[id]; if (!R || (stage < 1 && !EYES0.has(id))) return;
  R(kit(rig, M, stage, bone));
}

// A cada quadro (petglb.animateGlb): efeitos que saem do corpo e peças que giram/flutuam.
const _m4 = new THREE.Matrix4(), _v3 = new THREE.Vector3();
export function updateBeast(p, r, dt) {
  const t = p.time || 0;
  if (r.anim) {
    let inv = null;
    for (const A of r.anim) {
      if (A.b) { if (!inv) { r.root.updateWorldMatrix(true, false); inv = _m4.copy(r.root.matrixWorld).invert().clone(); } A.b.getWorldPosition(A.obj.position).applyMatrix4(inv).add(A.off); }
      if (A.fn) A.fn(A.obj || dt, A.obj ? dt : t, t);
    }
  }
  if (!r.emit) return;
  r.root.updateWorldMatrix(true, false);
  const inv = _m4.copy(r.root.matrixWorld).invert();
  for (const E of r.emit) {
    E.t -= dt;
    if (E.t <= 0 && p.group.visible) {
      E.t = (r.move ? 0.35 : 0.9) / E.rate * (0.6 + Math.random() * 0.8);
      const add = E.kind === 'smoke' || E.kind === 'drip' ? false : true;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex(), color: E.color, transparent: true, opacity: 0, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
      E.m.getWorldPosition(s.position).applyMatrix4(inv);
      s.renderOrder = 5; r.root.add(s);
      const life = { mist: 1.1, ember: 0.7, smoke: 1.0, frost: 1.4, drip: 0.9, trail: 0.45 }[E.kind] || 1;
      const j = () => (Math.random() - 0.5) * 0.3;
      E.list.push({ s, age: 0, life, v: [E.vel[0] + j(), E.vel[1] + j() * 0.5, E.vel[2] + j()], op: { mist: 0.55, ember: 0.95, smoke: 0.5, frost: 0.8, drip: 0.95, trail: 0.7 }[E.kind] || 0.7 });
    }
    for (let i = E.list.length - 1; i >= 0; i--) {
      const q = E.list[i]; q.age += dt;
      const k = q.age / q.life;
      if (k >= 1) { r.root.remove(q.s); q.s.material.dispose(); E.list.splice(i, 1); continue; }
      if (E.kind === 'drip') q.v[1] -= 5 * dt;
      if (E.kind === 'frost') { q.v[1] -= 0.25 * dt; q.v[0] *= 0.98; }
      q.s.position.x += q.v[0] * dt; q.s.position.y += q.v[1] * dt; q.s.position.z += q.v[2] * dt;
      if (E.kind === 'drip' && q.s.position.y < 0.02) { q.s.position.y = 0.02; q.v[0] = q.v[1] = q.v[2] = 0; }
      const grow = { mist: 2.0, ember: 0.2, smoke: 2.4, frost: 0.3, drip: 0, trail: -0.6 }[E.kind] || 0;
      q.s.scale.setScalar(E.size * (1 + k * grow) * (E.kind === 'ember' || E.kind === 'frost' ? 0.6 : 1));
      q.s.material.opacity = q.op * (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85);
    }
  }
}
