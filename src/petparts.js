// Pets (05/12): oficina de modelos feitos em código. Cada pet é montado com peças (elipsoides, membros afunilados,
// chifres, garras, asas de penas ou de pele, placas de armadura, runas que brilham) num "esqueleto" de grupos
// que o pets.js anima (andar, respirar, morder, bater asas). Frente do pet = +z.
// Construtores: quad (quadrúpedes, incluindo grifo/dragão com asas), bird (aves), golem, scorpion, mantis.
import * as THREE from 'three';
import { getGlowTexture } from './dungeon/builder.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SPH = new THREE.SphereGeometry(1, 18, 14);
const SPH_LO = new THREE.SphereGeometry(1, 10, 8);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1);
const CONE = new THREE.ConeGeometry(1, 1, 10, 1);
const ROCK = new THREE.IcosahedronGeometry(1, 0);
const ROCK1 = new THREE.IcosahedronGeometry(1, 1);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const matCache = new Map();

// Material (cache por cor/opções). emi = cor do brilho; flat = facetado (pedra).
export function M(color, o = {}) {
  const key = `${color}|${o.rough ?? 0.6}|${o.metal ?? 0}|${o.emi ?? 0}|${o.ei ?? 1}|${o.flat ? 1 : 0}|${o.op ?? 1}`;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.6, metalness: o.metal ?? 0, flatShading: !!o.flat,
    // Sem brilho pedido: um brilho próprio bem fraco da própria cor (o pet não some nas salas escuras).
    emissive: o.emi ? new THREE.Color(o.emi) : new THREE.Color(color), emissiveIntensity: o.emi ? (o.ei ?? 1) : 0.14,
    transparent: (o.op ?? 1) < 1, opacity: o.op ?? 1, depthWrite: (o.op ?? 1) >= 1,
  });
  matCache.set(key, m);
  return m;
}
const glowMat = (c, ei = 2.2) => M(c, { emi: c, ei, rough: 0.3 });

function mesh(geo, mat, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  parent.add(m);
  return m;
}
// Elipsoide: raios (rx, ry, rz) no ponto (x, y, z).
export function ell(parent, mat, rx, ry, rz, x = 0, y = 0, z = 0, rx0 = 0, ry0 = 0, rz0 = 0, lo = false) {
  const m = mesh(lo ? SPH_LO : SPH, mat, parent);
  m.scale.set(rx, ry, rz); m.position.set(x, y, z); m.rotation.set(rx0, ry0, rz0);
  return m;
}
// Cone (ponta para +y) de raio r e altura h; base no ponto (x, y, z) depois de girar.
export function cone(parent, mat, r, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.set(rx, ry, rz);
  const m = mesh(CONE, mat, g);
  m.scale.set(r, h, r); m.position.y = h / 2;
  parent.add(g);
  return g;
}
export function box(parent, mat, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = mesh(BOX, mat, parent);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  return m;
}
export function rock(parent, mat, sx, sy, sz, x = 0, y = 0, z = 0, smooth = false) {
  const m = mesh(smooth ? ROCK1 : ROCK, mat, parent);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.rotation.set(Math.random() * 0.6, Math.random() * 6, Math.random() * 0.6);
  return m;
}
// Membro afunilado que desce (-y) a partir do pivô: devolve { pivot, end } (end = ponta, para encadear).
export function limb(parent, mat, len, r1, r2, x = 0, y = 0, z = 0) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  const c = mesh(new THREE.CylinderGeometry(r2, r1, len, 12, 1), mat, pivot);
  c.position.y = -len / 2;
  ell(pivot, mat, r1 * 1.08, r1 * 1.08, r1 * 1.08, 0, 0, 0);
  const end = new THREE.Group();
  end.position.y = -len;
  pivot.add(end);
  return { pivot, end };
}
// Brilho (sprite aditivo) — olhos, runas, aura.
export function glow(parent, color, size, x = 0, y = 0, z = 0, op = 0.9) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
  s.scale.setScalar(size); s.position.set(x, y, z);
  s.userData.noLight = true;
  parent.add(s);
  return s;
}

function eyes(head, color, size, x, y, z, rig, slit = false) {
  for (const sx of [-1, 1]) {
    const e = ell(head, glowMat(color, 2.6), size * (slit ? 0.55 : 0.8), size * (slit ? 1 : 0.8), size * 0.5, sx * x, y, z, 0, sx * 0.35, 0);
    if (slit) ell(head, M(0x050505, { rough: 0.2 }), size * 0.16, size * 0.85, size * 0.2, sx * x * 1.02, y, z + size * 0.32, 0, sx * 0.35, 0);
    const gl = glow(head, color, size * 5.5, sx * x * 1.1, y, z + size * 0.4, 0.55);
    rig.eyeGlows.push(gl);
  }
}

