// Inicialização e loop do jogo. Modos: menu, sozinho, anfitrião do co-op (roda o jogo) e Jogador 2 (só desenha).
import { installMirrorTags } from './netmirror.js';
import { statGold, resetStats, setStatsFallback, statsPanel } from './runstats.js';
import * as THREE from 'three';
import { createLoadingScreen, loadAll } from './assets.js';
import { createCamera } from './camera.js';
import { ROOMS } from './dungeon/rooms.js';
import { piecesForRoom } from './dungeon/builder.js';
import { themedRoom } from './dungeon/necrotheme.js';
import { NECRO_MODELS } from './necrorooms.js';
import { initInput, input, input2 } from './input.js';
import { ANIM_FILES, buildClipLibrary } from './animation.js';
import { HEROES, allHeroModels } from './heroes.js';
import { makeBotInput, botThink, botAfter, crimsonHero, BOT_UX } from './duelbot.js';
import { pvpOpponent } from './pvp.js';
import { ENEMIES, modelsForEnemy } from './enemies.js';
import { Player } from './player.js';
import { CollisionWorld } from './collision.js';
import { Vfx } from './vfx.js';
import { Debris, DEBRIS_MODELS } from './debris.js';
import { Combat } from './combat.js';
import { WaveManager } from './waves.js';
import { Hud } from './hud.js';
import { BLESSINGS, RARITY, setCoopBlessings } from './blessings.js';
import { mechZoom } from './mechkit.js';
import { rexZoom } from './rexkit.js'; // Velocidade Rasga-Tempo: câmera mais longe para o T-Rex caber
import { giantZoom } from './giantkit.js'; // Gigante de Aço: câmera um pouco mais longe para o robô caber
import { createSelfTest } from './selftest.js';
import { Ui } from './ui.js';
import { Run, PLAYER_COLORS } from './run.js';
import { REWARD_MODELS, ownerRing } from './rewards.js';
import { SMUGGLER_MODELS } from './smuggler.js';
import { smugglerNode, duelNode, betNode } from './dungeon/generator.js';
import { BET_MODELS } from './betarena.js';
import { BetGame } from './bet.js';
import { SWORD_MODELS } from './swordskins.js';
import { MERCHANT_MODELS } from './merchant.js';
import { PROJECTILE_MODELS } from './projectiles.js';
import { Menu } from './menu.js';
import { Title } from './title.js';
import { PauseMenu } from './pause.js';
import { settings } from './settings.js';
import { Net, makeCode, PUBLIC_URL } from './net.js';
import { CoopHost, RemoteInput } from './coop.js';
import { ArenaMatch, ARENA } from './arena.js';
import { ArenaHost } from './arenanet.js';
import { ArenaLobby } from './arenalobby.js';
import { ArenaHud } from './arenaui.js';
import { Replica } from './replica.js';
import { initStatusFx, updateStatusFx } from './statusfx.js'; // efeitos visuais das condições
import { CoopClient } from './client.js';
import { Teamwork } from './teamwork.js';
import { coopUpdate } from './coopbless.js';
import { Ultimates } from './ultimate.js';
import { phoenixScene } from './phoenix.js';
import { audio } from './audio.js';
import { Music, bossTrack } from './music.js';
import './voice.js';
import { shieldMax } from './shield.js';
import { save } from './save.js';
import { TAVERN_MODELS } from './tavern.js';
import { RogueKit, ROGUE_MODELS, ammoInfo } from './rogue.js';
import { gfxAtStart, bindRenderer, dynRes } from './graphics.js';
import { createUltra } from './ultra.js';
import { createAtmosphere } from './atmos.js';
import { createWarmup } from './warmup.js';
import { preloadHorse } from './horse.js';

// Modo de teste: tecla I dentro do jogo (ou ?debug=1 local).
let DEBUG = new URLSearchParams(location.search).has('debug') || location.hash.startsWith('#debug');
// Estado exposto para os testes automáticos.
const state = (window.__game = { ready: false, errors: [], frames: 0, timeScale: 1, mode: 'menu' });

const loading = createLoadingScreen();
addEventListener('unhandledrejection', (e) => { state.errors.push(String(e.reason?.message || e.reason)); });

export const CAPE_P2 = 0x2f6fe0; // capa azul do Jogador 2

