// Pets com modelo de artista (05/12, pedido do dono: "nada de low poly", movimento de jogo bom).
// Regra do dono (05/12): o jogo será vendido → só modelos com licença que permita venda (CC0 / CC BY / comprados).
// Lobo Sombrio = Wolf do "Ultimate Animated Animals" da Quaternius (CC0, domínio público) — art/pets/lobo3.json
// (glTF com tudo embutido; o Artifact não serve .glb). Animações do modelo: parado, passo, galope, ataque, salto,
// reação a golpe. Uivo, cabeça olhando o alvo e patas presas no chão (IK) são feitos aqui por código.
// O modelo é o mesmo nas 4 fases; muda tamanho (STAGE_SCALE), tom do pelo, brilho dos olhos e aura no Ápice.
// Enquanto o arquivo não carregou, o pet usa o modelo antigo feito por código (petparts.js).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { addBeast, updateBeast } from './petbeast.js';

export const PET_CREDITS = ['Lobo, Raposa, Touro e Cavalo Fantasma: Quaternius (CC0)', 'Urso: WildMesh 3D (CC BY)', 'Lince: victory_mirosya (CC BY)', 'Draco: shammann (CC BY)', 'Escorpião: anthonyvanoo (CC BY)', 'Golem: Phons (CC BY)', 'Corvo: Alexei Ostapenko (CC BY)', 'Falcão: Asim3d (CC BY)', 'Gorila: planeta-elefante (CC BY)', 'Pantera: kenchoo (CC BY)', 'Pangolim: Seyquil (CC BY)', 'Cragle: ChamberSu (CC BY)', 'Corujurso: Spinnee (CC BY)', 'Cão Infernal: Mehrus (CC BY)', 'Raptor: Ferocious Industries (CC BY)', 'Naja: Imagigoo (CC BY)'];

