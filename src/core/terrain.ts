import type { Biome } from '../data/biomes';

/** Recuadro de cada adorno dentro de la hoja de su bioma: x, y, ancho, alto. */
const boxes = import.meta.glob('/assets/escenarios/*/adornos.json', { eager: true, import: 'default' }) as Record<string, [number, number, number, number][]>;
export const decorOf = (biome: string) => boxes[`/assets/escenarios/${biome}/adornos.json`] ?? [];

/**
 * Qué hace cada adorno, en el orden de su hoja: `x` cierra el paso, `i` también pero solo por su poste o
 * tronco, `s` frena al cruzarlo (arbustos, agua, barro) y `.` se pisa sin más.
 */
const KINDS: Record<string, string> = {
  bosque: 'sssxxx..xxxxixx',
  cristal: 'xxsxxxxx.xixx',
  nieve: '.sissx.xxxxxixx',
  pantano: 'ssxx..i.sxxsxi.is',
  pradera: '...............ss.xxxx.ix',
  ruinas: '...xxxxxxxxxxx',
  volcan: 'i..xxxxxxxxxxx',
};

/** Casillas en las que se reparten los adornos, uno por casilla como mucho. */
export const CELL = 235;
const JITTER = 0.36, DENSITY = 0.45;
/** Tamaño en el juego respecto al dibujo. */
export const DECOR_SCALE = 0.62;
/** Con estos topes, entre dos adornos vecinos siempre se puede pasar. */
const MAX_SOLID = 52, MAX_SOFT = 70;
/** Zona despejada donde empieza la partida. */
const CLEARING = 170;
export const SLOW = 0.62;

export interface Prop {
  x: number; y: number; frame: number; flip: boolean;
  solid: boolean; soft: boolean;
  /** Huella en el suelo. */
  footY: number; rx: number; ry: number;
}

/** Número fijo entre 0 y 1 para cada casilla. */
function hash(x: number, y: number, n: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(n, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Los adornos de un bioma. Su sitio depende solo de la casilla, así que al volver siguen ahí. */
export class Terrain {
  private cells = new Map<string, Prop | null>();
  constructor(readonly biome: Biome) {}

  prop(cx: number, cy: number): Prop | null {
    const key = `${cx},${cy}`, known = this.cells.get(key);
    if (known !== undefined) return known;
    if (this.cells.size > 5000) this.cells.clear();
    const made = this.make(cx, cy);
    this.cells.set(key, made);
    return made;
  }

  private make(cx: number, cy: number): Prop | null {
    const list = decorOf(this.biome.id), r = (n: number) => hash(cx, cy, n);
    if (!list.length || r(1) > DENSITY) return null;
    const frame = Math.floor(r(4) * list.length), [, , w, h] = list[frame];
    const kind = KINDS[this.biome.id]?.[frame] ?? '.';
    const x = (cx + (r(2) - 0.5) * JITTER) * CELL, y = (cy + (r(3) - 0.5) * JITTER) * CELL;
    const solid = kind === 'x' || kind === 'i';
    if (solid && Math.hypot(x, y) < CLEARING) return null;
    const rx = kind === 'i' ? 11 : Math.min(solid ? MAX_SOLID : MAX_SOFT, w * DECOR_SCALE * 0.42), ry = rx * 0.55;
    return { x, y, frame, flip: r(5) < 0.5, solid, soft: kind === 's', rx, ry, footY: y + (h * DECOR_SCALE) / 2 - ry - 3 };
  }

  /** El adorno cuya huella, ampliada en `pad`, pisa ese punto. La huella queda siempre en su casilla o en la de abajo. */
  private under(x: number, y: number, pad: number, soft: boolean): Prop | undefined {
    const cx = Math.round(x / CELL), cy = Math.round(y / CELL);
    for (let k = cy - 1; k <= cy; k++) {
      const p = this.prop(cx, k);
      if (!p || !(soft ? p.soft : p.solid)) continue;
      if (((x - p.x) / (p.rx + pad)) ** 2 + ((y - p.footY) / (p.ry + pad * 0.7)) ** 2 < 1) return p;
    }
    return undefined;
  }

  slows(x: number, y: number): boolean {
    return !!this.under(x, y, 0, true);
  }

  /** Si el punto está dentro de algo sólido, el punto libre más cercano y hacia dónde apunta el borde. */
  pushOut(x: number, y: number, pad: number): { x: number; y: number; nx: number; ny: number } | undefined {
    const p = this.under(x, y, pad, false);
    if (!p) return undefined;
    const a = p.rx + pad, b = p.ry + pad * 0.7;
    let u = (x - p.x) / a, v = (y - p.footY) / b;
    const l = Math.hypot(u, v);
    if (l < 1e-3) { u = 0; v = 1; } else { u /= l; v /= l; }
    const n = Math.hypot(u / a, v / b);
    return { x: p.x + u * a * 1.001, y: p.footY + v * b * 1.001, nx: u / a / n, ny: v / b / n };
  }
}
