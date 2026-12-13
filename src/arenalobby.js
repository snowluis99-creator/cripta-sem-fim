// Arena 2x2: saguão antes da partida. Até 4 jogadores; cada um escolhe o time (Laranja ou Azul), o herói e a arma
// (tudo liberado, mesmo o que não comprou). O anfitrião pode sortear os times e começa quando houver 2 × 2.
// Anfitrião: junta quem entrou (presença role 'guest' + aid) e publica a lista (lb). Os outros só mostram e pedem.
import { HEROES, WEAPONS } from './heroes.js';
import { ARENA } from './arena.js';

const HERO_IDS = ['knight', 'mage', 'rogue'];
const HERO_NAME = { knight: 'Cavaleiro', mage: 'Maga', rogue: 'Ladino' };
const LOST = 6; // s sem notícia = saiu do saguão
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const wName = (h, w) => { const x = (WEAPONS[h] || []).find((o) => o.id === w); return x ? x.short || x.name : w; };
const okHero = (h) => HERO_IDS.includes(h) && HEROES[h];
const okWeapon = (h, w) => (WEAPONS[h] || []).some((o) => o.id === w);

const CSS = `
#arenalobby{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at center,rgba(20,14,10,.88),rgba(0,0,0,.96));font-family:system-ui,sans-serif;color:#eadfcb}
#arenalobby .box{width:min(920px,94vw);max-height:94vh;overflow:auto;padding:22px 26px;border:1px solid #6b5332;border-radius:14px;background:rgba(18,13,9,.92);box-shadow:0 0 40px #000}
#arenalobby h1{margin:0 0 2px;font:700 30px Georgia,serif;letter-spacing:1px;color:#ffd99a;text-align:center}
#arenalobby .code{text-align:center;color:#bba98a;margin-bottom:14px}#arenalobby .code b{color:#fff;font-size:20px;letter-spacing:3px}
#arenalobby .teams{display:grid;grid-template-columns:1fr 1fr;gap:16px}
#arenalobby .team{border:2px solid var(--tc);border-radius:12px;padding:10px 12px;background:linear-gradient(180deg,color-mix(in srgb,var(--tc) 18%,transparent),transparent)}
#arenalobby .team h2{margin:0 0 8px;font:700 19px Georgia,serif;color:var(--tc)}
#arenalobby .slot{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;margin:5px 0;border-radius:8px;background:rgba(255,255,255,.06);min-height:22px}
#arenalobby .slot.me{outline:2px solid #ffd99a}#arenalobby .slot.empty{color:#7c705e;font-style:italic}
#arenalobby .slot small{color:#c9b897}
#arenalobby .bench{margin:12px 0 4px;color:#bba98a;min-height:20px;text-align:center}
#arenalobby .pick{margin-top:12px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.04)}
#arenalobby .row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}
#arenalobby .row>span{width:62px;color:#bba98a}
#arenalobby button{font:600 15px system-ui,sans-serif;color:#f3e7d1;background:#3a2b1c;border:1px solid #7a5e38;border-radius:8px;padding:7px 12px;cursor:pointer}
#arenalobby button:hover:not(:disabled){background:#56402a}#arenalobby button:disabled{opacity:.4;cursor:default}
#arenalobby button.on{background:#7a5a26;border-color:#ffd99a;color:#fff}
#arenalobby button.t0{border-color:${hex(ARENA.teamColors[0])}}#arenalobby button.t1{border-color:${hex(ARENA.teamColors[1])}}
#arenalobby button.big{font-size:18px;padding:10px 22px;background:#6a4a1c;border-color:#ffcf73}
#arenalobby .acts{display:flex;justify-content:center;gap:10px;margin-top:14px;flex-wrap:wrap}
#arenalobby .status{text-align:center;margin-top:10px;color:#ffd99a;min-height:20px}
#arenalobby .note{text-align:center;margin-top:8px;color:#8f8270;font-size:13px}`;

export class ArenaLobby {
  // g: { net, host (true = este computador criou), aid, onStart(slots) [anfitrião], onMatch(state) [os outros], onLeave() }
  constructor(g) {
    Object.assign(this, g);
    this.me = { h: 'knight', w: WEAPONS.knight[0].id, tq: [0, -1] };
    this.slots = this.host ? [{ aid: this.aid, name: 'Jogador 1', t: -1, h: this.me.h, w: this.me.w, seen: 0 }] : [];
    this.sendT = 0;
    this.lb = null;
    this.lost = 0;
    this.build();
  }

