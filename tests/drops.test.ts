import { describe, expect, it } from 'vitest';
import { baseStats } from '../src/core/progression';
import { SLOTS, applyGear, type ItemRoll } from '../src/core/gear';
import { BAG_BASE, addItems, bank, loadSave, ownedBy, waiting, wornBy } from '../src/core/save';
import { BOSS_PIECES, POTION_HEAL, World } from '../src/core/world';
import { CHARACTERS } from '../src/data/characters';
import { BOSSES, ENEMIES } from '../src/data/enemies';
import { seeded } from './bot';

const fresh = () => loadSave({ getItem: () => null, setItem: () => {} });
const still = { x: 0, y: 0 };
const piece = (slot: ItemRoll['slot'], rarity: number, family: ItemRoll['family'] = 'cazador'): ItemRoll => ({ slot, rarity, family });
const put = (w: World, item: ItemRoll, fromBoss = false) => { w.pickups.push({ kind: 'equipo', value: 0, item, fromBoss, x: w.x, y: w.y, pulled: true, speed: 500 }); w.step(1 / 60, still); };

describe('botín de los monstruos', () => {
  it('casi siempre solo experiencia; de vez en cuando poción pequeña, imán o una pieza', () => {
    const w = new World('fuego', 1, seeded(3));
    const seen: Record<string, number> = {};
    const n = 4000;
    for (let i = 0; i < n; i++) {
      const e = w.addEnemy(ENEMIES[0], false);
      Object.assign(e, { x: 5000, y: 0 });
      w.pickups = [];
      Object.assign(w, { potionIn: 0, magnetIn: 0 });
      (w as any).hurt(e, 1e9);
      expect(w.pickups.some((p) => p.kind === 'exp')).toBe(true);
      for (const p of w.pickups) { seen[p.kind] = (seen[p.kind] ?? 0) + 1; if (p.kind === 'vida') expect(p.value).toBe(0); }
      w.enemies = [];
    }
    expect(seen.equipo / n).toBeLessThan(0.02);
    expect(seen.equipo).toBeGreaterThan(5);
    expect(seen.vida / n).toBeLessThan(0.03);
    expect(seen.vida).toBeGreaterThan(30);
    expect(seen.iman).toBeGreaterThan(3);
  });
  it('los jefes dan 3 piezas, poción mediana o grande e imán; el mímico, un cofre', () => {
    const w = new World('fuego', 1, seeded(3));
    (w as any).hurt(w.addEnemy(BOSSES[0], true), 1e9);
    expect(w.pickups.filter((p) => p.item)).toHaveLength(BOSS_PIECES);
    expect(w.pickups.filter((p) => p.kind === 'vida').every((p) => p.value > 0)).toBe(true);
    expect(w.pickups.filter((p) => p.kind === 'vida' || p.kind === 'iman')).toHaveLength(2);
    w.pickups = [];
    (w as any).hurt(w.addEnemy(ENEMIES.find((e) => e.hoard)!, false), 1e9);
    expect(w.pickups.filter((p) => p.item)).toHaveLength(1);
  });
  it('el bioma cambia a otro distinto cada dos jefes', () => {
    const w = new World('fuego', 1, seeded(8));
    const seen = [w.biome.id];
    for (let i = 0; i < 12; i++) { (w as any).hurt(w.addEnemy(BOSSES[0], true), 1e9); seen.push(w.biome.id); }
    seen.forEach((id, i) => { if (i) expect(id === seen[i - 1]).toBe(i % 2 === 1); });
  });

  it('la poción cura un poco y espera en el suelo si la vida está llena', () => {
    const w = new World('hielo', 1, seeded(1));
    w.pickups.push({ kind: 'vida', value: 0, x: 0, y: 0, pulled: false, speed: 0 });
    w.step(1 / 60, still);
    expect(w.pickups).toHaveLength(1);
    w.hp = w.stats.maxHp * 0.5;
    for (let i = 0; i < 30; i++) w.step(1 / 60, still);
    expect(w.pickups.filter((p) => p.kind === 'vida')).toHaveLength(0);
    expect(w.hp / w.stats.maxHp).toBeCloseTo(0.5 + POTION_HEAL[0], 5);
  });
});

describe('equipo durante la partida', () => {
  it('nada se pone solo, y las repetidas también se guardan', () => {
    const w = new World('rayo', 1, seeded(1));
    const before = w.stats;
    put(w, piece('arma', 1));
    expect([w.stats, w.gear]).toEqual([before, []]);
    expect(w.loot).toEqual([piece('arma', 1)]);
    put(w, piece('arma', 1));
    expect(w.loot).toHaveLength(2);
    expect(w.coins).toBe(0);
  });

  it('cambiar de equipo conserva las cartas elegidas y la proporción de vida', () => {
    const w = new World('fuego', 1, seeded(1));
    for (const id of ['vida', 'ataque', 'defensa']) {
      w.state = 'cards';
      w.cards = [{ id, name: '', text: '', tag: '', kind: 'stat' }];
      w.choose(id);
    }
    const plain = { ...w.stats };
    w.hp = w.stats.maxHp / 2;
    w.wear(SLOTS.map((s) => piece(s, 3)));
    expect(w.stats.maxHp).toBeGreaterThan(plain.maxHp);
    expect(w.hp / w.stats.maxHp).toBeCloseTo(0.5);
    expect(w.setPower).toBeGreaterThan(0);
    w.wear([]);
    expect(w.stats).toEqual(plain);
    expect(w.setPower).toBe(0);
    // Quitar y poner no regala estadísticas.
    expect(applyGear(baseStats(CHARACTERS.fuego, 1), [], 'fuego').attack * 1.15).toBeCloseTo(w.stats.attack);
  });

  it('el imán del suelo atrae la experiencia lejana', () => {
    const w = new World('luz', 1, seeded(1));
    w.pickups.push({ kind: 'iman', value: 1, x: 0, y: 0, pulled: true, speed: 500 }, { kind: 'exp', value: 3, x: 900, y: 0, pulled: false, speed: 0 });
    for (let i = 0; i < 120; i++) w.step(1 / 60, still);
    expect(w.totalXp).toBeGreaterThanOrEqual(3);
  });

  it('al guardar va a quien jugaba, y cada personaje tiene su propio límite', () => {
    const full = addItems(fresh(), [0, 1, 2, 3, 4, 5].flatMap((r) => SLOTS.flatMap((slot) => (['guardian', 'cazador'] as const).map((family) => ({ slot, family, rarity: r })))).slice(0, BAG_BASE), 'luz');
    const d = bank(bank(full, 'luz', 0, 0, 10, [piece('arma', 2, 'arcano')]), 'rayo', 0, 0, 10, [piece('arma', 2)]);
    expect([ownedBy(d, 'luz').length, ownedBy(d, 'rayo').length]).toEqual([BAG_BASE + 1, 1]);
    expect([waiting(d, 'luz').length, waiting(d, 'rayo').length]).toEqual([1, 0]);
    expect(wornBy(d, 'rayo')).toEqual([]);
    expect(d.coins).toBe(0);
  });
});
