// O Espadachim das Estrelas (lendária da Rapieira, 30/11/2026): combat.sabre = SabreKit. Números em l1bless.js (L1.sabre).
// A rapieira vira uma lâmina de energia (visual em sabrelook.js). Todos os golpes do Ladino são críticos.
// - Segurar o ataque: levita todos os inimigos na reta da mira (alcance sem limite); soltar = arremessa na direção da mira
//   (batem em parede/outros inimigos e se machucam). Chefe: não levita, só fica preso um instante.
// - Segurar a defesa (botão direito): gira a lâmina; todo tiro que chegar volta para quem atirou. Anda devagar. Golpe de perto
//   ainda acerta.
// - Esquiva: liga a mochila-foguete (barra de combustível de 4 s, recarrega no chão; esquiva de novo pousa). No ar só
//   projéteis acertam e o ataque vira tiro laser.
// Decisões do dono: dura o resto da partida; as outras bênçãos da Rapieira somam (a Chuva de Estocadas e o Ripostar dão lugar
// à levitação e ao giro, que usam os mesmos botões).
// Ganchos: player.js (rebuild → applySabre; startDodge → sabreStartDodge; updateBody → sabrePlayerTick; sabreReset nos 3 resets),
// combat.js (tick, clear, hitPlayer → hit, damageEnemy → critAll, playerStrike → onSwing), projectiles.js (shot = rebate),
// rapkit.js (Chuva de Estocadas desligada), main.js (Backspace e dica de controles).
import * as THREE from 'three';
import { audio } from './audio.js';
import { L1 } from './l1bless.js';
import { MechFx } from './mechfx.js';
import { CYAN, CYAN2, LASER, dress, undress, lookTick, muzzleFlash, makeLaser, makeLiftBeam, makeLiftRing, spark, SabreUi } from './sabrelook.js';

const Sb = L1.sabre, I = Sb.intro, LF = Sb.lift, F = Sb.fly, LS = Sb.laser, SP = Sb.spin;
const W = (p) => (p && p.stats && p.stats.w) || {};
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (k) => 1 - (1 - k) ** 3;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const tmp = new THREE.Vector3();
let C = null;

const isRap = (p) => !!(p && p.heroId === 'rogue' && p.hero && p.hero.weaponId === 'rapieira');
export const sabreOn = (p) => !!(W(p).sabreForm && isRap(p));
export const sabreLive = (p) => sabreOn(p) && p.sabre && p.sabre.phase === 'play';
const MY_STATES = new Set(['sabFly', 'sabSpin', 'sabLift']);

const LASER_STEP = { damage: LS.dmg, sabLaser: true };
const THROW_STEP = { damage: LF.dmg, heavy: false, sabThrow: true };

// Lâmina de energia: alcance e leque maiores (acerta todos na frente), dano maior.
export function applySabre(p) {
  if (!sabreLive(p)) return;
  const h = p.hero;
  if (h.sabred) return;
  h.sabred = true;
  h.attackRange = Sb.range; h.attackArc = Sb.arc; h.single = false;
  h.combo = h.combo.map((s) => (s.rap2 || s.throw ? s : { ...s, damage: Math.round(s.damage * Sb.dmg), sabSwing: true }));
}
// Esquiva = liga a mochila (com pouco combustível, rola normal).
export function sabreStartDodge(p) {
  if (!sabreLive(p) || !C) return false;
  if (p.sabre.fuel < F.min) { if (C.mine(p)) C.c.text.add('Sem combustível!', p.position, 'miss', 2.6); return false; }
  C.startFly(p);
  return true;
}
// Antes da máquina de estados do herói (player.updateBody). true = este quadro é da lendária.
export function sabrePlayerTick(p, dt, world, input, mv, camera, moving) {
  if (!C || !sabreLive(p)) return false;
  const S = p.sabre;
  if (S.flying) return C.flyTick(p, dt, world, input, mv, camera, moving);
  if (p.state === 'sabLift') return C.liftTick(p, dt, input, camera);
  if (p.state === 'sabSpin') return C.spinTick(p, dt, world, input, mv, camera, moving);
  if (p.state === 'cine' || p.frozen || p.choosing) return false;
  const free = p.state === 'idle' || p.state === 'run' || p.state === 'attack';
  // Defesa: gira a lâmina (corta o golpe na hora, como o bloqueio).
  if (input.blocking() && (free || p.state === 'hurt')) { C.startSpin(p); return true; }
  // Segurar o ataque: levita.
  if (free && input.attackHeld && input.attackHeld()) {
    S.holdT += dt;
    if (S.holdT >= LF.hold) { C.startLift(p, camera); return true; }
  } else S.holdT = 0;
  return false;
}
export function sabreReset(p) {
  if (!p) return;
  if (C) {
    C.dropLift(p, false);
    if (C.mine(p)) { C.ui.clearAll(); C.ui.meterSet(null); C.ui.owner = null; C.c.cam.setCine(1); }
  }
  if (p.sabre && (p.sabre.phase === 'intro') && p.state === 'cine') p.exitCine();
  if (MY_STATES.has(p.state)) { p.setState('idle'); if (p.anim && p.hero) p.anim.play(p.hero.anims.idle, { fade: 0.15 }); }
  if (p.position) p.position.y = 0;
  undress(p);
  p.sabre = null;
}

