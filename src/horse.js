// Cavalo Fantasma (pedido do dono, 04/11: "igual a um cavalo mesmo"). Não há modelo de cavalo nos assets, então
// ele é montado em código com formas arredondadas: corpo, peito e garupa, pescoço inclinado, cabeça com focinho,
// orelhas e olhos, crina e cauda de fogo azul, sela e pernas com joelho e casco. O galope mexe as quatro
// pernas em tempos diferentes (galope de verdade), balança o corpo, o pescoço e a cauda.
// 17/12 (dono: "está muito feio, quero algo feito por artista"): o Cavalo Fantasma agora usa o cavalo da Quaternius
// (CC0, art/cavalo.json, preparado por tools/cavalo.py: malha alisada, sela, manta, cabresto, crina e cauda de fogo),
// com o galope animado do próprio modelo. O cavalo por código fica para os irmãos (opts) e se o arquivo não carregar.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { loadEmbedded } from './petglb.js';
import { registerAsset } from './assets.js';

const UP = new THREE.Vector3(0, 1, 0);

const FILE = 'art/cavalo.json';
export const HORSE_LOOK = { size: 0.45, wide: 1.4, head: 1.22, speed: 1.0 }; // tamanho (× KIT2.horse.scale), largura e cabeça (combina com os heróis cabeçudos), ritmo do galope
let model = null, asked = null;

// 18/12 (dono: "muito físico, quero mais espectral"): corpo translúcido, contorno brilhando, patas que somem em névoa
// e um tremeluzir que sobe pelo corpo. GHOST = números fáceis de mexer.
export const GHOST = { body: 0.22, rim: 0.9, tack: 0.32, legFrom: 0.25, legTo: 1.7, glow: [0.3, 0.62, 1.0], flicker: 0.18 };
const GT = { value: 0 };

