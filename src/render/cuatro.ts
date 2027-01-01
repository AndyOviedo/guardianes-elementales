import * as Phaser from 'phaser';
import { COUNT, SLAMS, STASIS, type Form, type World } from '../core/world';
import { CHARACTERS, type Element } from '../data/characters';
import { PIECE, PIECES } from './vidrio';
import { OVER, TILT, anywhere, hue, pop, rings, rnd, sparks, type Vfx } from './vfx';

/** Efectos de Agua, Viento, Tierra y Tiempo. */
export type Late = 'agua' | 'viento' | 'tierra' | 'tiempo';
export const isLate = (el: Element): el is Late => el === 'agua' || el === 'viento' || el === 'tierra' || el === 'tiempo';
const TAU = Math.PI * 2;
const LIGHT: Record<Late, number> = { agua: 0x9fdcff, viento: 0xb4ffd0, tierra: 0xffc878, tiempo: 0xe8d0ff };
const glint = (el: Late) => (el === 'tiempo' ? hue(Math.random()) : LIGHT[el]);

/** Muro que barre el suelo hacia fuera. */
function wave(v: Vfx, el: Late, x: number, y: number, r: number, life: number, delay = 0, alpha = 0.9): void {
  v.add(`onda_${el}`, x, y, { size: r * 2.3, life, delay, alpha, origin: [0.5, 0.56], layer: 'suelo' });
}

/** Pico de roca que brota inclinado hacia fuera del centro. */
export function crag(v: Vfx, x: number, y: number, size: number, away: number, delay: number, life: number): void {
  const side = Math.cos(away), pose = Math.abs(side) > 0.45 ? 'b' : Math.sin(away) > 0 ? 'c' : 'a';
  v.add(`picos_tierra_${pose}`, x, y, { size, life, delay, flipX: pose === 'b' ? side < 0 : Math.random() < 0.5, layer: 'medio', origin: [0.5, 0.86] });
  v.add('brillo', x, y, { size: size * 0.45, w: size * 0.95, life, delay, layer: 'suelo', tint: 0x1a0e08, alpha: 0.55, fade: [0.15, 0.4] });
}

/** Piedras que saltan, giran y caen. */
export function stones(v: Vfx, x: number, y: number, reach: number, n: number, delay = 0): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.3, 0.3), far = reach * rnd(0.5, 1.15), up = rnd(60, 170);
    v.add('trozo_tierra', x, y, { size: rnd(16, 36), life: rnd(0.5, 0.85), delay, frame: 'loop', fps: rnd(14, 28), angle: a, layer: 'medio', fade: [0, 0.2], step: (s, k) => {
      const py = y + Math.sin(a) * far * k * TILT;
      s.setPosition(x + Math.cos(a) * far * k, py - up * 4 * k * (1 - k)).setDepth(py);
    } });
  }
}

function dust(v: Vfx, x: number, y: number, r: number, n: number, delay = 0): void {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU);
    v.add('niebla', x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.3, { size: r * rnd(0.6, 1), life: rnd(0.45, 0.8), delay, frame: i, tint: 0xc9a077, alpha: 0.5, vx: Math.cos(a) * r, vy: Math.sin(a) * r * 0.5 - 20, fade: [0.05, 0.8] });
  }
}

export function lateNova(v: Vfx, el: Late, x: number, y: number, r: number, evo: number): void {
  v.add('brillo', x, y, { size: r * 2.3 * TILT, w: r * 2.4, life: 0.4, layer: 'suelo', add: true, tint: LIGHT[el], alpha: 0.6, fade: [0, 1] });
  for (let i = 0; i <= Math.min(2, evo); i++) wave(v, el, x, y, r * (1 - i * 0.24), 0.62 + 0.05 * i, i * 0.09);
  const n = 8 + evo * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.12, 0.12), d = r * 0.66, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * TILT;
    if (el === 'tierra') crag(v, px, py + 12, r * rnd(0.5, 0.66), a, 0.05 + rnd(0, 0.06), 0.75);
    else if (el === 'agua') v.add('golpe_agua', px, py + 10, { size: r * rnd(0.55, 0.75), life: 0.65, delay: 0.05 + rnd(0, 0.08), layer: 'medio', origin: [0.5, 0.87] });
  }
  if (el === 'tierra') { stones(v, x, y, r * 1.1, 8); dust(v, x, y, r * 0.7, 6); }
  else sparks(v, x, y, 12, LIGHT[el], r * 1.8, 22);
}

/** Salida de los proyectiles en todas direcciones. */
export function lateFan(v: Vfx, el: Late, x: number, y: number, evo: number): void {
  const size = 150 + 24 * evo;
  v.add(`circulo_${el}`, x, y + 10, { size: size * TILT, w: size, life: 0.34, layer: 'suelo', add: true, fade: [0.1, 0.6], grow: 1.5 });
  if (el === 'viento') v.add('vortice_viento', x, y, { size: size * 1.5 * TILT, w: size * 1.5, life: 0.36, layer: 'suelo', fade: [0.1, 0.6], grow: 1.4 });
  else v.add('golpe_tiempo', x, y, { size: size * 1.2, life: 0.4, layer: 'suelo' });
  sparks(v, x, y, 8, glint(el), 260, 20);
}

