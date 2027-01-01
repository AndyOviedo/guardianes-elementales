import { EFFECTS, look } from './quality';
import { want } from './assets';
import * as Phaser from 'phaser';
import { RARITIES, XG } from '../core/gear';
import { SLOW_SECONDS } from '../core/cards';
import { LIGHT, STAR, STASIS, ZERO, legAt, legTime, lightSpot, type World } from '../core/world';
import { CHARACTERS } from '../data/characters';
import { PIECE, PIECES } from './vidrio';
import { rip } from './demonio';
import { isLate, lateFlourish, lateSpecial } from './cuatro';
import { isTrio, trioFlourish, trioSpecial } from './tres';

type Sprite = Phaser.GameObjects.Sprite;
type Step = (s: Sprite, k: number, age: number) => void;

export interface Part {
  /** Alto en pantalla; `w` permite deformarlo. */
  size: number; w?: number;
  life: number; delay?: number;
  angle?: number; alpha?: number; tint?: number; flipY?: boolean; flipX?: boolean;
  /** Suma su luz a lo que hay debajo. */
  add?: boolean;
  /** suelo: bajo todos. medio: ordenado por altura con los personajes. */
  layer?: 'suelo' | 'medio' | 'encima';
  origin?: [number, number];
  /** Cuadros: una vez a lo largo de su vida, en bucle, o uno fijo. */
  frame?: 'once' | 'loop' | number; fps?: number;
  /** Aparece y se va suavemente (parte de la vida). */
  fade?: [number, number];
  vx?: number; vy?: number; gravity?: number; spin?: number;
  /** Crecimiento: tamaño al final respecto al inicial. */
  grow?: number;
  step?: Step;
}
interface Live extends Part { s?: Sprite; key: string; x: number; y: number; age: number; offset: number }

export const UNDER = -1e6 + 4, OVER = 1e6 - 2;

/** Tamaño del dibujo de las dagas de Tiempo respecto a su radio: las de sus habilidades y las de su conjunto. */
export const DAGGER = { skill: 6.2, set: 6.4 };

/** Sprites de efectos de vida corta. Avanza con el tiempo de la partida, así que se detiene en las pausas. */
export class Vfx {
  private live: Live[] = [];
  private free: Sprite[] = [];
  private tasks: { wait: number; run: () => void }[] = [];
  constructor(private scene: Phaser.Scene) {}

  get count(): number { return this.live.length; }
  has(key: string): boolean {
    const there = this.scene.textures.exists(`efectos/${key}`);
    if (!there) want(this.scene, `efectos/${key}`);
    return there;
  }

  add(key: string, x: number, y: number, p: Part): void {
    const { max, sparks } = EFFECTS[look.effects];
    // Con menos calidad salen menos chispas; lo que marca un golpe se dibuja siempre.
    if (key === 'chispa' && sparks < 1 && Math.random() > sparks) return;
    if (this.live.length < max && this.has(key)) this.live.push({ ...p, key: `efectos/${key}`, x, y, age: -(p.delay ?? 0), offset: Math.random() * 60 });
  }

  /** Deja algo para después: así lo que aún no se ve no ocupa sitio. */
  later(wait: number, run: () => void): void { this.tasks.push({ wait, run }); }

  /** Sprite propio, que quien llama mueve y destruye. */
  own(key: string, layer: Part['layer'] = 'encima'): Sprite {
    return this.scene.add.sprite(0, 0, this.has(key) ? `efectos/${key}` : 'objetos/exp').setDepth(layer === 'suelo' ? UNDER : OVER);
  }

  graphics(depth: number): Phaser.GameObjects.Graphics { return this.scene.add.graphics().setDepth(depth); }

  frames(key: string): number { return Math.max(1, this.scene.textures.get(`efectos/${key}`).frameTotal - 1); }

  update(dt: number): void {
    if (!dt) return;
    const due = this.tasks.filter((t) => (t.wait -= dt) <= 0);
    if (due.length) { this.tasks = this.tasks.filter((t) => t.wait > 0); for (const t of due) t.run(); }
    this.live = this.live.filter((p) => {
      p.age += dt;
      if (p.age < 0) return true;
      const s = p.s ??= this.start(p), k = p.age / p.life;
      if (k >= 1) {
        s.setVisible(false);
        this.free.push(s);
        return false;
      }
      p.vy = (p.vy ?? 0) + (p.gravity ?? 0) * dt;
      p.x += (p.vx ?? 0) * dt;
      p.y += p.vy * dt;
      const n = s.texture.frameTotal - 1;
      if (n > 1) s.setFrame(typeof p.frame === 'number' ? p.frame % n : p.frame === 'loop' ? Math.floor(p.age * (p.fps ?? 18) + p.offset) % n : Math.min(n - 1, Math.floor(k * n)));
      const [a, b] = p.fade ?? [0, 0];
      s.setAlpha((p.alpha ?? 1) * Math.min(1, a ? k / a : 1, b ? (1 - k) / b : 1));
      const g = 1 + ((p.grow ?? 1) - 1) * (1 - (1 - k) ** 2);
      s.setPosition(p.x, p.y).setScale(((p.w ?? p.size) / s.frame.width) * g, (p.size / s.frame.height) * g);
      if (p.spin) s.rotation += p.spin * dt;
      p.step?.(s, k, p.age);
      return true;
    });
  }

  private start(p: Live): Sprite {
    const s = this.free.pop() ?? this.scene.add.sprite(0, 0, p.key);
    s.setCrop().setTexture(p.key).setVisible(true).setRotation(p.angle ?? 0).setFlip(!!p.flipX, !!p.flipY).setOrigin(...(p.origin ?? [0.5, 0.5]));
    s.setDepth(p.layer === 'suelo' ? UNDER : p.layer === 'medio' ? p.y : OVER);
    s.setBlendMode(p.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (p.tint === undefined) s.clearTint(); else s.setTint(p.tint);
    return s;
  }
}

const TAU = Math.PI * 2;
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Entra pasándose un poco y se asienta. */
export const pop = (t: number) => { const u = Math.min(1, t) - 1; return 1 + 2.7 * u ** 3 + 1.7 * u ** 2; };
const ORANGE = 0xff8a2a;

/** Puntos en anillos aplanados alrededor del personaje, dentro de lo que se ve. */
export function rings(w: World, radii: number[], first: number, more: number): { x: number; y: number; ring: number }[] {
  const out: { x: number; y: number; ring: number }[] = [];
  radii.forEach((r, ring) => {
    const n = first + more * ring, turn = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU + rnd(-0.1, 0.1), d = r * rnd(0.93, 1.07), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.72;
      if (Math.abs(x) < w.view.w * 1.1 && Math.abs(y) < w.view.h * 1.15) out.push({ x: w.x + x, y: w.y + y, ring });
    }
  });
  return out;
}
export const anywhere = (w: World, m = 1) => ({ x: w.x + rnd(-m, m) * w.view.w, y: w.y + rnd(-m, m) * w.view.h });

export function sparks(v: Vfx, x: number, y: number, n: number, tint: number, speed = 160, size = 16, delay = 0): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = speed * rnd(0.4, 1.2);
    v.add('chispa', x, y, { size: size * rnd(0.6, 1.3), life: rnd(0.25, 0.55), delay, tint, add: true, vx: Math.cos(a) * s, vy: Math.sin(a) * s, grow: 0.2, spin: 4 });
  }
}

/** Rayo que cae del cielo con su golpe en el suelo. */
export function thunder(v: Vfx, x: number, y: number, size: number, delay = 0): void {
  const flip = Math.random() < 0.5;
  for (let i = 0; i < 3; i++) {
    v.add('trueno_rayo', x, y + 8, { size: size * 2.9, w: size * 1.45, life: 0.09 + i * 0.03, delay: delay + i * 0.07, frame: Math.floor(Math.random() * 6), origin: [0.5, 0.965], flipX: flip !== (i === 1), alpha: 1 - i * 0.2, fade: [0, 0.4] });
  }
  v.add('golpe_rayo', x, y, { size, life: 0.42, delay, origin: [0.5, 0.775] });
  v.add('brillo', x, y, { size: size * 1.9, w: size * 2.3, life: 0.28, delay, tint: 0x5f9dff, add: true, alpha: 0.8, fade: [0, 0.9] });
  sparks(v, x, y, 4, 0xffc15a, 240, 18, delay);
}

/** Relámpago tendido entre dos puntos; cambia de forma varias veces antes de apagarse. */
export function arc(v: Vfx, a: { x: number; y: number }, b: { x: number; y: number }, thick: number, delay = 0): void {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len < 8) return;
  for (let i = 0; i < 4; i++) {
    v.add('arco_rayo', (a.x + b.x) / 2, (a.y + b.y) / 2, {
      size: thick * rnd(0.9, 1.3), w: len * 1.09, life: i === 3 ? 0.16 : 0.07, delay: delay + i * 0.06, frame: Math.floor(Math.random() * 8), flipY: Math.random() < 0.5,
      angle: Math.atan2(dy, dx), fade: [0, i === 3 ? 0.9 : 0], alpha: 1 - i * 0.1,
    });
  }
  v.add('brillo', (a.x + b.x) / 2, (a.y + b.y) / 2, { size: thick * 1.3, w: len * 1.15, life: 0.35, delay, angle: Math.atan2(dy, dx), tint: 0x3f7dff, add: true, alpha: 0.75, fade: [0, 0.8] });
}

