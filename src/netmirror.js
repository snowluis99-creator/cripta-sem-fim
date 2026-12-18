// Co-op (M6.8): "espelho" de tudo o que as bênçãos criam na cena, para a tela do Jogador 2 ver igual.
// O anfitrião simula; antes, só ia pela rede o que foi programado (heróis, esqueletos, golpes, efeitos principais).
// Agora:
//  1) Etiqueta: todo objeto colocado na cena ganha a marca de quem o colocou (pelo arquivo do código que chamou).
//     'K' = a tela do Jogador 2 já desenha isso sozinha (sala, heróis, esqueletos, recompensas...);
//     'X' = coisa de bênção/arma/chefe (escudo voando, cavalo, gancho, trenó...): só existe no anfitrião.
//     Bênçãos novas caem em 'X' sozinhas (o arquivo delas não está na lista do que o J2 já desenha).
//  2) O anfitrião manda cada objeto 'X' visível: um "molde" (peças, formas, cores, texturas), uma vez só, e a cada
//     envio só a posição/giro/tamanho e o que mudou dentro dele (peças que se mexem, cor, transparência).
//  3) Peças dos heróis e esqueletos que o anfitrião escondeu (escudo arremessado, espada atirada) somem também lá.
// A tela do J2 pede os moldes que não tem (nd) e monta cópias (MirrorView).
import * as THREE from 'three';
import { assetEntries } from './assets.js';

// ---------- 1) Etiqueta ----------
// Arquivos cujos objetos a tela do Jogador 2 já desenha por conta própria.
const KNOWN = new Set(['main.js', 'run.js', 'replica.js', 'client.js', 'coop.js', 'builder.js', 'rooms.js', 'generator.js', 'rewards.js',
  'merchant.js', 'hazards.js', 'projectiles.js', 'statusfx.js', 'statusicons.js', 'tavern.js', 'teamwork.js', 'weather.js', 'atmos.js',
  'livelight.js', 'ultra.js', 'lighter.js', 'camera.js', 'bet.js', 'betarena.js', 'betsim.js', 'menu.js', 'menuscene.js', 'menucrowd.js',
  'menuplays.js', 'title.js', 'titlescene.js', 'unlock.js', 'unlock_rogue.js', 'finale.js', 'bonesword.js', 'traps.js', 'graphics.js',
  'warmup.js', 'prewarm.js', 'pauseview.js', 'pause.js', 'shield.js', 'flail.js', 'player.js', 'heroes.js', 'enemies.js', 'ui.js', 'hud.js',
  'ultimate.js', 'rogue.js', 'shadow.js']);
// Ajudantes (não decidem; vale quem os chamou): efeitos, lascas, modelos, animação.
const NEUTRAL = new Set(['netmirror.js', 'vfx.js', 'debris.js', 'assets.js', 'characters.js', 'animation.js', 'capefix.js', 'materials.js',
  'three.module.min.js', 'three.module.js', 'SkeletonUtils.js', 'BufferGeometryUtils.js', 'props.js']);
const FILE_RE = /([A-Za-z0-9_.-]+\.js)(?:\?[^:\s)]*)?:\d+:\d+/;
export const NM = { quiet: 0, scene: null, on: true };

function decide() {
  NM.why = 'net';
  if (NM.quiet > 0) return 'K'; // efeito que já vai pela rede (vfx embrulhado no coop.js)
  const lim = Error.stackTraceLimit;
  Error.stackTraceLimit = 30;
  const st = new Error().stack || '';
  Error.stackTraceLimit = lim;
  for (const line of st.split('\n')) {
    const m = FILE_RE.exec(line);
    if (!m) continue;
    const f = m[1];
    if (NEUTRAL.has(f)) continue;
    NM.why = f; // (diagnóstico: quem colocou)
    return KNOWN.has(f) ? 'K' : 'X';
  }
  NM.why = '?';
  return 'K';
}

let installed = false;
export function installMirrorTags(scene) {
  NM.scene = scene;
  if (installed) return;
  installed = true;
  const P = THREE.Object3D.prototype, add = P.add;
  P.add = function (...objs) {
    const r = add.apply(this, objs);
    if (!NM.on || !NM.scene) return r;
    let root = this;
    for (let d = 0; d < 60 && root.parent; d++) root = root.parent;
    if (root !== NM.scene) return r;
    let tag = null;
    for (const o of objs) if (o && o !== this && o.isObject3D && !o.userData.nmCopy) { if (o.userData.nmKnown) { o.userData.nsrc = 'K'; continue; } o.userData.nsrc = tag || (tag = decide()); o.userData.nwhy = NM.why; }
    return r;
  };
}

// ---------- peças de modelo (iguais nas duas telas) ----------
const SLOTS = ['map', 'alphaMap', 'emissiveMap', 'aoMap', 'lightMap', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'specularMap',
  'envMap', 'displacementMap', 'gradientMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'transmissionMap'];
let AN = 0; // quantos modelos havia quando a lista foi feita (chegou mais um, ex. cavalo = refaz)
let A = null; // { geo: Map(geometria->chave), mesh: Map(chave->malha), img: Map(source->chave), imgRev: Map(chave->source) }
function assets() {
  const all = assetEntries();
  if (A && AN === all.length) return A;
  AN = all.length;
  A = { geo: new Map(), mesh: new Map(), img: new Map(), imgRev: new Map() };
  for (const [path, gltf] of all) {
    let k = 0;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const key = `${path}|${k++}`;
      if (!A.geo.has(o.geometry)) A.geo.set(o.geometry, key);
      A.mesh.set(key, o);
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m, j) => {
        for (const s of SLOTS) {
          const t = m && m[s];
          if (t && t.source && !A.img.has(t.source)) { const ik = `${key}|${j}|${s}`; A.img.set(t.source, ik); A.imgRev.set(ik, t.source); }
        }
      });
    });
  }
  return A;
}