export function lateStrike(v: Vfx, el: Late, x: number, y: number, r: number): void {
  if (el === 'agua') {
    v.add('golpe_agua', x, y, { size: r * 3.7, w: r * 3.1, life: 0.7, layer: 'medio', origin: [0.5, 0.87] });
    sparks(v, x, y - r * 0.8, 6, LIGHT.agua, 190, 18);
  } else if (el === 'viento') {
    twister(v, x, y + r * 0.35, r * 3, 0.95, 0);
    for (let i = 0; i < 5; i++) { const a = rnd(0, TAU); v.add('chispa', x, y, { size: rnd(12, 20), life: 0.6, add: true, tint: LIGHT.viento, fade: [0.1, 0.5], step: (s, k) => s.setPosition(x + Math.cos(a + k * 9) * r * (0.3 + k), y - k * r * 2.2 + Math.sin(a + k * 9) * r * 0.3) }); }
  } else if (el === 'tierra') {
    const turn = rnd(0, TAU);
    for (let i = 0; i < 4; i++) crag(v, x + Math.cos(turn + i * 1.57) * r * 0.5, y + Math.sin(turn + i * 1.57) * r * 0.36 + 8, r * rnd(1.2, 1.5), turn + i * 1.57, i * 0.025, 0.7);
    crag(v, x, y + 14, r * 2.3, -Math.PI / 2, 0.03, 0.78);
    stones(v, x, y, r * 1.4, 4);
    dust(v, x, y, r, 3);
  } else {
    v.add('portal_tiempo', x, y - r * 0.35, { size: r * 2, life: 0.5, frame: 'loop', layer: 'medio', step: (s, k) => { const g = Math.min(1, k * 6) * Math.min(1, (1 - k) * 4); s.setScale(s.scaleX * g, s.scaleY * (0.4 + 0.6 * g)); } });
    v.add('golpe_tiempo', x, y, { size: r * 2.1, life: 0.5, layer: 'suelo' });
    sparks(v, x, y, 5, hue(Math.random()), 220, 20);
  }
}

/** Tornado con volumen: brota del suelo, gira meciéndose y se deshilacha hacia arriba. */
function twister(v: Vfx, x: number, y: number, size: number, life: number, delay: number): void {
  const phase = rnd(0, TAU);
  v.add('vortice_viento', x, y, { size: size * 0.62 * TILT, w: size * 0.62, life, delay, layer: 'suelo', frame: 'loop', fps: 26, alpha: 0.8, fade: [0.12, 0.35] });
  v.add('tornado_viento', x, y, { size, w: size * 0.86, life, delay, layer: 'medio', frame: 'loop', fps: 26, alpha: 0.88, origin: [0.5, 0.9], fade: [0.05, 0.3], step: (s, k, age) => {
    const g = pop(Math.min(1, k * 4.5)), out = Math.max(0, k - 0.72) / 0.28;
    s.setScale(s.scaleX * g * (1 + 0.35 * out), s.scaleY * g * (1 + 0.25 * out)).setX(x + Math.sin(age * 9 + phase) * size * 0.035).setRotation(Math.sin(age * 7 + phase) * 0.06);
  } });
}

/** El suelo se levanta bajo un puñetazo. */
export function quake(v: Vfx, x: number, y: number, r: number): void {
  v.add('impacto_tierra', x, y, { size: r * 2.2 * TILT, w: r * 2.2, life: 0.3, layer: 'suelo' });
  if (v.count > 700) return;
  const big = r > 150, n = big ? 9 : 3, turn = rnd(0, TAU);
  if (big) wave(v, 'tierra', x, y, r, 0.55);
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU, d = r * (big ? 0.68 : 0.42); crag(v, x + Math.cos(a) * d, y + Math.sin(a) * d * TILT + 8, big ? r * 0.55 : r * 0.85, a, i * 0.012, 0.5); }
  stones(v, x, y, r, big ? 8 : 3);
  dust(v, x, y, r * 0.7, big ? 5 : 2);
}

const FORMS: Form[] = ['a', 'b', 'c', 'd', 'e'];
const anyForm = () => FORMS[Math.floor(Math.random() * FORMS.length)];

/** El combo vuelve a pasar, traslúcido, un instante después. */
export function echo(v: Vfx, x: number, y: number, r: number, angle: number): void {
  v.add(`tajo3d_tiempo_${anyForm()}`, x, y, { size: r * 2, life: 0.34, angle, alpha: 0.42, fade: [0, 0.3] });
  v.add('brillo', x, y, { size: r * 1.8, life: 0.3, add: true, tint: 0x9a5cff, alpha: 0.4, fade: [0, 1] });
  if (v.count < 700) sparks(v, x, y, 3, hue(Math.random()), 180, 18);
}

export function lateSlash(v: Vfx, el: Late, f: { x: number; y: number; angle: number; r: number; mirrored: boolean; evo?: number; form?: Form; gap?: number; last?: boolean }): void {
  const ux = Math.cos(f.angle), uy = Math.sin(f.angle);
  if (el === 'tierra') {
    // Puños de roca que salen disparados. Las dos primeras evoluciones suman uno a la ráfaga: el último siempre es el grande.
    const n = 1 + Math.min(2, f.evo ?? 0), hand = f.mirrored ? 1 : -1, up = ux < 0;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, side = (last ? 0.07 : 0.38) * (i % 2 ? -hand : hand) * f.r, size = f.r * (last ? 0.86 : 0.52), delay = i * 0.04, reach = last ? 0.6 : 0.66, life = last ? 0.3 : 0.22;
      const at = (d: number) => [f.x + ux * f.r * d - uy * side, f.y + uy * f.r * d + ux * side] as const;
      v.add('puno_tierra', f.x, f.y, { size, life, delay, angle: f.angle + (last ? 0 : -side / f.r * 0.5), flipY: up, step: (s, k) => {
        // Sale de golpe, se clava y retrocede apenas.
        const go = 1 - (1 - Math.min(1, k / 0.38)) ** 3, [px, py] = at(0.12 + (reach - 0.12) * go - 0.05 * Math.max(0, k - 0.45)), g = (0.62 + 0.38 * go) * (k > 0.3 && k < 0.5 ? 1.07 : 1);
        s.setPosition(px, py).setScale(s.scaleX * g, s.scaleY * g);
      } });
      if (v.count > 700) continue;
      const [hx, hy] = at(reach + (last ? 0.32 : 0.2)), when = delay + life * 0.3;
      v.add('onda_tierra', hx, hy, { size: size * 0.95, w: size * 0.4, life: 0.24, delay: when, angle: f.angle, fade: [0, 0.6], grow: 1.35 });
      v.add('brillo', hx, hy, { size: size * 0.9, life: 0.18, delay: when, add: true, tint: 0xffa040, fade: [0, 1] });
      for (let q = 0; q < (last ? 6 : 3); q++) { const a = f.angle + rnd(-0.9, 0.9), sp = rnd(140, 330); v.add(q % 3 ? 'trozo_tierra' : 'chispa', hx, hy, { size: rnd(9, 19), life: rnd(0.3, 0.5), delay: when, frame: q % 3 ? 'loop' : undefined, add: q % 3 === 0, tint: q % 3 ? undefined : 0xffb050, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, gravity: 520, fade: [0, 0.4] }); }
    }
    return;
  }
