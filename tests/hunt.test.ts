import { expect, it } from 'vitest';
import { rollHoard } from '../src/core/gear';
import { permXpToNext, runXpToNext } from '../src/core/progression';
import { LORD_LUCK, LORD_PIECES, World } from '../src/core/world';
import { MAX_ENEMIES, crowd, hpScale, refill, orbTier, spawnRate, xpScale } from '../src/core/waves';
import { BOSSES, ENEMIES } from '../src/data/enemies';
import { offscreen } from '../src/ui/hunt';
import { seeded } from './bot';

const page = { W: 800, H: 360 }, edge = { left: 58, right: 124, top: 112, bottom: 100 };
const me = { x: 1000, y: -500, view: { w: 600, h: 270 } };
const at = (dx: number, dy: number) => offscreen([{ x: me.x + dx, y: me.y + dy, r: 50 }], me, page, edge)[0];

it('la marca del jefe solo sale cuando no se ve, y apunta hacia él', () => {
  expect(at(200, 100)).toBeUndefined();
  expect(at(2000, 0)).toMatchObject({ x: 676, y: 180, angle: 0 });
  expect(at(-2000, 0)).toMatchObject({ x: 58, y: 180 });
  expect(at(0, 900)).toMatchObject({ x: 400, y: 260, angle: Math.PI / 2 });
  expect(at(0, -900)!.y).toBeCloseTo(112);
});
it('la marca nunca se mete bajo los botones', () => {
  for (let a = 0; a < 6.3; a += 0.1) {
    const p = at(Math.cos(a) * 900, Math.sin(a) * 900)!;
    expect(p.x).toBeGreaterThanOrEqual(57.9); expect(p.x).toBeLessThanOrEqual(676.1);
    expect(p.y).toBeGreaterThanOrEqual(111.9); expect(p.y).toBeLessThanOrEqual(260.1);
  }
});
it('la horda crece tras el primer jefe y los refuerzos llenan la pantalla al final', () => {
  expect(crowd(300)).toBe(0);
  expect(crowd(300, 1)).toBeGreaterThan(20);
  expect(spawnRate(300, 1)).toBeGreaterThan(spawnRate(300) * 1.2);
  expect(spawnRate(300, 1) * xpScale(300, 1)).toBeCloseTo(spawnRate(300) * xpScale(300));
  expect(hpScale(600)).toBeCloseTo(121.3, 1);
  expect(hpScale(600, true)).toBeCloseTo(89.2);
  expect(crowd(1200, 9)).toBeGreaterThan(150);
  expect(crowd(9999, 50)).toBeLessThan(MAX_ENEMIES);
  expect(spawnRate(1200) + refill(150)).toBeGreaterThan(spawnRate(1200) * 4);
  expect(hpScale(1500, true)).toBeLessThan(hpScale(1500));
});
it('todos los refuerzos dan experiencia, pero cargan el especial uno de cada tres', () => {
  const w = new World('fuego', 1, seeded(1));
  const kill = (w as unknown as { kill(e: object): void }).kill.bind(w);
  for (let i = 0; i < 30; i++) { const e = w.addEnemy(ENEMIES[0], false); e.extra = true; kill(e); }
  expect(w.charge).toBe(10);
  expect(w.pickups.filter((p) => p.kind === 'exp').length).toBe(30);
});
it('cada nivel pide más experiencia que el anterior', () => {
  for (let l = 1; l < 200; l++) expect(runXpToNext(l + 1)).toBeGreaterThan(runXpToNext(l));
  for (let l = 1; l < 999; l++) expect(permXpToNext(l + 1)).toBeGreaterThan(permXpToNext(l));
});
it('cada tercer jefe es de dominio: más vida, el doble de daño y mejor botín', () => {
  const w = new World('fuego', 1, seeded(2));
  const seen: boolean[] = [];
  for (let i = 1; i <= 6; i++) {
    w.time = i * 120 - 0.01;
    w.hp = 1e9;
    w.fx.length = 0;
    w.step(1 / 30, { x: 0, y: 0 });
    const f = w.fx.find((x) => x.t === 'boss');
    seen.push(!!f && f.t === 'boss' && f.lord);
  }
  expect(seen).toEqual([false, false, true, false, false, true]);
  const spoils = (lord: boolean) => {
    const v = new World('fuego', 1, seeded(3)), plain = v.addEnemy(BOSSES[0], true), e = v.addEnemy(BOSSES[0], true, lord);
    if (lord) { expect(e.damage).toBeCloseTo(plain.damage * 2); expect(e.hp).toBeGreaterThan(plain.hp * 3); }
    (v as unknown as { kill(e: object): void }).kill(e);
    return { gold: v.pickups.filter((p) => p.kind === 'moneda').reduce((n, p) => n + p.value, 0), gear: v.pickups.filter((p) => p.item).length };
  };
  expect(spoils(true).gold).toBe(spoils(false).gold * 5);
  expect(spoils(true).gear).toBe(LORD_PIECES);
  const top = (luck: number) => Array.from({ length: 4000 }, (_, i) => rollHoard(seeded(i), 2, () => true, 1, luck)[0]).filter((x) => x.rarity >= 3).length;
  expect(top(LORD_LUCK)).toBeGreaterThan(top(1) * 2);
});
it('ningún golpe derrota de una vez a quien está sano', () => {
  const w = new World('luz', 1, seeded(1));
  (w as unknown as { hurtPlayer(n: number): void }).hurtPlayer(1e9);
  expect(w.hp / w.stats.maxHp).toBeCloseTo(0.6);
});

it('los orbes azules y dorados salen cada vez más, y cada monstruo da más con el tiempo', () => {
  const share = (t: number, tier: number) => Array.from({ length: 1000 }, (_, i) => orbTier(t, i / 1000)).filter((x) => x === tier).length / 1000;
  expect(share(0, 2)).toBe(0);
  expect(share(300, 1)).toBeGreaterThan(share(60, 1));
  expect(share(600, 2)).toBeGreaterThan(share(300, 2));
  expect(share(600, 0)).toBeLessThan(0.55);
  expect(xpScale(600)).toBeGreaterThan(xpScale(300) * 1.4);
});