// Cada modelo: arquivo, ossos (prefixos, o GLTFLoader tira os pontos dos nomes), animações e pernas
// (do ombro/quadril até a ponta da pata) para prender as patas no chão.
const MODELS = {
  lobo: {
    file: 'art/pets/lobo3.json',
    names: [null, null, null, 'Lobo do Eclipse'], // Ápice
    head: 'Head', neck: 'Neck2', jaw: null, tail: 'Tail1',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Gallop', attack: 'Attack', leap: 'Gallop_Jump', hit: 'Idle_HitReact1' },
    // sem osso de pata: a ponta (null) é criada no ponto mais baixo da canela (autoTip)
    legs: [['FrontShoulderL', 'FrontUpperLegL', 'FrontLowerLegL', null], ['FrontShoulderR', 'FrontUpperLegR', 'FrontLowerLegR', null],
      ['BackLegL', 'BackUpperLegL', 'BackLowerLegL', null], ['BackLegR', 'BackUpperLegR', 'BackLowerLegR', null]],
    // cores por fase (material de cor lisa): pelo, barriga/clara, olhos
    colors: { Main: [0x60646e, 0x575b66, 0x4d505d, 0x434654], Main_Light: [0xb8bcc6, 0xaeb2bd, 0xa3a7b4, 0x989cab] }, eyes: 'Eyes_Black',
    height: 1.45, eyeColor: 0x9fdcff, aura: 0x8a5cff,
  },
  // Raposa-Trovão: Fox do mesmo pacote da Quaternius (CC0), mesmo esqueleto e animações do lobo.
  // Pelo azul-ardósia que escurece a cada fase, peito e ponta da cauda claros, patas pretas; olhos e faíscas elétricas.
  raposa: {
    file: 'art/pets/raposa.json',
    names: [null, null, null, 'Raposa-Tempestade'], // Ápice
    head: 'Head', neck: 'Neck2', jaw: null, tail: 'Tail1',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Gallop', attack: 'Attack', leap: 'Gallop_Jump', hit: 'Idle_HitReact1' },
    legs: [['FrontShoulderL', 'FrontUpperLegL', 'FrontLowerLegL', null], ['FrontShoulderR', 'FrontUpperLegR', 'FrontLowerLegR', null],
      ['BackLegL', 'BackUpperLegL', 'BackLowerLegL', null], ['BackLegR', 'BackUpperLegR', 'BackLowerLegR', null]],
    colors: { Main: [0x6f8fb4, 0x6688b8, 0x5b7fba, 0x5176bc], Main_Light: [0xe8f0f7, 0xe2eefa, 0xdcecfc, 0xd6eaff], Black: [0x16181e, 0x14171e, 0x12161e, 0x10151e], Grey: [0x343a46, 0x313848, 0x2e364a, 0x2b344c] },
    glow: { Main: [0, 0.06, 0.12, 0.2], Main_Light: [0, 0.1, 0.2, 0.32] },
    eyes: 'Eyes', eyeColor: 0x7fe4ff, aura: 0x58c8ff, height: 1.25, spine: ['Torso', 'Torso2', 'Torso3', 'Neck1', 'Tail2', 'Tail4', 'Tail6', 'Tail8'], sparks: [0, 3, 5, 8],
  },
  // ---- 05/12 (noite): mais 8 pets com modelo de artista (escolhidos pelo dono; licenças em PET_CREDITS) ----
  // Campos novos: tint (multiplica a textura por fase), emi (brilho da textura por fase: [cor, [4 intensidades]]),
  // metal (brilho metálico por fase), eyeBones (pontos de luz nos olhos), fly (voa: altura), flap (bate as asas por código),
  // noLeap (não salta no bote), yaw (frente do modelo fixa), sub (trecho de uma animação longa), ik:false (só mede a passada).
  // Touro de Guerra (era Javali): Bull da Quaternius (CC0), mesmo esqueleto do lobo. Pelo escurece, chifres viram aço e brasa.
  javali: {
    file: 'art/pets/touro.json',
    head: 'Head', neck: 'Neck2', jaw: null, tail: 'Tail1',
    clips: { idle: 'Idle', walk: 'Walk', run: 'Gallop', attack: 'Attack_Headbutt', attack2: 'Attack_Kick', leap: 'Gallop_Jump', hit: 'Idle_HitReact1' },
    legs: [['FrontShoulderL', 'FrontUpperLegL', 'FrontLowerLegL', null], ['FrontShoulderR', 'FrontUpperLegR', 'FrontLowerLegR', null],
      ['BackLegL', 'BackUpperLegL', 'BackLowerLegL', null], ['BackLegR', 'BackUpperLegR', 'BackLowerLegR', null]],
    // 05/12 (noite, pedido do dono: "touro comum fica esquisito"): vira uma fera — chifres enormes, argola no focinho,
    // crina, espinhos no dorso, ombreiras de ferro e, no Ápice, o Touro Demônio: couro negro, corcunda, olhos e brasas vermelhas.
    colors: { Main: [0x5a3426, 0x4a2a20, 0x40221a, 0x3a1a14], Main_Light: [0x8a6048, 0x76503c, 0x643c2e, 0x5a2a20], Muzzle: [0x2a1c18, 0x241814, 0x1e1210, 0x160c0a],
      Hooves: [0x2a2420, 0x26201c, 0x3a3a40, 0x4a4a52], Horns: [0xd8ccb0, 0xc8bc9e, 0x9a9488, 0x2a2220] },
    glow: { Horns: [0, 0, 0.12, 0.6] }, eyes: 'Eye_Black', eyeColor: 0xff2a10, aura: 0xff3a14, height: 1.4, beast: 'touro',
    names: [null, null, null, 'Touro Demônio'],
    bulk: { Torso3: [1, 1.05, 1.14, 1.28], FrontShoulderL: [1, 1 / 1.05, 1 / 1.14, 1 / 1.28], FrontShoulderR: [1, 1 / 1.05, 1 / 1.14, 1 / 1.28], Neck1: [1, 1.02, 1.04, 1.06] },
  },
  // Urso Feroz (era Carcaju): WildMesh 3D (CC BY). 81 animações no original; ficam 7.
  carcaju: {
    file: 'art/pets/urso.json',
    names: [null, null, null, 'Urso Berserker'], // Ápice
    head: 'RigHead', neck: 'RigNeck2', jaw: 'RigJaw', tail: 'RigTail1',
    clips: { idle: 'Stand_Idle_01', walk: 'Walk', trot: 'Trot', run: 'Run', attack: 'Attack_Run_01_AttackF', howl: 'Attack_StandAngry_01_High', hit: 'Hit_Stand_F01' },
    legs: [['RigLFLeg1', 'RigLFLeg2', 'RigLFLegAnkle', 'RigLFLegDigit11'], ['RigRFLeg1', 'RigRFLeg2', 'RigRFLegAnkle', 'RigRFLegDigit11'],
      ['RigLBLeg1', 'RigLBLeg2', 'RigLBLegAnkle', 'RigLBLegDigit11'], ['RigRBLeg1', 'RigRBLeg2', 'RigRBLegAnkle', 'RigRBLegDigit11']],
    inPlace: ['RigRoot', 'RigPelvis'], tint: [0xffffff, 0xe6d6cc, 0xd2b8ae, 0xbc9a92], eyeColor: 0xff3a3a, aura: 0xff3a4a, height: 1.45, eyeBones: ['RigLEyelid', 'RigREyelid'], eyeAt: [3, 3, 3, 3],
  },
  // Lince Glacial: victory_mirosya (CC BY). Pelo puxa para azul-gelo a cada fase.
  lince: {
    file: 'art/pets/lince.json',
    names: [null, null, null, 'Lince da Nevasca'], // Ápice
    head: 'spine006', neck: 'spine004', jaw: null, tail: 'tail001',
    clips: { idle: 'idle', walk: 'walk', run: 'run', leap: 'jump' },
    legs: [['upper_armL', 'forearmL', 'handL', 'f_toeL_end'], ['upper_armR', 'forearmR', 'handR', 'f_toeR_end'],
      ['thighL', 'shinL', 'footL', 'r_toeL_end'], ['thighR', 'shinR', 'footR', 'r_toeR_end']],
    tint: [0xf4f8ff, 0xdceeff, 0xc8e4ff, 0xb4daff], emi: { 'Material.001': [0x8fe3ff, [0, 0.04, 0.09, 0.16]] }, eyeColor: 0x9fefff, aura: 0x8fe3ff, height: 1.15,
  },
  // Draco Infernal (era Dragonete Ígneo): "Hell Drake" de shammann (CC BY). Anda de quatro; a pele brilha em brasa a cada fase.
  dragonete: {
    file: 'art/pets/draco.json',
    names: [null, null, null, 'Dragão Infernal'], // Ápice
    head: 'topjaw', neck: 'neck3', jaw: 'lowerjaw2', tail: 'tail_42',
    clips: { idle: 'idle', walk: 'walk_cycle', attack: 'bite', howl: 'roar' }, walkMax: 6,
    legs: [['shoulderL', 'armL', 'elbowL_17', null], ['shoulderR', 'armR', 'elbowR_20', null], ['legL', 'kneeL', 'ankleL', null], ['legR', 'kneeR', 'ankleR', null]],
    tint: [0xffffff, 0xf2dcd4, 0xe4c4bc, 0xd8aca4], emi: { Material: [0xff5a10, [0.0, 0.08, 0.16, 0.28]] }, eyeColor: 0xffa020, aura: 0xff6a1a, height: 1.25,
    eyeBones: ['eyeL', 'eyeR'], eyeAt: [0, 0, 0, 0],
  },
  // Escorpião Rei: anthonyvanoo (CC BY). 8 patas: a passada é medida, sem prender as patas.
  escorpiao: {
    file: 'art/pets/escorpiao.json',
    names: [null, null, null, 'Escorpião Imperador'], // Ápice
    head: 'body_00', neck: null, jaw: null, tail: 'tailBase', ik: false, noLeap: true, walkMax: 5.5, groundFix: { walk: 1.1 },
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Area Attack', hit: 'Defend' },
    legs: [[null, null, null, 'L_B6_end'], [null, null, null, 'R_B6_end'], [null, null, null, 'L_D6_end'], [null, null, null, 'R_D6_end']],
    tint: [0xffffff, 0xeaeaf2, 0xd8dcea, 0xc8cee4], emi: { scorpion: [0x7dff4a, [0.8, 1.3, 1.9, 2.6]] }, eyeColor: 0x7dff4a, aura: 0x7fd6ff, height: 0.75,
  },
  // Golem de Runas: "Drugdör" de Phons (CC BY). Pedras soltas em volta de um núcleo que brilha (runas mais fortes a cada fase).
  golem: {
    file: 'art/pets/golem.json',
    names: [null, null, null, 'Colosso de Runas'], // Ápice
    head: 'Head_0', neck: null, jaw: null, tail: null, yaw: 0, ik: false, noLeap: true, heavy: true, walkMax: 5.6, groundFix: { walk: 0.88 }, height: 2.85, // 05/12: dono achou pequeno
    clips: { idle: 'Idle', walk: 'Walk', attack: 'Attack1', attack2: 'Attack3', slam: 'Attack2' },
    legs: [[null, null, 'Leglowl', null], [null, null, 'Leglowr', null]],
    tint: [0xffffff, 0xe0e4ee, 0xc8d0e0, 0xb0bcd4], emi: { Emission: [0x5ad8ff, [1.2, 1.7, 2.3, 3.0], true] },
    eyeColor: 0x5ad8ff, aura: 0x5ad8ff,
  },
  // Corvo de Ferro: Alexei Ostapenko (CC BY). O modelo só tem pouso/decolagem: voa planando e bate as asas por código.
  corvo: {
    file: 'art/pets/corvo.json',
    names: [null, null, null, 'Corvo do Juízo'], // Ápice
    // 06/12: 'CROW__Queue' é a crista da cabeça (queue de cheval), não a cauda → o corvo ficava de costas.
    // O trecho do voo vira uma pose fixa (o laço de 0,15 s não fechava e o corvo tremia ao se mover); as asas batem por código.
    head: 'CROW__Head', neck: 'CROW__Neck', jaw: null, tail: 'CrowTailRightFeatherA', ik: false, noLeap: true,
    clips: { idle: 'TakeOff' }, sub: { idle: ['TakeOff', 7.95, 8.1, true] }, fly: 1.5, fit: 'len', height: 1.9, center: true,
    flap: { L: ['CROW__L_UpperArm', 'CROW__L_Forearm'], R: ['CROW__R_UpperArm', 'CROW__R_Forearm'], amp: 0.55 },
    legs: [], look: [{ sat: 0.6, dark: 1.25, lift: 22, eye: 1 }, { sat: 0.45, dark: 1.3, lift: 30, eye: 1 }, { sat: 0.35, dark: 1.35, lift: 38, eye: 1 }, { sat: 0.25, dark: 1.4, lift: 46, eye: 1 }],
    eyeColor: 0xffa030, aura: 0xffa030,
  },
  // Falcão Ninja: águia de Asim3d (CC BY). Animação de voo (bate as asas e plana) do próprio modelo.
  falcao: {
    file: 'art/pets/falcao.json',
    names: [null, null, null, 'Falcão Sombra'], // Ápice
    head: 'Bip01_Head', neck: 'Bip01_Neck', jaw: null, tail: 'Bip01_Tail', ik: false, noLeap: true,
    clips: { idle: 'motion4' }, fly: 1.6, fit: 'len', height: 1.9, center: true,
    legs: [], tint: [0xffffff, 0xe2eaf2, 0xccd8e8, 0xb6c6de], eyeColor: 0x6fe3ff, aura: 0x6fe3ff,
  },
  // ---- 06/12: mais 4 pets com modelo de artista (baixados pelo dono; licenças em PET_CREDITS) ----
  // procWalk: modelo sem animação de andar (pangolim) → as pernas balançam por código, no ritmo da passada.
  // procAtk: braços que golpeiam por código (era do louva-a-deus, que voltou ao modelo antigo). ball: o corpo vira uma bola de escamas ao rolar.
  // Gorila de Pedra: planeta-elefante (CC BY). Só tem corrida: ela vira o passo (acelera com a velocidade). Pelo vira pedra.
  gorila: {
    file: 'art/pets/gorila.json',
    names: [null, null, null, 'Titã de Pedra'], // Ápice
    head: 'Bip01_Head', neck: 'Bip01_Neck', jaw: null, tail: 'Bip01_Pelvis', noLeap: true, heavy: true, walkMax: 7, height: 1.6,
    clips: { idle: 'gorillaidle', walk: 'gorillarun', attack: 'gorillaattack', slam: 'gorillastomp' }, center: true, dropTracks: ['Gorilla(0)'],
    legs: [['Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', 'Bip01_L_Finger2Nub'], ['Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand', 'Bip01_R_Finger2Nub'],
      ['Bip01_L_Thigh', 'Bip01_L_Calf', 'Bip01_L_Foot', 'Bip01_L_Toe0Nub'], ['Bip01_R_Thigh', 'Bip01_R_Calf', 'Bip01_R_Foot', 'Bip01_R_Toe0Nub']],
    look: [{ sat: 0, dark: 1.0, lift: 40, eye: 1 }, { sat: 0, dark: 0.95, lift: 34, eye: 1 }, { sat: 0, dark: 0.9, lift: 28, eye: 1 }, { sat: 0, dark: 0.82, lift: 20, eye: 1 }],
    eyeColor: 0xffb030, aura: 0xffb030,
  },
  // Pantera Negra: kenchoo (CC BY). Uma animação longa: trechos de parada e de passo; o bote é feito por código.
  pantera: {
    file: 'art/pets/pantera.json',
    names: [null, null, null, 'Pantera Fantasma'], // Ápice
    head: 'Bip001_Head', neck: 'Bip001_Neck1', jaw: null, tail: 'Bone001', walkMax: 6, height: 1.15, groundFix: { walk: 1.35 }, // 06/12: passada medida errada (0,008) → patinava
    sway: { neck: 0.08, stride: 1.1, tail: ['Bone002', 'Bone003', 'Bone004', 'Bone005'], amp: 0.06 },
    clips: {}, sub: { idle: ['Animation', 0.9, 2.4], walk: ['Animation', 4.4, 5.133] },
    legs: [['Bip001_L_UpperArm', 'Bip001_L_Forearm', 'Bip001_L_Hand', 'Finger_Bone_L'], ['Bip001_R_UpperArm', 'Bip001_R_Forearm', 'Bip001_R_Hand', 'Finger_Bone_R'],
      ['Bip001_L_Calf', 'Bip001_L_HorseLink', 'Bip001_L_Foot', 'Bip001_L_Toe0'], ['Bip001_R_Calf', 'Bip001_R_HorseLink', 'Bip001_R_Foot', 'Bip001_R_Toe0']],
    tint: [0xffffff, 0xe8e8f2, 0xd4d4e8, 0xc4c0e4], eyeColor: 0xd8e4ff, aura: 0xb8c8ff,
  },
  // Pangolim de Bronze: "crystal Pangolin" de Seyquil/Leyde (CC BY). Escamas viram bronze; cristais roxos brilham mais a cada fase.
  pangolim: {
    file: 'art/pets/pangolim.json',
    names: [null, null, null, 'Pangolim Colosso'], // Ápice
    head: 'Head_04', neck: 'Neck_03', jaw: null, tail: 'Tail2', ik: false, noLeap: true, walkMax: 7, height: 0.95,
    clips: { idle: 'Pandolin_rigged' },
    legs: [], colors: { lambert2: [0xb07a40, 0xa87038, 0x9a6430, 0x8a5828], lambert1: [0x9a6cff, 0x8a5cff, 0x7a4cf0, 0x6a3ce0] }, noVC: ['lambert2', 'lambert1'],
    glow: { lambert1: [0.35, 0.55, 0.8, 1.1] }, hide: ['lambert3'], eyeColor: 0xb9a2ff, aura: 0xb9a2ff, metal: [0.45, 0.5, 0.55, 0.6],
    procWalk: { legs: [['Left_Shoulder', 'Left_Arm', 0], ['Right_Shoulder', 'Right_Arm', Math.PI], ['Left_Upleg', 'Left_Leg', Math.PI], ['Right_Upleg', 'Right_Leg', 0]], amp: 0.42, knee: 0.45, stride: 1.25, maxRate: 9, bob: 0.025 },
    sway: { tail: ['Tail_014', 'Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'], amp: 0.09, neck: 0.06 },
    ball: { color: 0xc8884a, gem: 0xb9a2ff }, restAnim: true,
  },
  // ---- 06/12 (tarde): pedido do dono — nenhum pet feito por código. Os 5 que faltavam viram modelos de artista
  // (criaturas trocadas onde não havia modelo bom; licenças em PET_CREDITS) ----
  // Grifo Real → Cragle (grifo/hipogrifo de chambersu1996, CC BY). O modelo só tem animações paradas: anda nas
  // patas de trás com passos por código.
  grifo: {
    file: 'art/pets/cragle.json',
    names: [null, null, null, 'Cragle Ancestral'],
    head: 'spine006', neck: 'spine005', jaw: 'jaw_', tail: 'tail004', ik: false, noLeap: true, height: 1.9, center: true,
    clips: { idle: 'Cragle Idle_Neck Simple', howl: 'Cragle Idle_Neck UpDown' },
    legs: [],
    // 07/12 (dono: "desliza muito"): anda nas 4 (asas dobradas viram patas da frente, em diagonal com as de trás);
    // passada medida pela altura do quadril e velocidade máxima de corrida (vmax) para as patas acompanharem o chão.
    procWalk: { auto: true, legs: [['thighL', 'shinL', 0, 1, 'toeL'], ['thighR', 'shinR', Math.PI, 1, 'toeR'], ['upper_armR', 'forearmR', 0, -1], ['upper_armL', 'forearmL', Math.PI, -1]],
      amp: 0.42, ampRun: 0.85, knee: 0.6, reach: 1.0, walkV: 2.6, maxRate: 21, bob: 0.025, bobRun: 0.07, roll: 0.05, vmax: 8.5 },
    sway: { tail: ['tail001', 'tail002', 'tail003', 'tail004', 'tail005', 'tail006'], amp: 0.08, neck: 0.04 },
    tint: [0xffffff, 0xeef2ff, 0xdde6ff, 0xccdaff], emi: { body: [0x9ab8ff, [0.6, 0.65, 0.72, 0.8]] } /* textura muito escura no jogo: brilho próprio leve */, eyeColor: 0x8fd8ff, aura: 0x6ab8ff,
  },
  // Coruja Arcana → Corujurso Arcano (Owlbear de Spinnee, CC BY): anda de pé com passos por código; lança os orbes com as garras.
  coruja: {
    file: 'art/pets/corujurso.json',
    names: [null, null, null, 'Corujurso Ancestral'],
    head: 'Head_06', neck: 'Neck_05', jaw: 'Jaw_1', tail: 'Tail_1', ik: false, noLeap: true, height: 2.5, center: true, // v263: dono pediu bem maior (era 1,7)
    clips: { idle: 'Take 001' },
    legs: [],
    // 07/12 (dono: "muito duro andando, desliza"): braços balançam contra as pernas, tronco gira e rola, passada medida.
    procWalk: { auto: true, legs: [['Leg_Left', 'Knee_Left', 0, 1, 'Toe_2_Left_2'], ['Leg_Right', 'Knee_Right', Math.PI, 1, 'Toe_2_Right_2']], amp: 0.42, ampRun: 0.8, knee: 0.55, reach: 1.0, walkV: 2.4, maxRate: 21,
      bob: 0.03, bobRun: 0.07, roll: 0.07, vmax: 8, arms: [['Shoulder_Left', 'Elbow_Left', Math.PI], ['Shoulder_Right', 'Elbow_Right', 0]], armAmp: 0.42, elbow: 0.45, spine: ['Spine2_03'], twist: 0.12 },
    procAtk: { L: ['Shoulder_Left', 'Elbow_Left'], R: ['Shoulder_Right', 'Elbow_Right'] },
    tint: [0xffffff, 0xf0e8ff, 0xe2d6ff, 0xd4c4ff], eyeColor: 0xd080ff, aura: 0xb070ff,
  },
  // Gato das Sombras → Cão Infernal (Hell Hound de Mehrus, CC BY). Passo e rugido do modelo; a mordida é por código.
  gato: {
    file: 'art/pets/cao.json',
    names: [null, null, null, 'Cérbero das Sombras'],
    head: 'Head_018', neck: 'Neck_017', jaw: 'MandibleDown', tail: 'Tail1_', walkMax: 7, height: 1.85, // 07/12: dono achou pequeno (era 1,35)
    gaitBody: { bob: 0.045, roll: 0.08, pitch: 0.04, nod: 0.14, twist: 0 }, // 07/12: corpo duro no passo → sobe, desce, rola e balança a cabeça
    clips: { idle: 'IddleBreathing', walk: 'Walk', howl: 'Roar' },
    legs: [['frontleg2_l', 'frontleg3_l', 'frontfeet_l', 'frontfeet_l_end'], ['frontleg2_r', 'frontleg3_r', 'frontfeet_r', 'frontfeet_r_end'],
      ['backleg2_l', 'backleg3_l', 'backfeet_l', 'backfeet_l_end'], ['backleg2_r', 'backleg3_r', 'backfeet_r', 'backfeet_r_end']],
    sway: { tail: ['Tail2_', 'Tail3_', 'Tail4_', 'Tail5_'], amp: 0.07 },
    tint: [0xffffff, 0xeae4f4, 0xd8cef0, 0xc6b8ec], emi: { Material: [0x9a4dff, [0.3, 0.6, 1.0, 1.6]], Other: [0x9a4dff, [0.3, 0.6, 1.0, 1.6]] }, eyeColor: 0xb070ff, aura: 0x9a4dff,
  },
  // Louva-a-deus Duelista → Raptor Duelista (PBR Velociraptor de Ferocious Industries, CC BY): 9 animações do modelo.
  louva: {
    file: 'art/pets/raptor.json',
    names: [null, null, null, 'Raptor Mestre-de-Lâminas'],
    head: 'Head_09', neck: 'Neck_2', jaw: null, tail: 'Tail_6', height: 1.45, inPlace: ['Root_02'],
    clips: { idle: 'Idle_01', walk: 'Walk', trot: 'Jog', run: 'Sprint', attack: 'Bite_01', attack2: 'Bite_02', leap: 'Leap_01', howl: 'Roar_01', hit: 'Hurt_01' },
    legs: [['UpperLegL', 'LowerLegL', 'AnkleL', 'MiddleToe2L_end'], ['UpperLegR', 'LowerLegR', 'AnkleR', 'MiddleToe2R_end']],
    tint: [0xffffff, 0xf2ecd8, 0xe6dcc0, 0xdacca8], eyeColor: 0xffe27a, aura: 0xffe27a,
  },
  // Porco-espinho Atirador → Naja Atiradora (cobra de Imagigoo, CC BY): cospe veneno. Uma animação longa: trechos de
  // capelo erguido (parada) e de bote; desliza balançando o corpo por código.
  ourico: {
    file: 'art/pets/naja.json',
    names: [null, null, null, 'Naja Rainha'],
    // 07/12 (dono: "anda enrolada e fica esticada depois de atacar"): o modelo tem 2 esqueletos com os mesmos nomes e só o
    // segundo (Armature.001) mexe a malha → rigRoot. Não havia passo: o ataque ficava parado na última pose enquanto ela andava.
    // Agora anda deitada (trecho 33,75–37,5 s) e rasteja em ondas por código; parada fica de capelo erguido.
    head: 'BN_Head_01', neck: 'BN__Neck_02', jaw: 'BN_Mouth_01', tail: 'BN_Tail_07', ik: false, noLeap: true, walkMax: 6, height: 1.3, center: true,
    rigRoot: 'Armature001', yawClip: 'walk',
    clips: {}, sub: { idle: ['Animation', 14.067, 15.1], walk: ['Animation', 33.75, 37.5], attack: ['Animation', 15.0, 15.55] /* só o empinar de boca aberta (cuspe); o bote longo atravessava a sala */ },
    legs: [],
    pingPong: ['idle', 'walk'], stopDelay: 0.7, noLean: true,
    slither: { hips: 'Hips2', front: ['BN_Spine_01', 'BN_Spine_02', 'BN_Spine_03', 'BN__Neck_01', 'BN__Neck_02', 'BN_Head_01'], back: ['BN_Tail_01', 'BN_Tail_02', 'BN_Tail_03', 'BN_Tail_04', 'BN_Tail_05', 'BN_Tail_06', 'BN_Tail_07'],
      amp: 0.07, wave: 0.6 },
    tint: [0xffffff, 0xe4e8d8, 0xccd4b8, 0xb4c0a0], emi: { Material_1: [0x6aff2a, [0, 0.15, 0.25, 0.4]] }, eyeColor: 0x9aff4a, aura: 0x9aff4a,
  },
};
const DEF_H = 1.45; // altura (orelhas) no tamanho 1 → Filhote 0,9 · Jovem 1,23 · Ápice 1,9 (lobo)
const loaded = {};

