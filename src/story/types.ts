import type { ItemRoll } from '../core/gear';
import type { Element } from '../data/characters';

/** Quién habla: un habitante, `heroe` (quien juegas) o `voz` (el narrador). */
export type Line = [who: string, text: string];
/** `level` da la experiencia que falte para llegar a ese nivel. */
export interface Reward { xp?: number; coins?: number; level?: number }
export interface Point { x: number; y: number }

interface StepBase { text: string; reward?: Reward; /** Lo que se dice al terminar el paso. */ after?: Line[]; /** Zona en la que ocurre; si falta, la primera. */ zone?: string }
export type Step = StepBase & (
  /** `comes`: no hay que ir a buscarlo, viene corriendo. */
  | { kind: 'talk'; who: string; lines: Line[]; comes?: boolean }
  /** Alguien pregunta y se elige qué responder. Si hay respuestas malas (`ok: false`), se vuelve a preguntar. */
  | { kind: 'choice'; who: string; lines: Line[]; options: Option[] }
  /** Cumplir encargos de los vecinos, los que se quiera. */
  | { kind: 'help'; n: number }
  /** Unos pocos monstruos que se cuelan. */
  | { kind: 'raid'; types: string[]; n: number; at: Point; /** Salen de la última pista atendida, no de `at`. */ burst?: boolean }
  /** Atender unos sitios: uno tras otro, en cualquier orden (`free`) o en uno que hay que acertar (`order`). Con `cast` se lanza el elemento. */
  | { kind: 'search'; spots: Spot[]; free?: boolean; order?: number[]; wrong?: Line[]; cast?: boolean; /** Segundos que dura la llama entre un sitio y el siguiente. */ relay?: number; /** Segundos que hay que quedarse sin moverse para oírlo. */ still?: number; /** Se prende una mecha: estalla a los segundos indicados. */ fuse?: number }
  /** Aguantar junto a un sitio mientras llegan monstruos desde `from`. */
  | { kind: 'hold'; at: Point; secs: number; types: string[]; from: Point[]; level?: number }
  /** Acompañar a alguien; en cada emboscada salen monstruos. */
  | { kind: 'escort'; who: string; at: Point; ambush: { at: Point; types: string[]; n: number; level: number }[] }
  /** Perseguir a un animal que escapa de sitio en sitio. */
  | { kind: 'chase'; art: string; spots: Point[] }
  /** Una grieta de la que salen monstruos hasta vencer a `n`. */
  | { kind: 'rift'; n: number; types: string[]; at: Point; /** Va saltando por estos sitios. */ hops?: Point[] }
  | { kind: 'level'; n: number }
  /** Vencer a los monstruos con nombre de estos grupos. */
  | { kind: 'bounty'; camps: string[] }
  /** Encadenar victorias: cada una suma, y con el tiempo se va perdiendo. */
  | { kind: 'gust'; n: number; drain: number }
  /** Oleadas que aparecen rodeándote; la última puede traer a un jefe de manada. */
  | { kind: 'waves'; at: Point; waves: { types: string[]; n: number; level: number; elite?: string }[] }
  /** Vencer a unos cuantos de los que hay por la zona. */
  | { kind: 'hunt'; n: number }
  /** `cry` es el letrero de la viñeta con la que aparece, y `lines`, lo que se dice después. */
  | { kind: 'boss'; type: string; level: number; at: Point; cry: string; lines: Line[] }
  /** Salir de la zona: hacia otra o, sin `to`, hacia el final del capítulo. */
  | { kind: 'exit'; at: Point; to?: string; label: string });

export interface Option { text: string; lines: Line[]; ok?: boolean; reward?: Reward }
export interface Spot extends Point { label: string; lines: Line[]; /** Adónde va lo que se lanza. */ aim?: Point; /** Monstruos que aparecen al atenderlo. */ foes?: { types: string[]; n: number; level: number } }

