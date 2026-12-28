import { CHARACTERS, type Element, type Stats } from '../data/characters';
import { EVOLUTIONS, EVOLUTION_NAMES, EVOLVE_LEVEL, MAX_ATTACK_LEVEL, SKILLS } from '../data/skills';
import { SPECIAL_CARDS, SPECIAL_MAX } from './progression';

/** El arma empieza en nivel 1, así que su nivel es `mastery + 1`. */
export const MASTERY_MAX = MAX_ATTACK_LEVEL - 1;
export const MAGNET_SECONDS = 8;

/** Enemigos a los que alcanza la bomba en cada nivel. En el siguiente evoluciona y barre toda la pantalla. */
export const BOMB_FOES = [3, 6, 10, 16];
export const BOMB_MAX = BOMB_FOES.length + 1;
/** Dashes seguidos con todas las mejoras. Se empieza con uno y cada carta añade otro. */
export const DASH_MAX = 5;

/** Segundos que dura el escudo elemental en cada nivel, y los que tarda en volver. Se enciende solo cuando hay peligro cerca. */
export const SHIELD_SECONDS = [3, 4, 5, 6, 7];
export const SHIELD_WAIT = 20;
export const SHIELDS: Record<Element, string> = { fuego: 'Coraza ígnea', hielo: 'Cúpula glacial', luz: 'Égida sagrada', oscuridad: 'Velo de sombras', rayo: 'Campo de tormenta', agua: 'Esfera marina', viento: 'Muro de viento', tierra: 'Coraza de roca', tiempo: 'Burbuja temporal' };
/** Carta de tiempo: cuánto dura y a qué velocidad quedan los enemigos. */
export const SLOW_SECONDS = 7;
export const SLOW_PACE = 0.3;

/** Evolución máxima del ataque especial. */
export const SPECIAL_EVOLVED: Record<Element, string> = { fuego: 'Apocalipsis ígneo', hielo: 'Cero eterno', luz: 'Juicio divino', oscuridad: 'Eclipse eterno', rayo: 'Tempestad divina', agua: 'Ira del dios del mar', viento: 'Huracán primordial', tierra: 'Juicio del titán', tiempo: 'Fin de la eternidad' };

/** Nombre de la bomba de cada elemento y de su evolución. */
export const BOMBS: Record<Element, [string, string]> = {
  fuego: ['Bomba ígnea', 'Corazón del volcán'],
  hielo: ['Bomba glacial', 'Edad de hielo'],
  luz: ['Bomba sagrada', 'Amanecer divino'],
  oscuridad: ['Bomba sombría', 'Vacío absoluto'],
  rayo: ['Bomba de trueno', 'Pulso del trueno'],
  agua: ['Bomba marina', 'Fosa abisal'],
  viento: ['Bomba de viento', 'Ojo del ciclón'],
  tierra: ['Bomba de roca', 'Impacto del meteorito'],
  tiempo: ['Bomba temporal', 'Paradoja final'],
};

export interface Card {
  id: string;
  name: string;
  text: string;
  tag: string;
  kind: 'stat' | 'item' | 'skill' | 'mastery' | 'evolution' | 'special' | 'shield' | 'time';
}

