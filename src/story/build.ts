import { pieceOf } from './pieces';
import type { Line, Point, Rect, Structure, Zone } from './types';

/** Ayudas para componer los mapas. */
export const at = (art: string, x: number, y: number, more: Partial<Structure> = {}): Structure => ({ art, x, y, ...more });
export const row = (art: string, x0: number, x1: number, y: number, step: number): Structure[] => Array.from({ length: Math.round((x1 - x0) / step) + 1 }, (_, i) => at(art, x0 + i * step, y));
export const many = (list: [string, number, number][]): Structure[] => list.map(([a, x, y]) => at(a, x, y));

/** Salida del capítulo: un paso en la muralla del este, por donde el camino sigue. */
export const arch = (x: number): Structure[] => [at('arco_norte', x + 10, -78), at('arco_sur', x + 10, 168), ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((i) => [at('muralla', x + 10, -48 - 122 * i), at('muralla', x + 10, 224 + 122 * i)])];

const near = (p: Point, a: Point, b: Point) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };

/** Reparte árboles y rocas por un campo, siempre igual, sin tapar caminos, grupos, agua ni construcciones. */
export function scatter(z: Omit<Zone, 'structures'> & { structures: Structure[] }, seed: number, n: number, arts: string[], keep: Point[] = []): Zone {
  let s = seed;
  const dice = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const b = z.bounds, out: Structure[] = [], inside = (r: Rect, p: Point) => p.x > r.x0 - 90 && p.x < r.x1 + 90 && p.y > r.y0 - 60 && p.y < r.y1 + 200;
  const spots = [...z.villagers, ...z.fires, ...z.finds, ...z.gates, ...(z.chests ?? []), z.start, ...keep];
  for (let tries = 0; out.length < n && tries < n * 30; tries++) {
    const p = { x: Math.round(b.x0 + 130 + dice() * (b.x1 - b.x0 - 260)), y: Math.round(b.y0 + 170 + dice() * (b.y1 - b.y0 - 260)) };
    if (z.roads.some((r) => r.points.some((q, i) => i > 0 && near(p, r.points[i - 1], q) < r.width / 2 + 70)) || inside(z.town, p)) continue;
    if (spots.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 190) || z.camps.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 150)) continue;
    if (z.lakes?.some((l) => Math.hypot((p.x - l.x) / (l.rx + 70), (p.y - l.y) / (l.ry + 60)) < 1)) continue;
    if ([...z.structures, ...out].some((q) => Math.abs(q.x - p.x) < ((pieceOf(q.art).w ?? 60) + 90) / 2 + 70 && Math.abs(q.y - p.y) < 130)) continue;
    out.push(at(arts[Math.floor(dice() * arts.length)], p.x, p.y, { flip: dice() < 0.5, scale: 0.88 + Math.round(dice() * 24) / 100 }));
  }
  return { ...z, structures: [...z.structures, ...out] };
}

/** Las mismas explicaciones en los cuatro prólogos; cambia lo que dice cada héroe al aprender. */
export const lessons = (words: string): Record<number, Line[]> => ({
  5: [
    ['voz', 'Has llegado a nivel 5 y ganas 1 punto de habilidad. Ganarás otro cada 5 niveles.'],
    ['voz', 'Los puntos suben de nivel lo que ya sabes, como tu ataque. Con 3 puntos también puedes aprender una habilidad nueva.'],
    ['voz', 'Además, cada 15 niveles aprendes una habilidad sin gastar nada, y en las tiendas de magia de las ciudades se venden otras.'],
    ['voz', 'Gasta tus puntos en Habilidades.'],
  ],
  15: [['heroe', words], ['voz', 'Has aprendido una habilidad por llegar a nivel 15. Se usa sola cuando hay enemigos cerca.']],
});
