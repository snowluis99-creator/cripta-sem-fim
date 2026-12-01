// Ultra mais leve (01/12, v229): o mesmo visual com menos trabalho para a placa de vídeo e o processador.
// 1) Cenário parado (piso, paredes do fundo e dos lados, tochas de parede, enfeites) vira poucos "pacotes":
//    a placa recebe ~10 pedidos de desenho em vez de ~80 (vale em todos os níveis de gráfico).
// 2) Sombras das tochas (só Ultra): calculadas uma vez por quadro (antes eram calculadas de novo na passada
//    dos cantos escuros) e a tocha sem nada se mexendo por perto atualiza a sombra em quadros alternados.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- 1) Pacotes do cenário parado ----------
const attrSig = (g) => Object.keys(g.attributes).sort().map((k) => {
  const a = g.attributes[k];
  return `${k}${a.itemSize}${a.normalized ? 'n' : ''}${a.array.constructor.name}`;
}).join(',') + (g.index ? '|i' : '|n');
const canMerge = (o) => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.material
  && !o.material.transparent && o.material.depthWrite !== false && !o.morphTargetInfluences && !o.geometry.morphAttributes.position;

// skip: peças que mudam depois (parede da frente que some, piso com espinhos).
export function mergeStatic(group, skip) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const m = new THREE.Matrix4();
  for (const top of [...group.children]) {
    if (!top.userData.shell || skip.has(top)) continue;
    const meshes = [];
    let ok = true;
    top.traverse((o) => {
      if (o.isMesh) { if (canMerge(o) && o.visible) meshes.push(o); else ok = false; }
      else if (o.isLight || o.isSprite || o.isPoints || o.isLine) ok = false;
    });
    if (!ok || !meshes.length) continue;
    for (const o of meshes) {
      const g = o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'uv1', 'color', 'tangent'].includes(k)) g.deleteAttribute(k);
      g.morphAttributes = {};
      g.clearGroups();
      g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
      if (m.determinant() < 0 && g.index) { // espelhada: inverte a ordem dos triângulos (frente continua para fora)
        const ix = g.index.array;
        for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
      }
      const key = o.material.uuid + '#' + attrSig(g);
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [] });
      buckets.get(key).geos.push(g);
    }
    group.remove(top);
  }
  const made = [];
  for (const { mat, geos } of buckets.values()) {
    const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!geo) continue;
    if (geos.length > 1) geos.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'cenario';
    mesh.userData.shell = true; // Ultra: só recebe sombra
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    made.push(geo);
  }
  // Sala trocada: libera a memória dos pacotes (se a sala voltar, o Three.js manda de novo sozinho).
  group.addEventListener('removed', () => made.forEach((g) => g.dispose()));
  return made.length;
}

// ---------- 2) Sombras das tochas ----------
const NEAR = 9; // m: algo se mexendo até essa distância da tocha = sombra atualizada todo quadro
export function createShadowSched(renderer, scene) {
  renderer.shadowMap.autoUpdate = false; // o Ultra pede a atualização 1× por quadro (render abaixo)
  const last = new WeakMap(); // posição/rotação de cada objeto que faz sombra no quadro anterior
  const movers = [];
  const wp = new THREE.Vector3();
  let frame = 0;
  const api = {
    stats: { full: 0, half: 0, skipped: 0 },
    // Chamar logo antes de desenhar.
    plan() {
      frame++;
      scene.updateMatrixWorld();
      movers.length = 0;
      const lights = [];
      scene.traverseVisible((o) => {
        if (o.isLight) { if (o.castShadow && o.isPointLight) lights.push(o); return; }
        if (!o.isMesh || !o.castShadow) return;
        const e = o.matrixWorld.elements;
        let moved = o.isSkinnedMesh;
        const prev = last.get(o);
        if (!prev) { last.set(o, Float32Array.from(e)); moved = true; }
        else {
          for (let i = 0; i < 16; i++) if (Math.abs(prev[i] - e[i]) > 1e-5) { moved = true; break; }
          if (moved) prev.set(e);
        }
        if (moved) movers.push(e[12], e[13], e[14]);
      });
      api.stats.full = api.stats.half = 0;
      lights.forEach((l, i) => {
        const s = l.shadow;
        s.autoUpdate = false;
        const le = l.matrixWorld.elements; wp.set(le[12], le[13], le[14]);
        let near = false;
        for (let k = 0; k < movers.length; k += 3) {
          const dx = movers[k] - wp.x, dy = movers[k + 1] - wp.y, dz = movers[k + 2] - wp.z;
          if (dx * dx + dy * dy + dz * dz < NEAR * NEAR) { near = true; break; }
        }
        // longe de tudo que se mexe: só o balanço da chama mexe a sombra — metade das vezes basta
        s.needsUpdate = near || !s.map || (frame + i) % 2 === 0;
        if (near) api.stats.full++; else if (s.needsUpdate) api.stats.half++;
      });
      renderer.shadowMap.needsUpdate = true; // vale só para a 1ª passada (o Three.js desliga sozinho depois)
    },
  };
  return api;
}
