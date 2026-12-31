import type { World } from '../core/world';
import { GRAVITY, WELL } from '../core/world';
import { CHARACTERS, type Element } from '../data/characters';
import { OVER, TILT, anywhere, hue, pop, rings, rnd, sparks, type Vfx } from './vfx';

/** Efectos de Metal, Flora y Astral. */
export type Trio = 'metal' | 'flora' | 'astral';
export const isTrio = (el: Element): el is Trio => el === 'metal' || el === 'flora' || el === 'astral';
const TAU = Math.PI * 2;
const LIGHT: Record<Trio, number> = { metal: 0xb0c4ff, flora: 0xc8ff7a, astral: 0xb8a4ff };
const GOLD = 0xffd68a;
const glint = (el: Trio) => (el === 'astral' ? (Math.random() < 0.4 ? GOLD : LIGHT.astral) : el === 'flora' && Math.random() < 0.3 ? hue(Math.random()) : LIGHT[el]);
type Spot = { x: number; y: number };

function wave(v: Vfx, el: Trio, x: number, y: number, r: number, life: number, delay = 0, alpha = 0.9): void {
  v.add(`onda_${el}`, x, y, { size: r * 2.3, life, delay, alpha, origin: [0.5, 0.56], layer: 'suelo' });
}

/** Trozos que salen despedidos: acero, hojas o estrellas. */
function bits(v: Vfx, el: Trio, x: number, y: number, n: number, speed: number, size: number, delay = 0): void {
  if (v.count > 900) return;
  const key = { metal: 'esquirla3d_metal', flora: 'hoja3d_flora', astral: 'estrella3d_astral' }[el];
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), s = speed * rnd(0.5, 1.1);
    v.add(key, x, y, { size: size * rnd(0.7, 1.3), life: rnd(0.4, 0.75), delay, angle: a, frame: 'loop', fps: rnd(18, 30), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8 - (el === 'astral' ? 0 : 60), gravity: el === 'metal' ? 420 : el === 'flora' ? 90 : 0, spin: el === 'flora' ? rnd(-6, 6) : 0, fade: [0, 0.45] });
  }
}

/** Rama con espinas que brota inclinada hacia fuera. */
export function bough(v: Vfx, x: number, y: number, size: number, delay: number, life: number): void {
  v.add(`rama_${Math.random() < 0.5 ? 'a' : 'b'}_flora`, x, y, { size, life, delay, flipX: Math.random() < 0.5, layer: 'medio', origin: [0.5, 0.93] });
  v.add('brillo', x, y, { size: size * 0.24, w: size * 0.6, life, delay, layer: 'suelo', tint: 0x140c04, alpha: 0.55, fade: [0.15, 0.4] });
}

/** Planta carnívora. Su pie está a un cuarto del cuadro, para que quepa la embestida. */
function flytrap(v: Vfx, x: number, y: number, size: number, delay: number, life: number, flipX = Math.random() < 0.5): void {
  v.add('planta_flora', x, y, { size, w: size * 1.125, life, delay, layer: 'medio', origin: [flipX ? 0.75 : 0.25, 0.95], flipX });
}

export function bloom(v: Vfx, x: number, y: number, size: number, delay: number, life: number): void {
  v.add('flor_flora', x, y, { size, life, delay, layer: 'medio', angle: rnd(-0.3, 0.3), flipX: Math.random() < 0.5 });
}

// --- Arma ------------------------------------------------------------------------

export function trioSlash(v: Vfx, f: { x: number; y: number; angle: number; r: number; mirrored: boolean; evo?: number }): void {
  const size = f.r * 2.3;
  v.add('tajo3d_flora', f.x, f.y, { size, life: 0.4, angle: f.angle, flipY: f.mirrored });
  v.add('brillo', f.x + Math.cos(f.angle) * f.r * 0.5, f.y + Math.sin(f.angle) * f.r * 0.5, { size: f.r * 1.5, life: 0.3, layer: 'suelo', add: true, tint: 0x7fdc3a, alpha: 0.4, fade: [0.1, 0.8] });
  if (v.count > 800) return;
  for (let i = 0; i < 6; i++) {
    const a = f.angle + (i / 5 - 0.5) * 2.2, d = f.r * rnd(0.8, 0.98);
    v.add('chispa', f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, { size: rnd(13, 24), life: 0.45, delay: i * 0.02, add: true, tint: hue(0.25 + i / 7), vx: Math.cos(a) * 100, vy: Math.sin(a) * 100, fade: [0, 0.6] });
  }
}