// ======================= QUADRÚPEDE =======================
// o = configuração (veja os pets em petmodels.js). Devolve o rig para animar.
export function quad(o) {
  const root = new THREE.Group();
  const rig = { root, kind: 'quad', legs: [], tail: [], tails: [], wings: [], eyeGlows: [], glows: [], spin: [], fly: !!o.fly, cfg: o };
  const L = o.len, H = o.h, W = o.w, legL = o.legL, frontL = o.frontL ?? legL;
  const hipY = legL, bodyY = hipY + H * 0.25;
  const body = new THREE.Group();
  body.position.y = bodyY;
  root.add(body);
  rig.body = body; rig.baseY = bodyY;
  const skin = M(o.color, { rough: o.rough ?? 0.65, metal: o.metal ?? 0, flat: o.flat });
  const belly = M(o.belly ?? o.color, { rough: 0.75, flat: o.flat });
  // Tronco: peito (mais largo), barriga e quadril.
  ell(body, skin, W * (o.chest ?? 1.08), H * 0.62, L * 0.36, 0, H * 0.05, L * 0.22);
  ell(body, skin, W * 0.95, H * 0.55, L * 0.42, 0, 0, -L * 0.02);
  ell(body, skin, W * 0.9, H * 0.52, L * 0.3, 0, H * 0.02, -L * 0.3);
  ell(body, belly, W * 0.75, H * 0.35, L * 0.42, 0, -H * 0.22, 0.02);
  if (o.stripes) for (let i = 0; i < o.stripes.n; i++) {
    const z = -L * 0.35 + (i / (o.stripes.n - 1)) * L * 0.6;
    ell(body, M(o.stripes.color, { rough: 0.7 }), W * 1.0, H * 0.12, L * 0.035, 0, H * 0.28, z, 0.3, 0, 0);
  }
  // Pescoço + cabeça.
  const neck = new THREE.Group();
  neck.position.set(0, H * 0.35, L * 0.42);
  body.add(neck);
  ell(neck, skin, W * 0.5, H * 0.45, (o.neck ?? 0.3) * 0.7, 0, H * 0.1, 0.05, -0.5, 0, 0);
  const head = new THREE.Group();
  const hs = o.head;
  head.position.set(0, H * 0.32 + (o.neck ?? 0.3) * 0.4, (o.neck ?? 0.3) * 0.55);
  neck.add(head);
  rig.neck = neck; rig.head = head;
  const hm = M(o.headColor ?? o.color, { rough: o.rough ?? 0.65, flat: o.flat, metal: o.metal ?? 0 });
  ell(head, hm, hs * 0.95, hs * 0.85, hs * 0.95, 0, 0, 0);
  if (o.brow) ell(head, hm, hs * 0.9, hs * 0.28, hs * 0.5, 0, hs * 0.45, hs * 0.35, 0.3, 0, 0);
  const jaw = new THREE.Group();
  rig.jaw = jaw;
  if (o.beak) { // grifo: bico de águia em gancho
    const bm = M(o.beak, { rough: 0.35, metal: 0.2 });
    cone(head, bm, hs * 0.38, hs * 1.15, 0, hs * 0.05, hs * 0.6, Math.PI / 2 + 0.25, 0, 0);
    cone(head, bm, hs * 0.18, hs * 0.45, 0, -hs * 0.18, hs * 1.55, Math.PI + 0.2, 0, 0);
    jaw.position.set(0, -hs * 0.2, hs * 0.55);
    head.add(jaw);
    cone(jaw, bm, hs * 0.26, hs * 0.8, 0, 0, 0, Math.PI / 2 + 0.05, 0, 0);
    if (o.crest) for (let i = 0; i < 5; i++) cone(head, M(o.crest, { rough: 0.6 }), hs * 0.12, hs * (0.8 + i * 0.1), (i - 2) * hs * 0.12, hs * 0.5, -hs * 0.3, -0.9 - Math.abs(i - 2) * 0.1, 0, (i - 2) * 0.15);
  } else {
    const sn = o.snout ?? 0.8, sw = o.snoutW ?? 0.55;
    ell(head, hm, hs * sw, hs * 0.42, hs * sn, 0, -hs * 0.12, hs * (0.55 + sn * 0.45));
    ell(head, M(0x151515, { rough: 0.3 }), hs * 0.18, hs * 0.13, hs * 0.12, 0, -hs * 0.02, hs * (0.6 + sn * 1.35)); // nariz
    jaw.position.set(0, -hs * 0.36, hs * 0.35);
    head.add(jaw);
    ell(jaw, hm, hs * sw * 0.85, hs * 0.18, hs * sn * 0.9, 0, -hs * 0.02, hs * (0.2 + sn * 0.45));
    const mouth = M(0x3a0d12, { rough: 0.5 });
    ell(jaw, mouth, hs * sw * 0.7, hs * 0.08, hs * sn * 0.75, 0, hs * 0.1, hs * (0.2 + sn * 0.45));
    if (o.teeth !== false) {
      const tm = M(0xf2ead6, { rough: 0.35 });
      for (const sx of [-1, 1]) {
        cone(head, tm, hs * 0.07, hs * 0.28, sx * hs * sw * 0.55, -hs * 0.32, hs * (0.35 + sn * 1.05), Math.PI, 0, 0); // presas de cima
        cone(jaw, tm, hs * 0.06, hs * 0.2, sx * hs * sw * 0.5, hs * 0.05, hs * (0.15 + sn * 0.95), 0, 0, 0);
      }
    }
    if (o.tusks) for (const sx of [-1, 1]) {
      const t = cone(jaw, M(o.tusks.color, { rough: 0.3, metal: o.tusks.metal ?? 0 }), hs * 0.11, hs * o.tusks.len, sx * hs * sw * 0.75, hs * 0.05, hs * (0.3 + sn * 0.9), -0.35, 0, sx * -0.45);
      t.children[0].scale.x *= 0.9;
    }
  }
  eyes(head, o.eyes ?? 0xffc040, hs * 0.16, hs * 0.42, hs * 0.18, hs * 0.72, rig, o.slit);
  // Orelhas.
  const em = M(o.earColor ?? o.headColor ?? o.color, { rough: 0.7, flat: o.flat });
  if (o.ears === 'pointy' || o.ears === 'tuft' || o.ears === 'big') {
    const eh = o.ears === 'big' ? 1.1 : 0.75;
    for (const sx of [-1, 1]) {
      const ear = cone(head, em, hs * 0.24, hs * eh, sx * hs * 0.48, hs * 0.55, -hs * 0.05, -0.25, 0, sx * -0.35);
      ear.children[0].scale.z *= 0.45;
      rig.ears = rig.ears || []; rig.ears.push(ear);
      if (o.ears === 'tuft') cone(ear, M(0x1a1a1a), hs * 0.05, hs * 0.45, 0, hs * eh, 0, 0, 0, 0);
    }
  } else if (o.ears === 'round') {
    for (const sx of [-1, 1]) ell(head, em, hs * 0.22, hs * 0.24, hs * 0.1, sx * hs * 0.62, hs * 0.55, -hs * 0.1);
  }
  // Chifres.
  for (const h of o.horns || []) {
    const hm2 = M(h.color, { rough: 0.35, metal: h.metal ?? 0, emi: h.emi, ei: 1.4 });
    for (const sx of [-1, 1]) {
      if (h.type === 'curve') {
        let p = head, ang = -0.7;
        for (let i = 0; i < 5; i++) {
          const seg = cone(p, hm2, hs * 0.16 * (1 - i * 0.16), hs * 0.32, i === 0 ? sx * hs * 0.4 : 0, i === 0 ? hs * 0.55 : hs * 0.28, i === 0 ? -hs * 0.1 : 0, ang, 0, sx * -0.45);
          p = seg; ang = -0.35;
        }
      } else {
        cone(head, hm2, hs * (h.r ?? 0.14), hs * (h.len ?? 0.9), sx * hs * (h.x ?? 0.35), hs * 0.6, -hs * 0.15, -(h.back ?? 0.7), 0, sx * -(h.out ?? 0.3));
      }
    }
  }
  if (o.crown) for (let i = 0; i < 5; i++) cone(head, glowMat(o.crown, 1.6), hs * 0.07, hs * (0.35 + (i === 2 ? 0.2 : 0)), (i - 2) * hs * 0.2, hs * 0.78, -hs * 0.05, -0.15, 0, (i - 2) * -0.2);
  // Juba / crista de espinhos.
  if (o.mane) {
    const mm = M(o.mane.color, { rough: 0.8, emi: o.mane.emi, ei: o.mane.ei ?? 1.2 });
    for (let i = 0; i < o.mane.n; i++) {
      const a = (i / (o.mane.n - 1) - 0.5) * 2.6;
      const sp = cone(neck, mm, H * 0.13, H * o.mane.len * (0.8 + Math.random() * 0.4), Math.sin(a) * W * 0.45, H * 0.3 + Math.cos(a) * H * 0.18, -0.05 - Math.random() * 0.1, -1.6 + Math.random() * 0.3, 0, a * 0.5);
      rig.spin.push(sp);
    }
  }
  if (o.spikes) {
    const sm = M(o.spikes.color, { rough: 0.35, metal: o.spikes.metal ?? 0, emi: o.spikes.emi, ei: 1.5 });
    for (let i = 0; i < o.spikes.n; i++) {
      const z = L * 0.35 - (i / Math.max(1, o.spikes.n - 1)) * L * 0.75;
      cone(body, sm, H * 0.08, H * o.spikes.len * (1 - Math.abs(i / o.spikes.n - 0.35) * 0.6), 0, H * 0.5, z, -0.35, 0, 0);
    }
  }
  if (o.quills) { // porco-espinho: espinhos em leque nas costas
    const qm = M(o.quills.color, { rough: 0.5 }), tm = M(o.quills.tip, { rough: 0.4, emi: o.quills.emi, ei: 1.6 });
    for (let i = 0; i < o.quills.n; i++) {
      const a = Math.random() * Math.PI * 0.9 - Math.PI * 0.45, b = Math.random();
      const g = cone(body, qm, H * 0.035, H * o.quills.len * (0.7 + Math.random() * 0.5), Math.sin(a) * W * 0.7, H * 0.25 + Math.cos(a) * H * 0.3, L * (0.3 - b * 0.7), -0.55 - b * 0.7, 0, -a * 0.9);
      cone(g, tm, H * 0.03, H * 0.12, 0, H * o.quills.len * 0.75, 0);
    }
  }
  if (o.scales) { // pangolim: placas sobrepostas
    const sm = M(o.scales.color, { rough: 0.3, metal: o.scales.metal ?? 0.7 });
    for (let r = 0; r < o.scales.rows; r++) {
      const z = L * 0.4 - (r / (o.scales.rows - 1)) * L * 0.85;
      for (let k = -2; k <= 2; k++) {
        const a = k * 0.42;
        const pl = ell(body, sm, W * 0.32, H * 0.08, L * 0.12, Math.sin(a) * W * 0.85, H * 0.15 + Math.cos(a) * H * 0.45, z, -0.25 + Math.cos(a) * 0.1, 0, -a);
        if (o.scales.edge) ell(pl, glowMat(o.scales.edge, 1.4), 0.8, 0.3, 0.12, 0, 0, -0.9);
      }
    }
  }
  if (o.plates) { // armadura de placas nas costas
    const pm = M(o.plates.color, { rough: 0.3, metal: 0.85 });
    for (let i = 0; i < o.plates.n; i++) {
      const z = L * 0.32 - (i / Math.max(1, o.plates.n - 1)) * L * 0.65;
      ell(body, pm, W * 1.02, H * 0.2, L * 0.13, 0, H * 0.4, z, -0.2, 0, 0);
      if (o.plates.rivet) for (const sx of [-1, 1]) ell(body, M(o.plates.rivet, { metal: 0.9, rough: 0.25 }), H * 0.05, H * 0.05, H * 0.05, sx * W * 0.7, H * 0.5, z, 0, 0, 0, true);
    }
  }
  if (o.collar) {
    const cm = M(o.collar.color, { rough: 0.3, metal: 0.85 });
    const t = mesh(new THREE.TorusGeometry(W * 0.62, W * 0.12, 8, 20), cm, neck);
    t.position.set(0, H * 0.12, 0.05); t.rotation.x = Math.PI / 2 - 0.5;
    if (o.collar.gem) { const gm = ell(neck, glowMat(o.collar.gem, 2), W * 0.13, W * 0.13, W * 0.1, 0, -W * 0.25, W * 0.55); rig.glows.push(gm); }
    if (o.collar.spikes) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; cone(t, cm, W * 0.06, W * 0.28, Math.cos(a) * W * 0.62, Math.sin(a) * W * 0.62, 0, 0, 0, a - Math.PI / 2); }
  }
  if (o.runes) { // runas que brilham nos lados
    const rm = glowMat(o.runes, 2.4);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const r = box(body, rm, 0.02, H * (0.18 + (i % 2) * 0.1), L * 0.04, sx * W * 0.93, H * 0.05, L * (0.15 - i * 0.18), 0, 0, i % 2 ? 0.5 : -0.4);
      rig.glows.push(r);
    }
  }
  // Pernas.
  const legM = M(o.legColor ?? o.color, { rough: o.rough ?? 0.65, flat: o.flat, metal: o.metal ?? 0 });
  const pawM = M(o.paw ?? o.legColor ?? o.color, { rough: 0.6, flat: o.flat });
  const clawM = M(o.claw ?? 0x1c1a18, { rough: 0.3, emi: o.clawEmi, ei: 1.5 });
  for (const [sx, front] of [[-1, true], [1, true], [-1, false], [1, false]]) {
    const ll = front ? frontL : legL;
    const lr = o.legR * (front ? (o.frontR ?? 1) : 1);
    const z = front ? L * 0.3 : -L * 0.32;
    const up = limb(body, legM, ll * 0.52, lr * 1.25, lr * 0.85, sx * W * 0.62, -H * 0.05 + (ll - legL) * 0.1, z);
    up.pivot.position.y = ll - bodyY + (front ? (o.tilt || 0) * L * 0.3 : 0); // a perna chega no chão
    // Coxa / ombro musculoso (gira junto com a perna).
    ell(up.pivot, legM, lr * (front ? 1.9 : 2.2) * (o.thigh ?? 1), ll * 0.34, lr * (front ? 2.0 : 2.5) * (o.thigh ?? 1), 0, -ll * 0.14, front ? lr * 0.2 : -lr * 0.3);
    const low = limb(up.end, legM, ll * 0.5, lr * 0.85, lr * 0.7);
    const paw = ell(low.end, pawM, lr * 1.15, lr * 0.55, lr * 1.45, 0, 0, lr * 0.4);
    paw.position.y = lr * 0.1;
    if (o.claws !== false) for (let c = -1; c <= 1; c++) cone(low.end, clawM, lr * 0.18, lr * 0.75, c * lr * 0.45, 0.02, lr * 1.55, Math.PI / 2 + 0.25, 0, 0);
    if (o.hooves) ell(low.end, M(0x2a2622, { rough: 0.5 }), lr * 1.0, lr * 0.4, lr * 1.0, 0, lr * 0.15, lr * 0.2);
    if (o.legArmor) { const a = ell(up.pivot, M(o.legArmor, { metal: 0.85, rough: 0.3 }), lr * 1.45, ll * 0.2, lr * 1.4, 0, -ll * 0.15, 0); a.rotation.x = 0.1; }
    rig.legs.push({ hip: up.pivot, knee: low.pivot, side: sx, front, len: ll, rest: o.tilt || 0 });
  }
  if (o.tilt) { body.rotation.x = -o.tilt; rig.tilt = o.tilt; }
  // Cauda (corrente de segmentos para balançar).
  const T = o.tail;
  if (T) {
    const n = T.n ?? 1;
    for (let k = 0; k < n; k++) {
      const chain = [];
      let p = new THREE.Group();
      p.position.set(0, H * 0.25, -L * 0.45);
      const base = { bushy: -0.2, thin: 0.25, fox: 0.75, club: 0.05, flame: 0.15, blade: 0.35 }[T.type] ?? 0.3;
      p.rotation.set(base + (T.lift ?? 0), n > 1 ? (k / (n - 1) - 0.5) * 1.3 : 0, 0);
      body.add(p);
      const segs = (T.type === 'bushy' || T.type === 'fox') ? 10 : (T.segs ?? 6);
      const tm = M(T.color ?? o.color, { rough: 0.7, flat: o.flat, emi: T.emi, ei: 0.6 });
      for (let i = 0; i < segs; i++) {
        const k2 = i / segs, len = T.len / segs;
        const r = T.type === 'bushy' || T.type === 'fox' ? T.r * (0.6 + Math.sin(k2 * Math.PI) * 0.9) : T.r * (1 - k2 * 0.75);
        const seg = new THREE.Group();
        seg.position.z = i === 0 ? 0 : -len;
        p.add(seg);
        ell(seg, i >= segs - (T.type === 'fox' || T.type === 'bushy' ? 3 : 2) && T.tip ? M(T.tip, { emi: T.tipEmi, ei: 1.8, rough: 0.6 }) : tm, r, r * 0.95, len * 1.25, 0, 0, -len * 0.5);
        chain.push(seg);
        p = seg;
      }
      if (T.type === 'club') { const cm = M(T.clubColor ?? 0x55504a, { metal: 0.6, rough: 0.3 }); rock(p, cm, T.r * 2.2, T.r * 2.2, T.r * 2.2, 0, 0, -T.len / segs); for (let i = 0; i < 6; i++) cone(p, cm, T.r * 0.4, T.r * 1.4, 0, 0, -T.len / segs, Math.random() * 6, Math.random() * 6, 0); }
      if (T.type === 'blade') cone(p, M(T.tip ?? 0xd0d0d0, { metal: 0.8, rough: 0.2, emi: T.tipEmi, ei: 2 }), T.r * 1.2, T.r * 4, 0, 0, -T.len / segs, -Math.PI / 2, 0, 0);
      if (T.type === 'flame' || T.tipFx) { const g = glow(p, T.tipFx ?? 0xff7a2a, T.r * 7, 0, 0, -T.len / segs, 0.85); rig.glows.push(g); }
      rig.tails.push(chain);
    }
    rig.tail = rig.tails[0];
  }
  // Asas.
  if (o.wings) addWings(rig, body, o.wings, W, H, L);
  if (o.aura) addAura(rig, o.aura, H + legL);
  return rig;
}

