// Arena 2x2: placar no alto da tela (times, rodada, tempo), vida dos 4 jogadores, nome em cima de cada herói
// e o painel do fim da partida. Igual no anfitrião e nos outros (dados de ArenaMatch.net()).
import * as THREE from 'three';
import { ARENA, PHASES } from './arena.js';
import { RARITY } from './blessings.js';

const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
const HERO_NAME = { knight: 'Cavaleiro', mage: 'Maga', rogue: 'Ladino' };
const CSS = `
#arenahud{position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;font-family:system-ui,sans-serif;color:#f3e7d1;text-align:center;min-width:450px}
#arenahud .score{display:flex;align-items:center;justify-content:center;gap:14px;font:800 26px Georgia,serif;text-shadow:0 2px 6px #000}
#arenahud .score .t0{color:${hex(ARENA.teamColors[0])}}#arenahud .score .t1{color:${hex(ARENA.teamColors[1])}}
#arenahud .score .n{font-size:34px;color:#fff;min-width:28px}
#arenahud .info{font:600 14px system-ui,sans-serif;color:#e6d6b8;text-shadow:0 1px 4px #000;margin-top:2px}
#arenahud .cols{display:flex;justify-content:space-between;gap:18px;margin-top:6px}
#arenahud .col{display:flex;flex-direction:column;gap:4px;width:215px}
#arenahud .pl{display:flex;align-items:center;gap:6px;font:600 12px system-ui,sans-serif;background:rgba(0,0,0,.5);border-radius:6px;padding:3px 6px;border-left:3px solid var(--tc)}
#arenahud .pl .nm{width:104px;text-align:left;white-space:nowrap;overflow:hidden}
#arenahud .pl .bar{flex:1;height:8px;background:#2a1d14;border-radius:4px;overflow:hidden}
#arenahud .pl .bar i{display:block;height:100%;background:var(--tc)}
#arenahud .pl.dead{opacity:.45}#arenahud .pl.me .nm{color:#ffd99a}
#arenahud .pl .ok{width:14px;color:#9be59b}
#arenaend{position:fixed;inset:0;z-index:70;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.55);font-family:system-ui,sans-serif;color:#f3e7d1}
#arenaend.show{display:flex}
#arenaend .box{padding:26px 40px;border-radius:14px;background:rgba(18,13,9,.94);border:2px solid var(--tc,#ffd99a);text-align:center;box-shadow:0 0 50px #000}
#arenaend h1{margin:0;font:800 34px Georgia,serif;color:var(--tc,#ffd99a)}
#arenaend .sc{font:700 24px Georgia,serif;margin:8px 0 18px}
#arenaend button{font:600 16px system-ui,sans-serif;color:#f3e7d1;background:#3a2b1c;border:1px solid #7a5e38;border-radius:8px;padding:9px 18px;margin:0 6px;cursor:pointer}
#arenaend button:hover{background:#56402a}
#arenaquit{position:fixed;right:10px;top:10px;z-index:45;font:600 13px system-ui,sans-serif;color:#e6d6b8;background:rgba(0,0,0,.5);border:1px solid #6b5332;border-radius:6px;padding:4px 10px;cursor:pointer}
.wl.arenaname{font:700 13px system-ui,sans-serif;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap}`;

