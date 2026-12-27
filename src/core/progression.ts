import type { Character, Stats } from '../data/characters';

export const MAX_LEVEL = 1000;

/** Experiencia para pasar del nivel de partida `level` al siguiente. */
export const runXpToNext = (level: number): number => Math.floor(5 + 4 * (level - 1) + 0.06 * (level - 1) ** 2);

/** Experiencia para pasar del nivel permanente `level` al siguiente. */
export const permXpToNext = (level: number): number => 30 + 3 * level;

export interface PermProgress { level: number; xp: number }

export function addPermXp(p: PermProgress, amount: number): PermProgress {
  let { level, xp } = p;
  xp += amount;
  while (level < MAX_LEVEL && xp >= permXpToNext(level)) {
    xp -= permXpToNext(level);
    level++;
  }
  return { level, xp: level >= MAX_LEVEL ? 0 : xp };
}

/** Cada nivel permanente suma 0,5 % de vida y ataque, y 0,02 de defensa. */
export function baseStats(c: Character, permLevel: number): Stats {
  const n = permLevel - 1;
  return {
    ...c.stats,
    maxHp: Math.round(c.stats.maxHp * (1 + 0.005 * n)),
    attack: c.stats.attack * (1 + 0.005 * n),
    defense: c.stats.defense + 0.02 * n,
  };
}

export const mitigate = (raw: number, defense: number): number => Math.max(1, (raw * 50) / (50 + defense));