  build() {
    if (!document.getElementById('arenalobbycss')) { const st = document.createElement('style'); st.id = 'arenalobbycss'; st.textContent = CSS; document.head.appendChild(st); }
    const el = document.createElement('div');
    el.id = 'arenalobby';
    el.innerHTML = `<div class="box"><h1>⚔ Arena 2x2 ⚔</h1><div class="code">Código da sala: <b>${this.net.code}</b> · melhor de 3 · sem inimigos</div>
      <div class="teams">${[0, 1].map((t) => `<div class="team" style="--tc:${hex(ARENA.teamColors[t])}"><h2>Time ${ARENA.teamNames[t]}</h2><div class="slots" data-t="${t}"></div>
        <button type="button" class="t${t}" data-a="team" data-t="${t}">Entrar no Time ${ARENA.teamNames[t]}</button></div>`).join('')}</div>
      <div class="bench"></div>
      <div class="pick"><div class="row heroes"><span>Herói</span>${HERO_IDS.map((h) => `<button type="button" data-a="hero" data-h="${h}">${HERO_NAME[h]}</button>`).join('')}</div>
        <div class="row weapons"><span>Arma</span></div></div>
      <div class="acts">${this.host ? '<button type="button" data-a="shuffle">🎲 Sortear times</button><button type="button" class="big" data-a="start">Começar</button>' : ''}<button type="button" data-a="leave">Sair</button></div>
      <div class="status"></div>
      <div class="note">Rodada 1: bênção comum · Rodada 2: rara · Rodada 3: épica. Vida e poções cheias a cada rodada.${this.host ? ' Mande o link do jogo para os amigos: eles entram em <b>Arena 2x2</b> e escolhem esta sala.' : ''}</div></div>`;
    document.body.appendChild(el);
    this.el = el;
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      const a = b.dataset.a;
      if (a === 'hero') { this.me.h = b.dataset.h; this.me.w = WEAPONS[this.me.h][0].id; }
      else if (a === 'weapon') this.me.w = b.dataset.w;
      else if (a === 'team') this.me.tq = [this.me.tq[0] + 1, +b.dataset.t];
      else if (a === 'shuffle') this.shuffle();
      else if (a === 'start') this.tryStart();
      else if (a === 'leave') { if (this.onLeave) this.onLeave(); return; }
      if (this.host) this.applyLocal();
      this.sendT = 0;
      this.render();
    });
    this.render();
  }

  dispose() { if (this.el) this.el.remove(); this.el = null; }

  // ---------- Anfitrião ----------
  applyLocal() {
    const s = this.slots[0];
    s.h = this.me.h; s.w = this.me.w;
    if (this.me.tq[0] !== s.tqSeen) { s.tqSeen = this.me.tq[0]; this.wantTeam(s, this.me.tq[1]); }
  }
  wantTeam(s, t) {
    if (t !== 0 && t !== 1) return;
    if (s.t === t) return;
    if (this.slots.filter((o) => o !== s && o.t === t).length >= 2) { this.status = `Time ${ARENA.teamNames[t]} já está cheio`; this.statusT = 2.5; return; }
    s.t = t;
  }
  shuffle() {
    const order = this.slots.map((s) => s).sort(() => Math.random() - 0.5);
    order.forEach((s, i) => { s.t = i % 2; });
  }
  ready() { return this.slots.length === 4 && [0, 1].every((t) => this.slots.filter((s) => s.t === t).length === 2); }
  tryStart() {
    if (!this.ready()) { this.status = this.slots.length < 4 ? `Faltam ${4 - this.slots.length} jogador(es)` : 'Os times precisam ficar 2 × 2'; this.statusT = 2.5; return; }
    const slots = this.slots.map((s) => ({ aid: s.aid, name: s.name, team: s.t, hero: s.h, weapon: s.w }));
    this.started = true;
    if (this.onStart) this.onStart(slots);
  }
  hostUpdate(dt) {
    const now = performance.now() / 1000;
    const peers = this.net.a ? this.net.a.peers() : [];
    for (const q of peers) {
      const pr = q.presence;
      if (q.sameTab || !pr || pr.role !== 'guest' || typeof pr.aid !== 'string') continue;
      let s = this.slots.find((o) => o.aid === pr.aid);
      if (!s) {
        if (this.slots.length >= 4) continue; // arena cheia
        const used = new Set(this.slots.map((o) => o.name));
        let n = 2; while (used.has(`Jogador ${n}`)) n++;
        s = { aid: pr.aid, name: `Jogador ${n}`, t: -1, h: 'knight', w: WEAPONS.knight[0].id };
        this.slots.push(s);
      }
      s.seen = now;
      const ar = pr.ar || {};
      if (okHero(ar.h) && okWeapon(ar.h, ar.w)) { s.h = ar.h; s.w = ar.w; }
      if (Array.isArray(ar.tq) && ar.tq[0] !== s.tqSeen) { s.tqSeen = ar.tq[0]; this.wantTeam(s, ar.tq[1]); }
    }
    for (let i = this.slots.length - 1; i >= 1; i--) if (now - (this.slots[i].seen || now) > LOST) this.slots.splice(i, 1);
    this.net.arenaCount(this.slots.length, this.slots.length < 4);
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = 0.2;
      this.net.send(this.net.a, { role: 'host', lb: { sl: this.slots.map((s) => [s.aid, s.name, s.t, s.h, s.w]) } });
    }
    this.lb = { sl: this.slots.map((s) => [s.aid, s.name, s.t, s.h, s.w]) };
  }

  // ---------- Quem entrou ----------
  guestUpdate(dt) {
    const host = this.net.other(this.net.a, 'host');
    if (host && host.presence) {
      this.lost = 0;
      const pr = host.presence;
      if (pr.s && pr.s.ar && Array.isArray(pr.s.ar.ids)) {
        const idx = pr.s.ar.ids.indexOf(this.aid);
        if (idx >= 0 && this.onMatch) { this.started = true; this.onMatch(idx, pr.s); return; }
      }
      if (pr.lb) this.lb = pr.lb;
    } else if ((this.lost += dt) > 10) { this.status = 'O anfitrião saiu ou a conexão caiu.'; this.statusT = 99; }
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = 0.3;
      this.net.send(this.net.a, { role: 'guest', aid: this.aid, ar: { h: this.me.h, w: this.me.w, tq: this.me.tq } });
    }
  }

  update(dt) {
    if (!this.el || this.started) return;
    if (this.host) this.hostUpdate(dt); else this.guestUpdate(dt);
    if (this.statusT > 0) { this.statusT -= dt; if (this.statusT <= 0) this.status = ''; }
    this.render();
  }

  render() {
    if (!this.el) return;
    const sl = (this.lb && this.lb.sl) || (this.host ? this.slots.map((s) => [s.aid, s.name, s.t, s.h, s.w]) : []);
    const mine = sl.find((s) => s[0] === this.aid);
    const key = JSON.stringify([sl, this.me, this.status, !!mine]);
    if (key === this.key) return;
    this.key = key;
    const row = (s) => `<div class="slot${s[0] === this.aid ? ' me' : ''}"><b>${s[1]}${s[0] === this.aid ? ' (você)' : ''}</b><small>${HERO_NAME[s[3]] || s[3]} · ${wName(s[3], s[4])}</small></div>`;
    for (const t of [0, 1]) {
      const list = sl.filter((s) => s[2] === t);
      this.el.querySelector(`.slots[data-t="${t}"]`).innerHTML = list.map(row).join('') + '<div class="slot empty">vaga livre</div>'.repeat(Math.max(0, 2 - list.length));
      const tb = this.el.querySelector(`button[data-a="team"][data-t="${t}"]`);
      tb.disabled = !mine || mine[2] === t || list.length >= 2;
      tb.classList.toggle('on', !!mine && mine[2] === t);
    }
    const bench = sl.filter((s) => s[2] !== 0 && s[2] !== 1);
    this.el.querySelector('.bench').innerHTML = bench.length ? `Sem time: ${bench.map((s) => `<b>${s[1]}${s[0] === this.aid ? ' (você)' : ''}</b>`).join(', ')}` : `${sl.length}/4 jogadores`;
    this.el.querySelectorAll('button[data-a="hero"]').forEach((b) => b.classList.toggle('on', b.dataset.h === this.me.h));
    this.el.querySelector('.weapons').innerHTML = '<span>Arma</span>' + WEAPONS[this.me.h].map((w) => `<button type="button" data-a="weapon" data-w="${w.id}" class="${w.id === this.me.w ? 'on' : ''}">${w.icon || ''} ${w.short || w.name}</button>`).join('');
    const st = this.el.querySelector('.status');
    if (this.status) st.textContent = this.status;
    else if (!this.host && !mine) st.textContent = this.lb && this.lb.sl && this.lb.sl.length >= 4 ? 'Esta arena está cheia.' : 'Conectando ao anfitrião…';
    else if (this.host) st.textContent = this.ready() ? 'Tudo pronto! Clique em Começar.' : this.slots.length < 4 ? `Esperando jogadores… (${this.slots.length}/4)` : 'Os times precisam ficar 2 × 2';
    else st.textContent = 'Esperando o anfitrião começar…';
    const sb = this.el.querySelector('button[data-a="start"]');
    if (sb) sb.disabled = !this.ready();
  }
}
