import { describe, expect, it } from 'vitest';
import { FULL_SET, RARITIES, SET_EFFECTS, SET_SALE, SET_SLOTS, SLOTS, XG, applyGear, itemBonus, price, rollHoard, rollItem, sameItem, sellPrice, setBonus, setProgress, type ItemRoll } from '../src/core/gear';
import { BAG_BASE, BAG_PRICES, BAG_STEP, NAME_MAX, SOLD_MAX, STACK_MAX, STOCK_SIZE, addItems, bagSize, buyBag, buyItem, buySupply, SUPPLY_PRICE, cleanName, equip, equipAll, heroName, lend, ownedBy, payRestock, readySets, rebuy, restock, sanitize, sell, sellBulk, sellPicked, sellSet, setWorth, spendSupply, stackOf, waiting, unequip, wearerOf, wornBy } from '../src/core/save';
import { World } from '../src/core/world';
import { CHARACTERS, ELEMENTS, type Element } from '../src/data/characters';
import { BOSSES, ENEMIES } from '../src/data/enemies';
import { seeded } from './bot';

const helm: ItemRoll = { slot: 'cabeza', family: 'guardian', rarity: 1 };
const armor = (rarity: number): ItemRoll[] => SET_SLOTS.map((slot) => ({ slot, family: 'cazador', rarity }));
const COMMON = RARITIES.slice(0, XG);
const every: ItemRoll[] = COMMON.flatMap((_, rarity) => (['guardian', 'cazador', 'arcano'] as const).flatMap((family) => SLOTS.map((slot) => ({ slot, family, rarity }))));
const pieces = (d: { items: { n: number }[] }) => d.items.reduce((t, i) => t + i.n, 0);
const rich = () => ({ ...restock(sanitize(null), seeded(1)), coins: 100000 });

describe('estadísticas', () => {
  it('cada rango es mejor que el anterior', () => {
    const atk = COMMON.map((_, rarity) => itemBonus({ slot: 'arma', family: 'guardian', rarity }, 'luz').attack!);
    expect([...atk].sort((a, b) => a - b)).toEqual(atk);
    expect(new Set(atk).size).toBe(6);
  });
  it('el mismo anillo da cosas distintas según quién lo lleva', () => {
    const ring: ItemRoll = { slot: 'anillo', family: 'guardian', rarity: 0 };
    expect(itemBonus(ring, 'fuego').attack).toBeGreaterThan(0);
    expect(itemBonus(ring, 'luz').attackSpeed).toBeGreaterThan(0);
    expect(itemBonus(ring, 'luz').attack).toBeUndefined();
  });
  it('el equipo se suma a la partida', () => {
    const w = new World('luz', 1, seeded(1), [{ slot: 'torso', family: 'guardian', rarity: 0 }]);
    expect(w.stats.maxHp).toBe(Math.round(CHARACTERS.luz.stats.maxHp * 1.07));
    expect(w.hp).toBe(w.stats.maxHp);
  });
  it('no modifica las estadísticas originales', () => {
    const before = { ...CHARACTERS.luz.stats };
    applyGear(CHARACTERS.luz.stats, armor(5), 'luz');
    expect(CHARACTERS.luz.stats).toEqual(before);
  });
});

