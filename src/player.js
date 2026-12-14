// Herói controlado pelo jogador: andar, mirar, combo, esquiva e bloqueio.
import { coopPotionRevive } from './coopbless.js';
import { capeFix } from './capefix.js';
import * as THREE from 'three';
import { SwingTrail } from './combatfx.js';
import { input } from './input.js';
import { Animator } from './animation.js';
import { makeCharacter, attachWeapon, makeFlashable, setFlash } from './characters.js';
import { baseStats } from './blessings.js';
import { audio } from './audio.js';
import { initShield, updateShield, shieldMax, shieldVisual } from './shield.js';
import { heroWith, HEROES } from './heroes.js';
import { skinHero, onSwordBlessing } from './swordskins.js';
import { applyWeaponMods } from './weaponbless.js';
import { instance } from './assets.js';
import { tickWeaponFx } from './weaponfx.js';
import { updateFlail } from './flail.js';
import { applyKit, kitReset, kitCanBlock, kitSwordGuard, kitOnGuard, kitTryPickup, kitBlockTick, kitStartDodge, kitSledTick } from './knightkit.js';
import { kit2StartDodge, kit2HorseTick, kit2TryKick } from './knightkit2.js';
import { applyAxe, axeReset, axeOnStart, axeStartDodge, axeApplyRoll, axeTryTop, axeTopTick } from './axekit.js';
import { axe3Override, axe3Last, axe3Press, axe3Run, axe3HoldCheck, axe3HoldTick, axe3Unstoppable, axe3DashTick } from './axekit3.js';
import { applyLance, lanceReset, lanceOverride, lanceOnStart, lanceStartDodge, lancePress, lanceAirTick, lanceFollow } from './lancekit.js';
import { arcStartDodge, arcReset } from './arcanekit.js';
import { eleStartDodge, eleReset, eleHoldCheck, eleBeamTick, eleSpeedMul } from './elekit.js';
import { darkHoldCheck } from './darkkit.js';
import { darkSwap } from './darkkit2.js';
import { iceStartDodge, iceSpeedMul } from './icekit.js';
import { fireStartDodge, fireHoldCheck, fireBreathTick, fireReset } from './firekit.js';
import { rogueStartDodge, rogueReset } from './roguekit.js';
import { kunaiStartDodge, kunaiReset } from './kunaikit.js';
import { clawPress, clawAirTick, clawLand, clawBeast, clawLeave, clawReset, clawLionCheck } from './clawkit.js';
import { rapStartDodge, rapStepTick, rapPress, rapHoldCheck, rapStateTick, rapReset, rapRiposte } from './rapkit.js';
import { applyRap2, rap2Reset, rap2Mul } from './rapkit2.js';
import { flail2HoldCheck, flail2Press, flail2BlockPress, flail2StartDodge, flail2StateTick, flail2Reset, flail2Invuln } from './flailkit2.js';
import { boltPlayerTick, boltPress, boltHoldCheck, boltRollShot, boltRollSave, boltRollResume, boltOverride, boltKicks, boltAbility, boltHasAbility, boltStateTick, boltReset } from './boltkit.js';
import { kcAtkMul, kcOnStart, kcDodge, kcRollWall, kcStateTick, kcInvuln } from './kckit.js';
import { mcDodge, mcReset } from './mckit.js';
import { castLegsTick } from './castlegs.js';
import { r2MoveMul, r2RollMul, r2CastMove, r2DodgeCancel, r2Override, r2JabPress, r2StartDodge, r2StepTick, r2Combo } from './r2kit.js';
import { e2AtkMul, e2MoveMul, e2Invuln, e2CanDodge, e2Reset, e2StateTick } from './e2kit.js';
import { mechOn, mechInvuln, mechPlayerTick, mechReset } from './mechkit.js';
import { thorOverride, thorNoAxe, thorStartDodge, thorReset } from './thorkit.js'; // Bênção de Odin (lendária do Machado)
import { broReset } from './brokit.js'; // Venham, Irmãos (lendária do Mangual)
import { rexOn, rexInvuln, rexPlayerTick, rexReset } from './rexkit.js'; // Velocidade Rasga-Tempo (lendária da Lança)
import { giantOnAttack, giantReset } from './giantkit.js';
import { dragonOnAttack, dragonReset } from './dragonkit.js';
import { yetiReset } from './yetikit.js';
import { applyWolf, wolfStartDodge, wolfReset, wolfAtkMul, wolfMoveMul } from './wolfkit.js'; // A Fera da Lua de Sangue (lendária das Garras)
import { balPlayerTick, balReset } from './balistakit.js'; // Balista do Cerco (lendária da Besta de Mão)
import { applySabre, sabreStartDodge, sabrePlayerTick, sabreReset } from './sabrekit.js'; // O Espadachim das Estrelas (lendária da Rapieira)
import { applyReap, reapStartDodge, reapReset } from './reapkit.js'; // O Ceifador (lendária das Duas Adagas)
import { applyPup, pupStartDodge, pupReset } from './pupkit.js'; // O Titereiro dos Corvos (lendária das Kunais)
import { applyGenie, genieStartDodge, genieReset } from './geniekit.js'; // Gênio de Fogo (lendária do Cajado de Fogo) // Coração do Inverno (lendária do Cajado de Gelo)
import { skullReset } from './skullkit.js'; // Rei Skullbone (lendária do Cajado das Trevas) // Dragão do Trovão (lendária do Cajado Elétrico)
import { grimOverride, grimStartDodge, grimReset } from './grimkit.js'; // Grimório Ancestral (lendária do Cajado Arcano) // Gigante de Aço (lendária da Manopla)
import { e1AtkMul, e1Invuln, e1CanDodge, e1HpBonus, e1Die, e1HoldCheck, e1StateTick, e1Frenzy, e1FrenzyMove } from './e1kit.js';
import { krBlockMove, krAllSides, krAtkMul, krInvuln, krBlockPress, krBlockHold, krStartDodge, krStateTick } from './krkit.js';
import { rcDodge, rcPickCombo, rcOnStart, rcAtkMul, rcMoveMul, rcReset } from './rckit.js';
import { applyFist, fistReset, fistHoldCheck, fistHoldTick, fistMeatPress, fistPress, fistAirTick } from './fistkit.js';

const NO_DODGE = new Set(['dodge', 'sled', 'horse', 'kcFly', 'kcDash', 'rooted', 'stagger', 'lanceVault', 'lanceLeap', 'fistDash', 'fistLeap', 'clawLion', 'clawRev', 'rapLunge', 'rapBow', 'rapRiposte', 'boltHook', 'flailSpin', 'flailFly', 'flailOrbit', 'flailDizzy', 'krBash', 'krSpin']);

// Quando o herói está "congelado" (troca de sala, menus) ele ignora os controles.
const NO_INPUT = {
  moveDir: (out) => out.set(0, 0, 0), attack: () => false, dodge: () => false, potion: () => false, blocking: () => false,
  interact: () => false, aimAngle: () => null, ultimate: () => false,
};

// Co-op: cor da capa do Jogador 2 (para diferenciar os dois cavaleiros).
// Clareia partes do modelo (nome da malha termina com a chave): cor × fator.
function brighten(model, map) {
  if (!map) return;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const k = Object.keys(map).find((n) => o.name.endsWith(n));
    if (k) o.material.color.multiplyScalar(map[k]);
  });
}

export function tintCape(model, color) {
  model.traverse((o) => {
    if (!o.isMesh || !/cape/i.test(o.name)) return;
    const m = o.material.clone();
    m.map = null;
    m.color = new THREE.Color(color);
    o.material = m;
  });
}

const tmpMove = new THREE.Vector3();
const tmpAim = new THREE.Vector3();
const tmpScale = new THREE.Vector3();
// Ponta da espada (sword_1handed): 1,41 do cabo no eixo +Y do modelo (outras armas: weapons.right.tip).
const WEAPON_TIP_Y = 1.41;

function angleTo(dx, dz) { return Math.atan2(dx, dz); }
function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// Textura da barreira mágica: grade de hexágonos claros.
let wallTex = null;
function makeMagicWall() {
  if (!wallTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 3;
    const r = 16, h = r * Math.sqrt(3);
    for (let row = -1; row < 6; row++) for (let col = -1; col < 6; col++) {
      const x = col * r * 3 + (row % 2 ? r * 1.5 : 0), y = row * h / 2;
      g.beginPath();
      for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.stroke();
    }
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.45)'); grad.addColorStop(1, 'rgba(255,255,255,0.15)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    wallTex = new THREE.CanvasTexture(c);
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(4, 2);
  }
  const mat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0x7fc8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const arc = THREE.MathUtils.degToRad(150);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 32, 1, true, -arc / 2, arc), mat);
  m.position.y = 1.3;
  const g = new THREE.Group();
  g.add(m);
  // Arco brilhante no chão (dá para ver a barreira mesmo de longe).
  const base = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.75, 32, 1, -Math.PI / 2 - arc / 2, arc), mat);
  base.rotation.x = -Math.PI / 2; base.position.y = 0.12;
  g.add(base);
  g.visible = false;
  g.userData = { mat, k: 0, hit: 0, t: 0 };
  return g;
}

const aimTmp = { v: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), pq: new THREE.Quaternion() };

