import type { Element, Stats } from '../data/characters';

export const RARITIES = [
  { id: 'normal', name: 'Normal', color: 0xb8bfd6, power: 1, price: 60, weight: 60 },
  { id: 'raro', name: 'Raro', color: 0x4fa8ff, power: 1.6, price: 180, weight: 26 },
  { id: 'epico', name: 'Épico', color: 0xb06bff, power: 2.4, price: 500, weight: 10 },
  { id: 'legendario', name: 'Legendario', color: 0xffab2e, power: 3.6, price: 1600, weight: 3 },
  { id: 'unico', name: 'Único', color: 0xff4f6d, power: 5.2, price: 4500, weight: 0.8 },
  { id: 'divino', name: 'Divino', color: 0xfff3c2, power: 7.5, price: 14000, weight: 0.2 },
] as const;

export const SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos', 'anillo', 'brazalete'] as const;
export type Slot = (typeof SLOTS)[number];
/** Las que forman conjunto. El anillo y el brazalete lo refuerzan. */
export const SET_SLOTS: Slot[] = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos'];

export const FAMILIES = ['guardian', 'cazador', 'arcano'] as const;
export type Family = (typeof FAMILIES)[number];

export interface Item {
  id: number;
  slot: Slot;
  family: Family;
  /** Índice en RARITIES, de 0 a 5. */
  rarity: number;
  /** El único personaje que puede usarla. */
  who: Element;
  /** Cuántas iguales hay en la casilla, contando la puesta. */
  n: number;
}
export type ItemRoll = Omit<Item, 'id' | 'who' | 'n'>;

type StatKey = 'maxHp' | 'attack' | 'defense' | 'moveSpeed' | 'attackSpeed' | 'critChance' | 'critDamage';
/** Suma directa en defensa y críticos; proporción (0,05 = 5 %) en el resto. */
export type Bonus = Partial<Record<StatKey, number>>;
const FLAT: StatKey[] = ['defense', 'critChance', 'critDamage'];

const SLOT_BONUS: Record<Exclude<Slot, 'anillo' | 'brazalete'>, Bonus> = {
  arma: { attack: 0.06 },
  cabeza: { critChance: 0.01 },
  torso: { maxHp: 0.05 },
  brazos: { attackSpeed: 0.02 },
  piernas: { defense: 1 },
  zapatos: { moveSpeed: 0.012 },
};
const FAMILY_BONUS: Record<Family, Bonus> = {
  guardian: { maxHp: 0.02 },
  cazador: { critDamage: 0.03 },
  arcano: { attack: 0.015 },
};
/** Los accesorios se adaptan a quien los lleva. */
const AFFINITY: Record<Element, Record<'anillo' | 'brazalete', Bonus>> = {
  fuego: { anillo: { attack: 0.03 }, brazalete: { defense: 1 } },
  hielo: { anillo: { critChance: 0.012 }, brazalete: { attackSpeed: 0.015 } },
  luz: { anillo: { attackSpeed: 0.02 }, brazalete: { critChance: 0.01 } },
  oscuridad: { anillo: { critDamage: 0.04 }, brazalete: { maxHp: 0.04 } },
  rayo: { anillo: { critDamage: 0.04 }, brazalete: { moveSpeed: 0.01 } },
  agua: { anillo: { attack: 0.03 }, brazalete: { maxHp: 0.04 } },
  viento: { anillo: { attackSpeed: 0.02 }, brazalete: { moveSpeed: 0.01 } },
  tierra: { anillo: { maxHp: 0.04 }, brazalete: { defense: 1 } },
  tiempo: { anillo: { critChance: 0.012 }, brazalete: { attackSpeed: 0.015 } },
};

function addInto(total: Bonus, b: Bonus, k: number): void {
  for (const [key, v] of Object.entries(b) as [StatKey, number][]) total[key] = (total[key] ?? 0) + v * k;
}

export function itemBonus(item: ItemRoll, wearer: Element): Bonus {
  const total: Bonus = {};
  const own = item.slot === 'anillo' || item.slot === 'brazalete' ? AFFINITY[wearer][item.slot] : SLOT_BONUS[item.slot];
  addInto(total, own, RARITIES[item.rarity].power);
  addInto(total, FAMILY_BONUS[item.family], RARITIES[item.rarity].power);
  return total;
}

