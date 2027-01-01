// Los temas de Historia: pueblos, caminos, cuevas y la hoguera. Más tranquilos que los de combate, con un instrumento propio de cada lugar.
// Uso: node pueblos.mjs banco.sf3 carpeta_node_modules salida id   (un proceso por canción)
// Melodía igual que en canciones.mjs: grado.duración en corcheas; 0 es silencio. Cada | es un compás de 8 corcheas, o de 6 si `tres`.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { SR, dB, filtro, master, sala, sonoridad } from './mezcla.mjs';

const GM = { flauta: [73, 'Flauta'], violin: [40, 'Violín'], piano: [0, 'Piano'], guitarra: [24, 'Guitarra española'], folk: [25, 'Guitarra acústica'], arpa: [46, 'Arpa'], acordeon: [21, 'Acordeón'], oboe: [68, 'Oboe'], clarinete: [71, 'Clarinete'], salterio: [15, 'Salterio'], marimba: [12, 'Marimba'], celesta: [8, 'Celesta'], campanas: [9, 'Campanillas'], zampona: [75, 'Zampoña'], ocarina: [79, 'Ocarina'], trompa: [60, 'Trompa'], chelo: [42, 'Chelo'], coro: [52, 'Coro'], cuerdas: [48, 'Cuerdas'], lentas: [49, 'Cuerdas'], pizz: [45, 'Cuerdas pulsadas'], bajo: [32, 'Contrabajo'], arco: [43, 'Contrabajo'] };
// Percusión en corcheas: g grave, t tambor, p pandereta, s maraca, i triángulo, y yunque.
const GOLPE = { g: [41, 84], t: [45, 70], p: [54, 52], s: [70, 46], i: [81, 50], y: [53, 74], c: [37, 52] };
const t = (id, titulo, uso, animo, tono, modo, bpm, v, p, A, a, B, b, tres = false) => ({ id, titulo, uso, animo, tono, modo, bpm, v, p, A, a, B, b, tres });
// v: [voz A, voz B, arpegio, colchón, bajo, adorno]
export const PUEBLOS = [
  t('manana_en_alborada', 'Mañana en Alborada', 'aldea', 'Soleada y campesina', 'G', 'mayor', 106, ['flauta', 'violin', 'guitarra', 'cuerdas', 'bajo', 'campanas'], ['g.s.t.s.', 's.p.s.p.'],
    '1 5 6 4 1 5 4 5', '5.2 3.1 4.1 5.4 | 5.1 6.1 7.2 9.4 | 8.2 6.1 8.1 10.3 9.1 | 8.2 6.2 6.4 | 5.2 3.1 4.1 5.2 8.2 | 7.2 5.1 7.1 9.4 | 8.2 6.2 4.2 6.2 | 5.6 0.2',
    '4 5 3 6 2 5 1 1', '6.2 8.2 11.3 10.1 | 9.2 7.2 5.4 | 10.3 9.1 7.2 5.2 | 8.6 6.2 | 9.2 8.1 6.1 4.4 | 7.2 6.1 5.1 2.4 | 3.2 5.2 8.4 | 8.6 0.2'),
  t('yunques_y_ascuas', 'Yunques y Ascuas', 'forja', 'Recia y trabajadora', 'D', 'menor', 112, ['clarinete', 'violin', 'salterio', 'cuerdas', 'arco', 'trompa'], ['g..yg.y.', 't.p.t.p.'],
    '1 1 7 1 6 7 1 5M', '1.2 5.1 4.1 3.2 1.2 | 3.1 4.1 5.2 8.4 | 7.2 5.1 4.1 2.2 4.2 | 5.6 0.2 | 6.2 8.1 7.1 6.2 3.2 | 4.1 5.1 7.2 9.4 | 8.2 7.1 5.1 3.2 1.2 | 2.3 #7.1 5.4',
    '4 1 6 3 4 6 5M 1', '8.3 6.1 4.4 | 8.2 7.1 5.1 3.4 | 10.3 8.1 6.2 8.2 | 7.6 5.2 | 6.2 8.2 11.3 10.1 | 10.2 8.1 6.1 8.4 | 9.2 #7.2 5.4 | 8.6 0.2'),
  t('canto_de_la_bruma', 'Canto de la Bruma', 'puerto', 'Marinera y nostálgica', 'A', 'menor', 138, ['acordeon', 'violin', 'arpa', 'lentas', 'arco', 'campanas'], ['g..s.s', 's..i.s'],
    '1 7 6 5 1 4 5M 1', '5.3 8.2 7.1 | 7.3 4.3 | 6.2 5.1 3.3 | 5.6 | 8.3 10.2 9.1 | 8.2 6.1 4.3 | 5.2 #7.1 9.3 | 8.5 0.1',
    '6 3 7 1 4 1 5M 1', '10.3 8.3 | 10.2 7.1 5.3 | 9.3 11.2 9.1 | 8.6 | 11.2 10.1 8.2 6.1 | 8.2 5.1 3.3 | #7.3 9.2 #7.1 | 8.5 0.1', true),
  t('campanillas_al_viento', 'Campanillas al Viento', 'raizalta', 'Aérea y encantada', 'E', 'mayor', 94, ['zampona', 'flauta', 'arpa', 'coro', 'bajo', 'celesta'], ['i...s...', 's.i.s.s.'],
    '1 4 1 5 6 4 2 5', '5.3 6.1 8.4 | 6.2 8.1 9.1 8.4 | 10.3 9.1 8.2 5.2 | 9.6 7.2 | 8.3 10.1 12.4 | 11.2 10.1 8.1 6.4 | 9.3 8.1 6.2 4.2 | 5.6 0.2',
    '4 5 6 3 4 1 5 1', '11.3 10.1 8.4 | 9.3 11.1 12.4 | 13.3 12.1 10.4 | 10.2 9.1 7.1 5.4 | 8.2 6.2 11.4 | 10.2 8.2 5.4 | 7.2 9.2 7.2 5.2 | 8.6 0.2'),
  t('donde_se_cruzan_los_caminos', 'Donde se Cruzan los Caminos', 'encrucijada', 'Festiva y bulliciosa', 'D', 'mayor', 126, ['violin', 'flauta', 'folk', 'cuerdas', 'bajo', 'acordeon'], ['g.p.t.p.', 'gsptgspt'],
    '1 1 4 5 1 6 4 5', '5.1 6.1 8.2 8.1 9.1 10.2 | 10.1 9.1 8.1 6.1 5.4 | 6.1 8.1 11.2 10.1 9.1 8.2 | 9.3 7.1 5.4 | 5.1 6.1 8.2 8.1 9.1 10.2 | 12.2 10.1 9.1 8.4 | 11.1 10.1 8.2 6.1 8.1 6.2 | 7.2 9.2 5.4',
    '6 3 4 1 2 6 5 1', '13.2 12.1 10.1 8.4 | 12.2 10.1 9.1 7.4 | 11.2 10.1 8.1 6.2 8.2 | 10.6 8.2 | 9.1 10.1 11.2 9.4 | 8.1 9.1 10.2 8.4 | 9.2 7.2 9.1 8.1 7.2 | 8.6 0.2'),
  t('pradera_abierta', 'Pradera Abierta', 'pradera', 'Amplia y caminante', 'C', 'mayor', 116, ['violin', 'trompa', 'folk', 'cuerdas', 'bajo', 'flauta'], ['g..tg.t.', 'g.stg.st'],
    '1 5 4 1 6 4 2 5', '1.2 5.4 4.1 3.1 | 2.3 5.1 5.4 | 6.3 8.1 6.2 4.2 | 5.6 3.2 | 8.3 7.1 6.2 3.2 | 6.3 5.1 4.4 | 2.2 4.2 6.2 8.2 | 7.6 0.2',
    '4 1 5 6 4 1 5 1', '8.3 6.1 11.4 | 10.3 9.1 8.4 | 9.2 7.2 5.2 9.2 | 10.6 8.2 | 11.3 10.1 9.2 8.2 | 8.3 5.1 3.4 | 7.3 6.1 5.2 2.2 | 1.6 0.2'),
  t('camino_de_ceniza', 'Camino de Ceniza', 'ceniza', 'Árida y vigilante', 'E', 'menor', 100, ['oboe', 'chelo', 'guitarra', 'lentas', 'arco', 'salterio'], ['g.....t.', 'g..t..g.'],
    '1 1 6 7 1 4 5M 1', '5.4 4.1 3.1 1.2 | 5.3 7.1 5.4 | 6.3 5.1 3.4 | 4.3 2.1 7.4 | 8.3 7.1 5.2 3.2 | 4.3 6.1 8.4 | #7.2 5.2 9.4 | 8.6 0.2',
    '6 7 1 3 4 1 5M 5M', '10.4 8.2 6.2 | 9.3 7.1 4.4 | 8.3 5.1 3.2 5.2 | 7.6 5.2 | 8.3 6.1 4.2 6.2 | 5.3 3.1 1.4 | 2.3 4.1 #7.4 | 5.6 0.2'),
  t('luces_en_la_marisma', 'Luces en la Marisma', 'marisma', 'Húmeda y misteriosa', 'F#', 'menor', 120, ['clarinete', 'flauta', 'marimba', 'coro', 'arco', 'celesta'], ['g..s..', 's.ts.i'],
    '1 6 1 7 4 1 5M 1', '1.3 5.2 4.1 | 3.3 6.3 | 5.3 8.2 7.1 | 4.5 0.1 | 6.2 8.1 6.2 4.1 | 5.3 3.3 | 2.2 #7.1 9.3 | 8.5 0.1',
    '4 7 3 6 4 2 5M 1', '8.3 11.3 | 9.2 7.1 4.3 | 7.3 10.3 | 8.2 6.1 3.3 | 6.2 8.1 11.3 | 9.3 6.3 | 5.2 #7.1 9.2 #7.1 | 8.5 0.1', true),
  t('el_bosque_callado', 'El Bosque Callado', 'callado', 'Silenciosa y atenta', 'B', 'menor', 88, ['ocarina', 'violin', 'arpa', 'lentas', 'arco', 'celesta'], ['g.......', 'g...i...'],
    '1 3 6 4 1 3 7 1', '5.4 8.4 | 7.3 5.1 5.4 | 6.3 8.1 10.4 | 8.6 6.2 | 5.4 8.3 9.1 | 10.3 7.1 5.4 | 9.2 7.2 4.2 2.2 | 1.6 0.2',
    '6 7 1 1 4 6 5M 1', '10.3 8.1 6.4 | 9.3 11.1 9.4 | 12.3 10.1 8.4 | 8.6 0.2 | 11.3 10.1 8.2 6.2 | 10.3 8.1 6.4 | 9.3 8.1 #7.4 | 8.6 0.2'),
  t('llanura_de_tormentas', 'Llanura de Tormentas', 'llanura', 'Tensa y heroica', 'G', 'menor', 124, ['trompa', 'violin', 'folk', 'cuerdas', 'arco', 'piano'], ['g.ggt.g.', 'gtggtgtt'],
    '1 6 3 7 1 6 4 5M', '1.3 5.1 5.4 | 6.3 5.1 3.4 | 7.3 5.1 3.2 5.2 | 4.6 2.2 | 8.3 7.1 5.4 | 6.2 8.2 10.4 | 8.2 6.2 4.2 6.2 | 5.3 #7.1 9.4',
    '6 7 1 3 6 4 5M 1', '10.3 9.1 8.2 6.2 | 9.3 11.1 9.4 | 12.3 10.1 8.4 | 10.3 9.1 7.4 | 8.2 10.2 13.4 | 11.3 10.1 8.4 | 9.2 #7.2 9.2 11.2 | 8.6 0.2'),
  t('bajo_la_tierra', 'Bajo la Tierra', 'hondo', 'Profunda y fría', 'C', 'menor', 84, ['chelo', 'coro', 'celesta', 'lentas', 'arco', 'piano'], ['g.......', 'g.....t.'],
    '1 6 4 5M 1 6 2 5M', '1.4 3.4 | 6.6 5.2 | 4.4 6.4 | 5.6 0.2 | 8.4 5.4 | 6.3 5.1 3.4 | 4.4 2.4 | #7.6 0.2',
    '6 3 4 1 6 7 5M 1', '8.4 10.4 | 7.6 5.2 | 6.4 8.4 | 5.6 0.2 | 10.4 8.4 | 9.4 7.4 | 9.4 #7.4 | 8.6 0.2'),
  t('cuatro_junto_al_fuego', 'Cuatro Junto al Fuego', 'fogata', 'Íntima y cálida', 'F', 'mayor', 80, ['guitarra', 'violin', 'piano', 'lentas', 'bajo', 'flauta'], ['........', '....s...'],
    '1 3 4 1 6 2 4 5', '3.2 5.2 8.3 7.1 | 7.3 5.1 3.4 | 6.2 8.2 6.2 4.2 | 5.6 0.2 | 8.2 10.2 8.2 6.2 | 9.3 8.1 6.4 | 6.2 5.1 4.1 6.2 8.2 | 7.6 0.2',
    '4 5 3 6 4 5 1 1', '8.3 9.1 11.4 | 9.3 8.1 7.4 | 10.3 9.1 7.2 5.2 | 8.6 0.2 | 6.3 8.1 11.2 10.2 | 9.3 7.1 5.4 | 8.3 5.1 3.4 | 1.6 0.2'),
];

