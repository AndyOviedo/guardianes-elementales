import { discharge, link } from './rayos';
import { OVER, groundWave, rnd, sparks, type Vfx } from './vfx';
import { CHARACTERS, type Element } from '../data/characters';

type Spot = { x: number; y: number };

/** El suelo queda quemado y sus grietas se van apagando. */
function burn(v: Vfx, x: number, y: number, size: number, life: number): void {
  const angle = rnd(0, 6);
  v.add('quemadura', x, y, { size: size * 0.6, w: size, life, layer: 'suelo', alpha: 0.62, fade: [0.02, 0.6], flipX: angle > 3 });
  v.add('quemadura_luz', x, y, { size: size * 0.6, w: size, life: life * 0.6, layer: 'suelo', add: true, fade: [0.02, 0.85], flipX: angle > 3 });
}

/** Rayo de la tormenta: baja desde las nubes, golpea, levanta una onda y quema la hierba. */
export function skyfall(v: Vfx, x: number, y: number): void {
  const flip = Math.random() < 0.5;
  for (const [size, w, dx, alpha] of [[760, 250, 0, 1], [620, 150, flip ? 70 : -70, 0.75]] as const) v.add('centella3d_a_rayo', x + dx, y + 6, { size, w, life: 0.34, origin: [0.5, 0.98], frame: Math.floor(rnd(0, 6)), alpha, fade: [0, 0.4], step: (s, k, age) => { s.setFrame(Math.floor(age / 0.06 + size) % 6).setFlipX(flip !== (Math.floor(age / 0.06) % 2 === 1)).setDepth(OVER - 0.6); if (k > 0.55) s.scaleX *= 1 - (k - 0.55) * 1.7; } });
  discharge(v, x, y, 84, 0);
  burn(v, x, y + 6, 230, 2.6);
  groundWave(v, 'rayo', x, y + 6, 130, 0.5);
  v.add('brillo', x, y, { size: 420, life: 0.24, add: true, tint: 0xbfdcff, alpha: 0.85, fade: [0, 1] });
}

/** El pilar revienta: descarga, onda, polvo y trozos de piedra que saltan y caen. */
export function collapse(v: Vfx, x: number, y: number): void {
  v.add('bombazo_rayo', x, y - 120, { size: 210, life: 0.5, fade: [0, 0.4] });
  v.add('bombazo_tierra', x, y - 16, { size: 170, life: 0.6, layer: 'medio', alpha: 0.9, fade: [0, 0.5] });
  discharge(v, x, y, 84, 1);
  groundWave(v, 'tierra', x, y, 165, 0.7, 0, 0.75); groundWave(v, 'rayo', x, y, 130, 0.5, 0.1, 0.8);
  burn(v, x, y, 270, 5);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283 + rnd(-0.2, 0.2), far = rnd(90, 240), up = rnd(70, 210), size = rnd(22, 58), from = rnd(20, 190);
    v.add('trozo_tierra', x, y - from, { size, life: rnd(0.7, 1.15), frame: 'loop', fps: rnd(12, 24), angle: a, tint: 0xaeb6e8, fade: [0, 0.18], step: (s, k) => { const gy = y + Math.sin(a) * far * k * 0.6; s.setPosition(x + Math.cos(a) * far * k, gy - from * (1 - k) ** 2 - up * 4 * k * (1 - k)).setDepth(gy); } });
  }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; v.add('niebla', x, y, { size: rnd(110, 190), life: rnd(0.8, 1.4), vx: Math.cos(a) * 130, vy: Math.sin(a) * 70 - 26, tint: 0x9a94b8, alpha: 0.6, fade: [0, 1], grow: 1.7 }); }
  sparks(v, x, y - 90, 30, 0x9cd4ff, 460, 26);
}

/** Cada pisada de la embestida levanta polvo y piedras. */
export function stomp(v: Vfx, x: number, y: number): void {
  groundWave(v, 'tierra', x, y, 92, 0.42, 0, 0.9);
  for (let i = 0; i < 3; i++) v.add('niebla', x + rnd(-30, 30), y, { size: rnd(60, 110), life: rnd(0.45, 0.8), vy: -34, tint: 0xa79fbe, alpha: 0.55, fade: [0, 1], grow: 1.6 });
  for (let i = 0; i < 3; i++) v.add('trozo_tierra', x + rnd(-26, 26), y, { size: rnd(12, 24), life: 0.5, frame: 'loop', vx: rnd(-130, 130), vy: -190, gravity: 760, tint: 0xaeb6e8, fade: [0, 0.3] });
  sparks(v, x, y, 3, 0xff8a5a, 220, 16);
}

/** Un pilar en pie le manda su corriente. */
export function feed(v: Vfx, from: Spot, to: Spot): void {
  link(v, from, to, 46, 0.3, 0, false);
  v.add('impacto_rayo', to.x, to.y, { size: 84, life: 0.26, angle: rnd(0, 6) });
  v.add('brillo', from.x, from.y, { size: 130, life: 0.3, add: true, tint: 0x6fb8ff, alpha: 0.8, fade: [0, 0.9] });
}

/** Remate al hacer algo con su elemento: círculo mágico, estallido y onda propios. */
export function rite(v: Vfx, el: Element, x: number, y: number, delay: number): void {
  v.add(`circulo_${el}`, x, y + 44, { size: 150, w: 280, life: 1.1, delay: Math.max(0, delay - 0.5), layer: 'suelo', alpha: 0.95, fade: [0.25, 0.4], grow: 1.15 });
  v.add(`bombazo_${el}`, x, y, { size: 128, life: 0.5, delay, fade: [0, 0.5] });
  v.later(delay, () => groundWave(v, el, x, y + 40, 105, 0.6, 0, 0.8));
  if (el === 'viento') v.add('tornado_viento', x, y + 46, { size: 230, life: 1.2, delay, frame: 'loop', layer: 'medio', origin: [0.5, 0.95], fade: [0.2, 0.4] });
  if (el === 'hielo') for (let i = 0; i < 7; i++) v.add('cristal_hielo', x + (i - 3) * 26, y + 44 + Math.abs(i - 3) * -5, { size: 92 - Math.abs(i - 3) * 13, life: 1.5, delay: delay + Math.abs(i - 3) * 0.05, frame: i % 6, layer: 'medio', origin: [0.5, 0.94], fade: [0.08, 0.3] });
  if (el === 'agua') for (let i = 0; i < 8; i++) v.add('burbuja3d_agua', x + rnd(-70, 70), y + 20, { size: rnd(20, 46), life: rnd(0.9, 1.6), delay: delay + rnd(0, 0.3), frame: 'loop', vy: rnd(-90, -40), fade: [0.1, 0.3] });
  if (el === 'tierra') for (let i = 0; i < 9; i++) { const a = rnd(0, 6.283); v.add('trozo_tierra', x, y + 30, { size: rnd(18, 40), life: 0.8, delay, frame: 'loop', vx: Math.cos(a) * 150, vy: rnd(-260, -140), gravity: 620, fade: [0, 0.25] }); }
  sparks(v, x, y, 12, CHARACTERS[el].color, 300, 22, delay);
}
