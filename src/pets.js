// Pets (05/12, pedido do dono): o ovo do Ninho Escondido choca 1 pet entre 4 (3 gerais + o da arma do herói).
// O pet luta ao lado do herói durante a descida toda (some na Taverna) e cresce com as salas:
// Filhote → Jovem (5 salas) → Adulto (12) → Ápice (20). Cada fase muda a aparência (petmodels.js) e dá um poder.
// 05/12 (noite, pedido do dono): todos já nascem no tamanho final; com as fases ganham poder, vida e dano.
// Os inimigos não procuram o pet, mas quem apanha dele passa a persegui-lo (e bate nele). Pet sem vida cai e só
// volta na Sala de Descanso.
// Dano do pet: combat.bonusDamage com o dono como autor (conta para a ultimate dele).
import * as THREE from 'three';
import { PET_SPECIES, petPool, STAGE_SCALE } from './petmodels.js';
import { mergeRig } from './petparts.js';
import { preloadPetModels, requestPetModel, hasPetModel, buildPetGlb, animateGlb, glbGaitSpeed, glbCfg } from './petglb.js';
import { audio } from './audio.js';
import { makeBlobShadow } from './characters.js';

export const STAGES = [
  { name: 'Filhote', at: 0 }, { name: 'Jovem', at: 5 }, { name: 'Adulto', at: 12 }, { name: 'Ápice', at: 20 },
];
const DMG = [5, 8, 12, 17];      // dano base por fase
const HP = [60, 90, 130, 180];   // vida base por fase (× bh.hp de cada pet)
const AGGRO = 5;                 // s que o inimigo fica atrás do pet depois de apanhar dele (chefe: metade)
const REGEN = 0.25;              // vida recuperada a cada sala nova
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rnd = (a, b) => a + Math.random() * (b - a);

// Comportamento e poderes de cada pet. mode: melee (morde/golpeia de perto) | ranged (atira de longe).
// powers[i] = poder ganho na fase i+1 (Jovem, Adulto, Ápice). cd = recarga (s) para poderes ativos.
const BEHAVIOR = {
  lobo: { mode: 'melee', hp: 1.0, speed: 9, rate: 0.9, dmg: 1, sound: 'growl',
    powers: [
      { name: 'Uivo', desc: 'uiva e deixa lentos os inimigos perto', cd: 11, use: (P, pet) => P.howl(pet) },
      { name: 'Mordida Rasgante', desc: 'as mordidas fazem sangrar', passive: 'bleed' },
      { name: 'Matilha Espectral', desc: 'dois lobos espectrais lutam junto', passive: 'pack' },
    ] },
  corvo: { mode: 'ranged', hp: 0.75, speed: 10, rate: 1.0, dmg: 0.9, shot: 'feather', sound: 'caw',
    powers: [
      { name: 'Bico Ladrão', desc: 'inimigo bicado às vezes solta moedas', passive: 'coins' },
      { name: 'Rasante', desc: 'mergulha em linha atravessando os inimigos', cd: 8, use: (P, pet) => P.dive(pet, 2.2) },
      { name: 'Revoada', desc: 'um bando de corvos ataca a sala inteira', cd: 15, use: (P, pet) => P.flock(pet) },
    ] },
  golem: { mode: 'melee', hp: 1.6, speed: 5.5, rate: 1.5, dmg: 1.6, reach: 2.2, sound: 'hitHeavy', heavy: true,
    powers: [
      { name: 'Soco Atordoante', desc: 'todo 3º soco atordoa', passive: 'stun3' },
      { name: 'Atração', desc: 'puxa os inimigos para perto dele', cd: 10, use: (P, pet) => P.pull(pet) },
      { name: 'Terremoto', desc: 'bate no chão: dano e atordoamento em volta', cd: 12, use: (P, pet) => P.quake(pet) },
    ] },
  grifo: { mode: 'melee', hp: 1.1, speed: 9.5, rate: 1.0, dmg: 1.1, sound: 'caw',
    powers: [
      { name: 'Investida', desc: 'avança em linha e derruba', cd: 7, use: (P, pet) => P.charge(pet, 1.8) },
      { name: 'Asas-Escudo', desc: 'as asas barram flechas e magias perto do herói', passive: 'wingshield' },
      { name: 'Mergulho Dourado', desc: 'voa alto e mergulha numa explosão dourada', cd: 12, use: (P, pet) => P.goldDive(pet) },
    ] },
  javali: { mode: 'melee', hp: 1.35, speed: 8.5, rate: 1.1, dmg: 1.25, sound: 'growl', heavy: true,
    powers: [
      { name: 'Derrubar', desc: 'a chifrada pode derrubar (atordoa)', passive: 'knock40' },
      { name: 'Investida de Guerra', desc: 'atropela em linha, derrubando todos', cd: 8, use: (P, pet) => P.charge(pet, 2.0, true) },
      { name: 'Fúria', desc: 'fica furioso: mais rápido e mais forte por 6 s', cd: 15, use: (P, pet) => P.rage(pet, 6) },
    ] },
  pangolim: { mode: 'melee', hp: 1.25, speed: 8, rate: 1.2, dmg: 1.1, roll: true, sound: 'clang',
    powers: [
      { name: 'Ricochete', desc: 'a bola quica para mais 2 inimigos', passive: 'bounce2' },
      { name: 'Ricochete Maior', desc: 'quica para mais 4 inimigos', passive: 'bounce4' },
      { name: 'Bola Gigante', desc: 'vira uma bola enorme que esmaga a sala', cd: 14, use: (P, pet) => P.bigBall(pet) },
    ] },
  escorpiao: { mode: 'melee', hp: 1.1, speed: 7.5, rate: 1.2, dmg: 1.1, reach: 3.6, sound: 'snap',
    powers: [
      { name: 'Veneno', desc: 'a ferroada envenena', passive: 'poison' },
      { name: 'Veneno Forte', desc: 'veneno mais forte', passive: 'poison2' },
      { name: 'Ferroada Perfurante', desc: 'ferrão que atravessa a fila de inimigos', cd: 9, use: (P, pet) => P.pierce(pet) },
    ] },
  gorila: { mode: 'melee', hp: 1.45, speed: 8, rate: 0.75, dmg: 0.75, combo: 3, sound: 'hitHeavy', heavy: true,
    powers: [
      { name: 'Soco Arremessador', desc: 'o 3º soco arremessa e atordoa', passive: 'throw3' },
      { name: 'Onda de Choque', desc: 'o 3º soco solta uma onda em volta', passive: 'shock3' },
      { name: 'Bater no Peito', desc: 'o herói fica invencível 3 s e os inimigos perto ficam tontos', cd: 18, use: (P, pet) => P.chest(pet) },
    ] },
  coruja: { mode: 'ranged', hp: 0.8, speed: 9, rate: 1.1, dmg: 1.0, shot: 'orb', sound: 'orb',
    powers: [
      { name: 'Orbe Explosivo', desc: 'os orbes explodem em área', passive: 'orbBoom' },
      { name: 'Orbe Duplo', desc: 'atira dois orbes', passive: 'orb2' },
      { name: 'Chuva de Orbes', desc: 'orbes caem do teto sobre os inimigos', cd: 12, use: (P, pet) => P.orbRain(pet) },
    ] },
  raposa: { mode: 'melee', hp: 0.9, speed: 10.5, rate: 0.75, dmg: 0.85, sound: 'zap', zap: true,
    powers: [
      { name: 'Raio que Pula', desc: 'a mordida solta um raio que pula para 2 inimigos', passive: 'chain2' },
      { name: 'Corrente de Raios', desc: 'o raio pula para 4 inimigos', passive: 'chain4' },
      { name: 'Tempestade', desc: 'raios caem nos inimigos por 5 s', cd: 14, use: (P, pet) => P.storm(pet) },
    ] },
  gato: { mode: 'melee', hp: 0.85, speed: 10, rate: 0.85, dmg: 0.9, blink: true, sound: 'snap',
    powers: [
      { name: 'Alma Presa', desc: 'marcado que morre vira um fantasma que ataca', passive: 'souls' },
      { name: 'Almas Gêmeas', desc: 'viram dois fantasmas', passive: 'souls2' },
      { name: 'Três Sombras', desc: 'se divide em 3 por 8 s', cd: 16, use: (P, pet) => P.split(pet) },
    ] },
  lince: { mode: 'melee', hp: 0.95, speed: 9.5, rate: 0.95, dmg: 1.0, sound: 'iceWave', freezeEvery: 4,
    powers: [
      { name: 'Trilha de Gelo', desc: 'deixa gelo por onde passa (inimigos ficam lentos)', passive: 'trail' },
      { name: 'Garras de Gelo', desc: 'congela a cada 3 mordidas', passive: 'freeze3' },
      { name: 'Nevasca', desc: 'nevasca em volta: lentidão, dano e congela no fim', cd: 15, use: (P, pet) => P.blizzard(pet) },
    ] },
  dragonete: { mode: 'ranged', hp: 0.95, speed: 9, rate: 1.2, dmg: 1.0, shot: 'fire', sound: 'fireRoar', flyKeep: true,
    powers: [
      { name: 'Sopro de Fogo', desc: 'sopra fogo em cone (queima)', cd: 6, use: (P, pet) => P.breath(pet) },
      { name: 'Sopro Ardente', desc: 'o sopro fica maior e mais forte', passive: 'breath2' },
      { name: 'Chuva de Fogo', desc: 'ruge e chove fogo na sala', cd: 14, use: (P, pet) => P.meteors(pet) },
    ] },
  pantera: { mode: 'melee', hp: 0.9, speed: 11, rate: 0.9, dmg: 1.0, blink: true, backstab: true, sound: 'saberSwing',
    powers: [
      { name: 'Salto Sombrio', desc: 'depois de acertar, salta para outro inimigo', passive: 'leap' },
      { name: 'Caçadora', desc: 'pelas costas o dano é triplo', passive: 'back3' },
      { name: 'Dança de Lâminas', desc: 'vira sombra e corta 6 inimigos seguidos', cd: 14, use: (P, pet) => P.bladeDance(pet) },
    ] },
  falcao: { mode: 'ranged', hp: 0.75, speed: 11, rate: 1.0, dmg: 0.75, shot: 'blade', fan: 3, sound: 'arrow',
    powers: [
      { name: 'Penas que Voltam', desc: 'as penas voltam e acertam de novo', passive: 'boomerang' },
      { name: 'Leque de Penas', desc: 'atira 5 penas', passive: 'fan5' },
      { name: 'Tempestade de Penas', desc: 'penas para todos os lados', cd: 12, use: (P, pet) => P.featherStorm(pet) },
    ] },
  carcaju: { mode: 'melee', hp: 1.3, speed: 9, rate: 0.55, dmg: 0.65, sound: 'snap',
    powers: [
      { name: 'Sangramento', desc: 'os arranhões fazem sangrar (acumula)', passive: 'bleedStack' },
      { name: 'Garras Rápidas', desc: 'arranha ainda mais rápido', passive: 'fast' },
      { name: 'Frenesi', desc: 'frenesi de 6 s: arranha muito rápido e cura o herói', cd: 14, use: (P, pet) => P.frenzy(pet) },
    ] },
  louva: { mode: 'melee', hp: 1.0, speed: 8.5, rate: 1.4, dmg: 1.7, reach: 2.4, sound: 'saberSwing',
    powers: [
      { name: 'Aparar', desc: 'interrompe os golpes de quem atacar perto dele', passive: 'parry' },
      { name: 'Aparar Rápido', desc: 'apara com mais frequência', passive: 'parry2' },
      { name: 'Corte em Cruz', desc: 'um X de lâminas que corta tudo em volta', cd: 10, use: (P, pet) => P.crossCut(pet) },
    ] },
  ourico: { mode: 'ranged', hp: 0.85, speed: 7, rate: 1.0, dmg: 0.8, shot: 'quill', sound: 'arrow',
    powers: [
      { name: 'Cusparada em Leque', desc: 'cospe 5 jatos de veneno em leque', passive: 'fan5' },
      { name: 'Cusparada Maior', desc: 'cospe 7 jatos de veneno', passive: 'fan7' },
      { name: 'Chuva de Veneno', desc: 'ergue o capelo e cospe veneno para todo lado', cd: 12, use: (P, pet) => P.quillBurst(pet) },
    ] },
};

