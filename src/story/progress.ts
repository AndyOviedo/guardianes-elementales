import { FAMILIES, RARITIES, SLOTS, XG, type Family, type Slot } from '../core/gear';
import { baseStats } from '../core/progression';
import { CHARACTERS, ELEMENTS, type Element, type Stats } from '../data/characters';
import { EVOLVE_LEVEL, SKILLS, type Skill } from '../data/skills';

/** Historia lleva su propio nivel, aparte del de Hordas. */
export const STORY_MAX = 100;
/** Lo que se puede subir punto a punto, en las mismas unidades con las que se enseña. */
export const STATS = [
  { id: 'attack', name: 'Ataque', unit: 1, text: 'Más daño en cada golpe.' }, { id: 'defense', name: 'Defensa', unit: 1, text: 'Los golpes te quitan menos vida.' },
  { id: 'moveSpeed', name: 'Velocidad', unit: 1, text: 'Caminas más rápido.' }, { id: 'attackSpeed', name: 'Velocidad de ataque', unit: 0.01, text: 'Atacas más a menudo.' },
  { id: 'critDamage', name: 'Daño crítico', unit: 0.01, text: 'Los golpes críticos duelen más.' }, { id: 'critChance', name: 'Probabilidad de crítico', unit: 0.01, text: 'Aciertas más golpes críticos.' },
] as const;
export type StatKey = (typeof STATS)[number]['id'];
export interface StoryHero { level: number; xp: number; points: number; arma: number; vida: number; dash: number; skills: Record<string, number>; /** Puntos de estadística por gastar, uno por nivel, y lo ya repartido. */ spare: number; stats: Partial<Record<StatKey, number>> }
/** Avance en un capítulo. */
export interface StoryRun { step: number; count: number; sides: Record<string, number>; found: string[]; fire: number; /** Zona en la que está y de la que viene. */ zone?: string; came?: string; /** Pistas ya atendidas en este paso, y la última. */ seen: number[]; last?: number; /** Encargo que señala la flecha; sin él, la misión principal. */ track?: string; /** Hora del día, de 0 a 24. */ hour?: number; /** Con quién se juega, si van varios, y dónde estaba al cambiar. */ hero?: Element; at?: { x: number; y: number }; v?: number; /** Lo que quedó en el suelo de esta zona, para que siga ahí al volver. */ ground?: Lying[]; done: boolean; prized: boolean }
export interface Lying { kind: 'equipo' | 'vida' | 'iman' | 'bomba'; value: number; x: number; y: number; item?: { slot: Slot; family: Family; rarity: number } }
/** Encargos: lo que falta es un número; cobrado, -1. */
export const PAID = -1;
/** Cambia cuando cambian las reglas: lo de antes no encaja y se empieza de nuevo. */
export const STORY_RULES = 2;
export interface StorySave<Gear = unknown> { rules: number; heroes: Partial<Record<Element, StoryHero>>; runs: Record<string, StoryRun>; /** Quién ha recibido ya su equipo de recluta. */ kits: Element[]; gear: Gear }

export const newHero = (): StoryHero => ({ level: 1, xp: 0, points: 0, arma: 1, vida: 0, dash: 0, skills: {}, spare: 0, stats: {} });
export const newRun = (prized = false, v?: number): StoryRun => ({ ...(v && { v }), seen: [], step: 0, count: 0, sides: {}, found: [], fire: -1, done: false, prized });

/** Lo dejado a medias en una versión anterior del capítulo ya no encaja. */
export const stale = (c: { v?: number }, r: StoryRun): boolean => r.v !== c.v;

export const storyXp = (level: number): number => 40 + 20 * (level - 1) + 6 * (level - 1) ** 2;

/** Un punto cada tantos niveles, y una habilidad que se aprende sola cada otros tantos. */
export const POINT_EVERY = 5, LEARN_EVERY = 15;
/** Puntos que cuesta aprender una habilidad sin esperar a que llegue sola. */
export const LEARN_COST = 3;
export const skillsOf = (who: Element): Skill[] => SKILLS.filter((s) => s.element === who);