export class SabreKit {
  constructor(c) {
    this.c = c; C = this;
    this.fx = new MechFx(c.vfx);
    this.ui = new SabreUi();
    this.lasers = [];
    this.thrown = [];
  }
  log(o) { if (this.c.log) this.c.log(o); }
  mine(p) { return p === this.c.player; }
  foes() { return this.c.enemies.filter((e) => e.targetable && e.alive && !e.undead && !e.yeti && !e.skullKing && !e.ally && !e.pupMar); }
  critAll(p) { return sabreLive(p); }
  // Para onde mirar: mouse (P1 no teclado/mouse) ou a mira normal do jogo.
  aim(p, camera) {
    const ctl = p.ctl;
    if (ctl && ctl.aimPoint && ctl.device !== 'pad' && camera && ctl.aimPoint(camera, tmp)) {
      const dx = tmp.x - p.position.x, dz = tmp.z - p.position.z;
      if (dx * dx + dz * dz > 0.25) return Math.atan2(dx, dz);
    }
    return p.aimAngle(camera);
  }
  turnTo(p, a, rate, dt) { p.facing += wrap(a - p.facing) * Math.min(1, rate * dt); p.group.rotation.y = p.facing; }

  // ---------- Golpes no chão ----------
  onSwing(p, step, range, arc) {
    if (!sabreLive(p) || !step.sabSwing) return;
    this.c.vfx.sector(p.position, p.facing, range, Math.min(Math.PI, arc), CYAN);
    audio.play('saberSwing', p.position.x, p.position.z);
  }

  // ---------- Dano no herói (combat.hitPlayer) ----------
  // Voando: só projéteis (tiros, flechas, magias) acertam. undefined = segue normal.
  hit(p, e, base, opts) {
    if (!sabreLive(p) || !p.sabre.flying) return undefined;
    const shot = opts.shooter !== undefined || (e && e.alive === false && !e.hp);
    if (shot) return undefined;
    if (!opts.contact && this.mine(p) && !(p.sabre.missT > 0)) { this.c.text.add('No ar!', p.position, 'miss', 2.4); p.sabre.missT = 0.5; }
    return false;
  }

