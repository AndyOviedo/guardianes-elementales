import { CHARACTERS, ELEMENTS, type Element } from '../data/characters';
import { FAMILIES, RARITIES, XG, linesFor, SET_SALE, SET_SLOTS, SLOTS, price, sameItem, rollItem, sellPrice, type Family, type Item, type ItemRoll, type Slot } from './gear';
import { BOONS } from './boons';
import { MAX_LEVEL, addPermXp, type PermProgress } from './progression';
import { BOSS_EVERY } from './waves';
import { STARTERS } from '../story/roster';
import { sanitizeStory, type StorySave } from '../story/progress';

export const SUPPLIES = ['pocion', 'iman', 'bomba', ...BOONS] as const;
export type Supply = (typeof SUPPLIES)[number];
export const SUPPLY_PRICE: Record<Supply, number> = { pocion: 30, iman: 25, bomba: 4000, tomo: 600, frenesi: 800, hierro: 600, amuleto: 900, sello: 1200, escudo: 1500 };
export const SUPPLY_MAX = 9;
/** Casillas de la mochila de cada personaje. Las piezas iguales comparten casilla. */
export const BAG_BASE = 60;
export const BAG_STEP = 12;
/** Precio de cada ampliación, que vale para todos los personajes. Con la última caben todas las piezas distintas. */
export const BAG_PRICES = [1000, 2000, 3500, 5500, 8000, 11000, 15000, 20000];
export const STACK_MAX = 99;
/** Transformaciones que se venden. */
export const FORM_PRICE: Partial<Record<Element, number>> = { hielo: 50000 };
/** Ventas que se pueden deshacer. */
export const SOLD_MAX = 6;
export const STOCK_SIZE = 6;
export const RESTOCK_PRICE = 100;
/** Segundos de partida para que la tienda se renueve gratis. */
export const RESTOCK_AFTER = 60;

export type Equipped = Partial<Record<Slot, number>>;
export interface StockEntry { item: ItemRoll; sold: boolean }

/** Una venta: lo que se dio y lo que se cobró. */
export interface SoldLot { who: Element; coins: number; items: (ItemRoll & { n: number })[] }

export const NAME_MAX = 16;

export interface SaveData {
  /** Nombre de quien juega. Vacío hasta que lo elige la primera vez. */
  player: string;
  /** Nombre propio de cada personaje. Vacío: se quedó con el original. Sin entrada: aún no se ha preguntado. */
  names: Partial<Record<Element, string>>;
  coins: number;
  bestTime: number;
  characters: Record<Element, PermProgress>;
  items: Item[];
  equipped: Record<Element, Equipped>;
  supplies: Record<Supply, number>;
  stock: StockEntry[];
  /** Ampliaciones de mochila compradas. */
  bag: number;
  /** Últimas ventas, la más reciente primero. */
  sold: SoldLot[];
  nextId: number;
  /** Transformaciones compradas, por personaje. Solo valen en Hordas. */
  forms: Element[];
  /** Personajes que ya se pueden usar en Hordas. */
  unlocked: Element[];
  /** Avance del modo Historia, con su propio equipo. */
  story: StorySave<Lent>;
}

export type Store = Pick<Storage, 'getItem' | 'setItem'>;
const KEY = 'guardianes-elementales';