/** Fogonazo del cañón de pulsos, o del báculo. */
export function trioMuzzle(v: Vfx, el: Trio, angle: number, w: World): void {
  if (el === 'flora') return;
  const far = el === 'metal' ? 50 : 40, ux = Math.cos(angle), uy = Math.sin(angle), x = w.x + ux * far, y = w.y + uy * far - 4, evolved = w.mastery >= 10;
  if (el === 'astral') {
    v.add('implosion_astral', x, y, { size: 62, life: 0.24 });
    sparks(v, x, y, 2, glint(el), 160, 15);
    return;
  }
  v.add('impacto_metal', x, y, { size: evolved ? 92 : 72, life: 0.18, angle });
  for (let i = 0; i < (evolved ? 3 : 2); i++) v.add('circulo_metal', x + ux * i * 20, y + uy * i * 20, { size: 54 + i * 14, w: 18 + i * 4, life: 0.26, delay: i * 0.04, angle, add: true, grow: 1.7, fade: [0, 0.8], vx: ux * 90, vy: uy * 90 });
  sparks(v, x, y, 3, LIGHT.metal, 220, 15);
}

/** El pulso toca a un enemigo: la onda tira de los que hay alrededor. */
export function pulse(v: Vfx, x: number, y: number): void {
  v.add('impacto_metal', x, y, { size: 66, life: 0.22, angle: rnd(0, TAU) });
  v.add('circulo_metal', x, y + 6, { size: 170 * TILT, w: 170, life: 0.28, layer: 'suelo', add: true, alpha: 0.7, grow: 0.25, fade: [0.15, 0.2] });
}

/** Una estrella implosiona al impactar. Pequeña a propósito. */
export function trioBlast(v: Vfx, x: number, y: number, r: number): void {
  v.add('implosion_astral', x, y, { size: r * 2.1, life: 0.32, angle: rnd(-0.3, 0.3) });
  if (v.count < 700) sparks(v, x, y, 3, GOLD, 190, 15);
}

// --- Habilidades -----------------------------------------------------------------

export function trioFan(v: Vfx, el: Trio, x: number, y: number, evo: number): void {
  const size = 150 + 22 * evo;
  v.add(`circulo_${el}`, x, y + 10, { size: size * TILT, w: size, life: 0.34, layer: 'suelo', add: true, fade: [0.1, 0.6], grow: 1.5 });
  if (el === 'flora') bloom(v, x, y + 10, 105, 0, 0.45);
  sparks(v, x, y, 8, glint(el), 260, 20);
}

/** Aviso de un golpe propio: la planta asoma antes de morder, y la estrella empieza a caer. */
export function trioWarn(v: Vfx, el: Trio, x: number, y: number, r: number, delay: number): void {
  if (el === 'flora') {
    // Embiste a dos tercios de su vida, justo cuando llega el golpe.
    const size = Math.min(140, r * 1.95), side = Math.random() < 0.5 ? 1 : -1, foot = x - side * size * 0.56, soon = Math.max(0, delay - 0.56);
    // Brota al lado del enemigo, para que la cabeza caiga justo sobre él.
    flytrap(v, foot, y + size * 0.42, size, soon, 0.86, side < 0);
    v.add('brillo', foot, y + size * 0.4, { size: r * 0.6, w: r * 1.3, life: 0.8, delay: soon, layer: 'suelo', tint: 0x140c04, alpha: 0.6, fade: [0.2, 0.3] });
    return;
  }
  const fall = Math.min(0.3, delay), dx = (Math.random() < 0.5 ? -1 : 1) * 170, dy = -430, angle = Math.atan2(-dy, -dx);
  v.add('estrella3d_astral', x + dx, y + dy, { size: r * 1.25, life: fall, delay: delay - fall, frame: 'loop', fps: 34, vx: -dx / fall, vy: -dy / fall });
  for (const [size, tint, alpha] of [[r * 0.6, 0x7a5cff, 0.75], [r * 0.22, 0xfff0c8, 1]]) v.add('brillo', x + dx * 1.35, y + dy * 1.35, { size, w: 300, life: fall, delay: delay - fall, angle, add: true, tint, alpha, vx: -dx / fall, vy: -dy / fall });
  v.add('circulo_astral', x, y, { size: r * 2 * TILT, w: r * 2, life: delay, layer: 'suelo', add: true, alpha: 0.7, fade: [0.5, 0.1], grow: 0.55 });
}

export function trioStrike(v: Vfx, el: Trio, x: number, y: number, r: number): void {
  if (el === 'astral') { v.add('golpe_astral', x, y, { size: r * 2.7, life: 0.5 }); bits(v, el, x, y, 3, 240, 20); return; }
  if (el === 'flora') { v.add('impacto_flora', x, y - r * 0.2, { size: r * 1.6, life: 0.25, angle: rnd(0, TAU) }); bits(v, el, x, y, 4, 190, 20); return; }
  v.add('golpe_metal', x, y, { size: r * 2.6, life: 0.5 });
}

