import { OVER, arc, rnd, sparks, type Vfx } from './vfx';

type Spot = { x: number; y: number };
const TAU = Math.PI * 2;
const pop = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

/** Rayo grueso, con contorno y ramas, entre dos puntos. Cambia de forma mientras dura. */
export function link(v: Vfx, a: Spot, b: Spot, thick: number, life: number, delay: number, gold: boolean, bend = 0): void {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len < 14) return;
  const beat = 0.075, seed = Math.floor(rnd(0, 8)), angle = Math.atan2(dy, dx), key = gold ? 'rayo3d_b_rayo' : 'rayo3d_a_rayo';
  const x = (a.x + b.x) / 2 - (dy / len) * bend, y = (a.y + b.y) / 2 + (dx / len) * bend;
  v.add(key, x, y, { size: thick, w: len * 1.03, life, delay, angle, frame: seed, fade: [0, 0.3], step: (s, k, age) => {
    const n = Math.floor(age / beat);
    s.setFrame((seed + n * 3) % 8).setFlipY(n % 2 === 1);
    // Entra de golpe desde el primero y se afina al apagarse.
    s.scaleY *= (k < 0.12 ? 0.4 + 5 * k : 1) * (k > 0.65 ? 1 - ((k - 0.65) / 0.35) * 0.75 : 1) * (1 + 0.14 * Math.sin(age * 55));
  } });
  v.add('brillo', x, y, { size: thick * 1.1, w: len * 1.1, life: life * 0.8, delay, angle, tint: gold ? 0xffb347 : 0x3f7dff, add: true, alpha: 0.55, fade: [0, 0.8] });
}

/** Esfera eléctrica que se enciende sobre un enemigo y une los rayos. */
function node(v: Vfx, p: Spot, size: number, life: number, delay: number, gold: boolean): void {
  v.add('esfera_rayo', p.x, p.y, { size, life, delay, frame: 'loop', fps: 20, fade: [0, 0.18], step: (s, k) => {
    const g = k < 0.2 ? pop(k / 0.2) : k > 0.8 ? 1 + (k - 0.8) * 1.6 : 1 + 0.05 * Math.sin(k * 40);
    s.setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + 0.5);
  } });
  v.add('brillo', p.x, p.y, { size: size * 1.7, life, delay, add: true, tint: gold ? 0xffc060 : 0x3f7dff, alpha: 0.7, fade: [0.1, 0.6] });
}

/**
 * Relámpago en cadena: esferas unidas por rayos. Arco voltaico enrosca dos rayos en cada tramo,
 * Red de relámpagos une además las esferas alternas y Cólera del trueno lo tiñe de oro y las hace estallar.
 */
export function chain(v: Vfx, points: Spot[], evo: number): void {
  const at = points.map((p, i) => ({ x: p.x, y: p.y - (i ? 6 : 14) })), gap = 0.045, busy = v.count > 700;
  const end = (at.length - 1) * gap + 0.4 + evo * 0.03, gold = evo === 3;
  at.forEach((p, i) => {
    const delay = Math.max(0, i - 1) * gap, life = end - delay;
    if (!i) { v.add('impacto_rayo', p.x, p.y, { size: 70, life: 0.25 }); return; }
    // Entre enemigos apiñados las esferas y los rayos son menores, para que se vea a quién golpean.
    const step = Math.hypot(p.x - at[i - 1].x, p.y - at[i - 1].y), size = Math.max(24, Math.min(54 + evo * 2, step * 0.42));
    link(v, at[i - 1], p, Math.min(62 + evo * 4, 26 + step * 0.4), life, delay, gold);
    if (evo && !busy) link(v, at[i - 1], p, 40, life * 0.85, delay + 0.03, false, i % 2 ? 9 : -9);
    if (evo >= 2 && i >= 2 && !busy) link(v, at[i - 2], p, 30, life * 0.7, delay + 0.05, false);
    node(v, p, size, life, delay, gold);
    sparks(v, p.x, p.y, 3, i % 2 ? 0x9cc8ff : gold ? 0xffc15a : 0xffffff, 200, 16, delay);
    if (gold && !busy) v.add('estallido_rayo', p.x, p.y, { size: size * 1.6, life: 0.26, delay: end - 0.06, angle: rnd(0, TAU) });
  });
}