/** Rayo sagrado: una columna de luz con cintas de oro enroscadas que atraviesa aros. Al evolucionar suma aros. */
export function beam(v: Vfx, x: number, y: number, angle: number, length: number, width: number, evo: number): void {
  const cx = Math.cos(angle), cy = Math.sin(angle), life = 0.68, size = width * 2, piece = size * 2.62, rush = 5200;
  const open: Step = (s, k, age) => { s.setFrame(Math.floor(age * 30) % 12); s.scaleY *= k < 0.14 ? pop(k / 0.14) : k > 0.62 ? 1 - ((k - 0.62) / 0.38) ** 2 : 1 + 0.05 * Math.sin(age * 42); };
  v.add('brillo', x + cx * length / 2, y + cy * length / 2 + 26, { size: width * 2.6, w: length * 1.2, life, angle, layer: 'suelo', tint: 0xffa820, add: true, alpha: 0.5, fade: [0.12, 0.5] });
  // Todos los tramos comparten cuadro: así las cintas siguen de uno a otro sin cortes.
  for (let d = 0; d < length; d += piece) v.add('haz3d_luz', x + cx * d, y + cy * d, { size, w: piece + 1.5, life, angle, origin: [0, 0.5], step: open });
  // Aros que la luz atraviesa: media vuelta por detrás del rayo y media por delante.
  for (let i = 0; i < 2 + evo; i++) {
    const d = 74 + i * (150 - evo * 14), tall = width * (2.5 - i * 0.16), delay = 0.03 + d / rush;
    for (const half of [0, 1]) v.add('aro_luz', x + cx * d, y + cy * d, { size: tall, w: tall / 2, life: life - 0.12, delay, angle, frame: half, vx: cx * 90, vy: cy * 90, fade: [0.05, 0.35], step: (s, k) => {
      const g = pop(Math.min(1, k / 0.25)) * (1 + 0.25 * k); s.setScale(s.scaleX * g, s.scaleY * g).setDepth(OVER + (half ? 0.4 : -0.4));
    } });
  }
  v.add('circulo_luz', x + cx * 30, y + cy * 30, { size: width * (3 - 0.3 * evo), w: width * (1.2 - 0.12 * evo), life, angle, add: true, alpha: 0.9, step: (s, k) => { const g = k < 0.2 ? pop(k / 0.2) : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1; s.scaleX *= g; s.scaleY *= g; } });
  v.add('brillo', x + cx * 34, y + cy * 34, { size: width * 3.2, life: 0.32, add: true, tint: 0xffe9a8, fade: [0, 0.8] });
  // Un destello recorre el rayo, y a su paso saltan motas y plumas.
  v.add('estela_luz', x, y, { size: width * 1.7, w: 420, life: 0.24, delay: 0.05, angle, origin: [0.95, 0.5], step: (s, k) => { s.scaleX *= Math.min(1, (length * k) / 420 + 0.01); s.setPosition(x + cx * length * k, y + cy * length * k); } });
  if (v.count > 700) return;
  for (let i = 0; i < 20 + evo * 5; i++) {
    const d = rnd(30, length * 0.85), side = i % 2 ? 1 : -1, push = rnd(30, 130);
    v.add('chispa', x + cx * d - cy * side * width * 0.35, y + cy * d + cx * side * width * 0.35, { size: rnd(10, 22), life: rnd(0.4, 0.85), delay: d / rush + rnd(0, 0.3), add: true, tint: i % 3 ? 0xffd45a : 0xfff6cc, vx: -cy * side * push + cx * 60, vy: cx * side * push + cy * 60, spin: 3, fade: [0.05, 0.6], grow: 0.4 });
  }
  for (let i = 0; i < 5 + evo * 2; i++) {
    const d = rnd(60, length * 0.7), side = rnd(-1, 1);
    v.add('pluma3d_luz', x + cx * d - cy * side * width * 0.5, y + cy * d + cx * side * width * 0.5, { size: rnd(22, 34), life: rnd(0.7, 1.2), delay: rnd(0.05, 0.3), frame: 'loop', fps: 12, vx: -cy * side * 70, vy: cx * side * 70 - 24, gravity: 50, angle: rnd(0, 6), fade: [0.1, 0.5] });
  }
}

/** Cuánto se aplasta el suelo al verlo en diagonal. */
export const TILT = 0.72;

/** Cúmulo de cristales en 2.5D: brota inclinado hacia fuera del centro, brilla y estalla en pedazos. */
function spikes(v: Vfx, x: number, y: number, size: number, away: number, delay: number, life: number): void {
  const side = Math.cos(away), pose = Math.abs(side) > 0.45 ? 'b' : Math.sin(away) > 0 ? 'c' : 'a';
  v.add(`picos_hielo_${pose}`, x, y, { size, life, delay, flipX: pose === 'b' ? side < 0 : Math.random() < 0.5, layer: 'medio', origin: [0.5, 0.86] });
  v.add('brillo', x, y, { size: size * 0.5, w: size * 0.95, life, delay, layer: 'suelo', add: true, tint: 0x3aa8ff, alpha: 0.6, fade: [0.15, 0.4] });
}

/** Fragmentos que saltan girando, caen y dejan su sombra en el suelo. */
function debris(v: Vfx, x: number, y: number, reach: number, n: number, delay: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.3, 0.3), far = reach * rnd(0.5, 1.15), life = rnd(0.55, 0.9), up = rnd(70, 190), size = rnd(18, 40);
    const at = (k: number) => ({ x: x + Math.cos(a) * far * k, y: y + Math.sin(a) * far * k * TILT, z: up * 4 * k * (1 - k) });
    v.add('brillo', x, y, { size: size * 0.35, w: size * 0.8, life, delay, tint: 0x0a1c3a, alpha: 0.4, layer: 'suelo', fade: [0.1, 0.3], step: (s, k) => { const p = at(k); s.setPosition(p.x, p.y); } });
    v.add('trozo_hielo', x, y, { size, life, delay, frame: 'loop', fps: rnd(16, 30), angle: a, layer: 'medio', fade: [0, 0.2], step: (s, k) => { const p = at(k); s.setPosition(p.x, p.y - p.z).setDepth(p.y); } });
  }
}

/** Salida de los carámbanos: flor de escarcha en el suelo, brotes de cristal y esquirlas. */
export function icicles(v: Vfx, x: number, y: number, r: number): void {
  const R = 58 + r * 3;
  v.add('escarcha_hielo', x, y + 14, { size: R * 2 * TILT, w: R * 2, life: 0.55, layer: 'suelo', alpha: 0.85, fade: [0, 0.6], grow: 1.25 });
  v.add('impacto_hielo', x, y, { size: R * 1.7, life: 0.3, alpha: 0.85, angle: rnd(0, 6) });
  v.add('brillo', x, y, { size: R * 1.8, life: 0.3, add: true, tint: 0x4fb8ff, alpha: 0.6, fade: [0, 0.9] });
  debris(v, x, y, R * 1.2, 5, 0);
}

/** Un carámbano atraviesa a un enemigo: destello y esquirlas que saltan hacia delante. */
export function icicleHit(v: Vfx, x: number, y: number, angle: number, r: number): void {
  v.add('impacto_hielo', x, y, { size: 46 + r * 3.2, life: 0.26, angle });
  v.add('niebla', x, y, { size: 40 + r * 2, life: 0.45, frame: Math.floor(rnd(0, 8)), tint: 0xd6f3ff, alpha: 0.4, fade: [0.1, 0.7] });
  for (let i = 0; i < 4; i++) {
    const a = angle + rnd(-0.8, 0.8), s = rnd(140, 300);
    v.add('trozo_hielo', x, y, { size: rnd(11, 20) + r * 0.35, life: rnd(0.35, 0.6), frame: 'loop', fps: rnd(18, 30), angle: a, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, gravity: 520, fade: [0, 0.35] });
  }
}

/** Muro de escarcha que barre el suelo hacia fuera. */
function frostWall(v: Vfx, x: number, y: number, r: number, life: number, delay = 0, alpha = 0.8): void {
  v.add('onda_hielo', x, y, { size: r * 2.3, life, delay, alpha, origin: [0.5, 0.55] });
  v.add('brillo', x, y, { size: r * 2.4 * TILT, w: r * 2.5, life: life * 0.7, delay, layer: 'suelo', add: true, tint: 0x4fb8ff, alpha: 0.7, fade: [0, 0.9] });
}

/** Estallido glacial: el suelo se hiela, brotan anillos de cristales hacia fuera y todo revienta. */
export function glacier(v: Vfx, x: number, y: number, r: number): void {
  v.add('escarcha_hielo', x, y, { size: r * 2.1 * TILT, w: r * 2.1, life: 1.35, layer: 'suelo', fade: [0, 0.45], step: (s, _k, age) => { const g = 0.15 + 0.85 * (1 - (1 - Math.min(1, age / 0.28)) ** 3); s.setScale(s.scaleX * g, s.scaleY * g); } });
  frostWall(v, x, y, r, 0.62);
  const lanes = Math.min(5, Math.max(2, Math.round(r / 105)));
  for (let ring = 1; ring <= lanes; ring++) {
    const d = (r * 0.94 * ring) / lanes, n = Math.min(13, 3 + ring * 3), turn = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + rnd(-0.18, 0.18)) / n) * TAU;
      spikes(v, x + Math.cos(a) * d, y + Math.sin(a) * d * TILT + 10, Math.min(230, (92 + r * 0.2) * (0.72 + 0.4 * (ring / lanes)) * rnd(0.88, 1.15)), a, 0.03 + ring * 0.055 + rnd(0, 0.03), 0.95);
    }
  }
  debris(v, x, y, r, 10 + lanes * 2, 0.06);
  debris(v, x, y, r * 1.1, 8, 0.72);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU, far = rnd(0.7, 1.1) * r;
    v.add('niebla', x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3 * TILT, { size: r * rnd(0.32, 0.5), w: r * rnd(0.55, 0.8), life: rnd(0.8, 1.2), frame: i, tint: 0xd6f3ff, alpha: 0.38, vx: Math.cos(a) * far, vy: Math.sin(a) * far * TILT, fade: [0.15, 0.7] });
  }
  sparks(v, x, y, 14, 0xd6f3ff, r * 1.7, 22);
}