const form = f.form ?? 'a', key = `tajo3d_tiempo_${form}`, size = f.r * (form === 'c' ? 2.5 : 2.35) * (f.last ? 1 : rnd(0.78, 0.92)), angle = f.angle + (form === 'd' ? 0 : (f.mirrored ? 0.18 : -0.18));
  // Cuanto más rápido es el combo, antes se va cada tajo: así se distinguen uno a uno y no tapan a la horda.
  const calm = Math.max(0.42, Math.min(1, (f.gap ?? 0.1) / 0.045)), life = Math.max(0.15 * calm + 0.02, Math.min(0.32, (f.gap ?? 0.1) * 3.4)) * (f.last ? 1.15 : 1);
  // Una sombra violeta lo sigue un instante después: da grosor al tajo.
  if (life > 0.26) v.add(key, f.x, f.y + 7, { size: size * 1.02, life: 0.36, delay: 0.035, angle, flipY: f.mirrored, tint: 0x3a1a78, alpha: 0.4, fade: [0, 0.4] });
  v.add(key, f.x, f.y, { size, life, angle, flipY: f.mirrored, alpha: (f.last ? 0.85 : 0.72) * calm, fade: [0, 0.25] });
  if (v.count > 800 || (calm < 0.8 && !f.last)) return;
  for (let i = 0; i < 4; i++) {
    const a = form === 'd' ? (i / 4) * TAU + rnd(0, 1) : f.angle + (i / 3 - 0.5) * 2 * (f.mirrored ? -1 : 1), d = f.r * rnd(0.75, 1);
    v.add('chispa', f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, { size: rnd(13, 25), life: 0.42, delay: i * 0.02, add: true, tint: hue(i / 4 + rnd(0, 0.2)), vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, fade: [0, 0.6] });
  }
}

/** Agua y Viento, al lanzar su proyectil. */
export function lateMuzzle(v: Vfx, el: Late, angle: number, w: World): void {
  if (el !== 'agua' && el !== 'viento') return;
  const x = w.x + Math.cos(angle) * 46, y = w.y + Math.sin(angle) * 46 - 4, evolved = w.mastery >= 10;
  v.add(`impacto_${el}`, x, y, { size: evolved ? 96 : 72, life: 0.2, angle });
  v.add(`circulo_${el}`, x, y, { size: evolved ? 96 : 74, w: evolved ? 38 : 28, life: 0.26, angle, add: true, grow: 1.5, fade: [0, 0.7] });
  sparks(v, x, y, 3, LIGHT[el], 210, 15);
}

/** Rastro de los proyectiles grandes de los conjuntos. */
export function lateTrail(v: Vfx, look: string, x: number, y: number, r: number): void {
  if (v.count > 700) return;
  if (look === 'ola') v.add('brillo', x + rnd(-0.6, 0.2) * r, y + rnd(-1, 1) * r, { size: rnd(14, 34), life: 0.5, tint: 0xcdf0ff, alpha: 0.8, fade: [0, 0.8] });
  else if (look === 'tornado') v.add('niebla', x + rnd(-0.6, 0.6) * r, y + r * 0.9, { size: r * 1.1, life: 0.6, frame: Math.floor(rnd(0, 3)), tint: 0xbfffd8, alpha: 0.4, vx: rnd(-60, 60), fade: [0.1, 0.7] });
  else v.add('chispa', x + rnd(-5, 5), y + rnd(-5, 5), { size: rnd(13, 24), life: 0.36, add: true, tint: hue(Math.random()), fade: [0, 0.8] });
}

/** Cada enemigo alcanzado por el especial. */
export function lateImpact(v: Vfx, el: Late, x: number, y: number, size: number): void {
  if (el === 'tierra') { crag(v, x, y + size * 0.2, size * 1.2, rnd(0, TAU), 0, 0.6); stones(v, x, y, size * 0.7, 2); }
  else if (el === 'tiempo') v.add('golpe_tiempo', x, y, { size: size * 1.35, life: 0.5 });
  else sparks(v, x, y, 4, LIGHT[el], 230, 22);
}

export function lateFlourish(v: Vfx, el: Late, x: number, y: number, r: number, delay: number): void {
  if (el === 'tierra') { crag(v, x, y + 10, r * 2.1, rnd(0, TAU), delay, 0.75); stones(v, x, y, r * 1.5, 3, delay); }
  else if (el === 'tiempo') v.add('golpe_tiempo', x, y, { size: r * 2.6, life: 0.55, delay });
  else if (el === 'viento') twister(v, x, y + 8, r * 3, 0.8, delay);
  else v.add(`golpe_${el}`, x, y + 6, { size: r * 3.2, w: r * 2.6, life: 0.65, delay, layer: 'medio', origin: [0.5, 0.88] });
}

// --- Especiales ------------------------------------------------------------------

