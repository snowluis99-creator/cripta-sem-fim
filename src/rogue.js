// Ladino (rogue): munição das Kunais e da Besta, bomba de fumaça, aparar da Rapieira e o brilho da ultimate.
// Kunai: alcance infinito, dano baixo. Cada inimigo acertado dá +1 de "corrente" àquela kunai (o dano dela cresce
//   e acumula, sem prazo). Bateu em parede/objeto -> corrente volta a 0. Depois de acertar ela voa para cima e
//   cai num círculo: pega no ar (dentro do círculo) ou no chão andando por cima — a corrente continua.
// Besta: virote para onde bater; acertou um inimigo -> cai no chão embaixo dele. Ande por cima para pegar.
// Tudo volta para a mão ao entrar numa sala nova.
import * as THREE from 'three';
import { audio } from './audio.js';
import { instance } from './assets.js';
import { setFlash } from './characters.js';
import { getGlowTexture } from './dungeon/builder.js';
import { addBleed, wbOnParry } from './wbhooks.js';
import { KunaiKit, KUN } from './kunaikit.js';

const W = (p) => (p && p.stats && p.stats.w) || {};
const kMax = (p) => KUNAI.maxStack + (W(p).kMax || 0);

export const KUNAI = {
  speed: 34, life: 4,
  base: 2, perStack: 3, maxStack: 15,  // dano = 2 + 3 por corrente (máx. 15 = 47)
  pop: { time: 0.85, height: 3.4, dist: 2.8, side: 1.0 }, // voo depois de acertar
  catchR: 1.35, catchEarly: 0.12,      // raio do círculo; pode pegar um pouquinho antes de cair
  pickR: 1.15,                         // pegar do chão andando por cima
  color: 0x6fe3ff,
};
export const BOLT = { speed: 40, life: 4, pickR: 2.2, color: 0xffc46a }; // pickR: 07/11 noite, maior (virote caído atrás de objetos)
export const SMOKE = { time: 2, cooldown: 9 };
export const PARRY = { window: 0.2, total: 0.42, cooldown: 0.45, stun: 1.2, iframes: 0.35 };
export const ROGUE_ULT = { name: 'Precisão Invejável', time: 5 };
export const ROGUE_MODELS = ['weapons/extra/dagger_A.gltf', 'weapons/heroes/arrow_crossbow.gltf'];

const ring = (r0, r1, color, opacity) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  m.position.y = 0.09;
  return m;
};

// Modelo do item voando/no chão (também desenhado no computador do Jogador 2).
export function makeRogueShot(kind) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  if (kind === 'kunai') {
    const k = instance(ROGUE_MODELS[0]);
    k.rotation.x = Math.PI / 2; // lâmina (+Y do modelo) apontando para a frente (+Z)
    k.position.z = -0.45;
    k.scale.setScalar(1.1);
    k.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x2aa8d8); o.material.emissiveIntensity = 0.5; } });
    inner.add(k);
  } else {
    const a = instance(ROGUE_MODELS[1]);
    a.rotation.x = -Math.PI / 2; // virote: ponta em -Y no modelo
    a.scale.setScalar(1.8);
    inner.add(a);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: getGlowTexture(), color: kind === 'kunai' ? KUNAI.color : BOLT.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  s.scale.setScalar(1.1);
  g.add(inner, s);
  g.userData.inner = inner;
  return g;
}

const isRogue = (p) => p && p.heroId === 'rogue';
const ammoKind = (p) => (p.hero.ammo ? p.hero.ammo.kind : null);

export class RogueKit {
  // g: { scene, combat, vfx, run }
  constructor(g) {
    Object.assign(this, g);
    this.items = [];    // { kind, owner, state: 'fly'|'pop'|'ground', x, z, ... }
    this.seq = 100000;  // ids para o co-op (não bater com os projéteis comuns)
    this.room = -1;
    this.k2 = new KunaiKit(this); // bênçãos novas das Kunais (kunaikit.js / kunaiprops.js)
  }
  maxStack(p) { return kMax(p); }
  // Dano da kunai com a corrente dada (Kunai Afiada, Corrente Forte, limite da corrente).
  kunaiDamage(p, stack) { const w = W(p); return KUNAI.base + (w.kBase || 0) + (KUNAI.perStack + (w.kPer || 0)) * Math.min(stack, kMax(p)); }

