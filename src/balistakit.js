// Balista do Cerco (lendária da Besta de Mão, 30/11/2026): combat.balista = BalistaKit. Números em l1bless.js (L1.balista).
// - Botão direito: crava a balista onde o Ladino está e ele monta. De novo (montado ou longe dela) = chama de volta;
//   perto do banco (até L1.balista.mount) = monta de novo.
// - Montado: não anda; a mira gira a balista; o ataque dispara a lança gigante (recarga ~1,5 s). A lança atravessa a sala e
//   arrasta todos os inimigos que encontrar até esmagá-los na parede. Chefe não é arrastado: a lança para nele.
// - Esquiva: pula da balista rolando (ela fica no chão). Sozinha, ela atira num inimigo aleatório sempre que termina de recarregar.
// - Bênçãos: as de dano valem (damageEnemy) e cada bênção da Besta soma +8% na lança.
// Ganchos: player.js (updateBody → balPlayerTick; balReset nos 3 resets), combat.js (tick, clear), main.js (Backspace e dica).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { WEAPON_BLESSINGS } from './weaponbless.js';
import { GOLD, EMBER, SPEAR_SCALE, makeBalista, makeSpear, setDraw, setStakes, lookTick, sparkAt, dispose, BalUi } from './balistalook.js';

const Bl = L1.balista, SP = Bl.spear, I = Bl.intro;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - (1 - k) ** 3;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const tmp = new THREE.Vector3();
const TIP = 2.75; // da posição da lança (voando) até a ponta
let C = null;

const isBesta = (p) => !!(p && p.heroId === 'rogue' && p.hero && p.hero.weaponId === 'besta');
export const balOn = (p) => !!(W(p).balForm && isBesta(p));
export const balLive = (p) => balOn(p) && p.balista && p.balista.phase === 'play';
export const balMounted = (p) => balLive(p) && !!p.balista.mounted;

// Antes da máquina de estados do herói (player.updateBody). true = este quadro é da lendária.
export function balPlayerTick(p, dt, world, input, mv, camera, moving) {
  if (!C || !balLive(p)) return false;
  const B = p.balista;
  const r = !!input.blocking();
  const press = r && !B.rHeld;
  B.rHeld = r;
  if (B.mounted) return C.mountTick(p, dt, input, camera, press);
  if (p.state === 'cine' || p.frozen || p.choosing || p.state === 'dead') return false;
  if (press && (p.state === 'idle' || p.state === 'run' || p.state === 'attack' || p.state === 'hurt')) {
    if (!B.placed) { C.place(p, C.aim(p, camera)); C.mount(p); return true; }
    const s = C.seat(B);
    if (Math.hypot(s.x - p.position.x, s.z - p.position.z) <= Bl.mount) { C.mount(p); return true; }
    C.recall(p);
    return true;
  }
  return false;
}
export function balReset(p) {
  if (!p) return;
  if (C) {
    C.unmount(p, 'reset', true);
    if (p.balista && p.balista.placed) C.removeBalista(p, true);
    if (C.mine(p)) { C.ui.clearAll(); C.ui.meterSet(null); C.ui.owner = null; C.c.cam.setCine(1); }
    if (p.balista && p.balista.intro && p.balista.intro.g) dispose(p.balista.intro.g);
  }
  if (p.balista && p.balista.phase === 'intro' && p.state === 'cine') p.exitCine();
  if (p.state === 'balMount') { p.setState('idle'); if (p.anim && p.hero) p.anim.play(p.hero.anims.idle, { fade: 0.15 }); }
  if (p.weapon) p.weapon.visible = true;
  p.balista = null;
}