/** Rocas encendidas que saltan, ruedan en el aire y caen. */
function rubble(v: Vfx, x: number, y: number, reach: number, n: number, delay: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.4, 0.4), far = reach * rnd(0.6, 1.25), up = rnd(50, 130), size = rnd(12, 26);
    v.add('roca_fuego', x, y, { size, life: rnd(0.45, 0.75), delay, frame: 'loop', fps: rnd(14, 26), angle: a, layer: 'medio', fade: [0, 0.2], step: (s, k) => {
      const gy = y + Math.sin(a) * far * k * TILT;
      s.setPosition(x + Math.cos(a) * far * k, gy - up * 4 * k * (1 - k)).setDepth(gy);
    } });
  }
}

/** Mancha de suelo quemado que se abre y se enfría. */
function scorch(v: Vfx, x: number, y: number, r: number, life: number, delay = 0): void {
  v.add('brasas_fuego', x, y, { size: r * 2.5 * TILT, w: r * 2.5, life, delay, layer: 'suelo', alpha: 0.9, flipX: Math.random() < 0.5, fade: [0.06, 0.6] });
}

/** Meteoro: cae en diagonal con su cola, su sombra se cierra en el suelo y revienta en rocas y fuego. */
export function meteor(v: Vfx, x: number, y: number, r: number, delay: number): void {
  const fall = Math.min(0.34, delay), side = Math.random() < 0.5 ? -1 : 1, dx = side * 300, dy = -560, size = 60 + r * 0.55;
  v.add('brillo', x, y, { size: r * 1.1, w: r * 1.9, life: delay, layer: 'suelo', tint: 0x1a0806, alpha: 0.65, fade: [0.8, 0], grow: 0.55 });
  v.add('meteorito_fuego', x + dx, y + dy, { size, w: size * 2, life: fall, delay: delay - fall, angle: Math.atan2(-dy, -dx), origin: [0.81, 0.5], frame: 'loop', fps: 26, vx: -dx / fall, vy: -dy / fall });
  for (let i = 0; i < 6; i++) {
    const u = (i + rnd(0, 1)) / 6;
    v.add('chispa', x + dx * (1 - u), y + dy * (1 - u), { size: rnd(14, 28), life: rnd(0.3, 0.55), delay: delay - fall + u * fall, add: true, tint: i % 2 ? ORANGE : 0xffe08a, vx: rnd(-50, 50), vy: rnd(-60, 30), fade: [0, 0.6] });
  }
  scorch(v, x, y, r, 1.1, delay);
  v.add('onda_fuego', x, y, { size: r * 2.3, life: 0.42, delay, origin: [0.5, 0.56], layer: 'medio' });
  // Del dibujo del impacto solo hace falta el estallido: la caída ya se ha visto.
  v.add('golpe_fuego', x, y, { size: r * 2.5, life: 0.45, delay, frame: 4, origin: [0.5, 0.85], flipX: side > 0, layer: 'medio', step: (s, k) => { s.setFrame(4 + Math.min(9, Math.floor(k * 10))); } });
  v.add('brillo', x, y, { size: r * 2, w: r * 3, life: 0.35, delay, add: true, tint: 0xff6a1a, alpha: 0.8, fade: [0, 0.9] });
  rubble(v, x, y, r * 1.2, 6, delay);
}

/** Anillo ígneo: el suelo se quema y una muralla de fuego se abre, levantando llamaradas a su paso. */
export function inferno(v: Vfx, x: number, y: number, r: number, evo: number): void {
  const life = 0.62;
  scorch(v, x, y, r * 0.92, 1.3);
  v.add('estallido_fuego', x, y, { size: 150 + 20 * evo, life: 0.3, angle: rnd(0, 6) });
  // Cada evolución añade otra muralla detrás de la primera.
  for (let i = 0; i <= Math.min(2, evo); i++) v.add('onda_fuego', x, y, { size: r * 2.32 * (1 - i * 0.24), life: life - i * 0.06, delay: i * 0.12, origin: [0.5, 0.56], flipX: i % 2 > 0, layer: 'suelo', alpha: i ? 0.45 : 0.9 });
  v.add('brillo', x, y, { size: r * 2.3 * TILT, w: r * 2.5, life: 0.5, layer: 'suelo', add: true, tint: 0xff5a10, alpha: 0.75, fade: [0.05, 0.9] });
  const lanes = evo ? 3 : 2;
  for (let ring = 1; ring <= lanes; ring++) {
    const d = (r * 0.93 * ring) / lanes, n = 4 + ring * 3 + evo, turn = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + rnd(-0.2, 0.2)) / n) * TAU, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * TILT + 8, h = (48 + r * 0.16) * (0.75 + 0.35 * (ring / lanes)) * rnd(0.8, 1.2);
      // La muralla frena al abrirse; las llamas brotan justo cuando pasa.
      v.add('pilar_fuego', px, py, { size: h, w: h * 0.6, life: rnd(0.42, 0.6), delay: 0.03 + life * 0.42 * (ring / lanes) ** 1.8, layer: 'medio', origin: [0.5, 0.94], flipX: Math.random() < 0.5 });
    }
  }
  rubble(v, x, y, r * 0.8, 6 + evo * 2, 0.04);
  for (let i = 0; i < 16; i++) { const a = rnd(0, TAU), d = r * rnd(0.3, 1); v.add('chispa', x + Math.cos(a) * d, y + Math.sin(a) * d * TILT, { size: rnd(10, 22), life: rnd(0.5, 0.95), delay: rnd(0.05, 0.3), add: true, tint: i % 3 ? ORANGE : 0xffe08a, vx: Math.cos(a) * 50, vy: rnd(-190, -80), fade: [0.1, 0.5] }); }
}

/** Relámpago quebrado de un punto a otro, por un punto medio desviado. */
function fork(v: Vfx, a: { x: number; y: number }, b: { x: number; y: number }, thick: number, delay: number): void {
  const bend = rnd(-0.2, 0.2), m = { x: (a.x + b.x) / 2 - (b.y - a.y) * bend, y: (a.y + b.y) / 2 + (b.x - a.x) * bend };
  arc(v, a, m, thick, delay);
  arc(v, m, b, thick * 0.8, delay + 0.02);
}

/** Sobrecarga: Rayo estalla en relámpagos que alcanzan el borde y se cierran en un anillo eléctrico. */
export function overload(v: Vfx, x: number, y: number, r: number, evo: number): void {
  const n = 7 + evo, turn = Math.random() * TAU, tip = (i: number) => { const a = turn + (i / n) * TAU; return { x: x + Math.cos(a) * r * 0.95, y: y + Math.sin(a) * r * 0.95 * TILT }; };
  v.add('esfera_rayo', x, y - 8, { size: 90, life: 0.2, frame: 'loop', fps: 40, add: true, fade: [0, 0.6], grow: 2.6 });
  v.add('brillo', x, y, { size: r * 2.4 * TILT, w: r * 2.6, life: 0.4, add: true, tint: 0x3f7dff, alpha: 0.8, fade: [0, 0.95] });
  v.add('onda_rayo', x, y, { size: r * 2.32, life: 0.4, origin: [0.5, 0.56], layer: 'suelo', alpha: 0.6 });
  if (evo > 1) v.add('onda_rayo', x, y, { size: r * 1.7, life: 0.36, delay: 0.09, origin: [0.5, 0.56], flipX: true, layer: 'suelo', alpha: 0.4 });
  for (let i = 0; i < n; i++) {
    const p = tip(i), next = tip(i + 1), delay = rnd(0, 0.03);
    fork(v, { x, y: y - 8 }, p, 120 + 14 * evo, delay);
    v.add('golpe_rayo', p.x, p.y, { size: 105 + 12 * evo, life: 0.36, delay: delay + 0.03, origin: [0.5, 0.775] });
    sparks(v, p.x, p.y, 3, i % 2 ? 0xffc15a : 0x9cc8ff, 230, 19, delay + 0.03);
    if (evo) arc(v, p, next, 84, 0.08 + rnd(0, 0.05));
  }
  sparks(v, x, y, 10, 0xcfe4ff, r * 2.2, 24);
}

/** Relámpago colosal que cae en un punto, con su onda y el suelo electrificado. */
function colossus(v: Vfx, x: number, y: number, tall: number, delay: number): void {
  for (let i = 0; i < 4; i++) v.add('coloso_rayo', x, y + 12, { size: tall, w: tall * 0.5, life: i === 3 ? 0.2 : 0.07, delay: delay + i * 0.065, frame: Math.floor(rnd(0, 5)), flipX: i % 2 > 0, origin: [0.5, 0.965], fade: [0, i === 3 ? 0.9 : 0.2] });
  v.add('brillo', x, y - tall * 0.42, { size: tall * 1.1, w: tall * 0.55, life: 0.4, delay, add: true, tint: 0x3f7dff, alpha: 0.8, fade: [0, 0.9] });
  v.add('golpe_rayo', x, y, { size: tall * 0.36, life: 0.45, delay: delay + 0.02, origin: [0.5, 0.775] });
  sparks(v, x, y, 9, 0xffc15a, 380, 24, delay + 0.02);
}

