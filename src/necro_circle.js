// Sala do Círculo de Invocação (andar 2, pedido do dono 14/12).
// Um círculo de invocação roxo pintado no chão. Passar por cima apaga o pedaço por onde o herói passou.
// Quando o último inimigo da onda cai, se o círculo não estiver todo apagado ele brilha e revive todos os
// inimigos derrotados na onda (no lugar onde caíram). Na onda seguinte o círculo é desenhado de novo.
import * as THREE from 'three';
import { audio } from './audio.js';
import { floorRing } from './necro_kit.js';

export const CIRCLE = {
  erase: 0.95,     // raio do "pé" que apaga
  done: 0.93,      // apagou 93% = o resto some sozinho (pontinhas difíceis de alcançar)
  charge: 1.5,     // segundos brilhando antes de reviver (dá para terminar de apagar nesse tempo)
  maxRevive: 10,
  color: 0xa040ff,
  hot: 0xffd6ff,
};

export class Circle {
  constructor(ctx) {
    const [cx, cz, R] = ctx.room.circle;
    Object.assign(this, { ctx, cx, cz, R });
    this.g = new THREE.Group();
    this.g.name = 'circulo';
    this.g.position.set(cx, 0, cz);
    ctx.group.add(this.g);
    this.mat = new THREE.MeshBasicMaterial({ color: CIRCLE.color, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
    this.geo = new THREE.BoxGeometry(1, 0.02, 1);
    this.pieces = [];
    const ring = (r, w, step = 0.5) => {
      const n = Math.ceil((Math.PI * 2 * r) / step);
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        this.piece(Math.sin(a0) * r, Math.cos(a0) * r, Math.sin(a1) * r, Math.cos(a1) * r, w);
      }
    };
    const line = (x0, z0, x1, z1, w, step = 0.55) => {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
      for (let i = 0; i < n; i++) this.piece(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, x0 + (x1 - x0) * (i + 1) / n, z0 + (z1 - z0) * (i + 1) / n, w);
    };
    ring(R, 0.28);
    ring(R - 0.85, 0.18);
    ring(R * 0.3, 0.16, 0.45);
    // Estrela de 5 pontas presa no anel de dentro.
    const ri = R - 0.85, pts = [];
    for (let k = 0; k < 5; k++) { const a = Math.PI + (k / 5) * Math.PI * 2; pts.push([Math.sin(a) * ri, Math.cos(a) * ri]); }
    for (let k = 0; k < 5; k++) { const a = pts[k], b = pts[(k + 2) % 5]; line(a[0], a[1], b[0], b[1], 0.2); }
    // Runas entre os dois anéis: tracinhos.
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + 0.11, r0 = R - 0.62, r1 = R - 0.22;
      this.piece(Math.sin(a) * r0, Math.cos(a) * r0, Math.sin(a) * r1, Math.cos(a) * r1, 0.12);
      if (k % 2) { const b = a + 0.06; this.piece(Math.sin(a - 0.05) * (r0 + 0.2), Math.cos(a - 0.05) * (r0 + 0.2), Math.sin(b) * (r0 + 0.2), Math.cos(b) * (r0 + 0.2), 0.1); }
    }
    // Brilho fraco embaixo (pulsa; fica forte quando o círculo vai reviver).
    this.disc = floorRing(0.01, R + 0.5, 0x7a20ff, 0.1);
    this.disc.position.y = 0.025;
    this.g.add(this.disc);
    this.total = this.pieces.length;
    this.erased = 0;
    this.state = 'drawn'; // drawn | charge | erased
    this.kills = [];
    this.t = 0;
    this.dustT = 0;
    this.hintT = 1.6;
  }

  piece(x0, z0, x1, z1, w) {
    const len = Math.hypot(x1 - x0, z1 - z0), m = new THREE.Mesh(this.geo, this.mat);
    m.position.set((x0 + x1) / 2, 0.04, (z0 + z1) / 2);
    m.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
    m.scale.set(len + 0.05, 1, w);
    m.renderOrder = 3;
    this.g.add(m);
    this.pieces.push({ m, x: this.cx + m.position.x, z: this.cz + m.position.z, on: true });
  }

  get frac() { return this.erased / this.total; }

  onWave(i) {
    this.kills = [];
    if (i === 0) return;
    // Onda nova: o círculo é desenhado de novo.
    for (const pc of this.pieces) { pc.on = true; pc.m.visible = true; }
    this.erased = 0;
    this.state = 'drawn';
    this.mat.color.setHex(CIRCLE.color);
    const c = new THREE.Vector3(this.cx, 0, this.cz);
    this.ctx.vfx.ring(c, CIRCLE.color, this.R, 1);
    this.ctx.vfx.smoke(c, CIRCLE.color, 12);
    this.ctx.text.add('O círculo se refez!', c, 'block', 2.6);
    audio.play('summon', this.cx, this.cz);
  }

