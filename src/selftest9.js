// Teste automático, parte 9: ultimate, bênçãos arriscadas e mercador contratado para o chefe.
// Tecla Y = tudo; tecla 9 = só esta parte.
import { WEAPONS } from './heroes.js';
import { BLESSING_BY_ID, RISKY, rollShop, rollBlessings } from './blessings.js';
import { generateFloor } from './dungeon/generator.js';
import { ULT } from './ultimate.js';
import { ALLY } from './ally.js';

const ok = (c, extra = '') => (c ? `✔${extra ? ` ${extra}` : ''}` : `ERRO${extra ? ` (${extra})` : ''}`);
const press = (code) => {
  dispatchEvent(new KeyboardEvent('keydown', { code }));
  dispatchEvent(new KeyboardEvent('keyup', { code }));
};

export function* newTests(g, out, flags) {
  const { player, run, combat, waves, hud, ui } = g;
  const fresh = () => {
    g.restart(); waves.stop(); combat.clear(); waves.paused = true;
    player.position.set(0, 0, 0); player.facing = 0;
    flags.events.length = 0;
  };
  const dummy = (x, z, type = 'minion') => combat.spawn(type, x, z, { awake: true, passive: true, facing: 0 });
  const killBy = (e) => combat.bonusDamage(e, 9999, 0, 1, 'dmg', player);

  // ---------------- 40) Ultimate ----------------
  out('40) Ultimate (10 inimigos; R / RT)');
  fresh();
  yield 0.2;
  for (let i = 0; i < 3; i++) killBy(dummy(-6 + i * 3, -5));
  yield 0.1;
  out(`  3 derrotados: barra ${player.ult}/${player.ultNeed} ${ok(player.ult === 3 && player.ultNeed === 10)} | HUD ${ok(hud.$('.ut').textContent === '3/10', hud.$('.ut').textContent)}`);
  press('KeyR');
  yield 0.1;
  out(`  R com a barra incompleta: nada ${ok(!flags.last('ultimate') && player.ult === 3)}`);
  player.ult = 10;
  yield 0.1;
  out(`  barra cheia: "Ultimate pronta!" ${ok(hud.$('.ut').textContent === 'Ultimate pronta!')}`);
  press('KeyR');
  yield 0.1;
  out(`  Cavaleiro: ${ULT.knight.name} ${ok(!!flags.last('ultimate'))} | invulnerável ${ok(player.invulnerable && player.ultTime > 2.5)} | barra zerou ${ok(player.ult === 0)}`);
  const m = dummy(1, 1.5, 'warrior');
  const hp0 = player.hp;
  combat.hitPlayer(m, 20, { target: player });
  killBy(dummy(4, -4));
  out(`  golpe durante a ultimate: vida ${hp0} -> ${player.hp} ${ok(player.hp === hp0)} | derrotado durante a ultimate não carrega ${ok(player.ult === 0)}`);
  out(`  domo dourado ${ok(!!player.dome && player.dome.visible)}`);
  yield 0.3;
  out('  -> domo dourado do Cavaleiro: CONGELADO (T continua)');
  yield 'hold';
  yield () => player.ultTime <= 0;
  yield 0.1;
  combat.hitPlayer(m, 20, { target: player });
  out(`  depois de 3 s volta a apanhar ${ok(player.hp < hp0, `${player.hp}`)}`);
  combat.clear();
  // Maga
  fresh();
  player.setHero('mage', WEAPONS.mage[0].id);
  yield 0.2;
  const foes = [dummy(-8, -6, 'warrior'), dummy(7, 5, 'warrior'), dummy(6, -7, 'warrior')];
  const weak = dummy(-6, 6, 'minion'); weak.hp = 8;
  const before = foes.map((e) => e.hp);
  player.ult = 10;
  press('KeyR');
  yield () => flags.last('ultStrike');
  yield 0.05;
  const lost = foes.map((e, i) => before[i] - e.hp);
  out(`  Maga: ${ULT.mage.name} acerta a sala toda: ${lost.join('/')} ${ok(lost.every((d) => d === ULT.mage.damage))} | ${flags.last('ultStrike').hits} acertos`);
  out(`  inimigo derrotado pela ultimate não carrega ${ok(!weak.alive && player.ult === 0)}`);
  yield 0.2;
  out('  -> raios da Maga: CONGELADO (T continua)');
  yield 'hold';
  // Pacto do Ceifador: 6.
  player.addBlessing(BLESSING_BY_ID.r_ceifador);
  out(`  Pacto do Ceifador: barra de ${player.ultNeed} ${ok(player.ultNeed === 6)}`);
  player.setHero('knight', WEAPONS.knight[0].id);
  combat.clear();

  // ---------------- 41) Bênçãos arriscadas ----------------
  out('41) Bênçãos arriscadas (só na Sala Carmesim: 3 cartas vermelhas)');
  fresh();
  yield 0.2;
  run.offerBlessings('common', player.position.clone(), null, undefined, player);
  yield 0.4;
  const norm = ui.choice ? ui.choice.options : [];
  out(`  escolha normal: 3 opções sem arriscada ${ok(norm.length === 3 && norm.every((b) => b.rarity !== 'risky'))}`);
  press('Digit1');
  yield 0.2;
  fresh();
  run.offerBlessings('common', player.position.clone(), null, 'Pacto Carmesim', player, false, false, undefined, true);
  yield 0.4;
  const opts = ui.choice ? ui.choice.options : [];
  const card1 = ui.$('.choice .cards').children[0];
  out(`  Sala Carmesim: 3 opções ${ok(opts.length === 3)} | todas arriscadas ${ok(opts.every((b) => b.rarity === 'risky'))} | borda vermelha ${ok(card1 && card1.classList.contains('risky'))}`);
  out('  -> cartas do pacto: CONGELADO (T continua)');
  yield 'hold';
  const pick = opts[0];
  press('Digit1');
  yield 0.2;
  out(`  escolheu a 1ª: ${pick && pick.name} ${ok(pick && player.blessings[pick.id] === 1)}`);
  fresh();
  player.addBlessing(BLESSING_BY_ID.r_pacto);
  out(`  Pacto de Sangue: vida ${player.hp}/${player.maxHp} ${ok(player.maxHp === 70 && player.hp === 70)} | dano ×${player.stats.damageMul} ${ok(player.stats.damageMul === 1.5)}`);
  player.addBlessing(BLESSING_BY_ID.r_pesada);
  out(`  Lâmina Pesada: dano ×${player.stats.damageMul} ${ok(player.stats.damageMul === 2)} | golpes ×${player.stats.attackSpeed} ${ok(player.stats.attackSpeed === 0.75)}`);
  player.addBlessing(BLESSING_BY_ID.r_vampira);
  player.hp = 20; player.potions = 1;
  press('KeyQ');
  yield () => player.state !== 'drink';
  yield 0.1;
  out(`  Alma Vampira: poção curou ${player.hp - 20} (20% de 35) ${ok(player.hp - 20 === 7)}`);
  fresh();
  for (const b of RISKY.slice(2)) player.addBlessing(b);
  run.offerBlessings('common', player.position.clone(), null, 'Pacto Carmesim', player, false, false, undefined, true);
  yield 0.4;
  out(`  faltando só 2 pactos: 2 opções ${ok(ui.choice && ui.choice.options.length === 2)}`);
  press('Digit1');
  yield 0.2;
  out(`  mercador nunca vende arriscada ${ok(rollShop({}).every((b) => b.rarity !== 'risky'))}`);

  // ---------------- 42) Mercador contratado ----------------
  out('41b) Sorte Grande');
  fresh();
  run.enter({ kind: 'combat', reward: 'gold', room: 'guarita', waves: [[['minion', 1]]], level: 1 }, true);
  waves.stop();
  yield 0.1;
  {
    const pr = combat.props, rng0 = pr.rng, coins0 = pr.onCoins;
    let coins = 0; pr.onCoins = () => { coins++; }; pr.rng = () => 0.2;
    const items = pr.list.filter((b) => !b.broken);
    if (items[0]) pr.smash(items[0], 0, 1, player);
    const without = coins;
    player.addBlessing(BLESSING_BY_ID.sorte);
    if (items[1]) pr.smash(items[1], 0, 1, player);
    pr.rng = rng0; pr.onCoins = coins0;
    out(`  sorteio 0,2: sem a bênção não solta moeda ${ok(items.length >= 2 && without === 0)} | com Sorte Grande solta ${ok(coins === 1)}`);
  }
  out('42) Mercador contratado para o chefe (250)');
  fresh();
  waves.paused = false;
  run.enter({ kind: 'merchant', reward: 'merchant', room: 'mercador', waves: [[['minion', 1]]], level: 1 }, true);
  for (let i = 0; i < 4 && waves.active; i++) yield () => { combat.enemies.forEach((e) => e.alive && killBy(e)); return !waves.active; };
  yield 1.2;
  run.pickups.filter((p) => p.kind === 'blessing').forEach((p) => { p.taken = true; run.removePickup(p); });
  const hire = run.pickups.find((p) => p.opts.item === 'hire');
  out(`  opção de contratar ${ok(!!hire)} | preço ${hire && hire.opts.price} ${ok(hire && hire.opts.price === ALLY.price)}`);
  player.gold = 100;
  run.take(hire, player);
  out(`  sem ouro: não contrata ${ok(!run.hired && player.gold === 100)}`);
  player.gold = 300;
  player.position.set(hire.pos.x, 0, hire.pos.z + 1.2);
  yield 0.2;
  press('KeyE');
  yield 0.3;
  out(`  contratou: ouro 300 -> ${player.gold} ${ok(player.gold === 50 && run.hired)} | opção sumiu ${ok(!run.pickups.includes(hire))}`);
  // Negociador: a 1ª compra da visita é grátis.
  player.addBlessing(BLESSING_BY_ID.negociador);
  run.openShop();
  const pot = run.pickups.find((p) => p.opts.item === 'potion');
  const bl = run.pickups.find((p) => p.opts.item === 'blessing');
  player.gold = 0; const pots = player.potions;
  run.take(pot, player);
  run.take(bl, player);
  out(`  Negociador: poção de graça ${ok(player.potions === pots + 1 && player.gold === 0)} | 2ª compra cobra ${ok(!bl.boughtBy.has(player))}`);
  // Negociador comprado no mercador: a próxima compra já sai de graça (07/11 noite) e ele é épico.
  run.openShop();
  const bl2 = run.pickups.find((p) => p.opts.item === 'blessing' && !p.taken), pot2 = run.pickups.find((p) => p.opts.item === 'potion' && !p.taken);
  player.freeBuyReady = false; bl2.opts.blessing = BLESSING_BY_ID.negociador; player.gold = bl2.opts.price;
  run.take(bl2, player);
  const pots2 = player.potions;
  out(`  comprou o Negociador: pagou ${ok(player.gold === 0)} | próxima grátis ${ok(player.freeBuyReady === true)}`);
  run.take(pot2, player);
  out(`  poção de graça logo depois ${ok(player.potions === pots2 + 1 && player.gold === 0)} | raridade épica ${ok(BLESSING_BY_ID.negociador.rarity === 'epic')}`);
  // Sala do chefe (Grande Salão).
  run.enter({ kind: 'elite', reward: 'elite', room: 'salao', waves: [[['minion', 3]]], level: 5 }, true);
  const ally = run.npc;
  out(`  entrou com os heróis na sala do chefe ${ok(ally && ally.ally && ally.alive)} | contrato usado ${ok(!run.hired)}`);
  yield () => combat.enemies.filter((e) => e.alive && e.targetable).length >= 3;
  waves.paused = true;
  for (const e of combat.enemies) { e.hp = e.maxHp = 9999; e.passive = true; } // aguentam a luta inteira do teste
  yield () => ally.shots >= 1;
  yield () => flags.last('merchantShot');
  out(`  atira flechas nos esqueletos ${ok(ally.shots >= 1 && !!flags.last('merchantShot'))}`);
  // Heróis não acertam nele.
  const ahp = ally.hp;
  player.position.set(ally.position.x, 0, ally.position.z - 1.4); player.facing = 0;
  combat.playerStrike(player, player.hero.combo[2]);
  out(`  golpe do herói não acerta ${ok(ally.hp === ahp)}`);
  // Esqueleto bate: perde vida.
  const sk = combat.enemies.find((e) => e.alive);
  ally.state = 'fight';
  ally.hit(20, sk);
  out(`  esqueleto acerta: vida ${ahp} -> ${ally.hp} ${ok(ally.hp === ahp - 20)}`);
  // Rola para fugir.
  ally.rollCd = 0;
  const close = dummy(ally.position.x + 1.2, ally.position.z);
  close.passive = false;
  yield () => ally.state === 'roll';
  const rollHp = ally.hp;
  ally.hit(30, close);
  out(`  inimigo colado: rolou ${ok(ally.state === 'roll')} | rolando não apanha ${ok(ally.hp === rollHp)}`);
  yield 0.2;
  out('  -> mercador rolando: CONGELADO (T continua)');
  yield 'hold';
  // Saraivada.
  ally.volleyT = 0; ally.rollCd = 9;
  yield () => flags.last('allyVolley');
  out(`  saraivada ${ok(ally.volleys === 1)} | próxima em ${Math.round(ally.volleyT)} s ${ok(ally.volleyT > 55)}`);
  yield 0.15;
  out('  -> saraivada: CONGELADO (T continua)');
  yield 'hold';
  // Pode morrer.
  ally.state = 'fight';
  ally.hit(999, sk);
  out(`  pode morrer na luta ${ok(!ally.alive && !!flags.last('allyDied'))}`);
  // Outra luta: vai embora quando a sala é limpa.
  fresh();
  run.hired = true;
  waves.paused = false;
  run.enter({ kind: 'elite', reward: 'elite', room: 'salao', waves: [[['minion', 1]]], level: 5 }, true);
  const ally2 = run.npc;
  for (let i = 0; i < 6 && waves.active; i++) yield () => { combat.enemies.forEach((e) => e.alive && killBy(e)); return !waves.active; };
  yield 0.3;
  out(`  sala limpa: comemora e vai embora ${ok(ally2.state === 'leave' || ally2.state === 'gone')}`);
  yield () => !run.npc;
  out(`  sumiu da sala ${ok(!run.npc && !combat.merchant)}`);
  // Sem contrato: não aparece.
  fresh();
  run.enter({ kind: 'elite', reward: 'elite', room: 'salao', waves: [[['minion', 1]]], level: 5 }, true);
  out(`  sem contratar: luta sozinho ${ok(!run.npc)}`);
  combat.clear();

  // ---------------- 43) Arqueiro: cambalhota até as costas do herói ----------------
  out('43) Arqueiro: 1º golpe -> cambalhota até as costas do herói, pulo para longe e atira (sem recarregar)');
  fresh();
  yield 0.2;
  const ar = combat.spawn('archer', 0, 3.2, { awake: true, facing: Math.PI }); // com habilidades (o boneco passivo não rola)
  yield () => ar.state !== 'spawn';
  combat.damageEnemy(player, ar, { damage: 5, heavy: false }, 0, 1);
  const rv = flags.last('archerRoll');
  out(`  rolou ${ok(ar.state === 'roll' && !!rv)} | destino nas costas do herói ${ok(rv && rv.to.z < -1.5, rv && `z ${rv.to.z.toFixed(1)}`)} | rolando não leva golpe ${ok(!ar.targetable)}`);
  yield 0.24;
  out(`  cambalhota de verdade (corpo girando) ${ok(Math.abs(ar.model.rotation.x) > 1, ar.model.rotation.x.toFixed(2))}`);
  out('  -> arqueiro rolando: CONGELADO (T continua)');
  yield 'hold';
  yield () => ar.state === 'hop';
  const hv = flags.last('archerHop');
  const far = hv ? Math.hypot(hv.to.x - player.position.x, hv.to.z - player.position.z) : 0;
  out(`  pulou para longe: ${far.toFixed(1)} do herói ${ok(far > 5)} | corpo desvirou ${ok(ar.model.rotation.x === 0)}`);
  yield 0.27;
  out(`  no ar ${ok(ar.group.position.y > 0.8, ar.group.position.y.toFixed(2))}`);
  out('  -> arqueiro pulando: CONGELADO (T continua)');
  yield 'hold';
  let sawRl = false;
  yield () => { if (ar.state === 'reload') sawRl = true; return ar.state === 'aim' || ar.state === 'shot'; };
  out(`  no chão sem recarregar (ainda tinha flechas) ${ok(!sawRl && ar.group.position.y === 0)}`);
  out(`  voltou a atirar ${ok(true)}`);
  combat.damageEnemy(player, ar, { damage: 1, heavy: false }, 0, 1);
  out(`  2º golpe: não rola de novo ${ok(ar.state !== 'roll')}`);
  combat.clear();

  // ---------------- 44) Sala Bênção da Ultimate ----------------
  out('44) Sala "Bênção da Ultimate"');
  let ults = 0;
  for (let i = 0; i < 30; i++) for (const n of generateFloor(1 + (i % 3)).steps.flat()) if (n.reward === 'ult') ults++;
  out(`  porta aparece às vezes: ${ults} em 30 andares ${ok(ults > 8 && ults < 45)}`);
  out(`  outras escolhas e o mercador nunca dão bênção da ultimate ${ok(rollBlessings({}, 40).every((b) => !b.ult) && rollShop({}).every((b) => !b.ult))}`);
  fresh();
  waves.paused = false;
  run.enter({ kind: 'combat', reward: 'ult', room: 'entrada', waves: [[['minion', 1]]], level: 1 }, true);
  for (let i = 0; i < 4 && waves.active; i++) yield () => { combat.enemies.forEach((e) => e.alive && killBy(e)); return !waves.active; };
  yield 0.6;
  const uo = run.pickups.find((p) => p.kind === 'blessing' && p.opts.ult);
  const no = run.pickups.filter((p) => p.kind === 'blessing' && !p.opts.ult);
  out(`  sala limpa: orbe laranja da ultimate ${ok(!!uo)} + bênção normal ${ok(no.length === combat.players.length, `${no.length}`)}`);
  if (uo) run.take(uo, player);
  yield 0.4;
  const uc = ui.choice ? ui.choice.options : [];
  out(`  3 cartas ${ok(uc.length === 3)} | todas da ultimate ${ok(uc.every((b) => b.ult))} | pelo menos 1 do Cavaleiro ${ok(uc.some((b) => b.hero === 'knight'))} | nenhuma da Maga ${ok(uc.every((b) => b.hero !== 'mage'))}`);
  out('  -> cartas da ultimate: CONGELADO (T continua)');
  yield 'hold';
  const up = uc[0];
  press('Digit1');
  yield 0.2;
  out(`  escolheu ${up && up.name} ${ok(up && player.blessings[up.id] === 1)}`);
  // Efeitos — Cavaleiro.
  fresh();
  yield 0.2;
  for (const id of ['u_medo', 'u_eterna', 'u_furia', 'u_ardente', 'u_cura', 'u_onda', 'u_poder']) player.addBlessing(BLESSING_BY_ID[id]);
  const near = dummy(2, 0.5, 'warrior'); near.hp = near.maxHp = 999;
  const nearHp = near.hp;
  player.hp = 40; player.ult = player.ultNeed;
  press('KeyR');
  yield 0.05;
  out(`  domo ${player.ultTime.toFixed(1)} s ${ok(player.ultTime > 4.3)} | cura 25 ${ok(player.hp === 65, `${player.hp}`)} | explosão: -${nearHp - near.hp} ${ok(nearHp - near.hp >= 25)} | Amedrontador: atordoado ${near.state === 'hurt' ? near.stunTime.toFixed(1) : near.state} ${ok(near.state === 'hurt' && near.stunTime >= 2)} | Poder Acumulado: ${player.powerLeft} combos ${ok(player.powerLeft === 2)}`);
  player.newCombo(); const pw1 = player.powerActive; player.newCombo(); player.newCombo(); const pw3 = player.powerActive;
  out(`  Poder Acumulado: 1º combo dobrado ${ok(pw1)} | 3º combo normal ${ok(!pw3)}`);
  const furyHp = near.hp;
  near.position.set(0, 0, 1.6); player.facing = 0;
  combat.damageEnemy(player, near, { damage: 10, heavy: false }, 0, 1);
  out(`  Fúria Dourada: golpe de 10 tirou ${furyHp - near.hp} ${ok(furyHp - near.hp >= 14)}`);
  yield () => flags.last('domeBurn');
  out(`  Domo Ardente queima quem está perto ${ok(!!flags.last('domeBurn'))}`);
  yield 0.2;
  out('  -> domo ardente: CONGELADO (T continua)');
  yield 'hold';
  combat.clear();
  // Efeitos — Maga.
  fresh();
  player.setHero('mage', WEAPONS.mage[0].id);
  yield 0.2;
  for (const id of ['u_dupla', 'u_acida', 'u_forte']) player.addBlessing(BLESSING_BY_ID[id]);
  const mf = [dummy(-7, -6, 'warrior'), dummy(7, 5, 'warrior')];
  mf.forEach((e) => { e.hp = e.maxHp = 999; });
  player.ult = player.ultNeed;
  flags.events.length = 0;
  press('KeyR');
  yield () => flags.events.filter((e) => e.type === 'ultStrike').length >= 2;
  yield 0.05;
  const lostM = 999 - mf[0].hp;
  out(`  Chuva Dupla: caiu 2 vezes ${ok(flags.events.filter((e) => e.type === 'ultStrike').length === 2)} | Tempestade + Chuva Ácida (dobro): ${lostM} de dano (27 + 54 marcado) ${ok(lostM === 81)} | marcados ${ok(mf.every((e) => e.acidT > 0 && e.acidMul === 1))}`);
  yield 0.2;
  out('  -> chuva ácida: CONGELADO (T continua)');
  yield 'hold';
  // Ladino: Mira Demorada dobra a Precisão Invejável (11/11).
  combat.clear(); fresh();
  player.setHero('rogue', WEAPONS.rogue[0].id);
  yield 0.2;
  player.addBlessing(BLESSING_BY_ID.u_mira);
  player.ult = player.ultNeed;
  press('KeyR');
  yield 0.1;
  out(`  Mira Demorada: Precisão Invejável ${player.ultTime.toFixed(1)} s ${ok(player.ultTime > 9.5)}`);
  player.setHero('knight', WEAPONS.knight[0].id);
  combat.clear();
}