  // ---------- Giro (defesa): rebate tiros ----------
  startSpin(p) {
    p.combo = 0; p.queued = false; p.setGlow(0);
    p.setState('sabSpin');
    p.anim.play('Melee_2H_Attack_Spinning', { fade: 0.08, restart: true, speed: SP.anim });
    audio.play('saberSwing', p.position.x, p.position.z, { v: 1.2 });
    this.log({ type: 'sabSpin' });
  }
  spinTick(p, dt, world, input, mv, camera, moving) {
    const h = p.hero;
    if (!input.blocking()) { this.endMine(p, moving); return true; }
    if (input.dodge() && p.sabre.fuel >= F.min) { this.startFly(p); return true; }
    if (input.attack()) { p.setState('idle'); p.combo = 0; p.startAttack(camera); return true; }
    if (moving) p.move(mv.x, mv.z, h.moveSpeed * p.moveMul * SP.move * dt, world);
    this.turnTo(p, this.aim(p, camera), 10, dt);
    if (p.anim.currentName !== 'Melee_2H_Attack_Spinning') p.anim.play('Melee_2H_Attack_Spinning', { fade: 0.08, speed: SP.anim });
    p.sabre.humT = (p.sabre.humT || 0) - dt;
    if (p.sabre.humT <= 0) { p.sabre.humT = 0.32; audio.play('saberSwing', p.position.x, p.position.z, { v: 0.5 }); }
    p.anim.update(dt);
    return true;
  }
  // projectiles.js: o tiro chegou no herói. true = rebateu.
  shot(p, a) {
    if (!sabreLive(p) || p.state !== 'sabSpin') return false;
    const c = this.c;
    a.hits = 'reflected'; a.by = p;
    a.damage = Math.max(1, Math.round(a.damage * SP.mul));
    a.bounces = 0; a.hitSet = new Set(); a.homing = 0;
    const o = a.owner;
    a.target = o && o.targetable && c.enemies.includes(o) ? o : null;
    const sp = Math.max(a.speed || Math.hypot(a.vx, a.vz), 14) * 1.4;
    const ang = a.target ? Math.atan2(a.target.position.x - a.x, a.target.position.z - a.z) : Math.atan2(-a.vx, -a.vz);
    a.vx = Math.sin(ang) * sp; a.vz = Math.cos(ang) * sp;
    if (a.g) a.g.rotation.y = ang;
    a.life = 3; a.age = 0;
    a.x = p.position.x + Math.sin(ang) * (p.hero.radius + (a.r || 0.2) + 0.2); a.z = p.position.z + Math.cos(ang) * (p.hero.radius + (a.r || 0.2) + 0.2);
    if (a.g) { a.g.position.x = a.x; a.g.position.z = a.z; }
    spark(c.vfx, a.x, 1.3, a.z, 8, 5);
    c.text.add('Rebateu!', p.position, 'block', 2.6);
    audio.play('saberClash', p.position.x, p.position.z);
    this.log({ type: 'sabReflect', kind: a.kind, owner: o });
    return true;
  }

