// Arena (13/12, pedido do dono): 1x1, 2x2 ou 3x3 (vaga sem gente = bot);, Time Laranja × Time Azul, melhor de 3 (MD3). Era só 2x2 com 4 pessoas.
// Sem inimigos: só os heróis numa sala enorme (rooms.js: arena2x2). Antes de cada rodada cada jogador escolhe
// 1 bênção: rodada 1 = comum, rodada 2 = rara, rodada 3 = épica. Toda rodada começa com vida e poções cheias.
// Roda no computador do anfitrião; os outros 3 só desenham (arenanet.js manda o placar e as escolhas).
import * as THREE from 'three';
import { pvpStartTeams, pvpStop } from './pvp.js';
import { rollBlessings, BLESSINGS, BLESSING_BY_ID, RARITY, setCoopBlessings } from './blessings.js';
import { audio } from './audio.js';
import { tintCape } from './player.js';
import { repairShield } from './shield.js';
import { botThink, botAfter } from './duelbot.js';
import { pvpOpponent } from './pvp.js';

export const ARENA = {
  pickTime: 30,         // s para escolher a bênção (depois sorteia)
  countdown: 3,         // 3, 2, 1, Lutem!
  roundEnd: 3.5,        // placar da rodada na tela
  rarities: ['common', 'rare', 'epic'],
  teamNames: ['Laranja', 'Azul'],
  teamColors: [0xff8a2a, 0x3a8dff],
  capes: [0xd86a18, 0x2f6fe0],
  spawnX: 28,           // cada time nasce de um lado da sala (72 × 48)
  spawnZ: { 1: [-4], 2: [-4, 4], 3: [-11, -4, 4] }, // onde cada herói do time nasce (fora da linha dos caixotes)
  botPick: [1.5, 5],    // s que o bot "pensa" antes de pegar a bênção
};
export const PHASES = ['pick', 'count', 'fight', 'round', 'end'];

// Bênçãos que não servem para nada na arena (ouro, mercador, baú, cura ao entrar na sala com a vida cheia): não aparecem.
const USELESS = new Set(['ganancia', 'sorte', 'negociador', 'folego', 'w_kce4', 'w_tre13', 'w_tre16']);

export function rollArena(p, rarity) {
  const owned = { ...p.blessings };
  for (const id of USELESS) { const b = BLESSING_BY_ID[id]; if (b) owned[id] = b.max; }
  return rollBlessings(owned, 3, rarity, Math.random, p.hero, rarity);
}

// O bot não sabe contornar pilares e caixotes: se quer andar e não sai do lugar, desvia de lado por um instante.
function unstick(p, dt) {
  const st = p.input.bot, u = p.unstick || (p.unstick = { x: p.position.x, z: p.position.z, t: 0, side: 1, detour: 0 });
  if (u.detour > 0) { // desviando: anda de lado (e um pouco para a frente)
    u.detour -= dt;
    const mx = st.mx, mz = st.mz;
    st.mx = -mz * u.side + mx * 0.3; st.mz = mx * u.side + mz * 0.3;
    const l = Math.hypot(st.mx, st.mz) || 1; st.mx /= l; st.mz /= l;
    return;
  }
  const wants = Math.hypot(st.mx, st.mz) > 0.5 && p.state === 'run';
  u.t = wants ? u.t + dt : 0;
  if (u.t >= 0.45) {
    if (Math.hypot(p.position.x - u.x, p.position.z - u.z) < 0.5) { u.detour = 0.6 + Math.random() * 0.5; u.side = Math.random() < 0.5 ? 1 : -1; }
    u.t = 0; u.x = p.position.x; u.z = p.position.z;
  }
  if (!wants) { u.x = p.position.x; u.z = p.position.z; }
}

export class ArenaMatch {
  // g: { run, combat, hud, ui, vfx, cam, slots: [{ p, name, team, local }] } (slots na mesma ordem de combat.players)
  constructor(g) {
    Object.assign(this, g);
    this.score = [0, 0];
    this.round = 0;
    this.phase = 'pick';
    this.t = 0;
    this.seq = 0;
    this.winner = -1;
    this.lastCount = -1;
    for (const sl of this.slots) {
      sl.p.onDeath = (h) => { h.ux.shake(0.4); if (this.phase === 'fight') this.hud.banner(`${sl.name} caiu!`, 'small keep'); };
    }
  }

  get players() { return this.slots.map((s) => s.p); }
  get size() { return Math.max(...[0, 1].map((t) => this.slots.filter((s) => s.team === t).length)); }

