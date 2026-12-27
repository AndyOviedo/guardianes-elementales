import type { Biome } from '../data/biomes';
import { BOSSES, ENEMIES, type EnemyType } from '../data/enemies';

export const BOSS_EVERY = 120;
export const MAX_ENEMIES = 320;

/** Monstruos por segundo. */
export const spawnRate = (t: number): number => Math.min(14, 1.3 + (t / 60) * 0.95);

export const hpScale = (t: number): number => 1 + 0.32 * (t / 60) + 0.1 * (t / 60) ** 2 + 0.075 * (t / 60) ** 3;
export const damageScale = (t: number): number => 1 + 0.1 * (t / 60) + 0.045 * (t / 60) ** 2 + 0.012 * (t / 60) ** 3;
export const xpScale = (t: number): number => 1 + 0.12 * (t / 60);

/** Los monstruos propios del bioma salen mucho más. */
export function pickEnemy(t: number, rng: () => number, biome?: Biome): EnemyType {
  const pool = ENEMIES.filter((e) => t >= e.from);
  const weight = (e: EnemyType) => e.weight * (biome?.monsters.includes(e.id) ? 4 : 1);
  let r = rng() * pool.reduce((s, e) => s + weight(e), 0);
  return pool.find((e) => (r -= weight(e)) < 0) ?? pool[0];
}

/** `n` empieza en 0: el primer jefe sale a los 2 minutos. */
export const bossFor = (n: number): EnemyType => BOSSES[n % BOSSES.length];