// ---------- números ----------
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const i100 = (v) => Math.round(v * 100);
const i1000 = (v) => Math.round(v * 1000);
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + s.length.toString(36);
}
const typeCode = (o) => (o.isSkinnedMesh ? 'K' : o.isInstancedMesh ? 'I' : o.isMesh ? 'M' : o.isSprite ? 'S' : o.isPoints ? 'P'
  : o.isLineLoop ? 'LL' : o.isLineSegments ? 'LS' : o.isLine ? 'L' : o.isBone ? 'B' : 'G');
const firstMat = (o) => (Array.isArray(o.material) ? o.material[0] : o.material);
const hex = (c) => (c ? c.getHex() : -1);
function matDyn(m) { // [cor, opacidade, emissivo, intensidade do emissivo]
  if (!m) return null;
  return [hex(m.color), m.opacity !== undefined ? r2(m.opacity) : 1, m.emissive ? m.emissive.getHex() : -1, m.emissiveIntensity !== undefined ? r2(m.emissiveIntensity) : 1];
}

const CHUNK = 2500;          // letras por pedaço de molde/recurso
const BUDGET = 3700;
const REFULL = 8;            // envios entre um completo e outro de um objeto parado (se a tela do J2 perdeu algum)         // bytes por envio (a presença aceita 4 KiB)
const enc = new TextEncoder();
const bytes = (o) => enc.encode(JSON.stringify(o)).length;
const _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

// ---------- 2) Anfitrião ----------
export class MirrorHost {
  constructor({ scene, combat }) {
    this.scene = scene; this.combat = combat;
    this.ids = new WeakMap(); this.nextId = 1;
    this.res = [];            // número -> texto (molde, forma ou imagem)
    this.resBy = new Map();   // conteúdo (hash) -> número
    this.geoRes = new WeakMap(); this.imgRes = new WeakMap(); this.tplBy = new Map();
    this.need = [];           // o que a tela do J2 pediu
    this.push = [];           // moldes novos (mandados uma vez sem pedido, na ordem: formas/imagens antes do molde)
    this.cursor = new Map();  // número -> próximo pedaço
    this.tick = 0; this.rot = 0;
    this.stats = { tpl: 0, inst: 0, cut: 0 };
  }

  addRes(obj) {
    const s = JSON.stringify(obj), h = fnv(s);
    let n = this.resBy.get(h);
    if (n === undefined) { n = this.res.length; this.res.push(s); this.resBy.set(h, n); this.push.push(n); } // novo: já vai sem esperar pedido
    return n;
  }

  geomRef(g) {
    const a = assets().geo.get(g);
    if (a) return a;
    let n = this.geoRes.get(g);
    if (n !== undefined) return n;
    let j;
    try {
      j = g.toJSON();
      delete j.uuid; delete j.metadata; j.uuid = 'g';
      const p = g.parameters;
      let sh = null;
      if (p && p.shapes) sh = (Array.isArray(p.shapes) ? p.shapes : [p.shapes]).map((s) => s.toJSON());
      if (j.data && j.data.attributes) for (const k in j.data.attributes) { const at = j.data.attributes[k]; if (at.type === 'Float32Array') at.array = at.array.map((v) => Math.round(v * 10000) / 10000); }
      n = this.addRes({ t: 'geo', g: j, sh });
    } catch (e) { n = -1; }
    this.geoRes.set(g, n);
    return n;
  }

  imgRef(src) {
    const a = assets().img.get(src);
    if (a) return a;
    let n = this.imgRes.get(src);
    if (n !== undefined && n.v === src.version) return n.n;
    let url = null;
    try {
      const d = src.data;
      if (d && (d.width || d.videoWidth)) {
        const w = d.width || d.videoWidth, h = d.height || d.videoHeight, k = Math.min(1, 128 / Math.max(w, h)); // imagem pequena = chega rápido
        {
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          if (d.data && d.data.length) { // DataTexture (RGBA de 8 bits)
            const id = new ImageData(new Uint8ClampedArray(d.data.buffer, d.data.byteOffset, w * h * 4), w, h);
            const c0 = document.createElement('canvas'); c0.width = w; c0.height = h; c0.getContext('2d').putImageData(id, 0, 0);
            c.getContext('2d').drawImage(c0, 0, 0, c.width, c.height);
          } else c.getContext('2d').drawImage(d, 0, 0, c.width, c.height);
          url = c.toDataURL('image/webp', 0.85); // webp (com transparência) é bem menor
          if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/png');
        }
      }
    } catch (e) { url = null; }
    const num = url ? this.addRes({ t: 'img', u: url }) : -1;
    this.imgRes.set(src, { n: num, v: src.version });
    return num;
  }

  texSpec(t) {
    if (!t || !t.source || t.isRenderTargetTexture || t.isCubeTexture) return null;
    const img = this.imgRef(t.source);
    if (img === -1) return null;
    return { i: img, w: [t.wrapS, t.wrapT], r: [r3(t.repeat.x), r3(t.repeat.y)], o: [r3(t.offset.x), r3(t.offset.y)], ro: r3(t.rotation),
      c: [r3(t.center.x), r3(t.center.y)], f: t.flipY ? 1 : 0, cs: t.colorSpace, mg: t.magFilter, mn: t.minFilter, mp: t.mapping };
  }