export class BalistaKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new BalUi();
    this.spears = [];
    this.time = 0;
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.yeti && !e.skullKing && !e.ally && !e.pupMar); }
  aim(p, camera) {
    const ctl = p.ctl;
    if (ctl && ctl.aimPoint && ctl.device !== 'pad' && camera && ctl.aimPoint(camera, tmp)) {
      const dx = tmp.x - p.position.x, dz = tmp.z - p.position.z;
      if (dx * dx + dz * dz > 0.25) return Math.atan2(dx, dz);
    }
    return p.aimAngle(camera);
  }
  // Força da lança: cada bênção da Besta (menos esta) soma +8%.
  mul(p) {
    let n = 0;
    const bl = p.blessings || {};
    for (const b of WEAPON_BLESSINGS) if (b.weapon === 'rogue.besta' && b.id !== 'w_l1b1' && bl[b.id]) n += bl[b.id];
    return 1 + Bl.bless * n;
  }
  seat(B) { const P = B.placed; return { x: P.x - Math.sin(B.a) * Bl.seat, z: P.z - Math.cos(B.a) * Bl.seat }; }

  // ---------- Cravar / chamar de volta ----------
  spot(p, a) {
    const at = v3(p.position.x + Math.sin(a) * Bl.seat, 0, p.position.z + Math.cos(a) * Bl.seat);
    if (this.c.world) this.c.world.resolveCircle(at, 1.4);
    return at;
  }
  place(p, a, at = null, quiet = false) {
    const B = p.balista;
    if (B.placed) this.removeBalista(p, true);
    at = at || this.spot(p, a);
    const g = makeBalista();
    g.position.copy(at);
    g.userData.base.rotation.y = a;
    this.c.scene.add(g);
    B.placed = { x: at.x, z: at.z, g };
    B.a = a; B.target = null;
    g.userData.head.rotation.y = a;
    setDraw(g, B.reloadT > 0 ? 0 : 1);
    if (!quiet) {
      this.fx.shock(at.x, at.z, 3.6, GOLD, 0.4);
      this.c.vfx.puff(v3(at.x, 0.3, at.z));
      this.c.cam.shake(0.25);
      audio.play('balCrush', at.x, at.z, { v: 0.6 });
      this.c.text.add('Balista cravada!', p.position, 'crit', 3.3);
    }
    this.log({ type: 'balPlace' });
  }
  removeBalista(p, quiet = false) {
    const B = p.balista, P = B && B.placed;
    if (!P) return;
    if (!quiet) { this.c.vfx.puff(v3(P.x, 0.4, P.z)); audio.play('balLoad', P.x, P.z, { v: 0.6 }); }
    dispose(P.g);
    B.placed = null; B.target = null;
  }
  recall(p) {
    this.unmount(p, 'recall', true);
    this.removeBalista(p);
    this.c.text.add('Balista de volta!', p.position, 'miss', 2.8);
    this.log({ type: 'balRecall' });
  }
  mount(p) {
    const B = p.balista;
    if (!B.placed) return;
    B.mounted = true;
    p.combo = 0; p.queued = false; p.setGlow(0);
    if (p.clearRoll) p.clearRoll();
    p.setState('balMount');
    p.vel.set(0, 0, 0);
    const s = this.seat(B);
    p.position.set(s.x, 0, s.z);
    p.facing = B.a; p.group.rotation.y = B.a;
    if (p.weapon) p.weapon.visible = false;
    p.anim.play('Ranged_2H_Aiming', { fade: 0.15, restart: true });
    audio.play('balLoad', s.x, s.z, { v: 0.5 });
    this.log({ type: 'balMount' });
  }
  // quiet = sem pulo (sala nova, partida nova, chamar de volta).
  unmount(p, why = 'dodge', quiet = false) {
    const B = p && p.balista;
    if (!B || !B.mounted) return;
    B.mounted = false;
    if (p.weapon) p.weapon.visible = true;
    if (p.state === 'balMount') { p.setState('idle'); if (p.anim && p.hero) p.anim.play(p.hero.anims.idle, { fade: 0.12 }); }
    if (!quiet) this.c.vfx.puff(v3(p.position.x, 0.3, p.position.z));
    this.log({ type: 'balUnmount', why });
  }

  // ---------- Montado ----------
  mountTick(p, dt, input, camera, press) {
    const B = p.balista, c = this.c;
    if (!B.placed) { this.unmount(p, 'gone', true); return false; }
    if (p.state === 'dead' || p.state === 'cine' || p.frozen || p.choosing) { this.unmount(p, 'cine', true); return false; }
    const s = this.seat(B);
    p.vel.set(0, 0, 0); p.position.set(s.x, 0, s.z);
    if (p.state === 'hurt') { // apanhou: tremida e continua montado
      if (p.stateTime >= Bl.hurt) { p.setState('balMount'); p.anim.play('Ranged_2H_Aiming', { fade: 0.1 }); }
      p.facing = B.a; p.anim.update(dt);
      return true;
    }
    if (p.state !== 'balMount') { this.unmount(p, 'knocked', true); return false; } // derrubado: cai da balista
    // Esquiva: pula da balista rolando.
    if (input.dodge()) {
      this.unmount(p, 'dodge');
      p.dodgeCooldown = 0;
      p.startDodge();
      return true;
    }
    if (press) { this.recall(p); return true; }
    // Gira com a mira (pesada).
    const want = this.aim(p, camera), d = wrap(want - B.a);
    B.a += Math.sign(d) * Math.min(Math.abs(d), Bl.turn * dt);
    p.facing = B.a; p.group.rotation.y = B.a;
    // Disparo.
    const tap = input.attack();
    if (tap || (input.attackHeld && input.attackHeld())) {
      if (B.reloadT <= 0) {
        this.fire(p, false);
        p.anim.play('Ranged_2H_Shoot', { once: true, restart: true, fade: 0.05, speed: 1.4 });
        B.poseT = 0.45;
      } else if (tap && this.mine(p) && !(B.warnT > 0)) { c.text.add('Recarregando…', p.position, 'miss', 2.6); B.warnT = 0.6; }
    }
    if (B.warnT > 0) B.warnT -= dt;
    B.poseT = (B.poseT || 0) - dt;
    if (B.poseT <= 0) {
      const want2 = B.reloadT > 0.25 ? 'Ranged_2H_Reload' : 'Ranged_2H_Aiming';
      if (p.anim.currentName !== want2) p.anim.play(want2, { fade: 0.15, speed: want2 === 'Ranged_2H_Reload' ? 0.8 : 1 });
    }
    p.anim.update(dt);
    return true;
  }

  // ---------- Lança ----------
  fire(p, auto) {
    const B = p.balista, P = B.placed, c = this.c;
    const rl = Bl.reload / Math.max(0.5, p.atkSpeed || 1);
    B.reloadT = rl; B.reloadDur = rl; B.snapT = 0.12;
    const fx = Math.sin(B.a), fz = Math.cos(B.a);
    const g = makeSpear();
    const sx = P.x + fx * 0.3, sz = P.z + fz * 0.3;
    g.scale.setScalar(SPEAR_SCALE); g.position.set(sx, 1.6, sz); g.rotation.y = B.a;
    c.scene.add(g);
    const mul = this.mul(p);
    this.spears.push({ g, p, x: sx, z: sz, dx: fx, dz: fz, a: B.a, left: SP.len, pile: [], hitSet: new Set(), state: 'fly', t: 0, auto,
      hit: { damage: Math.round(SP.dmg * mul), heavy: true, balSpear: true }, crush: { damage: Math.round(SP.crush * mul), heavy: true, balCrush: true } });
    setDraw(P.g, 0);
    this.fx.shock(P.x + fx * 1.6, P.z + fz * 1.6, 2.2, GOLD, 0.25);
    sparkAt(c.vfx, P.x + fx * 2, 1.3, P.z + fz * 2, 10, GOLD);
    c.cam.shake(auto ? 0.12 : 0.28);
    audio.play('balShot', P.x, P.z);
    this.log({ type: 'balShot', auto, mul });
  }
  front(S) { return 0.35 + S.pile.length * 0.8; } // a pilha de inimigos vai na frente da ponta
  spearTick(dt) {
    const c = this.c, wd = c.world;
    this.spears = this.spears.filter((S) => {
      S.t += dt;
      if (S.state === 'stuck') { // cravada na parede: some aos poucos
        if (S.t > SP.stick) { dispose(S.g); return false; }
        if (S.t > SP.stick - 0.4) S.g.scale.setScalar(Math.max(0.01, (SP.stick - S.t) / 0.4));
        return true;
      }
      let step = SP.speed * dt, stop = null;
      while (step > 0 && !stop) {
        const d = Math.min(0.25, step); step -= d;
        const nx = S.x + S.dx * d, nz = S.z + S.dz * d;
        const f = TIP + this.front(S);
        if (wd && wd.blocked(nx + S.dx * f, nz + S.dz * f, 0.25)) { stop = { wall: true }; break; }
        S.x = nx; S.z = nz; S.left -= d;
        const tx = S.x + S.dx * f, tz = S.z + S.dz * f;
        for (const e of this.foes()) {
          if (S.hitSet.has(e) || e.state === 'held') continue;
          if (Math.hypot(e.position.x - tx, e.position.z - tz) > (e.data.radius || 0.6) + SP.r * 0.5) continue;
          S.hitSet.add(e);
          c.damageEnemy(S.p, e, S.hit, S.dx, S.dz, { ranged: true });
          sparkAt(c.vfx, e.position.x, 1.2, e.position.z, 8, EMBER);
          audio.play('balCrush', e.position.x, e.position.z, { v: 0.35 });
          this.log({ type: 'balHit', enemy: e, boss: !!e.data.boss, auto: S.auto });
          if (e.data.boss) {
            if (e.alive && e.daze) e.daze(SP.boss);
            stop = { boss: e }; break;
          }
          if (!e.alive) continue;
          if (e.releaseToken) e.releaseToken();
          e.setState('held'); e.vel.set(0, 0, 0);
          e.anim.play('Hit_B', { once: true, restart: true, fade: 0.05 });
          S.pile.push(e);
          this.log({ type: 'balDrag', enemy: e });
        }
        if (S.left <= 0) { stop = { end: true }; break; }
      }
      // A pilha vai na frente da ponta.
      this.placePile(S);
      S.g.position.set(S.x, 1.6, S.z);
      if (Math.random() < dt * 30) sparkAt(c.vfx, S.x - S.dx * 1.2, 1.3, S.z - S.dz * 1.2, 1, GOLD);
      if (!stop) return true;
      this.impact(S, stop);
      if (stop.end) { dispose(S.g); return false; }
      S.state = 'stuck'; S.t = 0;
      return true;
    });
  }
  placePile(S) {
    S.pile = S.pile.filter((e) => e.alive && e.state === 'held');
    S.pile.forEach((e, i) => {
      const k = TIP + 0.35 + i * 0.8;
      e.position.x = S.x + S.dx * k; e.position.z = S.z + S.dz * k; e.position.y = 0.35;
      e.vel.set(0, 0, 0); e.t = 0;
      e.facing = S.a + Math.PI; e.group.rotation.y = e.facing;
    });
  }
  impact(S, stop) {
    const c = this.c, pile = S.pile;
    S.pile = [];
    const tx = S.x + S.dx * (TIP + 0.4), tz = S.z + S.dz * (TIP + 0.4);
    if (stop.end) { // acabou o alcance: solta todo mundo
      for (const e of pile) { e.position.y = 0; e.setState('hurt'); e.stunTime = 0.5; if (c.world) c.world.resolveCircle(e.position, e.data.radius); }
      this.log({ type: 'balEnd', n: pile.length });
      return;
    }
    // Esmaga a pilha na parede (ou no chefe).
    for (const e of pile) {
      e.position.y = 0;
      if (c.world) c.world.resolveCircle(e.position, e.data.radius);
      e.setState('hurt'); // sai do "preso" antes (preso não leva dano)
      c.damageEnemy(S.p, e, S.crush, S.dx, S.dz, { ranged: true, noStagger: true });
      if (e.alive) { if (e.state !== 'hurt') e.setState('hurt'); e.stunTime = SP.stun; e.vel.set(0, 0, 0); e.anim.play('Hit_B', { once: true, restart: true, fade: 0.05 }); }
    }
    if (stop.boss && pile.length) c.damageEnemy(S.p, stop.boss, S.crush, S.dx, S.dz, { ranged: true });
    this.fx.shock(tx, tz, 2.2 + pile.length * 0.5, EMBER, 0.35);
    sparkAt(c.vfx, tx, 1.2, tz, 12 + pile.length * 4, GOLD);
    c.vfx.puff(v3(tx, 0.6, tz));
    c.cam.shake(Math.min(0.55, 0.2 + pile.length * 0.08));
    audio.play('balCrush', tx, tz, { v: 1 });
    if (pile.length) audio.play('boom', tx, tz, { v: 0.5 });
    if (pile.length >= 2) c.text.add(`Esmagou ${pile.length}!`, v3(tx, 0, tz), 'crit', 3.6);
    else if (pile.length && stop.wall) c.text.add('Na parede!', v3(tx, 0, tz), 'crit', 3.0);
    this.log({ type: 'balCrush', n: pile.length, wall: !!stop.wall, boss: stop.boss || null });
  }

  // ---------- Cena de entrada ----------
  canIntro(p) {
    return !p.balista && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    const a = p.facing;
    const at = this.spot(p, a);
    p.balista = { phase: 'intro', t: 0, step: 0, a, reloadT: 0, reloadDur: Bl.reload, mounted: false, placed: null, rHeld: false, intro: { at, g: null, x0: p.position.x, z0: p.position.z } };
    p.enterCine();
    p.anim.play('Throw', { once: true, fade: 0.15, restart: true, speed: 0.8 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); this.ui.dark(true); this.c.cam.setCine(0.75); }
    this.fx.shock(at.x, at.z, 3.6, GOLD, 0.8);
    audio.play('balLoad', p.position.x, p.position.z, { v: 0.7 });
    this.log({ type: 'balBegin' });
  }
  introTick(p, B, dt) {
    B.t += dt;
    const c = this.c, M = B.intro, at = M.at;
    const T1 = I.toss, T2 = T1 + I.fall, T3 = T2 + I.settle, T4 = T3 + I.board, T5 = T4 + I.after;
    if (B.t < T1) { if (Math.random() < dt * 12) sparkAt(c.vfx, at.x + (Math.random() - 0.5) * 3, 0.2, at.z + (Math.random() - 0.5) * 3, 1, GOLD); if (p.weapon && B.t > 0.35) p.weapon.visible = false; }
    // 1) A balista cai do céu.
    if (B.step === 0 && B.t >= T1) {
      B.step = 1;
      const g = (M.g = makeBalista());
      g.position.set(at.x, I.sky, at.z); g.userData.base.rotation.y = B.a; g.userData.head.rotation.y = B.a;
      setStakes(g, 0);
      c.scene.add(g);
      audio.play('balLoad', at.x, at.z, { v: 0.4 });
    }
    if (B.step === 1 && M.g) {
      const k = clamp01((B.t - T1) / I.fall);
      M.g.position.y = I.sky * (1 - k * k);
      M.g.userData.head.rotation.y = B.a + (1 - k) * 2.4;
    }
    // 2) Bate no chão: onda empurra e deixa tontos (sem dano); título.
    if (B.step === 1 && B.t >= T2) {
      B.step = 2;
      M.g.position.y = 0; M.g.userData.head.rotation.y = B.a;
      this.fx.shock(at.x, at.z, I.r * 2, GOLD, 0.8);
      this.fx.shock(at.x, at.z, I.r * 1.1, EMBER, 0.5, 0.15);
      c.vfx.puff(v3(at.x, 0.4, at.z)); c.vfx.heavyImpact && c.vfx.heavyImpact(v3(at.x, 0.2, at.z), 1.6);
      c.cam.shake(0.7);
      audio.play('balCrush', at.x, at.z, { v: 1.2 }); audio.play('boom', at.x, at.z, { v: 0.6 });
      for (const o of this.foes()) {
        const dx = o.position.x - at.x, dz = o.position.z - at.z, d = Math.hypot(dx, dz) || 1;
        if (d > I.r) continue;
        if (!o.data.boss && o.vel) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
        if (o.daze) o.daze(o.data.boss ? 0.5 : I.daze);
      }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('Balista do Cerco', 'A MÁQUINA DE GUERRA · LENDÁRIA'); }
      p.anim.play('Cheering', { once: true, fade: 0.2, restart: true, speed: 0.9 });
      this.log({ type: 'balLand' });
    }
    if (B.step === 2) setStakes(M.g, ease(clamp01((B.t - T2) / (I.settle * 0.7))));
    // 3) O Ladino pula para o banco.
    if (B.step === 2 && B.t >= T3) {
      B.step = 3;
      p.anim.play('Jump_Full_Short', { once: true, fade: 0.1, restart: true, speed: 1.2 });
      audio.play('dodge', p.position.x, p.position.z, { v: 0.6 });
    }
    if (B.step === 3) {
      const k = ease(clamp01((B.t - T3) / I.board));
      const sx = at.x - Math.sin(B.a) * Bl.seat, sz = at.z - Math.cos(B.a) * Bl.seat;
      p.position.x = M.x0 + (sx - M.x0) * k; p.position.z = M.z0 + (sz - M.z0) * k;
      p.position.y = Math.sin(k * Math.PI) * 0.9;
      p.facing = B.a; p.group.rotation.y = B.a;
    }
    if (B.step === 3 && B.t >= T4) {
      B.step = 4;
      p.position.y = 0;
      p.anim.play('Ranged_2H_Aiming', { fade: 0.15, restart: true });
      audio.play('balLoad', at.x, at.z, { v: 0.6 });
    }
    if (B.t >= T5) {
      // Vira a balista "de verdade" (a da cena some e entra a do jogo, no mesmo lugar).
      dispose(M.g); B.intro = null;
      B.phase = 'play';
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.dark(false); this.ui.owner = null; this.c.cam.setCine(1); }
      this.place(p, B.a, at, true);
      this.mount(p);
      this.log({ type: 'balReady' });
    }
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    this.time += dt;
    for (const p of c.players) {
      if (!balOn(p)) { if (p.balista) balReset(p); continue; }
      if (!p.balista) {
        if (this.canIntro(p)) { p.balWait = (p.balWait || 0) + dt; if (p.balWait >= I.wait) { p.balWait = 0; this.startIntro(p); } } else p.balWait = 0;
        continue;
      }
      const B = p.balista;
      if (B.phase === 'intro') { this.introTick(p, B, dt); continue; }
      if (p.state === 'dead' && B.mounted) this.unmount(p, 'dead', true);
      if (!B.mounted && p.weapon && !p.weapon.visible && p.state !== 'cine' && !p.bTurret) p.weapon.visible = true;
      if (B.mounted && p.weapon && p.weapon.visible) p.weapon.visible = false;
      // Recarga (a corda volta a esticar e as manivelas giram).
      if (B.reloadT > 0) B.reloadT = Math.max(0, B.reloadT - dt);
      const P = B.placed;
      if (P) {
        const U = P.g.userData;
        if (B.snapT > 0) { B.snapT -= dt; setDraw(P.g, 0); }
        else if (B.reloadT > 0) {
          setDraw(P.g, Math.min(0.97, 1 - B.reloadT / B.reloadDur));
          for (const w of U.wheels) w.rotation.y += dt * 9;
          B.creakT = (B.creakT || 0) - dt;
          if (B.creakT <= 0) { B.creakT = 0.42; audio.play('balLoad', P.x, P.z, { v: 0.25 }); }
        } else if (U.draw < 1) { setDraw(P.g, 1); audio.play('balLoad', P.x, P.z, { v: 0.5 }); }
        // Sozinha: mira num inimigo aleatório e atira quando termina de recarregar.
        if (!B.mounted && p.state !== 'dead') this.autoTick(p, B, dt);
        U.head.rotation.y = B.a;
        lookTick(P.g, dt, this.time, !B.mounted);
      }
      if (this.mine(p)) {
        if (!P) this.ui.meterSet(1, 'Botão direito: cravar a balista', 'off');
        else if (B.reloadT > 0) this.ui.meterSet(1 - B.reloadT / B.reloadDur, B.mounted ? 'Recarregando…' : 'Balista recarregando');
        else this.ui.meterSet(1, B.mounted ? 'Lança pronta!' : 'Balista atirando sozinha', 'ready');
      }
    }
    if (this.spears.length) this.spearTick(dt);
  }
  autoTick(p, B, dt) {
    const P = B.placed, A = Bl.auto;
    const foes = this.foes().filter((e) => Math.hypot(e.position.x - P.x, e.position.z - P.z) <= A.range);
    if (!foes.length) { B.target = null; return; }
    if (B.reloadT > 0.6) return; // gira só no fim da recarga
    if (!B.target || !foes.includes(B.target)) { B.target = foes[Math.floor(Math.random() * foes.length)]; this.log({ type: 'balTarget', enemy: B.target }); }
    const e = B.target;
    const want = Math.atan2(e.position.x - P.x, e.position.z - P.z), d = wrap(want - B.a);
    B.a += Math.sign(d) * Math.min(Math.abs(d), Bl.autoTurn * dt);
    if (B.reloadT <= 0 && Math.abs(d) < A.aim) { this.fire(p, true); B.target = null; }
  }
  clear() {
    // Sala nova: as lanças somem, a balista volta (crava de novo com o botão direito).
    for (const S of this.spears) { for (const e of S.pile) if (e.alive) e.position.y = 0; dispose(S.g); }
    this.spears = [];
    for (const p of this.c.players) if (p.balista && p.balista.phase === 'play') { this.unmount(p, 'room', true); this.removeBalista(p, true); }
  }
}