/** Pozo: un imán o un agujero negro diminuto que atrae cuanto hay cerca. */
export function well(v: Vfx, el: Trio, x: number, y: number, r: number, evo: number): void {
  const life = WELL.time, astral = el === 'astral';
  v.add(`circulo_${el}`, x, y + 8, { size: r * 1.5 * TILT, w: r * 1.5, life, layer: 'suelo', add: true, alpha: 0.32, fade: [0.12, 0.1], step: (s, k) => { const g = pop(Math.min(1, k * 5)); s.setScale(s.scaleX * g, s.scaleY * g); } });
  // El corazón es pequeño para no tapar a quienes arrastra; crece un poco antes de cerrarse.
  v.add(astral ? 'agujero_astral' : 'polo_metal', x, y, { size: astral ? 118 : 128 + 8 * evo, life, frame: 'loop', fps: 24, alpha: 0.95, angle: astral ? rnd(-0.35, 0.35) : 0, step: (s, k) => { const g = pop(Math.min(1, k * 4)) * (k > 0.86 ? Math.max(0.05, 1 - (k - 0.86) / 0.14) : 1 + 0.12 * k); s.setScale(s.scaleX * g, s.scaleY * g); } });
  for (let i = 0; i < 3; i++) v.add(`circulo_${el}`, x, y + 8, { size: r * 2.1 * TILT, w: r * 2.1, life: 0.42, delay: 0.1 + i * 0.32, layer: 'suelo', add: true, alpha: 0.28, grow: 0.12, fade: [0.25, 0.1] });
  if (v.count > 800) return;
  for (let i = 0; i < 16; i++) {
    const a = rnd(0, TAU), far = r * rnd(0.7, 1.15), solid = i % 3 === 0;
    v.add(solid ? (astral ? 'estrella3d_astral' : 'esquirla3d_metal') : 'chispa', x, y, { size: solid ? rnd(18, 28) : rnd(12, 22), life: 0.5, delay: rnd(0, life - 0.5), frame: 'loop', add: !solid, tint: solid ? undefined : glint(el), fade: [0.25, 0.1], step: (s, k) => {
      const d = far * (1 - k) ** 1.5, b = a + k * (astral ? 2.8 : 0.9); s.setPosition(x + Math.cos(b) * d, y + Math.sin(b) * d * 0.8); if (solid && !astral) s.setRotation(b + Math.PI);
    } });
  }
}

export function implode(v: Vfx, el: Trio, x: number, y: number, r: number, evo: number): void {
  v.add(el === 'astral' ? 'implosion_astral' : 'golpe_metal', x, y, { size: r * 2.9, life: 0.5 });
  if (el === 'metal') wave(v, el, x, y, r * 1.1, 0.45, 0.1, 0.7);
  else v.add('impacto_astral', x, y, { size: r * 1.5, life: 0.25, delay: 0.1 });
  bits(v, el, x, y, 5 + evo, 320, el === 'metal' ? 26 : 22, 0.1);
}

/** Lianas con espinas: crecen de un enemigo al siguiente, y donde llegan se abre una flor. */
export function lash(v: Vfx, points: Spot[], evo: number): void {
  let delay = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len < 12) continue;
    const angle = Math.atan2(dy, dx), n = Math.max(1, Math.round(len / 150)), piece = len / n, grow = 0.09, hold = 0.62;
    for (let q = 0; q < n; q++) v.add('liana_flora', a.x + (dx * q) / n, a.y + (dy * q) / n, { size: 34, w: piece + 2, life: hold, delay: delay + (q * grow) / n, angle, origin: [0, 0.5], frame: 'loop', fps: 14, fade: [0, 0.25], step: (s, k) => { s.scaleX *= Math.min(1, k * hold * n / grow); if (k > 0.75) s.scaleY *= 1 - (k - 0.75) * 2.4; } });
    v.add('brillo', (a.x + b.x) / 2, (a.y + b.y) / 2, { size: 60, w: len * 1.1, life: 0.4, delay, angle, layer: 'suelo', add: true, tint: 0x86e03c, alpha: 0.45, fade: [0.1, 0.8] });
    delay += grow;
    if (v.count > 900) continue;
    if (evo) bloom(v, b.x, b.y, 50, delay, 0.62); else v.add('impacto_flora', b.x, b.y, { size: 70, life: 0.25, delay });
    bits(v, 'flora', b.x, b.y, 2, 150, 18, delay);
  }
}

