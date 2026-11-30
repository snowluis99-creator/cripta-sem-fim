// Teste automático, parte 49 (30/11/2026): bênção LENDÁRIA A Fera da Lua de Sangue (Garras). l1bless.js / wolfkit.js / wolflook.js.
// Tecla 7 do numérico (corrido); roda também no fim da parte 47 (depois do Titereiro, dentro do Y).
import { BLESSINGS, rollBlessings } from './blessings.js';
import { WEAPON_BLESSINGS } from './weaponbless.js';
import { L1 } from './l1bless.js';
import { wolfOn } from './wolfkit.js';

const ok = (c, extra = '') => (c ? `✔${extra ? ` ${extra}` : ''}` : `ERRO${extra ? ` (${extra})` : ''}`);

export function* wolfTests(g, out, flags) {
  const { player, combat, waves } = g;
  const realInput = player.input;
  const Wf = L1.wolf;
  if (window.__realRandom) Math.random = window.__realRandom;
  const ctl = { atk: 0, mx: 0, mz: 0, aim: null, dodge: 0, blk: false };
  const fake = () => ({ moveDir: (v) => v.set(ctl.mx, 0, ctl.mz), aimAngle: () => ctl.aim, attack: () => (ctl.atk > 0 ? (ctl.atk--, true) : false), attackHeld: () => false, dodge: () => (ctl.dodge > 0 ? (ctl.dodge--, true) : false), dodgeHeld: () => false, potion: () => false, interact: () => false, ultimate: () => false, blocking: () => ctl.blk });
  const fresh = (hero = 'rogue', weapon = 'garras') => {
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
  const errs = () => ok(!window.__game.errors.length, window.__game.errors[0]);
  const ready = function* () { give('w_l1w1'); yield* until(() => player.wolf && player.wolf.phase === 'play', 9000); yield 0.2; };
  const attack = function* (n = 1, aim = Math.PI, gap = 0.55) { ctl.aim = aim; for (let i = 0; i < n; i++) { ctl.atk = 1; yield gap; } };
  const killAll = () => { for (const e of combat.enemies) if (e.alive && !e.undead) { e.noGrave = true; e.die(); } };

  // ---------- 728) Lista ----------
  out('728) Lendária A Fera da Lua de Sangue (Garras)');
  const b = WEAPON_BLESSINGS.find((x) => x.id === 'w_l1w1');
  out(`  existe ${ok(!!b)} | só das Garras ${ok(b && b.weapon === 'rogue.garras')} | lendária, máx. 1 ${ok(b && b.rarity === 'legendary' && b.max === 1)} | texto fala do Banquete ${ok(b && b.desc(1).includes('Banquete'))}`);
  const hero = { ...player.hero, id: 'rogue', weaponId: 'garras', noShield: true };
  let bad = 0;
  for (let i = 0; i < 300; i++) for (const x of rollBlessings({ w_l1w1: 1 }, 3, 'epic', Math.random, hero)) if (x.id === 'w_e2g1') bad++;
  out(`  depois dela, a épica Lua Cheia não aparece ${ok(bad === 0, bad)}`);

  // ---------- 729) Cena ----------
  out('729) Cena: lua vermelha, vira lobisomem e uiva');
  fresh();
  const hp0 = player.maxHp, spd0 = player.moveMul;
  yield* ready();
  const L = player.wolfLook;
  const sc = player.model.scale.x;
  out(`  pronto ${ok(wolfOn(player) && player.wolf.phase === 'play')} | cabeça de lobo, juba e cauda ${ok(L && !!L.wh && !!L.ruff && !!L.tl)} | tamanho ${sc.toFixed(2)} ${ok(Math.abs(sc - Wf.scale) < 0.02)} | eventos ${ok(ev('wolfTurn').length === 1 && ev('wolfRise').length === 1 && ev('wolfReady').length === 1)}`);
  out(`  alcance ${player.hero.attackRange} ${ok(player.hero.attackRange === Wf.range)} | leque ${player.hero.attackArc}° ${ok(player.hero.attackArc === Wf.arc)} | todo golpe sangra ${ok(player.hero.combo.every((s) => s.bleed && s.bleed.stacks >= 1))} | +${Math.round(Wf.move * 100)}% de velocidade ${ok(player.moveMul > spd0 * 1.15)} | vida ${ok(player.maxHp === hp0)}`);
  const cine = document.getElementById('wolfcine');
  out(`  tela de volta ao normal ${ok(cine && !cine.classList.contains('on') && !cine.classList.contains('blood'))} | medidor da lua ${ok(document.getElementById('wolfmoon').style.display === 'flex')}`);

  // ---------- 730) Leque ----------
  out('730) Garras em leque: acerta 5 em volta e todos sangram');
  const fan = [];
  for (let i = 0; i < 5; i++) { const a = Math.PI + (i / 4 - 0.5) * 2 * 1.3; fan.push(dummy(player.position.x + Math.sin(a) * 3.1, player.position.z + Math.cos(a) * 3.1, 'minion', 5000)); }
  flags.events.length = 0;
  yield* attack(1);
  yield 0.3;
  const hit5 = fan.filter((e) => e.hp < 5000).length;
  out(`  acertou ${hit5}/5 ${ok(hit5 === 5)} (até ±75°, a 3,1 m) | sangrando ${ok(fan.every((e) => e.bleedStacks >= 1))} | lua encheu ${player.wolf.moon} ${ok(player.wolf.moon >= 5)}`);

  // ---------- 731) Lua: inimigo sangrando que morre enche mais ----------
  out('731) Inimigo sangrando que morre enche a lua (+4)');
  const m0 = player.wolf.moon;
  fan[0].hp = 1;
  yield* attack(1, Math.atan2(fan[0].position.x - player.position.x, fan[0].position.z - player.position.z));
  yield 0.3;
  out(`  morreu ${ok(!fan[0].alive)} | lua ${m0} → ${player.wolf.moon} ${ok(player.wolf.moon >= m0 + Wf.moon.kill)}`);
  killAll(); yield 0.6;

  // ---------- 732) Bote ----------
  out('732) Rolamento = bote: pula 7,5 m e derruba quem estiver no caminho (passa pelo escudo)');
  player.position.set(0, 0, 4); player.facing = Math.PI; player.group.rotation.y = Math.PI;
  const pv = dummy(0, 0.5, 'warrior', 5000);
  yield 0.2;
  flags.events.length = 0;
  player.dodgeCooldown = 0;
  ctl.mz = -1; ctl.dodge = 1;
  yield 0.05; ctl.mz = 0;
  const midY = []; for (let i = 0; i < 6; i++) { midY.push(player.position.y); yield 0.05; }
  yield* until(() => ev('wolfPounce').length >= 1, 2000);
  const pe = ev('wolfPounce')[0] || {};
  out(`  pulou ${pe.d ? pe.d.toFixed(1) : '?'} m ${ok(pe.d > Wf.pounce.dist - 0.6)} | subiu ${ok(Math.max(...midY) > 0.5)} | acertou ${pe.hits} ${ok(pe.hits >= 1 && pv.hp < 5000)} | derrubado ${ok(pv.state === 'axeDown' || pv.dazeT > 0 || pv.state === 'hurt')} (${pv.state}) | sangrando ${ok(pv.bleedStacks >= 1)} | de volta ao chão ${ok(player.position.y === 0 && player.state !== 'cine')}`);
  pv.noGrave = true; pv.die(); yield 0.5;

  // ---------- 733) Lua cheia: uivo, frenesi, Banquete ----------
  out('733) Lua cheia: uivo (sala vermelha, todos sangram), frenesi, Banquete (chefe −40%)');
  player.position.set(0, 0, 4);
  const fs = [dummy(-5, -6, 'warrior', 5000), dummy(5, -6, 'archer', 5000), dummy(0, -8, 'minion', 5000)];
  const bb = dummy(0, -11, 'guardian', 4000);
  flags.events.length = 0;
  const atk0 = player.atkSpeed;
  player.wolf.moon = Wf.moon.max;
  yield* until(() => ev('wolfHowl').length >= 1, 1500);
  out(`  uivou ${ok(ev('wolfHowl').length === 1 && ev('wolfHowl')[0].foes === 4)} | parado na cena ${ok(player.state === 'cine')} | sala vermelha ${ok(cine.classList.contains('blood'))} | todos sangrando +${Wf.howl.bleed} ${ok(fs.every((e) => e.bleedStacks >= Wf.howl.bleed) && bb.bleedStacks >= Wf.howl.bleed)}`);
  yield* until(() => ev('wolfFrenzy').length >= 1, 3000);
  out(`  frenesi ${ok(player.wolf.frenzy > 0 && player.state !== 'cine')} | ataque ${atk0.toFixed(2)} → ${player.atkSpeed.toFixed(2)} ${ok(player.atkSpeed > atk0 * 1.6)}`);
  player.hp = player.maxHp - 20;
  const h0 = player.hp;
  const near = dummy(player.position.x, player.position.z - 2.2, 'minion', 5000);
  yield* attack(2, Math.PI, 0.4);
  out(`  cura a cada golpe: ${h0} → ${player.hp} ${ok(player.hp > h0)} | lua não enche no frenesi ${ok(player.wolf.moon === 0 || player.wolf.moon === Wf.moon.max)}`);
  yield* until(() => ev('wolfFeast').length >= 1, 8000);
  const ft = ev('wolfFeast')[0] || {};
  out(`  Banquete: ${ft.killed} comuns ${ok(fs.every((e) => !e.alive) && !near.alive)} | chefe ${4000 - bb.hp} ${ok(bb.alive && 4000 - bb.hp >= 4000 * Wf.feast.boss)} (40% + sangramento) | lua zerou ${ok(player.wolf.moon === 0 && player.wolf.frenzy <= 0)}`);
  yield* until(() => ev('wolfFeastEnd').length >= 1, 2000);
  out(`  sala volta ao normal ${ok(!cine.classList.contains('blood'))}`);
  bb.noGrave = true; bb.die(); yield 0.4;

  // ---------- 734) Lua cheia sem inimigos: espera ----------
  out('734) Lua cheia sem inimigos: espera a próxima onda');
  flags.events.length = 0;
  player.wolf.moon = Wf.moon.max;
  yield 0.6;
  out(`  não uivou à toa ${ok(ev('wolfHowl').length === 0 && player.wolf.moon === Wf.moon.max)}`);
  const late = dummy(0, -6, 'minion', 5000);
  yield* until(() => ev('wolfHowl').length >= 1, 1500);
  out(`  inimigo chegou: uivou ${ok(ev('wolfHowl').length === 1)}`);
  yield* until(() => ev('wolfFeast').length >= 1, 9000);
  out(`  Banquete ${ok(!late.alive)}`);
  yield* until(() => ev('wolfFeastEnd').length >= 1, 2000);

  // ---------- 735) Bênçãos das Garras continuam ----------
  out('735) Bênçãos das Garras valem (Ferida Aberta +30% em sangrando)');
  give('w_gar4');
  player.wolf.moon = 0;
  const t1 = dummy(0, 0.8, 'minion', 5000), t2 = dummy(-1.8, 1.4, 'minion', 5000);
  t2.bleedStacks = 5; t2.bleedBy = player;
  player.position.set(0, 0, 4);
  flags.events.length = 0;
  yield* attack(1);
  yield 0.3;
  const hs = ev('hit');
  const d1 = hs.find((h) => h.enemy === t1), d2 = hs.find((h) => h.enemy === t2);
  out(`  sem sangrar ${d1 && d1.dmg} | sangrando ${d2 && d2.dmg} ${ok(d1 && d2 && d2.dmg > d1.dmg * 1.1)}`);
  t1.noGrave = true; t1.die(); t2.noGrave = true; t2.die(); yield 0.3;

  // ---------- 736) Com a épica Lua Cheia ----------
  out('736) Já tinha a épica Lua Cheia: a lua dela some e a de sangue enche 1,5× mais rápido');
  fresh();
  give('w_e2g1');
  yield* ready();
  const t3 = dummy(0, 0.8, 'minion', 5000);
  player.position.set(0, 0, 4);
  player.wolf.moon = 0;
  yield* attack(1);
  yield 0.3;
  const moonUi = document.querySelector('#e2moon, .e2moon');
  out(`  1 golpe = ${player.wolf.moon} ${ok(Math.abs(player.wolf.moon - Wf.moon.epic) < 0.01)} | lua da épica escondida ${ok(!moonUi || moonUi.style.display === 'none' || getComputedStyle(moonUi).display === 'none' || getComputedStyle(moonUi).opacity === '0')}`);
  t3.noGrave = true; t3.die();

  // ---------- 737) Sala nova ----------
  out('737) Sala nova: continua lobisomem e a lua guarda o que tinha');
  player.wolf.moon = 17;
  combat.clear(); yield 0.4;
  out(`  continua ${ok(wolfOn(player) && player.wolfLook && player.wolfLook.model === player.model)} | lua ${player.wolf.moon} ${ok(player.wolf.moon === 17)}`);

  // ---------- 738) Partida nova ----------
  out('738) Partida nova: volta ao normal');
  fresh(); yield 0.3;
  const hidden = []; player.model.traverse((o) => { if (o.isMesh && /_(Head|Cape)$/.test(o.name) && !o.visible) hidden.push(o.name); });
  out(`  limpo ${ok(!player.wolf && !player.wolfLook && !player.blessings.w_l1w1 && Math.abs(player.model.scale.x - 1) < 0.01 && !hidden.length)} | alcance das Garras ${ok(player.hero.attackRange === 2.7)} | medidor escondido ${ok(document.getElementById('wolfmoon').style.display === 'none')}`);
  out(`  outras armas: não aparece ${ok(!WEAPON_BLESSINGS.some((x) => x.id === 'w_l1w1' && x.weapon !== 'rogue.garras'))}`);
  out(`  sem erros do jogo ${errs()}`);
  player.input = realInput; player.iframes = 0;
}
