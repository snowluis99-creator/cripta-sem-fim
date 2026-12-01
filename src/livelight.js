// Luz viva (Ultra, 01/12): magias, flechas de fogo, explosões e brilhos iluminam o chão e as paredes.
// Em vez de cada efeito criar sua própria luz (isso faria o jogo travar recompilando), há um grupo fixo
// de POOL luzes sempre ligadas (intensidade 0 quando sobram). A cada quadro procura os brilhos aditivos
// (sprites) da cena, soma o tamanho × opacidade, e põe as luzes nos mais fortes perto do herói.
// Tochas e coisas marcadas com userData.noLight ficam de fora.
import * as THREE from 'three';

export const LIVE = {
  pool: 4,          // quantas luzes móveis
  minSize: 0.55,    // brilho menor que isso não ilumina (faíscas pequenas)
  gain: 5,          // intensidade por "tamanho" do brilho
  max: 20,          // intensidade máxima de uma luz
  maxY: 3.6,        // brilhos mais altos (ícones das portas) não iluminam
  still: 0.3,       // brilho parado há mais de 1,5 s (itens, recompensas) ilumina só 30%
  range: 7.5,       // alcance
  near: 26,         // só brilhos até esta distância do herói
  merge: 1.4,       // brilhos mais perto que isso viram uma luz só
  fadeIn: 22, fadeOut: 9,
};

const WARM = new THREE.Color(0xffb070);
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export function createLiveLight(scene) {
  const lights = [];
  for (let i = 0; i < LIVE.pool; i++) {
    const l = new THREE.PointLight(0xffffff, 0, LIVE.range, 1.7);
    l.userData.live = { want: 0, has: false, target: new THREE.Vector3(), color: new THREE.Color() };
    scene.add(l);
    lights.push(l);
  }
  const found = []; // { x, y, z, w, r, g, b }
  const pool = [];
  const take = () => pool.pop() || { x: 0, y: 0, z: 0, w: 0, r: 0, g: 0, b: 0 };

  const _q = new THREE.Quaternion();
  const seen = new WeakMap(); // brilho → desde quando está parado
  let now = 0;

  return {
    lights,
    update(dt, focus, t) {
      now = t ?? now + dt; // relógio real (o jogo pode ficar lento)
      // coleta
      for (const f of found) pool.push(f);
      found.length = 0;
      scene.traverseVisible((o) => {
        if (!o.isSprite || o.userData.noLight) return;
        let p = o.parent, skip = false;
        while (p) { if (p.userData.noLight) { skip = true; break; } p = p.parent; }
        if (skip) return;
        const m = o.material;
        if (!m || m.blending !== THREE.AdditiveBlending || m.opacity < 0.05) return;
        o.updateWorldMatrix(true, false); // brilho criado neste quadro ainda está no centro da sala (matriz vazia)
        o.matrixWorld.decompose(_p, _q, _s);
        if (Math.abs(_p.x) + Math.abs(_p.y) + Math.abs(_p.z) < 0.001) return; // ainda sem lugar
        const size = Math.max(Math.abs(_s.x), Math.abs(_s.y));
        if (size < LIVE.minSize || _p.y > LIVE.maxY) return;
        if (focus && Math.hypot(_p.x - focus.x, _p.z - focus.z) > LIVE.near) return;
        let st = seen.get(o);
        if (!st) { st = { t: now, x: _p.x, z: _p.z }; seen.set(o, st); }
        else if (Math.abs(st.x - _p.x) + Math.abs(st.z - _p.z) > 0.8) { st.t = now; st.x = _p.x; st.z = _p.z; }
        const w = size * m.opacity * (now - st.t > 1.5 ? LIVE.still : 1);
        _c.copy(m.color);
        if (_c.r > 0.95 && _c.g > 0.95 && _c.b > 0.95) _c.copy(WARM);
        let hit = null;
        for (const f of found) if (Math.abs(f.x - _p.x) < LIVE.merge && Math.abs(f.z - _p.z) < LIVE.merge) { hit = f; break; }
        if (hit) {
          const t = hit.w + w;
          hit.x = (hit.x * hit.w + _p.x * w) / t; hit.y = (hit.y * hit.w + _p.y * w) / t; hit.z = (hit.z * hit.w + _p.z * w) / t;
          hit.r = (hit.r * hit.w + _c.r * w) / t; hit.g = (hit.g * hit.w + _c.g * w) / t; hit.b = (hit.b * hit.w + _c.b * w) / t;
          hit.w = t;
        } else {
          const f = take();
          f.x = _p.x; f.y = _p.y; f.z = _p.z; f.w = w; f.r = _c.r; f.g = _c.g; f.b = _c.b;
          found.push(f);
        }
      });
      found.sort((a, b) => b.w - a.w);
      const n = Math.min(found.length, lights.length);
      // cada brilho escolhido vai para a luz livre mais perto (evita luz pulando de um lado para o outro)
      const used = new Set();
      for (const l of lights) l.userData.live.has = false;
      for (let i = 0; i < n; i++) {
        const f = found[i];
        let best = null, bd = Infinity;
        for (const l of lights) {
          if (used.has(l)) continue;
          const L = l.userData.live;
          const d = L.want > 0.01 ? (l.position.x - f.x) ** 2 + (l.position.z - f.z) ** 2 : 1e6;
          if (d < bd) { bd = d; best = l; }
        }
        used.add(best);
        const L = best.userData.live;
        const jump = !(best.intensity > 0.5) || bd > 9;
        L.target.set(f.x, Math.max(0.6, f.y), f.z);
        if (jump) best.position.copy(L.target); // luz apagada ou longe: aparece já no lugar
        L.color.setRGB(f.r, f.g, f.b);
        L.want = Math.min(LIVE.max, f.w * LIVE.gain);
        L.has = true;
      }
      for (const l of lights) {
        const L = l.userData.live;
        if (!L.has) L.want = 0;
        const k = 1 - Math.exp(-(L.want > l.intensity ? LIVE.fadeIn : LIVE.fadeOut) * dt);
        l.intensity += (L.want - l.intensity) * k;
        if (l.intensity < 0.05 && L.want === 0) l.intensity = 0;
        l.position.lerp(L.target, 1 - Math.exp(-30 * dt));
        l.color.lerp(L.color, 1 - Math.exp(-20 * dt));
      }
    },
  };
}
