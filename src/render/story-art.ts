import { canvas } from './placeholders';

/** Dibujos provisionales del modo Historia. Si en `assets/historia/` hay una imagen con el mismo nombre, se usa esa. */
type Ctx = CanvasRenderingContext2D;
/** Azar fijo: el mismo dibujo sale siempre igual. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function poly(c: Ctx, pts: number[][], fill: string | CanvasGradient, line = 'rgb(38 24 26)', w = 3): void {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath();
  c.fillStyle = fill; c.fill();
  if (w) { c.strokeStyle = line; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); }
}
function shade(c: Ctx, y0: number, y1: number, a: string, b: string): CanvasGradient { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

const ART: Record<string, () => HTMLCanvasElement> = {
  tablon: () => canvas(150, 150, (c) => { for (const x of [22, 116]) poly(c, [[x, 30], [x + 12, 30], [x + 12, 146], [x, 146]], '#6e4830'); poly(c, [[8, 22], [142, 22], [142, 98], [8, 98]], shade(c, 22, 98, '#a87848', '#7c5434'), 'rgb(48 28 22)', 5); for (const [x, y, a] of [[24, 32, -0.05], [64, 36, 0.04], [102, 30, 0.07]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#f5ead0'; c.fillRect(0, 0, 30, 42); c.fillStyle = 'rgb(90 70 60 / .7)'; for (let i = 0; i < 4; i++) c.fillRect(4, 8 + i * 8, 21, 2); c.restore(); } }),
  trigo: () => canvas(120, 110, (c) => { const r = dice(12); for (let i = 0; i < 26; i++) { const x = 8 + r() * 104, h = 58 + r() * 38, l = r() * 14 - 7; c.strokeStyle = '#b8923e'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 106); c.quadraticCurveTo(x, 106 - h / 2, x + l, 106 - h); c.stroke(); c.fillStyle = r() > 0.5 ? '#f3cf62' : '#dcab45'; c.beginPath(); c.ellipse(x + l, 106 - h, 4.5, 13, l * 0.04, 0, 7); c.fill(); } }),
  calabaza: () => pumpkin('#f0953a', '#b8541f'),
  calabaza_oro: () => pumpkin('#fff0a0', '#e0a020', true),
  brillo: () => canvas(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 4, 128, 128, 126); g.addColorStop(0, 'rgb(255 255 255 / .8)'); g.addColorStop(0.4, 'rgb(255 255 255 / .28)'); g.addColorStop(1, 'rgb(255 255 255 / 0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }),
  grieta: () => canvas(240, 330, (c) => { c.translate(120, 165); for (const [k, col] of [[1, 'rgb(98 40 190 / .35)'], [0.82, 'rgb(150 70 240 / .7)'], [0.6, 'rgb(214 150 255)'], [0.48, 'rgb(16 6 34)']] as [number, string][]) { const r = dice(21); c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.283, j = i % 26 === 0 ? 1 : 0.8 + r() * 0.4; c.lineTo(Math.cos(a) * 66 * k * j, Math.sin(a) * 156 * k * (0.9 + (j - 1) * 0.3)); } c.fill(); } }),
  aviso: () => badge('!', '#ffe27a', '#e8a02c'),
  espera: () => badge('?', '#d5dcec', '#8d99b8'),
  camino: () => canvas(200, 170, (c) => { const r = dice(8); const g = c.createRadialGradient(100, 85, 30, 100, 85, 96); g.addColorStop(0, 'rgb(184 146 98 / .85)'); g.addColorStop(0.7, 'rgb(176 138 92 / .7)'); g.addColorStop(1, 'rgb(160 124 80 / 0)'); c.save(); c.scale(1, 0.85); c.fillStyle = g; c.fillRect(0, 0, 200, 200); c.restore(); for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 66; c.fillStyle = r() > 0.5 ? 'rgb(222 190 142 / .5)' : 'rgb(120 88 58 / .38)'; c.beginPath(); c.ellipse(100 + Math.cos(a) * d, 85 + Math.sin(a) * d * 0.8, 2 + r() * 5, 2 + r() * 2, 0, 0, 7); c.fill(); } }),
};
function badge(sign: string, a: string, b: string): HTMLCanvasElement {
  return canvas(64, 76, (c) => {
    c.fillStyle = shade(c, 4, 60, a, b); c.strokeStyle = 'rgb(48 26 20)'; c.lineWidth = 5; c.lineJoin = 'round';
    c.beginPath(); c.arc(32, 31, 25, 0.95, Math.PI - 0.95, true); c.lineTo(32, 71); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgb(48 26 20)'; c.font = '900 40px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sign, 32, 33);
  });
}
function pumpkin(a: string, b: string, glow = false): HTMLCanvasElement {
  return canvas(90, 84, (c) => {
    if (glow) { const g = c.createRadialGradient(45, 48, 8, 45, 48, 44); g.addColorStop(0, 'rgb(255 240 150 / .8)'); g.addColorStop(1, 'rgb(255 220 90 / 0)'); c.fillStyle = g; c.fillRect(0, 0, 90, 84); }
    c.strokeStyle = 'rgb(92 44 22)'; c.lineWidth = 3;
    for (const [x, w] of [[26, 17], [64, 17], [36, 17], [54, 17], [45, 15]]) { c.fillStyle = shade(c, 24, 76, a, b); c.beginPath(); c.ellipse(x, 50, w, 25, 0, 0, 7); c.fill(); c.stroke(); }
    poly(c, [[40, 28], [50, 28], [54, 12], [44, 14]], '#5f8a3c');
  });
}
export const artKeys = Object.keys(ART);
export const drawArt = (name: string): HTMLCanvasElement => (ART[name] ?? ART.espera)();
