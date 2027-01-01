import type { Element } from '../data/characters';

/** Lo que sabe hacer un jefe, además de acercarse y golpear. */
export type Move = 'carga' | 'anillo' | 'abanico' | 'lluvia' | 'salto' | 'corona' | 'grietas' | 'espiral' | 'invoca';
/** Cada jefe combina los suyos. `look` da el aspecto a lo que avisa y estalla en el suelo. */
export const STYLES: Record<string, { look: Element; moves: Move[] }> = {
  orco: { look: 'tierra', moves: ['salto', 'grietas', 'carga', 'anillo'] },
  hombre_lobo: { look: 'oscuridad', moves: ['carga', 'abanico', 'salto', 'invoca'] },
  rey_limo: { look: 'agua', moves: ['salto', 'corona', 'invoca', 'anillo'] },
  coloso: { look: 'tierra', moves: ['grietas', 'lluvia', 'corona', 'salto'] },
  vampiro: { look: 'oscuridad', moves: ['abanico', 'espiral', 'invoca', 'lluvia'] },
  dragon_hielo: { look: 'hielo', moves: ['abanico', 'lluvia', 'espiral', 'carga'] },
  limo_magma: { look: 'fuego', moves: ['salto', 'lluvia', 'corona', 'anillo'] },
  lobo_lunar: { look: 'luz', moves: ['carga', 'lluvia', 'abanico', 'invoca'] },
  limo_solar: { look: 'luz', moves: ['espiral', 'corona', 'salto', 'lluvia'] },
  limo_cosmico: { look: 'astral', moves: ['lluvia', 'espiral', 'corona', 'invoca'] },
  demonio: { look: 'fuego', moves: ['lluvia', 'carga', 'grietas', 'espiral', 'invoca'] },
  hidrarana: { look: 'flora', moves: ['abanico', 'grietas', 'invoca', 'lluvia', 'salto'] },
  minotauro: { look: 'rayo', moves: ['carga', 'grietas', 'lluvia', 'salto'] },
  caballero_hielo: { look: 'hielo', moves: ['grietas', 'lluvia', 'abanico', 'carga'] },
  caballero_maldito: { look: 'oscuridad', moves: ['carga', 'espiral', 'invoca', 'corona'] },
  senor_viento: { look: 'viento', moves: ['espiral', 'abanico', 'corona', 'carga'] },
  caballero_magma: { look: 'fuego', moves: ['grietas', 'carga', 'lluvia', 'corona'] },
  serafin: { look: 'luz', moves: ['lluvia', 'espiral', 'corona', 'abanico'] },
  guardian_cronos: { look: 'tiempo', moves: ['corona', 'espiral', 'grietas', 'anillo'] },
};
export const styleOf = (id: string): { look: Element; moves: Move[] } => STYLES[id] ?? { look: 'tierra', moves: ['carga', 'anillo'] };

/** Un golpe que avisa en el suelo: `t` baja hasta 0, y entonces hiere a quien siga dentro. */
export interface Blast { x: number; y: number; r: number; t: number; full: number; damage: number; look: Element }
/** Lo que está haciendo ahora: `t` cuenta desde que empezó y `n` lo que lleva lanzado. */
export interface Mind { move?: Move; last?: Move; t: number; n: number; angle: number; from: { x: number; y: number }; to: { x: number; y: number }; /** Lo alto que va en un salto. */ lift: number; rage: boolean; again: boolean }
export const newMind = (): Mind => ({ t: 0, n: 0, angle: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, lift: 0, rage: false, again: false });

/** Con menos vida que esto se enfurece: descansa menos y encadena. */
export const ANGER = 0.45;
export const REST = { calm: 2.8, rage: 2.1 };
/** Segundos que dura cada gesto que lo deja quieto. */
export const LASTS: Partial<Record<Move, number>> = { abanico: 1.15, espiral: 2.3, salto: 1.15, lluvia: 0.9, corona: 0.9, grietas: 0.9, invoca: 0.9 };

/** Elige según la distancia: de lejos acorta o dispara, y de cerca castiga el suelo. Nunca repite. */
export function pickMove(moves: Move[], last: Move | undefined, d: number, rng: () => number, crowded: boolean): Move {
  const weight = (m: Move): number => (m === last || (m === 'invoca' && crowded) ? 0 : m === 'carga' ? (d < 460 ? 1.2 : 0.3) : m === 'salto' ? (d > 130 ? 1.3 : 0.5) : m === 'corona' ? (d < 320 ? 1.3 : 0.1) : m === 'grietas' ? (d < 560 ? 1.2 : 0.3) : 1);
  const all = moves.map(weight);
  let at = rng() * all.reduce((a, b) => a + b, 0);
  for (let i = 0; i < moves.length; i++) if ((at -= all[i]) < 0) return moves[i];
  return moves.find((m) => m !== last) ?? moves[0];
}
