// Conjuração Ágil (01/12): a Maga anda atacando, mas o corpo inteiro tocava o ataque e ela "deslizava".
// Agora, enquanto ela se move atacando, as pernas (e o quadril) tocam a corrida por cima do ataque:
// para frente, de costas ou de lado conforme a direção do passo em relação a para onde ela mira.
// Os braços e o tronco continuam no ataque (o tempo do golpe não muda).
import * as THREE from 'three';
import { getClip } from './animation.js';

const LEG_RE = /^(hips|upperleg|lowerleg|foot|toes)/;
const DIRS = { f: ['Running_A', 1], b: ['Walking_Backwards', 1.6], l: ['Running_Strafe_Left', 1], r: ['Running_Strafe_Right', 1] };
const legClips = new Map();
function legsClip(name) {
  if (!legClips.has(name)) {
    const src = getClip(name);
    const tracks = src.tracks.filter((t) => LEG_RE.test(t.name.split('.')[0])).map((t) => t.clone());
    legClips.set(name, new THREE.AnimationClip(`Legs:${name}`, src.duration, tracks));
  }
  return legClips.get(name);
}

const WEIGHT = 12; // por cima do ataque: ~92% das pernas vêm da corrida
const FADE = 10;   // velocidade de entrar/sair (por segundo)

// p = herói; on = andando e atacando com a bênção; mx/mz = direção do passo.
export function castLegsTick(p, dt, on, mx, mz) {
  let L = p._castLegs;
  if (!on && !L) return;
  if (!L) {
    L = p._castLegs = { acts: {}, w: {} };
    for (const k of Object.keys(DIRS)) {
      try {
        const a = p.anim.mixer.clipAction(legsClip(DIRS[k][0]));
        a.setLoop(THREE.LoopRepeat, Infinity);
        a.timeScale = DIRS[k][1];
        a.setEffectiveWeight(0);
        a.play();
        L.acts[k] = a; L.w[k] = 0;
      } catch (e) { /* clipe ausente: ignora essa direção */ }
    }
  }
  let want = null;
  if (on) {
    // ângulo do passo em relação à frente da Maga
    const rel = Math.atan2(mx, mz) - p.facing;
    const a = Math.atan2(Math.sin(rel), Math.cos(rel));
    const ab = Math.abs(a);
    want = ab < Math.PI * 0.3 ? 'f' : ab > Math.PI * 0.7 ? 'b' : (a > 0 ? 'l' : 'r');
    if (!L.acts[want]) want = 'f';
  }
  let any = false;
  for (const k of Object.keys(L.acts)) {
    const target = k === want ? 1 : 0;
    L.w[k] += (target - L.w[k]) * Math.min(1, dt * FADE);
    if (L.w[k] < 0.01 && target === 0) L.w[k] = 0;
    L.acts[k].setEffectiveWeight(L.w[k] * WEIGHT);
    if (L.w[k] > 0) any = true;
  }
  if (!any && !on) { // terminou: tira as camadas
    for (const a of Object.values(L.acts)) a.stop();
    p._castLegs = null;
  }
}