/** Tempestad final: unos pocos relámpagos colosales y el estallido. La espiral de balas la dibuja `FxLayer`. */
function finalStorm(v: Vfx, w: World, life: number): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, end = CHARACTERS.rayo.special.finale!.at, full = Math.hypot(W, H) * 2;
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4 + 0.6, d = 0.42 + 0.42 * ((i * 0.618) % 1);
    const py = Math.sin(a) * d * H * 0.85 + 30;
    // Siempre baja desde fuera de la pantalla, aunque caiga abajo del todo.
    colossus(v, x + Math.cos(a) * d * W, y + py, Math.max(H * 1.45, H + py + 90), 0.4 + i * 0.4);
  }
  // Toda la energía vuelve a él...
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, TAU), d = rnd(220, 620);
    v.add('chispa', x, y, { size: rnd(16, 34), life: rnd(0.35, 0.55), delay: end - 0.6 + rnd(0, 0.15), add: true, tint: i % 4 ? 0x8fc0ff : 0xffd27a, fade: [0.2, 0.1], step: (s, k) => { const q = d * (1 - k * k), b = a + k * 1.6; s.setPosition(x + Math.cos(b) * q, y + Math.sin(b) * q * 0.8); } });
  }
  v.add('esfera_rayo', x, y - 10, { size: 330, life: 0.62, delay: end - 0.6, frame: 'loop', fps: 34, add: true, fade: [0.2, 0.06], step: (s, k) => { const g = k < 0.75 ? 0.25 + k : 1 - (k - 0.75) * 3; s.setScale(s.scaleX * g, s.scaleY * g); } });
  // ...y estalla.
  v.add('brillo', x, y, { size: full * 1.5, life: 0.5, delay: end, add: true, tint: 0xcfe2ff, fade: [0, 0.95] });
  colossus(v, x, y + 20, H * 2.3, end);
  for (let i = 0; i < 40; i++) { const p = anywhere(w); v.add('chispa', p.x, p.y, { size: rnd(14, 32), life: rnd(0.4, life - end + 0.2), delay: end + rnd(0.05, 0.25), add: true, tint: i % 3 ? 0x9cc8ff : 0xffc15a, vy: rnd(-130, 30), fade: [0.1, 0.6] }); }
}

/** Juicio celestial: alza la lanza, le nacen alas, embiste de borde a borde y todo termina en polvo dorado. */
function lightRush(v: Vfx, w: World): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, from = LIGHT.from, end = CHARACTERS.luz.special.finale!.at, legs = LIGHT.legs;
  const at = (i: number) => { const p = lightSpot(i); return { x: x + p.x * W, y: y + p.y * H }; };
  const ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
  /** Alas a su espalda. Se abren pluma a pluma, baten y, al irse, se cierran o se deshacen. */
  const wings = (delay: number, life: number, tall: number, burst: boolean) => {
    for (const side of [1, -1]) v.add('ala_luz', x, y, {
      size: tall, w: (tall * 320) / 448, life, delay, flipX: side < 0, origin: [side > 0 ? 0.12 : 0.88, 0.74], fade: [0.06, burst ? 0.35 : 0.08],
      step: (s, k, age) => {
        const beat = Math.sin(Math.max(0, age - 0.34) * 9), open = ease(age / 0.36);
        s.setFrame(Math.round(Math.min(1, open) * 9)).setPosition(x + side * 4, y - 26 - RISE * ease(age / 0.4));
        // El batir acorta el ala y la inclina: así se ve ir hacia el fondo y volver.
        s.setScale(s.scaleX * (0.94 + 0.13 * beat) * (burst ? 1 + 0.25 * k : 1), s.scaleY * (1 - 0.03 * beat)).setRotation(side * (0.05 - 0.1 * beat)).setDepth(OVER - 1);
      },
    });
  };
  // 1. Alza la lanza: el aura crece, sube polvo de luz y un rayo une la punta con el cielo.
  v.add('circulo_luz', x, y + 14, { size: 430 * TILT, w: 430, life: from + 0.25, layer: 'suelo', fade: [0.1, 0.25], step: (s, _k, age) => { const g = pop(age / 0.3); s.setScale(s.scaleX * g, s.scaleY * g); } });
  for (const [size, wide, alpha, front] of [[300, 235, 0.42, 0], [190, 200, 0.14, 1]] as const) v.add('aura_luz', x, y + 34, { size, w: wide, life: from - 0.02, frame: 'loop', fps: 20, add: true, alpha, origin: [0.5, 0.97], fade: [0.25, 0.08], step: (s, _k, age) => { s.scaleY *= 0.3 + 0.7 * ease(age / 0.4); s.setDepth(front ? OVER + 3 : OVER - 1); } });
  // La lanza se enciende y crece en su mano.
  v.add('lanza_luz', x + 21, y - 34, { size: 190, life: from - 0.3, delay: 0.3, angle: -Math.PI / 2, origin: [0.12, 0.5], fade: [0.08, 0.08], step: (s, _k, age) => { const g = pop(age / 0.25); s.setPosition(x + 21, y - 34 - RISE * ease((age + 0.04) / 0.3)).setScale(s.scaleX * g, s.scaleY * g * (1 + 0.06 * Math.sin(age * 50))).setDepth(OVER + 3); } });
  wings(0.42, from - 0.42, 250, false);
  v.add('nova_luz', x, y + 14, { size: 520 * TILT, w: 520, life: 0.5, delay: 0.5, layer: 'suelo', alpha: 0.85 });
  v.add('haz3d_luz', x + 21, y - 205, { size: 78, w: H * 1.5, life: 0.46, delay: 0.56, angle: -Math.PI / 2, origin: [0, 0.5], frame: 'loop', fps: 26, fade: [0.12, 0.5] });
  v.add('brillo', x + 21, y - 205, { size: 130, life: 0.46, delay: 0.54, add: true, tint: 0xffe080, alpha: 0.8, fade: [0.1, 0.7] });
  for (let i = 0; i < 34; i++) { const a = rnd(0, TAU), r = rnd(20, 150); v.add('chispa', x + Math.cos(a) * r, y + 26 + Math.sin(a) * r * 0.45, { size: rnd(8, 20), life: rnd(0.4, 0.75), delay: rnd(0, 0.5), add: true, tint: i % 3 ? 0xffd45a : 0xfff4c8, vy: rnd(-300, -120), vx: -Math.cos(a) * 50, fade: [0.15, 0.5] }); }
  v.add('brillo', x, y - 20, { size: 560, life: 0.2, delay: from - 0.05, add: true, tint: 0xfff0b0, fade: [0.2, 0.8] });

  // 2. Cada embestida deja una lanza de luz que se afina y se apaga, y golpea el borde.
  for (let i = 0; i < legs; i++) v.later(legAt(i) - 0.02, () => {
    const time = legTime(i), fast = i >= LIGHT.calm, fade = fast ? 0.26 : 0.42;
    const a = at(i), b = at(i + 1), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), angle = Math.atan2(dy, dx), delay = 0.02, hit = delay + time * LIGHT.rush, last = i === legs - 1;
    v.add('estela_luz', b.x, b.y - 14, { size: 150, w: len * 1.04, life: fade + 0.1, delay, angle, origin: [0.985, 0.5], step: (s, _k, age) => {
      const run = Math.min(1, age / (time * LIGHT.rush)), rest = Math.max(0, age - 0.1) / fade;
      s.setPosition(a.x + dx * run, a.y - 14 + dy * run); s.scaleX *= run; s.scaleY *= (1 - rest) ** 1.6 + 0.05; s.setAlpha(1 - rest ** 3);
    } });
    v.add('brillo', (a.x + b.x) / 2, (a.y + b.y) / 2 - 14, { size: 190, w: len * 1.25, life: 0.3, delay: delay + 0.03, angle, add: true, tint: 0xffc84a, alpha: 0.6, fade: [0.1, 0.8] });
    // Va tan deprisa que se ven a la vez varias carreras: hilos finos que cruzan por otros sitios.
    if (fast) for (let q = 0; q < 2; q++) {
      const p = anywhere(w), turn = angle + rnd(-0.35, 0.35);
      v.add('estela_luz', p.x + Math.cos(turn) * W, p.y + Math.sin(turn) * W, { size: rnd(26, 54), w: W * 2, life: 0.17, delay: q * 0.02, angle: turn, origin: [0.985, 0.5], tint: q ? 0xfff6d8 : undefined, alpha: 0.85, step: (s, k) => { s.scaleX *= Math.min(1, k * 3); s.scaleY *= 1 - k; } });
    }
    if (!last && (!fast || i % 3 === 0)) {
      v.add('golpe_luz', b.x, b.y, { size: 330, w: 210, life: 0.4, delay: hit, origin: [0.5, 0.86], angle: angle - Math.PI / 2 });
      v.add('impacto_luz', b.x, b.y - 14, { size: 230, life: 0.34, delay: hit, angle: rnd(0, 6) });
      sparks(v, b.x, b.y - 14, 5, 0xffe28a, 420, 24, hit);
    }
    // 3. Plumas que se desprenden, planean y se posan. Al acabar se vuelven polvo.
    if (i % (fast ? 6 : 2) === 0) {
      const u = rnd(0.12, 0.9), px = a.x + dx * u, floor = Math.max(y - H * 0.86, Math.min(y + H * 0.9, a.y + dy * u + rnd(10, 60)));
      feather(v, px, a.y + dy * u - 20, floor, delay + u * time * LIGHT.rush, end - legAt(i) + rnd(0.35, 0.95));
    }
  });

  // Al acelerar estalla la luz y se rompe la barrera: anillos que salen del centro.
  const swift = legAt(LIGHT.calm);
  v.add('brillo', x, y, { size: Math.hypot(W, H) * 2.2, life: 0.3, delay: swift, add: true, tint: 0xfff2c0, alpha: 0.75, fade: [0, 0.95] });
  for (let i = 0; i < 4; i++) v.add('nova_luz', x, y + 14, { size: H * (2.6 - i * 0.5) * TILT, w: H * (2.6 - i * 0.5) * 1.35, life: 0.5, delay: swift + i * 0.07, layer: 'suelo' });

  // 4. Vuelve al centro y despliega las alas por última vez: se deshacen en plumas y luz.
  wings(end - 0.16, 0.9, 380, true);
  v.add('brillo', x, y, { size: Math.hypot(W, H) * 2.6, life: 0.45, delay: end, add: true, tint: 0xffe9a0, alpha: 0.9, fade: [0, 0.95] });
  for (let i = 0; i < 3; i++) v.add('nova_luz', x, y + 14, { size: H * (2.5 - i * 0.6) * TILT, w: H * (2.5 - i * 0.6) * 1.35, life: 0.6, delay: end + i * 0.08, layer: 'suelo' });
  v.add('golpe_luz', x, y + 30, { size: H * 1.5, w: H * 0.75, life: 0.32, delay: end, origin: [0.5, 0.86] });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.1; v.add('estela_luz', x + Math.cos(a) * 40, y + Math.sin(a) * 28, { size: 70, w: W * 0.95, life: 0.4, delay: end + 0.02, angle: a + Math.PI, origin: [1, 0.5], alpha: 0.85, fade: [0, 0.8] }); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + rnd(-0.2, 0.2), r = rnd(120, 300), px = x + Math.cos(a) * r; feather(v, px, y - rnd(70, 150), y + 20 + Math.sin(a) * r * 0.6, end + rnd(0.02, 0.14), end + rnd(0.75, 1.3)); }
}
/** Cuánto se eleva Luz al desplegar las alas. */
export const RISE = 16;

