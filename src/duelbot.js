// Herói controlado pelo computador (Sala do Duelo v2, 07/12): o rival é um herói de verdade (Player), com arma e
// bênçãos reais. Este arquivo tem o "controle" dele (mesma cara do teclado: moveDir, attack, dodge, blocking...)
// e o jeito de lutar:
// - corpo a corpo: aproxima, faz o combo e recua;
// - Maga, Kunais e Besta: mantém distância e atira;
// - rola quando o adversário ataca perto; bloqueia (escudo ou barreira) de vez em quando;
// - usa a ultimate quando estiver cheia; Kunais e Besta: busca a munição no chão.
// Modo 'duel' (contra o herói) ou 'ally' (ajudante na luta do chefe: bate nos inimigos).
import { BLESSING_BY_ID, pickOfRarity } from './blessings.js';
import { crimsonCloth } from './rival.js';

const RANGED_WEAPONS = new Set(['kunai', 'besta']);

// Força do rival por número de bênçãos: reação (rolar/bloquear) e ritmo.
export const BOT = {
  react: { base: 0.38, per: 0.025, max: 0.75 }, // chance de reagir a um ataque perto (rolar ou bloquear)
  dodgeCd: [1.1, 2.0],
  hpBonus: 0.5,      // duelo sozinho: o rival tem +50% de vida (os golpes de herói valem menos no duelo, pvp.js)
};

export function makeBotInput() {
  const st = { mx: 0, mz: 0, aim: null, atk: false, hold: false, dge: false, blk: false, pot: false, ult: false, use: false, tx: 0, tz: 0, hasT: false };
  return {
    bot: st,
    remote: false,
    device: 'pad',
    beginFrame() {}, endFrame() {},
    moveDir(out) { return out.set(st.mx, 0, st.mz); },
    aimAngle() { return st.aim; },
    aimPoint(camera, out) { if (!st.hasT) return null; return out.set(st.tx, 0, st.tz); },
    attack: () => st.atk,
    attackHeld: () => st.hold,
    dodge: () => st.dge,
    dodgeHeld: () => false,
    potion: () => st.pot,
    interact: () => st.use,
    ultimate: () => st.ult,
    blocking: () => st.blk,
    clear() { st.atk = st.dge = st.pot = st.ult = st.use = false; },
  };
}

// Roupa vermelha (mesma do rival antigo) e anel vermelho no chão.
export function crimsonHero(p) {
  for (const m of p.bodyMats || []) {
    if (!m.map) continue;
    const t = crimsonCloth(m.map);
    if (t) { m.map = t; m.needsUpdate = true; }
  }
}

// Bênçãos do rival: as mesmas raridades (e quantidades, contando os níveis repetidos) do herói,
// sorteadas entre as que valem para a arma dele. Lendária vira épica (as lendárias têm cenas e
// transformações que o computador não sabe usar). Devolve quantas lendárias foram trocadas.
export function giveRivalBlessings(bot, owned, rng = Math.random) {
  const want = { common: 0, rare: 0, epic: 0, risky: 0, ult: 0 };
  let swapped = 0;
  for (const [id, n] of Object.entries(owned || {})) {
    const b = BLESSING_BY_ID[id];
    if (!b || !(n > 0)) continue;
    let r = b.rarity;
    if (r === 'legendary') { r = 'epic'; swapped += n; }
    if (want[r] === undefined) r = 'common';
    want[r] += n;
  }
  for (const r of ['ult', 'risky', 'epic', 'rare', 'common']) {
    for (let i = 0; i < want[r]; i++) {
      let b = pickOfRarity(bot.blessings, r, bot.hero, rng);
      // Acabaram as dessa raridade: uma da raridade de baixo (nunca fica sem a força).
      for (const down of ['epic', 'rare', 'common']) { if (b) break; b = pickOfRarity(bot.blessings, down, bot.hero, rng); }
      if (b) bot.addBlessing(b);
    }
  }
  return swapped;
}