// ---------------------------------------------------------------- um pet
class Pet {
  constructor(sys, species, owner, opts = {}) {
    this.sys = sys;
    this.id = species;
    this.sp = PET_SPECIES[species];
    this.bh = BEHAVIOR[species];
    this.name = this.sp.name;
    this.owner = owner;
    this.ghost = !!opts.ghost;        // lobo espectral / sombra do gato
    this.ttl = opts.ttl ?? Infinity;  // sombras temporárias
    this.stage = opts.stage ?? 0;
    this.rooms = 0;
    this.group = new THREE.Group();
    this.position = this.group.position;
    this.facing = 0;
    this.state = 'follow';
    this.t = 0; this.atkT = 0; this.cd = 0.6; this.hits = 0;
    this.powerCd = [3, 5, 6];
    this.walk = 0; this.mv = 0; this.time = Math.random() * 10;
    this.target = null;
    // Alvo para os inimigos (combat.pickTarget/hitPlayer/enemyStrike e projectiles.js usam estes campos).
    this.petTarget = !this.ghost; this.ally = true; this.navVel = { x: 0, z: 0 }; this.grabImmune = Infinity;
    this.maxHp = this.hpFor(this.stage); this.hp = this.maxHp; this.dead = false;
    this.shadow = makeBlobShadow(1.4);
    this.group.add(this.shadow);
    this.build();
    sys.scene.add(this.group);
  }

  get scale() { return STAGE_SCALE[3] * (this.ghost ? 0.85 : 1) * (this.giant || 1); } // todas as fases no tamanho final
  get alive() { return this.petTarget && !this.dead && this.group.visible && !this.sys.run.transition; }
  get radius() { return 0.55 * this.scale; }
  get data() { return { radius: this.radius }; }
  get hero() { return { radius: this.radius }; }
  hpFor(st) { return Math.round(HP[st] * (this.bh.hp || 1)); }
  // Golpe/flecha de inimigo que mirava o pet.
  hit(dmg, from) { this.sys.hurtPet(this, dmg, from); }
  has(p) { return !this.ghost && this.bh.powers.some((x, i) => i < this.stage && x.passive === p); }

  build() {
    if (this.rig) this.group.remove(this.rig.root);
    requestPetModel(this.id); // baixa o modelo de artista só agora (na 1ª vez o pet aparece com o modelo antigo por um instante)
    if (hasPetModel(this.id)) this.rig = buildPetGlb(this.id, this.stage, this.ghost, this.sp.color); // modelo de artista (petglb.js)
    else { this.rig = mergeRig(this.sp.build(this.stage)); this.rig.root.visible = false; } // 06/12: nenhum pet aparece com o modelo feito por código — fica invisível até o modelo de artista carregar
    if (this.ghost && !this.rig.glb) {
      const gm = new THREE.MeshStandardMaterial({ color: this.sp.color, emissive: this.sp.color, emissiveIntensity: 0.9, transparent: true, opacity: 0.45, depthWrite: false });
      this.rig.root.traverse((o) => { if (o.isMesh) { o.material = gm; o.castShadow = false; } });
    }
    this.group.add(this.rig.root);
    this.rig.root.scale.setScalar(this.scale);
    this.shadow.scale.setScalar(this.scale * (this.rig.kind === 'scorpion' ? 1.3 : 1));
  }

  place(x, z, facing = Math.PI) {
    this.position.set(x, 0, z);
    this.facing = facing;
    this.group.rotation.y = facing;
    this.state = 'follow'; this.target = null;
  }

  dmg(mul = 1) { return Math.max(1, Math.round(DMG[this.stage] * this.bh.dmg * mul * (this.ghost ? 0.5 : 1) * (this.rageT > 0 ? 1.5 : 1))); }
}

// ---------------------------------------------------------------- sistema
export class Pets {
  constructor({ scene, combat, hud, ui, run }) {
    preloadPetModels();
    Object.assign(this, { scene, combat, hud, ui, run });
    combat.pets = this; // os inimigos enxergam o pet como alvo (só quem apanhou dele)
    this.list = [];
    this.shots = [];
    this.zones = [];      // gelo no chão, nevasca
    this.dots = [];       // sangramento / veneno
    this.marked = new Set();
    this.hudEl = null;
  }

  get vfx() { return this.combat.vfx; }
  get world() { return this.combat.world; }
  main(owner) { return this.list.find((p) => p.owner === owner && !p.ghost); }

  reset() {
    for (const p of this.list) this.scene.remove(p.group);
    this.list = [];
    this.clearFx();
    this.drawHud();
  }
  clearFx() {
    for (const s of this.shots) this.scene.remove(s.obj);
    for (const z of this.zones) this.scene.remove(z.obj);
    this.shots = []; this.zones = []; this.dots = []; this.marked.clear();
  }

  preloadFor(owner) { preloadPetModels(petPool(owner.weaponId)); }
  // O ovo chocou: sorteia entre os 4 possíveis para a arma do dono.
  // Sorteia o pet de um ovo (06/12: feito quando o ninho aparece, para o ovo já ter a cara do pet).
  roll(owner) {
    const pool = petPool(owner.weaponId);
    return this.forceId && PET_SPECIES[this.forceId] ? this.forceId : pool[Math.floor(Math.random() * pool.length)]; // forceId: só os testes
  }
  hatch(owner, pos, eggId) {
    if (this.main(owner)) return this.main(owner);
    const pool = petPool(owner.weaponId);
    const id = this.forceId && PET_SPECIES[this.forceId] ? this.forceId : eggId && PET_SPECIES[eggId] && pool.includes(eggId) ? eggId : this.roll(owner);
    const pet = new Pet(this, id, owner);
    pet.place(pos.x, pos.z + 0.4, Math.PI);
    pet.born = 0;
    this.list.push(pet);
    this.vfx.burst(pos, pet.sp.color);
    this.combat.text.add(pet.name, new THREE.Vector3(pos.x, 1.4, pos.z), 'crit', 3.6);
    this.drawHud();
    return pet;
  }

