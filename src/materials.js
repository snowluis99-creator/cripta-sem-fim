// Materiais (só Ultra, 01/12): metais e ouro com reflexo, relevo no chão de pedra e poças d'água.
// As texturas da KayKit são uma grade de 8×4 cores. Para cada modelo, cada quadradinho da grade vira
// "pedra/madeira/pano" (fosco, como antes), "aço", "ferro escuro" ou "ouro" (metal com reflexo),
// decidido pela cor do quadradinho + o tipo do modelo (parede cinza continua pedra; espada cinza vira aço).
// O reflexo vem de um "ambiente" pequeno da masmorra (escuro com manchas de tocha), só nos metais e nas poças:
// pedra, madeira e pele não ficam mais claras.
import * as THREE from 'three';

// Números (fácil de ajustar).
export const MAT = {
  steel: { rough: 0.3 },    // lâminas, ferragens
  armor: { rough: 0.45, env: 0.5 },   // armadura do Cavaleiro (menos espelhada)
  iron: { rough: 0.48 },    // grades e ferro escuro
  gold: { rough: 0.22 },    // moedas, baú de ouro, enfeites
  envMetal: 0.9,           // força do reflexo nos metais
  dielSpec: 0.12,           // reflexo do ambiente no que não é metal (quase nada)
  bump: 0.18,               // relevo do chão
  cavity: 0.16,             // escurecido nas frestas do relevo
  puddle: { cover: 0.7, soft: 0.05, rough: 0.22, dark: 0.55, scale: 0.3, shine: 2.4, soft2: 0.05 }, // poças: quanto do chão (maior = menos), borda, brilho, escurecer
};

// ---------- classificação por cor ----------
const cellCache = new WeakMap(); // imagem -> 32 cores médias [h, s, v]
function cellColors(img) {
  if (!img || !img.width) return null;
  if (cellCache.has(img)) return cellCache.get(img);
  let out = null;
  try {
    const c = document.createElement('canvas'); c.width = 64; c.height = 32;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 64, 32);
    const d = g.getImageData(0, 0, 64, 32).data;
    out = [];
    for (let r = 0; r < 4; r++) for (let col = 0; col < 8; col++) {
      let R = 0, G = 0, B = 0, n = 0;
      for (let y = r * 8 + 1; y < r * 8 + 7; y++) for (let x = col * 8 + 1; x < col * 8 + 6; x++) { // sem a faixa clara da direita
        const i = (y * 64 + x) * 4; R += d[i]; G += d[i + 1]; B += d[i + 2]; n++;
      }
      const hsl = {}; new THREE.Color(R / n / 255, G / n / 255, B / n / 255).getHSL(hsl);
      const mx = Math.max(R, G, B) / n / 255, mn = Math.min(R, G, B) / n / 255;
      out.push({ h: hsl.h * 360, s: mx > 0 ? (mx - mn) / mx : 0, v: mx });
    }
  } catch (e) { out = null; }
  cellCache.set(img, out);
  return out;
}
const isSteel = (c) => c.h >= 175 && c.h <= 225 && c.s < 0.3 && c.v > 0.42 && c.v < 0.8;
const isIron = (c) => c.h >= 175 && c.h <= 225 && c.s < 0.35 && c.v >= 0.08 && c.v <= 0.42;
const isGold = (c) => c.h >= 28 && c.h <= 50 && c.s >= 0.5 && c.v > 0.72;

// Que regra vale para cada modelo (caminho do arquivo).
const NO_METAL = /^(wall|pillar|stairs|rubble|banner|candle|torch|bottle|bed|floor_wood|plate|table_long_tablecloth)/;
function ruleFor(path) {
  const name = path.split('/').pop().replace(/\.(gltf|glb)$/, '');
  if (/^dungeon\/floor_(tile|dirt)/.test(path)) return { floor: true, metal: /grate|spikes/.test(name), gold: false };
  if (path.startsWith('dungeon/')) return NO_METAL.test(name) ? null : { metal: true, gold: true };
  if (path.startsWith('weapons/')) return /^mug_/.test(name) ? { metal: true, gold: false } : { metal: true, gold: true };
  if (path.startsWith('props/loot/')) return { metal: false, gold: true };
  if (path.startsWith('props/crypt/')) return /lantern|fence/.test(name) ? { metal: true, gold: false } : null;
  if (path === 'heroes/Knight.glb') return { metal: true, gold: true, armor: true };
  return null;
}

