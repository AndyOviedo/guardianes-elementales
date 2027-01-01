import type { Stats } from '../data/characters';
import type { StoryHero } from './progress';

/** Una sola cifra para comparar: lo que pega, lo que aguanta y lo que lleva aprendido. */
export function power(s: Stats, h: StoryHero): number {
  const hit = s.attack * s.attackSpeed * (1 + Math.min(1, s.critChance) * Math.max(0, s.critDamage - 1));
  const arts = 1 + 0.1 * (h.arma - 1) + 0.12 * Object.values(h.skills).reduce((a, b) => a + b, 0);
  return Math.round(Math.sqrt(hit * arts * s.maxHp * (1 + s.defense / 50)) * 2);
}
