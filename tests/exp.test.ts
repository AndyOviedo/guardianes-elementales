import { describe, expect, it } from 'vitest';
import { World } from '../src/core/world';
import { BOSSES, ENEMIES, LORDS } from '../src/data/enemies';
import { seeded } from './bot';

const kill = (w: World, x: number, y: number, type = ENEMIES[0], boss = false) => {
  const e = Object.assign(w.addEnemy(type, boss), { x, y });
  (w as any).hurt(e, 1e9);
  return e;
};
const exp = (w: World) => w.pickups.filter((p) => p.kind === 'exp');
const total = (w: World) => exp(w).reduce((n, p) => n + p.value, 0);

describe('experiencia con el suelo lleno', () => {
  // Lo que pasaba al llegar al tercer jefe: 260 objetos dejados atrás y ninguno nuevo a la vista.
  it.each([...ENEMIES, ...BOSSES, ...LORDS].map((t) => [t.name, t] as const))('%s la suelta donde cae', (_, type) => {
    const w = new World('fuego', 1, seeded(4));
    for (let i = 0; i < 400; i++) kill(w, i * 3, 0);
    w.x = 9000;
    const before = total(w), boss = !ENEMIES.includes(type);
    const e = kill(w, 9100, 0, type, boss);
    const near = exp(w).filter((p) => Math.hypot(p.x - 9100, p.y) < 120);
    expect(near.length).toBeGreaterThan(0);
    expect(near.reduce((n, p) => n + p.value, 0)).toBeGreaterThanOrEqual(e.xp);
    expect(total(w)).toBeGreaterThanOrEqual(before + e.xp);
    expect(w.pickups.length).toBeLessThan(320);
  });
});
