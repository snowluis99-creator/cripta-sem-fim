import { statGold, resetStats } from './runstats.js';
import { DIFF } from './difficulty.js';
// A partida (uma descida): monta cada sala, tranca as portas, roda as ondas, dá a recompensa
// e leva os heróis para a sala escolhida. Também cuida do mercador, do baú e da cama de descanso.
// Co-op: cada jogador tem as próprias bênçãos, poções e ouro; as recompensas saem em dobro (uma para cada,
// com um anel da cor do dono no chão). A sala de descanso traz o parceiro caído de volta.
import * as THREE from 'three';
import { audio } from './audio.js';
import { ROOMS, coopRoom } from './dungeon/rooms.js';
import { buildRoom } from './dungeon/builder.js';
import { themedRoom } from './dungeon/necrotheme.js';
import { NecroRooms } from './necrorooms.js';
import { generateFloor, NODE_INFO, FLOORS } from './dungeon/generator.js';
import { repairShield } from './shield.js';
import { updateSpikes } from './traps.js';
import { rollBlessings, rollShop, rollPacts, rollUltBlessings, ensureEpic, RARITY, BLESSINGS, blockKind, BLESSING_BY_ID } from './blessings.js';
import { Pickup, iconFor } from './rewards.js';
import { Merchant } from './merchant.js';
import { Mercenary, ALLY } from './ally.js';
import { Tavern } from './tavern.js';
import { save } from './save.js';
import { WEAPON_PRICE, ownsWeapon, equippedWeapon, ownKey, eqKey, WEAPONS, HEROES, HERO_IDS, HERO_PRICE, HERO_SEL, heroKey, ownsHero, selectedHero, heroArticle } from './heroes.js';
import { UnlockScene } from './unlock.js';
import { darkRoomClear, darkCarryOut, darkCarryIn } from './darkkit.js';
import { undeadDied } from './undead.js';
import { makeEnemyDummies } from './prewarm.js';
import { padlockOpen, eggShards, shakeEgg, eggColor } from './smuggler.js';
import { Pets } from './pets.js';
import { RIVAL_CLASSES, RIVAL_NAME, RIVAL_SHORT, DUEL, rivalAura, CRIMSON } from './rival.js';
import { pvpStart, pvpStop } from './pvp.js';
import { giveRivalBlessings, BOT } from './duelbot.js';
import { BetGame, BET } from './bet.js';

const PRICES = { potion: 150 };
// Mercador do andar 2 (14/12): capuz e capa num roxo bem escuro (combina com a cripta).
export function necroMerchant(model) {
  model.traverse((o) => {
    if (!o.isMesh || !/Hood|Cape/.test(o.name)) return;
    o.material = o.material.clone(); o.material.map = null; o.material.color.setHex(0x2a1240); o.material.needsUpdate = true;
  });
}
const GOLD_REWARD = [600, 600]; // sala do ouro
const FADE = 0.35;
export const PLAYER_COLORS = { 1: 0xffa040, 2: 0x4aa0ff };

// 01/12 (pedido do dono): os brilhos dos ícones das portas estavam com cores fortes demais.
// Puxa a cor para o cinza (menos saturada) e deixa o brilho mais fraco; o modelo (moedas, poção…) fica igual.
const SOFT = { gray: 0.55, dim: 0.6 };
const tmpCol = new THREE.Color();
function softIcon(icon) {
  icon.traverse((o) => {
    if (!o.isSprite) return;
    const c = o.material.color, l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    c.lerp(tmpCol.setRGB(l, l, l), SOFT.gray).multiplyScalar(SOFT.dim);
  });
  return icon;
}

// Ícones e nomes em cima das portas. infos[i] = { key, text, sp } (ou null). Usado também pelo Jogador 2.
export function decorateDoors(scene, ui, built, infos) {
  const icons = [];
  built.doors.forEach((d, i) => {
    const info = infos[i];
    if (!info) return;
    const icon = softIcon(iconFor(info.key));
    icon.position.set(d.x, 5.2, d.z + 1.2);
    scene.add(icon);
    icons.push(icon);
    d.label = ui.addLabel(`<span${info.sp ? ' class="sp"' : ''}>${info.text}</span>`, new THREE.Vector3(d.x, 6.6, d.z + 1.2), 'door');
  });
  return icons;
}

// Uma linha sobre cada herói (aviso da cadeira na Taverna).
function heroDesc(h) {
  return h === 'mage' ? 'Ataca de longe com magia; barreira mágica para bloquear. Menos vida (50).'
    : h === 'rogue' ? 'Rápido, com armas de arremesso; as Adagas têm 25% de crítico; 10% de chance de desviar de qualquer golpe. 70 de vida, sem escudo.'
      : 'Corpo a corpo com escudo. 100 de vida.';
}

export class Run {
  constructor(g) {
    // g: { scene, player, combat, waves, world, vfx, debris, hud, ui, cam }
    Object.assign(this, g);
    this.built = null;
    this.pickups = [];
    this.icons = [];
    this.npc = null;
    this.waves.onClear = () => this.roomCleared();
    this.combat.kit2.waves = this.waves; // Espada e Escudo (2ª leva): Duelo, Vassalo e Espada Amaldiçoada olham as ondas
    this.waves.hold = () => this.rewardsPending();
    this.transition = null;   // { t, node } enquanto troca de sala
    this.roomVersion = 0;     // co-op: muda a cada sala nova
    this.doorInfos = [];
    this.pendingChoice = null; // co-op: bênção que o Jogador 2 está escolhendo
    this.choiceSeq = 0;
    this.pickupSeq = 0;
    this.tavern = new Tavern({ scene: this.scene, ui: this.ui });
    this.unlock = new UnlockScene({ scene: this.scene, vfx: this.vfx, tavern: this.tavern, players: this.players, cam: this.cam, text: this.combat.text });
    this.inTavern = false;
    this.combat.necroFin.onBlast = (x, z) => { // cratera: recompensa que ficou no meio vai para a borda
      for (const q of this.pickups) {
        const dx = q.pos.x - x, dz = q.pos.z - z, d = Math.hypot(dx, dz);
        if (q.taken || d > 4.4) continue;
        const a = d > 0.1 ? Math.atan2(dx, dz) : 0;
        q.pos.x = x + Math.sin(a) * 4.8; q.pos.z = z + Math.cos(a) * 4.8;
        q.group.position.x = q.pos.x; q.group.position.z = q.pos.z;
      }
      if (this.onWreck) this.onWreck(x, z); // co-op
    };
    this.combat.onKeyDrop = (pos) => this.dropKey(pos); // Contrabandista derrotado: a chave cai
    this.necro = new NecroRooms(this); // salas de necromante do andar 2 (círculo, altares, caixões...)
    this.combat.necro = this.necro;
    this.waves.holdClear = () => this.necro.holdClear();
    this.pets = new Pets({ scene: this.scene, combat: this.combat, hud: this.hud, ui: this.ui, run: this }); // pets (ovo do Ninho Escondido)
  }

  get players() { return this.combat.players; }
  get coop() { return this.players.length > 1; }
  // Ouro do Jogador 1 (cada jogador tem o seu).
  get gold() { return this.player.gold; }
  set gold(v) { this.player.gold = v; }

  // Progresso permanente de cada jogador (Jogador 2 do co-op: cópia que chegou do computador dele).
  saveOf(pl) { return pl === this.player ? save.data : pl.saveData || null; }

  // Começo de tudo (e depois de cada morte/vitória): a Taverna. Heróis zerados; a descida começa pela porta.
  start() {
    this.floorNum = 0;
    this.victoryTimer = 0;
    this.inTavern = true;
    this.floor = { steps: [[{ kind: 'descend', label: 'Descer à Cripta' }]] };
    this.step = 0;
    this.history = [];
    this.pendingChoice = null;
    this.doorAsk = null;
    this.hired = false;       // mercador contratado para a próxima luta de chefe
    this.rivalAlly = null;    // Duelo vencido: o rival ajuda na próxima luta de chefe
    this.banked = false;
    for (const p of this.players) { this.equipSaved(p); p.reset(0, 0); }
    this.pets.reset(); // pet só dura a descida
    this.enter({ kind: 'tavern', room: 'taverna' }, true);
  }

  // Herói e arma escolhidos no progresso salvo do jogador (testes: Cavaleiro com a espada).
  equipSaved(p, initial = false) {
    const sv = this.saveOf(p);
    if (initial || !sv) { p.setHero('knight', WEAPONS.knight[0].id); return; }
    const hero = selectedHero(sv.ups);
    p.setHero(hero, equippedWeapon(sv.ups, hero));
  }

  // Taverna: monta de novo os heróis da mesa e o suporte de armas (depois de trocar de herói).
  rebuildTavern() {
    for (const p of [...this.pickups]) if (p.opts.item === 'weapon' || p.opts.item === 'hero') this.removePickup(p);
    this.tavern.build((p) => this.addPickup(p), null, this.player.heroId, (h) => ownsHero(save.data.ups, h));
    this.tavernVersion = (this.tavernVersion || 0) + 1; // co-op: o Jogador 2 remonta a decoração da Taverna
  }

  // Herói que a cadeira oferece a este jogador (na cadeira do herói dele, senta o Cavaleiro).
  seatHero(p, pl) { return p.opts.heroId === pl.heroId ? 'knight' : p.opts.heroId; }

  // Porta da Taverna: começa uma descida nova com a arma escolhida.
  beginDescent(opts = {}) {
    this.inTavern = false;
    this.floorNum = 1;
    this.victoryTimer = 0;
    this.floor = generateFloor(1, Math.random, { coop: this.coop });
    this.rivalAlly = null;
    this.step = 0;            // quantas salas já passou
    this.history = [];        // tipos das salas visitadas (minimapa)
    this.startTime = performance.now();
    this.pendingChoice = null;
    this.doorAsk = null;
    this.banked = false;
    this.combat.kills = 0;
    this.waves.cleared = 0;
    for (const p of this.players) { this.equipSaved(p, opts.noUpgrades); p.reset(0, 0); resetStats(p); }
    this.hud.setBlessings({}, BLESSINGS, RARITY);
    this.pets.reset();
    this.enter(this.floor.first, true);
    this.hud.banner(`Andar 1 — ${FLOORS[1].name}`, 'big');
  }