// Asas (penas ou pele). Pivô no ombro; pets.js gira rotation.z para bater.
function addWings(rig, body, w, W, H, L) {
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * W * 0.55, H * 0.45, L * (w.z ?? 0.12));
    body.add(pivot);
    const arm = new THREE.Group();
    arm.rotation.z = sx * -0.15;
    pivot.add(arm);
    const span = w.span, bm = M(w.color, { rough: 0.7, emi: w.emi, ei: 0.7 }), b2 = M(w.color2 ?? w.color, { rough: 0.7, emi: w.emi2, ei: 1.2 });
    // Osso do braço da asa.
    const bone = mesh(CYL, bm, arm);
    bone.scale.set(span * 0.045, span * 0.55, span * 0.045);
    bone.rotation.z = sx * Math.PI / 2; bone.position.x = sx * span * 0.27;
    if (w.type === 'membrane') {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(span * 0.55, 0.02);
      sh.quadraticCurveTo(span * 0.85, -span * 0.05, span, -span * 0.1);
      sh.quadraticCurveTo(span * 0.8, -span * 0.25, span * 0.7, -span * 0.48);
      sh.quadraticCurveTo(span * 0.55, -span * 0.35, span * 0.42, -span * 0.55);
      sh.quadraticCurveTo(span * 0.3, -span * 0.35, span * 0.15, -span * 0.45);
      sh.quadraticCurveTo(span * 0.08, -span * 0.25, 0, -span * 0.18);
      const mem = mesh(new THREE.ShapeGeometry(sh, 8), new THREE.MeshStandardMaterial({ color: w.color2 ?? w.color, side: THREE.DoubleSide, roughness: 0.75,
        emissive: new THREE.Color(w.emi2 ?? 0), emissiveIntensity: w.emi2 ? 0.8 : 0 }), arm);
      mem.rotation.x = -Math.PI / 2;
      mem.scale.x = sx;
      for (const [fx, fz] of [[0.72, 0.48], [0.42, 0.55], [0.15, 0.45]]) {
        const f = mesh(CYL, bm, arm);
        const len = Math.hypot(fx * span - span * 0.55, fz * span);
        f.scale.set(span * 0.02, len, span * 0.02);
        f.position.set(sx * (span * 0.55 + fx * span) / 2, 0, (fz * span) / 2);
        f.rotation.set(0, 0, 0); f.rotation.z = sx * Math.PI / 2; f.rotation.y = sx * -Math.atan2(fz * span, fx * span - span * 0.55);
      }
      cone(arm, M(0x1a1a1a, { rough: 0.3 }), span * 0.03, span * 0.12, sx * span * 0.55, 0, 0, 0, 0, sx * -Math.PI / 2);
    } else {
      // Penas: três camadas (cobertura, secundárias, primárias compridas na ponta).
      const n = w.n ?? 9;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        const len = span * (0.32 + k * 0.38) * (w.long ?? 1);
        const f = ell(arm, k > 0.6 ? b2 : bm, span * 0.085, span * 0.016, len * 0.5, sx * span * (0.08 + k * 0.85), -0.01 * i, len * 0.42, 0, sx * (-0.15 + k * 0.55), 0);
        f.position.z = -len * 0.42; f.rotation.y = sx * (0.1 - k * 0.5);
      }
      for (let i = 0; i < n - 2; i++) {
        const k = i / (n - 3);
        ell(arm, bm, span * 0.1, span * 0.025, span * 0.17, sx * span * (0.06 + k * 0.6), 0.02, -span * 0.08, 0, sx * -0.1, 0);
      }
    }
    if (w.edge) { const e = mesh(CYL, glowMat(w.edge, 1.6), arm); e.scale.set(span * 0.02, span * 0.95, span * 0.02); e.rotation.z = sx * Math.PI / 2; e.position.set(sx * span * 0.5, 0.03, 0.02); rig.glows.push(e); }
    rig.wings.push({ pivot, side: sx });
  }
}

