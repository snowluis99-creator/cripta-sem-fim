// Salas de necromante do andar 2 (14/12, pedido do dono). Cada sala tem uma mecânica (room.mech):
//  circle   — Círculo de Invocação: passar por cima apaga; sobrou pedaço quando a onda acaba = os mortos voltam.
//  altars   — Altares de Almas: inimigos perto de um altar aceso levam só 25% do dano; golpes quebram os altares.
//  coffins  — Caixões que Abrem: tremem e soltam esqueletos; golpear enquanto treme lacra o caixão.
//  grimoire — Grimório Flutuante: maldição (lentidão) e páginas (orbes); golpes fecham o livro por um tempo.
//  hands    — Mãos da Cova: o chão brilha e mãos prendem quem estiver ali (herói ou inimigo).
//  jars     — Jarros de Alma: quebrar solta uma alma que cura ou um espectro inimigo.
//  bones    — Montes de Ossos: monte em que ninguém mexe vira esqueleto; golpear espalha.
//  candles  — Velas da Escuridão: sala escura; longe da luz os inimigos quase somem; encostar acende a vela.
// O anfitrião simula tudo; os objetos vão para a tela do Jogador 2 pelo espelho (netmirror.js).
import { makeCtx, disposeCtx } from './necro_kit.js';
import { Circle } from './necro_circle.js';
import { Altars, Coffins } from './necro_altars.js';
import { Grimoire, Hands } from './necro_grim.js';
import { Jars, BonePiles, Candles } from './necro_misc.js';

// Modelos usados só por estas salas (o carregador e o build.py leem esta lista).
export const NECRO_MODELS = ['props/crypt/shrine.gltf', 'props/crypt/shrine_candles.gltf', 'props/crypt/coffin.gltf',
  'props/crypt/bone_A.gltf', 'props/crypt/bone_B.gltf', 'props/crypt/bone_C.gltf', 'props/crypt/skull.gltf', 'props/crypt/ribcage.gltf'];

const MECHS = { circle: Circle, altars: Altars, coffins: Coffins, grimoire: Grimoire, hands: Hands, jars: Jars, bones: BonePiles, candles: Candles };

export class NecroRooms {
  constructor(run) {
    this.run = run;
    this.cur = null;
    this.ctx = null;
  }

  get active() { return !!this.cur; }

  start(built) {
    this.clear();
    const M = MECHS[built.room.mech];
    if (!M) return;
    this.ctx = makeCtx(this.run, built);
    this.cur = new M(this.ctx);
    this.wave = -1;
  }

  clear() {
    if (this.cur && this.cur.dispose) this.cur.dispose();
    disposeCtx(this.ctx);
    this.cur = null;
    this.ctx = null;
  }

  update(dt) {
    if (!this.cur) return;
    const w = this.run.waves;
    if (w.wave !== this.wave && w.wave >= 0) { this.wave = w.wave; if (this.cur.onWave) this.cur.onWave(w.wave); }
    this.cur.update(dt);
  }

  onKill(e) { if (this.cur && this.cur.onKill) this.cur.onKill(e); }
  // true = a onda ainda não acabou (Círculo brilhando / revivendo).
  holdClear() { return !!(this.cur && this.cur.holdClear && this.cur.holdClear()); }
}
