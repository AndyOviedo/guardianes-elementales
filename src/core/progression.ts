import type { Character, Stats } from '../data/characters';

export const MAX_LEVEL = 1000;

/** Experiencia para pasar del nivel de partida `level` al siguiente. Crece más que la que dan los monstruos: cada nivel pide más bajas que el anterior. */
export const runXpToNext = (level: number): number => Math.floor(5 + 5 * (level - 1) + 0.32 * (level - 1) ** 2);

/** Experiencia para pasar del nivel permanente `level` al siguiente. */
export const permXpToNext = (level: number): number => Math.floor(30 + 5 * level + 0.02 * level ** 2);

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

/** El ataque especial sube un nivel cada 10 del personaje: nivel 2 al llegar a 10, y 101 al llegar a 1000. */
export const SPECIAL_EVERY = 10;
export const specialLevel = (permLevel: number): number => 1 + Math.floor(permLevel / SPECIAL_EVERY);
/** Cuánto multiplica su daño: un 5 % más por nivel, aparte de lo que ya sube el ataque. */
export const specialPower = (level: number): number => 1 + 0.05 * (level - 1);

/** Mejoras del especial que se consiguen con cartas en la partida: un 40 % más de daño cada una. Tras la última queda su evolución máxima, que lo duplica todo. */
export const SPECIAL_CARDS = 5;
export const SPECIAL_MAX = SPECIAL_CARDS + 1;
export const specialCardPower = (cards: number): number => (1 + 0.4 * Math.min(cards, SPECIAL_CARDS)) * (cards >= SPECIAL_MAX ? 2 : 1);
/** Un 20 % más por cada jefe superado, acumulado: la vida de la horda se dispara y sin esto dejaría de notarse. */
export const specialPace = (beaten: number): number => 1.2 ** beaten;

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
