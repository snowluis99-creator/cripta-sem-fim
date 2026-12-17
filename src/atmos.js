// Atmosfera (30/11): cada andar com cor e neblina próprias, poeira no ar e faíscas subindo das tochas.
// - Neblina de distância (fog) acompanha a câmera (robô/T-Rex afastam a câmera e a sala não some no cinza).
// - Neblina rasteira: 2 camadas de "fumaça" no chão que se mexem devagar e brilham perto das tochas.
// - Poeira: pontinhos flutuando na sala inteira; acendem com a cor da tocha quando passam perto dela.
// - Faíscas: brasas que sobem de cada tocha acesa (cor da tocha; somem no Blecaute).
// Tudo é só visual (não muda o jogo). Gráficos Baixo: sem neblina rasteira e menos poeira/faíscas.
import * as THREE from 'three';
import { gfx } from './graphics.js';
import { createWeather } from './weather.js';

// 01/12: neblina de distância mais longe (a sala ficava escura demais no fundo).
// Números de cada lugar (fácil de ajustar). fogFar = até onde se enxerga além do herói (menor = mais neblina).
const GHOST = 0x3dff8a; // 01/12: bolinhas em verde sobrenatural (pedido do dono), em todos os andares
export const ATMOS = {
  0: { name: 'Taverna', fog: 0x120b06, fogNear: 4, fogFar: 70, sky: 0x8c7a66, ground: 0x2a1c10, moon: 0xffd2a0,
    mist: 0x7a5a3a, mistA: 0.0, dust: GHOST, dustA: 0.95, rise: 0.05, sparks: 1 },
  1: { name: 'A Masmorra', fog: 0x0b0a0d, fogNear: 10, fogFar: 85, sky: 0x6f78a8, ground: 0x1a1210, moon: 0x9aa8ff,
    mist: 0x6e6676, mistA: 0.2, dust: GHOST, dustA: 0.75, rise: 0.08, sparks: 1 },
  // 14/12 (pedido do dono): andar 2 todo em roxo escuro (neblina, céu, chão, lua, névoa e poeira).
  2: { name: 'A Cripta', fog: 0x0a0412, fogNear: 8, fogFar: 66, sky: 0x4e3878, ground: 0x100716, moon: 0x9a70e0,
    mist: 0x4a2478, mistA: 0.26, dust: 0xb27aff, dustA: 0.85, rise: 0.12, sparks: 1 },
  3: { name: 'O Reino das Sombras', fog: 0x07061a, fogNear: 6, fogFar: 62, sky: 0x6a5ad8, ground: 0x0c0820, moon: 0x9a8cff,
    mist: 0x3a2f98, mistA: 0.24, dust: GHOST, dustA: 0.8, rise: -0.1, sparks: 1 }, // sombras: a "poeira" cai como cinza
};
// Sala Carmesim (built.mood 'blood', 07/12): tudo puxado para o vermelho, em qualquer andar.
export const BLOOD = { name: 'Sala Carmesim', fog: 0x1c0303, fogNear: 7, fogFar: 66, sky: 0xa85454, ground: 0x2e0a0a, moon: 0xff6a5a,
  mist: 0xa01818, mistA: 0.32, dust: 0xff3a2a, dustA: 0.9, rise: 0.1, sparks: 1.6 };
// Sala Carmesim no andar 2: continua roxa (o andar inteiro é roxo), com um toque de vermelho.
export const BLOOD2 = { name: 'Sala Carmesim', fog: 0x16041a, fogNear: 7, fogFar: 66, sky: 0x8a4a96, ground: 0x260a26, moon: 0xd070ff,
  mist: 0x7a1a74, mistA: 0.32, dust: 0xff4aa0, dustA: 0.9, rise: 0.1, sparks: 1.6 };
// Salão do Necromante depois que o cajado explode (17/12, pedido do dono): a luz da sala puxa para o verde.
export const AFTERMATH = { name: 'Sala destruída', fog: 0x040e0a, fogNear: 8, fogFar: 66, sky: 0x3f7a5c, ground: 0x0c1c12, moon: 0x6fd09a,
  mist: 0x1f6a40, mistA: 0.22, dust: GHOST, dustA: 0.85, rise: -0.1, sparks: 1 };
