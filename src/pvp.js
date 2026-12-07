// Herói contra herói (Sala do Duelo v2, 07/12): sozinho = herói contra o rival (herói controlado pelo computador);
// co-op = Jogador 1 contra Jogador 2.
// Cada herói do duelo ganha um "boneco-alvo" invisível: um Enemy que segue o herói. Assim todo golpe, projétil e
// efeito de bênção que já acerta inimigos acerta o herói adversário, sem mexer nos muitos lugares que percorrem
// combat.enemies. O boneco não toma dano: ele repassa o dano do ADVERSÁRIO para o herói dele (combat.hitPlayer,
// com rolamento, escudo, barreira, desvio etc. do herói). O que vem do próprio dono é ignorado.
// O boneco não conta para a sala (aliveCount), não vai pela rede do co-op e não empurra ninguém (combat.js).
import * as THREE from 'three';
import { Enemy, ENEMIES } from './enemies.js';

export const PVP = {
  dmgMul: 0.5,     // golpes de herói são feitos para esqueletos: no duelo valem menos (senão 3 golpes matam)
  dotMul: 0.45,     // fogo e sangramento
};

class PvpProxy extends Enemy {
  get hp() { return this.pvpOwner ? this.pvpOwner.hp : this._hp; }
  set hp(v) {
    const o = this.pvpOwner;
    if (!o) { this._hp = v; return; }
    const d = o.hp - v;
    if (d > 0) dotHit(this, d); // fogo, sangramento, espinhos... (quem tira vida direto)
  }
  get maxHp() { return this.pvpOwner ? this.pvpOwner.maxHp : this._maxHp; }
  set maxHp(v) { this._maxHp = v; }
  get alive() { return !!(this.pvpOwner && this.combat && this.combat.pvp && this.pvpOwner.state !== 'dead'); }
  get immune() { return false; } // rolamento/escudo: quem decide é o hitPlayer do herói
  get targetable() {
    const o = this.pvpOwner, c = this.combat;
    return !!(o && c && c.pvp && o.state !== 'dead' && o.group.visible && c.actor !== o && !o.choosing);
  }
  shieldCovers() { return false; }
  setState(s) { this.state = 'chase'; this.t = 0; } // nunca fica "preso", "arremessado"...: quem se mexe é o herói
  releaseToken() {}
  die() {}
  hitReact() { return false; }
  blockHit() {}
  freeze() {}
  daze(t) { // Amedrontador (ultimate): atordoa o adversário
    const o = this.pvpOwner;
    if (!o || this.combat.actor === o || o.state === 'dead') return false;
    return o.staggerBack(Math.sin(o.facing), Math.cos(o.facing), Math.min(t, 1.2), 0);
  }
  // O adversário bloqueou o golpe deste herói: ele é rebatido e fica sem defesa um instante.
  offBalance(dirX, dirZ, time = 0.6, push = 9) {
    const o = this.pvpOwner;
    return !!(o && o.state !== 'dead' && o.staggerBack(-dirX, -dirZ, Math.min(time, 0.8), push * 0.6));
  }
  repelled(dirX, dirZ) { const o = this.pvpOwner; if (o) o.staggerBack(-dirX, -dirZ, 0.5, 6); }
  takeDamage(amount, dirX, dirZ, push, heavy, noStagger = false) {
    const by = this.lastHitBy;
    this.lastHitBy = null;
    pvpHit(this, by, amount, push, noStagger);
    return false; // o boneco nunca "morre": quem cai é o herói (duelSpare)
  }
  update(dt) {
    const o = this.pvpOwner;
    if (!o) return;
    this.position.set(o.position.x, 0, o.position.z);
    this.facing = o.facing;
    this.vel.set(0, 0, 0);
    this.state = 'chase';
    this.flash = 0;
    if (this.offBalanceT > 0) this.offBalanceT -= dt;
    if (this.acidT > 0) this.acidT -= dt;
    this.slow = 0;
    this.frozenT = 0;
    // Fogo (Lâmina Flamejante e afins): o dano vai para o herói, meio segundo por vez.
    if (this.burn > 0) {
      this.burn -= dt;
      this.burnTick -= dt;
      if (this.burnTick <= 0) { this.burnTick = 0.5; this.combat.burnDamage(this, Math.max(1, Math.round((this.burnDps || 0) * 0.5))); }
    }
  }
}