/** Una pluma planea hasta el suelo, se queda ahí y a los `dust` segundos se deshace en polvo amarillo. */
function feather(v: Vfx, x: number, top: number, floor: number, delay: number, dust: number): void {
  const life = dust - delay, fall = Math.min(rnd(0.55, 0.9), life * 0.7), phase = rnd(0, TAU), swing = rnd(16, 34), lie = rnd(-1.2, 1.2) + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2), size = rnd(44, 60);
  const slide = (t: number) => Math.sin(phase + t * 6) * swing * Math.min(1, t * 3);
  v.add('brillo', x + slide(fall), floor + 3, { size: 14, w: 44, life: life - fall * 0.5, delay: delay + fall * 0.5, layer: 'suelo', tint: 0x201408, alpha: 0.5, fade: [0.2, 0.1] });
  v.add('pluma3d_luz', x, top, { size, life, delay, fade: [0.04, 0.12], step: (s, _k, age) => {
    const t = Math.min(age, fall), k = t / fall, down = age >= fall;
    s.setPosition(x + slide(t), top + (floor - top) * k ** 1.3).setDepth(down ? UNDER + 1 : OVER - 1);
    s.setFrame(down ? 0 : Math.floor(phase * 2 + t * 13) % 8).setRotation(down ? lie : lie + Math.sin(phase + t * 6) * 0.7 * (1 - k * k) );
    // Tumbada se ve aplastada por la perspectiva.
    if (down) s.scaleY *= 0.8;
  } });
  const px = x + slide(fall);
  v.add('brillo', px, floor, { size: 44, w: 74, life: 0.5, delay: dust - 0.14, add: true, tint: 0xffc83a, alpha: 0.8, fade: [0.25, 0.6] });
  v.later(dust - 0.12, () => { for (let i = 0; i < 9; i++) v.add(i % 3 ? 'brillo' : 'chispa', px + rnd(-22, 22), floor + rnd(-10, 10), { size: i % 3 ? rnd(7, 14) : rnd(12, 22), life: rnd(0.6, 1.2), delay: rnd(0, 0.16), add: true, tint: i % 2 ? 0xffcc33 : 0xffe88a, vx: rnd(-34, 34), vy: rnd(-74, -14), gravity: 26, fade: [0.12, 0.6] }); });
}

/** Cero absoluto: el mundo se hiela, una estrella de tajos lo recorre, caen dos dagas y la pantalla se rompe. */
function absoluteZero(v: Vfx, w: World, life: number): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, end = ZERO.shatter;
  const ease = (k: number) => 1 - (1 - Math.min(1, k)) ** 3;
  // 1. La escarcha cierra los bordes y el aire queda inmóvil.
  v.add('marco_hielo', x, y, { size: H * 2.04, w: W * 2.04, life: end + 0.12, fade: [0, 0.06], step: (s, _k, age) => { const g = 1.7 - 0.7 * ease(age / 0.5); s.setScale(s.scaleX * g, s.scaleY * g); } });
  v.add('circulo_hielo', x, y + 14, { size: 460, life: end, layer: 'suelo', spin: 0.8, fade: [0.06, 0.1], step: (s, _k, age) => { const g = pop(age / 0.3); s.setScale(s.scaleX * g, s.scaleY * g * TILT); } });
  for (let i = 0; i < 46; i++) { const p = anywhere(w); v.add('copo_hielo', p.x, p.y, { size: rnd(12, 34), life: end - 0.1, delay: rnd(0, 0.2), frame: i, vy: rnd(3, 12), spin: rnd(-0.5, 0.5), alpha: 0.9, fade: [0.08, 0.06] }); }

  // 2. Cada tajo deja una línea de luz que sigue ahí hasta el final.
  const at = STAR.map((p) => ({ x: x + p.x * W, y: y + p.y * H }));
  for (let i = 0; i < ZERO.legs; i++) {
    const a = at[i], b = at[i + 1], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), angle = Math.atan2(dy, dx), delay = ZERO.from + i * ZERO.leg, stay = end - delay;
    v.add('corte_hielo', a.x - dx * 0.04, a.y - dy * 0.04, {
      size: 74, w: len * 1.08, life: stay + 0.22, delay, angle, origin: [0, 0.5],
      step: (s, _k, age) => {
        // Se traza al paso de la espadachina, late y se abre de golpe al romperse.
        s.scaleX *= Math.min(1, age / ZERO.leg);
        const burst = Math.max(0, age - stay) / 0.22;
        s.scaleY *= burst ? 1 + 3 * burst : 0.62 + 1.1 * Math.max(0, 1 - age / 0.3) + 0.08 * Math.sin(age * 22 + i);
        if (burst) s.setAlpha(1 - burst);
      },
    });
    v.add('impacto_hielo', b.x, b.y, { size: 210, life: 0.32, delay: delay + ZERO.leg });
    for (let q = 0; q < 7; q++) {
      const u = (q + rnd(0.1, 0.9)) / 7, side = q % 2 ? 1 : -1, push = rnd(60, 190);
      v.add('trozo_hielo', a.x + dx * u, a.y + dy * u, { size: rnd(13, 30), life: rnd(0.45, 0.8), delay: delay + u * ZERO.leg, frame: 'loop', angle: rnd(0, 6), vx: -Math.sin(angle) * side * push, vy: Math.cos(angle) * side * push - 40, gravity: 260, fade: [0, 0.4] });
    }
  }

  // 3. Dos dagas gigantes caen cruzadas detrás de ella y agrietan el aire.
  for (const side of [-1, 1]) {
    const lean = side * 0.56, tipX = x - side * 118, tipY = y + 62, delay = ZERO.daggers - 0.2, tall = Math.min(H * 1.35, W * 1.5);
    v.add('daga_gigante_hielo', tipX, tipY, {
      size: tall, w: tall / 3, flipX: side > 0, life: end - delay + 0.06, delay, angle: lean, origin: [0.5, 0.965], fade: [0.05, 0.08], layer: 'medio',
      step: (s, _k, age) => {
        const away = age < 0.2 ? H * 2.4 * (1 - (age / 0.2) ** 2) : 0, shake = age >= 0.2 ? Math.sin(age * 95) * 7 * Math.max(0, 1 - (age - 0.2) / 0.22) : 0;
        s.setPosition(tipX + Math.sin(lean) * away + shake, tipY - Math.cos(lean) * away).setDepth(OVER - 1);
        // El destello recorre la hoja al clavarse.
        s.setFrame(age < 0.2 ? 0 : Math.min(7, Math.floor((age - 0.2) * 22)));
      },
    });
    v.add('impacto_hielo', tipX, tipY, { size: 300, life: 0.34, delay: ZERO.daggers });
    v.add('brillo', tipX, tipY, { size: 130, w: 420, life: 0.45, delay: ZERO.daggers, add: true, tint: 0x8fe0ff, fade: [0, 0.9] });
  }
  debris(v, x, y + 60, 330, 18, ZERO.daggers);
  v.add('grietas_hielo', x, y, { size: H * 2, w: W * 2, life: end - ZERO.daggers - 0.04, delay: ZERO.daggers + 0.04, step: (s, _k, age) => {
    // Las grietas se abren desde el centro.
    const { width: fw, height: fh } = s.frame, q = ease(age / 0.24);
    s.setCrop((fw * (1 - q)) / 2, (fh * (1 - q)) / 2, fw * q, fh * q);
  } });

  // 4. La pantalla entera estalla en trozos de cristal que giran y caen hacia quien mira.
  v.add('brillo', x, y, { size: H * 5, w: W * 5, life: 0.4, delay: end - 0.03, add: true, tint: 0xe6f8ff, fade: [0.05, 0.9] });
  PIECES.forEach(([cx, cy], i) => {
    const wait = end - ZERO.daggers - 0.12, far = Math.hypot(cx, cy), hold = wait + far * 0.09, out = rnd(0.25, 0.6), turn = rnd(-2.6, 2.6), flip = rnd(4, 9), lift = rnd(60, 260), lag = life - end + 0.25;
    v.add('vidrio_hielo', x + cx * W, y + cy * H, {
      size: H * 2 * PIECE.h, w: W * 2 * PIECE.w, life: hold + lag, delay: end - wait, frame: i,
      step: (s, _k, age) => {
        const q = Math.max(0, age - hold), g = 1 + q * 1.1;
        s.setPosition(x + cx * W * (1 + q * out * 2) , y + cy * H * (1 + q * out) - lift * q + 1150 * q * q).setRotation(turn * q);
        s.setScale(s.scaleX * g * Math.cos(flip * q), s.scaleY * g);
        s.setAlpha(q ? Math.min(1, (lag - q) / 0.25) : 0.55 * Math.min(1, age / 0.12));
      },
    });
  });
  for (let i = 0; i < 60; i++) {
    const p = anywhere(w), a = Math.atan2(p.y - y, p.x - x), q = rnd(120, 420);
    v.add('trozo_hielo', p.x, p.y, { size: rnd(14, 44), life: rnd(0.5, 0.95), delay: end + rnd(0, 0.08), frame: 'loop', angle: a, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 220, gravity: 1000, fade: [0, 0.3] });
  }
}

