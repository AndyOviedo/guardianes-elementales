import type { Element, Stats } from '../data/characters';
import { EVOLUTIONS, EVOLUTION_NAMES, EVOLVE_LEVEL, MAX_ATTACK_LEVEL, SKILLS } from '../data/skills';

/** El arma empieza en nivel 1, así que su nivel es `mastery + 1`. */
export const MASTERY_MAX = MAX_ATTACK_LEVEL - 1;
export const MAGNET_SECONDS = 8;

export interface Card {
  id: string;
  name: string;
  text: string;
  tag: string;
  kind: 'stat' | 'item' | 'skill' | 'mastery' | 'evolution';
}

/** Lo que las cartas leen y modifican de la partida. */
export interface CardTarget {
  element: Element;
  stats: Stats;
  hp: number;
  magnetTime: number;
  mastery: number;
  skills: Map<string, number>;
}

interface StatCard { id: string; name: string; text: string; capped?: (s: Stats) => boolean; apply: (t: CardTarget) => void }

const STAT_CARDS: StatCard[] = [
  { id: 'ataque', name: 'Filo templado', text: '+15 % de ataque', apply: (t) => { t.stats.attack *= 1.15; } },
  { id: 'defensa', name: 'Piel de hierro', text: '+4 de defensa', apply: (t) => { t.stats.defense += 4; } },
  { id: 'vida', name: 'Vitalidad', text: '+20 % de vida máxima', apply: (t) => {
    const extra = Math.round(t.stats.maxHp * 0.2);
    t.stats.maxHp += extra;
    t.hp += extra;
  } },
  { id: 'movimiento', name: 'Paso ligero', text: '+8 % de velocidad de movimiento', capped: (s) => s.moveSpeed >= 400, apply: (t) => { t.stats.moveSpeed = Math.min(400, t.stats.moveSpeed * 1.08); } },
  { id: 'vel_ataque', name: 'Ritmo de batalla', text: '+12 % de velocidad de ataque', capped: (s) => s.attackSpeed >= 4, apply: (t) => { t.stats.attackSpeed = Math.min(4, t.stats.attackSpeed * 1.12); } },
  { id: 'prob_critico', name: 'Ojo certero', text: '+7 % de probabilidad de crítico', capped: (s) => s.critChance >= 1, apply: (t) => { t.stats.critChance = Math.min(1, t.stats.critChance + 0.07); } },
  { id: 'dano_critico', name: 'Golpe mortal', text: '+30 % de daño crítico', apply: (t) => { t.stats.critDamage += 0.3; } },
];

const MASTERY: Record<Element, [string, string]> = {
  fuego: ['Hoja incandescente', 'Tajo más amplio y potente'],
  hielo: ['Dagas gemelas', 'Cortes más amplios y potentes'],
  luz: ['Lanza múltiple', 'Más daño y, cada dos niveles, otra lanza de luz'],
  oscuridad: ['Segadora', 'Guadaña más amplia y potente'],
  rayo: ['Balas de plasma', 'Estallidos más grandes y potentes'],
};

/** Carta que lleva un ataque a `next`: mejora normal o evolución. */
function upgrade(id: string, next: number, names: string, card: Omit<Card, 'id'>): Card {
  const evo = next - EVOLVE_LEVEL;
  if (evo < 1) return { id, ...card };
  return { id, name: EVOLUTION_NAMES[names][evo - 1], text: `${card.name} evoluciona: más grande, más área y más veloz`, tag: `Evolución ${evo} de ${EVOLUTIONS}`, kind: 'evolution' };
}

export function availableCards(t: CardTarget): Card[] {
  const out: Card[] = STAT_CARDS.filter((c) => !c.capped?.(t.stats))
    .map((c) => ({ id: c.id, name: c.name, text: c.text, tag: 'Estadística', kind: 'stat' }));
  out.push({ id: 'iman', name: 'Imán', text: `Atrae toda la experiencia durante ${MAGNET_SECONDS} s`, tag: 'Objeto', kind: 'item' });
  if (t.hp < t.stats.maxHp) out.push({ id: 'pocion', name: 'Poción de curación', text: 'Recupera el 40 % de la vida', tag: 'Objeto', kind: 'item' });
  if (t.mastery < MASTERY_MAX) {
    const [name, text] = MASTERY[t.element];
    out.push(upgrade('maestria', t.mastery + 2, t.element, { name, text, tag: `Arma, nivel ${t.mastery + 2}`, kind: 'mastery' }));
  }
  for (const s of SKILLS) {
    const level = t.skills.get(s.id) ?? 0;
    if (s.element !== t.element || level >= MAX_ATTACK_LEVEL) continue;
    out.push(upgrade(s.id, level + 1, s.id, { name: s.name, text: level ? 'Más daño, alcance y frecuencia' : s.text, tag: level ? `Ataque, nivel ${level + 1}` : 'Ataque nuevo', kind: 'skill' }));
  }
  return out;
}

const WEIGHT: Record<Card['kind'], number> = { stat: 1, item: 0.7, skill: 2, mastery: 3, evolution: 6 };

/** Los ataques que ya tienes salen más, para poder llevarlos hasta sus evoluciones. */
const weight = (t: CardTarget, c: Card): number => (c.kind === 'skill' && t.skills.has(c.id) ? 3.5 : WEIGHT[c.kind]);

/** Tres cartas distintas. */
export function drawCards(t: CardTarget, rng: () => number, n = 3): Card[] {
  const pool = availableCards(t);
  const out: Card[] = [];
  while (out.length < n && pool.length) {
    let r = rng() * pool.reduce((sum, c) => sum + weight(t, c), 0);
    let i = pool.findIndex((c) => (r -= weight(t, c)) < 0);
    if (i < 0) i = pool.length - 1;
    out.push(...pool.splice(i, 1));
  }
  return out;
}

/** Repite sobre `stats` las cartas de estadística ya elegidas. */
export function replayStats(t: CardTarget, taken: string[], stats: Stats): Stats {
  const copy = { ...t, stats: { ...stats }, hp: 0 };
  for (const id of taken) STAT_CARDS.find((c) => c.id === id)?.apply(copy);
  return copy.stats;
}

export function applyCard(t: CardTarget, id: string): void {
  const stat = STAT_CARDS.find((c) => c.id === id);
  if (stat) stat.apply(t);
  else if (id === 'iman') t.magnetTime = MAGNET_SECONDS;
  else if (id === 'pocion') t.hp = Math.min(t.stats.maxHp, t.hp + t.stats.maxHp * 0.4);
  else if (id === 'maestria') t.mastery++;
  else if (SKILLS.some((s) => s.id === id)) t.skills.set(id, (t.skills.get(id) ?? 0) + 1);
  else throw new Error(`Carta desconocida: ${id}`);
}