async function start() {
  // Renderizador
  const renderer = new THREE.WebGLRenderer({ antialias: gfxAtStart.aa, powerPreference: 'high-performance' }); // placa de vídeo dedicada, se houver
  renderer.localClippingEnabled = true; // Corte ao Meio (machado): metades do esqueleto
  bindRenderer(renderer); // resolução conforme Configurações → Gráficos
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  document.getElementById('game').appendChild(renderer.domElement);
  initInput(renderer.domElement);

  // Cena
  const scene = new THREE.Scene();
  installMirrorTags(scene); // co-op: marca quem colocou cada objeto (netmirror.js)
  scene.background = new THREE.Color(0x07060a);
  scene.fog = new THREE.Fog(0x07060a, 45, 90);
  const hemi = new THREE.HemisphereLight(0x6f78a8, 0x1a1210, 0.3);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9aa8ff, 0.25);
  moon.position.set(-8, 20, 6);
  scene.add(moon);

  const cam = createCamera();
  const ultra = gfxAtStart.post ? createUltra(renderer, scene, cam.camera, { hemi, moon }) : null; // Gráficos Ultra
  state.ultra = ultra; // testes
  if (ultra) ultra.target = cam.target; // Luz viva: brilhos perto do herói primeiro
  const atmos = createAtmosphere(scene, { hemi, moon, camera: cam.camera, renderer }); // neblina e cor de cada andar, poeira, faíscas
  atmos.target = cam.target;
  state.atmos = atmos; // testes
  const warm = createWarmup(renderer); // coisas novas aparecem sem travar (montagem do desenho em segundo plano)
  state.warm = warm; // testes
  // Som: liga no primeiro clique/tecla (regra do navegador). Botão ♫ no canto troca: tudo / sem música / mudo.
  audio.boot();
  const music = new Music();
  state.music = music; // testes
  // Música: exploração; chefe vivo (ou na cena de morte) = música tensa; mais intensa quando ele se enfurece.
  // Inimigos vivos (sem chefe): a música normal some aos poucos e entra a de tensão (volta 4 s depois do último cair).
  let calmAt = 0;
  let title = null;
  // place: 'menu' | 'tavern' | 'dungeon'. Morte = música de derrota.
  const pickMusic = (bosses, dead, fighting, now, place = 'dungeon') => {
    if (place === 'menu') { music.set(title && title.visible ? 'menu' : 'crypt'); return; } // capa: música da capa; menu da cripta: música da cripta
    if (dead) { music.set('defeat'); return; }
    if (place === 'tavern') { calmAt = 0; music.set('tavern'); return; }
    const b = bosses[0];
    if (fighting) calmAt = now + 4;
    music.set(b ? bossTrack(b.type) : now < calmAt ? 'tension' : 'explore');
  };
  const dbg = document.getElementById('debug');
  const showDebug = () => { dbg.style.display = DEBUG ? 'block' : 'none'; };

  // Assets
  const hero = HEROES.knight;
  loading.message('Carregando a masmorra…');
  const models = [
    ...Object.values(ROOMS).flatMap(piecesForRoom),
    ...Object.entries(ROOMS).flatMap(([id, r]) => piecesForRoom(themedRoom(r, id, 2))), ...NECRO_MODELS, // andar 2 (necrotheme.js / necrorooms.js)
    ...REWARD_MODELS, ...MERCHANT_MODELS, ...SWORD_MODELS, ...SMUGGLER_MODELS,
    ...allHeroModels(),
    ...Object.values(ENEMIES).flatMap(modelsForEnemy),
    ...DEBRIS_MODELS, ...PROJECTILE_MODELS, ...TAVERN_MODELS, ...ROGUE_MODELS, ...BET_MODELS,
    ...ANIM_FILES,
  ];
  await loadAll([...new Set(models)], (p) => loading.progress(p));
  buildClipLibrary();

  const world = new CollisionWorld();

  // Herói (luz quente própria para destacar do cenário)
  const heroLight = (p) => {
    const l = new THREE.PointLight(0xffd2a0, 6, 7, 1.5);
    l.position.set(0, 3.2, 0.5);
    p.group.add(l);
  };
  const player = new Player(hero, { id: 1 });
  player.reset(0, 0);
  scene.add(player.group);
  heroLight(player);

  const hud = new Hud();
  const vfx = new Vfx(scene);
  initStatusFx(scene);
  const debris = new Debris(scene);
  const combat = new Combat({ scene, player, world, vfx, debris, cam, hud });
  const waves = new WaveManager({ combat, vfx, hud, player, world });
  const ui = new Ui();
  const run = new Run({ scene, player, combat, waves, world, vfx, debris, hud, ui, cam });
  run.renderer = renderer; // Sala de Apostas: retratos das peças
  run.warm = warm; // transição: espera o desenho das coisas novas ficar pronto
  const team = new Teamwork({ scene, combat, run, hud, vfx, cam, world }); // jogadas em dupla (co-op)
  const ult = new Ultimates({ combat, vfx, hud, run, cam, flash: (c, t) => team.flash(c, t) }); // ultimate (R / RT)
  combat.ult = ult; // cenas que congelam o jogo (Vassalo)
  const rogue = new RogueKit({ scene, combat, vfx, run }); // Ladino: kunais, virotes, fumaça, aparar
  combat.rogue = rogue;
  let mode = 'menu';           // menu | solo | host | client
  let coop = null;             // CoopHost (anfitrião)
  let client = null;           // CoopClient (Jogador 2)
  let guestMissing = 0;
  const setMode = (m) => { mode = m; state.mode = m; run.betMode = m === 'local' ? 'local' : 'host'; };

  // Avisos que só aparecem na tela deste computador (no co-op, o Jogador 2 recebe os dele pela rede).
  player.ux = {
    hurt: (a) => hud.hurt(a),
    shake: (a) => (cam.shakeLocal || cam.shake)(a),
    potionWarn: () => hud.potionWarn(),
    goldWarn: () => hud.goldWarn(),
    banner: (t, size) => (hud.bannerLocal || hud.banner).call(hud, t, size),
    shieldWarn: () => hud.shieldWarn(),
    ammoWarn: () => hud.ammoWarn(),
  };

  // Rastro de Gelo: poças de gelo ao longo do rolamento (cada herói).
  const iceTrail = (p, dt) => {
    if (!(p.iceTimer > 0)) return;
    p.iceTimer -= dt; p.iceGap = (p.iceGap || 0) - dt;
    if (p.iceGap <= 0) {
      p.iceGap = 0.06;
      const z = { x: p.position.x, z: p.position.z, r: 1.3, age: 0, life: 3 };
      combat.ice.push(z);
      vfx.ice(p.position, z.r, z.life);
    }
  };
  let deathTimer = -1;
  // Ligações de um herói com o resto do jogo (o Jogador 2 do co-op usa as mesmas).
  const setupHero = (p) => {
    p.onDodge = (h, phase) => {
      vfx.dust(h.position, h.dodgeDir, phase === 'start' ? 7 : 4);
      if (phase === 'start' && h.stats.iceTrail) h.iceTimer = 0.3;
    };
    p.onScene = (o) => ult.scene(o); // Levante (Manopla, épica): a tela preta do desafio congela o jogo igual à ultimate
    p.onRevive = (h) => { // Coração de Fênix: cena com a fênix (phoenix.js)
      if (h === player) hud.setBlessings(h.blessings, BLESSINGS, RARITY);
      h.ux.shake(0.4);
      ult.scene(phoenixScene(h, { vfx, hud: h.ux, combat, flash: (c, t) => team.flash(c, t) }));
    };
    p.onHit = (h, step) => { combat.playerStrike(h, step); if (step.heavy) team.heavy(h); };
    p.canShareHeal = (h) => team.partnerNeedsHeal(h);
    p.onHealOverflow = (h, extra) => team.shareHeal(h, extra);
    p.onHeal = (h, amount) => {
      combat.text.add(`+${amount}`, h.position, 'heal');
      vfx.sparks(new THREE.Vector3(h.position.x, 1.4, h.position.z), 0x7dff8a, 10);
    };
    p.onText = (h, t, cls) => combat.text.add(t, h.position, cls, 3.2);
    p.onPotionFail = (h) => h.ux.potionWarn();
    p.onRestPotion = (h) => {
      if (h.restPotCd > performance.now()) return;
      h.restPotCd = performance.now() + 900;
      combat.text.add('Não dá para beber poção no descanso', h.position, 'miss', 3.2);
    };
    p.onRefill = (h) => rogue.refill(h);
    p.onSmoke = (h) => rogue.smoke(h);
    p.onNoAmmo = (h) => {
      if (h.noAmmoCd > performance.now()) return;
      h.noAmmoCd = performance.now() + 700;
      combat.text.add(h.hero.ammo.kind === 'kunai' ? 'Sem kunais! Pegue do chão' : 'Sem virotes! Pegue do chão', h.position, 'miss', 3.2);
      if (h.ux.ammoWarn) h.ux.ammoWarn();
    };
    p.onNoShield = (h) => { combat.text.add(h.hero.block.wall ? 'Sem barreira!' : 'Sem escudo!', h.position, 'miss', 3.2); if (h.ux.shieldWarn) h.ux.shieldWarn(); };
    p.onDeath = (h) => {
      h.ux.shake(0.4);
      if (combat.alivePlayers.length === 0) deathTimer = 1.6;
      else hud.banner(`Jogador ${h.id} caiu!`, 'small keep');
    };
  };
  setupHero(player);
  setStatsFallback(player); resetStats(player);
  // Sala do Duelo v2: o rival é um herói de verdade controlado pelo computador (duelbot.js).
  run.makeRival = (heroId, weaponId) => {
    const b = new Player({ ...HEROES[heroId], id: heroId }, { id: 3, input: makeBotInput(), weapon: weaponId });
    b.bot = true;
    b.ux = BOT_UX;
    setupHero(b);
    b.onDeath = () => {};
    resetStats(b);
    crimsonHero(b);
    heroLight(b);
    scene.add(b.group);
    return b;
  };
  run.removeRival = (b) => {
    const i = combat.bots.indexOf(b);
    if (i >= 0) combat.bots.splice(i, 1);
    scene.remove(b.group);
  };
  combat.onKill = (e, by) => {
    by = by || player;
    by.gold += Math.round(2 * by.stats.goldMul);
    statGold(by, Math.round(2 * by.stats.goldMul));
    if (by === player) hud.setGold(by.gold);
    if (e.data.final || e.data.finale) waves.queue.length = 0; // chefe morreu: ninguém mais nasce
  };
  combat.onSummon = (boss, list) => { if (waves.summon(list)) hud.banner(`${boss.data.short || 'O chefe'} invoca esqueletos!`, 'small'); };
  combat.summonRoom = (list) => waves.summonRoom(list); // limite de inimigos por sala (difficulty.js maxOnField)

  // Recomeçar depois de morrer (ou ganhar).
  const restart = () => {
    hud.hideDeath();
    ui.hideWin();
    if (ui.modal) ui.closeChoice();
    deathTimer = -1;
    combat.kills = 0;
    waves.cleared = 0;
    run.won = false;
    if (coop) { coop.gameOver = 0; coop.input.retries = 0; }
    run.start();
    team.reset();
    hud.setWave('');
    hud.setGold(0);
    hud.setBlessings({}, BLESSINGS, RARITY);
  };
  hud.onRetry = () => { if (mode !== 'client') restart(); };
  ui.onRetry = () => { if (mode !== 'client') restart(); };
  restart();

  cam.target.copy(player.position);
  cam.follow(player.position, 1);

  addEventListener('resize', () => {
    cam.resize();
    if (dynRes.apply) dynRes.apply(); else renderer.setSize(innerWidth, innerHeight); // o teto de pixels depende do tamanho da janela
  });

  // ---------- Menu e co-op ----------
  const menu = new Menu();
  // Capa: cavaleiro no campo; clicar na cripta abre o menu da cripta.
  title = new Title();
  state.title = title; // testes
  title.on.enter = () => menu.show('main');
  menu.on.field = () => { leaveNet(); menu.hide(); title.show(); };

  // Pausa (Esc / Start / botão ⚙). Sozinho congela o jogo; no co-op só abre o menu.
  const pause = new PauseMenu();
  state.pause = pause; // testes
  const pauseOpts = () => ({
    coop: mode === 'host' || mode === 'client',
    canQuit: (mode === 'solo' || mode === 'local') && !run.inTavern && !run.won,
    canMenu: mode === 'solo' || mode === 'local',
    player: mode === 'client' || !run.player || !run.player.model ? null : run.player, // herói 3D + bênçãos na pausa
  });
  const setPaused = (on) => {
    document.body.classList.toggle('paused', on);
    audio.setHold(on && (mode === 'solo' || mode === 'local'));
    input.clear();
  };
  const openPause = () => { if (pause.visible) return; pause.open('pause', pauseOpts()); setPaused(true); };
  pause.on.closed = () => setPaused(false);
  const togglePause = () => { if (pause.visible) pause.back(); else if (mode !== 'menu') openPause(); };
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !e.repeat && !selfTest.running && !(ui.choice && ui.choice.confirm)) { e.preventDefault(); togglePause(); } });
  pause.on.button = () => {
    if (pause.visible) { pause.back(); return; }
    if (mode === 'menu') pause.open('config', {}); else openPause();
  };
  // Desistir: o ouro vira Ouro de Alma (como se tivesse caído) e volta para a Taverna.
  const giveUp = () => {
    if (!run.inTavern && !run.won) run.bankSoul(false);
    restart();
  };
  pause.on.quit = () => { setPaused(false); giveUp(); hud.banner('Você voltou para a Taverna', 'small'); };
  pause.on.mainmenu = () => { setPaused(false); giveUp(); if (mode === 'local') endLocal(); setMode('menu'); title.show(); };
  menu.on.config = () => pause.open('config', {});
  menu.on.controls = () => pause.open('controls', {});
  // Dicas de controle na tela (Configurações).
  settings.onChange((st) => document.getElementById('controls').classList.toggle('off', !st.hints));
  const net = new Net();
  menu.setCoop(false, 'Procurando a conexão para 2 jogadores…');
  net.init().then((ok) => menu.setCoop(ok, ok ? '' : (PUBLIC_URL
    ? `Para jogar com amigos, abra o jogo por este link: ${PUBLIC_URL}`
    : 'O modo 2 jogadores não está disponível neste navegador.')));
  let unLobby = null;
  const leaveNet = () => { net.leave(); if (unLobby) { unLobby(); unLobby = null; } };

  menu.on.solo = () => menu.enter(() => setMode('solo')); // espiral "Rumo à Taverna…" e entra
  menu.on.local = () => menu.enter(() => startLocal()); // co-op local: 2 heróis no mesmo PC
  menu.on.back = () => { leaveNet(); menu.show('main'); };
  menu.on.msgok = () => menu.show('main');
  menu.on.host = async () => {
    const code = makeCode();
    menu.setCode(code);
    menu.setWait('Abrindo a sala…');
    menu.show('host');
    try {
      await net.host(code);
      menu.setWait('Esperando o Jogador 2 entrar…');
    } catch (e) { menu.message(`Não deu para criar a sala (${e.code || e.message || e}).`); }
  };
  // Assistir: entra na sala só para ver os dois jogando (sem herói, sem mexer em nada).
  menu.on.watch = async (code) => {
    if (!/^[A-Z0-9]{3,8}$/.test(code || '')) { menu.message('Digite o código da sala para assistir.'); return; }
    try {
      await net.spectate(code);
      startClient(true);
    } catch (e) { menu.message(`Não deu para assistir a sala ${code} (${e.code || e.message || e}).`); }
  };
  const watchLobby = () => { if (!unLobby) unLobby = net.onLobby(() => { const l = net.openRooms(); menu.setRooms(l); menu.setArenaRooms(l); }); };
  menu.on.join = async (code) => {
    if (code === undefined) {
      menu.show('join');
      menu.setRooms(net.openRooms());
      watchLobby();
      return;
    }
    if (!/^[A-Z0-9]{3,8}$/.test(code)) { menu.message('Código inválido.'); return; }
    try {
      await net.join(code);
      startClient();
    } catch (e) { menu.message(`Não deu para entrar na sala ${code} (${e.code || e.message || e}).`); }
  };

  // ---------- Arena 2x2 (4 jogadores, 13/12) ----------
  // Saguão (arenalobby.js) -> anfitrião roda a partida (arena.js + arenanet.js); os outros só desenham (replica.js).
  let arena = null, arenaHost = null, arenaLobby = null, arenaHud = null;
  const arenaAid = Math.random().toString(36).slice(2, 10);
  const leaveArena = () => { try { net.leave(); } catch (e) { /* tanto faz */ } setTimeout(() => location.reload(), 150); };
  menu.on.arena = () => { menu.show('arena'); menu.setArenaRooms(net.openRooms()); watchLobby(); };
  const openArenaLobby = (host) => {
    if (unLobby) { unLobby(); unLobby = null; }
    arenaLobby = new ArenaLobby({ net, host, aid: host ? 'H' : arenaAid, onStart: (defs) => startArenaHost(defs),
      onMatch: (idx, st) => startArenaClient(idx, st), onLeave: leaveArena });
    menu.hide();
  };
  menu.on.arenaHost = async () => {
    try { await net.hostArena(makeCode()); openArenaLobby(true); } catch (e) { menu.message(`Não deu para criar a arena (${e.code || e.message || e}).`); }
  };
  menu.on.arenaJoin = async (code) => {
    if (!/^[A-Z0-9]{3,8}$/.test(code || '')) { menu.message('Código inválido.'); return; }
    try { await net.join(code); openArenaLobby(false); } catch (e) { menu.message(`Não deu para entrar na arena ${code} (${e.code || e.message || e}).`); }
  };
  // Anfitrião: cria os 3 heróis de fora (cada um com o próprio controle pela rede) e começa a rodada 1.
  const startArenaHost = (defs, size = 2) => {
    if (arenaLobby) { arenaLobby.dispose(); arenaLobby = null; }
    net.arenaCount(defs.length, false, size * 2);
    const slots = defs.map((d, i) => {
      let p = player, input = null;
      if (d.bot) { // vaga sem gente: herói do computador (duelbot.js)
        p = new Player(hero, { id: i + 1, input: makeBotInput(), cape: ARENA.capes[d.team] });
        p.saveData = null; p.bot = true;
        setupHero(p);
        p.ux = BOT_UX;
        heroLight(p);
        scene.add(p.group);
        combat.players.push(p);
      } else if (i > 0) {
        input = new RemoteInput();
        p = new Player(hero, { id: i + 1, input, cape: ARENA.capes[d.team] });
        p.saveData = null;
        setupHero(p);
        heroLight(p);
        scene.add(p.group);
        combat.players.push(p);
      } else player.cape = ARENA.capes[d.team];
      p.group.add(ownerRing(ARENA.teamColors[d.team], 0.95));
      return { p, aid: d.aid, input, name: d.name, team: d.team, hero: d.hero, weapon: d.weapon, local: i === 0, bot: !!d.bot };
    });
    arenaHost = new ArenaHost({ net, scene, combat, run, hud, ui, cam, vfx, waves, team, slots, match: null });
    coop = arenaHost;
    team.emit = (e) => arenaHost.event(e);
    slots.forEach((sl, i) => { if (sl.input) sl.p.ux = arenaHost.remoteUx(i); });
    arena = new ArenaMatch({ run, combat, hud, ui, vfx, cam, slots });
    arenaHost.match = arena;
    arenaHud = new ArenaHud({ ui, myIdx: 0, host: true, onAgain: () => { if (arena.phase === 'end') arena.start(); }, onLeave: leaveArena });
    menu.hide(); title.hide();
    setMode('host');
    hud.setWave('');
    arena.start();
  };
  // Os outros 3: só desenham o que o anfitrião manda (4 heróis; este computador é o idx).
  const startArenaClient = (idx, st) => {
    if (arenaLobby) { arenaLobby.dispose(); arenaLobby = null; }
    run.clearRoom();
    scene.remove(player.group);
    const teams = st.ar.tm;
    const hs = teams.map((t, i) => {
      const h = new Player(hero, { id: i + 1, cape: ARENA.capes[t] });
      scene.add(h.group); heroLight(h); h.group.add(ownerRing(ARENA.teamColors[t], 0.95));
      return h;
    });
    const replica = new Replica({ scene, world, vfx, debris, hud, ui, cam, text: combat.text, heroes: hs, myIdx: idx });
    client = new CoopClient({
      net, replica, ui, hud, cam, text: combat.text, spectator: false, renderer, scene, vfx, makeBet: (ctx) => new BetGame(ctx), arena: true, aid: arenaAid,
      onLost: () => { menu.message('A conexão com o anfitrião da arena caiu. Recarregue a página para jogar de novo.'); },
    });
    client.arenaHud = new ArenaHud({ ui, myIdx: idx, host: false, onLeave: leaveArena });
    hud.setWave('');
    menu.hide(); title.hide();
    setMode('client');
  };

  // Anfitrião: o Jogador 2 chegou -> cria o segundo cavaleiro (capa azul) e começa a partida.
  let p2 = null;
  const addGuest = () => {
    coop = new CoopHost({ net, scene, combat, run, hud, ui, cam, vfx, waves, team });
    team.emit = (e) => coop.event(e);
    p2 = new Player(hero, { id: 2, input: coop.input, cape: CAPE_P2 });
    p2.ux = coop.remoteUx();
    p2.saveData = net.a ? null : { soul: 0, ups: {}, runs: 0, best: 0, rev: 0 }; // robô de teste: progresso zerado
    setupHero(p2);
    heroLight(p2);
    scene.add(p2.group);
    p2.group.add(ownerRing(PLAYER_COLORS[2], 0.95));
    player.group.add(ownerRing(PLAYER_COLORS[1], 0.95));
    combat.players.push(p2);
    if (net.a) net.markLive(); else net.closeLobby(); // a sala continua na lista para quem quiser assistir
    menu.hide();
    setMode('host');
    restart();
    hud.banner('Jogador 2 entrou!', 'big');
  };
  const removeGuest = () => {
    if (!p2) return;
    run.resolveRemoteChoice(run.pendingChoice?.id, -1);
    team.breakPair();
    combat.players.splice(combat.players.indexOf(p2), 1);
    scene.remove(p2.group);
    p2 = null;
    hud.setAlly(null);
    hud.banner('O Jogador 2 saiu', 'small keep');
  };

  // Co-op local (05/11): o Jogador 2 joga neste mesmo computador (controle dele ou setas + J K L U O P).
  // Tudo igual ao co-op pela rede, só que sem rede: os menus dele abrem nesta tela, com a cor azul.
  const startLocal = () => {
    input.setLocal(true);
    coop = { local: true, input: input2, gameOver: 0, update() {}, event() {} };
    team.emit = () => {};
    p2 = new Player(hero, { id: 2, input: input2, cape: CAPE_P2 });
    p2.localGuest = true;
    // Mesmos heróis e armas do Jogador 1; o ouro dele no fim também vira Ouro de Alma da conta.
    p2.saveData = { soul: 0, ups: { ...(save.data.ups || {}) }, runs: 0, best: 0, rev: 0 };
    p2.ux = {
      hurt: () => {}, shake: (a) => cam.shake(a * 0.7), potionWarn: () => {}, shieldWarn: () => {},
      goldWarn: () => hud.banner('Jogador 2: ouro insuficiente', 'small'),
      banner: (t, size = 'big') => hud.banner(size === 'small' ? `Jogador 2: ${t}` : t, size),
    };
    setupHero(p2);
    heroLight(p2);
    scene.add(p2.group);
    p2.group.add(ownerRing(PLAYER_COLORS[2], 0.95));
    localRing = ownerRing(PLAYER_COLORS[1], 0.95);
    player.group.add(localRing);
    combat.players.push(p2);
    localShown = 0;
    setMode('local');
    restart();
    hud.banner('2 jogadores!', 'big');
    hud.banner(input.pads ? 'Jogador 2: controle' : 'Jogador 2: setas · J ataca · K rola · L bloqueia · U poção · O usar · P ultimate', 'small');
  };
  const endLocal = () => {
    if (!p2) { input.setLocal(false); return; }
    run.resolveRemoteChoice(run.pendingChoice?.id, -1);
    team.breakPair();
    combat.players.splice(combat.players.indexOf(p2), 1);
    scene.remove(p2.group);
    if (localRing) { player.group.remove(localRing); localRing = null; }
    p2 = null; coop = null;
    hud.setAlly(null);
    ui.setPrompt2(null);
    cam.setSpread(1);
    input.setLocal(false);
    restart();
  };
  let localShown = 0, localRing = null;
  // Menus do Jogador 2 (bênção / pergunta da porta) abrem nesta tela, um de cada vez.
  const localChoices = () => {
    const c = run.pendingChoice;
    if (!c || c.id === localShown) return;
    localShown = c.id;
    const id = c.id;
    if (c.door) ui.openConfirm(`Jogador 2: ${c.title}`, c.sub, (o, k) => run.resolveRemoteChoice(id, k === 0 ? 0 : 1), 2);
    else ui.openChoice(c.options, c.pl.blessings, (b, i) => run.resolveRemoteChoice(id, i), `Jogador 2: ${c.title}`, '', 2);
  };

  // Jogador 2: o jogo deste computador para de simular e só desenha o que o anfitrião manda.
  const startClient = (spectator = false) => {
    run.clearRoom();
    scene.remove(player.group);
    const h1 = new Player(hero, { id: 1 });
    const h2 = new Player(hero, { id: 2, cape: CAPE_P2 });
    for (const h of [h1, h2]) { scene.add(h.group); heroLight(h); h.group.add(ownerRing(PLAYER_COLORS[h.id], 0.95)); }
    const replica = new Replica({ scene, world, vfx, debris, hud, ui, cam, text: combat.text, heroes: [h1, h2] });
    client = new CoopClient({
      net, replica, ui, hud, cam, text: combat.text, spectator, renderer, scene, vfx, makeBet: (ctx) => new BetGame(ctx),
      onLost: () => { menu.message(spectator ? 'A partida terminou ou a conexão caiu. Recarregue a página para assistir de novo.'
        : 'A conexão com o anfitrião caiu. Recarregue a página para jogar de novo.'); },
    });
    if (spectator) { if (unLobby) { unLobby(); unLobby = null; } }
    hud.setWave('');
    menu.hide();
    hud.banner(spectator ? 'Entrando para assistir…' : 'Conectando…', 'small keep');
    setMode('client');
  };

  // Teclas de teste: I = liga o modo de teste (FPS/estado); com ele ligado:
  // O = câmera lenta, T = teste automático, N = pula para a próxima onda, H = herói invencível.
  let god = false;
  // Teste do co-op (tecla Z com o modo de teste ligado): o Jogador 2 vira um robô que caça esqueletos.
  let bot = null;
  const makeBot = () => {
    let t = 0, n = 0;
    return (dt) => {
      if (!p2 || !coop) return;
      t += dt;
      const ri = coop.input;
      const foe = combat.enemies.filter((e) => e.alive && e.targetable)
        .sort((a, b) => a.position.distanceTo(p2.position) - b.position.distanceTo(p2.position))[0];
      let mx = 0, mz = 0, atk = false;
      if (foe) {
        const dx = foe.position.x - p2.position.x, dz = foe.position.z - p2.position.z, d = Math.hypot(dx, dz);
        if (d > 2.2) { mx = dx / d; mz = dz / d; } else atk = true;
        ri.aim = Math.atan2(dx, dz);
      } else {
        const orb = run.pickups.find((pk) => !pk.taken && (!pk.opts.owner || pk.opts.owner === p2));
        const door = run.doorsOpen && run.built && run.built.doors.find((d) => d.node);
        const goal = orb ? orb.pos : door ? { x: door.x, z: door.z } : null;
        if (goal) { const dx = goal.x - p2.position.x, dz = goal.z - p2.position.z, d = Math.hypot(dx, dz) || 1; if (d > 0.3) { mx = dx / d; mz = dz / d; } }
      }
      ri.mx = mx; ri.mz = mz;
      if (atk && t > 0.25) { t = 0; ri.pend.atk = Math.min(ri.pend.atk + 1, 2); }
      if (++n % 400 === 0) ri.pend.dge++;
      if (run.pendingChoice) run.resolveRemoteChoice(run.pendingChoice.id, 0);
      // O Jogador 1 também pega o que é dele e escolhe a 1ª bênção (para o teste andar sozinho).
      if (!foe && !run.transition) {
        const mine = run.pickups.find((pk) => !pk.taken && pk.auto && pk.opts.owner === player);
        if (mine && player.state !== 'dead') player.position.set(mine.pos.x, 0, mine.pos.z);
        if (!mine && run.doorsOpen && player.state !== 'dead') {
          const shop = run.pickups.find((pk) => !pk.taken && pk.kind === 'chest' && pk.opts.owner === player);
          if (shop) player.position.set(shop.pos.x + 1.5, 0, shop.pos.z);
        }
      }
      if (ui.modal) ui.pick(0);
    };
  };
  // Sala do Duelo (teste): Alt + F1, ou window.__duel('knight' | 'mage' | 'rogue') no console com o modo debug.
  const goDuel = (cls, wid) => { const st = run.floor.steps[run.step] || [], base = st.find((n) => n.waves) || run.floor.first; const n = duelNode(base.level ?? 2, run.floorNum, cls); if (wid) n.rivalWeapon = wid; run.go(n); };
  window.__duel = (cls = null, wid = null) => { if (DEBUG && run.built && !run.inTavern && !run.transition) goDuel(cls, wid); };
  // Sala de Apostas (teste): window.__bet() no console com o modo debug, ou o botão "Sala de Apostas" que aparece com o modo de teste (I) ligado.
  const goBet = () => { const st = run.floor.steps[run.step] || [], base = st.find((n) => n.waves) || run.floor.first; run.go(betNode(base.level ?? 2, run.floorNum)); };
  window.__bet = () => { if (DEBUG && run.built && !run.inTavern && !run.transition) goBet(); };
  // Botão (tecla não serve: no teclado brasileiro todas as teclas livres já abrem algum teste automático).
  const betBtn = document.createElement('button');
  betBtn.textContent = 'Sala de Apostas';
  betBtn.style.cssText = 'position:fixed;left:14px;bottom:60px;z-index:21;font:14px Georgia,serif;padding:6px 12px;border-radius:8px;border:1px solid #8a6a3a;background:#21170d;color:#ffe6b0;cursor:pointer;display:none';
  betBtn.addEventListener('click', (e) => { e.stopPropagation(); betBtn.blur(); if (run.built && !run.inTavern && !run.transition && !run.bet && mode !== 'client' && mode !== 'menu') goBet(); });
  document.body.appendChild(betBtn);
  setInterval(() => { betBtn.style.display = DEBUG && mode !== 'client' && mode !== 'menu' && !run.bet ? 'block' : 'none'; }, 300);
  // Botão "Cena final do Necromante" (pedido do dono, 17/12): vai para o Salão com ele na última forma, parado e com 1 de vida.
  // Um golpe derruba; depois o cajado vale normalmente (6 s, 3 golpes). Se ele voltar, volta parado com 1 de vida.
  const necBtn = betBtn.cloneNode();
  necBtn.textContent = 'Cena final do Necromante';
  necBtn.style.bottom = '96px';
  document.body.appendChild(necBtn);
  let necDemo = null;
  necBtn.addEventListener('click', (e) => {
    e.stopPropagation(); necBtn.blur();
    if (!run.built || run.transition || run.bet || ui.modal || mode === 'client' || mode === 'menu') return;
    game.gotoBoss(2);
    for (const q of run.pickups) { scene.remove(q.group); if (q.label) q.label.el.remove(); }
    run.pickups.length = 0;
    waves.timer = 0.6;
    necDemo = { room: run.built, e: null };
  });
  setInterval(() => {
    necBtn.style.display = betBtn.style.display;
    const D = necDemo;
    if (!D) return;
    if (run.built !== D.room) { necDemo = null; return; }
    if (!D.e) {
      const n = combat.enemies.find((o) => o.type === 'necromancer' && o.state === 'chase');
      if (!n) { for (const o of combat.enemies) if (o.type === 'necromancer') o.passive = true; return; }
      D.e = n;
      n.passive = true; n.abilities = false; n.kingDone = true;
      for (const ph of n.basePhases) n.data = { ...n.data, ...ph.stats };
      n.phaseIdx = n.basePhases.length;
      n.group.scale.setScalar(n.data.scale);
      n.position.set(0, 0, -2);
      players.forEach((p, i) => { if (p.state !== 'dead') { p.position.set(i * 2, 0, 3.2); p.facing = Math.PI; p.hp = p.maxHp; } });
      hud.banner('Dê um golpe nele e depois destrua o cajado', 'small');
    }
    if (D.e.alive && D.e.hp > 1) D.e.hp = 1;
  }, 100);
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyI') { DEBUG = !DEBUG; showDebug(); e.preventDefault(); return; }
    if (!DEBUG || mode === 'client') return;
    if (e.code === 'KeyO') state.timeScale = state.timeScale === 1 ? 0.25 : state.timeScale === 0.25 ? 0.1 : 1;
    if (e.code === 'KeyN') { combat.enemies.forEach((en) => en.alive && en.die()); waves.timer = 0; }
    if (e.code === 'KeyG') { player.gold += 100; hud.setGold(player.gold); }
    if (e.code === 'KeyP' && run.built) { // abre as portas na hora (pular sala)
      waves.stop(); combat.enemies.forEach((en) => en.alive && en.die()); run.pickups.length && run.pickups.forEach((p) => { if (p.auto) p.taken = true; });
      run.openDoors(true);
    }
    if (e.code === 'KeyH') god = !god;
    // F1 = vai para a Sala Perdida dos Clandestinos; Shift + F1 = o pet pula para a próxima fase.
    // Ctrl + F1 = vai direto para o Ninho (sala do ovo), sem passar pelo Contrabandista.
    if (e.code === 'F1') e.preventDefault();
    if (e.code === 'F1' && e.shiftKey) run.pets.debugGrow();
    else if (e.code === 'F1' && e.ctrlKey) { if (run.built && !run.inTavern && !run.transition) run.go({ kind: 'nest', room: 'ninho', label: 'Cadeado' }); }
    else if (e.code === 'F1' && e.altKey) { if (run.built && !run.inTavern && !run.transition && !run.coop) goDuel(null); } // Alt + F1 = Sala do Duelo (rival sorteado)
    else if (e.code === 'F1' && run.built && !run.inTavern && !run.transition) {
      const st = run.floor.steps[run.step] || [], base = st.find((n) => n.waves) || run.floor.first;
      run.go(smugglerNode(base.level ?? 2, base.waves || run.floor.first.waves, run.floorNum));
    }
    // Backspace (apagar) = Forma Final na hora (lendária da Espada e Escudo): dá a bênção ao Cavaleiro para testar o robô.
    if (e.code === 'Backspace' && run.built && !run.inTavern) {
      const fb = BLESSINGS.find((x) => x.id === 'w_l1e1'), ob = BLESSINGS.find((x) => x.id === 'w_l1m1'); // Machado: Bênção de Odin
      const vb = BLESSINGS.find((x) => x.id === 'w_l1f1'); // Mangual: Venham, Irmãos
      const xb = BLESSINGS.find((x) => x.id === 'w_l1l1'); // Lança: Velocidade Rasga-Tempo (T-Rex)
      const gb = BLESSINGS.find((x) => x.id === 'w_l1g1'); // Manopla: Gigante de Aço
      const cb = BLESSINGS.find((x) => x.id === 'w_l1c1'); // Cajado Arcano: Grimório Ancestral
      const db = BLESSINGS.find((x) => x.id === 'w_l1t1'); // Cajado Elétrico: Dragão do Trovão
      const sb = BLESSINGS.find((x) => x.id === 'w_l1s1'); // Cajado das Trevas: Rei Skullbone
      const ib = BLESSINGS.find((x) => x.id === 'w_l1i1'); // Cajado de Gelo: Coração do Inverno (Yetis)
      const hb = BLESSINGS.find((x) => x.id === 'w_l1h1'); // Cajado de Fogo: Gênio de Fogo
      const rb = BLESSINGS.find((x) => x.id === 'w_l1r1'); // Duas Adagas: O Ceifador
      const kb = BLESSINGS.find((x) => x.id === 'w_l1k1'); // Kunais: O Titereiro dos Corvos
      const wb = BLESSINGS.find((x) => x.id === 'w_l1w1'); // Garras: A Fera da Lua de Sangue
      const jb = BLESSINGS.find((x) => x.id === 'w_l1j1'); // Rapieira: O Espadachim das Estrelas
      const bb = BLESSINGS.find((x) => x.id === 'w_l1b1'); // Besta de Mão: Balista do Cerco
      if (player.heroId === 'rogue' && player.weaponId === 'besta') {
        if (!player.blessings.w_l1b1 && bb) { player.addBlessing(bb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Balista do Cerco já recebida', 'small');
      } else if (player.heroId === 'rogue' && player.weaponId === 'rapieira') {
        if (!player.blessings.w_l1j1 && jb) { player.addBlessing(jb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('O Espadachim das Estrelas já recebido', 'small');
      } else if (player.heroId === 'rogue' && player.weaponId === 'garras') {
        if (!player.blessings.w_l1w1 && wb) { player.addBlessing(wb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('A Fera da Lua de Sangue já recebida', 'small');
      } else if (player.heroId === 'rogue' && player.weaponId === 'kunai') {
        if (!player.blessings.w_l1k1 && kb) { player.addBlessing(kb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('O Titereiro dos Corvos já recebido', 'small');
      } else if (player.heroId === 'rogue' && player.weaponId === 'adagas') {
        if (!player.blessings.w_l1r1 && rb) { player.addBlessing(rb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('O Ceifador já recebido', 'small');
      } else if (player.heroId === 'mage' && player.weaponId === 'fogo') {
        if (!player.blessings.w_l1h1 && hb) { player.addBlessing(hb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Gênio de Fogo já recebido', 'small');
      } else if (player.heroId === 'mage' && player.weaponId === 'gelo') {
        if (!player.blessings.w_l1i1 && ib) { player.addBlessing(ib); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Coração do Inverno já recebido', 'small');
      } else if (player.heroId === 'mage' && player.weaponId === 'trevas') {
        if (!player.blessings.w_l1s1 && sb) { player.addBlessing(sb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Rei Skullbone já usado nesta partida', 'small');
      } else if (player.heroId === 'mage' && player.weaponId === 'eletrico') {
        if (!player.blessings.w_l1t1 && db) { player.addBlessing(db); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Dragão do Trovão já recebido', 'small');
      } else if (player.heroId === 'mage' && player.weaponId === 'cajado') {
        if (!player.blessings.w_l1c1 && cb) { player.addBlessing(cb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Grimório Ancestral já recebido', 'small');
      } else if (player.heroId === 'knight' && player.weaponId === 'manopla') {
        if (!player.blessings.w_l1g1 && gb) { player.addBlessing(gb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Gigante de Aço já recebido', 'small');
      } else if (player.heroId === 'knight' && player.weaponId === 'lanca') {
        if (!player.blessings.w_l1l1 && xb) { player.addBlessing(xb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Velocidade Rasga-Tempo já usada nesta partida', 'small');
      } else if (player.heroId === 'knight' && player.weaponId === 'mangual') {
        if (!player.blessings.w_l1f1 && vb) { player.addBlessing(vb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Venham, Irmãos já recebida', 'small');
      } else if (player.heroId === 'knight' && player.weaponId === 'machado') {
        if (!player.blessings.w_l1m1 && ob) { player.addBlessing(ob); hud.setBlessings(player.blessings, BLESSINGS, RARITY); } else hud.banner('Bênção de Odin já recebida', 'small');
      } else if (player.heroId === 'knight' && player.weaponId === 'espada' && !player.blessings.w_l1e1 && fb) { player.addBlessing(fb); hud.setBlessings(player.blessings, BLESSINGS, RARITY); }
      else hud.banner(player.blessings.w_l1e1 ? 'Forma Final já usada nesta partida' : 'Só o Cavaleiro de Espada e Escudo, de Machado, de Mangual, de Lança ou de Manopla, ou a Maga de Cajado Arcano, Elétrico, das Trevas, de Gelo ou de Fogo, ou o Ladino de Duas Adagas, Kunais, Garras ou Rapieira', 'small');
    }
    // K = Rei Skullbone com 1 de vida na frente do herói (para ver a cena de morte).
    if (e.code === 'KeyK' && run.built) {
      const b = combat.spawn('guardian', player.position.x, player.position.z - 6, { awake: true, facing: 0 });
      b.hp = 1; b.raged = true; b.voice = { dying: true, cd: 0, talk: 0 }; hud.showBoss(b);
    }
    if (e.code === 'KeyZ') { if (!p2) addGuest(); bot = bot ? null : makeBot(); hud.banner(bot ? 'Robô no Jogador 2' : 'Robô desligado', 'small'); }
    // F = desce para o próximo andar; B = vai direto para o Ceifador (chefe final); C = vai para o Necromante (andar 2).
    if (e.code === 'KeyF') { if (run.inTavern) run.beginDescent(); else if (run.floorNum < 3) run.nextFloor(); }
    if (e.code === 'KeyB') game.gotoBoss(3);
    if (e.code === 'KeyC') game.gotoBoss(2);
  });
  showDebug();

  const clock = new THREE.Clock();
  let fpsAcc = 0, fpsFrames = 0;
  // Testes automáticos: recomeçam direto na masmorra (sem Taverna e sem melhorias).
  const game = { player, combat, waves, hud, debris, cam, renderer, scene, ult, rogue, restart: () => { restart(); run.beginDescent({ noUpgrades: true }); hud.hideBanner && hud.hideBanner(); }, toTavern: restart, save, run, ui, team, addGuest: () => { if (!p2) addGuest(); return p2; }, removeGuest: () => removeGuest(), music,
    playSolo: () => { if (mode === 'menu') { menu.hide(); title.hide(); setMode('solo'); } }, // testes de fora (Playwright): sai do menu
    // Teste: vai direto para a sala do chefe do andar n.
    gotoBoss: (n) => {
      run.nextFloor(n);
      const st = run.floor.steps, i = st.findIndex((o) => o[0].kind === 'boss');
      run.step = i + 1; run.enter(st[i][0], true);
    } };
  Object.defineProperty(game, 'client', { get: () => client }); // testes do co-op
  Object.defineProperty(game, 'coop', { get: () => coop });
  Object.defineProperty(game, 'arena', { get: () => arena }); // testes da Arena 2x2
  Object.defineProperty(game, 'arenaLobby', { get: () => arenaLobby });
  game.advance = (sec, dt = 1 / 30) => { for (let t = 0; t < sec; t += dt) step(dt); }; // testes (Playwright): avança o jogo sem desenhar
  state.game = game; // testes automáticos
  const selfTest = createSelfTest(state, game, () => DEBUG);
  run.skipDoorAsk = () => selfTest.running || !!bot; // teste automático / robô: entra direto (sem a pergunta da porta)
  Object.defineProperty(state, 'game', { value: game, enumerable: false }); // testes automáticos

  // Um passo do jogo. Durante o hitstop (pausa no impacto) a simulação para, mas a câmera e os números continuam.
  let simTime = 0;
  const players = combat.players;
  const midPos = new THREE.Vector3();
  const step = (dt) => {
    // Menu de bênção aberto: sozinho, o jogo pausa; no co-op continua (só este herói fica parado escolhendo).
    if (ui.modal && (players.length < 2 || mode === 'local')) { // co-op local: a tela é uma só, então pausa também
      ui.updateModal(dt);
      ui.update(dt, cam.camera);
      input.endFrame();
      return;
    }
    if (ui.modal) ui.updateModal(dt);
    setCoopBlessings(players.length > 1 && !arena); // bênçãos do co-op só aparecem com 2 heróis (Arena 2x2: nunca)
    if (coop) coop.input.beginFrame();
    // Sala de Apostas: jokenpô, escolha das peças, posicionar e a batalha (o resto do jogo fica parado).
    if (run.bet && run.bet.takeover) {
      run.bet.update(dt);
      if (!run.bet.arenaView) cam.follow(player.position, dt, 5);
      vfx.update(dt);
      combat.text.update(dt, cam.camera);
      ui.update(dt, cam.camera);
      hud.setGold(player.gold);
      hud.update(dt, player.hp / player.maxHp);
      input.endFrame(); if (coop) coop.input.endFrame();
      return;
    }
    // Cena da ultimate: o jogo inteiro congela; só o herói levanta a arma (ultimate.js).
    const cineNow = !!ult.cine;
    if (cineNow) ult.updateCine(dt);
    const sim = cineNow ? 0 : combat.simDt(dt);
    if (sim > 0) {
      simTime += sim;
      if (god) for (const p of players) if (p.state !== 'dead') p.hp = Math.max(p.hp, 60);
      for (const p of players) {
        if (arena && p.bot) arena.think(p, sim, rogue); // Arena: bots decidem antes de se mexer
        combat.actor = p; p.update(sim, cam.camera, world); iceTrail(p, sim);
        if (arena && p.bot) arena.after(p);
      }
      for (const b of combat.bots) { // rival do Duelo (herói do computador)
        botThink(b, sim, { foe: pvpOpponent(combat, b), combat, rogue, leader: player, n: b.botN || 0 });
        combat.actor = b; b.update(sim, cam.camera, world); botAfter(b);
      }
      combat.actor = null;
      if (coop && p2 && !coop.local && coop.authPos) coop.authPos(p2, sim); // posição do Jogador 2 vem da tela dele
      if (arenaHost) arenaHost.authAll(sim); // Arena 2x2: idem para os 3 de fora
      if (!arena) {
        team.update(sim);
        coopUpdate(combat, run, sim); // bênçãos do co-op (coopbless.js)
      }
      const nb = combat.bots.length; // o rival entra na lista de heróis só aqui (inimigos miram nele, golpes acertam...)
      if (nb) players.push(...combat.bots);
      try {
        ult.update(sim);
        rogue.update(sim);
        combat.update(sim);
      } finally { if (nb) players.splice(players.length - nb, nb); }
      waves.update(sim);
      run.update(sim, simTime);
      if (arena) arena.update(sim);
      debris.update(sim);
      vfx.update(sim);
      if (run.built) run.built.update(simTime, sim);
    }
    updateStatusFx(sim, [...combat.enemies, ...players, ...combat.bots], cam.camera); // símbolos das condições (atordoado, queimando...)
    pickMusic(combat.enemies.filter((e) => e.data.boss && (e.alive || e.finale)), hud.deathVisible || (mode === 'solo' && player.state === 'dead'), combat.aliveCount > 0, simTime, run.inTavern ? 'tavern' : 'dungeon');
    // Câmera no herói deste computador (caído: no parceiro).
    const follow = ult.cine ? ult.cine.p : arena ? arena.watch(arena.slots[0]) : player.state === 'dead' && p2 && p2.state !== 'dead' ? p2 : player;
    let followPos = ult.cine && ult.cine.focus ? ult.cine.focus : (follow.camFocus || follow.position); // camFocus: Sniper (Besta, épica) olha a mira // cena do Vassalo: meio dos dois
    if (mode === 'local' && p2 && !ult.cine) { // co-op local: câmera no meio dos dois e afasta quando se separam
      const alive = players.filter((p) => p.state !== 'dead' && p.group.visible);
      if (alive.length === 2) {
        followPos = midPos.copy(alive[0].position).add(alive[1].position).multiplyScalar(0.5);
        const d = alive[0].position.distanceTo(alive[1].position);
        cam.setSpread(Math.min(1.7, Math.max(1, 1 + (d - 7) / 22)));
      } else cam.setSpread(1);
    }
    cam.setMech(Math.max(mechZoom(follow), rexZoom(follow), giantZoom(follow))); // Forma Final: câmera mais longe para o robô caber
    cam.follow(run.unlock.active ? run.unlock.focus : followPos, dt, run.unlock.active ? 2.5 : 5); // cena da Taverna: câmera no meio
    if (run.built) run.built.updateFrontWall([...(ult.cine ? [{ x: 0, z: 1e6 }] : []), ...players.filter((p) => p.group.visible).map((p) => p.position), ...combat.bots.map((p) => p.position), ...combat.enemies.filter((e) => !e.pvpOwner).filter((e) => e.alive).map((e) => e.position)], dt);
    combat.text.update(dt, cam.camera);
    ui.update(dt, cam.camera);
    hud.setHealth(player.hp, player.maxHp);
    hud.setPotions(player.potions, Math.max(1, hero.potions)); // pelo menos 1 frasco (vazio) no HUD
    hud.setGold(player.gold);
    hud.setShield(player.shield, shieldMax(player));
    hud.setAmmo(ammoInfo(player));
    const ripOn = player.hero.ability === 'riposte' && !player.hero.sabred && !!(player.stats.w && player.stats.w.rRiposte); // Ripostar (Rapieira)
    if (ripOn) hud.setSmoke(Math.max(0, player.rapRipCd || 0), false, 'ripostar', '⇄');
    else hud.setSmoke(player.hero.ability === 'smoke' ? player.smokeCd || 0 : -1, player.stealth > 0);
    hud.setUlt(player.ult, player.ultNeed, input.device === 'pad' ? 'RT' : 'R');
    updateHint(player.hero);
    hud.setSoul(save.data.soul, run.inTavern);
    hud.update(dt, player.hp / player.maxHp);
    if (p2) hud.setAlly('Jogador 2', p2.hp, p2.maxHp, `#${PLAYER_COLORS[2].toString(16)}`);
    if (arenaHud) arenaHud.update(arena.net(), arena.slots.map((sl) => ({ hp: sl.p.hp, max: sl.p.maxHp, dead: sl.p.state === 'dead', pos: sl.p.position, vis: sl.p.group.visible })));
    if (mode === 'local') {
      localChoices();
      const rp = run.remotePrompt;
      if (rp && p2 && p2.state !== 'dead' && !run.transition) ui.setPrompt2(rp.text, rp.pos); else ui.setPrompt2(null);
    }
    if (deathTimer > 0) {
      deathTimer -= dt;
      if (deathTimer <= 0) {
        const secs = Math.round((performance.now() - (run.startTime || performance.now())) / 1000);
        const head = `Andar: <b>${run.floorNum}</b> &nbsp;·&nbsp; Salas: <b>${run.step + 1}</b> &nbsp;·&nbsp; Ondas vencidas: <b>${waves.cleared}</b> &nbsp;·&nbsp; Tempo: <b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b>`;
        const panels = players.length > 1 ? players.map((p) => statsPanel(p, `Jogador ${p.id}`)).join('') : statsPanel(player);
        const stats = `${head}<div class="rsgrid">${panels}</div>${run.bankSoul(false)}`; // quadro de estatísticas (pedido do dono, 31/10)
        hud.showDeath(stats);
        if (coop) { coop.gameOver = 1; coop.gameOverStats = stats; }
      }
    }
    if (coop && ui.winVisible && coop.gameOver !== 2) { coop.gameOver = 2; coop.gameOverStats = run.winStats || ''; }
    if ((hud.deathVisible || ui.winVisible) && (input.retry() || (coop && coop.input.retries > 0))) restart();
    // Durante o hitstop os botões apertados ficam guardados (o clique do combo não se perde).
    if (sim > 0 || cineNow) { input.endFrame(); if (coop) coop.input.endFrame(); }
  };

  // Anfitrião: lê os comandos do Jogador 2 e percebe se ele saiu.
  const hostNet = (dt) => {
    if (arenaHost) { for (const i of arenaHost.poll(dt)) arena.leave(arena.slots[i]); return; } // Arena 2x2
    if (net.arena) return; // saguão da arena: quem cuida é o arenalobby.js
    if (!net.a) return; // robô de teste (sem rede)
    const guest = net.other(net.a, 'guest');
    if (!p2) { if (guest && menu.screen === 'host' && menu.visible) addGuest(); return; }
    if (guest) { guestMissing = 0; if (guest.presence !== coop.lastPresence) { coop.lastPresence = guest.presence; coop.receive(guest); } }
    else if ((guestMissing += dt) > 5) removeGuest();
  };

  // Dica de controles: troca entre teclado/mouse e controle conforme o que o jogador usa.
  // Muda com a arma: combo de 3 ou 4; sem escudo, sem "bloquear".
  const hint = document.getElementById('controls');
  let hintDev = 'keys', hintKey = '';
  const hintHtml = (d, h, rip) => {
    if (h.id === 'rogue' && h.weaponId === 'besta' && player.stats.w && player.stats.w.balForm) { // Balista do Cerco (Besta de Mão)
      return d === 'pad'
        ? `<span><b>Analógico</b> andar / mirar</span><span><b>X</b> atirar (montado = lança gigante)</span><span><b>A</b> rolar (pula da balista)</span><span><b>LB</b> cravar / montar / chamar a balista</span><span><b>Y</b> poção / usar</span><span><b>RT</b> ultimate</span><span><b>Start</b> pausa</span>`
        : `<span><b>WASD</b> andar</span><span><b>Clique</b> atirar (montado = lança gigante)</span><span><b>Espaço</b> rolar (pula da balista)</span><span><b>Botão direito</b> cravar / montar / chamar a balista</span><span><b>Q</b> poção</span><span><b>E</b> usar</span><span><b>R</b> ultimate</span><span><b>Esc</b> pausa</span>`;
    }
    if (h.sabred) { // O Espadachim das Estrelas (Rapieira): segurar levita, defesa gira a lâmina, esquiva voa
      return d === 'pad'
        ? `<span><b>Analógico</b> andar</span><span><b>X</b> atacar (segure = levitar; no ar = laser)</span><span><b>A</b> voar / pousar</span><span><b>LB</b> girar a lâmina (rebate tiros)</span><span><b>Y</b> poção / usar</span><span><b>RT</b> ultimate</span><span><b>Start</b> pausa</span>`
        : `<span><b>WASD</b> andar</span><span><b>Clique</b> atacar (segure = levitar; no ar = laser)</span><span><b>Espaço</b> voar / pousar</span><span><b>Botão direito</b> girar a lâmina (rebate tiros)</span><span><b>Q</b> poção</span><span><b>E</b> usar</span><span><b>R</b> ultimate</span><span><b>Esc</b> pausa</span>`;
    }
    const n = h.pupped ? 'corvos; segure com 5 marionetes = Espetáculo' : h.ammo ? `${h.ammo.max} ${h.ammo.kind === 'kunai' ? 'kunais' : 'virotes'}` : `${h.combo.length}x = combo`; // O Titereiro dos Corvos
    const block = h.ability === 'riposte' ? rip : (!h.noShield || !!h.ability); // Rapieira: botão direito só com o Ripostar
    const atk = h.caster ? 'magia' : h.pupped ? 'mandar o bando' : h.ammo ? (h.ammo.kind === 'kunai' ? 'arremessar' : 'atirar') : 'atacar';
    const blk = h.ability === 'smoke' ? 'fumaça' : h.ability === 'parry' ? 'aparar' : h.ability === 'riposte' ? 'ripostar' : h.block && h.block.reflect ? 'barreira (rebate)' : 'bloquear';
    return d === 'pad'
      ? `<span><b>Analógico</b> andar</span><span><b>X</b> ${atk} (${n})</span><span><b>A</b> rolar</span>${block ? `<span><b>LB</b> ${blk}</span>` : ''}<span><b>Y</b> poção / usar</span><span><b>RT</b> ultimate</span><span><b>Analógico dir.</b> mirar</span><span><b>Start</b> pausa</span>`
      : `<span><b>WASD</b> andar</span><span><b>Clique</b> ${atk} (${n})</span><span><b>Espaço</b> rolar</span>${block ? `<span><b>Botão direito</b> ou <b>Shift</b> ${blk}</span>` : ''}<span><b>Q</b> poção</span><span><b>E</b> usar</span><span><b>R</b> ultimate</span><span><b>Esc</b> pausa</span>`;
  };
  const updateHint = (h) => {
    const rip = h.ability === 'riposte' && !!(player.stats.w && player.stats.w.rRiposte);
    const k = `${hintDev}|${h.id}|${h.weaponId}|${rip}|${!!h.pupped}|${!!h.sabred}|${!!(player.stats.w && player.stats.w.balForm)}`;
    if (k === hintKey) return;
    hintKey = k;
    hint.innerHTML = hintHtml(hintDev, h, rip);
  };
  input.onDevice((d) => { hintDev = d === 'pad' ? 'pad' : 'keys'; });

  const frame = () => {
    const elapsed = clock.getDelta();
    const realDt = Math.min(elapsed, 0.1);
    input.poll();
    save.sandbox(selfTest.running); // teste automático não grava no save do jogador
    // Start do controle: abre ou volta no menu de pausa (Esc é tratado na hora, no keydown).
    if (!selfTest.running) {
      if (input.pause()) togglePause();
      else if (pause.visible) pause.nav(input.wasPressed);
    }
    if (pause.visible && (mode === 'solo' || mode === 'local') && !selfTest.running) {
      // Sozinho: tudo congelado, só desenha.
      input.endFrame();
    } else if (mode === 'client') {
      client.update(realDt);
      if (client.replica.me && !client.spectator) updateHint(client.replica.me.hero);
      input.endFrame();
    } else if (selfTest.running) {
      if (mode === 'menu') { menu.hide(); title.hide(); setMode('solo'); }
      // Teste automático: vários passos fixos por quadro (não depende do FPS) até um ponto congelado.
      for (let i = 0; i < selfTest.stepsPerFrame; i++) {
        const d = selfTest.update();
        if (!d) break;
        step(d);
      }
    } else if (mode === 'menu') {
      if (net.a) hostNet(realDt);
      if (arenaLobby) arenaLobby.update(realDt);
      if (!pause.visible) { if (title.visible) title.nav(input.wasPressed); else menu.nav(input.wasPressed); }
      cam.follow(player.position, realDt, 5);
      input.endFrame();
    } else {
      if (mode === 'host') hostNet(realDt);
      if (bot) bot(realDt);
      // Aba escondida (quadros raros): o anfitrião alcança o tempo real em passos de até 0,1 s.
      const n = bgFrame && mode === 'host' ? Math.min(10, Math.ceil(elapsed / 0.1)) : 1;
      for (let i = 0; i < n; i++) step((n > 1 ? elapsed / n : realDt) * state.timeScale);
      if (coop && p2) coop.update(realDt, simTime);
      if (arenaHost) arenaHost.update(realDt, simTime);
      if (mode === 'host') hud.setWatchers(net.spectators());
    }
    // Som: ouvido no herói deste computador; música conforme a luta.
    const me = mode === 'client' ? client.replica.me : (player.state === 'dead' && p2 && p2.state !== 'dead' ? p2 : player);
    const ear = (mode === 'client' && client.spectator) || mode === 'local' ? cam.target : me.position;
    audio.listener.x = ear.x; audio.listener.z = ear.z;
    if (mode === 'client') {
      const live = [...client.replica.enemies.values()].filter((e) => e.code !== 1 && e.code !== 2);
      pickMusic(live.filter((e) => e.data.boss), hud.deathVisible, live.length > 0, performance.now() / 1000, client.replica.inTavern ? 'tavern' : 'dungeon');
    } else if (mode === 'menu') pickMusic([], false, false, simTime + 99, 'menu'); // anfitrião/sozinho: a música é escolhida no step() (funciona também no teste automático)
    { // Atmosfera: lugar atual (Taverna ou andar) e sala; pausado sozinho = parado.
      const src = mode === 'client' && client ? client.replica : run;
      const frozen = pause.visible && (mode === 'solo' || mode === 'local') && !selfTest.running;
      atmos.clear = src.inTavern || (mode === 'client' && client ? ![...client.replica.enemies.values()].some((e) => e.code !== 1 && e.code !== 2) : run.cleared !== false);
      atmos.update(frozen ? 0 : realDt, src.built, src.inTavern ? 0 : (src.floorNum || 1));
    }
    if (!bgFrame && !document.hidden && !document.body.classList.contains('mscene') && !title.visible) { warm.check(scene, cam.camera, ultra ? ultra.composer.readBuffer : null); if (ultra) ultra.render(performance.now() / 1000); else renderer.render(scene, cam.camera); } // menu aberto: a cena da cripta cobre tudo
    state.frames++;
    if (DEBUG) {
      fpsAcc += realDt; if (!bgFrame) fpsFrames++;
      if (fpsAcc >= 0.5) {
        dbg.textContent = `FPS ${Math.round(fpsFrames / fpsAcc)} | res ${Math.round(dynRes.scale * 100)}% | ${mode} | draw ${renderer.info.render.calls} | ${player.state}`
          + ` | vida ${player.hp} | inimigos ${combat.aliveCount} (atacando ${combat.attackers})`
          + `${god ? ' | INVENCÍVEL' : ''}${state.timeScale !== 1 ? ' | lento' : ''}`
          + `${p2 ? ` | J2 ${p2.state} ${Math.ceil(p2.hp)} (${p2.position.x.toFixed(1)}, ${p2.position.z.toFixed(1)})` : ''}`
          + `${state.errors.length ? ` | ERROS ${state.errors.length}: ${state.errors[state.errors.length - 1]}` : ''}`;
        fpsAcc = 0; fpsFrames = 0;
      }
    }
  };
  let rafAt = performance.now(), bgFrame = false;
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    if (!selfTest.running) dynRes.tick((now - rafAt) / 1000); // resolução dinâmica: mede só os quadros desenhados
    rafAt = now; bgFrame = false; frame();
  });
  // Aba escondida ou janela atrás de outra (o navegador para de desenhar): o jogo continua sozinho.
  // 08/11: o setInterval da página cai para 1 vez por segundo em segundo plano (pior com o som no mudo),
  // e o anfitrião mandava só 1 atualização por segundo ao Jogador 2 ("tudo trava"). O relógio agora
  // vem de um Worker (não é freado) a cada 20 ms; sem Worker, volta ao setInterval.
  let bgAt = 0;
  const bgTick = () => {
    const now = performance.now();
    if (selfTest.running) return; // teste automático: passo fixo, nada de quadros extras
    if (!document.hidden && now - rafAt < 150) return; // desenhando normal
    if (now - bgAt < 15) return; // recados acumulados (quadro lento): não empilha
    bgFrame = true; frame(); bgFrame = false; // só simula e manda pela rede (sem desenhar)
    bgAt = performance.now();
  };
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 20);'], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = bgTick;
    w.onerror = () => { w.terminate(); setInterval(bgTick, 100); };
  } catch (e) { setInterval(bgTick, 100); }

  save.connect(); // progresso na conta do Claude (se der); o navegador já vale desde o começo
  await title.show();
  loading.hide();
  state.ready = true;
  preloadHorse(); // Cavalo Fantasma: baixa em segundo plano
}

// Erros durante o jogo aparecem na tela (o console do iframe nem sempre é acessível nos testes).
addEventListener('error', (e) => {
  state.errors.push(String(e.message));
  const d = document.getElementById('debug');
  d.style.display = 'block';
  d.style.color = '#f88';
  d.textContent = 'ERRO: ' + e.message + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno;
});

start().catch((err) => {
  console.error(err);
  state.errors.push(String(err.message || err));
  loading.message(`Algo deu errado: ${err.message || err}`, true);
});