  matSpec(o, m, j) {
    if (!m) return null;
    const ak = assets().geo.get(o.geometry);
    if (ak) {
      const am = assets().mesh.get(ak);
      const base = am && (Array.isArray(am.material) ? am.material[j] : am.material);
      if (base && (base.type === m.type || (base.userData.ghost && m.userData.ghost)) && base.name === m.name && (base.map ? base.map.source : null) === (m.map ? m.map.source : null)) {
        return { a: `${ak}|${j}`, tr: m.transparent ? 1 : 0, dw: m.depthWrite ? 1 : 0, bl: m.blending, sd: m.side, dt: m.depthTest ? 1 : 0, wf: m.wireframe ? 1 : 0 };
      }
    }
    const tex = {};
    for (const s of SLOTS) if (m[s]) { tex[s] = m[s]; m[s] = null; }
    let json;
    try { json = m.toJSON(); } catch (e) { json = { type: 'MeshBasicMaterial', color: hex(m.color) }; }
    for (const s in tex) m[s] = tex[s];
    delete json.uuid; delete json.metadata; delete json.textures; delete json.images; delete json.userData;
    const tx = {};
    for (const s in tex) { const sp = this.texSpec(tex[s]); if (sp) tx[s] = sp; }
    if (Object.keys(tx).length) json.tx = tx;
    if (m.isShaderMaterial) { json = { type: 'MeshBasicMaterial', color: m.uniforms && m.uniforms.color ? hex(m.uniforms.color.value) : 0xffffff, transparent: true, opacity: 0.7 }; }
    return json;
  }

  // Molde: lista de peças (ordem fixa) — devolvida com as próprias peças e os valores "base" de cada uma.
  template(root) {
    const nodes = [], list = [];
    const walk = (o, parent) => {
      if (o.isLight || o.isCamera || o.userData.nmSkip) return;
      const i = list.length;
      list.push(o);
      const n = { p: parent, t: typeCode(o) };
      if (o.name) n.nm = o.name.slice(0, 40);
      if (i > 0) { n.ps = [r3(o.position.x), r3(o.position.y), r3(o.position.z)]; n.q = [r3(o.quaternion.x), r3(o.quaternion.y), r3(o.quaternion.z), r3(o.quaternion.w)]; n.s = [r3(o.scale.x), r3(o.scale.y), r3(o.scale.z)]; }
      if (!o.visible && i > 0) n.v = 0;
      if (o.renderOrder) n.ro = o.renderOrder;
      if (o.frustumCulled === false) n.fc = 0;
      if (o.geometry && !o.isSprite) n.g = this.geomRef(o.geometry);
      if (o.isSprite && (o.center.x !== 0.5 || o.center.y !== 0.5)) n.ce = [r3(o.center.x), r3(o.center.y)];
      if (o.material) n.mt = Array.isArray(o.material) ? o.material.map((m, j) => this.matSpec(o, m, j)) : this.matSpec(o, o.material, 0);
      if (o.material) n.d = matDyn(firstMat(o));
      if (o.isInstancedMesh) { n.ic = o.count; n.im = Array.from(o.instanceMatrix.array.subarray(0, o.count * 16), r3); }
      nodes.push(n);
      for (const c of o.children) walk(c, i);
    };
    walk(root, -1);
    list.forEach((o, i) => {
      if (!o.isSkinnedMesh || !o.skeleton) return;
      const bones = o.skeleton.bones.map((b) => list.indexOf(b));
      if (bones.some((b) => b < 0)) return;
      // Modelo que as duas telas têm (cavalo): só avisa; o esqueleto sai do modelo, pelos nomes dos ossos (o molde fica ~10x menor).
      const am = typeof nodes[i].g === 'string' ? assets().mesh.get(nodes[i].g) : null;
      if (am && am.isSkinnedMesh && am.skeleton.bones.length === bones.length && am.skeleton.bones.every((b, k) => b.name && b.name === o.skeleton.bones[k].name && b.name.length <= 40)) { nodes[i].sk = { a: 1 }; return; }
      nodes[i].sk = { b: bones, inv: o.skeleton.boneInverses.map((m) => m.elements.map(r3)), bm: o.bindMatrix.elements.map(r3), md: o.bindMode };
    });
    // Mesmo molde para objetos iguais com cor/posição das peças diferentes (faíscas, lascas): a diferença vai em cada envio.
    const stripM = (m) => { if (!m) return m; const c = { ...m }; delete c.color; delete c.opacity; delete c.emissive; delete c.emissiveIntensity; return c; };
    const key = fnv(JSON.stringify(nodes.map((n) => { const c = { ...n }; delete c.ps; delete c.q; delete c.s; delete c.v; delete c.d; if (c.mt) c.mt = Array.isArray(c.mt) ? c.mt.map(stripM) : stripM(c.mt); return c; })));
    let t = this.tplBy.get(key);
    if (!t) {
      // materiais repetidos viram uma tabela (o molde fica bem menor)
      const table = [], idx = new Map();
      const f = (sp) => { const k = JSON.stringify(sp); if (!idx.has(k)) { idx.set(k, table.length); table.push(sp); } return idx.get(k); };
      const packed = nodes.map((n) => (n.mt === undefined ? n : { ...n, mt: Array.isArray(n.mt) ? n.mt.map(f) : f(n.mt) }));
      t = { num: this.addRes({ t: 'tpl', n: packed, m: table }), base: nodes };
      this.tplBy.set(key, t);
    }
    return { num: t.num, list, base: t.base };
  }

  // Assinatura rápida (muda quando o objeto troca de peças/formas/materiais).
  sig(root) {
    let s = '';
    root.traverse((o) => { s += `${o.id}${typeCode(o)}${o.children.length}${o.geometry ? o.geometry.id : ''}${o.material ? (Array.isArray(o.material) ? o.material.map((m) => m.id).join('.') : o.material.id) : ''},`; });
    return s;
  }