/** Ramas poderosas del conjunto de Flora. */
export function grove(v: Vfx, x: number, y: number, r: number): void {
  wave(v, 'flora', x, y, r, 0.55, 0, 0.7);
  const n = v.count > 800 ? 6 : 11, turn = rnd(0, TAU);
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU, d = r * (i % 2 ? 0.92 : 0.66); bough(v, x + Math.cos(a) * d, y + Math.sin(a) * d * TILT + 14, r * rnd(0.46, 0.6), i * 0.012, 0.75); }
  bits(v, 'flora', x, y, 8, 300, 24);
}

/** Rastro de los proyectiles de los conjuntos y de las hojas. */
export function trioTrail(v: Vfx, look: string, x: number, y: number, r: number): void {
  if (v.count > 700) return;
  if (look === 'iman') { const a = rnd(0, TAU), far = rnd(1.8, 3.4) * r; v.add('chispa', x, y, { size: rnd(12, 22), life: 0.35, add: true, tint: 0xa8b8ff, fade: [0.3, 0.1], step: (s, k) => { const d = far * (1 - k); s.setPosition(x + Math.cos(a) * d, y + Math.sin(a) * d); } }); }
  else v.add('chispa', x + rnd(-5, 5), y + rnd(-5, 5), { size: rnd(14, 24), life: 0.4, add: true, tint: Math.random() < 0.5 ? GOLD : 0x9c80ff, fade: [0, 0.8] });
}

/** Lo que sueltan las placas y los planetas que giran alrededor. */
export function trioOrbit(v: Vfx, el: Trio, x: number, y: number, size: number, dt: number): void {
  if (v.count > 700 || Math.random() > dt * 9) return;
  const a = rnd(0, TAU);
  v.add('chispa', x + Math.cos(a) * size * 0.4, y + Math.sin(a) * size * 0.4, { size: rnd(11, 20), life: 0.45, add: true, tint: glint(el), vx: Math.cos(a) * 50, vy: Math.sin(a) * 50, fade: [0, 0.6] });
}

/** Cada enemigo alcanzado por el especial. */
export function trioImpact(v: Vfx, el: Trio, x: number, y: number, size: number): void {
  // Las raíces grandes ya llenan la pantalla: aquí basta un golpe y unas hojas.
  if (el === 'flora') { v.add('impacto_flora', x, y, { size: size * 0.95, life: 0.25, angle: rnd(0, TAU) }); bits(v, el, x, y, 2, 190, 22); }
  else sparks(v, x, y, 4, glint(el), 230, 22);
}

export function trioFlourish(v: Vfx, el: Trio, x: number, y: number, r: number, delay: number): void {
  if (el === 'flora') { bough(v, x, y + 12, r * 2.4, delay, 0.8); bloom(v, x + rnd(-20, 20), y - r * 0.4, r * 1.5, delay + 0.1, 0.7); }
  else v.add(`golpe_${el}`, x, y, { size: r * 2.7, life: 0.55, delay });
}

// --- Especiales ------------------------------------------------------------------

export function trioSpecial(v: Vfx, w: World, life: number): void {
  const el = w.element as Trio, size = 540;
  if (el === 'astral') { ascend(v, w); return; }
  v.add(`circulo_${el}`, w.x, w.y + 14, { size: size * TILT, w: size, life, layer: 'suelo', fade: [0.06, 0.2], step: (s, _k, age) => { const g = pop(age / 0.35); s.setScale(s.scaleX * g, s.scaleY * g); } });
  ({ metal: collapse, flora: awakening })[el](v, w, life);
}

