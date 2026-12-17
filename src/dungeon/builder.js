// Transforma um template de sala (rooms.js) em peças 3D: piso, paredes, portas com grades, tochas,
// decoração e obstáculos (com colisão calculada pela caixa do próprio modelo).
import * as THREE from 'three';
import { newPuddles } from '../materials.js';
import { instance, dungeonPath } from '../assets.js';
import { TILE } from './rooms.js';
import { applyTorchQuality, gfxAtStart } from '../graphics.js';
import { TOPPLE } from '../demolish.js';
import { mergeStatic } from '../lighter.js';
import { addHay } from '../hay.js';
import { NECRO_BLOOD } from './necrotheme.js';

const TORCH_HEIGHT = 2.3;
const WALL_HALF_THICK = 0.5;
export const MAX_TORCH_LIGHTS = 6; // sempre 6 luzes: trocar a quantidade de luzes faz o jogo travar recompilando
const BAR_OPEN_Y = -3.6;
// Objetos que quebram com golpes (barris, caixas, baús, cadeiras, mesas, velas, caixões, abóboras...).
// Pilares, colunas, túmulos, árvores, entulho e a cama não quebram.
const BREAKABLE = /^(barrel|box|crates|keg|trunk|chest|chair|table|candle|shelf|plate|weapons\/heroes\/mug|props\/crypt\/(coffin|skull_candle|lantern|candle|bench|pumpkin|skull$|ribcage|bone_))/;

// Caminho de uma peça: sem "/" = kit da masmorra; com "/" = outra pasta de assets.
export const propPath = (name) => (name.includes('/') ? `${name}.gltf` : dungeonPath(name));

// Lista de peças necessárias para montar uma sala (para o carregador).
export function piecesForRoom(room) {
  const set = new Set([room.floor, room.floorSmall || 'floor_tile_small', room.corner || 'wall_corner', 'torch_mounted', 'wall_doorway', 'wall']);
  if (room.spikes?.length) set.add('floor_tile_big_spikes');
  room.floorDetails.forEach((d) => set.add(d[3]));
  (room.bigDetails || []).forEach((d) => set.add(d[2]));
  Object.values(room.walls).forEach((list) => list.forEach((p) => set.add(p)));
  (room.props || []).forEach((p) => set.add(p[0]));
  (room.wallDeco || []).forEach((p) => set.add(p[0]));
  return [...set].map(propPath);
}

function place(group, name, x, y, z, rotY = 0) {
  const obj = instance(propPath(name));
  obj.position.set(x, y, z);
  obj.rotation.y = rotY;
  if (SHELL.test(name)) obj.userData.shell = true; // Ultra: piso/paredes/tochas só recebem sombra
  group.add(obj);
  return obj;
}
const SHELL = /^(floor_|wall|torch_mounted)/;

// Textura de brilho (círculo suave) gerada em código.
let glowTexture = null;
export function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,230,170,1)');
  grad.addColorStop(0.25, 'rgba(255,150,50,0.8)');
  grad.addColorStop(1, 'rgba(255,80,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

// Grade de ferro da porta (feita em código): desce para dentro do chão quando a porta abre.
const barMat = new THREE.MeshStandardMaterial({ color: 0x2c2a30, metalness: 0.7, roughness: 0.45 });
const barGeoV = new THREE.CylinderGeometry(0.07, 0.07, 3.4, 6);
const barGeoH = new THREE.BoxGeometry(2.6, 0.14, 0.14);
function makeBars() {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(barGeoV, barMat);
    b.position.set(-1.2 + i * 0.4, 1.7, 0);
    g.add(b);
  }
  for (const y of [0.9, 2.5]) {
    const h = new THREE.Mesh(barGeoH, barMat);
    h.position.y = y;
    g.add(h);
  }
  return g;
}