/** Lo que sale del agua: su dibujo y lo que se dice. */
export interface Catch { art: string; text: string }
/** Encargo opcional de un habitante. */
export interface Side {
  id: string; from: string; name: string; text: string; reward: Reward;
  goal: { types: string[]; n: number } | { item: string; n: number } | { do: 'dash' | 'wear'; n: number }
    /** Llevar algo; con `secs`, antes de que se acabe el tiempo. */
    | { to: string; hand: Line[]; secs?: number }
    /** Atender unos sitios. `hints`: no se señalan, solo se da una pista de cada uno, y van en orden. */
    | { spots: Spot[]; cast?: boolean; secs?: number; hints?: string[]; still?: number }
    /** Pasar corriendo por unos aros antes de que se acabe el tiempo. */
    | { rings: Point[]; secs: number }
    /** Animales sueltos: con `barn` se cargan y se sueltan allí; sin él, huyen un poco y se atrapan. */
    | { flock: { art: string; at: Point[]; name: string }; barn?: Point & { label: string } }
    /** Vencer al monstruo con nombre de ese grupo. */
    | { elite: string }
    /** Vencer a `n` en pocos segundos. */
    | { streak: number; secs: number }
    /** Preguntar a varios vecinos y acertar la respuesta. */
    | { clues: { who: string; lines: Line[] }[]; ask: Line[]; options: Option[] }
    /** Dar tres golpes a tiempo. */
    | { forge: number }
    /** Pescar hasta que salga `prize`, entre `casts[0]` y `casts[1]` capturas después. */
    | { casts: [number, number]; haul: Catch[]; prize: Catch };
  /** Lo que te da al aceptarlo. */
  lend?: ItemRoll;
  ask: Line[]; wait: Line[]; thanks: Line[];
}

/** Dibujo del mapa; su tamaño y su huella están en `pieces`. */
export interface Structure extends Point { art: string; flip?: boolean; scale?: number; dim?: boolean; /** Apagado hasta que se atiende esa pista de ese paso. */ lit?: [step: number, spot: number]; /** Apagado hasta que se atiende ese sitio de ese encargo. */ glow?: [side: string, spot: number]; /** Desaparece al atender esa pista de ese paso. */ gone?: [step: number, spot: number] }
export interface Villager extends Point {
  id: string; name: string; role: string; /** Dibujo de `assets/historia/habitantes`. */ look: string; small?: boolean; idle: Line[];
  shop?: 'objetos' | 'herreria'; stall?: string;
  /** Pasos de la misión principal en los que está. */ from?: number; until?: number;
}
export interface Animal extends Point { art: string; roam?: number }
export interface Camp extends Point { id: string; types: string[]; n: number; level: number; /** El primero del grupo es un monstruo de élite con este nombre. */ elite?: string }
export interface Lake extends Point { rx: number; ry: number; kind: 'agua' | 'lava'; flip?: boolean }
export interface Rect { x0: number; y0: number; x1: number; y1: number }

export interface Zone {
  id: string; place: string; biome: string; bounds: Rect;
  /** Donde no entran los monstruos. */
  town: Rect; start: Point;
  roads: { width: number; points: Point[] }[];
  /** Suelo empedrado. */
  paved: (Point & { size: number; art?: string })[];
  /** Dibujo de los caminos, árboles que cierran el mapa y lo que flota en el aire. */
  road?: string; wood?: string[]; air?: 'brasas' | 'niebla' | 'hojas';
  /** Agua y lava no se pisan, salvo por los tablones. */
  lakes?: Lake[]; decks?: Rect[];
  chests?: (Point & { id: string })[];
  structures: Structure[]; villagers: Villager[]; animals: Animal[]; fires: Point[]; camps: Camp[];
  /** Charlas entre vecinos que se oyen al pasar. */
  chats?: { who: string[]; lines: string[] }[];
  /** Cosas que se recogen para un encargo. */
  finds: ({ id: string; item: string; art?: string } & Point)[];
  /** Pasos a otras zonas, abiertos desde cierto paso. */
  gates: (Point & { to: string; from: number; label: string })[];
}
export interface Chapter {
  /** Cambia cuando el capítulo se reescribe: lo que estuviera a medias empieza de nuevo. */
  v?: number;
  id: string; title: string; hero: Element; zones: Zone[];
  intro: Line[]; steps: Step[]; sides: Side[]; outro: Line[]; prize: number;
  /** Cómo se presenta al elegir camino. */
  place: string; short: string; hook: string;
  /** Explicaciones al llegar a un nivel. */
  lessons: Record<number, Line[]>;
}
export const everyone = (c: Chapter): Villager[] => c.zones.flatMap((z) => z.villagers);
export const amount = (q: Side): number => { const g = q.goal; return 'n' in g ? g.n : 'spots' in g ? g.spots.length : 'rings' in g ? g.rings.length : 'flock' in g ? g.flock.at.length : 'clues' in g ? g.clues.length : 1; };