/** Ataques especiales: cada uno se compone aquí de una vez, con sus tiempos. `life` es lo que dura. */
export function special(v: Vfx, w: World, life: number): void {
  const { x, y } = w, W = w.view.w, H = w.view.h, el = w.element;
  const full = Math.hypot(W, H) * 2;
  v.add('brillo', x, y, { size: full * 1.3, life: 0.35, add: true, alpha: 0.9, fade: [0, 1], tint: { fuego: 0xffb060, hielo: 0xbfeaff, luz: 0xfff0b0, oscuridad: 0xd01f50, rayo: 0x9cc4ff, agua: 0x8cd0ff, viento: 0xb0ffd0, tierra: 0xffc070, tiempo: 0xe0c8ff, metal: 0xc8d4ff, flora: 0xd8ffa0, astral: 0xc8b8ff }[el] });
  const seal = (size: number, spin: number, alpha = 1) => v.add(`circulo_${el}`, x, y + 14, { size, life, layer: 'suelo', spin, alpha, fade: [0.06, 0.25], step: (s, _k, age) => { const g = pop(age / 0.3); s.setScale(s.scaleX * g, s.scaleY * g); } });

  if (isLate(el)) lateSpecial(v, w, life);
  else if (isTrio(el)) trioSpecial(v, w, life);
  else if (el === 'fuego') {
    const end = CHARACTERS.fuego.special.finale!.at;
    seal(560, 1.4);
    // El dragón vuelve al centro y se convierte en fuego.
    v.add('brillo', x, y, { size: full * 1.4, life: 0.45, delay: end, add: true, tint: 0xff9a40, alpha: 0.9, fade: [0, 0.95] });
    v.add('golpe_fuego', x, y + 40, { size: H * 1.5, life: 0.8, delay: end, origin: [0.5, 0.85] });
    for (const p of rings(w, [150, 330, 530, 760], 7, 3)) { const h = rnd(230, 320); v.add('pilar_fuego', p.x, p.y, { size: h, w: h * 0.62, life: rnd(0.6, 0.8), delay: end + 0.04 + p.ring * 0.07, layer: 'medio', origin: [0.5, 0.94], flipX: Math.random() < 0.5 }); }
    [0, 0.4, end].forEach((delay) => v.add('nova_fuego', x, y, { size: full * 1.1, w: full * 1.2, life: 0.8, delay, layer: 'suelo', alpha: 0.42 }));
    for (const p of rings(w, [130, 260, 400, 550, 710, 860], 6, 3)) {
      const h = rnd(230, 330), delay = 0.1 + p.ring * 0.13 + rnd(0, 0.06);
      v.add('pilar_fuego', p.x, p.y, { size: h, w: h * 0.62, life: rnd(0.65, 0.85), delay, layer: 'medio', origin: [0.5, 0.94], flipX: Math.random() < 0.5 });
      v.add('brillo', p.x, p.y, { size: 90, w: 210, life: 0.8, delay, layer: 'suelo', add: true, tint: 0xff5a10, alpha: 0.8, fade: [0.1, 0.6] });
    }
    for (let i = 0; i < 9; i++) {
      const p = anywhere(w, 0.92);
      v.add('golpe_fuego', p.x, p.y, { size: rnd(330, 460), life: 0.75, delay: rnd(0.15, 0.8), origin: [0.5, 0.85], flipX: Math.random() < 0.5 });
    }
    for (let i = 0; i < 60; i++) {
      const p = anywhere(w);
      v.add('chispa', p.x, p.y, { size: rnd(8, 24), life: rnd(0.6, 1.2), delay: rnd(0.1, life - 0.4), add: true, tint: i % 3 ? ORANGE : 0xffe08a, vx: rnd(-40, 40), vy: rnd(-260, -110), fade: [0.1, 0.5] });
    }
  } else if (el === 'hielo') {
    absoluteZero(v, w, life);
  } else if (el === 'luz') {
    lightRush(v, w);
  } else if (el === 'oscuridad') {
    // La luna roja se alza detrás de ella, el suelo se abre y la sombra la envuelve; al romperse sale el demonio.
    v.add('eclipse_oscuridad', x, y - 46, { size: H * 1.15, life: life + 0.35, layer: 'suelo', spin: 0.3, fade: [0.12, 0.2], step: (s, _k, age) => { const g = 0.15 + 0.85 * pop(age / 0.5) + 0.02 * Math.sin(age * 26); s.setScale(s.scaleX * g, s.scaleY * g); } });
    seal(H * 1.3, -1.4, 0.8);
    // Luz a su espalda, para que se la vea transformarse delante de la luna negra.
    v.add('brillo', x, y - 14, { size: 300, life, add: true, tint: 0xff4f9a, alpha: 0.95, layer: 'medio', fade: [0.15, 0.1], step: (s, _k, age) => { const g = 1 + 0.08 * Math.sin(age * 22); s.setScale(s.scaleX * g, s.scaleY * g); } });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + rnd(-0.15, 0.15), d = rnd(130, 210) + (i % 3) * 90, size = rnd(110, 190);
      v.add('grieta_oscuridad', x + Math.cos(a) * d, y + Math.sin(a) * d * TILT, { size: size * 0.7, w: size * 1.6, life: rnd(0.6, 0.9), delay: 0.25 + (i % 3) * 0.16, angle: a, flipX: i % 2 > 0, layer: 'suelo' });
      v.add('llama_oscuridad', x + Math.cos(a) * d * 0.8, y + Math.sin(a) * d * 0.8 * TILT + 16, { size: rnd(90, 160), life: rnd(0.7, 1), delay: 0.15 + (i % 4) * 0.12, frame: 'loop', layer: 'medio', origin: [0.5, 0.93], fade: [0.2, 0.4] });
    }
    // Las motas suben y vuelven hacia ella, cada vez más deprisa.
    for (let i = 0; i < 60; i++) {
      const a = rnd(0, TAU), far = rnd(180, 520), span = rnd(0.45, 0.8);
      v.add(i % 4 ? 'chispa' : 'niebla', x, y, { size: i % 4 ? rnd(12, 26) : rnd(50, 90), life: span, delay: rnd(0, 1.36 - span), frame: i % 4 ? undefined : i, add: i % 4 > 0, tint: i % 4 ? (i % 2 ? 0xff2f66 : 0xb060ff) : 0x240a34, fade: [0.25, 0.1], step: (s, k) => { const d = far * (1 - k * k), b = a + k * 1.9; s.setPosition(x + Math.cos(b) * d, y - 14 + Math.sin(b) * d * 0.72); } });
    }
    const out = CHARACTERS.oscuridad.special.time;
    v.add('nova_oscuridad', x, y, { size: full * TILT, w: full * 1.1, life: 0.75, delay: out - 0.04, layer: 'suelo' });
    v.add('brillo', x, y, { size: full, life: 0.4, delay: out - 0.03, add: true, tint: 0xe0205a, alpha: 0.8, fade: [0, 1] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd(-0.2, 0.2), d = rnd(150, 420); rip(v, x + Math.cos(a) * d, y + Math.sin(a) * d * TILT, a, { size: rnd(190, 280), life: 0.5, delay: out + d / 2600 }); }
  } else {
    seal(420, 2.4);
    finalStorm(v, w, life);
  }
}

/** Aura permanente alrededor del personaje: las llamas de escarcha de Ventisca, que suben por su cuerpo, o las Llamas negras. */
export class Aura {
  private base: Sprite; private inner: Sprite; private floor?: Sprite; private bits: Sprite[] = [];
  private age = 0; private beat = 0; private size = 0;
  private ice: boolean;
  constructor(private v: Vfx, el: World['element']) {
    const ice = this.ice = el === 'hielo';
    this.base = v.own(ice ? 'aura_hielo_a' : 'vortice_oscuridad', 'suelo');
    this.inner = v.own(ice ? 'aura_hielo_b' : 'vortice_oscuridad', 'suelo');
    if (ice) this.floor = v.own('escarcha_hielo', 'suelo');
    for (let i = 0; i < (ice ? 26 : 20); i++) this.bits.push(ice ? v.own(i % 5 ? 'copo_hielo' : 'chispa') : v.own('llama_oscuridad'));
    if (ice) for (const s of this.bits.filter((_, i) => i % 5 === 0)) s.setBlendMode(Phaser.BlendModes.ADD).setTint(0xbfeaff);
  }

