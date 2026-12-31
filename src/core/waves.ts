import type { Biome } from '../data/biomes';
import { BOSSES, ENEMIES, LORDS, type EnemyType } from '../data/enemies';

export const BOSS_EVERY = 120;
export const MAX_ENEMIES = 320;

/** Cada cuántos jefes sale uno de dominio, el doble de fuerte. */
export const LORD_EVERY = 3;
/** Lo que multiplica a un jefe ser de dominio. */
export const LORD = { hp: 3.5, damage: 2, size: 1.3, xp: 2.5 };

/** Horda multiplicada por los jefes ya superados: el primero la aumenta de golpe y los demás, poco a poco. */
export const pressure = (beaten: number): number => (beaten > 0 ? Math.min(1.8, 1.25 + 0.06 * (beaten - 1)) : 1);
/** Monstruos por segundo. */
export const spawnRate = (t: number, beaten = 0): number => Math.min(14, 1.3 + (t / 60) * 0.95) * pressure(beaten);

/**
 * Monstruos que debe haber vivos como mínimo. A quien los elimina al instante le llegan refuerzos;
 * a quien ya va apurado no le cambia nada, porque tiene más que estos encima.
 */
export const crowd = (t: number, beaten = 0): number => (beaten > 0 ? Math.min(240, Math.max(14 + (t / 60 - 2) * 8, (t / 60 - 10) * 20 + 60)) : 0);
/** Refuerzos por segundo cuando faltan `missing` monstruos. */
export const refill = (missing: number): number => Math.max(0, Math.min(55, missing * 0.9));

/** Vida y daño de los monstruos normales respecto a los de su ficha. Los jefes no lo usan. */
export const HORDE = 0.75;

/** Desde el minuto 13 la vida crece además en proporción, como el poder de quien juega. */
const late = (t: number): number => 1.33 ** Math.max(0, t / 60 - 13);
/** La experiencia también crece con el tiempo: desde el minuto 7 la horda aguanta algo más, para que subir más niveles no lo haga todo fácil. */
const grown = (t: number): number => 1 + 0.12 * Math.max(0, t / 60 - 7);
/** Los jefes crecen menos, para que no se hagan eternos. */
export const hpScale = (t: number, boss = false): number => (1 + 0.32 * (t / 60) + 0.1 * (t / 60) ** 2 + 0.075 * (t / 60) ** 3) * late(t) ** (boss ? 0.6 : 1) * (boss ? 1 : grown(t));
export const damageScale = (t: number): number => 1 + 0.1 * (t / 60) + 0.045 * (t / 60) ** 2 + 0.012 * (t / 60) ** 3;
/** Desde el minuto 5 crece más deprisa, porque cada nivel pide mucho más. Con más monstruos cada uno da menos: la horda es más difícil, pero no hace subir más deprisa. */
export const xpScale = (t: number, beaten = 0): number => (1 + 0.07 * (t / 60)) * (1 + 0.05 * Math.max(0, t / 60 - 5)) / pressure(beaten);

/** Lo que multiplica la experiencia cada color de orbe: verde, azul y dorado. */
export const ORB = [1, 2.5, 6];
/** Color del orbe que suelta un monstruo. Los azules y los dorados salen cada vez más con el tiempo. */
export function orbTier(t: number, roll: number): 0 | 1 | 2 {
  const m = t / 60, gold = Math.min(0.16, Math.max(0, 0.016 * (m - 2))), blue = Math.min(0.4, 0.05 + 0.035 * m);
  return roll < gold ? 2 : roll < gold + blue ? 1 : 0;
}

/** Los monstruos propios del bioma salen mucho más. */
export function pickEnemy(t: number, rng: () => number, biome?: Biome): EnemyType {
  const pool = ENEMIES.filter((e) => t >= e.from);
  const weight = (e: EnemyType) => e.weight * (biome?.monsters.includes(e.id) ? 4 : 1);
  let r = rng() * pool.reduce((s, e) => s + weight(e), 0);
  return pool.find((e) => (r -= weight(e)) < 0) ?? pool[0];
}

/** Lo que multiplica la ficha de un jefe según el puesto en que sale; desde el séptimo ya solo crece con el tiempo. */
const RANKS = [
  { hp: 0.75, damage: 0.8, xp: 0.4 }, { hp: 0.85, damage: 0.96, xp: 0.67 }, { hp: 1.05, damage: 1, xp: 1 },
  { hp: 1.4, damage: 1.12, xp: 1.4 }, { hp: 1.4, damage: 1.08, xp: 1.47 }, { hp: 1.45, damage: 1.12, xp: 1.53 },
  { hp: 1.15, damage: 1.02, xp: 1.08 },
];
/** En qué orden salen los jefes de una partida. */
export interface BossPlan { bosses: EnemyType[]; lords: EnemyType[] }
export const PLAN: BossPlan = { bosses: BOSSES, lords: LORDS };
const mixed = <T>(list: T[], rng: () => number): T[] => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const mixPlan = (rng: () => number): BossPlan => ({ bosses: mixed(BOSSES, rng), lords: mixed(LORDS, rng) });

/** `n` empieza en 0: el primer jefe sale a los 2 minutos y cada tercero es de dominio. */
export const isLord = (n: number): boolean => (n + 1) % LORD_EVERY === 0;
export function bossFor(n: number, plan = PLAN): EnemyType {
  const before = Math.floor(n / LORD_EVERY), list = isLord(n) ? plan.lords : plan.bosses;
  const type = list[(isLord(n) ? before : n - before) % list.length], rank = RANKS[Math.min(n, RANKS.length - 1)];
  return { ...type, hp: type.hp * rank.hp, damage: type.damage * rank.damage, xp: type.xp * rank.xp };
}