  // Valores que mudaram desde o molde: [peça, código, valores...]
  dyn(info) {
    const out = [];
    const { list, base } = info;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], b = base[i];
      if (i > 0) {
        if (Math.abs(o.position.x - b.ps[0]) > 0.006 || Math.abs(o.position.y - b.ps[1]) > 0.006 || Math.abs(o.position.z - b.ps[2]) > 0.006) out.push(i, 'p', i100(o.position.x), i100(o.position.y), i100(o.position.z));
        const q = o.quaternion;
        if (Math.abs(q.x * b.q[0] + q.y * b.q[1] + q.z * b.q[2] + q.w * b.q[3]) < 0.99995) out.push(i, 'q', i1000(q.x), i1000(q.y), i1000(q.z), i1000(q.w));
        if (Math.abs(o.scale.x - b.s[0]) > 0.006 || Math.abs(o.scale.y - b.s[1]) > 0.006 || Math.abs(o.scale.z - b.s[2]) > 0.006) out.push(i, 's', i100(o.scale.x), i100(o.scale.y), i100(o.scale.z));
        if ((b.v === 0) === o.visible) out.push(i, 'v', o.visible ? 1 : 0);
      }
      if (b.d) {
        const d = matDyn(firstMat(o));
        if (d[0] !== b.d[0]) out.push(i, 'c', d[0]);
        if (Math.abs(d[1] - b.d[1]) > 0.015) out.push(i, 'o', d[1]);
        if (d[2] !== b.d[2]) out.push(i, 'e', d[2]);
        if (Math.abs(d[3] - b.d[3]) > 0.015) out.push(i, 'E', d[3]);
      }
      if (o.isInstancedMesh && o.count !== b.ic) out.push(i, 'n', o.count);
    }
    return out;
  }

  // Heróis e esqueletos: de quem é a peça (para seguir junto na tela do J2).
  markEntities() {
    this.combat.players.forEach((p, i) => { p.group.userData.nent = ['h', i]; });
    for (const e of this.combat.enemies) if (!e.pvpOwner) e.group.userData.nent = ['e', e.id];
    if (this.combat.bro) for (const j of this.combat.bro.jumps) j.e.group.userData.nent = ['e', j.e.id]; // Venham, Irmãos: no ar
  }

  collect() {
    const out = [];
    const visit = (o) => {
      for (const c of o.children) {
        if (!c.visible || c.isLight || c.userData.nmSkip) continue;
        if (c.userData.nsrc === 'X' && !c.userData.nent) { out.push(c); continue; }
        visit(c);
      }
    };
    visit(this.scene);
    return out;
  }

  ref(o) {
    let q = o.parent, anchor = null;
    while (q && q !== this.scene) {
      if (q.userData.nent) {
        // âncora: a peça com nome mais perto (que seja a 1ª com esse nome no herói/esqueleto)
        let a = o.parent;
        while (a && a !== q && !(a.name && q.getObjectByName(a.name) === a)) a = a.parent;
        anchor = a && a !== q ? a : q;
        return { ent: q.userData.nent, anchor, name: anchor === q ? '' : anchor.name };
      }
      q = q.parent;
    }
    return null;
  }

  // Peças escondidas dos heróis (ordem fixa; pula o que é de bênção).
  static parts(group) {
    const out = [];
    const walk = (o, vis) => {
      for (const c of o.children) {
        if (c.userData.nsrc === 'X' || c.userData.nmCopy || c.isLight) continue;
        const v = vis && c.visible;
        if (c.isMesh || c.isSprite || c.isPoints || c.isLine) out.push([c, v]);
        walk(c, v);
      }
    };
    walk(group, true);
    return out;
  }

  hidden() {
    // Heróis: peças escondidas + peças que o código mexeu (corrente do mangual, escudo fora do braço) ou recoloriu (capa).
    const h = this.combat.players.map((p) => {
      const ps = MirrorHost.parts(p.group), mv = [], col = [];
      ps.forEach(([o], i) => {
        const m = firstMat(o);
        let z = o.userData.nm0;
        if (!z) z = o.userData.nm0 = { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), d: matDyn(m) };
        if (!o.isSkinnedMesh && (o.position.distanceToSquared(z.p) > 0.0004 || Math.abs(o.quaternion.dot(z.q)) < 0.9999 || o.scale.distanceToSquared(z.s) > 0.0004)) {
          const q = o.quaternion;
          mv.push([i, i100(o.position.x), i100(o.position.y), i100(o.position.z), i1000(q.x), i1000(q.y), i1000(q.z), i1000(q.w), i100(o.scale.x), i100(o.scale.y), i100(o.scale.z)]);
        }
        const d = matDyn(m);
        if (d && z.d && (d[0] !== z.d[0] || d[2] !== z.d[2] || Math.abs(d[3] - z.d[3]) > 0.02 || Math.abs(d[1] - z.d[1]) > 0.02)) col.push([i, ...d]);
      });
      const row = [ps.length, ps.map(([, v], i) => (v ? -1 : i)).filter((i) => i >= 0), mv, col];
      if (p.state === 'horse' && p.model) row.push(i100(p.model.position.y)); // montado: altura da sela (replica.js)
      return row;
    });
    const e = [];
    for (const en of this.combat.enemies) {
      if (en.pvpOwner || !en.alive) continue;
      const ps = MirrorHost.parts(en.group);
      const hid = ps.map(([, v], i) => (v ? -1 : i)).filter((i) => i >= 0);
      const key = hid.join(',');
      if (en.__nmHid0 === undefined) en.__nmHid0 = key;
      if (key !== en.__nmHid0) e.push([en.id, ps.length, hid]);
    }
    return { h, e };
  }

  // Monta o envio (sala "-ob"). focus = posição do herói do Jogador 2 (o que está perto vai primeiro).
  message(focus) {
    this.tick++;
    this.markEntities();
    const roots = this.collect();
    const items = [];
    for (const o of roots) {
      let info = o.userData.nmInfo;
      const s = this.sig(o);
      if (!info || info.sig !== s) {
        try { info = this.template(o); } catch (e) { continue; }
        info.sig = s;
        o.userData.nmInfo = info;
        this.stats.tpl++;
      }
      let id = this.ids.get(o);
      if (!id) { id = this.nextId++; this.ids.set(o, id); }
      const r = this.ref(o);
      if (r) {
        r.anchor.updateWorldMatrix(true, false);
        o.updateWorldMatrix(false, false);
        _m.copy(_mi.copy(r.anchor.matrixWorld).invert()).multiply(o.matrixWorld);
      } else { o.updateWorldMatrix(true, false); _m.copy(o.matrixWorld); }
      _m.decompose(_p, _q, _s);
      const sc = Math.abs(_s.x - _s.y) < 0.005 && Math.abs(_s.x - _s.z) < 0.005 ? i100(_s.x) : [i100(_s.x), i100(_s.y), i100(_s.z)];
      const ent = r ? [r.ent[0], r.ent[1], r.name] : 0;
      const it = [id, info.num, ent, i100(_p.x), i100(_p.y), i100(_p.z), i1000(_q.x), i1000(_q.y), i1000(_q.z), i1000(_q.w), sc];
      const d = this.dyn(info);
      if (d.length && bytes(d) > 1600) {
        // Muitas peças mexendo (gaiola de correntes): manda um pedaço por vez, em rodízio, sem "voltar ao molde" o resto.
        const ents = [];
        for (let k = 0; k < d.length;) { const c = d[k + 1], len = c === 'p' || c === 's' ? 5 : c === 'q' ? 6 : 3; ents.push(d.slice(k, k + len)); k += len; }
        const per = Math.max(1, Math.floor(ents.length * 1400 / bytes(d)));
        const start = (info.rot || 0) % ents.length;
        info.rot = start + per;
        const part = [];
        for (let k = 0; k < Math.min(per, ents.length); k++) part.push(...ents[(start + k) % ents.length]);
        it.push(part, 1);
      } else if (d.length) it.push(d);
      o.getWorldPosition(_p);
      const dist = focus ? Math.hypot(_p.x - focus.x, _p.z - focus.z) : 0;
      // Parado igual ao último envio: vai só o número ("continua aqui"); completo de novo a cada REFULL envios.
      const str = JSON.stringify(it);
      const same = it.length <= 12 && info.lastStr === str && info.lastId === id && this.tick - info.fullAt < REFULL;
      items.push([dist, same ? id : it, same ? null : { info, str, id }]);
    }
    items.sort((a, b) => a[0] - b[0]);
    const sentFull = (x) => { if (x) { x.info.lastStr = x.str; x.info.lastId = x.id; x.info.fullAt = this.tick; } };
    const msg = { k: this.tick, i: [], f: 1, hd: this.hidden() };
    let size = bytes(msg);
    // Os mais perto vão sempre; se não couber tudo, o resto vai em rodízio (cada um a cada poucos envios).
    const lim = BUDGET - (this.need.length || this.push.length ? 1800 : 0); // pedido da tela do J2: metade do envio para moldes
    let k = 0;
    for (; k < items.length; k++) {
      const b = bytes(items[k][1]) + 1;
      if (size + b > lim * 0.55) break;
      msg.i.push(items[k][1]); size += b; sentFull(items[k][2]);
    }
    if (k < items.length) {
      const rest = items.length - k;
      let j = 0;
      for (; j < rest; j++) {
        const it = items[k + ((this.rot + j) % rest)][1], b = bytes(it) + 1;
        if (size + b > lim) break;
        msg.i.push(it); size += b; sentFull(items[k + ((this.rot + j) % rest)][2]);
      }
      if (j < rest) { msg.f = 0; this.stats.cut++; this.rot = (this.rot + j) % rest; } else this.rot = 0;
    }
    // Pedaços de moldes: o que a tela do J2 pediu primeiro; depois os novos. Enche o espaço que sobrou.
    let room = BUDGET - size - 40;
    const used = new Set(), out = [];
    const nextNeed = () => { for (let k = 0; k < this.need.length; k++) { const q = this.need[(this.tick + k) % this.need.length]; if (!used.has(q) && this.res[q] !== undefined) return q; } return -1; };
    const nextPush = () => { for (let k = 0; k < this.push.length; k++) { const q = this.push[k]; if ((this.cursor.get(q) || 0) >= this.res[q].length) { this.push.splice(k, 1); this.cursor.delete(q); k--; continue; } if (!used.has(q)) return q; } return -1; };
    while (room > 300 && out.length < 12) {
      let n = nextNeed();
      if (n < 0) n = nextPush();
      if (n < 0) break;
      used.add(n);
      const txt = this.res[n];
      let off = this.cursor.get(n) || 0;
      if (off >= txt.length) off = 0;
      let piece = txt.slice(off, off + room - 30);
      while (piece.length && bytes(piece) > room - 30) piece = piece.slice(0, Math.floor(piece.length * 0.8)); // letras acentuadas ocupam mais
      if (!piece.length) break;
      out.push([n, off, txt.length, piece]);
      this.cursor.set(n, off + piece.length);
      room -= bytes(piece) + 40;
    }
    if (out.length) msg.c = out;
    this.stats.inst = items.length;
    return msg;
  }
}