// Quem é o adversário de p no duelo (ou null).
export function pvpOpponent(combat, p) {
  const v = combat.pvp;
  if (!v) return null;
  return v.a === p ? v.b : v.b === p ? v.a : null;
}
const proxyOf = (combat, p) => (combat.pvp ? (combat.pvp.a === p ? combat.pvp.pa : combat.pvp.pb) : null);

// Golpe direto (golpe, projétil, magia, onda...): passa pela defesa do herói.
function pvpHit(px, by, amount, push, noStagger) {
  const c = px.combat, o = px.pvpOwner;
  if (!c || !c.pvp || !o || o.state === 'dead') return;
  const foe = pvpOpponent(c, o);
  if (!by || by !== foe) return; // não veio do adversário (ou não se sabe de quem veio): ignora
  const src = proxyOf(c, foe);
  const dmg = Math.max(1, Math.round(amount * PVP.dmgMul));
  // Barreira da Maga levantada de frente: segura o golpe (igual às habilidades de chefe).
  const barrier = !!(o.hero.block && o.hero.block.reflect && o.state === 'block' && o.reflects && o.reflects(foe.position.x, foe.position.z));
  c.hitPlayer(src, dmg, { target: o, pvp: true, bossSkill: barrier || undefined, push: noStagger ? 2 : undefined });
}

// Dano contínuo (fogo, sangramento, espinhos): sem atordoar, mas respeita o rolamento e a invencibilidade.
function dotHit(px, amount) {
  const c = px.combat, o = px.pvpOwner;
  if (!c || !c.pvp || !o || o.state === 'dead' || o.invulnerable || o.iframes > 0) return;
  const dmg = Math.max(1, Math.round(amount * PVP.dotMul * (o.stats.damageTaken || 1)));
  o.hp -= dmg;
  o.hurtFlash = Math.max(o.hurtFlash || 0, 0.5);
  if (o.hp <= 0) o.die();
}

function makeProxy(combat, owner) {
  const base = ENEMIES.rivalKnight;
  const data = {
    ...base, name: 'pvp', short: 'pvp', boss: true, human: true, pvp: true, crimson: false,
    radius: owner.hero.radius || 0.6, shield: null, contact: 0, knockback: 0, phases: undefined, voice: undefined,
    ranged: undefined, combo: undefined, abilities: undefined, dodge: undefined,
  };
  const e = new PvpProxy('rivalKnight', owner.position.x, owner.position.z, { data, awake: true, passive: true, abilities: false });
  e.pvpOwner = owner;
  e.position = new THREE.Vector3(owner.position.x, 0, owner.position.z); // posição própria (empurrões não movem o herói)
  e.position.__pvp = true; // combat.text: números de dano saem pelo herói (hitPlayer), não pelo boneco
  e.group.visible = false;
  e.id = (combat.enemySeq = (combat.enemySeq || 0) + 1);
  e.dmgScale = 1; e.hpScale = 1; e.damage = 0;
  e.combat = combat;
  e.noGrave = true; e.noUltCharge = true;
  combat.scene.add(e.group);
  combat.enemies.push(e);
  return e;
}

// Começa o duelo entre os heróis a e b.
export function pvpStart(combat, a, b) {
  pvpStop(combat);
  combat.pvp = { a, b, pa: null, pb: null };
  combat.pvp.pa = makeProxy(combat, a);
  combat.pvp.pb = makeProxy(combat, b);
}

export function pvpStop(combat) {
  const v = combat.pvp;
  if (!v) return;
  combat.pvp = null;
  for (const e of [v.pa, v.pb]) {
    if (!e) continue;
    const i = combat.enemies.indexOf(e);
    if (i >= 0) combat.enemies.splice(i, 1);
    combat.scene.remove(e.group);
    e.pvpOwner = null;
  }
}
