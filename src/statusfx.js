// Efeitos visuais das condições (pedido do dono, 13/12): símbolo de desenho em cima da cabeça
// (fileira, um por condição) + reação do corpo (cabeça tonta, tremedeira, gotas, chamas...).
// Vale para inimigos e heróis. Só visual: não muda nada no jogo.
// No co-op o anfitrião calcula um código por personagem (statusCode) e manda para o Jogador 2.
import * as THREE from 'three';
import { iconTex, partTex } from './statusicons.js';
import { findBone } from './characters.js';

// Ordem = ordem na fileira. stun/offbal não vão na fileira: têm a órbita (estrelas / passarinhos).
export const KEYS = ['stun', 'offbal', 'frozen', 'burn', 'bleed', 'poison', 'slow', 'mark', 'blind', 'wet', 'fear', 'root', 'para',
  'disarm', 'exposed', 'silence', 'grab', 'shackle', 'shaken', 'buried', 'pinned', 'skewer', 'love', 'shrink', 'anchor', 'chill'];
const BIT = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const NB = 2 ** KEYS.length;
const ORBIT = new Set(['stun', 'offbal']);
const FEET_CHAIN = ['root', 'pinned', 'anchor', 'buried', 'shackle', 'grab'];

// Palavra que aparece na tela -> condição (para as condições que não têm um "relógio" próprio no inimigo).
// [regex, condição, duração máx., acaba quando o personagem muda de estado]
const TEXT = [
  [/^(Atordoad|Derrubad|Na parede|Interrompid)/, 'stun', 6, true],
  [/^Paralisad/, 'para', 6, true],
  [/^Desequilibrad/, 'offbal', 3, true],
  [/^Exposto/, 'exposed', 3, true],
  [/^Pres[oa]/, 'root', 4, true],
  [/^Enterrad/, 'buried', 5, true],
  [/^Pregad/, 'pinned', 4, true],
  [/^Ancorad/, 'anchor', 4, true],
  [/^Agarrad/, 'grab', 4, true],
  [/^(Espetad|Espetinho)/, 'skewer', 4, true],
  [/^Algemad/, 'shackle', 5],
  [/^Marcad/, 'mark', 4],
  [/^Ceg/, 'blind', 3],
  [/^Molhad/, 'wet', 3],
  [/^(Medo|Pavor)/, 'fear', 3],
  [/^Desarmad/, 'disarm', 4],
  [/^Silenciad/, 'silence', 4],
  [/^Abalad/, 'shaken', 2.5],
  [/^Apaixonad/, 'love', 5],
  [/^Encolheu/, 'shrink', 5],
  [/^Frio ×(\d+)/, 'chill', 3],
  [/^Envenenad/, 'poison', 3],
  [/^(Sangrando|Sangramento)/, 'bleed', 3],
  [/^Queimando/, 'burn', 3],
  [/^(Lento|Lentid)/, 'slow', 3],
];

let scene = null;
const pending = new Map(); // posição (Vector3 do personagem) -> [[condição, dur, stateful, n]]
const fxOf = new Map();    // personagem -> efeitos
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), right = new THREE.Vector3();

export function initStatusFx(s) { scene = s; }

// Chamado pelos números/palavras flutuantes: "Atordoado!" em cima do inimigo vira condição dele.
export function statusText(text, pos) {
  if (!pos || !pos.isVector3) return;
  for (const [re, key, dur, sf] of TEXT) {
    const m = re.exec(text);
    if (!m) continue;
    const list = pending.get(pos) || [];
    list.push([key, dur, !!sf, m[1] && /^\d+$/.test(m[1]) ? +m[1] : 0]);
    pending.set(pos, list);
    return;
  }
}

const isHero = (o) => !!o.hero;

