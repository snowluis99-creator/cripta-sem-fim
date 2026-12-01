// Gráficos Ultra (30/11): visual sombrio e dramático.
// - Sombras de verdade das tochas (4 por sala, graphics.js) em heróis, inimigos e objetos.
// - Cantos e encostos escurecidos (oclusão de ambiente, GTAO).
// - Brilho (bloom) em tudo que é muito claro: fogo das tochas, magias, olhos, lâminas, ouro.
// - Acabamento: contraste em curva, vibração, sombras puxando para o azul, luzes para o laranja, vinheta,
//   bordas lisas (MSAA 4×), nitidez leve e pontilhado contra faixas nos escuros (01/12).
// 01/12 (v222): FXAA tirado — deixava tudo embaçado; nitidez sobe quando a resolução dinâmica baixa.
// Só liga quando o jogo abre no Ultra (gfxAtStart.post); nos outros níveis nada daqui roda.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { onResize, dynRes } from './graphics.js';
import { FLASH } from './characters.js';
import { createLiveLight } from './livelight.js';
import { initMaterials } from './materials.js';
import { createShadowSched } from './lighter.js';

// Números do visual (fácil de ajustar).
export const ULTRA = {
  ambient: 0.41,      // luz do céu (Alto: 0.3). 01/12: 0.24 escuro demais; 0.45 claro demais
  moon: 0.32,        // luz da lua (Alto: 0.25)
  exposure: 1.14,    // 01/12: 1.25 ficou claro demais (escurecer só um pouco)
  flashMul: 0.45,    // inimigo piscando ao levar dano (no Ultra o brilho espalhava o branco)
  torchMul: 1.25,     // tochas um pouco mais fortes para compensar o escuro
  bloom: { strength: 0.7, radius: 0.45, threshold: 0.88 },
  ao: { radius: 0.9, distanceExponent: 1.6, thickness: 1.5, scale: 1.25, blend: 0.6 },
  // 01/12 Acabamento: contraste em curva (não esmaga o preto nem estoura o claro), vibração no lugar de saturação
  // (cores apagadas ganham cor, o laranja forte do chão acalma), menos tom laranja nas luzes.
  grade: { contrast: 1.24, saturation: 0.98, vibrance: 0.22, vignette: 0.26, cool: 0.05, warm: 0.025 },
  sharpen: 0.3,       // nitidez leve (limitada pelos vizinhos = sem halo); sobe se a resolução dinâmica baixar
  aoScale: 0.5,       // v229 Ultra mais leve: cantos escuros calculados em meia resolução (são suaves; a diferença não aparece)
};

// Contraste, cor e vinheta (depois da conversão para a tela).
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    contrast: { value: 1 }, saturation: { value: 1 }, vibrance: { value: 0 }, vignette: { value: 0 }, cool: { value: 0 }, warm: { value: 0 },
    aspect: { value: 1 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float contrast, saturation, vibrance, vignette, cool, warm, aspect;
    varying vec2 vUv;
    vec3 shoulder(vec3 x) { // claro demais entra devagar no branco (sem estourar)
      vec3 o = x - 0.8;
      return mix(x, 0.8 + 0.2 * (1.0 - exp(-max(o, 0.0) / 0.2)), step(0.8, x));
    }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // vibração: cor fraca ganha, cor já forte (laranja da tocha) quase não muda
      float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b));
      float sat = (mx - mn) / (mx + 1e-4);                     // saturação relativa (não depende do brilho)
      float vib = vibrance * (0.5 - sat) * smoothstep(0.04, 0.25, l); // escuros não ganham cor (ficavam roxos)
      col = mix(vec3(l), col, saturation + vib);
      // contraste em curva: em volta do meio-tom, sem passar do preto
      col = 0.42 * pow(max(col, 0.0) / 0.42, vec3(contrast));
      col = shoulder(col);
      // sombras frias, luzes quentes
      float lw = smoothstep(0.0, 1.0, l);
      col += vec3(-0.45, 0.12, 0.7) * cool * (1.0 - lw) * 0.25;
      col += vec3(1.0, 0.45, -0.3) * warm * lw * 0.25;
      // vinheta oval
      vec2 d = (vUv - 0.5) * vec2(aspect, 1.0);
      float v = smoothstep(0.35, 1.05, length(d) * 1.25);
      col *= 1.0 - v * vignette;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

// Último toque: nitidez leve (sem halo: limitada pelos vizinhos) + pontilhado invisível que tira as "faixas" nos escuros.
const FinishShader = {
  uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1, 1) }, sharpen: { value: 0 } },
  vertexShader: GradeShader.vertexShader,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 texel;
    uniform float sharpen;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
      vec3 lo = min(c, min(min(n, s), min(e, w))), hi = max(c, max(max(n, s), max(e, w)));
      vec3 col = clamp(c + (4.0 * c - n - s - e - w) * sharpen * 0.25, lo, hi);
      float r = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      col += (r - 0.5) / 255.0;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// Marca quem faz/recebe sombra. Cenário fixo (piso, paredes, tochas) só recebe; efeitos transparentes nem isso.
