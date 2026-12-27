// Convierte una canción en notas para cada instrumento.
const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, B: 11 };
const ESCALA = { menor: [0, 2, 3, 5, 7, 8, 10], mayor: [0, 2, 4, 5, 7, 9, 11] };
export const CANAL = { violin: 0, violin2: 1, piano: 2, guiL: 3, guiR: 4, pmL: 5, pmR: 6, solo: 7, bat: 9 };
function azar(txt) { let a = 0; for (const c of txt) a = (a * 31 + c.charCodeAt(0)) | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Batería en 16 pasos (12 en vals): K bombo, S caja, H platillo cerrado, O abierto, R ride, T timbal, C crash.
const BAT = {
  rock: { a: ['K..K..K...K.K...', '....S.......S...', 'h.H.h.H.h.H.h.O.'], c: ['K..KK..K..K.K..K', '....S.......S...', 'O...O...O...O...'] },
  punk: { a: ['K..K..K.K..K..K.', '..S...S...S...S.', 'H...H...H...H...'], c: ['K..K..K.K..K..K.', '..S...S...S...S.', 'O...O...O...O...'] },
  metal: { a: ['KKK.KKK.KKK.KKK.', '....S.......S...', 'H...H...H...H...'], c: ['K.KKK.KKK.KKK.KK', '....S.......S...', 'O...O...O...O...'] },
  galope: { a: ['K.KKK.KKK.KKK.KK', '....S.......S...', 'H...H...H...H...'], c: ['K.KKK.KKK.KKK.KK', '....S.......S...', 'R.R.R.R.R.R.R.R.'] },
  medio: { a: ['K.....K..KK.....', '........S.......', 'H...H...H...H...'], c: ['K..K..K...K..K..', '........S.......', 'O...O...O...O...'] },
  suave: { a: ['K.......K.K.....', '....s.......s...', 'h.h.h.h.h.h.h.h.'], c: ['K.....K.K.......', '....S.......S...', 'r.r.r.r.r.r.r.r.'] },
  vals: { a: ['K.....K..K..', '....S...S...', 'H.h.h.H.h.h.'], c: ['K..KK.K..KK.', '....S...S...', 'O...R...R...'] },
};
// Guitarra: X acorde abierto, x cuerda apagada, - se mantiene.
const GUI = {
  rock: { a: 'x.x.x.x.x.x.X-x.', c: 'X--X--X-X--X--X-' }, punk: { a: 'x.x.X-x.x.x.X-x.', c: 'X-X-X-X-X-X-X-X-' },
  metal: { a: 'X-xxX-xxX-xxxxX-', c: 'X-----xxX---X-X-' }, galope: { a: 'x.xxx.xxx.xxX---', c: 'X---x.xxX---x.xx' },
  medio: { a: 'X-------x.xxx...', c: 'X-------X-----X-' }, suave: { a: '................', c: 'X-------X-------' }, vals: { a: 'X---x.x.x.x.', c: 'X-----X---x.' },
};

export function arreglar(S) {
  const r = azar(S.id), ev = [], N = S.ritmo === 'vals' ? 12 : 16, paso = 60 / S.bpm / 4, esc = ESCALA[S.modo];
  const tonica = PC[S.tono], menor = S.modo === 'menor';
  const grado = (tok) => { const m = /^(#?)(\d+)$/.exec(tok), d = +m[2] - 1; return Math.floor(d / 7) * 12 + esc[d % 7] + (m[1] ? 1 : 0); };
  const acorde = (tok) => { const d = parseInt(tok) - 1, raiz = esc[d], n = [0, 2, 4].map((k) => esc[(d + k) % 7] + (d + k > 6 ? 12 : 0)); if (/M$/.test(tok)) n[1] = raiz + 4; return { raiz, n, pc: n.map((x) => ((x + tonica) % 12 + 12) % 12) }; };
  const T = (c, p) => (c * N + p) * paso;
  const nota = (canal, c, p, dur, n, v, j = 0.006) => { const t = Math.max(0, T(c, p) + (r() - 0.5) * j); ev.push({ t, canal, n: Math.round(n), v: Math.max(1, Math.min(127, Math.round(v + (r() - 0.5) * 8))), d: Math.max(0.03, dur * paso) }); };
  const cc = (canal, t, num, v) => ev.push({ t: Math.max(0, t), canal, cc: num, v: Math.round(Math.max(0, Math.min(127, v))) });
  const base = (lo, x) => { let n = tonica + x; while (n < lo) n += 12; while (n >= lo + 12) n -= 12; return n; };

  /** Canta una melodía. `alt` mueve octavas; `tercera` la armoniza por debajo. */
  function cantar(quien, c0, texto, acordes, { v = 100, alt = 0, tercera = false, fin = false } = {}) {
    const compases = texto.split('|');
    // Si la frase queda demasiado aguda para el instrumento, baja una octava entera.
    const lo = { violin: 62, violin2: 62, solo: 57, piano: 62 }[quien], tope = { violin: 91, violin2: 91, solo: 90, piano: 86 }[quien];
    const agudo = Math.max(...texto.match(/#?\d+(?=\.)/g).filter((g) => g !== '0').map(grado));
    while (base(lo, 0) + agudo + alt * 12 > tope) alt--;
    compases.forEach((b, i) => {
      let p = 0;
      const ch = acorde(acordes[i % acordes.length]);
      b.trim().split(/\s+/).forEach((tk, j, arr) => {
        const [g, d] = tk.split('.'), dur = +d * 2;
        if (g !== '0') {
          let x = grado(g);
          // Evita el choque de semitono justo encima de una nota del acorde en los tiempos fuertes.
          const pc = (y) => ((y + tonica) % 12 + 12) % 12;
          if (p % 4 === 0 && !g.startsWith('#') && ch.pc.includes((pc(x) + 11) % 12) && !ch.pc.includes(pc(x))) x -= 1;
          if (/7$/.test(g) && !g.startsWith('#') && ch.pc.includes(pc(x + 1)) && /5M/.test(acordes[i % acordes.length])) x += 1;
          if (fin && /^1$/.test(acordes[i % acordes.length]) && i === compases.length - 1 && j === arr.length - 1) x = Math.round(x / 12) * 12;
          if (tercera) { let q = ch.n.map((y) => { let z = y; while (z >= x - 2) z -= 12; return z; }).sort((a, b2) => b2 - a)[0]; x = q; }
          const n = base(lo, 0) + x + alt * 12, canal = CANAL[quien], t = T(c0 + i, p);
          const acento = p % 8 === 0 ? 8 : p % 4 === 0 ? 3 : -4;
          if (quien === 'piano') { nota(canal, c0 + i, p, dur, n, v + acento); nota(canal, c0 + i, p, dur, n + 12, v + acento - 14); }
          else {
            nota(canal, c0 + i, p, dur + (quien === 'solo' ? 0.1 : 0.5), n, v + acento, 0.008);
            // El arco crece y las notas largas vibran.
            if (dur >= 4) { for (let k = 0; k <= 4; k++) cc(canal, t + (k / 4) * dur * paso * 0.8, 11, 98 + 27 * Math.sin((k / 4) * 2.2)); cc(canal, t, 1, 0); cc(canal, t + Math.min(0.18, dur * paso * 0.4), 1, quien === 'solo' ? 62 : 48); }
            else { cc(canal, t, 11, 116); cc(canal, t, 1, 6); }
          }
        }
        p += dur;
      });
    });
  }
  const lider = { g: 'solo', v: 'violin', p: 'piano' };

  function bateria(c, tipo, { crash = false, redoble = 0, v = 1 } = {}) {
    const [k, s, h] = BAT[S.ritmo][tipo], b = CANAL.bat;
    for (let p = 0; p < N; p++) {
      const enRedoble = redoble && p >= N - redoble;
      if (k[p] === 'K') nota(b, c, p, 1, 36, (p % 4 ? 98 : 116) * v, 0.003);
      if (enRedoble) { const u = (p - N + redoble) / redoble; nota(b, c, p, 1, u < 0.35 ? 38 : u < 0.6 ? 48 : u < 0.8 ? 45 : 41, (88 + 34 * u) * v, 0.003); continue; }
      if (s[p] !== '.') nota(b, c, p, 1, s[p] === 's' ? 37 : 38, (s[p] === 's' ? 80 : 118) * v, 0.003);
      if (h[p] !== '.' && !(crash && p === 0)) nota(b, c, p, 1, { H: 42, h: 42, O: 46, R: 51, r: 51 }[h[p]], ({ H: 92, h: 66, O: 92, R: 92, r: 66 }[h[p]] - (p % 8 ? 6 : 0)) * v, 0.004);
    }
    if (crash) { nota(b, c, 0, 4, 49, 116 * v); nota(b, c, 0, 1, 36, 120 * v); }
  }
  function guitarras(c, tok, patron, { v = 104 } = {}) {
    const ch = acorde(tok), raiz = base(38, ch.raiz), quinta = ((ch.n[2] - ch.raiz) + 12) % 12;
    for (let p = 0; p < N; p++) {
      const x = patron[p];
      if (x !== 'X' && x !== 'x') continue;
      let d = 1; while (p + d < N && patron[p + d] === '-') d++;
      for (const [abierta, apagada] of [[CANAL.guiL, CANAL.pmL], [CANAL.guiR, CANAL.pmR]]) {
        if (x === 'X') for (const y of quinta === 7 ? [0, 7, 12] : [0, 12]) nota(abierta, c, p, d * 0.94, raiz + y, v + (p % 4 ? -8 : 4), 0.014);
        else for (const y of [0, 7]) nota(apagada, c, p, 0.9, raiz + y, v - 4 + (p % 4 ? -10 : 6), 0.01);
      }
    }
  }
  function piano(c, tok, modo, v = 82) {
    const ch = acorde(tok), k = CANAL.piano, bajo = base(34, ch.raiz), voz = ch.n.map((x) => base(57, x)).sort((a, b) => a - b);
    if (modo === 'arpegio') { const o = [voz[0], voz[1], voz[2], voz[0] + 12, voz[2], voz[1]]; for (let p = 0; p < N; p += 2) nota(k, c, p, 3, o[(p / 2) % 6], v + (p % 8 ? -8 : 4)); nota(k, c, 0, N, bajo, v); nota(k, c, N / 2, N / 2, bajo + 12, v - 10); }
    else if (modo === 'veloz') { const o = [voz[0] + 12, voz[1] + 12, voz[2] + 12, voz[1] + 12]; for (let p = 0; p < N; p++) nota(k, c, p, 1.4, o[p % 4], v - 6 + (p % 4 ? -10 : 6)); nota(k, c, 0, N, bajo, v + 6); nota(k, c, 0, N, bajo + 12, v); }
    else { for (const p of N === 12 ? [0, 4, 8] : [0, 6, 12]) { for (const n of voz) nota(k, c, p, 4, n, v); if (p === 0 || p === 12) nota(k, c, p, 4, bajo, v + 8); } nota(k, c, 0, N, bajo + 12, v); }
  }
  function colchon(c, tok, v = 74, alto = 0) {
    const ch = acorde(tok), n = ch.n.map((x) => base(64 + alto, x)).sort((a, b) => a - b);
    nota(CANAL.violin2, c, 0, N + 0.6, n[0], v); nota(CANAL.violin2, c, 0, N + 0.6, n[1], v - 6);
    for (let k = 0; k <= 4; k++) cc(CANAL.violin2, T(c, (k / 4) * N * 0.95), 11, 84 + 34 * Math.sin((k / 4) * Math.PI));
    cc(CANAL.violin2, T(c, 0), 1, 30);
  }
  /** Solo: frases que alternan notas largas con vibrato, escalas y arpegios sobre cada acorde. */
  function improvisar(quien, c0, acordes, compases) {
    const canal = CANAL[quien], lo = quien === 'solo' ? 60 : 64, tope = quien === 'solo' ? 15 : 12; let d = 7;
    for (let i = 0; i < compases; i++) {
      const tok = acordes[i % acordes.length], ch = acorde(tok), frase = ['larga', 'escala', 'arpegio', 'remate'][i % 4];
      const alt = (g) => { const x = Math.floor(g / 7) * 12 + esc[((g % 7) + 7) % 7]; return base(lo, 0) + (/5M/.test(tok) && menor && ((g % 7) + 7) % 7 === 6 ? x + 1 : x); };
      const cerca = (g) => { let m = g; for (let k = 0; k < 7; k++) for (const u of [g + k, g - k]) if (ch.pc.includes(((alt(u) % 12) + 12) % 12)) return u; return m; };
      d = Math.max(2, Math.min(tope, cerca(d)));
      if (frase === 'larga' || (frase === 'remate' && i === compases - 1)) {
        cc(canal, T(c0 + i, 0), 1, 0); cc(canal, T(c0 + i, 3), 1, 70); cc(canal, T(c0 + i, 0), 11, 122);
        nota(canal, c0 + i, 0, N * 0.5, alt(d), 116); nota(canal, c0 + i, N * 0.5, 2, alt(d + 1), 104); nota(canal, c0 + i, N * 0.5 + 2, 2, alt(d), 104); d = cerca(d - 2); nota(canal, c0 + i, N * 0.5 + 4, N * 0.5 - 4, alt(d), 112);
      } else if (frase === 'arpegio') {
        cc(canal, T(c0 + i, 0), 1, 5); const tonos = []; for (let g = -1; g < tope + 2; g++) if (ch.pc.includes(((alt(g) % 12) + 12) % 12)) tonos.push(g);
        let k = Math.max(0, tonos.findIndex((g) => g >= d - 3)); for (let p = 0; p < N; p++) { const u = p % 8 < 4 ? p % 8 : 8 - (p % 8); d = tonos[Math.min(tonos.length - 1, k + u)]; nota(canal, c0 + i, p, 1.05, alt(d), p % 4 ? 96 : 112); }
      } else {
        cc(canal, T(c0 + i, 0), 1, 5); let dir = d > 9 ? -1 : 1;
        for (let p = 0; p < N; p++) { nota(canal, c0 + i, p, 1.05, alt(d), p % 4 ? 96 : 113); d += p % 4 === 3 ? -2 * dir : dir; if (d >= tope) dir = -1; if (d < 1) dir = 1; }
      }
    }
  }

  const E = S.estrofa.split(' '), Q = S.puente.split(' '), C = S.estribillo.split(' '), G = GUI[S.ritmo], suave = S.ritmo === 'suave';
  const [lv, lc, ls] = [...S.lider], secciones = []; let c = 0;
  const seccion = (nombre, n, f) => { secciones.push({ nombre, t: T(c, 0) }); f(c); c += n; };
  const intro = () => seccion('intro', 4, (a) => {
    for (let i = 0; i < 4; i++) {
      if (S.lider[0] === 'g') guitarras(a + i, C[i], G.a); else piano(a + i, C[i], S.ritmo === 'metal' || S.ritmo === 'punk' ? 'veloz' : 'arpegio', 88);
      if (i > 1 && !suave) { bateria(a + i, 'a', { v: 0.8, redoble: i === 3 ? 8 : 0 }); if (S.lider[0] !== 'g') guitarras(a + i, C[i], G.a, { v: 92 }); }
      if (i > 1) colchon(a + i, C[i], 66);
    }
  });
  const estrofa = (vez) => seccion('estrofa', 8, (a) => {
    const q = vez === 1 ? lv : { p: 'v', v: 'g', g: 'v' }[lv];
    for (let i = 0; i < 8; i++) {
      const k = E[i % 4]; bateria(a + i, 'a', { crash: i === 0, redoble: i === 7 ? 4 : 0, v: suave ? 0.7 : 0.94 }); guitarras(a + i, k, G.a, { v: 98 });
      if (q !== 'p') piano(a + i, k, vez === 1 ? 'golpes' : 'arpegio', suave ? 72 : 70); else if (suave) piano(a + i, k, 'arpegio', 58);
      if (vez === 2 && q !== 'v') colchon(a + i, k, 62);
    }
    const alto = lider[q]; cantar(alto, a, S.V, E, { v: 100 }); cantar(alto, a + 4, S.V, E, { v: 106, alt: vez === 2 && q === 'v' ? 1 : 0 });
  });
  const pre = () => seccion('puente', 4, (a) => { for (let i = 0; i < 4; i++) { guitarras(a + i, Q[i], suave ? G.a : N === 12 ? 'X-----X-----' : 'X-------X-------'); bateria(a + i, i < 2 ? 'a' : 'c', { crash: i === 0, redoble: i === 3 ? (N === 12 ? 8 : 12) : 0 }); piano(a + i, Q[i], 'veloz', 76); colchon(a + i, Q[i], 84, i > 1 ? 5 : 0); } });
  const estribillo = (final) => seccion('estribillo', 8, (a) => {
    for (let i = 0; i < 8; i++) { const k = C[i % 4]; bateria(a + i, 'c', { crash: i % 4 === 0, redoble: i === 7 ? 6 : 0, v: suave ? 0.76 : 1 }); guitarras(a + i, k, G.c, { v: suave ? 78 : 110 }); piano(a + i, k, final ? 'veloz' : 'golpes', suave ? 74 : 84); if (lc !== 'v') colchon(a + i, k, 76); }
    const q = lider[lc]; cantar(q, a, S.C, C, { v: 112 }); cantar(q, a + 4, S.C, C, { v: 116, fin: true });
    if (final) { if (q === 'violin') { cantar('violin2', a, S.C, C, { v: 92, tercera: true }); cantar('violin2', a + 4, S.C, C, { v: 94, tercera: true }); } cantar('solo', a + (q === 'solo' ? 0 : 4), S.C, C, { v: 100, alt: q === 'solo' ? 1 : 0 }); }
  });
  const solo = () => seccion('solo', 8, (a) => { for (let i = 0; i < 8; i++) { const k = E[i % 4]; bateria(a + i, 'c', { crash: i === 0 || i === 4, redoble: i === 7 ? 8 : 0, v: suave ? 0.75 : 1 }); guitarras(a + i, k, G.a === GUI.suave.a ? G.c : G.a); piano(a + i, k, 'golpes', 72); } improvisar(ls === 'g' ? 'solo' : 'violin', a, E, 8); });
  const calma = () => seccion('calma', 4, (a) => { for (let i = 0; i < 4; i++) { piano(a + i, C[i], 'arpegio', 78); if (i === 3 && !suave) for (let p = 0; p < N; p++) nota(CANAL.bat, a + i, p, 1, 38, 40 + (p / N) * 78); if (i === 0) nota(CANAL.bat, a, 0, 4, 49, 84); } cantar(lc === 'v' ? 'violin' : 'violin', a, S.C, C, { v: 84 }); });
  const final = () => seccion('final', 2, (a) => { guitarras(a, '1', 'X' + '-'.repeat(N - 1)); piano(a, '1', 'golpes', 90); colchon(a, '1', 88); for (const q of ['violin', 'solo']) { const n = base(q === 'solo' ? 60 : 67, 0); cc(CANAL[q], T(a, 0), 11, 120); cc(CANAL[q], T(a, 3), 1, 60); nota(CANAL[q], a, 0, N * 1.6, n, 108); } for (const n of [36, 49, 57]) nota(CANAL.bat, a, 0, 4, n, 118); for (const x of [0, 12]) nota(CANAL.piano, a, 0, N * 2, base(34, x) + (x ? 12 : 0), 100); });
  intro(); estrofa(1); pre(); estribillo(false); estrofa(2); pre(); estribillo(false); if (N === 12) { estrofa(1); pre(); estribillo(false); } solo(); calma(); estribillo(true); final();
  return { ev: ev.sort((x, y) => x.t - y.t || (y.cc ? 1 : 0) - (x.cc ? 1 : 0)), dura: T(c, 0) + 1.6, secciones };
}