// Código das condições (número só: cabe na mensagem do co-op).
export function statusCode(o) {
  if (isHero(o) ? o.state === 'dead' : !o.alive) return 0;
  const on = new Set();
  let bleedN = 0, chillN = 0;
  const s = o.state;
  if (isHero(o)) {
    if (s === 'flailDizzy') on.add('stun');
    if (s === 'stagger') on.add('offbal');
    if (s === 'rooted') on.add(o.rootKind === 'grab' ? 'grab' : 'root');
  } else {
    if (s === 'hurt' && o.offBalanceT > 0) on.add('offbal');
    else if (s === 'hurt' && o.stunTime >= 0.9) on.add('stun');
    if (o.frozenT > 0) on.add('frozen');
    if (o.burn > 0) on.add('burn');
    if (o.bleedStacks > 0) { on.add('bleed'); bleedN = o.bleedStacks; }
    if (o.poisonT > 0 || o.arcPoisonT > 0) on.add('poison');
    if (o.slow > 0) on.add('slow');
    if (o.markT > 0 || o.kcLineT > 0) on.add('mark');
    if (o.blindT > 0 || s === 'rogueBlind') on.add('blind');
    if (o.wetT > 0 || o.mcWetT > 0 || o.mcPuddleT > 0) on.add('wet');
    if (o.fear || s === 'axeFear' || s === 'firePanic') on.add('fear');
    if (o.rootT > 0) on.add('root');
    if (o.rogueDisarmed) on.add('disarm');
  }
  const tags = o._sfxTags;
  if (tags) for (const k in tags) {
    const t = tags[k];
    on.add(k);
    if (k === 'bleed' && !bleedN) bleedN = t.n || 0;
    if (k === 'chill') chillN = t.n || 0;
  }
  if (on.has('stun') && on.has('offbal')) on.delete('offbal');
  let mask = 0;
  for (const k of on) mask += 2 ** BIT[k];
  return mask + NB * (Math.min(bleedN, 15) + 16 * Math.min(chillN, 15));
}

function decode(code) {
  const mask = code % NB, rest = Math.floor(code / NB);
  const on = [];
  for (let i = 0; i < KEYS.length; i++) if (Math.floor(mask / 2 ** i) % 2) on.push(KEYS[i]);
  return { on, bleedN: rest % 16, chillN: Math.floor(rest / 16) };
}

// Etiquetas vindas das palavras (duração / até mudar de estado).
function tickTags(o, dt) {
  const list = pending.get(o.position);
  if (list) {
    pending.delete(o.position);
    const tags = o._sfxTags || (o._sfxTags = {});
    for (const [key, dur, sf, n] of list) tags[key] = { t: 0, dur, sf, st: o.state, n };
  }
  const tags = o._sfxTags;
  if (!tags) return;
  for (const k in tags) {
    const t = tags[k];
    t.t += dt;
    const dead = isHero(o) ? o.state === 'dead' : !o.alive;
    if (t.t >= t.dur || dead || (t.sf && t.t > 0.35 && o.state !== t.st)) delete tags[k];
  }
}

// ---------- partículas ----------
const parts = [];
const MAX_PARTS = 320;
let planeGeo = null;
function spawn(kind, x, y, z, o) {
  if (!scene || parts.length >= MAX_PARTS) return null;
  let obj;
  if (o.flat) {
    planeGeo = planeGeo || new THREE.PlaneGeometry(1, 1);
    obj = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ map: partTex(kind), transparent: true, depthWrite: false }));
    obj.rotation.x = -Math.PI / 2; obj.rotation.z = Math.random() * 6.28;
  } else {
    obj = new THREE.Sprite(new THREE.SpriteMaterial({ map: partTex(kind), transparent: true, depthWrite: false }));
    obj.material.rotation = o.rot || 0;
  }
  obj.position.set(x, y, z);
  obj.renderOrder = 5;
  scene.add(obj);
  const p = { obj, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, life: o.life || 0.6, age: 0,
    s0: o.s0 ?? 0.3, s1: o.s1 ?? o.s0 ?? 0.3, op: o.op ?? 1, wob: o.wob || 0, onGround: o.onGround || null, ph: Math.random() * 6 };
  obj.scale.setScalar(p.s0);
  parts.push(p);
  return p;
}
function tickParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += dt;
    const k = p.age / p.life;
    if (k >= 1) { kill(i); continue; }
    p.vy -= p.g * dt;
    const o = p.obj;
    o.position.x += (p.vx + (p.wob ? Math.sin(p.ph + p.age * 9) * p.wob : 0)) * dt;
    o.position.y += p.vy * dt;
    o.position.z += p.vz * dt;
    if (p.onGround && o.position.y <= 0.04) { const f = p.onGround; p.onGround = null; f(o.position.x, o.position.z); kill(i); continue; }
    o.scale.setScalar(p.s0 + (p.s1 - p.s0) * k);
    o.material.opacity = p.op * (k > 0.7 ? (1 - k) / 0.3 : 1);
  }
}
function kill(i) {
  const p = parts[i];
  scene.remove(p.obj); p.obj.material.dispose();
  parts.splice(i, 1);
}

