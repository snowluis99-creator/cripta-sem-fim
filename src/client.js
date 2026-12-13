// Co-op, lado do Jogador 2: lê o que o anfitrião publica, desenha (replica.js) e manda os comandos de volta.
import * as THREE from 'three';
import { input } from './input.js';
import { save } from './save.js';
import { Predictor } from './predict.js';
import { BLESSING_BY_ID } from './blessings.js';

export const GAME_VERSION = 174; // aparece na linha de diagnóstico do Jogador 2

const tmp = new THREE.Vector3();

const SEND_EVERY = 1 / 30;
const LOST_AFTER = 5; // segundos sem o anfitrião = caiu a conexão

export class CoopClient {
  // g: { net, replica, ui, hud, cam, text, onLost, spectator }
  // spectator = só assiste: não manda comandos, não escolhe bênção e a câmera mostra a sala inteira.
  constructor(g) {
    Object.assign(this, g);
    this.spectator = !!g.spectator;
    this.arena = !!g.arena; // Arena 2x2 (arenaui.js): placar, nomes e a bênção de cada rodada
    this.fitKey = '';
    this.look = new THREE.Vector3();
    this.cnt = { atk: 0, dge: 0, pot: 0, use: 0, rt: 0, ult: 0 };
    this.pick = 0;
    this.sendT = 0;
    this.lastA = null; this.lastB = null;
    this.missing = 0;
    this.time = 0;
    const r = this.replica;
    r.spectator = this.spectator;
    r.arena = this.arena;
    this.sq = 0;
    if (this.spectator) { this.hud.setSpectator(true); return; }
    r.pred = new Predictor(r.world);
    r.pred.onHit = (p, step, range) => r.localHit(p, step, range); // acerto mostrado na hora
    // Medidor de ping (ida e volta até o anfitrião) e quadros por segundo, no canto da tela do Jogador 2.
    this.sentAt = new Map(); this.ping = 0; this.fpsN = 0; this.fpsT = 0; this.fps = 0;
    this.pingEl = document.createElement('div');
    this.pingEl.style.cssText = 'position:fixed;right:10px;bottom:8px;font:600 14px system-ui,sans-serif;color:#cfd6e6;background:rgba(0,0,0,.55);padding:3px 8px;border-radius:6px;'
      + 'background:rgba(0,0,0,.45);padding:3px 8px;border-radius:6px;pointer-events:none;z-index:50';
    document.body.appendChild(this.pingEl);
    r.onChoice = (id, options, title) => {
      this.ui.openChoice(options, r.me.blessings || {}, (b, i) => { this.pick = [id, i]; this.send(true); }, title);
    };
    r.onDoorAsk = (id, title, sub) => { this.ui.openConfirm(title, sub, (o, i) => { this.pick = [id, i]; this.send(true); }); };
    r.onChoiceGone = () => { if (this.ui.modal) this.ui.closeChoice(); };
    this.hud.onRetry = () => { this.cnt.rt++; };
    this.ui.onRetry = () => { this.cnt.rt++; };
  }

  // Comandos deste computador (contadores sempre somando: nada se perde se um pacote não chegar).
  readInput() {
    const blocked = this.ui.modal;
    let atk = false, dge = false, now = false;
    const blk = !blocked && input.blocking();
    if (!blocked) {
      if (input.attack()) { this.cnt.atk++; atk = true; }
      if (input.dodge()) { this.cnt.dge++; dge = true; }
      if (input.potion()) { this.cnt.pot++; now = true; }
      if (input.interact()) { this.cnt.use++; now = true; }
      if (input.ultimate() && !this.hud.deathVisible) { this.cnt.ult++; now = true; }
    }
    // Botão apertado (ou bloqueio mudou) = manda já, sem esperar o próximo envio.
    if (atk || dge || now || blk !== this.lastBlk) this.sendNow = true;
    this.lastBlk = blk;
    const pred = this.replica.pred;
    if (pred) {
      const m = blocked ? tmp.set(0, 0, 0) : input.moveDir(tmp);
      const aim = blocked ? null : input.aimAngle(this.cam.camera, this.replica.me.position);
      pred.input(m, aim, dge, atk, blk);
    }
    if ((this.hud.deathVisible || this.ui.winVisible) && input.retry()) this.cnt.rt++;
  }

