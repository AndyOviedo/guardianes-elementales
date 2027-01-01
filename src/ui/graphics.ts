import { LEVELS, PRESETS, autoLevel, look, setGraphics, setMode, setOne, settings, type Level, type Look, type Mode } from '../render/quality';
import { art, click, panel } from './common';

const NAME: Record<Level, string> = { baja: 'Baja', media: 'Media', alta: 'Alta' };
const MODES: [Mode, string][] = [['auto', 'Automática'], ...LEVELS.map((l): [Mode, string] => [l, NAME[l]])];
const ABOUT: Record<Mode, string> = {
  auto: 'Se ajusta sola: si tu dispositivo no va fluido, baja la calidad.',
  baja: 'Para celulares sencillos: 30 FPS, menos efectos y sin luces.',
  media: 'Equilibrada: todos los detalles, con menos nitidez y menos chispas.',
  alta: 'Máxima nitidez, con todos los efectos y las luces.',
  propia: 'Calidad personalizada, a tu gusto.',
};

/** Forja Brasa al anochecer: la misma imagen para la vista previa y las tarjetas. */
const W = 560, H = 315;
const scenery = new Image();
/** Focos de la imagen: sitio, alcance y cuánto tiemblan. */
const LAMPS = [[86, 172, 165, 0.09], [158, 222, 120, 0.04], [383, 201, 80, 0.02], [449, 201, 80, 0.02], [416, 143, 70, 0.02], [312, 62, 120, 0.07]];
const SHARP: Record<Level, number> = { baja: 0.4, media: 0.68, alta: 1 }, EMBERS: Record<Level, number> = { baja: 10, media: 28, alta: 54 };
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const small = canvas(W, H), veil = canvas(140, 79);

