// Clima da masmorra (01/12; v228: só em algumas salas, bem mais sutil).
// - Sala rachada (built.mood 'cracked'): um pouco mais escura e com fachos de sol quase invisíveis (sem cor,
//   só um clareado fraquinho no formato do facho).
// - Sala alagada ('flooded'): de vez em quando uma gotinha cai em cima de uma das poças grandes (anel bem fraco).
// - Demais salas: nada disso (relâmpago distante do Reino das Sombras continua).
// - Fachos de luz: luz fria entrando por frestas do teto, caindo em diagonal até o chão (mancha clara embaixo).
//   Cor do andar (Masmorra luar azulado, Cripta verde pálido, Sombras violeta). Nuvens passando = facho respira.
// - Goteiras (Masmorra e Cripta): gotas caem do teto em alguns pontos; no chão: anel d'água abrindo,
//   respingos e um "plic" baixinho.
// - Relâmpagos distantes (Reino das Sombras): de vez em quando a sala pisca em violeta e um trovão rola longe.
// Tudo é só visual/som (não muda o jogo). Blecaute escurece os fachos. Taverna: nada disso.
import * as THREE from 'three';
import { audio } from './audio.js';

// Números de cada andar (fácil de ajustar).
export const WEATHER = {
  1: { beam: 0xfff2dc, beamA: 0.1, beams: 2, drip: 0xcfdcea, drips: 1, flash: 0 },
  2: { beam: 0xfff2dc, beamA: 0.1, beams: 2, drip: 0xcfdcea, drips: 1, flash: 0 },
  3: { beam: 0xfff2dc, beamA: 0.09, beams: 2, drip: 0xcfdcea, drips: 1, flash: 1 },
};
export const MOOD = {
  dark: 0.5,           // sala rachada: luz do céu/lua × isto (tochas iguais)
  dripEvery: [2.5, 6],   // sala alagada: segundos entre uma gota e outra (na sala toda)
  ringA: 0.16, ringSize: 0.38, dropA: 0.35,
};
const BEAM_H = 9;
const DROP_FROM = 6.2, GRAV = 22;
const POOL = 8;

// ---------- facho de luz ----------
function makeBeam() {
  const geo = new THREE.CylinderGeometry(0.5, 1.35, BEAM_H, 24, 1, true);
  geo.translate(0, BEAM_H / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uSeed: { value: Math.random() * 50 } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying float vY; varying float vU;
      void main() {
        vY = position.y / ${BEAM_H.toFixed(1)};
        vU = uv.x;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uAlpha, uSeed; uniform vec3 uColor;
      varying vec3 vN; varying vec3 vV; varying float vY; varying float vU;
      void main() {
        float edge = abs(dot(normalize(vN), normalize(vV)));
        edge = pow(edge, 1.2);                                    // miolo claro, borda some (parece volume)
        float a = 6.2832 * vU;
        float streak = 0.85 + 0.1 * sin(a * 7.0 + uSeed + uTime * 0.25) + 0.05 * sin(a * 13.0 - uTime * 0.4 + vY * 3.0);
        float fade = smoothstep(1.0, 0.45, vY) * smoothstep(0.0, 0.06, vY);
        float k = uAlpha * edge * streak * fade;
        gl_FragColor = vec4(uColor * k, k);
      }`,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.renderOrder = 3;
  beam.userData.noLight = true;
  // mancha de luz no chão
  const spotM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: beam.material.uniforms.uColor, uAlpha: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; varying vec2 vP;
      void main(){ float r = length(vP); float k = uAlpha * smoothstep(1.0, 0.15, r) * (0.85 + 0.15 * smoothstep(0.7, 0.4, r)); gl_FragColor = vec4(uColor * k, k); }`,
  });
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), spotM);
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.09;
  spot.renderOrder = 2;
  const g = new THREE.Group();
  g.add(beam, spot);
  g.userData = { beam, spot, phase: Math.random() * 10, noLight: true };
  return g;
}

// ---------- gota, anel e respingos ----------
function makeDripPool(scene) {
  const dropGeo = new THREE.SphereGeometry(0.028, 6, 4);
  const ringGeo = new THREE.RingGeometry(0.88, 1, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const add = (geo) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
    m.visible = false; m.userData.noLight = true; m.renderOrder = 3;
    scene.add(m);
    return m;
  };
  return {
    drops: Array.from({ length: POOL }, () => ({ m: add(dropGeo), on: false, y: 0, v: 0, spot: null })),
    rings: Array.from({ length: POOL * 2 }, () => ({ m: add(ringGeo), t: -1, max: 0, size: 0 })),
    bits: Array.from({ length: POOL * 4 }, () => ({ m: add(dropGeo), t: -1, p: new THREE.Vector3(), v: new THREE.Vector3() })),
  };
}