// Carrega o modelo de um pet só quando ele aparece (ovo no ninho / pet chocado): o jogo abre mais leve.
export function requestPetModel(id) {
  const M = MODELS[id];
  if (!M || loaded[id]) return;
  loaded[id] = { pending: true };
  loadEmbedded(M.file).then((g) => { loaded[id] = prepare(g, M); })
    .catch((e) => { console.warn('pet glb', id, e); loaded[id] = null; });
}
export function preloadPetModels(ids = []) { for (const id of ids) requestPetModel(id); }
export const glbCfg = (id) => MODELS[id];
// O Artifact bloqueia endereços "data:" (o GLTFLoader buscaria o bloco binário embutido assim e falharia em
// silêncio: o pet ficava com o modelo antigo feito por código). Então o .json é lido aqui, o binário em base64
// vira bytes e o modelo é remontado como um GLB em memória (igual ao assets.js faz com os pacotes do jogo).
export async function loadEmbedded(url) {
  const doc = await (await fetch(url)).json();
  let bin = new Uint8Array(0);
  const b0 = doc.buffers && doc.buffers[0];
  if (b0 && b0.uri && b0.uri.startsWith('data:')) {
    const raw = atob(b0.uri.slice(b0.uri.indexOf(',') + 1));
    bin = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
    delete b0.uri;
  }
  const json = new TextEncoder().encode(JSON.stringify(doc));
  const pad4 = (n) => (n + 3) & ~3;
  const jl = pad4(json.length), bl = pad4(bin.length);
  const total = 12 + 8 + jl + (bin.length ? 8 + bl : 0);
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true);
  out.set(json, 20); out.fill(0x20, 20 + json.length, 20 + jl);
  if (bin.length) { const o = 20 + jl; dv.setUint32(o, bl, true); dv.setUint32(o + 4, 0x004e4942, true); out.set(bin, o + 8); }
  return new GLTFLoader().parseAsync(out.buffer, '');
}
export function hasPetModel(id) { return !!(loaded[id] && loaded[id].scene); }
export function petGround(id) { return loaded[id] && loaded[id].ground; }
// Velocidade máxima natural (galope um pouco acelerado): o pet não corre mais rápido do que as patas mostram.
export function glbMaxSpeed(p) { const G = petGround(p.id), C = MODELS[p.id] || {}; return G && G.run ? G.run * p.scale * 1.9 : G && G.walk ? Math.max(G.walk * 3.5, C.walkMax || 0) * p.scale : 99; }
// Velocidade que o pet pode ter sem patinar: entre o passo mais rápido e o galope mais lento não existe andar
// bonito, então a velocidade "pula" para um dos dois (perto = passo, longe = galope).
export function glbGaitSpeed(p, v) {
  const C0 = MODELS[p.id]; if (C0 && C0.procWalk && C0.procWalk.vmax) return Math.min(v, C0.procWalk.vmax * Math.max(0.6, p.scale)); // 07/12: pernas por código: além disso desliza
  const G = petGround(p.id); if (!G || !G.walk) return v;
  if (!G.run) { const C = MODELS[p.id] || {}; return Math.min(v, Math.max(G.walk * 3.5, C.walkMax || 0) * Math.max(0.3, p.scale)); } // só tem passo (draco, escorpião, golem): passo apressado
  const sc = Math.max(0.3, p.scale), wMax = G.walk * sc * 2.0, rMin = G.run * sc * 0.6;
  if (v <= wMax || v >= rMin) return Math.min(v, G.run * sc * 1.9);
  return v < (wMax + rMin) * 0.5 ? wMax : rMin;
}

// Pose de ligação. O skeleton.pose() do three trata o osso-raiz como se o pai não tivesse escala; nos modelos do
// Sketchfab o pai tem (cm → m), e o modelo encolhia 100×. Aqui cada osso usa a matriz real do pai.
const _pm = new THREE.Matrix4(), _wm = new THREE.Matrix4();
function bindPose(sk) {
  sk.bones.forEach((b, i) => {
    _wm.copy(sk.boneInverses[i]).invert();
    b.parent.updateWorldMatrix(true, false);
    _pm.copy(b.parent.matrixWorld).invert().multiply(_wm);
    _pm.decompose(b.position, b.quaternion, b.scale);
    b.updateMatrixWorld(true);
  });
}
// Animação que anda de verdade (urso): tira a deriva em linha reta da posição dos ossos-raiz (o balanço fica).
function inPlace(clip, bones) {
  for (const tr of clip.tracks) {
    if (!tr.name.endsWith('.position') || !bones.some((b) => tr.name.startsWith(b))) continue;
    const v = tr.values, T = tr.times, n = T.length; if (n < 2) continue;
    const t0 = T[0], t1 = T[n - 1], d = [v[(n - 1) * 3] - v[0], v[(n - 1) * 3 + 1] - v[1], v[(n - 1) * 3 + 2] - v[2]];
    for (let i = 0; i < n; i++) { const k = (T[i] - t0) / Math.max(1e-6, t1 - t0); for (let c = 0; c < 3; c++) v[i * 3 + c] -= d[c] * k; }
  }
}
// Recorta [t0, t1] de uma animação (amostrada a 30 quadros/s) num clipe novo que começa em 0.
function sliceClip(src, name, t0, t1, still) { // still: pose fixa (todos os quadros = t0)
  const fps = 30, n = Math.max(2, Math.round((t1 - t0) * fps) + 1);
  const tracks = src.tracks.map((tr) => {
    const it = tr.createInterpolant(), sz = tr.getValueSize();
    const times = new Float32Array(n), vals = new Float32Array(n * sz);
    for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * i / (n - 1); times[i] = t - t0; vals.set(it.evaluate(still ? t0 : t), i * sz); }
    return new tr.constructor(tr.name, times, vals);
  });
  return new THREE.AnimationClip(name, t1 - t0, tracks);
}
const findBone = (root, prefix) => { if (!prefix) return null; let r = null; root.traverse((o) => { if (!r && o.name.startsWith(prefix)) r = o; }); return r; };
// 07/12: rigRoot = nó do esqueleto que vale (a naja tem uma cópia morta do esqueleto, sem malha, com os mesmos nomes).
const rigOf = (root, cfg) => (cfg.rigRoot && findBone(root, cfg.rigRoot)) || root;