/** Todo el metal de la pantalla vuela hacia el polo y se comprime en una esfera que acaba estallando. */
function collapse(v: Vfx, w: World): void {
  const { x, y } = w.pole, H = w.view.h, end = CHARACTERS.metal.special.finale!.at, reach = Math.hypot(w.view.w, H), from = 0.25;
  const swell = (age: number) => 0.28 + 0.72 * Math.min(1, age / (end - from)) ** 0.8;
  // Líneas de campo que laten alrededor del polo.
  v.add('polo_metal', x, y, { size: H * 1.25, life: end + 0.05, delay: 0.05, frame: 'loop', fps: 20, alpha: 0.6, add: true, fade: [0.12, 0.06], step: (s, _k, age) => { const g = pop(age / 0.4) * (1 + 0.04 * Math.sin(age * 22)); s.setScale(s.scaleX * g, s.scaleY * g); } });
  for (let i = 0; i < 7; i++) v.add('circulo_metal', x, y, { size: reach * 1.5 * TILT, w: reach * 1.5, life: 0.62, delay: 0.1 + i * 0.3, layer: 'suelo', add: true, alpha: 0.65, grow: 0.06, fade: [0.3, 0.1] });
  v.add('esfera_metal', x, y, { size: H * 0.72, life: end - from, delay: from, frame: 'loop', fps: 18, step: (s, k, age) => {
    // Al final se encoge de golpe, como si algo la aplastara.
    const g = swell(age) * (k > 0.93 ? 1 - ((k - 0.93) / 0.07) * 0.72 : 1), shake = k > 0.6 ? (k - 0.6) * 16 : 0;
    s.setScale(s.scaleX * g, s.scaleY * g).setPosition(x + rnd(-shake, shake), y + rnd(-shake, shake)).setDepth(OVER + 0.2);
  } });
  v.add('brillo', x, y, { size: H * 1.5, life: end - from, delay: from, add: true, tint: 0x6a78ff, alpha: 0.6, fade: [0.5, 0.05] });
  for (let i = 0; i < 64; i++) {
    const a = rnd(0, TAU), far = reach * rnd(0.6, 1.15), plate = i % 3 === 0, turn = rnd(-0.7, 0.7);
    v.add(plate ? `placa3d_${i % 2 ? 'a' : 'b'}_metal` : 'esquirla3d_metal', x, y, { size: plate ? rnd(48, 86) : rnd(28, 54), life: 0.6, delay: rnd(0.1, end - 0.7), frame: 'loop', fps: rnd(16, 28), fade: [0.2, 0.05], step: (s, k) => {
      const d = far * (1 - k ** 1.8), b = a + turn * k; s.setPosition(x + Math.cos(b) * d, y + Math.sin(b) * d * 0.85).setDepth(OVER + (Math.sin(b) > 0 ? 0.3 : 0.1)); if (!plate) s.setRotation(b + Math.PI);
    } });
  }
  v.add('brillo', x, y, { size: reach * 3, life: 0.42, delay: end, add: true, tint: 0xc4d2ff, fade: [0, 0.95] });
  v.add('golpe_metal', x, y, { size: H * 2.1, life: 0.85, delay: end - 0.18 });
  [1.25, 0.85, 0.5].forEach((r, i) => wave(v, 'metal', x, y, reach * r, 0.8, end + i * 0.07));
  v.later(end, () => {
    for (let i = 0; i < 70; i++) { const a = (i / 70) * TAU + rnd(-0.05, 0.05), s = rnd(420, 1250), plate = i % 5 === 0; v.add(plate ? 'placa3d_a_metal' : 'esquirla3d_metal', x, y, { size: plate ? rnd(50, 90) : rnd(26, 58), life: rnd(0.5, 0.85), angle: a, frame: 'loop', fps: 26, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.85, fade: [0, 0.35] }); }
    sparks(v, x, y, 26, 0xc0ccff, 900, 32);
  });
  for (const p of rings(w, [260, 520, 800], 5, 3)) v.add('golpe_metal', p.x, p.y, { size: rnd(190, 270), life: 0.6, delay: end + 0.05 + p.ring * 0.06 });
}