// Aura do ápice: anel de luz no chão + partículas que sobem (animadas no pets.js).
function addAura(rig, color, h) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  g.add(ring);
  const motes = [];
  for (let i = 0; i < 10; i++) { const s = glow(g, color, 0.35, 0, 0, 0, 0.8); s.userData.ph = Math.random(); s.userData.a = Math.random() * 6.28; motes.push(s); }
  g.userData = { ring, motes, h };
  rig.root.add(g);
  rig.aura = g;
}

// ======================= AVE =======================
export function bird(o) {
  const root = new THREE.Group();
  const rig = { root, kind: 'bird', legs: [], tail: [], tails: [], wings: [], eyeGlows: [], glows: [], spin: [], fly: true, cfg: o };
  const S = o.size;
  const body = new THREE.Group();
  body.position.y = S * 1.2;
  root.add(body);
  rig.body = body; rig.baseY = S * 1.2;
  const pm = M(o.color, { rough: 0.7, metal: o.metal ?? 0 }), cm = M(o.chest ?? o.color, { rough: 0.75, metal: o.metal ?? 0 });
  ell(body, pm, S * 0.42, S * 0.4, S * 0.62, 0, 0, 0);
  ell(body, cm, S * 0.36, S * 0.38, S * 0.4, 0, -S * 0.06, S * 0.22);
  if (o.armor) { // placas de metal no peito/costas (corvo de ferro)
    const am = M(o.armor, { metal: 0.9, rough: 0.28 });
    for (let i = 0; i < 4; i++) ell(body, am, S * (0.4 - i * 0.03), S * 0.1, S * 0.2, 0, S * 0.32 - i * 0.02, S * (0.25 - i * 0.22), -0.25, 0, 0);
    if (o.armorChest) ell(body, am, S * 0.33, S * 0.3, S * 0.12, 0, -S * 0.05, S * 0.52, 0.2, 0, 0);
  }
  const head = new THREE.Group();
  head.position.set(0, S * 0.32, S * 0.55);
  body.add(head);
  rig.head = head; rig.neck = head;
  const hs = S * (o.head ?? 0.34);
  ell(head, M(o.headColor ?? o.color, { rough: 0.7 }), hs, hs * 0.95, hs * 1.05, 0, 0, 0);
  if (o.face) ell(head, M(o.face, { rough: 0.8 }), hs * 0.85, hs * 0.8, hs * 0.5, 0, -hs * 0.05, hs * 0.55); // disco facial (coruja)
  if (o.mask) ell(head, M(o.mask, { rough: 0.5 }), hs * 1.02, hs * 0.32, hs * 0.85, 0, hs * 0.18, hs * 0.2); // máscara ninja (falcão)
  const bm = M(o.beak ?? 0x2a2a2a, { rough: 0.3, metal: o.beakMetal ?? 0.2 });
  const bl = o.beakLen ?? 0.9;
  cone(head, bm, hs * 0.32, hs * bl, 0, 0, hs * 0.75, Math.PI / 2, 0, 0);
  cone(head, bm, hs * 0.14, hs * 0.35, 0, -hs * 0.08, hs * (0.75 + bl * 0.95), Math.PI * 0.85, 0, 0);
  rig.jaw = new THREE.Group(); rig.jaw.position.set(0, -hs * 0.2, hs * 0.7); head.add(rig.jaw);
  cone(rig.jaw, bm, hs * 0.2, hs * bl * 0.7, 0, 0, 0, Math.PI / 2, 0, 0);
  eyes(head, o.eyes ?? 0xffd040, hs * (o.eyeSize ?? 0.2), hs * 0.45, hs * 0.18, hs * 0.62, rig);
  if (o.tufts) for (const sx of [-1, 1]) { const t = cone(head, pm, hs * 0.16, hs * 0.75, sx * hs * 0.55, hs * 0.6, -hs * 0.1, -0.3, 0, sx * -0.4); t.children[0].scale.z *= 0.4; }
  if (o.crest) for (let i = 0; i < 4; i++) cone(head, M(o.crest, { rough: 0.6, emi: o.crestEmi, ei: 1.4 }), hs * 0.12, hs * (0.9 + i * 0.1), 0, hs * 0.55, -hs * (0.1 + i * 0.25), -1.1 - i * 0.15, 0, 0);
  if (o.scarf) { // faixa ninja esvoaçando
    const sm = M(o.scarf, { rough: 0.8 });
    const t = mesh(new THREE.TorusGeometry(hs * 0.95, hs * 0.13, 6, 16), sm, head); t.rotation.x = Math.PI / 2; t.position.y = hs * 0.25;
    for (const sx of [-1, 1]) { const r = ell(head, sm, hs * 0.12, hs * 0.04, hs * 0.75, sx * hs * 0.2, hs * 0.2, -hs * 1.6, 0.3, sx * 0.25, 0); rig.spin.push(r); }
  }
  // Cauda em leque.
  const tail = new THREE.Group(); tail.position.set(0, S * 0.05, -S * 0.55); body.add(tail);
  for (let i = 0; i < (o.tailN ?? 7); i++) {
    const a = (i / ((o.tailN ?? 7) - 1) - 0.5) * (o.tailSpread ?? 0.9);
    ell(tail, i % 2 ? pm : M(o.color2 ?? o.color, { rough: 0.7, emi: o.tailEmi, ei: 1 }), S * 0.07, S * 0.02, S * (o.tailLen ?? 0.45), Math.sin(a) * S * 0.3, 0, -S * (o.tailLen ?? 0.45) * 0.9, 0.15, a, 0);
  }
  rig.tail = [tail];
  // Pernas curtas com garras.
  const lm = M(o.legs ?? 0x3a3020, { rough: 0.5 }), tm = M(o.talon ?? 0x111111, { rough: 0.3, metal: 0.4 });
  for (const sx of [-1, 1]) {
    const up = limb(body, lm, S * 0.35, S * 0.06, S * 0.05, sx * S * 0.18, -S * 0.3, S * 0.05);
    for (let c = -1; c <= 1; c++) cone(up.end, tm, S * 0.025, S * 0.2, c * S * 0.05, 0, S * 0.02, Math.PI / 2 + 0.6, c * 0.4, 0);
    cone(up.end, tm, S * 0.025, S * 0.16, 0, 0, -S * 0.02, -Math.PI / 2 - 0.6, 0, 0);
    rig.legs.push({ hip: up.pivot, knee: up.pivot, side: sx, front: true, len: S * 0.35, bird: true });
  }
  addWings(rig, body, { type: 'feather', span: S * (o.span ?? 1.5), color: o.color, color2: o.color2, n: 10, emi: o.wingEmi, emi2: o.wingEmi2, edge: o.wingEdge, long: o.long }, S * 0.7, S * 0.6, S * 0.4);
  if (o.aura) addAura(rig, o.aura, S * 1.6);
  return rig;
}

