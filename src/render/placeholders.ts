import type { Slot } from '../core/gear';
import type { Supply } from '../core/save';
import type { Element } from '../data/characters';

/** Figuras provisionales, dibujadas por código, para lo que aún no tiene sprite. */
type Ctx = CanvasRenderingContext2D;
type Draw = (c: Ctx) => void;

export function canvas(w: number, h: number, draw: Draw): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  return el;
}

function shape(c: Ctx, fill: string, points: number[], stroke = '#12101c'): void {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.strokeStyle = stroke;
  c.stroke();
}
function oval(c: Ctx, fill: string, x: number, y: number, rx: number, ry: number, outline = true): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (outline) { c.lineWidth = 3; c.strokeStyle = '#12101c'; c.stroke(); }
}
function line(c: Ctx, color: string, width: number, points: number[]): void {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = color;
  c.stroke();
}

const LOOK: Record<Element, { cloth: string; trim: string; hair: string; long: boolean }> = {
  fuego: { cloth: '#8e1f1f', trim: '#ff9a3d', hair: '#ff5a2b', long: true },
  hielo: { cloth: '#23608f', trim: '#c9f3ff', hair: '#bfeaff', long: true },
  luz: { cloth: '#f1e6c4', trim: '#e0a92e', hair: '#ffd65c', long: true },
  oscuridad: { cloth: '#2b1a45', trim: '#a35bff', hair: '#e9e2f5', long: true },
  rayo: { cloth: '#2c3a63', trim: '#ffd84a', hair: '#5b3a22', long: false },
  agua: { cloth: '#123a7a', trim: '#7fd0ff', hair: '#2f62c8', long: false },
  viento: { cloth: '#1f6a48', trim: '#f0d890', hair: '#e8f0c0', long: true },
  tierra: { cloth: '#6a4020', trim: '#ffb050', hair: '#3c2418', long: false },
  tiempo: { cloth: '#2a1c50', trim: '#d8b0ff', hair: '#f0f0ff', long: false },
  metal: { cloth: '#3a4060', trim: '#9db8ff', hair: '#f4f6ff', long: false },
  flora: { cloth: '#2c6a30', trim: '#c8f070', hair: '#58c04a', long: true },
  astral: { cloth: '#241a50', trim: '#ffd68a', hair: '#8a5cf0', long: false },
};

const WEAPON: Record<Element, Draw> = {
  fuego: (c) => { shape(c, '#ffb765', [92, 78, 118, 10, 124, 14, 102, 82]); line(c, '#ffd84a', 6, [86, 76, 108, 86]); },
  hielo: (c) => {
    shape(c, '#c9f3ff', [92, 74, 112, 50, 100, 80]);
    shape(c, '#c9f3ff', [36, 74, 16, 50, 28, 80]);
  },
  luz: (c) => {
    c.beginPath(); c.arc(82, 66, 32, -1.2, 1.2); c.lineWidth = 6; c.strokeStyle = '#e0a92e'; c.stroke();
    line(c, '#fff8df', 2, [94, 36, 94, 96]);
  },
  oscuridad: (c) => { line(c, '#5a3f7d', 5, [84, 112, 104, 18]); shape(c, '#c39bff', [104, 16, 66, 8, 40, 26, 70, 20, 102, 28]); },
  rayo: (c) => { for (const x of [92, 14]) shape(c, '#c7d2ea', [x, 70, x + 24, 70, x + 24, 78, x + 10, 78, x + 8, 88, x, 88]); },
  agua: (c) => { line(c, '#7fd0ff', 5, [96, 116, 104, 30]); for (const x of [92, 104, 116]) line(c, '#c8efff', 4, [x, 34, x + 1, 14]); },
  viento: (c) => { line(c, '#c89a4a', 5, [96, 116, 104, 34]); oval(c, '#7dffb0', 105, 24, 10, 12); },
  tierra: (c) => { for (const x of [96, 30]) oval(c, '#d98a3a', x, 84, 13, 12); },
  tiempo: (c) => { shape(c, '#e0b8ff', [92, 74, 112, 50, 100, 80]); shape(c, '#b8f0ff', [36, 74, 16, 50, 28, 80]); },
  metal: (c) => { shape(c, '#aab6d8', [84, 66, 122, 66, 122, 82, 84, 82]); oval(c, '#8fb0ff', 122, 74, 6, 11); },
  flora: (c) => { line(c, '#8a5c34', 5, [96, 116, 104, 34]); shape(c, '#b8f070', [104, 40, 92, 22, 106, 4, 116, 24]); },
  astral: (c) => { line(c, '#8a7ad8', 5, [96, 116, 104, 34]); oval(c, '#1a0e40', 105, 22, 12, 12); oval(c, '#ffd68a', 105, 22, 4, 4); },
};