// Também junta os efeitos (brilhos, auras, placas transparentes) para escondê-los da passada dos cantos escuros:
// lá eles virariam "caixas pretas" no chão.
// 01/12: a lista antes era feita a cada 0,2 s; efeitos que nasciam no meio (golpes, rolamento, mortes,
// pulos, itens quebrando) apareciam como quadrados pretos por alguns quadros. Agora é conferido a cada quadro.
const isFxMat = (m) => !m || !m.visible || m.transparent || m.blending === THREE.AdditiveBlending || m.depthWrite === false || !m.colorWrite || m.isMeshBasicMaterial || m.isShaderMaterial || m.isPointsMaterial || m.isSpriteMaterial;
const isFx = (o) => o.isSprite || o.isPoints || o.isLine || (o.isMesh && [].concat(o.material).some(isFxMat));
function hideFx(root, hid) {
  root.traverseVisible((o) => { if (o !== root && isFx(o)) hid.push(o); });
  for (const o of hid) o.visible = false;
}
function tagShadows(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (isFx(o)) { o.castShadow = false; o.receiveShadow = false; return; } // efeito (ou ficou transparente ao sumir): sem sombra
    if (o.userData.shTag) return;
    o.userData.shTag = true;
    o.receiveShadow = true;
    let p = o, shell = false;
    while (p) { if (p.userData.shell) { shell = true; break; } p = p.parent; }
    o.castShadow = !shell;
  });
}

export function createUltra(renderer, scene, camera, lights) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMappingExposure = ULTRA.exposure;
  renderer.info.autoReset = false; // contador de desenhos (tecla I) soma a cena, não só o último passe
  if (lights.hemi) lights.hemi.intensity = ULTRA.ambient;
  if (lights.moon) lights.moon.intensity = ULTRA.moon;
  initMaterials(renderer); // reflexo dos metais e poças (materials.js)
  FLASH.mul = ULTRA.flashMul; // piscar do dano igual ao do Alto (o brilho deixava muito forte)

  const size = () => {
    const pr = renderer.getPixelRatio();
    return { w: Math.max(1, Math.floor(innerWidth)), h: Math.max(1, Math.floor(innerHeight)), pr };
  };
  const s0 = size();
  const target = new THREE.WebGLRenderTarget(s0.w * s0.pr, s0.h * s0.pr, { type: THREE.HalfFloatType, samples: 4 }); // 4 amostras = bordas lisas
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(s0.pr);
  composer.setSize(s0.w, s0.h);
  composer.addPass(new RenderPass(scene, camera));

  let ao = null;
  try {
    ao = new GTAOPass(scene, camera, s0.w, s0.h);
    ao.output = GTAOPass.OUTPUT.Default;
    ao.blendIntensity = ULTRA.ao.blend;
    ao.updateGtaoMaterial({ radius: ULTRA.ao.radius, distanceExponent: ULTRA.ao.distanceExponent, thickness: ULTRA.ao.thickness, scale: ULTRA.ao.scale, samples: 12 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    const aoRender = ao.render.bind(ao);
    ao.render = (...args) => { // esconde os efeitos só durante a passada dos cantos escuros
      const hid = [];
      hideFx(scene, hid);
      try { aoRender(...args); } finally { for (const o of hid) o.visible = true; }
    };
    const aoSize = ao.setSize.bind(ao); // meia resolução (a mistura final continua na resolução cheia)
    ao.setSize = (w, h) => aoSize(Math.max(1, Math.round(w * ULTRA.aoScale)), Math.max(1, Math.round(h * ULTRA.aoScale)));
    ao.setSize(s0.w * s0.pr, s0.h * s0.pr);
    composer.addPass(ao);
  } catch (e) { ao = null; }

  const bloom = new UnrealBloomPass(new THREE.Vector2(s0.w, s0.h), ULTRA.bloom.strength, ULTRA.bloom.radius, ULTRA.bloom.threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  for (const k of ['contrast', 'saturation', 'vibrance', 'vignette', 'cool', 'warm']) grade.uniforms[k].value = ULTRA.grade[k];
  composer.addPass(grade);
  const finish = new ShaderPass(FinishShader);
  finish.uniforms.sharpen.value = ULTRA.sharpen;
  composer.addPass(finish);

  const resize = () => {
    const s = size();
    composer.setPixelRatio(s.pr);
    composer.setSize(s.w, s.h);
    grade.uniforms.aspect.value = s.w / s.h;
    const px = 1 / Math.max(1, s.w * s.pr), py = 1 / Math.max(1, s.h * s.pr);
    finish.uniforms.texel.value.set(px, py);
    finish.uniforms.sharpen.value = ULTRA.sharpen * (1 + (1 - dynRes.scale) * 2.5); // resolução menor = mais nitidez
  };
  resize();
  onResize.add(resize);

  const shadows = createShadowSched(renderer, scene); // v229: sombras 1× por quadro; longe do movimento, quadros alternados
  const live = createLiveLight(scene); // Luz viva: magias e brilhos iluminam o chão (livelight.js)
  let tagAt = 0, lastNow = 0;
  return {
    composer, bloom, ao, grade, finish, live, shadows, target: null,
    render(now) {
      if (now - tagAt > 0.2) { tagAt = now; tagShadows(scene); } // coisas novas na cena
      live.update(Math.min(0.1, Math.max(0, now - lastNow)), this.target, now); lastNow = now;
      renderer.info.reset();
      shadows.plan();
      composer.render();
    },
  };
}