// ======================= GOLEM (bípede de pedra) =======================
export function golem(o) {
  const root = new THREE.Group();
  const rig = { root, kind: 'golem', legs: [], tail: [], tails: [], wings: [], arms: [], eyeGlows: [], glows: [], spin: [], cfg: o };
  const S = o.size;
  const stone = M(o.color, { rough: 0.85, flat: true }), dark = M(o.color2 ?? o.color, { rough: 0.9, flat: true });
  const body = new THREE.Group(); body.position.y = S * 1.05; root.add(body);
  rig.body = body; rig.baseY = S * 1.05;
  rock(body, stone, S * 0.62, S * 0.55, S * 0.45, 0, S * 0.25, 0, true);
  rock(body, dark, S * 0.45, S * 0.35, S * 0.38, 0, -S * 0.2, 0, true);
  // Núcleo de runa no peito.
  const core = ell(body, glowMat(o.rune, 2.8), S * 0.14, S * 0.14, S * 0.08, 0, S * 0.3, S * 0.42);
  rig.glows.push(core); glow(body, o.rune, S * 1.2, 0, S * 0.3, S * 0.5, 0.7);
  for (let i = 0; i < (o.runeLines ?? 4); i++) { const r = box(body, glowMat(o.rune, 2.2), S * 0.03, S * 0.25, S * 0.02, (i - 1.5) * S * 0.25, S * (0.05 + (i % 2) * 0.2), S * 0.43, 0, 0, i % 2 ? 0.6 : -0.6); rig.glows.push(r); }
  if (o.moss) for (let i = 0; i < 6; i++) rock(body, M(o.moss, { rough: 1, flat: true }), S * 0.18, S * 0.06, S * 0.16, (Math.random() - 0.5) * S * 0.8, S * 0.62, (Math.random() - 0.5) * S * 0.5);
  if (o.crystals) for (let i = 0; i < o.crystals; i++) { const c = cone(body, glowMat(o.rune, 1.6), S * 0.08, S * (0.35 + Math.random() * 0.35), (i % 2 ? 1 : -1) * S * (0.35 + Math.random() * 0.25), S * 0.62, (Math.random() - 0.5) * S * 0.3, (Math.random() - 0.5) * 0.6, 0, (i % 2 ? -1 : 1) * (0.3 + Math.random() * 0.4)); rig.spin.push(c); }
  const head = new THREE.Group(); head.position.set(0, S * 0.72, S * 0.12); body.add(head);
  rig.head = head; rig.neck = head;
  rock(head, stone, S * 0.26, S * 0.22, S * 0.24, 0, 0, 0, true);
  box(head, dark, S * 0.46, S * 0.08, S * 0.3, 0, S * 0.12, S * 0.06);
  eyes(head, o.eyes ?? o.rune, S * 0.06, S * 0.11, S * 0.02, S * 0.2, rig);
  rig.jaw = new THREE.Group(); head.add(rig.jaw);
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * S * 0.72, S * 0.45, 0); body.add(sh);
    rock(sh, stone, S * 0.32, S * 0.28, S * 0.3, 0, 0, 0);
    const up = limb(sh, dark, S * 0.5, S * 0.17, S * 0.15, 0, -S * 0.1, 0);
    const low = limb(up.end, stone, S * 0.5, S * 0.18, S * 0.22);
    rock(low.end, stone, S * 0.3, S * 0.27, S * 0.3, 0, -S * 0.08, 0);
    for (let i = 0; i < 3; i++) box(low.end, glowMat(o.rune, 1.6), S * 0.05, S * 0.02, S * 0.2, (i - 1) * S * 0.12, -S * 0.02, S * 0.18);
    rig.arms.push({ shoulder: sh, elbow: low.pivot, side: sx });
    const leg = limb(body, dark, S * 0.42, S * 0.19, S * 0.17, sx * S * 0.3, -S * 0.45, 0);
    const shin = limb(leg.end, stone, S * 0.32, S * 0.2, S * 0.24);
    rock(shin.end, stone, S * 0.26, S * 0.12, S * 0.32, 0, 0.02, S * 0.06);
    rig.legs.push({ hip: leg.pivot, knee: shin.pivot, side: sx, front: false, len: S * 0.74, biped: true });
  }
  if (o.aura) addAura(rig, o.aura, S * 2);
  return rig;
}