// Mapa 8×4: verde = aspereza, azul = metal (o jeito que o Three.js lê roughnessMap/metalnessMap).
const mapCache = new Map();
function cellMap(img, rule, baseRough) {
  const cells = cellColors(img);
  if (!cells) return null;
  const key = `${img.src || img.uuid || ''}|${rule.metal}|${rule.gold}|${rule.armor}|${baseRough}`;
  let entry = mapCache.get(img);
  if (!entry) mapCache.set(img, entry = new Map());
  if (entry.has(key)) return entry.get(key);
  const data = new Uint8Array(32 * 4);
  let any = false;
  cells.forEach((c, i) => {
    let rough = baseRough, metal = 0;
    if (rule.gold && isGold(c)) { rough = MAT.gold.rough; metal = 1; }
    else if (rule.metal && isSteel(c) && !(rule.armor && c.v > 0.65)) { rough = rule.armor ? MAT.armor.rough : MAT.steel.rough; metal = 1; }
    else if (rule.metal && !rule.armor && isIron(c)) { rough = MAT.iron.rough; metal = 0.9; }
    if (metal) any = true;
    data[i * 4 + 1] = Math.round(rough * 255);
    data[i * 4 + 2] = Math.round(metal * 255);
    data[i * 4 + 3] = 255;
  });
  let tex = null;
  if (any) {
    tex = new THREE.DataTexture(data, 8, 4, THREE.RGBAFormat);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.flipY = false;
    tex.needsUpdate = true;
  }
  entry.set(key, tex);
  return tex;
}

// ---------- relevo do chão (textura feita aqui, sem arquivo) ----------
let reliefTex = null;
function makeRelief() {
  const N = 256, h = new Float32Array(N * N);
  const rnd = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y, p, s) => { // ruído suave que se repete a cada p
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = rnd(xi % p, yi % p, s), b = rnd((xi + 1) % p, yi % p, s), c = rnd(xi % p, (yi + 1) % p, s), d = rnd((xi + 1) % p, (yi + 1) % p, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, amp = 0.5, f = 8;
    for (let o = 0; o < 4; o++) { v += noise(x / N * f, y / N * f, f, o) * amp; amp *= 0.55; f *= 2; } // grão da pedra
    h[y * N + x] = v;
  }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const H = (xx, yy) => h[((yy + N) % N) * N + ((xx + N) % N)];
    const dx = (H(x + 1, y) - H(x - 1, y)) * 6, dy = (H(x, y + 1) - H(x, y - 1)) * 6;
    const i = (y * N + x) * 4;
    data[i] = Math.max(0, Math.min(255, 128 - dx * 127));
    data[i + 1] = Math.max(0, Math.min(255, 128 - dy * 127));
    data[i + 2] = Math.max(0, Math.min(255, H(x, y) * 255));
    data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Poças mudam de lugar a cada sala.
export const PUDDLE = { on: { value: 1 }, seed: { value: new THREE.Vector2(0, 0) }, pools: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, 0)) } };
// pools: salas alagadas (v228) — poças grandes [x, z, raio]; raio 0 = sem poça.
// on = false: sem nenhuma poça (andar 2, pedido do dono 14/12).
export function newPuddles(pools = [], on = true) {
  PUDDLE.on.value = on ? 1 : 0;
  PUDDLE.seed.value.set(Math.random() * 500, Math.random() * 500);
  PUDDLE.pools.value.forEach((v, i) => { const p = pools[i]; if (p) v.set(p.x, p.z, p.r); else v.set(0, 0, 0); });
}

// ---------- ambiente para o reflexo ----------
let env = null;
const waiting = new Set();
export function initMaterials(renderer) {
  if (env) return;
  const sc = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.04, 0.035), side: THREE.BackSide }));
  sc.add(box);
  const spot = (x, y, z, r, col) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: col }));
    m.position.set(x, y, z); sc.add(m);
  };
  // "tochas" em volta (laranja forte) e um pouco de luz fria vinda de cima
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; spot(Math.sin(a) * 8, 1.5 + (i % 2) * 1.5, Math.cos(a) * 8, 1.1, new THREE.Color(4, 2.3, 1.1)); }
  spot(0, 9, 0, 5, new THREE.Color(0.16, 0.15, 0.15)); // teto fraco: poças e metais ganham um brilho suave
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.45; spot(Math.sin(a) * 7, 5.5, -Math.cos(a) * 7, 1.3, new THREE.Color(1.6, 1.45, 1.3)); } // tochas da parede do fundo (o que a poça reflete vista de cima)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.09, 0.07) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -3; sc.add(floor);
  const pm = new THREE.PMREMGenerator(renderer);
  env = pm.fromScene(sc, 0.02).texture;
  pm.dispose();
  for (const m of waiting) { m.envMap = env; m.envMapIntensity = MAT.envMetal * (m.userData.envK ?? 1); m.needsUpdate = true; }
  waiting.clear();
  reliefTex = reliefTex || makeRelief();
}