/** El bosque despierta: raíces en oleadas, plantas que muerden y un árbol inmenso que florece con el último golpe. */
function awakening(v: Vfx, w: World, life: number): void {
  const { x, y } = w, H = w.view.h, end = CHARACTERS.flora.special.finale!.at, reach = Math.hypot(w.view.w, H);
  v.add('brillo', x, y, { size: reach * 1.8, life, layer: 'suelo', add: true, tint: 0x3f8f20, alpha: 0.5, fade: [0.15, 0.25] });
  // Detrás de ella, para que no la tape.
  const tall = H * 0.98;
  v.add('arbol_flora', x, y + 26, { size: tall, life, delay: 0.3, origin: [0.5, 0.9], fade: [0.02, 0.12], step: (s, _k, age) => {
    const n = s.texture.frameTotal - 1; s.setFrame(Math.min(n - 1, Math.floor((age / (end - 0.35)) * n))).setDepth(OVER - 1.6).setRotation(Math.sin(age * 2.2) * 0.012);
  } });
  // La copa brota mata a mata sobre las ramas y se mece; las de atrás salen antes.
  [[-0.36, 0.74, 0.34], [0.37, 0.73, 0.34], [-0.17, 0.86, 0.36], [0.19, 0.85, 0.36], [0.01, 0.92, 0.36], [-0.29, 0.64, 0.28], [0.3, 0.63, 0.28], [-0.1, 0.7, 0.34], [0.12, 0.7, 0.34], [0.01, 0.79, 0.38]].forEach(([cx, cy, big], i) => {
    const px = x + cx * tall, py = y + 26 - cy * tall, turn = rnd(0, TAU), delay = 1.05 + i * 0.09;
    v.add('copa_flora', px, py, { size: big * tall, life: life - delay, delay, frame: i % 4, flipX: i % 3 === 0, fade: [0.02, 0.14], step: (s, _k, age) => {
      const g = pop(age / 0.45); s.setScale(s.scaleX * g, s.scaleY * g).setPosition(px + Math.sin(age * 2.4 + turn) * 5, py + Math.sin(age * 3.1 + turn) * 3).setRotation(Math.sin(age * 2 + turn) * 0.04).setDepth(OVER - 1.5 + i * 0.01);
    } });
  });
  rings(w, [210, 370, 560, 760], 5, 3).forEach((p) => bough(v, p.x, p.y + 14, rnd(165, 245), 0.4 + p.ring * 0.33 + rnd(0, 0.14), rnd(0.9, 1.25)));
  for (const p of rings(w, [330, 640], 5, 3)) flytrap(v, p.x, p.y + 20, rnd(170, 230), 0.75 + p.ring * 0.6 + rnd(0, 0.3), 0.95);
  for (let i = 0; i < 4; i++) wave(v, 'flora', x, y, 220 + i * 210, 0.75, 0.45 + i * 0.4, 0.6);
  for (let i = 0; i < 50; i++) {
    const a = rnd(0, TAU), far = rnd(90, reach * 0.8), up = rnd(60, 220);
    v.add(i % 3 ? 'hoja3d_flora' : 'chispa', x, y, { size: rnd(16, 30), life: rnd(0.9, 1.6), delay: rnd(0.2, end - 0.6), frame: 'loop', fps: rnd(14, 24), add: i % 3 === 0, tint: i % 3 ? undefined : hue(Math.random()), fade: [0.2, 0.3], step: (s, k, age) => { const b = a + age * 1.8, r = far * (1 - 0.3 * k); s.setPosition(x + Math.cos(b) * r, y + Math.sin(b) * r * TILT - up * k).setRotation(b * 1.6); } });
  }
  v.add('brillo', x, y, { size: reach * 2.6, life: 0.45, delay: end, add: true, tint: 0xd4ffa0, alpha: 0.9, fade: [0, 0.95] });
  [1, 0.7, 0.42].forEach((r, i) => wave(v, 'flora', x, y, reach * r, 0.85, end + i * 0.08));
  v.later(end, () => {
    for (const p of rings(w, [170, 330, 520, 740], 6, 3)) { bough(v, p.x, p.y + 14, rnd(190, 260), p.ring * 0.05, 0.95); if (Math.random() < 0.6) bloom(v, p.x + rnd(-40, 40), p.y - 30, rnd(90, 150), 0.12 + p.ring * 0.05, 0.75); }
    // La copa del árbol se llena de flores.
    for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), d = Math.sqrt(Math.random()); v.add('flor_flora', x + Math.cos(a) * d * H * 0.44, y - H * 0.76 + Math.sin(a) * d * H * 0.2, { size: rnd(50, 90), life: 0.8, delay: rnd(0, 0.2), angle: rnd(-0.4, 0.4) }); }
    // Los pétalos caen con todos los colores de la punta de su guja.
    for (let i = 0; i < 60; i++) { const a = rnd(0, TAU), s = rnd(160, 760); v.add(i % 2 ? 'hoja3d_flora' : 'chispa', x, y - H * 0.5, { size: rnd(16, 34), life: rnd(0.6, 1), frame: 'loop', add: i % 2 === 0, tint: hue(i / 60), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.7, gravity: 380, spin: rnd(-6, 6), fade: [0, 0.4] }); }
  });
}

/** Lo que sube Astral al flotar, de 0 a 1. */
export const aloft = (t: number, total: number) => Math.min(1, Math.max(0, t - 0.15) / 0.6, Math.max(0, total - t) / 0.4);
export const FLOAT = 58;

