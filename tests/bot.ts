import type { Card } from '../src/core/cards';
import type { ItemRoll } from '../src/core/gear';
import { World } from '../src/core/world';
import type { Element } from '../src/data/characters';

export function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Jugador automático: huye de lo cercano, va a por la experiencia y prefiere ataques. */
export function play(element: Element, seconds: number, seed: number, opts: { immortal?: boolean; perm?: number; gear?: ItemRoll[]; special?: boolean; ascends?: boolean } = {}): World & { evolvedAt: number } {
  const w = new World(element, opts.perm ?? 1, seeded(seed), opts.gear);
  w.ascends = !!opts.ascends;
  let evolvedAt = 0;
  while (w.time < seconds && w.state !== 'dead') {
    if (w.state === 'cards') {
      // Prefiere evolucionar y, si no, subir el ataque que ya tiene más nivel.
      const rank = (c: Card) => c.kind === 'evolution' ? 99 : c.kind === 'mastery' ? w.mastery + 1 : c.kind === 'special' ? 5 : c.kind === 'skill' ? w.skills.get(c.id) ?? 1.5 : 0;
      w.choose([...w.cards].sort((a, b) => rank(b) - rank(a))[0].id);
      continue;
    }
    if (!evolvedAt && Math.max(w.mastery + 1, ...w.skills.values()) > 10) evolvedAt = w.time;
    if (opts.special !== false && w.useSpecial()) w.releaseSpecial();
    if (w.enemies.filter((e) => Math.hypot(e.x - w.x, e.y - w.y) < 260).length > 8) w.useSupply('bomba');
    let x = 0, y = 0;
    for (const e of w.enemies) {
      const dx = w.x - e.x, dy = w.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (d < 200) { const k = ((200 - d) / 200) ** 2 * 3; x += (dx / d) * k; y += (dy / d) * k; }
    }
    let gem, best = 500;
    for (const p of w.pickups) { const d = Math.hypot(p.x - w.x, p.y - w.y); if (d < best) { best = d; gem = p; } }
    if (gem) { x += ((gem.x - w.x) / (best || 1)) * 0.6; y += ((gem.y - w.y) / (best || 1)) * 0.6; }
    for (const b of w.blasts) { const dx = w.x - b.x, dy = w.y + 17 - b.y, d = Math.hypot(dx, dy) || 1; if (b.t > 0 && d < b.r + 30) { x += (dx / d) * 3; y += (dy / d) * 3; } }
    const l = Math.hypot(x, y);
    w.step(1 / 30, l > 0.1 ? { x: x / l, y: y / l } : { x: 0, y: 0 });
    if (opts.immortal) w.hp = 1e9;
    w.fx.length = 0;
  }
  return Object.assign(w, { evolvedAt });
}