const num = (v: unknown, min: number, max: number, def: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : def;
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const validRoll = (i: any): boolean =>
  SLOTS.includes(i?.slot) && FAMILIES.includes(i?.family) && Number.isInteger(i?.rarity) && !!RARITIES[i.rarity] && i.rarity !== XG;
/** Lo mismo, contando el conjunto exclusivo de cada personaje. */
const validFor = (i: any, who: unknown): boolean => validRoll(i) || (ELEMENTS.includes(who as Element) && SLOTS.includes(i?.slot) && linesFor(who as Element).some((l) => l.family === i.family && l.rarity === i.rarity));

/** Sin caracteres de control ni espacios de más, y con un largo máximo. */
export const cleanName = (v: unknown): string =>
  typeof v === 'string' ? [...v.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, NAME_MAX).join('').trim() : '';

export const heroName = (d: SaveData, who: Element): string => d.names[who] || CHARACTERS[who].title;

/** Reconstruye un guardado válido a partir de cualquier cosa, incluidos los de la fase 1. */
export function sanitize(raw: any): SaveData {
  // Quien ya jugaba antes de que hubiera candados conserva a todos.
  const kept: unknown[] = Array.isArray(raw?.unlocked) ? raw.unlocked : raw ? [...ELEMENTS] : [];
  const { items, equipped, nextId, bag } = basics(raw?.story?.gear);
  return { ...basics(raw), unlocked: ELEMENTS.filter((e) => STARTERS.includes(e) || kept.includes(e)), story: { ...sanitizeStory(raw?.story), gear: { items, equipped, nextId, bag } } };
}

function basics(raw: any): Omit<SaveData, 'unlocked' | 'story'> {
  const items: Item[] = [];
  const ids = new Map<number, Item>();
  for (const i of list(raw?.items).slice(0, 2000)) {
    if (!validFor(i, i?.who) || !Number.isSafeInteger(i.id) || i.id < 1 || ids.has(i.id)) continue;
    // Antes las piezas eran de todos: la que alguien lleva puesta es suya.
    const who = ELEMENTS.includes(i.who) ? i.who : ELEMENTS.find((e) => raw?.equipped?.[e]?.[i.slot] === i.id);
    const item: Item = { id: i.id, slot: i.slot, family: i.family, rarity: i.rarity, who, n: num(i.n, 1, STACK_MAX, 1) };
    ids.set(item.id, item);
    items.push(item);
  }
  share(items);
  const same = stack(items);
  const characters = {} as SaveData['characters'];
  const equipped = {} as SaveData['equipped'];
  const taken = new Set<number>();
  for (const e of ELEMENTS) {
    const c = raw?.characters?.[e];
    characters[e] = addPermXp({ level: num(c?.level, 1, MAX_LEVEL, 1), xp: 0 }, num(c?.xp, 0, 1e9, 0));
    equipped[e] = {};
    for (const slot of SLOTS) {
      const id = same.get(raw?.equipped?.[e]?.[slot]) as number;
      if (ids.get(id)?.slot !== slot || ids.get(id)?.who !== e || taken.has(id)) continue;
      taken.add(id);
      equipped[e][slot] = id;
    }
  }
  const names: SaveData['names'] = {};
  for (const e of ELEMENTS) if (typeof raw?.names?.[e] === 'string') names[e] = cleanName(raw.names[e]);
  const supplies = {} as SaveData['supplies'];
  for (const s of SUPPLIES) supplies[s] = num(raw?.supplies?.[s], 0, SUPPLY_MAX, 0);
  const stock = list(raw?.stock).filter((s) => validRoll(s?.item)).slice(0, STOCK_SIZE)
    .map((s) => ({ item: { slot: s.item.slot, family: s.item.family, rarity: s.item.rarity }, sold: !!s.sold }));
  const sold = list(raw?.sold).filter((l) => ELEMENTS.includes(l?.who) && list(l.items).length && list(l.items).every((i) => validFor(i, l.who))).slice(0, SOLD_MAX)
    .map((l): SoldLot => ({ who: l.who, coins: num(l.coins, 0, 1e12, 0), items: list(l.items).map((i) => ({ slot: i.slot, family: i.family, rarity: i.rarity, n: num(i.n, 1, STACK_MAX, 1) })) }));
  return {
    player: cleanName(raw?.player), names,
    coins: num(raw?.coins, 0, 1e12, 0), bestTime: num(raw?.bestTime, 0, 1e9, 0),
    forms: ELEMENTS.filter((e) => FORM_PRICE[e] && list(raw?.forms).includes(e)),
    characters, items, equipped, supplies, stock, bag: num(raw?.bag, 0, BAG_PRICES.length, 0), sold, nextId: Math.max(0, ...items.map((i) => i.id)) + 1,
  };
}

/** Los que ya existían cuando las piezas no tenían dueño. */
const FIRST = ELEMENTS.slice(0, 5);
/**
 * Reparte las piezas sin dueño (guardados de antes de que fueran de cada personaje). Primero completa
 * conjuntos, empezando por quien tenga menos; el resto va, de mejor a peor, a quien menos tenga de ese hueco.
 */
function share(items: Item[]): void {
  const ELEMENTS = FIRST;
  const free = (slot: Slot, family: Family, rarity: number) => items.find((i) => !i.who && i.slot === slot && i.family === family && i.rarity === rarity);
  const sets = Object.fromEntries(ELEMENTS.map((e) => [e, 0])) as Record<Element, number>;
  for (let rarity = RARITIES.length - 1; rarity >= 0; rarity--) for (const family of FAMILIES) {
    for (;;) {
      const lacks = (e: Element) => SET_SLOTS.filter((slot) => !items.some((i) => i.who === e && i.slot === slot && i.family === family && i.rarity === rarity));
      const to = ELEMENTS.map((e) => ({ e, need: lacks(e) }))
        .filter(({ need }) => need.length && need.every((slot) => free(slot, family, rarity)))
        .sort((a, b) => sets[a.e] - sets[b.e] || a.need.length - b.need.length)[0];
      if (!to) break;
      for (const slot of to.need) free(slot, family, rarity)!.who = to.e;
      sets[to.e]++;
    }
  }
  const has = (e: Element, slot?: Slot) => items.filter((i) => i.who === e && (!slot || i.slot === slot)).length;
  for (const i of items.filter((x) => !x.who).sort((a, b) => b.rarity - a.rarity || a.id - b.id)) {
    i.who = [...ELEMENTS].sort((a, b) => has(a, i.slot) - has(b, i.slot) || has(a) - has(b))[0];
  }
}

/** Junta en una casilla las piezas iguales de cada personaje. Devuelve en qué casilla quedó cada una. */
function stack(items: Item[]): Map<number, number> {
  const first = new Map<string, Item>(), into = new Map<number, number>();
  for (const i of items.splice(0)) {
    const key = `${i.who}:${sameItem(i)}`, to = first.get(key);
    if (to) to.n = Math.min(STACK_MAX, to.n + i.n);
    else { first.set(key, i); items.push(i); }
    into.set(i.id, (to ?? i).id);
  }
  return into;
}

export function loadSave(store: Store): SaveData {
  try {
    return sanitize(JSON.parse(store.getItem(KEY) ?? 'null'));
  } catch {
    return sanitize(null);
  }
}

/** Devuelve false si el navegador no deja guardar. */
export function writeSave(store: Store, data: SaveData): boolean {
  try {
    store.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** La casilla en la que `who` guarda piezas como esta. */
export const stackOf = (d: SaveData, who: Element, i: ItemRoll): Item | undefined =>
  d.items.find((x) => x.who === who && x.slot === i.slot && x.family === i.family && x.rarity === i.rarity);

/**
 * Da piezas a `who`. Las iguales se suman a su casilla, y solo a partir de 99 se venden, a su precio.
 * Si no quedan casillas la pieza no se pierde: espera fuera de la mochila (`waiting`).
 */
export function addItems(d: SaveData, rolls: ItemRoll[], who: Element): SaveData {
  for (const { slot, family, rarity } of rolls) {
    const has = stackOf(d, who, { slot, family, rarity });
    if (!has) d = { ...d, items: [...d.items, { id: d.nextId, slot, family, rarity, who, n: 1 }], nextId: d.nextId + 1 };
    else if (has.n < STACK_MAX) d = { ...d, items: d.items.map((i) => (i === has ? { ...i, n: i.n + 1 } : i)) };
    else d = { ...d, coins: d.coins + sellPrice(has) };
  }
  return d;
}

/** Todas las casillas de un personaje, puestas o no, dentro o fuera de la mochila. */
export const ownedBy = (d: SaveData, who: Element): Item[] => d.items.filter((i) => i.who === who);

export const bagSize = (d: SaveData): number => BAG_BASE + BAG_STEP * d.bag;
/** Lo que no cabe: se puede vender, y entra solo en cuanto hay sitio. Lo puesto siempre cabe. */
export function waiting(d: SaveData, who: Element): Item[] {
  const worn = (i: Item) => Number(d.equipped[who][i.slot] === i.id);
  return ownedBy(d, who).sort((a, b) => worn(b) - worn(a) || a.id - b.id).slice(bagSize(d));
}
export const canHold = (d: SaveData, who: Element, i: ItemRoll): boolean => {
  const has = stackOf(d, who, i);
  return has ? has.n < STACK_MAX : ownedBy(d, who).length < bagSize(d);
};

export function bank(data: SaveData, who: Element, xp: number, coins: number, time: number, loot: ItemRoll[] = []): SaveData {
  return addItems({
    ...data,
    coins: data.coins + coins,
    bestTime: Math.max(data.bestTime, Math.floor(time)),
    characters: { ...data.characters, [who]: addPermXp(data.characters[who], xp) },
  }, loot, who);
}

// --- Equipo -------------------------------------------------------------------
// Las operaciones que no se pueden hacer devuelven el mismo guardado, sin cambios.

export const wearerOf = (d: SaveData, id: number): Element | undefined =>
  ELEMENTS.find((e) => Object.values(d.equipped[e]).includes(id));

export const wornBy = (d: SaveData, who: Element): Item[] =>
  d.items.filter((i) => d.equipped[who][i.slot] === i.id);

export function unequip(d: SaveData, id: number): SaveData {
  const who = wearerOf(d, id);
  if (!who) return d;
  const mine = Object.fromEntries(Object.entries(d.equipped[who]).filter(([, v]) => v !== id));
  return { ...d, equipped: { ...d.equipped, [who]: mine } };
}

export function equip(d: SaveData, who: Element, id: number): SaveData {
  const item = d.items.find((i) => i.id === id);
  if (item?.who !== who || waiting(d, who).includes(item)) return d;
  return { ...d, equipped: { ...d.equipped, [who]: { ...d.equipped[who], [item.slot]: id } } };
}

export interface ReadySet {
  family: Family;
  rarity: number;
  ids: number[];
  worn: boolean;
  /** Alguna pieza está fuera de la mochila. */
  outside: boolean;
  /** Conjuntos enteros que se pueden vender sin tocar lo puesto. */
  spare: number;
}
/** Conjuntos que `who` ya tiene completos, del mejor al peor. Incluye su anillo y su brazalete si los hay. */
export function readySets(d: SaveData, who: Element): ReadySet[] {
  const mine = ownedBy(d, who), out: ReadySet[] = [], away = waiting(d, who);
  for (const { family, rarity } of linesFor(who)) {
    const pick = SLOTS.flatMap((s) => mine.find((i) => i.slot === s && i.family === family && i.rarity === rarity) ?? []);
    const six = pick.filter((i) => SET_SLOTS.includes(i.slot));
    if (six.length < SET_SLOTS.length) continue;
    out.push({
      family, rarity, ids: pick.map((i) => i.id), worn: pick.every((i) => d.equipped[who][i.slot] === i.id),
      outside: pick.some((i) => away.includes(i)), spare: Math.min(...six.map((i) => spareOf(d, i))),
    });
  }
  return out;
}
export const equipAll = (d: SaveData, who: Element, ids: number[]): SaveData => ids.reduce((s, id) => equip(s, who, id), d);

// --- Venta --------------------------------------------------------------------

/** Las que se pueden vender de una casilla: todas menos la puesta. */
export const spareOf = (d: SaveData, i: Item): number => i.n - Number(d.equipped[i.who][i.slot] === i.id);

/** Equipo prestado de la prueba: `who` tiene todas las piezas que existen y lleva unas iguales a las suyas. No se guarda nunca. */
export type Lent = Pick<SaveData, 'items' | 'equipped' | 'nextId' | 'bag'>;
export function lend(d: SaveData, who: Element): Lent {
  let id = 0;
  const items = linesFor(who).flatMap(({ family, rarity }) => SLOTS.map((slot): Item => ({ id: ++id, slot, family, rarity, who, n: 1 })));
  const mine: Equipped = {};
  for (const w of wornBy(d, who)) mine[w.slot] = items.find((i) => sameItem(i) === sameItem(w))!.id;
  const equipped = Object.fromEntries(ELEMENTS.map((e) => [e, e === who ? mine : {}])) as SaveData['equipped'];
  return { items, equipped, nextId: id + 1, bag: BAG_PRICES.length };
}

export interface Lot { item: Item; n: number }
const worth = (lots: Lot[], bonus: number): number => Math.floor(lots.reduce((t, { item, n }) => t + sellPrice(item) * n, 0) * bonus);

function sellLots(d: SaveData, who: Element, lots: Lot[], bonus = 1): SaveData {
  const out = new Map(lots.map(({ item, n }) => [item.id, Math.min(n, spareOf(d, item))] as const).filter(([, n]) => n > 0));
  if (!out.size) return d;
  const gone = d.items.filter((i) => out.has(i.id)).map((item) => ({ item, n: out.get(item.id)! }));
  const coins = worth(gone, bonus);
  return {
    ...d, coins: d.coins + coins,
    items: d.items.flatMap((i) => { const n = i.n - (out.get(i.id) ?? 0); return n > 0 ? n === i.n ? i : { ...i, n } : []; }),
    sold: [{ who, coins, items: gone.map(({ item: { slot, family, rarity }, n }) => ({ slot, family, rarity, n })) }, ...d.sold].slice(0, SOLD_MAX),
  };
}

export function sell(d: SaveData, id: number, n = 1): SaveData {
  const item = d.items.find((i) => i.id === id);
  return item ? sellLots(d, item.who, [{ item, n }]) : d;
}

/** Piezas de `times` conjuntos iguales; el anillo y el brazalete, si sobran. */
export const setLots = (d: SaveData, s: ReadySet, times = 1): Lot[] =>
  d.items.filter((i) => s.ids.includes(i.id)).map((item) => ({ item, n: Math.min(times, s.spare, spareOf(d, item)) })).filter((l) => l.n > 0);
export const setWorth = (d: SaveData, s: ReadySet, times = 1): number => worth(setLots(d, s, times), SET_SALE);
export const sellSet = (d: SaveData, who: Element, s: ReadySet, times = 1): SaveData => (s.spare < 1 ? d : sellLots(d, who, setLots(d, s, times), SET_SALE));

/** Las repetidas: deja una de cada. Con `rarity`, todo lo suelto de ese rango. */
export const bulkLots = (d: SaveData, who: Element, rarity?: number): Lot[] => ownedBy(d, who)
  .filter((i) => rarity === undefined || i.rarity === rarity)
  .map((item) => ({ item, n: rarity === undefined ? item.n - 1 : spareOf(d, item) })).filter((l) => l.n > 0);
export const lotsWorth = (lots: Lot[]): number => worth(lots, 1);
export const sellBulk = (d: SaveData, who: Element, rarity?: number): SaveData => sellLots(d, who, bulkLots(d, who, rarity));

/** Lo marcado una a una: cuántas de cada pieza. Nunca más de las sueltas ni piezas de otro personaje. */
export const pickedLots = (d: SaveData, who: Element, picks: ReadonlyMap<number, number>): Lot[] => ownedBy(d, who)
  .map((item) => ({ item, n: Math.min(picks.get(item.id) ?? 0, spareOf(d, item)) })).filter((l) => l.n > 0);
export const sellPicked = (d: SaveData, who: Element, picks: ReadonlyMap<number, number>): SaveData => sellLots(d, who, pickedLots(d, who, picks));

/** Deshace una venta por lo mismo que se cobró. */
export function rebuy(d: SaveData, index: number): SaveData {
  const lot = d.sold[index];
  if (!lot || d.coins < lot.coins) return d;
  const back = lot.items.flatMap((i) => Array.from({ length: i.n }, () => i));
  return addItems({ ...d, coins: d.coins - lot.coins, sold: d.sold.filter((l) => l !== lot) }, back, lot.who);
}

// --- Tienda -------------------------------------------------------------------

export function restock(d: SaveData, rng: () => number): SaveData {
  const luck = d.bestTime / BOSS_EVERY;
  return { ...d, stock: Array.from({ length: STOCK_SIZE }, () => ({ item: rollItem(rng, luck), sold: false })) };
}

export function payRestock(d: SaveData, rng: () => number): SaveData {
  return d.coins < RESTOCK_PRICE ? d : restock({ ...d, coins: d.coins - RESTOCK_PRICE }, rng);
}

export function buyItem(d: SaveData, index: number, who: Element): SaveData {
  const entry = d.stock[index];
  if (!entry || entry.sold || d.coins < price(entry.item) || !canHold(d, who, entry.item)) return d;
  const stock = d.stock.map((s, i) => (i === index ? { ...s, sold: true } : s));
  return addItems({ ...d, stock, coins: d.coins - price(entry.item) }, [entry.item], who);
}

/** Transformación que llega tras el especial. */
export const buyForm = (d: SaveData, who: Element): SaveData => {
  const cost = FORM_PRICE[who];
  return !cost || d.forms.includes(who) || d.coins < cost ? d : { ...d, coins: d.coins - cost, forms: [...d.forms, who] };
};
export function buyBag(d: SaveData): SaveData {
  const cost = BAG_PRICES[d.bag];
  return cost === undefined || d.coins < cost ? d : { ...d, coins: d.coins - cost, bag: d.bag + 1 };
}

export function buySupply(d: SaveData, s: Supply): SaveData {
  if (d.coins < SUPPLY_PRICE[s] || d.supplies[s] >= SUPPLY_MAX) return d;
  return { ...d, coins: d.coins - SUPPLY_PRICE[s], supplies: { ...d.supplies, [s]: d.supplies[s] + 1 } };
}

export function spendSupply(d: SaveData, s: Supply): SaveData {
  return d.supplies[s] < 1 ? d : { ...d, supplies: { ...d.supplies, [s]: d.supplies[s] - 1 } };
}