/** Se eleva con sus planetas alrededor, y la gravedad cae en vertical sobre toda la pantalla. */
function ascend(v: Vfx, w: World): void {
  const till = GRAVITY.from, H = w.view.h, high = () => FLOAT * (w.act ? aloft(w.act.t, w.act.total) : 0);
  v.add('circulo_astral', w.x, w.y, { size: 330 * TILT, w: 330, life: till, layer: 'suelo', add: true, alpha: 0.9, fade: [0.05, 0.06], step: (s, _k, age) => { const g = pop(age / 0.4) * (1 + 0.04 * Math.sin(age * 5)); s.setPosition(w.x, w.y + 14).setScale(s.scaleX * g, s.scaleY * g); } });
  v.add('brillo', w.x, w.y, { size: 260, life: till, add: true, tint: 0x7a5cff, alpha: 0.5, fade: [0.06, 0.06], step: (s) => s.setPosition(w.x, w.y - 18 - high()).setDepth(OVER - 1) });
  // Una columna de luz lo sostiene.
  v.add('brillo', w.x, w.y, { size: 210, w: 90, life: till, add: true, tint: 0xb8a4ff, alpha: 0.55, fade: [0.08, 0.06], step: (s) => s.setPosition(w.x, w.y - 20 - high() * 0.4).setDepth(OVER - 1) });
  // Sus planetas pasan por detrás y por delante de él.
  for (let i = 0; i < 6; i++) v.add(`planeta3d_${'abc'[i % 3]}_astral`, w.x, w.y, { size: 34 + (i % 3) * 9, life: till, delay: 0.25, frame: 'loop', fps: 18, fade: [0.05, 0.04], step: (s, _k, age) => {
    const a = (i / 6) * TAU + age * 1.9, near = Math.sin(a), far = 92 * pop(age / 0.5), g = 1 + 0.22 * near; s.setPosition(w.x + Math.cos(a) * far, w.y - 22 - high() + near * far * 0.34).setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + near * 0.5);
  } });
  for (let t = GRAVITY.press; t < till; t += 0.8) v.later(t, () => v.add('circulo_astral', w.x, w.y + 10, { size: H * 2.6 * TILT, w: H * 2.6, life: 0.8, layer: 'suelo', add: true, alpha: 0.4, grow: 0.15, fade: [0.3, 0.2] }));
  // Lo que pesa cae a plomo; el polvo y las estrellas suben hacia él.
  for (let i = 0; i < 80; i++) v.later(rnd(0.4, till - 0.3), () => { const p = anywhere(w); v.add('brillo', p.x, p.y - 150, { size: rnd(130, 230), w: rnd(5, 10), life: 0.32, add: true, tint: i % 3 ? 0x9c80ff : GOLD, alpha: 0.6, vy: 760, fade: [0.2, 0.5] }); });
  for (let i = 0; i < 60; i++) v.later(rnd(0.1, till - 0.6), () => { const big = i % 5 === 0; v.add(big ? 'estrella3d_astral' : 'chispa', w.x + rnd(-150, 150), w.y + rnd(-20, 60), { size: big ? rnd(18, 28) : rnd(10, 22), life: rnd(0.7, 1.2), frame: 'loop', add: !big, tint: big ? undefined : glint('astral'), vy: rnd(-150, -70), fade: [0.2, 0.5] }); });
}

/** La gravedad se multiplica de golpe: una onda hunde el suelo. */
export function press(v: Vfx, w: World): void {
  const reach = Math.hypot(w.view.w, w.view.h);
  [1, 0.6].forEach((r, i) => wave(v, 'astral', w.x, w.y + 10, reach * r, 0.7, i * 0.08, 0.8));
  v.add('brillo', w.x, w.y, { size: reach * 2, life: 0.4, add: true, tint: 0x7a5cff, alpha: 0.6, fade: [0, 0.95] });
}

/** Planeta que sale de su lado, crece en el aire y se estrella. */
export function planet(v: Vfx, w: World, x: number, y: number, r: number, delay: number, n: number): void {
  const x0 = w.x + (x > w.x ? 60 : -60), y0 = w.y - 40 - FLOAT, size = r * 1.35;
  v.add('circulo_astral', x, y, { size: r * 2 * TILT, w: r * 2, life: delay, layer: 'suelo', add: true, alpha: 0.75, fade: [0.4, 0.05], grow: 0.6 });
  v.add('brillo', x, y + 6, { size: r * 0.7, w: r * 1.5, life: delay, layer: 'suelo', tint: 0x05020f, alpha: 0.6, fade: [0.9, 0] });
  let last = -1;
  v.add(`planeta3d_${'abc'[n % 3]}_astral`, x0, y0, { size, life: delay, frame: 'loop', fps: 26, step: (s, k, age) => {
    // Primero sube y luego cae cada vez más deprisa.
    const u = k ** 1.5, g = 0.35 + 0.65 * Math.min(1, k * 1.7), px = x0 + (x - x0) * u, py = y0 + (y - y0) * u - Math.sin(Math.PI * k) * 130; s.setPosition(px, py).setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + 0.6);
    const q = Math.floor(age / 0.03);
    if (q !== last && v.count < 900) { last = q; v.add('brillo', px, py, { size: size * g * 1.05, life: 0.26, add: true, tint: q % 2 ? 0x7a5cff : 0xffb070, alpha: 0.5, grow: 0.3, fade: [0, 0.9] }); }
  } });
  v.later(delay, () => { wave(v, 'astral', x, y, r * 1.15, 0.5, 0, 0.85); bits(v, 'astral', x, y, 5, 360, 26); v.add('brillo', x, y, { size: r * 2.6, life: 0.22, add: true, tint: 0xffe0b0, alpha: 0.8, fade: [0, 0.9] }); });
}