  // Fim da descida (morte ou vitória): o ouro que sobrou vira Ouro de Alma. Uma vez só. Devolve o texto da tela.
  bankSoul(won) {
    if (this.banked || this.inTavern) return this.bankText || '';
    this.banked = true;
    const lines = [];
    for (const p of this.players) {
      const gain = Math.max(0, Math.floor(p.gold));
      const upd = (s) => { s.soul += gain; s.soulTotal = (s.soulTotal || 0) + gain; s.runs = (s.runs || 0) + 1; s.best = Math.max(s.best || 0, this.floorNum); if (won) s.wins = (s.wins || 0) + 1; };
      if (p === this.player) save.update(upd);
      else if (p.localGuest) save.update((s) => { s.soul += gain; s.soulTotal = (s.soulTotal || 0) + gain; }); // co-op local: vai para a mesma conta
      else if (p.saveData) { upd(p.saveData); p.saveData.rev = (p.saveData.rev || 0) + 1; }
      const total = p.localGuest ? save.data.soul : this.saveOf(p)?.soul ?? gain;
      const who = this.coop ? `Jogador ${p.id}: ` : '';
      lines.push(`${who}<span class="soulline">+${gain} Ouro de Alma</span> &nbsp;(total: <b>${total}</b>)`);
    }
    this.bankText = `<br>${lines.join('<br>')}<br><small>O ouro que sobrou virou Ouro de Alma. Gaste na Taverna.</small>`;
    return this.bankText;
  }

  get nextOptions() { return this.floor.steps[this.step] || []; }

  // ---------- Montar uma sala ----------
  enter(node, instant = false) {
    this.clearRoom();
    this.endDuel();
    this.endBet();
    this.node = node;
    this.doorsOpen = false;
    this.cleared = !node.waves; // névoa da sala (atmos.js): some quando a luta acaba
    this.timers = [];
    this.roomVersion++;
    if (node.kind !== 'tavern' && node.kind !== 'nest') this.history.push(node.kind === 'combat' ? node.reward : node.kind); // Ninho: continua o mesmo passo
    // Fôlego: cura um pouco ao entrar numa sala nova.
    for (const p of this.players) {
      p.openerReady = p.stats.opener > 0; p.openerLive = false; p.openerUsed = false; // Quebra-Gelo: o 1º combo desta sala que acertar
      p.clawNineUsed = false; // Sete Vidas (Garras): vale de novo nesta sala
      const rh = p.stats.roomHeal;
      if (rh > 0 && this.history.length > 1 && p.state !== 'dead') {
        const healed = p.heal(rh);
        if (healed) this.combat.text.add(`+${healed}`, p.position, 'heal');
      }
    }
    const room = themedRoom(this.coop ? coopRoom(node.room) : ROOMS[node.room], node.room, this.inTavern ? 0 : this.floorNum); // co-op: sala um pouco maior; andar 2: tema de necromante
    // Clandestinos: a única saída é a porta do cadeado, que leva ao Ninho (o passo do andar não avança).
    const options = node.kind === 'smuggler' ? [{ kind: 'nest', room: 'ninho', label: 'Cadeado' }] : this.nextOptions;
    const slots = this.chooseSlots(room, options.length);
    this.slots = slots;
    const built = buildRoom(room, { doors: slots, mood: node.mood }); // mood: sala rachada/alagada (só visual)
    this.built = built;
    this.scene.add(built.group);
    this.world.clear();
    built.colliders.forEach((r) => this.world.addRect(...r));
    this.world.setBounds(built.halfW, built.halfD, built.wallHalf ?? 0.5);
    this.combat.necroFin.built = built; // a explosão do cajado do Necromante destrói esta sala
    this.combat.props.setRoom(built, this.world); // objetos quebráveis
    this.combat.demo.setRoom(built, this.world); // Demolidor: pilares que dá para derrubar
    this.combat.ele.setRoom(built); // Blecaute (Cajado Elétrico): tochas da sala
    this.combat.fire2.setRoom(built); // Tochas Vivas (Cajado de Fogo)
    this.combat.props.onDrop = (pos) => { // baú quebrado (10%): poção no chão para quem pegar primeiro
      this.addPickup(new Pickup('potion', pos, { amount: 1, free: true }));
      this.combat.text.add('Poção!', pos, 'heal', 3);
    };
    this.combat.onCoin = (pos, n) => { // Batedor de Carteira (Duas Adagas): uma moeda no chão
      const g = this.addPickup(new Pickup('gold', pos, { amount: n, free: true }));
      g.group.scale.setScalar(0.5);
    };
    this.combat.props.onCoins = (pos) => { // qualquer objeto quebrado (10%): umas moedas no chão
      const g = this.addPickup(new Pickup('gold', pos, { amount: 5 + Math.floor(Math.random() * 8), free: true }));
      g.group.scale.setScalar(0.75);
      this.combat.text.add('Moedas!', pos, 'gold', 3);
    };
    // Portas: cada uma leva a uma opção do próximo passo, com ícone em cima.
    this.doorInfos = built.doors.map((d, i) => {
      d.node = options[i];
      if (!d.node) return null;
      const key = d.node.kind === 'combat' ? d.node.reward : d.node.kind === 'descend' ? 'exit' : d.node.kind;
      const text = d.node.kind === 'exit' && this.floorNum < 3 ? `Descer ao Andar ${this.floorNum + 1}` : d.node.label || NODE_INFO[key].label;
      return { key, text, sp: d.node.kind !== 'combat' };
    });
    this.icons = decorateDoors(this.scene, this.ui, built, this.doorInfos);
    // Heróis na entrada (co-op: lado a lado). Quem está caído fica invisível até a sala de descanso.
    this.players.forEach((p, i) => {
      const off = this.coop ? (i === 0 ? -1.1 : 1.1) : 0;
      p.placeAt(built.entrance.x + off, built.entrance.z, Math.PI);
      if (p.state === 'dead') p.group.visible = false;
    });
    for (const p of this.players) p.restRoom = node.kind === 'rest'; // sala de descanso: poção travada
    if (node.kind === 'rest') this.reviveFallen();
    const lead = this.players.find((p) => p.state !== 'dead') || this.player;
    this.cam.target.copy(lead.position);
    if (instant) this.cam.follow(lead.position, 1);
    if (node.kind === 'tavern') this.hud.setMinimap([], 0, 0, 0);
    else this.hud.setMinimap(this.history, this.floor.steps.length + 1, this.step, this.floorNum);
    this.hud.banner(room.name, 'small');
    this.hud.hideBoss();
    built.setDoorsOpen(false);
    // Toda sala tem combate primeiro, menos o Descanso. O mercador fica na sala durante a luta.
    const F = FLOORS[this.floorNum] || FLOORS[1];
    if (node.waves) this.waves.start(node.waves, {
      bounds: built, delay: node.kind === 'boss' ? 2.0 : 1.3,
      hpScale: (node.kind === 'boss' ? 1 : (node.kind === 'elite' ? 1.15 : 1 + (node.level || 0) * 0.04) * F.hp) * (this.coop ? DIFF.coopHp : 1),
      dmgScale: F.dmg,
      mult: this.coop ? DIFF.coopWaveMult : DIFF.waveMult, coop: !!this.coop, bossMul: this.coop ? DIFF.coopBossMul : 1, // difficulty.js (modo brutal)
    });
    if (node.waves && this.darkCarry && this.darkCarry.length) darkCarryIn(this.combat, this.darkCarry);
    if (node.kind !== 'tavern') this.combat.bro.carryIn(this.broCarry); // Venham, Irmãos: os irmãos vivos vêm junto
    this.broCarry = [];
    this.darkCarry = [];
    this.combat.hazards.bounds = built; // magias do Necromante usam o tamanho da sala
    this.combat.kit2.roomStart(node); // Espada Amaldiçoada: pedido da sala
    this.combat.axe.roomStart(); // Machado: Giro Crescente e Sede de Batalha zeram a cada sala
    this.combat.mc.roomStart(); // Lua Negra, Labareda, Contagem
    this.combat.rc.roomStart(); // Ladino: Assobio, Coleta, Primeiro Tiro, Cicatriz, Saudação zeram
    this.combat.e2.roomStart(); // épicas, lote 2: disfarce, Sniper e Destruição terminam; nova contagem de ondas
    this.combat.e1.roomStart(); // épicas: poços e Yeti somem; Meteoro no meio termina
    this.combat.r2.roomStart(); // Segundo Round volta; adagas da Proficiência voltam para a mão
    this.combat.kr.roomStart(); // Recuem! volta; Resposta Rápida conta as ondas da sala nova
    this.combat.kc.roomStart(); // Brasão Restaurado; Sequência / Ponta de Troféu / Elo Extra zeram
    // A recompensa vem no começo da sala (pedido do dono, 30/10): a 1ª onda espera até pegarem tudo.
    this.rewardsGiven = false;
    if (node.waves && !this.waves.noHold && !(node.kind === 'boss' && this.floorNum >= 3)) this.giveRewards(); // (noHold = testes antigos: recompensa no fim, como antes)
    if (node.kind === 'boss') this.hud.banner(node.intro || 'O chefe desperta…', 'big');
    if (room.mech && node.waves) this.necro.start(built, node); // andar 2: mecânica da sala
    if (node.kind === 'merchant') this.addMerchant();
    if ((node.kind === 'boss' || node.kind === 'elite') && this.hired) this.addAlly(built);
    if (node.kind === 'rest') this.addBed();
    if (node.kind === 'tavern') this.tavern.build((p) => this.addPickup(p), this.world, this.player.heroId, (h) => ownsHero(save.data.ups, h));
    if (node.kind === 'smuggler') this.startSmuggler(built);
    if (node.kind === 'nest') this.startNest(built);
    if (node.kind === 'duel') this.startDuel(built, node);
    if (node.kind === 'bet') this.startBet(built);
    if ((node.kind === 'boss' || node.kind === 'elite') && this.rivalAlly) this.addRivalAlly(built);
    if (node.kind !== 'tavern') this.pets.enterRoom(built, node); // pets entram junto (e crescem a cada sala)
    if (!this.waves.active && node.kind !== 'nest' && node.kind !== 'duel' && node.kind !== 'bet') this.openDoors(false); // salas sem combate: pode sair quando quiser (Ninho: depois do ovo)
  }