// ---------- remendo do shader ----------
const DIEL = { value: MAT.dielSpec };
function patch(m, floor) {
  const baseClone = m.clone;
  const obc = (shader) => {
    shader.uniforms.uDiel = DIEL;
    let frag = shader.fragmentShader;
    frag = frag.replace('#include <common>', '#include <common>\nuniform float uDiel;' + (floor ? FLOOR_HEAD : ''));
    frag = frag.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat puddleK = 0.0;' + (floor ? FLOOR_BODY : ''));
    frag = frag.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( USE_ENVMAP ) && defined( STANDARD )
        iblIrradiance = vec3( 0.0 ); // o ambiente não clareia pedra/madeira, só reflete
        radiance *= mix( uDiel, 1.0, max( metalnessFactor, puddleK ) );
        // poça: reflete mais onde a luz da sala bate (no escuro não brilha) e com a cor de lá
        { vec3 dl = reflectedLight.directDiffuse / max( diffuseColor.rgb, vec3( 0.05 ) );
          float dlum = dot( dl, vec3( 0.2126, 0.7152, 0.0722 ) );
          vec3 tint = dl / max( dlum, 1e-3 );
          radiance *= mix( vec3( 1.0 ), tint * clamp( dlum * ${f(MAT.puddle.shine)}, 0.0, 2.5 ), puddleK ); }
      #endif`);
    shader.fragmentShader = frag;
    if (floor) {
      shader.uniforms.uRelief = { value: reliefTex };
      shader.uniforms.uSeed = PUDDLE.seed;
      shader.uniforms.uPuddleOn = PUDDLE.on;
      shader.uniforms.uPools = PUDDLE.pools;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMWPos;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec4 mwp = vec4( transformed, 1.0 );
          #ifdef USE_INSTANCING
            mwp = instanceMatrix * mwp;
          #endif
          vMWPos = ( modelMatrix * mwp ).xyz;`);
    }
  };
  m.onBeforeCompile = obc;
  m.customProgramCacheKey = () => (floor ? 'mat-floor1' : 'mat-metal1');
  m.clone = function () { const c = baseClone.call(this); patch(c, floor); return c; };
}

const FLOOR_HEAD = `
uniform sampler2D uRelief;
uniform vec2 uSeed;
uniform float uPuddleOn;
uniform vec3 uPools[6];
varying vec3 vMWPos;
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1, 0)), u.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), u.x), u.y);
}`;
const P = MAT.puddle;
const f = (x) => x.toFixed(4);
const FLOOR_BODY = `
{
  vec3 wN = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
  float up = smoothstep( 0.9, 0.99, wN.y ); // só o tampo do piso (bordas chanfradas ficam como antes)
  vec2 wp = vMWPos.xz;
  vec2 q = wp * ${f(P.scale)} + uSeed;
  float pn = pNoise( q ) * 0.65 + pNoise( q * 2.3 + 7.1 ) * 0.25 + pNoise( q * 6.0 + 3.3 ) * 0.1;
  puddleK = smoothstep( ${f(P.cover)}, ${f(P.cover + P.soft)}, pn ) * up;
  for ( int i = 0; i < 6; i ++ ) { // salas alagadas: poças grandes de borda irregular
    if ( uPools[i].z <= 0.0 ) continue;
    float d = length( wp - uPools[i].xy ) / uPools[i].z + ( pn - 0.5 ) * 0.55;
    puddleK = max( puddleK, smoothstep( 1.0, 0.9, d ) * up );
  }
  puddleK *= uPuddleOn;
  vec4 rl = texture2D( uRelief, wp * 0.25 );
  vec2 g = rl.xy * 2.0 - 1.0;
  float k = ${f(MAT.bump)} * up * ( 1.0 - puddleK );
  vec3 nW = normalize( wN + vec3( g.x, 0.0, g.y ) * k );
  normal = normalize( ( viewMatrix * vec4( nW, 0.0 ) ).xyz );
  diffuseColor.rgb *= mix( 1.0, 1.0 - ${f(MAT.cavity)} + ${f(MAT.cavity)} * smoothstep( 0.2, 0.7, rl.z ), up * ( 1.0 - puddleK ) );
  diffuseColor.rgb *= mix( 1.0, ${f(P.dark)}, puddleK );
  roughnessFactor = mix( roughnessFactor, ${f(P.rough)}, puddleK );
}`;

// Chamado ao carregar cada modelo (assets.js), só no Ultra.
export function upgradeMesh(o, path) {
  const rule = ruleFor(path);
  if (!rule) return;
  const mats = [].concat(o.material);
  for (const m of mats) {
    if (!m || !m.isMeshStandardMaterial || m.userData.matUp) continue;
    m.userData.matUp = true;
    const tex = (rule.metal || rule.gold) && m.map ? cellMap(m.map.image, rule, m.roughness) : null;
    if (!tex && !rule.floor) continue;
    if (tex) {
      m.roughnessMap = tex; m.metalnessMap = tex;
      tex.channel = m.map.channel;
      m.roughness = 1; m.metalness = 1;
    }
    if (rule.floor) reliefTex = reliefTex || makeRelief();
    patch(m, !!rule.floor);
    if (rule.armor) m.userData.envK = MAT.armor.env;
    if (env) { m.envMap = env; m.envMapIntensity = MAT.envMetal * (m.userData.envK ?? 1); } else waiting.add(m);
    m.needsUpdate = true;
  }
}