export function buildRoom(room, opts = {}) {
  const group = new THREE.Group();
  group.name = room.name;
  const halfW = (room.width * TILE) / 2;
  const halfD = (room.depth * TILE) / 2;
  const mood = opts.mood || null; // v228: 'cracked' (rachada, mais escura) / 'flooded' (alagada)
  const pools = mood === 'flooded' ? makePools(room, halfW, halfD) : [];
  if (mood === 'cracked') room = crackRoom(room);
  newPuddles(pools, !room.necro); // andar 2: nenhuma poça. Ultra: poças em outro lugar a cada sala (materials.js); alagada: poças grandes
  const usedDoors = opts.doors ?? room.doors; // segmentos da parede N que viram portas
  const nX = (i) => -halfW + TILE + i * TILE;
  const sideZ = (i) => -halfD + TILE + i * TILE;

  // --- Piso ---
  const details = new Map();
  room.floorDetails.forEach(([tx, tz, q, piece]) => details.set(`${tx},${tz}`, { q, piece }));
  // Armadilhas de espinho (andar 2+): o piso da casa vira a placa com espinhos; os espinhos sobem e descem.
  const spikes = [];
  const spikeTiles = []; // mudam (espinhos sobem): ficam fora dos pacotes do cenário
  const floorSwap = []; // sala que explode: pisos enfeitados (velas, mato) e o piso liso escondido que entra no lugar (necrostaff.js)
  const spikeAt = new Map((room.spikes || []).map(([tx, tz, phase]) => [`${tx},${tz}`, phase || 0]));
  const bigAt = new Map((room.bigDetails || []).map(([tx, tz, piece]) => [`${tx},${tz}`, piece])); // casa inteira trocada (grade de esgoto)
  for (let tx = 0; tx < room.width; tx++) {
    for (let tz = 0; tz < room.depth; tz++) {
      const cx = -halfW + TILE / 2 + tx * TILE;
      const cz = -halfD + TILE / 2 + tz * TILE;
      if (spikeAt.has(`${tx},${tz}`)) {
        const tile = place(group, 'floor_tile_big_spikes', cx, 0, cz);
        spikeTiles.push(tile);
        const sp = tile.getObjectByName('spikes');
        spikes.push({ x: cx, z: cz, obj: sp, phase: spikeAt.get(`${tx},${tz}`), up: 0, hit: new Set() });
        continue;
      }
      if (bigAt.has(`${tx},${tz}`)) { place(group, bigAt.get(`${tx},${tz}`), cx, 0, cz); continue; }
      const d = details.get(`${tx},${tz}`);
      if (!d) { place(group, room.floor, cx, 0, cz); continue; }
      for (let q = 0; q < 4; q++) {
        const ox = (q % 2 === 0 ? -1 : 1), oz = (q < 2 ? -1 : 1);
        const tile = place(group, q === d.q ? d.piece : (room.floorSmall || 'floor_tile_small'), cx + ox, 0, cz + oz);
        if (room.wrecks && q === d.q && /decorated|weeds/.test(d.piece)) {
          const plain = place(group, room.floorSmall || 'floor_tile_small', cx + ox, 0, cz + oz);
          plain.visible = false;
          floorSwap.push({ fancy: tile, plain });
        }
      }
    }
  }

  // --- Paredes ---
  const doors = [];
  room.walls.N.forEach((p, i) => {
    const isDoor = usedDoors.includes(i);
    const piece = isDoor ? 'wall_doorway' : (p === 'wall_doorway' ? 'wall' : p);
    place(group, piece, nX(i), 0, -halfD);
    if (isDoor) {
      const bars = makeBars();
      bars.position.set(nX(i), 0, -halfD);
      group.add(bars);
      // Brilho na passagem quando a porta abre.
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: getGlowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
      }));
      glow.position.set(nX(i), 1.6, -halfD - 0.2);
      glow.scale.set(3.2, 3.6, 1);
      group.add(glow);
      doors.push({ slot: i, x: nX(i), z: -halfD, bars, glow, open: false, k: 0 });
    }
  });
  room.walls.W.forEach((p, i) => place(group, p, -halfW, 0, sideZ(i), Math.PI / 2));
  room.walls.E.forEach((p, i) => place(group, p, halfW, 0, sideZ(i), -Math.PI / 2));
  // Parede da frente (perto da câmera): fica transparente quando o herói passa atrás dela.
  const front = [];
  const addFront = (obj) => {
    obj.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
    front.push({ obj, x: obj.position.x, opacity: 1 });
  };
  const entranceX = nX(room.entrance);
  room.walls.S.forEach((p, i) => addFront(place(group, i === room.entrance ? 'wall_doorway' : p, nX(i), 0, halfD, Math.PI)));
  const entryBars = makeBars();
  entryBars.position.set(entranceX, 0, halfD);
  group.add(entryBars);
  front.push({ obj: entryBars, x: entranceX, opacity: 1, shared: true });
  // Cantos (a peça original abre para -x e +z).
  const corner = room.corner || 'wall_corner';
  place(group, corner, halfW, 0, -halfD, 0);
  place(group, corner, -halfW, 0, -halfD, Math.PI / 2);
  addFront(place(group, corner, halfW, 0, halfD, -Math.PI / 2));
  addFront(place(group, corner, -halfW, 0, halfD, Math.PI));

  // --- Decoração de parede ---
  const wallSpot = (side, i, inset) => {
    if (side === 'N') return { x: nX(i), z: -halfD + inset, rot: 0 };
    if (side === 'W') return { x: -halfW + inset, z: sideZ(i), rot: Math.PI / 2 };
    return { x: halfW - inset, z: sideZ(i), rot: -Math.PI / 2 };
  };
  const propObjs = []; // tudo o que a explosão do cajado destrói (necrostaff.js)
  for (const [name, side, i, y] of room.wallDeco || []) {
    const s = wallSpot(side, i, WALL_HALF_THICK + 0.18);
    const deco = place(group, name, s.x, y, s.z, s.rot);
    if (room.wrecks) propObjs.push(deco); else deco.userData.shell = true; // enfeite de parede: não faz sombra (sala que explode: fica separado para ser destruído)
  }

  // --- Tochas (sempre MAX_TORCH_LIGHTS luzes; as que sobram ficam apagadas) ---
  const torches = room.torches.slice(0, MAX_TORCH_LIGHTS).map(([side, i]) => {
    const s = wallSpot(side, i, WALL_HALF_THICK);
    return addTorch(group, s.x, s.z, s.rot, mood === 'blood' ? (room.necro ? NECRO_BLOOD : 0xff2412) : room.torchColor, room.torchPower, room.torchRange); // Sala Carmesim: fogo vermelho
  });
  while (torches.length < MAX_TORCH_LIGHTS) {
    const light = new THREE.PointLight(0xff8a3a, 0, 1);
    group.add(light);
    torches.push({ light, sprite: null, base: 0, seed: 0 });
  }
  applyTorchQuality(torches); // Gráficos Médio/Baixo: menos tochas acesas
  if (mood === 'cracked') for (const tc of torches) tc.base *= 0.7; // sala rachada: mais escura

  // --- Paredes (colisão): cada parede tem 1 unidade de espessura ---
  const t = WALL_HALF_THICK;
  const colliders = [
    [-halfW - t, -halfD - t, halfW + t, -halfD + t],
    [-halfW - t, halfD - t, halfW + t, halfD + t],
    [-halfW - t, -halfD - t, -halfW + t, halfD + t],
    [halfW - t, -halfD - t, halfW + t, halfD + t],
  ];

  // --- Obstáculos e enfeites no chão ---
  const box = new THREE.Box3();
  const breakables = []; // objetos que quebram com golpes (props.js)
  const solids = [];     // estruturas que não quebram mas o Demolidor derruba (demolish.js)
  const canBreak = room.special !== 'shop' && room.special !== 'tavern'; // sala do mercador também quebra (pedido do dono, 07/11)
  const elevated = []; // coisas em cima de mesas/barris (garrafas, pratos, canecas): caem junto quando a base quebra
  for (const [name, x, z, rotDeg, solid, y = 0] of room.props || []) {
    const obj = place(group, name, x, y, z, THREE.MathUtils.degToRad(rotDeg || 0));
    if (room.wrecks) propObjs.push(obj);
    let entry = null;
    obj.updateMatrixWorld(true);
    box.setFromObject(obj);
    let colIdx = -1;
    if (solid) {
      const m = 0.08; // um pouco menor que a caixa, para não "bater no ar"
      colliders.push([box.min.x + m, box.min.z + m, box.max.x - m, box.max.z - m]);
      colIdx = colliders.length - 1;
    }
    if (canBreak && BREAKABLE.test(name)) {
      const r = Math.max(0.35, Math.min(1.6, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2));
      entry = { name, obj, x, z, r, colIdx, chest: /trunk|chest/.test(name), h: Math.max(0.4, box.max.y - box.min.y), broken: false,
        foot: [box.min.x, box.min.z, box.max.x, box.max.z], riders: [] };
      breakables.push(entry);
    } else if (solid && TOPPLE.test(name)) {
      const r = Math.max(0.35, Math.min(1.6, Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2));
      solids.push({ name, obj, x, z, r, colIdx, h: Math.max(1, box.max.y - box.min.y), down: false });
    }
    if (y > 0) elevated.push({ obj, x, z, y, b: entry });
  }
  // Liga cada coisa elevada à base quebrável embaixo dela (a base quebra -> ela some junto, sem ficar flutuando).
  for (const e of elevated) {
    const base = breakables.find((b) => b !== e.b && b.foot && b.obj.position.y < e.y - 0.05
      && e.x >= b.foot[0] - 0.15 && e.x <= b.foot[2] + 0.15 && e.z >= b.foot[1] - 0.15 && e.z <= b.foot[3] + 0.15);
    if (base) base.riders.push({ obj: e.obj, b: e.b, x: e.x, z: e.z, y: e.y });
  }

  const gate = { fall: null, v: 0, onLand: null };
  const light = { dim: 1 }; // Blecaute (Cajado Elétrico): 0 = tochas apagadas
  if (pools.length && !gfxAtStart.post) for (const pl of pools) group.add(poolDecal(pl)); // sem Ultra: poça simples
  if (mood === 'cracked') addRubble(group, room, halfW, halfD, usedDoors);
  if (room.necro && !room.noBones) addBones(group, room, halfW, halfD, usedDoors, entranceX, room.wrecks ? propObjs : null); // andar 2: uns poucos ossos no chão
  // v229 Ultra mais leve: piso, paredes do fundo/lados, tochas de parede e enfeites viram poucos pacotes de desenho.
  mergeStatic(group, new Set([...front.map((f) => f.obj), ...spikeTiles, ...floorSwap.flatMap((f) => [f.fancy, f.plain])]));
  if (room.hay) addHay(group, room, halfW, halfD); // Clandestinos / Ninho: feno no chão (hay.js; depois do mergeStatic)
  return {
    mood, pools, propObjs, floorSwap,
    room, group, halfW, halfD, colliders, doors, spikes, breakables, solids, torches, light,
    entrance: { x: entranceX, z: halfD - 2.2 },
    reward: new THREE.Vector3(room.reward?.[0] ?? 0, 0, room.reward?.[1] ?? 0),
    setDoorsOpen(open) { for (const d of doors) d.open = open; },
    entryBars,
    // Clandestinos: a grade da entrada some no alto e despenca de uma vez (dropGate); gateFall 0..1.
    liftGate() { entryBars.position.y = 4.6; gate.fall = -1; const f = front.find((x) => x.obj === entryBars); if (f) f.keep = true; },
    dropGate(onLand) { gate.fall = 0; gate.v = 0; gate.onLand = onLand; },
    // Parede da frente inteira some quando o herói ou algum inimigo está perto dela (atrás dela na câmera).
    // positions: lista de {x, z} (herói + inimigos vivos).
    updateFrontWall(positions, dt) {
      const anyone = positions.some((p) => p.z > halfD - 4);
      const target = anyone ? 0 : 1;
      for (const f of front) {
        if (Math.abs(f.opacity - target) < 0.005) continue;
        f.opacity += (target - f.opacity) * (1 - Math.exp(-14 * dt));
        if (Math.abs(f.opacity - target) < 0.02) f.opacity = target;
        f.obj.visible = f.opacity > 0.02;
        if (f.keep) { f.obj.visible = true; continue; } // Clandestinos: a grade que caiu fica sempre à vista
        if (f.shared) { f.obj.visible = f.opacity > 0.5; continue; } // grade da entrada
        const see = f.opacity < 0.999;
        f.obj.traverse((o) => {
          if (!o.isMesh) return;
          if (o.material.transparent !== see) {
            o.material.transparent = see;
            o.material.depthWrite = !see;
            o.material.needsUpdate = true; // trocar "transparent" exige recompilar o material
          }
          o.material.opacity = f.opacity;
        });
      }
    },
    get frontHidden() { return front.every((f) => !f.obj.visible); },
    update(t, dt) {
      for (const tc of torches) {
        if (!tc.sprite) continue;
        const f = Math.sin(t * 9 + tc.seed) * 0.5 + Math.sin(t * 23 + tc.seed * 2) * 0.3 + Math.sin(t * 3.7 + tc.seed * 3) * 0.3;
        const gust = -0.22 * Math.max(0, Math.sin(t * 0.83 + tc.seed)) ** 10; // de vez em quando a chama abaixa (corrente de ar)
        if (!tc.borrowed) tc.light.intensity = tc.base * (tc.boost || 1) * (1 + f * 0.14 + gust) * light.dim; // emprestada: luz da Maga no Blecaute
        tc.sprite.scale.setScalar((1.15 + f * 0.13 + gust * 0.8) * Math.max(0.02, light.dim));
        // Luz viva (01/12): tocha que faz sombra balança um pouco = sombras dançando
        if (tc.home && tc.light.castShadow && !tc.borrowed) {
          const sx = Math.sin(t * 7.3 + tc.seed * 1.7) * 0.6 + Math.sin(t * 17 + tc.seed) * 0.4;
          const sz = Math.sin(t * 6.1 + tc.seed * 2.3) * 0.6 + Math.sin(t * 13 + tc.seed * 0.5) * 0.4;
          tc.light.position.set(tc.home.x + sx * 0.07, tc.home.y + f * 0.05, tc.home.z + sz * 0.07);
        }
      }
      // Grade da entrada despencando (Clandestinos): cai com gravidade e quica um pouquinho.
      if (gate.fall !== null && gate.fall >= 0) {
        gate.v += 38 * dt;
        entryBars.position.y = Math.max(0, entryBars.position.y - gate.v * dt);
        if (entryBars.position.y <= 0) {
          if (gate.v > 4) { gate.v = -gate.v * 0.18; entryBars.position.y = 0.001; if (gate.onLand) { gate.onLand(); gate.onLand = null; } }
          else { entryBars.position.y = 0; gate.fall = null; }
        }
      }
      // Grades das portas descendo/subindo.
      for (const d of doors) {
        const target = d.open ? 1 : 0;
        d.k += (target - d.k) * Math.min(1, dt * 3.5);
        if (Math.abs(d.k - target) < 0.002) d.k = target;
        d.bars.position.y = BAR_OPEN_Y * d.k;
        d.bars.visible = d.k < 0.99;
        d.glow.material.opacity = d.k * (0.55 + Math.sin(t * 3 + d.x) * 0.1);
      }
    },
  };
}