/** Nivel de personaje que pide cada evolución. */
export const EVOLVE_AT = [50, 70, 90];
/** Nivel que hace falta para mejorar un ataque hasta `next`. */
export const levelFor = (next: number): number => (next > EVOLVE_LEVEL ? EVOLVE_AT[next - EVOLVE_LEVEL - 1] ?? Infinity : 1);
export const VIDA_MAX = 10, DASH_MAX = 4, DASH_COST = 2;
export const VIDA_STEP = 0.08;

export type Upgrade = 'arma' | 'vida' | 'dash' | string;
export const rankOf = (h: StoryHero, id: Upgrade): number => (id === 'arma' ? h.arma : id === 'vida' ? h.vida : id === 'dash' ? h.dash : h.skills[id] ?? 0);
export const costOf = (h: StoryHero, id: Upgrade): number => (id === 'dash' ? DASH_COST : rankOf(h, id) ? 1 : id === 'vida' ? 1 : LEARN_COST);

/** Por qué no se puede mejorar, o nada si se puede. */
export function blocked(h: StoryHero, id: Upgrade): string | undefined {
  const next = rankOf(h, id) + 1;
  if (id === 'vida' ? next > VIDA_MAX : id === 'dash' ? next > DASH_MAX : levelFor(next) === Infinity) return 'Al máximo';
  if (id !== 'vida' && id !== 'dash' && h.level < levelFor(next)) return `Pide nivel ${levelFor(next)}`;
  const cost = costOf(h, id);
  if (h.points < cost) return cost > 1 ? `Cuesta ${cost} puntos` : 'Sin puntos';
  return undefined;
}
export function upgrade(h: StoryHero, id: Upgrade): StoryHero {
  if (blocked(h, id)) return h;
  const next = { ...h, points: h.points - costOf(h, id), skills: { ...h.skills } };
  if (id === 'arma' || id === 'vida' || id === 'dash') next[id]++;
  else next.skills[id] = rankOf(h, id) + 1;
  return next;
}
/** Sube un nivel: a veces da un punto y, más de tarde en tarde, enseña la siguiente habilidad. */
export function levelUp(who: Element, h: StoryHero): { hero: StoryHero; learned?: Skill } {
  const level = h.level + 1, learned = level % LEARN_EVERY ? undefined : skillsOf(who).find((s) => !h.skills[s.id]);
  return { hero: { ...h, level, spare: h.spare + 1, points: h.points + (level % POINT_EVERY ? 0 : 1), skills: learned ? { ...h.skills, [learned.id]: 1 } : h.skills }, learned };
}

/** Experiencia ganada sin pelear: quien no combate se lleva una parte. */
export function gain(who: Element, h: StoryHero, xp: number, top = STORY_MAX): StoryHero {
  let out = { ...h, xp: h.xp + Math.max(0, xp) };
  while (out.level < top && out.xp >= storyXp(out.level)) out = levelUp(who, { ...out, xp: out.xp - storyXp(out.level) }).hero;
  return out.level >= top ? { ...out, xp: Math.min(out.xp, storyXp(out.level) - 1) } : out;
}
/** Lo que se lleva cada compañero que no pelea. */
export const SHARE = 0.5;
/** Alguien nuevo llega con el nivel del grupo, y con sus puntos sin repartir. */
export function joinAt(who: Element, level: number, old: StoryHero = newHero()): StoryHero {
  let h = old;
  while (h.level < Math.min(level, STORY_MAX)) h = levelUp(who, h).hero;
  return h;
}

export function storyStats(who: Element, h: StoryHero): Stats {
  const s = baseStats(CHARACTERS[who], 1), n = h.level - 1;
  const out = { ...s, maxHp: Math.round(s.maxHp * (1 + 0.07 * n) * (1 + VIDA_STEP * h.vida)), attack: s.attack * (1 + 0.07 * n), defense: s.defense + 0.5 * n };
  for (const { id, unit } of STATS) out[id] += (h.stats[id] ?? 0) * unit;
  return out;
}