const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, B: 11 }, ESCALA = { menor: [0, 2, 3, 5, 7, 8, 10], mayor: [0, 2, 4, 5, 7, 9, 11] };
const SOSTIENE = new Set(['flauta', 'violin', 'acordeon', 'oboe', 'clarinete', 'zampona', 'ocarina', 'trompa', 'chelo', 'coro']);
const GRAVE = new Set(['chelo', 'trompa', 'coro', 'guitarra']);
/** Notas de cada voz. Forma: entrada, A, B, A con la otra voz y adornos, B con las dos, y cierre. */
export function tocar(S) {
  let a0 = 7; for (const c of S.id) a0 = (a0 * 31 + c.charCodeAt(0)) >>> 0;
  const r = () => { a0 = (a0 * 1664525 + 1013904223) >>> 0; return a0 / 4294967296; };
  const N = S.tres ? 6 : 8, paso = 60 / S.bpm / 2, esc = ESCALA[S.modo], k0 = PC[S.tono], ev = [], base = (lo, x) => { let n = k0 + x; while (n < lo) n += 12; while (n >= lo + 12) n -= 12; return n; };
  const grado = (g) => { const m = /^(#?)(\d+)$/.exec(g), d = +m[2] - 1; return Math.floor(d / 7) * 12 + esc[d % 7] + (m[1] ? 1 : 0); };
  const acorde = (x) => { const d = parseInt(x) - 1, n = [0, 2, 4].map((k) => esc[(d + k) % 7] + (d + k > 6 ? 12 : 0)); if (/M$/.test(x)) n[1] = esc[d] + 4; return n; };
  const nota = (ch, c, p, d, n, v) => ev.push({ t: Math.max(0, (c * N + p) * paso + (r() - 0.5) * 0.016), ch, n: Math.round(n), v: Math.max(1, Math.min(127, Math.round(v + (r() - 0.5) * 9))), d: Math.max(0.06, d * paso) });
  const cc = (ch, t0, num, v) => ev.push({ t: Math.max(0, t0), ch, cc: num, v: Math.round(v) });
  function canta(ch, quien, c0, texto, acordes, v, alt = 0) {
    const lo = GRAVE.has(quien) ? 50 : 62, tope = GRAVE.has(quien) ? 79 : 91, notas = texto.match(/#?\d+(?=\.)/g).filter((g) => g !== '0').map(grado);
    while (base(lo, 0) + Math.max(...notas) + alt * 12 > tope) alt--;
    texto.split('|').forEach((b, i) => { let p = 0; const pcs = acorde(acordes[i]).map((x) => ((x % 12) + 12) % 12); for (const tk of b.trim().split(/\s+/)) { const [g, d] = tk.split('.'), dur = +d; if (g !== '0') {
      let x = grado(g); const q = ((x % 12) + 12) % 12;
      // En tiempo fuerte no se queda a un semitono por encima de una nota del acorde.
      if (p % 2 === 0 && g[0] !== '#' && !pcs.includes(q) && pcs.includes((q + 11) % 12)) x -= 1;
      if (/7$/.test(g) && g[0] !== '#' && pcs.includes((q + 1) % 12) && /5M/.test(acordes[i])) x += 1;
      const n = base(lo, 0) + x + alt * 12, t0 = ((c0 + i) * N + p) * paso;
      nota(ch, c0 + i, p, dur * (SOSTIENE.has(quien) ? 0.98 : 1.5), n, v + (p === 0 ? 7 : p % 4 ? -5 : 2));
      // Un mordente de vez en cuando, como quien toca de oído.
      if (dur >= 3 && r() < 0.22 && SOSTIENE.has(quien)) { ev[ev.length - 1].t += 0.07; ev.push({ t: t0, ch, n: n + 2, v: v - 12, d: 0.07 }); }
      if (SOSTIENE.has(quien)) { const L = dur * paso; for (let k = 0; k <= 4; k++) cc(ch, t0 + (k / 4) * L * 0.85, 11, 92 + (dur > 2 ? 30 : 16) * Math.sin(0.5 + (k / 4) * 2.3)); cc(ch, t0, 1, 0); if (dur > 2) cc(ch, t0 + L * 0.4, 1, 34); }
    } p += dur; } if (p !== N) throw new Error(`${S.id}: compás ${i + 1} mide ${p}: ${b}`); });
  }
  const arpegio = (c, x, v, lleno) => { const n = acorde(x).map((y) => base(52, y)).sort((a, b) => a - b), o = S.tres ? [n[0], n[1], n[2], n[0] + 12, n[2], n[1]] : [n[0], n[2], n[1] + 12, n[2], n[0] + 12, n[2], n[1] + 12, n[2]];
    for (let p = 0; p < N; p++) if (lleno || p % 2 === 0) nota(2, c, p, 2.2, o[p], v - (p % 2 ? 11 : 0)); };
  const colchon = (c, x, v) => { const n = acorde(x).map((y) => base(55, y)); for (const y of n) nota(3, c, 0, N + 0.4, y, v); for (let k = 0; k <= 4; k++) cc(3, (c * N + (k / 4) * N * 0.95) * paso, 11, 78 + 30 * Math.sin((k / 4) * Math.PI)); };
  const bajo = (c, x, sig, v) => { const n = acorde(x), b = base(33, n[0]), q = b + n[2] - n[0]; if (S.tres) { nota(4, c, 0, 2.8, b, v); nota(4, c, 3, 2.6, q, v - 12); } else { nota(4, c, 0, 3.6, b, v); nota(4, c, 4, 2, q, v - 10); nota(4, c, 6, 1.8, base(33, acorde(sig)[0]) > b ? b + 2 : b, v - 16); } };
  const ritmo = (c, q, v) => [...S.p[q]].forEach((g, p) => { if (GOLPE[g]) nota(9, c, p, 0.8, GOLPE[g][0], GOLPE[g][1] * v); });
  const adorno = (c, x, v) => { const n = acorde(x).map((y) => base(GRAVE.has(S.v[5]) ? 55 : 72, y)).sort((a, b) => a - b); if (SOSTIENE.has(S.v[5])) { nota(5, c, N / 2, N / 2, n[2], v); nota(5, c, 0, N / 2, n[1], v); } else n.forEach((y, i) => nota(5, c, N - 3 + i, 2, y, v)); };
  const A = S.A.split(' '), B = S.B.split(' '), [v1, v2] = S.v; let c = 0;
  const parte = (acs, f) => { acs.forEach((x, i) => f(c + i, x, acs[(i + 1) % acs.length], i)); };
  parte(A.slice(0, 2).concat(A.slice(-2)), (k, x, s, i) => { arpegio(k, x, 70, i > 1); if (i > 0) colchon(k, x, 46); if (i > 1) bajo(k, x, s, 74); if (i === 1 || i === 3) adorno(k, x, 58); }); c += 4;
  parte(A, (k, x, s) => { arpegio(k, x, 68, true); colchon(k, x, 52); bajo(k, x, s, 80); ritmo(k, 0, 0.8); }); canta(0, v1, c, S.a, A, 96); c += 8;
  parte(B, (k, x, s, i) => { arpegio(k, x, 70, true); colchon(k, x, 62); bajo(k, x, s, 84); ritmo(k, i < 4 ? 0 : 1, 0.9); if (i % 2) adorno(k, x, 56); }); canta(1, v2, c, S.b, B, 98); c += 8;
  parte(A, (k, x, s, i) => { arpegio(k, x, 70, true); colchon(k, x, 60); bajo(k, x, s, 84); ritmo(k, 1, 0.9); if (i % 2 === 0) adorno(k, x, 54); }); canta(1, v2, c, S.a, A, 92); c += 8;
  parte(B, (k, x, s, i) => { arpegio(k, x, 74, true); colchon(k, x, 68); bajo(k, x, s, 88); ritmo(k, 1, 1); if (i % 4 === 3) adorno(k, x, 58); }); canta(0, v1, c, S.b, B, 100); canta(1, v2, c + 4, S.b.split('|').slice(4).join('|'), B.slice(4), 84, -1); c += 8;
  // Los temas ligeros dan otra vuelta: la melodía pasa al arpegio y vuelven las dos voces.
  if (c * N * paso < 76) {
    parte(A, (k, x, s, i) => { arpegio(k, x, 76, true); if (i > 3) { bajo(k, x, s, 76); ritmo(k, 0, 0.8); } colchon(k, x, 54); if (i % 2) adorno(k, x, 60); }); canta(0, v1, c + 4, S.a.split('|').slice(4).join('|'), A.slice(4), 90); c += 8;
    parte(B, (k, x, s) => { arpegio(k, x, 74, true); colchon(k, x, 68); bajo(k, x, s, 88); ritmo(k, 1, 1); }); canta(1, v2, c, S.b, B, 100); canta(0, v1, c + 4, S.b.split('|').slice(4).join('|'), B.slice(4), 86, -1); c += 8;
  }
  nota(4, c, 0, N * 1.6, base(33, 0), 80); for (const y of acorde('1')) { nota(3, c, 0, N * 1.5, base(55, y), 58); } acorde('1').concat(12).forEach((y, i) => nota(2, c, i, N, base(52, y % 12) + (y > 11 ? 12 : 0), 72)); adorno(c, '1', 54); c += 1.6;
  return { ev: ev.sort((x, y) => x.t - y.t), dura: c * N * paso + 1.4 };
}
export const ficha = (S) => ({ id: S.id, titulo: S.titulo, uso: S.uso, animo: S.animo, bpm: S.bpm, tono: `${S.tono} ${S.modo}`, segundos: Math.round(tocar(S).dura + 0.8), instrumentos: [...new Set(S.v.map((x) => GM[x][1]))] });

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , banco, mods, out, id] = process.argv, raiz = path.resolve(mods, 'node_modules'), S = PUEBLOS.find((x) => x.id === id);
  const { BasicSoundBank, SoundBankLoader, SpessaSynthProcessor } = await import(pathToFileURL(`${raiz}/spessasynth_core/dist/index.js`)), { createMp3Encoder } = createRequire(pathToFileURL(`${raiz}/x.js`))('wasm-media-encoders');
  await BasicSoundBank.ready; const b = fs.readFileSync(banco), sf = SoundBankLoader.fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const { ev, dura } = tocar(S), N = Math.ceil((dura + 0.8) * SR), syn = new SpessaSynthProcessor(SR, { eventsEnabled: false }); await syn.processorInitialized; syn.soundBankManager.addSoundBank(sf, 'main');
  S.v.forEach((x, i) => syn.programChange(i, GM[x][0]));
  const stem = Array.from({ length: 16 }, () => [new Float32Array(N), new Float32Array(N)]), tl = new Float32Array(N), tr = new Float32Array(N), cola = [];
  for (const e of ev) if (e.cc !== undefined) cola.push([e.t, 0, e]); else cola.push([e.t, 2, e], [e.t + e.d, 1, e]);
  cola.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  for (let i = 0, k = 0; i < N; i += 128) { for (; k < cola.length && cola[k][0] <= i / SR; k++) { const [, q, e] = cola[k]; if (q === 0) syn.controllerChange(e.ch, e.cc, e.v); else if (q === 2) syn.noteOn(e.ch, e.n, e.v); else syn.noteOff(e.ch, e.n); } syn.process(tl, tr, i, Math.min(128, N - i), stem); }
  const L = new Float32Array(N), R = new Float32Array(N), sL = new Float32Array(N), sR = new Float32Array(N);
  // Nivel, lado y cuánto va a la sala: voz, segunda voz, arpegio, colchón, bajo, adorno y percusión.
  for (const [c, db, pan, sala0] of [[0, -18, -0.12, 0.5], [1, -18.5, 0.16, 0.5], [2, -24, -0.3, 0.4], [3, -27, 0, 0.7], [4, -23, 0, 0.1], [5, -27, 0.4, 0.8], [9, -26, 0.1, 0.35]]) {
    const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = (stem[c][0][i] + stem[c][1][i]) / 2;
    if (c !== 4 && c !== 9) filtro(m, 'hp', 110); if (c < 2) { filtro(m, 'pk', 2800, 1, -2); filtro(m, 'hs', 6500, 0.7, -1.5); }
    let s = 0, n = 0; for (let i = 0; i < N; i += 512) { let e = 0; for (let j = i; j < Math.min(N, i + 512); j++) e += m[j] * m[j]; if (e / 512 > 1e-7) { s += e / 512; n++; } }
    const g = n ? 10 ** (db / 20) / Math.sqrt(s / n + 1e-12) : 0, l = g * Math.cos((pan + 1) * Math.PI / 4) * 1.41, d = g * Math.sin((pan + 1) * Math.PI / 4) * 1.41;
    for (let i = 0; i < N; i++) { L[i] += m[i] * l; R[i] += m[i] * d; sL[i] += m[i] * l * sala0; sR[i] += m[i] * d * sala0; }
  }
  const [vL, vR] = sala(sL, sR, S.uso === 'hondo' ? 0.9 : 0.84); for (let i = 0; i < N; i++) { L[i] += vL[i] * 0.55; R[i] += vR[i] * 0.55; }
  filtro(L, 'hp', 34); filtro(R, 'hp', 34); master(L, R, -18);
  for (let i = 0, f = SR * 1.5; i < f; i++) { const g = i / f; L[N - 1 - i] *= g; R[N - 1 - i] *= g; }
  const enc = await createMp3Encoder(); enc.configure({ sampleRate: SR, channels: 2, bitrate: 112 });
  const tr2 = []; for (let i = 0; i < N; i += SR) tr2.push(Buffer.from(enc.encode([L.subarray(i, Math.min(N, i + SR)), R.subarray(i, Math.min(N, i + SR))]))); tr2.push(Buffer.from(enc.finalize())); fs.writeFileSync(`${out}/${id}.mp3`, Buffer.concat(tr2));
  console.log(JSON.stringify({ id, dura: +(N / SR).toFixed(1), lufs: +sonoridad(L, R).toFixed(1), pico: +dB(L.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toFixed(1), mudas: stem.slice(0, 6).map((x, i) => (x[0].some((v) => Math.abs(v) > 0.002) ? '' : S.v[i])).filter(Boolean) }));
}
