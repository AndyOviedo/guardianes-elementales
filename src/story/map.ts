import { BIOMES } from '../data/biomes';
import { CELL, Terrain, type Prop } from '../core/terrain';
import { pieceOf } from './pieces';
import type { Point, Rect, Structure, Zone } from './types';

export const inside = (r: Rect, p: Point, pad = 0): boolean => p.x > r.x0 - pad && p.x < r.x1 + pad && p.y > r.y0 - pad && p.y < r.y1 + pad;

/** Distancia de un punto a un tramo de camino. */
function away(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** Zona fija: los adornos del bioma fuera del pueblo y de los caminos, más las construcciones, y un borde que no se cruza. */
export class StoryMap extends Terrain {
  private blocks: Rect[];
  constructor(readonly zone: Zone, private people: () => Point[], private gone: (at: [number, number]) => boolean = () => false) {
    super(BIOMES.find((b) => b.id === zone.biome)!);
    this.blocks = zone.structures.filter((s) => !s.gone || !gone(s.gone)).flatMap((s) => { const { w, d } = pieceOf(s.art), k = s.scale ?? 1; return w ? [{ x0: s.x - (w * k) / 2, x1: s.x + (w * k) / 2, y0: s.y - d! * k, y1: s.y }] : []; });
  }

  /** Quita el paso cerrado de lo que ha volado por los aires. */
  open(gone: Structure[]): void { for (const s of gone) this.blocks = this.blocks.filter((r) => !(r.y1 === s.y && Math.abs((r.x0 + r.x1) / 2 - s.x) < 1)); }

  override prop(cx: number, cy: number): Prop | null {
    const p = super.prop(cx, cy);
    return p && this.free({ x: cx * CELL, y: cy * CELL }) ? p : null;
  }

  /** Sin adornos en el pueblo, los caminos, junto a lo construido ni fuera del mapa. */
  private free(p: Point): boolean {
    const c = this.zone;
    if (c.lakes?.some((l) => Math.hypot((p.x - l.x) / (l.rx + 90), (p.y - l.y) / (l.ry + 80)) < 1)) return false;
    if (inside(c.town, p, 60) || !inside(c.bounds, p, -90)) return false;
    if (c.roads.some((r) => r.points.some((q, i) => i > 0 && away(p, r.points[i - 1], q) < r.width / 2 + 90))) return false;
    if ([...c.villagers, ...c.finds, ...c.fires, ...c.camps, ...c.gates, ...(c.chests ?? []), c.start].some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 170)) return false;
    return !c.structures.some((s) => Math.abs(p.x - s.x) < (pieceOf(s.art).w ?? 60) / 2 + 100 && Math.abs(p.y - s.y) < 150);
  }

  override pushOut(x: number, y: number, pad: number): { x: number; y: number; nx: number; ny: number } | undefined {
    const b = this.zone.bounds, cx = Math.max(b.x0 + pad, Math.min(b.x1 - pad, x)), cy = Math.max(b.y0 + pad, Math.min(b.y1 - pad, y));
    if (cx !== x || cy !== y) {
      // En la esquina entre el borde y un muro mandan los dos.
      const both = this.pushOut(cx, cy, pad); if (both) return both;
      const n = Math.hypot(cx - x, cy - y); return { x: cx, y: cy, nx: (cx - x) / n, ny: (cy - y) / n }; }
    // Un río cruza el mapa entero: sus orillas son casi rectas.
    const tall = (l: { ry: number; kind: string }) => (l.kind === 'rio' ? l.ry * 4 : l.ry) + pad * 0.7;
    const wet = this.zone.lakes?.find((l) => Math.hypot((x - l.x) / (l.rx + pad), (y - l.y) / tall(l)) < 1), decks = this.zone.decks?.filter((d) => !d.grown || this.gone(d.grown));
    if (wet && !decks?.some((d) => inside(d, { x, y }, -4))) {
      // Sobre un muelle, vuelve a las tablas; si no, a la orilla.
      const side = decks?.map((d) => ({ x: Math.max(d.x0 + 6, Math.min(d.x1 - 6, x)), y: Math.max(d.y0 + 6, Math.min(d.y1 - 6, y)) })).find((p) => Math.hypot(p.x - x, p.y - y) < 30);
      const e = Math.hypot((x - wet.x) / (wet.rx + pad), (y - wet.y) / tall(wet)) || 0.01, to = side ?? { x: wet.x + (x - wet.x || 1) / e, y: wet.y + (y - wet.y) / e };
      const n = Math.hypot(to.x - x, to.y - y) || 1;
      return { ...to, nx: (to.x - x) / n, ny: (to.y - y) / n };
    }
    const py = pad * 0.7;
    const hit = this.blocks.find((r) => x > r.x0 - pad && x < r.x1 + pad && y > r.y0 - py && y < r.y1 + py);
    if (hit) {
      // Sale por el lado más cercano.
      const out = [
        { x: hit.x0 - pad, y, nx: -1, ny: 0, d: x - hit.x0 + pad }, { x: hit.x1 + pad, y, nx: 1, ny: 0, d: hit.x1 + pad - x },
        { x, y: hit.y0 - py, nx: 0, ny: -1, d: y - hit.y0 + py }, { x, y: hit.y1 + py, nx: 0, ny: 1, d: hit.y1 + py - y },
      ].sort((m, n) => m.d - n.d);
      // Entre dos piezas pegadas, el lado más cercano puede dar a la otra: se busca uno que quede libre de verdad.
      const free = (p: { x: number; y: number }) => p.x >= b.x0 + pad && p.x <= b.x1 - pad && p.y >= b.y0 + pad && p.y <= b.y1 - pad && !this.blocks.some((r) => r !== hit && p.x > r.x0 - pad + 0.01 && p.x < r.x1 + pad - 0.01 && p.y > r.y0 - py + 0.01 && p.y < r.y1 + py - 0.01);
      const to = out.find(free) ?? out[0];
      return { x: to.x, y: to.y, nx: to.nx, ny: to.ny };
    }
    for (const p of this.people()) {
      const dx = x - p.x, dy = (y - p.y) / 0.7, d = Math.hypot(dx, dy), r = 15 + pad;
      if (d < r) { const nx = d ? dx / d : 0, ny = d ? dy / d : 1; return { x: p.x + nx * r, y: p.y + ny * r * 0.7, nx, ny }; }
    }
    return super.pushOut(x, y, pad);
  }
}