  // ---------- Levitação (segurar o ataque) ----------
  startLift(p, camera) {
    const S = p.sabre;
    p.combo = 0; p.queued = false; p.setGlow(0);
    p.setState('sabLift');
    p.anim.play('Ranged_Magic_Spellcasting', { fade: 0.12, restart: true, speed: 0.8 });
    S.holdT = 0;
    S.lift = { held: [], boss: new Set(), beam: makeLiftBeam(LF.w * 2), hum: 0 };
    this.c.scene.add(S.lift.beam);
    p.facing = this.aim(p, camera); p.group.rotation.y = p.facing;
    audio.play('lift', p.position.x, p.position.z);
    this.log({ type: 'sabLiftStart' });
  }
  liftTick(p, dt, input, camera) {
    const S = p.sabre, Lf = S.lift, c = this.c;
    if (!Lf) { p.setState('idle'); return false; }
    this.turnTo(p, this.aim(p, camera), LF.turn, dt);
    const fx = Math.sin(p.facing), fz = Math.cos(p.facing), px = p.position.x, pz = p.position.z;
    // Pega quem estiver na reta (sem limite de distância).
    for (const e of this.foes()) {
      if (Lf.held.some((h) => h.e === e)) continue;
      const dx = e.position.x - px, dz = e.position.z - pz, along = dx * fx + dz * fz;
      if (along < 0 || along > LF.len) continue;
      const side = Math.abs(dx * fz - dz * fx);
      if (side > LF.w + e.data.radius) continue;
      if (e.data.boss) {
        if (Lf.boss.has(e) || (e.sabBossCd > 0 && e.sabBossCd > performance.now() / 1000)) continue;
        Lf.boss.add(e); e.sabBossCd = performance.now() / 1000 + LF.bossCd;
        if (e.daze) e.daze(LF.boss);
        c.text.add('Preso!', e.position, 'block', 3.2);
        spark(c.vfx, e.position.x, 1.6, e.position.z, 10, 3);
        this.log({ type: 'sabLiftBoss', enemy: e });
        continue;
      }
      e.releaseToken && e.releaseToken();
      e.setState('held'); e.vel.set(0, 0, 0);
      e.anim.play('Jump_Idle', { fade: 0.1 });
      const ring = makeLiftRing((e.data.radius || 0.6) * 1.4); ring.position.x = e.position.x; ring.position.z = e.position.z; c.scene.add(ring);
      Lf.held.push({ e, t: 0, x: e.position.x, z: e.position.z, ring, spin: (Math.random() - 0.5) * 1.6 });
      audio.play('lift', e.position.x, e.position.z, { v: 0.5 });
      this.log({ type: 'sabLifted', enemy: e });
    }
    // Segura no ar, balançando.
    Lf.held = Lf.held.filter((h) => {
      const e = h.e;
      if (!e.alive || e.state !== 'held') { if (h.ring.parent) h.ring.parent.remove(h.ring); if (e.alive) e.position.y = 0; return false; }
      h.t += dt; e.t = 0;
      e.position.x = h.x; e.position.z = h.z; e.vel.set(0, 0, 0);
      e.position.y = LF.h * ease(clamp01(h.t / LF.rise)) + Math.sin(h.t * 3 + h.spin * 4) * 0.12;
      e.facing += h.spin * dt; e.group.rotation.y = e.facing;
      h.ring.position.x = h.x; h.ring.position.z = h.z; h.ring.material.opacity = 0.35 + 0.25 * Math.sin(h.t * 8);
      return true;
    });
    // Feixe na reta da mira.
    const bm = Lf.beam;
    let len = 0.5; // o feixe vai até a parede
    const wd = c.world;
    while (len < LF.len && !(wd && wd.blocked(px + fx * len, pz + fz * len, 0.05))) len += 0.5;
    bm.position.set(px, 0, pz); bm.rotation.y = p.facing; bm.scale.set(1, 1, Math.max(1, len));
    bm.userData.floor.material.opacity = 0.1 + 0.05 * Math.sin(performance.now() / 90);
    if (Math.random() < dt * 10) spark(c.vfx, px + fx * 1.2, 1.6, pz + fz * 1.2, 1, 1.5);
    Lf.hum -= dt; if (Lf.hum <= 0) { Lf.hum = 0.6; audio.play('lift', px, pz, { v: 0.35 }); }
    if (p.anim.currentName !== 'Ranged_Magic_Spellcasting') p.anim.play('Ranged_Magic_Spellcasting', { fade: 0.12, speed: 0.8 });
    p.anim.update(dt);
    if (!(input.attackHeld && input.attackHeld())) { this.dropLift(p, true); p.setState('idle'); p.anim.play(p.hero.anims.idle, { fade: 0.15 }); }
    return true;
  }
  // Solta a levitação: throw = arremessa na direção da mira (senão só põe no chão).
  dropLift(p, throwThem) {
    const S = p && p.sabre, Lf = S && S.lift;
    if (!Lf) return;
    S.lift = null;
    if (Lf.beam.parent) Lf.beam.parent.remove(Lf.beam);
    const fx = Math.sin(p.facing), fz = Math.cos(p.facing);
    let n = 0;
    for (const h of Lf.held) {
      if (h.ring.parent) h.ring.parent.remove(h.ring);
      const e = h.e;
      if (!e.alive || e.state !== 'held') continue;
      if (!throwThem) { e.position.y = 0; e.setState('hurt'); e.stunTime = 0.4; e.anim.play(e.data.anims.hit || 'Hit_B', { once: true, restart: true, fade: 0.05 }); continue; }
      this.thrown.push({ e, p, dx: fx, dz: fz, left: LF.throwDist, y0: e.position.y, t: 0 });
      n++;
    }
    if (throwThem) {
      if (n) { audio.play('saberSwing', p.position.x, p.position.z, { v: 1.3 }); this.c.cam.shake(0.2); }
      p.anim.play('Melee_1H_Attack_Stab', { once: true, restart: true, fade: 0.06, speed: 1.6 });
      this.log({ type: 'sabThrow', n });
    }
  }
  thrownTick(dt) {
    const c = this.c, wd = c.world;
    this.thrown = this.thrown.filter((T) => {
      const e = T.e;
      if (!e.alive || e.state !== 'held') { if (e.alive) e.position.y = 0; return false; }
      e.t = 0; e.vel.set(0, 0, 0);
      let step = LF.throwSpeed * dt, hit = null, wall = false;
      while (step > 0 && !hit && !wall) {
        const d = Math.min(0.25, step); step -= d;
        const nx = e.position.x + T.dx * d, nz = e.position.z + T.dz * d;
        if (wd && wd.blocked(nx, nz, (e.data.radius || 0.6) * 0.8)) { wall = true; break; }
        e.position.x = nx; e.position.z = nz; T.left -= d;
        hit = c.enemies.find((o) => o !== e && o.targetable && o.alive && !o.undead && !o.ally && !o.pupMar && !this.thrown.some((x) => x.e === o)
          && Math.hypot(o.position.x - e.position.x, o.position.z - e.position.z) < (o.data.radius || 0.6) + (e.data.radius || 0.6) * 0.9);
        if (T.left <= 0) break;
      }
      T.t += dt;
      const k = clamp01(1 - T.left / LF.throwDist);
      e.position.y = T.y0 * (1 - k) + 0.5 * Math.sin(k * Math.PI);
      e.facing += dt * 16; e.group.rotation.y = e.facing;
      if (Math.random() < dt * 30) spark(c.vfx, e.position.x, e.position.y + 1, e.position.z, 1, 1);
      if (!hit && !wall && T.left > 0) return true;
      this.impact(T, hit, wall);
      return false;
    });
  }
  impact(T, other, wall) {
    const c = this.c, e = T.e, p = T.p;
    e.position.y = 0;
    e.setState('hurt'); e.stunTime = LF.stun;
    e.anim.play('Hit_B', { once: true, restart: true, fade: 0.05 });
    if (c.world) c.world.resolveCircle(e.position, e.data.radius);
    this.fx.shock(e.position.x, e.position.z, 2.6, CYAN, 0.3);
    spark(c.vfx, e.position.x, 1, e.position.z, 10, 5);
    c.cam.shake(0.25);
    audio.play('boom', e.position.x, e.position.z, { v: 0.45 });
    c.damageEnemy(p, e, THROW_STEP, T.dx, T.dz);
    if (other && other.targetable) {
      c.damageEnemy(p, other, THROW_STEP, T.dx, T.dz);
      if (other.alive && !other.data.boss && other.offBalance) other.offBalance(T.dx, T.dz, 0.6, 8);
    }
    if (wall) c.text.add('Na parede!', e.position, 'crit', 3.0);
    this.log({ type: 'sabImpact', enemy: e, other: other || null, wall });
  }

