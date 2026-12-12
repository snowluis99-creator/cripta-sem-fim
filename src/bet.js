// Sala de Apostas (07/12, pedido do dono). O Homem de Terno aposta 1.000 moedas com o herói:
// 1) pedra, papel ou tesoura decide quem escolhe primeiro; 2) 20 retratos de personagens do jogo (sorteados, os fortes são
// raros, podem repetir): quem ganhou escolhe 1, o outro 2, e assim por diante (2 de cada vez) até sobrar 1 para quem começou;
// 3) cada um posiciona as suas 10 peças na sua metade de uma sala enorme vazia; 4) "OK" e as peças lutam sozinhas.
// Sozinho: vencer = +1.000 moedas; perder = -1.000 (pode ficar negativo). Co-op: Jogador 1 × Jogador 2, prêmios do Duelo.
// O anfitrião (ou quem joga sozinho) manda em tudo; o Jogador 2 pela rede só desenha (estado "bt") e manda as escolhas.
import * as THREE from 'three';
import { getClip } from './animation.js';
import { audio } from './audio.js';
import { input } from './input.js';
import { BET_ROSTER, rollBetPool, betPickOrder } from './betdata.js';
import { ARENA, buildArena, makeUnitView, makeShotMesh, makeSuitMan, allPortraits, portraitUrl, TEAM_COLORS, unitAnims } from './betarena.js';
import { BetSim } from './betsim.js';

export const BET = { stake: 1000, pieces: 20 };
const RPS = [{ n: 'Pedra', i: '✊' }, { n: 'Papel', i: '✋' }, { n: 'Tesoura', i: '✌' }];
const CODES = ['idle', 'walk', 'attack', 'hit', 'death', 'cast', 'spin', 'rise'];
const SHOT_KINDS = ['orb', 'spark', 'ice', 'fire', 'kunai', 'bolt', 'arrow', 'wave'];
const STEP = 1 / 60;
const r2 = (v) => Math.round(v * 100) / 100;
const atkLenOf = (def) => Math.max(0.35, Math.min(def.cd * 0.85, 0.95 / (def.cspeed || 1)));

let cssDone = false;
function addCss() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style');
  s.textContent = `
  #bet { position:fixed; inset:0; z-index:22; pointer-events:none; font-family:Georgia,"Times New Roman",serif; color:#e9dcc4; }
  #bet .bt-full { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:auto;
    background:radial-gradient(ellipse at center, rgba(14,10,6,.82), rgba(4,3,2,.94)); padding:12px; box-sizing:border-box; }
  #bet .bt-panel { text-align:center; max-width:760px; }
  #bet .bt-who { color:#c9a86a; letter-spacing:.18em; text-transform:uppercase; font-size:13px; }
  #bet h2 { margin:6px 0 4px; font-size:clamp(22px,3.4vw,34px); color:#ffe6b0; text-shadow:0 0 18px rgba(255,170,60,.35); font-weight:normal; }
  #bet p { margin:4px 0; color:#bfae90; font-size:15px; }
  #bet .bt-rps { display:flex; gap:18px; justify-content:center; margin:22px 0 10px; }
  #bet .bt-rps button { width:128px; height:132px; border-radius:14px; border:1px solid #6a5030; background:linear-gradient(#2a2016,#17110b); color:#ffe6b0;
    font:inherit; font-size:15px; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; transition:transform .12s, border-color .12s; }
  #bet .bt-rps button i { font-style:normal; font-size:52px; line-height:1; font-family:"Segoe UI Emoji","Noto Color Emoji",sans-serif; }
  #bet .bt-rps button:hover:not(:disabled) { transform:translateY(-3px); border-color:#ffb347; }
  #bet .bt-rps button:disabled { opacity:.35; cursor:default; }
  #bet .bt-rps button.sel { border-color:#ffd36a; box-shadow:0 0 18px rgba(255,200,90,.45); opacity:1; }
  #bet .bt-vs { display:flex; align-items:center; justify-content:center; gap:26px; margin:16px 0; min-height:96px; }
  #bet .bt-vs div { display:flex; flex-direction:column; align-items:center; gap:4px; font-size:14px; color:#bfae90; }
  #bet .bt-vs i { font-style:normal; font-size:64px; line-height:1; font-family:"Segoe UI Emoji","Noto Color Emoji",sans-serif; }
  #bet .bt-vs b { font-size:26px; color:#c9a86a; font-weight:normal; }
  #bet .bt-msg { color:#ffd36a; font-size:20px; min-height:1.3em; }
  #bet .bt-draft { display:grid; grid-template-columns:150px 1fr 150px; gap:12px; width:min(1100px,100%); max-height:100%; }
  #bet .bt-head { grid-column:1 / -1; text-align:center; }
  #bet .bt-head h2 { margin:0; }
  #bet .bt-turn { font-size:18px; color:#ffd36a; min-height:1.3em; }
  #bet .bt-grid { display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:6px; align-content:start; }
  #bet .bt-card { position:relative; border:1px solid #4a3a28; border-radius:9px; background:#1d1712; padding:0 0 4px; cursor:pointer; text-align:center; overflow:hidden;
    transition:transform .1s, border-color .1s, opacity .2s; font:inherit; color:inherit; }
  #bet .bt-card img { display:block; width:100%; height:clamp(44px, calc((100vh - 340px) / 4), 160px); object-fit:cover; object-position:center 22%; background:#1d1712; }
  #bet .bt-card .nm { font-size:12px; line-height:1.15; padding:2px 3px 0; min-height:2.3em; display:flex; align-items:center; justify-content:center; }
  #bet .bt-card .st { font-size:11px; color:#bfae90; }
  #bet .bt-card .stars { position:absolute; top:3px; left:4px; color:#ffd36a; font-size:11px; text-shadow:0 1px 2px #000; letter-spacing:-1px; }
  #bet .bt-card .tg { position:absolute; top:3px; right:4px; font-size:10px; background:rgba(0,0,0,.6); border-radius:6px; padding:1px 4px; color:#cfc0a0; }
  #bet .bt-card.boss { border-color:#a040ff; box-shadow:inset 0 0 14px rgba(160,64,255,.35); }
  #bet .bt-card.can:hover { transform:translateY(-3px); border-color:#ffb347; }
  #bet .bt-card.taken { opacity:.28; cursor:default; }
  #bet .bt-card.taken::after { content:""; position:absolute; inset:0; border:3px solid var(--tc); border-radius:9px; }
  #bet .bt-card:not(.can):not(.taken) { cursor:default; }
  #bet .bt-team { border:1px solid #3a2f22; border-radius:10px; padding:8px; background:rgba(0,0,0,.35); }
  #bet .bt-team h3 { margin:0 0 6px; font-size:14px; font-weight:normal; color:var(--tc); text-align:center; }
  #bet .bt-team .mini { display:grid; grid-template-columns:1fr 1fr; gap:4px; }
  #bet .bt-team img { width:100%; border-radius:5px; border:1px solid var(--tc); }
  #bet .bt-top { position:absolute; top:14px; left:50%; transform:translateX(-50%); text-align:center; pointer-events:none; text-shadow:0 2px 6px #000; }
  #bet .bt-top h2 { margin:0; font-size:26px; }
  #bet .bt-tray { position:absolute; left:50%; bottom:14px; transform:translateX(-50%); display:flex; gap:8px; align-items:flex-end; pointer-events:auto; max-width:96vw; flex-wrap:wrap; justify-content:center; }
  #bet .bt-tray .pc { width:64px; border:2px solid #4a3a28; border-radius:8px; background:#1d1712; cursor:pointer; padding:0; overflow:hidden; }
  #bet .bt-tray .pc img { display:block; width:100%; }
  #bet .bt-tray .pc.sel { border-color:#ffd36a; transform:translateY(-6px); box-shadow:0 0 14px rgba(255,210,100,.5); }
  #bet .bt-tray .pc.done { opacity:.3; }
  #bet .bt-btn { font:inherit; font-size:17px; padding:10px 22px; border-radius:10px; border:1px solid #8a6a3a; background:linear-gradient(#3a2a18,#21170d); color:#ffe6b0; cursor:pointer; pointer-events:auto; }
  #bet .bt-btn:disabled { opacity:.35; cursor:default; }
  #bet .bt-btn.ok { background:linear-gradient(#6a4a18,#3a2508); border-color:#ffb347; }
  #bet .bt-bottom { position:absolute; bottom:16px; left:50%; transform:translateX(-50%); pointer-events:none; text-shadow:0 2px 6px #000;
    background:rgba(8,6,4,.6); border:1px solid #3a2f22; border-radius:12px; padding:8px 16px; }
  #bet .bt-score { display:flex; align-items:center; gap:12px; font-size:18px; white-space:nowrap; }
  #bet .bt-score .bar { width:min(26vw,280px); height:12px; border-radius:6px; background:rgba(0,0,0,.6); border:1px solid #4a3a28; overflow:hidden; }
  #bet .bt-score .bar i { display:block; height:100%; width:100%; background:var(--tc); transition:width .2s; }
  #bet .bt-score .bar.r i { margin-left:auto; }
  #bet.pad .bt-rps button.foc, #bet.pad .bt-card.foc { border-color:#7fd8ff; box-shadow:0 0 0 2px #7fd8ff, 0 0 18px rgba(127,216,255,.55); transform:translateY(-3px); }
  #bet .bt-keys { margin-top:8px; font-size:15px; color:#9fd8ff; }
  #bet .bt-top .bt-keys { background:rgba(8,6,4,.65); border-radius:8px; padding:4px 10px; display:inline-block; }
  #bet .hpb { position:absolute; width:38px; height:5px; margin-left:-19px; border-radius:3px; background:rgba(0,0,0,.7); overflow:hidden; pointer-events:none; }
  #bet .hpb i { display:block; height:100%; background:var(--tc); }
  #bet .bt-big { position:absolute; top:34%; left:0; right:0; text-align:center; font-size:clamp(34px,6vw,64px); color:#ffe6b0; text-shadow:0 0 24px rgba(255,170,60,.5), 0 3px 8px #000; pointer-events:none; }
  #bet .bt-big small { display:block; font-size:clamp(18px,2.6vw,26px); color:#ffd36a; margin-top:6px; }
  @media (max-width:820px) { #bet .bt-draft { grid-template-columns:1fr; } #bet .bt-team { display:none; } #bet .bt-grid { grid-template-columns:repeat(4,minmax(0,1fr)); } }
  `;
  document.head.appendChild(s);
}

