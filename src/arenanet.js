// Arena 2x2, rede do anfitrião: igual ao co-op (coop.js), só que com 3 jogadores de fora em vez de 1.
// Cada um manda os comandos dele (RemoteInput próprio, achado pelo "aid" na presença); o estado leva os 4 heróis,
// o placar e a bênção que cada um está escolhendo (s.ar).
import { CoopHost } from './coop.js';
import { sizeOf } from './net.js';

const r2 = (v) => Math.round(v * 100) / 100;

export class ArenaHost extends CoopHost {
  // g: o mesmo do CoopHost + slots: [{ p, aid, input (RemoteInput ou null = este computador) }], match (ArenaMatch)
  constructor(g) {
    super(g);
    this.slots = g.slots;
    this.match = g.match;
    const all = (fn) => { for (const sl of this.slots) if (sl.input) fn(sl.input); };
    // "Controle" único que o main.js conhece (beginFrame/endFrame de todos); seq/pos só para o CoopHost não quebrar.
    this.input = { beginFrame: () => all((i) => i.beginFrame()), endFrame: () => all((i) => i.endFrame()), retries: 0, seq: 0, seqAt: 0, pos: null };
    this.lastPres = new Map();
    this.missing = new Map();
  }

  // Lê os comandos de cada jogador de fora. Devolve os que sumiram há mais de 'lost' segundos.
  poll(dt, lost = 8) {
    const peers = this.net.a ? this.net.a.peers() : [];
    const gone = [];
    this.slots.forEach((sl, i) => {
      if (!sl.input || sl.gone) return;
      const peer = peers.find((q) => !q.sameTab && q.presence && q.presence.role === 'guest' && q.presence.aid === sl.aid);
      if (!peer) { const m = (this.missing.get(i) || 0) + dt; this.missing.set(i, m); if (m > lost) { sl.gone = true; gone.push(i); } return; }
      this.missing.set(i, 0);
      if (peer.presence === this.lastPres.get(i)) return;
      this.lastPres.set(i, peer.presence);
      const pr = peer.presence;
      sl.input.apply(pr.in, pr.sq, this.time, pr.ps);
      const pk = pr.pk;
      if (Array.isArray(pk) && pk[0] !== sl.lastPick) { sl.lastPick = pk[0]; this.match.remotePick(i, pk[0], pk[1] | 0); }
    });
    return gone;
  }

  // A posição de cada jogador de fora vem da tela dele (igual ao Jogador 2 do co-op).
  authAll(dt) { for (const sl of this.slots) if (sl.input && !sl.gone) this.authPos(sl.p, dt, sl.input); }

  state() {
    const s = super.state(); // monta tudo com os 2 primeiros; aqui troca pelos 4
    const P = this.slots.map((sl) => sl.p);
    s.h = P.map((p) => this.heroEntry(p));
    s.sx = P.map((p) => p._sfxCode || 0);
    s.ss = P.map((p) => p.swordSkin || 'base');
    s.mk = this.combat.mech ? P.map((p) => this.combat.mech.netEntry(p)) : 0;
    s.p2 = 0;
    s.pi = this.slots.map((sl) => (sl.input ? this.predInfo(sl.p, sl.input) : 0));
    s.ch = 0; s.pr = 0; s.go = 0;
    s.ar = { ...this.match.net(), ids: this.slots.map((sl) => sl.aid) };
    if (sizeOf({ role: 'host', s }) > 3900) s.om = 0;
    while (sizeOf({ role: 'host', s }) > 3900 && s.e.length) s.e.pop();
    if (sizeOf({ role: 'host', s }) > 3900) s.mk = 0;
    return s;
  }
}

export { r2 };