export const drawCharacter = (el: Element): Draw => (c) => {
  const k = LOOK[el];
  oval(c, 'rgba(0,0,0,.35)', 64, 119, 28, 7, false);
  if (k.long) shape(c, k.hair, [42, 30, 34, 82, 48, 76, 64, 84, 80, 76, 94, 82, 86, 30]);
  shape(c, '#1c1928', [50, 96, 48, 118, 60, 118, 63, 98, 66, 118, 78, 118, 78, 96]);
  shape(c, k.cloth, [48, 58, 38, 100, 64, 108, 90, 100, 80, 58]);
  line(c, k.trim, 5, [46, 84, 82, 84]);
  line(c, k.trim, 4, [64, 60, 64, 82]);
  oval(c, '#f4cfae', 64, 40, 19, 20);
  shape(c, k.hair, [44, 42, 42, 24, 54, 13, 74, 13, 86, 24, 84, 42, 76, 30, 66, 34, 56, 29]);
  oval(c, el === 'oscuridad' ? '#e0263c' : '#1c1928', 57, 43, 3, 4, false);
  oval(c, el === 'oscuridad' ? '#e0263c' : '#1c1928', 72, 43, 3, 4, false);
  WEAPON[el](c);
};

const eyes = (c: Ctx, x: number, y: number, gap: number, color = '#ffe27a', r = 6) => {
  oval(c, color, x - gap, y, r, r, false);
  oval(c, color, x + gap, y, r, r, false);
};

const blob = (color: string, light: string): Draw => (c) => {
  shape(c, color, [14, 104, 18, 70, 38, 42, 64, 34, 90, 42, 110, 70, 114, 104, 90, 114, 38, 114]);
  oval(c, light, 46, 60, 11, 8, false);
  eyes(c, 64, 80, 16, '#12101c', 7);
};
const golem = (body: string, eye: string): Draw => (c) => {
  shape(c, body, [8, 54, 32, 44, 34, 96, 12, 102]);
  shape(c, body, [120, 54, 96, 44, 94, 96, 116, 102]);
  shape(c, body, [30, 44, 46, 20, 82, 20, 98, 44, 92, 98, 86, 118, 70, 118, 64, 102, 58, 118, 42, 118, 36, 98]);
  line(c, eye, 3, [50, 66, 60, 78, 56, 92]);
  eyes(c, 64, 42, 12, eye, 5);
};