  start() {
    setCoopBlessings(false);
    this.score = [0, 0];
    this.round = 0;
    this.winner = -1;
    const r = this.run;
    r.inTavern = false; r.floorNum = 1; r.floor = { steps: [[]] }; r.step = 0; r.history = []; r.pendingChoice = null; r.doorAsk = null;
    r.pets.reset();
    for (const sl of this.slots) {
      sl.p.reset(0, 0); sl.p.setHero(sl.hero, sl.weapon); sl.p.ult = 0;
      if (sl.p.cape && sl.p.model) tintCape(sl.p.model, sl.p.cape); // capa da cor do time
      if (sl.local) this.hud.setBlessings({}, BLESSINGS, RARITY);
    }
    this.nextRound();
  }

  // Rodada nova: sala montada de novo (some tudo o que as bênçãos deixaram), todo mundo de pé e cheio.
  nextRound() {
    this.round++;
    pvpStop(this.combat);
    for (const sl of this.slots) { const p = sl.p; if (p.state === 'dead' && !sl.left) p.revive(); }
    this.run.enter({ kind: 'arena2x2', room: 'arena2x2' }, true);
    this.hud.setMinimap([], 0, 0, 0);
    const n = [0, 0];
    for (const sl of this.slots) {
      const p = sl.p, k = n[sl.team]++;
      const side = sl.team === 0 ? -1 : 1;
      const zs = ARENA.spawnZ[this.size] || ARENA.spawnZ[3];
      p.placeAt(side * ARENA.spawnX, zs[k] ?? (k - 1) * 7, side < 0 ? Math.PI / 2 : -Math.PI / 2);
      if (sl.left) { p.group.visible = false; continue; }
      p.hp = p.maxHp; p.potions = p.hero.potions; p.ult = 0; p.iframes = 0;
      try { repairShield(p); } catch (e) { /* herói sem escudo */ }
      p.frozen = true;
    }
    this.cam.target.copy(this.slots[0].p.position);
    this.cam.follow(this.slots[0].p.position, 1);
    this.phase = 'pick'; this.t = 0;
    const rar = ARENA.rarities[this.round - 1] || 'epic';
    this.hud.banner(`Rodada ${this.round}`, 'big');
    this.hud.banner(`Escolham uma bênção ${RARITY[rar].name.toLowerCase()}`, 'small');
    for (const sl of this.slots) this.offer(sl, rar);
    this.checkPicked();
  }

  offer(sl, rar) {
    const opts = sl.left ? [] : rollArena(sl.p, rar);
    sl.choice = { id: ++this.seq, opts, done: !opts.length, title: `Rodada ${this.round} — bênção ${RARITY[rar].name}` };
    if (sl.bot) sl.choice.botT = ARENA.botPick[0] + Math.random() * (ARENA.botPick[1] - ARENA.botPick[0]);
    if (sl.local && opts.length) {
      const id = sl.choice.id;
      this.ui.openChoice(opts, sl.p.blessings, (b, i) => this.resolve(sl, id, i), sl.choice.title, 'Seu time e o outro estão escolhendo também');
    }
  }

  // Escolha de um jogador (i < 0 = sorteia). id confere que é a escolha desta rodada.
  resolve(sl, id, i) {
    const c = sl.choice;
    if (!c || c.id !== id || c.done) return;
    c.done = true;
    const b = c.opts[i] || c.opts[Math.floor(Math.random() * c.opts.length)];
    if (b) {
      sl.p.addBlessing(b);
      audio.play('blessing', sl.p.position.x, sl.p.position.z);
      this.vfx.burst(sl.p.position, new THREE.Color(RARITY[b.rarity].color).getHex());
      if (sl.local) this.hud.setBlessings(sl.p.blessings, BLESSINGS, RARITY);
      sl.p.ux.banner(b.name, 'small');
    }
    this.checkPicked();
  }

  remotePick(slotIdx, id, i) { const sl = this.slots[slotIdx]; if (sl) this.resolve(sl, id, i); }

  checkPicked() {
    if (this.phase !== 'pick' || !this.slots.every((s) => s.choice && s.choice.done)) return;
    this.phase = 'count'; this.t = 0; this.lastCount = -1;
  }

  alive(team) { return this.slots.filter((s) => s.team === team && !s.left && s.p.state !== 'dead').length; }