// ======================= ESCORPIÃO =======================
export function scorpion(o) {
  const root = new THREE.Group();
  const rig = { root, kind: 'scorpion', legs: [], tail: [], tails: [], wings: [], claws: [], eyeGlows: [], glows: [], spin: [], cfg: o };
  const S = o.size;
  const shell = M(o.color, { rough: 0.28, metal: o.metal ?? 0.35 }), dark = M(o.color2 ?? 0x1a1410, { rough: 0.4, metal: 0.3 });
  const body = new THREE.Group(); body.position.y = S * 0.42; root.add(body);
  rig.body = body; rig.baseY = S * 0.42;
  ell(body, shell, S * 0.42, S * 0.17, S * 0.42, 0, 0, S * 0.2);
  for (let i = 0; i < 5; i++) ell(body, i % 2 ? shell : dark, S * (0.4 - i * 0.03), S * 0.16, S * 0.13, 0, 0.01 * i, -S * (0.12 + i * 0.17));
  if (o.edge) for (let i = 0; i < 5; i++) { const e = box(body, glowMat(o.edge, 1.8), S * (0.7 - i * 0.05), S * 0.015, S * 0.02, 0, S * 0.16, -S * (0.12 + i * 0.17) + S * 0.1); rig.glows.push(e); }
  const head = new THREE.Group(); head.position.set(0, S * 0.02, S * 0.58); body.add(head);
  rig.head = head; rig.neck = head; rig.jaw = new THREE.Group(); head.add(rig.jaw);
  eyes(head, o.eyes ?? 0xff3020, S * 0.05, S * 0.1, S * 0.12, S * 0.05, rig);
  if (o.crown) for (let i = 0; i < 5; i++) cone(head, glowMat(o.crown, 1.6), S * 0.03, S * (0.15 + (i === 2 ? 0.1 : 0)), (i - 2) * S * 0.08, S * 0.14, -S * 0.05, -0.2, 0, (i - 2) * -0.25);
  // 8 pernas finas.
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * S * 0.38, 0, S * (0.4 - i * 0.2)); body.add(hip);
    hip.rotation.set(0, sx * (0.3 - i * 0.25), sx * -1.0);
    const a = limb(hip, dark, S * 0.38, S * 0.04, S * 0.035);
    const b = limb(a.end, shell, S * 0.45, S * 0.035, S * 0.02);
    b.pivot.rotation.z = sx * 1.6;
    rig.legs.push({ hip, knee: b.pivot, side: sx, front: i < 2, len: S * 0.6, spider: true, i });
  }
  // Pinças.
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * S * 0.3, S * 0.02, S * 0.7); body.add(arm);
    arm.rotation.y = sx * 0.6;
    ell(arm, shell, S * 0.055, S * 0.05, S * 0.16, 0, 0, S * 0.12);
    const claw = new THREE.Group(); claw.position.z = S * 0.28; arm.add(claw);
    claw.rotation.y = sx * -0.9;
    ell(claw, shell, S * 0.11, S * 0.08, S * 0.15, 0, 0, S * 0.08);
    const f1 = cone(claw, shell, S * 0.045, S * 0.2, sx * S * 0.04, 0, S * 0.18, Math.PI / 2, 0, sx * 0.2);
    const f2 = cone(claw, dark, S * 0.035, S * 0.17, -sx * S * 0.04, 0, S * 0.18, Math.PI / 2, 0, -sx * 0.2);
    rig.claws.push({ arm, claw, f1, f2, side: sx });
  }
  // Cauda: 6 gomos subindo em arco + ferrão.
  let p = new THREE.Group(); p.position.set(0, S * 0.05, -S * 0.92); p.rotation.x = 1.0; body.add(p);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const seg = new THREE.Group(); seg.position.z = i === 0 ? 0 : -S * 0.2; seg.rotation.x = 0.42; p.add(seg);
    ell(seg, i % 2 ? shell : dark, S * (0.12 - i * 0.008), S * 0.1, S * 0.13, 0, 0, -S * 0.1);
    if (o.spikes) cone(seg, dark, S * 0.025, S * 0.1, 0, S * 0.09, -S * 0.1, -0.3, 0, 0);
    rig.tail.push(seg); p = seg;
  }
  const sting = new THREE.Group(); sting.position.z = -S * 0.22; p.add(sting);
  ell(sting, M(o.venomSac ?? 0x5a3a20, { rough: 0.3, emi: o.venom, ei: 0.8 }), S * 0.11, S * 0.11, S * 0.14, 0, 0, -S * 0.05);
  cone(sting, M(0x111111, { metal: 0.6, rough: 0.2 }), S * 0.04, S * 0.25, 0, -S * 0.02, -S * 0.14, 2.2, 0, 0);
  const vg = glow(sting, o.venom ?? 0x7dff4a, S * 0.7, 0, 0, -S * 0.05, 0.8); rig.glows.push(vg);
  rig.sting = sting;
  if (o.aura) addAura(rig, o.aura, S);
  return rig;
}

