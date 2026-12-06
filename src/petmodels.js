// Os 18 pets (05/12, lista aprovada pelo dono): aparência de cada um nas 4 fases.
// 06/12: todos usam modelo de artista (petglb.js); o desenho por código abaixo só serve de reserva invisível enquanto o modelo carrega.
// Fases: 0 Filhote · 1 Jovem (sala 5) · 2 Adulto (sala 12) · 3 Ápice (sala 20). Cada fase cresce e ganha detalhes
// (espinhos, armadura, runas, chifres, chamas, aura). O comportamento e os poderes ficam no pets.js.
import { quad, bird, golem, scorpion, mantis } from './petparts.js';

const at = (s, ...v) => v[Math.min(s, v.length - 1)];
// Tamanho de cada fase (o modelo inteiro é escalado).
export const STAGE_SCALE = [1.32, 1.32, 1.32, 1.32]; // 05/12: todos já nascem no tamanho final (antes 0,62 · 0,85 · 1,08 · 1,32)

export const PET_SPECIES = {
  // ---------- Gerais ----------
  lobo: { name: 'Lobo Sombrio', weapon: null, color: 0x8a6cff, build: (s) => quad({
    len: 1.5, h: 0.62, w: 0.42, legL: at(s, 0.55, 0.7, 0.78, 0.84), legR: 0.1, head: at(s, 0.36, 0.33, 0.34, 0.36), snout: 0.95, snoutW: 0.5, neck: 0.3,
    color: at(s, 0x5a5a6e, 0x4a4a60, 0x3c3a52, 0x2e2a44), belly: 0x9a98b0, headColor: at(s, 0x5a5a6e, 0x4a4a60, 0x3c3a52, 0x2e2a44), thigh: 1.1,
    ears: 'pointy', eyes: at(s, 0xffd040, 0xffb020, 0xb48cff, 0xd0a0ff), slit: s >= 2, brow: s >= 1,
    mane: s >= 1 ? { color: at(s, 0, 0x1c1a26, 0x14121c, 0x2a1450), n: at(s, 0, 9, 12, 15), len: at(s, 0, 0.9, 1.15, 1.4), emi: s >= 3 ? 0x7a3cff : 0, ei: 1.4 } : null,
    spikes: s >= 2 ? { color: 0xd8d0c0, n: at(s, 0, 0, 5, 7), len: at(s, 0, 0, 0.45, 0.6), emi: s >= 3 ? 0x6a2cff : 0 } : null,
    collar: s >= 2 ? { color: 0x3a3440, spikes: true, gem: 0x9a6cff } : null,
    runes: s >= 3 ? 0x9a6cff : null, claw: 0xe8e0d0, clawEmi: s >= 3 ? 0x6a2cff : 0,
    tail: { type: 'bushy', len: 0.85, r: 0.12, segs: 6, color: at(s, 0x5a5a6e, 0x4a4a60, 0x3c3a52, 0x2e2a44), tip: s >= 3 ? 0x2a1450 : null, tipEmi: s >= 3 ? 0x7a3cff : 0, tipFx: s >= 3 ? 0x9a6cff : null },
    aura: s >= 3 ? 0x8a5cff : null,
  }) },
  corvo: { name: 'Corvo de Ferro', weapon: null, color: 0x9ab0c8, flyer: true, build: (s) => bird({
    size: at(s, 0.7, 0.8, 0.9, 1.0), head: 0.33, color: 0x1a1c22, color2: at(s, 0x2a2e38, 0x3a404c, 0x5a6270, 0x8a96a8), chest: 0x22252c,
    beak: at(s, 0x2a2a2a, 0x6a7078, 0x9aa4b0, 0xc8d4e0), beakMetal: 0.8, beakLen: 1.1, eyes: at(s, 0xff4020, 0xff4020, 0xff6a20, 0xffb020),
    armor: s >= 1 ? 0x6a7280 : null, armorChest: s >= 2, crest: s >= 2 ? 0x8a96a8 : null, crestEmi: s >= 3 ? 0xffa030 : 0,
    span: at(s, 1.3, 1.5, 1.7, 1.9), wingEdge: s >= 3 ? 0xffa030 : null, tailLen: 0.5, legs: 0x4a4a50, talon: 0xb0b8c0,
    aura: s >= 3 ? 0xffa030 : null,
  }) },
  golem: { name: 'Golem de Runas', weapon: null, color: 0x5ad8ff, build: (s) => golem({
    size: at(s, 0.9, 1.0, 1.1, 1.2), color: at(s, 0x7a7468, 0x6e6a62, 0x5e5c58, 0x4a4a52), color2: 0x4a4640, rune: at(s, 0x5ad8ff, 0x5ad8ff, 0x3ab0ff, 0x7af0ff),
    runeLines: at(s, 2, 3, 4, 6), moss: s <= 1 ? 0x4a6a2a : null, crystals: at(s, 0, 0, 3, 6), aura: s >= 3 ? 0x5ad8ff : null,
  }) },

  // ---------- Cavaleiro ----------
  grifo: { name: 'Cragle', weapon: 'espada', color: 0xffd36a, build: (s) => quad({
    len: 1.5, h: 0.66, w: 0.45, legL: at(s, 0.55, 0.68, 0.76, 0.82), legR: 0.11, head: at(s, 0.36, 0.33, 0.35, 0.37), neck: 0.38,
    color: 0xc8a060, belly: 0xe8d4a8, headColor: 0xf4f0e6, beak: 0xe8b030, crest: s >= 1 ? at(s, 0, 0xf4f0e6, 0xffd36a, 0xffe08a) : null,
    eyes: 0xffc020, legColor: 0xc8a060, paw: 0xe8b030, claw: 0x2a2620,
    wings: { type: 'feather', span: at(s, 1.0, 1.5, 1.9, 2.3), color: 0xf4f0e6, color2: at(s, 0xc8a060, 0xa07840, 0xffd36a, 0xffe08a), emi2: s >= 3 ? 0xb08010 : 0, edge: s >= 3 ? 0xffd36a : null },
    plates: s >= 2 ? { n: 3, color: 0xd8b050, rivet: 0xfff0c0 } : null, collar: s >= 2 ? { color: 0xd8b050, gem: 0x4ab0ff } : null,
    crown: s >= 3 ? 0xffd36a : null, legArmor: s >= 3 ? 0xd8b050 : null,
    tail: { type: 'thin', len: 0.9, r: 0.06, color: 0xc8a060, tip: 0x8a6a40 }, aura: s >= 3 ? 0xffd36a : null,
  }) },
  javali: { name: 'Touro de Guerra', weapon: 'machado', color: 0xff8a4a, build: (s) => quad({
    len: 1.45, h: 0.82, w: 0.55, legL: at(s, 0.4, 0.48, 0.52, 0.56), legR: 0.11, head: at(s, 0.42, 0.42, 0.44, 0.46), snout: 0.85, snoutW: 0.62, neck: 0.15, chest: 1.2,
    color: at(s, 0x6a4a34, 0x5a3c2a, 0x4a3022, 0x3a241a), belly: 0x7a5a40, ears: 'small', eyes: at(s, 0xffa040, 0xff6020, 0xff4010, 0xff3010), brow: true,
    tusks: { color: at(s, 0xf2ead6, 0xe8dcc0, 0x9aa0a8, 0xd0d8e0), len: at(s, 0.4, 0.7, 0.9, 1.15), metal: s >= 2 ? 0.8 : 0 },
    mane: { color: 0x2a1a10, n: at(s, 6, 10, 12, 14), len: at(s, 0.5, 0.7, 0.8, 0.9), emi: s >= 3 ? 0xff4010 : 0 },
    plates: s >= 1 ? { n: at(s, 0, 2, 3, 4), color: 0x4a4a52, rivet: 0xc0c0c0 } : null, legArmor: s >= 2 ? 0x4a4a52 : null,
    spikes: s >= 3 ? { color: 0x9aa0a8, n: 6, len: 0.5, metal: 0.8 } : null, hooves: true, claws: false,
    tail: { type: 'thin', len: 0.4, r: 0.04, segs: 4, color: 0x3a241a }, aura: s >= 3 ? 0xff4a1a : null,
  }) },
  pangolim: { name: 'Pangolim de Bronze', weapon: 'mangual', color: 0xb9a2ff, build: (s) => quad({
    len: 1.4, h: 0.55, w: 0.42, legL: at(s, 0.3, 0.36, 0.4, 0.44), legR: 0.08, head: 0.26, snout: 1.2, snoutW: 0.4, neck: 0.15, teeth: false,
    color: 0x4a3a2a, belly: 0x6a5a48, eyes: 0xb9a2ff,
    scales: { rows: at(s, 6, 7, 8, 9), color: at(s, 0xa87838, 0xb88a40, 0xc89a48, 0xd8aa50), metal: 0.8, edge: s >= 2 ? at(s, 0, 0, 0xb9a2ff, 0xd0c0ff) : null },
    spikes: s >= 1 ? { color: 0xd8aa50, n: at(s, 0, 4, 6, 8), len: at(s, 0, 0.35, 0.45, 0.6), metal: 0.8, emi: s >= 3 ? 0x8a6cff : 0 } : null,
    tail: { type: 'club', len: 0.9, r: 0.13, segs: 6, color: 0xb88a40, clubColor: 0xc89a48 }, crown: s >= 3 ? 0xb9a2ff : null, aura: s >= 3 ? 0xb9a2ff : null,
  }) },
  escorpiao: { name: 'Escorpião Rei', weapon: 'lanca', color: 0x7fd6ff, build: (s) => scorpion({
    size: at(s, 1.0, 1.2, 1.35, 1.5), color: at(s, 0x3a5a6a, 0x2a4a5e, 0x1e3a52, 0x142a44), color2: 0x0e1a24, metal: 0.5,
    eyes: 0x7fd6ff, venom: at(s, 0x7dff4a, 0x7dff4a, 0x4aff9a, 0x7fd6ff), edge: s >= 2 ? 0x7fd6ff : null, spikes: s >= 1, crown: s >= 3 ? 0x7fd6ff : null, aura: s >= 3 ? 0x7fd6ff : null,
  }) },
  gorila: { name: 'Gorila de Pedra', weapon: 'manopla', color: 0xffd36a, build: (s) => quad({
    len: 1.2, h: 0.95, w: 0.62, legL: at(s, 0.42, 0.5, 0.55, 0.6), frontL: at(s, 0.72, 0.85, 0.95, 1.05), frontR: 1.6, legR: 0.13, tilt: 0.4, thigh: 1.15, head: at(s, 0.36, 0.34, 0.35, 0.36), snout: 0.45, snoutW: 0.65, neck: 0.12, chest: 1.35,
    color: at(s, 0x5a5650, 0x4e4a46, 0x44403e, 0x3a3634), belly: 0x6a645c, headColor: 0x3a3634, ears: 'round', eyes: 0xffd36a, brow: true, flat: true,
    runes: s >= 1 ? 0xffd36a : null, plates: s >= 2 ? { n: 2, color: 0xc8a040, rivet: 0xfff0c0 } : null, legArmor: s >= 2 ? 0xc8a040 : null,
    spikes: s >= 3 ? { color: 0xffd36a, n: 4, len: 0.45, emi: 0xffa020 } : null, crown: s >= 3 ? 0xffd36a : null, claws: false, aura: s >= 3 ? 0xffd36a : null,
  }) },

  // ---------- Maga ----------
  coruja: { name: 'Corujurso Arcano', weapon: 'cajado', color: 0xb070ff, build: (s) => bird({
    size: at(s, 0.75, 0.85, 0.95, 1.05), head: 0.42, color: at(s, 0x5a4a6a, 0x4a3a62, 0x3a2a5a, 0x2a1a4e), color2: 0x8a6ab0, chest: 0x8a7aa0, face: 0xc8b8e0,
    beak: 0x3a3040, beakLen: 0.5, eyes: 0xd080ff, eyeSize: 0.28, tufts: true, crest: s >= 2 ? 0xb070ff : null, crestEmi: s >= 2 ? 0xb070ff : 0,
    span: at(s, 1.3, 1.5, 1.75, 2.0), wingEmi2: s >= 1 ? 0x6a30c0 : 0, wingEdge: s >= 3 ? 0xd080ff : null, tailEmi: s >= 2 ? 0x8040ff : 0, aura: s >= 3 ? 0xb070ff : null,
  }) },
  raposa: { name: 'Raposa-Trovão', weapon: 'eletrico', color: 0x7fd8ff, build: (s) => quad({
    len: 1.35, h: 0.52, w: 0.36, legL: at(s, 0.5, 0.62, 0.68, 0.72), legR: 0.075, head: at(s, 0.33, 0.3, 0.31, 0.32), snout: 1.05, snoutW: 0.42, neck: 0.32,
    color: at(s, 0x2a4a6a, 0x23436a, 0x1e3a66, 0x182e5a), belly: 0xd8e8f8, headColor: at(s, 0x2a4a6a, 0x23436a, 0x1e3a66, 0x182e5a), ears: 'big', eyes: 0x7fd8ff, slit: true,
    runes: s >= 2 ? 0x7fd8ff : null, collar: s >= 2 ? { color: 0x3a4a5a, gem: 0x7fd8ff } : null, crown: s >= 3 ? 0x9fe8ff : null, clawEmi: s >= 1 ? 0x4ab0ff : 0,
    tail: { type: 'fox', n: at(s, 1, 2, 3, 5), len: 1.0, r: 0.13, segs: 6, color: at(s, 0x2a4a6a, 0x23436a, 0x1e3a66, 0x182e5a), tip: 0xd8f4ff, tipEmi: 0x7fd8ff, tipFx: 0x7fd8ff, lift: 0.3 },
    aura: s >= 3 ? 0x7fd8ff : null,
  }) },
  gato: { name: 'Cão Infernal', weapon: 'trevas', color: 0x9a4dff, build: (s) => quad({
    len: 1.3, h: 0.5, w: 0.34, legL: at(s, 0.48, 0.58, 0.64, 0.68), legR: 0.07, head: at(s, 0.33, 0.29, 0.3, 0.31), snout: 0.55, snoutW: 0.5, neck: 0.28,
    color: 0x221c30, belly: 0x2e2640, headColor: 0x221c30, rough: 0.35, metal: 0.2, ears: 'pointy', eyes: at(s, 0x9aff4a, 0xb04dff, 0xc060ff, 0xe080ff), slit: true,
    runes: s >= 1 ? 0x9a4dff : null, spikes: s >= 2 ? { color: 0x2a1a3a, n: 6, len: 0.35, emi: 0x6a2cff } : null, collar: s >= 2 ? { color: 0x2a2030, gem: 0x9a4dff, spikes: s >= 3 } : null,
    horns: s >= 3 ? [{ type: 'curve', color: 0x1a1020, emi: 0x6a2cff }] : [], clawEmi: 0x9a4dff,
    tail: { type: 'thin', n: s >= 3 ? 2 : 1, len: 1.1, r: 0.06, segs: 8, color: 0x14121a, tip: 0x2a1450, tipEmi: 0x9a4dff, tipFx: s >= 1 ? 0x9a4dff : null, lift: 0.5 },
    aura: s >= 3 ? 0x9a4dff : null,
  }) },
  lince: { name: 'Lince Glacial', weapon: 'gelo', color: 0x8fe3ff, build: (s) => quad({
    len: 1.35, h: 0.58, w: 0.4, legL: at(s, 0.5, 0.62, 0.68, 0.74), legR: 0.09, head: at(s, 0.35, 0.32, 0.33, 0.34), snout: 0.6, snoutW: 0.55, neck: 0.25,
    color: 0xd8e8f0, belly: 0xf4f8ff, headColor: 0xd8e8f0, stripes: { color: 0x7a9ab0, n: 5 }, ears: 'tuft', eyes: 0x8fe3ff, slit: true,
    mane: s >= 1 ? { color: 0xeaf4ff, n: at(s, 0, 8, 10, 12), len: at(s, 0, 0.5, 0.7, 0.8) } : null,
    spikes: s >= 2 ? { color: 0xa8e8ff, n: at(s, 0, 0, 5, 7), len: at(s, 0, 0, 0.55, 0.75), emi: 0x4ab0ff } : null, crown: s >= 3 ? 0x8fe3ff : null, clawEmi: 0x4ab0ff,
    tail: { type: 'thin', len: 0.35, r: 0.08, segs: 3, color: 0xd8e8f0, tip: 0x2a3a4a }, aura: s >= 3 ? 0x8fe3ff : null,
  }) },
  dragonete: { name: 'Draco Infernal', weapon: 'fogo', color: 0xff6a1a, flyer: true, build: (s) => quad({
    len: 1.4, h: 0.56, w: 0.4, legL: 0.45, legR: 0.08, head: at(s, 0.36, 0.33, 0.34, 0.36), snout: 1.0, snoutW: 0.5, neck: 0.45, fly: true,
    color: at(s, 0xa02a14, 0x8a2010, 0x701a0e, 0x5a120a), belly: 0xe8a040, headColor: at(s, 0xa02a14, 0x8a2010, 0x701a0e, 0x5a120a), eyes: 0xffd040, slit: true, brow: true,
    horns: [{ type: s >= 2 ? 'curve' : 'spike', color: 0x2a1a14, len: at(s, 0.5, 0.8, 0.9, 1.1), emi: s >= 3 ? 0xff6a1a : 0 }],
    spikes: { color: 0x2a1a14, n: at(s, 4, 6, 8, 9), len: at(s, 0.3, 0.45, 0.55, 0.7), emi: s >= 2 ? 0xff5010 : 0 }, runes: s >= 2 ? 0xff6a1a : null,
    wings: { type: 'membrane', span: at(s, 1.1, 1.6, 2.0, 2.5), color: 0x5a120a, color2: at(s, 0xc04a20, 0xb03a18, 0xa02a10, 0x801a08), emi2: s >= 2 ? 0x6a1a00 : 0 },
    crown: s >= 3 ? 0xffa030 : null,
    tail: { type: 'flame', len: 1.1, r: 0.1, segs: 7, color: at(s, 0xa02a14, 0x8a2010, 0x701a0e, 0x5a120a), tip: 0xffa030, tipEmi: 0xff6a1a, tipFx: 0xff7a2a },
    aura: s >= 3 ? 0xff6a1a : null,
  }) },

  // ---------- Ladino ----------
  pantera: { name: 'Pantera Negra', weapon: 'adagas', color: 0xd8dde8, build: (s) => quad({
    len: 1.6, h: 0.55, w: 0.38, legL: at(s, 0.52, 0.64, 0.7, 0.75), legR: 0.085, head: at(s, 0.33, 0.3, 0.31, 0.32), snout: 0.6, snoutW: 0.52, neck: 0.3,
    color: 0x1c1c26, belly: 0x26262e, headColor: 0x1c1c26, rough: 0.35, metal: 0.25, ears: 'pointy', eyes: at(s, 0x7dff8a, 0x7dff8a, 0xd8e8ff, 0xffffff), slit: true,
    collar: s >= 1 ? { color: 0x2a2a30, gem: 0xd8dde8 } : null, plates: s >= 2 ? { n: 2, color: 0x30303a, rivet: 0xd8dde8 } : null,
    spikes: s >= 3 ? { color: 0xd8dde8, n: 5, len: 0.4, metal: 0.9 } : null, claw: 0xd8dde8, clawEmi: s >= 2 ? 0x8aa0c0 : 0,
    tail: { type: s >= 3 ? 'blade' : 'thin', len: 1.2, r: 0.065, segs: 8, color: 0x0e0e12, tip: 0xd8dde8, tipEmi: s >= 3 ? 0x8aa0c0 : 0, lift: 0.2 }, aura: s >= 3 ? 0xc8d8ff : null,
  }) },
  falcao: { name: 'Falcão Ninja', weapon: 'kunai', color: 0x6fe3ff, flyer: true, build: (s) => bird({
    size: at(s, 0.7, 0.8, 0.9, 1.0), head: 0.3, color: at(s, 0x6a5a48, 0x5a4a3a, 0x3a3a44, 0x24242e), color2: 0x2a2a34, chest: 0xd8d0c0, mask: 0x111111,
    beak: 0xe8c040, beakLen: 0.8, eyes: 0x6fe3ff, scarf: s >= 1 ? at(s, 0, 0xc02030, 0xc02030, 0x6fe3ff) : null,
    armor: s >= 2 ? 0x3a3a44 : null, span: at(s, 1.4, 1.6, 1.85, 2.1), long: 1.15, wingEdge: s >= 2 ? 0x6fe3ff : null, tailN: 5, tailSpread: 0.6, aura: s >= 3 ? 0x6fe3ff : null,
  }) },
  carcaju: { name: 'Urso Feroz', weapon: 'garras', color: 0xff5a6a, build: (s) => quad({
    len: 1.3, h: 0.62, w: 0.48, legL: at(s, 0.36, 0.44, 0.48, 0.52), legR: 0.1, head: at(s, 0.36, 0.35, 0.36, 0.38), snout: 0.6, snoutW: 0.6, neck: 0.15, chest: 1.15,
    color: at(s, 0x4a3426, 0x3e2a1e, 0x342218, 0x2a1a12), belly: 0x2a1a12, headColor: 0x2a1a12, stripes: { color: 0xa07850, n: 2 }, ears: 'round', eyes: 0xff3a4a, brow: true,
    mane: s >= 1 ? { color: 0x1e140e, n: at(s, 0, 8, 11, 14), len: at(s, 0, 0.6, 0.8, 0.95), emi: s >= 3 ? 0xff2a3a : 0 } : null,
    spikes: s >= 2 ? { color: 0xe8dcc8, n: 5, len: at(s, 0, 0, 0.45, 0.6) } : null, legArmor: s >= 3 ? 0x5a2a2a : null,
    claw: 0xe8dcc8, clawEmi: s >= 2 ? 0xff2a3a : 0,
    tail: { type: 'bushy', len: 0.6, r: 0.11, segs: 5, color: 0x2a1a12 }, aura: s >= 3 ? 0xff3a4a : null,
  }) },
  louva: { name: 'Raptor Duelista', weapon: 'rapieira', color: 0xffe27a, build: (s) => mantis({
    size: at(s, 1.0, 1.2, 1.4, 1.55), color: at(s, 0x5a9a3a, 0x4a8a3a, 0x3a7a4a, 0x2a6a5a), color2: 0x2a4a2a, eyes: at(s, 0x9aff4a, 0xffe27a, 0xffe27a, 0xfff0a0),
    blade: at(s, 0x9ab08a, 0xc8d0d8, 0xe8e0c0, 0xffe27a), bladeEmi: s >= 2 ? 0xb09020 : 0, wing: 0xa8e0a0, wingEmi: s >= 3 ? 0xb09020 : 0,
    cape: s >= 2 ? 0x8a1a2a : null, crown: s >= 3 ? 0xffe27a : null, aura: s >= 3 ? 0xffe27a : null,
  }) },
  ourico: { name: 'Naja Atiradora', weapon: 'besta', color: 0x9aff4a, build: (s) => quad({
    len: 1.2, h: 0.6, w: 0.5, legL: at(s, 0.26, 0.3, 0.33, 0.36), legR: 0.08, head: 0.3, snout: 0.75, snoutW: 0.5, neck: 0.12, teeth: false,
    color: 0x5a4430, belly: 0x8a6a4a, headColor: 0x6a5038, ears: 'round', eyes: 0xffc060,
    quills: { n: at(s, 40, 60, 80, 100), len: at(s, 0.7, 0.9, 1.05, 1.2), color: at(s, 0xe8dcc0, 0xd8c8a0, 0x9aa0a8, 0xb0b8c4), tip: at(s, 0x2a2018, 0x2a2018, 0xc99a5a, 0xffc060), emi: s >= 3 ? 0xff8a20 : 0 },
    plates: s >= 2 ? { n: 1, color: 0x6a5a48, rivet: 0xc99a5a } : null, crown: s >= 3 ? 0xffc060 : null,
    tail: { type: 'thin', len: 0.3, r: 0.06, segs: 3, color: 0x5a4430 }, aura: s >= 3 ? 0xffa040 : null,
  }) },
};

// Pets que podem nascer para uma arma: os 3 gerais + o da arma.
export function petPool(weaponId) {
  return Object.keys(PET_SPECIES).filter((id) => !PET_SPECIES[id].weapon || PET_SPECIES[id].weapon === weaponId);
}