export function applyGear(stats: Stats, items: ItemRoll[], wearer: Element): Stats {
  const total: Bonus = {};
  for (const i of items) addInto(total, itemBonus(i, wearer), 1);
  const out = { ...stats };
  const set = setProgress(items);
  for (const [key, v] of Object.entries(total) as [StatKey, number][]) out[key] = FLAT.includes(key) ? out[key] + v : out[key] * (1 + v);
  if (set?.active) {
    // Aquí la defensa también es proporción: sube sobre la que ya tiene.
    for (const [key, v] of Object.entries(setBonus(set)) as [StatKey, number][]) out[key] = key === 'critDamage' ? out[key] + v : out[key] * (1 + v);
  }
  out.maxHp = Math.round(out.maxHp);
  out.critChance = Math.min(1, out.critChance);
  return out;
}

// --- Conjuntos ----------------------------------------------------------------

export interface SetProgress {
  family: Family;
  rarity: number;
  /** Piezas puestas de esa clase y ese rango, de las 6. */
  count: number;
  active: boolean;
  /** También el anillo y el brazalete son de esa clase y ese rango. */
  full: boolean;
}

/** Las 6 piezas deben ser de la misma clase y del mismo rango. Con mezcla, dice cuál está más cerca. */
export function setProgress(items: ItemRoll[]): SetProgress | undefined {
  let best: SetProgress | undefined;
  for (const { family, rarity } of items) {
    const has = (s: Slot) => items.some((i) => i.slot === s && i.family === family && i.rarity === rarity);
    const count = SET_SLOTS.filter(has).length;
    if (!count || (best && (count < best.count || (count === best.count && rarity <= best.rarity)))) continue;
    const active = count === SET_SLOTS.length;
    best = { family, rarity, count, active, full: active && has('anillo') && has('brazalete') };
  }
  return best;
}

