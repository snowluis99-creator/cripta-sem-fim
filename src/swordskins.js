// Espadas das bênçãos (pedido do dono, 05/12): algumas bênçãos da Espada e Escudo trazem uma espada nova
// (modelos Craftpix convertidos, pasta weapons/craftpix). Ao pegar a bênção, o Cavaleiro já troca para ela;
// na pausa dá para alternar entre a espada inicial e todas as que as bênçãos liberaram.
// tip = ponta da lâmina no eixo +Y do modelo (cabo na origem, igual à sword_1handed).
import { instance } from './assets.js';

export const BASE_SWORD = { id: 'base', name: 'Espada do Cavaleiro', model: 'weapons/heroes/sword_1handed.gltf', tip: 1.41 };
export const SWORD_SKINS = [
  BASE_SWORD,
  { id: 'serrilhada', bless: 'w_esp18', name: 'Lâmina Serrilhada', model: 'weapons/craftpix/sword_20.gltf', tip: 1.41 }, // Lâmina Afiada
  { id: 'maldita', bless: 'w_esp30', name: 'Espada Maldita', model: 'weapons/craftpix/sword_22.gltf', tip: 1.55 }, // Espada Amaldiçoada
  { id: 'demolidora', bless: 'w_esp32', name: 'Lâmina Demolidora', model: 'weapons/craftpix/sword_23.gltf', tip: 1.82 }, // Demolidor
  { id: 'sagrada', bless: 'w_esp9', name: 'Espada Sagrada', model: 'weapons/craftpix/sword_15.gltf', tip: 1.62 }, // Lâmina Sagrada
  { id: 'paladino', bless: 'w_esp10', name: 'Espada do Paladino', model: 'weapons/craftpix/sword_19.gltf', tip: 1.46 }, // Juramento do Paladino
  { id: 'cutelo', bless: 'w_esp17', name: 'Cutelo de Guerra', model: 'weapons/craftpix/sword_17.gltf', tip: 1.61 }, // Pancada
  { id: 'dardo', bless: 'w_esp20', name: 'Espada-Dardo', model: 'weapons/craftpix/sword_14.gltf', tip: 1.55 }, // Espada Arremessada
  { id: 'duelista', bless: 'w_esp26', name: 'Espada do Duelista', model: 'weapons/craftpix/sword_7.gltf', tip: 1.52 }, // Duelo Sagrado
  { id: 'elfica', bless: 'w_esp25', name: 'Lâmina Élfica', model: 'weapons/craftpix/sword_11.gltf', tip: 1.46 }, // Rastro Fantasma
];
export const VASSAL_SWORD = 'weapons/craftpix/sword_13.gltf'; // Vassalo: o esqueleto nomeado cavaleiro ganha esta
export const SWORD_MODELS = [...SWORD_SKINS.slice(1).map((s) => s.model), VASSAL_SWORD];

const isSwordKnight = (p, hero = p.hero) => p.heroId === 'knight' && hero && hero.weaponId === 'espada';

// Espadas que o herói pode usar agora (a inicial + as das bênçãos que ele tem).
export function swordsOf(p) {
  if (!p || !isSwordKnight(p)) return [];
  const b = p.blessings || {};
  return SWORD_SKINS.filter((s) => !s.bless || b[s.bless] > 0);
}

// Dados do herói com a espada escolhida (se ela ainda estiver liberada; senão a inicial).
export function skinHero(p, hero) {
  if (!isSwordKnight(p, hero) || !hero.weapons || !hero.weapons.right) return hero;
  const s = SWORD_SKINS.find((x) => x.id === p.swordSkin && (!x.bless || (p.blessings || {})[x.bless] > 0));
  if (!s || s.id === 'base') { p.swordSkin = 'base'; return hero; }
  return { ...hero, weapons: { ...hero.weapons, right: { ...hero.weapons.right, model: s.model, tip: s.tip } } };
}

// Pegou uma bênção que libera espada: o Cavaleiro já troca para ela.
export function onSwordBlessing(p, b) {
  const s = SWORD_SKINS.find((x) => x.bless === b.id);
  if (s && isSwordKnight(p)) p.swordSkin = s.id;
}

// Vassalo: troca a lâmina/machado do esqueleto pela espada de cavaleiro (arqueiro e mago ficam com a deles).
export function vassalSword(e, hidden) {
  const old = e.weapons && e.weapons[0];
  const m = e.data && e.data.weapons && e.data.weapons.right && e.data.weapons.right.model;
  if (!old || !old.parent || !/Skeleton_(Blade|Axe)/.test(m || '')) return null;
  let s;
  try { s = instance(VASSAL_SWORD); } catch (err) { return null; }
  s.position.copy(old.position); s.quaternion.copy(old.quaternion); s.scale.copy(old.scale);
  s.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.castShadow = old.castShadow; } });
  old.parent.add(s);
  old.visible = false;
  hidden.push(old);
  return s;
}