export const MONSTERS: Record<string, Draw> = {
  'monstruos/limo': blob('#4c9a5b', '#a8e3a4'),
  'monstruos/murcielago': (c) => {
    shape(c, '#5a3d78', [64, 54, 40, 30, 4, 38, 18, 58, 16, 80, 38, 70, 64, 88, 90, 70, 112, 80, 110, 58, 124, 38, 88, 30]);
    oval(c, '#7a57a0', 64, 62, 20, 22);
    eyes(c, 64, 58, 8, '#ff5470', 4);
  },
  'monstruos/esqueleto': (c) => {
    line(c, '#d8d2c0', 8, [64, 66, 64, 94, 48, 118]);
    line(c, '#d8d2c0', 8, [64, 94, 80, 118]);
    line(c, '#d8d2c0', 7, [36, 88, 46, 70, 82, 70, 94, 88]);
    line(c, '#d8d2c0', 5, [50, 82, 78, 82]);
    oval(c, '#efe9d8', 64, 40, 25, 24);
    eyes(c, 64, 42, 10, '#12101c', 7);
  },
  'monstruos/lobo': (c) => {
    shape(c, '#46506b', [6, 52, 24, 58, 78, 52, 88, 30, 98, 42, 120, 56, 118, 68, 98, 74, 90, 86, 92, 114, 80, 114, 74, 90, 40, 90, 34, 114, 22, 114, 22, 80]);
    oval(c, '#ff5470', 99, 55, 4, 4, false);
  },
  'monstruos/golem': golem('#7d7468', '#ff9a3d'),
  'jefes/rey_limo': (c) => { blob('#2f7f8c', '#a5edf0')(c); shape(c, '#ffd84a', [36, 42, 32, 10, 50, 24, 64, 4, 78, 24, 96, 10, 92, 42]); },
  'jefes/caballero_maldito': (c) => {
    shape(c, '#3a4258', [30, 56, 40, 110, 88, 110, 98, 56]);
    oval(c, '#525d7a', 28, 60, 15, 14);
    oval(c, '#525d7a', 100, 60, 15, 14);
    shape(c, '#525d7a', [42, 52, 40, 20, 64, 4, 88, 20, 86, 52]);
    line(c, '#7dff9b', 6, [50, 34, 78, 34]);
    shape(c, '#aab4cc', [106, 114, 110, 12, 120, 12, 118, 114]);
  },
  'jefes/coloso': golem('#584a63', '#d77bff'),
};

const glow = (color: string): Draw => (c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, '#fff'); g.addColorStop(0.35, color); g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
};

export const SMALL: Record<string, Draw> = {
  'objetos/exp': (c) => { shape(c, '#58e0b0', [32, 6, 52, 32, 32, 58, 12, 32]); shape(c, '#c5ffe9', [32, 14, 40, 30, 32, 34, 24, 30], '#c5ffe9'); },
  'objetos/moneda': (c) => { oval(c, '#ffc93d', 32, 32, 22, 24); oval(c, '#ffe89a', 32, 32, 12, 14, false); },
  'efectos/proyectil_fuego': glow('#ff6a2b'),
  'efectos/proyectil_hielo': (c) => shape(c, '#c9f3ff', [4, 32, 40, 22, 62, 32, 40, 42], '#4fb4e6'),
  'efectos/proyectil_luz': (c) => {
    line(c, '#ffe27a', 7, [4, 32, 46, 32]);
    line(c, '#fffbe8', 3, [4, 32, 46, 32]);
    shape(c, '#fffbe8', [42, 20, 62, 32, 42, 44], '#ffe27a');
  },
  'efectos/proyectil_oscuridad': glow('#a35bff'),
  'efectos/proyectil_rayo': (c) => { line(c, '#4d8dff', 14, [12, 32, 50, 32]); line(c, '#fff', 6, [14, 32, 52, 32]); },
  'efectos/proyectil_enemigo': glow('#ff3b6b'),
  'efectos/guadana': (c) => { shape(c, '#c39bff', [6, 40, 14, 14, 40, 4, 60, 14, 38, 18, 24, 32]); line(c, '#5a3f7d', 5, [12, 40, 48, 60]); },
};

export const drawGround: Draw = (c) => {
  c.fillStyle = '#1d2233';
  c.fillRect(0, 0, 512, 512);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 70; i++) {
    const x = 20 + rnd() * 472, y = 20 + rnd() * 472, s = 6 + rnd() * 15;
    c.fillStyle = rnd() < 0.5 ? '#222840' : '#191d2c';
    c.beginPath();
    c.ellipse(x, y, s * 1.5, s, rnd() * 3, 0, 7);
    c.fill();
  }
  c.strokeStyle = '#2f3a52';
  c.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = 20 + rnd() * 472, y = 20 + rnd() * 472;
    c.beginPath();
    c.moveTo(x - 5, y - 8); c.lineTo(x, y); c.lineTo(x + 1, y - 11); c.moveTo(x, y); c.lineTo(x + 7, y - 7);
    c.stroke();
  }
};

// --- Equipo y consumibles -----------------------------------------------------