export function createWeather(scene, { hemi, moon }) {
  const beams = [makeBeam(), makeBeam(), makeBeam()];
  for (const b of beams) { b.visible = false; scene.add(b); }
  const P = makeDripPool(scene);
  const spots = [];
  let place = 0, time = 0, flashT = 0, flashNext = 12, flash = 0, room = null, dark = 1, dripT = 2;
  const col = new THREE.Color();

  const setRoom = (built, where) => {
    room = built; spots.length = 0;
    for (const d of P.drops) { d.on = false; d.m.visible = false; }
    for (const r of P.rings) { r.t = -1; r.m.visible = false; }
    for (const s of P.bits) { s.t = -1; s.m.visible = false; }
    const W = WEATHER[where];
    for (const b of beams) b.visible = false;
    if (!built || !W) return;
    const hw = built.halfW - 2.2, hd = built.halfD - 2.2;
    const rnd = (h) => (Math.random() * 2 - 1) * Math.max(0.5, h);
    const n = built.mood === 'cracked' ? Math.min(beams.length, W.beams + (built.halfW * built.halfD > 160 ? 1 : 0)) : 0;
    const used = [];
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 12; k++) { // longe dos outros fachos
        x = rnd(hw); z = -hd + 2.5 + Math.random() * Math.max(0.5, 2 * hd - 3); // não encosta na parede do fundo (o facho inclina para lá)
        if (used.every((u) => Math.hypot(u[0] - x, u[1] - z) > 5)) break;
      }
      used.push([x, z]);
      const b = beams[i];
      b.position.set(x, 0, z);
      b.userData.beam.rotation.set(-0.2 - Math.random() * 0.12, 0, (Math.random() - 0.5) * 0.3); // inclinado (vem de uma fresta)
      b.userData.phase = Math.random() * 10;
      b.visible = true;
    }
    if (built.mood === 'flooded') for (const pl of built.pools || []) spots.push({ x: pl.x, z: pl.z, r: pl.r });
    dripT = 1 + Math.random() * 2;
  };

  const splash = (x, z, c) => {
    for (let k = 0; k < 2; k++) {
      const r = P.rings.find((o) => o.t === -1);
      if (!r) break;
      r.t = -k * 0.2; r.max = 1.1 - k * 0.2; r.size = MOOD.ringSize - k * 0.14;
      r.m.position.set(x, 0.09, z); r.m.material.color.copy(c);
    }
    const nb = 0; // sem respingos (pedido do dono: quase imperceptível)
    for (let k = 0; k < nb; k++) {
      const s = P.bits.find((o) => o.t < 0);
      if (!s) break;
      const a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 0.8;
      s.t = 0; s.p.set(x, 0.1, z); s.v.set(Math.cos(a) * sp, 1.6 + Math.random() * 1.2, Math.sin(a) * sp);
      s.m.material.color.copy(c); s.m.scale.setScalar(0.5 + Math.random() * 0.4);
    }
    if (audio.play) audio.play('drip', x, z, { net: false, v: 0.45 });
  };

  const api = {
    WEATHER, MOOD,
    get dark() { return dark; },
    get flash() { return flash; },
    forceFlash() { flashNext = 0; }, // testes
    splash: (x, z) => splash(x, z, col.setHex(0xcfe2ff)), // testes
    hold: null, // testes: força a força do relâmpago
    get beams() { return beams; },
    get pool() { return P; },
    get spots() { return spots; },
    // Chamado pela atmos.js no fim de cada quadro (depois de ela pintar céu/lua).
    update(dt, built, where, dim = 1) {
      const W = WEATHER[where];
      if (built !== room || where !== place) { place = where; setRoom(built, where); }
      time += dt;
      // Fachos
      for (const b of beams) {
        if (!b.visible || !W) continue;
        const u = b.userData;
        const breathe = 0.72 + 0.18 * Math.sin(time * 0.23 + u.phase) + 0.1 * Math.sin(time * 0.61 + u.phase * 2.3);
        const a = W.beamA * breathe * dim * (1 + flash * 1.5);
        const bu = u.beam.material.uniforms;
        bu.uTime.value = time; bu.uAlpha.value = a; bu.uColor.value.setHex(W.beam);
        u.spot.material.uniforms.uAlpha.value = a * 0.45;
      }
      // Sala rachada: um pouco mais escura (atmos pintou céu/lua antes)
      const goalDark = built && built.darkness != null ? built.darkness : built && built.mood === 'cracked' ? MOOD.dark : 1; // Velas da Escuridão (andar 2): sala bem escura
      dark += (goalDark - dark) * (1 - Math.exp(-Math.min(dt, 0.1) * 3));
      if (dark < 0.999) { if (hemi) { hemi.color.multiplyScalar(dark); hemi.groundColor.multiplyScalar(dark); } if (moon) moon.color.multiplyScalar(dark); }
      // Sala alagada: de vez em quando uma gota cai em cima de uma poça
      if (W && spots.length && dt > 0) {
        col.setHex(W.drip);
        dripT -= dt;
        if (dripT <= 0) {
          dripT = MOOD.dripEvery[0] + Math.random() * (MOOD.dripEvery[1] - MOOD.dripEvery[0]);
          const pl = spots[Math.floor(Math.random() * spots.length)], a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * pl.r * 0.55;
          const s = { x: pl.x + Math.cos(a) * rr, z: pl.z + Math.sin(a) * rr };
          const d = P.drops.find((o) => !o.on);
          if (d) { d.on = true; d.y = DROP_FROM; d.v = 0; d.spot = s; d.m.visible = true; d.m.material.color.copy(col); d.m.material.opacity = MOOD.dropA; }
        }
      }
      if (dt > 0) {
        for (const d of P.drops) {
          if (!d.on) continue;
          d.v += GRAV * dt; d.y -= d.v * dt;
          if (d.y <= 0.08) { d.on = false; d.m.visible = false; splash(d.spot.x, d.spot.z, d.m.material.color); continue; }
          d.m.position.set(d.spot.x, d.y, d.spot.z);
          d.m.scale.set(1, 1 + Math.min(3, d.v * 0.25), 1); // esticada na queda
        }
        for (const r of P.rings) {
          if (r.t === -1) continue;
          r.t += dt;
          if (r.t < 0) { r.m.visible = false; continue; }
          const k = r.t / r.max;
          if (k >= 1) { r.t = -1; r.m.visible = false; continue; }
          r.m.visible = true;
          const e = 1 - (1 - k) * (1 - k);
          r.m.scale.setScalar(0.04 + e * r.size);
          r.m.material.opacity = MOOD.ringA * (1 - k);
        }
        for (const s of P.bits) {
          if (s.t < 0) continue;
          s.t += dt;
          s.v.y -= GRAV * 0.6 * dt;
          s.p.addScaledVector(s.v, dt);
          if (s.p.y <= 0.07 || s.t > 0.6) { s.t = -1; s.m.visible = false; continue; }
          s.m.visible = true; s.m.position.copy(s.p); s.m.material.opacity = 0.8 * (1 - s.t / 0.6);
        }
      }
      // Relâmpago distante (Sombras): 2 piscadas rápidas, trovão depois
      flash = 0;
      if (W && W.flash && built) {
        if (dt > 0) flashNext -= dt;
        if (flashNext <= 0 && flashT <= 0) { flashT = 0.0001; flashNext = 14 + Math.random() * 16; }
        if (flashT > 0) {
          const t0 = flashT; flashT += dt;
          flash = Math.max(0, 1 - Math.abs(flashT - 0.08) / 0.09) * 0.8 + Math.max(0, 1 - Math.abs(flashT - 0.34) / 0.14);
          api.peak = Math.max(api.peak || 0, flash); // testes
          if (api.hold != null) flash = api.hold;
          flash *= W.flash * dim;
          if (t0 < 0.9 && flashT >= 0.9 && audio.play) audio.play('thunder', null, null, { net: false });
          if (flashT > 1) flashT = 0;
        }
        if (flash > 0) {
          if (hemi) hemi.color.lerp(col.setHex(0xc8b8ff), Math.min(1, flash * 0.6)).multiplyScalar(1 + flash * 1.5);
          if (moon) moon.color.multiplyScalar(1 + flash * 2.5);
        }
      } else { flashT = 0; }
    },
  };
  return api;
}