/** El agujero negro crece, los planetas caen en él girando, todo se queda en un punto y nace una supernova. */
export function dusk(v: Vfx, w: World): void {
  const { x, y } = w.pole, H = w.view.h, end = CHARACTERS.astral.special.finale!.at - GRAVITY.from, reach = Math.hypot(w.view.w, H), from = 0.2, shut = end - 0.22;
  v.add('brillo', x, y, { size: reach * 2.2, life: end, tint: 0x2c1470, alpha: 0.75, layer: 'suelo', fade: [0.2, 0.05] });
  v.add('agujero_astral', x, y, { size: H * 1.35, life: end - from, delay: from, frame: 'loop', fps: 22, angle: -0.22, step: (s, _k, age) => {
    const t = age + from, g = (0.2 + 0.8 * Math.min(1, age / 1.9) ** 0.7) * (t > shut ? Math.max(0.02, 1 - (t - shut) / 0.2) ** 1.6 : 1 + 0.02 * Math.sin(age * 16));
    s.setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + 0.2);
  } });
  for (let i = 0; i < 8; i++) v.add('circulo_astral', x, y, { size: reach * 1.6 * 0.5, w: reach * 1.6, life: 0.75, delay: 0.1 + i * 0.32, layer: 'suelo', add: true, alpha: 0.55, grow: 0.05, fade: [0.3, 0.1], angle: -0.22 });
  // Planetas: dan vueltas en órbitas cada vez más cerradas, y pasan por detrás y por delante.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU, far = H * rnd(0.85, 1.35), size = rnd(70, 128), delay = 0.15 + i * 0.16, time = shut - delay - rnd(0, 0.35);
    v.add(`planeta3d_${'abc'[i % 3]}_astral`, x, y, { size, life: time, delay, frame: 'loop', fps: 20, fade: [0.12, 0.02], step: (s, k) => {
      const d = far * (1 - k ** 1.7), b = a + k * 6.5 + k * k * 4, near = Math.sin(b), g = (1 + 0.28 * near) * (1 - 0.75 * k ** 2.4); s.setPosition(x + Math.cos(b) * d, y + near * d * 0.42 - Math.cos(b) * d * 0.2).setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + 0.2 + near * 0.15);
    } });
  }
  for (let i = 0; i < 110; i++) {
    const a = rnd(0, TAU), far = reach * rnd(0.4, 1.1), big = i % 6 === 0;
    v.add(big ? 'estrella3d_astral' : 'chispa', x, y, { size: big ? rnd(26, 44) : rnd(12, 28), life: rnd(0.6, 1), delay: rnd(0, shut - 0.9), frame: 'loop', add: !big, tint: big ? undefined : i % 2 ? 0xb49cff : GOLD, fade: [0.25, 0.05], step: (s, k) => { const d = far * (1 - k) ** 1.4, b = a + k * 3.4; s.setPosition(x + Math.cos(b) * d, y + Math.sin(b) * d * 0.72); } });
  }
  // Un instante de silencio con un solo punto de luz, y después la supernova.
  v.add('brillo', x, y, { size: 60, life: 0.2, delay: end - 0.2, add: true, tint: 0xfff4d8 });
  v.add('brillo', x, y, { size: reach * 3.2, life: 0.6, delay: end, add: true, fade: [0, 0.95] });
  v.add('golpe_astral', x, y, { size: H * 2.7, life: 1.15, delay: end - 0.34 });
  v.add('golpe_astral', x, y, { size: H * 1.7, life: 1, delay: end - 0.16, angle: Math.PI / 4, alpha: 0.85 });
  [1.35, 0.95, 0.6, 0.32].forEach((r, i) => wave(v, 'astral', x, y, reach * r, 0.9, end + i * 0.07));
  v.later(end, () => {
    for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU + rnd(-0.05, 0.05), s = rnd(260, 1250), big = i % 5 === 0; v.add(big ? 'estrella3d_astral' : 'chispa', x, y, { size: big ? rnd(30, 60) : rnd(16, 38), life: rnd(0.6, 1.1), frame: 'loop', add: !big, tint: big ? undefined : hue(0.62 + 0.45 * Math.random()), vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.8, fade: [0, 0.6] }); }
    for (let i = 0; i < 26; i++) { const p = anywhere(w, 0.95); v.add('implosion_astral', p.x, p.y, { size: rnd(130, 240), life: 0.6, delay: rnd(0, 0.3) }); }
  });
}