/** Lo que las cartas leen y modifican de la partida. */
export interface CardTarget {
  element: Element;
  stats: Stats;
  hp: number;
  magnetTime: number;
  mastery: number;
  /** Nivel de la bomba elemental, de 1 a `BOMB_MAX`. */
  bomb: number;
  /** Dashes seguidos antes de la espera, de 1 a `DASH_MAX`. */
  dashes: number;
  /** Mejoras del ataque especial, de 0 a `SPECIAL_MAX`, que es su evolución. */
  specialCards: number;
  /** Nivel del escudo elemental: 0 si no lo tiene. */
  ward: number;
  /** Segundos de tiempo lento que quedan. */
  slowTime: number;
  /** Bombas guardadas. Sin ninguna no salen sus cartas. */
  bombs: number;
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
  agua: ['Tridente de coral', 'Más daño y, cada cuatro niveles, otra ola'],
  viento: ['Cetro cortante', 'Más daño y, cada tres niveles, otra cuchilla'],
  tierra: ['Puños de hierro', 'Golpes más amplios y potentes'],
  tiempo: ['Filo eterno', 'Cortes y ecos más amplios y potentes'],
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
  if (t.dashes < DASH_MAX) out.push({ id: 'dash', name: 'Paso relámpago', text: `${t.dashes + 1} dash seguidos antes de la espera`, tag: `Dash, nivel ${t.dashes + 1} de ${DASH_MAX}`, kind: 'stat' });
  if (t.specialCards < SPECIAL_CARDS) out.push({ id: 'especial', name: CHARACTERS[t.element].special.name, text: '+40 % de daño del ataque especial', tag: `Especial, mejora ${t.specialCards + 1} de ${SPECIAL_CARDS}`, kind: 'special' });
  else if (t.specialCards < SPECIAL_MAX) out.push({ id: 'especial', name: SPECIAL_EVOLVED[t.element], text: `${CHARACTERS[t.element].special.name} hace el doble de daño`, tag: 'Evolución máxima', kind: 'special' });
  if (t.ward < SHIELD_SECONDS.length) out.push({ id: 'escudo', name: SHIELDS[t.element], text: t.ward ? `El escudo dura ${SHIELD_SECONDS[t.ward]} s` : `Nada te hiere durante ${SHIELD_SECONDS[0]} s. Vuelve cada ${SHIELD_WAIT} s`, tag: t.ward ? `Escudo, nivel ${t.ward + 1} de ${SHIELD_SECONDS.length}` : 'Escudo nuevo', kind: 'shield' });
  if (t.slowTime <= 0) out.push({ id: 'tiempo', name: 'Reloj del destino', text: `Ralentiza a todos los enemigos durante ${SLOW_SECONDS} s`, tag: 'Tiempo', kind: 'time' });
  if (t.bombs > 0 && t.bomb < BOMB_MAX) {
    const [name, evolved] = BOMBS[t.element], next = t.bomb + 1;
    out.push(next === BOMB_MAX
      ? { id: 'bomba', name: evolved, text: `${name} evoluciona: barre a todos los monstruos que ves`, tag: 'Evolución de la bomba', kind: 'evolution' }
      : { id: 'bomba', name, text: `Tus bombas alcanzan a ${BOMB_FOES[next - 1]} enemigos`, tag: `Bomba, nivel ${next}`, kind: 'skill' });
  }
  for (const s of SKILLS) {
    const level = t.skills.get(s.id) ?? 0;
    if (s.element !== t.element || level >= MAX_ATTACK_LEVEL) continue;
    out.push(upgrade(s.id, level + 1, s.id, { name: s.name, text: level ? 'Más daño, alcance y frecuencia' : s.text, tag: level ? `Ataque, nivel ${level + 1}` : 'Ataque nuevo', kind: 'skill' }));
  }
  return out;
}

const WEIGHT: Record<Card['kind'], number> = { stat: 1, item: 0.7, skill: 2, mastery: 3, evolution: 6, special: 0.45, shield: 1.3, time: 0.45 };

/** La carta de la bomba es casi tan rara como una pieza única: sale en torno a 1 de cada 25 subidas de nivel. */
const BOMB_WEIGHT = 0.3;

/** Los ataques que ya tienes salen más, para poder llevarlos hasta sus evoluciones. */
const weight = (t: CardTarget, c: Card): number => (c.id === 'bomba' ? BOMB_WEIGHT : c.kind === 'special' && t.specialCards >= SPECIAL_CARDS ? 1.2 : c.kind === 'skill' && t.skills.has(c.id) ? 3.5 : WEIGHT[c.kind]);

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
  else if (id === 'dash') t.dashes = Math.min(DASH_MAX, t.dashes + 1);
  else if (id === 'especial') t.specialCards = Math.min(SPECIAL_MAX, t.specialCards + 1);
  else if (id === 'escudo') t.ward = Math.min(SHIELD_SECONDS.length, t.ward + 1);
  else if (id === 'tiempo') t.slowTime = SLOW_SECONDS;
  else if (id === 'bomba') t.bomb = Math.min(BOMB_MAX, t.bomb + 1);
  else if (SKILLS.some((s) => s.id === id)) t.skills.set(id, (t.skills.get(id) ?? 0) + 1);
  else throw new Error(`Carta desconocida: ${id}`);
}