describe('conjuntos', () => {
  it('exige las 6 piezas de la misma clase y el mismo rango', () => {
    expect(setProgress(armor(2))).toEqual({ family: 'cazador', rarity: 2, count: 6, active: true, full: false });
    expect(setProgress(armor(2).slice(1))).toMatchObject({ count: 5, active: false });
    expect(setProgress([])).toBeUndefined();
  });
  it('una sola pieza de otro rango, aunque sea mejor, o de otra clase lo rompe', () => {
    const swap = (change: Partial<ItemRoll>) => armor(2).map((i, n) => (n ? i : { ...i, ...change }));
    for (const mix of [swap({ rarity: 5 }), swap({ rarity: 1 }), swap({ family: 'arcano' })]) {
      expect(setProgress(mix)).toMatchObject({ rarity: 2, count: 5, active: false });
      expect(new World('rayo', 1, seeded(1), mix).setPower).toBe(0);
    }
  });
  it('anillo y brazalete lo refuerzan solo si son iguales', () => {
    const with2 = (rarity: number): ItemRoll[] => [...armor(3), { slot: 'anillo', family: 'cazador', rarity }, { slot: 'brazalete', family: 'cazador', rarity }];
    expect([2, 4, 3].map((r) => setProgress(with2(r))!.full)).toEqual([false, false, true]);
    expect(new World('fuego', 1, seeded(1), with2(3)).setPower).toBeCloseTo(SET_EFFECTS.fuego.value(4) * FULL_SET);
  });
  it('el del Arcano normal da un 15 % de vida y defensa, y cada rango más', () => {
    const arcane = (rarity: number) => armor(rarity).map((i) => ({ ...i, family: 'arcano' as const }));
    expect(setBonus({ family: 'arcano', rarity: 0, full: false })).toMatchObject({ maxHp: 0.15, defense: 0.15 });
    const { stats } = CHARACTERS.rayo;
    const pieces = arcane(0).reduce((n, i) => n + (itemBonus(i, 'rayo').defense ?? 0), 0);
    expect(applyGear(stats, arcane(0), 'rayo').defense).toBeCloseTo((stats.defense + pieces) * 1.15);
    for (const family of ['arcano', 'guardian', 'cazador'] as const) for (let r = 1; r < 6; r++) {
      const now = setBonus({ family, rarity: r, full: false }), before = setBonus({ family, rarity: r - 1, full: false });
      for (const [k, v] of Object.entries(now)) expect(v).toBeGreaterThan(before[k as keyof typeof before]!);
    }
  });

  const arena = (el: Element, gear: ItemRoll[]) => {
    const w = new World(el, 1, seeded(5), gear);
    w.stats.critChance = 0;
    return w;
  };
  const foe = (w: World, x: number, y: number, hp = 1e6) =>
    Object.assign(w.addEnemy({ ...ENEMIES[0], speed: 0, damage: 0 }, false), { x, y, hp, maxHp: hp });
  const run = (w: World, s: number) => {
    const seen: string[] = [];
    for (let i = 0; i < s * 60; i++) { w.step(1 / 60, { x: 0, y: 0 }); seen.push(...w.fx.map((f) => f.t)); w.fx = []; }
    return seen;
  };

  it('Fuego: los que mueren ardiendo estallan', () => {
    expect([[], armor(0)].map((g) => { const w = arena('fuego', g); foe(w, 100, 0, 1); return run(w, 0.8).includes('blast'); })).toEqual([false, true]);
  });
  it('Hielo: lanza una X que atraviesa y congela a toda la fila', () => {
    const lanes = [[], armor(0)].map((g) => {
      const w = arena('hielo', g), near = foe(w, 80, 0), far = [260, 380, 500].map((x) => foe(w, x, 0));
      let cold = 0;
      for (let i = 0; i < 200; i++) { w.step(1 / 60, { x: 0, y: 0 }); cold = Math.max(cold, far.filter((e) => e.frozen > 0).length); }
      expect(near.hp).toBeLessThan(near.maxHp);
      return cold;
    });
    expect(lanes).toEqual([0, 3]);
  });
  it('Luz: lanza haces', () => {
    expect([[], armor(0)].map((g) => { const w = arena('luz', g); foe(w, 200, 0); return run(w, 3).includes('beam'); })).toEqual([false, true]);
  });
  it('Oscuridad: cura al derrotar', () => {
    const [plain, set] = [[], armor(5)].map((g) => { const w = arena('oscuridad', g); w.hp = 50; foe(w, 100, 0, 1); run(w, 0.6); return w.hp; });
    expect(plain).toBe(50);
    expect(set).toBeGreaterThan(50);
  });
  it('Rayo: carga y dispara dos balas rojas que atraviesan a toda la fila', () => {
    const shots = [[], armor(0)].map((g) => {
      const w = arena('rayo', g), row = [120, 260, 400, 520].map((x) => foe(w, x, 0)), hit = new Set();
      let charged = 0, loaded = 0;
      for (let i = 0; i < 60 * 7; i++) {
        w.step(1 / 60, { x: 0, y: 0 });
        loaded = Math.max(loaded, w.loading);
        for (const s of w.shots) if (s.charged) { charged = s.damage; s.hit.forEach((e) => hit.add(e)); }
      }
      return { hit: row.filter((e) => hit.has(e)).length, loaded, charged: charged > 0 };
    });
    expect(shots).toEqual([{ hit: 0, loaded: 0, charged: false }, { hit: 4, loaded: 1, charged: true }]);
  });
});