  pulse(x: number, y: number, r: number): void {
    this.beat = 1;
    if (!this.ice) {
      this.v.add('nova_oscuridad', x, y, { size: r * 2.3, life: 0.5, layer: 'suelo', alpha: 0.5 });
      for (let i = 0; i < 4; i++) { const a = rnd(0, TAU); this.v.add('chispa', x + Math.cos(a) * r, y + Math.sin(a) * r, { size: 18, life: 0.7, add: true, tint: i % 2 ? 0xff3f7a : 0xb060ff, vy: -110, vx: -Math.cos(a) * 60, fade: [0.1, 0.6] }); }
      return;
    }
    // Una ola de escarcha recorre el suelo, y del aro se desprenden bruma y polvo de cristal.
    this.v.add('onda_hielo', x, y, { size: r * 2.2 * TILT, w: r * 2.2, life: 0.55, layer: 'suelo', alpha: 0.45 });
    if (this.v.count > 700) return;
    for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), d = rnd(0.3, 0.9) * r; this.v.add('niebla', x + Math.cos(a) * d, y + Math.sin(a) * d * TILT, { size: r * 0.8, w: r * 1.2, life: 1, frame: Math.floor(rnd(0, 3)), layer: 'suelo', tint: 0xdaf4ff, alpha: 0.3, vx: -Math.sin(a) * 60, vy: Math.cos(a) * 40, fade: [0.3, 0.6] }); }
    for (let i = 0; i < 5; i++) { const a = rnd(0, TAU); this.v.add(i % 2 ? 'chispa' : 'trozo_hielo', x + Math.cos(a) * r, y + Math.sin(a) * r * TILT - 10, { size: i % 2 ? rnd(12, 20) : rnd(9, 15), life: rnd(0.6, 0.95), frame: i % 2 ? undefined : 'loop', add: i % 2 > 0, tint: i % 2 ? 0xa8e4ff : undefined, vx: -Math.sin(a) * 70, vy: rnd(-90, -40), gravity: 70, fade: [0.1, 0.6] }); }
  }

  /** Se puede quitar en plena partida. */
  hide(): void { this.size = 0; this.show(false); }
  private show(on: boolean): void { if (this.base.visible !== on) for (const s of [this.base, this.inner, this.floor, ...this.bits]) s?.setVisible(on); }

  update(x: number, y: number, r: number, dt: number): void {
    this.age += dt;
    this.show(true);
    this.beat = Math.max(0, this.beat - dt * 3);
    // Crece poco a poco al conseguirla o mejorarla.
    this.size += (r - this.size) * Math.min(1, dt * 5);
    const t = this.age, R = this.size;
    if (this.ice) { this.frost(x, y, R, t); return; }
    const d = R * 2.28 * (1 + 0.05 * this.beat);
    this.base.setPosition(x, y).setDisplaySize(d, d).setAlpha(0.85 + 0.15 * this.beat).setFrame(Math.floor(t * 20) % 12);
    this.inner.setPosition(x, y).setDisplaySize(d * 0.62, d * 0.62).setAlpha(0.6).setFrame(Math.floor(t * 28 + 5) % 12);
    this.bits.forEach((s, i) => {
      const a = t * 0.9 + (i / this.bits.length) * TAU, lick = 1 + 0.22 * Math.sin(t * 7 + i * 1.9) + 0.35 * this.beat, size = Math.min(118, 40 + R * 0.38) * lick;
      s.setFrame(Math.floor(t * 15 + i * 5) % 12).setOrigin(0.5, 0.93).setPosition(x + Math.cos(a) * R * 0.93, y + Math.sin(a) * R * 0.93 + 10);
      s.setDisplaySize(size, size).setFlipX(i % 2 > 0).setDepth(s.y);
    });
  }

  /** Dos capas: una detrás del cuerpo y otra delante. Los copos suben girando con ella y al fondo se ven menores. */
  private frost(x: number, y: number, R: number, t: number): void {
    const wide = R * 2.2 * (1 + 0.03 * this.beat), tall = 96 + R * 0.95, frame = Math.floor(t * 15) % 16, floor = y + 30;
    this.floor!.setPosition(x, floor - 4).setDisplaySize(R * 2.1, R * 2.1 * TILT).setAlpha(0.32 + 0.18 * this.beat);
    this.base.setOrigin(0.5, 0.945).setPosition(x, floor).setDisplaySize(wide, tall).setFrame(frame).setAlpha(0.9).setDepth(y - 1);
    this.inner.setOrigin(0.5, 0.945).setPosition(x, floor).setDisplaySize(wide, tall).setFrame(frame).setAlpha(0.78 + 0.2 * this.beat).setDepth(y + 20);
    this.bits.forEach((s, i) => {
      const seed = (i * 0.618) % 1, k = (t * (0.4 + 0.25 * seed) + seed * 7) % 1, a = i * 2.4 + k * 5, near = Math.sin(a), wideAt = R * (0.98 - 0.42 * k);
      const size = (i % 5 ? 11 + 9 * seed : 22) * (0.82 + 0.25 * near);
      if (s.texture.frameTotal > 3) s.setFrame(i % (s.texture.frameTotal - 1));
      s.setPosition(x + Math.cos(a) * wideAt, floor + near * wideAt * 0.3 - k * tall * 0.95).setRotation(t * (seed - 0.5) * 5 + i).setDisplaySize(size, size).setDepth(y + (near > 0 ? 21 : -2)).setAlpha(Math.min(1, k * 6, (1 - k) * 4));
    });
  }
}

export const hue = (h: number) => Phaser.Display.Color.HSVToRGB(((h % 1) + 1) % 1, 0.75, 1).color as number;

/** Halo arcoíris mientras el especial está listo: destellos que giran y otros que quedan atrás. */
export class Rainbow {
  private orbit: Sprite[] = []; private halos: Sprite[]; private age = 0; private debt = 0; private on = 0;
  constructor(private v: Vfx) {
    this.halos = [0, 1, 2].map(() => v.own('brillo', 'suelo').setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
    for (let i = 0; i < 20; i++) this.orbit.push(v.own(i % 2 ? 'chispa' : 'brillo').setBlendMode(Phaser.BlendModes.ADD).setVisible(false));
  }

  update(x: number, y: number, ready: boolean, moving: boolean, dt: number): void {
    if (ready && !this.on) {
      for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; this.v.add('chispa', x, y - 14, { size: 26, life: 0.6, add: true, tint: hue(i / 26), vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, grow: 0.3, fade: [0, 0.5] }); }
    }
    this.on = ready ? Math.min(1, this.on + dt * 4 + 0.001) : 0;
    this.halos.forEach((h) => h.setVisible(ready));
    this.orbit.forEach((s) => s.setVisible(ready));
    if (!ready) return;
    this.age += dt;
    const t = this.age, k = this.on;
    // Rojo, verde y azul giran por separado y se mezclan en el suelo.
    this.halos.forEach((h, i) => { const a = t * 2 + (i / 3) * TAU; h.setPosition(x + Math.cos(a) * 30 * k, y + 8 + Math.sin(a) * 17 * k).setDisplaySize(140 * k, 100 * k).setTint(hue(i / 3 + t * 0.12)).setAlpha(0.7); });
    this.orbit.forEach((s, i) => {
      const n = this.orbit.length, a = t * 3.2 + (i / n) * TAU, tilt = i % 2 ? 0.5 : -0.5;
      const px = Math.cos(a) * 50 * k, pz = Math.sin(a);
      s.setPosition(x + px, y - 14 + pz * 15 + px * tilt).setTint(hue(i / n + t * 0.25)).setAlpha(0.95);
      const size = (i % 2 ? 32 : 25) * (0.8 + 0.3 * pz);
      s.setDisplaySize(size, size).setDepth(y + (pz > 0 ? 1 : -1));
    });
    // Unas pocas quedan flotando por donde pasa.
    for (this.debt += dt * (moving ? 26 : 13); this.debt >= 1; this.debt--) {
      this.v.add(Math.random() < 0.5 ? 'chispa' : 'brillo', x + rnd(-24, 24), y + rnd(-44, 26), { size: rnd(13, 27), life: rnd(0.5, 1), add: true, tint: hue(t * 0.5 + Math.random() * 0.4), vx: rnd(-14, 14), vy: rnd(-46, -12), grow: 0.3, fade: [0.1, 0.5] });
    }
  }
}

/** Polvo del color del rango alrededor de quien lleva un conjunto legendario, único o divino. */
export class Dust {
  private debt = 0;
  constructor(private v: Vfx) {}

  update(w: World, rarity: number, dt: number): void {
    if (!rarity) { this.debt = 0; return; }
    const tint = rarity === XG ? undefined : RARITIES[rarity].color;
    for (this.debt += dt * (64 + 18 * Math.min(2, rarity - 3)); this.debt >= 1; this.debt--) {
      const from = rnd(0, TAU), wide = rnd(24, 42), low = rnd(14, 36), climb = rnd(40, 84), turn = rnd(1.4, 2.6), star = Math.random() < 0.35;
      this.v.add(star ? 'chispa' : 'brillo', w.x, w.y, {
        size: star ? rnd(8, 11) : rnd(7, 11), life: rnd(0.9, 1.6), tint: tint ?? hue(Math.random()), add: !star || rarity > 4, fade: [0.2, 0.4],
        // Sube girando y acompaña al personaje.
        step: (s, _k, age) => {
          const a = from + age * turn;
          s.setPosition(w.x + Math.cos(a) * wide, w.y + low + Math.sin(a) * wide * 0.35 - age * climb).setDepth(w.y + Math.sin(a));
        },
      });
    }
  }
}

/** Onda que recorre el suelo; cada elemento tiene la suya. */
export function groundWave(v: Vfx, el: string, x: number, y: number, r: number, life: number, delay = 0, alpha = 0.85): void {
  const flat = el !== 'luz' && el !== 'oscuridad';
  v.add(flat ? `onda_${el}` : `nova_${el}`, x, y, { size: r * 2.3 * (flat ? 1 : TILT), w: r * 2.3, life, delay, alpha, origin: flat ? [0.5, 0.56] : [0.5, 0.5], layer: 'suelo' });
}

/** La bomba estalla donde cae: anillos de estallidos se abren hasta cubrir la pantalla. */
export function bombBlast(v: Vfx, w: World, x: number, y: number, color: number): void {
  const el = w.element, key = `bombazo_${el}`, reach = Math.hypot(w.view.w, w.view.h);
  v.add('brillo', x, y, { size: reach * 2.4, life: 0.32, add: true, tint: color, alpha: 0.9, fade: [0, 1] });
  groundWave(v, el, x, y, reach, 0.75, 0, 0.55);
  // Bajo los personajes, para no perder de vista a quien juega.
  v.add(key, x, y - 6, { size: 430, life: 0.85, layer: 'suelo', angle: rnd(-0.4, 0.4) });
  sparks(v, x, y, 26, color, 760, 30);
  groundWave(v, el, x, y, reach * 0.7, 0.7, 0.16, 0.4);
  if (el === 'fuego') scorch(v, x, y, reach * 0.6, 1.5);
  if (el === 'hielo') v.add('escarcha_hielo', x, y, { size: reach * 1.9 * TILT, w: reach * 1.9, life: 1.4, layer: 'suelo', alpha: 0.8, fade: [0.12, 0.5] });
  v.add(`circulo_${el}`, x, y + 10, { size: 520 * TILT, w: 520, life: 0.9, layer: 'suelo', alpha: 0.8, fade: [0.05, 0.6], grow: 1.5 });
  for (const p of rings(w, [170, 330, 510, 700, 900], 6, 3)) {
    const size = rnd(170, 240), delay = 0.1 + Math.hypot(p.x - x, p.y - y) / 1300;
    v.add(key, p.x, p.y, { size, life: rnd(0.6, 0.8), delay, layer: 'medio', angle: rnd(-0.5, 0.5), flipX: Math.random() < 0.5 });
    flourish(v, el, p.x, p.y, size * 0.42, delay + 0.05);
  }
}

