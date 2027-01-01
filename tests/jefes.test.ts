import { describe, expect, it } from 'vitest';
import { ANGER, LASTS, STYLES, newMind, pickMove, type Move } from '../src/core/jefes';
import { World, type Enemy } from '../src/core/world';
import { BOSSES, LORDS } from '../src/data/enemies';
import { readdirSync } from 'node:fs';
import { seeded } from './bot';

const still = { x: 0, y: 0 };
const assetKeys = readdirSync('assets/efectos').map((f) => f.replace('.webp', ''));
const ALL = [...BOSSES, ...LORDS];
/** Un jefe solo, que no cae ni deja caer a quien juega. */
function duel(id: string, rage = false): { w: World; e: Enemy } {
  const w = new World('tierra', 1, seeded(5));
  w.enemies = [];
  const e = w.addEnemy(ALL.find((b) => b.id === id)!, true);
  Object.assign(e, { x: 260, y: 0, hp: 1e9, maxHp: rage ? 1e10 : 1e9, castIn: 0 });
  return { w, e };
}

describe('ataques de los jefes', () => {
  it('cada jefe tiene los suyos, al menos cuatro, y no hay dos con la misma mezcla y el mismo elemento', () => {
    expect(Object.keys(STYLES).sort()).toEqual(ALL.map((b) => b.id).sort());
    for (const s of Object.values(STYLES)) { expect(new Set(s.moves).size).toBe(s.moves.length); expect(s.moves.length).toBeGreaterThanOrEqual(4); for (const k of [`circulo_${s.look}`, 'erupcion']) expect(assetKeys).toContain(k); }
    expect(new Set(Object.values(STYLES).map((s) => s.look + [...s.moves].sort().join())).size).toBe(ALL.length);
  });
  it('no repite dos veces seguidas ni llama a nadie si ya hay muchos', () => {
    const rng = seeded(2);
    for (const { moves } of Object.values(STYLES)) { let last: Move | undefined; for (let i = 0; i < 60; i++) { const m = pickMove(moves, last, 50 + i * 12, rng, true); expect(m).not.toBe(last); expect(m).not.toBe('invoca'); last = m; } }
  });
  it.each(ALL.map((b) => b.id))('%s usa todo su repertorio', (id) => {
    const { w, e } = duel(id), seen = new Set<string>();
    for (let i = 0; i < 60 * 90; i++) {
      w.hp = 1e9; w.enemies = w.enemies.filter((o) => o.boss || o.summoned).slice(0, 4); w.state = 'playing';
      if (i % 240 === 0) { e.x = w.x + 260; e.y = w.y; }
      w.step(1 / 60, still); w.fx.length = 0;
      if (e.mind?.last) seen.add(e.mind.last);
    }
    expect([...seen].sort()).toEqual([...STYLES[id].moves].sort());
  });
  it('lo que cae al suelo avisa antes, solo hiere a quien sigue dentro y una sola vez', () => {
    const { w } = duel('orco');
    w.enemies = [];
    const put = (x: number) => w.blasts.push({ x, y: w.y, r: 60, t: 0.8, full: 0.8, damage: 10, look: 'tierra' });
    w.hp = w.stats.maxHp; put(w.x); put(w.x + 300);
    const full = w.hp;
    for (let i = 0; i < 40; i++) { w.enemies = []; w.step(1 / 60, still); }
    expect(w.hp).toBe(full);
    for (let i = 0; i < 40; i++) { w.enemies = []; w.step(1 / 60, still); }
    expect(w.hp).toBeLessThan(full);
    const hurt = w.hp;
    for (let i = 0; i < 60; i++) { w.enemies = []; w.step(1 / 60, still); }
    expect(w.hp).toBeGreaterThanOrEqual(hurt);
    expect(w.blasts).toEqual([]);
  });
  it('en el salto no hiere por contacto y aterriza donde avisó', () => {
    const { w, e } = duel('orco');
    e.mind = { ...newMind(), move: 'salto', from: { x: 260, y: 0 }, to: { x: 40, y: 30 } };
    let high = 0;
    for (let i = 0; i < 60 * LASTS.salto! + 2; i++) { w.hp = 1e9; w.step(1 / 60, still); high = Math.max(high, e.mind!.lift); }
    expect(high).toBeGreaterThan(150);
    expect(e.mind!.lift).toBe(0);
    expect(Math.hypot(e.x - 40, e.y - 30)).toBeLessThan(40);
  });
  it('con poca vida se enfurece una vez, y al caer se borra lo que tenía en el aire', () => {
    const { w, e } = duel('coloso');
    e.hp = e.maxHp * (ANGER - 0.01);
    let times = 0;
    for (let i = 0; i < 200; i++) { w.hp = 1e9; w.step(1 / 60, still); times += w.fx.filter((f) => f.t === 'furia').length; w.fx.length = 0; }
    expect(times).toBe(1);
    w.blasts.push({ x: 0, y: 0, r: 60, t: 1, full: 1, damage: 10, look: 'tierra' });
    (w as unknown as { hurt: (e: Enemy, n: number) => void }).hurt(e, 1e12);
    expect(w.blasts).toEqual([]);
    expect(w.shots.some((s) => s.hostile)).toBe(false);
  });
});