describe('botín', () => {
  it('un jefe suelta piezas distintas de un mismo conjunto, primero las que faltan', () => {
    const have = new Set(armor(0).slice(0, 4).map(sameItem));
    for (let s = 0; s < 200; s++) {
      const h = rollHoard(seeded(s), 0, (k) => have.has(k), 3);
      expect(new Set(h.map((i) => i.slot)).size).toBe(3);
      expect(new Set(h.map((i) => `${i.family}${i.rarity}`)).size).toBe(1);
      if (h[0].family === 'cazador' && !h[0].rarity) expect(h.slice(0, 2).map((i) => i.slot).sort()).toEqual(['piernas', 'zapatos']);
    }
  });
  it('derrotar a un jefe da equipo al recogerlo', () => {
    const w = new World('luz', 1, seeded(2));
    Object.assign(w.addEnemy(BOSSES[0], true), { x: 60, y: 0, hp: 1 });
    for (let i = 0; i < 180; i++) { w.step(1 / 60, { x: 0, y: 0 }); if (w.state === 'cards') w.choose(w.cards[0].id); }
    expect(w.loot.length).toBeGreaterThan(0);
  });
  it('los jefes tardíos dan mejores rangos y siempre piezas válidas', () => {
    const mean = (luck: number) => { const r = seeded(9); let s = 0; for (let i = 0; i < 4000; i++) s += rollItem(r, luck).rarity; return s / 4000; };
    expect(mean(6)).toBeGreaterThan(mean(0) * 1.3);
    // Con tan poca suerte como en una partida, un divino es una rareza y el XG no sale nunca.
    const r = seeded(4), many = Array.from({ length: 20000 }, () => rollItem(r, 0).rarity);
    expect(many.filter((q) => q >= 3).length / many.length).toBeLessThan(0.03);
    expect(many).not.toContain(XG);
    expect(mean(1e6)).toBeLessThan(5);
  });
});