  update(dt) {
    this.t += dt;
    if (this.phase === 'pick') {
      for (const sl of this.slots) if (sl.bot && sl.choice && !sl.choice.done && this.t >= sl.choice.botT) this.resolve(sl, sl.choice.id, -1);
      if (this.t >= ARENA.pickTime) { // tempo acabou: sorteia para quem não escolheu
        for (const sl of this.slots) if (sl.choice && !sl.choice.done) {
          if (sl.local && this.ui.modal) this.ui.closeChoice();
          this.resolve(sl, sl.choice.id, -1);
        }
      }
      return;
    }
    if (this.phase === 'count') {
      const left = Math.ceil(ARENA.countdown - this.t);
      if (left !== this.lastCount && left > 0) { this.lastCount = left; this.hud.banner(String(left), 'big'); audio.play('bell'); }
      if (this.t >= ARENA.countdown) {
        this.phase = 'fight'; this.t = 0;
        const live = this.slots.filter((s) => !s.left);
        pvpStartTeams(this.combat, live.map((s) => s.p), live.map((s) => s.team));
        for (const sl of live) sl.p.frozen = false;
        this.hud.banner('Lutem!', 'big');
        audio.play('ringBell');
        this.cam.shake(0.3);
      }
      return;
    }
    if (this.phase === 'fight') {
      const a = this.alive(0), b = this.alive(1);
      if (a === 0 || b === 0) this.endRound(a === 0 && b === 0 ? -1 : a === 0 ? 1 : 0);
      return;
    }
    if (this.phase === 'round' && this.t >= ARENA.roundEnd) {
      if (this.score[0] >= 2 || this.score[1] >= 2 || this.round >= 3) this.endMatch();
      else this.nextRound();
    }
  }

  endRound(w) {
    this.phase = 'round'; this.t = 0;
    for (const sl of this.slots) sl.p.frozen = true;
    pvpStop(this.combat);
    if (w >= 0) this.score[w]++;
    const sc = `${this.score[0]} × ${this.score[1]}`;
    this.hud.banner(w < 0 ? `Empate! (${sc})` : `Time ${ARENA.teamNames[w]} vence a rodada! (${sc})`, 'big');
    audio.play(w < 0 ? 'clang' : 'clear');
  }

  endMatch() {
    this.phase = 'end'; this.t = 0;
    this.winner = this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1;
    for (const sl of this.slots) {
      const p = sl.p;
      p.frozen = true;
      if (p.state !== 'dead' && sl.team === this.winner) p.emote('Cheering', { hold: true });
    }
    this.hud.banner(this.winner < 0 ? 'Empate!' : `Time ${ARENA.teamNames[this.winner]} venceu a Arena!`, 'big');
  }

  // Bots: o cérebro (duelbot.js) decide os botões antes do update do herói; depois o "apertou" é limpo.
  think(p, dt, rogue) {
    if (!p.bot) return;
    botThink(p, dt, { foe: pvpOpponent(this.combat, p), combat: this.combat, rogue, leader: null, n: Object.values(p.blessings || {}).reduce((a, b) => a + b, 0) });
    unstick(p, dt);
  }
  after(p) { if (p.bot) botAfter(p); }

  // Quem a câmera mostra quando o herói deste computador caiu: o parceiro de pé.
  watch(sl) {
    if (sl.p.state !== 'dead') return sl.p;
    const mate = this.slots.find((o) => o !== sl && o.team === sl.team && !o.left && o.p.state !== 'dead');
    return mate ? mate.p : sl.p;
  }

  // Um jogador saiu da partida: fica fora (caído e invisível) até o fim.
  leave(sl) {
    if (sl.left) return;
    sl.left = true;
    if (sl.choice && !sl.choice.done) { sl.choice.done = true; this.checkPicked(); }
    sl.p.frozen = true;
    if (sl.p.state !== 'dead') { sl.p.hp = 0; sl.p.state = 'dead'; }
    sl.p.group.visible = false;
    this.hud.banner(`${sl.name} saiu da partida`, 'small keep');
  }

  // O que vai pela rede (arenanet.js) e alimenta o placar (arenaui.js).
  net() {
    const ph = PHASES.indexOf(this.phase);
    const left = this.phase === 'pick' ? Math.max(0, Math.ceil(ARENA.pickTime - this.t)) : this.phase === 'count' ? Math.max(0, Math.ceil(ARENA.countdown - this.t)) : 0;
    return {
      sc: this.score, rd: this.round, ph, tl: left, w: this.winner,
      tm: this.slots.map((s) => s.team), nm: this.slots.map((s) => s.name), lf: this.slots.map((s) => (s.left ? 1 : 0)),
      pk: this.slots.map((s) => (s.choice && s.choice.done ? 1 : 0)),
      c: this.slots.map((s) => (s.choice && !s.choice.done && !s.local && !s.bot ? [s.choice.id, s.choice.title, s.choice.opts.map((b) => b.id)] : 0)),
    };
  }
}