function prepare(g, cfg) {
  const scene = g.scene;
  const clips = {};
  for (const [k, n] of Object.entries(cfg.clips)) clips[k] = g.animations.find((a) => a.name === n || a.name.endsWith('|' + n));
  for (const [k, [n, t0, t1, still]] of Object.entries(cfg.sub || {})) { // trecho de uma animação longa (ex.: voo do corvo)
    const src = g.animations.find((a) => a.name === n || a.name.endsWith('|' + n));
    if (src) clips[k] = sliceClip(src, k, t0, t1, still);
  }
  if (cfg.inPlace) for (const c of Object.values(clips)) if (c) inPlace(c, cfg.inPlace); // tira o "andar para frente" embutido
  if (cfg.dropTracks) for (const c of Object.values(clips)) if (c) c.tracks = c.tracks.filter((tr) => !cfg.dropTracks.some((b) => tr.name.startsWith(b + '.'))); // nó que andava junto (o soco do gorila ia 3 m para frente)
  cfg.legs = cfg.legs.map((l) => l.slice()); // as pontas criadas aqui entram na cópia da config
  scene.updateMatrixWorld(true);
  const mixer = new THREE.AnimationMixer(scene);
  if (clips.idle) { mixer.clipAction(clips.idle).play(); mixer.setTime(0.1); }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  scene.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const RB = rigOf(scene, cfg);
  if (cfg.yawClip && clips[cfg.yawClip]) { mixer.stopAllAction(); mixer.clipAction(clips[cfg.yawClip]).play(); mixer.setTime(0.1); scene.updateMatrixWorld(true); } // frente medida na pose de andar (naja enrolada na parada)
  const hp = findBone(RB, cfg.head).getWorldPosition(new THREE.Vector3());
  const tb = cfg.tail && findBone(RB, cfg.tail);
  const tp = tb ? tb.getWorldPosition(new THREE.Vector3()) : null;
  mixer.stopAllAction();
  // gira para a cabeça ficar em +Z (frente do pet no jogo); modelo em pé (golem): frente fixa em cfg.yaw
  const yaw = cfg.yaw !== undefined ? cfg.yaw : -Math.atan2(hp.x - tp.x, hp.z - tp.z);
  const HEIGHT = cfg.height || DEF_H;
  // fit 'len' (aves de asas abertas): o tamanho vem do comprimento (bico à cauda) em vez da altura
  const sz = box.getSize(new THREE.Vector3());
  const norm = cfg.fit === 'len' ? HEIGHT / Math.max(sz.x, sz.z) : HEIGHT / sz.y;
  // Velocidade do chão de cada passada (u/s no tamanho 1): quanto a pata apoiada anda para trás.
  // pontas das patas que não têm osso: um ponto filho da canela, no vértice mais baixo que ela move
  const needTip = cfg.legs.some((l) => !l[3] && l[2]);
  if (needTip) scene.traverse((o) => { if (o.isSkinnedMesh) bindPose(o.skeleton); }); // só para achar a ponta das patas sem osso
  scene.updateMatrixWorld(true);
  for (const l of cfg.legs) {
    if (l[3]) continue;
    const bone = findBone(scene, l[2]); if (!bone) continue;
    let best = null;
    scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const bi = o.skeleton.bones.indexOf(bone); if (bi < 0) return;
      const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        let w = 0; for (let c = 0; c < 4; c++) if (si.getComponent(i, c) === bi) w += sw.getComponent(i, c);
        if (w < 0.6) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); // na pose de ligação o vértice fica onde a malha o desenha
        if (!best || v.y < best.y) best = v.clone();
      }
    });
    if (!best) continue;
    const tip = new THREE.Object3D(); tip.name = l[2] + '_tip';
    bone.add(tip); tip.position.copy(bone.worldToLocal(best.clone()));
    l[3] = tip.name;
  }
  scene.updateMatrixWorld(true);
  const tips = cfg.legs.map((l) => findBone(scene, l[3])).filter(Boolean);
  const ground = {};
  for (const n of ['walk', 'trot', 'run', 'creep']) {
    const clip = clips[n]; if (!clip) continue;
    const a = mixer.clipAction(clip); a.play();
    const N = 60, tr = tips.map(() => []);
    for (let i = 0; i <= N; i++) {
      mixer.setTime(clip.duration * i / N); scene.updateMatrixWorld(true);
      tips.forEach((pw, j) => tr[j].push(pw.getWorldPosition(new THREE.Vector3())));
    }
    a.stop();
    const span = box.max.y - box.min.y;
    let sum = 0, cnt = 0;
    for (const t of tr) {
      const minY = Math.min(...t.map((v) => v.y));
      for (let i = 1; i < t.length; i++) if (t[i].y < minY + span * 0.03 && t[i - 1].y < minY + span * 0.03) { const dd = Math.hypot(t[i].x - t[i - 1].x, t[i].z - t[i - 1].z); if (dd > 1e-5) { sum += dd; cnt++; } }
    }
    ground[n] = cnt ? (sum / cnt) / (clip.duration / N) * norm : 2;
  }
  mixer.stopAllAction();
  Object.assign(ground, cfg.groundFix || {}); // passada medida errada (patas presas por IK no modelo): valor visto no teste
  const mats = new Map();
  scene.traverse((o) => { if (o.isMesh) mats.set(o.material.name, o.material); });
  const ctr = box.getCenter(new THREE.Vector3()); // centro do modelo (no chão): a sombra e o anel ficam embaixo dele
  const cx = ctr.x * Math.cos(yaw) + ctr.z * Math.sin(yaw), cz = -ctr.x * Math.sin(yaw) + ctr.z * Math.cos(yaw);
  return { cfg, scene, clips, yaw, norm, minY: box.min.y, mats, tex: {}, ground, H: HEIGHT, cx: cx * norm, cz: cz * norm };
}

// Lobo Sombrio: o marrom do pelo vira cinza (claro o bastante para aparecer no chão do jogo), mais escuro a cada fase; olhos azul-gelo brilhando.
const LOOK = [
  { sat: 0.25, dark: 1.45, lift: 26, eye: 1.0 },
  { sat: 0.2, dark: 1.38, lift: 22, eye: 1.6 },
  { sat: 0.15, dark: 1.3, lift: 18, eye: 2.4 },
  { sat: 0.1, dark: 1.22, lift: 14, eye: 3.4 },
];
function recolor(src, stage, LK = LOOK) {
  const img = src.image, w = img.width, h = img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h), a = d.data, L = LK[stage];
  for (let i = 0; i < a.length; i += 4) {
    const r = a[i], gg = a[i + 1], b = a[i + 2], l = 0.3 * r + 0.59 * gg + 0.11 * b;
    a[i] = L.lift + (l + (r - l) * L.sat) * L.dark; a[i + 1] = L.lift + (l + (gg - l) * L.sat) * L.dark; a[i + 2] = L.lift * 1.1 + (l + (b - l) * L.sat) * L.dark * 1.06;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = src.flipY; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.anisotropy = 4;
  return t;
}
function stageTex(M, name, stage) {
  const k = name + stage;
  if (M.tex[k]) return M.tex[k];
  const m = M.mats.get(name);
  return (M.tex[k] = m && m.map ? recolor(m.map, stage, M.cfg.look || LOOK) : null);
}

// Monta o pet (mesmos campos que o pets.js usa do rig antigo: root, kind, fly, aura...).
export function buildPetGlb(id, stage, ghost, color) {
  const M = loaded[id], C = M.cfg;
  const model = SkeletonUtils.clone(M.scene);
  const L = LOOK[stage];
  const ghostMat = ghost ? new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, transparent: true, opacity: 0.45, depthWrite: false }) : null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.castShadow = !ghost && !o.material.alphaTest;
    if (ghost) { o.material = ghostMat; return; }
    const m = o.material.clone();
    if (C.body && C.body.includes(m.name)) { const t = stageTex(M, m.name, stage); if (t) m.map = t; m.roughness = 0.9; m.metalness = 0; }
    else if (C.colors && C.colors[m.name]) {
      m.color.setHex(C.colors[m.name][stage]); m.roughness = 0.85;
      const gl = C.glow && C.glow[m.name] && C.glow[m.name][stage]; // brilho elétrico fraco no pelo (fases altas)
      if (gl) { m.emissive = new THREE.Color(C.eyeColor); m.emissiveIntensity = gl; }
    }
    else if (m.name === C.eyes) { m.color.setHex(C.eyeColor || 0x9fdcff); m.emissive = new THREE.Color(C.eyeColor || 0x9fdcff); m.emissiveIntensity = L.eye; if (!m.emissiveMap && m.map) m.emissiveMap = m.map; }
    if (C.look && m.map) { const t = stageTex(M, m.name, stage); if (t) m.map = t; } // textura clareada/recolorida (corvo)
    if (C.tint && m.map) m.color.setHex(C.tint[stage]); // textura do artista com tom da fase
    if (C.emi && C.emi[m.name]) { // brilho (brasa, runas, gelo, veneno) mais forte a cada fase
      const [ec, ei, solid] = C.emi[m.name];
      if (solid) { m.map = null; m.color.setHex(ec); m.emissiveMap = null; } // núcleo de cor lisa que brilha (runas do golem)
      if (ei[stage] > 0) { m.emissive = new THREE.Color(ec); m.emissiveIntensity = ei[stage]; if (!solid && !m.emissiveMap && m.map) m.emissiveMap = m.map; }
    }
    if (C.metal) { m.metalness = C.metal[stage]; m.roughness = Math.min(m.roughness ?? 1, 1 - C.metal[stage] * 0.6); }
    if (C.noVC && C.noVC.includes(m.name)) m.vertexColors = false; // cor lisa no lugar da cor por vértice (bronze do pangolim)
    if (C.hide && C.hide.includes(m.name)) o.visible = false; // peça do modelo que não serve (olhos fora do lugar)
    o.material = m;
  });
  const HEIGHT = M.H;
  const inner = new THREE.Group();
  inner.add(model);
  inner.rotation.y = M.yaw;
  inner.scale.setScalar(M.norm);
  inner.position.y = -M.minY * M.norm;
  if (C.center) { inner.position.x = -M.cx; inner.position.z = -M.cz; } // modelo fora do centro (falcão): traz para cima da sombra
  const tilt = new THREE.Group(); // inclinação nas curvas e no bote (eixos do pet: X = lado, Z = frente)
  tilt.position.y = HEIGHT * 0.45; inner.position.y -= HEIGHT * 0.45;
  tilt.add(inner);
  const root = new THREE.Group();
  root.add(tilt);
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const [n, clip] of Object.entries(M.clips)) if (clip) act[n] = mixer.clipAction(clip);
  for (const n of ['attack', 'leap', 'hit']) if (act[n]) { act[n].setLoop(THREE.LoopOnce, 1); act[n].clampWhenFinished = true; }
  for (const n of C.pingPong || []) if (act[n]) act[n].setLoop(THREE.LoopPingPong, Infinity); // v263: trecho cortado do meio de uma animação longa não emenda (dava um pulo a cada volta)
  act.idle.play();
  const RB = rigOf(model, C), bone = (n) => findBone(RB, n);
  const rig = { kind: 'glb', glb: true, root, inner, tilt, mixer, act, cur: act.idle, fly: false, legs: [], tails: [], tail: [], wings: [], eyeGlows: [], spin: [],
    head: bone(C.head), jaw: bone(C.jaw), neck: bone(C.neck), ground: M.ground, H: HEIGHT, look: 0, jawOpen: 0, lean: 0, pitchHead: 0, shake: 0 };
  rig.rest = [rig.head, rig.jaw, rig.neck].filter(Boolean).map((b) => [b, b.quaternion.clone()]);
  rig.feet = C.legs.map((names) => { const bs = names.map(bone); return bs.every(Boolean) ? { chain: bs.slice(0, 3), tip: bs[3], lock: null, w: 0, base: null } : null; }).filter(Boolean);
  for (const f of rig.feet) for (const b of f.chain) rig.rest.push([b, b.quaternion.clone()]); // IK não acumula
  if (C.ik === false) rig.feet = [];
  if (C.procWalk) { const W = C.procWalk; rig.pw = { ...W, w: 0, ph: 0, legs: W.legs.map(([a, b, ph, ks, ft]) => ({ thigh: bone(a), knee: bone(b), ph, ks: ks ?? 1, foot: bone(ft) })), y0: rig.tilt.position.y };
    for (const L of rig.pw.legs) for (const b of [L.thigh, L.knee]) if (b) rig.rest.push([b, b.quaternion.clone()]);
    // 07/12: braços que balançam contra as pernas (corujurso) e tronco que gira e rola a cada passo
    rig.pw.arms = (W.arms || []).map(([a, b, ph]) => ({ sh: bone(a), el: bone(b), ph }));
    rig.pw.spineB = (W.spine || []).map(bone).filter(Boolean);
    for (const A of rig.pw.arms) for (const b of [A.sh, A.el]) if (b) rig.rest.push([b, b.quaternion.clone()]);
    for (const b of rig.pw.spineB) rig.rest.push([b, b.quaternion.clone()]); }
  if (C.gaitBody) rig.gb = { ...C.gaitBody, y0: rig.tilt.position.y, w: 0, spineB: (C.gaitBody.spine || []).map(bone).filter(Boolean) }; // 07/12: corpo que sobe, desce e rola no passo (cão)
  if (rig.gb) for (const b of rig.gb.spineB) rig.rest.push([b, b.quaternion.clone()]);
  if (C.slither) { const S = C.slither; rig.sl = { ...S, dist: 0, w: 0, trail: [], hips: bone(S.hips), front: S.front.map(bone).filter(Boolean), back: S.back.map(bone).filter(Boolean) }; // 07/12: naja rasteja seguindo o rastro
    for (const b of [...rig.sl.front, ...rig.sl.back]) rig.rest.push([b, b.quaternion.clone()]); }
  if (C.sway) { const W = C.sway; rig.sw = { ...W, ph: Math.random() * 6, tb: (W.tail || []).map(bone).filter(Boolean) }; for (const b of rig.sw.tb) rig.rest.push([b, b.quaternion.clone()]); }
  if (C.procAtk) { rig.pa = { L: C.procAtk.L.map(bone).filter(Boolean), R: C.procAtk.R.map(bone).filter(Boolean) }; for (const b of [...rig.pa.L, ...rig.pa.R]) rig.rest.push([b, b.quaternion.clone()]); }
  if (C.ball && !ghost) rig.ball = makeBall(C.ball, HEIGHT, stage, root);
  if (C.restAnim) { mixer.update(0); model.updateMatrixWorld(true); } // ossos só ficam no lugar com a animação aplicada (pangolim)
  if (C.fly) { rig.fly = true; rig.flyH = C.fly; rig.flyCur = C.fly; }
  if (C.flap) rig.flap = { L: C.flap.L.map(bone).filter(Boolean), R: C.flap.R.map(bone).filter(Boolean), amp: C.flap.amp, ph: Math.random() * 6 };
  if (rig.flap) for (const b of [...rig.flap.L, ...rig.flap.R]) rig.rest.push([b, b.quaternion.clone()]); // 06/12: sem isso o giro das asas acumulava (asas tortas, batendo errado)
  if (C.eyeBones && !ghost) addEyes(rig, C.eyeBones.map(bone).filter(Boolean), C.eyeColor, HEIGHT, stage, C.eyeAt);
  if (C.bulk && !ghost) rig.bulk = Object.entries(C.bulk).map(([n, k]) => [bone(n), k[stage]]).filter(([b, k]) => b && k !== 1).map(([b, k]) => [b, b.scale.clone(), k]);
  if (C.beast === 'touro' && !ghost) addBull(rig, stage, bone);
  else if (!ghost) addBeast(rig, id, stage, M, bone); // 06/12: enfeites por fase dos outros pets (petbeast.js)
  if (stage >= 3 && !ghost) addAura(rig, C.aura || 0x8a5cff, HEIGHT * 1.3);
  if (C.sparks && C.sparks[stage] && !ghost) addSparks(rig, C.spine.map(bone).filter(Boolean), C.sparks[stage], C.eyeColor);
  return rig;
}