function seal(v: Vfx, w: World, el: Late, size: number, life: number, spin: number, alpha = 1): void {
  v.add(`circulo_${el}`, w.x, w.y + 14, { size: size * TILT, w: size, life, layer: 'suelo', alpha, fade: [0.06, 0.2], step: (s, _k, age) => { const g = pop(age / 0.35); s.setScale(s.scaleX * g, s.scaleY * g); void spin; } });
}

export function lateSpecial(v: Vfx, w: World, life: number): void {
  const el = w.element as Late;
  ({ agua: tsunami, viento: hurricane, tierra: titan, tiempo: endOfTime })[el](v, w, life);
}

/** Burbuja transparente: sube meciéndose, tiembla y revienta. */
export function bubble(v: Vfx, x: number, y: number, size: number, life: number, delay = 0, push = { x: 0, y: 0 }): void {
  const sway = rnd(8, 26), beat = rnd(2, 3.6), phase = rnd(0, TAU), rise = rnd(50, 130);
  const at = (age: number) => ({ x: x + push.x * (1 - Math.exp(-3 * age)) + Math.sin(age * beat + phase) * sway - Math.sin(phase) * sway, y: y + push.y * (1 - Math.exp(-3 * age)) - rise * age });
  v.add('burbuja3d_agua', x, y, { size, life, delay, frame: 'loop', fps: 14, alpha: 0.92, step: (s, _k, age) => {
    const p = at(age), g = pop(age / 0.22), wob = Math.sin(age * 8 + phase) * 0.045;
    s.setPosition(p.x, p.y).setScale(s.scaleX * g * (1 + wob), s.scaleY * g * (1 - wob));
  } });
  const p = at(life);
  v.add('burbuja_pop_agua', p.x, p.y, { size: size * 1.35, life: 0.26, delay: delay + life });
}

/** Géiseres alrededor, cuatro olas gigantes que cruzan la pantalla y un remate en círculo. */
function tsunami(v: Vfx, w: World, life: number): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, end = CHARACTERS.agua.special.finale!.at;
  seal(v, w, 'agua', 560, life, 1);
  v.add('golpe_agua', x, y + 34, { size: 420, w: 360, life: 0.9, delay: 0.1, layer: 'medio', origin: [0.5, 0.87] });
  for (const p of rings(w, [140, 260], 6, 4)) v.add('golpe_agua', p.x, p.y, { size: rnd(210, 290), life: 0.8, delay: 0.2 + p.ring * 0.14, layer: 'medio', origin: [0.5, 0.87] });
  for (let n = 0; n < 4; n++) {
    const right = n % 2 === 0, dir = right ? 1 : -1, size = H * 0.95, time = 0.85, delay = 0.5 + n * 0.5;
    // Tres tramos escalonados, para que la muralla cubra la pantalla de arriba abajo.
    for (let i = 0; i < 4; i++) {
      const from = x - dir * (W + size * (0.5 + 0.12 * (i % 2))), py = y - H + (i + 0.5) * (H / 2) + (n % 2 ? 30 : -30);
      v.add('ola_agua', from, py, { size, w: size * 1.15, life: time, delay: delay + (i % 2) * 0.05, frame: 'loop', fps: 16, flipX: !right, vx: (dir * (W * 2 + size)) / time, fade: [0.06, 0.12], alpha: 0.95 });
      v.add('brillo', from, py, { size: size * 0.7, w: size * 0.9, life: time, delay, layer: 'suelo', add: true, tint: 0x1f6dff, alpha: 0.5, vx: (dir * (W * 2 + size)) / time });
    }
  }
  for (let i = 0; i < 12; i++) { const p = anywhere(w, 0.92); v.add('golpe_agua', p.x, p.y, { size: rnd(220, 330), life: 0.75, delay: rnd(0.5, end - 0.2), layer: 'medio', origin: [0.5, 0.87], flipX: i % 2 > 0 }); }
  const reach = Math.hypot(W, H);
  v.add('brillo', x, y, { size: reach * 2.6, life: 0.4, delay: end, add: true, tint: 0x6fc4ff, alpha: 0.85, fade: [0, 0.95] });
  wave(v, 'agua', x, y, reach, 0.8, end, 0.8);
  wave(v, 'agua', x, y, reach * 0.6, 0.7, end + 0.1);
  for (const p of rings(w, [240, 560], 6, 3)) v.add('golpe_agua', p.x, p.y, { size: rnd(270, 370), life: 0.8, delay: end + p.ring * 0.06, layer: 'medio', origin: [0.5, 0.87] });
  for (let i = 0; i < 60; i++) { const p = anywhere(w); v.add('brillo', p.x, p.y, { size: rnd(7, 15), life: rnd(0.5, 1), delay: rnd(0.3, life - 0.5), tint: 0xc8efff, vx: rnd(-60, 60), vy: rnd(-240, -80), gravity: 420, fade: [0.1, 0.4] }); }
}