  // ---------- Sala Perdida dos Clandestinos ----------
  // Ao entrar, a grade da entrada despenca atrás dos heróis; a porta de saída tem um cadeado.
  startSmuggler(built) {
    this.keyHeld = false;
    this.lockOpen = false;
    this.keyDropped = false;
    this.padlock = null;
    built.liftGate();
    this.timers.push({ t: 0.55, fn: () => {
      if (this.built !== built) return;
      built.dropGate(() => {
        audio.play('clang', built.entrance.x, built.entrance.z + 2);
        this.cam.shake(0.45);
        this.vfx.dust(new THREE.Vector3(built.entrance.x, 0, built.entrance.z + 2), new THREE.Vector3(0, 0, -1), 12);
        this.hud.banner('A grade caiu atrás de vocês!', 'small');
      });
    } });
    const d = built.doors[0];
    if (d) {
      const lock = this.addPickup(new Pickup('padlock', new THREE.Vector3(d.x, 0, d.z + 0.62), { prompt: 'Trancado: derrote o Contrabandista', radius: 2.8 }));
      this.padlock = lock;
    }
  }

  // O Contrabandista caiu: a chave fica no chão (pega encostando, como o ouro).
  dropKey(pos) {
    if (!this.node || this.node.kind !== 'smuggler' || this.keyDropped) return;
    this.keyDropped = true;
    const at = new THREE.Vector3(pos.x, 0, pos.z);
    if (this.world.clampInside) this.world.clampInside(at, 0.8);
    this.timers.push({ t: 1.2, fn: () => {
      if (this.node && this.node.kind === 'smuggler') {
        this.addPickup(new Pickup('key', at, { free: true, radius: 1.5 }));
        this.vfx.burst(at, 0xffc24a);
        this.hud.banner('O Contrabandista deixou cair uma chave!', 'small');
      }
    } });
  }

  // Abrir o cadeado (E na porta, com a chave).
  openPadlock(p, pl) {
    if (!this.keyHeld) {
      this.hud.banner(this.waves.active ? 'Derrote o Contrabandista para pegar a chave' : 'Pegue a chave que ele deixou cair', 'small');
      return;
    }
    p.taken = true;
    pl.emote && pl.emote('Interact', {});
    audio.play('unlock', p.pos.x, p.pos.z);
    padlockOpen(p, this.vfx, () => { this.removePickup(p); });
    this.lockOpen = true;
    this.timers.push({ t: 0.7, fn: () => { if (this.node && this.node.kind === 'smuggler') this.checkDoors(); } });
  }

  // ---------- Sala do Duelo (X1) ----------
  // v2 (07/12): sozinho, o rival é um HERÓI de verdade (Cavaleiro, Maga ou Ladino, arma sorteada) controlado pelo
  // computador, com bênçãos reais nas mesmas raridades das do herói (duelbot.js). Golpes de herói contra herói: pvp.js.
  // Co-op: Jogador 1 contra Jogador 2; a vida volta ao que era antes; o vencedor escolhe 1 entre 3 épicas e o
  // perdedor 1 entre 3 comuns. Pets ficam assistindo.
  startDuel(built, node) {
    this.cleared = false;
    this.pets.bench = true;
    const coop = this.coop && this.players.length > 1;
    if (coop) {
      const [a, b] = this.players;
      this.duel = { coop: true, phase: 'intro', t: 0, done: false, built, hp0: [a.hp, b.hp], pot0: [a.potions, b.potions] };
      for (const p of [a, b]) p.duelSpare = (pl) => this.duelLost(pl);
    } else {
      const p = this.player;
      const cls = node.rival || RIVAL_CLASSES[Math.floor(Math.random() * RIVAL_CLASSES.length)];
      const ws = WEAPONS[cls], w = ws.find((x) => x.id === node.rivalWeapon) || ws[Math.floor(Math.random() * ws.length)]; // arma sorteada entre as do herói
      const n = Object.values(p.blessings || {}).reduce((x, y) => x + (y || 0), 0);
      this.duel = { cls, wid: w.id, wname: w.short || w.name, n, phase: 'intro', t: 0, bot: null, done: false, built };
      p.duelSpare = (pl) => this.duelLost(pl);
    }
    built.liftGate();
    this.timers.push({ t: 0.55, fn: () => {
      if (this.built !== built) return;
      built.dropGate(() => {
        audio.play('clang', built.entrance.x, built.entrance.z + 2);
        this.cam.shake(0.45);
        this.vfx.dust(new THREE.Vector3(built.entrance.x, 0, built.entrance.z + 2), new THREE.Vector3(0, 0, -1), 12);
      });
    } });
  }

  // Cria o rival (herói do computador) com as bênçãos. pos/facing: onde aparece.
  spawnRival(cls, wid, x, z, facing, blessings, swapCount = null) {
    const bot = this.makeRival(cls, wid);
    bot.reset(x, z);
    bot.facing = facing; bot.group.rotation.y = facing;
    let swapped = 0;
    if (swapCount === null) swapped = giveRivalBlessings(bot, blessings);
    else for (const [id, k] of Object.entries(blessings || {})) { const bb = BLESSING_BY_ID[id]; for (let i = 0; i < k && bb; i++) bot.addBlessing(bb); } // ajudante: as mesmas do duelo
    bot.stats.bonusHp += Math.round(bot.maxHp * BOT.hpBonus);
    bot.hp = bot.maxHp;
    bot.botN = Object.values(bot.blessings).reduce((u, v) => u + (v || 0), 0);
    rivalAura(bot);
    this.combat.bots.push(bot);
    return { bot, swapped };
  }

  updateDuel(dt) {
    const D = this.duel;
    if (!D || !this.built || D.built !== this.built) return;
    D.t += dt;
    if (D.coop) { this.updateCoopDuel(D); return; }
    const p = this.player;
    if (D.phase === 'intro' && D.t >= 1.2) {
      const b = this.built, z = -b.halfD + 5.5;
      const { bot, swapped } = this.spawnRival(D.cls, D.wid, 0, z, 0, p.blessings);
      bot.ult = Math.min(p.ult || 0, bot.ultNeed - 1);
      D.bot = bot; D.swapped = swapped;
      bot.position.y = 7; D.fall = 0; // cai do alto
      bot.frozen = true;
      bot.duelSpare = () => this.duelWon();
      pvpStart(this.combat, p, bot);
      D.phase = 'fight'; D.t = 0;
      const name = `${RIVAL_SHORT[D.cls]} · ${D.wname}`;
      D.bar = { data: { name: `${name} · ${D.n} ${D.n === 1 ? 'bênção' : 'bênçãos'}` }, get hp() { return Math.max(0, bot.hp); }, get maxHp() { return bot.maxHp; }, get alive() { return D.phase === 'fight'; } };
      this.hud.showBoss(D.bar);
      this.hud.banner(`Duelo! ${RIVAL_NAME[D.cls]}`, 'big');
      this.timers.push({ t: 2.2, fn: () => {
        if (this.duel !== D || D.phase !== 'fight') return;
        this.hud.banner(D.n ? `${D.wname} · ${D.n} ${D.n === 1 ? 'bênção' : 'bênçãos'} de verdade${D.swapped ? ` (${D.swapped} lendária virou épica)` : ''}` : `${D.wname} · sem bênçãos`, 'small');
      } });
      return;
    }
    const bot = D.bot;
    if (bot && D.fall !== undefined && D.fall < 1) { // queda do alto
      D.fall = Math.min(1, D.fall + dt / 0.45);
      bot.position.y = 7 * (1 - D.fall) * (1 - D.fall);
      if (D.fall >= 1) {
        bot.position.y = 0; bot.frozen = false;
        this.vfx.burst(new THREE.Vector3(bot.position.x, 0.2, bot.position.z), CRIMSON);
        this.vfx.dust(bot.position.clone(), new THREE.Vector3(0, 0, 1), 10);
        this.cam.shake(0.3);
        audio.play('rise', bot.position.x, bot.position.z);
      }
    }
    // Fim (vencer ou perder): o rival some numa fumaça.
    if ((D.phase === 'won' && D.t >= 2.0) || (D.phase === 'lost' && D.t >= 2.6)) {
      if (bot && this.combat.bots.includes(bot)) {
        this.vfx.smoke(bot.position.clone(), CRIMSON, 16);
        audio.play('dodge', bot.position.x, bot.position.z);
        this.removeRival(bot);
      }
      if (D.phase === 'lost' && !D.opened) { D.opened = true; this.hud.banner('Sem recompensa. A porta se abriu.', 'small'); this.openDoors(true); }
    }
  }

  // Co-op: Jogador 1 contra Jogador 2.
  updateCoopDuel(D) {
    const [a, b] = this.players;
    if (D.phase === 'intro' && D.t >= 1.2) {
      if (!a || !b || a.state === 'dead' || b.state === 'dead') { this.endCoopDuel(null); return; } // parceiro caído: sem duelo
      const z = 0;
      a.placeAt(-3.2, z, Math.PI / 2); b.placeAt(3.2, z, -Math.PI / 2);
      this.vfx.burst(new THREE.Vector3(0, 0.2, z), CRIMSON);
      pvpStart(this.combat, a, b);
      D.phase = 'fight'; D.t = 0;
      this.hud.banner('Duelo! Jogador 1 × Jogador 2', 'big');
      this.timers.push({ t: 2.0, fn: () => { if (this.duel === D && D.phase === 'fight') this.hud.banner('A vida volta ao final. Vencedor: épica · Perdedor: comum', 'small'); } });
    }
  }