// ---------- Touro de Guerra → Touro Demônio: enfeites presos aos ossos (seguem as animações) ----------
// Tudo é desenhado no espaço do pet (x = lado, y = alto, z = frente; medidas do modelo com 1,4 de altura) e preso ao osso.
const _pinM = new THREE.Matrix4();
function pinTo(rig, b, obj) { // obj desenhado em coordenadas do pet → filho do osso, no mesmo lugar
  if (!b) return;
  rig.root.updateMatrixWorld(true);
  obj.updateMatrix(); // a posição/giro/tamanho que o enfeite já tem valem no espaço do pet
  _pinM.copy(b.matrixWorld).invert().multiply(rig.root.matrixWorld).multiply(obj.matrix);
  _pinM.decompose(obj.position, obj.quaternion, obj.scale);
  b.add(obj);
}
// Chifre curvo e afinando: tubo ao longo de uma curva, cada anel encolhe até a ponta.
function hornGeo(pts, r0) {
  const curve = new THREE.CatmullRomCurve3(pts.map((v) => new THREE.Vector3(...v)));
  const seg = 18, rad = 8, g = new THREE.TubeGeometry(curve, seg, r0, rad, false);
  const pos = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, k = Math.max(0.04, 1 - Math.pow(t, 0.9) * 0.96);
    curve.getPointAt(t, c);
    for (let j = 0; j <= rad; j++) { const idx = i * (rad + 1) + j; v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c); pos.setXYZ(idx, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  return g;
}
function addBull(rig, stage, bone) {
  const S = stage, at = (...v) => v[Math.min(S, v.length - 1)];
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.6, metalness: o.m ?? 0, emissive: o.e || 0, emissiveIntensity: o.ei ?? 0 });
  const head = bone('Head'), neck2 = bone('Neck2'), neck1 = bone('Neck1');
  const hornM = std(at(0xe0d4b8, 0xcfc2a4, 0x6a6058, 0x1c1614), { r: 0.45, m: S >= 3 ? 0.2 : 0 });
  const tipM = S >= 3 ? std(0x3a0a04, { e: 0xff3a10, ei: 2.2 }) : S >= 2 ? std(0xb8b0a4, { r: 0.3, m: 0.7 }) : hornM;
  // Chifres: saem para o lado, sobem e apontam para a frente (cada fase maiores).
  const L = at(0.62, 0.78, 0.92, 1.12);
  for (const sx of [1, -1]) {
    const P = (x, y, z) => [sx * (0.26 + x * L), 1.32 + y * L, 1.26 + z * L];
    const pts = [P(0, 0, 0), P(0.22, 0.04, -0.06), P(0.44, 0.16, -0.02), P(0.56, 0.36, 0.14), P(0.52, 0.56, 0.36)];
    const h = new THREE.Mesh(hornGeo(pts, at(0.075, 0.085, 0.095, 0.115)), hornM); h.castShadow = true;
    pinTo(rig, head, h);
    // ponta de aço / brasa
    const tip = new THREE.Mesh(hornGeo([pts[3], [pts[3][0] * 0.98, (pts[3][1] + pts[4][1]) / 2, (pts[3][2] + pts[4][2]) / 2], pts[4]], 0.034), tipM);
    pinTo(rig, head, tip);
    if (S >= 1) { // anéis de ferro na base do chifre
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 14), std(0x8a8a92, { r: 0.35, m: 0.5 }));
      ring.position.set(...P(0.14, 0.02, -0.04)); ring.rotation.y = Math.PI / 2; pinTo(rig, head, ring);
      ring.rotateOnAxis(new THREE.Vector3(0, 1, 0), 0); // fica no lugar
    }
  }
  // Argola no focinho.
  if (S >= 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 18), std(S >= 3 ? 0xd8a848 : 0xa8a8b0, { r: 0.3, m: 0.55 }));
    ring.position.set(0, 0.85, 1.56); pinTo(rig, head, ring);
  }
  // Crina desgrenhada no pescoço e na corcunda (tufos escuros apontando para trás).
  if (S >= 1) {
    const mane = std(at(0, 0x3a2418, 0x2e1a12, 0x22100c), { r: 0.95 });
    const n = at(0, 7, 10, 14), cone = new THREE.ConeGeometry(1, 1, 5);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), z = 1.08 - t * 0.75, y = 1.22 - t * 0.05 + Math.sin(t * Math.PI) * 0.12;
      for (const sx of [-1, 0, 1]) {
        if (sx && (i % 2)) continue;
        const m = new THREE.Mesh(cone, mane);
        const len = (0.2 + Math.sin(t * Math.PI) * 0.16) * at(1, 0.9, 1.05, 1.3);
        m.scale.set(0.07, len, 0.07); m.position.set(sx * 0.1, y + 0.02, z);
        m.rotation.set(-1.15 - Math.random() * 0.25, 0, sx * 0.5 + (Math.random() - 0.5) * 0.3);
        pinTo(rig, t < 0.4 ? neck2 : neck1, m);
      }
    }
  }
  // Espinhos de osso no dorso (a corcunda até a cauda).
  const nSp = at(0, 0, 4, 6);
  if (nSp) {
    const spM = std(at(0, 0, 0xcfc4ac, 0x1e1612), { r: 0.5 }), baseM = S >= 3 ? std(0x4a0a04, { e: 0xff3a10, ei: 1.6 }) : spM;
    const spine = [['Torso3', 0.25, 1.28], ['Torso2', -0.03, 1.27], ['Torso', -0.45, 1.27], ['Back', -0.7, 1.29]].map(([n, z, y]) => [bone(n), z, y]);
    for (let i = 0; i < nSp; i++) {
      const t = i / (nSp - 1), z = 0.42 - t * 1.05, y = 1.3 - t * 0.04;
      const b = spine.reduce((a, c) => (Math.abs(c[1] - z) < Math.abs(a[1] - z) ? c : a))[0];
      const len = (0.3 - t * 0.12) * at(1, 1, 1, 1.35);
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, len, 6), spM); sp.position.set(0, y + len * 0.42, z); sp.rotation.x = -0.45; sp.castShadow = true;
      pinTo(rig, b, sp);
      if (S >= 3) { const g = new THREE.Mesh(new THREE.ConeGeometry(0.066, len * 0.3, 6), baseM); g.position.set(0, y + len * 0.12, z + 0.04); g.rotation.x = -0.45; pinTo(rig, b, g); }
    }
  }
  // Coleira de ferro com cravos na base do pescoço (Adulto e Ápice).
  if (S >= 2) {
    const iron = std(S >= 3 ? 0x4a4a52 : 0x7a7c84, { r: 0.4, m: 0.5 }), stud = std(0xd0d0d8, { r: 0.3, m: 0.5 });
    const n1 = bone('Neck1');
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 8, 20), iron);
    col.position.set(0, 1.0, 0.66); col.scale.set(0.95, 1.15, 1.6); col.castShadow = true;
    pinTo(rig, n1, col);
    const nS = at(0, 0, 6, 8);
    for (let k = 0; k < nS; k++) {
      const a2 = Math.PI * (0.15 + 0.7 * k / (nS - 1)); // só a metade de cima
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 6), stud);
      c.position.set(Math.cos(a2) * 0.35, 1.0 + Math.sin(a2) * 0.4, 0.66);
      c.rotation.z = a2 - Math.PI / 2; pinTo(rig, n1, c);
    }
  }
  // Ápice: fumaça e brasas saindo das narinas de tempos em tempos (pets.js não precisa saber).
  if (S >= 3) {
    const marks = [-1, 1].map((sx) => { const o = new THREE.Object3D(); o.position.set(sx * 0.05, 0.93, 1.56); pinTo(rig, head, o); return o; });
    rig.puffs = { marks, list: [], t: 0.5 };
  }
}
function updatePuffs(p, r, dt) {
  const U = r.puffs; if (!U) return;
  U.t -= dt;
  if (U.t <= 0 && p.group.visible) {
    U.t = (r.move ? 0.35 : 1.4) + Math.random() * 0.6;
    r.root.updateWorldMatrix(true, false);
    const inv = _m4.copy(r.root.matrixWorld).invert();
    for (const m of U.marks) for (let k = 0; k < 2; k++) {
      const ember = k === 1;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex(), color: ember ? 0xff5a1a : 0x3a3030, transparent: true, opacity: ember ? 0.9 : 0.55, blending: ember ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
      m.getWorldPosition(s.position).applyMatrix4(inv);
      s.scale.setScalar(ember ? 0.12 : 0.22); s.renderOrder = 5;
      r.root.add(s);
      U.list.push({ s, age: 0, life: ember ? 0.5 : 0.9, vy: 0.5 + Math.random() * 0.3, vz: 0.6 + Math.random() * 0.4, vx: (Math.random() - 0.5) * 0.3, ember });
    }
  }
  for (let i = U.list.length - 1; i >= 0; i--) {
    const q = U.list[i]; q.age += dt;
    const k = q.age / q.life;
    if (k >= 1) { r.root.remove(q.s); q.s.material.dispose(); U.list.splice(i, 1); continue; }
    q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt;
    q.s.scale.setScalar((q.ember ? 0.12 : 0.22) * (1 + k * (q.ember ? 0.2 : 2.2)));
    q.s.material.opacity = (q.ember ? 0.9 : 0.55) * (1 - k);
  }
}