const GEAR: Record<Exclude<Slot, 'arma'>, (c: Ctx, color: string) => void> = {
  cabeza: (c, k) => { shape(c, k, [28, 100, 24, 56, 40, 28, 64, 18, 88, 28, 104, 56, 100, 100, 80, 104, 80, 68, 48, 68, 48, 104]); },
  torso: (c, k) => { shape(c, k, [18, 34, 44, 20, 64, 34, 84, 20, 110, 34, 104, 62, 94, 60, 92, 108, 36, 108, 34, 60, 24, 62]); line(c, '#12101c', 3, [64, 36, 64, 106]); },
  brazos: (c, k) => { shape(c, k, [38, 18, 90, 18, 84, 70, 98, 62, 104, 74, 84, 110, 44, 110, 40, 70]); line(c, '#12101c', 3, [42, 70, 84, 70]); },
  piernas: (c, k) => { shape(c, k, [32, 18, 96, 18, 98, 110, 72, 110, 64, 52, 56, 110, 30, 110]); },
  zapatos: (c, k) => { shape(c, k, [40, 18, 78, 18, 76, 66, 108, 84, 108, 106, 38, 106]); line(c, '#12101c', 4, [38, 94, 108, 94]); },
  anillo: (c, k) => { ring(c, k, 64, 76, 30, 30, 12); shape(c, k, [64, 12, 80, 28, 64, 48, 48, 28]); },
  brazalete: (c, k) => { ring(c, k, 64, 66, 46, 28, 20); oval(c, k, 64, 92, 11, 11); },
};

function ring(c: Ctx, color: string, x: number, y: number, rx: number, ry: number, width: number): void {
  for (const [w, s] of [[width + 6, '#12101c'], [width, color]] as const) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.lineWidth = w;
    c.strokeStyle = s;
    c.stroke();
  }
}

/** La marca blanca distingue la familia: escudo, flecha o estrella. */
export const drawGear = (slot: Slot, color: string, family: number, who: Element): Draw => (c) => {
  if (slot === 'arma') {
    c.save();
    // Los dibujos de armas ocupan zonas distintas del lienzo del personaje.
    const [x, y, s] = { fuego: [-84, -6, 1.45], hielo: [-10, -11, 1.15], luz: [-113, -48, 1.7], oscuridad: [-33, -2, 1.35], rayo: [-7, -23, 1.1], agua: [-84, -6, 1.45], viento: [-84, -6, 1.45], tierra: [-10, -30, 1.1], tiempo: [-10, -11, 1.15], metal: [-84, -30, 1.45], flora: [-84, -6, 1.45], astral: [-84, -6, 1.45] }[who];
    c.setTransform(s, 0, 0, s, x, y);
    WEAPON[who](c);
    c.restore();
  } else GEAR[slot](c, color);
  c.translate(104, 104);
  shape(c, '#fff', [[-11, -12, 11, -12, 11, 3, 0, 14, -11, 3], [0, -14, 13, 2, 5, 2, 5, 13, -5, 13, -5, 2, -13, 2], [0, -15, 4, -4, 15, 0, 4, 4, 0, 15, -4, 4, -15, 0, -4, -4]][family]);
};

export const drawSupply = (s: Supply): Draw => (c) => {
  if (s === 'pocion') {
    shape(c, '#b98a5a', [52, 12, 76, 12, 74, 28, 54, 28]);
    shape(c, '#e0364c', [54, 28, 74, 28, 76, 50, 100, 86, 90, 112, 38, 112, 28, 86, 52, 50]);
    oval(c, '#ff9aa8', 50, 84, 7, 12, false);
  } else if (s === 'iman') {
    shape(c, '#e0364c', [22, 20, 48, 20, 48, 66, 56, 78, 72, 78, 80, 66, 80, 20, 106, 20, 106, 72, 84, 106, 44, 106, 22, 72]);
    shape(c, '#eef0fa', [22, 20, 48, 20, 48, 40, 22, 40]);
    shape(c, '#eef0fa', [80, 20, 106, 20, 106, 40, 80, 40]);
  } else {
    line(c, '#b98a5a', 7, [78, 40, 90, 20, 104, 22]);
    oval(c, '#3a4160', 60, 74, 38, 38);
    oval(c, '#ffc04a', 106, 20, 8, 8);
    oval(c, '#7a85b0', 46, 60, 8, 10, false);
  }
};