  // ---------- Mochila-foguete ----------
  startFly(p) {
    const S = p.sabre;
    this.dropLift(p, true);
    p.combo = 0; p.queued = false; p.setGlow(0);
    if (p.clearRoll) p.clearRoll();
    S.flying = true; S.flyH = Math.max(0, p.position.y); S.shotCd = 0; S.shotAnim = 0;
    p.setState('sabFly');
    p.anim.play('Jump_Idle', { fade: 0.1, restart: true });
    p.dodgeCooldown = 0;
    this.fx.shock(p.position.x, p.position.z, 3.2, CYAN, 0.35);
    spark(this.c.vfx, p.position.x, 0.4, p.position.z, 10, 4, 0x9fd0ff);
    audio.play('jet', p.position.x, p.position.z, { v: 1.2 });
    if (p.onDodge) p.onDodge(p, 'start');
    this.log({ type: 'sabFlyStart', fuel: S.fuel });
  }
  land(p, quiet = false) {
    const S = p.sabre;
    if (!S || !S.flying) return;
    S.flying = false; S.refillWait = F.delay;
    p.position.y = 0;
    if (this.c.world) this.c.world.resolveCircle(p.position, p.hero.radius);
    if (p.state === 'sabFly') { p.setState('idle'); p.anim.play(p.hero.anims.idle, { fade: 0.15 }); }
    p.dodgeCooldown = F.cd;
    if (!quiet) {
      this.fx.shock(p.position.x, p.position.z, 2.6, CYAN, 0.3);
      audio.play('dodge', p.position.x, p.position.z, { v: 0.6 });
    }
    if (p.onDodge) p.onDodge(p, 'end');
    this.log({ type: 'sabLand', fuel: S.fuel });
  }
  flyTick(p, dt, world, input, mv, camera, moving) {
    const S = p.sabre, h = p.hero, c = this.c;
    if (p.state === 'cine' || p.frozen || p.choosing) { this.land(p, true); return false; }
    S.fuel = Math.max(0, S.fuel - dt);
    S.flyH += (F.h - S.flyH) * Math.min(1, dt / F.up);
    p.position.y = S.flyH + Math.sin(performance.now() / 260) * 0.08;
    if (p.state === 'hurt') { // tiro acertou: tremida rápida e continua voando
      if (p.stateTime >= 0.22) { p.setState('sabFly'); p.anim.play('Jump_Idle', { fade: 0.1 }); }
      p.anim.update(dt);
      if (S.fuel <= 0) this.land(p);
      return true;
    }
    if (p.state !== 'sabFly') { this.land(p, true); return false; }
    if (input.dodge() || S.fuel <= 0) { if (S.fuel <= 0 && this.mine(p)) c.text.add('Combustível acabou!', p.position, 'miss', 2.6); this.land(p); p.anim.update(dt); return true; }
    if (input.potion && input.potion() && !p.noPotion && p.potions > 0) { /* no ar não dá para beber */ }
    if (moving) p.move(mv.x, mv.z, h.moveSpeed * p.moveMul * F.move * dt, world);
    const a = this.aim(p, camera);
    this.turnTo(p, a, 14, dt);
    // Tiro laser (clicar ou segurar).
    S.shotCd -= dt; S.shotAnim -= dt;
    if ((input.attack() || (input.attackHeld && input.attackHeld())) && S.shotCd <= 0) {
      S.shotCd = LS.cd / Math.max(0.5, p.atkSpeed || 1);
      this.fireLaser(p);
      p.anim.play('Ranged_1H_Shoot', { once: true, restart: true, fade: 0.05, speed: 2.4 });
      S.shotAnim = 0.28;
    } else if (S.shotAnim <= 0 && p.anim.currentName !== 'Jump_Idle') p.anim.play('Jump_Idle', { fade: 0.15 });
    if (Math.random() < dt * 24) spark(c.vfx, p.position.x - Math.sin(p.facing) * 0.4, p.position.y + 0.4, p.position.z - Math.cos(p.facing) * 0.4, 1, 0.6, 0x9fd0ff);
    S.jetT = (S.jetT || 0) - dt;
    if (S.jetT <= 0) { S.jetT = 0.45; audio.play('jet', p.position.x, p.position.z, { v: 0.35 }); }
    p.anim.update(dt);
    return true;
  }
  fireLaser(p) {
    const c = this.c, fx = Math.sin(p.facing), fz = Math.cos(p.facing);
    const g = makeLaser();
    const x = p.position.x + fx * 0.9 + fz * 0.25, z = p.position.z + fz * 0.9 - fx * 0.25, y = p.position.y + 1.3;
    g.position.set(x, y, z); g.rotation.y = p.facing;
    c.scene.add(g);
    this.lasers.push({ g, p, x, z, y, dx: fx, dz: fz, left: LS.range });
    if (this.lasers.length > LS.max) { const o = this.lasers.shift(); if (o.g.parent) o.g.parent.remove(o.g); }
    muzzleFlash(p);
    audio.play('laser', x, z);
    this.log({ type: 'sabLaser' });
  }
  laserTick(dt) {
    const c = this.c, wd = c.world;
    this.lasers = this.lasers.filter((L) => {
      let step = LS.speed * dt, done = false;
      while (step > 0 && !done) {
        const d = Math.min(0.3, step); step -= d;
        L.x += L.dx * d; L.z += L.dz * d; L.left -= d;
        L.y += (1.1 - L.y) * Math.min(1, d / 2.5); // desce até a altura do peito dos inimigos
        if (wd && wd.blocked(L.x, L.z, 0.05)) { spark(c.vfx, L.x, L.y, L.z, 5, 3, LASER); done = true; break; }
        const e = c.enemies.find((o) => o.targetable && o.alive && !o.undead && !o.ally && !o.pupMar && Math.hypot(o.position.x - L.x, o.position.z - L.z) < (o.data.radius || 0.6) + LS.r);
        if (e) {
          c.damageEnemy(L.p, e, LASER_STEP, L.dx, L.dz, { ranged: true });
          spark(c.vfx, L.x, L.y, L.z, 6, 3, LASER);
          this.log({ type: 'sabLaserHit', enemy: e });
          done = true; break;
        }
        if (L.left <= 0) { done = true; break; }
      }
      L.g.position.set(L.x, L.y, L.z);
      if (done && L.g.parent) L.g.parent.remove(L.g);
      return !done;
    });
  }