// ---------- 3) Tela do Jogador 2 ----------
const LOADER = new THREE.ObjectLoader();
const MLOADER = new THREE.MaterialLoader();
const STALE = 0.3; // s sem aparecer num envio completo = some

export class MirrorView {
  constructor(scene, getEntity) {
    this.scene = scene;
    this.getEntity = getEntity; // (['h', i] | ['e', id]) -> grupo
    this.res = new Map();   // número -> dado pronto (molde, geometria, imagem)
    this.parts = new Map(); // número -> { n, got: [] }
    this.need = new Set();
    this.inst = new Map();  // id -> { obj, list, tpl, seen }
    this.time = 0;
    this.lastK = -1;
    this.hd = null;
    this.forced = new Map(); // peça -> visibilidade original (heróis/esqueletos)
    this.movedOrig = new Map(); this.paintOrig = new Map();
    this.texCache = new Map(); this.matCache = new Map();
  }

  needs() { return [...this.need].slice(0, 40); }

  receive(msg) {
    if (!msg || msg.k === this.lastK) return;
    this.lastK = msg.k;
    if (msg.c) for (const c of msg.c) this.chunk(c);
    for (const it of msg.i || []) this.apply(it);
    if (msg.f) for (const [id, s] of this.inst) if (this.time - s.seen > STALE) this.drop(id);
    this.hd = msg.hd || null;
  }