// Cérebro: chamado todo quadro antes do bot.update. foe = herói adversário (duelo) ou null (ajudante: inimigo mais perto).
export function botThink(bot, dt, ctx) {
  const st = bot.input.bot, B = bot.brain || (bot.brain = { t: 0, phase: 'approach', phaseT: 0, atkT: 0, dodgeCd: 1, blockT: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0, potCd: 6, n: 0 });
  st.atk = st.dge = st.pot = st.ult = st.use = false; st.hold = false;
  if (bot.state === 'dead' || bot.frozen) { st.mx = st.mz = 0; st.blk = false; return; }
  B.t += dt; B.phaseT += dt; B.atkT -= dt; B.dodgeCd -= dt; B.strafeT -= dt; B.potCd -= dt;
  const h = bot.hero;
  // Alvo
  let foe = ctx.foe, fpos = null, foeAttacking = false, foeRadius = 0.6;
  if (foe) { fpos = foe.position; foeAttacking = foe.state === 'attack' || (foe.state && /Dash|Leap|Kick|Lion/.test(foe.state)); foeRadius = foe.hero ? foe.hero.radius : 0.6; }
  else {
    let best = null, bd = Infinity;
    for (const e of ctx.combat.enemies) {
      if (e.undead || e.pvpOwner || !e.alive || !e.targetable) continue;
      const d = Math.hypot(e.position.x - bot.position.x, e.position.z - bot.position.z);
      if (d < bd) { bd = d; best = e; }
    }
    if (best) { fpos = best.position; foeAttacking = /attack|charge|leap|spin|slam/i.test(best.state || ''); foeRadius = best.data.radius || 0.6; }
  }
  if (!fpos) { // ninguém para bater: fica perto do herói
    const lead = ctx.leader;
    if (lead && lead.state !== 'dead') {
      const dx = lead.position.x - bot.position.x, dz = lead.position.z - bot.position.z, d = Math.hypot(dx, dz);
      if (d > 3) { st.mx = dx / d; st.mz = dz / d; } else st.mx = st.mz = 0;
    } else st.mx = st.mz = 0;
    st.blk = false; st.hasT = false;
    return;
  }
  const dx = fpos.x - bot.position.x, dz = fpos.z - bot.position.z, d = Math.hypot(dx, dz) || 0.001;
  const ux = dx / d, uz = dz / d;
  st.tx = fpos.x; st.tz = fpos.z; st.hasT = true;
  st.aim = Math.atan2(dx, dz);
  const ranged = !!h.caster || RANGED_WEAPONS.has(h.weaponId);
  const rangeMul = bot.stats.rangeMul || 1;
  const reach = h.caster ? (h.attackRange || 4.5) * rangeMul + foeRadius * 0.5 : ranged ? 11 : (h.attackRange || 2.2) * rangeMul + foeRadius * 0.6;
  const want = h.caster ? Math.max(2.4, reach * 0.72) : ranged ? 7 : Math.max(1.2, reach * 0.7);
  const react = Math.min(BOT.react.max, BOT.react.base + BOT.react.per * (ctx.n || 0));
  const hasShield = !h.noShield && !h.ability && !!h.block;
  // Poção com pouca vida e longe da briga.
  if (bot.hp < bot.maxHp * 0.35 && bot.potions > 0 && B.potCd <= 0 && d > 4.5 && bot.state !== 'attack') { st.pot = true; B.potCd = 8; }
  // Ultimate cheia: usa.
  if (bot.ult >= bot.ultNeed && d < (ranged ? 10 : 4.5)) st.ult = true;
  // Defesa: o adversário ataca perto.
  const close = d < (foe ? 3.6 : 2.6) + foeRadius;
  if (B.blockT > 0) { B.blockT -= dt; st.blk = B.blockT > 0; } else st.blk = false;
  if (foeAttacking && close && B.dodgeCd <= 0 && bot.state !== 'attack') {
    B.dodgeCd = BOT.dodgeCd[0] + Math.random() * (BOT.dodgeCd[1] - BOT.dodgeCd[0]);
    if (Math.random() < react) {
      if (hasShield && Math.random() < 0.55) { B.blockT = 0.55 + Math.random() * 0.4; st.blk = true; }
      else {
        const s = Math.random() < 0.5 ? 1 : -1; // rola de lado (e um pouco para trás)
        st.mx = -uz * s - ux * 0.35; st.mz = ux * s - uz * 0.35;
        const l = Math.hypot(st.mx, st.mz); st.mx /= l; st.mz /= l;
        st.dge = true;
        B.phase = 'approach'; B.phaseT = 0;
        return;
      }
    }
  }
  // Maga com barreira: levanta contra projéteis que vêm (de vez em quando).
  if (h.block && h.block.reflect && foe && foe.hero && (foe.hero.caster || RANGED_WEAPONS.has(foe.hero.weaponId)) && foeAttacking && B.blockT <= 0 && B.dodgeCd <= 0) {
    B.dodgeCd = BOT.dodgeCd[0] + Math.random() * (BOT.dodgeCd[1] - BOT.dodgeCd[0]);
    if (Math.random() < react * 0.6) { B.blockT = 0.6; st.blk = true; }
  }
  if (st.blk) { st.mx = ux * 0.01; st.mz = uz * 0.01; return; } // vira para o adversário
  // Munição (Kunais/Besta): sem munição, vai buscar no chão.
  if (h.ammo && !(bot.ammo && bot.ammo.length) && ctx.rogue) {
    let it = null, bd = Infinity;
    for (const x of ctx.rogue.items) if (x.owner === bot && x.state === 'ground') { const dd = Math.hypot(x.x - bot.position.x, x.z - bot.position.z); if (dd < bd) { bd = dd; it = x; } }
    if (it) { const ix = it.x - bot.position.x, iz = it.z - bot.position.z, l = Math.hypot(ix, iz) || 1; st.mx = ix / l; st.mz = iz / l; if (l < 1.2) st.use = true; return; }
  }
  // Ritmo de luta.
  if (ranged) {
    // Distância: chega perto o bastante, foge se o adversário cola, anda de lado.
    let mx = 0, mz = 0;
    if (d > want + (h.caster ? 0.6 : 1.5)) { mx = ux; mz = uz; }
    else if (d < want - (h.caster ? 1.2 : 2.5)) { mx = -ux; mz = -uz; }
    if (B.strafeT <= 0) { B.strafeT = 1 + Math.random() * 1.5; B.strafe = Math.random() < 0.5 ? 1 : -1; }
    mx += -uz * B.strafe * 0.6; mz += ux * B.strafe * 0.6;
    const l = Math.hypot(mx, mz);
    if (d < reach && B.atkT <= 0) {
      st.atk = true; st.hold = true; B.atkT = 0.22 + Math.random() * 0.25;
      st.mx = 0; st.mz = 0; // parado mira melhor (aimAngle)
      return;
    }
    st.mx = l > 0.01 ? mx / l : 0; st.mz = l > 0.01 ? mz / l : 0;
    return;
  }
  // Corpo a corpo: aproxima -> combo -> recua um pouco -> volta.
  if (B.phase === 'approach') {
    if (d > reach * 0.85) { st.mx = ux; st.mz = uz; }
    else { B.phase = 'combo'; B.phaseT = 0; B.n = 2 + Math.floor(Math.random() * 3); }
  }
  if (B.phase === 'combo') {
    st.mx = 0; st.mz = 0;
    if (d > reach * 1.25) { B.phase = 'approach'; B.phaseT = 0; }
    else if (B.atkT <= 0) {
      st.atk = true; st.hold = true; B.atkT = 0.16;
      st.mx = ux * 0.01; st.mz = uz * 0.01;
      if (--B.n <= 0) { B.phase = 'back'; B.phaseT = 0; B.backT = foe ? 0.25 + Math.random() * 0.45 : 0.15; }
    }
  }
  if (B.phase === 'back') {
    if (bot.state === 'attack') { st.mx = st.mz = 0; return; }
    const s = B.strafe;
    st.mx = -ux * 0.7 - uz * s * 0.7; st.mz = -uz * 0.7 + ux * s * 0.7;
    const l = Math.hypot(st.mx, st.mz); st.mx /= l; st.mz /= l;
    if (B.phaseT > B.backT) { B.phase = 'approach'; B.phaseT = 0; B.strafe = -B.strafe; }
  }
}

// Depois do update do bot: o "apertou" vale só um quadro.
export function botAfter(bot) { if (bot.input && bot.input.clear) bot.input.clear(); }

export const BOT_UX = {
  hurt() {}, shake() {}, potionWarn() {}, goldWarn() {}, banner() {}, shieldWarn() {}, ammoWarn() {},
};