  // Herói (ou o rival) ia cair no duelo: ninguém morre. Devolve true = não morreu.
  duelLost(pl) {
    const D = this.duel;
    if (!D || D.done || D.phase !== 'fight') return false;
    if (D.coop) { this.endCoopDuel(pl); return true; }
    D.phase = 'lost'; D.done = true; D.t = 0;
    pvpStop(this.combat);
    pl.duelSpare = null;
    pl.hp = Math.max(1, Math.round(pl.maxHp * DUEL.loseHp));
    pl.iframes = 4;
    pl.clearRoll && pl.clearRoll();
    pl.vel && pl.vel.set(0, 0, 0);
    pl.setState('hurt');
    pl.anim.play(pl.hero.anims.hit, { once: true, speed: 0.8, fade: 0.05, restart: true });
    this.cleared = true;
    this.pets.bench = false;
    this.combat.projectiles.clear();
    this.combat.hazards.clear();
    const bot = D.bot;
    if (bot) { bot.frozen = true; bot.duelSpare = null; bot.emote('Cheering', { hold: true }); } // comemora
    this.hud.hideBoss();
    this.hud.banner(`${RIVAL_NAME[D.cls]} venceu o duelo…`, 'big');
    return true;
  }

  // O rival caiu: o herói venceu.
  duelWon() {
    const D = this.duel;
    if (!D || D.done || D.phase !== 'fight') return false;
    D.phase = 'won'; D.done = true; D.t = 0;
    pvpStop(this.combat);
    this.cleared = true;
    this.pets.bench = false;
    this.player.duelSpare = null;
    const bot = D.bot;
    if (bot) { bot.duelSpare = null; bot.hp = 1; bot.frozen = true; bot.emote(bot.hero.anims.hit || 'Hit_A', { speed: 0.6, hold: true }); }
    this.combat.projectiles.clear();
    this.combat.hazards.clear();
    this.hud.hideBoss();
    this.hud.banner('Você venceu o duelo!', 'big');
    audio.play('clear', null, null);
    if (bot) this.rivalAlly = { cls: D.cls, wid: D.wid, blessings: { ...bot.blessings } };
    const at = this.built.reward, built = this.built;
    this.timers.push({ t: 1.6, fn: () => {
      if (this.built !== built) return;
      const p = this.player;
      this.ownPickup('blessing', this.spot(at, p), { minRarity: 'rare', color: 0xc27bff, size: 1.2 }, p);
      this.ownPickup('gold', this.spot(at.clone().add(new THREE.Vector3(3, 0, 0)), p, 0), { amount: 50 + (this.floorNum - 1) * 20 }, p);
      this.vfx.burst(at, 0xffd36a);
      this.hud.banner(`${RIVAL_NAME[D.cls]} vai lutar ao seu lado contra o próximo chefe!`, 'small');
      this.checkDoors();
    } });
    return true;
  }

  // Co-op: fim do duelo. loser = quem ia cair (null = cancelado). A vida e as poções voltam ao que eram.
  endCoopDuel(loser) {
    const D = this.duel;
    D.phase = 'over'; D.done = true; D.t = 0;
    pvpStop(this.combat);
    this.combat.projectiles.clear();
    this.combat.hazards.clear();
    this.cleared = true;
    this.pets.bench = false;
    const ps = this.players.slice(0, 2);
    ps.forEach((p, i) => {
      p.duelSpare = null;
      if (D.hp0[i] !== undefined) {
        const wasDead = p.state === 'dead';
        p.hp = Math.max(1, Math.min(p.maxHp, D.hp0[i]));
        p.potions = Math.max(p.potions, D.pot0[i] || 0);
        if (wasDead) p.revive();
        p.hp = Math.max(1, Math.min(p.maxHp, D.hp0[i]));
        p.iframes = Math.max(p.iframes || 0, 1.5);
        if (p.state === 'stagger' || p.state === 'hurt') p.vel.set(0, 0, 0);
      }
    });
    if (!loser) { this.openDoors(true); return; }
    const winner = ps.find((p) => p !== loser);
    if (loser.state !== 'dead') { loser.setState('hurt'); loser.anim.play(loser.hero.anims.hit, { once: true, speed: 0.8, fade: 0.05, restart: true }); }
    if (winner) winner.emote('Cheering', { speed: 1.2 });
    this.hud.banner(`Jogador ${winner ? winner.id : '?'} venceu o duelo!`, 'big');
    audio.play('clear', null, null);
    const at = this.built.reward, built = this.built;
    this.timers.push({ t: 1.4, fn: () => {
      if (this.built !== built) return;
      if (winner) this.ownPickup('blessing', this.spot(at, winner), { minRarity: 'epic', color: 0xc27bff, size: 1.2 }, winner);
      this.ownPickup('blessing', this.spot(at.clone().add(new THREE.Vector3(3, 0, 0)), loser, 0), { maxRarity: 'common', color: 0xe9e4d8, size: 1.0 }, loser);
      this.vfx.burst(at, 0xffd36a);
      this.hud.banner('Vida de volta! Vencedor: épica · Perdedor: comum', 'small');
      this.checkDoors();
    } });
  }

  // ---------- Sala de Apostas ----------
  // A grade cai, o Homem de Terno espera atrás da mesa; quando um herói chega perto dele começa o jokenpô (bet.js cuida do resto).
  startBet(built) {
    this.cleared = false;
    this.pets.bench = true;
    const coop = this.coop && this.players.length > 1;
    const bet = new BetGame({ scene: this.scene, renderer: this.renderer, cam: this.cam, vfx: this.vfx, text: this.combat.text, hud: this.hud,
      mode: coop ? (this.betMode || 'host') : 'solo' });
    const suit = bet.addSuit(0, -8.1);
    suit.group.rotation.y = 0;
    bet.onFinish = (w) => this.betOver(w);
    // O jokenpô só começa quando um herói chega perto do Homem de Terno (na frente ou do lado da mesa).
    bet.ready = () => this.players.some((p) => p && p.state !== 'dead' && Math.hypot(p.position.x, p.position.z + 8.1) < 4.8);
    this.bet = bet;
    this.hud.setWave('');
    built.liftGate();
    this.timers.push({ t: 0.55, fn: () => {
      if (this.built !== built) return;
      built.dropGate(() => {
        audio.play('clang', built.entrance.x, built.entrance.z + 2);
        this.cam.shake(0.45);
        this.vfx.dust(new THREE.Vector3(built.entrance.x, 0, built.entrance.z + 2), new THREE.Vector3(0, 0, -1), 12);
      });
    } });
    this.timers.push({ t: 0.9, fn: () => {
      if (this.bet !== bet) return;
      if (bet.S && bet.S.ph !== 'intro') return;
      this.hud.banner(coop ? 'Sala de Apostas: vão até o Homem de Terno' : 'Vá até o Homem de Terno para apostar 1.000 moedas', 'small');
    } });
  }

  // Fim da batalha (w = lado vencedor: 0 = herói / Jogador 1; 1 = Homem de Terno / Jogador 2).
  betOver(w) {
    const bet = this.bet;
    if (!bet || bet.done) return;
    bet.done = true;
    this.cleared = true;
    this.pets.bench = false;
    this.cam.target.copy(this.player.position); // volta a câmera de uma vez para a sala
    const built = this.built, at = built.reward;
    const table = new THREE.Vector3(0, 1.2, -6.5);
    if (!bet.coop) {
      const p = this.player, won = w === 0;
      p.gold += won ? BET.stake : -BET.stake;
      this.hud.setGold(p.gold);
      this.combat.text.add(`${won ? '+' : '-'}${BET.stake}`, p.position, won ? 'gold big' : 'dmg big', 3.2);
      if (won) { this.vfx.burst(p.position.clone().setY(1), 0xffd36a); audio.play('gold', null, null); }
      this.vfx.burst(table, won ? 0xffd36a : 0x3fd06a);
      if (bet.suit) bet.suit.anim.play(won ? 'Hit_A' : 'Cheering', { once: !won ? false : true, restart: true, onFinish: () => bet.suit && bet.suit.anim.play('Idle_B') });
      this.hud.banner(won ? `Você ganhou a aposta! +${BET.stake.toLocaleString('pt-BR')} moedas` : `Você perdeu a aposta. -${BET.stake.toLocaleString('pt-BR')} moedas`, 'big');
      this.timers.push({ t: 1.2, fn: () => { if (this.built === built) this.checkDoors(); } });
      return;
    }
    // Co-op: prêmios do Duelo (vencedor escolhe 1 de 3 épicas, perdedor 1 de 3 comuns).
    const ps = this.players.slice(0, 2), winner = ps[w], loser = ps[1 - w];
    if (winner && winner.state !== 'dead') winner.emote('Cheering', { speed: 1.2 });
    this.hud.banner(`Jogador ${w + 1} venceu a aposta!`, 'big');
    audio.play('clear', null, null);
    this.timers.push({ t: 1.4, fn: () => {
      if (this.built !== built) return;
      if (winner) this.ownPickup('blessing', this.spot(at, winner), { minRarity: 'epic', color: 0xc27bff, size: 1.2 }, winner);
      if (loser) this.ownPickup('blessing', this.spot(at.clone().add(new THREE.Vector3(3, 0, 0)), loser, 0), { maxRarity: 'common', color: 0xe9e4d8, size: 1.0 }, loser);
      this.vfx.burst(at, 0xffd36a);
      this.hud.banner('Vencedor: épica · Perdedor: comum', 'small');
      this.checkDoors();
    } });
  }

  endBet() {
    if (!this.bet) return;
    this.bet.dispose();
    this.bet = null;
    this.pets.bench = false;
  }

  // Sala nova: o que restou do duelo some (rival de pé, pets assistindo, proteção contra a queda).
  endDuel() {
    if (!this.duel) return;
    const D = this.duel;
    this.duel = null;
    pvpStop(this.combat);
    if (D.bot && this.combat.bots.includes(D.bot)) this.removeRival(D.bot);
    this.pets.bench = false;
    this.hud.hideBoss();
    for (const p of this.players) p.duelSpare = null;
  }

  // Luta de chefe depois de um duelo vencido: o rival cai do alto ao lado do herói e luta junto (uma luta só).
  // Agora é o mesmo herói do duelo, com a mesma arma e as mesmas bênçãos.
  addRivalAlly(built) {
    const r = this.rivalAlly;
    this.rivalAlly = null;
    if (!r || !r.wid || this.coop) return;
    const x = built.entrance.x + 2.4, z = built.entrance.z - 2.5;
    const { bot } = this.spawnRival(r.cls, r.wid, x, z, Math.PI, r.blessings, 0);
    bot.ally = true;
    const ring = bot.group.children.find((o) => o === bot.rivalAuraFx);
    if (ring) ring.material.color.setHex(0xffd36a);
    bot.duelSpare = () => { this.rivalLeaves(true); return true; }; // caiu: vai embora (não morre de verdade)
    this.rivalHelper = bot;
    this.timers.push({ t: 1.0, fn: () => { if (this.rivalHelper === bot) this.hud.banner(`${RIVAL_NAME[r.cls]} veio lutar ao seu lado!`, 'small'); } });
  }