// ======================= LOUVA-A-DEUS =======================
export function mantis(o) {
  const root = new THREE.Group();
  const rig = { root, kind: 'mantis', legs: [], tail: [], tails: [], wings: [], arms: [], eyeGlows: [], glows: [], spin: [], cfg: o };
  const S = o.size;
  const sk = M(o.color, { rough: 0.45, metal: o.metal ?? 0.1 }), dk = M(o.color2 ?? o.color, { rough: 0.5 });
  const body = new THREE.Group(); body.position.y = S * 0.75; root.add(body);
  rig.body = body; rig.baseY = S * 0.75;
  // Abdômen comprido para trás, tórax em pé.
  ell(body, sk, S * 0.17, S * 0.15, S * 0.48, 0, -S * 0.05, -S * 0.45, 0.25, 0, 0);
  for (let i = 0; i < 4; i++) ell(body, dk, S * 0.17, S * 0.02, S * 0.05, 0, S * 0.08 - i * 0.03, -S * (0.25 + i * 0.16), 0.25, 0, 0);
  const thorax = new THREE.Group(); body.add(thorax); thorax.rotation.x = -0.9;
  ell(thorax, sk, S * 0.09, S * 0.09, S * 0.42, 0, 0, S * 0.3);
  const head = new THREE.Group(); head.position.set(0, S * 0.46, S * 0.5); body.add(head);
  rig.head = head; rig.neck = head; rig.jaw = new THREE.Group(); head.add(rig.jaw);
  ell(head, sk, S * 0.17, S * 0.12, S * 0.1, 0, 0, 0);
  cone(head, sk, S * 0.08, S * 0.18, 0, -S * 0.05, S * 0.02, Math.PI, 0, 0);
  for (const sx of [-1, 1]) { ell(head, glowMat(o.eyes ?? 0x7dff4a, 2), S * 0.08, S * 0.09, S * 0.07, sx * S * 0.15, S * 0.03, S * 0.02); rig.eyeGlows.push(glow(head, o.eyes ?? 0x7dff4a, S * 0.45, sx * S * 0.17, S * 0.03, S * 0.06, 0.5)); }
  for (const sx of [-1, 1]) { const an = cone(head, dk, S * 0.01, S * 0.4, sx * S * 0.04, S * 0.08, 0, -0.5, 0, sx * -0.4); rig.spin.push(an); }
  if (o.crown) for (let i = 0; i < 3; i++) cone(head, glowMat(o.crown, 1.8), S * 0.025, S * 0.16, (i - 1) * S * 0.07, S * 0.1, -S * 0.04, -0.3, 0, (i - 1) * -0.3);
  // Braços-lâmina.
  const bladeM = M(o.blade ?? 0xc8d0d8, { metal: 0.85, rough: 0.18, emi: o.bladeEmi, ei: 1.8 });
  for (const sx of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(sx * S * 0.1, S * 0.32, S * 0.42); body.add(sh);
    const up = limb(sh, sk, S * 0.38, S * 0.05, S * 0.045);
    up.pivot.rotation.x = -2.4; // braço sobe para a frente
    const fore = new THREE.Group(); up.end.add(fore); fore.rotation.x = -0.6; // lâmina dobrada para baixo
    const bl = cone(fore, bladeM, S * 0.06, S * 0.55, 0, 0, 0, 0, 0, 0);
    bl.children[0].scale.x *= 0.3;
    for (let i = 0; i < 4; i++) cone(fore, dk, S * 0.012, S * 0.06, 0, S * (0.1 + i * 0.1), S * 0.03, Math.PI / 2, 0, 0);
    rig.arms.push({ shoulder: up.pivot, elbow: fore, side: sx, blade: bl });
  }
  // 4 pernas finas.
  for (let i = 0; i < 2; i++) for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * S * 0.12, -S * 0.08, -S * (0.05 + i * 0.22)); body.add(hip);
    hip.rotation.z = sx * -0.9;
    const a = limb(hip, sk, S * 0.42, S * 0.03, S * 0.025);
    const b = limb(a.end, dk, S * 0.55, S * 0.025, S * 0.015);
    b.pivot.rotation.z = sx * 1.4;
    rig.legs.push({ hip, knee: b.pivot, side: sx, front: i === 0, len: S * 0.7, spider: true, i });
  }
  // Asas dobradas (meio transparentes) — abrem no golpe.
  for (const sx of [-1, 1]) {
    const pv = new THREE.Group(); pv.position.set(sx * S * 0.06, S * 0.12, -S * 0.05); body.add(pv);
    ell(pv, M(o.wing ?? 0x9fe0a0, { rough: 0.3, op: 0.55, emi: o.wingEmi, ei: 0.8 }), S * 0.1, S * 0.012, S * 0.5, sx * S * 0.04, 0, -S * 0.42, 0.25, sx * 0.08, 0);
    rig.wings.push({ pivot: pv, side: sx, folded: true });
  }
  if (o.cape) { const c = ell(body, M(o.cape, { rough: 0.8 }), S * 0.2, S * 0.02, S * 0.4, 0, S * 0.2, -S * 0.25, 0.5, 0, 0); rig.spin.push(c); }
  if (o.aura) addAura(rig, o.aura, S * 1.6);
  return rig;
}