/** Pinta la aldea tal como se vería con esa calidad. */
function paint(to: HTMLCanvasElement, q: Look, t: number): void {
  const s = small.getContext('2d')!, k = SHARP[q.sharp], w = Math.round(W * k), h = Math.round(H * k);
  const glow = (c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, a: number) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.4, `rgba(${rgb},${a * 0.5})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const flick = (i: number) => 1 + LAMPS[i][3] * Math.sin(t * 9 + i * 2.3) * Math.sin(t * 5.3 + i);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-over'; s.globalAlpha = 1;
  s.drawImage(scenery, 0, 0, w, h);
  s.setTransform(k, 0, 0, k, 0, 0);
  // La noche: un velo que las luces abren. Sin luces es más claro y parejo.
  const v = veil.getContext('2d')!, z = veil.width / W;
  v.setTransform(z, 0, 0, z, 0, 0);
  v.globalCompositeOperation = 'source-over'; v.fillStyle = q.lights ? 'rgb(84,88,150)' : 'rgb(134,138,184)'; v.fillRect(0, 0, W, H);
  if (q.lights) { v.globalCompositeOperation = 'lighter'; LAMPS.forEach(([x, y, r], i) => glow(v, x, y, r * 1.25 * flick(i), '255,190,110', 0.9)); }
  s.globalCompositeOperation = 'multiply'; s.drawImage(veil, 0, 0, W, H);
  s.globalCompositeOperation = 'lighter';
  if (q.lights) LAMPS.forEach(([x, y, r], i) => glow(s, x, y, r * 0.8 * flick(i), '255,160,70', 0.26));
  // Chispas de la hoguera, más con cada nivel de efectos.
  for (let i = 0; i < EMBERS[q.effects]; i++) {
    const life = 1.5 + (i % 5) * 0.32, p = (t / life + i * 0.377) % 1, x = 86 + Math.sin(i * 2.4) * 17 + Math.sin(t * 2.2 + i) * 15 * p, y = 172 - p * (74 + (i % 7) * 13), r = (3.4 + (i % 3) * 1.1) * (1 - p * 0.6);
    glow(s, x, y, r * 2, i % 3 ? '255,140,50' : '255,220,130', 0.95 * Math.min(1, p * 8) * (1 - p));
  }
  if (q.motes) for (let i = 0; i < 20; i++) glow(s, (i * 97 + Math.sin(t * 0.7 + i) * 26) % W, 40 + ((i * 61) % 240) + Math.cos(t * 0.6 + i * 2) * 14, 9, i % 4 ? '205,255,110' : '255,240,150', 0.9 * Math.max(0, Math.sin(t * (1.1 + (i % 5) * 0.23) + i * 5)));
  // Una llovizna que va y viene.
  const rain = q.weather ? Math.max(0, Math.min(1, Math.sin(t * 0.55) * 2 + 0.6)) : 0;
  if (rain) { s.strokeStyle = `rgba(190,215,255,${0.5 * rain})`; s.lineWidth = 1.6; s.beginPath(); for (let i = 0; i < EMBERS[q.effects] * 1.6; i++) { const x = ((i * 83 - t * 130) % (W + 60) + W + 60) % (W + 60), y = (i * 47 + t * (520 + (i % 4) * 60)) % (H + 30) - 20; s.moveTo(x, y); s.lineTo(x - 4, y + 17); } s.stroke(); }
  const c = to.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.drawImage(small, 0, 0, w, h, 0, 0, to.width, to.height);
}

/** Calidad gráfica de este dispositivo. Todo se aplica al momento y se ve en la vista previa. */
export function showGraphics(back: () => void): void {
  const levels = LEVELS.map((l): [string, string] => [l, NAME[l]]), onOff: [string, string][] = [['no', 'No'], ['si', 'Sí']];
  const row = (key: string, name: string, list: [string, string][], now: string) => `<div class="row" role="group" aria-label="${name}"><span>${name}</span><div>${list.map(([v, n]) => `<button data-k="${key}" data-v="${v}" aria-pressed="${v === now}">${n}</button>`).join('')}</div></div>`;
  const yes = (b: boolean) => (b ? 'si' : 'no');
  const el = panel('box options graphics', `<section class="framed-box">
    <header><button class="plain back">← Volver</button><h2>Gráficos</h2><span></span></header>
    <div class="look">
      <figure><canvas width="${W}" height="${H}" role="img" aria-label="Vista previa de los gráficos"></canvas>${settings.meter ? `<b>${look.fps} FPS</b>` : ''}</figure>
      <div class="cards" role="group" aria-label="Calidad">${MODES.map(([m, n]) => `<button data-k="mode" data-v="${m}" aria-pressed="${m === settings.mode}"><canvas width="168" height="95"></canvas><span>${n}</span></button>`).join('')}</div>
      <p class="about-it">${ABOUT[settings.mode]}${settings.mode === 'auto' ? ` <span>Ahora: ${NAME[autoLevel()].toLowerCase()}.</span>` : ''}</p>
    </div>
    <div class="rows">
    ${row('fps', 'FPS', [['30', '30'], ['60', '60']], String(look.fps))}${row('sharp', 'Nitidez', levels, look.sharp)}
    ${row('effects', 'Efectos', levels, look.effects)}${row('lights', 'Luces de noche', onOff, yes(look.lights))}
    ${row('motes', 'Partículas de luz', onOff, yes(look.motes))}${row('weather', 'Clima', onOff, yes(look.weather))}${row('living', 'Menú animado', onOff, yes(look.living))}
    ${row('meter', 'Ver los FPS', onOff, yes(settings.meter))}</div></section>`);
  el.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k!, v = b.dataset.v!;
    if (k === 'mode') setMode(v as Mode);
    else if (k === 'meter') setGraphics({ meter: v === 'si' });
    else setOne({ [k]: k === 'fps' ? Number(v) : k === 'sharp' || k === 'effects' ? v : v === 'si' } as Partial<Look>);
    showGraphics(back);
    document.querySelector<HTMLElement>(`.graphics [data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true });
  }));
  click(el, '.back', back);

  const view = el.querySelector<HTMLCanvasElement>('figure canvas')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = 0;
  const loop = (ms: number): void => {
    if (!view.isConnected) return;
    // Los FPS elegidos también se notan en el movimiento.
    if (ms - last >= 1000 / look.fps - 4) { last = ms; paint(view, look, ms / 1000); }
    if (!still) requestAnimationFrame(loop);
  };
  const start = () => {
    el.querySelectorAll<HTMLButtonElement>('.cards button').forEach((b) => {
      const m = b.dataset.v as Mode, c = b.querySelector('canvas')!;
      paint(c, PRESETS[m === 'auto' ? autoLevel() : (m as Level)], 7.3);
    });
    requestAnimationFrame(loop);
  };
  scenery.src ||= art('vista_graficos');
  if (scenery.complete && scenery.naturalWidth) start(); else scenery.addEventListener('load', start, { once: true });
}