  rivalLeaves(fell = false) {
    const bot = this.rivalHelper;
    this.rivalHelper = null;
    if (!bot || !this.combat.bots.includes(bot)) return;
    bot.duelSpare = null;
    bot.frozen = true;
    if (fell) { bot.hp = 1; bot.emote(bot.hero.anims.hit || 'Hit_A', { speed: 0.6, hold: true }); }
    this.timers.push({ t: fell ? 0.6 : 1.2, fn: () => {
      if (!this.combat.bots.includes(bot)) return;
      this.vfx.smoke(bot.position.clone(), 0xffd36a, 14);
      this.removeRival(bot);
      this.hud.banner(fell ? 'O rival caiu e saiu da luta.' : 'O rival agradece o duelo e vai embora.', 'small');
    } });
  }

  // ---------- O Ninho Escondido ----------
  startNest(built) {
    this.hatching = null;
    for (const p of this.players) {
      if (p.state === 'dead') continue;
      const at = this.spot(built.reward, p, 2.4);
      const petId = this.pets.roll(p); // o pet é sorteado já agora: o ovo tem a cara dele (eggs.js)
      const egg = this.ownPickup('egg', at, { prompt: 'Chocar o ovo', radius: 2.6, petId }, p);
      this.pets.preloadFor(p); // já começa a baixar os modelos dos pets que podem nascer
      this.world.addRect(at.x - 1.0, at.z - 1.0, at.x + 1.0, at.z + 1.0);
      egg.rect = this.world.rects[this.world.rects.length - 1];
    }
    this.hud.banner('Um ovo misterioso…', 'small');
  }

  hatchEgg(p, pl) {
    if (p.hatchT !== undefined) return;
    p.hatchT = 0; p.hatchBy = pl;
    p.opts.prompt = '';
    audio.play('rise', p.pos.x, p.pos.z);
  }

  // Ovo chocando (a cada quadro): treme cada vez mais e quebra em 2,2 s.
  updateEggs(dt) {
    for (const p of this.pickups) {
      if (p.kind !== 'egg' || p.hatchT === undefined || p.taken) continue;
      p.hatchT += dt;
      const T = 2.2;
      shakeEgg(p.body, Math.min(1, p.hatchT / T), p.hatchT);
      if (p.hatchT < T) continue;
      const nest = p.body;
      nest.userData.egg.visible = false;
      nest.userData.halo.visible = false;
      nest.userData.light.intensity = 0;
      eggShards(this.vfx, p.pos, p.opts.petId);
      this.vfx.burst(p.pos, eggColor(p.opts.petId));
      this.vfx.heavyImpact(p.pos, 0.8);
      this.cam.shake(0.35);
      audio.play('blessing', p.pos.x, p.pos.z);
      p.taken = true;
      const pet = this.pets.hatch(p.hatchBy || this.player, p.pos, p.opts.petId);
      if (pet) this.hud.banner(`Nasceu: ${pet.name}!`, 'big');
      if (!this.pickups.some((q) => q.kind === 'egg' && !q.taken && !(q.opts.owner && q.opts.owner.state === 'dead'))) {
        this.timers.push({ t: 1.4, fn: () => { if (this.node && this.node.kind === 'nest' && !this.doorsOpen) this.openDoors(true); } });
      }
    }
  }

  // Co-op: o parceiro caído levanta com a vida cheia.
  reviveFallen() {
    for (const p of this.players) {
      if (p.state !== 'dead') continue;
      p.revive();
      this.vfx.burst(p.position, 0x8ad8ff);
      this.combat.text.add('De volta!', p.position, 'heal', 3.2);
      this.hud.banner(`Jogador ${p.id} voltou!`, 'small keep');
    }
  }

