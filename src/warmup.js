// Sem travadas quando aparece coisa nova (01/12): efeitos das lendárias, inimigos e peças de uma sala nova.
// A primeira vez que um material aparece, a placa de vídeo precisa "montar" o desenho dele (compilar o shader),
// e o jogo parava esperando. Agora: cada quadro procura objetos com material nunca visto, deixa esses objetos
// escondidos (só eles, por alguns quadros) e pede para montar em segundo plano; quando fica pronto, mostra.
// Usa a camada 0 da câmera para esconder (não mexe em .visible, que o jogo usa).
export function createWarmup(renderer) {
  const seen = new Set();       // "jeitos" de desenhar já montados
  const known = new WeakSet();   // materiais já conferidos (não segura memória)
  const gl = renderer.getContext();
  const parallel = !!(gl && gl.getExtension && gl.getExtension('KHR_parallel_shader_compile'));
  const MAX_WAIT = 1200; // ms: mostra de qualquer jeito depois disso
  let batches = [];      // { list: [obj, mask], until, done }
  const fresh = [];
  // "Jeito" de desenhar: o que muda o shader (tipo, texturas, sombra, esqueleto…). Materiais iguais nesse jeito
  // reaproveitam o mesmo shader e não travam.
  const sig = (o, m) => {
    let k = m.type + (o.isSkinnedMesh ? '|s' : '') + (o.isInstancedMesh ? '|i' : '') + (o.receiveShadow ? '|r' : '') + (o.morphTargetInfluences ? '|m' : '')
      + (m.map ? '|map' : '') + (m.normalMap ? '|nm' : '') + (m.emissiveMap ? '|em' : '') + (m.alphaMap ? '|am' : '') + (m.envMap ? '|env' : '')
      + (m.vertexColors ? '|vc' : '') + (m.transparent ? '|t' : '') + (m.alphaTest > 0 ? '|at' : '') + '|' + m.side + (m.fog ? '|f' : '') + (m.flatShading ? '|fs' : '')
      + (m.sizeAttenuation === false ? '|sa' : '') + (m.dithering ? '|d' : '');
    if (m.isShaderMaterial) k += '|' + m.vertexShader + '|' + m.fragmentShader + '|' + JSON.stringify(m.defines || {}) + (m.lights ? '|L' : '');
    if (m.onBeforeCompile && m.customProgramCacheKey) k += '|' + m.customProgramCacheKey();
    return k;
  };
  const objKey = (o) => (o.isSkinnedMesh ? 's' : '') + (o.isInstancedMesh ? 'i' : '') + (o.receiveShadow ? 'r' : '');
  const proxy = { children: null, traverse(cb) { for (const c of this.children) c.traverse(cb); }, traverseVisible(cb) { for (const c of this.children) c.traverseVisible(cb); } };
  const api = {
    enabled: parallel, // sem montagem em segundo plano não adianta esconder (a espera seria a mesma)
    hidden: 0,
    check(scene, camera) {
      const now = performance.now();
      // Lotes prontos (ou que demoraram demais): mostra os objetos de volta.
      if (batches.length) {
        batches = batches.filter((b) => {
          if (!b.done && now < b.until) return true;
          for (const [o, mask] of b.list) if (o.layers.mask === 0) o.layers.mask = mask;
          api.hidden -= b.list.length;
          return false;
        });
      }
      if (!api.enabled) return;
      fresh.length = 0;
      scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material || o.layers.mask === 0) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        let isNew = false;
        const ok = objKey(o);
        if (o.userData._wk === ok && mats.every((m) => known.has(m))) return; // nada mudou neste objeto
        o.userData._wk = ok;
        for (const m of mats) { known.add(m); const k = sig(o, m); if (!seen.has(k)) { seen.add(k); isNew = true; } }
        if (isNew) fresh.push(o);
      });
      if (!fresh.length) return;
      const b = { list: fresh.map((o) => [o, o.layers.mask]), until: now + MAX_WAIT, done: false };
      for (const [o] of b.list) o.layers.mask = 0;
      api.hidden += b.list.length;
      batches.push(b);
      proxy.children = b.list.map(([o]) => o); // monta só os novos (as luzes vêm da cena)
      try { renderer.compileAsync(proxy, camera, scene).then(() => { b.done = true; }, () => { b.done = true; }); } catch (e) { b.done = true; }
    },
  };
  return api;
}