/** Un huracán enorme alrededor del personaje, con otros menores que giran, y una explosión de aire. */
function hurricane(v: Vfx, w: World, life: number): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, end = CHARACTERS.viento.special.finale!.at, reach = Math.hypot(W, H);
  seal(v, w, 'viento', 520, life, 1);
  const swell = (s: Phaser.GameObjects.Sprite, age: number) => { const g = 0.2 + 0.8 * Math.min(1, age / 0.6); s.setScale(s.scaleX * g, s.scaleY * g); };
  for (const [size, turn, alpha] of [[H * 2.5, 5, 0.75], [H * 1.4, 8, 0.9]]) v.add('vortice_viento', x, y, { size: size * TILT, w: size, life: end + 0.1, layer: 'suelo', frame: 'loop', fps: turn * 5, alpha, fade: [0.08, 0.1], step: (s, _k, age) => swell(s, age) });
  for (const [size, wide, alpha] of [[H * 1.75, H * 1.5, 0.5], [H * 1.45, H * 0.95, 0.75]]) v.add('tornado_viento', x, y + H * 0.2, { size, w: wide, life: end + 0.05, frame: 'loop', fps: 22, alpha, origin: [0.5, 0.88], fade: [0.08, 0.06], step: (s, _k, age) => swell(s, age) });
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * TAU, far = i % 2 ? 0.86 : 0.55;
    v.add('tornado_viento', x, y, { size: H * rnd(0.5, 0.68), life: end - 0.15, delay: 0.25, frame: 'loop', fps: 20, layer: 'medio', origin: [0.5, 0.88], fade: [0.15, 0.1], step: (s, k, age) => {
      const a = a0 + age * (i % 2 ? 2.2 : 3), d = far * Math.min(1, k * 4); s.setPosition(x + Math.cos(a) * W * d, y + Math.sin(a) * H * d + 40).setDepth(y + Math.sin(a) * H * d);
    } });
  }
  // Hojas y polvo que suben en espiral.
  for (let i = 0; i < 90; i++) {
    const a = rnd(0, TAU), d = rnd(60, reach * 0.8), up = rnd(60, 240), wide = rnd(12, 26);
    v.add(i % 3 ? 'chispa' : 'brillo', x, y, { size: i % 3 ? wide : wide * 0.6, w: i % 3 ? wide : wide * 2, life: rnd(0.7, 1.4), delay: rnd(0.2, end - 0.5), add: true, tint: i % 4 ? 0x8dffb8 : 0xf2ffd0, fade: [0.2, 0.4], step: (s, k, age) => {
      const b = a + age * 5, r = d * (1 - 0.45 * k); s.setPosition(x + Math.cos(b) * r, y + Math.sin(b) * r * TILT - up * k).setRotation(b + Math.PI / 2);
    } });
  }
  v.add('brillo', x, y, { size: reach * 2.6, life: 0.4, delay: end, add: true, tint: 0x90ffc0, alpha: 0.85, fade: [0, 0.95] });
  [1, 0.7, 0.42].forEach((r, i) => wave(v, 'viento', x, y, reach * r, 0.75, end + i * 0.07));
  for (const p of rings(w, [200, 420, 680], 6, 3)) v.add('golpe_viento', p.x, p.y, { size: rnd(280, 380), life: 0.8, delay: end + p.ring * 0.07, layer: 'medio', origin: [0.5, 0.9] });
}

function titan(v: Vfx, w: World, life: number): void {
  seal(v, w, 'tierra', 600, life, 1);
  for (let i = 0; i < 44; i++) {
    // Rocas que levitan mientras reúne fuerza.
    const p = anywhere(w, 0.95), up = rnd(40, 150);
    v.add('trozo_tierra', p.x, p.y, { size: rnd(15, 40), life: rnd(0.9, 1.9), delay: rnd(0, 0.5), frame: 'loop', fps: rnd(6, 14), layer: 'medio', fade: [0.15, 0.15], step: (s, k) => s.setY(p.y - up * Math.sin(k * Math.PI)) });
  }
  // Antes del último golpe, la energía de la tierra sube hasta sus puños.
  const from = SLAMS[1] + 0.2, last = SLAMS[2];
  for (let i = 0; i < 60; i++) {
    const a = rnd(0, TAU), far = rnd(120, 420), wait = from + rnd(0, last - from - 0.3);
    v.add(i % 3 ? 'chispa' : 'trozo_tierra', w.x, w.y, { size: i % 3 ? rnd(14, 28) : rnd(14, 26), life: 0.5, delay: wait, add: i % 3 > 0, frame: 'loop', tint: i % 3 ? 0xffb850 : undefined, fade: [0.25, 0.1], step: (s, k) => { const d = far * (1 - k) ** 1.6, b = a + k * 1.4; s.setPosition(w.x + Math.cos(b) * d, w.y - 70 * k + Math.sin(b) * d * TILT).setDepth(OVER - 1); } });
  }
  v.add('brillo', w.x, w.y - 78, { size: 300, life: last - from, delay: from, add: true, tint: 0xff9a28, fade: [0.8, 0.05], step: (s, k) => s.setScale(s.scaleX * (0.25 + k * 0.9 + 0.07 * Math.sin(k * 60)), s.scaleY * (0.25 + k * 0.9)) });
}

/** Cada puñetazo de Furia del titán: el último abre toda la pantalla. */
export function slam(v: Vfx, w: World, n: number): void {
  const { x, y } = w, last = n === 2, reach = Math.hypot(w.view.w, w.view.h);
  v.add('brillo', x, y, { size: last ? reach * 2.6 : 620, life: 0.35, add: true, tint: 0xffa040, alpha: 0.85, fade: [0, 1] });
  v.add('impacto_tierra', x, y + 24, { size: last ? 620 : 380, life: 0.4, layer: 'suelo' });
  wave(v, 'tierra', x, y, last ? reach : 300 + n * 160, 0.7);
  wave(v, 'tierra', x, y, last ? reach * 0.6 : 200 + n * 90, 0.6, 0.08);
  const radii = last ? [120, 230, 350, 480, 620, 770, 920] : [[140, 250, 370], [230, 370, 520, 660]][n];
  for (const p of rings(w, radii, last ? 7 : 8, last ? 3 : 4)) crag(v, p.x, p.y, rnd(130, 185) * (last ? 1.3 : 1), Math.atan2(p.y - y, p.x - x), p.ring * 0.045, last ? 1.05 : 0.7);
  if (last) {
    // El golpe final parte el suelo: segunda sacudida, columnas de luz y una lluvia de rocas.
    wave(v, 'tierra', x, y, reach * 0.9, 0.8, 0.22);
    for (const p of rings(w, [170, 420, 700], 5, 3)) v.add('brillo', p.x, p.y, { size: rnd(340, 520), w: rnd(60, 100), life: 0.6, delay: 0.05 + p.ring * 0.09, layer: 'medio', origin: [0.5, 0.92], add: true, tint: 0xffa838, fade: [0.08, 0.7] });
    for (let i = 0; i < 26; i++) { const p = anywhere(w, 0.95), from = rnd(380, 620), at = rnd(0.1, 0.45); v.add('trozo_tierra', p.x, p.y - from, { size: rnd(26, 60), life: 0.42, delay: at, frame: 'loop', fps: 22, step: (s, k) => s.setPosition(p.x, p.y - from * (1 - k * k)) }); v.add('impacto_tierra', p.x, p.y, { size: rnd(70, 120), life: 0.3, delay: at + 0.4, layer: 'suelo' }); }
  }
  stones(v, x, y, last ? 620 : 330, last ? 30 : 14);
  dust(v, x, y, last ? 420 : 230, last ? 16 : 8);
}

