// Capa que não é atravessada pelos calcanhares (01/12).
// A capa da KayKit é presa só no quadril/coluna: correndo, os pés vão para trás e furam a capa.
// A cada desenho, calcula (no processador, 56 pontos) onde a capa está e onde estão calcanhar/canela/ponta do pé;
// se algum passaria pela capa, a parte de baixo da capa gira para trás (dobra na cintura) o suficiente
// para ficar atrás dele (cada lado da capa segue o seu pé). Sobe rápido, volta devagar = parece pano.
// v228: depois do giro, "calombos": se cotovelo, braço, escudo ou calcanhar ainda passaria pela capa,
// o pano daquele ponto é empurrado para trás (até 4 calombos: em cima/embaixo de cada lado).
import * as THREE from 'three';

const MARGIN = 0.17;     // grossura da perna + pano
const BUMP_M = 0.07, BUMP_R = 0.26, BUMP_MAX = 0.16; // calombos: folga, raio, máximo
const MAX_TH = 1.25;     // giro máximo (rad)
const UP = 30, DOWN = 7; // velocidade para abrir / voltar

const _v = new THREE.Vector3(), _f = new THREE.Vector3(), _inv = new THREE.Matrix4();

export function capeFix(model) {
  let cape = null; const B = {};
  model.traverse((o) => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh && /Cape$/.test(o.name) && !cape) cape = o; });
  if (!cape || !B.footl || !B.footr || cape.userData.capeFix) return;
  cape.userData.capeFix = true;
  const pos = cape.geometry.attributes.position;
  let minY = 1e9, maxY = -1e9, maxZ = -1e9;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); minY = Math.min(minY, y); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, pos.getZ(i)); }
  if (maxZ > 0.05) return; // só capa que fica atrás do corpo
  const hy = minY + (maxY - minY) * 0.6; // dobra um pouco acima da cintura
  const hinge = [], low = [[], []]; // low[0] = lado esquerdo (x > 0), low[1] = direito
  let best = 1e9;
  for (let i = 0; i < pos.count; i++) best = Math.min(best, Math.abs(pos.getY(i) - hy));
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (Math.abs(y - hy) <= best + 0.08) hinge.push(i);
    if (y < minY + (maxY - minY) * 0.15) low[pos.getX(i) > 0 ? 0 : 1].push(i);
  }
  if (!hinge.length || !low[0].length || !low[1].length) return;
  const feet = [
    [B.footl, B.lowerlegl, B.toesl].filter(Boolean),
    [B.footr, B.lowerlegr, B.toesr].filter(Boolean),
  ];
  // pontos da própria malha da perna (calcanhar e bico da bota: o osso fica no tornozelo)
  const legPts = [[], []];
  model.traverse((o) => {
    if (!o.isSkinnedMesh || o === cape) return;
    const a = o.geometry.attributes, si = a.skinIndex, sw = a.skinWeight;
    if (!si) return;
    const want = [];
    for (let i = 0; i < a.position.count; i++) {
      let bi = 0, bw = -1;
      for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > bw) { bw = w; bi = si.getComponent(i, j); } }
      const n = o.skeleton.bones[bi]?.name;
      if (n === 'footl' || n === 'toesl') want.push([0, i]); else if (n === 'footr' || n === 'toesr') want.push([1, i]);
    }
    const step = Math.max(1, Math.floor(want.length / 60));
    for (let k = 0; k < want.length; k += step) legPts[want[k][0]].push({ m: o, i: want[k][1] });
  });
  const legP = (lp, out) => { out.fromBufferAttribute(lp.m.geometry.attributes.position, lp.i); lp.m.applyBoneTransform(lp.i, out); return out.applyMatrix4(lp.m.matrixWorld).applyMatrix4(_inv); };
  const arms = [B.upperarml, B.lowerarml, B.wristl, B.upperarmr, B.lowerarmr, B.wristr].filter(Boolean);
  const U = { uCapeH: { value: new THREE.Vector3() }, uCapeHY: { value: hy }, uCapeTh: { value: new THREE.Vector2() },
    uBump: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, BUMP_R)) } };
  const th = [0, 0];
  cape.userData.capeInfo = { U, hy }; // testes (probe)
  let last = 0;

  const m = cape.material;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uCapeH; uniform float uCapeHY; uniform vec2 uCapeTh; uniform vec4 uBump[4];
        float capeAng(vec3 p) { return mix(uCapeTh.y, uCapeTh.x, smoothstep(-0.25, 0.25, p.x)) * smoothstep(uCapeHY, uCapeHY - 0.22, p.y); }
        vec2 capeRot(vec2 d, float a) { float c = cos(a), s = sin(a); return vec2(d.x * c - d.y * s, d.x * s + d.y * c); }`)
      .replace('#include <defaultnormal_vertex>', `objectNormal.yz = capeRot(objectNormal.yz, capeAng(position));
        #include <defaultnormal_vertex>`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        { float ca = capeAng(position);
          transformed.yz = uCapeH.yz + capeRot(transformed.yz - uCapeH.yz, ca);
          for (int i = 0; i < 4; i++) { vec2 d = transformed.xy - uBump[i].xy; transformed.z -= uBump[i].z * exp(-dot(d, d) / (uBump[i].w * uBump[i].w)); } }`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|cape2';
  m.needsUpdate = true;

  const avg = (ids, out) => {
    out.set(0, 0, 0);
    for (const i of ids) { _v.fromBufferAttribute(pos, i); cape.applyBoneTransform(i, _v); out.add(_v); }
    return out.multiplyScalar(1 / ids.length);
  };
  const H = U.uCapeH.value, Bt = new THREE.Vector3();
  cape.onBeforeRender = () => {
    const now = performance.now();
    if (now - last < 4) return; // mesmo quadro (sombra/outros passes): já calculado
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    avg(hinge, H);
    _inv.copy(cape.matrixWorld).invert();
    for (let s = 0; s < 2; s++) {
      avg(low[s], Bt);
      const ac = Math.atan2(H.z - Bt.z, H.y - Bt.y), len = Math.hypot(H.z - Bt.z, H.y - Bt.y);
      let need = 0;
      const nF = feet[s].length;
      for (let k = 0; k < nF + legPts[s].length; k++) {
        if (k < nF) feet[s][k].getWorldPosition(_f).applyMatrix4(_inv); else legP(legPts[s][k - nF], _f);
        const dy = H.y - _f.y, dz = H.z - _f.z, d = Math.hypot(dy, dz);
        if (dy < 0.02 || d > len + 0.12) continue;
        need = Math.max(need, Math.atan2(dz, dy) + Math.asin(Math.min(1, (k < nF ? MARGIN : 0.06) / d)) - ac);
      }
      need = Math.min(MAX_TH, Math.max(0, need));
      th[s] += (need - th[s]) * (1 - Math.exp(-dt * (need > th[s] ? UP : DOWN)));
    }
    U.uCapeTh.value.set(th[0], th[1]);
    bumps(dt);
  };

  // ---- calombos ----
  const R = Array.from({ length: pos.count }, () => new THREE.Vector3());
  const bx0 = new Float32Array(pos.count), by0 = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { bx0[i] = pos.getX(i); by0[i] = pos.getY(i); }
  let minRY = 0, maxRY = 0, scanT = 1e9, held = [];
  const goal = [0, 1, 2, 3].map(() => new THREE.Vector4()), q = new THREE.Vector3();
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const skinCape = () => {
    minRY = 1e9; maxRY = -1e9;
    for (let i = 0; i < pos.count; i++) {
      const v = R[i].fromBufferAttribute(pos, i); cape.applyBoneTransform(i, v);
      const ca = (th[1] + (th[0] - th[1]) * ss(-0.25, 0.25, bx0[i])) * ss(hy, hy - 0.22, by0[i]);
      const dy = v.y - H.y, dz = v.z - H.z, c = Math.cos(ca), sn = Math.sin(ca);
      v.y = H.y + dy * c - dz * sn; v.z = H.z + dy * sn + dz * c;
      minRY = Math.min(minRY, v.y); maxRY = Math.max(maxRY, v.y);
    }
  };
  // z da capa no ponto (x, y): média dos 3 pontos da capa mais perto (null = fora da capa)
  const near = [0, 0, 0], nd = [0, 0, 0];
  const capeZ = (x, y) => {
    nd[0] = nd[1] = nd[2] = 1e9;
    for (let i = 0; i < R.length; i++) {
      const d = (R[i].x - x) ** 2 + (R[i].y - y) ** 2;
      if (d >= nd[2]) continue;
      let k = 2; while (k > 0 && nd[k - 1] > d) { nd[k] = nd[k - 1]; near[k] = near[k - 1]; k--; }
      nd[k] = d; near[k] = i;
    }
    if (nd[0] > 0.2 * 0.2) return null;
    let w = 0, z = 0;
    for (let k = 0; k < 3; k++) { const wk = 1 / (Math.sqrt(nd[k]) + 0.02); w += wk; z += Math.min(R[near[k]].z, R[near[0]].z + 0.3) * wk; }
    return z / w;
  };
  const test = (x, y, z, m) => {
    if (y < minRY - 0.02 || y > maxRY - 0.06) return; // acima da gola: não mexe
    const cz = capeZ(x, y);
    if (cz == null) return;
    const pen = Math.min(BUMP_MAX, cz - (z - m));
    if (pen <= 0) return;
    const slot = (x > 0 ? 0 : 2) + (y > hy ? 0 : 1);
    if (pen * 1.25 > goal[slot].z) goal[slot].set(x, y, pen * 1.25, BUMP_R);
  };
  const bumps = (dt) => {
    skinCape();
    for (const g of goal) g.z = 0;
    if ((scanT += dt) > 0.5) { // armas/escudos presos nas mãos (trocam durante o jogo)
      scanT = 0; held = [];
      for (const hs of [B.handslotl, B.handslotr]) {
        if (!hs) continue;
        hs.traverse((o) => {
          if (!o.isMesh || !/shield/i.test(o.name)) return;
          const a = o.geometry.attributes.position, step = Math.max(1, Math.floor(a.count / 40)), pts = [];
          for (let i = 0; i < a.count; i += step) pts.push(new THREE.Vector3().fromBufferAttribute(a, i));
          held.push({ o, pts });
        });
      }
    }
    for (const b of arms) { b.getWorldPosition(q).applyMatrix4(_inv); test(q.x, q.y, q.z, BUMP_M + 0.03); }
    for (let s = 0; s < 2; s++) for (const lp of legPts[s]) { legP(lp, q); test(q.x, q.y, q.z, BUMP_M); }
    for (const h of held) {
      if (!h.o.visible) continue;
      for (const p of h.pts) { q.copy(p).applyMatrix4(h.o.matrixWorld).applyMatrix4(_inv); test(q.x, q.y, q.z, BUMP_M); }
    }
    const cur = U.uBump.value;
    for (let i = 0; i < 4; i++) {
      const g = goal[i], c = cur[i];
      if (g.z > 0) { if (c.z < 0.005) { c.x = g.x; c.y = g.y; } else { c.x += (g.x - c.x) * Math.min(1, dt * 25); c.y += (g.y - c.y) * Math.min(1, dt * 25); } }
      c.z += (g.z - c.z) * (1 - Math.exp(-dt * (g.z > c.z ? UP : DOWN)));
    }
  };
}