  // Fim do giro/levitação: volta ao normal.
  endMine(p, moving) {
    p.setState(moving ? 'run' : 'idle');
    p.anim.play(moving ? p.hero.anims.run : p.hero.anims.idle, { fade: 0.15 });
  }

  // ---------- Cena de entrada ----------
  canIntro(p) {
    return !p.sabre && (p.state === 'idle' || p.state === 'run') && !p.frozen && !p.choosing && this.c.world && this.c.world.bounds;
  }
  startIntro(p) {
    p.sabre = { phase: 'intro', t: 0, step: 0, fuel: F.fuel, holdT: 0, flying: false, refillWait: 0 };
    p.enterCine();
    p.anim.play('Melee_1H_Attack_Stab', { once: true, fade: 0.15, restart: true, speed: 0.35 });
    if (this.mine(p)) { this.ui.owner = p; this.ui.letterbox(true); this.ui.dark(true); this.c.cam.setCine(0.72); }
    audio.play('lift', p.position.x, p.position.z, { v: 0.6 });
    this.log({ type: 'sabBegin' });
  }
  introTick(p, m, dt) {
    m.t += dt;
    const c = this.c, px = p.position.x, pz = p.position.z;
    const T1 = I.charge, T2 = T1 + I.ignite, T3 = T2 + I.after;
    // 1) A rapieira treme e solta faíscas azuis.
    if (m.t < T1 && Math.random() < dt * 16) spark(c.vfx, px + Math.sin(p.facing) * 1.2, 1.5, pz + Math.cos(p.facing) * 1.2, 1, 1.5);
    // 2) Acende a lâmina de energia; a mochila aparece nas costas.
    if (m.step === 0 && m.t >= T1) {
      m.step = 1;
      dress(p);
      this.fx.flare(v3(px, 1.6, pz), 4, CYAN2, 0.35);
      spark(c.vfx, px, 1.4, pz, 18, 5);
      audio.play('saberOn', px, pz, { v: 1.2 });
      if (this.mine(p)) this.ui.flash();
      p.anim.play('Cheering', { once: true, fade: 0.2, restart: true, speed: 0.7 });
      this.log({ type: 'sabIgnite' });
    }
    if (m.step >= 1) lookTick(p, dt, ease(clamp01((m.t - T1) / I.ignite)), 'ground');
    // 3) Onda empurra e deixa tontos (sem dano); título.
    if (m.step === 1 && m.t >= T2) {
      m.step = 2;
      this.fx.shock(px, pz, I.r * 2, CYAN, 0.8);
      this.fx.shock(px, pz, I.r * 1.2, 0x1a4aa0, 0.5, 0.15);
      c.cam.shake(0.6);
      audio.play('saberClash', px, pz); audio.play('boom', px, pz, { v: 0.4 });
      for (const o of this.foes()) {
        const dx = o.position.x - px, dz = o.position.z - pz, d = Math.hypot(dx, dz) || 1;
        if (d > I.r) continue;
        if (!o.data.boss && o.vel) o.vel.set(dx / d, 0, dz / d).multiplyScalar(I.push);
        if (o.daze) o.daze(o.data.boss ? 0.5 : I.daze);
      }
      if (this.mine(p)) { this.ui.flash(); this.ui.title('O Espadachim das Estrelas', 'A LÂMINA DE PLASMA · LENDÁRIA'); }
      this.log({ type: 'sabRise' });
    }
    if (m.t >= T3) {
      m.phase = 'play';
      if (p.state === 'cine') p.exitCine();
      if (this.ui.owner === p) { this.ui.letterbox(false); this.ui.dark(false); this.ui.owner = null; this.c.cam.setCine(1); }
      p.rebuildHero();
      p.anim.play(p.hero.anims.idle, { fade: 0.2 });
      this.log({ type: 'sabReady' });
    }
  }

