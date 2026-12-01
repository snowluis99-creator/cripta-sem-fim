// Configurações do jogador (ficam salvas neste navegador): volumes, tremida da câmera, dicas de controle e gráficos.
const KEY = 'cripta.config';
const DEFAULTS = { master: 100, music: 100, sfx: 100, shake: true, hints: false, hintsv: 1, gfx: 'ultra', gfxv: 2 };

function load() {
  const s = { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) Object.assign(s, JSON.parse(raw));
    else {
      // Botão de som antigo: 1 = sem música, 2 = mudo.
      const old = +(localStorage.getItem('cripta.som') || 0);
      if (old === 1) s.music = 0;
      if (old === 2) s.master = 0;
    }
  } catch (e) { /* sem localStorage: fica o padrão */ }
  for (const k of ['master', 'music', 'sfx']) s[k] = Math.max(0, Math.min(100, Math.round(+s[k] || 0)));
  s.shake = s.shake !== false; s.hints = s.hints !== false;
  // 01/12 interface limpa: a barra de comandos começa desligada (dá para ligar em Configurações).
  if (s.hintsv !== 1) { s.hints = false; s.hintsv = 1; }
  // 30/11: entrou o Ultra (visual novo). Quem estava no Alto (o antigo máximo) sobe para o Ultra uma vez.
  if (s.gfxv !== 2) { if (s.gfx === 'high') s.gfx = 'ultra'; s.gfxv = 2; }
  if (!['ultra', 'high', 'medium', 'low'].includes(s.gfx)) s.gfx = 'ultra';
  return s;
}

const listeners = new Set();
export const settings = {
  ...load(),
  // Muda um valor, salva e avisa quem precisa (som, câmera, dicas).
  set(key, value) {
    this[key] = value;
    try {
      const { master, music, sfx, shake, hints, hintsv, gfx, gfxv } = this;
      localStorage.setItem(KEY, JSON.stringify({ master, music, sfx, shake, hints, hintsv, gfx, gfxv }));
    } catch (e) { /* nada */ }
    listeners.forEach((cb) => cb(this, key));
  },
  onChange(cb) { listeners.add(cb); cb(this, null); },
};