  send(force = false) {
    if (this.spectator) { // só avisa de vez em quando que continua aqui
      if (this.sendT > 0) return;
      this.sendT = 3;
      this.net.send(this.net.a, { role: 'spec', nd: this.replica.mirror.needs() });
      return;
    }
    if (this.sendNow) { force = true; this.sendNow = false; }
    if (!force && this.sendT > 0) return;
    this.sendT = SEND_EVERY;
    this.sq++;
    if (this.replica.pred) this.replica.pred.sent(this.sq);
    if (this.sentAt) { this.sentAt.set(this.sq, this.time); if (this.sentAt.size > 400) this.sentAt.delete(this.sentAt.keys().next().value); }
    const m = this.ui.modal ? tmp.set(0, 0, 0) : input.moveDir(tmp);
    const me = this.replica.me;
    const aim = this.ui.modal ? null : input.aimAngle(this.cam.camera, me.position);
    const c = this.cnt;
    const pred = this.replica.pred;
    if (pred) this.sentRolls = pred.rolls;
    this.net.send(this.net.a, {
      role: 'guest',
      aid: this.aid || 0, // Arena 2x2: quem é quem
      in: [Math.round(m.x * 100) / 100, Math.round(m.z * 100) / 100, aim === null ? null : Math.round(aim * 100) / 100,
        !this.ui.modal && input.blocking() ? 1 : 0, c.atk, pred ? pred.rolls : c.dge, c.pot, c.use, c.rt, c.ult, !this.ui.modal && input.attackHeld() ? 1 : 0],
      pk: this.pick || 0,
      ba: this.betAct || 0, // Sala de Apostas
      sq: this.sq,
      ps: pred && pred.ready ? [Math.round(pred.pred.x * 100) / 100, Math.round(pred.pred.z * 100) / 100] : 0, // posição daqui (coop.authPos)
      sv: [save.data.soul, save.data.ups, save.data.runs, save.data.best],
      nd: this.replica.mirror.needs(), // moldes de objetos que faltam aqui (netmirror.js)
    });
  }