/** Segundos en que el reloj se para, al empezar el especial. */
const HALT = 0.55;

/**
 * Todo se detiene bajo un reloj gigante. Alrededor del personaje giran los aros de una esfera armilar; engranajes,
 * tajos y dagas se quedan suspendidos en el aire, y al volver el tiempo la realidad se rompe y todo sale disparado.
 */
function endOfTime(v: Vfx, w: World, life: number): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, end = CHARACTERS.tiempo.special.finale!.at, reach = Math.hypot(W, H);
  const big = H * 1.95, after = life - end;
  // Las agujas van hacia atrás, se paran y, al final, el reloj se rompe hacia fuera.
  v.add('reloj', x, y + 10, { size: big * 0.72, w: big, life: end + 0.12, layer: 'suelo', alpha: 0.85, fade: [0.06, 0.04], step: (s, _k, age) => { const g = pop(age / 0.45); s.setScale(s.scaleX * g, s.scaleY * g); } });
  seal(v, w, 'tiempo', big * 1.1, life, 1, 0.8);
  // Aros con volumen: media vuelta pasa por detrás del personaje y la otra media, por delante.
  [[210, 24, 0], [390, 14, 8]].forEach(([size, fps, from], i) => {
    for (const [key, z] of [['aro_detras_tiempo', -1], ['aro_delante_tiempo', 4]] as const) v.add(key, x, y - 14, { size, life: life - 0.05, delay: i * 0.09, frame: 0, alpha: 0.95, fade: [0.05, 0.08], step: (s, _k, age) => {
      const out = Math.max(0, age - end + i * 0.09), g = pop(age / 0.4) * (1 + out * 5), n = Math.max(1, s.texture.frameTotal - 1);
      s.setFrame(Math.floor(from + (Math.min(age, HALT + 0.2) * 2.2 + Math.max(0, age - HALT) * 0.45 + out * 5) * fps) % n).setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + z).setRotation(i * 0.9 + age * 0.3);
      if (out) s.setAlpha(Math.max(0, 1 - out / 0.4));
    } });
  });
  // Engranajes flotando a distintas alturas: giran, se paran con el reloj y al final salen hacia quien mira.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + rnd(-0.2, 0.2), far = i % 2 ? 0.86 : 0.55, near = Math.sin(a), size = rnd(90, 150) * (1.15 + 0.45 * near), px = Math.cos(a) * W * far, py = near * H * far * 0.9, lift = rnd(20, 70), turn = rnd(16, 28), from = Math.floor(rnd(0, 16));
    v.add(i % 2 ? 'engranaje_a_tiempo' : 'engranaje_b_tiempo', x + px, y + py, { size, life: life - 0.1, delay: i * 0.02, frame: 0, fade: [0.08, 0.05], step: (s, _k, age) => {
      const out = Math.max(0, age - end), g = pop(age / 0.35) * (1 + out * 3.4), k = 1 + out * 2.6;
      s.setFrame(Math.floor(from + Math.min(age, HALT) * turn * 1.6 + out * turn * 3) % 16).setScale(s.scaleX * g, s.scaleY * g);
      s.setPosition(x + px * k, y + py * k - lift * Math.min(1, age * 3) + Math.sin(age * 1.6 + i) * 5).setDepth(OVER + near * 0.4);
      if (out) s.setAlpha(Math.max(0, 1 - out / 0.42));
    } });
    v.add('brillo', x + px, y + py + size * 0.55, { size: size * 0.24, w: size * 0.8, life: end, layer: 'suelo', tint: 0x0c0418, alpha: 0.6, fade: [0.1, 0.05] });
  }
  daggerRings(v, x, y, H, end, after);
  for (let i = 0; i < 70; i++) { const p = anywhere(w); v.add('chispa', p.x, p.y, { size: rnd(9, 22), life: rnd(1, 2), delay: rnd(0.2, 1), add: true, tint: hue(Math.random()), fade: [0.2, 0.3] }); }

  // El tiempo vuelve: destello, ondas, un giro colosal y la realidad que salta en trozos de cristal.
  v.add('brillo', x, y, { size: reach * 2.8, life: 0.55, delay: end, add: true, fade: [0, 0.95] });
  [1, 0.72, 0.45].forEach((r, i) => wave(v, 'tiempo', x, y, reach * r, 0.85, end + i * 0.07));
  v.add('tajo3d_tiempo_d', x, y, { size: H * 2.5, life: 0.5, delay: end + 0.02 });
  v.add('tajo3d_tiempo_e', x, y, { size: H * 2.1, life: 0.55, delay: end + 0.12, alpha: 0.9 });
  v.add('golpe_tiempo', x, y, { size: H * 2.2, life: 0.8, delay: end, layer: 'suelo' });
  for (const p of rings(w, [330, 640], 5, 2)) v.add('golpe_tiempo', p.x, p.y, { size: rnd(200, 320), life: 0.7, delay: end + p.ring * 0.08 });
  PIECES.forEach(([cx, cy], i) => {
    const out = rnd(0.3, 0.7), turn = rnd(-2.6, 2.6), flip = rnd(4, 9), lift = rnd(80, 280), wait = Math.hypot(cx, cy) * 0.07;
    v.add('vidrio_hielo', x + cx * W, y + cy * H, { size: H * 2 * PIECE.h, w: W * 2 * PIECE.w, life: after + 0.35, delay: end - 0.02, frame: i, tint: hue(i / PIECES.length), step: (s, k, age) => {
      const q = Math.max(0, age - wait), g = 1 + q * 1.2;
      s.setPosition(x + cx * W * (1 + q * out * 2), y + cy * H * (1 + q * out) - lift * q + 1050 * q * q).setRotation(turn * q).setScale(s.scaleX * g * Math.cos(flip * q), s.scaleY * g).setAlpha(0.7 * Math.min(1, (1 - k) / 0.6));
    } });
  });
}