  // ---------- Munição do herói ----------
  // Enche a mão (nova sala, troca de arma, começo da descida) e tira do chão o que era dele.
  refill(p) {
    const a = p.hero.ammo;
    p.ammo = a ? Array.from({ length: a.max }, () => ({ stack: 0 })) : [];
    this.removeOwned(p);
  }
  removeOwned(p) {
    for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i].owner === p) this.drop(i);
  }
  drop(i) {
    const it = this.items[i];
    this.scene.remove(it.g);
    if (it.mark) this.scene.remove(it.mark);
    this.items.splice(i, 1);
  }
  clear() { for (let i = this.items.length - 1; i >= 0; i--) this.drop(i); this.k2.clear(); }

  // Ladino levou dano: todas as kunais dele (na mão, no ar, no chão) voltam ao dano do começo.
  breakStreak(p) {
    if (this.combat.rc) this.combat.rc.onStreakBreak(p); // Estoque Escondido: a kunai extra com corrente some
    let lost = false;
    const keep = W(p).kKeep ? 0.5 : 0; // Disciplina: perde só metade
    for (const c of p.ammo || []) if (c.stack) { c.stack = Math.floor(c.stack * keep); lost = true; }
    for (const it of this.items) if (it.owner === p && it.kind === 'kunai' && it.stack) { it.stack = Math.floor(it.stack * keep); lost = true; }
    if (lost) { this.combat.text.add('Corrente perdida', p.position, 'miss', 3.6); if (this.combat.log) this.combat.log({ type: 'streakBroken' }); }
  }

  // Carga a usar: a de maior corrente (se ainda valer).
  takeCharge(p) {
    if (!p.ammo || !p.ammo.length) return null;
    let bi = 0;
    for (let i = 1; i < p.ammo.length; i++) if (p.ammo[i].stack > p.ammo[bi].stack) bi = i;
    return p.ammo.splice(bi, 1)[0];
  }

  // Golpe de arremesso (chamado no momento do golpe em vez do corte): kunai ou virote.
  fire(p, step, aim = null, src = 'shot') { // aim: ângulo próprio (Leque); src: 'shot' | 'roll' | 'auto' (Besta, boltkit.js)
    const c = this.takeCharge(p);
    if (!c) return;
    const kind = step.throw, a = aim === null ? p.facing : aim;
    const x = p.position.x + Math.sin(a) * 0.8, z = p.position.z + Math.cos(a) * 0.8;
    const cfg = kind === 'kunai' ? KUNAI : BOLT;
    const g = makeRogueShot(kind);
    g.position.set(x, 1.3, z);
    g.rotation.y = a;
    this.scene.add(g);
    this.items.push({ id: ++this.seq, kind, owner: p, state: 'fly', x, z, y: 1.3, a, vx: Math.sin(a) * cfg.speed, vz: Math.cos(a) * cfg.speed,
      life: cfg.life, stack: kind === 'kunai' ? c.stack : 0, g, step, sneak: !!p.sneakCrit,
      pierce: kind === 'kunai' ? (W(p).kPierce || 0) : (W(p).bPierce || 0), hitSet: new Set(), rcExtra: !!c.rcExtra });
    if (this.combat.rc) this.combat.rc.onFire(p, this.items[this.items.length - 1]); // comuns do Ladino: Lâminas Gêmeas, Primeiro Tiro, Virote Magnético
    if (kind === 'kunai') this.k2.onFire(p, this.items[this.items.length - 1]); // Malabarista, Bumerangue
    else if (this.combat.bolt) this.combat.bolt.onFire(p, this.items[this.items.length - 1], src); // Besta: Recarga Perfeita, Mira, Roleta, Recuo
    p.sneakCrit = false;
    audio.play(kind === 'kunai' ? 'swing' : 'arrow', x, z);
    if (this.combat.log) this.combat.log({ type: 'rogueFire', kind, stack: c.stack });
  }

  // Dano do item num inimigo (passa pelo dano normal: crítico, bênçãos, escudo do Guerreiro).
  hitEnemy(it, e) {
    const sp = Math.hypot(it.vx, it.vz) || 1, nx = it.vx / sp, nz = it.vz / sp;
    const w = W(it.owner);
    const dmg = it.kind === 'kunai' ? this.kunaiDamage(it.owner, it.stack) : it.step.damage;
    const step = { damage: dmg, heavy: false };
    const crit = it.sneak || (it.kind === 'kunai' && w.kCrit && it.stack >= w.kCrit); // Tempestade de Aço
    const pierceShield = (it.sniper || it.divine) && !e.rapPierced; // Mira de Atirador / Divindade: atravessa o escudo
    if (pierceShield) e.rapPierced = true;
    this.combat.rcShot = it; // comuns do Ladino: qual kunai/virote está acertando
    const r = this.combat.damageEnemy(it.owner, e, step, nx, nz, { ranged: true, forceCrit: crit });
    this.combat.rcShot = null;
    if (pierceShield) e.rapPierced = false;
    if (it.kind === 'bolt' && this.combat.bolt) this.combat.bolt.onHit(it, e, r); // Besta: Eco, Prego, Âncora, Roleta, Mira
    if (it.kind === 'bolt' && this.combat.e2) this.combat.e2.onBoltHit(it, e, r); // Flecha do Cupido (Besta, épica)
    if ((r === 'hit') && e.alive && it.kind === 'kunai' && w.kBleed && it.stack >= w.kBleed) addBleed(this.combat, it.owner, e, 1); // Ponta Envenenada
    if ((r === 'hit' || r === 'kill') && it.kind === 'bolt' && w.bBlast) this.boltBlast(it, e, w.bBlast); // Virote Explosivo
    return r;
  }

  // Virote Explosivo: dano em volta do inimigo acertado.
  boltBlast(it, e, dmg) {
    const c = this.combat, p = it.owner, at = new THREE.Vector3(e.position.x, 0, e.position.z);
    c.vfx.heavyImpact(at, 0.9);
    c.vfx.sparks(new THREE.Vector3(at.x, 1, at.z), 0xffb04a, 12);
    audio.play('boom', at.x, at.z, { v: 0.7 });
    for (const o of [...c.enemies]) {
      if (o === e || !o.targetable) continue;
      const dx = o.position.x - at.x, dz = o.position.z - at.z, d = Math.hypot(dx, dz);
      if (d > 2.4 + o.data.radius) continue;
      c.bonusDamage(o, Math.round(dmg * p.stats.damageMul), dx / (d || 1), dz / (d || 1), 'dmg', p);
    }
  }

  // Item vira "no chão" num ponto (fica parado até o dono passar por cima).
  toGround(it, x, z, reset = false, why = '') {
    if (it.kind === 'bolt' && this.combat.e2) this.combat.e2.onBoltEnd(it); // Flecha do Cupido: virote parou sem acertar = errou
    if (it.fake && this.combat.bolt) { this.combat.bolt.fakeEnd(it, x, z); return; } // Besta: virote extra (Divisor, Eco, torre) some
    const v = new THREE.Vector3(x, 0, z);
    const w = this.combat.world;
    if (w) { w.resolveCircle(v, 0.45); if (w.clampInside) w.clampInside(v, 0.45); }
    it.state = 'ground';
    const before = it.stack || 0;
    it.x = v.x; it.z = v.z; if (reset) it.stack = 0;
    it.g.position.set(v.x, 0.18, v.z);
    it.g.userData.inner.rotation.set(0, 0, 0);
    it.g.rotation.set(0, it.a, 0);
    it.g.children[1].material.opacity = 0.35;
    if (it.mark) this.scene.remove(it.mark);
    it.mark = ring(0.55, 0.75, it.kind === 'kunai' ? KUNAI.color : BOLT.color, 0.5);
    it.mark.position.set(v.x, 0.09, v.z);
    this.scene.add(it.mark);
    it.t = 0;
    if (it.kind === 'kunai') this.k2.onGround(it, why); // Selo, Estrepes, Pregar a Sombra, Kunai Fantasma, Malabarista
    else if (this.combat.bolt) this.combat.bolt.onGround(it, why); // Besta: Rede, Sino, Armadilha, Fumaça
    if (this.combat.rc && it.state === 'ground') this.combat.rc.onGround(it, why, before); // comuns do Ladino: Estoque Escondido, Virote Magnético, Virote Teimoso
  }

  // Kunai acertou: sobe girando e cai num ponto um pouco além do inimigo (círculo mostra onde).
  toPop(it, e) {
    const P = KUNAI.pop, sp = Math.hypot(it.vx, it.vz) || 1, dx = it.vx / sp, dz = it.vz / sp;
    const side = (Math.random() * 2 - 1) * P.side;
    const to = new THREE.Vector3(e.position.x + dx * P.dist - dz * side, 0, e.position.z + dz * P.dist + dx * side);
    const w = this.combat.world;
    if (w) { w.resolveCircle(to, 0.6); if (w.clampInside) w.clampInside(to, 0.6); }
    it.state = 'pop';
    it.t = 0;
    it.from = new THREE.Vector3(it.x, it.y, it.z);
    it.to = to;
    it.mark = new THREE.Group();
    it.mark.add(ring(KUNAI.catchR - 0.22, KUNAI.catchR, KUNAI.color, 1));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(KUNAI.catchR, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: KUNAI.color, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
    fill.position.y = 0.08;
    it.mark.add(fill);
    it.mark.userData.fill = fill;
    it.mark.position.set(to.x, 0, to.z);
    it.mark.scale.setScalar(1 + (W(it.owner).kCatch || 0)); // Pegada Certeira: círculo maior
    this.scene.add(it.mark);
  }

  catchKunai(it, idx, p) {
    const stack = Math.min(it.stack + (W(p).kKeep || 0) + (this.combat.rc ? this.combat.rc.catchBonus(p) : 0), kMax(p)); // Disciplina / Pegada Rápida: pegar no ar dá +1 de corrente
    p.ammo.push({ stack, rcExtra: !!it.rcExtra });
    this.drop(idx);
    this.combat.text.add(`Pegou! ×${stack + 1}`, p.position, 'crit', 3.2);
    this.vfx.sparks(new THREE.Vector3(p.position.x, 1.3, p.position.z), KUNAI.color, 10);
    audio.play('gold', p.position.x, p.position.z);
    if (this.combat.log) this.combat.log({ type: 'kunaiCatch', stack });
    this.k2.onCatch(p, stack); // Malabarista, Faísca, Pegada Heroica, Passar a Corrente
    if (this.combat.e2) this.combat.e2.onCatch(p); // Tempo de Bala (Kunais, épica)
  }

  pickUp(it, idx, p) {
    p.ammo.push({ stack: it.kind === 'kunai' ? it.stack : 0, rcExtra: !!it.rcExtra });
    this.drop(idx);
    this.combat.text.add(it.kind === 'kunai' ? (it.stack ? `+1 kunai ×${it.stack + 1}` : '+1 kunai') : '+1 virote', p.position, 'miss', 2.8);
    audio.play('potion', p.position.x, p.position.z, { v: 0.5 });
    if (this.combat.log) this.combat.log({ type: 'ammoPick', kind: it.kind });
    if (this.combat.rc) this.combat.rc.onPick(p, it); // Coleta Ligeira (Besta, comum)
    if (it.kind === 'bolt' && this.combat.bolt) this.combat.bolt.onPick(p, it); // Armadilha desmontada; Recarga no Pulo
  }

  updateItem(it, i, dt) {
    const c = this.combat, p = it.owner;
    if (this.k2.updateSpecial(it, i, dt)) return; // Bumerangue voltando, Fio de Aço puxando, Sanguessuga cravada
    if (it.state === 'fly') {
      if (it.kind === 'bolt' && c.bolt) c.bolt.flyTick(it, dt); // Besta: Divisor, Rastro Incendiário, fantasma do Eco
      it.life -= dt;
      if (it.life <= 0 && it.flyD !== undefined) { this.k2.startBack(it); return; } // Bumerangue
      if (it.life <= 0) { const keep = it.kind === 'kunai' && !it.hitSet.size && this.combat.rc && this.combat.rc.keepChain(it); this.toGround(it, it.x, it.z, !it.hitSet.size && !keep); return; } // Corrente Viva
      // Bumerangue: no fim do voo (sem ter acertado ninguém) faz a curva e volta.
      if (it.flyD !== undefined && !it.hitSet.size) { it.flyD += Math.hypot(it.vx, it.vz) * dt; if (it.flyD >= KUN.boom.range) { this.k2.startBack(it); return; } } // já acertou alguém nesta jogada: não perde
      let left = Math.hypot(it.vx, it.vz) * dt;
      const sp = Math.hypot(it.vx, it.vz), dx = it.vx / sp, dz = it.vz / sp;
      while (left > 0) {
        const st = Math.min(0.3, left);
        left -= st;
        it.x += dx * st; it.z += dz * st;
        if (c.world.blocked(it.x, it.z, 0.05) && !c.props.hitAt(it.x, it.z, p)) { // objeto quebrável: quebra e a kunai segue
          if (it.kind === 'bolt' && c.bolt && c.bolt.wallBounce(it, dx, dz)) return; // Quique na Parede (Besta)
          if (it.kind === 'kunai' && W(p).kBounce && !it.bounced) { // Quique na Parede: vai direto para o inimigo mais perto
            const t = this.k2.near(it.x - dx * 0.6, it.z - dz * 0.6, KUN.bounce, it.hitSet);
            if (t) {
              it.bounced = true; it.x -= dx * 0.6; it.z -= dz * 0.6;
              const a2 = Math.atan2(t.position.x - it.x, t.position.z - it.z), sp2 = Math.hypot(it.vx, it.vz);
              it.vx = Math.sin(a2) * sp2; it.vz = Math.cos(a2) * sp2; it.a = a2; it.g.rotation.y = a2; it.life = Math.max(it.life, 1.5);
              c.vfx.sparks(new THREE.Vector3(it.x, 1.2, it.z), KUNAI.color, 8);
              audio.play('block', it.x, it.z, { v: 0.5 });
              if (c.log) c.log({ type: 'kBounce' });
              it.g.position.set(it.x, it.y, it.z);
              return;
            }
          }
          if (it.kind === 'kunai' && it.flyD !== undefined) { it.x -= dx * 0.6; it.z -= dz * 0.6; this.k2.startBack(it); return; } // Bumerangue: volta da parede sem perder a corrente
          // Só perde a corrente se foi direto na parede. Atravessou um inimigo antes (Ricochete de Aço/Atravessar): mantém.
          const hitSomeone = it.hitSet.size > 0;
          const keep = it.kind === 'kunai' && !hitSomeone && this.combat.rc && this.combat.rc.keepChain(it); // Corrente Viva (comum)
          it.lostStack = it.stack > 0 && !hitSomeone && !keep;
          c.vfx.sparks(new THREE.Vector3(it.x, 1.2, it.z), 0xffffff, 5);
          audio.play('block', it.x, it.z, { v: 0.5 });
          if (W(p).kWall) it.lostStack = false; // Aço Resistente: a corrente continua
          this.toGround(it, it.x - dx * 0.6, it.z - dz * 0.6, !W(p).kWall && !hitSomeone && !keep); // parede/objeto: a corrente volta ao começo
          if (it.kind === 'kunai' && it.lostStack) c.text.add('Corrente perdida', new THREE.Vector3(it.x, 0, it.z), 'miss', 3);
          if (c.log) c.log({ type: 'ammoWall', kind: it.kind });
          return;
        }
        c.smashProjectiles(p, it.x, it.z, 0.55); // Ladino: kunai/virote destrói flechas e magias no caminho
        const e = c.enemies.find((en) => en.targetable && !(it.hitSet && it.hitSet.has(en)) && Math.hypot(en.position.x - it.x, en.position.z - it.z) < en.data.radius + 0.3);
        if (e) {
          const r = this.hitEnemy(it, e);
          if (it.state === 'gone') return;
          if (it.kind === 'bolt' && r === 'blocked' && c.bolt && c.bolt.shieldRico(it, e)) return; // Ricochete no Escudo (Besta)
          // Ricochete de Aço / Atravessar: acerta e continua voando
          if (it.pierce > 0 && (r === 'hit' || r === 'kill')) {
            it.pierce--; it.hitSet.add(e);
            if (it.kind === 'kunai') { it.stack = Math.min(kMax(p), it.stack + 1); this.k2.onHit(it, e, r); }
            continue;
          }
          if (it.kind === 'kunai' && (r === 'hit' || r === 'kill')) {
            it.stack = Math.min(kMax(p), it.stack + 1);
            this.k2.onHit(it, e, r); // Troca de Lugar, Grand Finale
            if (this.k2.wantStick(it, e, r)) this.k2.stick(it, e); else this.toPop(it, e); // Sanguessuga
          }
          else {
            this.toGround(it, e.position.x - dx * 0.3, e.position.z - dz * 0.3); // virote / bloqueado: cai embaixo dele
            if (r === 'blocked' && it.kind === 'kunai' && it.state === 'ground' && this.combat.rc) this.combat.rc.nail(it, e); // Prego no Escudo (comum)
          }
          return;
        }
      }
      it.g.position.set(it.x, it.y, it.z);
      return;
    }
    if (it.state === 'pop') {
      const P = KUNAI.pop;
      it.t += dt;
      const k = Math.min(1, it.t / P.time);
      it.x = it.from.x + (it.to.x - it.from.x) * k;
      it.z = it.from.z + (it.to.z - it.from.z) * k;
      it.y = it.from.y * (1 - k) + 0.2 * k + Math.sin(k * Math.PI) * P.height;
      it.g.position.set(it.x, it.y, it.z);
      it.g.userData.inner.rotation.x += dt * 18; // gira no ar
      const fill = it.mark.userData.fill;
      fill.scale.setScalar(0.15 + 0.85 * k);  // o círculo vai enchendo até a hora de pegar
      fill.material.opacity = 0.1 + 0.3 * k;
      const near = p && p.state !== 'dead' && Math.hypot(p.position.x - it.to.x, p.position.z - it.to.z) <= KUNAI.catchR * (1 + (W(p).kCatch || 0)) + p.hero.radius * 0.5;
      if (near && it.t >= P.time - KUNAI.catchEarly && isRogue(p) && ammoKind(p) === 'kunai') { this.catchKunai(it, i, p); return; }
      if (k >= 1) {
        this.vfx.sparks(new THREE.Vector3(it.to.x, 0.4, it.to.z), KUNAI.color, 5);
        this.toGround(it, it.to.x, it.to.z);
        if (c.log) c.log({ type: 'kunaiMissed' });
      }
      return;
    }
    // No chão: pisca de leve; o dono pega andando por cima.
    it.t = (it.t || 0) + dt;
    if (it.mark) it.mark.material.opacity = 0.35 + 0.25 * Math.sin(it.t * 5);
    const cfg = it.kind === 'kunai' ? KUNAI : BOLT;
    if (this.k2.groundTick(it, i, dt)) return; // Selo Explosivo, Estrepes, Kunai Ímã
    if (it.kind === 'bolt' && c.bolt && c.bolt.groundTick(it, i, dt)) return; // Armadilha de Urso
    // Recarga Mágica: o virote caído volta sozinho para a mão.
    if (it.kind === 'bolt' && W(p).bReturn && it.t >= W(p).bReturn && p && isRogue(p) && ammoKind(p) === 'bolt' && p.state !== 'dead') {
      this.vfx.sparks(new THREE.Vector3(it.x, 0.6, it.z), BOLT.color, 8);
      this.pickUp(it, i, p);
      return;
    }
    if (p && isRogue(p) && ammoKind(p) === it.kind && p.state !== 'dead' && Math.hypot(p.position.x - it.x, p.position.z - it.z) <= cfg.pickR + p.hero.radius * 0.5) this.pickUp(it, i, p);
  }

  // ---------- Bomba de fumaça (botão direito das armas sem aparar) ----------
  smoke(p) {
    if (p.smokeCd > 0) {
      if (!p.smokeWarnCd) { this.combat.text.add(`Fumaça em ${Math.ceil(p.smokeCd)} s`, p.position, 'miss', 3); p.smokeWarnCd = 0.8; }
      return false;
    }
    p.smokeCd = SMOKE.cooldown;
    p.stealth = SMOKE.time;
    p.sneakCrit = true;
    const at = new THREE.Vector3(p.position.x, 0.2, p.position.z);
    this.vfx.smoke(at, 0x8a8f9c, 14);
    this.vfx.smoke(at, 0x55596a, 10);
    this.vfx.puff(at);
    audio.play('dodge', p.position.x, p.position.z, { v: 1.3 });
    this.combat.text.add('Sumiu!', p.position, 'miss', 3.2);
    // Os esqueletos que estavam atacando ficam perdidos por um instante.
    for (const e of this.combat.enemies) if (e.alive && e.target === p && !e.data.boss && e.state === 'chase') e.cooldown = Math.max(e.cooldown, 1);
    if (this.combat.log) this.combat.log({ type: 'smoke' });
    return true;
  }

  // ---------- Aparar (Rapieira) ----------
  // Chamado pelo combate quando um golpe chega no herói. Devolve true se aparou (sem dano).
  // opts.auto: aparada automática (En Garde / Aparar em Cadeia, rapkit.js). opts.proj: o projétil aparado.
  tryParry(p, e, opts) {
    if (opts.contact) return false;
    if (!opts.auto && (p.state !== 'parry' || p.stateTime > PARRY.window * (1 + (W(p).parryWin || 0)))) return false;
    const c = this.combat;
    p.iframes = Math.max(p.iframes, PARRY.iframes);
    p.parryCrit = true;
    p.setState('idle');
    p.anim.play('Melee_Block_Attack', { once: true, restart: true, speed: 2.4, fade: 0.04, onFinish: () => { if (p.state === 'idle') p.anim.play(p.hero.anims.idle, { fade: 0.15 }); } });
    const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z, d = Math.hypot(dx, dz) || 1;
    if (e.alive && e.repelled && !opts.noRepel) { e.repelled(dx / d, dz / d); e.stunTime = e.data.boss ? 0.5 : PARRY.stun; }
    c.text.add('Aparou!', p.position, 'crit', 3.4);
    wbOnParry(c, p); // Aparar Restaurador, Mestre Espadachim
    if (opts.proj && W(p).rDeflect && c.rap) c.rap.deflect(opts.proj, p); // Rebater: a flecha/magia volta
    if (c.rap) c.rap.onParry(p, e, opts); // bênçãos novas da Rapieira (rapkit.js)
    c.vfx.sparks(new THREE.Vector3(p.position.x + dx / d * 0.7, 1.4, p.position.z + dz / d * 0.7), 0xffe27a, 18);
    audio.play('shieldBlock', p.position.x, p.position.z, { v: 1.3 });
    c.addHitstop(0.1);
    c.shakeFor(p, 0.15);
    if (c.log) c.log({ type: 'parry' });
    return true;
  }

  // ---------- A cada quadro ----------
  update(dt) {
    const run = this.run;
    if (run && run.roomVersion !== this.room) { // sala nova: tudo volta para a mão
      this.room = run.roomVersion;
      this.clear();
      for (const p of this.combat.players) if (isRogue(p)) { this.refill(p); if (this.combat.rc) this.combat.rc.onRefill(p); } // Estoque Escondido (comum)
    }
    this.k2.tick(dt); // Kunais: segurar o ataque, fio, corrente, fantasmas
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      if (!it.owner || !this.combat.players.includes(it.owner)) { this.drop(i); continue; }
      this.combat.actor = it.owner; // Duelo: a kunai não acerta o boneco de quem jogou
      this.updateItem(it, i, dt);
    }
    this.combat.actor = null;
    this.k2.afterItems();
    for (const p of this.combat.players) this.updateHero(p, dt);
  }

  updateHero(p, dt) {
    if (!isRogue(p)) { if (p.stealthShown) this.setGhost(p, 1); return; }
    p.smokeCd = Math.max(0, (p.smokeCd || 0) - dt);
    p.smokeWarnCd = Math.max(0, (p.smokeWarnCd || 0) - dt);
    if (p.stealth > 0) { p.stealth = Math.max(0, p.stealth - dt); if (p.stealth <= 0) p.sneakCrit = false; }
    if (p.state === 'dead') p.stealth = 0;
    this.setGhost(p, (p.stealth > 0 || p.vanishT > 0) ? 0.3 + 0.08 * Math.sin(performance.now() / 70) : 1);
    // Precisão Invejável: arma brilhando em vermelho-dourado.
    if (p.ultTime > 0 && p.glowMats) for (const m of p.glowMats) { m.emissive.setRGB(1, 0.25, 0.1); m.emissiveIntensity = 0.9 + 0.5 * Math.sin(performance.now() / 90); }
    else if (p.ultGlowOn && p.glowMats) for (const m of p.glowMats) m.emissiveIntensity = 0;
    p.ultGlowOn = p.ultTime > 0;
    if (p.ultTime > 0 && p.state !== 'dead') setFlash(p.bodyMats, 0.12, 1, 0.3, 0.1);
  }

  // Invisível: o modelo fica transparente.
  setGhost(p, a) {
    const k = Math.round(a * 50) / 50;
    if (p.stealthShown === k) return;
    p.stealthShown = k;
    p.model.traverse((o) => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) { m.transparent = k < 1; m.opacity = k; m.depthWrite = k >= 1; }
    });
  }

  // Co-op: o que o Jogador 2 desenha (mesmo formato dos projéteis: id, tipo, cor, escala, x, z, y, ângulo, velocidade).
  netList(kinds) {
    return this.items.map((it) => [it.id, kinds.indexOf(it.kind), it.kind === 'kunai' ? KUNAI.color : BOLT.color, 1,
      Math.round(it.x * 100) / 100, Math.round(it.z * 100) / 100, Math.round((it.state === 'ground' ? 0.18 : it.y) * 100) / 100,
      Math.round(it.a * 100) / 100, it.state === 'fly' ? Math.round(Math.hypot(it.vx, it.vz)) : 0]);
  }
}

// Texto da munição no HUD (Jogador 1 e 2).
export function ammoInfo(p) {
  const a = p.hero && p.hero.ammo;
  if (!a) return null;
  const n = (p.ammo || []).length, best = Math.max(0, ...(p.ammo || []).map((c) => c.stack));
  return { n, max: a.max, kind: a.kind, stack: best };
}

// Jogador 2 (só desenha): deixa o Ladino transparente enquanto está invisível.
const ghostKit = { setGhost: RogueKit.prototype.setGhost };
export function ammoSmoke(p, hidden) {
  if (!p.model) return;
  ghostKit.setGhost.call(ghostKit, p, hidden ? 0.3 : 1);
}