export class BetGame {
  // ctx: { scene, renderer, cam, vfx, text, hud, run (só anfitrião), mode: 'solo'|'host'|'local'|'client', send(arr) (Jogador 2) }
  constructor(ctx) {
    Object.assign(this, ctx);
    addCss();
    this.root = document.createElement('div');
    this.root.id = 'bet';
    document.body.appendChild(this.root);
    this.coop = this.mode !== 'solo';
    this.me = this.mode === 'client' ? 1 : this.mode === 'local' ? -1 : 0; // -1 = os dois no mesmo computador
    this.colors = this.coop ? TEAM_COLORS.coop : TEAM_COLORS.solo;
    this.names = this.coop ? ['Jogador 1', 'Jogador 2'] : ['Você', 'O Homem de Terno'];
    this.views = new Map(); this.shotViews = new Map(); this.bars = new Map();
    this.local = { rps: -1, sel: -1, placed: new Map(), sent: false, actSeq: 0 }; // escolhas deste computador (antes de mandar)
    this.uiKey = '';
    this.done = false;
    this.arena = null;
    this.flip = this.mode === 'client'; // Jogador 2 pela rede: a metade dele fica embaixo na tela
    if (this.mode !== 'client') {
      this.S = { ph: 'intro', t: 0, rps: [-1, -1], rr: 0, f: -1, pool: rollBetPool(BET.pieces), own: new Array(BET.pieces).fill(-1), pn: 0,
        pl: [[], []], ok: [false, false], w: -1, sh: [1, 1] };
      this.order = betPickOrder(BET.pieces);
    } else this.S = null;
    this.onPointer = (e) => this.pointer(e);
    this.onMove = (e) => this.hover(e);
    addEventListener('pointerdown', this.onPointer);
    addEventListener('pointermove', this.onMove);
    this.ray = new THREE.Raycaster(); this.mouse = new THREE.Vector2(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  }

  // ---------- Quem escolhe agora (lado 0/1) ----------
  picker() { const S = this.S; if (!S || S.f < 0 || S.pn >= BET.pieces) return -1; const o = this.order ? this.order[S.pn] : betPickOrder(BET.pieces)[S.pn]; return o === 0 ? S.f : 1 - S.f; }
  picksLeftInTurn() {
    const S = this.S, ord = this.order || betPickOrder(BET.pieces), who = ord[S.pn];
    let n = 0; for (let i = S.pn; i < ord.length && ord[i] === who; i++) n++;
    return n;
  }
  isAi(side) { return !this.coop && side === 1; }
  mine(side) { return this.me === -1 || this.me === side; }
  get takeover() { const p = this.S && this.S.ph; return !!p && p !== 'intro' && p !== 'done'; }
  get arenaView() { const p = this.S && this.S.ph; return p === 'place' || p === 'go' || p === 'fight' || p === 'end'; }

  // ---------- Anfitrião: o andamento ----------
  update(dt) {
    if (this.mode === 'client') { this.view(dt); return; }
    const S = this.S;
    S.t += dt;
    if (this.suit) this.suit.anim.update(dt);
    switch (S.ph) {
      case 'intro':
        // Começa quando alguém chega perto do Homem de Terno (run.js passa ready()).
        if (S.t > 1 && (!this.ready || this.ready())) { this.go('rps'); if (this.suit) this.suit.anim.play('Waving', { once: true, restart: true, onFinish: () => this.suit && this.suit.anim.play('Idle_B') }); }
        break;
      case 'rps':
        // Sozinho: o Homem de Terno joga depois de você, sorteando entre as 2 opções que não empatam (50% de chance para cada lado, sem empate).
        if (this.isAi(1) && S.rps[1] < 0 && S.rps[0] >= 0 && S.t > 0.6) {
          const coin = crypto.getRandomValues(new Uint8Array(1))[0] & 1;
          S.rps[1] = (S.rps[0] + 1 + coin) % 3;
        }
        if (this.me === -1 && this.local.rps >= 0 && S.rps[0] < 0) { S.rps[0] = this.local.rps; this.local.rps = -1; }
        if (S.rps[0] >= 0 && S.rps[1] >= 0) { this.go('rpsShow'); audio.play('drumroll', null, null); }
        break;
      case 'rpsShow': {
        const [a, b] = S.rps;
        if (S.t > 2.0) {
          if (a === b) { S.rps = [-1, -1]; S.rr++; this.go('rps'); }
          else { S.f = (a - b + 3) % 3 === 1 ? 0 : 1; this.go('draft'); }
        }
        break;
      }
      case 'draft': {
        if (S.pn >= BET.pieces) { if (S.t > 0.8) this.startPlace(); break; }
        const who = this.picker();
        if (this.isAi(who) && S.t > 0.9) { this.pick(who, this.aiPick()); S.t = 0.25; }
        break;
      }
      case 'place':
        if (this.isAi(1) && !S.ok[1]) { S.pl[1] = this.autoPlace(1); S.ok[1] = true; }
        if (S.ok[0] && S.ok[1] && S.t > 0.3) this.startFight();
        break;
      case 'go':
        if (S.t > 1.6) { this.go('fight'); this.hud.banner('Lutem!', 'big'); }
        break;
      case 'fight': {
        this.acc = (this.acc || 0) + Math.min(dt, 0.1);
        while (this.acc >= STEP) { this.acc -= STEP; this.sim.step(STEP); }
        this.effects();
        S.sh = [r2(this.sim.hpShare(0)), r2(this.sim.hpShare(1))];
        if (this.sim.over) { S.w = this.sim.winner; this.go('end'); this.ended(); }
        break;
      }
      case 'end':
        this.acc = (this.acc || 0) + Math.min(dt, 0.1);
        while (this.acc >= STEP) { this.acc -= STEP; for (const u of this.sim.units) this.sim.tick(u, STEP); this.sim.moveShots(STEP); }
        this.sim.events.length = 0;
        if (S.t > 4.2) this.finish();
        break;
      default:
    }
    this.view(dt);
  }

  go(ph) { this.S.ph = ph; this.S.t = 0; }

  // Escolha de uma peça (lado side, retrato i).
  pick(side, i) {
    const S = this.S;
    if (S.ph !== 'draft' || this.picker() !== side || i < 0 || i >= BET.pieces || S.own[i] >= 0) return;
    S.own[i] = side; S.pn++;
    audio.play('select', null, null);
    if (S.pn >= BET.pieces) S.t = 0;
  }

  // O Homem de Terno escolhe a peça mais forte (com um pouco de sorte no meio).
  aiPick() {
    const S = this.S;
    let best = -1, bv = -1;
    S.pool.forEach((d, i) => { if (S.own[i] >= 0) return; const v = BET_ROSTER[d].power * (0.85 + Math.random() * 0.3); if (v > bv) { bv = v; best = i; } });
    return best;
  }

  // Posições automáticas: corpo a corpo na frente, atiradores atrás, os chefes no meio da frente.
  autoPlace(side) {
    const S = this.S, mine = S.pool.map((d, i) => [d, i]).filter(([, i]) => S.own[i] === side);
    const front = mine.filter(([d]) => BET_ROSTER[d].style === 'melee').sort((a, b) => BET_ROSTER[b[0]].power - BET_ROSTER[a[0]].power);
    const back = mine.filter(([d]) => BET_ROSTER[d].style !== 'melee');
    const sgn = side === 0 ? 1 : -1, out = [];
    const row = (list, z) => {
      const n = list.length, span = Math.min(ARENA.halfW * 2 - 6, n * 3.4);
      // os mais fortes no meio
      const order = []; list.forEach((it, k) => { if (k % 2 === 0) order.push(it); else order.unshift(it); });
      order.forEach(([, i], k) => out.push({ i, x: r2(n > 1 ? -span / 2 + (span * k) / (n - 1) : 0), z: r2(sgn * z) }));
    };
    row(front, 3.6); row(back, 9);
    return out;
  }

  startPlace() {
    const S = this.S;
    this.go('place');
    S.pl = [[], []]; S.ok = [false, false];
    if (this.me === -1) this.localSide = 0;
  }

  startFight() {
    const S = this.S;
    this.sim = new BetSim();
    for (const side of [0, 1]) for (const p of S.pl[side]) this.sim.add(S.pool[p.i], side, p.x, p.z);
    this.go('go');
    this.hud.banner(`${this.names[0]} × ${this.names[1]}`, 'big');
    audio.play('ringBell', null, null);
  }

  // Efeitos da batalha (faíscas, números, sons): no anfitrião; a rede leva para o Jogador 2.
  effects() {
    const W = (x, z, y = 1.2) => new THREE.Vector3(ARENA.x + x, y, ARENA.z + z);
    for (const e of this.sim.events) {
      switch (e.k) {
        case 'hit': case 'crit':
          this.vfx.sparks(W(e.x, e.z), e.kind === 'fire' ? 0xff7a2a : e.kind === 'ice' ? 0x9fe8ff : e.kind === 'spark' ? 0x7fd8ff : e.kind === 'orb' ? 0xc080ff : 0xffe0a0, e.k === 'crit' ? 10 : 5);
          this.text.add(String(e.dmg), W(e.x, e.z), e.k === 'crit' ? 'dmg big' : 'dmg', 2.6);
          if (Math.random() < 0.6) audio.play(e.heavy ? 'hitHeavy' : 'hit', ARENA.x + e.x, ARENA.z + e.z);
          break;
        case 'block': this.vfx.sparks(W(e.x, e.z), 0xfff0c0, 7); this.text.add(String(e.dmg), W(e.x, e.z), 'dmg', 2.6); if (Math.random() < 0.6) audio.play('block', ARENA.x + e.x, ARENA.z + e.z); break;
        case 'die': this.vfx.puff(W(e.x, e.z, 0.4)); audio.play(e.skel ? 'bones' : 'heroDeath', ARENA.x + e.x, ARENA.z + e.z); if (e.boss) this.cam.shake && this.cam.shake(0.4); break;
        case 'shoot': if (Math.random() < 0.5) audio.play(e.kind === 'arrow' || e.kind === 'bolt' ? 'arrow' : e.kind === 'kunai' ? 'swing' : e.kind === 'spark' ? 'zap' : 'orb', ARENA.x + e.x, ARENA.z + e.z); break;
        case 'spin': this.vfx.ring(W(e.x, e.z, 0.2), 0xffb060, e.r); audio.play('spin', ARENA.x + e.x, ARENA.z + e.z); break;
        case 'summon': this.vfx.smoke(W(e.x, e.z, 0.3), 0x9a40ff, 8); audio.play('rise', ARENA.x + e.x, ARENA.z + e.z); break;
        case 'vanish': this.vfx.smoke(W(e.x, e.z, 0.6), 0x40304a, 8); break;
        case 'wave': audio.play('swingHeavy', ARENA.x + e.x, ARENA.z + e.z); break;
        case 'splash': this.vfx.burst(W(e.x, e.z, 0.5), 0xff7a2a); break;
        case 'chain': this.vfx.lightning(W(e.ax, e.az, 1.3), W(e.bx, e.bz, 1.3)); break;
        case 'burn': this.vfx.sparks(W(e.x, e.z), 0xff7a2a, 2); break;
        case 'bleed': this.vfx.sparks(W(e.x, e.z), 0xc01020, 2); break;
        default:
      }
    }
    this.sim.events.length = 0;
  }

  ended() {
    const S = this.S, won = S.w;
    const big = this.coop ? `${this.names[won]} venceu!` : won === 0 ? 'Vitória!' : 'Derrota…';
    this.bigText = [big, this.coop ? 'Vencedor: épica · Perdedor: comum' : won === 0 ? `+${BET.stake.toLocaleString('pt-BR')} moedas` : `-${BET.stake.toLocaleString('pt-BR')} moedas`];
    audio.play(won === 0 || this.coop ? 'win' : 'deathBell', null, null);
  }

  // Volta para a sala de apostas e paga a aposta.
  finish() {
    const S = this.S;
    if (S.ph === 'done') return;
    this.go('done');
    this.clearArena();
    this.restoreLights();
    if (this.onFinish) this.onFinish(S.w);
  }

  // ---------- Jogador 2 pela rede / co-op local: escolhas ----------
  act(side, type, arg) {
    const S = this.S;
    if (!S) return;
    if (type === 'rps' && S.ph === 'rps' && S.rps[side] < 0 && arg >= 0 && arg < 3) { S.rps[side] = arg; audio.play('select', null, null); }
    if (type === 'pick') this.pick(side, arg);
    if (type === 'place' && S.ph === 'place' && !S.ok[side] && Array.isArray(arg)) {
      const mine = new Set(S.pool.map((d, i) => i).filter((i) => S.own[i] === side));
      const sgn = side === 0 ? 1 : -1;
      const list = arg.filter((p) => Array.isArray(p) && mine.has(p[0])).map(([i, x, z]) => ({ i, x: r2(Math.max(-ARENA.halfW + 1, Math.min(ARENA.halfW - 1, +x || 0))), z: r2(sgn * Math.max(1, Math.min(ARENA.halfD - 1, sgn * (+z || 0)))) }));
      if (list.length === mine.size) { S.pl[side] = list; S.ok[side] = true; audio.play('select', null, null); }
    }
  }
  // Recado do Jogador 2: [seq, tipo, arg]
  remote(arr) { if (Array.isArray(arr)) this.act(1, arr[1], arr[2]); }

  // Ação deste computador (interface): sozinho/anfitrião aplica na hora; Jogador 2 manda pela rede.
  doAct(side, type, arg) {
    if (this.mode === 'client') { this.local.actSeq++; this.send && this.send([this.local.actSeq, type, arg]); return; }
    this.act(side, type, arg);
  }

  // ---------- Estado para o Jogador 2 ----------
  net() {
    const S = this.S, fight = S.ph === 'fight' || S.ph === 'end' || S.ph === 'go';
    return {
      ph: S.ph, t: r2(S.t), rr: S.rr, f: S.f, pn: S.pn, pool: S.pool, own: S.own, ok: S.ok, w: S.w, sh: S.sh,
      rps: S.ph === 'rps' ? S.rps.map((v) => (v >= 0 ? 9 : -1)) : S.rps,
      pl: fight ? S.pl.map((l) => l.map((p) => [p.i, p.x, p.z])) : [S.ok[0] ? 1 : 0, S.ok[1] ? 1 : 0],
      u: this.sim && fight ? this.snapshot() : 0,
      s: this.sim && fight ? this.sim.shots.map((s) => [s.id, SHOT_KINDS.indexOf(s.shot.kind), s.shot.color, r2(s.x), r2(s.z), r2(s.ang), s.shot.size]) : 0,
      bg: this.bigText || 0,
    };
  }
  applyNet(s) {
    const prev = this.S;
    this.S = { ...s, pl: s.pl };
    if (s.ph === 'place' && (!prev || prev.ph !== 'place')) { this.local.placed.clear(); this.local.sent = false; this.local.sel = -1; }
    if (s.ph === 'rps' && prev && (prev.ph !== 'rps' || prev.rr !== s.rr)) this.local.rps = -1;
    if (s.bg) this.bigText = s.bg;
  }

  snapshot() {
    return this.sim.units.map((u) => [u.id, u.def.idx, u.team, r2(u.x), r2(u.z), r2(u.face), Math.ceil((Math.max(0, u.hp) / u.max) * 100),
      CODES.indexOf(u.anim === 'spin' ? 'spin' : u.anim), (u.animId || 0) % 1000]);
  }

  // ---------- Desenho (anfitrião e Jogador 2) ----------
  view(dt) {
    const S = this.S;
    if (!S) return;
    this.padInput(dt);
    if (this.suit) this.suit.anim.update(dt);
    if (this.arenaView) {
      if (!this.arena) this.makeArena();
      this.placeCamera();
      if (S.ph === 'place') this.syncPlacement();
      else this.syncUnits(this.mode === 'client' ? S.u || [] : this.snapshot(), dt);
      this.syncShots(this.mode === 'client' ? S.s || [] : this.sim ? this.sim.shots.map((s) => [s.id, SHOT_KINDS.indexOf(s.shot.kind), s.shot.color, s.x, s.z, s.ang, s.shot.size]) : [], dt);
      for (const v of this.views.values()) v.anim.update(dt);
      this.updateBars();
    } else if (this.arena) { this.clearArena(); this.restoreLights(); }
    this.ui();
  }

  makeArena() {
    this.arena = buildArena();
    this.scene.add(this.arena);
    const halves = this.arena.userData.halves;
    halves[0].material.color.setHex(this.colors[0]); halves[1].material.color.setHex(this.colors[1]);
    // Luz: a sala é escura; reforça a luz do céu e da lua enquanto a arena aparece.
    this.lights = [];
    for (const o of this.scene.children) if (o.isHemisphereLight || o.isDirectionalLight) { this.lights.push([o, o.intensity]); o.intensity = o.isHemisphereLight ? 1.7 : 1.6; }
  }
  restoreLights() { for (const [o, k] of this.lights || []) o.intensity = k; this.lights = []; }

  clearArena() {
    for (const v of this.views.values()) this.scene.remove(v.group);
    this.views.clear();
    for (const m of this.shotViews.values()) this.scene.remove(m);
    this.shotViews.clear();
    for (const b of this.bars.values()) b.remove();
    this.bars.clear();
    if (this.arena) { this.scene.remove(this.arena); this.arena = null; }
  }

  // Câmera de cima mostrando a arena inteira (Jogador 2 pela rede: do outro lado).
  placeCamera() {
    const cam = this.cam.camera;
    const key = `${cam.aspect.toFixed(3)}|${this.flip}`;
    if (key !== this.camKey) {
      this.camKey = key;
      const probe = cam.clone(), s = this.flip ? -1 : 1;
      const look = new THREE.Vector3(ARENA.x, 0, ARENA.z + s * 1.2);
      const pts = [];
      for (const x of [-ARENA.halfW, ARENA.halfW]) for (const z of [-ARENA.halfD, ARENA.halfD]) pts.push(new THREE.Vector3(ARENA.x + x, 0, ARENA.z + z));
      const fits = (k) => {
        probe.position.set(look.x, 27 * k, look.z + s * 20.5 * k * 0.8); probe.lookAt(look); probe.updateMatrixWorld(true);
        return pts.every((p) => { const v = p.clone().project(probe); return Math.abs(v.x) <= 0.96 && v.y <= 0.78 && v.y >= -0.86; });
      };
      let lo = 0.5, hi = 6;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
      this.camPos = new THREE.Vector3(look.x, 27 * hi, look.z + s * 20.5 * hi * 0.8);
      this.camLook = look;
    }
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    if (this.cam.target) this.cam.target.copy(this.camLook);
  }

  // Bonecos das peças posicionadas (fase de posicionar).
  syncPlacement() {
    const S = this.S, want = new Map();
    const sides = this.mode === 'client' ? [1] : this.me === -1 ? [0, 1] : [0, ...(this.isAi(1) ? [1] : [])];
    for (const side of sides) {
      const list = this.mode === 'client' || (this.me === -1 && side === this.localSide && !S.ok[side]) || (this.me === 0 && side === 0 && !S.ok[0])
        ? [...this.local.placed.entries()].filter(([i]) => S.own[i] === side).map(([i, p]) => ({ i, x: p.x, z: p.z }))
        : S.pl[side] || [];
      for (const p of list) want.set(`p${side}:${p.i}`, { side, def: S.pool[p.i], x: p.x, z: p.z });
    }
    for (const [k, v] of this.views) if (!want.has(k)) { this.scene.remove(v.group); this.views.delete(k); }
    for (const [k, w] of want) {
      let v = this.views.get(k);
      if (!v) { v = makeUnitView(BET_ROSTER[w.def], this.colors[w.side]); this.scene.add(v.group); this.views.set(k, v); v.team = w.side; v.def = BET_ROSTER[w.def]; }
      v.group.position.set(ARENA.x + w.x, 0, ARENA.z + w.z);
      v.group.rotation.y = w.side === 0 ? Math.PI : 0;
      v.hp = 100;
    }
    const halves = this.arena.userData.halves;
    const active = this.activeSide();
    halves[0].material.opacity = active === 0 ? 0.12 : 0.03;
    halves[1].material.opacity = active === 1 ? 0.12 : 0.03;
  }

  // Lado que este computador está posicionando agora (-1 = nenhum).
  activeSide() {
    const S = this.S;
    if (!S || S.ph !== 'place') return -1;
    if (this.mode === 'client') return this.local.sent || (S.ok && S.ok[1]) ? -1 : 1;
    if (this.me === -1) return S.ok[0] ? (S.ok[1] ? -1 : 1) : 0;
    return S.ok[0] ? -1 : 0;
  }

  syncUnits(list, dt) {
    const S = this.S, seen = new Set();
    if (S.ph !== 'place') for (const [k, v] of this.views) if (k[0] === 'p') { this.scene.remove(v.group); this.views.delete(k); }
    const k = this.mode === 'client' ? 1 - Math.exp(-14 * dt) : 1;
    for (const e of list) {
      const [id, di, team, x, z, face, hp, code, aid] = e;
      const key = `u${id}`;
      seen.add(key);
      let v = this.views.get(key);
      const def = BET_ROSTER[di];
      if (!v) {
        v = makeUnitView(def, this.colors[team]); this.scene.add(v.group); this.views.set(key, v);
        v.team = team; v.def = def; v.group.position.set(ARENA.x + x, 0, ARENA.z + z); v.group.rotation.y = face; v.code = -1; v.aid = -1; v.dead = 0;
      }
      const gp = v.group.position;
      gp.x += (ARENA.x + x - gp.x) * k; gp.z += (ARENA.z + z - gp.z) * k;
      v.group.rotation.y += Math.atan2(Math.sin(face - v.group.rotation.y), Math.cos(face - v.group.rotation.y)) * k;
      if (hp < v.hp && v.hp !== undefined) v.flash = 1;
      v.hp = hp;
      if (code !== v.code || aid !== v.aid) { v.code = code; v.aid = aid; this.playCode(v, code); }
      if (v.flash > 0) { v.flash = Math.max(0, v.flash - dt * 6); for (const m of v.mats) if (m.emissive) { m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = v.flash * 0.45; } }
      if (CODES[code] === 'death') { v.dead += dt; v.ring.visible = false; if (v.dead > 3) gp.y = -Math.min(1.5, (v.dead - 3) * 0.8); }
      else { v.dead = 0; gp.y = 0; v.ring.visible = true; }
      if (CODES[code] === 'walk') v.anim.current && (v.anim.current.timeScale = Math.max(0.7, def.speed / 3.4));
    }
    for (const [key, v] of this.views) if (key[0] === 'u' && !seen.has(key)) { this.scene.remove(v.group); this.views.delete(key); }
  }

  playCode(v, code) {
    const def = v.def, A = unitAnims(def), name = CODES[code];
    const play = (clip, opts) => { try { v.anim.play(clip, opts); } catch (e) { try { v.anim.play(A.idle, {}); } catch (e2) { /* */ } } };
    if (name === 'idle') play(def.idle || A.idle, {});
    else if (name === 'walk') play(A.walk, {});
    else if (name === 'attack') {
      let dur = 1; try { dur = getClip(def.clip).duration; } catch (e) { /* */ }
      play(def.clip, { once: true, restart: true, fade: 0.08, speed: dur / atkLenOf(def) });
    } else if (name === 'hit') play(A.hit, { once: true, restart: true, fade: 0.05, speed: 1.4 });
    else if (name === 'death') play(A.death, { once: true, fade: 0.1 });
    else if (name === 'cast') play('Ranged_Magic_Spellcasting', { once: true, restart: true });
    else if (name === 'spin') play('Melee_2H_Attack_Spin', { once: true, restart: true, speed: 1.2 });
    else if (name === 'rise') play('Skeletons_Awaken_Floor', { once: true, restart: true, speed: 1.4 });
  }

  syncShots(list, dt) {
    const seen = new Set();
    const k = this.mode === 'client' ? 1 - Math.exp(-20 * dt) : 1;
    for (const [id, ki, color, x, z, ang, size] of list) {
      seen.add(id);
      let m = this.shotViews.get(id);
      if (!m) { m = makeShotMesh(SHOT_KINDS[ki], color, size); m.position.set(ARENA.x + x, 1.2, ARENA.z + z); this.scene.add(m); this.shotViews.set(id, m); }
      m.position.x += (ARENA.x + x - m.position.x) * k; m.position.z += (ARENA.z + z - m.position.z) * k;
      m.rotation.y = ang;
    }
    for (const [id, m] of this.shotViews) if (!seen.has(id)) { this.scene.remove(m); this.shotViews.delete(id); }
  }

  // Barrinhas de vida em cima das peças (só na luta).
  updateBars() {
    const S = this.S, show = S.ph === 'fight' || S.ph === 'go' || S.ph === 'end';
    const cam = this.cam.camera, v3 = new THREE.Vector3();
    const keep = new Set();
    if (show) {
      for (const [key, v] of this.views) {
        if (key[0] !== 'u' || CODES[v.code] === 'death') continue;
        keep.add(key);
        let b = this.bars.get(key);
        if (!b) { b = document.createElement('div'); b.className = 'hpb'; b.innerHTML = '<i></i>'; b.style.setProperty('--tc', `#${this.colors[v.team].toString(16).padStart(6, '0')}`); this.root.appendChild(b); this.bars.set(key, b); }
        v3.set(v.group.position.x, 2.5 * v.scale, v.group.position.z).project(cam);
        b.style.transform = `translate(${((v3.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((-v3.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`;
        b.firstChild.style.width = `${v.hp}%`;
        b.style.left = '0'; b.style.top = '0';
      }
    }
    for (const [key, b] of this.bars) if (!keep.has(key)) { b.remove(); this.bars.delete(key); }
  }

  // ---------- Mouse: posicionar as peças ----------
  floorAt(e) {
    const cam = this.cam.camera;
    this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.mouse, cam);
    const p = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, p)) return null;
    return { x: p.x - ARENA.x, z: p.z - ARENA.z };
  }
  inHalf(side, f) {
    return f && Math.abs(f.x) <= ARENA.halfW - 1 && (side === 0 ? f.z >= 1 && f.z <= ARENA.halfD - 1 : f.z <= -1 && f.z >= -ARENA.halfD + 1);
  }
  hover(e) {
    const side = this.activeSide();
    if (!this.arena) return;
    const g = this.arena.userData.ghost;
    if (side < 0 || this.local.sel < 0) { g.visible = false; return; }
    const f = this.floorAt(e);
    g.visible = !!f && this.inHalf(side, f);
    if (g.visible) g.position.set(f.x, 0.1, f.z);
  }
  pointer(e) {
    const side = this.activeSide();
    if (side < 0 || e.button !== 0) return;
    if (e.target && e.target.closest && e.target.closest('#bet .bt-tray, #bet .bt-btn, #pause, #menubtn')) return;
    this.placeAt(side, this.floorAt(e));
  }
  placeAt(side, f) {
    if (!f || !this.inHalf(side, f)) return;
    const S = this.S;
    if (this.local.sel >= 0) {
      // não deixa uma em cima da outra
      for (const [i, p] of this.local.placed) if (i !== this.local.sel && Math.hypot(p.x - f.x, p.z - f.z) < 1.3) return;
      this.local.placed.set(this.local.sel, { x: r2(f.x), z: r2(f.z) });
      audio.play('select', null, null);
      // próxima peça sem lugar
      const next = S.pool.map((d, i) => i).find((i) => S.own[i] === side && !this.local.placed.has(i));
      this.local.sel = next ?? -1;
      this.uiKey = '';
      return;
    }
    // clicou numa peça já colocada: pega de volta
    let best = -1, bd = 1.4;
    for (const [i, p] of this.local.placed) { const d = Math.hypot(p.x - f.x, p.z - f.z); if (d < bd) { bd = d; best = i; } }
    if (best >= 0) { this.local.sel = best; this.uiKey = ''; }
  }

  autoLocal(side) {
    const tmp = this.autoPlace(side);
    this.local.placed.clear();
    for (const p of tmp) this.local.placed.set(p.i, { x: p.x, z: p.z });
    this.local.sel = -1; this.uiKey = '';
  }

  confirmPlace(side) {
    const S = this.S;
    const mine = S.pool.map((d, i) => i).filter((i) => S.own[i] === side);
    if (mine.some((i) => !this.local.placed.has(i))) return;
    const arr = mine.map((i) => [i, this.local.placed.get(i).x, this.local.placed.get(i).z]);
    this.doAct(side, 'place', arr);
    if (this.mode === 'client') this.local.sent = true;
    if (this.me === -1 && side === 0) { this.local.placed.clear(); this.local.sel = -1; this.localSide = 1; }
    this.uiKey = '';
  }

  // ---------- Interface (HTML) ----------
  ui() {
    const S = this.S;
    if (!S) return;
    const ph = S.ph;
    if (ph === 'intro' || ph === 'done') { if (this.uiKey !== ph) { this.uiKey = ph; this.root.innerHTML = ''; } return; }
    if (ph === 'rps' || ph === 'rpsShow') return this.uiRps();
    if (ph === 'draft') return this.uiDraft();
    if (ph === 'place') return this.uiPlace();
    return this.uiFight();
  }

  sideName(side) { return this.mode === 'client' && side === 1 ? 'Você (Jogador 2)' : this.mode === 'host' && side === 0 ? 'Você (Jogador 1)' : this.names[side]; }

  uiRps() {
    const S = this.S, show = S.ph === 'rpsShow';
    // quem está escolhendo neste computador
    let side = this.me;
    if (this.me === -1) side = S.rps[0] < 0 && this.local.rps < 0 ? 0 : 1;
    const chosen = this.mode === 'client' ? this.local.rps : S.rps[side];
    const key = `rps|${S.ph}|${S.rr}|${side}|${chosen}|${S.rps.join(',')}|${this.isPad()}`;
    if (key === this.uiKey) return;
    this.uiKey = key;
    const who = this.coop ? (this.me === -1 ? `Jogador ${side + 1}, escolha` : 'Escolha') : 'O Homem de Terno';
    let vs = '', msg = '';
    if (show) {
      const [a, b] = S.rps;
      vs = `<div><i>${RPS[a].i}</i>${this.names[0]}</div><b>×</b><div><i>${RPS[b].i}</i>${this.names[1]}</div>`;
      msg = a === b ? 'Empate! De novo…' : `${this.names[(a - b + 3) % 3 === 1 ? 0 : 1]} ${this.coop ? 'escolhe' : (a - b + 3) % 3 === 1 ? 'escolhe' : 'escolhe'} primeiro!`;
      if (!this.coop) msg = (a - b + 3) % 3 === 1 ? 'Você escolhe primeiro!' : a === b ? 'Empate! De novo…' : 'O Homem de Terno escolhe primeiro.';
    } else if (chosen >= 0) msg = this.coop ? 'Esperando o outro jogador…' : '';
    const dis = show || chosen >= 0;
    this.root.innerHTML = `<div class="bt-full"><div class="bt-panel">
      <div class="bt-who">${who}</div>
      <h2>${this.coop ? 'Pedra, papel ou tesoura' : '“Aposto 1.000 moedas. Pedra, papel ou tesoura?”'}</h2>
      <p>Quem ganhar escolhe a primeira peça.${S.rr ? ` <b>(rodada ${S.rr + 1})</b>` : ''}</p>
      <div class="bt-rps">${RPS.map((r, i) => `<button data-r="${i}" ${dis ? 'disabled' : ''} class="${chosen === i ? 'sel' : ''}"><i>${r.i}</i>${r.n}</button>`).join('')}</div>
      <div class="bt-vs">${vs}</div><div class="bt-msg">${msg}</div>${dis ? '' : this.keys('◀ ▶ escolher · Ⓐ confirmar')}</div></div>`;
    this.root.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => this.chooseRps(+b.dataset.r)));
    this.markFocus();
  }
  rpsSide() { const S = this.S; return this.me === -1 ? (S.rps[0] < 0 && this.local.rps < 0 ? 0 : 1) : this.me; }
  canRps() { const S = this.S; if (S.ph !== 'rps') return false; const side = this.rpsSide(); return (this.mode === 'client' ? this.local.rps : S.rps[side]) < 0; }
  chooseRps(r) {
    if (!this.canRps()) return;
    const side = this.rpsSide();
    if (this.mode === 'client') { this.local.rps = r; this.doAct(1, 'rps', r); this.uiKey = ''; return; }
    if (this.me === -1 && side === 0) { this.local.rps = r; this.uiKey = ''; return; }
    this.act(side, 'rps', r); this.uiKey = '';
  }

  uiDraft() {
    const S = this.S;
    const who = S.pn < BET.pieces ? (this.order ? this.picker() : (betPickOrder(BET.pieces)[S.pn] === 0 ? S.f : 1 - S.f)) : -1;
    const left = S.pn < BET.pieces ? this.picksLeftInTurn() : 0;
    const key = `draft|${S.pn}|${who}|${S.own.join(',')}|${this.isPad()}`;
    if (key === this.uiKey) return;
    if (!this.uiKey.startsWith('draft')) allPortraits(this.renderer, S.pool);
    this.uiKey = key;
    const myTurn = who >= 0 && this.mine(who) && !this.isAi(who);
    const turn = who < 0 ? 'Todas as peças escolhidas!' : myTurn
      ? `${this.me === -1 ? `Jogador ${who + 1}: ` : 'Sua vez: '}escolha ${left === 1 ? '1 peça' : `${left} peças`}`
      : `${this.names[who]} está escolhendo${left > 1 ? ` (${left})` : ''}…`;
    const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
    const card = (d, i) => {
      const def = BET_ROSTER[d], o = S.own[i];
      const cls = `bt-card${def.boss ? ' boss' : ''}${o >= 0 ? ' taken' : myTurn ? ' can' : ''}`;
      return `<button class="${cls}" data-i="${i}" style="--tc:${o >= 0 ? hex(this.colors[o]) : '#000'}"><img src="${portraitUrl(d)}" alt=""><span class="stars">${'★'.repeat(def.stars)}</span><span class="tg">${def.kind}</span>
        <div class="nm">${def.name}</div><div class="st">♥ ${def.hp} · ⚔ ${def.dmg}${def.style === 'shot' && def.volley ? `×${def.volley}` : ''}</div></button>`;
    };
    const team = (side) => `<div class="bt-team" style="--tc:${hex(this.colors[side])}"><h3>${this.sideName(side)} (${S.own.filter((o) => o === side).length})</h3><div class="mini">${S.pool.map((d, i) => (S.own[i] === side ? `<img src="${portraitUrl(d)}" title="${BET_ROSTER[d].name}">` : '')).join('')}</div></div>`;
    const firstName = S.f === 0 ? this.names[0] : this.names[1];
    this.root.innerHTML = `<div class="bt-full"><div class="bt-draft">
      <div class="bt-head"><div class="bt-who">${firstName} começou · 1, depois 2 de cada vez · a última fica para quem começou</div><h2>Escolha das peças</h2><div class="bt-turn">${turn}</div>${myTurn ? this.keys('Direcional: escolher · Ⓐ pegar a peça') : ''}</div>
      ${team(0)}<div class="bt-grid">${S.pool.map(card).join('')}</div>${team(1)}</div></div>`;
    this.root.querySelectorAll('.bt-card.can').forEach((b) => b.addEventListener('click', () => this.doAct(who, 'pick', +b.dataset.i)));
    if (S.own[this.foc | 0] >= 0) { const n = S.own.findIndex((o) => o < 0); if (n >= 0) this.foc = n; }
    this.markFocus();
  }
  draftWho() { const S = this.S; return S.pn < BET.pieces ? (this.order ? this.picker() : (betPickOrder(BET.pieces)[S.pn] === 0 ? S.f : 1 - S.f)) : -1; }

  uiPlace() {
    const S = this.S, side = this.activeSide();
    const placed = [...this.local.placed.keys()];
    const key = `place|${side}|${this.local.sel}|${placed.join(',')}|${S.ok}|${this.local.sent}|${this.isPad()}`;
    if (key === this.uiKey) return;
    this.uiKey = key;
    if (side < 0) {
      this.root.innerHTML = `<div class="bt-top"><h2>Peças posicionadas</h2><p>${this.coop ? 'Esperando o outro jogador…' : ''}</p></div>`;
      return;
    }
    const mine = S.pool.map((d, i) => [d, i]).filter(([, i]) => S.own[i] === side);
    if (this.local.sel < 0 && placed.length < mine.length) { const n = mine.find(([, i]) => !this.local.placed.has(i)); if (n) this.local.sel = n[1]; }
    const all = mine.every(([, i]) => this.local.placed.has(i));
    const title = this.me === -1 ? `Jogador ${side + 1}: posicione suas peças` : 'Posicione suas peças';
    this.root.innerHTML = `<div class="bt-top"><h2>${title}</h2><p>Escolha uma peça embaixo e clique na sua metade da sala (a ${side === 0 ? (this.flip ? 'de cima' : 'de baixo') : (this.flip ? 'de baixo' : 'de cima')}). Clique numa peça colocada para mudar de lugar.</p>${this.keys('Analógico: mover · Ⓐ colocar / pegar de volta · LB RB: trocar peça · Ⓧ automático · Ⓨ OK')}</div>
      <div class="bt-tray">${mine.map(([d, i]) => `<button class="pc${this.local.sel === i ? ' sel' : ''}${this.local.placed.has(i) && this.local.sel !== i ? ' done' : ''}" data-i="${i}" title="${BET_ROSTER[d].name}"><img src="${portraitUrl(d)}"></button>`).join('')}
      <button class="bt-btn" data-a="auto">Automático</button><button class="bt-btn ok" data-a="ok" ${all ? '' : 'disabled'}>OK</button></div>`;
    this.root.querySelectorAll('.bt-tray .pc').forEach((b) => b.addEventListener('click', () => { this.local.sel = +b.dataset.i; this.uiKey = ''; }));
    this.root.querySelector('[data-a="auto"]').addEventListener('click', () => this.autoLocal(side));
    this.root.querySelector('[data-a="ok"]').addEventListener('click', () => this.confirmPlace(side));
  }

  uiFight() {
    const S = this.S, alive = [0, 0];
    for (const [k, v] of this.views) if (k[0] === 'u' && CODES[v.code] !== 'death' && v.hp > 0) alive[v.team]++;
    const sh = S.sh || [1, 1];
    const big = S.ph === 'end' && this.bigText ? this.bigText : null;
    const key = `fight|${alive}|${sh}|${S.ph}|${big ? big[0] : ''}`;
    if (key === this.uiKey) { return; }
    const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
    if (!this.uiKey.startsWith('fight')) {
      this.root.innerHTML = `<div class="bt-bottom"><div class="bt-score">
        <span style="color:${hex(this.colors[0])}">${this.sideName(0)}</span><b class="n0"></b><div class="bar r" style="--tc:${hex(this.colors[0])}"><i class="b0"></i></div>
        <span>×</span><div class="bar" style="--tc:${hex(this.colors[1])}"><i class="b1"></i></div><b class="n1"></b><span style="color:${hex(this.colors[1])}">${this.sideName(1)}</span></div></div>
        <div class="bt-big" hidden></div>`;
      // as barrinhas de vida (hpb) entram de novo no próximo quadro
      for (const b of this.bars.values()) this.root.appendChild(b);
    }
    this.uiKey = key;
    const q = (s) => this.root.querySelector(s);
    q('.n0').textContent = alive[0]; q('.n1').textContent = alive[1];
    q('.b0').style.width = `${Math.round(sh[0] * 100)}%`; q('.b1').style.width = `${Math.round(sh[1] * 100)}%`;
    const bg = q('.bt-big');
    if (big) {
      let line = big[0];
      if (this.mode === 'client' && this.coop) line = S.w === 1 ? 'Você venceu!' : 'Você perdeu…';
      if (this.mode === 'host' && this.coop) line = S.w === 0 ? 'Você venceu!' : 'Você perdeu…';
      bg.hidden = false; bg.innerHTML = `${line}<small>${big[1]}</small>`;
    } else bg.hidden = true;
  }

  // ---------- Controle (e setas + Enter no teclado) ----------
  isPad() { return input.device === 'pad'; }
  keys(t) { return this.isPad() ? `<div class="bt-keys">${t}</div>` : ''; }
  markFocus() {
    const ph = this.S && this.S.ph;
    this.root.classList.toggle('pad', this.isPad());
    const list = ph === 'rps' ? this.root.querySelectorAll('[data-r]') : ph === 'draft' ? this.root.querySelectorAll('.bt-card') : [];
    list.forEach((b, i) => b.classList.toggle('foc', i === (this.foc | 0)));
  }
  padInput(dt) {
    const S = this.S, ph = S.ph;
    if (ph !== this.focPh) { this.focPh = ph; this.foc = ph === 'rps' ? 0 : ph === 'draft' ? Math.max(0, S.own ? S.own.findIndex((o) => o < 0) : 0) : 0; this.cur = null; }
    const P = (...k) => k.some((c) => input.wasPressed(c));
    const L = P('PadLeft', 'ArrowLeft'), R = P('PadRight', 'ArrowRight'), U = P('PadUp', 'ArrowUp'), D = P('PadDown', 'ArrowDown');
    const A = P('PadA', 'Enter', 'NumpadEnter');
    if (ph === 'rps') {
      if (!this.canRps()) return;
      if (L || R) { this.foc = ((this.foc | 0) + (R ? 1 : 2)) % 3; audio.play('select', null, null); this.markFocus(); }
      if (A) this.chooseRps(this.foc | 0);
    } else if (ph === 'draft') {
      const cards = [...this.root.querySelectorAll('.bt-card')];
      if (!cards.length) return;
      let cols = 1; while (cols < cards.length && cards[cols].offsetTop === cards[0].offsetTop) cols++;
      let f = this.foc | 0;
      if (L) f -= 1; if (R) f += 1; if (U) f -= cols; if (D) f += cols;
      f = Math.max(0, Math.min(cards.length - 1, f));
      if (f !== (this.foc | 0)) { this.foc = f; this.markFocus(); }
      const who = this.draftWho();
      if (A && who >= 0 && this.mine(who) && !this.isAi(who) && S.own[f] < 0) this.doAct(who, 'pick', f);
    } else if (ph === 'place') {
      const side = this.activeSide();
      const g = this.arena && this.arena.userData.ghost;
      if (side < 0) { if (g && this.isPad()) g.visible = false; return; }
      const sgn = side === 0 ? 1 : -1;
      if (!this.cur || this.cur.side !== side) this.cur = { side, x: 0, z: sgn * 4 };
      const st = input.menuStick(), fl = this.flip ? -1 : 1;
      this.cur.x += st.x * fl * 13 * dt; this.cur.z += st.z * fl * 13 * dt;
      this.cur.x = Math.max(-ARENA.halfW + 1, Math.min(ARENA.halfW - 1, this.cur.x));
      this.cur.z = side === 0 ? Math.max(1, Math.min(ARENA.halfD - 1, this.cur.z)) : Math.min(-1, Math.max(-ARENA.halfD + 1, this.cur.z));
      if (g && this.isPad()) { g.visible = true; g.position.set(this.cur.x, 0.1, this.cur.z); }
      if (A) this.placeAt(side, { x: this.cur.x, z: this.cur.z });
      const mine = S.pool.map((d, i) => i).filter((i) => S.own[i] === side);
      if (P('PadLB', 'PadRB') && mine.length) {
        const k = mine.indexOf(this.local.sel), n = mine.length;
        this.local.sel = mine[((k < 0 ? 0 : k + (P('PadRB') ? 1 : -1)) + n) % n]; this.uiKey = '';
        audio.play('select', null, null);
      }
      if (P('PadX')) this.autoLocal(side);
      if (P('PadY')) this.confirmPlace(side);
    }
  }

  // ---------- Homem de Terno na sala ----------
  addSuit(x, z) {
    this.suit = makeSuitMan();
    this.suit.group.position.set(x, 0, z);
    this.scene.add(this.suit.group);
    return this.suit;
  }

  dispose() {
    removeEventListener('pointerdown', this.onPointer);
    removeEventListener('pointermove', this.onMove);
    this.clearArena();
    this.restoreLights();
    if (this.suit) { this.scene.remove(this.suit.group); this.suit = null; }
    this.root.remove();
  }
}