  onKill(e) {
    if (!this.ctx.live || e.data.boss || e.type === 'specter') return;
    this.kills.push({ type: e.type, x: e.position.x, z: e.position.z, hpScale: e.hpScale, dmgScale: e.dmgScale });
  }

  holdClear() {
    if (this.state === 'erased' || !this.kills.length) return false;
    if (this.state !== 'charge') {
      this.state = 'charge';
      this.t = 0;
      this.ctx.text.add('O círculo brilha!', new THREE.Vector3(this.cx, 0, this.cz), 'crit', 3);
      audio.play('charge', this.cx, this.cz);
    }
    return true;
  }

  wipe() {
    for (const pc of this.pieces) if (pc.on) { pc.on = false; pc.m.visible = false; }
    this.erased = this.total;
    this.state = 'erased';
    this.mat.color.setHex(CIRCLE.color);
    const c = new THREE.Vector3(this.cx, 0, this.cz);
    this.ctx.vfx.smoke(c, 0x9a60ff, 16);
    this.ctx.text.add('Círculo apagado!', c, 'heal', 3);
    audio.play('clear', this.cx, this.cz);
  }

  revive() {
    const C = this.ctx.combat, list = this.kills.slice(-CIRCLE.maxRevive);
    this.kills = [];
    C.graves = C.graves.filter((g) => !list.some((k) => Math.hypot(k.x - g.x, k.z - g.z) < 0.6)); // o Mago não revive os mesmos
    list.forEach((k, i) => {
      const pos = { x: k.x, z: k.z };
      if (this.ctx.world.blocked(pos.x, pos.z, 0.7)) { pos.x = this.cx + (Math.random() - 0.5) * 4; pos.z = this.cz + (Math.random() - 0.5) * 4; }
      const e = C.spawn(k.type, pos.x, pos.z, { revived: true, spawnAnim: 'Skeletons_Death_Resurrect', hpScale: k.hpScale, dmgScale: k.dmgScale,
        facing: Math.random() * Math.PI * 2, cooldown: 0.8 + i * 0.1 });
      C.vfx.beam(e.position, 0xc070ff);
      C.vfx.smoke(e.position, 0xa040ff, 8);
    });
    this.ctx.waves.state = 'fighting';
    this.ctx.hud.banner('O círculo trouxe os mortos de volta!', 'small');
    C.cam.shake(0.35);
    audio.play('summon', this.cx, this.cz);
    this.state = 'drawn';
    this.mat.color.setHex(CIRCLE.color);
  }

  update(dt) {
    this.t += dt;
    const C = this.ctx;
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) C.text.add('Apague o círculo!', new THREE.Vector3(this.cx, 0, this.cz), 'block', 3);
    // Apagar: cada herói vivo apaga os pedaços perto dos pés.
    if (this.state !== 'erased') {
      let n = 0;
      for (const p of C.players) {
        if (p.frozen) continue;
        const px = p.position.x, pz = p.position.z;
        if (Math.hypot(px - this.cx, pz - this.cz) > this.R + 1.5) continue;
        for (const pc of this.pieces) {
          if (!pc.on || Math.abs(pc.x - px) > CIRCLE.erase || Math.abs(pc.z - pz) > CIRCLE.erase) continue;
          if ((pc.x - px) ** 2 + (pc.z - pz) ** 2 > CIRCLE.erase ** 2) continue;
          pc.on = false; pc.m.visible = false; this.erased++; n++;
        }
        if (n && (this.dustT -= dt) <= 0) { this.dustT = 0.15; C.vfx.dust(p.position.clone(), new THREE.Vector3(0, 0, 0), 3); }
      }
      if (this.frac >= CIRCLE.done) this.wipe();
    }
    // Brilho: pulsa devagar; carregando = fica quase branco e forte.
    if (this.state === 'charge') {
      const k = Math.min(1, this.t / CIRCLE.charge);
      this.mat.color.setHex(CIRCLE.color).lerp(new THREE.Color(CIRCLE.hot), k);
      this.disc.material.opacity = 0.15 + 0.5 * k + 0.1 * Math.sin(this.t * 30);
      if (this.t >= CIRCLE.charge) this.revive();
    } else {
      this.disc.material.opacity = this.state === 'erased' ? 0 : 0.08 + 0.05 * Math.sin(this.t * 2.2);
    }
  }

  dispose() { this.geo.dispose(); }
}
