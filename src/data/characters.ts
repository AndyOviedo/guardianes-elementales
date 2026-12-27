export type Element = 'fuego' | 'hielo' | 'luz' | 'oscuridad' | 'rayo';

export interface Stats {
  maxHp: number;
  attack: number;
  defense: number;
  moveSpeed: number;
  /** Multiplicador de velocidad de ataque: 1 = ritmo base del arma. */
  attackSpeed: number;
  critChance: number;
  critDamage: number;
  pickupRadius: number;
}

export interface Weapon {
  kind: 'slash' | 'shot';
  /** Segundos entre ataques con attackSpeed = 1. */
  interval: number;
  /** Distancia a la que busca objetivo. */
  range: number;
  /** Multiplicador sobre el ataque del personaje. */
  power: number;
  /** slash: apertura en radianes. */
  arc?: number;
  /** slash: cuánto crece el alcance por nivel y por evolución. */
  reach?: { level: number; evo: number };
  /** Multiplicador del daño por evolución. */
  sharpen?: number;
  /** shot: velocidad, enemigos que atraviesa y radio de explosión al impactar. */
  speed?: number;
  pierce?: number;
  blast?: number;
}

export interface Character {
  id: Element;
  title: string;
  weaponName: string;
  blurb: string;
  color: number;
  stats: Stats;
  weapon: Weapon;
  special: Special;
}

/** Ataque especial: golpea varias veces a todo lo que hay en pantalla. */
export interface Special {
  name: string;
  /** Cómo lo dice en voz alta. */
  japanese: string;
  text: string;
  /** Daño total, como multiplicador del ataque. */
  power: number;
  waves: number;
  /** Parte del daño que hace el primer golpe; sin esto, todos por igual. */
  first?: number;
  /** Golpe final: en qué segundo llega y qué parte del daño hace. */
  finale?: { at: number; share: number };
  /** Segundos que dura la acción, y en qué momento empiezan y cuánto se reparten los golpes. */
  time: number;
  start: number;
  span: number;
  /** El personaje está ocupado y no hace su ataque básico. */
  busy?: boolean;
  /** Parte de la vida máxima que recupera. */
  heal?: number;
  /** Segundos que congela. */
  freeze?: number;
}

export const CHARACTERS: Record<Element, Character> = {
  fuego: {
    id: 'fuego', title: 'Espadachina de Fuego', weaponName: 'Espada larga', color: 0xff6a2b,
    blurb: 'Tajos lentos y devastadores que dejan el suelo ardiendo.',
    stats: { maxHp: 140, attack: 30, defense: 6, moveSpeed: 165, attackSpeed: 1, critChance: 0.05, critDamage: 1.6, pickupRadius: 85 },
    weapon: { kind: 'slash', interval: 1.1, range: 150, power: 1, arc: 2.7, reach: { level: 0.025, evo: 1.07 }, sharpen: 1.5 },
    special: { name: 'Cataclismo ígneo', japanese: '紅蓮大災厄', text: 'Un mar de fuego arrasa la pantalla y deja el suelo ardiendo.', power: 17, waves: 3, time: 1.1, start: 0.12, span: 0.9 },
  },
  hielo: {
    id: 'hielo', title: 'Espadachina de Hielo', weaponName: 'Dagas dobles', color: 0x6fd6ff,
    blurb: 'Cortes en X que acumulan frío hasta congelar.',
    stats: { maxHp: 115, attack: 14, defense: 4, moveSpeed: 200, attackSpeed: 1, critChance: 0.12, critDamage: 1.6, pickupRadius: 85 },
    weapon: { kind: 'slash', interval: 0.42, range: 135, power: 0.6, arc: 2.1 },
    special: { name: 'Cero absoluto', japanese: '絶対零度', text: 'Detiene el mundo, cruza la pantalla trazando una estrella de tajos y la rompe como un cristal con dos dagas gigantes.', power: 42, waves: 2, first: 0.1, time: 2.7, start: 0.12, span: 4.06, busy: true, freeze: 4 },
  },
  luz: {
    id: 'luz', title: 'Lancera de Luz', weaponName: 'Lanza sagrada', color: 0xffe27a,
    blurb: 'La más veloz. Sus lanzas de luz atraviesan filas enteras.',
    stats: { maxHp: 116, attack: 12, defense: 4, moveSpeed: 230, attackSpeed: 1, critChance: 0.1, critDamage: 1.5, pickupRadius: 85 },
    weapon: { kind: 'shot', interval: 0.28, range: 620, power: 1, speed: 950, pierce: 4 },
    special: { name: 'Juicio celestial', japanese: '天界の審判', text: 'Alza la lanza, despliega sus alas y embiste a la velocidad de la luz por toda la pantalla, dejando plumas que se vuelven polvo dorado. También te cura.', power: 70, waves: 13, time: 3.15, start: 1.135, span: 1.534, finale: { at: 2.72, share: 0.3 }, busy: true, heal: 0.25 },
  },
  oscuridad: {
    id: 'oscuridad', title: 'Semivampira Oscura', weaponName: 'Guadaña de sombras', color: 0xa35bff,
    blurb: 'Desgarra el espacio y convierte a sus enemigos en cenizas.',
    stats: { maxHp: 108, attack: 21, defense: 5, moveSpeed: 178, attackSpeed: 1, critChance: 0.08, critDamage: 1.8, pickupRadius: 85 },
    weapon: { kind: 'slash', interval: 1.0, range: 155, power: 1, arc: 4.2, reach: { level: 0.02, evo: 1.07 }, sharpen: 1.5 },
    special: { name: 'Eclipse carmesí', japanese: '深紅の月蝕', text: 'Desgarra la pantalla y lanza su guadaña, que la recorre girando y vuelve a su mano. Le devuelve vida.', power: 19, waves: 2, time: 2.7, start: 0.12, span: 0.9, busy: true, heal: 0.35 },
  },
  rayo: {
    id: 'rayo', title: 'Aventurero del Rayo', weaponName: 'Pistolas duales', color: 0x4d8dff,
    blurb: 'Dispara dos pistolas a la vez, con balas que estallan en fuego.',
    stats: { maxHp: 118, attack: 16, defense: 4, moveSpeed: 215, attackSpeed: 1, critChance: 0.08, critDamage: 1.6, pickupRadius: 85 },
    weapon: { kind: 'shot', interval: 0.34, range: 520, power: 0.72, speed: 1100, pierce: 0, blast: 46, sharpen: 1.5 },
    special: { name: 'Tempestad final', japanese: '終焉の嵐', text: 'Gira disparando en espiral dentro de una esfera de rayos, hasta que toda la energía estalla con un relámpago colosal.', power: 34, waves: 6, time: 2.6, start: 0.3, span: 1.7, finale: { at: 2.15, share: 0.4 }, busy: true },
  },
};

export const ELEMENTS = Object.keys(CHARACTERS) as Element[];
