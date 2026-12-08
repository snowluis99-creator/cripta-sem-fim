// Sala de Apostas: a batalha automática (só no anfitrião / jogando sozinho). Cada peça escolhe o inimigo mais perto,
// anda até ele e ataca (corpo a corpo ou tiro). Números de cada peça em betdata.js. Coordenadas = dentro da arena
// (0,0 = meio; time 0 embaixo, z > 0; time 1 em cima, z < 0).
import { BET_ROSTER, BET_BY_ID } from './betdata.js';
import { ARENA } from './betarena.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const BET_TIME_LIMIT = 150; // s: acabou o tempo, vence quem tem mais vida (em %)

export class BetSim {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.units = [];
    this.shots = [];
    this.seq = 0;
    this.shotSeq = 0;
    this.time = 0;
    this.over = false;
    this.winner = -1;
    this.events = []; // { k: 'hit'|'block'|'crit'|'die'|'shoot'|'spin'|'summon'|'vanish'|'wave'|'heal', ... } (efeitos/sons, bet.js)
  }

  add(defIdx, team, x, z, opts = {}) {
    const def = BET_ROSTER[defIdx];
    const u = { id: ++this.seq, def, team, x, z, face: team === 0 ? Math.PI : 0, hp: def.hp, max: def.hp, cd: 0.4 + this.rng() * 0.6,
      state: 'idle', st: 0, target: null, retarget: 0, slow: 0, slowK: 1, burn: 0, burnD: 0, bleed: 0, bleedD: 0, stun: 0,
      spinCd: def.spin ? def.spin[0] * (0.5 + this.rng() * 0.4) : 0, sumCd: def.summon ? def.summon[0] * 0.6 : 0,
      vanCd: def.vanish ? def.vanish * (0.4 + this.rng() * 0.3) : 0, waveCd: def.wave ? def.wave[0] * 0.6 : 0,
      radius: 0.55 * (def.boss ? 1.6 : 1), anim: 'idle', animT: 0, hitDone: false, summoned: !!opts.summoned, dmgDone: 0 };
    this.units.push(u);
    return u;
  }

  alive(team) { return this.units.filter((u) => u.team === team && u.hp > 0); }
  foes(u) { return this.units.filter((o) => o.team !== u.team && o.hp > 0); }

  step(dt) {
    if (this.over) return;
    this.time += dt;
    for (const u of this.units) this.tick(u, dt);
    this.separate(dt);
    this.moveShots(dt);
    const a = this.alive(0).length, b = this.alive(1).length;
    if (!a || !b || this.time >= BET_TIME_LIMIT) {
      this.over = true;
      if (!a && !b) this.winner = this.hpShare(0) >= this.hpShare(1) ? 0 : 1;
      else if (!a) this.winner = 1;
      else if (!b) this.winner = 0;
      else this.winner = this.hpShare(0) >= this.hpShare(1) ? 0 : 1;
    }
  }

  hpShare(team) {
    const us = this.units.filter((u) => u.team === team && !u.summoned);
    const max = us.reduce((s, u) => s + u.max, 0) || 1;
    return us.reduce((s, u) => s + Math.max(0, u.hp), 0) / max;
  }

  setAnim(u, name) { if (u.anim !== name) { u.anim = name; u.animT = 0; u.animId = (u.animId || 0) + 1; } else if (name === 'attack' || name === 'hit') { u.animT = 0; u.animId = (u.animId || 0) + 1; } }

  tick(u, dt) {
    if (u.hp <= 0) { u.st += dt; return; }
    u.st += dt; u.animT += dt;
    // efeitos que tiram vida com o tempo
    if (u.burn > 0) { u.burn -= dt; this.hurt(u, u.burnD * dt, null, { dot: 'burn' }); }
    if (u.bleed > 0) { u.bleed -= dt; this.hurt(u, u.bleedD * dt, null, { dot: 'bleed' }); }
    if (u.hp <= 0) return;
    if (u.slow > 0) u.slow -= dt; else u.slowK = 1;
    if (u.stun > 0) { u.stun -= dt; return; }
    u.cd -= dt;
    const d = u.def;
    // Habilidades especiais
    if (d.summon && (u.sumCd -= dt) <= 0) {
      u.sumCd = d.summon[0];
      const n = d.summon[1];
      for (let i = 0; i < n; i++) {
        const a = this.rng() * Math.PI * 2;
        const m = this.add(BET_BY_ID.e_minion.idx, u.team, this.clampX(u.x + Math.sin(a) * 2.2), this.clampZ(u.z + Math.cos(a) * 2.2), { summoned: true });
        m.cd = 1.2; m.state = 'rise'; m.st = 0;
        this.events.push({ k: 'summon', x: m.x, z: m.z });
      }
      this.setAnim(u, 'cast');
      u.state = 'cast'; u.st = 0;
    }
    if (u.state === 'cast') { if (u.st > 0.9) { u.state = 'idle'; } else return; }
    if (u.state === 'rise') { if (u.st > 1.0) u.state = 'idle'; else return; }
    if (d.vanish && (u.vanCd -= dt) <= 0) {
      // some e aparece nas costas do inimigo mais longe (o atirador lá atrás)
      const foes = this.foes(u);
      if (foes.length) {
        const far = foes.reduce((m, f) => (Math.hypot(f.x - u.x, f.z - u.z) > Math.hypot(m.x - u.x, m.z - u.z) ? f : m), foes[0]);
        this.events.push({ k: 'vanish', x: u.x, z: u.z });
        const back = far.team === 0 ? 1 : -1;
        u.x = this.clampX(far.x); u.z = this.clampZ(far.z + back * 1.6);
        u.target = far; u.cd = Math.min(u.cd, 0.15);
        this.events.push({ k: 'vanish', x: u.x, z: u.z });
      }
      u.vanCd = d.vanish;
    }
    if (d.spin && (u.spinCd -= dt) <= 0 && this.foes(u).some((f) => Math.hypot(f.x - u.x, f.z - u.z) < d.spin[1])) {
      u.spinCd = d.spin[0];
      for (const f of this.foes(u)) if (Math.hypot(f.x - u.x, f.z - u.z) < d.spin[1] + f.radius) this.hurt(f, d.spin[2], u, { push: 1.5 });
      this.events.push({ k: 'spin', x: u.x, z: u.z, r: d.spin[1] });
      this.setAnim(u, 'spin'); u.state = 'attack'; u.st = 0; u.hitDone = true; u.atkLen = 0.9;
      return;
    }
    if (d.wave && (u.waveCd -= dt) <= 0 && u.target && u.target.hp > 0) {
      u.waveCd = d.wave[0];
      // foiçada em leque: 5 lâminas para a frente
      const base = Math.atan2(u.target.x - u.x, u.target.z - u.z);
      for (let i = -2; i <= 2; i++) this.fire(u, null, base + i * 0.22, { kind: 'wave', speed: 13, color: 0x9a6aff, size: 0.6, homing: 0 }, d.wave[1], 9);
      this.events.push({ k: 'wave', x: u.x, z: u.z });
    }
    // Ataque em andamento
    if (u.state === 'attack') {
      const len = u.atkLen || 0.7;
      if (!u.hitDone && u.st >= len * d.hit) { u.hitDone = true; this.strike(u); }
      if (u.st >= len) u.state = 'idle';
      return;
    }
    if (u.state === 'hurt') { if (u.st >= 0.28) u.state = 'idle'; else return; }
    // Alvo
    u.retarget -= dt;
    if (!u.target || u.target.hp <= 0 || u.retarget <= 0) {
      u.retarget = 0.5;
      const foes = this.foes(u);
      let best = null, bd = 1e9;
      for (const f of foes) {
        let dd = Math.hypot(f.x - u.x, f.z - u.z);
        if (f === u.target) dd *= 0.75; // não fica trocando de alvo
        if (dd < bd) { bd = dd; best = f; }
      }
      u.target = best;
    }
    const t = u.target;
    if (!t) { this.setAnim(u, 'idle'); return; }
    const dx = t.x - u.x, dz = t.z - u.z, dist = Math.hypot(dx, dz);
    const want = Math.atan2(dx, dz);
    u.face += wrap(want - u.face) * Math.min(1, dt * 10);
    const reach = d.range + t.radius + u.radius * 0.5;
    if (dist > reach) {
      const sp = d.speed * u.slowK;
      u.x = this.clampX(u.x + (dx / dist) * sp * dt);
      u.z = this.clampZ(u.z + (dz / dist) * sp * dt);
      this.setAnim(u, 'walk');
      return;
    }
    // Atiradores: se o inimigo chegou muito perto, recuam um pouco antes de atirar
    if (d.style === 'shot' && dist < 2.4 && u.cd > 0.25) {
      const sp = d.speed * 0.7 * u.slowK;
      u.x = this.clampX(u.x - (dx / dist) * sp * dt);
      u.z = this.clampZ(u.z - (dz / dist) * sp * dt);
      this.setAnim(u, 'walk');
      return;
    }
    if (u.cd <= 0) {
      u.state = 'attack'; u.st = 0; u.hitDone = false;
      u.atkLen = Math.max(0.35, Math.min(d.cd * 0.85, 0.95 / (d.cspeed || 1)));
      u.cd = d.cd * (0.9 + this.rng() * 0.2);
      this.setAnim(u, 'attack');
      return;
    }
    this.setAnim(u, 'idle');
  }

  // Momento do golpe / tiro
  strike(u) {
    const d = u.def, t = u.target;
    if (d.style === 'shot') {
      const n = d.volley || 1;
      const base = t ? Math.atan2(t.x - u.x, t.z - u.z) : u.face;
      for (let i = 0; i < n; i++) this.fire(u, t, base + (i - (n - 1) / 2) * 0.28, d.shot, d.dmg, d.range * 1.6);
      this.events.push({ k: 'shoot', x: u.x, z: u.z, kind: d.shot.kind });
      return;
    }
    if (!t || t.hp <= 0) return;
    const dist = Math.hypot(t.x - u.x, t.z - u.z);
    if (dist > d.range + t.radius + u.radius + 0.8) { this.events.push({ k: 'miss', x: u.x, z: u.z }); return; }
    this.hurt(t, d.dmg, u, { push: 0.5 });
    if (d.cleave) {
      for (const f of this.foes(u)) {
        if (f === t) continue;
        if (Math.hypot(f.x - t.x, f.z - t.z) < d.cleave) this.hurt(f, d.dmg * 0.7, u, { push: 0.4 });
      }
    }
  }

  fire(u, target, ang, shot, dmg, life) {
    this.shots.push({ id: ++this.shotSeq, from: u, team: u.team, target, x: u.x + Math.sin(ang) * 0.7, z: u.z + Math.cos(ang) * 0.7, ang, shot, dmg,
      left: life, chain: u.def.chain || 0, hit: new Set() });
  }

  moveShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      if (s.target && s.target.hp > 0 && s.shot.homing) {
        const want = Math.atan2(s.target.x - s.x, s.target.z - s.z);
        s.ang += Math.max(-s.shot.homing * dt, Math.min(s.shot.homing * dt, wrap(want - s.ang)));
      }
      const step = s.shot.speed * dt;
      s.x += Math.sin(s.ang) * step; s.z += Math.cos(s.ang) * step; s.left -= step;
      let done = s.left <= 0 || Math.abs(s.x) > ARENA.halfW + 2 || Math.abs(s.z) > ARENA.halfD + 2;
      if (!done) {
        for (const f of this.units) {
          if (f.team === s.team || f.hp <= 0 || s.hit.has(f)) continue;
          if (Math.hypot(f.x - s.x, f.z - s.z) < f.radius + 0.35) {
            s.hit.add(f);
            this.hurt(f, s.dmg, s.from, { push: 0.3, shot: s });
            if (s.shot.kind === 'wave') continue; // a foiçada atravessa
            if (s.from.def.splash) {
              for (const o of this.units) if (o.team !== s.team && o.hp > 0 && o !== f && Math.hypot(o.x - f.x, o.z - f.z) < s.from.def.splash) this.hurt(o, s.dmg * 0.5, s.from, { push: 0.3 });
              this.events.push({ k: 'splash', x: f.x, z: f.z, r: s.from.def.splash });
            }
            if (s.chain > 0) {
              const next = this.units.filter((o) => o.team !== s.team && o.hp > 0 && !s.hit.has(o)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
              if (next && Math.hypot(next.x - f.x, next.z - f.z) < 7) {
                s.chain--; s.target = next; s.x = f.x; s.z = f.z; s.ang = Math.atan2(next.x - f.x, next.z - f.z); s.left = 9; s.dmg *= 0.75;
                this.events.push({ k: 'chain', ax: f.x, az: f.z, bx: next.x, bz: next.z });
                break;
              }
            }
            done = true;
            break;
          }
        }
      }
      if (done) this.shots.splice(i, 1);
    }
  }

  // Dano numa peça. by = quem bateu (null = queimadura/sangramento).
  hurt(u, amount, by, opts = {}) {
    if (u.hp <= 0) return;
    const d = by ? by.def : null;
    let dmg = amount, crit = false, blocked = false;
    if (by && d.crit && this.rng() < d.crit) { dmg *= 2; crit = true; }
    if (by && u.def.block && !opts.dot && u.state !== 'attack' && this.rng() < u.def.block) { dmg *= 0.5; blocked = true; }
    u.hp -= dmg;
    if (by) by.dmgDone += dmg;
    if (by && d.lifesteal) by.hp = Math.min(by.max, by.hp + dmg * d.lifesteal);
    if (by && d.burn) { u.burn = d.burn[1]; u.burnD = d.burn[0]; }
    if (by && d.bleed) { u.bleed = d.bleed[1]; u.bleedD = d.bleed[0]; }
    if (by && d.slow) { u.slow = d.slow[1]; u.slowK = d.slow[0]; }
    if (by && d.stun && this.rng() < d.stun) u.stun = 0.8;
    if (by && opts.push) {
      const a = Math.atan2(u.x - by.x, u.z - by.z), k = opts.push * (u.def.boss ? 0.3 : 1);
      u.x = this.clampX(u.x + Math.sin(a) * k); u.z = this.clampZ(u.z + Math.cos(a) * k);
    }
    if (!opts.dot) this.events.push({ k: blocked ? 'block' : crit ? 'crit' : 'hit', x: u.x, z: u.z, dmg: Math.round(dmg), id: u.id, kind: opts.shot ? opts.shot.shot.kind : null, heavy: dmg >= 18 });
    else if (Math.random() < dt2(amount)) this.events.push({ k: opts.dot, x: u.x, z: u.z, id: u.id });
    if (u.hp <= 0) {
      u.hp = 0; u.state = 'dead'; u.st = 0;
      this.setAnim(u, 'death');
      this.events.push({ k: 'die', x: u.x, z: u.z, id: u.id, skel: !!u.def.src.enemy && u.def.id !== 'e_smuggler', boss: !!u.def.boss });
      return;
    }
    if (!opts.dot && u.state !== 'attack' && !u.def.boss && dmg >= 6) { u.state = 'hurt'; u.st = 0; this.setAnim(u, 'hit'); }
  }

  // Peças não ficam umas dentro das outras.
  separate() {
    const us = this.units.filter((u) => u.hp > 0);
    for (let i = 0; i < us.length; i++) {
      for (let j = i + 1; j < us.length; j++) {
        const a = us[i], b = us[j];
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = a.radius + b.radius;
        if (d >= min || d < 1e-4) continue;
        const push = (min - d) / 2, nx = dx / d, nz = dz / d;
        const wa = a.def.boss ? 0.2 : 1, wb = b.def.boss ? 0.2 : 1, s = wa + wb;
        a.x = this.clampX(a.x - nx * push * 2 * wa / s); a.z = this.clampZ(a.z - nz * push * 2 * wa / s);
        b.x = this.clampX(b.x + nx * push * 2 * wb / s); b.z = this.clampZ(b.z + nz * push * 2 * wb / s);
      }
    }
  }

  clampX(x) { return Math.max(-ARENA.halfW + 1, Math.min(ARENA.halfW - 1, x)); }
  clampZ(z) { return Math.max(-ARENA.halfD + 0.8, Math.min(ARENA.halfD - 0.8, z)); }
}
const dt2 = (a) => Math.min(1, a * 0.5); // efeitos de queimadura/sangramento: de vez em quando
