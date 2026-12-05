// Pausa durante a partida: o herói em 3D (arraste para girar) e a lista das bênçãos com a descrição.
// Tela de desenho própria e pequena; a cópia do herói divide modelos e materiais com o jogo (nada é apagado).
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { Animator } from './animation.js';
import { BLESSINGS, RARITY } from './blessings.js';
import { input } from './input.js';
import { swordsOf } from './swordskins.js';

export class PauseView {
  constructor(root) {
    const hero = document.createElement('div');
    hero.className = 'pv-hero';
    hero.innerHTML = '<canvas></canvas><p class="pv-tip">Arraste ou use o analógico direito para girar</p>'
      + '<div class="pv-sword" hidden><button type="button" data-sw="-1" title="Espada anterior (LB)">◀</button>'
      + '<div><small>Espada <b>LB/RB</b></small><span></span></div><button type="button" data-sw="1" title="Próxima espada (RB)">▶</button></div>';
    const bless = document.createElement('div');
    bless.className = 'pv-bless';
    bless.innerHTML = '<h3>Bênçãos</h3><div class="pv-list"></div><div class="pv-desc"></div>';
    root.prepend(hero);
    root.appendChild(bless);
    this.heroEl = hero; this.blessEl = bless;
    this.canvas = hero.querySelector('canvas');
    this.swordEl = hero.querySelector('.pv-sword');
    this.swordEl.addEventListener('click', (e) => { const b = e.target.closest('[data-sw]'); if (b) this.cycleSword(+b.dataset.sw); });
    this.listEl = bless.querySelector('.pv-list');
    this.descEl = bless.querySelector('.pv-desc');
    this.yaw = 0; this.spin = 0; this.drag = null; this.loop = false;

    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { this.drag = e.clientX; this.spin = 0; c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => {
      if (this.drag == null) return;
      const d = (e.clientX - this.drag) * 0.012;
      this.yaw += d; this.spin = d * 30; this.drag = e.clientX;
    });
    const up = () => { this.drag = null; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.yaw += Math.sign(e.deltaY) * 0.25; }, { passive: false });
    this.listEl.addEventListener('pointerover', (e) => { const b = e.target.closest('button'); if (b) this.select(b); });
    this.listEl.addEventListener('focusin', (e) => { const b = e.target.closest('button'); if (b) this.select(b); });
  }

  setup() {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffe6c4, 0x2a1e14, 1.6));
    const key = new THREE.DirectionalLight(0xffd7a0, 2.4); key.position.set(3, 5, 4); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fb6ff, 1.4); rim.position.set(-4, 3, -4); this.scene.add(rim);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.env = this.makeEnv();
    this.mats = new Map(); // material do jogo -> cópia com o reflexo desta tela
  }

  // Reflexo dos metais: o do jogo pertence a outra tela de desenho (aqui sairia preto), então faz um igual aqui.
  makeEnv() {
    const sc = new THREE.Scene();
    // fundo cinza-quente (sem ele o metal reflete o vazio e a armadura fica preta)
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(12, 24, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.62, 0.58, 0.54), side: THREE.BackSide })));
    const fl = new THREE.Mesh(new THREE.CircleGeometry(11, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.42, 0.36, 0.3) }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = -3; sc.add(fl);
    const spot = (x, y, z, r, col) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: col }));
      m.position.set(x, y, z); sc.add(m);
    };
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; spot(Math.sin(a) * 8, 1.5 + (i % 2) * 1.5, Math.cos(a) * 8, 1.1, new THREE.Color(4, 2.3, 1.1)); }
    spot(0, 9, 0, 5, new THREE.Color(0.5, 0.48, 0.46));
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.45; spot(Math.sin(a) * 7, 5.5, -Math.cos(a) * 7, 1.3, new THREE.Color(1.6, 1.45, 1.3)); }
    const pm = new THREE.PMREMGenerator(this.renderer);
    const t = pm.fromScene(sc, 0.02).texture;
    pm.dispose();
    return t;
  }

  localMat(m) {
    if (!m || !m.envMap) return m;
    let c = this.mats.get(m);
    if (!c) { c = m.clone(); c.envMap = this.env; this.mats.set(m, c); }
    return c;
  }

  // player = herói de quem pausou (null = sem painéis, ex.: Jogador 2 pela rede)
  show(player) {
    this.player = player;
    this.heroEl.hidden = this.blessEl.hidden = !player;
    if (!player) { this.hide(); return; }
    this.fillBlessings(player);
    this.fillSword(player);
    try { this.makeHero(player); } catch (e) { console.error(e); this.heroEl.hidden = true; return; }
    if (!this.loop) { this.loop = true; this.last = performance.now(); requestAnimationFrame((t) => this.frame(t)); }
  }

  hide() {
    this.loop = false;
    if (this.model) { this.pivot.remove(this.model); this.model = null; this.anim = null; }
  }

  setVisible(on) { this.heroEl.hidden = this.blessEl.hidden = !on || !this.player; }

  makeHero(pl) {
    this.setup();
    if (this.model) this.pivot.remove(this.model);
    const m = SkeletonUtils.clone(pl.model);
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.material = Array.isArray(o.material) ? o.material.map((x) => this.localMat(x)) : this.localMat(o.material);
    });
    this.pivot.add(m);
    this.model = m;
    this.anim = new Animator(m);
    const idle = (pl.hero && pl.hero.anims && pl.hero.anims.idle) || 'Idle_A';
    try { this.anim.play(idle, { fade: 0 }); } catch (e) { this.anim.play('Idle_A', { fade: 0 }); }
    this.anim.mixer.update(0);
    // enquadra o herói (heróis gigantes/montados também cabem)
    m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m, true);
    const h = Math.max(1.5, Math.min(8, box.isEmpty() ? 2.6 : box.max.y - Math.min(0, box.min.y)));
    const w = box.isEmpty() ? 2 : Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    const size = Math.max(h, w * 0.9);
    const dist = (size * 0.74) / Math.tan(THREE.MathUtils.degToRad(15));
    this.camera.position.set(0, h * 0.55, dist);
    this.camera.lookAt(0, h * 0.48, 0);
    this.yaw = 0.15; this.spin = 0;
  }

  fillBlessings(pl) {
    const owned = pl.blessings || {};
    const list = BLESSINGS.filter((b) => owned[b.id] > 0);
    this.items = list;
    this.listEl.innerHTML = list.length ? list.map((b, i) => {
      const r = RARITY[b.rarity] || RARITY.common;
      return `<button type="button" data-i="${i}" style="--rc:${r.color}"><i>${b.icon}</i><span>${b.name}</span>${owned[b.id] > 1 ? `<b>×${owned[b.id]}</b>` : ''}</button>`;
    }).join('') : '<p class="pv-none">Nenhuma bênção ainda.</p>';
    this.descEl.innerHTML = '';
    this.descEl.hidden = !list.length;
    const first = this.listEl.querySelector('button');
    if (first) this.select(first);
  }

  select(btn) {
    const b = this.items[+btn.dataset.i];
    if (!b) return;
    this.listEl.querySelectorAll('.on').forEach((e) => e.classList.remove('on'));
    btn.classList.add('on');
    const owned = this.player.blessings || {};
    const n = owned[b.id] || 1;
    const r = RARITY[b.rarity] || RARITY.common;
    let txt = '';
    try { txt = b.desc(n); } catch (e) { txt = ''; }
    this.descEl.style.setProperty('--rc', r.color);
    this.descEl.innerHTML = `<div class="pv-dn"><i>${b.icon}</i> ${b.name}</div>`
      + `<div class="pv-dr">${r.name}${n > 1 ? ` · nível ${n}` : ''}</div><div class="pv-dd">${txt}</div>`
      + (b.risk ? `<div class="pv-risk">⚠ ${b.risk}</div>` : '');
  }

  // Espadas das bênçãos (swordskins.js): mostra a escolhida; com 2+ liberadas dá para alternar.
  fillSword(pl) {
    const list = swordsOf(pl);
    this.swordEl.hidden = list.length < 2;
    if (list.length < 2) return;
    const cur = list.find((s) => s.id === (pl.swordSkin || 'base')) || list[0];
    const i = list.indexOf(cur);
    this.swordEl.querySelector('span').textContent = `${cur.name} (${i + 1}/${list.length})`;
  }

  cycleSword(d) {
    const pl = this.player, list = swordsOf(pl);
    if (!pl || list.length < 2 || typeof pl.setSwordSkin !== 'function') return false;
    const i = Math.max(0, list.findIndex((s) => s.id === (pl.swordSkin || 'base')));
    pl.setSwordSkin(list[(i + d + list.length) % list.length].id);
    this.fillSword(pl);
    const yaw = this.yaw;
    try { this.makeHero(pl); } catch (e) { console.error(e); }
    this.yaw = yaw;
    return true;
  }

  buttons() { return [...this.listEl.querySelectorAll('button')]; }

  frame(now) {
    if (!this.loop) return;
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    const rx = input.rightStickX(); // controle: analógico direito gira
    if (rx && this.drag == null) { this.yaw += rx * 3.2 * dt; this.spin = rx * 3.2; }
    else if (this.drag == null && Math.abs(this.spin) > 0.01) { this.yaw += this.spin * dt; this.spin *= Math.pow(0.04, dt); }
    this.pivot.rotation.y = this.yaw;
    if (this.anim) this.anim.mixer.update(dt);
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight;
    if (w && h) {
      if (c.width !== Math.round(w * this.renderer.getPixelRatio()) || c.height !== Math.round(h * this.renderer.getPixelRatio())) {
        this.renderer.setSize(w, h, false);
        this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
      }
      this.renderer.render(this.scene, this.camera);
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}
