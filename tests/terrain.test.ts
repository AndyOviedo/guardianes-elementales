import { describe, expect, it } from 'vitest';
import { CELL, Terrain, decorOf } from '../src/core/terrain';
import { World } from '../src/core/world';
import { BIOMES } from '../src/data/biomes';
import { ENEMIES } from '../src/data/enemies';
import { seeded } from './bot';

const each = (t: Terrain) => Array.from({ length: 41 * 41 }, (_, i) => t.prop((i % 41) - 20, Math.floor(i / 41) - 20)).flatMap((p) => p ?? []);
const arena = (biome = 'ruinas') => {
  const w = new World('luz', 1, seeded(1));
  w.biome = BIOMES.find((b) => b.id === biome)!;
  w.terrain = new Terrain(w.biome);
  (w as any).spawn = () => {};
  return w;
};
/** Un adorno aislado, para que nada más estorbe. */
const rock = (t: Terrain) => each(t).filter((p) => p.solid && p.rx > 30).sort((a, b) => a.x - b.x).find((p) => {
  const cx = Math.round(p.x / CELL), cy = Math.round(p.y / CELL);
  return [-1, 0, 1].every((i) => [-1, 0, 1].every((j) => (!i && !j) || !t.prop(cx + i, cy + j)?.solid));
})!;

describe('obstáculos', () => {
  it('cada bioma tiene sólidos y sitios que se pisan, y el inicio está despejado', () => {
    for (const b of BIOMES) {
      const t = new Terrain(b), all = each(t);
      expect(decorOf(b.id).length).toBeGreaterThan(10);
      expect(all.filter((p) => p.solid).length).toBeGreaterThan(120);
      expect(all.some((p) => !p.solid)).toBe(true);
      expect(t.pushOut(0, 17, 13)).toBeUndefined();
      // Se puede pasar entre dos vecinos cualesquiera.
      for (const p of all) if (p.solid) for (const [i, j] of [[1, 0], [0, 1]]) {
        const q = t.prop(Math.round(p.x / CELL) + i, Math.round(p.y / CELL) + j);
        if (q?.solid) expect(Math.max(Math.abs(q.x - p.x) - p.rx - q.rx, Math.abs(q.footY - p.footY) - p.ry - q.ry)).toBeGreaterThan(28);
      }
    }
  });
  it('la huella completa está en su casilla o en la de abajo', () => {
    for (const b of BIOMES) {
      const t = new Terrain(b);
      for (const p of each(t)) if (p.solid) for (let a = 0; a < 6.3; a += 0.4) {
        expect(t.pushOut(p.x + Math.cos(a) * (p.rx + 12), p.footY + Math.sin(a) * (p.ry + 8), 14)).toBeDefined();
      }
    }
  });
  it('ni caminando ni con dash se atraviesa una roca, y de lado se resbala', () => {
    for (const dash of [false, true]) for (const off of [0, 20]) {
      const w = arena(), p = rock(w.terrain);
      Object.assign(w, { x: p.x - p.rx - 40, y: p.footY - 17 + off });
      w.heading = { x: 1, y: 0 };
      if (dash) w.dash();
      let inside = false;
      for (let i = 0; i < 60; i++) { w.step(1 / 60, { x: 1, y: 0 }); inside ||= !!w.terrain.pushOut(w.x, w.y + 17, 12); }
      expect(inside).toBe(false);
      if (off) expect(w.x).toBeGreaterThan(p.x);
    }
  });
  it('arbustos, agua y barro frenan', () => {
    const w = arena('pantano'), p = each(w.terrain).find((q) => q.soft)!;
    Object.assign(w, { x: p.x, y: p.footY - 17 });
    w.step(1 / 60, { x: 1, y: 0 });
    expect(w.x - p.x).toBeCloseTo((w.stats.moveSpeed * 0.62) / 60);
  });
  it('los monstruos rodean la roca aunque estén justo detrás; los que vuelan pasan por encima', () => {
    for (const type of ENEMIES) {
      const w = arena(), p = rock(w.terrain);
      w.stats = { ...w.stats, attack: 0 };
      Object.assign(w, { x: p.x + 170, y: p.footY - 17, hp: 1e9 });
      const e = w.addEnemy(type, false);
      Object.assign(e, { x: p.x - 150, y: p.footY - e.r * 0.85, hp: 1e9 });
      for (let i = 0; i < 60 * 14; i++) w.step(1 / 60, { x: 0, y: 0 });
      expect(Math.hypot(e.x - w.x, e.y - w.y), type.id).toBeLessThan(90);
    }
  });
  it('lo que cae nunca queda debajo de un obstáculo', () => {
    const w = arena(), p = rock(w.terrain);
    for (let i = 0; i < 100; i++) (w as any).drop('vida', 0, { x: p.x, y: p.footY }, 20);
    for (const q of w.pickups) expect(w.terrain.pushOut(q.x, q.y, 10)).toBeUndefined();
  });
});