// Olhos que brilham (modelos com osso de olho/pálpebra): um pontinho de luz preso ao osso, mais forte a cada fase.
// Bola de escamas (pangolim rolando): escamas de bronze em volta de um núcleo, cristais roxos e espinhos nas fases altas.
function makeBall(B, H, stage, root) {
  const R = H * 0.5, g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const bronze = new THREE.MeshStandardMaterial({ color: B.color, roughness: 0.45, metalness: 0.6, flatShading: true });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 0.86, 1), bronze); core.castShadow = true; spin.add(core);
  const scale = new THREE.SphereGeometry(R * 0.32, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const n = 26;
  for (let i = 0; i < n; i++) { // escamas espalhadas pela esfera (espiral de Fibonacci), viradas para fora
    const y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const m = new THREE.Mesh(scale, bronze); m.position.copy(d).multiplyScalar(R * 0.8); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); m.scale.set(1, 0.45, 1.2); spin.add(m);
  }
  const gem = new THREE.MeshStandardMaterial({ color: B.gem, emissive: B.gem, emissiveIntensity: 0.6 + stage * 0.4, roughness: 0.2, flatShading: true });
  const sp = new THREE.ConeGeometry(R * 0.09, R * 0.55, 5), ns = [3, 5, 7, 9][stage];
  for (let i = 0; i < ns; i++) { const y = 1 - (i + 0.5) / ns * 2, rr = Math.sqrt(1 - y * y), a = i * 2.39996 + 1, d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    const c = new THREE.Mesh(sp, gem); c.position.copy(d).multiplyScalar(R * 1.02); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); spin.add(c); }
  g.position.y = R; g.visible = false; g.userData = { spin, R };
  root.add(g);
  return g;
}
function addEyes(rig, bones, color, H, stage, from) {
  if (from && stage < from[stage]) return;
  rig.root.updateMatrixWorld(true);
  const ws = new THREE.Vector3();
  for (const b of bones) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex(), color, transparent: true, opacity: 0.55 + stage * 0.15, blending: THREE.AdditiveBlending, depthWrite: false }));
    b.getWorldScale(ws);
    s.scale.setScalar(H * (0.05 + stage * 0.012) / Math.max(1e-6, ws.x));
    s.renderOrder = 6; b.add(s);
  }
}
function addAura(rig, color, h) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  g.add(ring);
  const motes = [], tex = moteTex();
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(0.35); s.userData.ph = Math.random(); s.userData.a = Math.random() * 6.28; g.add(s); motes.push(s);
  }
  g.userData = { ring, motes, h };
  rig.root.add(g);
  rig.aura = g;
}
// Faíscas elétricas (Raposa-Trovão): pequenos raios que estalam entre pontos do corpo e da cauda, redesenhados
// várias vezes por segundo; mais raios a cada fase.
function addSparks(rig, bones, n, color) {
  if (bones.length < 2) return;
  const arcs = [];
  for (let i = 0; i < n; i++) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    line.frustumCulled = false; line.renderOrder = 5;
    const geo2 = new THREE.BufferGeometry(); geo2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
    const glow = new THREE.Line(geo2, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.frustumCulled = false;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteTex(), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    rig.root.add(line, glow, halo); // filhos do pet: somem junto com ele
    arcs.push({ line, glow, halo, t: Math.random() * 0.3, life: 0 });
  }
  rig.sparks = { bones, arcs, color };
}
const _m4 = new THREE.Matrix4(), _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _sp = new THREE.Vector3();
function updateSparks(p, r, dt) {
  const S = r.sparks; if (!S) return;
  const H = r.H; // pontos no espaço do próprio pet (já escalado)
  r.root.updateWorldMatrix(true, false);
  const inv = _m4.copy(r.root.matrixWorld).invert();
  for (const a of S.arcs) {
    a.t -= dt; a.life -= dt;
    if (a.t <= 0) {
      a.t = 0.08 + Math.random() * 0.35; a.life = 0.06 + Math.random() * 0.07;
      const i = Math.floor(Math.random() * S.bones.length);
      const j = Math.min(S.bones.length - 1, i + 1 + Math.floor(Math.random() * 2));
      S.bones[i].getWorldPosition(_s1).applyMatrix4(inv); S.bones[j === i ? 0 : j].getWorldPosition(_s2).applyMatrix4(inv);
      const pos = a.line.geometry.attributes.position;
      for (let k = 0; k < 7; k++) {
        _sp.lerpVectors(_s1, _s2, k / 6);
        const jit = k === 0 || k === 6 ? 0.25 : 1;
        _sp.x += (Math.random() - 0.5) * 0.28 * H * jit; _sp.y += (Math.random() - 0.3) * 0.22 * H * jit; _sp.z += (Math.random() - 0.5) * 0.28 * H * jit;
        pos.setXYZ(k, _sp.x, _sp.y, _sp.z);
        a.glow.geometry.attributes.position.setXYZ(k, _sp.x + 0.012 * H, _sp.y + 0.012 * H, _sp.z);
        if (k === 3) a.halo.position.copy(_sp);
      }
      pos.needsUpdate = true; a.glow.geometry.attributes.position.needsUpdate = true;
      a.halo.scale.setScalar(H * (0.35 + Math.random() * 0.25));
    }
    const on = a.life > 0 && p.group.visible ? 1 : 0;
    a.line.material.opacity = on; a.glow.material.opacity = on; a.halo.material.opacity = on * 0.75;
  }
}
let mote = null;
function moteTex() {
  if (mote) return mote;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (mote = new THREE.CanvasTexture(c));
}

// Animação: parado / andar / trote / galope com a velocidade da animação igual à do chão (patas não patinam);
// golpes com deslocamento de verdade (o pets.js faz o bote: p.pounce); camada por código por cima:
// cabeça olha para o alvo, mandíbula abre na mordida, corpo inclina nas curvas e no salto.