describe('inventario', () => {
  it('cada pieza es de un solo personaje', () => {
    const d = equip(addItems(sanitize(null), [helm], 'fuego'), 'fuego', 1);
    expect(wearerOf(d, 1)).toBe('fuego');
    expect(equip(d, 'luz', 1)).toBe(d);
    expect([ownedBy(d, 'fuego').length, ownedBy(d, 'luz').length]).toEqual([1, 0]);
    expect(wearerOf(unequip(d, 1), 1)).toBeUndefined();
  });
  it('un guardado antiguo se reparte: lo puesto se queda con quien lo lleva y no se pierde nada', () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, slot: SET_SLOTS[i % 6], family: 'arcano', rarity: i % 3 }));
    const d = sanitize({ items, equipped: { rayo: { arma: 1 }, hielo: { cabeza: 2 } } });
    expect(pieces(d)).toBe(40);
    expect([d.items[0].who, d.items[1].who, d.equipped.rayo.arma, d.equipped.hielo.cabeza]).toEqual(['rayo', 'hielo', 1, 2]);
    const share = ELEMENTS.slice(0, 5).map((e) => ownedBy(d, e).reduce((t, i) => t + i.n, 0));
    expect(Math.max(...share) - Math.min(...share)).toBeLessThanOrEqual(3);
    expect(sanitize(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
  it('al repartir un guardado antiguo arma primero conjuntos completos, uno por personaje', () => {
    const items = [...armor(0), ...armor(1), ...armor(1), ...armor(2)].map((i, n) => ({ ...i, id: n + 1 }));
    const d = sanitize({ items });
    // Solo entre los cinco primeros: entonces no había más.
    expect(ELEMENTS.slice(0, 5).map((e) => readySets(d, e).length).sort()).toEqual([0, 1, 1, 1, 1]);
    expect(ELEMENTS.slice(5).some((e) => ownedBy(d, e).length)).toBe(false);
  });
  it('reconoce los conjuntos completos y los pone de una vez', () => {
    let d = addItems(sanitize(null), [...armor(0), ...armor(1).slice(1), { ...helm, family: 'cazador' }], 'rayo');
    expect(readySets(d, 'rayo').map((s) => [s.rarity, s.worn])).toEqual([[0, false]]);
    d = equipAll(d, 'rayo', readySets(d, 'rayo')[0].ids);
    expect(setProgress(wornBy(d, 'rayo'))).toMatchObject({ active: true, rarity: 0 });
    expect(readySets(d, 'rayo')[0].worn).toBe(true);
    expect(readySets(d, 'luz')).toEqual([]);
  });
  it('no se puede vender algo puesto, y al venderlo da monedas', () => {
    const d = equip(addItems(sanitize(null), [helm], 'fuego'), 'fuego', 1);
    expect(sell(d, 1)).toBe(d);
    const sold = sell(unequip(d, 1), 1);
    expect(sold.items).toEqual([]);
    expect(sold.coins).toBe(sellPrice(helm));
    expect(sell(sold, 1)).toBe(sold);
  });
  it('las iguales comparten casilla hasta 99, y las que pasan se venden a su precio', () => {
    const d = addItems(sanitize(null), Array(STACK_MAX + 2).fill(helm), 'luz');
    expect(d.items).toEqual([{ id: 1, ...helm, who: 'luz', n: STACK_MAX }]);
    expect(d.coins).toBe(2 * sellPrice(helm));
    expect(addItems(d, [helm], 'rayo').items).toHaveLength(2);
  });
  it('con la mochila llena nada se pierde: espera fuera, se puede vender y entra al hacer sitio', () => {
    let d = addItems(sanitize(null), every.slice(0, BAG_BASE + 2), 'luz');
    expect([d.items.length, d.coins, waiting(d, 'luz').map((i) => i.id)]).toEqual([BAG_BASE + 2, 0, [BAG_BASE + 1, BAG_BASE + 2]]);
    expect(equip(d, 'luz', BAG_BASE + 1)).toBe(d);
    expect(waiting(sell(d, BAG_BASE + 2), 'luz')).toHaveLength(1);
    d = sell(d, 3);
    expect(wearerOf(equip(d, 'luz', BAG_BASE + 1), BAG_BASE + 1)).toBe('luz');
  });
  it('la mochila se amplía para todos hasta que cabe todo', () => {
    let d = { ...sanitize(null), coins: BAG_PRICES[0] - 1 };
    expect(buyBag(d)).toBe(d);
    d = buyBag({ ...d, coins: BAG_PRICES[0] });
    expect([d.coins, bagSize(d)]).toEqual([0, BAG_BASE + BAG_STEP]);
    for (let i = 0; i < 20; i++) d = buyBag({ ...d, coins: 1e6 });
    // Caben todas las suyas y, en Tiempo, también las ocho de Chronos.
    expect(bagSize(d)).toBeGreaterThanOrEqual(every.length + SLOTS.length);
    expect(waiting(addItems(d, every, 'hielo'), 'hielo')).toEqual([]);
  });
  it('se venden varias de una vez, nunca la puesta', () => {
    const d = equip(addItems(sanitize(null), Array(5).fill(helm), 'fuego'), 'fuego', 1);
    expect(sell(d, 1, 2)).toMatchObject({ coins: 2 * sellPrice(helm), items: [{ n: 3 }] });
    expect(sell(d, 1, 99)).toMatchObject({ coins: 4 * sellPrice(helm), items: [{ n: 1 }] });
    expect(sell(d, 1, 0)).toBe(d);
  });
  it('un conjunto entero se paga mejor, libera sus casillas y respeta el puesto', () => {
    let d = addItems(sanitize(null), [...armor(1), ...armor(1), ...armor(0)], 'rayo');
    d = equipAll(d, 'rayo', readySets(d, 'rayo')[0].ids);
    const [rare, normal] = readySets(d, 'rayo');
    expect([rare.spare, normal.spare]).toEqual([1, 1]);
    const base = armor(0).reduce((t, i) => t + sellPrice(i), 0), done = sellSet(d, 'rayo', normal);
    expect([done.coins, done.items.length, setWorth(d, normal)]).toEqual([Math.floor(base * SET_SALE), 6, Math.floor(base * SET_SALE)]);
    const last = sellSet(d, 'rayo', rare);
    expect(setProgress(wornBy(last, 'rayo'))).toMatchObject({ active: true, rarity: 1 });
    expect(sellSet(last, 'rayo', readySets(last, 'rayo')[0])).toBe(last);
  });
  it('vende las repetidas dejando una, o todo lo suelto de un rango', () => {
    const d = equip(addItems(sanitize(null), [helm, helm, helm, ...armor(0), ...armor(0)], 'luz'), 'luz', 1);
    expect(sellBulk(d, 'luz').items.map((i) => i.n)).toEqual(Array(7).fill(1));
    expect(sellBulk(d, 'luz', 1)).toMatchObject({ coins: 2 * sellPrice(helm) });
    expect(sellBulk(d, 'luz', 0).items).toHaveLength(1);
    expect(sellBulk(d, 'luz', 5)).toBe(d);
  });
  it('vende solo lo marcado, sin tocar lo puesto ni lo de otros', () => {
    let d = equip(addItems(sanitize(null), [helm, helm, helm, ...armor(2)], 'luz'), 'luz', 1);
    d = addItems(d, [helm], 'fuego');
    const id = (w: Element, i: ItemRoll) => stackOf(d, w, i)!.id, [a, b] = armor(2);
    const done = sellPicked(d, 'luz', new Map([[id('luz', helm), 9], [id('luz', a), 1], [id('luz', b), 0], [id('fuego', helm), 1]]));
    expect(done.coins).toBe(2 * sellPrice(helm) + sellPrice(a));
    expect(wornBy(done, 'luz')).toHaveLength(1);
    expect([stackOf(done, 'luz', helm)!.n, stackOf(done, 'luz', a), stackOf(done, 'luz', b)!.n, stackOf(done, 'fuego', helm)!.n]).toEqual([1, undefined, 1, 1]);
    expect(done.sold).toHaveLength(1);
    expect(rebuy(done, 0)).toMatchObject({ coins: 0 });
    expect(pieces(rebuy(done, 0))).toBe(pieces(d));
    expect(sellPicked(d, 'luz', new Map())).toBe(d);
  });
  it('una venta se puede deshacer por lo mismo, y comprar para revender siempre pierde', () => {
    const d = addItems(sanitize(null), [...armor(4), helm], 'luz'), gone = sellSet(d, 'luz', readySets(d, 'luz')[0]), back = rebuy(gone, 0);
    expect([back.coins, back.sold, pieces(back), readySets(back, 'luz').length]).toEqual([0, [], 7, 1]);
    expect(rebuy({ ...gone, coins: 0 }, 0).items).toHaveLength(1);
    let many = addItems(d, Array(20).fill(helm), 'luz');
    for (let i = 0; i < 9; i++) many = sell(many, stackOf(many, 'luz', helm)!.id);
    expect(many.sold).toHaveLength(SOLD_MAX);
    for (const i of every) expect(sellPrice(i) * SET_SALE).toBeLessThan(price(i));
  });
  it('un guardado con piezas repetidas las junta sin perder ninguna ni quitar lo puesto', () => {
    const items = [helm, helm, helm].map((i, n) => ({ ...i, id: n + 1, who: 'hielo' }));
    const d = sanitize({ items, equipped: { hielo: { cabeza: 3 } } });
    expect([d.items, d.equipped.hielo]).toEqual([[{ id: 1, ...helm, who: 'hielo', n: 3 }], { cabeza: 1 }]);
    expect(sanitize(JSON.parse(JSON.stringify(sell(d, 1))))).toEqual(sell(d, 1));
  });
});