// ======================= OTIMIZAÇÃO =======================
// Cada pet tem centenas de pecinhas; desenhar uma por uma pesa. Junta as peças de cada "osso" que mexe
// (corpo, cabeça, mandíbula, cada perna, cada gomo da cauda, asas, braços...) num só desenho por material.
// O resultado parece igual e o pet anima igual (os ossos continuam separados).
export function mergeRig(rig) {
  const bones = new Set([rig.root, rig.body, rig.neck, rig.head, rig.jaw, rig.sting].filter(Boolean));
  for (const l of rig.legs) { bones.add(l.hip); bones.add(l.knee); }
  for (const ch of rig.tails) ch.forEach((s) => bones.add(s));
  for (const s of rig.tail) bones.add(s);
  for (const w of rig.wings) bones.add(w.pivot);
  for (const a of rig.arms || []) { bones.add(a.shoulder); bones.add(a.elbow); }
  for (const c of rig.claws || []) { bones.add(c.arm); bones.add(c.claw); bones.add(c.f1); bones.add(c.f2); }
  if (rig.aura) bones.add(rig.aura);
  rig.root.updateMatrixWorld(true);
  const keep = new Set([...rig.glows, ...rig.eyeGlows]); // brilham sozinhos (pets.js mexe neles)
  const groups = new Map(); // bone -> Map(material -> [geo])
  const kill = [];
  rig.root.traverse((o) => {
    if (!o.isMesh || keep.has(o) || o.material.transparent) return;
    let b = o.parent;
    while (b && !bones.has(b)) b = b.parent;
    if (!b) return;
    const m = new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(o.matrixWorld);
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(m);
    if (m.determinant() < 0) { // espelhado: inverte a ordem dos triângulos
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i += 3) for (const a of [p, n, u]) { const s = a.itemSize; for (let c = 0; c < s; c++) { const t = a.array[(i + 1) * s + c]; a.array[(i + 1) * s + c] = a.array[(i + 2) * s + c]; a.array[(i + 2) * s + c] = t; } }
    }
    if (!groups.has(b)) groups.set(b, new Map());
    const byMat = groups.get(b);
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
    kill.push(o);
  });
  for (const o of kill) o.parent.remove(o);
  for (const [b, byMat] of groups) for (const [mat, geos] of byMat) {
    const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!geo) continue;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    b.add(mesh);
  }
  return rig;
}