  chunk([n, off, total, txt]) {
    if (this.res.has(n) || typeof txt !== 'string' || !(total > 0) || off < 0 || off + txt.length > total) return;
    let p = this.parts.get(n);
    if (!p || p.n !== total) { p = { n: total, chars: new Array(total), have: 0 }; this.parts.set(n, p); }
    for (let i = 0; i < txt.length; i++) if (p.chars[off + i] === undefined) { p.chars[off + i] = txt[i]; p.have++; }
    if (p.have < total) { this.need.add(n); return; }
    this.parts.delete(n);
    let data;
    try { data = JSON.parse(p.chars.join('')); } catch (e) { this.need.add(n); return; }
    this.load(n, data);
  }

  load(n, data) {
    if (data.t === 'img') {
      const img = new Image();
      this.res.set(n, { pending: true });
      img.onload = () => { this.res.set(n, { src: new THREE.Source(img) }); this.need.delete(n); };
      img.onerror = () => { this.res.set(n, { bad: true }); this.need.delete(n); };
      img.src = data.u;
      return;
    }
    if (data.t === 'geo') {
      let g = null;
      try {
        const shapes = data.sh ? LOADER.parseShapes(data.sh) : {};
        if (data.sh) data.g.parameters && (data.g.shapes = data.sh.map((s) => s.uuid));
        g = LOADER.parseGeometries([data.g], shapes)[data.g.uuid];
      } catch (e) { g = null; }
      this.res.set(n, g ? { geo: g } : { bad: true });
    } else if (data.t === 'tpl') {
      const tb = data.m || [];
      this.res.set(n, { tpl: data.n.map((nd) => (nd.mt === undefined ? nd : { ...nd, mt: Array.isArray(nd.mt) ? nd.mt.map((i) => tb[i]) : tb[nd.mt] })) });
    }
    this.need.delete(n);
  }

  // Tudo o que o molde precisa já chegou? (pede o que falta)
  ready(n) {
    const r = this.res.get(n);
    if (!r) { if (!this.parts.has(n) || true) this.need.add(n); return false; }
    if (!r.tpl) return false;
    if (r.ok) return true;
    let ok = true;
    const want = (x) => { if (typeof x !== 'number' || x < 0) return; const q = this.res.get(x); if (!q) { this.need.add(x); ok = false; } else if (q.pending) ok = false; };
    for (const nd of r.tpl) {
      want(nd.g);
      for (const m of nd.mt ? (Array.isArray(nd.mt) ? nd.mt : [nd.mt]) : []) if (m && m.tx) for (const s in m.tx) want(m.tx[s].i);
    }
    if (ok) r.ok = true;
    return ok;
  }

  image(i) {
    if (typeof i === 'string') { assets(); return A.imgRev.get(i) || null; }
    const r = this.res.get(i);
    return r && r.src ? r.src : null;
  }

  // Material de cada cópia: clone de um modelo guardado (a mesma receita não é montada de novo).
  material(spec) {
    if (!spec) return new THREE.MeshBasicMaterial({ visible: false });
    const key = JSON.stringify(spec);
    let pr = this.matCache.get(key);
    if (!pr) { pr = this.makeMaterial(spec); this.matCache.set(key, pr); }
    return pr.clone();
  }

  makeMaterial(spec) {
    if (spec.a) {
      assets();
      const [path, k, j] = spec.a.split('|');
      const am = A.mesh.get(`${path}|${k}`);
      const base = am && (Array.isArray(am.material) ? am.material[+j] : am.material);
      const m = base ? base.clone() : new THREE.MeshStandardMaterial();
      if (base && base.onBeforeCompile && base.userData.ghost) { m.onBeforeCompile = base.onBeforeCompile; m.customProgramCacheKey = base.customProgramCacheKey; } // Cavalo Fantasma espectral
      m.transparent = !!spec.tr; m.depthWrite = !!spec.dw; m.depthTest = spec.dt !== 0; m.wireframe = !!spec.wf;
      if (spec.bl !== undefined) m.blending = spec.bl;
      if (spec.sd !== undefined) m.side = spec.sd;
      return m;
    }
    const json = { ...spec };
    const tx = json.tx; delete json.tx;
    const texs = {};
    if (tx) {
      for (const s in tx) {
        const t = tx[s], src = this.image(t.i);
        if (!src) continue;
        const tk = JSON.stringify(t);
        let tex = this.texCache.get(tk); // a mesma textura para todas as cópias (não cria uma por faísca)
        if (tex) { texs[`t_${s}`] = tex; json[s] = `t_${s}`; continue; }
        tex = new THREE.Texture();
        this.texCache.set(tk, tex);
        tex.source = src;
        tex.wrapS = t.w[0]; tex.wrapT = t.w[1]; tex.repeat.set(t.r[0], t.r[1]); tex.offset.set(t.o[0], t.o[1]);
        tex.rotation = t.ro; tex.center.set(t.c[0], t.c[1]); tex.flipY = !!t.f; tex.colorSpace = t.cs;
        if (t.mg !== undefined) tex.magFilter = t.mg;
        if (t.mn !== undefined) tex.minFilter = t.mn;
        if (t.mp !== undefined) tex.mapping = t.mp;
        tex.needsUpdate = true;
        const id = `t_${s}`;
        texs[id] = tex; json[s] = id;
      }
    }
    MLOADER.setTextures(texs);
    let m;
    try { m = MLOADER.parse(json); } catch (e) { m = new THREE.MeshBasicMaterial({ color: json.color ?? 0xffffff }); }
    return m;
  }

