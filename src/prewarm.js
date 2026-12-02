// Esqueletos sem travada (02/12, v235): na tela escura da 1ª sala, um exemplar de cada inimigo fica
// escondido embaixo do chão por alguns quadros. Assim a placa de vídeo já monta tudo deles (corpo,
// sombra das tochas, cantos escuros) antes da luta, e não na hora em que nascem.
import * as THREE from 'three';
import { ENEMIES, Enemy } from './enemies.js';

export function makeEnemyDummies() {
  const group = new THREE.Group();
  group.name = 'prewarm';
  group.position.set(0, -30, 0); // longe da vista (e a tela está escura)
  const seen = new Set();
  for (const [type, d] of Object.entries(ENEMIES)) {
    if (!d || !d.model) continue;
    const key = d.model + '|' + (d.tint || '') + '|' + JSON.stringify(d.weapons || {});
    if (seen.has(key)) continue;
    seen.add(key);
    try { group.add(new Enemy(type, 0, 0, { passive: true, abilities: false }).group); } catch (e) { /* modelo não carregado: pula */ }
  }
  return group;
}
