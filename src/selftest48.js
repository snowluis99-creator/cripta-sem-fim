// Teste automático, parte 48 (30/11/2026): bênção LENDÁRIA O Titereiro dos Corvos (Kunais). l1bless.js / pupkit.js / puplook.js.
// Tecla 0 do numérico (corrido); roda também no fim da parte 47 (teclas * / . + - 1 2 3 4 do numérico e no fim do Y).
import { BLESSINGS, rollBlessings } from './blessings.js';
import { WEAPON_BLESSINGS } from './weaponbless.js';
import { L1 } from './l1bless.js';
import { pupOn } from './pupkit.js';
import { hitUndead } from './undead.js';

const ok = (c, extra = '') => (c ? `✔${extra ? ` ${extra}` : ''}` : `ERRO${extra ? ` (${extra})` : ''}`);

export function* pupTests(g, out, flags) {
  const { player, combat, waves } = g;
  const realInput = player.input;
  const P = L1.pup;
  if (window.__realRandom) Math.random = window.__realRandom;
  const ctl = { atk: 0, mx: 0, mz: 0, aim: null, dodge: 0, blk: false };
  const fake = () => ({ moveDir: (v) => v.set(ctl.mx, 0, ctl.mz), aimAngle: () => ctl.aim, attack: () => (ctl.atk > 0 ? (ctl.atk--, true) : false), attackHeld: () => false, dodge: () => (ctl.dodge > 0 ? (ctl.dodge--, true) : false), dodgeHeld: () => false, potion: () => false, interact: () => false, ultimate: () => false, blocking: () => ctl.blk });
  const fresh = (hero = 'rogue', weapon = 'kunai') => {
    player.input = realInput;
    g.restart(); waves.stop(); combat.clear(); waves.paused = true;
    for (const k of [...g.run.pickups]) g.run.removePickup(k);
    player.setHero(hero, weapon); player.reset(0, 4); player.facing = Math.PI; player.group.rotation.y = Math.PI;
    combat.demo.list = [];
    flags.events.length = 0;
    Object.assign(ctl, { atk: 0, mx: 0, mz: 0, aim: null, dodge: 0, blk: false });
    player.input = fake();
  };
  const give = (id) => player.addBlessing(BLESSINGS.find((x) => x.id === id));
  const dummy = (x, z, type = 'minion', hp = 5000, passive = true) => { const e = combat.spawn(type, x, z, { awake: true, passive, facing: 0 }); e.hp = e.maxHp = hp; return e; };
  const ev = (t) => flags.events.filter((e) => e.type === t);
  const until = function* (cond, ms = 6000) { for (let t = 0; t < ms / 1000 && !cond(); t += 0.05) yield 0.05; };
  const mars = () => combat.enemies.filter((e) => e.pupMar && e.alive);
  const errs = () => ok(!window.__game.errors.length, window.__game.errors[0]);
  const ready = function* () { give('w_l1k1'); yield* until(() => player.pup && player.pup.phase === 'play', 9000); yield 0.2; };
  const attack = function* (n = 1, aim = Math.PI) { ctl.aim = aim; for (let i = 0; i < n; i++) { ctl.atk = 1; yield 0.7; } };
  const killAll = () => { for (const e of combat.enemies) if (e.alive && !e.undead) { e.noGrave = true; e.die(); } };

  // ---------- 717) Lista ----------
  out('717) Lendária O Titereiro dos Corvos (Kunais)');
  const b = WEAPON_BLESSINGS.find((x) => x.id === 'w_l1k1');
  out(`  existe ${ok(!!b)} | só das Kunais ${ok(b && b.weapon === 'rogue.kunai')} | lendária, máx. 1 ${ok(b && b.rarity === 'legendary' && b.max === 1)} | texto fala do Espetáculo ${ok(b && b.desc(1).includes('Grande Espetáculo'))}`);
  const hero = { ...player.hero, id: 'rogue', weaponId: 'kunai', noShield: true };
  let bad = 0;
  for (let i = 0; i < 200; i++) for (const x of rollBlessings({ w_l1k1: 1 }, 3, 'common', Math.random, hero)) if (x.weapon === 'rogue.kunai' && ['w_kun7', 'w_kun9', 'w_kun12', 'w_kun19', 'w_rck2', 'w_rck9'].includes(x.id)) bad++;
  out(`  depois dela, as bênçãos de kunai que não valem para os corvos não aparecem ${ok(bad === 0, bad)}`);

  // ---------- 718) Cena ----------
  out('718) Cena: os corvos giram, revoada, ele volta mascarado');
  fresh();
  yield* ready();
  const L = player.pupLook;
  out(`  pronto ${ok(pupOn(player) && player.pup.phase === 'play')} | máscara e capa ${ok(L && !!L.mask && !!L.mantle)} | bando de ${P.flock} ${ok(player.pup.flock.length === P.flock)} | kunai escondida ${ok(player.weapon && !player.weapon.visible)} | sem munição ${ok(!player.hero.ammo)} | eventos ${ok(ev('pupBurst').length === 1 && ev('pupRise').length === 1)}`);

  // ---------- 719) Ataque: o bando mergulha; esqueletinho vira marionete ----------
  out('719) Ataque: 3 corvos; 1 fio no esqueletinho = marionete');
  const m1 = dummy(0, -4, 'minion', 30);
  yield* attack(1);
  yield* until(() => ev('pupMar').length >= 1, 3000);
  out(`  ${P.crows} corvos ${ok(ev('pupDive').length === 1 && ev('pupDive')[0].n === P.crows)} | virou marionete ${ok(ev('pupMar').length === 1 && !m1.alive && mars().length === 1)} | conta como derrotado ${ok(combat.kills >= 1)}`);

  // ---------- 720) Guerreiro: 2 fios ----------
  out('720) Guerreiro precisa de 2 fios; marionete luta do lado do Ladino');
  const w1 = dummy(-2, -6, 'warrior', 5000, true);
  const tgt = dummy(6, 9, 'minion', 5000, true); // atrás do Ladino: os corvos não vão nele
  for (const m of mars()) { m.position.set(5, 0, 8); }
  yield* attack(1, Math.atan2(-2, -10));
  yield* until(() => ev('pupMar').length >= 2, 3000);
  const fios = ev('pupFio').filter((x) => x.enemy === w1).map((x) => x.n);
  out(`  fios no guerreiro ${ok(fios.includes(1) && fios.includes(2), fios.join(','))} | virou marionete ${ok(ev('pupMar').length === 2 && mars().length === 2)}`);
  yield* until(() => ev('undeadHit').length >= 1, 5000);
  out(`  marionete bateu no inimigo ${ok(ev('undeadHit').length >= 1 && tgt.hp < 5000, 5000 - tgt.hp)}`);
  tgt.noGrave = true; tgt.die();

  // ---------- 721) Marionete destruída: o fio pula ----------
  out('721) Marionete destruída: o fio pula para quem estiver perto');
  const near = dummy(mars()[0].position.x + 2, mars()[0].position.z, 'warrior', 5000, true);
  const victim = mars()[0];
  hitUndead(combat, victim, 9999, near.position.x, near.position.z);
  yield* until(() => ev('pupFio').some((x) => x.enemy === near), 3000);
  out(`  marionete caiu ${ok(!victim.alive)} | o fio pulou ${ok(ev('pupJump').length === 1 && ev('pupFio').some((x) => x.enemy === near))} | sobrou ${mars().length} ${ok(mars().length === 1)}`);
  near.noGrave = true; near.die();

  // ---------- 722) Revoada ----------
  out('722) Rolamento = revoada (some, reaparece à frente, crava fio no caminho)');
  yield 0.5;
  player.position.set(0, 0, 4); player.dodgeCooldown = 0;
  const lane = dummy(0, 0.5, 'warrior', 5000, true);
  ctl.mz = -1; ctl.dodge = 1; yield 1 / 60; yield 1 / 60;
  const hidden = player.model && !player.model.visible;
  ctl.mz = 0;
  yield 0.5;
  out(`  andou ${(4 - player.position.z).toFixed(1)} m ${ok(Math.abs(4 - player.position.z - P.flight.dist) < 0.6)} | sumiu ${ok(hidden)} e voltou ${ok(player.model.visible)} | fio no caminho ${ok(ev('pupFlight').length === 1 && ev('pupFlight')[0].hits === 1 && lane.pupFios === 1)}`);
  lane.noGrave = true; lane.die();

  // ---------- 723) Chefe ----------
  out('723) Chefe: não vira marionete; a cada 6 fios fica preso');
  const boss = dummy(0, -7, 'guardian', 5000, true);
  yield* attack(2);
  yield* until(() => ev('pupBossHold').length >= 1, 3000);
  out(`  fios ${boss.pupFios} | preso ${ok(ev('pupBossHold').length >= 1)} | não virou marionete ${ok(boss.alive && !boss.undead)}`);
  boss.noGrave = true; boss.die();
  yield 0.5;

  // ---------- 724) Sala nova ----------
  out('724) Sala nova: as marionetes vão junto, com a vida que tinham');
  const before = mars().length, hp0 = mars()[0] ? mars()[0].hp : 0;
  combat.clear(); combat.world.bounds = { ...combat.world.bounds };
  yield 0.3;
  out(`  antes ${before}, depois ${mars().length} ${ok(before >= 1 && mars().length === before)} | vida ${ok(mars()[0] && mars()[0].hp === hp0)} | evento ${ok(ev('pupCarry').length >= 1)}`);

  // ---------- 725) Grande Espetáculo ----------
  out('725) Grande Espetáculo (5 marionetes): todos caem; chefe perde 40%');
  for (let i = 0; i < 10 && mars().length < P.show.need; i++) { const k = mars().length, x = -4 + (i % 6) * 1.6; dummy(x, -5, 'minion', 20); yield* attack(1, Math.atan2(x, -9)); yield* until(() => mars().length > k, 2500); killAll(); yield 0.1; }
  const n5 = mars().length;
  const fs = [dummy(-5, -10, 'warrior', 5000), dummy(5, -10, 'archer', 5000), dummy(0, -12, 'minion', 5000)];
  const bb = dummy(0, -14, 'guardian', 4000);
  player.pupForceShow = true;
  yield* until(() => ev('pupShow').length >= 1, 2000);
  const cur = document.getElementById('pupcine');
  out(`  marionetes ${n5} ${ok(n5 >= P.show.need)} | começou ${ok(ev('pupShow').length === 1 && player.state === 'cine')} | cortinas ${ok(!!cur && cur.classList.contains('show'))}`);
  yield* until(() => ev('pupFinale').length >= 1, 6000);
  const fin = ev('pupFinale')[0] || {};
  out(`  queda: ${fin.killed} derrubados ${ok(fs.every((e) => !e.alive))} | chefe ${4000 - bb.hp} ${ok(bb.alive && 4000 - bb.hp >= 4000 * P.show.boss && ev('pupFinale')[0] && ev('pupFinale')[0].bosses === 1)} (40% + golpes da dança) | marionetes gastas ${ok(mars().length === 0)}`);
  yield* until(() => ev('pupShowEnd').length >= 1, 3000);
  out(`  acabou ${ok(player.state !== 'cine' && !player.pup.show && !cur.classList.contains('show'))}`);
  bb.noGrave = true; bb.die();

  // ---------- 726) Bênçãos adaptadas ----------
  out('726) Bênçãos das Kunais nos corvos: Bolsa Extra (+1 corvo) e Kunai Afiada (+2)');
  give('w_kun5'); give('w_kun1');
  player.rebuildHero && player.rebuildHero();
  yield 0.2;
  const d1 = dummy(0, -6, 'warrior', 5000, true);
  flags.events.length = 0;
  yield* attack(1);
  yield 0.6;
  out(`  ${P.crows + 1} corvos ${ok(ev('pupDive').length === 1 && ev('pupDive')[0].n === P.crows + 1)} | ainda é o Titereiro ${ok(pupOn(player) && player.pup.phase === 'play' && !player.hero.ammo)}`);
  d1.noGrave = true; d1.die();

  // ---------- 727) Partida nova ----------
  out('727) Partida nova: volta ao normal');
  fresh(); yield 0.3;
  out(`  limpo ${ok(!player.pup && !player.pupLook && !player.blessings.w_l1k1 && player.weapon && player.weapon.visible && player.hero.ammo && player.ammo.length === 2)} | sem corvos ${ok(combat.pup.birds.length === 0)}`);
  out(`  outras armas: não aparece ${ok(!WEAPON_BLESSINGS.some((x) => x.id === 'w_l1k1' && x.weapon !== 'rogue.kunai'))}`);
  out(`  sem erros do jogo ${errs()}`);
  player.input = realInput; player.iframes = 0;
}
