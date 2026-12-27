// Amplificador, espacio y masterización. Todo con filtros sencillos escritos aquí.
export const SR = 44100;
/** Filtro bicuadrático. tipo: hp, lp, pk (campana), hs, ls. */
export function filtro(x, tipo, f, q = 0.707, db = 0) {
  const w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (db / 40), sq = 2 * Math.sqrt(A) * al; let b0, b1, b2, a0, a1, a2;
  if (tipo === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (tipo === 'hp') { b0 = b2 = (1 + c) / 2; b1 = -(1 + c); a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (tipo === 'pk') { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  else if (tipo === 'hs') { b0 = A * (A + 1 + (A - 1) * c + sq); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - sq); a0 = A + 1 - (A - 1) * c + sq; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - sq; }
  else { b0 = A * (A + 1 - (A - 1) * c + sq); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - sq); a0 = A + 1 + (A - 1) * c + sq; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - sq; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2 + 1e-20; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
/** Saturación con la antiderivada de tanh: evita el siseo digital de la distorsión. */
function satura(x, g, sesgo = 0) {
  const F = (u) => { const a = Math.abs(u); return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2; }; let p = sesgo, Fp = F(p); const dc = Math.tanh(sesgo);
  for (let i = 0; i < x.length; i++) { const u = x[i] * g + sesgo, Fu = F(u), d = u - p; x[i] = (Math.abs(d) > 1e-4 ? (Fu - Fp) / d : Math.tanh((u + p) / 2)) - dc; p = u; Fp = Fu; }
  return x;
}
export function amplificador(x, { ganancia = 26, medios = 0 } = {}) {
  filtro(x, 'hp', 95); filtro(x, 'pk', 780, 0.7, 5); satura(x, ganancia, 0.12); filtro(x, 'hp', 70); filtro(x, 'lp', 7000); satura(x, 2.1, -0.08);
  filtro(x, 'hp', 82, 0.9); filtro(x, 'pk', 125, 1, 3); filtro(x, 'pk', 430, 0.8, -5 + medios); filtro(x, 'pk', 1500, 0.8, medios * 0.7); filtro(x, 'pk', 2700, 1, 4.5); filtro(x, 'lp', 5200, 0.8); filtro(x, 'lp', 6400, 0.6);
  return x;
}
/** Reverberación de ocho peines y cuatro pasatodo por lado. */
export function sala(L, R, tam = 0.8, brillo = 0.35) {
  const N = L.length, uno = (desf) => {
    const out = new Float32Array(N);
    for (const n of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) { const b = new Float32Array(n + desf); let k = 0, lp = 0; for (let i = 0; i < N; i++) { const y = b[k]; lp = y * (1 - brillo) + lp * brillo; b[k] = (L[i] + R[i]) * 0.5 + lp * tam; if (++k === b.length) k = 0; out[i] += y * 0.125; } }
    for (const n of [556, 441, 341, 225]) { const b = new Float32Array(n + desf); let k = 0; for (let i = 0; i < N; i++) { const y = b[k], v = out[i]; b[k] = v + y * 0.5; out[i] = y - v; if (++k === b.length) k = 0; } }
    return filtro(out, 'hp', 260);
  };
  return [uno(0), uno(23)];
}
export const rms = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / x.length); };
export const dB = (v) => 20 * Math.log10(v + 1e-9);
/** Sonoridad integrada aproximada (ponderación K y puerta). */
export function sonoridad(L, R) {
  const k = [L, R].map((x) => filtro(filtro(Float32Array.from(x), 'hs', 1500, 0.71, 4), 'hp', 38, 0.5)), n = Math.floor(SR * 0.4), b = [];
  for (let i = 0; i + n <= L.length; i += n >> 1) { let s = 0; for (let j = i; j < i + n; j++) s += k[0][j] ** 2 + k[1][j] ** 2; b.push(s / n); }
  const lu = (v) => -0.691 + 10 * Math.log10(v + 1e-12), m = (a) => a.reduce((p, q) => p + q, 0) / a.length, g1 = b.filter((v) => lu(v) > -70), corte = lu(m(g1)) - 10;
  return lu(m(g1.filter((v) => lu(v) > corte)));
}
/** Compresor de conjunto y limitador con anticipación. */
export function master(L, R, meta = -14) {
  const N = L.length; let e = 0;
  for (let i = 0; i < N; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])); e += (p - e) * (p > e ? 0.002 : 0.00015); const g = e > 0.32 ? (0.32 / e) ** 0.45 : 1; L[i] *= g; R[i] *= g; }
  const gan = 10 ** ((meta - sonoridad(L, R)) / 20), A = 132, techo = 0.87; let g = 1;
  const pico = new Float32Array(N); for (let i = 0; i < N; i++) { L[i] *= gan; R[i] *= gan; pico[i] = Math.max(Math.abs(L[i]), Math.abs(R[i])); }
  const q = new Int32Array(N); let ini = 0, fin = 0;
  for (let i = 0, j = 0; i < N; i++) { for (; j < Math.min(N, i + A); j++) { while (fin > ini && pico[q[fin - 1]] <= pico[j]) fin--; q[fin++] = j; } while (q[ini] < i) ini++; const m = pico[q[ini]], obj = m > techo ? techo / m : 1; g += (obj - g) * (obj < g ? 0.045 : 0.0004); L[i] = Math.max(-techo, Math.min(techo, L[i] * g)); R[i] = Math.max(-techo, Math.min(techo, R[i] * g)); }
}