// ======================= ANIMAÇÃO =======================
// Locomoção: parado / passo / espreita (perto de inimigos) / galope, com a animação no ritmo exato do chão.
// Golpes (o pets.js faz o deslocamento, p.pounce): "leap" = salto mordendo (pose de galope esticada no ar);
// "claw" = bote curto mordendo (corpo avança, pescoço estica, mandíbula fecha e chacoalha); "howl" = cabeça para o alto.
function fadeTo(r, a, t = 0.18) {
  if (!a || r.cur === a) return;
  a.reset().setEffectiveWeight(1).play();
  r.cur.crossFadeTo(a, t, false);
  r.cur = a;
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _ax = new THREE.Vector3(), _side = new THREE.Vector3(), _fw = new THREE.Vector3();
function rotWorld(bone, axis, ang) { // gira o osso em torno de um eixo do mundo (não depende dos eixos do osso)
  if (!bone || !ang) return;
  bone.parent.getWorldQuaternion(_q2);
  _q.setFromAxisAngle(axis, ang);
  bone.quaternion.premultiply(_q2.clone().invert().multiply(_q).multiply(_q2));
}
// 07/12: mede o passo das pernas por código: gira a coxa (e o joelho) para a frente e para trás e vê quanto a ponta do pé anda.
function calSweep(p, r, W) {
  const L = W.legs.find((l) => l.foot && l.thigh) || W.legs[0], ft = L.foot || L.knee;
  const q1 = L.thigh.quaternion.clone(), q2 = L.knee ? L.knee.quaternion.clone() : null;
  const f = p.group.rotation.y; _side.set(Math.cos(f), 0, -Math.sin(f)); _fw.set(Math.sin(f), 0, Math.cos(f));
  const at = (s1) => {
    L.thigh.quaternion.copy(q1); if (q2) L.knee.quaternion.copy(q2);
    p.group.updateMatrixWorld(true); rotWorld(L.thigh, _side, -s1 * W.amp);
    if (L.knee) { L.thigh.updateMatrixWorld(true); rotWorld(L.knee, _side, L.ks * W.knee * 0.3); }
    L.thigh.updateMatrixWorld(true); return ft.getWorldPosition(new THREE.Vector3()).dot(_fw);
  };
  const d = Math.abs(at(1) - at(-1));
  L.thigh.quaternion.copy(q1); if (q2) L.knee.quaternion.copy(q2); p.group.updateMatrixWorld(true);
  return Math.max(0.05, d / Math.max(0.01, r.root.scale.y));
}
export function animateGlb(p, dt) {
  const r = p.rig, A = r.act, G = r.ground || {}, C = MODELS[p.id] || {};
  const lx = p._lx ?? p.position.x, lz = p._lz ?? p.position.z;
  const sp = dt > 0 ? Math.hypot(p.position.x - lx, p.position.z - lz) / dt : 0;
  p._lx = p.position.x; p._lz = p.position.z;
  p.spd = (p.spd || 0) + (Math.min(sp, 40) - (p.spd || 0)) * Math.min(1, dt * 12);
  const sc = Math.max(0.3, p.scale);
  // golpe novo?
  const atkNew = p.atkT > 0 && !(r.lastAtk > 0) ? p.atkKind : null;
  r.lastAtk = p.atkT;
  if (atkNew) {
    r.move = atkNew === 'howl' || atkNew === 'breath' ? 'howl' : atkNew === 'leap' ? 'leap' : 'snap';
    r.moveT = 0; r.moveDur = r.move === 'howl' ? 1.1 : r.move === 'leap' ? 0.5 : 0.55;
    if (r.move === 'leap') {
      if (A.leap) { A.leap.timeScale = A.leap.getClip().duration / 0.55; fadeTo(r, A.leap, 0.05); r.moveDur = 0.55; } // salto do próprio modelo, no tempo do bote
      else if (A.run) { fadeTo(r, A.run, 0.06); A.run.time = A.run.getClip().duration * 0.02; A.run.timeScale = 0.35; }
    } else if (r.move === 'snap' && A.attack) {
      const heavy = atkNew === 'slam' && A.slam;
      const a = heavy ? A.slam : A.attack2 && Math.random() < 0.4 ? A.attack2 : A.attack;
      const dur = Math.min(heavy ? 1.0 : 0.75, a.getClip().duration); // golpes longos do modelo ficam mais rápidos
      a.timeScale = a.getClip().duration / dur; fadeTo(r, a, 0.06); r.moveDur = dur; r.atkAct = a;
    } else if (r.move === 'howl' && A.howl) { const d = Math.min(1.4, A.howl.getClip().duration); A.howl.timeScale = A.howl.getClip().duration / d; fadeTo(r, A.howl, 0.1); r.moveDur = d; r.howlClip = true; }
  }
  if (r.move) { r.moveT += dt; if (r.moveT >= r.moveDur || (r.move === 'snap' && !p.pounce && r.moveT > 0.35 && p.spd > 2.5 * sc)) r.move = null; }
  const near = p.target && p.target.alive && Math.hypot(p.target.position.x - p.position.x, p.target.position.z - p.position.z) < 6;
  if (r.move !== 'leap') {
    const s = p.spd, gW = (G.walk || 1.5) * sc, gR = (G.run || 5) * sc, gC = (G.creep || 1.2) * sc;
    let loco, base;
    if ((r.move === 'snap' && A.attack) || (r.move === 'howl' && A.howl)) loco = null; // o golpe/rugido do próprio modelo está tocando
    else if (r.move === 'snap' || r.move === 'howl') loco = near && A.creep && r.move === 'snap' ? 'creep' : 'idle'; // golpe/uivo: pernas firmes
    else if (r.fly) loco = 'idle'; // aves: o voo é a animação parada (as asas batem por código)
    else if (!A.run && (p.dash || s > 0.25 * sc)) { loco = 'walk'; base = gW; } // só tem passo: o passo acelera
    else if (A.trot && !p.dash && s > gW * 2.15 && s < gR * 0.75) { loco = 'trot'; base = (G.trot || gR * 0.6) * sc; }
    else if (p.dash || s > gW * 2.15) { loco = 'run'; base = gR; }
    else if (s > 0.25 * sc) { if (near && A.creep) { loco = 'creep'; base = gC; } else { loco = 'walk'; base = gW; } }
    else loco = 'idle';
    r.stopT = loco === 'idle' && !r.move ? (r.stopT || 0) + dt : 0;
    if (loco === 'idle' && C.stopDelay && r.cur === A.walk && r.stopT < C.stopDelay) { loco = 'walk'; base = gW; } // v263: não fica trocando de pose a cada paradinha
    const a = loco && A[loco];
    if (a) a.timeScale = base ? Math.min(A.run ? 2.4 : 3.5, Math.max(0.5, (p.dash ? Math.max(s, (A.run ? gR : gW * 3.5) * 1.4) : s) / base)) : (loco === 'creep' ? 0.6 : r.fly ? 1 + Math.min(1, s / 8) * 0.6 : 1);
    if (a) fadeTo(r, a, loco === 'idle' ? 0.3 : 0.2);
  }
  for (const [b, q] of r.rest) b.quaternion.copy(q); // a camada por código não acumula em ossos sem animação
  if (r.bulk) for (const [b, s0] of r.bulk) b.scale.copy(s0);
  r.mixer.update(dt);
  if (r.bulk) for (const [b, , k] of r.bulk) b.scale.multiplyScalar(k); // corpo mais musculoso (corcunda do touro)
  // ---- camada por código ----
  const t = p.time += dt;
  const turn = wrapA(p.facing - p.group.rotation.y);
  p.group.rotation.y += turn * Math.min(1, dt * (p.pounce ? 10 : 7));
  if (r.fly) { // ave: altura de voo com um leve sobe-e-desce; mergulha no ataque
    const dive = r.move ? Math.sin(Math.min(1, r.moveT / r.moveDur) * Math.PI) * 0.45 : 0;
    r.flyCur += ((r.flyH - dive) * Math.min(1.3, 0.75 + p.scale * 0.4) - r.flyCur) * Math.min(1, dt * 5);
    p.group.position.y = (p.lift || 0) + r.flyCur + Math.sin(t * 2.2 + 1) * 0.08 * r.flyH;
  } else p.group.position.y = p.lift || 0;
  p.group.updateMatrixWorld(true);
  const f = p.group.rotation.y;
  _side.set(Math.cos(f), 0, -Math.sin(f)); // eixo "lado" do pet: girar + abaixa o focinho
  // corpo: inclina para dentro das curvas; no bote empina e depois mergulha
  const leanWant = Math.max(-0.2, Math.min(0.2, -turn * Math.min(1, p.spd / (4 * sc)) * 0.5));
  r.lean += (leanWant - r.lean) * Math.min(1, dt * 6);
  r.tilt.rotation.z = C.noLean ? 0 : r.lean;
  const P = p.pounce, k = r.move ? r.moveT / r.moveDur : 0;
  let pitchWant = 0, headPitch = 0, jaw = 0, shake = 0, thrust = 0;
  if (r.move === 'leap' && !A.leap) { pitchWant = P ? -Math.sin(Math.min(1, P.t / P.dur) * Math.PI) * 0.22 + (P.t / P.dur > 0.7 ? 0.12 : 0) : 0.1; headPitch = -0.15 + k * 0.35; jaw = k < 0.65 ? 0.7 : 0.7 * Math.max(0, 1 - (k - 0.65) / 0.12); }
  else if (r.move === 'snap' && !A.attack) { // bote curto (modelo sem animação de ataque): abaixa, estica o pescoço, abocanha e chacoalha
    pitchWant = k < 0.2 ? -0.08 * (k / 0.2) : k < 0.4 ? 0.22 : 0.22 * Math.max(0, 1 - (k - 0.4) / 0.45); // encolhe e dá o bote
    thrust = k < 0.2 ? -0.1 * (k / 0.2) : k < 0.4 ? 0.38 : 0.38 * Math.max(0, 1 - (k - 0.4) / 0.4);
    headPitch = k < 0.2 ? -0.35 * (k / 0.2) : k < 0.45 ? 0.3 : 0.3 * Math.max(0, 1 - (k - 0.45) / 0.4);
    jaw = k < 0.3 ? 0.9 * (k / 0.3) : k < 0.42 ? 0.9 * (1 - (k - 0.3) / 0.12) : 0;
    shake = k > 0.5 && k < 0.85 ? Math.sin((k - 0.5) * 60) * 0.22 * (1 - (k - 0.5) / 0.35) : 0;
  } else if (r.move === 'howl') { // uivo: focinho para o alto e boca aberta
    const u = Math.sin(Math.min(1, k * 1.15) * Math.PI);
    headPitch = -1.0 * u; jaw = 0.55 * u; pitchWant = 0.05 * u;
  }
  r.tilt.rotation.x += (pitchWant - r.tilt.rotation.x) * Math.min(1, dt * 14);
  r.tilt.position.z += (thrust * r.H - r.tilt.position.z) * Math.min(1, dt * 22); // corpo avança no bote (as patas ficam presas)
  r.pitchHead += (headPitch - r.pitchHead) * Math.min(1, dt * 16);
  r.jawOpen += (jaw - r.jawOpen) * Math.min(1, dt * (jaw > r.jawOpen ? 20 : 35));
  // cabeça vira para o alvo (até ~40°), suave
  let lookWant = 0;
  if (p.target && p.target.alive) lookWant = Math.max(-0.7, Math.min(0.7, wrapA(Math.atan2(p.target.position.x - p.position.x, p.target.position.z - p.position.z) - f)));
  r.look += (lookWant - r.look) * Math.min(1, dt * 6);
  _ax.set(0, 1, 0);
  if (r.neck) { rotWorld(r.neck, _ax, r.look * 0.4 + shake * 0.5); rotWorld(r.neck, _side, r.pitchHead * 0.5); }
  if (r.head) { r.head.updateWorldMatrix(true, false); rotWorld(r.head, _ax, r.look * 0.6 + shake); rotWorld(r.head, _side, r.pitchHead * 0.5); }
  if (r.jaw && r.jawOpen > 0.01) { r.jaw.updateWorldMatrix(true, false); rotWorld(r.jaw, _side, r.jawOpen); }
  if (r.flap) { // corvo: bate as asas (mais rápido correndo e no ataque), com pausas curtas de planeio
    const F = r.flap, fast = Math.min(1, p.spd / (6 * sc)) + (r.move ? 0.8 : 0);
    F.ph += dt * (8 + fast * 6);
    const glide = r.move || fast > 0.3 ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(t * 0.9));
    const a = Math.sin(F.ph) * F.amp * glide, b2 = Math.sin(F.ph - 0.9) * F.amp * 0.6 * glide;
    _fw.set(Math.sin(f), 0, Math.cos(f));
    if (F.L[0]) { F.L[0].updateWorldMatrix(true, false); rotWorld(F.L[0], _fw, a); }
    if (F.L[1]) { F.L[1].updateWorldMatrix(true, false); rotWorld(F.L[1], _fw, b2); }
    if (F.R[0]) { F.R[0].updateWorldMatrix(true, false); rotWorld(F.R[0], _fw, -a); }
    if (F.R[1]) { F.R[1].updateWorldMatrix(true, false); rotWorld(F.R[1], _fw, -b2); }
  }
  if (r.pw) { // pernas por código (modelo sem animação de andar): balançam no ritmo da distância andada
    const W = r.pw, want = r.move ? 0 : Math.min(1, p.spd / (1.0 * sc));
    W.w += (want - W.w) * Math.min(1, dt * 8);
    let amp = W.amp, bob = W.bob;
    if (W.auto) { // 07/12: passada medida pela altura do quadril → o pé apoiado anda para trás na velocidade do chão (não desliza)
      if (!W.sweep) W.sweep = calSweep(p, r, W); // quanto o pé anda (para trás) num passo, no tamanho 1
      const run = Math.max(0, Math.min(1, (p.spd / sc - W.walkV) / W.walkV)); // 0 = passo, 1 = corrida (passada maior e corpo no ar)
      amp = W.amp + (W.ampRun - W.amp) * run; bob = W.bob + (W.bobRun - W.bob) * run;
      const half = W.sweep * p.scale * Math.sin(amp) / Math.sin(W.amp) * W.reach; // meio ciclo = um passo
      W.ph += Math.min(Math.PI * Math.min(p.spd, 30) / half, W.maxRate) * dt;
    } else W.ph += Math.min(Math.min(p.spd, 30) / (W.stride * r.H * sc) * Math.PI, W.maxRate || 99) * dt;
    if (W.w > 0.01) {
      for (const L of W.legs) {
        let s1, c1;
        if (W.auto) { // 07/12: pé apoiado volta em linha reta e velocidade constante (seno deslizava nas pontas); pé no ar volta rápido e suave
          const x = ((W.ph + L.ph - Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          if (x < Math.PI) { s1 = 1 - 2 * x / Math.PI; c1 = 0; } else { const u = (x - Math.PI) / Math.PI, e = u * u * (3 - 2 * u); s1 = -1 + 2 * e; c1 = Math.sin(u * Math.PI); }
        } else { s1 = Math.sin(W.ph + L.ph); c1 = Math.cos(W.ph + L.ph); }
        if (L.thigh) { L.thigh.updateWorldMatrix(true, false); rotWorld(L.thigh, _side, -s1 * amp * W.w); }
        if (L.knee) { L.knee.updateWorldMatrix(true, false); rotWorld(L.knee, _side, L.ks * Math.max(0, c1) * W.knee * W.w * (amp / W.amp)); }
      }
      for (const A of W.arms) { // braços contra as pernas, cotovelo dobrado
        const s1 = Math.sin(W.ph + A.ph);
        if (A.sh) { A.sh.updateWorldMatrix(true, false); rotWorld(A.sh, _side, -s1 * W.armAmp * W.w); }
        if (A.el) { A.el.updateWorldMatrix(true, false); rotWorld(A.el, _side, -(0.5 + 0.5 * Math.max(0, s1)) * W.elbow * W.w); }
      }
      _ax.set(0, 1, 0);
      W.spineB.forEach((b, i) => { b.updateWorldMatrix(true, false); rotWorld(b, _ax, Math.sin(W.ph) * (W.twist || 0) * W.w * (i ? -0.6 : 1)); }); // tronco gira com o passo
      r.tilt.rotation.z += Math.sin(W.ph) * (W.roll || 0) * W.w; // balança de um pé para o outro
    }
    r.tilt.position.y = W.y0 + Math.abs(Math.sin(W.ph)) * bob * r.H * W.w;
  }
  if (r.gb) { // 07/12: corpo vivo no passo (modelo com animação de andar dura): sobe e desce 2× por ciclo, rola e balança o pescoço
    const B = r.gb, a = r.cur, moving = !r.move && (a === A.walk || a === A.run || a === A.trot);
    B.w += ((moving ? Math.min(1, p.spd / (1.5 * sc)) : 0) - B.w) * Math.min(1, dt * 6);
    const ph = a && moving ? (a.time / a.getClip().duration) * Math.PI * 2 + (B.off || 0) : B.ph || 0; B.ph = ph;
    if (B.w > 0.01) {
      r.tilt.position.y = B.y0 + (Math.cos(ph * 2) * 0.5 + 0.5) * B.bob * r.H * B.w;
      r.tilt.rotation.z += Math.sin(ph) * B.roll * B.w;
      r.tilt.rotation.x += Math.sin(ph * 2 + 0.6) * (B.pitch || 0) * B.w;
      _ax.set(0, 1, 0);
      B.spineB.forEach((b, i) => { b.updateWorldMatrix(true, false); rotWorld(b, _ax, Math.sin(ph + i * 0.8) * B.twist * B.w); });
      if (r.neck) { r.neck.updateWorldMatrix(true, false); rotWorld(r.neck, _side, Math.sin(ph * 2 + 1.2) * B.nod * B.w); }
    } else r.tilt.position.y = B.y0;
  }
  if (r.sl) { // 07/12 (v263): naja rasteja de verdade — o corpo segue o rastro ondulado deixado pelo quadril (como cobra: nada desliza de lado)
    const S = r.sl, gp = p.group.position, up = _ax.set(0, 1, 0);
    S.w += ((r.cur === A.walk && !r.move ? 1 : 0) - S.w) * Math.min(1, dt * 5);
    if (!S.last) S.last = gp.clone();
    const dd = Math.hypot(gp.x - S.last.x, gp.z - S.last.z); S.last.copy(gp);
    if (dd < 3) S.dist += dd; else S.trail.length = 0; // teleporte: recomeça o rastro
    const ch = [...S.back], wp = (b) => b.getWorldPosition(new THREE.Vector3());
    p.group.updateMatrixWorld(true);
    if (!S.Lw) { let L = 0; for (let i = 1; i < ch.length; i++) L += wp(ch[i]).distanceTo(wp(ch[i - 1])); for (let i = 1; i < S.front.length; i++) L += wp(S.front[i]).distanceTo(wp(S.front[i - 1])); S.Lw = L / Math.max(0.01, r.root.scale.y); }
    const Lw = S.Lw * r.root.scale.y, lam = S.wave * Lw, A0 = S.amp * Lw;
    const wv = (x) => Math.sin(x / lam * Math.PI * 2) * A0;
    r.tilt.position.x = wv(S.dist) * S.w / Math.max(0.01, r.root.scale.x); // o quadril anda no caminho ondulado
    p.group.updateMatrixWorld(true);
    const Hp = wp(S.hips);
    const T = S.trail;
    if (!T.length || Math.hypot(Hp.x - T[0].x, Hp.z - T[0].z) > Lw * 0.03) { T.unshift({ x: Hp.x, z: Hp.z }); }
    else { T[0].x = Hp.x; T[0].z = Hp.z; }
    { let acc = 0; for (let i = 1; i < T.length; i++) { acc += Math.hypot(T[i].x - T[i - 1].x, T[i].z - T[i - 1].z); if (acc > Lw * 1.4) { T.length = i + 1; break; } } }
    const f = p.group.rotation.y, fx = Math.sin(f), fz = Math.cos(f), sx = Math.cos(f), sz = -Math.sin(f);
    const behind = (a) => { // ponto do rastro a uma distância "a" atrás do quadril
      let px = Hp.x, pz = Hp.z;
      for (let i = 1; i < T.length; i++) { const dx = T[i].x - px, dz = T[i].z - pz, d = Math.hypot(dx, dz); if (d >= a && d > 1e-6) return [px + dx / d * a, pz + dz / d * a]; a -= d; px = T[i].x; pz = T[i].z; }
      return [px - fx * a, pz - fz * a];
    };
    const ahead = (a) => { const o = (wv(S.dist + a) - wv(S.dist)) * S.w; return [Hp.x + fx * a + sx * o, Hp.z + fz * a + sz * o]; };
    const aim = (b, c, D) => { // gira o osso b em volta do eixo vertical para o filho c apontar para D
      const bp = wp(b), cp = wp(c), ux = cp.x - bp.x, uz = cp.z - bp.z, vx = D[0] - bp.x, vz = D[1] - bp.z;
      if (Math.hypot(ux, uz) < 1e-5 || Math.hypot(vx, vz) < 1e-5) return;
      rotWorld(b, up, Math.atan2(uz * vx - ux * vz, ux * vx + uz * vz) * S.w); b.updateMatrixWorld(true);
    };
    if (S.w > 0.01) {
      let arc = wp(ch[0]).distanceTo(Hp);
      for (let i = 0; i < ch.length - 1; i++) { const seg = wp(ch[i + 1]).distanceTo(wp(ch[i])); aim(ch[i], ch[i + 1], behind(arc + seg)); arc += seg; }
      const fr = S.front; arc = wp(fr[0]).distanceTo(Hp);
      for (let i = 0; i < fr.length - 2; i++) { const seg = wp(fr[i + 1]).distanceTo(wp(fr[i])); aim(fr[i], fr[i + 1], ahead(arc + seg)); arc += seg; }
    }
  }

  if (r.sw) { // 06/12: cauda que balança e pescoço que acompanha a passada (pangolim, pantera)
    const S = r.sw, mv = r.move ? 0 : Math.min(1, p.spd / (1.0 * sc));
    S.ph += dt * (1.6 + Math.min(p.spd, 12) / ((S.stride || 1.2) * r.H * sc) * Math.PI);
    if (r.neck && S.neck && mv > 0.05) { r.neck.updateWorldMatrix(true, false); rotWorld(r.neck, _side, Math.sin(S.ph * 2) * S.neck * mv); rotWorld(r.neck, _ax, Math.sin(S.ph) * S.neck * 0.8 * mv); }
    S.tb.forEach((b, i) => { b.updateWorldMatrix(true, false); rotWorld(b, _ax, Math.sin(S.ph - i * 0.7) * S.amp * (0.5 + mv)); });
  }
  if (r.pa && r.move === 'snap' && !A.attack) { // lâminas por código: ergue os dois braços e corta em X
    const u = k < 0.35 ? -1.4 * (k / 0.35) : k < 0.55 ? -1.4 + 2.0 * ((k - 0.35) / 0.2) : 0.6 * Math.max(0, 1 - (k - 0.55) / 0.45);
    const tw = k > 0.35 && k < 0.7 ? Math.sin((k - 0.35) / 0.35 * Math.PI) * 0.5 : 0;
    _fw.set(Math.sin(f), 0, Math.cos(f)); _ax.set(0, 1, 0);
    for (const [arr, sx] of [[r.pa.L, 1], [r.pa.R, -1]]) arr.forEach((b, i) => { b.updateWorldMatrix(true, false); rotWorld(b, _side, u * (i ? 0.7 : 1)); if (!i) rotWorld(b, _ax, sx * tw); });
  }
  if (r.ball) { // pangolim: vira uma bola de escamas rolando
    const B = r.ball;
    B.visible = !!p.rolling; r.inner.visible = !p.rolling;
    if (p.rolling) { B.userData.spin.rotation.x += Math.max(p.spd, 6) * dt / (B.userData.R * Math.max(0.3, p.scale)); }
  }
  footLock(p, r, dt);
  updateSparks(p, r, dt);
  updatePuffs(p, r, dt);
  updateBeast(p, r, dt);
  if (r.aura) {
    const U = r.aura.userData;
    r.aura.position.y = -p.group.position.y / Math.max(0.01, r.root.scale.y); // aves: o anel fica no chão, embaixo delas
    U.ring.rotation.z += dt * 0.8;
    U.ring.material.opacity = 0.35 + Math.sin(t * 2.5) * 0.15;
    for (const m of U.motes) {
      m.userData.ph = (m.userData.ph + dt * 0.35) % 1;
      const q = m.userData.ph;
      m.position.set(Math.cos(m.userData.a + t * 0.5) * 0.9, q * U.h, Math.sin(m.userData.a + t * 0.5) * 0.9);
      m.material.opacity = Math.sin(q * Math.PI) * 0.85;
    }
  }
  if (p.evoFx > 0) { const e = p.scale * (1 + Math.sin(p.evoFx * 20) * 0.08 * p.evoFx); r.root.scale.setScalar(e); if (p.evoFx - dt <= 0) r.root.scale.setScalar(p.scale); }
  p.shadow.visible = true;
  p.shadow.position.y = 0.02 - p.group.position.y;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Vector3(), _jp = new THREE.Vector3(), _ax2 = new THREE.Vector3();
function ccd(chain, tip, target, iters = 4) {
  for (let it = 0; it < iters; it++) {
    for (let j = chain.length - 1; j >= 0; j--) {
      const jb = chain[j];
      jb.getWorldPosition(_jp); tip.getWorldPosition(_e);
      _a.subVectors(_e, _jp); _b.subVectors(target, _jp);
      const la = _a.length(), lb = _b.length(); if (la < 1e-5 || lb < 1e-5) continue;
      _a.divideScalar(la); _b.divideScalar(lb);
      const ang = Math.acos(Math.max(-1, Math.min(1, _a.dot(_b))));
      if (ang < 0.002) continue;
      _ax2.crossVectors(_a, _b); if (_ax2.lengthSq() < 1e-10) continue; _ax2.normalize();
      rotWorld(jb, _ax2, Math.min(ang, 0.35));
      jb.updateMatrixWorld(true);
    }
  }
}
function footLock(p, r, dt) {
  if (!r.feet || !r.feet.length) return;
  p.group.updateMatrixWorld(true);
  const H = r.H * p.scale, gy = p.group.position.y;
  const air = (p.lift || 0) > 0.03 * H || p.rolling;
  for (const f of r.feet) {
    f.tip.getWorldPosition(_t);
    if (f.base === null) f.base = _t.y - gy; // altura da ponta da pata parada (a primeira leitura é a pose parada)
    f.base = Math.min(f.base, _t.y - gy + 0.001);
    const down = !air && _t.y - gy < f.base + 0.05 * H; // pata apoiada no chão nesta pose
    if (down && !f.lock) f.lock = _t.clone();
    if (f.lock) {
      const far = Math.hypot(f.lock.x - _t.x, f.lock.z - _t.z) > 0.32 * H; // a perna não alcança: pisa de novo
      if (!down || far) { f.lock = down ? _t.clone() : null; }
    }
    f.w += ((f.lock ? 1 : 0) - f.w) * Math.min(1, dt * (f.lock ? 30 : 14));
    if (f.w < 0.02 || !f.lock) { if (!f.lock) f.last = _t.clone(); continue; }
    const target = _e.copy(_t).lerp(_b.copy(f.lock), f.w);
    target.y = _t.y; // só segura no chão (x, z); a altura é da animação
    ccd(f.chain, f.tip, target.clone());
  }
}
function wrapA(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
export const __sparks = (p, r, dt) => updateSparks(p, r, dt);
export const __center = (id) => loaded[id] && [loaded[id].cx, loaded[id].cz, loaded[id].H];