/** Lo que multiplica cada conjunto, de normal a divino. Todos dan vida, defensa y ataque... */
export const SET_VITALITY = [0.15, 0.25, 0.4, 0.65, 1, 1.6];
export const SET_ATTACK = [0.1, 0.22, 0.4, 0.7, 1.1, 2];
/** ...y además lo propio de su clase. */
const SET_ACCENT = [0.05, 0.08, 0.12, 0.18, 0.26, 0.4];
/** Con el anillo y el brazalete, el conjunto da un cuarto más. */
export const FULL_SET = 1.25;
export function setBonus({ family, rarity, full }: Pick<SetProgress, 'family' | 'rarity' | 'full'>): Bonus {
  const total: Bonus = {}, k = full ? FULL_SET : 1, extra = SET_ACCENT[rarity];
  addInto(total, { maxHp: SET_VITALITY[rarity], defense: SET_VITALITY[rarity], attack: SET_ATTACK[rarity] }, k);
  addInto(total, family === 'guardian' ? { maxHp: extra, defense: extra } : family === 'cazador' ? { critDamage: extra * 1.5 } : { attackSpeed: extra }, k);
  return total;
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}`.replace('.', ',');

/** `value(rank)`, con rank de 1 (normal) a 6 (divino), es la fuerza del efecto. */
export const SET_EFFECTS: Record<Element, { name: string; value: (rank: number) => number; text: (rank: number) => string }> = {
  fuego: { name: 'Corazón de volcán', value: (r) => 0.3 + 0.3 * r, text: (r) => `Los enemigos que mueren ardiendo estallan con el ${pct(0.3 + 0.3 * r)} % de tu ataque.` },
  hielo: { name: 'Invierno eterno', value: (r) => 1.5 + 0.75 * r, text: (r) => `Cada 5 ataques lanzas un tajo helado en X que congela a todos a su paso, con el ${pct(1.5 + 0.75 * r)} % de tu ataque.` },
  luz: { name: 'Bendición del alba', value: (r) => 1 + r, text: (r) => `Cada 6 disparos lanzas un haz sagrado con el ${pct(1 + r)} % de tu ataque.` },
  oscuridad: { name: 'Pacto de sangre', value: (r) => 0.25 + 0.25 * r, text: (r) => `Cada enemigo derrotado te cura un poco y estalla en sombras con el ${pct(0.25 + 0.25 * r)} % de tu ataque.` },
  rayo: { name: 'Velocidad de la luz', value: (r) => 1 / (6 - 0.7 * r), text: (r) => `Cada ${(6 - 0.7 * r).toLocaleString('es')} s cargas dos balas rojas gigantes que atraviesan a todos y hacen un 38 % más de daño.` },
  agua: { name: 'Corriente abisal', value: (r) => 1.4 + 0.7 * r, text: (r) => `Cada 4 estocadas lanzas una ola gigante que atraviesa a todos con el ${pct(1.4 + 0.7 * r)} % de tu ataque.` },
  viento: { name: 'Aliento del cielo', value: (r) => 0.5 + 0.28 * r, text: (r) => `Cada 6 ataques lanzas un tornado que avanza y golpea varias veces con el ${pct(0.5 + 0.28 * r)} % de tu ataque.` },
  tierra: { name: 'Corazón de la montaña', value: (r) => 1 + 0.6 * r, text: (r) => `Cada 4 golpes la tierra tiembla a tu alrededor con el ${pct(1 + 0.6 * r)} % de tu ataque.` },
  tiempo: { name: 'Paradoja', value: (r) => 0.7 + 0.42 * r, text: (r) => `Cada 5 ataques lanzas cinco dagas arcoíris que atraviesan a todos, cada una con el ${pct(0.7 + 0.42 * r)} % de tu ataque. A quien golpean lo dejan 3 s atrapado en el tiempo lento.` },
};

// --- Botín --------------------------------------------------------------------

/** `luck` sube con el número de jefe: favorece los rangos altos. `common` menor que 1 los hace más escasos. */
export function rollItem(rng: () => number, luck: number, common = 1): ItemRoll {
  const weights = RARITIES.map((r, i) => r.weight * (common * (1 + 0.2 * Math.min(luck, 10))) ** i);
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  const rarity = weights.findIndex((w) => (roll -= w) < 0);
  return {
    slot: SLOTS[Math.floor(rng() * SLOTS.length)],
    family: FAMILIES[Math.floor(rng() * FAMILIES.length)],
    rarity: Math.max(0, rarity),
  };
}

/** Botín de un jefe: piezas distintas de una misma clase y rango, mejor si le faltan a quien juega. */
export function rollHoard(rng: () => number, luck: number, owned: (key: string) => boolean, count: number, common = 1): ItemRoll[] {
  let { family, rarity } = rollItem(rng, luck, common);
  const missing = (f: Family) => SET_SLOTS.filter((slot) => !owned(sameItem({ slot, family: f, rarity })));
  // A menudo sigue con el conjunto que ya está empezado.
  const begun = FAMILIES.filter((f) => missing(f).length > 0 && missing(f).length < SET_SLOTS.length).sort((a, b) => missing(a).length - missing(b).length)[0];
  if (begun && rng() < 0.7) family = begun;
  const mixed = (list: Slot[]) => list.map((slot) => ({ slot, r: rng() })).sort((a, b) => a.r - b.r).map((x) => x.slot);
  const wanted = mixed(missing(family)), rest = mixed(SLOTS.filter((x) => !wanted.includes(x)));
  return [...wanted, ...rest].slice(0, count).map((slot) => ({ slot, family, rarity }));
}

/** El arma y los accesorios valen más que el resto. */
const SLOT_VALUE: Partial<Record<Slot, number>> = { arma: 1.5, anillo: 1.2, brazalete: 1.2 };
/** La tienda recompra a mitad de precio, como en la mayoría de juegos de rol. */
export const RESALE = 0.5;
/** Un conjunto completo se paga mejor que sus piezas sueltas. Sigue por debajo del precio de compra. */
export const SET_SALE = 1.25;
export const price = (i: ItemRoll): number => Math.round(RARITIES[i.rarity].price * (SLOT_VALUE[i.slot] ?? 1));
export const sellPrice = (i: ItemRoll): number => Math.floor(price(i) * RESALE);
export const sameItem = (i: ItemRoll): string => `${i.slot}:${i.family}:${i.rarity}`;