// 18/12: neblina azul-escura nos pés (sopros que nascem nos cascos, crescem e somem no lugar).
export const MIST = { color: 0x16307a, opacity: 0.68, size: 0.8, grow: 2.0, life: 1.0, every: 0.03, max: 40, lift: 0.35 };
let mistTex = null;
function mistTexture() {
  if (mistTex) return mistTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  mistTex = new THREE.CanvasTexture(c); mistTex.colorSpace = THREE.SRGBColorSpace; return mistTex;
}
function makeMist(g, feet) {
  const pool = [], W = new THREE.Vector3(), L = new THREE.Vector3(), S = new THREE.Vector3();
  for (let i = 0; i < MIST.max; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture(), color: MIST.color, transparent: true, depthWrite: false, opacity: 0, fog: true }));
    sp.visible = false; sp.renderOrder = 3; sp.userData.w = new THREE.Vector3(); sp.userData.age = 9; g.add(sp); pool.push(sp);
  }
  let last = null, acc = 0, k = 0, f = 0;
  return (t, fade) => {
    const dt = last === null ? 0 : Math.min(0.1, Math.max(0, t - last)); last = t;
    g.updateMatrixWorld(true); g.getWorldScale(S); const sc = 1 / (S.x || 1), gy = g.getWorldPosition(W).y;
    for (acc += dt; acc >= MIST.every && fade > 0.3 && feet.length; acc -= MIST.every) {
      const sp = pool[k++ % pool.length], foot = feet[f++ % feet.length];
      foot.getWorldPosition(sp.userData.w); sp.userData.w.y = gy + 0.12;
      sp.userData.w.x += (Math.random() - 0.5) * 0.35; sp.userData.w.z += (Math.random() - 0.5) * 0.35;
      sp.userData.age = 0; sp.userData.rot = Math.random() * 6.28; sp.visible = true;
    }
    for (const sp of pool) {
      const d = sp.userData;
      if (d.age >= MIST.life) { sp.visible = false; continue; }
      d.age += dt; const a = d.age / MIST.life;
      L.copy(d.w); L.y += MIST.lift * a; g.worldToLocal(L); sp.position.copy(L);
      sp.scale.setScalar(MIST.size * (0.6 + MIST.grow * a) * sc);
      sp.material.rotation = d.rot + a; sp.material.opacity = MIST.opacity * Math.sin(Math.PI * Math.min(1, a * 1.3 + 0.05)) * Math.min(1, fade);
    }
  };
} // tempo do tremeluzir (um só para todos)
export function ghostify(m) {
  if (!m || m.userData.ghost) return m;
  const n = m.name || '', flame = /^Flame/.test(n), eye = n === 'Eye';
  const base = flame ? 0.6 : eye ? 0.9 : /Cloth|Gold|Leather|Saddle/.test(n) ? GHOST.tack : GHOST.body;
  m.userData.ghost = 1; m.transparent = true; m.depthWrite = false;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGT = GT;
    sh.vertexShader = 'varying float vGY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvGY = transformed.y;');
    sh.fragmentShader = 'varying float vGY;\nuniform float uGT;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      float gR = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      gR = pow(gR, 1.8);
      float gL = smoothstep(${GHOST.legFrom.toFixed(2)}, ${GHOST.legTo.toFixed(2)}, vGY);
      float gF = 1.0 - ${GHOST.flicker.toFixed(2)} * (0.5 + 0.5 * sin(uGT * 4.0 - vGY * 5.0));
      ${flame || eye ? '' : `gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${GHOST.glow.join(',')}), gR * 0.7);`}
      gl_FragColor.a *= ${flame || eye ? '1.0' : `gL * gF * (${base.toFixed(2)} + ${GHOST.rim.toFixed(2)} * gR)`}${flame ? ' * ' + base.toFixed(2) : ''};`);
  };
  m.customProgramCacheKey = () => 'ghost' + (flame ? 'f' : eye ? 'e' : base);
  // cópias (co-op, espelho) continuam espectrais
  const pc = Object.getPrototypeOf(m).clone;
  m.clone = function () { const c = pc.call(this); c.onBeforeCompile = this.onBeforeCompile; c.customProgramCacheKey = this.customProgramCacheKey; c.clone = this.clone; return c; };
  m.needsUpdate = true;
  return m;
}
const ghostClone = (m) => { const c = m.clone(); c.userData = {}; c.name = m.name; return ghostify(c); };
export function tickGhost(dt) { GT.value += dt; }

// Baixa o modelo em segundo plano, com o jogo já aberto (nas duas telas do co-op: o espelho usa as mesmas peças).
export function preloadHorse() {
  return (asked = asked || loadEmbedded(FILE).then((g) => { registerAsset(FILE, g); g.scene.traverse((o) => { if (o.isMesh) ghostify(o.material); }); model = g; return true; })
    .catch((e) => { console.warn('cavalo', e); return false; }));
}

export const horseReady = () => !!model;

function makeModelHorse() {
  const g = new THREE.Group(), inner = SkeletonUtils.clone(model.scene), mats = [];
  inner.scale.set(HORSE_LOOK.size * HORSE_LOOK.wide, HORSE_LOOK.size, HORSE_LOOK.size);
  g.add(inner);
  inner.traverse((o) => {
    if (!o.isMesh) return;
    o.material = ghostClone(o.material); mats.push(o.material); // espectral (ghostify)
    o.frustumCulled = false; o.renderOrder = 2; o.castShadow = false;
  });
  const mixer = new THREE.AnimationMixer(inner), act = {};
  for (const n of ['Idle', 'Gallop', 'Gallop_Jump']) { act[n] = mixer.clipAction(model.animations.find((a) => a.name.endsWith(n))); act[n].play(); act[n].weight = 0; }
  const back = inner.getObjectByName('Torso2'), head = inner.getObjectByName('Head'), v = new THREE.Vector3();
  const pose = (n, t) => {
    for (const k in act) act[k].weight = k === n ? 1 : 0;
    act[n].time = t % act[n].getClip().duration; mixer.update(0); head.scale.setScalar(HORSE_LOOK.head);
  };
  const feet = ['FrontLowerLeg.L', 'FrontLowerLeg.R', 'BackLeg.L', 'BackLeg.R'].map((n) => inner.getObjectByName(n) || inner.getObjectByName(n.replace('.', ''))).filter(Boolean);
  const mist = makeMist(g, feet);
  const backY = () => { g.updateMatrixWorld(true); return g.worldToLocal(back.getWorldPosition(v)).y; };
  pose('Idle', 0); const y0 = backY();
  const animate = (t, fade = 1) => {
    pose('Gallop', t * HORSE_LOOK.speed); GT.value = t;
    for (const m of mats) m.opacity = fade >= 1 ? 1 : Math.max(0.1, fade);
    mist(t, fade);
    return backY() - y0; // o cavaleiro sobe e desce junto com a sela
  };
  animate(0);
  return { g, legs: [], mats, animate, stand: (t) => pose('Idle', t), leap: () => pose('Gallop_Jump', 0.6), model: true };
}

// opts (Venham, Irmãos: cavalo de verdade dos irmãos): { coat, hoof, mane, cloth } = cores; sem opts = Cavalo Fantasma.
export function makeHorse(opts = null) {
  if (!opts && model) return makeModelHorse();
  const mats = [];
  const real = !!opts;
  const mat = (color, emissive, ei, op) => {
    const m = real ? new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei * 0.15, roughness: 0.75, metalness: 0.05 })
      : new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, transparent: true, opacity: op, roughness: 0.55, metalness: 0.05 });
    m.userData.op = real ? 1 : op; mats.push(m); return m;
  };
  const coat = real ? mat(opts.coat, 0x000000, 0, 1) : mat(0xe4ecf2, 0x3d6a9a, 0.35, 0.95);
  const dark = real ? mat(opts.hoof ?? 0x2a2420, 0x000000, 0, 1) : mat(0x2c3542, 0x1a4f90, 0.5, 0.95);
  const glow = real ? mat(opts.mane ?? 0x2a1d14, 0x000000, 0, 1) : mat(0xb8f0ff, 0x3aa8ff, 1.5, 0.85);
  const leather = mat(0x6a3f22, 0x1a0c04, 0.2, 0.97);
  const gold = mat(0xe8b84a, 0x4a3000, 0.4, 0.97);
  if (!real) glow.depthWrite = false;
  const g = new THREE.Group();
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const sphere = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 18, 12).scale(sx, sy, sz);
  // Cilindro de a até b (afinando de ra para rb).
  const limb = (parent, a, b, ra, rb, m) => {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    const o = add(parent, new THREE.CylinderGeometry(rb, ra, len, 12), m);
    o.position.copy(a).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(UP, d.normalize());
    return o;
  };
  const v = (x, y, z) => new THREE.Vector3(x, y, z);

  // Tronco (balança junto com o galope).
  const body = new THREE.Group(); g.add(body);
  add(body, new THREE.CapsuleGeometry(0.3, 0.85, 8, 16).rotateX(Math.PI / 2).scale(1, 1.1, 1), coat, 0, 1.05, 0);
  add(body, sphere(0.34, 0.95, 1.05, 1), coat, 0, 1.08, 0.5);    // peito
  add(body, sphere(0.35, 1.02, 1, 1.05), coat, 0, 1.1, -0.48);  // garupa
  // Sela com borda dourada e manta.
  add(body, new THREE.CylinderGeometry(0.34, 0.34, 0.42, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.55, 1), leather, 0, 1.33, -0.02);
  add(body, new THREE.BoxGeometry(0.66, 0.04, 0.5), gold, 0, 1.2, -0.02);
  // Manta: tecido azul com barra dourada, caindo dos dois lados.
  const cloth = real ? mat(opts.cloth ?? 0x8a1e1e, 0x000000, 0, 1) : mat(0x5a8ee0, 0x2a5aa8, 0.6, 0.97);
  for (const sd of [-1, 1]) {
    const c = add(body, new THREE.BoxGeometry(0.035, 0.36, 0.5), cloth, 0.335 * sd, 1.08, -0.02); c.rotation.z = 0.12 * sd;
    const t = add(body, new THREE.BoxGeometry(0.04, 0.05, 0.52), gold, 0.355 * sd, 0.9, -0.02); t.rotation.z = 0.12 * sd;
  }

  // Pescoço e cabeça.
  const neck = new THREE.Group(); neck.position.set(0, 1.25, 0.62); body.add(neck);
  limb(neck, v(0, -0.05, -0.05), v(0, 0.55, 0.36), 0.27, 0.17, coat);
  add(neck, sphere(0.2, 1, 1.2, 1), coat, 0, 0.3, 0.17); // pescoço mais cheio
  const head = new THREE.Group(); head.position.set(0, 0.58, 0.4); neck.add(head);
  add(head, sphere(0.18, 1, 1, 1.1), coat, 0, 0, 0);
  limb(head, v(0, 0, 0.02), v(0, -0.2, 0.44), 0.16, 0.115, coat);  // cara alongada até o focinho
  add(head, sphere(0.12, 1, 0.9, 1.15), dark, 0, -0.22, 0.46);         // focinho
  for (const s of [-1, 1]) {
    add(head, sphere(0.032), real ? mat(0x0a0a0a, 0x000000, 0, 1) : mat(0x0a0f1a, 0x58c8ff, 2.2, 1), 0.145 * s, 0.03, 0.09);        // olho brilhando
    const ear = add(head, new THREE.ConeGeometry(0.05, 0.19, 8), coat, 0.08 * s, 0.2, -0.04);
    ear.rotation.set(-0.25, 0, 0.2 * s);
  }
  // Rédeas: duas tiras do focinho até a sela.
  for (const s of [-1, 1]) limb(body, v(0.1 * s, 1.75, 1.15), v(0.18 * s, 1.36, 0.22), 0.012, 0.012, leather);

  // Crina: mechas de fogo azul ao longo do pescoço (balançam).
  const mane = [];
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const m = add(neck, new THREE.ConeGeometry(0.06, 0.32 - k * 0.1, 6), glow, 0, 0.06 + k * 0.56, -0.08 + k * 0.4);
    m.rotation.x = -2.1; m.userData.base = -2.1; mane.push(m);
  }
  const forelock = add(head, new THREE.ConeGeometry(0.05, 0.2, 6), glow, 0, 0.16, 0.06);
  forelock.rotation.x = 1.2;

  // Cauda: 3 pedaços encadeados que ondulam.
  const tail = [];
  let parent = body;
  const t0 = new THREE.Group(); t0.position.set(0, 1.22, -0.8); t0.rotation.x = -0.9; body.add(t0); parent = t0;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group(); seg.position.y = i ? -0.26 : 0; parent.add(seg);
    add(seg, new THREE.CylinderGeometry(0.07 - i * 0.01, 0.1 - i * 0.015, 0.3, 8), glow, 0, -0.14, 0);
    tail.push(seg); parent = seg;
  }

  // Pernas: quadril -> coxa -> joelho -> canela -> casco.
  const legs = [];
  const LEG = [[-0.18, 0.5, true, 0.45], [0.18, 0.5, true, 0.55], [-0.18, -0.5, false, 0], [0.18, -0.5, false, 0.1]];
  for (const [x, z, front, ph] of LEG) {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, z); g.add(hip);
    add(hip, sphere(front ? 0.15 : 0.17, 1, 1.3, 1.1), coat, 0, -0.05, front ? 0 : -0.02);
    limb(hip, v(0, -0.02, 0), v(0, -0.44, front ? 0 : -0.04), front ? 0.13 : 0.15, 0.075, coat);
    const knee = new THREE.Group(); knee.position.set(0, -0.44, front ? 0 : -0.04); hip.add(knee);
    add(knee, sphere(0.075), coat);
    limb(knee, v(0, 0, 0), v(0, -0.4, 0), 0.06, 0.05, coat);
    const hoof = add(knee, new THREE.CylinderGeometry(0.065, 0.08, 0.1, 10), dark, 0, -0.44, 0.01);
    add(knee, new THREE.SphereGeometry(0.075, 8, 6).scale(1, 0.6, 1), glow, 0, -0.33, 0); // tufo brilhando no boleto
    legs.push({ hip, knee, hoof, front, ph });
  }
  g.traverse((o) => { if (o.isMesh) { o.renderOrder = 2; o.castShadow = false; } });

  // Galope: t = tempo (s). Pernas em 4 tempos, corpo sobe e desce, pescoço e cauda acompanham.
  const animate = (t, fade = 1) => {
    const f = 2.1; // passadas por segundo
    for (const L of legs) {
      const a = (t * f + L.ph) * Math.PI * 2;
      const swing = Math.sin(a);
      L.hip.rotation.x = swing * (L.front ? 0.75 : 0.65) - (L.front ? 0.05 : -0.1);
      const lift = Math.max(0, Math.cos(a)); // perna voltando para a frente: dobra o joelho
      L.knee.rotation.x = L.front ? lift * 1.5 : -lift * 1.1 + 0.15;
    }
    const b = Math.sin(t * f * Math.PI * 2);
    body.position.y = Math.abs(Math.sin(t * f * Math.PI)) * 0.08;
    body.rotation.x = b * 0.06;
    neck.rotation.x = -b * 0.12;
    head.rotation.x = b * 0.08;
    mane.forEach((m, i) => { m.rotation.x = m.userData.base + Math.sin(t * 14 - i * 0.7) * 0.25; });
    tail.forEach((s, i) => { s.rotation.x = (i ? 0.25 : 0) + Math.sin(t * 9 - i * 0.9) * 0.3; s.rotation.z = Math.sin(t * 6 - i) * 0.2; });
    for (const m of mats) m.opacity = m.userData.op * Math.max(0.15, fade);
    return body.position.y;
  };
  // Parado (cavalo dos irmãos): pernas retas, respirando de leve.
  const stand = (t) => {
    for (const L of legs) { L.hip.rotation.x *= 0.8; L.knee.rotation.x *= 0.8; }
    body.position.y = Math.sin(t * 2) * 0.012; body.rotation.x *= 0.8;
    neck.rotation.x = -0.05 + Math.sin(t * 1.3) * 0.05; head.rotation.x = Math.sin(t * 1.7) * 0.06;
    tail.forEach((s, i) => { s.rotation.x = (i ? 0.25 : 0) + Math.sin(t * 2 - i * 0.9) * 0.12; s.rotation.z = Math.sin(t * 1.5 - i) * 0.1; });
  };
  // No ar (pulando o muro): pernas da frente dobradas, de trás esticadas.
  const leap = () => {
    for (const L of legs) { L.hip.rotation.x = L.front ? -0.9 : 0.75; L.knee.rotation.x = L.front ? 1.6 : -0.3; }
    body.rotation.x = -0.12; neck.rotation.x = 0.15;
  };
  animate(0);
  return { g, legs, mats, animate, stand, leap };
}