export class ArenaHud {
  // g: { ui, myIdx, host (true = anfitrião), onAgain(), onLeave() }
  constructor(g) {
    Object.assign(this, g);
    if (!document.getElementById('arenahudcss')) { const st = document.createElement('style'); st.id = 'arenahudcss'; st.textContent = CSS; document.head.appendChild(st); }
    this.el = document.createElement('div'); this.el.id = 'arenahud'; document.body.appendChild(this.el);
    this.end = document.createElement('div'); this.end.id = 'arenaend'; document.body.appendChild(this.end);
    this.quit = document.createElement('button'); this.quit.id = 'arenaquit'; this.quit.type = 'button'; this.quit.textContent = 'Sair da arena';
    this.quit.addEventListener('click', () => { if (this.onLeave) this.onLeave(); });
    document.body.appendChild(this.quit);
    this.end.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.a === 'again' && this.onAgain) this.onAgain();
      if (b.dataset.a === 'leave' && this.onLeave) this.onLeave();
    });
    this.labels = [];
    this.key = ''; this.endKey = '';
    document.body.classList.add('arena');
  }

  dispose() { this.el.remove(); this.end.remove(); this.quit.remove(); for (const l of this.labels) if (l) l.el.remove(); document.body.classList.remove('arena'); }

  // ar = ArenaMatch.net(); pl = [{ hp, max, hero, dead, pos }]
  update(ar, pl) {
    if (!ar) return;
    const ph = PHASES[ar.ph] || 'pick';
    const rar = ['common', 'rare', 'epic'][ar.rd - 1] || 'epic';
    const info = ph === 'pick' ? `Rodada ${ar.rd} · escolhendo bênçãos ${RARITY[rar].name.toLowerCase()}s · ${ar.tl} s`
      : ph === 'count' ? `Rodada ${ar.rd} · prepare-se…` : ph === 'fight' ? `Rodada ${ar.rd} · melhor de 3` : ph === 'round' ? `Fim da rodada ${ar.rd}` : 'Fim da partida';
    const col = (t) => ar.tm.map((tm, i) => [tm, i]).filter(([tm]) => tm === t).map(([, i]) => {
      const p = pl[i] || {}, k = p.max ? Math.max(0, p.hp / p.max) : 0, dead = p.dead || ar.lf[i];
      return `<div class="pl${dead ? ' dead' : ''}${i === this.myIdx ? ' me' : ''}" style="--tc:${hex(ARENA.teamColors[t])}"><span class="nm">${ar.nm[i]}${i === this.myIdx ? ' (você)' : ''}</span>`
        + `<span class="bar"><i style="width:${(dead ? 0 : k) * 100}%"></i></span><span>${ar.lf[i] ? 'saiu' : dead ? '✝' : Math.ceil(p.hp || 0)}</span>`
        + `<span class="ok">${ph === 'pick' && ar.pk[i] ? '✔' : ''}</span></div>`;
    }).join('');
    const html = `<div class="score"><span class="t0">LARANJA</span><span class="n">${ar.sc[0]}</span><span>×</span><span class="n">${ar.sc[1]}</span><span class="t1">AZUL</span></div>`
      + `<div class="info">${info}</div><div class="cols"><div class="col">${col(0)}</div><div class="col">${col(1)}</div></div>`;
    if (html !== this.key) { this.key = html; this.el.innerHTML = html; }
    this.el.style.display = this.ui.modal ? 'none' : ''; // menu de bênção aberto: o placar sai da frente
    // Fim da partida.
    const ek = ph === 'end' ? `${ar.w}|${ar.sc}` : '';
    if (ek !== this.endKey) {
      this.endKey = ek;
      this.end.classList.toggle('show', !!ek);
      if (ek) {
        const w = ar.w, mine = ar.tm[this.myIdx];
        const title = w < 0 ? 'Empate!' : w === mine ? 'Vitória!' : 'Derrota…';
        this.end.style.setProperty('--tc', w < 0 ? '#ffd99a' : hex(ARENA.teamColors[w]));
        this.end.innerHTML = `<div class="box" style="--tc:${w < 0 ? '#ffd99a' : hex(ARENA.teamColors[w])}"><h1>${title}</h1><div class="sc">${w < 0 ? '' : `Time ${ARENA.teamNames[w]} venceu · `}${ar.sc[0]} × ${ar.sc[1]}</div>`
          + `${this.host ? '<button type="button" data-a="again">Jogar de novo</button>' : '<div style="margin-bottom:12px;color:#bba98a">Esperando o anfitrião (jogar de novo ou sair)</div>'}<button type="button" data-a="leave">Sair</button></div>`;
      }
    }
    // Nome em cima de cada herói (cor do time).
    pl.forEach((p, i) => {
      let l = this.labels[i];
      if (!p.pos || !p.vis) { if (l) l.el.style.display = 'none'; return; }
      if (!l || !l.el.isConnected || !this.ui.labels.includes(l)) {
        l = this.labels[i] = this.ui.addLabel(`<span style="color:${hex(ARENA.teamColors[ar.tm[i]] ?? 0xffffff)}">${ar.nm[i]}${i === this.myIdx ? ' ▼' : ''}</span>`, new THREE.Vector3(), 'arenaname');
      }
      l.el.style.display = '';
      l.pos.set(p.pos.x, 3.4, p.pos.z);
    });
  }
}