  build(n) {
    const tpl = this.res.get(n).tpl;
    const list = [];
    tpl.forEach((nd, i) => {
      let geo = null;
      if (nd.g !== undefined) {
        if (typeof nd.g === 'string') { assets(); const am = A.mesh.get(nd.g); geo = am ? am.geometry : null; } else { const r = this.res.get(nd.g); geo = r && r.geo ? r.geo : null; }
      }
      const mats = nd.mt === undefined ? null : Array.isArray(nd.mt) ? nd.mt.map((s) => this.material(s)) : this.material(nd.mt);
      let o;
      switch (nd.t) {
        case 'M': o = new THREE.Mesh(geo || new THREE.BufferGeometry(), mats); break;
        case 'K': o = new THREE.SkinnedMesh(geo || new THREE.BufferGeometry(), mats); break;
        case 'I': {
          o = new THREE.InstancedMesh(geo || new THREE.BufferGeometry(), mats, Math.max(1, nd.ic || 1));
          if (nd.im) o.instanceMatrix.array.set(nd.im.slice(0, o.instanceMatrix.array.length));
          o.count = nd.ic || 0; break;
        }
        case 'S': o = new THREE.Sprite(mats || undefined); if (nd.ce) o.center.set(nd.ce[0], nd.ce[1]); break;
        case 'P': o = new THREE.Points(geo || new THREE.BufferGeometry(), mats); break;
        case 'L': o = new THREE.Line(geo || new THREE.BufferGeometry(), mats); break;
        case 'LS': o = new THREE.LineSegments(geo || new THREE.BufferGeometry(), mats); break;
        case 'LL': o = new THREE.LineLoop(geo || new THREE.BufferGeometry(), mats); break;
        case 'B': o = new THREE.Bone(); break;
        default: o = new THREE.Group();
      }
      o.userData.nmCopy = true;
      if (nd.nm) o.name = nd.nm;
      if (nd.ps) { o.position.fromArray(nd.ps); o.quaternion.fromArray(nd.q); o.scale.fromArray(nd.s); }
      if (nd.v === 0) o.visible = false;
      if (nd.ro) o.renderOrder = nd.ro;
      if (nd.fc === 0) o.frustumCulled = false;
      if (nd.d) this.setMat(o, nd.d);
      o.castShadow = false; o.receiveShadow = false;
      list.push(o);
      if (nd.p >= 0) list[nd.p].add(o);
    });
    tpl.forEach((nd, i) => {
      if (!nd.sk) return;
      if (nd.sk.a) {
        const am = A.mesh.get(nd.g); if (!am || !am.skeleton) return;
        const by = new Map(list.filter((x) => x.isBone || x.name).map((x) => [x.name, x]));
        const bs = am.skeleton.bones.map((x) => by.get(x.name)); if (bs.some((x) => !x)) return;
        list[i].bind(new THREE.Skeleton(bs, am.skeleton.boneInverses), am.bindMatrix); list[i].bindMode = am.bindMode;
        return;
      }
      const bones = nd.sk.b.map((b) => list[b]);
      const inv = nd.sk.inv.map((e) => new THREE.Matrix4().fromArray(e));
      try { list[i].bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4().fromArray(nd.sk.bm)); if (nd.sk.md) list[i].bindMode = nd.sk.md; } catch (e) { /* sem pele */ }
    });
    return list;
  }

  setMat(o, d) {
    const m = firstMat(o);
    if (!m) return;
    if (d[0] >= 0 && m.color) m.color.setHex(d[0]);
    if (m.opacity !== undefined) m.opacity = d[1];
    if (d[2] >= 0 && m.emissive) m.emissive.setHex(d[2]);
    if (m.emissiveIntensity !== undefined) m.emissiveIntensity = d[3];
  }

  apply(it) {
    if (typeof it === 'number') { const s0 = this.inst.get(it); if (s0) s0.seen = this.time; return; } // parado: continua igual
    const [id, n, ent, px, py, pz, qx, qy, qz, qw, sc, d, partial] = it;
    let s = this.inst.get(id);
    // Molde novo (o objeto mudou de peças): a cópia antiga continua na tela até o novo chegar, sem buraco.
    const keepOld = s && s.tpl !== n && !this.ready(n);
    if (s && s.tpl !== n && !keepOld) { this.drop(id); s = null; }
    if (!s) {
      if (!this.ready(n)) return;
      let list;
      try { list = this.build(n); } catch (e) { return; }
      s = { obj: list[0], list, tpl: n, seen: 0, touched: new Set() };
      this.inst.set(id, s);
    }
    s.seen = this.time;
    // pai: mundo ou a peça do herói/esqueleto
    let parent = this.scene;
    if (ent) {
      const g = this.getEntity(ent);
      if (!g) { s.obj.visible = false; return; }
      parent = (ent[2] && g.getObjectByName(ent[2])) || g;
    }
    if (s.obj.parent !== parent) parent.add(s.obj);
    s.obj.visible = true;
    s.obj.position.set(px / 100, py / 100, pz / 100);
    s.obj.quaternion.set(qx / 1000, qy / 1000, qz / 1000, qw / 1000).normalize();
    if (Array.isArray(sc)) s.obj.scale.set(sc[0] / 100, sc[1] / 100, sc[2] / 100); else s.obj.scale.setScalar(sc / 100);
    if (keepOld) return; // peças do molde antigo: só a posição
    // o que mudou dentro do objeto (o resto volta ao molde)
    const tpl = this.res.get(n).tpl, now = new Set();
    if (d) {
      for (let k = 0; k < d.length;) {
        const i = d[k], c = d[k + 1], o = s.list[i];
        if (!o) break;
        const key = `${i}${c}`;
        now.add(key);
        if (c === 'p') { o.position.set(d[k + 2] / 100, d[k + 3] / 100, d[k + 4] / 100); k += 5; }
        else if (c === 'q') { o.quaternion.set(d[k + 2] / 1000, d[k + 3] / 1000, d[k + 4] / 1000, d[k + 5] / 1000).normalize(); k += 6; }
        else if (c === 's') { o.scale.set(d[k + 2] / 100, d[k + 3] / 100, d[k + 4] / 100); k += 5; }
        else if (c === 'v') { o.visible = !!d[k + 2]; k += 3; }
        else if (c === 'n') { if (o.isInstancedMesh) o.count = Math.min(d[k + 2], o.instanceMatrix.count); k += 3; }
        else {
          const m = firstMat(o), v = d[k + 2];
          if (m) {
            if (c === 'c' && m.color) m.color.setHex(v);
            else if (c === 'o') m.opacity = v;
            else if (c === 'e' && m.emissive) m.emissive.setHex(v);
            else if (c === 'E') m.emissiveIntensity = v;
          }
          k += 3;
        }
      }
    }
    if (partial) { for (const key of now) s.touched.add(key); return; } // só parte das peças veio: o resto fica como estava
    for (const key of s.touched) {
      if (now.has(key)) continue;
      const i = parseInt(key, 10), c = key.slice(String(i).length), o = s.list[i], nd = tpl[i];
      if (!o || !nd) continue;
      if (c === 'p') o.position.fromArray(nd.ps); else if (c === 'q') o.quaternion.fromArray(nd.q); else if (c === 's') o.scale.fromArray(nd.s);
      else if (c === 'v') o.visible = nd.v !== 0; else if (c === 'n') o.count = nd.ic || 0; else if (nd.d) this.setMat(o, nd.d);
    }
    s.touched = now;
  }

  drop(id) {
    const s = this.inst.get(id);
    if (!s) return;
    if (s.obj.parent) s.obj.parent.remove(s.obj);
    s.list.forEach((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => m.dispose && m.dispose()); });
    this.inst.delete(id);
  }

  clear() { for (const id of [...this.inst.keys()]) this.drop(id); }

  // Peças dos heróis/esqueletos escondidas no anfitrião (chamar depois de tudo o que mexe nos heróis no quadro).
  syncHidden(heroGroups, enemyGroup) {
    const hd = this.hd;
    const want = new Map();
    const moved = new Map(), painted = new Map();
    const take = (group, n, hid, mv, col) => {
      if (!group) return;
      const ps = MirrorHost.parts(group);
      if (ps.length !== n) return;
      const set = new Set(hid);
      ps.forEach(([o], i) => want.set(o, !set.has(i)));
      for (const m of mv || []) { const o = ps[m[0]] && ps[m[0]][0]; if (o) moved.set(o, m); }
      for (const c of col || []) { const o = ps[c[0]] && ps[c[0]][0]; if (o) painted.set(o, c); }
    };
    if (hd) {
      (hd.h || []).forEach((h, i) => { if (h) take(heroGroups[i], h[0], h[1], h[2], h[3]); });
      for (const [id, n, hid] of hd.e || []) take(enemyGroup(id), n, hid);
    }
    // posição/cor: guarda a original daqui e devolve quando o anfitrião parar de mandar
    for (const [o, z] of this.movedOrig) if (!moved.has(o)) { o.position.copy(z.p); o.quaternion.copy(z.q); o.scale.copy(z.s); this.movedOrig.delete(o); }
    for (const [o, m] of moved) {
      if (!this.movedOrig.has(o)) this.movedOrig.set(o, { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
      o.position.set(m[1] / 100, m[2] / 100, m[3] / 100); o.quaternion.set(m[4] / 1000, m[5] / 1000, m[6] / 1000, m[7] / 1000).normalize(); o.scale.set(m[8] / 100, m[9] / 100, m[10] / 100);
    }
    for (const [o, d] of this.paintOrig) if (!painted.has(o)) { this.setMat(o, d); this.paintOrig.delete(o); }
    for (const [o, c] of painted) {
      if (!this.paintOrig.has(o)) { const d = matDyn(firstMat(o)); if (!d) continue; this.paintOrig.set(o, d); }
      this.setMat(o, c.slice(1));
    }
    for (const [o, orig] of this.forced) if (!want.has(o)) { o.visible = orig; this.forced.delete(o); }
    for (const [o, v] of want) {
      if (o.visible === v) continue;
      if (!this.forced.has(o)) this.forced.set(o, o.visible);
      o.visible = v;
    }
  }

  update(dt) {
    this.time += dt;
    for (const [id, s] of this.inst) if (this.time - s.seen > 0.8) this.drop(id); // anfitrião parou de mandar (ou saiu do rodízio)
  }
}
