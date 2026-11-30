// Teste automático, parte 51 (30/11/2026): bênção LENDÁRIA Balista do Cerco (Besta de Mão). l1bless.js / balistakit.js / balistalook.js.
// Tecla 9 do numérico (corrido); roda também no fim da parte 47 (depois do Espadachim, dentro do Y).
import { BLESSINGS } from './blessings.js';
import { WEAPON_BLESSINGS } from './weaponbless.js';
import { L1 } from './l1bless.js';
import { balOn } from './balistakit.js';

const ok = (c, extra = '') => (c ? `✔${extra ? ` ${extra}` : ''}` : `ERRO${extra ? ` (${extra})` : ''}`);

export function* balTests(g, out, flags) {
  const { player, combat, waves } = g;
  const realInput = player.input;
  const Bl = L1.balista;
  if (window.__realRandom) Math.random = window.__realRandom;
  const ctl = { atk: 0, held: false, mx: 0, mz: 0, aim: null, dodge: 0, blk: false };
  const fake = () => ({ moveDir: (v) => v.set(ctl.mx, 0, ctl.mz), aimAngle: () => ctl.aim, attack: () => (ctl.atk > 0 ? (ctl.atk--, true) : false), attackHeld: () => ctl.held, dodge: () => (ctl.dodge > 0 ? (ctl.dodge--, true) : false), dodgeHeld: () => false, potion: () => false, interact: () => false, ultimate: () => false, blocking: () => ctl.blk });
  const fresh = (hero = 'rogue', weapon = 'besta') => {
    player.input = realInput;
    g.restart(); waves.stop(); combat.clear(); waves.paused = true;
    for (const k of [...g.run.pickups]) g.run.removePickup(k);
    player.setHero(hero, weapon); player.reset(0, 4); player.facing = Math.PI; player.group.rotation.y = Math.PI;
    combat.demo.list = [];
    flags.events.length = 0;
    Object.assign(ctl, { atk: 0, held: false, mx: 0, mz: 0, aim: null, dodge: 0, blk: false });
    player.input = fake();
  };
  const give = (id) => player.addBlessing(BLESSINGS.find((x) => x.id === id));
  const dummy = (x, z, type = 'minion', hp = 5000, passive = true) => { const e = combat.spawn(type, x, z, { awake: true, passive, facing: 0 }); e.hp = e.maxHp = hp; return e; };
  const ev = (t) => flags.events.filter((e) => e.type === t);
  const until = function* (cond, ms = 6000) { for (let t = 0; t < ms / 1000 && !cond(); t += 0.05) yield 0.05; };
  const errs = () => ok(!window.__game.errors.length, window.__game.errors[0]);
  const killAll = function* () { for (const e of combat.enemies) if (e.alive && !e.undead) { e.noGrave = true; e.die(); } yield 0.5; };
  const press = function* () { ctl.blk = true; yield 0.1; ctl.blk = false; yield 0.15; };
  const B = () => player.balista;

  // ---------- 750) Lista ----------
  out('750) Lendária Balista do Cerco (Besta de Mão)');
  const b = WEAPON_BLESSINGS.find((x) => x.id === 'w_l1b1');
  out(`  existe ${ok(!!b)} | só da Besta ${ok(b && b.weapon === 'rogue.besta')} | lendária, máx. 1 ${ok(b && b.rarity === 'legendary' && b.max === 1)} | texto fala da balista e da parede ${ok(b && b.desc(1).includes('balista') && b.desc(1).includes('parede'))}`);

  // ---------- 751) Cena ----------
  out('751) Cena: a balista cai do céu e o Ladino monta');
  fresh();
  give('w_l1b1');
  yield* until(() => B() && B().phase === 'intro', 3000);
  const inCine = player.state === 'cine';
  yield* until(() => B() && B().phase === 'play', 9000);
  yield 0.2;
  out(`  cena ${ok(inCine)} | pronto ${ok(balOn(player) && B().phase === 'play')} | cravada e montado ${ok(!!B().placed && B().mounted && player.state === 'balMount')} | besta de mão escondida ${ok(player.weapon && !player.weapon.visible)} | eventos ${ok(ev('balBegin').length === 1 && ev('balLand').length === 1 && ev('balReady').length === 1)}`);
  const cine = document.getElementById('balcine');
  const seat = { x: B().placed.x - Math.sin(B().a) * Bl.seat, z: B().placed.z - Math.cos(B().a) * Bl.seat };
  out(`  no banco ${ok(Math.hypot(player.position.x - seat.x, player.position.z - seat.z) < 0.05)} | tela de volta ao normal ${ok(cine && !cine.classList.contains('on') && !cine.classList.contains('dark'))} | medidor ${ok(document.getElementById('balreload').style.display === 'flex')}`);

  // ---------- 752) Lança arrasta e esmaga ----------
  out('752) Montado: a lança arrasta todos na reta e esmaga na parede');
  const P = B().placed;
  const line = [dummy(P.x, P.z - 3, 'minion'), dummy(P.x + 0.3, P.z - 6, 'warrior'), dummy(P.x - 0.3, P.z - 9, 'archer')];
  const off = dummy(P.x + 6, P.z - 4, 'minion');
  yield 0.2;
  flags.events.length = 0;
  ctl.aim = Math.PI; yield 0.5;
  const mx = player.position.x, mz = player.position.z;
  ctl.atk = 1; yield 0.1; ctl.atk = 1; yield 0.1;
  const shots1 = ev('balShot').length;
  out(`  disparou 1 (recarga segura o 2º) ${ok(shots1 === 1)} | não andou ${ok(Math.hypot(player.position.x - mx, player.position.z - mz) < 0.01)}`);
  yield* until(() => ev('balCrush').length >= 1, 3000);
  const cr = ev('balCrush')[0];
  out(`  arrastou ${ev('balDrag').length} ${ok(ev('balDrag').length === 3)} | esmagou ${cr ? cr.n : 0} ${cr && cr.wall ? 'na parede' : ''} ${ok(cr && cr.n === 3 && cr.wall)} | machucados ${ok(line.every((e) => e.hp < 5000))} | o de fora não ${ok(off.hp === 5000)} | no chão ${ok(line.every((e) => e.position.y === 0 && e.state !== 'held'))}`);
  const hits = ev('hit').filter((h) => line.includes(h.enemy));
  out(`  dano ${hits.map((h) => h.dmg).join(', ')} ${ok(hits.length >= 6)}`);
  yield* until(() => B().reloadT <= 0, 3000);
  flags.events.length = 0; ctl.atk = 1; yield 0.2;
  out(`  recarregou e atira de novo ${ok(ev('balShot').length === 1)}`);
  yield* killAll();

  // ---------- 753) Chefe ----------
  out('753) Chefe: não é arrastado, a lança para nele');
  yield* until(() => B().reloadT <= 0, 3000);
  const boss = dummy(P.x, P.z - 6, 'guardian', 4000);
  const mini = dummy(P.x, P.z - 3, 'minion');
  yield 0.3;
  flags.events.length = 0;
  ctl.atk = 1;
  yield* until(() => ev('balCrush').length >= 1, 3000);
  const cb = ev('balCrush')[0];
  out(`  chefe machucado ${ok(boss.hp < 4000)} | não arrastado ${ok(!ev('balDrag').some((d) => d.enemy === boss) && boss.position.y === 0)} | parou nele ${ok(cb && cb.boss === boss)} | o esqueletinho foi esmagado no chefe ${ok(cb && cb.n === 1 && mini.hp < 5000)}`);
  boss.noGrave = true; boss.die(); yield* killAll();

  // ---------- 754) Esquiva pula da balista ----------
  out('754) Esquiva: pula da balista rolando; ela fica no chão');
  player.dodgeCooldown = 0; player.iframes = 0;
  flags.events.length = 0;
  ctl.mx = 1; ctl.dodge = 1; yield 0.15;
  out(`  desmontou ${ok(!B().mounted && ev('balUnmount').some((u) => u.why === 'dodge'))} | rolando ${ok(player.state === 'dodge')} | balista continua ${ok(!!B().placed)} | besta de mão de volta ${ok(player.weapon && player.weapon.visible)}`);
  ctl.mx = 0; yield 0.8;

  // ---------- 755) Sozinha: atira num inimigo aleatório ----------
  out('755) Sem o Ladino: a balista atira sozinha quando termina de recarregar');
  player.position.set(P.x + 5, 0, P.z + 3);
  const lone = dummy(P.x - 4, P.z - 7, 'minion');
  flags.events.length = 0;
  yield* until(() => ev('balHit').some((h) => h.auto && h.enemy === lone), 6000);
  out(`  mirou ${ok(ev('balTarget').length >= 1)} | atirou sozinha ${ok(ev('balShot').some((s) => s.auto))} | acertou ${ok(lone.hp < 5000)} | Ladino continua fora ${ok(!B().mounted)}`);
  const t0 = ev('balShot').length;
  yield 0.6;
  out(`  espera a recarga ${ok(ev('balShot').length === t0)}`);
  yield* killAll();

  // ---------- 756) Montar de novo, chamar de volta, cravar em outro lugar ----------
  out('756) Botão direito: perto monta, longe chama de volta, de novo crava');
  const s2 = { x: B().placed.x - Math.sin(B().a) * Bl.seat, z: B().placed.z - Math.cos(B().a) * Bl.seat };
  player.position.set(s2.x + 1, 0, s2.z + 0.5);
  flags.events.length = 0;
  yield* press();
  out(`  montou ${ok(B().mounted && player.state === 'balMount' && ev('balMount').length === 1)}`);
  ctl.dodge = 1; player.dodgeCooldown = 0; yield 0.9;
  player.position.set(4, 0, 6);
  flags.events.length = 0;
  yield* press();
  out(`  longe: chamou de volta ${ok(!B().placed && ev('balRecall').length === 1)}`);
  yield* press();
  out(`  de novo: cravou e montou ${ok(!!B().placed && B().mounted && ev('balPlace').length === 1)} | perto do Ladino ${ok(Math.hypot(B().placed.x - 4, B().placed.z - 6) < Bl.seat + 0.6)}`);
  flags.events.length = 0;
  yield* press();
  out(`  montado: chama de volta ${ok(!B().placed && !B().mounted && player.state !== 'balMount')}`);
  yield* press();

  // ---------- 757) Bênçãos da Besta somam ----------
  out('757) Bênçãos da Besta deixam a lança mais forte');
  const m0 = combat.balista.mul(player);
  const bb = WEAPON_BLESSINGS.filter((x) => x.weapon === 'rogue.besta' && x.id !== 'w_l1b1' && x.max > 1).slice(0, 1);
  for (const x of bb) give(x.id);
  const m1 = combat.balista.mul(player);
  out(`  ${m0.toFixed(2)} → ${m1.toFixed(2)} ${ok(m1 > m0)}`);

  // ---------- 758) Sala nova e partida nova ----------
  out('758) Sala nova: a balista volta; partida nova: limpo');
  combat.clear(); yield 0.3;
  out(`  sala nova: sem balista, desmontado ${ok(!B().placed && !B().mounted && player.state !== 'balMount')} | continua ativa ${ok(balOn(player) && B().phase === 'play')} | besta na mão ${ok(player.weapon && player.weapon.visible)}`);
  fresh(); yield 0.3;
  out(`  limpo ${ok(!player.balista && !player.blessings.w_l1b1 && player.weapon && player.weapon.visible && !combat.balista.spears.length)} | medidor escondido ${ok(document.getElementById('balreload').style.display === 'none')}`);
  out(`  outras armas: não aparece ${ok(!WEAPON_BLESSINGS.some((x) => x.id === 'w_l1b1' && x.weapon !== 'rogue.besta'))}`);
  out(`  sem erros do jogo ${errs()}`);
  player.input = realInput; player.iframes = 0;
}