function addTorch(group, x, z, rotY, color = 0xff8a3a, power = 28, range = 16) {
  place(group, 'torch_mounted', x, TORCH_HEIGHT, z, rotY);
  const tip = new THREE.Vector3(0, 0.78, 0.42).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const fx = x + tip.x, fy = TORCH_HEIGHT + tip.y, fz = z + tip.z;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  sprite.position.set(fx, fy, fz);
  sprite.scale.setScalar(1.2);
  group.add(sprite);
  if (color !== 0xff8a3a) sprite.material.color.setHex(color).lerp(new THREE.Color(0xffffff), 0.35);
  const light = new THREE.PointLight(color, power, range, 1.8); // Arena 2x2: tochas mais fortes e de alcance maior (sala enorme)
  const out = new THREE.Vector3(0, 0, 0.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  light.position.set(fx + out.x, fy, fz + out.z);
  group.add(light);
  sprite.userData.noLight = true; // a tocha já tem luz própria (livelight.js não usa)
  return { sprite, light, base: power, seed: Math.random() * 100, home: light.position.clone() };
}

// ---------- Salas com clima (v228, só visual) ----------
const rand = (a, b) => a + Math.random() * (b - a);
// Rachada: paredes trincadas/quebradas e mais pisos partidos (cópia da sala, o original não muda).
function crackRoom(room) {
  const r = { ...room, walls: {}, floorDetails: [...room.floorDetails] };
  for (const side of ['N', 'W', 'E', 'S']) {
    r.walls[side] = room.walls[side].map((p) => {
      if (p !== 'wall') return p;
      const k = Math.random();
      return k < 0.3 ? 'wall_cracked' : k < 0.45 ? 'wall_broken' : p;
    });
  }
  const busy = new Set([...room.floorDetails.map((d) => `${d[0]},${d[1]}`), ...(room.spikes || []).map((d) => `${d[0]},${d[1]}`), ...(room.bigDetails || []).map((d) => `${d[0]},${d[1]}`)]);
  for (let tx = 0; tx < room.width; tx++) for (let tz = 0; tz < room.depth; tz++) {
    if (!/^floor_tile/.test(room.floor) || busy.has(`${tx},${tz}`) || Math.random() > 0.22) continue; // chão de terra (Cripta): sem piso partido
    r.floorDetails.push([tx, tz, Math.floor(Math.random() * 4), Math.random() < 0.5 ? 'floor_tile_small_broken_A' : 'floor_tile_small_broken_B']);
  }
  return r;
}
// Entulho encostado nas paredes (sem colisão, não bloqueia nada).
function addRubble(group, room, halfW, halfD, doors) {
  const n = 2 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.5 ? (Math.random() < 0.5 ? 'W' : 'E') : 'N';
    let x, z;
    if (side === 'N') {
      const slots = room.walls.N.map((_, k) => k).filter((k) => !doors.includes(k) && !doors.includes(k - 1) && !doors.includes(k + 1));
      if (!slots.length) continue;
      x = -halfW + TILE + slots[Math.floor(Math.random() * slots.length)] * TILE + rand(-0.8, 0.8); z = -halfD + 1.1;
    } else { x = side === 'W' ? -halfW + 1.1 : halfW - 1.1; z = rand(-halfD + 2.5, halfD - 4); }
    const o = place(group, 'rubble_half', x, 0, z, rand(0, Math.PI * 2));
    o.scale.setScalar(rand(0.45, 0.7));
  }
}
// Andar 2 (14/12): poucos ossos espalhados (2–4 no total, contando os que a sala já tem), longe dos objetos,
// da recompensa, da entrada e das portas. Só enfeite (sem colisão).
const BONES = ['props/crypt/bone_A', 'props/crypt/bone_B', 'props/crypt/bone_C', 'props/crypt/skull', 'props/crypt/ribcage', 'props/crypt/bone_A'];
function addBones(group, room, halfW, halfD, doors, entranceX, list = null) {
  const props = room.props || [];
  const have = props.filter((p) => /crypt\/(bone_|skull$|ribcage)/.test(p[0])).length;
  const n = Math.max(0, 2 + Math.floor(Math.random() * 3) - have);
  const rw = room.reward || [0, 0];
  const busy = (x, z) => props.some((p) => Math.hypot(p[1] - x, p[2] - z) < 2.4) || Math.hypot(rw[0] - x, rw[1] - z) < 2.6
    || (Math.abs(x - entranceX) < 3 && z > halfD - 5) || doors.some((i) => Math.abs(x - (-halfW + TILE + i * TILE)) < 3 && z < -halfD + 4)
    || (room.keepClear || []).some(([cx, cz, r]) => Math.hypot(cx - x, cz - z) < r);
  const used = [];
  for (let i = 0; i < 60 && used.length < n; i++) {
    const x = rand(-halfW + 2.2, halfW - 2.2), z = rand(-halfD + 2.2, halfD - 2.2);
    if (busy(x, z) || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < 4)) continue;
    used.push([x, z]);
    const o = place(group, BONES[Math.floor(Math.random() * BONES.length)], x, 0, z, rand(0, Math.PI * 2));
    if (list) list.push(o);
  }
}
// Alagada: 3–5 poças grandes espalhadas, longe da entrada e das portas.
function makePools(room, halfW, halfD) {
  const out = [], n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n * 8 && out.length < n; i++) {
    const r = rand(1.3, 2.3);
    const x = rand(-halfW + 1.5 + r * 0.5, halfW - 1.5 - r * 0.5), z = rand(-halfD + 2.5, halfD - 3.5);
    if (out.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r + 0.6)) continue;
    out.push({ x, z, r });
  }
  return out;
}
let poolTex = null;
function poolDecal(pl) {
  if (!poolTex) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 20, 64, 64, 62);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.6, 'rgba(255,255,255,0.85)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath();
    for (let a = 0; a <= 40; a++) { const t = (a / 40) * Math.PI * 2, rr = 50 + 10 * Math.sin(t * 3 + 1) + 5 * Math.sin(t * 7); g.lineTo(64 + Math.cos(t) * rr, 64 + Math.sin(t) * rr); }
    g.fill();
    poolTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pl.r * 2.2, pl.r * 2.2), new THREE.MeshStandardMaterial({
    color: 0x1c2733, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.32, alphaMap: poolTex, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28;
  m.position.set(pl.x, 0.06, pl.z);
  m.userData.shell = true; m.renderOrder = 1;
  return m;
}