export class Player {
  // opts: { input (de onde vêm os comandos; padrão = teclado/mouse/controle deste PC), cape (cor da capa), id (1 ou 2) }
  constructor(hero, opts = {}) {
    this.heroId = hero.id || 'knight';
    this.hero = heroWith(this.heroId, opts.weapon);
    this.id = opts.id || 1;
    this.input = opts.input || input;
    this.remote = !!opts.input;   // Jogador 2 no computador do anfitrião (comandos chegam pela rede)
    const { group, model } = makeCharacter(hero.model);
    this.group = group;
    this.model = model;
    this.cape = opts.cape;
    if (opts.cape) tintCape(model, opts.cape);
    this.gold = 0;
    this.choosing = false;     // escolhendo uma bênção (co-op: o jogo não pausa)
    this.ux = null;            // avisos só para a tela deste jogador (vinheta, tremida, sem ouro...)
    this.bodyMats = makeFlashable(model).mats; // para piscar em vermelho ao apanhar
    brighten(model, this.hero.brighten);
    capeFix(model); // calcanhar não atravessa a capa (capefix.js)
    this.glow = 0;
    this.attachArms();
    hero = this.hero;
    this.anim = new Animator(model);
    this.position = group.position;
    this.facing = 0;          // ângulo em y
    this.state = 'idle';      // idle | run | attack | dodge | block
    this.stateTime = 0;
    this.combo = 0;
    this.queued = false;
    this.hitDone = false;
    this.dodgeDir = new THREE.Vector3();
    this.dodgeCooldown = 0;
    this.iframes = 0;         // invencível por um tempo depois de apanhar
    this.vel = new THREE.Vector3(); // empurrão recebido
    this.hurtFlash = 0;
    this.stats = baseStats();  // atributos mudados pelas bênçãos
    this.blessings = {};       // id -> quantas vezes pegou
    this.frozen = false;
    this.noPotion = false;     // perto de algo para interagir: Y do controle interage em vez de beber
    this.hp = hero.maxHp;
    this.potions = hero.potions;
    this.ult = 0; this.ultTime = 0;  // ultimate (ultimate.js)
    this.onDeath = null;      // chamado quando a vida chega a zero
    this.onHeal = null;       // (player, quanto curou)
    this.onPotionFail = null; // sem poção ou vida cheia
    this.onHit = null;        // chamado no momento do golpe: (player, golpe)
    this.onDodge = null;      // chamado no começo e no fim do rolamento: (player, 'start'|'end')
    this.anim.play(hero.anims.idle);
    initShield(this, this.shieldMesh);
  }

  // Põe nas mãos as armas do herói atual (arma na direita; escudo na esquerda, se tiver).
  attachArms() {
    const ws = this.hero.weapons;
    this.weapon = ws.right ? attachWeapon(this.model, 'handslot.r', ws.right) : null;
    this.weaponModel = ws.right ? ws.right.model : null;
    this.glowMats = [];
    if (this.weapon) {
      // Material próprio da arma (para brilhar sem afetar outras peças).
      this.weapon.traverse((o) => {
        if (o.isMesh && !o.userData.fxPart) {
          const base = o.material.userData.glowBase;
          o.material = o.material.clone();
          o.material.userData.glowBase = base;
          this.glowMats.push(o.material);
        }
      });
    }
    const left = ws.left ? attachWeapon(this.model, 'handslot.l', ws.left) : null;
    // Sem escudo (Ladino): a peça da mão esquerda é uma arma (adaga, garra), não gasta nem some.
    this.offhand = this.hero.noShield ? left : null;
    this.shieldMesh = this.hero.noShield ? null : left;
    // Garras: guardam a rotação normal para voltar depois de apontar para o inimigo.
    this.aimParts = [[this.weapon, ws.right], [left, ws.left]].filter(([o, c]) => o && c && c.aim).map(([o]) => ({ o, rest: o.quaternion.clone() }));
    this.aimW = 0;
  }

  get weaponId() { return this.hero.weaponId; }

  // Troca de herói (Taverna): outro modelo, outras armas e animações. Mantém posição, ouro e bênçãos.
  setHero(heroId, wid) {
    if (!HEROES[heroId]) return false;
    if (heroId === this.heroId) return this.setWeapon(wid || this.hero.weaponId);
    mechReset(this);
    thorReset(this);
    broReset(this);
    rexReset(this);
    giantReset(this);
    dragonReset(this); skullReset(this); yetiReset(this); genieReset(this); reapReset(this); pupReset(this); wolfReset(this); sabreReset(this); balReset(this);
    grimReset(this);
    this.group.remove(this.model);
    if (this.wall) { this.group.remove(this.wall); this.wall = null; }
    kitReset(this);
    axeReset(this);
    lanceReset(this);
    fistReset(this);
    arcReset(this);
    eleReset(this);
    fireReset(this); rogueReset(this); kunaiReset(this); clawReset(this); rapReset(this); rap2Reset(this); flail2Reset(this); boltReset(this);
    this.heroId = heroId;
    this.hero = skinHero(this, applyWeaponMods(heroWith(heroId, wid), this.stats.w));
    const model = instance(this.hero.model);
    model.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    this.group.add(model);
    this.model = model;
    if (this.cape) tintCape(model, this.cape);
    this.bodyMats = makeFlashable(model).mats;
    brighten(model, this.hero.brighten);
    capeFix(model); // calcanhar não atravessa a capa (capefix.js)
    this.glow = 0;
    this.attachArms();
    this.anim = new Animator(model);
    initShield(this, this.shieldMesh);
    applyKit(this);
    applyAxe(this);
    applyLance(this);
    applyFist(this);
    applyRap2(this); // Rapieira: Pistola de Pederneira (4º golpe)
    applyGenie(this); // Gênio de Fogo: 4º golpe que explode a sala
    applyReap(this); // O Ceifador: foice (arco enorme)
    applyWolf(this); // A Fera da Lua de Sangue: garras em leque, todo golpe sangra
    applySabre(this); // O Espadachim das Estrelas: lâmina de energia (todos os golpes críticos)
    applyPup(this); // O Titereiro dos Corvos: corvos no lugar das kunais
    this.syncWeaponSize(this.stats.rangeMul);
    this.combo = 0;
    this.refillAmmo();
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    if (this.state !== 'dead') this.setState('idle');
    this.anim.play(this.hero.anims.idle, { fade: 0, restart: true });
    return true;
  }

  // Barreira mágica da Maga (o "escudo" dela): arco brilhante na frente, só aparece bloqueando.
  updateWall(dt) {
    if (!this.hero.block.wall) return;
    if (!this.wall) { this.wall = makeMagicWall(); this.group.add(this.wall); }
    const on = this.state === 'block' && this.shield > 0;
    const w = this.wall, u = w.userData;
    u.k += ((on ? 1 : 0) - u.k) * Math.min(1, dt * 14);
    u.hit = Math.max(0, u.hit - dt * 4);
    u.t += dt;
    w.visible = u.k > 0.02;
    if (!w.visible) return;
    const wear = Math.max(0, this.shield) / Math.max(1, shieldMax(this));
    u.mat.color.setHex(0x7fc8ff).lerp(new THREE.Color(0xff5a7a), (1 - wear) * 0.7);
    u.mat.opacity = u.k * (0.5 + 0.4 * wear + 0.08 * Math.sin(u.t * 9)) + u.hit * 0.6;
    u.mat.map.offset.y = -u.t * 0.25;
    w.scale.set(0.85 + 0.15 * u.k, u.k, 0.85 + 0.15 * u.k);
  }

  // Troca de arma (Taverna). Mantém vida, bênçãos e ouro.
  setWeapon(wid) {
    if (!wid || wid === this.hero.weaponId) return false;
    mechReset(this);
    thorReset(this);
    broReset(this);
    rexReset(this);
    giantReset(this);
    dragonReset(this); skullReset(this); yetiReset(this); genieReset(this); reapReset(this); pupReset(this); wolfReset(this); sabreReset(this); balReset(this);
    grimReset(this);
    kitReset(this);
    axeReset(this);
    lanceReset(this);
    fistReset(this);
    arcReset(this);
    eleReset(this);
    fireReset(this); rogueReset(this); kunaiReset(this); clawReset(this); rapReset(this); rap2Reset(this); flail2Reset(this); boltReset(this);
    for (const m of [this.weapon, this.shieldMesh, this.offhand]) if (m && m.parent) m.parent.remove(m);
    this.hero = skinHero(this, applyWeaponMods(heroWith(this.heroId, wid), this.stats.w));
    this.glow = 0;
    this.attachArms();
    initShield(this, this.shieldMesh);
    if (this.kit) this.kit.swapMesh = null;
    applyKit(this);
    applyAxe(this);
    applyLance(this);
    applyFist(this);
    applyRap2(this); // Rapieira: Pistola de Pederneira (4º golpe)
    applyGenie(this); // Gênio de Fogo: 4º golpe que explode a sala
    applyReap(this); // O Ceifador: foice (arco enorme)
    applyWolf(this); // A Fera da Lua de Sangue: garras em leque, todo golpe sangra
    applySabre(this); // O Espadachim das Estrelas: lâmina de energia (todos os golpes críticos)
    applyPup(this); // O Titereiro dos Corvos: corvos no lugar das kunais
    this.syncWeaponSize(this.stats.rangeMul);
    this.combo = 0;
    this.refillAmmo();
    if (this.state === 'idle' || this.state === 'run' || this.state === 'attack' || this.state === 'block') {
      this.setState('idle');
      this.anim.play(this.hero.anims.idle, { fade: 0.15, restart: true });
    }
    return true;
  }

  setState(s) { this.state = s; this.stateTime = 0; if (s !== 'attack') { this.xstep = null; this.guardAtk = false; this.counterInv = false; this.maestry = false; } }

  // Dá para levantar a guarda agora? (escudo inteiro e na mão; Mãos Trocadas: a espada na mão)
  canGuard() { return !this.hero.noShield && kitCanBlock(this) && this.shield > 0; }

  // Munição (Kunais/Besta do Ladino): cheia. O que estava no chão some (rogue.js cuida disso pelo onRefill).
  refillAmmo() {
    const a = this.hero.ammo;
    if (this.onRefill) this.onRefill(this);
    else this.ammo = a ? Array.from({ length: a.max }, () => ({ stack: 0, keep: 0 })) : [];
  }

