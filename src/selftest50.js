// Teste automático, parte 50 (30/11/2026): bênção LENDÁRIA O Espadachim das Estrelas (Rapieira). l1bless.js / sabrekit.js / sabrelook.js.
// Tecla 8 do numérico (corrido); roda também no fim da parte 47 (depois da Fera, dentro do Y).
import { BLESSINGS } from './blessings.js';
import { WEAPON_BLESSINGS } from './weaponbless.js';
import { L1 } from './l1bless.js';
import { sabreOn } from './sabrekit.js';

const ok = (c, extra = '') => (c ? `✔${extra ? ` ${extra}` : ''}` : `ERRO${extra ? ` (${extra})` : ''}`);

export function* sabreTests(g, out, flags) {
  const { player, combat, waves } = g;
  const realInput = player.input;
  const Sb = L1.sabre;
  if (window.__realRandom) Math.random = window.__realRandom;
  const ctl = { atk: 0, held: false, mx: 0, mz: 0, aim: null, dodge: 0, blk: false };
  const fake = () => ({ moveDir: (v) => v.set(ctl.mx, 0, ctl.mz), aimAngle: () => ctl.aim, attack: () => (ctl.atk > 0 ? (ctl.atk--, true) : false), attackHeld: () => ctl.held, dodge: () => (ctl.dodge > 0 ? (ctl.dodge--, true) : false), dodgeHeld: () => false, potion: () => false, interact: () => false, ultimate: () => false, blocking: () => ctl.blk });
  const fresh = (hero = 'rogue', weapon = 'rapieira') => {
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
  const ready = function* () { give('w_l1j1'); yield* until(() => player.sabre && player.sabre.phase === 'play', 9000); yield 0.2; };
  const killAll = function* () { for (const e of combat.enemies) if (e.alive && !e.undead) { e.noGrave = true; e.die(); } yield 0.5; };
  const home = () => { player.position.set(0, 0, 4); player.facing = Math.PI; player.group.rotation.y = Math.PI; };

  // ---------- 740) Lista ----------
  out('740) Lendária O Espadachim das Estrelas (Rapieira)');
  const b = WEAPON_BLESSINGS.find((x) => x.id === 'w_l1j1');
  out(`  existe ${ok(!!b)} | só da Rapieira ${ok(b && b.weapon === 'rogue.rapieira')} | lendária, máx. 1 ${ok(b && b.rarity === 'legendary' && b.max === 1)} | texto fala de levitar e voar ${ok(b && b.desc(1).includes('levitar') && b.desc(1).includes('voa'))}`);

  // ---------- 741) Cena ----------
  out('741) Cena: a lâmina acende e a mochila aparece');
  fresh();
  yield* ready();
  const L = player.sabLook;
  out(`  pronto ${ok(sabreOn(player) && player.sabre.phase === 'play')} | lâmina, pistola e mochila ${ok(L && !!L.blade && !!L.gun && !!L.jet)} | rapieira escondida ${ok(player.weapon && !player.weapon.visible)} | eventos ${ok(ev('sabIgnite').length === 1 && ev('sabRise').length === 1 && ev('sabReady').length === 1)}`);
  out(`  alcance ${player.hero.attackRange} ${ok(player.hero.attackRange === Sb.range)} | leque ${player.hero.attackArc}° ${ok(player.hero.attackArc === Sb.arc && !player.hero.single)} | combustível cheio ${ok(player.sabre.fuel === Sb.fly.fuel)}`);
  const cine = document.getElementById('sabcine');
  out(`  tela de volta ao normal ${ok(cine && !cine.classList.contains('on') && !cine.classList.contains('dark'))} | medidor da mochila ${ok(document.getElementById('sabfuel').style.display === 'flex')}`);

  // ---------- 742) Todos os golpes críticos, leque ----------
  out('742) Todo golpe é crítico e a lâmina acerta todos na frente');
  home();
  const fan = [-0.7, 0, 0.7].map((a) => dummy(Math.sin(Math.PI + a) * 2.6, 4 + Math.cos(Math.PI + a) * 2.6, 'minion', 5000));
  flags.events.length = 0;
  ctl.aim = Math.PI;
  for (let i = 0; i < 3; i++) { ctl.atk = 1; yield 0.6; }
  yield 0.3;
  const hits = ev('hit');
  const base = player.hero.combo[0].damage;
  out(`  acertou os 3 ${ok(fan.every((e) => e.hp < 5000))} | ${hits.length} acertos, menor dano ${Math.min(...hits.map((h) => h.dmg))} ${ok(hits.length >= 3 && hits.every((h) => h.dmg >= base * 1.75))} (sem crítico seria ~${base})`);
  yield* killAll();

  // ---------- 743) Levitação ----------
  out('743) Segurar o ataque: levita quem está na reta (longe também); soltar arremessa');
  home();
  const line = [dummy(0, 1, 'minion'), dummy(0, -4, 'warrior'), dummy(0.6, -9, 'archer')];
  const off = dummy(5, -2, 'minion');
  yield 0.2;
  flags.events.length = 0;
  ctl.aim = Math.PI; ctl.held = true;
  yield* until(() => player.state === 'sabLift', 1500);
  yield 0.7;
  const up = line.filter((e) => e.state === 'held' && e.position.y > 1.5).length;
  out(`  levitando ${up}/3 ${ok(up === 3)} | o de fora da reta não ${ok(off.state !== 'held')} | herói parado na pose ${ok(player.state === 'sabLift')}`);
  ctl.held = false;
  yield* until(() => ev('sabImpact').length >= 3, 2500);
  yield 0.2;
  out(`  arremessados ${ev('sabThrow')[0] ? ev('sabThrow')[0].n : 0} ${ok(ev('sabThrow').length === 1 && ev('sabThrow')[0].n === 3)} | bateram ${ev('sabImpact').length} ${ok(ev('sabImpact').length >= 3)} | machucados ${ok(line.every((e) => e.hp < 5000))} | no chão ${ok(line.every((e) => e.position.y === 0 && e.state !== 'held'))} | herói livre ${ok(player.state !== 'sabLift')}`);
  yield* killAll();

  // ---------- 744) Chefe: só preso um instante ----------
  out('744) Chefe na reta: não levita, fica preso um instante');
  home();
  const boss = dummy(0, -6, 'guardian', 4000);
  yield 0.3;
  flags.events.length = 0;
  ctl.aim = Math.PI; ctl.held = true;
  yield* until(() => ev('sabLiftBoss').length >= 1, 2000);
  out(`  preso ${ok(ev('sabLiftBoss').length === 1)} | não levitou ${ok(boss.state !== 'held' && boss.position.y === 0)}`);
  ctl.held = false; yield 0.4;
  boss.noGrave = true; boss.die(); yield 0.6;

  // ---------- 745) Giro: rebate tiros ----------
  out('745) Segurar a defesa: gira a lâmina e o tiro volta para quem atirou');
  home();
  const arch = dummy(0, -6, 'archer', 5000, false);
  flags.events.length = 0;
  ctl.aim = Math.PI; ctl.blk = true;
  yield 0.2;
  const spun = player.state === 'sabSpin';
  const hp0 = player.hp;
  yield* until(() => ev('reflectHit').some((r) => r.enemy === arch), 7000);
  out(`  girando ${ok(spun)} | rebateu ${ev('sabReflect').length} ${ok(ev('sabReflect').length >= 1)} | voltou no arqueiro ${ok(arch.hp < 5000)} | sem dano no Ladino ${ok(player.hp === hp0)}`);
  ctl.blk = false; yield 0.2;
  out(`  soltou: volta ao normal ${ok(player.state === 'idle' || player.state === 'run')}`);
  yield* killAll();

  // ---------- 746) Voo ----------
  out('746) Esquiva = voa: golpe de perto não acerta, o ataque vira laser');
  home();
  const tgt = dummy(0, -5, 'minion', 5000);
  const brute = dummy(1.2, 3.2, 'warrior', 5000, false);
  player.dodgeCooldown = 0; player.iframes = 0;
  flags.events.length = 0;
  ctl.dodge = 1;
  yield 0.5;
  out(`  voando ${ok(player.state === 'sabFly' && player.sabre.flying)} | altura ${player.position.y.toFixed(1)} ${ok(player.position.y > 1.5)} | lâmina vira pistola ${ok(player.sabLook.gun.visible && !player.sabLook.blade.visible)} | chamas ${ok(player.sabLook.jet.userData.flames[0].visible)}`);
  const hp1 = player.hp;
  ctl.aim = Math.PI; ctl.atk = 1;
  yield* until(() => ev('sabLaserHit').length >= 1, 1500);
  out(`  laser acertou ${ok(ev('sabLaserHit').length >= 1 && tgt.hp < 5000)}`);
  yield 1.6;
  out(`  guerreiro embaixo não acerta ${ok(player.hp === hp1)} | combustível ${player.sabre.fuel.toFixed(1)} s ${ok(player.sabre.fuel < Sb.fly.fuel - 1)}`);
  brute.noGrave = true; brute.die();
  yield* until(() => ev('sabLand').length >= 1, 4000);
  out(`  combustível acabou: pousou ${ok(ev('sabLand').length === 1 && player.position.y === 0 && !player.sabre.flying)}`);
  const f0 = player.sabre.fuel;
  yield 1.2;
  out(`  recarrega no chão ${f0.toFixed(1)} → ${player.sabre.fuel.toFixed(1)} ${ok(player.sabre.fuel > f0 + 0.5)}`);
  player.sabre.fuel = 0.2; player.dodgeCooldown = 0; ctl.dodge = 1; yield 0.3;
  out(`  sem combustível: rola normal ${ok(!player.sabre.flying)}`);
  yield 0.6;
  player.sabre.fuel = Sb.fly.fuel; player.dodgeCooldown = 0; flags.events.length = 0;
  ctl.dodge = 1; yield 0.5; ctl.dodge = 1; yield 0.3;
  out(`  esquiva de novo pousa ${ok(ev('sabFlyStart').length === 1 && ev('sabLand').length === 1 && !player.sabre.flying && player.position.y === 0)}`);
  yield* killAll();

  // ---------- 747) Sala nova ----------
  out('747) Sala nova: continua; voando, pousa');
  player.dodgeCooldown = 0; ctl.dodge = 1; yield 0.4;
  combat.clear(); yield 0.4;
  out(`  continua ${ok(sabreOn(player) && player.sabLook && player.sabLook.model === player.model)} | pousou ${ok(!player.sabre.flying && player.position.y === 0)}`);

  // ---------- 748) Partida nova ----------
  out('748) Partida nova: volta ao normal');
  fresh(); yield 0.3;
  out(`  limpo ${ok(!player.sabre && !player.sabLook && !player.blessings.w_l1j1 && player.weapon && player.weapon.visible)} | alcance da Rapieira ${ok(player.hero.attackRange === 3.4)} | medidor escondido ${ok(document.getElementById('sabfuel').style.display === 'none')}`);
  out(`  outras armas: não aparece ${ok(!WEAPON_BLESSINGS.some((x) => x.id === 'w_l1j1' && x.weapon !== 'rogue.rapieira'))}`);
  out(`  sem erros do jogo ${errs()}`);
  player.input = realInput; player.iframes = 0;
}
