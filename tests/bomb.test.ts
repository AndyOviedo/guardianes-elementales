import { describe, expect, it } from 'vitest';
import { availableCards } from '../src/core/cards';
import { BOMB_CHANCE, TOSS, World } from '../src/core/world';
import { BOSSES, ENEMIES } from '../src/data/enemies';
import { seeded } from './bot';

const still = { x: 0, y: 0 };
/** Partida quieta con `n` monstruos resistentes a distintas distancias y sin más ataques. */
function scene(n: number): World {
  const w = new World('fuego', 1, seeded(4));
  Object.assign(w, { spawn: () => {}, attackIn: 1e9 });
  w.addXp = () => {};
  for (let i = 0; i < n; i++) Object.assign(w.addEnemy(ENEMIES[0], false), { x: w.x + 90 + i * 12, y: w.y, hp: 1e6, maxHp: 1e6, speed: 0 });
  return w;
}
const drop = (w: World) => { w.pickups.push({ kind: 'bomba', value: 1, x: w.x, y: w.y, pulled: true, speed: 500 }); };
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) w.step(1 / 60, still); };
/** Lanza una bomba y espera a que alcance a todos. */
const launch = (w: World, wait = 2.5) => { w.bombs = 1; expect(w.useSupply('bomba')).toBe(true); run(w, wait); };

describe('bomba elemental', () => {
  it('al recogerla se guarda y no estalla', () => {
    const w = scene(20);
    drop(w);
    run(w, 1);
    expect([w.bombs, w.kills, w.pickups.length]).toEqual([1, 0, 0]);
  });
  it('caben 9: la siguiente espera en el suelo hasta que haya sitio', () => {
    const w = scene(20);
    w.bombs = 8;
    drop(w);
    drop(w);
    run(w, 1);
    expect([w.bombs, w.pickups.length]).toEqual([9, 1]);
    expect(w.useSupply('bomba')).toBe(true);
    drop(w);
    run(w, 1);
    expect(w.bombs).toBe(9);
  });
  it('primero levanta la mano y la lanza; estalla al caer, cerca de los enemigos', () => {
    const w = scene(20);
    w.bombs = 1;
    expect(w.useSupply('bomba')).toBe(true);
    const at = { ...w.toss! };
    run(w, TOSS.land - 0.1);
    expect([w.bombs, w.kills, !!w.toss]).toEqual([0, 0, true]);
    run(w, 1.5);
    expect([w.kills, w.toss]).toEqual([20, undefined]);
    expect(at.x).toBeGreaterThan(w.x + 80);
    expect(Math.hypot(at.x - w.x, at.y - w.y)).toBeLessThanOrEqual(TOSS.reach + 1e-6);
  });
  it('no se gasta sin bombas, sin enemigos a la vista ni dos veces a la vez', () => {
    const w = scene(20), empty = scene(0);
    expect(w.useSupply('bomba')).toBe(false);
    empty.bombs = 2;
    expect(empty.useSupply('bomba')).toBe(false);
    w.bombs = 2;
    expect([w.useSupply('bomba'), w.useSupply('bomba')]).toEqual([true, false]);
    expect([w.bombs, empty.bombs]).toEqual([1, 2]);
  });
  it('barre lo que se ve, no lo de fuera', () => {
    const w = scene(20), away = Object.assign(w.addEnemy(ENEMIES[0], false), { x: w.x + w.view.w * 2, y: w.y, hp: 1e6, speed: 0 });
    launch(w);
    expect([w.kills, away.dead]).toEqual([20, false]);
  });
  it('a un jefe lo daña, pero no lo elimina de golpe', () => {
    const w = scene(0), boss = Object.assign(w.addEnemy(BOSSES[0], true), { x: w.x + 200, y: w.y, hp: 1e6, maxHp: 1e6, speed: 0, castIn: 1e9 });
    launch(w);
    expect(boss.dead).toBe(false);
    expect(boss.hp).toBeLessThan(1e6);
  });
  it('no tiene carta de mejora', () => {
    const w = scene(0);
    w.bombs = 5;
    expect(availableCards(w).some((c) => c.id === 'bomba')).toBe(false);
  });
  it('los de dominio siempre la sueltan, los demás jefes a veces y los monstruos nunca', () => {
    const count = (boss: boolean, lord: boolean, n: number) => {
      const w = new World('hielo', 1, seeded(2));
      let seen = 0;
      for (let i = 0; i < n; i++) {
        w.pickups = [];
        w.enemies = [];
        (w as any).hurt(w.addEnemy(boss ? BOSSES[0] : ENEMIES[0], boss, lord), 1e12);
        seen += w.pickups.filter((p) => p.kind === 'bomba').length;
      }
      return seen;
    };
    expect(count(true, true, 40)).toBe(40);
    expect(count(true, false, 400) / 400).toBeCloseTo(BOMB_CHANCE, 1);
    expect(count(false, false, 2000)).toBe(0);
  });
});