/** Remate propio de cada elemento en el punto de un estallido. */
function flourish(v: Vfx, el: World['element'], x: number, y: number, r: number, delay: number): void {
  if (isLate(el)) lateFlourish(v, el, x, y, r, delay);
  else if (isTrio(el)) trioFlourish(v, el, x, y, r, delay);
  else if (el === 'fuego') { v.add('pilar_fuego', x, y + 8, { size: r * 2.6, w: r * 1.6, life: 0.55, delay, layer: 'medio', origin: [0.5, 0.94] }); rubble(v, x, y, r * 1.5, 3, delay); }
  else if (el === 'hielo') { spikes(v, x, y + 10, r * 1.9, rnd(0, TAU), delay, 0.8); debris(v, x, y, r * 1.5, 3, delay); }
  else if (el === 'luz') { v.add('golpe_luz', x, y, { size: r * 4, w: r * 2.6, life: 0.55, delay, origin: [0.5, 0.86] }); sparks(v, x, y, 3, 0xffe28a, 220, 20, delay); }
  else if (el === 'oscuridad') { v.add('llama_oscuridad', x, y + 6, { size: r * 2.3, life: 0.6, delay, frame: 'loop', layer: 'medio', origin: [0.5, 0.9], fade: [0.1, 0.4] }); v.add('vortice_oscuridad', x, y, { size: r * 2.4 * TILT, w: r * 2.4, life: 0.75, delay, frame: 'loop', layer: 'suelo', fade: [0.1, 0.5], grow: 0.4 }); sparks(v, x, y, 3, 0xff7ae0, 180, 18, delay); }
  else { v.add('golpe_rayo', x, y, { size: r * 2.6, life: 0.4, delay, origin: [0.5, 0.775] }); sparks(v, x, y, 3, 0x9cc8ff, 260, 20, delay); }
}

/** Alcanza a un enemigo. */
export function bombHit(v: Vfx, w: World, x: number, y: number, r: number): void {
  v.add(`bombazo_${w.element}`, x, y - r * 0.3, { size: (90 + r * 3.4) * 0.8, life: 0.55, angle: rnd(-0.5, 0.5) });
}

/** Lo que se aplasta un círculo pintado en el suelo. */
const FLAT = 0.5;

/** Escudo elemental: la misma cúpula dibujada detrás y delante, para que el personaje quede dentro. */
export class Ward {
  private back?: Sprite; private front?: Sprite; private age = 0; private size = 0; private jolt = 0;
  constructor(private v: Vfx, private el: string, private color: number) {}

  add(f: 'ward' | 'warded' | 'wardEnd', w: World, angle = 0): void {
    const { v, color } = this, x = w.x, y = w.y - 12;
    if (f === 'warded') {
      this.jolt = 1;
      const px = x + Math.cos(angle) * 58, py = y + Math.sin(angle) * 58;
      v.add(`impacto_${this.el}`, px, py, { size: 82, life: 0.3, angle });
      v.add('brillo', px, py, { size: 120, life: 0.25, add: true, tint: color, fade: [0, 1] });
      sparks(v, px, py, 6, color, 210, 18);
      return;
    }
    const open = f === 'ward';
    groundWave(v, this.el, x, w.y + 20, open ? 150 : 110, 0.5, 0, 0.8);
    v.add('brillo', x, y, { size: open ? 300 : 220, life: 0.4, add: true, tint: color, alpha: 0.8, fade: [0, 1] });
    // Al apagarse salta en pedazos de luz.
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, s = open ? -1 : 1; v.add('chispa', x + Math.cos(a) * (open ? 120 : 60), y + Math.sin(a) * (open ? 120 : 60), { size: rnd(16, 28), life: rnd(0.35, 0.6), add: true, tint: color, vx: Math.cos(a) * 170 * s, vy: Math.sin(a) * 170 * s, grow: 0.3, fade: [0.05, 0.5] }); }
  }

  update(w: World, dt: number): void {
    const on = w.wardTime > 0 && w.state !== 'dead';
    this.back?.setVisible(on); this.front?.setVisible(on);
    if (!on) { this.size = 0; return; }
    this.back ??= this.v.own(`escudo_${this.el}`); this.front ??= this.v.own(`escudo_${this.el}`);
    this.age += dt;
    this.jolt = Math.max(0, this.jolt - dt * 5);
    this.size += (1 - this.size) * Math.min(1, dt * 11);
    // En el último segundo parpadea para avisar.
    const last = w.wardTime < 1 ? 0.55 + 0.45 * Math.cos(w.wardTime * 26) : 1;
    const d = 158 * this.size * (1 + 0.02 * Math.sin(this.age * 4) + 0.08 * this.jolt), n = this.v.frames(`escudo_${this.el}`), at = Math.floor(this.age * 13) % n;
    this.back.setFrame(n - 1 - at).setFlipX(true).setPosition(w.x, w.y - 12).setDisplaySize(d, d).setAlpha(0.45 * last).setDepth(w.y - 0.5);
    this.front.setFrame(at).setPosition(w.x, w.y - 12).setDisplaySize(d, d).setAlpha((0.86 + 0.14 * this.jolt) * last).setDepth(w.y + 40);
  }
}

/** Tiempo lento: una esfera de reloj en el suelo cuya aguja da una vuelta en lo que dura, y polvo que flota casi quieto. */
export class Clock {
  private dial?: Sprite; private hands?: Phaser.GameObjects.Graphics; private size = 0; private debt = 0;
  constructor(private v: Vfx) {}

  add(start: boolean, w: World): void {
    const { v } = this, reach = Math.hypot(w.view.w, w.view.h);
    for (let i = 0; i < 3; i++) v.add('nova_luz', w.x, w.y + 16, { size: reach * 1.5, w: reach * 2.4, life: start ? 1.1 : 0.6, delay: i * 0.13, tint: i % 2 ? 0xffe39a : 0x6fdcff, alpha: 0.6, layer: 'suelo' });
    v.add('brillo', w.x, w.y, { size: reach * 1.6, life: 0.5, add: true, tint: start ? 0x4fb8ff : 0xffe39a, alpha: 0.7, fade: [0, 1] });
    sparks(v, w.x, w.y, 22, start ? 0x8fe4ff : 0xffe39a, start ? 420 : 620, 24);
  }

  update(w: World, dt: number): void {
    const left = w.stasis || w.slowTime, on = left > 0 && w.state !== 'dead';
    this.size += ((on ? 1 : 0) - this.size) * Math.min(1, dt * (on ? 7 : 12));
    const show = this.size > 0.02;
    this.dial?.setVisible(show); this.hands?.setVisible(show);
    if (!show) return;
    this.dial ??= this.v.own('reloj', 'suelo'); this.hands ??= this.v.graphics(UNDER + 0.5);
    const R = 235 * this.size, y = w.y + 18, k = 1 - left / (w.stasis ? STASIS.time : SLOW_SECONDS), g = this.hands.clear();
    this.dial.setPosition(w.x, y).setDisplaySize(R * 2, R * 2 * FLAT).setAlpha(0.9 * this.size);
    const at = (r: number, a: number) => new Phaser.Math.Vector2(w.x + Math.cos(a) * r * R, y + Math.sin(a) * r * R * FLAT);
    const top = -Math.PI / 2, now = top + k * TAU;
    // Lo ya transcurrido se va oscureciendo.
    const past = [new Phaser.Math.Vector2(w.x, y)]; for (let i = 0; i <= 40 * k + 1; i++) past.push(at(0.66, top + Math.min(k, i / 40) * TAU));
    g.fillStyle(0x061436, 0.45).fillPoints(past, true);
    const hand = (r: number, wide: number, a: number, c: number) => { const tip = at(r, a), l = at(wide, a - 1.57), q = at(wide, a + 1.57), tail = at(0.12, a + Math.PI); g.fillStyle(0x0a1430, 0.9).fillPoints([at(r + 0.03, a), at(wide * 1.7, a - 1.57), at(0.15, a + Math.PI), at(wide * 1.7, a + 1.57)], true).fillStyle(c, 1).fillPoints([tip, l, tail, q], true); };
    hand(0.42, 0.045, top - k * TAU * 0.5, 0x9fe8ff);
    hand(0.84, 0.032, now, 0xffe39a);
    const end = at(0.84, now);
    if (dt && on) this.v.add('brillo', end.x, end.y, { size: 34, life: 0.35, add: true, tint: 0xffe39a, layer: 'suelo', fade: [0, 1] });
    if (!on) return;
    for (this.debt += dt * 34; this.debt >= 1; this.debt--) {
      // Con el tiempo detenido, a él lo envuelve polvo de todos los colores.
      if (w.stasis && !w.blitzing) { const q = rnd(0, TAU); this.v.add('chispa', w.x + Math.cos(q) * rnd(16, 34), w.y + 14 + Math.sin(q) * 14, { size: rnd(11, 20), life: rnd(0.5, 0.9), add: true, tint: hue(w.time * 0.6 + q / TAU), vx: Math.cos(q + 1.6) * 34, vy: rnd(-95, -45), fade: [0.12, 0.5] }); }
      this.v.add(Math.random() < 0.4 ? 'chispa' : 'brillo', w.x + rnd(-1, 1) * w.view.w, w.y + rnd(-1, 1) * w.view.h, { size: rnd(10, 24), life: rnd(1.4, 2.4), add: true, tint: w.stasis ? hue(Math.random()) : Math.random() < 0.7 ? 0x8fdcff : 0xffe39a, alpha: 0.8, vy: rnd(-9, -3), fade: [0.25, 0.4] });
    }
  }
}