describe('tienda', () => {
  it('compra una vez cada pieza y cobra su precio', () => {
    const d = rich();
    expect(d.stock).toHaveLength(STOCK_SIZE);
    const one = buyItem(d, 0, 'luz');
    expect(one.items).toHaveLength(1);
    expect(one.coins).toBe(100000 - price(d.stock[0].item));
    expect(buyItem(one, 0, 'luz')).toBe(one);
  });
  it('sin monedas no hace nada', () => {
    const d = { ...rich(), coins: 5 };
    expect(buyItem(d, 0, 'luz')).toBe(d);
    expect(buySupply(d, 'pocion')).toBe(d);
    expect(payRestock(d, Math.random)).toBe(d);
  });
  it('los consumibles tienen tope y se gastan', () => {
    let d = rich();
    for (let i = 0; i < 12; i++) d = buySupply(d, 'bomba');
    expect(d.supplies.bomba).toBe(9);
    expect(d.coins).toBe(100000 - 9 * SUPPLY_PRICE.bomba);
    expect(spendSupply(d, 'bomba').supplies.bomba).toBe(8);
    expect(spendSupply(d, 'iman')).toBe(d);
  });
});

describe('consumibles en combate', () => {
  it('no se gastan si no sirven', () => {
    const w = new World('luz', 1, seeded(1));
    expect(w.useSupply('pocion')).toBe(false);
    expect(w.useSupply('bomba')).toBe(false);
    w.hp = 10;
    expect(w.useSupply('pocion')).toBe(true);
    expect(w.hp).toBe(10 + w.stats.maxHp * 0.5);
    expect(w.useSupply('iman')).toBe(false);
  });
});