  // ---------- A cada quadro ----------
  tick(dt) {
    const c = this.c;
    for (const p of c.players) {
      if (!sabreOn(p)) { if (p.sabre || p.sabLook) sabreReset(p); continue; }
      if (!p.sabre) {
        if (this.canIntro(p)) { p.sabWait = (p.sabWait || 0) + dt; if (p.sabWait >= I.wait) { p.sabWait = 0; this.startIntro(p); } } else p.sabWait = 0;
        continue;
      }
      const m = p.sabre;
      if (m.phase === 'intro') { this.introTick(p, m, dt); continue; }
      if (p.sabLook && p.sabLook.model !== p.model) { undress(p); } // modelo novo (troca de arma/herói)
      if (!p.sabLook) dress(p);
      if (!p.hero.sabred) p.rebuildHero();
      if (m.missT > 0) m.missT -= dt;
      // Morreu / cena no meio do voo ou da levitação: põe no chão.
      if (m.flying && (p.state === 'dead' || p.state === 'cine')) this.land(p, true);
      if (m.lift && p.state !== 'sabLift') this.dropLift(p, true);
      if (!m.flying) {
        if (m.refillWait > 0) m.refillWait -= dt;
        else m.fuel = Math.min(F.fuel, m.fuel + dt * F.fuel / F.refill);
      }
      lookTick(p, dt, 1, m.flying ? 'fly' : p.state === 'sabSpin' ? 'spin' : p.state === 'sabLift' ? 'lift' : 'ground');
      if (this.mine(p)) {
        const v = m.fuel / F.fuel;
        this.ui.meterSet(v, m.flying ? `Voando ${m.fuel.toFixed(1)} s` : v >= 1 ? 'Mochila pronta' : `Mochila ${Math.floor(v * 100)}%`, m.flying);
      }
    }
    if (this.thrown.length) this.thrownTick(dt);
    if (this.lasers.length) this.laserTick(dt);
  }
  clear() {
    // Sala nova: os tiros somem; quem estava no ar cai no lugar; o herói pousa.
    for (const L of this.lasers) if (L.g.parent) L.g.parent.remove(L.g);
    this.lasers = [];
    for (const T of this.thrown) if (T.e.alive) T.e.position.y = 0;
    this.thrown = [];
    for (const p of this.c.players) if (p.sabre) { this.dropLift(p, false); if (p.sabre.flying) this.land(p, true); if (MY_STATES.has(p.state)) { p.setState('idle'); p.anim.play(p.hero.anims.idle, { fade: 0.1 }); } }
  }
}