/** Anillos de dagas que se van colocando en el aire, quietas, y salen a la vez con el golpe final. */
function daggerRings(v: Vfx, x: number, y: number, H: number, end: number, after: number): void {
  [[12, 0.62, 0.55], [18, 0.96, 0.95]].forEach(([n, radius, first], ring) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.17, near = Math.sin(a), size = 128 * (1 + 0.22 * near), delay = first + i * 0.045, hold = end - delay, from = i * 3;
      const place = (age: number) => { const out = Math.max(0, age - hold), d = H * radius * (0.55 + 0.45 * pop(age / 0.25)) - 22 * Math.sin(Math.PI * Math.min(1, Math.max(0, age - hold + 0.25) / 0.25)) + 3600 * out * out + 900 * out; return { x: x + Math.cos(a) * d, y: y + near * d * 0.86, out }; };
      // La sombra de cada daga la persigue, como a cámara lenta.
      for (let q = 3; q >= 0; q--) v.add(q ? 'daga_sombra_tiempo' : 'daga3d_tiempo', x, y, { size, life: hold + after, delay, angle: Math.atan2(near * 0.86, Math.cos(a)), frame: 0, tint: q ? (q === 2 ? hue(i / n) : 0x2c1458) : undefined, step: (s, _k, age) => {
        const p = place(age - q * 0.045), flying = age > hold;
        s.setPosition(p.x, p.y).setDepth(OVER + near * 0.4 - (q ? 0.5 : 0)).setAlpha(q ? (flying || age < 0.3 ? 0.6 - q * 0.13 : 0) : Math.min(1, age / 0.08));
        if (!q) s.setFrame(Math.floor(from + (flying ? hold * 5 + (age - hold) * 60 : age * 5)) % 16);
      } });
    }
  });
}

/** Aparece en otra grieta: hilo arcoíris desde la anterior, y dos tajos que se quedan suspendidos hasta el final. */
export function rift(v: Vfx, w: World, x: number, y: number, angle: number, from: { x: number; y: number }): void {
  const hold = Math.max(0.2, CHARACTERS.tiempo.special.finale!.at - (w.act?.t ?? 0)), far = Math.hypot(x - from.x, y - from.y), mx = (x + from.x) / 2, my = (y + from.y) / 2;
  // La grieta se abre de golpe detrás de él y se cierra cuando ya se ha ido.
  v.add('portal_tiempo', x, y - 14, { size: 270, w: 250, life: 0.62, frame: 'loop', fps: 24, step: (s, k) => { const g = pop(Math.min(1, k * 5)) * Math.min(1, (1 - k) * 3.5); s.setScale(s.scaleX * g, s.scaleY * (0.35 + 0.65 * g)); } });
  v.add('golpe_tiempo', x, y, { size: 270, life: 0.5, layer: 'suelo' });
  [[26, 0.7, hue(Math.random())], [7, 1, 0xffffff]].forEach(([size, alpha, tint]) => v.add('brillo', mx, my, { size, w: far * 1.5, life: hold, angle, add: true, tint, alpha, fade: [0.03, 0.2] }));
  const turn = rnd(0, TAU);
  for (let i = 0; i < 2; i++) {
    const wait = i * 0.05, stay = hold - wait, a = turn + i * (Math.PI / 2 + rnd(-0.3, 0.3));
    v.add(`tajo3d_tiempo_${['a', 'b', 'e', 'c'][Math.floor(rnd(0, 4))]}`, x, y, { size: rnd(330, 430), life: stay + 0.24, delay: wait, angle: a, flipY: i > 0, frame: 0, step: (s, _k, age) => {
      // Traza medio tajo, se congela y lo termina cuando vuelve el tiempo.
      const n = s.texture.frameTotal - 1, half = Math.floor(n * 0.45), out = age - stay;
      s.setFrame(out > 0 ? Math.min(n - 1, half + Math.floor((out / 0.24) * (n - half))) : Math.min(half, Math.floor((age / 0.14) * half)));
      if (out <= 0) s.setAlpha(age < 0.2 ? 1 : 0.62 + 0.14 * Math.sin(age * 9 + i));
    } });
  }
  sparks(v, x, y, 8, hue(Math.random()), 260, 24);
}