// ---------- reação do corpo (osso da cabeça / coluna / quadril) ----------
// Aplicada logo depois da animação (Animator.post). Se a animação não mexer no osso naquele quadro,
// desfaz o desvio anterior antes (não acumula).
function nudge(bone, x, y, z) {
  if (!bone) return;
  const u = bone.userData;
  if (u.sfxOut && bone.quaternion.equals(u.sfxOut)) bone.quaternion.copy(u.sfxBase);
  if (!x && !y && !z) { u.sfxOut = null; return; }
  (u.sfxBase || (u.sfxBase = new THREE.Quaternion())).copy(bone.quaternion);
  if (x) bone.rotateX(x);
  if (y) bone.rotateY(y);
  if (z) bone.rotateZ(z);
  (u.sfxOut || (u.sfxOut = new THREE.Quaternion())).copy(bone.quaternion);
}
function applyPose(f) {
  const t = f.time, w = f.wob, s = f.sway, q = f.trem;
  nudge(f.head, w * Math.sin(t * 7) * 0.32, 0, w * Math.cos(t * 7) * 0.32);
  nudge(f.spine, s * Math.sin(t * 4.2) * 0.12, 0, (s * Math.sin(t * 2.6) * 0.22) + w * Math.sin(t * 3.5) * 0.07);
  nudge(f.hips, 0, q * Math.sin(t * 63) * 0.06, q * Math.sin(t * 51) * 0.05);
}

// ---------- efeitos de um personagem ----------
function makeFx(o) {
  const row = new THREE.Group();
  row.renderOrder = 10;
  scene.add(row);
  return { o, row, icons: new Map(), orbit: null, feet: null, feetKind: '', model: null, head: null, spine: null, hips: null,
    time: Math.random() * 10, wob: 0, sway: 0, trem: 0, clocks: {} };
}
function bindBones(f) {
  const m = f.o.model;
  if (!m || f.model === m) return;
  f.model = m;
  f.head = findBone(m, 'head'); f.spine = findBone(m, 'spine'); f.hips = findBone(m, 'hips');
  const anim = f.o.anim;
  if (anim) anim.post = () => applyPose(f);
}
function disposeFx(f) {
  scene.remove(f.row);
  for (const ic of f.icons.values()) ic.sprite.material.dispose();
  if (f.orbit) { scene.remove(f.orbit); f.orbit.traverse((c) => c.material && c.material.dispose()); }
  if (f.feet) { scene.remove(f.feet); f.feet.material.dispose(); }
  f.wob = f.sway = f.trem = 0;
  if (f.o.anim && f.o.anim.post) { applyPose(f); f.o.anim.post = null; }
}

function makeOrbit() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.035, 4, 48), new THREE.MeshBasicMaterial({ color: 0x141018, transparent: true, depthWrite: false }));
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  g.userData.ring = ring;
  g.userData.dots = [0, 1, 2].map(() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex('stunStar'), transparent: true, depthWrite: false }));
    sp.scale.setScalar(0.3); sp.renderOrder = 11; g.add(sp); return sp;
  });
  g.renderOrder = 11;
  scene.add(g);
  return g;
}

