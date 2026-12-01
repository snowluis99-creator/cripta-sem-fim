// Capa que não é atravessada pelos calcanhares (01/12).
// A capa da KayKit é presa só no quadril/coluna: correndo, os pés vão para trás e furam a capa.
// A cada desenho, calcula (no processador, 56 pontos) onde a capa está e onde estão calcanhar/canela/ponta do pé;
// se algum passaria pela capa, a parte de baixo da capa gira para trás (dobra na cintura) o suficiente
// para ficar atrás dele (cada lado da capa segue o seu pé). Sobe rápido, volta devagar = parece pano.
import * as THREE from 'three';

const MARGIN = 0.15;     // grossura da perna + pano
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
  const U = { uCapeH: { value: new THREE.Vector3() }, uCapeHY: { value: hy }, uCapeTh: { value: new THREE.Vector2() } };
  const th = [0, 0];
  let last = 0;

  const m = cape.material;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uCapeH; uniform float uCapeHY; uniform vec2 uCapeTh;
        float capeAng(vec3 p) { return mix(uCapeTh.y, uCapeTh.x, smoothstep(-0.25, 0.25, p.x)) * smoothstep(uCapeHY, uCapeHY - 0.22, p.y); }
        vec2 capeRot(vec2 d, float a) { float c = cos(a), s = sin(a); return vec2(d.x * c - d.y * s, d.x * s + d.y * c); }`)
      .replace('#include <defaultnormal_vertex>', `objectNormal.yz = capeRot(objectNormal.yz, capeAng(position));
        #include <defaultnormal_vertex>`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        { float ca = capeAng(position);
          transformed.yz = uCapeH.yz + capeRot(transformed.yz - uCapeH.yz, ca); }`);
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|cape1';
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
      for (const b of feet[s]) {
        b.getWorldPosition(_f).applyMatrix4(_inv);
        const dy = H.y - _f.y, dz = H.z - _f.z, d = Math.hypot(dy, dz);
        if (dy < 0.02 || d > len + 0.12) continue;
        need = Math.max(need, Math.atan2(dz, dy) + Math.asin(Math.min(1, MARGIN / d)) - ac);
      }
      need = Math.min(MAX_TH, Math.max(0, need));
      th[s] += (need - th[s]) * (1 - Math.exp(-dt * (need > th[s] ? UP : DOWN)));
    }
    U.uCapeTh.value.set(th[0], th[1]);
  };
}