const CLOUDS = ['nube3d_a_rayo', 'nube3d_b_rayo', 'nube3d_c_rayo', 'nube3d_d_rayo'];
/** Ancho de la nube y altura a la que flota. Al evolucionar caen más a la vez: son más pequeñas, para no tapar a los enemigos. */
const cloudWide = (evo: number) => [136, 126, 112, 108][evo];
const HIGH = 158;

/** Se forma una nube sobre el enemigo justo antes de su rayo, y se deshace justo después. Encima de `hero` se transparenta. */
export function gather(v: Vfx, x: number, y: number, wait: number, evo: number, hero: Spot): void {
  const w = cloudWide(evo), delay = Math.min(wait, 0.34), late = wait - delay, life = delay + 0.42, up = y - HIGH;
  const near = Math.abs(hero.x - x) < w * 0.55 && Math.abs(hero.y - 10 - up) < w * 0.45;
  v.add(CLOUDS[evo], x, up, { size: w / 1.5, w, life, delay: late, frame: 'loop', fps: 15, alpha: near ? 0.5 : 0.94, fade: [0.14, 0.26], flipX: Math.random() < 0.5, step: (s, k, age) => {
    const g = k < 0.25 ? pop(k / 0.25) : k > 0.75 ? 1 + (k - 0.75) * 0.5 : 1;
    // Al soltar el rayo se sacude hacia arriba.
    const kick = age > delay && age < delay + 0.16 ? Math.sin(((age - delay) / 0.16) * Math.PI) * 7 : 0;
    s.setScale(s.scaleX * g, s.scaleY * g).setY(up + Math.sin(age * 5) * 2.5 - kick);
  } });
  v.add('brillo', x, y, { size: 44, w: w * 0.8, life: wait, layer: 'suelo', add: true, tint: 0x5f9dff, alpha: 0.6, fade: [0.7, 0], grow: 0.55 });
}

/** De la nube caen un rayo grande sobre el enemigo y dos menores a los lados. */
export function discharge(v: Vfx, x: number, y: number, r: number, evo: number): void {
  const w = cloudWide(evo), gold = evo === 3, top = y - HIGH + w * 0.2, tall = y + 8 - top;
  const fall = (dx: number, size: number, wide: number, delay: number, life: number, warm: boolean) => {
    const seed = Math.floor(rnd(0, 6)), flip = Math.random() < 0.5;
    v.add(warm ? 'centella3d_b_rayo' : 'centella3d_a_rayo', x + dx, top, { size, w: wide, life, delay, origin: [0.5, 0.02], frame: seed, flipX: flip, fade: [0, 0.35], step: (s, k, age) => {
      const n = Math.floor(age / 0.07);
      s.setFrame((seed + n) % 6).setFlipX(flip !== (n % 2 === 1)).setDepth(OVER - 0.5);
      s.scaleX *= k > 0.6 ? 1 - (k - 0.6) * 1.6 : 1;
      if (k < 0.15) s.scaleY *= 0.35 + k * 4.3;
    } });
  };
  fall(0, tall * 1.02, 92 + evo * 6, 0, 0.32, gold);
  fall(-w * 0.3, tall * 0.62, 56, 0.03, 0.24, false);
  fall(w * 0.3, tall * 0.66, 56, 0.06, 0.24, false);
  v.add('golpe_rayo', x, y, { size: 110 + evo * 8, life: 0.42, origin: [0.5, 0.775] });
  v.add('circulo_rayo', x, y + 6, { size: Math.min(r, 80) * 1.1, w: Math.min(r, 80) * 2.3, life: 0.4, layer: 'suelo', add: true, alpha: 0.9, fade: [0, 0.7], grow: 1.35 });
  v.add('brillo', x, y, { size: 120, w: 170, life: 0.26, tint: gold ? 0xffc060 : 0x5f9dff, add: true, alpha: 0.8, fade: [0, 0.9] });
  sparks(v, x, y, 5, gold ? 0xffd27a : 0x9cc8ff, 240, 18);
  // Ya evolucionada, la descarga corre por el suelo.
  if (evo && v.count < 700) for (let i = 0; i < 1 + evo; i++) { const a = rnd(0, TAU), d = rnd(44, 74); arc(v, { x, y: y + 4 }, { x: x + Math.cos(a) * d, y: y + 4 + Math.sin(a) * d * 0.55 }, 34, i * 0.03); }
}