const easeBack = (x) => { const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

function every(f, key, gap, dt) {
  f.clocks[key] = (f.clocks[key] ?? Math.random() * gap) - dt;
  if (f.clocks[key] > 0) return false;
  f.clocks[key] += gap;
  return true;
}

function render(f, code, dt, camera) {
  const o = f.o;
  bindBones(f);
  const vis = o.group ? o.group.visible : true;
  const { on, bleedN, chillN } = decode(vis ? code : 0);
  const has = new Set(on);
  f.time += dt;
  const sc = o.group ? o.group.scale.x || 1 : 1;
  // Posição da cabeça.
  if (f.head) f.head.getWorldPosition(v1); else v1.set(o.position.x, 2.0 * sc, o.position.z);
  const hx = v1.x, hy = v1.y, hz = v1.z;
  const bx = o.position.x, bz = o.position.z, by = o.position.y || 0;

  // Reação do corpo (entra e sai suave).
  const ease = (cur, want) => cur + (want - cur) * Math.min(1, dt * 8);
  f.wob = ease(f.wob, has.has('stun') ? 1 : 0);
  f.sway = ease(f.sway, has.has('offbal') ? 1 : has.has('shaken') ? 0.5 : 0);
  f.trem = ease(f.trem, has.has('fear') || has.has('para') ? 1 : has.has('shaken') ? 0.7 : 0);

  // Órbita: estrelas (atordoado) ou passarinhos (desequilibrado).
  const orb = has.has('stun') ? 'stunStar' : has.has('offbal') ? 'bird' : '';
  if (orb && !f.orbit) f.orbit = makeOrbit();
  if (f.orbit) {
    const g = f.orbit, U = g.userData;
    U.k = Math.max(0, Math.min(1, (U.k || 0) + (orb ? dt * 6 : -dt * 6)));
    g.visible = U.k > 0.01;
    if (orb && U.kind !== orb) { U.kind = orb; for (const d of U.dots) d.material.map = iconTex(orb); }
    g.position.set(hx, hy + 0.5 * sc, hz);
    g.scale.setScalar(sc * (0.6 + 0.4 * U.k));
    g.rotation.z = Math.sin(f.time * 3) * 0.12; g.rotation.x = Math.cos(f.time * 2.3) * 0.12;
    U.ring.material.opacity = 0.85 * U.k;
    const spd = U.kind === 'bird' ? 3.2 : 4.5;
    U.dots.forEach((d, i) => {
      const a = f.time * spd + (i * Math.PI * 2) / 3;
      d.position.set(Math.cos(a) * 0.6, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.6);
      d.material.opacity = U.k;
      d.material.rotation = U.kind === 'bird' ? (Math.cos(a) > 0 ? 0.25 : -0.25) : f.time * 3 + i;
      const sz = U.kind === 'bird' ? 0.5 : 0.46;
      d.scale.set(sz * (U.kind === 'bird' && Math.sin(a) < 0 ? -1 : 1), sz, 1);
    });
  }

  // Fileira de símbolos.
  const want = on.filter((k) => !ORBIT.has(k));
  for (const k of want) {
    const n = k === 'bleed' ? bleedN : k === 'chill' ? chillN : 0;
    let ic = f.icons.get(k);
    if (!ic) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(k, n), transparent: true, depthTest: false, depthWrite: false }));
      sp.renderOrder = 12;
      f.row.add(sp);
      ic = { sprite: sp, age: 0, out: 0, n, x: null };
      f.icons.set(k, ic);
    }
    ic.out = 0;
    if (ic.n !== n) { ic.n = n; ic.sprite.material.map = iconTex(k, n); ic.age = Math.min(ic.age, 0.1); }
  }
  right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  const live = [...f.icons.entries()].filter(([k]) => want.includes(k));
  const SP = 0.82, SZ = 0.78;
  // Câmera bem de cima: "em cima da cabeça" vai na direção do alto da tela (senão o símbolo cobre o rosto).
  v2.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  f.row.position.set(hx, hy + 0.35 * sc, hz).addScaledVector(v2, (orb ? 1.25 : 0.85) * sc);
  live.forEach(([, ic], i) => {
    const tx = (i - (live.length - 1) / 2) * SP;
    ic.x = ic.x == null ? tx : ic.x + (tx - ic.x) * Math.min(1, dt * 10);
  });
  for (const [k, ic] of f.icons) {
    ic.age += dt;
    const going = !want.includes(k);
    if (going) ic.out += dt;
    const kIn = easeBack(Math.min(1, ic.age / 0.28));
    const kOut = going ? 1 - Math.min(1, ic.out / 0.18) : 1;
    if (going && kOut <= 0) { f.row.remove(ic.sprite); ic.sprite.material.dispose(); f.icons.delete(k); continue; }
    const bob = Math.sin(f.time * 3 + ic.x * 2) * 0.04;
    const s = SZ * Math.max(0, kIn) * kOut * (1 + Math.sin(f.time * 4 + ic.x) * 0.04);
    ic.sprite.scale.set(s, s, 1);
    ic.sprite.position.copy(right).multiplyScalar(ic.x ?? 0).setY(bob);
    ic.sprite.material.opacity = kOut;
    ic.sprite.material.rotation = k === 'mark' ? f.time * 1.6 : k === 'shaken' ? Math.sin(f.time * 30) * 0.08 : 0;
  }

  // Anel no chão: correntes (preso etc.) ou espiral azul (lento).
  const feet = FEET_CHAIN.some((k) => has.has(k)) ? 'chain' : has.has('slow') ? 'swirl' : '';
  if (feet && !f.feet) {
    planeGeo = planeGeo || new THREE.PlaneGeometry(1, 1);
    f.feet = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    f.feet.rotation.x = -Math.PI / 2; f.feet.renderOrder = 4; scene.add(f.feet);
  }
  if (f.feet) {
    const m = f.feet.material, U = f.feet.userData;
    if (feet && U.kind !== feet) { U.kind = feet; m.map = partTex(feet); m.needsUpdate = true; }
    U.k = Math.max(0, Math.min(1, (U.k || 0) + (feet ? dt * 5 : -dt * 5)));
    f.feet.visible = U.k > 0.01;
    m.opacity = U.k * (U.kind === 'swirl' ? 0.75 : 1);
    const r = (o.data && o.data.radius ? o.data.radius * 2.6 : 1.6) * (U.kind === 'chain' ? 1 : 1.2);
    f.feet.scale.setScalar(r * (0.7 + 0.3 * U.k));
    f.feet.position.set(bx, by + 0.05, bz);
    f.feet.rotation.z += dt * (U.kind === 'swirl' ? -1.5 : 0.4);
  }

  if (!vis) return;
  const rnd = (a) => (Math.random() - 0.5) * a;
  const H = Math.max(0.6, hy - by); // altura do corpo
  // Queimando: chaminhas pelo corpo + fumaça.
  if (has.has('burn')) {
    if (every(f, 'fl', 0.06, dt)) spawn('flame', bx + rnd(0.6 * sc), by + 0.2 + Math.random() * H * 0.9, bz + rnd(0.6 * sc), { vy: 1.4, life: 0.45, s0: 0.63 * sc, s1: 0.12, op: 0.95 });
    if (every(f, 'sm', 0.28, dt)) spawn('smoke', hx + rnd(0.3), hy + 0.2, hz + rnd(0.3), { vy: 0.9, vx: rnd(0.4), life: 1.1, s0: 0.525, s1: 1.425, op: 0.45 });
  }
  // Sangrando: gotas caindo e manchinha no chão.
  if (has.has('bleed') && every(f, 'bl', 0.42 / (1 + Math.min(bleedN, 8) * 0.25), dt)) {
    spawn('blood', bx + rnd(0.5 * sc), by + H * (0.45 + Math.random() * 0.35), bz + rnd(0.5 * sc), {
      vx: rnd(0.8), vz: rnd(0.8), vy: 0.6, g: 9, life: 2, s0: 0.24, s1: 0.195,
      onGround: (x, z) => spawn('splat', x, 0.03, z, { flat: true, life: 1.6, s0: 0.33, s1: 0.48, op: 0.8 }),
    });
  }
  // Envenenado: bolhas verdes subindo.
  if (has.has('poison') && every(f, 'po', 0.16, dt)) {
    spawn('bubble', bx + rnd(0.6 * sc), by + 0.3 + Math.random() * H * 0.8, bz + rnd(0.6 * sc), { vy: 0.9, wob: 0.6, life: 0.9, s0: 0.15, s1: 0.39 });
  }
  // Molhado: pingos de água.
  if (has.has('wet') && every(f, 'we', 0.16, dt)) {
    spawn('water', bx + rnd(0.7 * sc), by + H * (0.6 + Math.random() * 0.4), bz + rnd(0.7 * sc), { g: 8, life: 1.2, s0: 0.195, s1: 0.15, onGround: () => {} });
  }
  // Medo: gotas de suor saindo da cabeça.
  if (has.has('fear') && every(f, 'fe', 0.35, dt)) {
    const a = Math.random() * 6.28;
    spawn('sweat', hx + Math.cos(a) * 0.2, hy + 0.15, hz + Math.sin(a) * 0.2, { vx: Math.cos(a) * 1.3, vz: Math.sin(a) * 1.3, vy: 2.2, g: 7, life: 0.7, s0: 0.24, s1: 0.18 });
  }
  // Paralisado: faíscas elétricas.
  if (has.has('para') && every(f, 'pa', 0.07, dt)) {
    spawn('spark', bx + rnd(0.7 * sc), by + 0.2 + Math.random() * H, bz + rnd(0.7 * sc), { life: 0.12, s0: 0.45, s1: 0.33, rot: Math.random() * 6.28 });
  }
  // Apaixonado: coraçõezinhos subindo.
  if (has.has('love') && every(f, 'lo', 0.45, dt)) {
    spawn('heart', hx + rnd(0.5), hy + 0.1, hz + rnd(0.5), { vy: 0.9, wob: 0.5, life: 1.2, s0: 0.18, s1: 0.39 });
  }
  // Cego: nuvem escura na frente dos olhos.
  if (has.has('blind') && every(f, 'bd', 0.1, dt)) {
    const fa = o.facing || 0;
    spawn('cloud', hx + Math.sin(fa) * 0.22 + rnd(0.3), hy + 0.05 + rnd(0.15), hz + Math.cos(fa) * 0.22 + rnd(0.3), { vx: rnd(0.3), vy: 0.1, life: 0.55, s0: 0.45, s1: 0.825, op: 0.8 });
  }
}

// Um quadro: list = todos os personagens (inimigos e heróis). net = true: o código vem da rede (Jogador 2).
export function updateStatusFx(dt, list, camera, net = false) {
  if (!scene || !camera) return;
  const seen = new Set();
  for (const o of list) {
    if (!o || !o.position) continue;
    let code;
    if (net) code = o.netSfx || 0;
    else { tickTags(o, dt); code = o._sfxCode = statusCode(o); }
    let f = fxOf.get(o);
    if (!f) {
      if (!code) continue;
      f = makeFx(o); fxOf.set(o, f);
    }
    seen.add(o);
    render(f, code, dt, camera);
  }
  for (const [o, f] of fxOf) if (!seen.has(o)) { disposeFx(f); fxOf.delete(o); }
  pending.clear();
  tickParts(dt);
}

// Troca de sala / fim da partida: some tudo.
export function clearStatusFx() {
  for (const f of fxOf.values()) disposeFx(f);
  fxOf.clear(); pending.clear();
  while (parts.length) kill(parts.length - 1);
}