const DUST_MAX = 260;
const SPARK_MAX = 180;
const DUST_USE = 0.12; // 01/12: "bolinhas demais" — 260 → ~80 → ~30 pontinhos de poeira (2ª vez)
const SPARK_RATE = 1.2; // brasas por segundo por tocha (era 7, depois 2,5)
// Névoa da luta (01/12, pedido do dono): bem fraquinha enquanto a sala tem inimigos; some devagar quando a sala é limpa.
const HAZE = { fight: 1, clear: 0.15, inT: 2.5, outT: 0.45 }; // multiplicador da neblina rasteira; velocidade de entrar/sair
const TORCHES = 6;

const torchUniforms = () => ({
  tPos: { value: Array.from({ length: TORCHES }, () => new THREE.Vector3(0, -99, 0)) },
  tCol: { value: Array.from({ length: TORCHES }, () => new THREE.Color(0, 0, 0)) },
});
const TORCH_GLSL = /* glsl */`
  uniform vec3 tPos[${TORCHES}];
  uniform vec3 tCol[${TORCHES}];
  vec3 torchLight(vec3 p, float k) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < ${TORCHES}; i++) { vec3 d = p - tPos[i]; c += tCol[i] / (1.0 + dot(d, d) * k); }
    return c;
  }`;

// ---------- Poeira ----------
function makeDust() {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(DUST_MAX * 3), seed = new Float32Array(DUST_MAX * 4);
  for (let i = 0; i < DUST_MAX; i++) {
    pos.set([Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1], i * 3);
    seed.set([Math.random(), 0.5 + Math.random(), 0.08 + Math.random() * 0.1, 0.45 + Math.random() * 0.55], i * 4);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 900 }, uBox: { value: new THREE.Vector3(10, 4.2, 10) },
      uColor: { value: new THREE.Color() }, uAlpha: { value: 0.8 }, uRise: { value: 0.08 }, ...torchUniforms() },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime, uScale, uRise;
      uniform vec3 uBox, uColor;
      uniform float uAlpha;
      varying vec3 vLit;
      varying float vA;
      ${TORCH_GLSL}
      void main() {
        float t = uTime * aSeed.y;
        vec3 p = vec3(position.x * uBox.x, 0.0, position.z * uBox.z);
        float h = fract(position.y + uTime * uRise * aSeed.y / uBox.y);
        p.y = 0.15 + h * uBox.y;
        p.x += sin(t * 0.45 + aSeed.x * 6.283) * 0.7;
        p.z += cos(t * 0.35 + aSeed.x * 4.1) * 0.7;
        p.y += sin(t * 0.9 + aSeed.x * 9.0) * 0.15;
        vLit = uColor * 0.85 + torchLight(p, 0.14) * uColor * 1.1; // brilho próprio (verde sobrenatural)
        float tw = 0.55 + 0.45 * sin(uTime * 1.7 * aSeed.y + aSeed.x * 40.0);
        vA = uAlpha * aSeed.w * tw * smoothstep(0.0, 0.08, h) * smoothstep(1.0, 0.85, h);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = max(1.0, aSeed.z * uScale / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vLit;
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.0, r);
        gl_FragColor = vec4(vLit, a * a * vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  pts.name = 'atmosDust';
  return pts;
}

// ---------- Neblina rasteira ----------
function makeMist(y, scale, speed, alphaMul) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSize: { value: new THREE.Vector2(20, 20) }, uColor: { value: new THREE.Color() },
      uAlpha: { value: 0 }, uScale: { value: scale }, uSpeed: { value: speed }, uY: { value: y }, ...torchUniforms() },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAlpha, uScale, uSpeed, uY;
      uniform vec2 uSize;
      uniform vec3 uColor;
      varying vec2 vUv;
      ${TORCH_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      void main() {
        vec2 w = (vUv - 0.5) * uSize;              // posição no chão (unidades do mundo)
        vec2 q = w * uScale;
        float t = uTime * uSpeed;
        float n = fbm(q + vec2(t, t * 0.6)) * 0.65 + fbm(q * 1.9 - vec2(t * 1.3, -t * 0.4)) * 0.35;
        float m = smoothstep(0.38, 0.78, n);
        vec2 e = min(vUv, 1.0 - vUv) * uSize;      // some perto das paredes
        float edge = smoothstep(0.0, 2.2, min(e.x, e.y));
        vec3 col = uColor * (0.55 + 0.6 * n) + torchLight(vec3(w.x, uY, w.y), 0.05) * uColor * 0.55;
        gl_FragColor = vec4(col, m * edge * uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = 4;
  mesh.userData.alphaMul = alphaMul;
  mesh.name = 'atmosMist';
  return mesh;
}

// ---------- Faíscas das tochas ----------
function makeSparks() {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(SPARK_MAX * 3), col = new Float32Array(SPARK_MAX * 3), sa = new Float32Array(SPARK_MAX * 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSA', new THREE.BufferAttribute(sa, 2).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 900 } },
    vertexShader: /* glsl */`
      attribute vec3 aCol;
      attribute vec2 aSA;
      uniform float uScale;
      varying vec3 vCol;
      varying float vA;
      void main() {
        vCol = aCol; vA = aSA.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSA.y > 0.0 ? max(1.5, aSA.x * uScale / -mv.z) : 0.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol;
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = smoothstep(1.0, 0.2, r);
        gl_FragColor = vec4(vCol * (1.0 + 2.0 * (1.0 - r)), a * vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  pts.name = 'atmosSparks';
  return pts;
}

export function createAtmosphere(scene, { hemi, moon, camera, renderer }) {
  const dust = makeDust();
  const mists = [makeMist(0.28, 0.11, 0.05, 1), makeMist(0.85, 0.07, 0.035, 0.55), makeMist(1.7, 0.05, 0.025, 0.3)]; // 3ª = véu bem leve na altura do peito
  const sparks = makeSparks();
  scene.add(dust, sparks, ...mists);
  const weather = createWeather(scene, { hemi, moon }); // clima: fachos de luz, goteiras, relâmpagos (weather.js)

  // Estado atual (vai até o alvo do andar aos poucos).
  const cur = {
    fog: new THREE.Color(ATMOS[1].fog), sky: new THREE.Color(ATMOS[1].sky), ground: new THREE.Color(ATMOS[1].ground), moon: new THREE.Color(ATMOS[1].moon),
    mist: new THREE.Color(ATMOS[1].mist), dust: new THREE.Color(ATMOS[1].dust),
    fogNear: ATMOS[1].fogNear, fogFar: ATMOS[1].fogFar, mistA: ATMOS[1].mistA, dustA: ATMOS[1].dustA, rise: ATMOS[1].rise,
  };
  const tmpC = new THREE.Color();
  let lastBuilt = null, place = 1, time = 0, haze = 1;
  const lit = []; // tochas acesas desta sala: { tc, at: Vector3, out: Vector3, color, acc }
  // Faíscas
  const S = { n: 0, pos: sparks.geometry.attributes.position.array, col: sparks.geometry.attributes.aCol.array, sa: sparks.geometry.attributes.aSA.array,
    vel: new Float32Array(SPARK_MAX * 3), life: new Float32Array(SPARK_MAX), max: new Float32Array(SPARK_MAX), size: new Float32Array(SPARK_MAX),
    base: Array.from({ length: SPARK_MAX }, () => new THREE.Color()) };
  let free = 0;
  const spawn = (t, burst) => {
    let i = -1;
    for (let k = 0; k < SPARK_MAX; k++) { const j = (free + k) % SPARK_MAX; if (S.life[j] <= 0) { i = j; break; } }
    if (i < 0) return;
    free = (i + 1) % SPARK_MAX;
    const sp = burst ? 1.8 : 1;
    S.pos[i * 3] = t.at.x + (Math.random() - 0.5) * 0.18;
    S.pos[i * 3 + 1] = t.at.y + 0.05 + Math.random() * 0.15;
    S.pos[i * 3 + 2] = t.at.z + (Math.random() - 0.5) * 0.18;
    S.vel[i * 3] = t.out.x * (0.25 + Math.random() * 0.35) * sp + (Math.random() - 0.5) * 0.5 * sp;
    S.vel[i * 3 + 1] = (0.9 + Math.random() * 1.3) * sp;
    S.vel[i * 3 + 2] = t.out.z * (0.25 + Math.random() * 0.35) * sp + (Math.random() - 0.5) * 0.5 * sp;
    S.max[i] = S.life[i] = 0.7 + Math.random() * (burst ? 0.6 : 1.1);
    S.size[i] = 0.1 + Math.random() * 0.09;
    S.base[i].copy(t.color);
  };

  const setRoom = (built) => {
    lastBuilt = built;
    lit.length = 0;
    S.life.fill(0);
    if (!built) return;
    const W = built.halfW, D = built.halfD;
    dust.material.uniforms.uBox.value.set(W - 0.6, 4.2, D - 0.6);
    for (const m of mists) { m.scale.set(W * 2, D * 2, 1); m.material.uniforms.uSize.value.set(W * 2, D * 2); }
    built.group.updateMatrixWorld(true);
    for (const tc of built.torches || []) {
      if (!tc.sprite) continue;
      const at = tc.sprite.getWorldPosition(new THREE.Vector3());
      const lp = tc.light.getWorldPosition(new THREE.Vector3());
      const out = lp.sub(at).setY(0);
      if (out.lengthSq() > 1e-6) out.normalize();
      const color = new THREE.Color(tc.light.color.getHex());
      lit.push({ tc, at, out, color, acc: Math.random(), pop: 1 + Math.random() * 3 });
    }
  };

  const api = {
    dust, mists, sparks, cur, ATMOS, weather,
    get place() { return place; },
    get sparkCount() { let n = 0; for (let i = 0; i < SPARK_MAX; i++) if (S.life[i] > 0) n++; return n; },
    // dt = tempo real do quadro (0 = pausado). built = sala atual; where = 0 Taverna, 1–3 andares.
    update(dt, built, where) {
      if (built !== lastBuilt) { const first = !lastBuilt; setRoom(built); haze = api.clear ? HAZE.clear : HAZE.fight; if (first) dt = Math.max(dt, 10); }
      { const goal = api.clear ? HAZE.clear : HAZE.fight; haze += (goal - haze) * (1 - Math.exp(-Math.min(dt, 0.1) * (api.clear ? HAZE.outT : HAZE.inT))); }
      place = ATMOS[where] ? where : 1;
      if (built && built.afterglow && dt > 0) built.afterglow.tick(Math.min(dt, 0.1)); // faíscas verdes e brilho no chão (necrostaff.js)
      const P = built && built.afterglow ? AFTERMATH : built && built.mood === 'blood' ? (place === 2 ? BLOOD2 : BLOOD) : ATMOS[place];
      const g = gfx();
      const low = !!g.simple;
      time += dt;
      // Cores e números indo até o alvo do lugar.
      const k = 1 - Math.exp(-dt * 2.5);
      for (const key of ['fog', 'sky', 'ground', 'moon', 'mist', 'dust']) cur[key].lerp(tmpC.setHex(P[key]), k);
      for (const key of ['fogNear', 'fogFar', 'mistA', 'dustA', 'rise']) cur[key] += (P[key] - cur[key]) * k;
      if (scene.fog) {
        const d = camera.position.distanceTo(api.target || camera.position);
        scene.fog.color.copy(cur.fog);
        scene.fog.near = Math.max(1, d + cur.fogNear);
        scene.fog.far = d + cur.fogFar;
      }
      if (scene.background && scene.background.isColor) scene.background.copy(cur.fog).multiplyScalar(0.6); // fora da sala: quase preto, com um toque da cor do andar
      if (hemi) { hemi.color.copy(cur.sky); hemi.groundColor.copy(cur.ground); }
      if (moon) moon.color.copy(cur.moon);

      // Tamanho dos pontinhos na tela (pixels por unidade a 1 de distância).
      const buf = renderer.getDrawingBufferSize(tmpV2);
      const scale = buf.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      dust.material.uniforms.uScale.value = scale;
      sparks.material.uniforms.uScale.value = scale;

      // Luz das tochas acesas (poeira e neblina acendem perto delas).
      const dim = built && built.light ? built.light.dim : 1;
      const tP = dust.material.uniforms.tPos.value, tC = dust.material.uniforms.tCol.value;
      for (let i = 0; i < TORCHES; i++) {
        const t = lit[i];
        const on = t && t.tc.light.visible && t.tc.light.intensity > 0.5;
        if (on) { tP[i].copy(t.at); tC[i].copy(t.color).multiplyScalar(1.6 * Math.min(1, t.tc.light.intensity / 28) * dim); } else { tP[i].set(0, -99, 0); tC[i].setRGB(0, 0, 0); }
      }
      const visible = !!built;
      const nDust = Math.round(DUST_MAX * DUST_USE * (low ? 0.35 : g.torches < 6 ? 0.7 : 1));
      dust.visible = visible;
      dust.geometry.setDrawRange(0, nDust);
      dust.material.uniforms.uTime.value = time;
      dust.material.uniforms.uColor.value.copy(cur.dust);
      dust.material.uniforms.uAlpha.value = cur.dustA;
      dust.material.uniforms.uRise.value = cur.rise;
      for (const m of mists) {
        const u = m.material.uniforms;
        u.uTime.value = time;
        u.uColor.value.copy(cur.mist);
        u.uAlpha.value = cur.mistA * m.userData.alphaMul * haze;
        for (let i = 0; i < TORCHES; i++) { u.tPos.value[i].copy(tP[i]); u.tCol.value[i].copy(tC[i]); }
        m.visible = visible && !low && u.uAlpha.value > 0.01;
      }

      // Faíscas: brasas saindo das tochas acesas (Blecaute apaga).
      sparks.visible = visible;
      if (dt > 0) {
        const rate = (low ? SPARK_RATE / 2 : SPARK_RATE) * P.sparks;
        for (const t of lit) {
          if (!t.tc.light.visible || dim < 0.3) continue;
          t.acc += dt * rate * (0.6 + Math.random() * 0.8);
          while (t.acc >= 1) { t.acc -= 1; spawn(t, false); }
          t.pop -= dt;
          if (t.pop <= 0) { t.pop = 6 + Math.random() * 8; const n = low ? 1 : 1 + Math.floor(Math.random() * 2); for (let j = 0; j < n; j++) spawn(t, true); } // estalo da tocha
        }
        const drag = Math.exp(-dt * 1.2);
        for (let i = 0; i < SPARK_MAX; i++) {
          if (S.life[i] <= 0) { S.sa[i * 2 + 1] = 0; continue; }
          S.life[i] -= dt;
          const f = Math.max(0, S.life[i] / S.max[i]); // 1 = acabou de nascer, 0 = apagou
          S.vel[i * 3] = S.vel[i * 3] * drag + Math.sin(time * 7 + i) * 0.6 * dt;
          S.vel[i * 3 + 2] = S.vel[i * 3 + 2] * drag + Math.cos(time * 6 + i * 1.7) * 0.6 * dt;
          S.vel[i * 3 + 1] = S.vel[i * 3 + 1] * drag + 0.5 * dt;
          S.pos[i * 3] += S.vel[i * 3] * dt; S.pos[i * 3 + 1] += S.vel[i * 3 + 1] * dt; S.pos[i * 3 + 2] += S.vel[i * 3 + 2] * dt;
          // cor: quase branco → cor da tocha → vermelho escuro
          const c = S.base[i];
          const hot = Math.max(0, (f - 0.7) / 0.3);
          S.col[i * 3] = (c.r + (1 - c.r) * hot * 0.8) * (0.5 + 0.5 * f);
          S.col[i * 3 + 1] = (c.g + (1 - c.g) * hot * 0.7) * (0.25 + 0.75 * f);
          S.col[i * 3 + 2] = (c.b + (1 - c.b) * hot * 0.5) * (0.2 + 0.8 * f);
          S.sa[i * 2] = S.size[i] * (0.4 + 0.6 * f);
          S.sa[i * 2 + 1] = Math.min(1, f * 3) * (0.75 + 0.25 * Math.sin(time * 30 + i * 3));
        }
        const a = sparks.geometry.attributes;
        a.position.needsUpdate = true; a.aCol.needsUpdate = true; a.aSA.needsUpdate = true;
      }
      weather.update(dt, built, place, dim);
    },
    clear: true, // sala sem luta (main.js liga: limpa, Taverna, descanso) → a névoa se dissipa
    get haze() { return haze; },
    target: null, // ponto que a câmera olha (main.js liga em cam.target)
  };
  return api;
}
const tmpV2 = new THREE.Vector2();