describe('guardado', () => {
  it('acepta uno de la fase 1 sin perder el progreso', () => {
    const d = sanitize({ coins: 50, bestTime: 90, characters: { luz: { level: 4, xp: 3 } } });
    expect(d).toMatchObject({ coins: 50, items: [], nextId: 1 });
    expect(d.characters.luz).toEqual({ level: 4, xp: 3 });
    for (const e of ELEMENTS) expect(d.equipped[e]).toEqual({});
  });
  it('descarta piezas y equipamientos imposibles', () => {
    const d = sanitize({
      items: [{ id: 3, ...helm }, { id: 3, ...helm }, { id: 4, slot: 'cola' }, { id: 5, ...helm, rarity: 9 }, null],
      equipped: { luz: { cabeza: 3, torso: 3 }, rayo: { cabeza: 3 } }, supplies: { pocion: 99, iman: 'x' }, stock: [{ item: null }],
    });
    expect(d.items).toEqual([{ id: 3, ...helm, who: 'luz', n: 1 }]);
    expect(d.equipped.luz).toEqual({ cabeza: 3 });
    expect(d.equipped.rayo).toEqual({});
    expect(d.supplies).toMatchObject({ pocion: 9, iman: 0, bomba: 0, tomo: 0, escudo: 0 });
    expect(d.stock).toEqual([]);
    expect(d.nextId).toBe(4);
  });
  it('sobrevive a guardar y cargar', () => {
    const d = equip(buyItem(rich(), 2, 'hielo'), 'hielo', 1);
    expect(sanitize(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
});

describe('nombres', () => {
  it('limpia espacios y caracteres raros, y recorta sin partir emojis', () => {
    expect(cleanName('  Ana \n\t María\u0000 ')).toBe('Ana María');
    expect([...cleanName('🔥'.repeat(40))]).toHaveLength(NAME_MAX);
    expect([cleanName(undefined), cleanName(7), cleanName('   ')]).toEqual(['', '', '']);
  });
  it('un guardado antiguo no tiene nombres y conserva el progreso', () => {
    const d = sanitize({ coins: 50 });
    expect([d.coins, d.player, d.names]).toEqual([50, '', {}]);
    expect(heroName(d, 'luz')).toBe('Lancera de Luz');
  });
  it('distingue el personaje sin preguntar del que se quedó con su nombre', () => {
    const d = sanitize(JSON.parse(JSON.stringify({ player: 'Ana', names: { fuego: 'Ignis', hielo: '', rayo: 3 } })));
    expect([d.player, d.names]).toEqual(['Ana', { fuego: 'Ignis', hielo: '' }]);
    expect([heroName(d, 'fuego'), heroName(d, 'hielo')]).toEqual(['Ignis', 'Espadachina de Hielo']);
  });
});

it('la prueba presta todas las piezas, caben y no toca la partida', () => {
  const d = addItems(sanitize({}), [{ slot: 'arma', family: 'arcano', rarity: 2 }], 'agua');
  const mine = equip(d, 'agua', ownedBy(d, 'agua')[0].id), before = JSON.stringify(mine), lent = { ...mine, ...lend(mine, 'agua') };
  expect(ownedBy(lent, 'agua')).toHaveLength(every.length);
  expect(waiting(lent, 'agua')).toHaveLength(0);
  expect(wornBy(lent, 'agua').map(sameItem)).toEqual(['arma:arcano:2']);
  expect(JSON.stringify(mine)).toBe(before);
});

it('el equipo XG de Chronos es solo de Tiempo y triplica sus atributos al completarlo', () => {
  const roll = (slot: (typeof SLOTS)[number]): ItemRoll => ({ slot, family: 'chronos', rarity: XG }), set = SET_SLOTS.map(roll);
  expect(ownedBy({ ...sanitize(null), ...lend(sanitize(null), 'tiempo') }, 'tiempo').filter((i) => i.rarity === XG)).toHaveLength(SLOTS.length);
  expect(ownedBy({ ...sanitize(null), ...lend(sanitize(null), 'agua') }, 'agua').some((i) => i.rarity === XG)).toBe(false);
  const base = CHARACTERS.tiempo.stats, bare = applyGear(base, set.slice(1), 'tiempo'), full = applyGear(base, set, 'tiempo');
  expect(full.critChance).toBe(1);
  expect(bare.critChance).toBeLessThan(1);
  for (const k of ['maxHp', 'attack', 'defense', 'attackSpeed'] as const) expect(full[k]).toBeGreaterThanOrEqual(base[k] * 3);
  // La velocidad se queda en 450, con o sin el conjunto y por mucho nivel que tenga.
  expect(full.moveSpeed).toBe(450);
  expect(applyGear({ ...base, moveSpeed: 900 }, [], 'tiempo').moveSpeed).toBe(450);
  expect(applyGear({ ...base, moveSpeed: 900 }, [], 'luz').moveSpeed).toBe(900);
});