/** Gasta un punto de estadística. */
export function raise(h: StoryHero, id: StatKey): StoryHero { return h.spare < 1 ? h : { ...h, spare: h.spare - 1, stats: { ...h.stats, [id]: (h.stats[id] ?? 0) + 1 } }; }

const lies = (p: any): p is Lying => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.value) && (p.kind === 'equipo' ? SLOTS.includes(p.item?.slot) && (FAMILIES as readonly string[]).includes(p.item?.family) && !!RARITIES[p.item?.rarity] && p.item.rarity !== XG : ['vida', 'iman', 'bomba'].includes(p.kind));
const int = (v: unknown, min: number, max: number, or: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : or);
/** Reconstruye el avance a partir de cualquier cosa. El equipo lo revisa quien guarda. */
export function sanitizeStory(raw: any): Omit<StorySave, 'gear'> {
  const heroes: StorySave['heroes'] = {}, runs: StorySave['runs'] = {}, rules = STORY_RULES;
  if (raw?.rules !== rules) return { rules, heroes, runs, kits: [] };
  const kits = ELEMENTS.filter((e) => Array.isArray(raw?.kits) && raw.kits.includes(e));
  for (const e of ELEMENTS) {
    const h = raw?.heroes?.[e];
    if (!h) continue;
    const skills: StoryHero['skills'] = {};
    for (const s of skillsOf(e)) { const n = int(h.skills?.[s.id], 0, EVOLVE_LEVEL + EVOLVE_AT.length, 0); if (n) skills[s.id] = n; }
    const level = int(h.level, 1, STORY_MAX, 1), stats: StoryHero['stats'] = {};
    let used = 0;
    for (const { id } of STATS) { const n = int(h.stats?.[id], 0, level - 1 - used, 0); if (n) { stats[id] = n; used += n; } }
    // Quien ya tenía niveles recibe los puntos que le tocaban.
    heroes[e] = { spare: level - 1 - used, stats, level: int(h.level, 1, STORY_MAX, 1), xp: int(h.xp, 0, 1e9, 0), points: int(h.points, 0, STORY_MAX, 0), arma: int(h.arma, 1, EVOLVE_LEVEL + EVOLVE_AT.length, 1), vida: int(h.vida, 0, VIDA_MAX, 0), dash: int(h.dash, 0, DASH_MAX, 0), skills };
  }
  for (const [id, r] of Object.entries<any>(raw?.runs ?? {}).slice(0, 40)) {
    const sides: StoryRun['sides'] = {};
    for (const [k, n] of Object.entries(r?.sides ?? {}).slice(0, 60)) sides[k] = int(n, PAID, 9999, 0);
    runs[id] = { seen: (Array.isArray(r?.seen) ? r.seen : []).filter((x: unknown) => Number.isInteger(x) && (x as number) >= 0).slice(0, 20), ...(Number.isInteger(r?.last) && r.last >= 0 && { last: r.last }), ...(ELEMENTS.includes(r?.hero) && { hero: r.hero }), ...(typeof r?.track === 'string' && { track: r.track.slice(0, 40) }), ...(Number.isInteger(r?.v) && { v: r.v }), ...(typeof r?.hour === 'number' && r.hour >= 0 && r.hour < 24 && { hour: r.hour }), step: int(r?.step, 0, 999, 0), count: int(r?.count, 0, 9999, 0), sides, found: (Array.isArray(r?.found) ? r.found : []).filter((x: unknown) => typeof x === 'string').slice(0, 200), fire: int(r?.fire, -1, 99, -1), ...(typeof r?.zone === 'string' && { zone: r.zone.slice(0, 40) }), ...(typeof r?.came === 'string' && { came: r.came.slice(0, 40) }), ...(Array.isArray(r?.ground) && { ground: r.ground.slice(0, 40).filter(lies) }), done: !!r?.done, prized: !!r?.prized };
  }
  return { rules, heroes, runs, kits };
}
