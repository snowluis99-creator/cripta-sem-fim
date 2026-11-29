// Dragão do Trovão (lendária do Cajado Elétrico, pedido do dono, 29/11/2026): o dragão oriental feito de raio,
// montado em código. Cabeça com chifres, bigodes, juba e mandíbula que abre; corpo comprido de segmentos que segue
// o caminho da cabeça (como uma cobra), espinhos nas costas, 4 patinhas com garras e a ponta do rabo em chama azul.
// Tudo brilha (núcleo azul + casca clara somando luz); o kit solta faíscas e raiozinhos entre os segmentos.
// Uso: const v = makeDragon(); scene.add(v.g); v.reset(pos, dir); a cada quadro v.update(dt, headPos, { jaw, glow }).
import * as THREE from 'three';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

let haloTex = null;
function glowTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}

export const DRAGON_COLORS = { core: 0x2a6cf0, glow: 0x6fd0ff, pale: 0xe6f8ff, gold: 0xffe27a };

export function makeDragon(o = {}) {
  const N = o.segments || 26, SP = o.spacing || 0.42, S = o.scale || 1;
  const C = DRAGON_COLORS;
  const g = new THREE.Group(); g.name = 'dragon';
  const mats = [];
  const M = (m) => { mats.push(m); return m; };
  const body = M(new THREE.MeshStandardMaterial({ color: C.core, emissive: 0x1a5cff, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.1, flatShading: true }));
  const belly = M(new THREE.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x5fb8ff, emissiveIntensity: 0.55, roughness: 0.4, flatShading: true }));
  const shell = M(new THREE.MeshBasicMaterial({ color: C.glow, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  const bright = M(new THREE.MeshBasicMaterial({ color: C.pale }));
  const horn = M(new THREE.MeshStandardMaterial({ color: 0xf4f0d8, emissive: 0xffe9a8, emissiveIntensity: 0.55, roughness: 0.5, flatShading: true }));
  const whisk = M(new THREE.MeshBasicMaterial({ color: 0xcff2ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  const flame = M(new THREE.MeshBasicMaterial({ color: 0x8fe0ff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
  const geos = [];
  const G = (x) => { geos.push(x); return x; };
  const sphere = G(new THREE.IcosahedronGeometry(1, 1));
  const cone = G(new THREE.ConeGeometry(1, 1, 5));
  const box = G(new THREE.BoxGeometry(1, 1, 1));

  // ---------- Corpo ----------
  const segs = [];
  const radius = (i) => { const k = i / (N - 1); return S * (0.36 * (1 - 0.78 * Math.pow(k, 1.15)) + 0.06 * Math.sin(Math.min(1, k * 4) * Math.PI)); };
  for (let i = 0; i < N; i++) {
    const s = new THREE.Group();
    const r = radius(i);
    const core = new THREE.Mesh(sphere, body); core.scale.set(r, r * 0.92, SP * S * 1.05); s.add(core);
    const bel = new THREE.Mesh(sphere, belly); bel.scale.set(r * 0.7, r * 0.5, SP * S * 0.95); bel.position.y = -r * 0.45; s.add(bel);
    const sh = new THREE.Mesh(sphere, shell); sh.scale.set(r * 1.45, r * 1.4, SP * S * 1.5); s.add(sh);
    if (i % 2 === 0 && i < N - 2) { // espinhos/barbatana das costas
      const sp = new THREE.Mesh(cone, bright); sp.scale.set(r * 0.22, r * 1.05, r * 0.45); sp.position.set(0, r * 1.15, 0); sp.rotation.x = -0.55; s.add(sp);
    }
    if (i === 4 || i === 13) for (const side of [-1, 1]) { // patinhas com 3 garras
      const leg = new THREE.Group(); leg.position.set(side * r * 0.9, -r * 0.3, 0); leg.rotation.z = side * 0.9; leg.rotation.x = 0.4;
      const th = new THREE.Mesh(sphere, body); th.scale.set(r * 0.28, r * 0.75, r * 0.28); th.position.y = -r * 0.6; leg.add(th);
      for (let c = -1; c <= 1; c++) {
        const cl = new THREE.Mesh(cone, horn); cl.scale.set(r * 0.08, r * 0.38, r * 0.08);
        cl.position.set(c * r * 0.13, -r * 1.3, r * 0.12); cl.rotation.x = Math.PI * 0.85; leg.add(cl);
      }
      s.add(leg); s.userData.leg = s.userData.leg || []; s.userData.leg.push({ leg, side });
    }
    g.add(s); segs.push({ g: s, r });
  }
  // Ponta do rabo: tufo de chama azul.
  const tail = segs[N - 1].g;
  const tuft = new THREE.Group(); tail.add(tuft);
  for (let k = 0; k < 3; k++) {
    const f = new THREE.Mesh(cone, flame); f.scale.set(0.2 * S, 0.9 * S, 0.2 * S);
    f.rotation.x = -Math.PI / 2 + (k - 1) * 0.35; f.position.z = -0.45 * S; tuft.add(f);
  }

  // ---------- Cabeça (olha para +Z) ----------
  const head = new THREE.Group(); g.add(head);
  const hs = S * 1.05;
  const skull = new THREE.Mesh(box, body); skull.scale.set(0.78 * hs, 0.56 * hs, 0.82 * hs); skull.position.set(0, 0.06 * hs, 0); head.add(skull);
  const brow = new THREE.Mesh(box, body); brow.scale.set(0.9 * hs, 0.16 * hs, 0.32 * hs); brow.position.set(0, 0.32 * hs, 0.28 * hs); brow.rotation.x = -0.25; head.add(brow);
  const snout = new THREE.Mesh(box, body); snout.scale.set(0.52 * hs, 0.32 * hs, 0.78 * hs); snout.position.set(0, 0.06 * hs, 0.72 * hs); head.add(snout);
  const nose = new THREE.Mesh(box, bright); nose.scale.set(0.4 * hs, 0.1 * hs, 0.12 * hs); nose.position.set(0, 0.2 * hs, 1.08 * hs); head.add(nose);
  const sh = new THREE.Mesh(sphere, shell); sh.scale.set(0.75 * hs, 0.6 * hs, 1.15 * hs); sh.position.z = 0.35 * hs; head.add(sh);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.14 * hs, 0.05 * hs); head.add(jaw);
  const jw = new THREE.Mesh(box, belly); jw.scale.set(0.46 * hs, 0.14 * hs, 1.0 * hs); jw.position.set(0, -0.06 * hs, 0.5 * hs); jaw.add(jw);
  for (const side of [-1, 1]) { // presas
    const t1 = new THREE.Mesh(cone, bright); t1.scale.set(0.05 * hs, 0.2 * hs, 0.05 * hs); t1.position.set(side * 0.18 * hs, -0.1 * hs, 1.0 * hs); t1.rotation.x = Math.PI; head.add(t1);
    const t2 = new THREE.Mesh(cone, bright); t2.scale.set(0.05 * hs, 0.16 * hs, 0.05 * hs); t2.position.set(side * 0.17 * hs, 0.06 * hs, 0.9 * hs); jaw.add(t2);
  }
  const mouthGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: C.glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  mouthGlow.position.set(0, -0.05 * hs, 1.05 * hs); mouthGlow.scale.setScalar(1.2 * hs); head.add(mouthGlow); mats.push(mouthGlow.material);
  const eyes = [];
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(sphere, bright); e.scale.set(0.09 * hs, 0.07 * hs, 0.07 * hs); e.position.set(side * 0.33 * hs, 0.22 * hs, 0.36 * hs); head.add(e);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xbfeaff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.copy(e.position); halo.scale.setScalar(0.45 * hs); head.add(halo); mats.push(halo.material); eyes.push(halo);
    // Chifres: dois galhos para trás.
    const hr = new THREE.Group(); hr.position.set(side * 0.26 * hs, 0.36 * hs, -0.12 * hs); hr.rotation.set(-1.05, 0, side * -0.35); head.add(hr);
    const h1 = new THREE.Mesh(cone, horn); h1.scale.set(0.09 * hs, 0.95 * hs, 0.09 * hs); h1.position.y = 0.45 * hs; hr.add(h1);
    const h2 = new THREE.Mesh(cone, horn); h2.scale.set(0.05 * hs, 0.38 * hs, 0.05 * hs); h2.position.set(side * 0.08 * hs, 0.42 * hs, 0.12 * hs); h2.rotation.set(0.7, 0, side * -0.5); hr.add(h2);
    // Juba nas bochechas.
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(cone, flame); m.scale.set(0.08 * hs, 0.42 * hs, 0.08 * hs);
      m.position.set(side * 0.42 * hs, (0.05 - k * 0.12) * hs, (-0.1 - k * 0.08) * hs); m.rotation.set(-1.2, 0, side * (1.1 + k * 0.2)); head.add(m);
    }
  }
  // Bigodes: dois fios compridos que ondulam.
  const whiskers = [];
  for (const side of [-1, 1]) {
    const pts = [];
    for (let k = 0; k <= 6; k++) pts.push(v3(0, 0, 0));
    const w = { side, pts, mesh: null, base: v3(side * 0.24 * hs, 0.05 * hs, 1.0 * hs) };
    whiskers.push(w);
  }
  const whiskGroup = new THREE.Group(); head.add(whiskGroup);
  function buildWhiskers(t) {
    for (const w of whiskers) {
      for (let k = 0; k <= 6; k++) {
        const u = k / 6;
        w.pts[k].set(w.base.x + w.side * u * 0.9 * hs, w.base.y - u * 0.25 * hs + Math.sin(t * 6 + u * 4 + w.side) * 0.18 * u * hs,
          w.base.z - u * 1.5 * hs + Math.cos(t * 5 + u * 3) * 0.12 * u * hs);
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(w.pts), 10, 0.028 * hs, 4, false);
      if (w.mesh) { w.mesh.geometry.dispose(); w.mesh.geometry = geo; } else { w.mesh = new THREE.Mesh(geo, whisk); whiskGroup.add(w.mesh); }
    }
  }
  buildWhiskers(0);
  const headHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: C.glow, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  headHalo.scale.setScalar(3.2 * hs); headHalo.position.z = 0.3 * hs; head.add(headHalo); mats.push(headHalo.material);
  const light = new THREE.PointLight(C.glow, 18, 9, 2); light.position.y = 0.3; head.add(light);

  // ---------- Caminho (a cabeça deixa um rastro e o corpo segue por ele) ----------
  const trail = []; // [{p: Vector3}] do mais novo (0) para o mais velho
  const LEN = (N + 2) * SP * S;
  function push(p) {
    if (trail.length && trail[0].p.distanceToSquared(p) < 0.0004) { trail[0].p.copy(p); return; }
    trail.unshift({ p: p.clone() });
    // corta o que ficou além do comprimento do corpo
    let d = 0;
    for (let i = 1; i < trail.length; i++) {
      d += trail[i].p.distanceTo(trail[i - 1].p);
      if (d > LEN + 1) { trail.length = i + 1; break; }
    }
  }
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();
  // Ponto a uma distância s ao longo do rastro (a partir da cabeça).
  function along(s, out) {
    let d = 0;
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1].p, b = trail[i].p, l = a.distanceTo(b);
      if (d + l >= s) return out.lerpVectors(a, b, l > 1e-6 ? (s - d) / l : 0);
      d += l;
    }
    const last = trail[trail.length - 1].p, prev = trail.length > 1 ? trail[trail.length - 2].p : last;
    out.copy(last);
    if (trail.length > 1) { tC.subVectors(last, prev).normalize(); out.addScaledVector(tC, s - d); }
    return out;
  }
  let clock = 0;
  const v = {
    g, head, N, segs, light,
    reset(pos, dir) {
      trail.length = 0;
      const d = dir.clone().normalize();
      for (let i = 30; i >= 0; i--) trail.push({ p: pos.clone().addScaledVector(d, -i * (LEN / 30)) });
      trail.reverse();
      push(pos);
      this.update(0, pos, {});
    },
    // s = { jaw: 0..1, glow: 0..1 (extra), hide: k (0..1 quanto do corpo aparece, para sair do cajado) }
    update(dt, pos, s = {}) {
      clock += dt;
      push(pos);
      const show = s.show == null ? 1 : clamp01(s.show);
      // Cabeça: olha para onde vai (do 1º segmento para a cabeça).
      head.position.copy(pos);
      along(SP * S * 0.9, tA);
      tB.subVectors(pos, tA);
      if (tB.lengthSq() > 1e-6) head.lookAt(tB.add(pos));
      jaw.rotation.x = 0.85 * clamp01(s.jaw || 0);
      mouthGlow.material.opacity = 0.9 * clamp01(s.jaw || 0) + (s.charge || 0);
      mouthGlow.scale.setScalar((1.2 + 2.2 * (s.charge || 0)) * hs);
      const pulse = 0.85 + 0.15 * Math.sin(clock * 9) + (s.glow || 0);
      shell.opacity = 0.17 * pulse; headHalo.material.opacity = 0.35 * pulse;
      body.emissiveIntensity = 0.55 + 0.25 * Math.sin(clock * 7) + 1.2 * (s.glow || 0);
      light.intensity = 16 * pulse;
      for (const e of eyes) e.material.opacity = 0.7 + 0.3 * Math.sin(clock * 13);
      if ((Math.floor(clock * 20) % 2) === 0) buildWhiskers(clock);
      // Corpo.
      const shown = Math.ceil(N * show);
      for (let i = 0; i < N; i++) {
        const sg = segs[i];
        sg.g.visible = i < shown;
        along((i + 1) * SP * S, tA);
        along((i + 0.6) * SP * S, tB);
        sg.g.position.copy(tA);
        sg.g.lookAt(tB);
        sg.g.rotateZ(Math.sin(clock * 3 + i * 0.5) * 0.15); // rola um pouco (ondula)
        if (sg.g.userData.leg) for (const L of sg.g.userData.leg) L.leg.rotation.x = 0.4 + Math.sin(clock * 8 + i + L.side) * 0.5;
      }
      tuft.rotation.z = clock * 6;
      for (const f of tuft.children) f.scale.y = (0.8 + 0.3 * Math.sin(clock * 20 + f.position.x * 10)) * S;
    },
    headPos(out) { return out.copy(head.position); },
    mouthPos(out) { head.updateMatrixWorld(true); return out.set(0, 0, 1.15 * hs).applyMatrix4(head.matrixWorld); },
    segPos(i, out) { return out.copy(segs[Math.max(0, Math.min(N - 1, i))].g.position); },
    dispose() {
      if (g.parent) g.parent.remove(g);
      for (const w of whiskers) if (w.mesh) w.mesh.geometry.dispose();
      for (const x of geos) x.dispose();
      for (const m of mats) m.dispose();
    },
  };
  return v;
}