  // Quais segmentos da parede viram portas: com 1 opção, a porta do meio; com 2, as do template.
  chooseSlots(room, n) {
    if (n === 0) return [];
    if (n >= room.doors.length) return room.doors.slice(0, n);
    const mid = (room.width - 2) / 2;
    return [...room.doors].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid)).slice(0, n);
  }

  clearRoom() {
    this.unlock.abort();
    if (this.necro) this.necro.clear();
    if (this.built) this.scene.remove(this.built.group);
    this.built = null;
    this.waves.stop();
    this.broCarry = this.combat ? this.combat.bro.carryOut() : []; // Venham, Irmãos: vão junto para a sala seguinte
    this.darkCarry = this.combat ? darkCarryOut(this.combat) : []; // Rei dos Mortos: vão junto para a sala seguinte
    this.combat.clear();
    this.debris.clear();
    this.vfx.clear();
    this.ui.clearLabels();
    this.ui.setPrompt(null);
    this.remotePrompt = null;
    for (const p of this.pickups) this.scene.remove(p.group);
    this.pickups.length = 0;
    for (const i of this.icons) this.scene.remove(i);
    this.icons.length = 0;
    if (this.npc) { this.scene.remove(this.npc.group); this.npc = null; }
    this.tavern.clear();
  }

  // ---------- Sala limpa e recompensas ----------
  // Lugar de cada jogador ao lado do ponto de recompensa (co-op: um à esquerda, outro à direita).
  spot(base, p, dx = 1.3) {
    if (!this.coop) return base.clone();
    return base.clone().add(new THREE.Vector3(p.id === 1 ? -dx : dx, 0, 0));
  }

  // Recompensa de um jogador (co-op: só o dono pega; anel da cor dele no chão).
  ownPickup(kind, pos, opts, p) {
    if (this.coop) Object.assign(opts, { owner: p, ringColor: PLAYER_COLORS[p.id] });
    return this.addPickup(new Pickup(kind, pos, opts));
  }

  roomCleared() {
    const n = this.node, at = this.built.reward;
    this.cleared = true;
    if (this.npc && this.npc.ally) this.npc.leave(); // luta acabou: o mercador contratado vai embora
    this.rivalLeaves(); // Duelo: o rival que ajudou no chefe se despede
    if (n.kind === 'boss' && this.floorNum >= 3) { this.victory(); return; } // o Ceifador: fim da partida
    darkRoomClear(this.combat, (u) => { u.die(); undeadDied(this.combat, u); }); // Dízimo / Rei dos Mortos (Cajado das Trevas)
    this.combat.bro.roomClear(); // Venham, Irmãos: comemoram
    this.combat.kit2.roomClear(); // Vassalo vai embora; Espada Amaldiçoada cobra o pedido
    this.hud.banner('Sala limpa!', 'small');
    audio.play('clear', null, null);
    this.hud.hideBoss();
    if (!this.rewardsGiven) this.giveRewards();
    if (n.kind === 'merchant') this.openShop();
    if (n.kind === 'smuggler' && !this.keyDropped) this.dropKey(at); // (segurança: chave no meio se ela não caiu)
    this.vfx.burst(at, 0xffd36a);
    this.checkDoors();
  }

  // Recompensas da sala (bênção + prêmio da porta). Dadas na entrada da sala.
  giveRewards() {
    const n = this.node, at = this.built.reward;
    this.rewardsGiven = true;
    for (const p of this.players) {
      const side = this.spot(at.clone().add(new THREE.Vector3(3, 0, 0)), p, 0).add(new THREE.Vector3(0, 0, this.coop ? (p.id === 1 ? -1 : 1) : 0));
      // Toda sala dá uma bênção (o Guardião dá uma rara ou melhor)...
      const bigBoss = n.kind === 'elite' || n.kind === 'boss'; // Rei Skullbone / Necromante
      if (bigBoss) this.ownPickup('blessing', this.spot(at, p), { minRarity: n.kind === 'boss' ? 'epic' : 'rare', color: 0xc27bff, size: 1.2, legend: true }, p);
      else this.ownPickup('blessing', this.spot(n.kind === 'treasure' ? at.clone().add(new THREE.Vector3(-3.5, 0, 1)) : at, p), {}, p);
      // ... mais o prêmio da porta.
      if (bigBoss) this.ownPickup('gold', side, { amount: 60 + (this.floorNum - 1) * 20 }, p);
      else if (n.reward === 'gold') this.ownPickup('gold', side, { amount: GOLD_REWARD[0] + Math.floor(Math.random() * (GOLD_REWARD[1] - GOLD_REWARD[0] + 1)) }, p);
      else if (n.reward === 'potion') this.ownPickup('potion', side, { amount: 1 }, p);
      else if (n.reward === 'ult') this.ownPickup('blessing', side, { ult: true, color: 0xff9a2a, size: 1.2 }, p); // Bênção da Ultimate
      else if (n.reward === 'pact') this.ownPickup('blessing', side, { pact: true, color: 0xff2020, size: 1.25 }, p); // Sala Carmesim: 1 de 3 pactos
      else if (n.kind === 'treasure') this.addChest(p);
      else if (n.kind === 'smuggler') this.ownPickup('potion', side, { amount: 1 }, p); // Clandestinos: bênção + poção no meio
    }
  }

  // Ainda tem recompensa da entrada para pegar/escolher? (a 1ª onda espera; no máximo 20 s)
  rewardsPending() {
    if (this.pendingChoice || this.players.some((p) => p.choosing && p.state !== 'dead')) return true;
    return this.pickups.some((p) => p.auto && !p.taken && !p.opts.free && !(p.opts.owner && p.opts.owner.state === 'dead'));
  }

  addPickup(p) { p.id = ++this.pickupSeq; this.pickups.push(p); this.scene.add(p.group); return p; }

  // As portas abrem quando não sobrou recompensa automática para pegar (de quem está vivo).
  checkDoors() {
    if (this.waves.active || this.doorsOpen) return;
    if (this.node && this.node.kind === 'smuggler' && !this.lockOpen) return; // Clandestinos: só com o cadeado aberto
    if (this.node && this.node.kind === 'nest') return; // Ninho: abre quando o ovo choca
    if (this.node && this.node.kind === 'duel' && !(this.duel && this.duel.done)) return; // Duelo: só depois do confronto
    if (this.node && this.node.kind === 'bet' && !(this.bet && this.bet.done)) return; // Apostas: só depois da batalha
    if (this.pickups.some((p) => p.auto && !p.taken && !p.opts.free && !(p.opts.owner && p.opts.owner.state === 'dead'))) return;
    if (this.pendingChoice || this.players.some((p) => p.choosing)) return;
    this.openDoors(true);
  }

  openDoors(announce) {
    this.doorsOpen = true;
    if (announce) audio.play('door', null, null);
    this.built.setDoorsOpen(true);
    if (announce) this.hud.banner(this.nextOptions.length > 1 ? 'Escolha uma porta' : 'A porta se abriu', 'small');
  }

  addChest(p) {
    const r = this.spot(this.built.reward, p, 1.6);
    const c = this.ownPickup('chest', r, { prompt: 'Abrir', radius: 2.3 }, p);
    this.world.addRect(r.x - 0.8, r.z - 0.65, r.x + 0.8, r.z + 0.65);
    c.rect = this.world.rects[this.world.rects.length - 1];
    this.chestRect = c.rect;
  }

  addBed() {
    const bed = ROOMS.descanso.props.find((p) => p[0] === 'bed_floor');
    this.addPickup(new Pickup('bed', new THREE.Vector3(bed[1], 0, bed[2]), { prompt: 'Descansar', radius: 2.4 }));
  }

  // O mercador fica na sala desde o começo (pode apanhar durante o combate e revidar).
  addMerchant() {
    this.npc = new Merchant(this.scene, this.combat, 0, -6.2);
    if (this.floorNum === 2) necroMerchant(this.npc.model); // andar 2: capuz e capa roxo-escuros
    this.npc.onDeath = () => {
      // Morto: os itens somem e não dá mais para comprar.
      for (const p of [...this.pickups]) if (p.kind === 'shop') { if (p.label) p.label.el.remove(); this.removePickup(p); }
      this.hud.banner('O mercador morreu: sem trocas', 'small');
    };
  }

  // Mercador contratado entra na sala do chefe junto com os heróis.
  addAlly(built) {
    this.hired = false;
    this.npc = new Mercenary(this.scene, this.combat, built.entrance.x + (this.coop ? 2.6 : 1.8), built.entrance.z - 1.2, this.world);
    this.npc.group.rotation.y = Math.PI;
    this.npc.onGone = () => { if (this.npc && this.npc.state === 'gone') { this.scene.remove(this.npc.group); this.npc = null; this.combat.merchant = null; } };
    this.hud.banner('O mercador luta com vocês!', 'small');
  }

  // Depois do combate: itens nas mesinhas (poção + uma bênção de cada raridade), se o mercador estiver vivo.
  // Co-op: cada jogador pode comprar cada item uma vez (com o próprio ouro).
  openShop() {
    if (!this.npc || !this.npc.alive) { this.hud.banner('O mercador está morto: sem trocas', 'small'); return; }
    const offers = rollShop(this.player.blessings, Math.random, this.player.hero);
    for (const pl of this.players) pl.freeBuyReady = !!pl.stats.freeBuy; // Negociador: 1ª compra desta visita grátis
    const tables = ROOMS.mercador.props.filter((p) => p[0] === 'table_small');
    const items = [{ item: 'potion' }, ...offers.map((b) => ({ item: 'blessing', blessing: b }))];
    items.forEach((it, i) => {
      const t = tables[i];
      const pos = new THREE.Vector3(t[1], 0, t[2]);
      const price = it.item === 'potion' ? PRICES.potion : RARITY[it.blessing.rarity].price;
      const color = it.blessing ? new THREE.Color(RARITY[it.blessing.rarity].color).getHex() : 0xe2384b;
      const p = this.addPickup(new Pickup('shop', pos, { ...it, price, color, radius: 1.7, prompt: '' }));
      p.boughtBy = new Set();
      p.label = this.ui.addLabel(`<span class="price">${price}</span>`, pos.clone().setY(2.6), 'tag');
    });
    // Contratar o mercador para a próxima luta de chefe (fala com ele).
    const hp = new THREE.Vector3(this.npc.position.x, 0, this.npc.position.z);
    const h = this.addPickup(new Pickup('shop', hp, { item: 'hire', price: ALLY.price, color: 0x7dff8a, radius: 1.9, prompt: '' }));
    h.boughtBy = new Set();
    h.label = this.ui.addLabel(`<span class="price">${ALLY.price}</span>`, hp.clone().setY(3.0), 'tag');
  }

  // Texto do aviso "E — ..." para um jogador (o item do mercador mostra o nível dele).
  promptFor(p, pl) {
    if (p.kind !== 'shop') return p.prompt;
    const it = p.opts, owned = pl.blessings;
    if (it.item === 'hero') {
      const h = this.seatHero(p, pl), sv = this.saveOf(pl), name = HEROES[h].name;
      if (!sv) return `${name}<br><small>Carregando o progresso do jogador…</small>`;
      if (ownsHero(sv.ups, h)) return `Jogar com ${heroArticle(h)} ${name}<br><small>${heroDesc(h)}</small>`;
      return `Desbloquear ${heroArticle(h)} ${name} · <span class="soulp">${HERO_PRICE}</span><br><small>${heroDesc(h)}</small>`;
    }
    if (it.item === 'weapon') {
      const w = WEAPONS[pl.heroId][it.slot] || it.weapon, sv = this.saveOf(pl);
      if (!sv) return `${w.name}<br><small>Carregando o progresso do jogador…</small>`;
      const name = `<i style="color:#${w.color.toString(16).padStart(6, '0')}">${w.name}</i>`;
      if (pl.weaponId === w.id) return `${name} <small class="lvl">equipada</small><br><small>${w.desc}</small>`;
      if (ownsWeapon(sv.ups, pl.heroId, w.id)) return `Equipar ${name}<br><small>${w.desc}</small>`;
      return `Comprar ${name} · <span class="soulp">${WEAPON_PRICE}</span><br><small>${w.desc}</small>`;
    }
    const cost = pl.freeBuyReady ? '<b style="color:#7dff8a">grátis</b> (Negociador)' : `${it.price} ouro`;
    if (it.item === 'potion') return `Comprar Poção · ${cost}`;
    if (it.item === 'hire') return `Contratar o mercador · ${cost}<br><small>Ele luta ao seu lado contra o próximo chefe: flechas, rolamentos e uma saraivada a cada minuto.</small>`;
    const b = it.blessing;
    return `Comprar <i style="color:${RARITY[b.rarity].color}">${b.name}</i> · ${cost}<br><small>${b.desc((owned[b.id] || 0) + 1)}</small>`;
  }

  // ---------- Pegar / usar ----------
  take(p, pl = this.player) {
    switch (p.kind) {
      case 'key':
        p.taken = true;
        this.removePickup(p);
        this.keyHeld = true;
        audio.play('gold', p.pos.x, p.pos.z);
        this.combat.text.add('Chave!', pl.position, 'gold', 3);
        if (this.padlock) this.padlock.opts.prompt = 'Abrir o cadeado';
        this.hud.banner('Você pegou a chave! Abra o cadeado da porta', 'small');
        return;
      case 'padlock':
        this.openPadlock(p, pl);
        return;
      case 'egg':
        this.hatchEgg(p, pl);
        return;
      case 'blessing':
        p.taken = true;
        this.removePickup(p);
        if (p.opts.ult) this.offerBlessings('common', p.pos, () => this.checkDoors(), 'Bênção da Ultimate', pl, true);
        else if (p.opts.pact) this.offerBlessings('common', p.pos, () => this.checkDoors(), 'Pacto Carmesim', pl, false, false, undefined, true);
        else this.offerBlessings(p.opts.minRarity || 'common', p.pos, () => this.checkDoors(), undefined, pl, false, !!p.opts.legend, p.opts.maxRarity); // sala do chefe: 1 épica garantida; Duelo co-op: perdedor só comuns
        return;
      case 'gold':
        p.taken = true;
        this.addGold(p.opts.amount ?? 30, p.pos, pl);
        this.removePickup(p);
        break;
      case 'potion':
        p.taken = true;
        pl.potions += p.opts.amount || 1;
        audio.play('potion', p.pos.x, p.pos.z);
        this.combat.text.add(`+${p.opts.amount || 1} ${(p.opts.amount || 1) > 1 ? 'poções' : 'poção'}`, p.pos, 'heal');
        this.vfx.burst(p.pos, 0xe2384b);
        this.removePickup(p);
        break;
      case 'chest':
        p.taken = true;
        p.shake = 0.6;
        audio.play('chest', p.pos.x, p.pos.z);
        pl.emote('Interact', { speed: 1.4, face: Math.atan2(p.pos.x - pl.position.x, p.pos.z - pl.position.z) });
        this.delay(0.6, () => {
          this.vfx.burst(p.pos, 0xffd36a);
          this.combat.shakeFor(pl, 0.25);
          this.addGold(40, p.pos, pl);
          this.removePickup(p);
          const i = this.world.rects.indexOf(p.rect || this.chestRect);
          if (i >= 0) this.world.rects.splice(i, 1);
          if (Math.random() < 0.1) { pl.potions++; this.combat.text.add('+1 poção', p.pos, 'heal', 3); audio.play('potion', p.pos.x, p.pos.z); } // baú: 10% de poção
          this.offerBlessings('rare', p.pos, null, 'Tesouro! Escolha uma bênção', pl);
        });
        break;
      case 'bed': {
        (p.usedBy ||= new Set()).add(pl);
        if (p.usedBy.size >= this.players.length) p.taken = true;
        const healed = pl.heal(pl.maxHp);
        const fixed = repairShield(pl); // a cama também conserta o escudo
        audio.play('heal', pl.position.x, pl.position.z);
        this.combat.text.add(healed ? `+${healed}` : 'Descansado', pl.position, 'heal');
        if (fixed) this.combat.text.add('Escudo consertado!', pl.position, 'block', 3.4);
        this.vfx.burst(pl.position, 0x7dff8a);
        break;
      }
      case 'shop':
        if (p.opts.item === 'weapon') { this.buyWeapon(p, pl); return; }
        if (p.opts.item === 'hero') { this.heroSeat(p, pl); return; }
        const free = !!pl.freeBuyReady; // Negociador
        if (!free && pl.gold < p.opts.price) {
          this.combat.text.add('Ouro insuficiente', p.pos, 'miss', 2.8);
          if (pl.ux) pl.ux.goldWarn(); else this.hud.goldWarn();
          return;
        }
        if (free) { pl.freeBuyReady = false; this.combat.text.add('Grátis!', pl.position, 'gold', 3.2); }
        else pl.gold -= p.opts.price;
        audio.play('gold', p.pos.x, p.pos.z);
        if (pl === this.player) this.hud.setGold(pl.gold);
        if (p.opts.item === 'potion') { pl.potions++; this.combat.text.add('+1 poção', pl.position, 'heal'); }
        else if (p.opts.item === 'hire') {
          this.hired = true;
          for (const o of this.players) p.boughtBy.add(o); // vale para os dois (co-op)
          this.hud.banner('Mercador contratado para o chefe!', 'small');
          this.combat.text.add('Combinado!', this.npc ? this.npc.position : p.pos, 'gold', 3.4);
          if (this.combat.log) this.combat.log({ type: 'hired' });
        } else {
          this.grantBlessing(p.opts.blessing, pl);
          if (p.opts.blessing.id === 'negociador') pl.freeBuyReady = true; // comprou o Negociador aqui: a próxima compra já sai de graça
        }
        this.vfx.burst(p.pos, p.opts.color);
        p.boughtBy.add(pl);
        // Some quando todos (vivos) já compraram.
        if (this.players.every((o) => p.boughtBy.has(o) || o.state === 'dead')) {
          p.taken = true;
          if (p.label) p.label.el.remove();
          this.removePickup(p);
        }
        if (this.npc && this.npc.state === 'idle') this.npc.anim.play('Cheering', { once: true, restart: true, onFinish: () => this.npc && this.npc.state === 'idle' && this.npc.anim.play('Idle_B') });
        break;
      default: break;
    }
    if (p.auto) this.checkDoors();
  }

  // Taverna: compra a arma com o Ouro de Alma do jogador (ou só equipa, se já tiver). Fica equipada nas próximas descidas.
  buyWeapon(p, pl) {
    const w = WEAPONS[pl.heroId][p.opts.slot] || p.opts.weapon, sv = this.saveOf(pl);
    if (!sv || pl.weaponId === w.id) return;
    const owned = ownsWeapon(sv.ups, pl.heroId, w.id);
    if (!owned && sv.soul < WEAPON_PRICE) {
      this.combat.text.add('Ouro de Alma insuficiente', p.pos, 'miss', 2.8); if (this.hud.soulWarn) this.hud.soulWarn();
      if (pl.ux) pl.ux.goldWarn(); else this.hud.goldWarn();
      return;
    }
    const idx = WEAPONS[pl.heroId].findIndex((x) => x.id === w.id);
    const change = (s) => {
      if (!owned) { s.soul -= WEAPON_PRICE; s.ups = { ...s.ups, [ownKey(pl.heroId, w.id)]: 1 }; }
      s.ups = { ...s.ups, [eqKey(pl.heroId)]: idx };
    };
    if (pl === this.player) save.update(change); else { change(sv); sv.rev = (sv.rev || 0) + 1; }
    pl.setWeapon(w.id);
    audio.play(owned ? 'shieldBlock' : 'blessing', p.pos.x, p.pos.z);
    this.combat.text.add(owned ? 'Equipada!' : 'Comprada!', p.pos, 'gold', 3.2);
    this.vfx.burst(pl.position, w.color);
    if (!owned) this.tavern.cheer();
  }

  // Cadeira de herói: desbloqueia (Ouro de Alma + cena) ou troca para ele.
  heroSeat(p, pl, opts = {}) {
    const h = this.seatHero(p, pl), sv = this.saveOf(pl);
    if (!sv || this.unlock.active) return;
    const owned = ownsHero(sv.ups, h);
    if (!owned && sv.soul < HERO_PRICE) {
      this.combat.text.add('Ouro de Alma insuficiente', p.pos, 'miss', 2.8); if (this.hud.soulWarn) this.hud.soulWarn();
      if (pl.ux) pl.ux.goldWarn(); else this.hud.goldWarn();
      return;
    }
    if (owned) { this.switchHero(pl, h); return; }
    const change = (s) => { s.soul -= HERO_PRICE; s.ups = { ...s.ups, [heroKey(h)]: 1 }; };
    if (pl === this.player) save.update(change); else { change(sv); sv.rev = (sv.rev || 0) + 1; }
    this.ui.setPrompt(null);
    if (this.onUnlock) this.onUnlock(h, pl); // co-op: o Jogador 2 vê a mesma cena
    this.unlock.play(h, pl, (at) => {
      pl.position.set(at.x, 0, at.z);
      this.switchHero(pl, h, true);
    }, { fast: opts.fast || this.fastUnlock });
  }

  // Troca o herói do jogador (salva a escolha) e remonta a Taverna.
  switchHero(pl, h, quiet = false) {
    const sv = this.saveOf(pl);
    const idx = HERO_IDS.indexOf(h);
    const change = (s) => { s.ups = { ...s.ups, [HERO_SEL]: idx }; };
    if (pl === this.player) save.update(change); else if (sv) { change(sv); sv.rev = (sv.rev || 0) + 1; }
    pl.setHero(h, equippedWeapon(sv && sv.ups, h));
    pl.reset(pl.position.x, pl.position.z);
    this.vfx.burst(pl.position, h === 'mage' ? 0xb070ff : h === 'rogue' ? 0x6fe3ff : 0xffd36a);
    audio.play('blessing', pl.position.x, pl.position.z);
    if (!quiet) this.combat.text.add(HEROES[h].name, pl.position, 'gold', 3.2);
    if (pl === this.player) this.rebuildTavern();
    else this.tavernVersion = (this.tavernVersion || 0) + 1;
  }

  removePickup(p) {
    this.scene.remove(p.group);
    const i = this.pickups.indexOf(p);
    if (i >= 0) this.pickups.splice(i, 1);
  }

  // Ouro ganho (Ganância multiplica). Gastar no mercador não passa por aqui.
  addGold(n, pos, pl = this.player) {
    n = Math.round(n * pl.stats.goldMul);
    pl.gold += n;
    statGold(pl, n);
    if (pl === this.player) this.hud.setGold(pl.gold);
    this.combat.text.add(`+${n} ouro`, pos, 'gold');
    audio.play('gold', pos.x, pos.z);
    this.vfx.sparks(new THREE.Vector3(pos.x, 1, pos.z), 0xffc24a, 12);
  }

  // Escolha de bênção. Jogador 1: menu nesta tela. Jogador 2 (co-op): o menu abre no computador dele.
  // ult = escolha da sala "Bênção da Ultimate" (só melhorias da ultimate).
  // pact = Sala Carmesim: 3 pactos (bênçãos arriscadas). 07/12: a 4ª carta arriscada saiu das outras escolhas.
  offerBlessings(minRarity, pos, after, title, pl = this.player, ult = false, legend = false, maxRarity = undefined, pact = false) {
    const options = pact ? rollPacts(pl.blessings, 3) : ult ? rollUltBlessings(pl.blessings, pl.heroId) : rollBlessings(pl.blessings, 3, minRarity, Math.random, pl.hero, maxRarity);
    if (legend && !ult && !pact) ensureEpic(options, pl.blessings, Math.random, pl.hero);
    if (!options.length) { if (after) after(); return; }
    pl.choosing = true;
    if (pl.remote) {
      this.pendingChoice = { id: ++this.choiceSeq, options, title: title || 'Escolha uma bênção', pl, after };
      return;
    }
    this.ui.openChoice(options, pl.blessings, (b) => {
      pl.choosing = false;
      this.grantBlessing(b, pl);
      if (after) after();
    }, title);
  }

  // Resposta do Jogador 2 (co-op). idx < 0 = desistiu (desconectou).
  resolveRemoteChoice(id, idx) {
    const c = this.pendingChoice;
    if (!c || c.id !== id) return;
    this.pendingChoice = null;
    // Pergunta da porta: o onDoor (askDoor.done) confere o doorAsk e libera o herói; não zerar antes (travava o Jogador 2).
    if (c.door) { if (idx < 0) { this.doorAsk = null; c.pl.choosing = false; } else c.onDoor(idx === 0); return; }
    c.pl.choosing = false;
    const b = c.options[idx];
    if (b) this.grantBlessing(b, c.pl);
    if (c.after) c.after();
    this.checkDoors();
  }

  grantBlessing(b, pl = this.player) {
    pl.addBlessing(b);
    if (pl.stats.opener > 0 && !pl.openerUsed && !pl.openerLive) pl.openerReady = true; // Quebra-Gelo: já vale na sala em que foi escolhida
    audio.play('blessing', pl.position.x, pl.position.z);
    if (pl === this.player) this.hud.setBlessings(pl.blessings, BLESSINGS, RARITY);
    if (pl.ux) pl.ux.banner(b.name, 'small'); else this.hud.banner(b.name, 'small');
    this.vfx.burst(pl.position, new THREE.Color(RARITY[b.rarity].color).getHex());
  }

  // Pequena espera sem setTimeout (respeita o hitstop e o teste automático).
  delay(t, fn) { (this.timers ||= []).push({ t, fn }); }

  // ---------- A cada quadro ----------
  update(dt, time) {
    if (this.bet && !this.bet.takeover) this.bet.update(dt); // Apostas: chegada e depois do fim (a parte da escolha/batalha roda pelo main.js)
    if (this.timers) for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      if ((tm.t -= dt) <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }
    for (const i of this.icons) { i.rotation.y += dt * 1.2; i.position.y = 5.2 + Math.sin(time * 2 + i.position.x) * 0.15; }
    for (const p of this.pickups) p.update(dt);
    if (this.npc && this.npc.alive && this.npc.state === 'idle' && !this.waves.active) {
      const d = Math.min(...this.players.map((pl) => Math.hypot(pl.position.x - this.npc.group.position.x, pl.position.z - this.npc.group.position.z)));
      if (!this.npc.waved && d < 9) {
        this.npc.waved = true;
        this.npc.anim.play('Waving', { once: true, restart: true, onFinish: () => this.npc && this.npc.state === 'idle' && this.npc.anim.play('Idle_B') });
      }
    }
    if (this.built) updateSpikes(this.built.spikes, dt, time, this.combat);
    if (this.built) this.necro.update(dt);
    if (this.inTavern) {
      this.tavern.update(dt, this.players);
      for (const p of this.pickups) if (p.opts.item === 'weapon') p.setEquipped(this.player.weaponId === (WEAPONS[this.player.heroId][p.opts.slot] || {}).id);
      if (this.unlock.active) { this.unlock.update(dt); this.ui.setPrompt(null); return; } // cena de desbloqueio
    }
    if (this.victoryTimer > 0 && (this.victoryTimer -= dt) <= 0) this.showVictory();
    if (this.waitMsg > 0) this.waitMsg -= dt;
    // Segurança (co-op): Jogador 2 "escolhendo" sem nenhuma escolha aberta para ele = solta o herói.
    for (const p of this.players) if (p.remote && p.choosing && !(this.pendingChoice && this.pendingChoice.pl === p) && !(this.doorAsk && this.doorAsk.pl === p)) p.choosing = false;
    if (this.built) { this.pets.update(dt, time); this.updateEggs(dt); }
    if (this.duel) this.updateDuel(dt);
    if (this.transition) { this.updateTransition(dt); return; }

    for (const pl of this.players) {
      const prompt = pl.state === 'dead' ? null : this.updatePickups(pl);
      if (pl === this.player) {
        if (prompt) this.ui.setPrompt(prompt.text, prompt.pos); else this.ui.setPrompt(null);
      } else this.remotePrompt = prompt;
    }

    // Entrar por uma porta aberta (qualquer herói vivo leva os dois).
    if (this.doorsOpen && this.built && !this.doorAsk) {
      for (const pl of this.players) {
        if (pl.state === 'dead' || this.transition || pl.choosing || (pl.remote && this.pendingChoice)) continue;
        for (const d of this.built.doors) {
          if (!d.node || d.k < 0.6) continue;
          if (!this.atDoor(pl, d)) continue;
          // Taverna no co-op: a descida só começa com os dois na porta.
          if (d.node.kind === 'descend' && this.coop && !this.players.every((o) => o.state === 'dead' || this.atDoor(o, d))) {
            if (!(this.waitMsg > 0)) { this.waitMsg = 3; this.hud.banner('Esperando o parceiro na porta…', 'small keep'); }
            continue;
          }
          if (d.declined && d.declined.has(pl)) continue; // disse "não": só pergunta de novo depois de sair da porta
          if (this.skipDoorAsk && this.skipDoorAsk()) { this.go(d.node); break; }
          this.askDoor(pl, d);
          break;
        }
        if (this.doorAsk) break;
      }
    }
    // Quem disse "não" e saiu da porta pode ser perguntado de novo.
    if (this.built) for (const d of this.built.doors) if (d.declined) for (const pl of d.declined) if (!this.atDoor(pl, d)) d.declined.delete(pl);
  }

  // Encostou numa porta aberta: pergunta se quer entrar agora (pedido do dono, 31/10).
  // Jogador 1: menu nesta tela (sozinho o jogo pausa). Jogador 2 (co-op): a pergunta abre no computador dele.
  askDoor(pl, d) {
    const i = this.built.doors.indexOf(d), info = this.doorInfos[i];
    const title = 'Entrar na porta agora?', sub = info ? info.text : '';
    pl.choosing = true;
    const ask = (this.doorAsk = { pl, d });
    const done = (yes) => {
      if (this.doorAsk !== ask) return;
      this.doorAsk = null;
      pl.choosing = false;
      if (yes && this.doorsOpen && !this.transition && pl.state !== 'dead') this.go(d.node);
      else (d.declined ||= new Set()).add(pl);
    };
    if (pl.remote) { this.pendingChoice = { id: ++this.choiceSeq, door: true, options: [], title, sub, pl, onDoor: done }; return; }
    this.ui.openConfirm(title, sub, (o, k) => done(k === 0));
  }

  atDoor(pl, d) { return Math.abs(pl.position.x - d.x) < 1.5 && pl.position.z < d.z + 0.5 + pl.hero.radius + 0.35; }

  // Pega recompensas automáticas (encostando) e procura o que dá para usar com E. Devolve o aviso { text, pos } ou null.
  updatePickups(pl) {
    let near = null, nearD = Infinity;
    for (const p of [...this.pickups]) {
      if (p.taken) continue;
      if (p.opts.owner && p.opts.owner !== pl) continue;           // de outro jogador
      if (p.boughtBy && p.boughtBy.has(pl)) continue;              // já comprou este item
      if (p.usedBy && p.usedBy.has(pl)) continue;                  // já descansou
      const d = Math.hypot(pl.position.x - p.pos.x, pl.position.z - p.pos.z);
      if (d > p.radius) continue;
      if (p.auto) { if (!pl.choosing) this.take(p, pl); continue; }
      if ((p.prompt || p.kind === 'shop') && d < nearD) { near = p; nearD = d; }
    }
    pl.noPotion = !!near;
    if (!near) return null;
    if (pl.ctl.interact() && pl.state !== 'attack' && pl.state !== 'dodge') this.take(near, pl);
    if (near.taken || !this.pickups.includes(near) || (near.boughtBy && near.boughtBy.has(pl)) || (near.usedBy && near.usedBy.has(pl))) return null;
    return { text: this.promptFor(near, pl), pos: new THREE.Vector3(near.pos.x, near.kind === 'shop' ? 3.4 : 2.8, near.pos.z) };
  }

  // ---------- Troca de sala ----------
  go(node) {
    // Alguém entrou: fecha a pergunta da porta que estiver aberta (co-op).
    if (this.doorAsk) { this.doorAsk.pl.choosing = false; this.doorAsk = null; }
    if (this.pendingChoice && this.pendingChoice.door) this.pendingChoice = null;
    if (this.ui.choice && this.ui.choice.confirm) this.ui.closeChoice();
    for (const d of this.built ? this.built.doors : []) d.declined = null;
    this.transition = { t: 0, node, swapped: false };
    for (const p of this.players) p.frozen = true;
    this.ui.fade(true);
    this.ui.setPrompt(null);
  }

  updateTransition(dt) {
    const tr = this.transition;
    tr.t += dt;
    // Heróis continuam andando um pouco para dentro da porta enquanto escurece.
    if (!tr.swapped) for (const p of this.players) if (p.state !== 'dead') p.position.z -= dt * 3;
    if (!tr.swapped && tr.t >= FADE) {
      tr.swapped = true;
      if (tr.node.kind !== 'nest') this.step++; // Clandestinos → Ninho: mesmo passo do andar
      this.doorsOpen = false;
      if (tr.node.kind === 'exit') this.nextFloor();
      else if (tr.node.kind === 'descend') this.beginDescent();
      else this.enter(tr.node, true);
      tr.swapAt = tr.t;
      // 1ª sala da partida: monta o desenho de todos os inimigos agora, com a tela escura (prewarm.js)
      if (this.warm && this.warm.enabled && !this.prewarmed && !this.inTavern) {
        this.prewarmed = true;
        tr.dummies = makeEnemyDummies();
        this.scene.add(tr.dummies);
      }
    }
    // Tela escura um pouquinho mais enquanto a placa de vídeo monta o desenho das coisas novas da sala
    // (warmup.js; no máximo 1,2 s): a sala aparece pronta, sem travada (02/12, v234).
    if (tr.swapped && tr.shownAt == null) {
      const w = tr.t - tr.swapAt;
      tr.calm = this.warm && this.warm.hidden > 0 ? 0 : (tr.calm || 0) + 1; // quadros seguidos sem nada esperando
      const ready = tr.dummies ? w > 0.35 && tr.calm >= 4 : w > 0.06 && tr.calm >= 1;
      if (ready || w > (tr.dummies ? 2 : 1.2)) {
        tr.shownAt = tr.t;
        if (tr.dummies) { this.scene.remove(tr.dummies); tr.dummies = null; }
        this.ui.fade(false);
      }
    }
    if (tr.shownAt != null && tr.t >= tr.shownAt + 0.25) {
      this.transition = null;
      for (const p of this.players) p.frozen = false;
    }
  }

  // Desce para o próximo andar (vida, ouro e bênçãos continuam).
  nextFloor(n = this.floorNum + 1) {
    this.inTavern = false;
    this.floorNum = n;
    this.floor = generateFloor(n, Math.random, { coop: this.coop });
    this.step = 0;
    this.history = [];
    this.enter(this.floor.first, true);
    this.hud.banner(`Andar ${n} — ${FLOORS[n].name}`, 'big');
  }

  // O Necromante caiu: alguns segundos para ver ele desmoronar, depois a tela de vitória.
  victory() {
    audio.play('win', null, null);
    this.hud.banner('O Ceifador caiu!', 'big');
    this.hud.hideBoss();
    this.won = true;
    this.cam.shake(0.6);
    this.vfx.burst(this.built.reward, 0xffc24a);
    this.victoryTimer = 3.2;
  }

  showVictory() {
    if (this.players.every((p) => p.state === 'dead')) return;
    for (const p of this.players) { p.frozen = true; p.emote('Cheering', { hold: true }); }
    const secs = Math.round((performance.now() - this.startTime) / 1000);
    const line = (p) => {
      const nBless = Object.values(p.blessings).reduce((a, b) => a + b, 0);
      return `Ouro: <b>${p.gold}</b> &nbsp;·&nbsp; Bênçãos: <b>${nBless}</b> &nbsp;·&nbsp; Vida: <b>${Math.max(0, Math.ceil(p.hp))}/${p.maxHp}</b>`;
    };
    const per = this.coop ? this.players.map((p) => `Jogador ${p.id} — ${line(p)}`).join('<br>') : line(this.player);
    this.winStats = `Tempo: <b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b> &nbsp;·&nbsp; Esqueletos destruídos: <b>${this.combat.kills}</b><br>${per}${this.bankSoul(true)}`;
    this.ui.showWin(this.winStats);
  }
}