  // Ping = agora - quando o comando saiu daqui - quanto tempo ele esperou no anfitrião.
  measure(dt) {
    const info = this.replica.pred && this.replica.pred.info;
    if (info && info[0] !== this.lastAck && this.sentAt.has(info[0])) {
      this.lastAck = info[0];
      const rtt = Math.max(0, this.time - this.sentAt.get(info[0]) - info[1]) * 1000;
      this.ping = this.ping ? this.ping * 0.8 + rtt * 0.2 : rtt;
    }
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT >= 0.5) {
      const now = performance.now();
      this.fps = Math.round(this.fpsN / this.fpsT); this.fpsN = 0; this.fpsT = 0;
      const ups = this.upsAt ? Math.round(this.upsN * 1000 / Math.max(1, now - this.upsAt)) : 0; // atualizações/s vindas do anfitrião
      this.upsN = 0; this.upsAt = now;
      const hs = this.replica.lastState, hf = hs && hs.hf || 0;
      const ms = Math.round(this.ping);
      const bad = ms > 250 || this.fps < 25 || (hf && hf < 25) || ups < 12;
      this.pingEl.style.color = bad ? '#ff7a6b' : ms > 120 || this.fps < 45 || ups < 20 ? '#ffd166' : '#9be59b';
      // Diagnóstico (08/11): o dono manda print disso quando o co-op atrasa.
      this.pingEl.textContent = `Ping ${ms} ms · você ${this.fps} FPS · anfitrião ${hf || '?'} FPS · ${ups} atualiz./s · v${GAME_VERSION}`;
    }
  }

  update(dt) {
    this.time += dt;
    this.sendT -= dt;
    const host = this.net.other(this.net.a, 'host');
    if (host) {
      this.missing = 0;
      if (host.presence !== this.lastA) { this.lastA = host.presence; this.replica.lastState = host.presence.s; this.upsN = (this.upsN || 0) + 1; this.replica.applyState(host.presence.s); }
      const fx = this.net.b && this.net.b.peers().find((p) => !p.sameTab && p.presence && p.presence.f);
      if (fx && fx.presence !== this.lastB) { this.lastB = fx.presence; this.replica.applyFx(fx.presence.f); }
      const ob = this.net.c && this.net.c.peers().find((p) => !p.sameTab && p.presence && p.presence.o);
      if (ob && ob.presence !== this.lastC) { this.lastC = ob.presence; this.replica.mirror.receive(ob.presence.o); }
    } else if ((this.missing += dt) > LOST_AFTER && this.replica.got && this.onLost) { this.onLost(); this.onLost = null; }
    if (!this.spectator) { this.readInput(); this.measure(dt); }
    if (this.ui.modal) this.ui.updateModal(dt);
    this.send();
    this.replica.update(dt, this.time);
    // Rolou aqui neste quadro: avisa o anfitrião já (ele rola quando nós rolamos).
    if (this.replica.pred && this.replica.pred.rolls !== this.sentRolls) { this.sendNow = true; this.send(); }
    const host2 = this.replica.sp;
    this.hud.setWatchers(this.spectator ? Math.max(1, host2 || 1) : host2 || 0);
    if (this.spectator) { this.spectate(dt); return; }
    const me = this.replica.me;
    const other = this.arena ? this.arenaMate() : this.replica.heroes[0];
    const follow = me.netDead && other && other.group.visible ? other : me;
    if (this.arena) this.arenaTick();
    const us = this.replica.unlockScene;
    // Sala de Apostas: o anfitrião manda o estado (bt); aqui só desenha e manda as escolhas.
    const bs = this.replica.lastState && this.replica.lastState.bt;
    if (bs && this.makeBet) {
      if (!this.bet) {
        this.bet = this.makeBet({ scene: this.scene, renderer: this.renderer, cam: this.cam, vfx: this.vfx, text: this.text, hud: this.hud, mode: 'client',
          send: (a) => { this.betAct = a; this.send(true); } });
        this.bet.addSuit(0, -8.1);
      }
      if (bs !== this.lastBt) { this.lastBt = bs; this.bet.applyNet(bs); }
      this.bet.update(dt);
      if (bs.ph === 'done' && !this.betSnapped) { this.betSnapped = true; this.cam.target.copy(follow.position); }
    } else if (this.bet) { this.bet.dispose(); this.bet = null; this.lastBt = null; this.betSnapped = false; }
    if (this.bet && this.bet.arenaView) { this.text.update(dt, this.cam.camera); this.ui.update(dt, this.cam.camera); return; }
    this.cam.follow(us && us.active ? us.focus : follow.position, dt, us && us.active ? 2.5 : 5);
    this.text.update(dt, this.cam.camera);
    this.ui.update(dt, this.cam.camera);
  }

  // ---------- Arena 2x2 ----------
  arenaMate() {
    const ar = this.replica.lastState && this.replica.lastState.ar, r = this.replica;
    if (!ar) return null;
    const t = ar.tm[r.myIdx];
    const i = ar.tm.findIndex((tm, j) => j !== r.myIdx && tm === t && r.heroes[j] && !r.heroes[j].netDead && r.heroes[j].group.visible);
    return i >= 0 ? r.heroes[i] : null;
  }
  arenaTick() {
    const r = this.replica, ar = r.lastState && r.lastState.ar;
    if (!ar) return;
    // Bênção desta rodada: o menu abre aqui; a resposta volta no pk.
    const c = ar.c && ar.c[r.myIdx];
    if (c && c[0] !== this.arenaChoice) {
      this.arenaChoice = c[0];
      const opts = c[2].map((id) => BLESSING_BY_ID[id]).filter(Boolean);
      if (this.ui.modal) this.ui.closeChoice();
      this.ui.openChoice(opts, r.me.blessings || {}, (b, i) => { this.pick = [c[0], i]; this.send(true); }, c[1], 'Seu time e o outro estão escolhendo também');
    } else if (!c && this.arenaChoice && this.ui.modal && this.ui.choice && !this.ui.choice.confirm) { this.ui.closeChoice(); this.arenaChoice = 0; }
    if (this.arenaHud) {
      const pl = r.heroes.map((h, i) => { const st = r.heroState[i]; return st ? { hp: st[13], max: st[14], dead: !!st[19], pos: h.position, vis: h.group.visible } : {}; });
      this.arenaHud.update(ar, pl);
    }
  }

  // Espectador: câmera parada mostrando a sala inteira (refaz o enquadramento ao trocar de sala ou de tamanho de tela).
  spectate(dt) {
    const b = this.replica.built, us = this.replica.unlockScene;
    const key = b ? `${b.halfW}|${b.halfD}|${this.cam.camera.aspect.toFixed(3)}` : '';
    if (key !== this.fitKey) {
      this.fitKey = key;
      this.look.copy(this.cam.fitRoom(b ? b.halfW : 0, b ? b.halfD : 0));
      this.cam.target.copy(this.look);
    }
    this.cam.follow(us && us.active ? us.focus : this.look, dt, 2.5);
    this.text.update(dt, this.cam.camera);
    this.ui.update(dt, this.cam.camera);
  }
}