  // Sala nova: pets vão junto (atrás do herói) e crescem.
  enterRoom(built, node) {
    this.clearFx();
    this.list = this.list.filter((p) => { if (p.ttl < Infinity) { this.scene.remove(p.group); return false; } return true; });
    for (const p of this.list) {
      if (!p.ghost && node.kind !== 'nest') { p.rooms++; this.checkStage(p); }
      if (!p.ghost && node.kind === 'rest' && p.dead) this.revive(p); // Sala de Descanso: o pet caído volta
      else if (!p.ghost && !p.dead) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * REGEN)); // descansa um pouco entre as salas
      const o = p.owner;
      const side = p.ghost ? (p.slot === 1 ? 1.8 : -1.8) : (this.list.indexOf(p) % 2 ? 1.4 : -1.4);
      p.place(o.position.x + side, Math.min(o.position.z + 1.2, built.halfD - 1.2), Math.PI);
      p.group.visible = o.state !== 'dead' && !p.dead;
    }
    this.drawHud();
  }

  // ---------------- vida do pet ----------------
  // Inimigo acertou o pet (combat.hitPlayer / enemyStrike / projectiles.js).
  hurtPet(p, dmg, from) {
    if (p.dead || p.ghost || this.godPets) return;
    dmg = Math.max(1, Math.round(dmg));
    p.hp -= dmg;
    p.hurtT = 0.18;
    this.combat.text.add(String(dmg), p.position, 'hurt', 1.6 * p.scale);
    this.vfx.sparks(new THREE.Vector3(p.position.x, 0.9 * p.scale, p.position.z), 0xff5040, 6);
    audio.play('thump', p.position.x, p.position.z, { v: 0.7 });
    if (from && from.position && !p.dash && !p.pounce && !p.air) { // empurrãozinho
      const dx = p.position.x - from.position.x, dz = p.position.z - from.position.z, d = Math.hypot(dx, dz) || 1;
      p.position.x += dx / d * 0.25; p.position.z += dz / d * 0.25;
      if (this.world.clampInside) this.world.clampInside(p.position, 0.5);
    }
    if (p.hp <= 0) this.die(p);
    this.drawHud();
  }
  // Caiu: some numa nuvem; os inimigos atrás dele voltam para o herói. Só volta na Sala de Descanso.
  die(p) {
    p.hp = 0; p.dead = true;
    p.dash = p.pounce = p.air = p.ball = p.dance = p.storm = p.pending = null; p.lift = 0; p.giant = 1;
    this.vfx.smoke(p.position.clone(), 0x2a2a30, 14);
    this.vfx.burst(p.position, p.sp.color);
    audio.play('thump', p.position.x, p.position.z);
    this.combat.text.add(`${p.name} caiu!`, p.position, 'crit', 3.2);
    this.hud.banner(`${p.name} caiu! Ele volta na Sala de Descanso`, 'small');
    p.group.visible = false;
    for (const e of this.combat.enemies) if (e.petAggro === p) { e.petAggro = null; if (e.target === p) e.target = null; }
    for (const g of this.list) if (g.leader === p) g.ttl = 0.01; // lobos espectrais somem junto
    this.drawHud();
  }
  revive(p) {
    p.dead = false; p.hp = p.maxHp;
    p.group.visible = true;
    this.vfx.burst(p.position, p.sp.color);
    this.combat.text.add('De volta!', p.position, 'heal', 3.0);
    this.hud.banner(`${p.name} descansou e voltou!`, 'small');
    if (p.has('pack')) this.spawnPack(p);
  }
  // Quem apanhou do pet vai atrás dele por um tempo (combat.pickTarget).
  aggroFor(e, dt) {
    const p = e.petAggro;
    if (!p) return null;
    e.petAggroT -= dt;
    if (e.petAggroT <= 0 || !p.alive || e.undead) { e.petAggro = null; return null; }
    return p;
  }
  // Golpe de corpo a corpo que mirava o pet (combat.enemyStrike).
  strikeCheck(e, inReach, dmg) {
    const t = e.target;
    if (t && t.petTarget && t.alive && inReach(t.position, t.radius)) this.hurtPet(t, dmg, e);
  }
  // Flecha/magia de um inimigo que mira o pet (projectiles.js). Só acerta o pet que ele estava mirando.
  shot(a) {
    const t = a.owner && a.owner.target;
    if (!t || !t.petTarget || !t.alive) return false;
    if (Math.hypot(t.position.x - a.x, t.position.z - a.z) >= t.radius + (a.r || 0.3)) return false;
    this.hurtPet(t, a.damage, { position: { x: a.x - a.vx * 0.05, z: a.z - a.vz * 0.05 } });
    return true;
  }

  checkStage(p) {
    let st = 0;
    for (let i = 0; i < STAGES.length; i++) if (p.rooms >= STAGES[i].at) st = i;
    if (st > p.stage) this.evolve(p, st);
  }

  // Muda de fase: aparência nova + poder novo (anúncio grande).
  evolve(p, st) {
    p.stage = st;
    const nm = glbCfg(p.id) && glbCfg(p.id).names && glbCfg(p.id).names[st];
    if (nm) p.name = nm; // Touro de Guerra → Touro Demônio
    const oldMax = p.maxHp; p.maxHp = p.hpFor(st);
    if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - oldMax) + Math.round(p.maxHp * 0.3));
    p.build();
    p.evoFx = 1.2;
    const pw = p.bh.powers[st - 1];
    this.vfx.burst(p.position, p.sp.color);
    this.vfx.heavyImpact(p.position, 0.7, true);
    audio.play('blessing', p.position.x, p.position.z);
    this.hud.banner(`${p.name} evoluiu: ${STAGES[st].name}! Novo poder: ${pw.name} · Vida ${p.maxHp} · Dano ${p.dmg()}`, 'big');
    this.combat.text.add(STAGES[st].name + '!', p.position, 'crit', 3.2);
    // Lobo no ápice: a matilha espectral.
    if (p.has('pack') && !p.dead) this.spawnPack(p);
    this.drawHud();
  }
  spawnPack(p) {
    const st = p.stage;
    for (const slot of [1, 2]) {
      const g = new Pet(this, p.id, p.owner, { ghost: true, stage: st });
      g.slot = slot; g.leader = p;
      g.place(p.position.x + (slot === 1 ? 1.5 : -1.5), p.position.z, p.facing);
      this.list.push(g);
    }
    this.drawHud();
  }

  // Teste (fotos): um pet parado de cada espécie/fase, sem cérebro.
  showcase(id, stage, x, z, owner) {
    const p = new Pet(this, id, owner, { stage });
    p.place(x, z, 0); p.statue = true;
    this.list.push(p);
    return p;
  }

  // Teste: pula para a próxima fase.
  debugGrow() {
    for (const p of this.list) if (!p.ghost && p.stage < 3) { p.rooms = STAGES[p.stage + 1].at; this.checkStage(p); }
    this.drawHud();
  }

  // ---------------- HUD: linha do pet embaixo das poções ----------------
  drawHud() {
    const box = document.querySelector('#hud .hp');
    if (!box) return;
    if (!this.hudEl) {
      this.hudEl = document.createElement('div');
      this.hudEl.className = 'petline';
      this.hudEl.style.cssText = 'display:none;align-items:center;gap:6px;margin:3px 0;font:12px Georgia,serif;color:#e9dcc4;text-shadow:0 1px 2px #000';
      box.insertBefore(this.hudEl, box.querySelector('.bless'));
    }
    const p = this.list.find((x) => !x.ghost && x.owner === this.run.player);
    if (!p) { this.hudEl.style.display = 'none'; return; }
    const next = STAGES[p.stage + 1];
    const col = '#' + p.sp.color.toString(16).padStart(6, '0');
    const left = next ? ` · ${STAGES[p.stage + 1].name} em ${next.at - p.rooms} sala${next.at - p.rooms === 1 ? '' : 's'}` : '';
    const pw = p.bh.powers.slice(0, p.stage).map((x) => x.name).join(', ');
    this.hudEl.style.display = 'flex';
    this.hudEl.title = (pw ? `Poderes: ${pw}` : 'Ainda filhote') + ` · Vida ${p.maxHp} · Dano ${p.dmg()}`;
    const k = Math.max(0, p.hp / p.maxHp);
    const bar = p.dead ? `<span style="color:#ff7a6a">caído · volta na Sala de Descanso</span>`
      : `<span style="position:relative;width:70px;height:7px;background:#2a1a16;border:1px solid #000;border-radius:3px;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:${(k * 100).toFixed(0)}%;background:${k > 0.35 ? '#5ad46a' : '#e0603a'}"></span></span><span style="color:#cfc2a8;font-size:11px">${Math.ceil(p.hp)}/${p.maxHp}</span>`;
    this.hudEl.innerHTML = `<span style="color:${col};font-size:15px">🐾</span><b style="color:${col}">${p.name}</b>${bar}<span style="color:#bfae90">${STAGES[p.stage].name}${left}</span>`;
  }

  // ---------------- ajudantes ----------------
  foes() { return this.combat.enemies.filter((e) => e.alive && e.targetable && !e.undead); }
  near(x, z, r) { return this.foes().filter((e) => Math.hypot(e.position.x - x, e.position.z - z) < r + (e.data.radius || 0.6)); }
  pick(pet) {
    const o = pet.owner;
    let best = null, bd = Infinity;
    for (const e of this.foes()) {
      const dO = Math.hypot(e.position.x - o.position.x, e.position.z - o.position.z);
      if (dO > 16) continue;
      const d = Math.hypot(e.position.x - pet.position.x, e.position.z - pet.position.z) + dO * 0.35 + (e === pet.target ? -2 : 0);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  // Dano do pet (sem atordoar, a não ser que peça).
  hit(pet, e, dmg, opts = {}) {
    if (!e.alive || !e.targetable) return false;
    const dx = e.position.x - pet.position.x, dz = e.position.z - pet.position.z, d = Math.hypot(dx, dz) || 1;
    if (e.petMarkT > 0) dmg = Math.round(dmg * 1.25);
    this.combat.bonusDamage(e, dmg, dx / d, dz / d, opts.cls || 'dmg', pet.owner, !opts.stagger);
    if (opts.push && e.alive) e.vel.set(dx / d, 0, dz / d).multiplyScalar(opts.push * Math.max(0.3, e.data.knockback ?? 1));
    if (opts.daze && e.alive) e.daze(e.data.boss ? Math.min(opts.daze, 0.5) : opts.daze);
    if (e.alive && !opts.noAggro) { // apanhou do pet: vai atrás dele
      const main = pet.ghost ? pet.leader : pet;
      if (main && main.petTarget && main.alive) { if (e.petAggro !== main && e.target !== main) e.target = main; e.petAggro = main; e.petAggroT = e.data.boss ? AGGRO * 0.5 : AGGRO; }
    }
    return !e.alive;
  }
  freeze(e, t) { if (e.alive) e.freeze(e.data.boss ? Math.min(t, 1.0) : t, this.combat); }
  dot(pet, e, dps, t, cls, stack = false) {
    const cur = this.dots.find((d) => d.e === e && d.cls === cls);
    if (cur) { cur.t = Math.max(cur.t, t); cur.dps = stack ? Math.min(cur.dps + dps, dps * 6) : Math.max(cur.dps, dps); return; }
    this.dots.push({ e, dps, t, tick: 0.5, cls, pet });
    this.combat.text.add(cls === 'poison' ? 'Envenenado!' : 'Sangrando!', e.position, cls === 'poison' ? 'poison' : 'bleed', 2.8);
  }
  say(pet, text) { this.combat.text.add(text, pet.position, 'crit', 2.6 * pet.scale + 0.6); }

  // ---------------- projéteis do pet ----------------
  shotMesh(kind, color) {
    const g = new THREE.Group();
    const M = (c, e = 0) => new THREE.MeshStandardMaterial({ color: c, emissive: e || 0, emissiveIntensity: e ? 2 : 0, roughness: 0.4, metalness: 0.4 });
    const add = (geo, m, sx, sy, sz, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); g.add(o); return o; };
    const SP = new THREE.SphereGeometry(1, 10, 8), CN = new THREE.ConeGeometry(1, 1, 8);
    if (kind === 'feather' || kind === 'blade') {
      const o = add(SP, M(kind === 'blade' ? 0xc8d4e0 : 0x3a404c, kind === 'blade' ? 0x2a6a8a : 0), 0.08, 0.02, 0.42);
      if (kind === 'blade') o.material.metalness = 0.9;
    } else if (kind === 'quill') { // 06/12: cuspe de veneno da naja (gota verde esticada com rastro)
      const v = new THREE.MeshStandardMaterial({ color: 0x7adf3a, emissive: 0x4aff1a, emissiveIntensity: 1.4, roughness: 0.2, transparent: true, opacity: 0.9 });
      add(SP, v, 0.11, 0.11, 0.2); add(SP, v, 0.07, 0.07, 0.14, 0, 0, -0.22); add(SP, v, 0.045, 0.045, 0.1, 0, 0, -0.4);
    } else if (kind === 'crow') {
      add(SP, M(0x111114), 0.16, 0.13, 0.3);
      for (const sx of [-1, 1]) { const w = add(new THREE.PlaneGeometry(0.6, 0.25), new THREE.MeshStandardMaterial({ color: 0x15151a, side: THREE.DoubleSide }), 1, 1, 1, sx * 0.3, 0.05, 0); w.rotation.x = -Math.PI / 2; w.userData.wing = sx; }
    } else if (kind === 'wisp') {
      add(SP, new THREE.MeshBasicMaterial({ color: 0xd8b0ff }), 0.18, 0.18, 0.18);
    } else {
      add(SP, new THREE.MeshBasicMaterial({ color: kind === 'fire' ? 0xffd080 : 0xf0e0ff }), 0.16, 0.16, 0.16);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.vfx.sparkTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.scale.setScalar(kind === 'orb' || kind === 'fire' || kind === 'wisp' ? 1.3 : 0.6);
    g.add(sp);
    return g;
  }
  shoot(pet, x, z, ang, o) {
    const obj = this.shotMesh(o.kind, o.color ?? pet.sp.color);
    obj.position.set(x, o.y ?? 1.0, z);
    obj.rotation.y = ang;
    this.scene.add(obj);
    const s = { obj, pet, x, z, y: o.y ?? 1.0, vx: Math.sin(ang) * o.speed, vz: Math.cos(ang) * o.speed, speed: o.speed, dmg: o.dmg, r: o.r ?? 0.5, life: o.life ?? 1.2,
      pierce: !!o.pierce, hitSet: new Set(), onHit: o.onHit, home: o.home, back: o.back, kind: o.kind, t: 0, max: o.max ?? (o.pierce ? 99 : 1), fall: o.fall };
    this.shots.push(s);
    return s;
  }
  updateShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.t += dt;
      if (s.fall) { // cai do teto (chuva de orbes / fogo)
        s.y -= s.fall * dt;
        s.obj.position.y = s.y;
        if (s.y <= 0.3) { s.onHit && s.onHit(s); this.scene.remove(s.obj); this.shots.splice(i, 1); }
        continue;
      }
      if (s.home) { // procura um inimigo
        if (!s.tgt || !s.tgt.alive) s.tgt = this.near(s.x, s.z, 14).sort((a, b) => Math.hypot(a.position.x - s.x, a.position.z - s.z) - Math.hypot(b.position.x - s.x, b.position.z - s.z))[0];
        if (s.tgt) {
          const a = Math.atan2(s.tgt.position.x - s.x, s.tgt.position.z - s.z), cur = Math.atan2(s.vx, s.vz);
          const na = cur + wrap(a - cur) * Math.min(1, dt * s.home);
          s.vx = Math.sin(na) * s.speed; s.vz = Math.cos(na) * s.speed;
        }
      }
      if (s.back && s.t > s.life * 0.55 && !s.returning) { s.returning = true; s.hitSet.clear(); }
      if (s.returning) {
        const o = s.pet.position, a = Math.atan2(o.x - s.x, o.z - s.z);
        s.vx = Math.sin(a) * s.speed; s.vz = Math.cos(a) * s.speed;
        if (Math.hypot(o.x - s.x, o.z - s.z) < 0.8) s.t = 99;
      }
      s.x += s.vx * dt; s.z += s.vz * dt;
      s.obj.position.set(s.x, s.y, s.z);
      s.obj.rotation.y = Math.atan2(s.vx, s.vz);
      if (s.kind === 'crow') s.obj.children.forEach((c) => { if (c.userData.wing) c.rotation.z = c.userData.wing * Math.sin(s.t * 30) * 0.8; });
      let dead = s.t > s.life * (s.back ? 1.6 : 1) || (this.world.blocked && !s.home && this.world.blocked(s.x, s.z, 0.1) && !s.returning);
      for (const e of this.foes()) {
        if (dead) break;
        if (s.hitSet.has(e)) continue;
        if (Math.hypot(e.position.x - s.x, e.position.z - s.z) > s.r + (e.data.radius || 0.6)) continue;
        s.hitSet.add(e);
        this.hit(s.pet, e, s.dmg, { cls: s.kind === 'fire' ? 'burn' : 'dmg' });
        if (s.onHit) s.onHit(s, e);
        if (s.hitSet.size >= s.max) dead = true;
      }
      if (dead) { this.scene.remove(s.obj); this.shots.splice(i, 1); }
    }
  }

  // ---------------- zonas no chão (gelo, nevasca) ----------------
  zone(x, z, r, life, color, tick) {
    const obj = new THREE.Mesh(new THREE.CircleGeometry(r, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    obj.rotation.x = -Math.PI / 2; obj.position.set(x, 0.08, z);
    this.scene.add(obj);
    this.zones.push({ obj, x, z, r, life, age: 0, tick, every: 0 });
  }
  updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zn = this.zones[i];
      zn.age += dt; zn.every -= dt;
      zn.obj.material.opacity = 0.4 * Math.min(1, (zn.life - zn.age) / 0.5);
      if (zn.every <= 0) { zn.every = 0.25; for (const e of this.near(zn.x, zn.z, zn.r)) zn.tick(e, zn); }
      if (zn.age >= zn.life) { this.scene.remove(zn.obj); this.zones.splice(i, 1); }
    }
  }

  // ======================= PODERES =======================
  howl(pet) {
    audio.play('howl', pet.position.x, pet.position.z);
    this.say(pet, 'Uivo!');
    this.vfx.ring(pet.position, 0x8a6cff, 6, 0.8);
    for (const e of this.near(pet.position.x, pet.position.z, 6.5)) { e.slow = Math.max(e.slow || 0, 3.5); this.combat.text.add('Lento', e.position, 'block', 2.6); }
    pet.atkT = 0.6; pet.atkKind = 'howl';
  }
  dive(pet, mul) { // corvo: rasante em linha
    const e = pet.target || this.pick(pet); if (!e) return false;
    const a = Math.atan2(e.position.x - pet.position.x, e.position.z - pet.position.z);
    this.say(pet, 'Rasante!');
    audio.play('caw', pet.position.x, pet.position.z);
    pet.dash = { a, t: 0, dur: 0.45, speed: 26, hit: new Set(), dmg: pet.dmg(mul), push: 4 };
    return true;
  }
  charge(pet, mul, knockAll = false) { // grifo / javali: investida em linha
    const e = pet.target || this.pick(pet); if (!e) return false;
    const a = Math.atan2(e.position.x - pet.position.x, e.position.z - pet.position.z);
    this.say(pet, pet.id === 'javali' ? 'Investida!' : 'Investida!');
    audio.play('swing', pet.position.x, pet.position.z);
    pet.dash = { a, t: 0, dur: 0.5, speed: 20, hit: new Set(), dmg: pet.dmg(mul), push: 9, daze: knockAll ? 1.2 : 0.8, dust: true };
    return true;
  }
  flock(pet) { // corvo ápice: bando de corvos teleguiados
    audio.play('flock', pet.position.x, pet.position.z);
    this.say(pet, 'Revoada!');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.shoot(pet, pet.position.x + Math.sin(a), pet.position.z + Math.cos(a), a, { kind: 'crow', speed: 11, dmg: pet.dmg(0.8), life: 3.2, home: 4, r: 0.6, max: 3, y: 1.4 + Math.random() * 0.6, color: 0x5a5a6a });
    }
  }
  pull(pet) { // golem: atração
    this.say(pet, 'Atração!');
    audio.play('mist', pet.position.x, pet.position.z);
    this.vfx.ring(pet.position, 0x5ad8ff, 7, 0.9);
    for (const e of this.near(pet.position.x, pet.position.z, 8)) {
      const dx = pet.position.x - e.position.x, dz = pet.position.z - e.position.z, d = Math.hypot(dx, dz) || 1;
      if (d < 1.6) continue;
      e.vel.set(dx / d, 0, dz / d).multiplyScalar(Math.min(14, d * 2.4) * (e.data.boss ? 0.3 : 1));
      this.hit(pet, e, pet.dmg(0.5), { cls: 'block' });
      this.vfx.bolt(new THREE.Vector3(pet.position.x, 1.2, pet.position.z), new THREE.Vector3(e.position.x, 1.0, e.position.z), 0x5ad8ff);
    }
    pet.atkT = 0.5; pet.atkKind = 'slam';
  }
  quake(pet) { // golem: terremoto
    this.say(pet, 'Terremoto!');
    audio.play('mechSlam', pet.position.x, pet.position.z);
    this.vfx.heavyImpact(pet.position, 1.6);
    this.vfx.ring(pet.position, 0x5ad8ff, 6.5, 1);
    this.run.cam.shake(0.5);
    for (const e of this.near(pet.position.x, pet.position.z, 6.5)) this.hit(pet, e, pet.dmg(1.6), { daze: 1.2, push: 6 });
    pet.atkT = 0.7; pet.atkKind = 'slam';
  }
  goldDive(pet) { // grifo: mergulho dourado
    const e = pet.target || this.pick(pet); if (!e) return false;
    this.say(pet, 'Mergulho Dourado!');
    pet.air = { t: 0, up: 0.5, down: 0.3, x0: pet.position.x, z0: pet.position.z, tx: e.position.x, tz: e.position.z, h: 5,
      land: () => {
        audio.play('hitHeavy', pet.position.x, pet.position.z);
        this.vfx.heavyImpact(pet.position, 1.3);
        this.vfx.burst(pet.position, 0xffd36a);
        this.run.cam.shake(0.35);
        for (const f of this.near(pet.position.x, pet.position.z, 3.8)) this.hit(pet, f, pet.dmg(2.4), { daze: 1, push: 7 });
      } };
    return true;
  }
  rage(pet, t) { pet.rageT = t; this.say(pet, 'Fúria!'); audio.play('growl', pet.position.x, pet.position.z); this.vfx.burst(pet.position, 0xff4a1a); }
  bigBall(pet) { // pangolim: bola gigante rolando pela sala
    const e = pet.target || this.pick(pet); if (!e) return false;
    this.say(pet, 'Bola Gigante!');
    pet.giant = 2.0; pet.rig.root.scale.setScalar(pet.scale); pet.shadow.scale.setScalar(pet.scale);
    pet.ball = { t: 0, dur: 4, a: Math.atan2(e.position.x - pet.position.x, e.position.z - pet.position.z), hit: new Map() };
    audio.play('mechRoar', pet.position.x, pet.position.z);
    return true;
  }
  pierce(pet) { // escorpião: ferrão que atravessa
    const e = pet.target || this.pick(pet); if (!e) return false;
    const a = Math.atan2(e.position.x - pet.position.x, e.position.z - pet.position.z);
    pet.facing = a;
    this.say(pet, 'Ferroada!');
    const from = new THREE.Vector3(pet.position.x, 0.9, pet.position.z), to = from.clone().add(new THREE.Vector3(Math.sin(a) * 10, 0, Math.cos(a) * 10));
    this.vfx.beamLine(from, to, 0x7dff4a, 0.5, 0.9, 0xeaffd0);
    for (const f of this.foes()) {
      const dx = f.position.x - pet.position.x, dz = f.position.z - pet.position.z;
      const along = dx * Math.sin(a) + dz * Math.cos(a), side = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
      if (along > 0 && along < 10.5 && side < 1.1 + (f.data.radius || 0.6)) { this.hit(pet, f, pet.dmg(2.2), { push: 3 }); this.dot(pet, f, Math.ceil(pet.dmg(0.35)), 5, 'poison'); }
    }
    pet.atkT = 0.5; pet.atkKind = 'sting';
    audio.play('snap', pet.position.x, pet.position.z);
    return true;
  }
  chest(pet) { // gorila: bate no peito
    this.say(pet, 'UH-UH-UH!');
    audio.play('mechRoar', pet.position.x, pet.position.z);
    const o = pet.owner;
    o.iframes = Math.max(o.iframes || 0, 3);
    this.combat.text.add('Invencível!', o.position, 'crit', 3.2);
    this.vfx.burst(o.position, 0xffd36a);
    this.vfx.ring(pet.position, 0xffd36a, 5.5, 1);
    for (const e of this.near(pet.position.x, pet.position.z, 5.5)) e.daze(e.data.boss ? 0.5 : 1.5);
    pet.atkT = 0.9; pet.atkKind = 'chest';
  }
  orbRain(pet) { // coruja: chuva de orbes
    this.say(pet, 'Chuva de Orbes!');
    audio.play('orb', pet.position.x, pet.position.z);
    const list = this.foes();
    for (let i = 0; i < 12; i++) {
      const e = list[i % Math.max(1, list.length)];
      const x = e ? e.position.x + rnd(-1, 1) : pet.position.x + rnd(-5, 5), z = e ? e.position.z + rnd(-1, 1) : pet.position.z + rnd(-5, 5);
      const s = this.shoot(pet, x, z, 0, { kind: 'orb', speed: 0, dmg: 0, life: 9, y: 7 + i * 0.6, color: 0xb070ff });
      s.fall = 11;
      s.onHit = (sh) => { this.vfx.burst(new THREE.Vector3(sh.x, 0, sh.z), 0xb070ff); for (const f of this.near(sh.x, sh.z, 1.8)) this.hit(pet, f, pet.dmg(1.1)); };
    }
  }
  storm(pet) { // raposa: tempestade
    this.say(pet, 'Tempestade!');
    audio.play('thunder', pet.position.x, pet.position.z);
    pet.storm = { t: 5, every: 0 };
  }
  split(pet) { // gato: três sombras por 8 s
    this.say(pet, 'Três Sombras!');
    audio.play('mist', pet.position.x, pet.position.z);
    for (const slot of [1, 2]) {
      const g = new Pet(this, pet.id, pet.owner, { ghost: true, stage: pet.stage, ttl: 8 });
      g.slot = slot; g.leader = pet;
      g.place(pet.position.x + (slot === 1 ? 1.4 : -1.4), pet.position.z, pet.facing);
      this.vfx.smoke(g.position.clone(), 0x9a4dff, 8);
      this.list.push(g);
    }
  }
  blizzard(pet) { // lince: nevasca
    this.say(pet, 'Nevasca!');
    audio.play('iceWave', pet.position.x, pet.position.z);
    const x = pet.position.x, z = pet.position.z;
    this.zone(x, z, 6, 5, 0x8fe3ff, (e, zn) => {
      e.slow = Math.max(e.slow || 0, 0.6);
      if (Math.random() < 0.5) this.hit(pet, e, Math.ceil(pet.dmg(0.25)), { cls: 'block' });
      if (zn.age > 4.6 && !zn.froze?.has(e)) { (zn.froze ||= new Set()).add(e); this.freeze(e, 2.5); }
    });
    for (let i = 0; i < 30; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.vfx.iceTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const a = Math.random() * 6.28, r = Math.random() * 6;
      s.position.set(x + Math.cos(a) * r, 3 + Math.random() * 2, z + Math.sin(a) * r); s.scale.setScalar(0.5);
      this.vfx.add(s, 5, (o, k, dt) => { o.position.y -= dt * 2.5; if (o.position.y < 0) o.position.y = 4; o.position.x += Math.sin(k * 40 + a) * dt * 2; o.material.opacity = 1 - k * 0.6; });
    }
  }
  breath(pet) { // dragonete: sopro de fogo
    const e = pet.target || this.pick(pet); if (!e) return false;
    const a = Math.atan2(e.position.x - pet.position.x, e.position.z - pet.position.z);
    pet.facing = a;
    const big = pet.has('breath2'), range = big ? 7 : 5.2, half = big ? 0.6 : 0.45;
    this.say(pet, 'Sopro de Fogo!');
    audio.play('fireRoar', pet.position.x, pet.position.z);
    this.vfx.flameCone(new THREE.Vector3(pet.position.x, 0.8, pet.position.z), a, range, half, 0xff7a2a, big);
    for (const f of this.foes()) {
      const dx = f.position.x - pet.position.x, dz = f.position.z - pet.position.z, d = Math.hypot(dx, dz);
      if (d > range + 0.6 || Math.abs(wrap(Math.atan2(dx, dz) - a)) > half + 0.15) continue;
      this.hit(pet, f, pet.dmg(big ? 1.6 : 1.2), { cls: 'burn' });
      f.burn = Math.max(f.burn || 0, 3); f.burnDps = Math.max(f.burnDps || 0, Math.ceil(pet.dmg(big ? 0.6 : 0.4)));
    }
    pet.atkT = 0.6; pet.atkKind = 'breath';
    return true;
  }
  meteors(pet) { // dragonete: chuva de fogo
    this.say(pet, 'Chuva de Fogo!'); pet.atkT = 0.6; pet.atkKind = 'howl';
    audio.play('fireRoar', pet.position.x, pet.position.z);
    const list = this.foes();
    for (let i = 0; i < 10; i++) {
      const e = list[i % Math.max(1, list.length)];
      const x = e ? e.position.x + rnd(-1.2, 1.2) : pet.position.x + rnd(-6, 6), z = e ? e.position.z + rnd(-1.2, 1.2) : pet.position.z + rnd(-6, 6);
      const s = this.shoot(pet, x, z, 0, { kind: 'fire', speed: 0, dmg: 0, life: 9, y: 8 + i * 0.9, color: 0xff7a2a });
      s.fall = 13;
      s.onHit = (sh) => {
        const at = new THREE.Vector3(sh.x, 0, sh.z);
        this.vfx.heavyImpact(at, 0.8, true); this.vfx.flameLick(sh.x, sh.z, 1.6);
        for (const f of this.near(sh.x, sh.z, 2)) { this.hit(pet, f, pet.dmg(1.3), { cls: 'burn' }); f.burn = Math.max(f.burn || 0, 3); f.burnDps = Math.max(f.burnDps || 0, Math.ceil(pet.dmg(0.4))); }
      };
    }
  }
  bladeDance(pet) { // pantera: dança de lâminas
    if (!this.foes().length) return false;
    this.say(pet, 'Dança de Lâminas!');
    audio.play('saberOn', pet.position.x, pet.position.z);
    pet.dance = { n: 6, t: 0 };
    return true;
  }
  featherStorm(pet) { // falcão
    this.say(pet, 'Tempestade de Penas!');
    audio.play('flock', pet.position.x, pet.position.z);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.shoot(pet, pet.position.x, pet.position.z, a, { kind: 'blade', speed: 18, dmg: pet.dmg(0.9), life: 1.0, pierce: true, back: pet.has('boomerang'), y: 1.2, color: 0x6fe3ff });
    }
  }
  frenzy(pet) { pet.frenzyT = 6; this.say(pet, 'Frenesi!'); audio.play('growl', pet.position.x, pet.position.z); this.vfx.burst(pet.position, 0xff3a4a); }
  crossCut(pet) { // louva-a-deus: corte em X
    this.say(pet, 'Corte em Cruz!');
    audio.play('saberSwing', pet.position.x, pet.position.z);
    const c = new THREE.Vector3(pet.position.x, 1, pet.position.z);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const d = new THREE.Vector3(Math.sin(pet.facing + a) * 4.5, 0, Math.cos(pet.facing + a) * 4.5);
      this.vfx.beamLine(c.clone().sub(d), c.clone().add(d), 0xffe27a, 0.45, 1, 0xffffff);
    }
    for (const e of this.near(pet.position.x, pet.position.z, 4.8)) this.hit(pet, e, pet.dmg(2.2), { daze: 0.8, push: 4 });
    pet.atkT = 0.5; pet.atkKind = 'slash';
  }
  quillBurst(pet) { // 06/12: Naja Atiradora — chuva de veneno (era o ouriço explosivo)
    this.say(pet, 'Chuva de Veneno!');
    audio.play('balShot', pet.position.x, pet.position.z);
    this.vfx.heavyImpact(pet.position, 1, true);
    for (const e of this.near(pet.position.x, pet.position.z, 2.8)) this.hit(pet, e, pet.dmg(1.4), { push: 6 });
    const venom = (s, f) => { if (f && f.alive) this.dot(pet, f, Math.max(1, Math.round(pet.dmg(0.15))), 2, 'poison'); };
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      this.shoot(pet, pet.position.x, pet.position.z, a, { kind: 'quill', speed: 20, dmg: pet.dmg(0.7), life: 0.7, pierce: true, y: 0.8, color: 0x9aff4a, onHit: venom });
    }
    pet.atkT = 0.5; pet.atkKind = 'curl';
  }

  // ======================= ATAQUE BÁSICO =======================
  strike(pet, e) {
    const bh = pet.bh;
    const dx = e.position.x - pet.position.x, dz = e.position.z - pet.position.z;
    pet.hits++;
    let mul = 1;
    const behind = Math.abs(wrap(Math.atan2(-dx, -dz) - e.facing)) > 2.0; // pelas costas do inimigo
    if (bh.backstab && behind) { mul = pet.has('back3') ? 3 : 2; this.combat.text.add('Crítico!', e.position, 'crit', 2.8); }
    const opts = {};
    if (pet.has('stun3') && pet.hits % 3 === 0) opts.daze = 1.2;
    if (pet.has('knock40') && Math.random() < 0.4) { opts.daze = 1.0; opts.push = 5; }
    if (bh.heavy) opts.push = opts.push || 2.5;
    if (pet.id === 'gorila' && pet.hits % 3 === 0) {
      mul *= 1.6;
      if (pet.has('throw3')) { opts.push = 11; opts.daze = 1.0; }
      if (pet.has('shock3')) { this.vfx.ring(e.position, 0xffd36a, 3, 0.8); for (const f of this.near(e.position.x, e.position.z, 3)) if (f !== e) this.hit(pet, f, pet.dmg(0.6), { push: 4 }); }
    }
    const died = this.hit(pet, e, pet.dmg(mul), opts);
    audio.play(bh.sound || 'hit', e.position.x, e.position.z);
    this.vfx.sparks(new THREE.Vector3(e.position.x, 1.0, e.position.z), pet.sp.color, 5);
    // efeitos por pet
    if (pet.has('bleed')) this.dot(pet, e, Math.ceil(pet.dmg(0.25)), 4, 'bleed');
    if (pet.has('bleedStack')) this.dot(pet, e, Math.ceil(pet.dmg(0.15)), 4, 'bleed', true);
    if (pet.has('poison')) this.dot(pet, e, Math.ceil(pet.dmg(pet.has('poison2') ? 0.5 : 0.28)), 5, 'poison', true);
    if (pet.id === 'gato') { e.petMarkT = 6; this.marked.add(e); }
    if (pet.id === 'lince') {
      const every = pet.has('freeze3') ? 3 : bh.freezeEvery;
      if (pet.hits % every === 0) this.freeze(e, 1.6);
    }
    if (pet.has('chain2')) this.chain(pet, e, pet.has('chain4') ? 4 : 2);
    else if (bh.zap) this.vfx.sparks(new THREE.Vector3(e.position.x, 1.1, e.position.z), 0x7fd8ff, 8);
    if (pet.has('leap') && (died || Math.random() < 0.5)) pet.leapNext = true;
    if (pet.frenzyT > 0) { const o = pet.owner; if (o.hp < o.maxHp && o.state !== 'dead') { o.hp = Math.min(o.maxHp, o.hp + 1); } }
    if (pet.has('bounce2') && pet.bounceLeft === undefined) pet.bounceLeft = pet.has('bounce4') ? 4 : 2;
  }
  chain(pet, from, n) {
    let cur = from; const done = new Set([from]);
    for (let i = 0; i < n; i++) {
      let best = null, bd = 6.5;
      for (const o of this.foes()) { if (done.has(o)) continue; const d = Math.hypot(o.position.x - cur.position.x, o.position.z - cur.position.z); if (d < bd) { bd = d; best = o; } }
      if (!best) break;
      done.add(best);
      this.vfx.lightning(new THREE.Vector3(cur.position.x, 1.2, cur.position.z), new THREE.Vector3(best.position.x, 1.2, best.position.z), 0x7fd8ff);
      this.hit(pet, best, pet.dmg(0.7), { cls: 'burn' });
      cur = best;
    }
  }
  fire(pet, e) {
    const bh = pet.bh, a = Math.atan2(e.position.x - pet.position.x, e.position.z - pet.position.z);
    const y = pet.rig.fly ? 1.6 : 0.8;
    const o = { kind: bh.shot, speed: bh.shot === 'orb' ? 15 : 22, dmg: pet.dmg(), life: 0.9, y, r: 0.5 };
    if (bh.shot === 'orb' && pet.has('orbBoom')) o.onHit = (s) => { this.vfx.burst(new THREE.Vector3(s.x, 0, s.z), 0xb070ff); for (const f of this.near(s.x, s.z, 2.2)) if (!s.hitSet.has(f)) this.hit(pet, f, pet.dmg(0.6)); };
    if (bh.shot === 'fire') { o.onHit = (s, f) => { if (f) { f.burn = Math.max(f.burn || 0, 2.5); f.burnDps = Math.max(f.burnDps || 0, Math.ceil(pet.dmg(0.3))); } }; o.color = 0xff7a2a; }
    if (bh.shot === 'feather' && pet.has('coins')) o.onHit = (s, f) => { if (f && Math.random() < 0.3 && this.combat.onCoin) { this.combat.onCoin(f.position.clone().setY(0), 2 + Math.floor(Math.random() * 4)); this.combat.text.add('Moedas!', f.position, 'gold', 2.6); } };
    if (bh.shot === 'blade') { o.back = pet.has('boomerang'); o.pierce = o.back; o.life = o.back ? 1.1 : 0.8; }
    let n = 1, spread = 0;
    if (bh.shot === 'orb' && pet.has('orb2')) { n = 2; spread = 0.1; } // 06/12: com 0,25 os dois orbes passavam dos lados do alvo
    if (bh.fan) { n = pet.has('fan5') ? 5 : bh.fan; spread = 0.7; }
    if (bh.shot === 'quill') { n = pet.has('fan7') ? 7 : pet.has('fan5') ? 5 : 1; spread = 0.9; o.y = 1.0; o.onHit = (s, f) => { if (f && f.alive) this.dot(pet, f, Math.max(1, Math.round(pet.dmg(0.15))), 2, 'poison'); }; } // naja: o cuspe envenena de leve
    for (let i = 0; i < n; i++) {
      const aa = a + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0);
      this.shoot(pet, pet.position.x + Math.sin(aa) * 0.6, pet.position.z + Math.cos(aa) * 0.6, aa, { ...o });
    }
    audio.play(bh.sound || 'arrow', pet.position.x, pet.position.z);
  }

  // ======================= ATUALIZAÇÃO =======================
  update(dt, time) {
    if (!this.list.length && !this.shots.length) return;
    const run = this.run;
    const fighting = (run.waves && run.waves.active) || this.foes().length > 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      if (p.ttl < Infinity && (p.ttl -= dt) <= 0) { this.vfx.smoke(p.position.clone(), p.sp.color, 8); this.scene.remove(p.group); this.list.splice(i, 1); continue; }
      if (p.leader && !this.list.includes(p.leader)) { this.scene.remove(p.group); this.list.splice(i, 1); continue; }
      if (run.transition || this.bench) { this.animate(p, dt); continue; } // bench: Sala do Duelo (pets assistem)
      p.group.visible = p.owner.state !== 'dead' && !p.dead;
      if (!p.group.visible) continue;
      if (p.hurtT > 0) p.hurtT -= dt;
      if (!p.statue) this.think(p, dt, fighting);
      this.animate(p, dt);
    }
    // Gato: marcado que morre vira fantasma.
    for (const e of [...this.marked]) {
      if (!e.alive) {
        this.marked.delete(e);
        const cat = this.list.find((c) => c.id === 'gato' && !c.ghost && c.has('souls'));
        if (cat && e.petMarkT > 0) {
          const n = cat.has('souls2') ? 2 : 1;
          for (let k = 0; k < n; k++) this.shoot(cat, e.position.x, e.position.z, Math.random() * 6.28, { kind: 'wisp', speed: 9, dmg: cat.dmg(0.9), life: 6, home: 5, max: 3, y: 1.3, color: 0x9a4dff });
          this.vfx.smoke(e.position.clone(), 0x9a4dff, 8);
        }
      } else if (e.petMarkT > 0) e.petMarkT -= dt;
    }
    // Sangramento / veneno.
    for (let i = this.dots.length - 1; i >= 0; i--) {
      const d = this.dots[i];
      d.t -= dt; d.tick -= dt;
      if (!d.e.alive || d.t <= 0) { this.dots.splice(i, 1); continue; }
      if (d.tick <= 0) { d.tick = 0.5; this.hit(d.pet, d.e, Math.max(1, Math.round(d.dps * 0.5)), { cls: d.cls === 'poison' ? 'poison' : 'bleed', noAggro: true }); }
    }
    this.updateShots(dt);
    this.updateZones(dt);
    void time;
  }

  // Cérebro: seguir o dono, escolher alvo, chegar perto/atirar, usar poderes.
  think(p, dt, fighting) {
    const bh = p.bh, o = p.owner, w = this.world;
    p.t += dt; p.cd -= dt * (p.rageT > 0 || p.frenzyT > 0 ? (p.frenzyT > 0 ? 3 : 1.8) : 1) * (p.has('fast') ? 1.5 : 1);
    if (p.rageT > 0) p.rageT -= dt;
    if (p.frenzyT > 0) p.frenzyT -= dt;
    if (p.evoFx > 0) p.evoFx -= dt;
    if (p.atkT > 0) p.atkT -= dt;
    for (let i = 0; i < 3; i++) p.powerCd[i] -= dt;
    let moveX = 0, moveZ = 0, speed = bh.speed * (p.rageT > 0 ? 1.4 : 1);
    // --- movimentos especiais ---
    if (p.air) { // grifo: sobe e mergulha
      const A = p.air; A.t += dt;
      const k = Math.min(1, A.t / (A.up + A.down));
      p.position.x = A.x0 + (A.tx - A.x0) * k; p.position.z = A.z0 + (A.tz - A.z0) * k;
      p.lift = A.t < A.up ? (A.t / A.up) * A.h : A.h * (1 - (A.t - A.up) / A.down);
      if (A.t >= A.up + A.down) { p.lift = 0; p.air = null; A.land(); }
      return;
    }
    if (p.dash) { // investida / rasante
      const D = p.dash; D.t += dt;
      p.facing = D.a;
      const step = D.speed * dt;
      p.position.x += Math.sin(D.a) * step; p.position.z += Math.cos(D.a) * step;
      if (w.clampInside) w.clampInside(p.position, 0.6);
      if (D.dust && Math.random() < 0.5) this.vfx.dust(p.position, new THREE.Vector3(-Math.sin(D.a), 0, -Math.cos(D.a)), 2);
      for (const e of this.near(p.position.x, p.position.z, 1.3 * p.scale)) if (!D.hit.has(e)) { D.hit.add(e); this.hit(p, e, D.dmg, { push: D.push, daze: D.daze }); }
      p.mv = 1; p.walk += dt * 18;
      if (D.t >= D.dur) p.dash = null;
      return;
    }
    if (p.ball) { // pangolim: bola gigante
      const B = p.ball; B.t += dt;
      p.position.x += Math.sin(B.a) * 13 * dt; p.position.z += Math.cos(B.a) * 13 * dt;
      const before = p.position.clone();
      if (w.clampInside) w.clampInside(p.position, 1.2);
      if (before.distanceTo(p.position) > 0.01) { B.a = Math.atan2(-Math.sin(B.a) * (Math.abs(before.x - p.position.x) > 0.01 ? 1 : -1), -Math.cos(B.a) * (Math.abs(before.z - p.position.z) > 0.01 ? 1 : -1)); this.run.cam.shake(0.15); audio.play('clang', p.position.x, p.position.z); }
      for (const e of this.near(p.position.x, p.position.z, 1.8)) { const last = B.hit.get(e) || -9; if (B.t - last > 0.6) { B.hit.set(e, B.t); this.hit(p, e, p.dmg(1.4), { push: 9, daze: 0.6 }); } }
      p.rolling = true; p.facing = B.a;
      if (B.t >= B.dur) { p.ball = null; p.giant = 1; p.rolling = false; p.rig.root.scale.setScalar(p.scale); p.shadow.scale.setScalar(p.scale); this.vfx.burst(p.position, p.sp.color); }
      return;
    }
    if (p.dance) { // pantera: corta vários seguidos
      const Dn = p.dance; Dn.t -= dt;
      if (Dn.t <= 0) {
        const list = this.foes();
        if (!list.length || Dn.n <= 0) { p.dance = null; p.group.visible = true; }
        else {
          const e = list[Math.floor(Math.random() * list.length)];
          const a = Math.random() * 6.28;
          this.vfx.smoke(p.position.clone(), 0x222230, 5);
          p.position.set(e.position.x + Math.sin(a) * 1.3, 0, e.position.z + Math.cos(a) * 1.3);
          p.facing = Math.atan2(e.position.x - p.position.x, e.position.z - p.position.z);
          this.hit(p, e, p.dmg(1.8), { cls: 'crit', daze: 0.4 });
          this.vfx.beamLine(new THREE.Vector3(p.position.x, 1, p.position.z), new THREE.Vector3(e.position.x, 1, e.position.z), 0xd8dde8, 0.3, 1, 0xffffff);
          audio.play('saberSwing', e.position.x, e.position.z);
          Dn.n--; Dn.t = 0.2; p.atkT = 0.2; p.atkKind = 'bite';
        }
      }
      return;
    }
    if (p.storm) { // raposa: tempestade
      p.storm.t -= dt; p.storm.every -= dt;
      if (p.storm.every <= 0) {
        p.storm.every = 0.4;
        const list = this.foes();
        if (list.length) {
          const e = list[Math.floor(Math.random() * list.length)];
          this.vfx.lightning(new THREE.Vector3(e.position.x + rnd(-1, 1), 9, e.position.z), new THREE.Vector3(e.position.x, 0.5, e.position.z), 0x7fd8ff, 0.4);
          this.vfx.burst(e.position, 0x7fd8ff);
          this.hit(p, e, p.dmg(1.1), { cls: 'burn', daze: 0.3 });
          audio.play('zap', e.position.x, e.position.z);
        }
      }
      if (p.storm.t <= 0) p.storm = null;
    }
    // --- passivos ---
    if (p.has('wingshield')) { p.shieldT = (p.shieldT || 0) - dt; if (p.shieldT <= 0) { p.shieldT = 0.1; const n = this.combat.smashProjectiles(o, o.position.x, o.position.z, 3) + this.combat.smashProjectiles(o, p.position.x, p.position.z, 2.2); if (n) this.combat.text.add('Barrado!', p.position, 'block', 2.6); } }
    if (p.has('trail') && p.mv > 0.3) { p.trailT = (p.trailT || 0) - dt; if (p.trailT <= 0) { p.trailT = 0.35; this.zone(p.position.x, p.position.z, 1.0 * p.scale, 3, 0x8fe3ff, (e) => { e.slow = Math.max(e.slow || 0, 1.2); }); } }
    if (p.has('parry')) {
      p.parryT = (p.parryT || 0) - dt;
      if (p.parryT <= 0) for (const e of this.near(p.position.x, p.position.z, 3.2)) {
        if (e.state === 'attack' && e.anim && e.anim.progress && e.anim.progress() < 0.6) {
          e.daze(e.data.boss ? 0.4 : 0.9);
          this.combat.text.add('Aparado!', e.position, 'block', 2.8);
          this.vfx.sparks(new THREE.Vector3(e.position.x, 1.3, e.position.z), 0xffe27a, 10);
          audio.play('saberClash', e.position.x, e.position.z);
          p.parryT = p.has('parry2') ? 2.2 : 4; p.atkT = 0.3; p.atkKind = 'slash';
          break;
        }
      }
    }
    // --- alvo e poderes ---
    if (!p.ghost && fighting && p.stage > 0) {
      for (let i = 0; i < p.stage; i++) {
        const pw = bh.powers[i];
        if (!pw.use || p.powerCd[i] > 0) continue;
        if (!this.near(p.position.x, p.position.z, 10).length && !this.near(o.position.x, o.position.z, 10).length) continue;
        p.target = p.target && p.target.alive ? p.target : this.pick(p);
        const r = pw.use(this, p);
        p.powerCd[i] = r === false ? 1 : pw.cd;
        if (r !== false) return;
      }
    }
    if (!p.target || !p.target.alive || !p.target.targetable || p.retarget <= 0) { p.target = fighting ? this.pick(p) : null; p.retarget = 0.8; }
    p.retarget = (p.retarget ?? 0) - dt;
    const e = p.target;
    if (e) {
      const dx = e.position.x - p.position.x, dz = e.position.z - p.position.z, d = Math.hypot(dx, dz) || 0.01;
      const reach = (bh.reach ?? 1.5) * Math.max(0.8, p.scale) + (e.data.radius || 0.6);
      const want = Math.atan2(dx, dz);
      if (bh.mode === 'ranged') {
        const keep = 6.5;
        if (d > 10) { moveX = dx / d; moveZ = dz / d; }
        else if (d < keep - 2 && !p.rig.fly && !p.rig.glb) { moveX = -dx / d; moveZ = -dz / d; speed *= 0.7; }
        p.facing += wrap(want - p.facing) * Math.min(1, dt * 10);
        if (d <= 11 && p.cd <= 0) { p.cd = bh.rate; this.fire(p, e); p.atkT = 0.3; p.atkKind = 'shoot'; }
      } else if (p.rig.glb && !p.dash) {
        if (!p.pounce && p.atkT <= 0 && this.special(p, e, d, want, reach, bh, dt)) return; // 06/12: sumir (pantera) e rolar (pangolim) também nos pets de modelo
        // Modelo de artista (lobo): chega trotando, encara o alvo e dá o bote de verdade —
        // de longe salta mordendo (o corpo voa até o alvo), de perto empina e golpeia com as garras avançando um passo.
        p.facing += wrap(want - p.facing) * Math.min(1, dt * (p.pounce ? 3 : 8));
        if (!p.pounce && p.atkT <= 0) {
          const facingOk = Math.abs(wrap(want - p.facing)) < 0.5;
          const noLeap = glbCfg(p.id) && glbCfg(p.id).noLeap; // golem/escorpião: não saltam, golpeiam de perto
          if (d <= reach + (noLeap ? 0.4 : 2.8 * Math.max(0.7, p.scale)) && p.cd <= 0 && facingOk) {
            p.cd = bh.rate * 1.15;
            const far = d > reach + 0.4 && !noLeap;
            const go = Math.max(0.15, d - reach * 0.75);
            p.pounce = { a: want, dist: go, t: 0, dur: far ? 0.36 : 0.3, lift: far ? Math.min(0.9, 0.25 + go * 0.18) * Math.max(0.7, p.scale) : 0.05, k: 0 };
            p.atkT = far ? 0.45 : 0.75; p.atkKind = far ? 'leap' : bh.heavy && glbCfg(p.id).heavy && p.hits % 3 === 2 ? 'slam' : 'claw';
            p.pending = { e, at: far ? 0.33 : 0.25 };
          } else if (d > reach * 0.85) { moveX = dx / d; moveZ = dz / d; if (d < reach + 3 && !noLeap) speed = 1.1 * Math.max(0.6, p.scale); } // perto: anda à espreita (animação de espreita)
        }
      } else {
        if (this.special(p, e, d, want, reach, bh, dt)) return;
        if (d > reach) { moveX = dx / d; moveZ = dz / d; }
        p.facing += wrap(want - p.facing) * Math.min(1, dt * 12);
        if (d <= reach + 0.3 && p.cd <= 0) {
          p.cd = bh.rate;
          p.atkT = 0.35; p.atkKind = pet_atk(p);
          p.pending = { e, at: 0.15 };
        }
      }
    } else {
      // Segue o dono (fica de lado, um pouco atrás).
      const side = p.ghost ? (p.slot === 1 ? 1 : -1) : 1;
      const ox = o.position.x + Math.cos(o.facing ?? 0) * 1.9 * side - Math.sin(o.facing ?? 0) * 1.4;
      const oz = o.position.z - Math.sin(o.facing ?? 0) * 1.9 * side - Math.cos(o.facing ?? 0) * 1.4;
      const dx = ox - p.position.x, dz = oz - p.position.z, d = Math.hypot(dx, dz);
      if (d > 0.7) { moveX = dx / d; moveZ = dz / d; speed = p.rig.glb && d < 2.5 ? 1.0 : Math.max(4, Math.min(bh.speed * 1.2, d * 3)); } // modelo de artista: chegando perto, passa a andar
      else p.facing += wrap((o.facing ?? 0) - p.facing) * Math.min(1, dt * 3);
      if (d > 14) { p.position.set(ox, 0, oz); this.vfx.smoke(p.position.clone(), p.sp.color, 6); } // ficou muito longe: aparece do lado
    }
    // Golpe pendente (dano no meio da mordida).
    if (p.pending) {
      p.pending.at -= dt;
      if (p.pending.at <= 0) {
        const tg = p.pending.e; p.pending = null;
        const reach = (bh.reach ?? 1.5) * Math.max(0.8, p.scale) + (tg.data.radius || 0.6) + 0.8;
        if (tg.alive && Math.hypot(tg.position.x - p.position.x, tg.position.z - p.position.z) <= reach) {
          if (bh.reach > 3) { // escorpião: ferrão de longe
            this.vfx.beamLine(new THREE.Vector3(p.position.x, 1.0 * p.scale, p.position.z), new THREE.Vector3(tg.position.x, 1.0, tg.position.z), 0x7dff4a, 0.15, 0.8, 0xeaffd0);
          }
          this.strike(p, tg);
          if (p.bounceLeft > 0) this.bounce(p, tg);
        }
      }
    }
    if (p.afterRoll && !p.dash) { p.afterRoll = false; p.rolling = false; if (p.target && p.target.alive) { this.strike(p, p.target); if (p.bounceLeft > 0) this.bounce(p, p.target); } }
    // Bote do lobo (modelo de artista): avança até o alvo com um arco de salto.
    if (p.pounce) {
      const P = p.pounce; P.t += dt;
      const k = Math.min(1, P.t / P.dur), ease = (x) => 1 - (1 - x) * (1 - x);
      const step = (ease(k) - ease(P.k)) * P.dist; P.k = k;
      p.position.x += Math.sin(P.a) * step; p.position.z += Math.cos(P.a) * step;
      if (w.resolveCircle) w.resolveCircle(p.position, 0.45 * p.scale);
      if (w.clampInside) w.clampInside(p.position, 0.5);
      p.lift = Math.sin(k * Math.PI) * P.lift;
      if (k >= 1) { p.pounce = null; p.lift = 0; if (P.lift > 0.2) this.vfx.dust(p.position, new THREE.Vector3(Math.sin(P.a), 0, Math.cos(P.a)), 3); }
      moveX = moveZ = 0;
    }
    if (p.rig.glb) speed = glbGaitSpeed(p, speed); // só velocidades em que as patas acompanham o chão (passo ou galope)
    // Movimento.
    if (moveX || moveZ) {
      const st = speed * dt;
      p.position.x += moveX * st; p.position.z += moveZ * st;
      if (!p.rig.fly && w.resolveCircle) w.resolveCircle(p.position, 0.45 * p.scale);
      if (w.clampInside) w.clampInside(p.position, 0.5);
      if (!e) p.facing += wrap(Math.atan2(moveX, moveZ) - p.facing) * Math.min(1, dt * 10);
      p.mv += (Math.min(1, speed / 8) - p.mv) * Math.min(1, dt * 8);
    } else p.mv += (0 - p.mv) * Math.min(1, dt * 8);
    p.walk += dt * (4 + speed * 1.1) * p.mv / Math.max(0.6, p.scale);
  }

  // Golpes especiais de base de alguns pets (iguais no modelo antigo e no de artista). true = já agiu neste quadro.
  special(p, e, d, want, reach, bh, dt) {
    const w = this.world;
        // Gato/Pantera: some e aparece nas costas do alvo.
        if (bh.blink && d > 3 && p.cd <= 0 && (p.blinkCd = (p.blinkCd ?? 0) - dt) <= 0) {
          p.blinkCd = 2.5;
          this.vfx.smoke(p.position.clone(), 0x14121a, 6);
          const back = (e.facing ?? 0) + Math.PI;
          p.position.set(e.position.x + Math.sin(back) * reach * 0.9, 0, e.position.z + Math.cos(back) * reach * 0.9);
          if (w.clampInside) w.clampInside(p.position, 0.5);
          p.facing = Math.atan2(e.position.x - p.position.x, e.position.z - p.position.z);
          this.vfx.smoke(p.position.clone(), 0x14121a, 6);
          return true;
        }
        if (p.leapNext) { // pantera: salto para outro inimigo
          p.leapNext = false;
          const other = this.foes().filter((f) => f !== e).sort((a, b) => Math.hypot(a.position.x - p.position.x, a.position.z - p.position.z) - Math.hypot(b.position.x - p.position.x, b.position.z - p.position.z))[0];
          if (other) { p.target = other; p.dash = { a: Math.atan2(other.position.x - p.position.x, other.position.z - p.position.z), t: 0, dur: 0.22, speed: 24, hit: new Set(), dmg: p.dmg(1.2), push: 2 }; return true; }
        }
        if (bh.roll && d > reach && d < 7 && p.cd <= 0) { // pangolim: rola até o alvo
          p.cd = bh.rate;
          p.dash = { a: want, t: 0, dur: Math.min(0.5, d / 18), speed: 18, hit: new Set(), dmg: p.dmg(), push: 5, ball: true };
          p.rolling = true;
          p.afterRoll = true;
          return true;
        }
    return false;
  }

  // Pangolim: quica para o próximo inimigo.
  bounce(p, from) {
    p.bounceLeft--;
    const next = this.foes().filter((f) => f !== from).sort((a, b) => Math.hypot(a.position.x - from.position.x, a.position.z - from.position.z) - Math.hypot(b.position.x - from.position.x, b.position.z - from.position.z))[0];
    if (!next || Math.hypot(next.position.x - from.position.x, next.position.z - from.position.z) > 8) { p.bounceLeft = undefined; return; }
    p.target = next;
    p.dash = { a: Math.atan2(next.position.x - p.position.x, next.position.z - p.position.z), t: 0, dur: 0.3, speed: 20, hit: new Set(), dmg: p.dmg(0.8), push: 5 };
    p.rolling = true; p.afterRoll = false;
    if (p.bounceLeft <= 0) p.bounceLeft = undefined;
  }

  // ======================= ANIMAÇÃO (por código) =======================
  animate(p, dt) {
    if (!p.rig.glb && hasPetModel(p.id)) p.build(); // o modelo de artista terminou de carregar
    if (p.rig.glb) return animateGlb(p, dt);
    const r = p.rig, t = (p.time += dt);
    const atk = p.atkT > 0 ? Math.sin((1 - p.atkT / 0.35) * Math.PI) : 0;
    const k = p.atkKind;
    p.group.rotation.y += wrap(p.facing - p.group.rotation.y) * Math.min(1, dt * 14);
    const ph = p.walk, mv = p.mv;
    const breathe = Math.sin(t * 2.2) * 0.02;
    const flyH = r.fly ? 1.3 + Math.sin(t * 2.4) * 0.15 : 0;
    p.group.position.y = (p.lift || 0) + flyH * (p.rig.kind === 'bird' ? 0.9 : 1);
    if (p.rolling) { r.body.rotation.x += dt * 22; r.body.position.y = r.baseY * 0.7; for (const l of r.legs) l.hip.visible = false; if (r.head) r.head.visible = false; }
    else {
      if (r.body.rotation.x > 0.5) r.body.rotation.x = 0;
      for (const l of r.legs) l.hip.visible = true; if (r.head) r.head.visible = true;
      r.body.position.y = r.baseY + breathe + Math.abs(Math.sin(ph)) * 0.05 * mv;
      r.body.rotation.x = -(r.tilt || 0) + (r.fly ? 0.1 : 0) - (k === 'bite' || k === 'slash' ? atk * 0.15 : 0) + (k === 'chest' ? -atk * 0.5 : 0);
      r.body.position.z = (k === 'bite' || k === 'slash' || k === 'sting' ? atk * 0.35 : 0);
    }
    // Pernas.
    for (const l of r.legs) {
      if (l.spider) {
        const off = l.i * Math.PI / 2 + (l.side > 0 ? Math.PI : 0);
        l.hip.rotation.y = (l.base ??= l.hip.rotation.y) + Math.sin(ph + off) * 0.3 * mv;
        l.hip.rotation.z = (l.baseZ ??= l.hip.rotation.z) + Math.max(0, Math.sin(ph + off + 1.2)) * 0.25 * mv * l.side;
        continue;
      }
      if (l.bird) { l.hip.rotation.x = r.fly ? 0.9 : 0; continue; }
      const off = l.biped ? (l.side > 0 ? 0 : Math.PI) : ((l.front === (l.side > 0)) ? 0 : Math.PI);
      if (r.fly) { l.hip.rotation.x = (l.rest || 0) + (l.front ? -0.6 : 0.9); l.knee.rotation.x = l.front ? 0.9 : -0.6; continue; }
      l.hip.rotation.x = (l.rest || 0) + Math.sin(ph + off) * 0.55 * mv;
      l.knee.rotation.x = (l.front ? -1 : 1) * Math.max(0, Math.sin(ph + off + (l.front ? -0.8 : 0.8))) * 0.7 * mv;
    }
    // Cabeça e mandíbula.
    if (r.neck && !p.rolling) {
      r.neck.rotation.x = Math.sin(t * 1.3) * 0.04 + (k === 'bite' ? -atk * 0.35 : 0) + (k === 'howl' ? -atk * 0.9 : 0) + (k === 'breath' ? -atk * 0.2 : 0);
      r.neck.rotation.y = Math.sin(t * 0.7) * 0.12 * (1 - mv);
    }
    if (r.jaw) r.jaw.rotation.x = (k === 'bite' || k === 'howl' || k === 'breath' || k === 'shoot' ? atk * 0.7 : 0) + Math.max(0, Math.sin(t * 0.9)) * 0.04;
    // Cauda.
    r.tails.forEach((chain, ci) => chain.forEach((seg, i) => {
      seg.rotation.y = Math.sin(t * (3 + mv * 4) - i * 0.6 + ci) * (0.12 + mv * 0.12);
      if (r.kind === 'quad') seg.rotation.x = (i === 0 ? 0 : 0.05) + Math.sin(t * 2 - i) * 0.04;
    }));
    if (r.kind === 'scorpion') r.tail.forEach((seg, i) => { seg.rotation.x = 0.42 + (k === 'sting' || p.pending ? atk * 0.3 : 0) + Math.sin(t * 2 + i * 0.5) * 0.03; });
    if (r.kind === 'bird' && r.tail[0]) r.tail[0].rotation.x = Math.sin(t * 3) * 0.08;
    // Asas.
    for (const wg of r.wings) {
      if (wg.folded) { wg.pivot.rotation.z = wg.side * (k ? atk * 0.8 : 0); continue; }
      if (r.fly || p.air) {
        const f = r.kind === 'bird' ? 9 : 7;
        wg.pivot.rotation.y = wg.side * -0.15;
        wg.pivot.rotation.z = wg.side * Math.sin(t * f) * 0.65;
      } else {
        const open = p.dash ? 0.9 : atk * 0.6;
        wg.pivot.rotation.y = wg.side * (Math.PI / 2 - 0.35) * (1 - open);
        wg.pivot.rotation.z = wg.side * (0.35 + Math.sin(t * 1.5) * 0.03) * (1 - open) + wg.side * open * Math.sin(t * 12) * 0.4;
      }
    }
    // Braços (golem / louva-a-deus).
    for (const a of r.arms || []) {
      if (r.kind === 'golem') {
        const punch = (k === 'bite' || k === 'slam') ? atk : 0;
        a.shoulder.rotation.x = Math.sin(ph + (a.side > 0 ? Math.PI : 0)) * 0.4 * mv - punch * (k === 'slam' ? 2.2 : (p.hits % 2 === (a.side > 0 ? 0 : 1) ? 1.5 : 0.2));
        a.elbow.rotation.x = -0.3 - punch * 0.4;
      } else {
        const slash = (k === 'bite' || k === 'slash') ? atk : 0;
        a.shoulder.rotation.x = -2.4 + slash * 1.3 + Math.sin(t * 1.6 + a.side) * 0.05;
        a.elbow.rotation.x = -0.6 - slash * 0.9;
      }
    }
    for (const c of r.claws || []) { const s = Math.max(0, Math.sin(t * 2 + c.side)) * 0.25 + (p.pending ? 0.4 : 0); c.f1.rotation.y = c.side * s; c.f2.rotation.y = -c.side * s; }
    // Brilhos (respirando) e aura.
    const pulse = 0.75 + Math.sin(t * 3) * 0.25;
    for (const g of r.eyeGlows) g.material.opacity = 0.45 * pulse + (p.rageT > 0 || p.frenzyT > 0 ? 0.4 : 0);
    for (let i = 0; i < r.spin.length; i++) r.spin[i].rotation.z += Math.sin(t * 4 + i) * 0.002;
    if (r.aura) {
      const A = r.aura.userData;
      A.ring.rotation.z += dt * 0.8;
      A.ring.material.opacity = 0.35 + Math.sin(t * 2.5) * 0.15;
      for (const m of A.motes) {
        m.userData.ph = (m.userData.ph + dt * 0.35) % 1;
        const q = m.userData.ph;
        m.position.set(Math.cos(m.userData.a + t * 0.5) * 0.9, q * A.h, Math.sin(m.userData.a + t * 0.5) * 0.9);
        m.material.opacity = Math.sin(q * Math.PI) * 0.85;
      }
    }
    if (p.evoFx > 0) { const s = p.scale * (1 + Math.sin(p.evoFx * 20) * 0.08 * p.evoFx); r.root.scale.setScalar(s); if (p.evoFx - dt <= 0) r.root.scale.setScalar(p.scale); }
    p.shadow.visible = true;
    p.shadow.position.y = 0.02 - p.group.position.y;
  }
}

// Tipo de animação do golpe básico.
function pet_atk(p) { return p.rig.kind === 'golem' ? 'bite' : p.rig.kind === 'mantis' ? 'slash' : p.rig.kind === 'scorpion' ? 'sting' : 'bite'; }