/** Embestida atemporal: cada carrera deja una estela con todos los colores del arcoíris, y en cada borde salta polvo del tiempo. */
export function blitz(v: Vfx, w: World): void {
  const end = STASIS.legs * STASIS.leg;
  for (let i = 0; i < STASIS.legs; i++) {
    const a = w.dashSpot(i), b = w.dashSpot(i + 1), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), angle = Math.atan2(dy, dx), delay = i * STASIS.leg, nx = -dy / len, ny = dx / len;
    for (let q = 0; q < 7; q++) {
      const off = (q - 3) * 9;
      v.add('brillo', a.x, a.y - 14, { size: q === 3 ? 26 : 34, w: len * 1.45, life: 0.62, delay, angle, add: true, tint: q === 3 ? 0xffffff : hue(q / 7), alpha: q === 3 ? 0.95 : 0.8, step: (s, _k, age) => {
        const run = Math.min(1, age / (STASIS.leg * STASIS.rush)), rest = Math.max(0, age - 0.1) / 0.52, wide = 1 + rest * 1.5;
        s.setPosition(a.x + (dx * run) / 2 + nx * off * wide, a.y - 14 + (dy * run) / 2 + ny * off * wide); s.scaleX *= run; s.scaleY *= (1 - rest) ** 1.4 + 0.04; s.setAlpha((q === 3 ? 0.95 : 0.8) * (1 - rest ** 2));
      } });
    }
    v.add('golpe_tiempo', b.x, b.y, { size: 260, life: 0.45, delay: delay + STASIS.leg * STASIS.rush });
    if (i % 2) v.add(`tajo3d_tiempo_${anyForm()}`, a.x + dx / 2, a.y + dy / 2, { size: rnd(260, 360), life: 0.4, delay: delay + 0.03, angle: angle + rnd(-0.4, 0.4) });
    // Partículas atemporales: brotan de la carrera, frenan y se quedan flotando hasta que el tiempo vuelve.
    for (let q = 0; q < 9; q++) {
      const u = rnd(0.05, 0.95), px = a.x + dx * u, py = a.y + dy * u - 14, vx = rnd(-150, 150), vy = rnd(-130, 70);
      v.add('chispa', px, py, { size: rnd(12, 28), life: end - delay + rnd(0.5, 1.2), delay: delay + u * STASIS.leg, add: true, tint: hue(u + i * 0.13), fade: [0.05, 0.4], step: (s, _k, age) => { const d = (1 - Math.exp(-6 * age)) / 6, late = Math.max(0, age - (end - delay)); s.setPosition(px + vx * d, py + vy * d - 90 * late * late); } });
    }
  }
  const { x, y } = w, H = w.view.h;
  v.add('tajo3d_tiempo_d', x, y, { size: H * 2.3, life: 0.5, delay: end + 0.02 });
}

/** El tiempo vuelve a correr: ondas de colores y polvo que sale despedido. */
export function resume(v: Vfx, w: World): void {
  const { x, y } = w, reach = Math.hypot(w.view.w, w.view.h);
  [1, 0.7, 0.42].forEach((r, i) => wave(v, 'tiempo', x, y, reach * r, 0.8, i * 0.07));
  v.add('golpe_tiempo', x, y, { size: w.view.h * 1.9, life: 0.7, layer: 'suelo' });
  for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU, f = rnd(260, 820); v.add('chispa', x, y - 10, { size: rnd(14, 32), life: rnd(0.6, 1.1), add: true, tint: hue(i / 46), vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.75, fade: [0, 0.6] }); }
}

/** Tiempo cuenta: cada número es un latido de reloj. Con el tres, la onda sale de sus dedos y barre la pantalla. */
export function count(v: Vfx, w: World, n: number): void {
  const { x, y } = w, hand = { x: x - 34, y: y - 44 }, reach = Math.hypot(w.view.w, w.view.h) + 120;
  const dial = (size: number, life: number, delay: number, alpha: number, spin: number) => v.add('circulo_tiempo', x, y + 14, { size: size * TILT, w: size, life, delay, layer: 'suelo', alpha, fade: [0.1, 0.5], step: (s, k) => { const g = pop(Math.min(1, k * 4)); s.setScale(s.scaleX * g, s.scaleY * g).setFlipX(spin < 0); } });
  if (n < 3) {
    dial(210 + 90 * n, 0.9, 0, 0.8, n % 2 ? 1 : -1);
    wave(v, 'tiempo', x, y, 120 + 70 * n, 0.6, 0, 0.7);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; v.add('chispa', x + Math.cos(a) * 70, y + Math.sin(a) * 40, { size: rnd(14, 24), life: 0.55, add: true, tint: hue(i / 12), vx: -Math.cos(a) * 90, vy: -Math.sin(a) * 50 - 30, fade: [0.1, 0.5] }); }
    return;
  }
  v.add('brillo', hand.x, hand.y, { size: 260, life: 0.3, add: true, tint: 0xfff2c0, fade: [0, 0.9] });
  sparks(v, hand.x, hand.y, 22, 0xffe39a, 460, 26);
  v.add('brillo', x, y, { size: reach * 2.2, life: 0.35, add: true, tint: 0xd8c4ff, alpha: 0.75, fade: [0, 0.95] });
  dial(620, 1.1, 0, 1, 1);
  // El frente avanza a la misma velocidad que deshace a los enemigos, y cada anillo es de un color.
  const life = reach / COUNT.speed;
  for (let i = 0; i < 5; i++) v.add('onda_tiempo', x, y, { size: 10, life, delay: i * 0.055, frame: 8, origin: [0.5, 0.56], tint: i ? hue(0.62 + i * 0.13) : 0xffffff, alpha: 0.95 - i * 0.13, add: i > 0, step: (s, k, age) => { const d = 2 * Math.max(30, age * COUNT.speed); s.setFrame(7 + (Math.floor(age * 16 + i) % 3)).setDisplaySize(d / 0.84, d / 0.62).setAlpha((0.95 - i * 0.13) * Math.min(1, (1 - k) * 3)); } });
  for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; v.add('chispa', x, y - 6, { size: rnd(16, 34), life: life * rnd(0.6, 1), add: true, tint: hue(i / 60), vx: Math.cos(a) * COUNT.speed * rnd(0.75, 1), vy: Math.sin(a) * COUNT.speed * rnd(0.75, 1), fade: [0, 0.4] }); }
}