  get spectralReady() { return this.stats.spectral && this.spectralCd <= 0 && this.state !== 'dead'; }
  updateSpectral(dt) {
    if (!this.spectralGlow) {
      this.spectralGlow = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 40),
        new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      this.spectralGlow.rotation.x = -Math.PI / 2;
      this.spectralGlow.position.y = 0.12;
      this.group.add(this.spectralGlow);
    }
    const target = this.spectralReady || this.potionGuard ? 0.55 + 0.2 * Math.sin(performance.now() / 200) : 0;
    const m = this.spectralGlow.material;
    m.opacity += (target - m.opacity) * Math.min(1, dt * 8);
    this.spectralGlow.visible = m.opacity > 0.01;
  }

  get maxHp() { return this.sharedMax || this.rawMaxHp; } // co-op: Vida Partilhada (uma vida só)
  get rawMaxHp() { return Math.max(10, Math.round(this.hero.maxHp * (this.stats.hpMul || 1)) + this.stats.bonusHp + (this.rapCrown ? 30 : 0) + e1HpBonus(this)); } // Sangue de Gigante (Machado) // Xeque-Mate (Rapieira): coroa +30
  // Ultimate: quantos inimigos derrotados enchem a barra (Pacto do Ceifador: 6).
  get ultNeed() { return Math.max(3, this.stats.ultNeed || 10); }
  // Bênçãos com efeito por tempo/condição (M4).
  get lowHp() { return this.hp < this.maxHp * 0.4; }
  // Reflexo: +30% durante o combo depois de escapar rolando. Fúria Desesperada: +30% com pouca vida.
  get atkSpeed() { return (this.maestry ? 2 : 1) * (this.stats.attackSpeed + (this.reflexCombo === 'active' ? 0.3 : 0) + (this.stats.fury && this.lowHp ? 0.3 : 0) + (this.hasteT > 0 ? (this.stats.w.critHaste || 0) : 0) + (this.surgeT > 0 ? 1 : 0) + (this.coopRage ? 0.5 : 0)) * rap2Mul(this) * kcAtkMul(this) * rcAtkMul(this) * krAtkMul(this) * e1AtkMul(this) * e2AtkMul(this) * wolfAtkMul(this); } // Lua Cheia (Garras, épica) // Levante / Sangue de Gigante / Lenhador Obstinado (épicas) // Maestria (Machado): golpe 2× mais rápido // Embalo / Campeão / Esquiva Pesada (comuns do Cavaleiro)
  get moveMul() { return this.stats.speedMul * (this.coopRage ? 1.5 : 1) * (this.bannerBoost || 1) * eleSpeedMul(this) * iceSpeedMul(this) * (this.clawScentMul || 1) * rap2Mul(this) * rcMoveMul(this) * r2MoveMul(this) * e2MoveMul(this) * wolfMoveMul(this) * (this.curseT > 0 ? 0.55 : 1); } // curseT: maldição do Grimório Flutuante (andar 2) // Lua Cheia (Garras, épica) // Leveza (Rapieira, rara) // Faro de Sangue (Garras) // Estandarte de Guerra (Lança)
  get ctl() { return this.frozen || this.choosing ? NO_INPUT : this.input; }

  heal(n) {
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    return this.hp - before;
  }

  addBlessing(b) {
    this.blessings[b.id] = (this.blessings[b.id] || 0) + 1;
    b.apply(this.stats, this);
    onSwordBlessing(this, b); // bênção que traz espada nova: já troca (swordskins.js)
    if (b.weapon) this.rebuildHero(); // bênção exclusiva da arma: muda os dados dos golpes
    if (this.hp > this.maxHp) this.hp = this.maxHp; // bênção arriscada pode tirar vida máxima
    this.syncWeaponSize();
  }

  // Refaz os dados do herói (mesma arma) com as bênçãos da arma. Não troca modelos.
  rebuildHero() {
    this.hero = skinHero(this, applyWeaponMods(heroWith(this.heroId, this.hero.weaponId), this.stats.w));
    applyKit(this); // Espada e Escudo: combo conforme o que está na mão (knightkit.js)
    applyAxe(this); // Machado: Arremesso Mortal (4º golpe)
    applyLance(this); // Lança: golpe forte que arremessa / Âncora; socos sem a lança
    applyFist(this); // Manopla: Arremesso, Suplex, Soco Sísmico, Punho Foguete
    applyRap2(this); // Rapieira: Pistola de Pederneira (4º golpe)
    applyGenie(this); // Gênio de Fogo: 4º golpe que explode a sala
    applyReap(this); // O Ceifador: foice (arco enorme)
    applyWolf(this); // A Fera da Lua de Sangue: garras em leque, todo golpe sangra
    applySabre(this); // O Espadachim das Estrelas: lâmina de energia (todos os golpes críticos)
    applyPup(this); // O Titereiro dos Corvos: corvos no lugar das kunais
    if (this.combo >= this.hero.combo.length) this.combo = 0;
    this.refreshSword(); // espada das bênçãos (swordskins.js): troca o modelo se mudou
  }

  // Pausa: escolhe outra espada liberada (id de SWORD_SKINS).
  setSwordSkin(id) {
    this.swordSkin = id;
    this.hero = skinHero(this, { ...this.hero, weapons: heroWith(this.heroId, this.hero.weaponId).weapons });
    this.refreshSword();
  }

  // Troca só a malha da espada na mão (mantém mão, visibilidade, Mãos Trocadas e tamanho da Lâmina Longa).
  refreshSword() {
    const right = this.hero.weapons && this.hero.weapons.right;
    const old = this.weapon;
    if (!right || !old || !old.parent || right.model === this.weaponModel || right.flail) return;
    let w;
    try { w = attachWeapon(this.model, 'handslot.r', right); } catch (e) { return; }
    old.parent.add(w);
    w.position.copy(old.position); w.rotation.copy(old.rotation);
    w.visible = old.visible;
    old.parent.remove(old);
    this.weapon = w;
    this.weaponModel = right.model;
    this.glowMats = [];
    w.traverse((o) => {
      if (o.isMesh && !o.userData.fxPart) {
        const base = o.material.userData.glowBase;
        o.material = o.material.clone();
        o.material.userData.glowBase = base;
        this.glowMats.push(o.material);
      }
    });
    if (this.kit && this.kit.swapMesh === old) this.kit.swapMesh = w;
    if (this.aimParts) this.aimParts = this.aimParts.filter((a) => a.o !== old);
    this.syncWeaponSize(this.weaponMul || this.stats.rangeMul);
    const g = this.glow || 0; this.glow = -1; this.setGlow(g);
  }

  // Lâmina Longa: a espada cresce junto com o alcance do golpe. A lâmina aponta para +Y no modelo;
  // a ponta avança exatamente o que o alcance ganhou (attackRange × bônus), um pouco mais grossa também.
  syncWeaponSize(mul = this.stats.rangeMul) {
    if (!this.weapon) return;
    const extra = this.hero.caster ? 0 : this.hero.attackRange * (mul - 1); // Maga: a magia vai mais longe, o cajado não cresce
    const bone = this.weapon.parent;
    const ws = bone ? bone.getWorldScale(tmpScale).x / (this.group.scale.x || 1) : 1;
    const right = this.hero.weapons.right || {};
    const base = right.scale || 1;
    const sy = 1 + extra / ((right.tip || WEAPON_TIP_Y) * base * (ws || 1));
    const sxz = 1 + (sy - 1) * 0.35;
    if (right.flail) this.weapon.scale.setScalar(base * sy); // mangual: cresce inteiro (a corrente também)
    else this.weapon.scale.set(base * sxz, base * sy, base * sxz);
    this.weaponMul = mul;
  }

  // Coloca o herói na entrada de uma sala nova (sem mexer na vida nem nas bênçãos).
  placeAt(x, z, facing = Math.PI) {
    this.position.set(x, 0, z);
    this.vel.set(0, 0, 0);
    this.facing = facing;
    this.group.rotation.y = facing;
    this.combo = 0;
    this.clearRoll();
    this.setGlow(0);
    if (mechOn(this) || rexOn(this)) return; // Forma Final / T-Rex: o Cavaleiro continua montado
    if (this.state !== 'dead') { this.setState('idle'); this.anim.play(this.hero.anims.idle, { fade: 0, restart: true }); }
  }

  // ultTime: só a Fortaleza Dourada (Cavaleiro) deixa invulnerável. stealth: bomba de fumaça do Ladino.
  get invulnerable() { return this.state === 'dodge' || this.state === 'sled' || this.state === 'horse' || this.iframes > 0 || (this.ultTime > 0 && this.heroId === 'knight') || this.stealth > 0 || this.vanishT > 0 || this.state === 'dead' || this.state === 'cine' || (this.counterInv && this.state === 'attack') || this.state === 'lanceVault' || this.state === 'lanceLeap' || this.state === 'fistDash' || this.state === 'fistLeap' || this.state === 'fistKick' || this.state === 'clawLion' || this.state === 'clawRev' || this.state === 'clawMount' || this.clawBeastT > 0 || flail2Invuln(this) || kcInvuln(this) || krInvuln(this) || e1Invuln(this) || e2Invuln(this) || mechInvuln(this) || rexInvuln(this); } // Sniper / Destruição (Ladino, épicas) // Lenhador Obstinado / Meteoro (épicas) // Reflexo (Mangual): contra-ataque sem levar dano

  // Cena (morte do Rei Skullbone): sem controle e sem levar dano; quem mexe no herói é a cena.
  enterCine() {
    if (this.state === 'dead') return;
    this.combo = 0;
    this.clearRoll();
    this.setGlow(0);
    this.vel.set(0, 0, 0);
    this.backToBack = false;
    this.setState('cine');
  }
  exitCine() {
    this.position.y = 0;
    if (this.state !== 'cine') return;
    this.iframes = 0.6;
    this.setState('idle');
    this.anim.play(this.hero.anims.idle, { fade: 0.2 });
  }

  // O escudo protege de um ataque vindo de (x, z)?
  // Barreira da Maga: rebate um projétil vindo de (x, z)? (Barreira Total = de qualquer lado)
  reflects(x, z) {
    if (!this.hero.block || !this.hero.block.reflect || this.state !== 'block' || this.shield <= 0) return false;
    return this.stats.reflectArc >= 360 || this.blocksFrom(x, z);
  }

  blocksFrom(x, z) {
    if (this.state !== 'block' && !(this.guardAtk && this.state === 'attack')) return false; // Equilíbrio (Mangual): ataca defendendo
    if (this.backToBack) return true; // co-op: de costas com o parceiro, os dois cobrem todos os lados
    if (krAllSides(this)) return true; // Guarda Total (Espada, rara): bloqueia de qualquer lado
    const ang = Math.atan2(x - this.position.x, z - this.position.z) - this.facing;
    return Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang))) <= THREE.MathUtils.degToRad(this.hero.block.arc / 2);
  }

  blockedHit(dmg, nx, nz) {
    this.hp -= dmg;
    if (this.wall) this.wall.userData.hit = 1;
    audio.play('shieldBlock', this.position.x, this.position.z);
    this.vel.set(nx, 0, nz).multiplyScalar(3);
    const h = this.hero;
    if (this.state !== 'attack') { // Equilíbrio: defendeu no meio do golpe, o golpe continua
      this.anim.play(h.anims.blockHit, {
        once: true, speed: 2.4, fade: 0.05, restart: true,
        onFinish: () => { if (this.state === 'block') this.anim.play(h.anims.blocking, { fade: 0.1 }); },
      });
    }
    if (this.hp <= 0) this.die();
  }

  hurt(dmg, nx, nz, push) {
    const h = this.hero;
    this.hp -= dmg;
    this.perfectStacks = 0; // Perfect: tomou dano, a contagem recomeça
    audio.play('hurt', this.position.x, this.position.z);
    this.hurtFlash = 1;
    if (axe3Unstoppable(this)) { // Imparável: apanha sem parar o golpe
      if (this.hp <= 0) { this.die(); return; }
      this.iframes = Math.max(this.iframes, 0.25);
      return;
    }
    if (this.state === 'rooted') {
      // Preso no círculo: apanha sem sair do lugar.
      if (this.hp <= 0) { this.rootTime = 0; this.die(); return; }
      this.iframes = h.hurt.iframes;
      return;
    }
    this.vel.set(nx, 0, nz).multiplyScalar(push ?? h.hurt.push);
    this.combo = 0;
    this.clearRoll(); // atingido no meio do rolamento (giro do Guardião enfurecido)
    this.setGlow(0);
    if (this.hp <= 0) { this.die(); return; }
    if (clawLand(this, Math.atan2(-nx, -nz))) return; // Cair de Pé (Garras): não fica atordoado e já ataca
    this.iframes = h.hurt.iframes;
    this.setState('hurt');
    this.anim.play(h.anims.hit, { once: true, speed: 1.6, fade: 0.05, restart: true });
  }

  // Escudo do Guerreiro rebateu o golpe: o herói é jogado para trás e fica sem defesa por "time" segundos.
  // (nx, nz) = direção do herói para o esqueleto.
  staggerBack(nx, nz, time, push) {
    if (this.state === 'dead' || this.state === 'rooted' || this.state === 'cine' || axe3Unstoppable(this)) return false;
    if (clawLand(this, Math.atan2(nx, nz))) return false; // Cair de Pé (Garras)
    this.combo = 0;
    this.clearRoll();
    this.setGlow(0);
    this.vel.set(-nx, 0, -nz).multiplyScalar(push);
    this.staggerTime = time;
    this.setState('stagger');
    this.anim.play(this.hero.anims.hit, { once: true, speed: 1.1, fade: 0.05, restart: true });
    return true;
  }

  // Círculo do Guardião: fica imóvel e sem defesa (não anda, não ataca, não rola, não bloqueia).
  // kind = 'grab': agarrado por um Lacaio (pisca em vermelho em vez de roxo).
  root(t, kind = 'circle') {
    if (this.state === 'dead') return;
    this.rootTime = t;
    this.rootKind = kind;
    this.combo = 0;
    this.clearRoll();
    this.setGlow(0);
    this.vel.set(0, 0, 0);
    this.setState('rooted');
    this.anim.play(this.hero.anims.hit, { once: true, speed: 0.5, fade: 0.05, restart: true });
  }

  die() {
    if (this.duelSpare && this.duelSpare(this)) return; // Sala do Duelo: perder o duelo não mata (run.duelLost)
    if (!this.e1Dying && e1Die(this)) return; // Levante (Manopla, épica): tela preta e o botão de ataque
    if (this.stats.phoenix > 0) {
      // Coração de Fênix: volta com metade da vida.
      this.stats.phoenix--;
      this.blessings.fenix = 0;
      this.hp = Math.round(this.maxHp / 2);
      this.iframes = 3; // invencível por 3 s
      this.setState('hurt');
      if (this.onRevive) this.onRevive(this);
      return;
    }
    this.hp = 0;
    this.clearRoll();
    clawLeave(this); // Montaria (Garras): cai das costas
    this.setState('dead');
    audio.play('heroDeath', this.position.x, this.position.z);
    this.anim.play(this.hero.anims.death, { once: true, fade: 0.1, restart: true });
    if (this.onDeath) this.onDeath(this);
  }

  // Co-op: a sala de descanso traz o parceiro caído de volta com a vida cheia.
  revive() {
    this.hp = this.maxHp;
    this.iframes = 1.5;
    this.vel.set(0, 0, 0);
    this.clearRoll();
    this.group.visible = true;
    setFlash(this.bodyMats, 0);
    this.setState('idle');
    this.anim.play(this.hero.anims.idle, { fade: 0.2, restart: true });
  }

  tryDrink() {
    if (this.restRoom) { if (this.onRestPotion) this.onRestPotion(this); return false; } // sala de descanso: sem poção
    const full = this.hp >= this.maxHp && !(this.canShareHeal && this.canShareHeal(this));
    if (this.potions <= 0 || full) { if (this.onPotionFail) this.onPotionFail(this); return false; }
    this.setState('drink');
    this.drank = false;
    this.anim.play(this.hero.anims.drink, { once: true, speed: 1.8, fade: 0.1, restart: true });
    return true;
  }

  reset(x, z) {
    this.position.set(x, 0, z);
    this.hp = this.maxHp;
    this.potions = this.hero.potions;
    this.stats = baseStats();
    this.blessings = {};
    kitReset(this);
    axeReset(this);
    lanceReset(this);
    fistReset(this);
    arcReset(this);
    eleReset(this);
    fireReset(this); rogueReset(this); kunaiReset(this); clawReset(this); rapReset(this); rap2Reset(this); flail2Reset(this); boltReset(this);
    this.rebuildHero(); // sem bênçãos de arma
    this.hasteT = 0; this.wbDodgeT = 0; this.rampT = 0; this.rampStacks = 0; this.wbHealCd = 0;
    this.kcs = null; this.kcFly = null; this.krs = null; this.krFly = null; this.r2s = null; this.r2Step = null; this.e1s = null; this.e1Dying = false; if (this.model) { this.model.scale.setScalar(1); this.model.position.y = 0; this.model.visible = true; } // épicas, lote 1 (e1kit.js) // raras, lote 2 (r2kit.js) // raras do Cavaleiro (krkit.js) // comuns do Cavaleiro (kckit.js)
    e2Reset(this); // épicas, lote 2 (e2kit.js): crânio, mira, fera
    mechReset(this); // Forma Final (lendária): tira o robô e libera de novo para a próxima partida
    thorReset(this); // Bênção de Odin (lendária do Machado): volta a ser o Cavaleiro normal
    broReset(this); // Venham, Irmãos (lendária do Mangual)
    rexReset(this); // Velocidade Rasga-Tempo (lendária da Lança): tira o T-Rex
    giantReset(this); // Gigante de Aço (lendária da Manopla): tira o robô
    dragonReset(this); skullReset(this); yetiReset(this); genieReset(this); reapReset(this); pupReset(this); wolfReset(this); sabreReset(this); balReset(this); // Dragão do Trovão (lendária do Cajado Elétrico): tira o dragão
    grimReset(this); // Grimório Ancestral (lendária do Cajado Arcano): tira o livro, devolve o cajado
    mcReset(this); // comuns da Maga (mckit.js)
    rcReset(this); // comuns do Ladino (rckit.js)
    this.syncWeaponSize(1);
    this.frozen = false;
    this.choosing = false;
    this.gold = 0;
    this.group.visible = true;
    this.hp = this.maxHp;
    this.iframes = 0; this.vel.set(0, 0, 0); this.hurtFlash = 0; this.combo = 0;
    this.reflexTime = 0; this.counterReady = false; this.spectralCd = 0; this.backToBack = false;
    this.reflexCombo = false; this.potionGuard = false; this.dodgeUltCd = 0; this.perfectStacks = 0; this.openerReady = false; this.openerLive = false; this.openerUsed = false;
    this.powerLeft = 0; this.powerActive = false;
    this.ult = 0; this.ultTime = 0; this.ultCasting = false;
    this.stealth = 0; this.smokeCd = 0; this.sneakCrit = false; this.parryCrit = false; this.parryCd = 0;
    this.refillAmmo();
    this.shield = shieldMax(this); this.forgeT = 0; shieldVisual(this);
    this.facing = Math.PI;
    this.clearRoll();
    this.setGlow(0);
    setFlash(this.bodyMats, 0);
    this.setState('idle');
    this.anim.play(this.hero.anims.idle, { fade: 0, restart: true });
  }

  aimAngle(camera) {
    const a = this.ctl.aimAngle(camera, this.position);
    return a === null ? this.facing : a;
  }

  // xs = golpe especial fora do combo (Machado: ombrada, cabo; socos sem o machado).
  startAttack(camera, xs = null) {
    // Sem munição (Kunais/Besta): não arremessa.
    if (this.hero.ammo && !(this.ammo && this.ammo.length) && !boltKicks(this)) { // Besta Montada: chuta sem virote
      this.combo = 0; this.queued = false;
      if (this.onNoAmmo) this.onNoAmmo(this);
      if (this.state === 'attack' || this.state === 'dodge') { this.setState('idle'); this.anim.play(this.hero.anims.idle, { fade: 0.15 }); }
      return false;
    }
    // Bênção de Odin: o machado está voando (volta sozinho); não dá para golpear sem ele.
    if (thorNoAxe(this) && !xs) {
      this.combo = 0; this.queued = false;
      if (this.state === 'attack' || this.state === 'dodge') { this.setState('idle'); this.anim.play(this.hero.anims.idle, { fade: 0.15 }); }
      return false;
    }
    // Saiu da fumaça atacando: volta a aparecer (o golpe sai crítico: sneakCrit).
    if (this.stealth > 0) this.stealth = 0;
    const prev = this.state;
    this.counterInv = false;
    this.maestry = !!this.maestryNext; this.maestryNext = false; // Maestria vale só para este golpe
    this.setState('attack');
    this.xstep = xs || grimOverride(this) || thorOverride(this, camera) || axe3Override(this) || lanceOverride(this) || boltOverride(this) || r2Override(this); // Proficiência (Duas Adagas): arremesso / socos // Besta: chutes (torre montada) / tiro da Recarga Perfeita
    if (!this.xstep) rcPickCombo(this); // Dança Curta (Duas Adagas, comum): o 5º golpe vira o golpe forte
    const step = this.xstep || this.hero.combo[this.combo];
    if (this.combo === 0) this.newCombo();
    kcOnStart(this, step); // comuns do Cavaleiro: Embalo do Lenhador, Esquiva Pesada
    this.axeFresh = !xs && (prev === 'idle' || prev === 'run'); // Arrastar a Lâmina / Machado como Escudo
    this.queued = false;
    this.hitDone = false;
    if (!this.frozen && !step.keepFacing) this.facing = this.aimAngle(camera);
    audio.play(step.heavy ? 'swingHeavy' : 'swing', this.position.x, this.position.z);
    rcOnStart(this, step); // comuns do Ladino: Salto Felino, Cheiro de Sangue, Coleta Ligeira (velocidade deste golpe)
    this.anim.play(step.clip, { once: true, speed: step.speed * this.atkSpeed, restart: true, fade: 0.05 }); // golpe aparece mais rápido (era 0,08)
    axeOnStart(this, step); // Giro Voraz
    lanceOnStart(this, step); // Âncora
    giantOnAttack(this); // Gigante de Aço: o robô copia o golpe
    dragonOnAttack(this); // Dragão do Trovão: passada pela sala na direção da mira
  }

  // Começo de um combo novo: Reflexo (vale para 1 combo) e Poder Acumulado (2 combos depois da ultimate).
  newCombo() {
    if (this.openerLive) { this.openerReady = false; this.openerLive = false; this.openerUsed = true; } // Quebra-Gelo: o combo que acertou acabou
    this.reflexCombo = this.reflexCombo === 'armed' ? 'active' : false;
    if (this.powerLeft > 0) { this.powerLeft--; this.powerActive = true; } else this.powerActive = false;
  }

  // Estados em que rolar é possível (sem contar a recarga). Também vai para a tela do Jogador 2 (coop.predInfo).
  canDodgeNow() {
    return !this.axeAway && !NO_DODGE.has(this.state) && this.state !== 'dead' && this.state !== 'cine' && !this.frozen && !this.choosing && e1CanDodge(this) && e2CanDodge(this) && !mechOn(this) && !rexOn(this); // Forma Final: o robô não rola; o T-Rex também não
  }

  startDodge() {
    const h = this.hero;
    boltRollSave(this); // Tiro Acrobático (Besta): guarda quanto do disparo já armou
    clawLeave(this); // Montaria (Garras): rolar pula das costas do inimigo
    if (grimStartDodge(this)) return; // Grimório Ancestral: o rolamento vira teleporte
    if (wolfStartDodge(this)) return; // A Fera da Lua de Sangue: bote
    if (sabreStartDodge(this)) return; // O Espadachim das Estrelas: liga a mochila-foguete
    if (reapStartDodge(this)) return; // O Ceifador: névoa que atravessa e corta
    if (pupStartDodge(this)) return; // O Titereiro dos Corvos: revoada
    if (genieStartDodge(this)) return; // Gênio de Fogo: teleporte em chamas
    if (thorStartDodge(this)) return; // Bênção de Odin: o rolamento vira um raio instantâneo
    if (r2StartDodge(this)) return; // Gingado (Manopla, rara): passinho lateral que guarda o combo
    if (krStartDodge(this)) return; // Investida de Escudo (Espada, rara): rolar bloqueando vira avanço com o escudo
    if (kit2StartDodge(this)) return; // Cavalo Fantasma: galopa em vez de rolar
    if (kitStartDodge(this)) return; // Trenó de Escudo: desliza em vez de rolar
    if (lanceStartDodge(this)) return; // Salto com Vara: pula por cima do inimigo
    if (flail2StartDodge(this)) return; // Bola de Canhão (Mangual): joga a bola e é puxado até ela
    if (arcStartDodge(this)) return; // Piscar (Cajado Arcano): teletransporte
    if (eleStartDodge(this)) return; // Passo Relâmpago (Cajado Elétrico): avanço em forma de raio
    darkSwap(this); // Troca Sombria (Cajado das Trevas): troca de lugar com o morto-vivo mais perto e rola de lá
    iceStartDodge(this); // Neblina (Cajado de Gelo)
    fireStartDodge(this); // Voo da Fênix (Cajado de Fogo)
    if (rapStartDodge(this)) return; // Passo de Esgrima (Rapieira): passo curto para trás/para o lado
    if (rogueStartDodge(this)) return; // Duas Adagas: Bomba de Fumaça / Passo das Sombras (vira teleporte)
    if (kunaiStartDodge(this)) return; // Kunais: Relâmpago Amarelo / Troca de Lugar (vira teleporte); Mãos Vazias (rola o dobro)
    this.ctl.moveDir(this.dodgeDir);
    if (this.dodgeDir.lengthSq() === 0) this.dodgeDir.set(Math.sin(this.facing), 0, Math.cos(this.facing));
    else this.dodgeDir.normalize();
    this.facing = angleTo(this.dodgeDir.x, this.dodgeDir.z);
    this.setState('dodge');
    this.combo = 0;
    if (this.rollHits) this.rollHits.clear(); // Saque Rápido: cada rolamento acerta cada inimigo uma vez
    this.setGlow(0);
    if (!axeStartDodge(this)) this.anim.play(h.dodge.pose, { fade: 0.06, restart: true }); // Rolagem Giratória: gira com o machado
    audio.play('dodge', this.position.x, this.position.z);
    if (this.stats.w.dodgeDmg || this.stats.w.dodgeCrit) this.wbDodgeT = 1.8; // Pés Ligeiros / Dança das Lâminas (rolamento + 1,5 s)
    if (this.onDodge) this.onDodge(this, 'start');
    kcDodge(this, 'start'); // Esquiva de Boxe (Manopla)
    mcDodge(this, 'start'); // comuns da Maga: Descarga ao Rolar, Vento Úmido, Isqueiro
    rcDodge(this, 'start'); // comuns do Ladino: atravessar inimigos/flechas, Assobio, Contorno
  }

  // Anda em passos curtos e checa a colisão a cada passo (sem isso, o rolamento rápido atravessa paredes).
  move(dx, dz, dist, world) {
    const steps = Math.max(1, Math.ceil(dist / 0.25));
    const d = dist / steps;
    for (let i = 0; i < steps; i++) {
      this.position.x += dx * d;
      this.position.z += dz * d;
      world.resolveCircle(this.position, this.hero.radius);
    }
  }

  setGlow(v) {
    if (Math.abs(v - this.glow) < 0.01) return;
    this.glow = v;
    for (const m of this.glowMats) {
      const b = m.userData.glowBase; // arma dourada: volta ao brilho dourado próprio
      if (b && v < 0.01) { m.emissive.setHex(b.color); m.emissiveIntensity = b.intensity; continue; }
      m.emissive.setRGB(1, 0.45, 0.1); m.emissiveIntensity = Math.max(v * 0.6, b ? b.intensity : 0); // brilho do golpe forte (era 1.6: forte demais)
    }
  }

  // Arma dourada: brilho pulsando de leve (só quando não está no brilho do golpe forte).
  pulseGold() {
    if (this.glow > 0 || !this.weapon || !this.weapon.userData.gold) return;
    const k = 1 + 0.25 * Math.sin(performance.now() / 380);
    for (const m of this.glowMats) if (m.userData.glowBase) m.emissiveIntensity = m.userData.glowBase.intensity * k;
  }

  // Cambalhota: gira o modelo para a frente em torno do centro do corpo.
  applyRoll(t) {
    const c = 0.9; // altura do centro do giro
    const k = Math.min(Math.max(t, 0), 1);
    const e = k * k * (3 - 2 * k); // suaviza começo e fim
    const a = e * Math.PI * 2 * this.hero.dodge.flips;
    this.model.rotation.x = a;
    this.model.position.set(0, c - c * Math.cos(a) - Math.sin(k * Math.PI) * 0.35, -c * Math.sin(a));
  }

  clearRoll() { this.model.rotation.set(0, 0, 0); this.model.position.set(0, 0, 0); }

  update(dt, camera, world) {
    if (this.surgeT > 0) this.surgeT -= dt; // Surto (ultimate)
    if (this.grabImmune > 0) this.grabImmune -= dt;
    this.updateBody(dt, camera, world);
    if (this.weapon && this.weapon.userData.flail) updateFlail(this.weapon, dt);
    this.pulseGold();
    this.updateWall(dt);
    if (this.weapon) tickWeaponFx(this.weapon, dt);
    (this.trail || (this.trail = new SwingTrail())).update(this, dt); // rastro da arma no golpe
  }

  updateBody(dt, camera, world) {
    const h = this.hero;
    this.stateTime += dt;
    this.iframes = Math.max(0, this.iframes - dt);
    this.reflexTime = Math.max(0, (this.reflexTime || 0) - dt);
    this.dodgeUltCd = Math.max(0, (this.dodgeUltCd || 0) - dt); // Esquiva Envolvente: 1 vez por minuto
    this.bumpGrace = Math.max(0, (this.bumpGrace || 0) - dt);
    this.bumpWindow = Math.max(0, (this.bumpWindow || 0) - dt);
    // Escudo Espectral: recarrega em 12 s; brilho azul em volta quando pronto.
    if (this.stats.spectral) this.spectralCd = Math.max(0, (this.spectralCd || 0) - dt);
    this.updateSpectral(dt);
    updateShield(this, dt);
    // Pisca em vermelho ao apanhar; durante a invencibilidade fica piscando de leve.
    if (this.hurtFlash > 0 || this.iframes > 0) {
      this.hurtFlash = Math.max(0, this.hurtFlash - dt * 5);
      const blink = this.iframes > 0 && this.state !== 'dead' ? (Math.sin(this.iframes * 40) > 0 ? 0.25 : 0) : 0;
      setFlash(this.bodyMats, Math.max(this.hurtFlash * 1.5, blink), 1, 0.15, 0.1);
    } else if (this.state !== 'dead') setFlash(this.bodyMats, this.cineTint || 0, 0.45, 0.8, 1); // cineTint: congelado na cena da Taverna
    if (this.vel.lengthSq() > 1e-3) {
      const sp = this.vel.length();
      this.move(this.vel.x / sp, this.vel.z / sp, sp * dt, world);
      this.vel.multiplyScalar(Math.exp(-10 * dt));
    }
    if (this.state === 'dead') { if (this._castLegs) castLegsTick(this, dt, false, 0, 0); this.anim.update(dt); return; }
    this.dodgeCooldown -= dt;
    this.parryCd = Math.max(0, (this.parryCd || 0) - dt);
    const input = this.ctl;
    // Botão direito do Ladino (fumaça / aparar): conta só o apertar (não segurar).
    const abilDown = !!((this.hero.ability || boltHasAbility(this)) && input.blocking()); // Besta Montada usa o botão direito
    const abilPress = abilDown && !this.abilHeld;
    this.abilHeld = abilDown;
    input.moveDir(tmpMove);
    const moving = tmpMove.lengthSq() > 0;
    let targetFacing = this.facing;
    let turnRate = h.turnSpeed;

    // Forma Final (lendária da Espada e Escudo): dentro do robô, quem anda, golpeia e defende é ele (mechkit.js).
    if (this.mech && mechPlayerTick(this, dt, world, input, tmpMove, camera)) { this.anim.update(dt); return; }
    // Velocidade Rasga-Tempo (lendária da Lança): montado no T-Rex, quem anda é ele; o Cavaleiro ataca lá de cima (rexkit.js).
    if (this.rex && rexPlayerTick(this, dt, world, input, tmpMove, camera)) { this.anim.update(dt); return; }
    // O Espadachim das Estrelas (lendária da Rapieira): voo, giro da lâmina e levitação (sabrekit.js).
    if (this.sabre && sabrePlayerTick(this, dt, world, input, tmpMove, camera, moving)) { this.group.rotation.y = this.facing; this.aimForward(); return; }
    // Balista do Cerco (lendária da Besta de Mão): montado na balista, cravar/chamar de volta com o botão direito (balistakit.js).
    if (this.balista && balPlayerTick(this, dt, world, input, tmpMove, camera, moving)) { this.group.rotation.y = this.facing; return; }
    boltPlayerTick(this, dt, input, camera, world, moving); // Besta: barrinha da Recarga Perfeita, besta travada, Recuo, Mira de Atirador, torre
    // Esquiva tem prioridade sobre tudo (menos outra esquiva).
    if (this.state === 'cine') { if (this._castLegs) castLegsTick(this, dt, false, 0, 0); this.anim.update(dt); this.aimForward(); return; } // a cena controla o herói
    if (this.state !== 'cine') clawLionCheck(this, input, dt); // Investida do Leão (Garras): ataque + rolamento juntos
    // Jogador 2 pela rede: rolar apertado um pouco antes da hora (ainda rolando/recarregando aqui, que está
    // atrasado em relação à tela dele) fica guardado 0,25 s em vez de se perder.
    if (this.input.apply) this.dodgeBuf = input.dodge() ? 0.25 : Math.max(0, (this.dodgeBuf || 0) - dt);
    // Jogador 2 pela rede: a tela dele já conferiu a recarga (o rolamento só chega aqui se ele rolou lá).
    if ((input.dodge() || this.dodgeBuf > 0) && this.canDodgeNow() && (this.dodgeCooldown <= 0 || this.input.apply)) { this.dodgeBuf = 0; this.startDodge(); }

    if (this.counterAtk && this.state !== 'block' && this.state !== 'attack') this.counterAtk = null;
    switch (this.state) {
      case 'idle':
      case 'run': {
        // Arremesso Mortal: parado esperando o machado voltar.
        if (this.axeAway) { if (this.state !== 'idle') { this.setState('idle'); this.anim.play(h.anims.idle, { fade: 0.15 }); } break; }
        axe3Run(this, dt, tmpMove, moving); // Investida Bruta: correndo na mesma direção
        if (e1Frenzy(this)) { this.combo = 0; this.startAttack(camera); if (moving) this.facing = angleTo(tmpMove.x, tmpMove.z); break; } // Lenhador Obstinado: o 1º golpe sem parar
        if (this.clawAuto != null) { const a = this.clawAuto; this.clawAuto = null; this.combo = 0; this.startAttack(camera); this.facing = a; break; } // Cair de Pé: já ataca
        if ((input.attack() && !this.bEat) || clawBeast(this, moving)) { this.combo = r2Combo(this); if (!axe3Press(this, camera) && !lancePress(this, camera) && !fistPress(this, camera) && !clawPress(this, camera) && !rapPress(this, camera) && !boltPress(this, camera) && !flail2Press(this)) this.startAttack(camera); break; } // Gancho (Besta) // Estocada Relâmpago (Rapieira) // Fúria da Fera: os golpes não param
        if (input.potion() && !this.noPotion && this.tryDrink()) break;
        if (abilPress && this.useAbility(camera)) break;
        if (input.blocking() && this.enterBlock(camera)) break;
        if (moving) {
          this.move(tmpMove.x, tmpMove.z, h.moveSpeed * this.moveMul * dt, world);
          targetFacing = angleTo(tmpMove.x, tmpMove.z);
          if (this.state !== 'run') { this.setState('run'); this.anim.play(h.anims.run, { fade: 0.08 }); } // começa a correr logo (era 0,15)
        } else if (this.state !== 'idle') {
          this.setState('idle'); this.anim.play(h.anims.idle);
        }
        break;
      }
      case 'attack': {
        // Equilíbrio (Mangual): segurando o bloqueio, o golpe continua e o escudo defende junto.
        this.guardAtk = !!(this.stats.w.blockAtk && h.weaponId === 'mangual' && !h.ability && input.blocking() && this.canGuard());
        if (this.counterAtk) { // Reflexo durante o golpe (com Equilíbrio): este golpe vira o contra-ataque
          const ca = this.counterAtk; this.counterAtk = null;
          if (this.hitDone) { this.combo = 0; this.startAttack(camera, ca.step || null); this.facing = ca.a; }
          this.counterInv = true; turnRate = 0;
          break;
        }
        // Bloqueio/aparar é instantâneo: corta o golpe na hora, em qualquer momento (pedido do dono).
        if (!h.ability && input.blocking() && this.canGuard() && !this.guardAtk && !this.counterInv && !(this.xstep && this.xstep.flail2)) { this.combo = 0; this.queued = false; this.setGlow(0); this.enterBlock(camera); break; }
        if (abilPress && (h.ability === 'parry' || h.ability === 'riposte') && this.useAbility(camera)) { this.combo = 0; this.queued = false; this.setGlow(0); break; }
        if (e1Frenzy(this) && !this.xstep) { // Lenhador Obstinado (Machado, épica): só o 1º golpe, sem parar; andar mira
          if (this.combo !== 0) { this.combo = 0; this.startAttack(camera); if (moving) this.facing = angleTo(tmpMove.x, tmpMove.z); break; }
          const fs = h.combo[0], fp = this.anim.progress();
          if (moving) { this.move(tmpMove.x, tmpMove.z, h.moveSpeed * this.moveMul * e1FrenzyMove() * dt, world); this.facing += wrapAngle(angleTo(tmpMove.x, tmpMove.z) - this.facing) * Math.min(1, dt * 12); }
          if (!this.hitDone && fp >= fs.hit) { this.hitDone = true; if (this.onHit) this.onHit(this, fs); }
          if (this.hitDone && fp >= Math.max(fs.hit + 0.06, fs.window ?? 0.4)) { const keep = this.facing; this.startAttack(camera); if (moving) this.facing = keep; }
          turnRate = 0;
          break;
        }
        if (e1HoldCheck(this, input)) break; // Bastão do Rei Macaco (Lança, épica): segurar cresce a lança
        if (axe3HoldCheck(this, input)) break; // Machado: segurando o ataque (arrastar / guarda)
        if (fistHoldCheck(this, input)) break; // Manopla: Soco Carregado
        if (rapHoldCheck(this, input)) break; // Rapieira: Chuva de Estocadas
        if (flail2HoldCheck(this, input)) break; // Mangual: Martelo Olímpico
        if (boltHoldCheck(this, input, camera)) break; // Besta: Chuva de Virotes
        darkHoldCheck(this, input); // Cajado das Trevas: Pacto de Sangue Sombrio (segurar o ataque; o golpe continua)
        if (eleHoldCheck(this, input)) break; // Cajado Elétrico: Arco Voltaico (segurar o ataque)
        if (fireHoldCheck(this, input)) break; // Cajado de Fogo: Sopro do Dragão (segurar o ataque)
        const xs = this.xstep;
        const step = xs || h.combo[this.combo];
        // Golpes com end > 1: o clipe toca rápido e o herói segura a pose final até o tempo do golpe acabar
        // (ex.: giro do machado). O progresso conta pelo tempo do golpe, não para em 1.
        const p = (step.end || 0) > 1
          ? this.stateTime * step.speed * this.atkSpeed / this.anim.current.getClip().duration
          : this.anim.progress();
        if (moving && r2CastMove(this)) this.move(tmpMove.x, tmpMove.z, h.moveSpeed * this.moveMul * dt, world); // Conjuração Ágil (Cajado Arcano, rara): anda atacando
        // Avanço do golpe (só no começo).
        if (p < step.hit) {
          const v = (step.lunge * (h.lungeMul ?? 1) / (step.hit * this.anim.current.getClip().duration / (step.speed * this.atkSpeed)));
          this.move(Math.sin(this.facing), Math.cos(this.facing), v * dt, world);
        }
        if (!this.hitDone && p >= step.hit) {
          this.hitDone = true;
          if (this.onHit) this.onHit(this, step);
          if (this.state !== 'attack') break; // o golpe virou outra coisa (Laço de Ferro, Bola no Poste)
        }
        const win = step.window ?? 0.4;
        if (input.attack() && !this.bEat) this.queued = true; // clique em qualquer momento do golpe fica guardado para o próximo (Recarga Perfeita come o clique)
        if (clawBeast(this, moving)) this.queued = true; // Fúria da Fera (Garras): os golpes não param
        const last = xs ? axe3Last(this, xs) : this.combo === h.combo.length - 1;
        if (last && !xs && this.queued && this.hitDone && p >= Math.min(step.end || 0.98, step.hit + 0.15) && clawBeast(this, moving)) { this.combo = 0; this.startAttack(camera); break; } // ...e o combo não termina
        if (xs && xs.auto && this.hitDone && p >= xs.window) { this.combo = Math.max(0, h.heavyIdx); this.startAttack(camera); break; } // Investida: emenda a machadada
        // Golpe forte: a espada acende enquanto ele levanta e apaga depois do impacto.
        if (step.heavy) this.setGlow(p < step.hit ? p / step.hit : Math.max(0, 1 - (p - step.hit) * 5));
        if (this.queued && last && this.hitDone && lanceFollow(this, step, xs, camera)) break; // Molinete (Lança)
        if (this.queued && !last && p >= win && this.hitDone && axeTryTop(this, step, input)) {
          // Pião: segurando o ataque no fim do giro, continua girando
        } else if (this.queued && !last && p >= win && this.hitDone) {
          this.combo++;
          this.startAttack(camera);
        } else if (p >= (step.end || 0.98)) {
          this.combo = 0;
          // Último golpe com clique guardado: recomeça o combo na hora (não fica parado).
          if (last && this.queued && !this.axeAway) { this.startAttack(camera); break; }
          this.queued = false;
          this.setState('idle'); this.anim.play(h.anims.idle, { fade: 0.2 });
        } else if (moving && (last
          ? this.hitDone && p >= Math.min(step.cancel ?? h.attackCancel, step.hit + 0.08) // último golpe: andar solta logo depois do impacto
          : p >= (step.cancel ?? h.attackCancel) && !this.queued)) {
          this.combo = 0; this.queued = false;
          this.setState('run'); this.anim.play(h.anims.run, { fade: 0.2 });
        } else if (abilPress && this.hitDone && this.useAbility(camera)) {
          this.combo = 0; this.queued = false;
        }
        turnRate = 0;
        break;
      }
      case 'dodge': {
        if (this.r2Step) { // Gingado (Manopla, rara): passinho lateral; o combo continua
          const r = r2StepTick(this, dt, world, input);
          if (r === 'attack') this.startAttack(camera);
          else if (r === 'end') { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.1 }); }
          turnRate = 0;
          break;
        }
        if (r2DodgeCancel(this) && this.stateTime >= h.dodge.time * r2DodgeCancel(this) && input.attack()) { // Conjuração Ágil (Cajado Arcano, rara): atira logo depois de rolar
          this.clearRoll(); if (this.onDodge) this.onDodge(this, 'end');
          this.dodgeCooldown = h.dodge.cooldown;
          this.combo = 0; this.startAttack(camera);
          turnRate = 0;
          break;
        }
        if (this.rapStep) { // Passo de Esgrima (Rapieira): passo curto, dá para atacar logo em seguida
          const r = rapStepTick(this, dt, world, input);
          if (r === 'attack') { this.combo = 0; this.startAttack(camera); }
          else if (r === 'end') { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.1 }); }
          turnRate = 0;
          break;
        }
        boltRollShot(this, dt, camera); // Tiro Acrobático (Besta): a besta continua armando e atira no meio da rolagem
        if (input.attack() && (this.stats.w.maestry || this.stats.w.dragonLeap || this.input.apply) && this.stateTime > h.dodge.time * 0.4) this.axeDodgeAtk = true; // Maestria / Jogador 2 pela rede: apertou no fim do rolamento = golpe guardado
        const speed = h.dodge.distance * this.stats.dodgeMul * (this.kRollMul || 1) * r2RollMul(this) / h.dodge.time; // Leveza (Rapieira, rara): o dobro // Mãos Vazias (Kunais): o dobro
        this.move(this.dodgeDir.x, this.dodgeDir.z, speed * dt, world);
        if (kcRollWall(this, world)) { turnRate = 0; break; } // Ringue (Manopla): rolou na parede, voa até a do outro lado
        if (this.axeRoll) axeApplyRoll(this, this.stateTime / h.dodge.time); else this.applyRoll(this.stateTime / h.dodge.time);
        if (this.stateTime >= h.dodge.time) {
          this.clearRoll();
          if (this.onDodge) this.onDodge(this, 'end');
          kcDodge(this, 'end'); // Esquiva Pesada (Mangual)
          mcDodge(this, 'end');
          rcDodge(this, 'end'); // Contorno (Rapieira): termina nas costas do inimigo
          this.dodgeCooldown = h.dodge.cooldown;
          this.axeSinceDodge = 0; // Pancada de Cabo
          this.lanceSinceDodge = 0; // Salto do Dragão
          if (this.bChan && boltRollResume(this, camera)) break; // Tiro Acrobático: o disparo continua de onde parou
          if ((input.attack() && !this.bEat) || this.axeDodgeAtk) { this.axeDodgeAtk = false; if (!axe3Press(this, camera, true) && !lancePress(this, camera, true) && !fistPress(this, camera, true) && !clawPress(this, camera, true)) this.startAttack(camera); break; }
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.12 });
        }
        turnRate = 0;
        break;
      }
      case 'sled': { // Trenó de Escudo (knightkit.js)
        kitSledTick(this, dt, world, input, tmpMove);
        turnRate = 0;
        break;
      }
      case 'axeHold': { // Machado: Arrastar a Lâmina / Machado como Escudo (axekit3.js)
        const r = axe3HoldTick(this, dt, world, input, tmpMove, camera);
        if (r === 'heavy') { this.combo = Math.max(0, h.heavyIdx); this.startAttack(camera); }
        else if (r === 'end') { this.setGlow(0); this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'krBash': case 'krSpin': { // Investida de Escudo (Espada) / Recuem! (Lança) — krkit.js
        if (krStateTick(this, dt, world) === 'end') {
          this.combo = 0;
          if (input.blocking() && this.canGuard() && this.state === 'krBash' && this.enterBlock(camera)) break;
          this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 });
        }
        turnRate = 0;
        break;
      }
      case 'e1Staff': case 'e1Meteor': case 'e1Kick': { // épicas, lote 1: Bastão do Rei Macaco, Meteoro, Chute Espartano (e1kit.js)
        if (e1StateTick(this, dt, world, input, tmpMove, camera) === 'end') { this.combo = 0; this.setGlow(0); this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'e2Snipe': case 'e2Ghost': { // épicas, lote 2: Sniper (Besta), Destruição (Rapieira) — e2kit.js
        if (e2StateTick(this, dt, world, input, tmpMove, camera) === 'end') { this.combo = 0; this.setGlow(0); this.model.rotation.y = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'kcFly': case 'kcDash': { // Ringue (Manopla) / Determinação (Lança) — kckit.js
        if (kcStateTick(this, dt, world) === 'end') { this.combo = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'axeDash': { // Machado Faminto: puxado até o inimigo
        if (axe3DashTick(this, dt, world)) { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'spin': { // Pião (axekit.js): girando sem parar enquanto segura o ataque
        if (axeTopTick(this, dt, world, input, tmpMove) === 'heavy') { this.combo = Math.max(0, h.heavyIdx); this.startAttack(camera); }
        turnRate = 0;
        break;
      }
      case 'fireBreath': { // Sopro do Dragão (firekit.js): lança-chamas enquanto segura o ataque
        if (fireBreathTick(this, dt, input, camera) === 'end') { this.combo = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'eleBeam': { // Arco Voltaico (elekit.js): raio contínuo enquanto segura o ataque
        if (eleBeamTick(this, dt, input) === 'end') { this.combo = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'fistCharge': case 'fistMeat': case 'fistKick': { // Manopla: Soco Carregado / Escudo de Carne + chute (fistkit.js)
        const r = fistHoldTick(this, dt, world, input, tmpMove, camera);
        if (r && r !== 'end') { this.combo = 0; this.startAttack(camera, r); }
        else if (r === 'end') { this.setGlow(0); this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'fistDash': case 'fistLeap': { // Manopla: Investida de Punho / Corrente de Nocautes (fistkit.js)
        const r = fistAirTick(this, dt, world);
        if (r && r !== 'end') { this.combo = 0; this.startAttack(null, r); }
        else if (r === 'end') { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'lanceVault': case 'lanceLeap': { // Salto com Vara / Salto do Dragão (lancekit.js)
        const r = lanceAirTick(this, dt, world, input);
        if (r === 'attack') { this.combo = 0; this.startAttack(camera); }
        else if (r === 'end') { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'clawLion': case 'clawRev': case 'clawMount': { // Garras: Investida do Leão, Revide e Montaria (clawkit.js)
        const r = clawAirTick(this, dt, world, input);
        if (r === 'attack') { this.combo = 0; this.startAttack(camera); }
        else if (r === 'end') { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'boltHook': case 'boltRain': { // Besta: Gancho, Chuva de Virotes (boltkit.js)
        if (boltStateTick(this, dt, world) === 'end') { this.combo = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'rapLunge': case 'rapFlurry': case 'rapBow': case 'rapRiposte': { // Rapieira: Estocada Relâmpago, Chuva de Estocadas, Bravata (rapkit.js)
        if (rapStateTick(this, dt, world, input, camera) === 'end') { this.combo = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'flailSpin': case 'flailFly': case 'flailOrbit': case 'flailDizzy': { // Mangual: Laço, Martelo Olímpico, Bola de Canhão, Bola no Poste (flailkit2.js)
        if (flail2StateTick(this, dt, world, input, tmpMove, camera) === 'end') { this.combo = 0; this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'horse': { // Cavalo Fantasma (knightkit2.js)
        const r = kit2HorseTick(this, dt, world, input, tmpMove);
        if (r === 'attack') { this.combo = 0; this.startAttack(camera); }
        else if (r === 'end') { this.setState(moving ? 'run' : 'idle'); this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 }); }
        turnRate = 0;
        break;
      }
      case 'rooted': {
        // Preso: pisca em roxo até soltar.
        this.rootTime -= dt;
        this.vel.set(0, 0, 0);
        if (this.rootKind === 'grab') setFlash(this.bodyMats, 0.3 + 0.25 * Math.sin(this.stateTime * 24), 1, 0.25, 0.15);
        else setFlash(this.bodyMats, 0.35 + 0.25 * Math.sin(this.stateTime * 18), 0.55, 0.15, 1);
        if (this.rootTime <= 0) {
          setFlash(this.bodyMats, 0);
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 });
        }
        turnRate = 0;
        break;
      }
      case 'parry': {
        // Aparar (Rapieira): defesa curtinha. Só o começo (PARRY.window) apara; depois fica exposto até acabar.
        if (this.stateTime >= (this.parryTotal || 0.42)) {
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.12 });
        }
        turnRate = 0;
        break;
      }
      case 'stagger': {
        // Golpe batido no escudo do Guerreiro: desequilibrado, sem defesa nem rolamento por um instante.
        const k = Math.max(0, 1 - this.stateTime / this.staggerTime);
        setFlash(this.bodyMats, 0.35 * k, 1, 0.85, 0.3);
        if (this.stateTime >= this.staggerTime) {
          setFlash(this.bodyMats, 0);
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 });
        }
        turnRate = 0;
        break;
      }
      case 'hurt': {
        if (!h.ability && input.blocking() && this.canGuard() && this.enterBlock(camera)) break; // bloqueio instantâneo
        if (abilPress && (h.ability === 'parry' || h.ability === 'riposte') && this.useAbility(camera)) break;
        if (this.stateTime >= h.hurt.time) {
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.15 });
        }
        turnRate = 0;
        break;
      }
      case 'drink': {
        // Bebe a poção: cura no meio da animação. Rolar cancela (sem gastar a poção, se for antes da cura).
        // Bloqueio/aparar também cancela na hora (antes da cura não gasta a poção).
        if (!h.ability && input.blocking() && this.canGuard() && this.enterBlock(camera)) break;
        if (abilPress && (h.ability === 'parry' || h.ability === 'riposte') && this.useAbility(camera)) break;
        if (!this.drank && this.anim.progress() >= 0.5) {
          this.drank = true;
          // Poção Premiada: chance de não gastar a poção.
          if (this.stats.potionSave > 0 && Math.random() < this.stats.potionSave) { if (this.onText) this.onText(this, 'Poção salva!', 'gold'); }
          else this.potions--;
          if (this.stats.potionGuard) this.potionGuard = true; // Poção Concentrada: anula o próximo dano
          audio.play('potion', this.position.x, this.position.z);
          const before = this.hp, total = Math.round((h.potionHeal + this.stats.potionBonus) * this.stats.potionMul);
          if (this.stats.cMao && coopPotionRevive(this, total)) { /* Mão Amiga: a cura foi para o parceiro caído */ } else {
          this.hp = Math.min(this.maxHp, this.hp + total);
          if (this.onHeal && this.hp > before) this.onHeal(this, this.hp - before);
          // Co-op: a cura que sobrou vai para o parceiro.
          if (this.onHealOverflow && total > this.hp - before) this.onHealOverflow(this, total - (this.hp - before));
          }
        }
        if (this.anim.progress() >= 0.85) {
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.2 });
        }
        turnRate = 0;
        break;
      }
      case 'emote': {
        // Animação curta sem controle (abrir baú, comemorar). Rolar cancela.
        if (this.anim.progress() >= (this.emoteEnd ?? 0.95) && !this.emoteHold) {
          this.setState(moving ? 'run' : 'idle');
          this.anim.play(moving ? h.anims.run : h.anims.idle, { fade: 0.2 });
        }
        turnRate = 0;
        break;
      }
      case 'block': {
        targetFacing = this.aimAngle(camera);
        turnRate = h.turnSpeed * 1.5;
        const krWalk = h.blockMoveSpeed > 0 ? 0 : krBlockMove(this); // Passo de Guarda (Espada, rara)
        if (moving && h.blockMoveSpeed > 0) this.position.addScaledVector(tmpMove, h.blockMoveSpeed * dt);
        else if (moving && krWalk > 0) this.move(tmpMove.x, tmpMove.z, krWalk * this.moveMul * dt, world);
        if (input.potion() && !this.noPotion && this.tryDrink()) break;
        if (!input.blocking() || !this.canGuard()) { this.setState('idle'); this.anim.play(h.anims.idle, { fade: 0.15 }); }
        else if (this.counterAtk) { // Reflexo (Mangual): bloqueou → lança a bola no inimigo mais distante
          const ca = this.counterAtk; this.counterAtk = null;
          this.combo = 0; this.startAttack(camera, ca.step || null); // Contragolpe Relâmpago (Manopla): soco próprio
          this.facing = ca.a; this.counterInv = true;
          turnRate = 0;
        }
        else if (kitBlockTick(this)) break; // Escudo Plantado: segurou o bloqueio, fincou o escudo
        else if (krBlockHold(this, input, dt, camera)) break; // Âncora de Ferro (Mangual, rara): carregando o lançamento
        else if (input.attack()) { // (um teste só do clique: o controle de teste conta cada leitura)
          if (r2JabPress(this)) break; // Jab de Guarda (Manopla, rara): soco sem baixar a guarda
          if (fistMeatPress(this)) break; // Escudo de Carne (Manopla): atacar bloqueando agarra
          if (krBlockPress(this)) break; // Âncora de Ferro (Mangual, rara): segurar o ataque carrega o lançamento
          if (flail2BlockPress(this, camera)) break; // Sino da Catedral (Mangual): atacar bloqueando toca o sino
          this.combo = 0; this.startAttack(camera);
        }
        break;
      }
    }

    if (this.state !== 'attack' && this.glow > 0) this.setGlow(Math.max(0, this.glow - dt * 6));
    if (turnRate > 0) this.facing = lerpAngle(this.facing, targetFacing, 1 - Math.exp(-turnRate * dt));
    this.group.rotation.y = this.facing;
    world.resolveCircle(this.position, h.radius);
    if (this._castLegs || (moving && this.state === 'attack')) castLegsTick(this, dt, moving && this.state === 'attack' && r2CastMove(this), tmpMove.x, tmpMove.z); // Conjuração Ágil: pernas correm atacando
    this.anim.update(dt);
    if (this.aimParts && this.aimParts.length) this.aimClaws(dt);
    this.aimForward();
  }

  // Besta do Ladino (pedido do dono, 31/10): a mão gira de lado nas animações; a besta fica sempre
  // deitada e apontada para a frente do herói, presa na mão.
  aimForward() {
    const w = this.weapon, ws = this.hero && this.hero.weapons;
    if (!w || !ws || !ws.right || !ws.right.forward || !w.parent) return;
    const q = (this._fwdQ ||= w.quaternion.clone()).identity();
    for (let o = w.parent; o && o !== this.model; o = o.parent) q.premultiply(o.quaternion);
    w.quaternion.copy(q.invert());
  }

  // Garras do Ladino: atacando, as lâminas (eixo -X do modelo) apontam para a frente do herói.
  aimClaws(dt) {
    this.aimW += ((this.state === 'attack' ? 1 : 0) - this.aimW) * Math.min(1, dt * 18);
    const fwd = aimTmp.v.set(Math.sin(this.facing), -0.12, Math.cos(this.facing)).normalize();
    for (const a of this.aimParts) {
      if (this.aimW < 0.01) { a.o.quaternion.copy(a.rest); continue; }
      const parent = a.o.parent; parent.updateWorldMatrix(true, false);
      // base: lâmina = -fwd, "cima" da garra = cima do mundo
      const x = aimTmp.x.copy(fwd).negate(), y = aimTmp.y.set(0, 1, 0), z = aimTmp.z.crossVectors(x, y).normalize(); y.crossVectors(z, x);
      aimTmp.m.makeBasis(x, y, z);
      const want = aimTmp.q.setFromRotationMatrix(aimTmp.m);
      parent.getWorldQuaternion(aimTmp.pq);
      want.premultiply(aimTmp.pq.invert());
      a.o.quaternion.copy(a.rest).slerp(want, this.aimW);
    }
  }

  // Toca uma animação "de cena" (ex.: Interact, Cheering). hold = fica parado no fim.
  emote(clip, { speed = 1, end = 0.95, hold = false, face } = {}) {
    if (this.state === 'dead') return;
    if (face !== undefined) { this.facing = face; this.group.rotation.y = face; }
    this.combo = 0;
    this.setGlow(0);
    this.emoteEnd = end;
    this.emoteHold = hold;
    this.setState('emote');
    this.anim.play(clip, { once: true, speed, restart: true, fade: 0.12 });
  }

  // Botão direito do Ladino: bomba de fumaça, Besta Montada ou Ripostar (Rapieira). Devolve true se usou.
  useAbility(camera) {
    const h = this.hero;
    const bt = boltAbility(this); if (bt !== null) return bt; // Besta Montada (botão direito da Besta)
    if (h.ability === 'smoke') return !!(this.onSmoke && this.onSmoke(this));
    if (h.ability === 'riposte') return rapRiposte(this, camera); // Ripostar (bênção da Rapieira)
    if (h.ability === 'parry') {
      if (this.parryCd > 0) return false;
      this.parryCd = this.parryCooldown || 0.45;
      this.facing = this.aimAngle(camera);
      this.group.rotation.y = this.facing;
      this.setState('parry');
      this.anim.play(h.anims.blockStart, { once: true, speed: 2.8, fade: 0.04, restart: true });
      if (this.onParryStart) this.onParryStart(this);
      return true;
    }
    return false;
  }

  // Escudo quebrado: não bloqueia (aviso curto). Devolve true se entrou no bloqueio.
  enterBlock(camera) {
    const h = this.hero;
    if (h.noShield) return false; // arma de duas mãos: sem escudo, sem bloqueio
    if (kitTryPickup(this)) return false; // Escudo Plantado: perto dele, pega de volta
    if (kit2TryKick(this)) return false; // Mesa Virada: objeto na frente do escudo é chutado
    if (!kitCanBlock(this)) return false; // escudo longe (arremessado/fincado) ou espada longe (Mãos Trocadas)
    if (this.shield <= 0) { // 04/11: a espada das Mãos Trocadas também gasta o escudo
      if (!this.noShieldCd && this.onNoShield) this.onNoShield(this);
      this.noShieldCd = 1.2;
      return false;
    }
    this.setState('block');
    this.facing = this.aimAngle(camera);
    this.anim.play(h.anims.blockStart, {
      once: true, speed: 2.2, fade: 0.08, restart: true,
      onFinish: () => { if (this.state === 'block') this.anim.play(h.anims.blocking, { fade: 0.1 }); },
    });
    kitOnGuard(this); // Corrente no Escudo
    return true;
  }
}
