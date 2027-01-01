import { CHARACTERS, type Element, type Stats } from '../data/characters';
import type { EnemyType } from '../data/enemies';
import { EVOLVE_LEVEL, SKILLS, skillAt, weaponAt, type Skill } from '../data/skills';
import { BOON, SHIELD_TIME, SHIELD_WAIT, isBoon, type Boon } from './boons';
import { MAGNET_SECONDS, SLOW_PACE, applyCard, drawCards, replayStats, type Card, type CardTarget } from './cards';
import { FULL_SET, SET_EFFECTS, XG_CHANCE, applyGear, rollChronos, rollHoard, rollItem, sameItem, setProgress, type ItemRoll, type SetProgress } from './gear';
import { ANGER, LASTS, REST, newMind, pickMove, styleOf, type Blast, type Mind } from './jefes';
import { baseStats, mitigate, runXpToNext, specialCardPower, specialLevel, specialPace, specialPower } from './progression';
import { SUPPLY_MAX, type Supply } from './save';
import { nextBiome, type Biome } from '../data/biomes';
import { SLOW, Terrain } from './terrain';
import { BOSS_EVERY, HORDE, LORD, MAX_ENEMIES, PLAN, bossFor, isLord, crowd, damageScale, hpScale, ORB, orbTier, pickEnemy, refill, spawnRate, xpScale } from './waves';

const TAU = Math.PI * 2;
const SPAWN_DISTANCE = 860;
const LEASH = 1250;
const MAX_PICKUPS = 260;
const MAX_ZONES = 70;
const HIT_GRACE = 0.45;
/** Botín de los monstruos normales: casi siempre, solo experiencia. */
export const GEAR_CHANCE = 0.008;
const GEAR_COMMON = 0.3;
const MAX_GEAR = 25;
export const POTION_CHANCE = 0.018;
const POTION_GAP = 9;
const MAX_POTIONS = 5;
/** Parte de la vida que cura cada poción: pequeña, mediana y grande. */
export const POTION_HEAL = [0.08, 0.2, 0.4];
/** Imán que a veces sueltan los monstruos, y segundos mínimos entre dos. */
const MAGNET_CHANCE = 0.004;
const MAGNET_GAP = 45;
/** Probabilidad de que un jefe suelte una bomba elemental. Los de dominio la sueltan siempre. */
export const BOMB_CHANCE = 0.25;
/** Golpe de la bomba a un jefe; a los demás los elimina. */
const BOMB_BOSS = 40;
/** La bomba se lanza con la mano: cuándo la suelta, cuándo cae y hasta dónde llega. */
export const TOSS = { release: 0.38, land: 0.82, reach: 240 };
/** Forma demonio de Oscuridad, su especial: cuánto dura, lo que corre de más, y sus garras. Nada la hiere mientras tanto, y al acabar queda agotada un momento. */
export const DEMON = { time: 7, speed: 1.9, every: 0.15, range: 430, radius: 66, power: 1.15, drain: 0.002, cocoon: 1, tired: 1.6 };
/** Danza de garras, el golpe final de la forma demonio: segundos antes del final en que empieza, y cuándo y cuánto golpea cada zarpazo a todo lo que se ve; `last` es el estallido de la esfera negra. */
export const RAGE = { time: 2.9, hits: Array.from({ length: 16 }, (_, i) => 0.5 + i * 0.07), power: 3, last: 2.2, crush: 48 };
/** Aura de Ventisca: a qué velocidad deja a los monstruos y a los jefes que alcanza, y lo que tarda en soltarlos. */
export const HALO = { pace: 0.3, boss: 0.65, linger: 0.7 };
/** Lo que tarda en volver a formarse una burbuja que ha estallado, y lo que alcanza su estallido. */
export const BUBBLE = { back: 0.55, burst: 1.8, power: 2.1 };
const COIN_CHANCE = 0.06;
/** Piezas que suelta cada jefe, todas del mismo conjunto. */
export const BOSS_PIECES = 3;
/** Botín de un jefe de dominio: más piezas, y cada rango más probable que el anterior de lo normal. */
export const LORD_PIECES = 5;
export const LORD_LUCK = 1.35;
/** Ningún golpe quita más que esta parte de la vida: un jefe de dominio no derrota de una vez a quien está sano. */
const MAX_HIT = 0.4;
/** Cada cuántos jefes derrotados cambia el bioma. */
export const BIOME_EVERY = 2;
/** Parte de la vida máxima que debe quitar un golpe para que sea daño grave. */
const GRAVE_HIT = 0.2;
/** Los pies de quien juega respecto a su centro, y lo que ocupa. */
export const FOOT = 17;
const GIRTH = 13;
export const FREEZE_AT = 5;
export const DASH_COOLDOWN = 2;
const DASH_TIME = 0.18;
/** Lo que corre el dash no pasa de aquí: con el conjunto de Chronos cruzaría varias pantallas. */
const DASH_TOP = 400;
/** Con el dash a punto de acabar ya se puede encadenar el siguiente. */
const DASH_CHAIN = 0.08;
/** Especial de Rayo: vueltas y disparos de cada pistola por segundo. */
const SPINS = 2.6;
const SPRAY = 44;
/** Lo que gira Rayo entre dos balas seguidas de su espiral. */
export const ARM_TURN = (SPINS * Math.PI * 2) / SPRAY;

export interface Enemy {
  type: EnemyType;
  boss: boolean;
  /** Jefe de dominio: el doble de fuerte, con mucha más vida y mejor botín. */
  lord: boolean;
  /** Lo ha eliminado la bomba: su estallido ocupa el sitio del humo. */
  blasted?: boolean;
  /** Lo ha deshecho el chasquido de Tiempo: se vuelve polvo en vez de caer. */
  dusted?: boolean;
  x: number; y: number; r: number;
  hp: number; maxHp: number;
  damage: number; speed: number; xp: number;
  burnDps: number; burnTime: number; burnBy: string;
  chill: number; chillTime: number; frozen: number; /** Segundos que le quedan de ir despacio por el halo de Ventisca. */ iced: number;
  /** Segundos que le quedan atrapado en el tiempo lento de las dagas del conjunto de Tiempo. */
  slowed: number;
  /** Segundos de destello tras recibir un golpe. */
  flash: number;
  /** Jefes: tiempo hasta el próximo ataque y embestida en curso. */
  castIn: number; dash: number; dashX: number; dashY: number;
  /** Jefes: el ataque que tienen entre manos. */
  mind?: Mind;
  /** Segundos que le quedan a su gesto de ataque. */
  attack: number;
  /** Retardo entre golpes de las guadañas giratorias. */
  orbitWait: number;
  /** Refuerzo: llega porque quien juega elimina la horda muy deprisa. */
  extra?: boolean;
  /** Lo ha llamado un jefe. */
  summoned?: boolean;
  dead: boolean;
}

export interface Shot {
  hostile: boolean;
  x: number; y: number; vx: number; vy: number; r: number;
  damage: number; pierce: number; blast: number; life: number;
  hit: Set<Enemy>;
  /** Ataque del que sale, para saber cuánto daño hace cada uno. */
  by: string;
  /** Chakram: se frena, da la vuelta y regresa a la mano. `age` es lo que lleva en el aire y `turn`, cuándo da la vuelta. */
  back?: { age: number; turn: number; speed: number; curve: number };
  /** Tajo helado del conjunto de Hielo: una X que congela a su paso. */
  cross?: boolean;
  /** Proyectil grande de un conjunto. */
  look?: 'ola' | 'tornado' | 'daga' | 'iman' | 'astro';
  /** Persigue al enemigo más cercano que aún no ha tocado: radianes que puede girar por segundo. */
  seek?: number;
  /** Vuelve a golpear a los mismos cada tantos segundos. */
  again?: { every: number; in: number };
  /** Bala cargada del conjunto de Rayo: roja, enorme y no se detiene. */
  charged?: boolean;
  /** Balas evolucionadas de Rayo: la pareja se cruza girando. `twist` es lo que avanza en cada vuelta y `turn`, su fase al salir. */
  helix?: { x: number; y: number; gone: number; age: number; side: number; wide: number; twist: number; whirl: number; turn: number };
  /** Bala del giro del especial de Rayo: su número y desde dónde salió. Las seguidas forman un brazo de la espiral. */
  arm?: { n: number; x: number; y: number };
}

/** Ráfaga evolucionada de Rayo: parejas de balas por ataque y segundos entre ellas. */
const PAIRS = 10, PAIR_GAP = 0.034;
/** Fase y separación de una bala en hélice a cierta distancia de su salida. */
export function helixAt(h: NonNullable<Shot['helix']>, at: number): { phase: number; off: number } {
  const phase = h.turn + (at / h.twist) * TAU - h.age * h.whirl;
  return { phase, off: h.side * h.wide * Math.min(1, at / 60) * Math.sin(phase) };
}

/** Círculo que abarca la X de Hielo: misma superficie y mismo alcance que un tajo en arco. */
export function crossOf(range: number, arc: number): { ahead: number; r: number } {
  const r = range * Math.sqrt(Math.min(TAU, arc) / TAU);
  return { ahead: range - r, r };
}
/** Cero absoluto: cuándo empieza la carrera de tajos, cuánto dura cada uno, cuándo caen las dagas y cuándo se rompe todo. */
export const ZERO = { from: 0.3, leg: 0.16, legs: 7, daggers: 1.72, shatter: 2.15 };
/** Vértices de la estrella de siete puntas que traza, en orden. De -1 a 1 en la pantalla; el último cierra la figura. */
export const STAR = Array.from({ length: ZERO.legs + 1 }, (_, i) => {
  const a = -Math.PI / 2 + (i * 3 * TAU) / ZERO.legs;
  return { x: Math.cos(a) * 0.86, y: Math.sin(a) * 0.82 };
});
/** Juicio celestial: cuándo echa a volar, cuántas veces embiste y cuánto tarda cada una. En `rush` llega al borde; el resto lo pasa allí, tomando impulso.
 *  Tras `calm` embestidas acelera: las últimas duran `fast` y llenan tres segundos. `cry` es cuándo lo anuncia. `hits`: a cuántos golpes normales equivale todo el vuelo. */
export const LIGHT = { from: 1.05, legs: 77, calm: 17, leg: 0.14, fast: 0.05, rush: 0.62, cry: 2.3, hits: 68 };
/** Segundo del especial en que empieza cada embestida, y lo que dura. */
export const legAt = (i: number): number => LIGHT.from + Math.min(i, LIGHT.calm) * LIGHT.leg + Math.max(0, i - LIGHT.calm) * LIGHT.fast;
export const legTime = (i: number): number => (i < LIGHT.calm ? LIGHT.leg : LIGHT.fast);
/** Tiempo detenido, que sigue al especial de Tiempo: cuánto dura, a qué ritmo quedan los enemigos, y la embestida arcoíris del último segundo. */
export const STASIS = { time: 9, pace: 0.03, blitz: 1, legs: 14, leg: 0.064, rush: 0.8, power: 4, crush: 48 };
/** Al volver el tiempo cuenta hasta tres con calma: cuándo dice cada número y cuándo acaba. Con el tres chasquea los dedos: la onda avanza a `speed` y deshace a los enemigos; a los jefes les hace `boss`. */
export const COUNT = { at: [0.25, 1.75, 3.75], end: 4.7, speed: 900, boss: 60 };
/** Bordes que toca, en orden, de -1 a 1 en la pantalla. Sale del centro y vuelve a él. */
export const BOUNCES = [[0, 0], [0.95, -0.5], [-0.95, 0.12], [0.36, 0.9], [-0.55, -0.9], [0.95, 0.36], [-0.95, -0.58], [0.08, 0.9], [0.72, -0.9], [-0.95, 0.6], [0.95, 0.72], [-0.28, -0.9], [-0.76, 0.9], [0.95, -0.2], [-0.95, -0.34], [0.5, 0.9], [0.2, -0.9], [0.95, 0.54], [-0.95, 0.28], [0, -0.9], [0, 0]]
  .map(([x, y]) => ({ x, y }));
/** Adónde llega cada embestida de Luz: sale del centro, recorre los bordes una y otra vez, y vuelve. */
export const lightSpot = (i: number): { x: number; y: number } => (i <= 0 || i >= LIGHT.legs ? BOUNCES[0] : BOUNCES[1 + ((i - 1) % (BOUNCES.length - 2))]);
/** Tajo en X de Hielo: tamaño al salir, lo que crece con cada enemigo que atraviesa y hasta cuánto. */
export const CROSS = { size: 58, grow: 1.07, top: 2.6 };
/** Rayo carga su disparo rojo durante estos segundos; hace un 38 % más de daño que sus balas. */
export const LOAD_TIME = 1.4;
export const ICICLES = 'lluvia_carambanos';
export const CHARGED = 1.38;
/** Cada cuántos ataques lanza Hielo el tajo de su conjunto. */
export const CROSS_EVERY = 5;
/** Quienes no caminan mientras hacen su especial. */
const STILL = new Set<Element>(['oscuridad', 'hielo', 'luz', 'fuego', 'agua', 'viento', 'tierra', 'tiempo', 'metal', 'flora', 'astral']);
/** Ocaso de la galaxia: hasta `from` flota y lanza planetas; después se abre el agujero negro. Mientras dura, los enemigos van a `pace`. */
export const GRAVITY = { from: 7, pace: 0.2, first: 1, every: 0.42, fall: 0.6, radius: 125, power: 7, press: 0.55, crush: 8 };
/** Fin del tiempo: cuándo empieza a saltar entre grietas y cuánto tarda cada salto. */
export const RIFT = { from: 0.55, leg: 0.17 };
/** Sitios donde aparece, de -1 a 1 en la pantalla. */
export const RIFTS = [[-0.6, -0.45], [0.55, 0.4], [0.1, -0.7], [-0.75, 0.35], [0.8, -0.3], [-0.2, 0.7], [0.35, -0.1], [-0.4, 0.05], [0.65, 0.75], [0, 0.2]].map(([x, y]) => ({ x, y }));
/** Furia del titán: en qué momentos cae cada puñetazo, y cuánto salta entre uno y otro. */
export const SLAMS = [0.55, 1.15, 2.2];
/** Segundos que tarda en volver a golpear el eco de Tiempo. */
export const ECHO = 0.42;
/** Dagas del conjunto de Tiempo: cuánto dura su tiempo lento y a qué velocidad deja a los monstruos y a los jefes. */
export const LINGER = { time: 3, pace: 0.35, boss: 0.65 };
/** Tajos de Filo eterno: a media luna, b diagonal, c doble estocada, d giro completo, e cruzado. */
export type Form = 'a' | 'b' | 'c' | 'd' | 'e';
/** Combo de cada evolución. Un ataque usa la primera serie y el siguiente, la otra. */
export const COMBOS: Form[][][] = ['abe bca', 'abce bace', 'abed bcad', 'abced bacad'].map((q) => q.split(' ').map((s) => [...s] as Form[]));
/** Daño de todos los tajos de un combo, y el del eco que lo cierra, respecto a la fuerza del arma. */
const COMBO_POWER = 2.3, COMBO_ECHO = 1;
/** Combos de Hielo: diagonales que forman la X, medias lunas, estocadas y giros. Cada evolución suma tajos, y el último siempre es la cruz. */
export const ICE_COMBOS: Form[][][] = ['bbae bbce', 'bbace bbdae', 'bbacbe bbdcae', 'bbacdbbe bbdacbae'].map((q) => q.split(' ').map((s) => [...s] as Form[]));
/** Lo que suma un combo entero, en golpes del arma, y el frío que deja. */
const ICE_POWER = 2, ICE_CHILL = 1.2;
/** Emperatriz glacial, la transformación de Hielo: cuánto dura, lo que corre y ataca de más, su alcance, cada cuántos ataques lanza la cruz y con qué fuerza, la vida que recupera al transformarse, el frío que la rodea y el estallido al irse. Nada la hiere mientras tanto. */
export const FROST = { time: 9, speed: 1.45, haste: 1.6, reach: 1.15, every: 4, cross: 4, heal: 0.25, aura: 175, burst: 330, power: 6 };

export interface Pickup { kind: 'exp' | 'moneda' | 'equipo' | 'vida' | 'iman' | 'bomba'; /** En las pociones, su tamaño: 0, 1 o 2. */ value: number; /** Color del orbe de experiencia: verde, azul o dorado. */ tier?: number; item?: ItemRoll; fromBoss?: boolean; x: number; y: number; pulled: boolean; speed: number }
export interface Zone { x: number; y: number; r: number; damage: number; time: number; total: number; tick: number; by: string; /** Estela ardiente: hacia dónde caminaba, con qué pie pisó, y si ya es un camino en llamas. */ step?: { angle: number; foot: 1 | -1; path: boolean } }
interface Strike { by: string; x: number; y: number; r: number; damage: number; delay: number; leavesZone: boolean; evo?: number; look?: 'blast' | 'quake' | 'echo' | 'grove' }
/** Polo de Metal o agujero negro de Astral: atrae a los que están cerca y al apagarse los aplasta. */
export interface Well { by: string; x: number; y: number; r: number; power: number; time: number; total: number; tick: number; evo: number }
const clamp = (v: number, top: number) => Math.max(-top, Math.min(top, v));
export const WELL = { time: 1.15, speed: 330, crush: 0.62 };

/** Sucesos visuales: la simulación los emite y el dibujo los consume. */
export type Fx =
  | { t: 'slash'; x: number; y: number; angle: number; arc: number; r: number; mirrored: boolean; evo?: number; form?: Form; /** Segundos hasta el tajo siguiente del combo. */ gap?: number; last?: boolean }
  /** Tiempo hace un gesto al usar una habilidad. */
  | { t: 'cast'; id: string }
  | { t: 'nova'; x: number; y: number; r: number; evo: number }
  | { t: 'strike' | 'blast' | 'quake' | 'echo' | 'grove' | 'ash' | 'aura'; x: number; y: number; r: number; /** Evolución de la habilidad que lo lanza. */ evo?: number }
  /** Pozo de gravedad o de magnetismo: nace y, al final, aplasta. */
  | { t: 'well' | 'implode'; x: number; y: number; r: number; evo: number }
  /** Pulso de Metal al tocar a un enemigo. */
  | { t: 'pulse'; x: number; y: number }
  /** Lanzas de Luz que salen en círculo. */
  | { t: 'fan'; x: number; y: number; evo: number }
  /** Carámbanos de Hielo: salen en círculo, y cada golpe salta en esquirlas. */
  | { t: 'icicles'; x: number; y: number; r: number } | { t: 'icicle'; x: number; y: number; angle: number; r: number } | { t: 'finale' } | { t: 'planet'; x: number; y: number; r: number; delay: number; n: number } | { t: 'press' } | { t: 'dusk' }
  /** Bomba lanzada, y cada enemigo al que alcanza. */
  | { t: 'toss' } | { t: 'ignite'; x: number; y: number } | { t: 'poof'; x: number; y: number } | { t: 'bomb'; x: number; y: number } | { t: 'barrel'; x: number; y: number; r: number } | { t: 'bombed'; x: number; y: number; r: number }
  /** Una burbuja estalla al tocar a un enemigo. */
  | { t: 'pop'; x: number; y: number; r: number }
  /** Oscuridad: la envuelve la sombra, sale convertida en demonio, araña, y vuelve a ser ella. */
  | { t: 'cocoon' } | { t: 'demon' } | { t: 'claw'; x: number; y: number; r: number; angle: number; n: number } | { t: 'rage' } | { t: 'rip'; last: boolean } | { t: 'undemon' }
  /** Hielo se transforma, y al acabar sus alas estallan. */
  | { t: 'frost' } | { t: 'thaw' }
  /** Tiempo: se detiene todo, llega la embestida final y el tiempo vuelve a correr. */
  | { t: 'stasis' } | { t: 'blitz' } | { t: 'stasisEnd' }
  /** Tiempo cuenta: con el tres chasquea los dedos, y la onda deshace a cada enemigo. */
  | { t: 'count'; n: 1 | 2 | 3 } | { t: 'dust'; enemy: Enemy }
  /** Luz avisa de que va a acelerar, acelera, y al acabar dice que se ha divertido. */
  | { t: 'hasten' } | { t: 'swift' } | { t: 'cheer' }
  | { t: 'warn'; x: number; y: number; r: number; delay: number; foe?: boolean; evo?: number }
  | { t: 'beam'; x: number; y: number; angle: number; length: number; width: number; evo: number }
  | { t: 'chain'; points: { x: number; y: number }[]; evo: number }
  | { t: 'hit'; x: number; y: number; damage: number; crit: boolean; /** Lo ha eliminado el Sello del verdugo. */ doom?: boolean }
  | { t: 'death'; x: number; y: number; enemy: Enemy }
  | { t: 'special'; life: number }
  /** Rayo de una tormenta de Historia. */
  | { t: 'thunder'; x: number; y: number } | { t: 'cloud'; x: number; y: number; delay: number }
  /** Un pilar revienta; el que embiste carga, pisa o coge fuerza de un pilar. */
  | { t: 'pillar'; x: number; y: number } | { t: 'stomp'; x: number; y: number } | { t: 'feed'; x: number; y: number; to: { x: number; y: number } }
  /** Cada enemigo alcanzado por un golpe del especial. */
  | { t: 'impact'; x: number; y: number; r: number }
  /** Salto de Tiempo a otra grieta, y puñetazo de Tierra. */
  | { t: 'rift'; x: number; y: number; angle: number } | { t: 'slam'; n: number }
  | { t: 'edge' } | { t: 'cut' } | { t: 'daggers' } | { t: 'shatter' }
  | { t: 'charged'; angle: number } | { t: 'pierced'; x: number; y: number }
  | { t: 'dash'; x: number; y: number }
  /** Escudo elemental: se enciende, para un golpe y se apaga. */
  | { t: 'boon'; id: Boon } | { t: 'ward' } | { t: 'warded'; angle: number } | { t: 'wardEnd' }
  /** El tiempo se ralentiza y vuelve a su ritmo. */
  | { t: 'slow' } | { t: 'slowEnd' }
  | { t: 'attack'; angle: number; every: number } | { t: 'hurt'; grave: boolean } | { t: 'heal' } | { t: 'level' }
  | { t: 'loot'; item: ItemRoll }
  | { t: 'biome'; biome: Biome }
  | { t: 'pick'; kind: 'exp' | 'moneda' | 'iman' | 'bomba' }
  | { t: 'boss' | 'bossDown' | 'furia'; name: string; lord: boolean } | { t: 'brinco' | 'caida'; x: number; y: number };

export interface Input { x: number; y: number }

export class World implements CardTarget {
  readonly element: Element;
  stats: Stats;
  hp: number;
  magnetTime = 0;
  mastery = 0;
  /** Bombas guardadas. Las pone quien crea la partida y las guarda al cambiar. */
  bombs = 0;
  skills = new Map<string, number>();

  /** `special`: detenido mientras se ve la viñeta del ataque especial. */
  state: 'playing' | 'cards' | 'special' | 'dead' = 'playing';
  cards: Card[] = [];
  time = 0;
  level = 1;
  xp = 0;
  kills = 0;
  coins = 0;
  /** Toda la experiencia de la partida, para el nivel permanente. */
  totalXp = 0;
  /** Equipo recogido en esta partida. */
  loot: ItemRoll[] = [];
  /** Lo que lleva puesto ahora. */
  gear: ItemRoll[];
  protected base: Stats;
  /** Atributos sin el equipo. */
  get bare(): Stats { return this.base; }
  /** En Historia no hay cartas: el nivel y las habilidades son del personaje. */
  readonly tale: boolean = false;
  /** Monedas que ya tenía antes de esta partida, si se enseñan juntas. */
  purse = 0;
  private taken: string[] = [];
  /** Piezas que ya tiene: las repetidas se convierten en monedas. */
  private owned: Set<string>;
  private potionIn = 0;
  private magnetIn = 15;
  /** Enemigos a los que la bomba está a punto de alcanzar. */
  private bombed: { delay: number; foe: Enemy }[] = [];
  /** Conjunto que forma lo que lleva puesto. */
  set?: SetProgress;
  /** Fuerza del efecto de conjunto; 0 si no hay conjunto completo. */
  setPower = 0;

  x = 0; y = 0;
  facing = 1;
  moving = false;
  grace = 0;
  orbitAngle = 0;

  /** Bajas acumuladas para el especial. */
  charge = 0;
  specialsUsed = 0;
  /** Dashes seguidos que permite, los que quedan y lo que falta para recuperarlos todos. */
  dashes = 1;
  dashLeft = 1;
  dashIn = 0;
  /** Nivel del ataque especial, según el del personaje. */
  readonly specialLevel: number;
  specialCards = 0;
  /** Objetos usados en esta partida: duran hasta que acaba. */
  readonly boons = new Set<Boon>();
  private steps = 0;
  /** Escudo elemental: segundos que le quedan y los que faltan para poder encenderlo otra vez. */
  wardTime = 0;
  wardIn = 0;
  slowTime = 0;
  /** Reloj de los enemigos: corre más despacio con el tiempo lento. */
  foeTime = 0;
  /** Medio ancho y medio alto de lo que se ve; lo ajusta el dibujo. */
  view = { w: 711, h: 400 };

  enemies: Enemy[] = [];
  shots: Shot[] = [];
  /** Golpes de los jefes que avisan en el suelo. */
  blasts: Blast[] = [];
  /** Acción del especial en curso. */
  act?: { t: number; total: number };
  /** Giro del especial de Rayo, en radianes. */
  spin = 0;
  /** Hielo y Luz durante su especial: por dónde van cruzando la pantalla. */
  /** Bomba en el aire: segundos desde que alza la mano, y dónde caerá. */
  toss?: { t: number; x: number; y: number };
  /** Segundos que le quedan a la forma demonio, y al agotamiento de después. */
  demon = 0;
  tired = 0;
  /** Segundos que quedan con el tiempo detenido. */
  stasis = 0;
  /** Último segundo del tiempo detenido: embiste a todo lo que se ve. */
  get blitzing(): boolean { return this.stasis > 0 && this.stasis <= STASIS.blitz; }
  /** Segundos que lleva contando, ya con el tiempo en marcha. */
  count?: number;
  private dusted: { delay: number; foe: Enemy }[] = [];
  /** Lo que le falta a cada burbuja para volver a formarse. */
  private popped: number[] = [];
  phantom?: { x: number; y: number; angle: number; leg: number };
  pickups: Pickup[] = [];
  zones: Zone[] = [];
  wells: Well[] = [];
  /** Hacia dónde arrastran a todos los especiales de Metal y de Astral. */
  pole = { x: 0, y: 0 };
  fx: Fx[] = [];

  private strikes: Strike[] = [];
  private gestureIn = 1;
  private attackIn = 0.3;
  private skillIn = new Map<string, number>();
  private spawnDebt = 0;
  private extraDebt = 0;
  private bosses = 0;
  /** Orden de los jefes. Las partidas de verdad lo barajan. */
  plan = PLAN;
  bossesDown = 0;
  biome: Biome;
  /** Obstáculos del bioma actual. */
  terrain: Terrain;
  private attacks = 0;
  /** Ráfaga de Rayo en curso. */
  private volley = { left: 0, in: 0, gap: 0, angle: 0, power: 0 };
  private sprayed = 0;
  /** Daño hecho por cada ataque desde `dealtFrom`: el arma, cada habilidad, `especial`, `conjunto` y `bomba`. */
  dealt = new Map<string, number>();
  dealtFrom = 0;
  /** Ataque que está golpeando ahora. */
  private by = '';
  private supplyWait = 0;
  private cuts: { delay: number; angle: number; combo?: { form: Form; share: number; gap: number; last: boolean; mirrored: boolean } }[] = [];
  private waves: { delay: number; power: number }[] = [];
  protected shield = 0;
  private spray = 0;
  private dashTime = 0;
  private dashDir = { x: 1, y: 0 };
  heading = { x: 1, y: 0 };

  constructor(element: Element, permLevel: number, protected rng: () => number = Math.random, gear: ItemRoll[] = [], owned: ItemRoll[] = gear) {
    this.element = element;
    this.specialLevel = specialLevel(permLevel);
    this.base = this.stats = baseStats(CHARACTERS[element], permLevel);
    this.hp = this.stats.maxHp;
    this.gear = gear;
    this.owned = new Set(owned.map(sameItem));
    this.biome = nextBiome(rng);
    this.terrain = new Terrain(this.biome);
    this.wear(gear);
  }

  /** Cambia el equipo en plena partida. Conserva las cartas elegidas y la proporción de vida. */
  wear(gear: ItemRoll[], owned?: ItemRoll[]): void {
    const part = this.hp / this.stats.maxHp;
    this.gear = gear;
    if (owned) this.owned = new Set(owned.map(sameItem));
    this.refresh();
    this.hp = this.stats.maxHp * part;
    const set = this.set = setProgress(gear);
    this.setPower = set?.active ? SET_EFFECTS[this.element].value(set.rarity + 1) * (set.full ? FULL_SET : 1) : 0;
  }

  /** Estadísticas con el equipo, los objetos usados y las cartas. */
  protected refresh(): void {
    const s = applyGear(this.base, this.gear, this.element);
    if (this.boons.has('frenesi')) s.attackSpeed *= BOON.haste;
    if (this.boons.has('hierro')) s.defense *= BOON.armor;
    this.stats = replayStats(this, this.taken, s);
  }

  /** Para las pruebas de equilibrio: pone el arma (1 a 13) o una habilidad (0 a 13) a un nivel y vuelve a medir desde cero. */
  tune(id: string, level: number): void {
    if (id === this.element) this.mastery = Math.max(1, level) - 1;
    else if (level) this.skills.set(id, level);
    else this.skills.delete(id);
    this.dealt.clear();
    this.dealtFrom = this.time;
  }

  /** Nunca se pone sola: quien juega decide cuándo cambiar su conjunto. Las repetidas también se guardan. */
  private takeGear(p: Pickup): void {
    const item = p.item!;
    this.owned.add(sameItem(item));
    this.loot.push(item);
    this.fx.push({ t: 'loot', item });
  }

  get boss(): Enemy | undefined {
    return this.enemies.find((e) => e.boss);
  }

  /** Cada especial pide más bajas que el anterior. */
  get chargeNeed(): number {
    return Math.min(400, 60 + 30 * this.specialsUsed);
  }

  /** Detiene el combate para la viñeta. El golpe llega con `releaseSpecial`. */
  useSpecial(): boolean {
    if (this.state !== 'playing' || this.charge < this.chargeNeed || this.act || this.demon || this.frost || this.stasis || this.count !== undefined) return false;
    this.charge = 0;
    this.specialsUsed++;
    this.state = 'special';
    return true;
  }

  releaseSpecial(): void {
    if (this.state !== 'special') return;
    const s = CHARACTERS[this.element].special;
    this.state = 'playing';
    this.shield = s.time + 0.4;
    this.act = { t: 0, total: s.time };
    this.spin = 0;
    this.spray = 0;
    this.pole = { x: this.x + (this.facing || 1) * this.view.w * 0.36, y: this.y - this.view.h * 0.14 };
    this.shots = this.shots.filter((x) => !x.hostile);
    this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * (s.heal ?? 0));
    // Las embestidas rápidas de Luz golpean la mitad. Dure lo que dure el vuelo, el daño total es el mismo.
    if (this.element === 'luz') this.waves = Array.from({ length: LIGHT.legs }, (_, i) => ({ delay: legAt(i) + legTime(i) * LIGHT.rush, power: ((s.power * (1 - s.finale!.share)) / 60) * (LIGHT.hits / (LIGHT.calm + (LIGHT.legs - LIGHT.calm) / 2)) * (i < LIGHT.calm ? 1 : 0.5) }));
    else this.waves = Array.from({ length: s.waves }, (_, i) => ({ delay: s.start + (i * s.span) / s.waves, power: s.first ? s.power * (i ? (1 - s.first) / (s.waves - 1) : s.first) : (s.power * (1 - (s.finale?.share ?? 0))) / s.waves }));
    if (s.finale) this.waves.push({ delay: s.finale.at, power: s.power * s.finale.share });
    if (this.element === 'astral') this.waves.push({ delay: GRAVITY.press, power: GRAVITY.crush });
    this.fx.push({ t: 'special', life: s.time + 0.3 });
  }

  /** Detiene el combate un momento para otra viñeta, y lo reanuda. */
  hold(): boolean {
    if (this.state !== 'playing') return false;
    this.state = 'special';
    return true;
  }
  resume(): void { if (this.state === 'special') this.state = 'playing'; }

  get dashing(): boolean { return this.dashTime > 0; }
  dash(): boolean {
    if (this.state !== 'playing' || this.dashLeft < 1 || this.dashTime > DASH_CHAIN || this.stopped || this.floating) return false;
    this.dashLeft--;
    this.dashIn = DASH_COOLDOWN;
    this.dashTime = DASH_TIME;
    this.shield = Math.max(this.shield, DASH_TIME + 0.12);
    this.dashDir = { ...this.heading };
    return true;
  }

  /** Mientras cruza la pantalla en su especial, ni camina ni lanza otros ataques. */
  private get stopped(): boolean { return (!!this.act && STILL.has(this.element) && !this.floating) || this.tired > 0 || this.raging || this.blitzing; }
  /** Astral se mueve por el aire mientras lanza planetas, pero no usa nada más. */
  get floating(): boolean { return this.element === 'astral' && !!this.act && this.act.t < GRAVITY.from; }
  /** Segundos que le quedan a la gravedad multiplicada. */
  get gravity(): number { return this.element === 'astral' && this.act ? Math.max(0, CHARACTERS.astral.special.finale!.at - this.act.t) : 0; }
  /** La forma demonio está en su golpe final. */
  get raging(): boolean { return this.demon > 0 && this.demon <= RAGE.time; }

  step(dt: number, input: Input): void {
    if (this.state !== 'playing') return;
    dt = Math.min(dt, 1 / 20);
    this.time += dt;
    this.grace = Math.max(0, this.grace - dt);
    this.magnetTime = Math.max(0, this.magnetTime - dt);
    this.supplyWait = Math.max(0, this.supplyWait - dt);
    this.shield = Math.max(0, this.shield - dt);
    // La espera cuenta desde el último dash y los devuelve todos.
    if ((this.dashIn = Math.max(0, this.dashIn - dt)) <= 0) this.dashLeft = this.dashes;
    this.potionIn = Math.max(0, this.potionIn - dt);
    this.magnetIn = Math.max(0, this.magnetIn - dt);

    this.stepWard(dt);
    const foes = dt * this.foePace;
    if (this.slowTime > 0 && (this.slowTime -= dt) <= 0) { this.slowTime = 0; this.fx.push({ t: 'slowEnd' }); }
    this.foeTime += foes;

    this.stepDemon(dt);
    this.stepFrost(dt);
    this.stepStasis(dt);
    this.stepCount(dt);
    this.movePlayer(dt, this.stopped ? { x: 0, y: 0 } : input);
    this.spawn(foes);
    this.moveEnemies(dt);
    this.stepAct(dt);
    if (this.raging) this.attackIn = 0;
    else if (this.demon > 0) this.claw(dt);
    else if (!this.tired && !this.blitzing && this.count === undefined && (!this.act || !CHARACTERS[this.element].special.busy)) this.basicAttack(dt);
    if (!this.stopped && !this.floating && this.count === undefined) this.useSkills(dt);
    this.stepWaves(dt);
    this.stepStrikes(dt);
    this.stepWells(dt);
    this.stepToss(dt);
    this.stepBomb(dt);
    this.stepZones(dt);
    this.stepShots(dt);
    this.stepBlasts(dt * this.foePace);
    this.stepPickups(dt);

    this.enemies = this.enemies.filter((e) => !e.dead);
    if (this.hp <= 0) {
      this.hp = 0;
      this.state = 'dead';
    } else {
      this.checkLevel();
    }
  }

  /** Velocidad a la que van los enemigos, sus disparos y los que llegan. */
  get foePace(): number { return this.stasis > 0 ? STASIS.pace : this.gravity > 0 ? GRAVITY.pace : this.slowTime > 0 ? SLOW_PACE : 1; }

  /** Enciende el escudo elemental, si ya lo tiene y está recargado. */
  raiseWard(): boolean {
    if (this.state !== 'playing' || !this.boons.has('escudo') || this.wardTime > 0 || this.wardIn > 0) return false;
    this.wardTime = SHIELD_TIME;
    this.fx.push({ t: 'ward' });
    return true;
  }

  private stepWard(dt: number): void {
    if (this.boons.has('amuleto')) this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * BOON.regen * dt);
    if (this.wardTime > 0) {
      if ((this.wardTime -= dt) > 0) return;
      this.wardTime = 0;
      this.wardIn = SHIELD_WAIT;
      this.fx.push({ t: 'wardEnd' });
      return;
    }
    this.wardIn = Math.max(0, this.wardIn - dt);
  }

  choose(id: string): void {
    if (this.state !== 'cards' || !this.cards.some((c) => c.id === id)) return;
    applyCard(this, id);
    if (id === 'dash') this.dashLeft++;
    if (id === 'tiempo') this.fx.push({ t: 'slow' });
    this.taken.push(id);
    this.cards = [];
    this.state = 'playing';
    this.checkLevel();
  }

  /** Usa un consumible. Devuelve false si ahora no serviría, para no gastarlo. */
  useSupply(s: Supply): boolean {
    if (this.state !== 'playing') return false;
    if (isBoon(s)) {
      if (this.boons.has(s)) return false;
      this.boons.add(s);
      if (s === 'escudo') this.raiseWard();
      else this.refresh();
      this.fx.push({ t: 'boon', id: s });
      return true;
    }
    if (this.supplyWait > 0) return false;
    if (s === 'pocion') {
      if (this.hp >= this.stats.maxHp) return false;
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.5);
    } else if (s === 'iman') {
      if (this.magnetTime > 0) return false;
      this.magnetTime = MAGNET_SECONDS;
    } else {
      const seen = this.inSight().slice(0, 8);
      if (!this.bombs || !seen.length || this.toss || this.stopped || this.floating) return false;
      this.bombs--;
      // Cae hacia donde están los más cercanos, sin pasarse de lo que alcanza el brazo.
      const dx = seen.reduce((n, e) => n + e.x, 0) / seen.length - this.x, dy = seen.reduce((n, e) => n + e.y, 0) / seen.length - this.y;
      const k = Math.min(1, TOSS.reach / (Math.hypot(dx, dy) || 1));
      this.toss = { t: 0, x: this.x + dx * k, y: this.y + dy * k };
      if (Math.abs(dx) > 1) this.facing = Math.sign(dx);
      this.fx.push({ t: 'toss' });
    }
    this.supplyWait = 0.8;
    return true;
  }

  addXp(amount: number): void {
    if (this.boons.has('tomo')) amount *= BOON.exp;
    this.xp += amount;
    this.totalXp += amount;
  }

  /** Experiencia que pide el nivel siguiente. */
  get xpNeed(): number { return runXpToNext(this.level); }

  /** De uno en uno: si hay varios niveles pendientes, salen cartas por cada uno. */
  protected checkLevel(): void {
    const need = this.xpNeed;
    if (this.xp < need) return;
    this.xp -= need;
    this.level++;
    this.fx.push({ t: 'level' });
    this.cards = drawCards(this, this.rng);
    this.state = 'cards';
  }

  // --- Movimiento -----------------------------------------------------------

  private movePlayer(dt: number, input: Input): void {
    const len = Math.hypot(input.x, input.y);
    this.moving = len > 0.1;
    if (this.moving) this.heading = { x: input.x / len, y: input.y / len };
    if (this.dashTime > 0) {
      this.fx.push({ t: 'dash', x: this.x, y: this.y });
      const move = Math.min(DASH_TOP, this.stats.moveSpeed) * 5 * Math.min(dt, this.dashTime);
      this.dashTime -= dt;
      this.walk(this.dashDir.x * move, this.dashDir.y * move);
      return;
    }
    // El bioma puede cambiar con un obstáculo justo encima.
    if (!this.moving) return this.walk(0, 0);
    const k = (this.stats.moveSpeed * (this.demon > 0 ? DEMON.speed : this.frost > 0 ? FROST.speed : this.terrain.slows(this.x, this.y + FOOT) ? SLOW : 1) * dt) / Math.max(1, len);
    this.walk(input.x * k, input.y * k);
    if (Math.abs(input.x) > 0.1) this.facing = Math.sign(input.x);
  }

  /** Avanza a pasos cortos, para no atravesar nada, y resbala por el borde de lo sólido. */
  private walk(dx: number, dy: number): void {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 8));
    for (let i = 0; i < n; i++) {
      this.x += dx / n;
      this.y += dy / n;
      const out = this.terrain.pushOut(this.x, this.y + FOOT, GIRTH);
      if (out) { this.x = out.x; this.y = out.y - FOOT; }
    }
  }

  /** Los monstruos rodean los obstáculos. Los que vuelan y los jefes no se detienen. */
  private avoid(e: Enemy, dt: number): void {
    if (e.boss || e.type.flies) return;
    const foot = e.r * 0.85, out = this.terrain.pushOut(e.x, e.y + foot, Math.min(14, e.r * 0.5));
    if (!out) return;
    e.x = out.x;
    e.y = out.y - foot;
    if (e.frozen > 0) return;
    // Sigue por el lado que más le acerca a quien juega.
    const side = (this.x - e.x) * -out.ny + (this.y - e.y) * out.nx >= 0 ? 1 : -1;
    e.x -= out.ny * side * e.speed * 0.8 * dt;
    e.y += out.nx * side * e.speed * 0.8 * dt;
  }

  /** Aparta un objeto de debajo de un obstáculo. */
  private clear(p: Pickup): void {
    const out = this.terrain.pushOut(p.x, p.y, 16);
    if (out) { p.x = out.x; p.y = out.y; }
  }

  protected moveEnemies(dt: number): void {
    const list = this.enemies, real = dt, pace = this.foePace;
    const snow = this.skills.get('ventisca'), halo = Math.max(this.frost > 0 ? FROST.aura : 0, snow ? skillAt(SKILLS.find((q) => q.id === 'ventisca')!, snow).radius : 0);
    for (const e of list) {
      e.flash -= dt;
      e.orbitWait = Math.max(0, e.orbitWait - dt);
      e.attack = Math.max(0, e.attack - dt * pace);
      if (e.burnTime > 0) {
        e.burnTime -= dt;
        this.by = e.burnBy;
        this.hurt(e, e.burnDps * dt);
        if (e.dead) continue;
      }
      if ((e.chillTime -= dt) <= 0) e.chill = 0;
      const lag = e.slowed > 0 ? (e.boss ? LINGER.boss : LINGER.pace) : 1;
      e.slowed = Math.max(0, e.slowed - dt);

      const dx = this.x - e.x, dy = this.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      e.iced = halo && d < halo + e.r ? HALO.linger : Math.max(0, e.iced - dt);
      if (e.frozen > 0) {
        e.frozen -= dt;
      } else {
        dt = real * pace * lag;
        const mire = !e.boss && !e.type.flies && this.terrain.slows(e.x, e.y + e.r * 0.85) ? SLOW : 1;
        const slow = mire * (1 - 0.09 * Math.min(e.chill, FREEZE_AT)) * (e.iced > 0 ? (e.boss ? HALO.boss : HALO.pace) : 1);
        if (e.boss) this.bossMind(e, dt, dx / d, dy / d, d);
        if (e.dash > 0) {
          e.dash -= dt;
          // La embestida empieza tras una breve pausa que sirve de aviso.
          if (e.dash < 0.55) {
            e.x += e.dashX * 520 * slow * dt;
            e.y += e.dashY * 520 * slow * dt;
          }
        } else if (d > e.r + 6 && !e.mind?.move) {
          e.x += (dx / d) * e.speed * slow * dt;
          e.y += (dy / d) * e.speed * slow * dt;
        }
        if (d < e.r + 16 && !e.mind?.lift) {
          if (!e.attack) e.attack = 0.5;
          this.hurtPlayer(e.damage, e);
        }
      }
      dt = real;
      if (d > LEASH) this.placeAround(e);
    }
    // Separación para que la horda no se apile en un punto.
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        const min = (a.r + b.r) * 0.85;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (dx > min || dx < -min || dy > min || dy < -min) continue;
        const d = Math.hypot(dx, dy);
        if (d >= min || d === 0) continue;
        const push = ((min - d) / d) * 0.25;
        const wa = a.boss ? 0.1 : 1, wb = b.boss ? 0.1 : 1;
        a.x -= dx * push * wa; a.y -= dy * push * wa;
        b.x += dx * push * wb; b.y += dy * push * wb;
      }
    }
    for (const e of list) this.avoid(e, dt);
  }

  /** Elige un ataque, lo lleva hasta el final y descansa. Todo avisa antes de herir. */
  private bossMind(e: Enemy, dt: number, nx: number, ny: number, d: number): void {
    const m = (e.mind ??= newMind()), { look, moves } = styleOf(e.type.id);
    if (!m.rage && e.hp < e.maxHp * ANGER) { m.rage = true; e.castIn = Math.min(e.castIn, 0.6); this.fx.push({ t: 'furia', name: e.type.name, lord: e.lord }); }
    if (m.move) return this.perform(e, m, dt, nx, ny);
    if (e.dash > 0) return;
    // Enfurecido, a la embestida le sigue otra.
    if (m.again) { m.again = false; this.lunge(e, nx, ny); return; }
    if ((e.castIn -= dt) > 0) return;
    e.castIn = m.rage ? REST.rage : REST.calm;
    // Muy lejos no ataca a ciegas: se acerca.
    if (d > 760) { e.castIn = 0.5; return; }
    const move = pickMove(moves, m.last, d, this.rng, this.enemies.length > 90 || this.enemies.filter((o) => o.summoned).length > 5);
    m.last = move;
    if (move === 'carga') { this.lunge(e, nx, ny); m.again = m.rage; return; }
    if (move === 'anillo') { this.scatter(e, m.rage ? 18 : 12, 190, 0.7); e.attack = 0.7; return; }
    Object.assign(m, { move, t: 0, n: 0, angle: Math.atan2(ny, nx), from: { x: e.x, y: e.y }, to: { x: this.x, y: this.y } });
    e.attack = LASTS[move]!;
    const boom = (x: number, y: number, r: number, t: number, k = 0.7) => this.blasts.push({ x, y, r, t, full: t, damage: e.damage * k, look });
    if (move === 'lluvia') {
      const n = m.rage ? 11 : 8;
      for (let i = 0; i < n; i++) { const a = this.rng() * TAU, far = i % 3 ? 90 + this.rng() * 240 : this.rng() * 50; boom(this.x + Math.cos(a) * far, this.y + Math.sin(a) * far * 0.8, 62, 1.05 + i * 0.13); }
    } else if (move === 'corona') {
      // De cerca se está a salvo; y entre la primera vuelta y la segunda, también.
      for (let ring = 0; ring < (m.rage ? 2 : 1); ring++) { const n = 11 + ring * 6, far = 185 + ring * 135, turn = this.rng() * TAU; for (let i = 0; i < n; i++) boom(e.x + Math.cos(turn + (i / n) * TAU) * far, e.y + Math.sin(turn + (i / n) * TAU) * far, 56, 1.05 + ring * 0.55); }
    } else if (move === 'grietas') {
      const arms = m.rage ? [-0.8, -0.4, 0, 0.4, 0.8] : [-0.5, 0, 0.5];
      for (const a of arms) for (let i = 0; i < 7; i++) { const far = e.r + 46 + i * 74; boom(e.x + Math.cos(m.angle + a) * far, e.y + Math.sin(m.angle + a) * far, 42, 0.75 + i * 0.1, 0.65); }
    } else if (move === 'salto') {
      const to = this.terrain.pushOut(this.x, this.y, e.r * 0.6) ?? { x: this.x, y: this.y };
      m.to = { x: to.x, y: to.y };
      boom(to.x, to.y, 118, LASTS.salto! - 0.05, 0.9);
      this.fx.push({ t: 'brinco', x: e.x, y: e.y + e.r * 0.8 });
    } else if (move === 'invoca') this.minions(e, m.rage ? 4 : 3);
  }

  /** Lo que un ataque hace mientras dura. */
  private perform(e: Enemy, m: Mind, dt: number, nx: number, ny: number): void {
    const last = LASTS[m.move!]!;
    m.t += dt;
    if (m.move === 'abanico') {
      // Tres tandas, y cada una vuelve a apuntar.
      while (m.n < 3 && m.t > 0.3 + m.n * 0.32) { const a = Math.atan2(ny, nx), n = m.rage ? 7 : 5; for (let i = 0; i < n; i++) this.foeShot(e, a + (i - (n - 1) / 2) * 0.2, 255, 0.42); m.n++; }
    } else if (m.move === 'espiral') {
      while (m.t > 0.35 + m.n * 0.12) { const arms = m.rage ? 3 : 2; for (let i = 0; i < arms; i++) this.foeShot(e, m.angle + m.n * 0.36 + (i / arms) * TAU, 175, 0.4); m.n++; }
    } else if (m.move === 'salto') {
      const k = Math.min(1, Math.max(0, (m.t - 0.25) / (last - 0.3)));
      e.x = m.from.x + (m.to.x - m.from.x) * k; e.y = m.from.y + (m.to.y - m.from.y) * k;
      m.lift = k > 0 && k < 1 ? Math.sin(k * Math.PI) * 190 : 0;
    }
    if (m.t < last) return;
    if (m.move === 'salto') { this.fx.push({ t: 'caida', x: e.x, y: e.y }); this.scatter(e, m.rage ? 12 : 8, 170, 0.4); }
    m.move = undefined; m.lift = 0;
  }

  private lunge(e: Enemy, nx: number, ny: number): void {
    e.dash = e.attack = 1.1;
    e.dashX = nx;
    e.dashY = ny;
    this.fx.push({ t: 'warn', x: e.x, y: e.y, r: e.r * 1.5, delay: 0.55, foe: true });
  }
  private foeShot(e: Enemy, a: number, v: number, k: number): void {
    this.shots.push({ hostile: true, by: '', x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 9, damage: e.damage * k, pierce: 0, blast: 0, life: 5, hit: new Set() });
  }
  private scatter(e: Enemy, n: number, v: number, k: number): void {
    const offset = this.rng() * TAU;
    for (let i = 0; i < n; i++) this.foeShot(e, offset + (i / n) * TAU, v, k);
  }
  /** Los que acuden a la llamada de un jefe. */
  protected minions(e: Enemy, n: number): void {
    for (let i = 0; i < n; i++) {
      const m = this.addEnemy(pickEnemy(this.time, this.rng, this.biome), false);
      m.extra = true; m.xp = this.whole(m.xp / 3);
      this.beside(e, m, i / n);
    }
  }
  protected beside(e: Enemy, m: Enemy, part: number): void {
    const a = part * TAU + this.rng(), far = e.r + 46;
    Object.assign(m, { x: e.x + Math.cos(a) * far, y: e.y + Math.sin(a) * far, summoned: true });
    this.fx.push({ t: 'poof', x: m.x, y: m.y });
  }

  /** Al cumplirse el aviso, el suelo estalla. Queda medio segundo más para que se vea. */
  private stepBlasts(dt: number): void {
    for (const b of this.blasts) {
      const before = b.t; b.t -= dt;
      if (before > 0 && b.t <= 0 && Math.hypot(b.x - this.x, (b.y - this.y - FOOT) * 1.25) < b.r + 6) this.hurtPlayer(b.damage, b);
    }
    this.blasts = this.blasts.filter((b) => b.t > -0.5);
  }

  // --- Aparición ------------------------------------------------------------

  protected placeAround(e: { x: number; y: number }): void {
    const a = this.rng() * TAU;
    e.x = this.x + Math.cos(a) * SPAWN_DISTANCE;
    e.y = this.y + Math.sin(a) * SPAWN_DISTANCE;
  }

  protected spawn(dt: number): void {
    if (this.time >= (this.bosses + 1) * BOSS_EVERY) {
      const lord = isLord(this.bosses), type = this.nextBoss;
      this.bosses++;
      this.addEnemy(type, true, lord);
      this.fx.push({ t: 'boss', name: type.name, lord });
    }
    this.spawnDebt += spawnRate(this.time, this.beaten) * dt;
    while (this.spawnDebt >= 1) {
      this.spawnDebt--;
      if (this.enemies.length < MAX_ENEMIES) this.addEnemy(pickEnemy(this.time, this.rng, this.biome), false);
    }
    this.extraDebt += refill(crowd(this.time, this.beaten) - this.enemies.length) * dt;
    while (this.extraDebt >= 1) {
      this.extraDebt--;
      const e = this.addEnemy(pickEnemy(this.time, this.rng, this.biome), false);
      e.extra = true;
      e.xp = this.whole(e.xp / 3);
    }
  }

  /** Lo que multiplican el daño del especial el nivel del personaje, las cartas y los jefes superados. */
  get specialBoost(): number { return specialPower(this.specialLevel) * specialCardPower(this.specialCards) * specialPace(this.beaten); }

  /** El jefe que viene, para ir trayendo sus dibujos. */
  get nextBoss(): EnemyType { return bossFor(this.bosses, this.plan); }

  /** Jefes ya superados. Dejar vivo a uno no sirve para evitar la dificultad: cuenta también al salir el siguiente. */
  get beaten(): number { return Math.max(this.bossesDown, this.bosses - 1); }

  /** Redondea al azar hacia arriba o hacia abajo, para que de media no se pierda experiencia. */
  private whole(v: number): number { return Math.max(1, Math.floor(v + this.rng())); }

  addEnemy(type: EnemyType, boss: boolean, lord = false): Enemy {
    const hp = type.hp * hpScale(this.time, boss) * (boss ? (lord ? LORD.hp : 1) : HORDE);
    const e: Enemy = {
      type, boss, lord, x: 0, y: 0, r: type.radius * (lord ? LORD.size : 1), hp, maxHp: hp,
      damage: type.damage * damageScale(this.time) * (boss ? (lord ? LORD.damage : 1) : HORDE), speed: type.speed * (0.9 + this.rng() * 0.2),
      xp: boss ? Math.round(type.xp * xpScale(this.time) * (lord ? LORD.xp : 1)) : this.whole(type.xp * xpScale(this.time, this.beaten)),
      burnDps: 0, burnTime: 0, burnBy: '', chill: 0, chillTime: 0, frozen: 0, iced: 0, slowed: 0, flash: -1,
      castIn: 2.5, dash: 0, dashX: 0, dashY: 0, attack: 0, orbitWait: 0, dead: false,
    };
    this.placeAround(e);
    this.enemies.push(e);
    return e;
  }

  // --- Daño -----------------------------------------------------------------

  protected hurtPlayer(raw: number, from: { x: number; y: number }): void {
    if (this.grace > 0 || this.shield > 0) return;
    this.grace = HIT_GRACE;
    if (this.wardTime > 0) { this.fx.push({ t: 'warded', angle: Math.atan2(from.y - this.y, from.x - this.x) }); return; }
    const amount = Math.min(mitigate(raw, this.stats.defense), this.stats.maxHp * MAX_HIT);
    this.hp -= amount;
    this.fx.push({ t: 'hurt', grave: amount >= this.stats.maxHp * GRAVE_HIT });
  }

  protected hurt(e: Enemy, amount: number): void {
    if (e.dead) return;
    // Lo que sobra de un golpe mortal no cuenta.
    this.dealt.set(this.by, (this.dealt.get(this.by) ?? 0) + Math.min(e.hp, amount));
    e.hp -= amount;
    if (e.hp <= 0) this.kill(e);
  }

  protected kill(e: Enemy): void {
    e.dead = true;
    this.kills++;
    // Las bajas del propio especial no lo recargan.
    // De cada tres refuerzos solo uno carga el especial y puede soltar objetos: vienen muchísimos.
    const counts = !e.extra || this.kills % 3 === 0;
    if (counts && !this.act && !this.waves.length && !this.demon && !this.frost && !this.stasis && this.count === undefined && !e.dusted && this.by !== 'bomba') this.charge = Math.min(this.chargeNeed, this.charge + (e.boss ? 25 : 1));
    this.fx.push({ t: 'death', x: e.x, y: e.y, enemy: e });
    if (this.element === 'oscuridad') this.fx.push({ t: 'ash', x: e.x, y: e.y, r: e.r });
    if (this.setPower && this.element === 'fuego' && e.burnTime > 0) {
      this.strikes.push({ x: e.x, y: e.y, r: 78, damage: this.setPower, delay: 0.1, leavesZone: false, look: 'blast', by: 'conjunto' });
    }
    if (this.setPower && this.element === 'oscuridad' && this.hp > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * 0.001 * this.setPower);
      this.strikes.push({ x: e.x, y: e.y, r: 78, damage: this.setPower, delay: 0.1, leavesZone: false, by: 'conjunto' });
    }
    if (e.boss) {
      this.blasts = []; this.shots = this.shots.filter((x) => !x.hostile);
      this.bossSpoils(e);
    } else {
      const tier = orbTier(this.time, this.rng());
      this.drop('exp', e.xp * ORB[tier], e, 0, tier);
      if (!counts) return;
      if (e.type.hoard) for (let i = 0; i < 5; i++) this.drop('moneda', 2, e, 40);
      else if (this.rng() < COIN_CHANCE) this.drop('moneda', 1, e, 14);
      if (e.type.hoard || this.rng() < GEAR_CHANCE) this.dropGear(rollItem(this.rng, this.bosses, GEAR_COMMON), e, false);
      if (this.potionIn <= 0 && this.rng() < POTION_CHANCE && this.pickups.filter((p) => p.kind === 'vida').length < MAX_POTIONS) {
        this.potionIn = POTION_GAP;
        this.drop('vida', 0, e, 10);
      }
      if (this.magnetIn <= 0 && this.rng() < MAGNET_CHANCE) {
        this.magnetIn = MAGNET_GAP;
        this.drop('iman', 1, e, 10);
      }
    }
  }

  /** Lo que deja un jefe, y el cambio de bioma. */
  protected bossSpoils(e: Enemy): void {
    for (const item of rollHoard(this.rng, this.bosses - 1, (k) => this.owned.has(k), e.lord ? LORD_PIECES : BOSS_PIECES, e.lord ? LORD_LUCK : 1)) this.dropGear(item, e, true);
    if (e.lord && this.element === 'tiempo' && this.rng() < XG_CHANCE) this.dropGear(rollChronos(this.rng, (k) => this.owned.has(k)), e, true);
    this.drop('vida', e.lord || this.rng() < 0.25 ? 2 : 1, e, 90);
    this.drop('iman', 1, e, 90);
    if (e.lord || this.rng() < BOMB_CHANCE) this.drop('bomba', 1, e, 120);
    this.fx.push({ t: 'bossDown', name: e.type.name, lord: e.lord });
    if (++this.bossesDown % BIOME_EVERY === 0) {
      this.biome = nextBiome(this.rng, this.biome);
      this.terrain = new Terrain(this.biome);
      for (const p of this.pickups) this.clear(p);
      this.fx.push({ t: 'biome', biome: this.biome });
    }
    for (let i = 0; i < 12; i++) this.drop('exp', Math.ceil(e.xp / 12), e, 70, 2);
    for (let i = 0; i < (e.lord ? 25 : 10); i++) this.drop('moneda', (3 + this.bosses) * (e.lord ? 2 : 1), e, e.lord ? 130 : 70);
  }

  protected dropGear(item: ItemRoll, at: { x: number; y: number; lord?: boolean }, fromBoss: boolean): void {
    const a = this.rng() * TAU, d = at.lord ? 150 : fromBoss ? 45 : 16;
    if (!fromBoss) {
      // Con demasiadas piezas en el suelo desaparece la más antigua de rango normal.
      const lying = this.pickups.filter((p) => p.item);
      if (lying.length >= MAX_GEAR) {
        const old = lying.find((p) => !p.item!.rarity && !p.pulled);
        if (!old) return;
        this.pickups.splice(this.pickups.indexOf(old), 1);
      }
    }
    this.pickups.push({ kind: 'equipo', value: 0, item, fromBoss, x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, pulled: false, speed: 0 });
    this.clear(this.pickups[this.pickups.length - 1]);
  }

  protected drop(kind: Pickup['kind'], value: number, at: { x: number; y: number }, spread: number, tier?: number): void {
    if (this.pickups.length >= MAX_PICKUPS && (kind === 'exp' || kind === 'moneda')) {
      // Con el suelo lleno, el más lejano del mismo tipo desaparece y su valor viene al nuevo:
      // así siempre cae algo donde muere el monstruo y no se pierde nada.
      let far = -1, farthest = -1;
      this.pickups.forEach((p, i) => {
        const d = Math.hypot(p.x - this.x, p.y - this.y);
        if (p.kind === kind && !p.pulled && d > farthest) { farthest = d; far = i; }
      });
      if (far >= 0) {
        const old = this.pickups.splice(far, 1)[0];
        value += old.value;
        // El orbe que junta varios se queda con el mejor color.
        if (tier !== undefined) tier = Math.max(tier, old.tier ?? 0);
      }
    }
    const a = this.rng() * TAU, d = this.rng() * spread;
    this.pickups.push({ kind, value, tier, x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, pulled: false, speed: 0 });
    this.clear(this.pickups[this.pickups.length - 1]);
  }

  /** `power` multiplica el ataque. `chill` solo cuenta para Hielo. */
  private strikeEnemy(e: Enemy, power: number, chill = 1): number {
    if (e.dead) return 0;
    const crit = this.rng() < this.stats.critChance;
    // Sello del verdugo: a veces un golpe basta. Con los jefes no puede.
    const doom = !e.boss && this.boons.has('sello') && this.rng() < BOON.execute;
    const damage = doom ? e.hp : this.stats.attack * power * (crit ? this.stats.critDamage : 1) * (0.92 + this.rng() * 0.16) * (this.by === 'especial' ? this.specialBoost : 1);
    // Con golpes sin pausa parpadea, no se queda en blanco.
    if (e.flash < -0.2) e.flash = 0.09;
    this.fx.push({ t: 'hit', x: e.x, y: e.y - e.r, damage, crit, doom });
    if (this.element === 'hielo') {
      e.chillTime = 3;
      if (e.frozen <= 0 && (e.chill += chill) >= FREEZE_AT) {
        e.chill = 0;
        e.frozen = e.boss ? 0.6 : 1.8;
      }
    } else if (this.element === 'agua' || this.element === 'tiempo' || this.element === 'astral') {
      // El agua, el tiempo y la gravedad solo frenan.
      e.chillTime = 2.5;
      e.chill = Math.min(4, e.chill + 0.7);
    } else if (this.element === 'viento') {
      if (!e.boss) this.push(e, 9);
    } else if (this.element === 'tierra') {
      if (!e.boss && this.rng() < 0.16) e.frozen = Math.max(e.frozen, 0.5);
    } else if (this.element === 'flora') {
      // Las raíces lo sujetan.
      if (!e.boss && this.rng() < 0.12) e.frozen = Math.max(e.frozen, 0.6);
    } else if (this.element !== 'luz' && this.element !== 'metal') {
      const burn = damage * (this.element === 'fuego' ? 0.3 : 0.2);
      if (e.burnTime <= 0 || burn > e.burnDps) { e.burnDps = burn; e.burnBy = this.by; }
      e.burnTime = 3;
    }
    this.hurt(e, damage);
    return damage;
  }

  /** Arrastra hacia un punto a los que están cerca. Los jefes pesan demasiado. */
  private attract(x: number, y: number, r: number, far: number): void {
    for (const e of this.enemies) {
      if (e.boss || e.dead) continue;
      const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy);
      if (d > r + e.r || d < 6) continue;
      const k = Math.min(far, d - 5) / d;
      e.x += dx * k;
      e.y += dy * k;
    }
  }

  private stepWells(dt: number): void {
    for (const q of this.wells) {
      q.time -= dt;
      this.attract(q.x, q.y, q.r, WELL.speed * dt * (0.4 + 0.6 * (1 - q.time / q.total)));
      this.by = q.by;
      if (q.time <= 0) {
        this.fx.push({ t: 'implode', x: q.x, y: q.y, r: q.r * WELL.crush, evo: q.evo });
        this.strikeCircle(q.x, q.y, q.r * WELL.crush, q.power);
      } else if ((q.tick -= dt) <= 0) {
        q.tick = 0.25;
        this.strikeCircle(q.x, q.y, q.r * 0.5, q.power * 0.08);
      }
    }
    this.wells = this.wells.filter((q) => q.time > 0);
  }

  /** Aleja a un enemigo de quien juega. */
  private push(e: Enemy, far: number): void {
    const dx = e.x - this.x, dy = e.y - this.y, d = Math.hypot(dx, dy) || 1;
    e.x += (dx / d) * far;
    e.y += (dy / d) * far;
  }

  private strikeCircle(x: number, y: number, r: number, power: number, chill = 1): number {
    let total = 0;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - x, e.y - y) < r + e.r) total += this.strikeEnemy(e, power, chill);
    }
    return total;
  }

  private nearest(range: number, x = this.x, y = this.y, skip?: Set<Enemy>): Enemy | undefined {
    let best: Enemy | undefined, bestD = range;
    for (const e of this.enemies) {
      if (e.dead || skip?.has(e)) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  private randomNear(range: number, skip?: Set<Enemy>): Enemy | undefined {
    const near = this.enemies.filter((e) => !e.dead && !skip?.has(e) && Math.hypot(e.x - this.x, e.y - this.y) < range);
    return near[Math.floor(this.rng() * near.length)];
  }

  // --- Ataques --------------------------------------------------------------

  /** Segundos que lleva Rayo hacia su próximo disparo cargado. */
  private load = 0;
  /** De 0 a 1 mientras acumula energía; en 1 sale con el siguiente ataque. */
  get loading(): number {
    return this.element === 'rayo' && this.setPower ? Math.min(1, Math.max(0, (this.load - 1 / this.setPower + LOAD_TIME) / LOAD_TIME)) : 0;
  }

  private basicAttack(dt: number): void {
    if (this.element === 'rayo' && this.setPower) this.load += dt;
    const w = CHARACTERS[this.element].weapon;
    const v = weaponAt(w, this.mastery + 1), frost = this.frost > 0;
    if (frost) { v.range *= FROST.reach; v.interval /= FROST.haste; }
    this.by = frost ? 'especial' : this.element;
    this.fireVolley(dt, v);
    for (const c of this.cuts) if ((c.delay -= dt) <= 0) this.slash(c.angle, v, c.combo?.mirrored ?? true, c.combo);
    this.cuts = this.cuts.filter((c) => c.delay > 0);

    if ((this.attackIn -= dt) > 0) return;
    const foe = this.nearest(v.range);
    if (!foe) { this.attackIn = 0; return; }
    this.attackIn = v.interval / this.stats.attackSpeed;
    this.attacks++;

    const angle = Math.atan2(foe.y - this.y, foe.x - this.x);
    this.fx.push({ t: 'attack', angle, every: this.attackIn });
    if (Math.abs(Math.cos(angle)) > 0.1) this.facing = Math.sign(Math.cos(angle));

    if (w.kind === 'slash') {
      if (this.element === 'tiempo') {
        const series = COMBOS[Math.min(3, Math.max(0, this.mastery + 1 - EVOLVE_LEVEL))], forms = series[this.attacks % 2], n = forms.length;
        // El combo cabe entero antes del ataque siguiente.
        const gap = Math.min(0.085, this.attackIn / (n + 0.5));
        const combo = (i: number) => ({ form: forms[i], share: COMBO_POWER / n, gap, last: i === n - 1, mirrored: (i + this.attacks) % 2 > 0 });
        this.slash(angle, v, combo(0).mirrored, combo(0));
        for (let i = 1; i < n; i++) this.cuts.push({ delay: i * gap, angle, combo: combo(i) });
        if (this.setPower && this.attacks % 5 === 0) for (let i = -2; i <= 2; i++) this.big('daga', angle + i * 0.2, 860, 13, 0.9);
        return;
      }
      if (this.element === 'hielo') {
        // Las dos dagas se turnan; transformada, siempre hace el combo más largo.
        const series = ICE_COMBOS[frost ? 3 : Math.min(3, this.evolution)], forms = series[this.attacks % 2], n = forms.length, gap = Math.min(0.085, this.attackIn / (n + 0.5));
        const combo = (i: number) => ({ form: forms[i], share: ICE_POWER / n, gap, last: i === n - 1, mirrored: i % 2 > 0 });
        this.slash(angle, v, false, combo(0));
        for (let i = 1; i < n; i++) this.cuts.push({ delay: i * gap, angle, combo: combo(i) });
        const own = this.setPower && this.attacks % CROSS_EVERY === 0;
        if (own || (frost && this.attacks % FROST.every === 0)) {
          this.shoot(angle, 720, Math.max(this.setPower, frost ? FROST.cross * v.power : 0), Infinity, 0, 0, CROSS.size * (own ? 1 : 0.85), 1);
          Object.assign(this.shots[this.shots.length - 1], { cross: true, by: frost ? 'especial' : 'conjunto' });
        }
        return;
      }
      this.slash(angle, v, false);
      if (this.element === 'flora') {
        // Las hojas que suelta la guja llegan más lejos que su filo.
        for (const i of [-1, 0, 1]) this.shoot(angle + i * 0.24, 780, 0.3 * v.power, 0, 0, 0, 10, 0.38);
        if (this.setPower && this.attacks % 5 === 0) this.strikes.push({ x: this.x, y: this.y, r: 180, damage: this.setPower, delay: 0.12, leavesZone: false, look: 'grove', by: 'conjunto' });
      }
      if (this.element === 'tierra') {
        // El otro puño.
        this.cuts.push({ delay: Math.min(0.2, this.attackIn / 2), angle });
        if (this.setPower && this.attacks % 4 === 0) this.strikes.push({ x: this.x, y: this.y, r: 175, damage: this.setPower, delay: 0.12, leavesZone: false, look: 'quake', by: 'conjunto' });
      }
    } else if (this.element === 'agua' || this.element === 'viento') {
      for (let i = 0; i < v.arrows; i++) this.shoot(angle + (i - (v.arrows - 1) / 2) * 0.2, v.speed, v.power, v.pierce, 0, 0, v.size, 0.75);
      if (this.setPower && this.element === 'agua' && this.attacks % 4 === 0) this.big('ola', angle, 520, 62, 1.5);
      if (this.setPower && this.element === 'viento' && this.attacks % 6 === 0) this.big('tornado', angle, 230, 48, 3).again = { every: 0.35, in: 0.35 };
    } else if (this.element === 'metal' || this.element === 'astral') {
      const stars = this.element === 'astral';
      for (let i = 0; i < v.arrows; i++) {
        this.shoot(angle + (i - (v.arrows - 1) / 2) * (stars ? 0.34 : 0.16), v.speed, v.power, v.pierce, v.blast, 0, v.size, stars ? 1 : 0.72);
        // Sus estrellas persiguen a los enemigos.
        if (stars) this.shots[this.shots.length - 1].seek = 7;
      }
      if (this.setPower && this.attacks % 5 === 0) {
        if (this.element === 'metal') this.big('iman', angle, 250, 38, 2.6).again = { every: 0.35, in: 0.35 };
        else for (let i = -2; i <= 2; i++) this.big('astro', angle + i * 0.4, 620, 12, 1.5).seek = 7;
      }
    } else if (this.element === 'luz') {
      for (let i = 0; i < v.arrows; i++) this.shoot(angle + (i - (v.arrows - 1) / 2) * 0.12, v.speed, v.power, v.pierce, 0, 0, v.size);
      if (this.setPower && this.attacks % 6 === 0) { this.by = 'conjunto'; this.beam(angle, this.setPower, 26, this.evolution); }
    } else {
      const evo = this.mastery + 1 - EVOLVE_LEVEL;
      if (this.loading >= 1) {
        this.load = 0;
        this.fx.push({ t: 'charged', angle });
        const size = 26 + 5 * Math.max(0, evo);
        for (const side of [-1, 1]) {
          this.shoot(angle, v.speed * 1.2, v.power * CHARGED, Infinity, 0, 0, size, 0.75);
          Object.assign(this.shots[this.shots.length - 1], { charged: true, by: 'conjunto', helix: { x: this.x, y: this.y, gone: 0, age: 0, side, wide: size + 8, twist: 128, whirl: 16, turn: 0 } });
        }
        return;
      }
      if (evo < 1) for (const side of [-1, 1]) this.shoot(angle, v.speed, v.power, v.pierce, v.blast, side * (4 + v.size), v.size);
      else {
        // El daño del ataque se reparte entre las parejas, y estas entre un ataque y el siguiente: la ráfaga no se corta.
        const left = Math.max(1, Math.min(PAIRS, Math.round(this.attackIn / PAIR_GAP)));
        this.volley = { left, in: 0, gap: this.attackIn / left, angle, power: v.power / left };
        this.fireVolley(0, v);
      }
    }
  }

  /** Proyectil grande del conjunto: nada lo detiene. */
  private big(look: NonNullable<Shot['look']>, angle: number, speed: number, size: number, life: number): Shot {
    this.shoot(angle, speed, this.setPower, Infinity, 0, 0, size, life);
    return Object.assign(this.shots[this.shots.length - 1], { look, by: 'conjunto' });
  }

  /** Ráfaga evolucionada de Rayo: cada pareja se entrelaza al avanzar y sigue la estela de la anterior, así que la ráfaga forma una sola trenza que gira. */
  private fireVolley(dt: number, v: ReturnType<typeof weaponAt>): void {
    const b = this.volley;
    for (b.in -= dt; b.left > 0 && b.in <= 1e-9; b.in += b.gap) {
      b.left--;
      for (const side of [-1, 1]) {
        this.shoot(b.angle, v.speed * 1.35, b.power, v.pierce, v.blast, 0, v.size, 0.85 / 1.35);
        this.shots[this.shots.length - 1].helix = { x: this.x, y: this.y, gone: 0, age: 0, side, wide: 18 + 0.6 * v.size, twist: 230, whirl: 0, turn: this.time * 7 };
      }
    }
  }

  /** Evolución del arma, de 0 a 3. */
  private get evolution(): number { return Math.max(0, this.mastery + 1 - EVOLVE_LEVEL); }

  private slash(angle: number, v: ReturnType<typeof weaponAt>, mirrored: boolean, combo?: { form: Form; share: number; gap: number; last: boolean }): void {
    // El giro completo alcanza también a los de detrás.
    const { range } = v, arc = combo?.form === 'd' ? TAU + 0.01 : v.arc, power = v.power * (combo?.share ?? 1);
    this.fx.push({ t: 'slash', x: this.x, y: this.y, angle, arc, r: range, mirrored, evo: this.evolution, form: combo?.form, gap: combo?.gap, last: combo?.last });
    if (this.element === 'hielo') {
      // El giro hiere todo a su alrededor; los demás, lo que abarca la X.
      const c = crossOf(range, v.arc), spin = combo?.form === 'd';
      this.strikeCircle(spin ? this.x : this.x + Math.cos(angle) * c.ahead, spin ? this.y : this.y + Math.sin(angle) * c.ahead, spin ? range * 0.8 : c.r, power, ICE_CHILL * (combo?.share ?? 1) / ICE_POWER);
      return;
    }
    for (const e of this.enemies) {
      const dx = e.x - this.x, dy = e.y - this.y, d = Math.hypot(dx, dy);
      if (d > range + e.r) continue;
      const turn = Math.atan2(dy, dx) - angle;
      const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
      if (off < arc / 2 || d < e.r + 20) this.strikeEnemy(e, power, 0.6);
    }
    const x = this.x + Math.cos(angle) * range * 0.6, y = this.y + Math.sin(angle) * range * 0.6;
    if (this.element === 'fuego') this.addZone(x, y, range * 0.5, 0.35 * power, 2.4);
    if (this.element === 'oscuridad') this.strikes.push({ x, y, r: range * 0.34, damage: 0.7 * power, delay: 0.28, leavesZone: false, by: this.by });
    // Cada puñetazo levanta el suelo por delante; el combo de Tiempo se repite un instante después.
    if (this.element === 'tierra') this.strikes.push({ x: x + Math.cos(angle) * range * 0.45, y: y + Math.sin(angle) * range * 0.45, r: range * 0.42, damage: 0.45 * power, delay: 0.1, leavesZone: false, look: 'quake', by: this.by });
    if (combo?.last) this.strikes.push({ x, y, r: range * 0.6, damage: COMBO_ECHO * v.power, delay: ECHO, leavesZone: false, look: 'echo', by: this.by });
  }

  /** Lo que hace el personaje durante su especial, además de los golpes a toda la pantalla. */
  private stepAct(dt: number): void {
    const act = this.act;
    if (!act) return;
    act.t += dt;
    this.by = 'especial';
    const end = CHARACTERS[this.element].special.finale?.at ?? -1;
    if (act.t >= end && act.t - dt < end) this.fx.push({ t: 'finale' });
    if (this.element === 'rayo') {
      this.spin += dt * SPINS * TAU;
      for (this.spray += dt * SPRAY; this.spray >= 1; this.spray--) {
        // Cada bala sale con el ángulo que tenía el giro en su instante: así la espiral no depende de los cuadros.
        const angle = this.spin - (this.spray / SPRAY) * SPINS * TAU;
        this.sprayed++;
        for (const a of [angle, angle + Math.PI]) {
          this.shoot(a, 620, 0.6, 2, 0, 0, 14, 1.3);
          this.shots[this.shots.length - 1].arm = { n: this.sprayed, x: this.x, y: this.y };
        }
      }
    }
    if (this.element === 'hielo') this.carve(act.t, dt);
    if (this.element === 'luz') this.rush(act.t, dt);
    if (this.element === 'viento') this.whirl(act.t, dt);
    if (this.element === 'tiempo') this.leap(act.t);
    if (this.element === 'metal') this.gather(act.t, dt, end);
    if (this.element === 'astral') this.dusk(act.t, dt, end);
    if (this.element === 'tierra') SLAMS.forEach((at, n) => { if (act.t >= at && act.t - dt < at) this.fx.push({ t: 'slam', n }); });
    if (this.element === 'oscuridad' && act.t >= act.total - DEMON.cocoon && act.t - dt < act.total - DEMON.cocoon) this.fx.push({ t: 'cocoon' });
    if (act.t >= act.total) {
      this.act = undefined;
      if (this.element === 'luz') this.fx.push({ t: 'cheer' });
      if (this.element === 'oscuridad') { this.demon = DEMON.time; this.attackIn = 0; this.shield = Math.max(this.shield, DEMON.time + 0.1); this.fx.push({ t: 'demon' }); }
      if (this.element === 'hielo' && this.ascends && !this.tale) { this.frost = FROST.time; this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * FROST.heal); this.attackIn = 0; this.cuts = []; this.shield = Math.max(this.shield, FROST.time + 0.4); this.fx.push({ t: 'frost' }); }
      if (this.element === 'tiempo') { this.stasis = STASIS.time; this.fx.push({ t: 'stasis' }); }
      this.phantom = undefined;
      this.spin = 0;
    }
  }

  /** El tiempo sigue detenido para todos menos para él. En el último segundo cruza la pantalla de borde a borde a toda velocidad. */
  private stepStasis(dt: number): void {
    if (!this.stasis) return;
    const calm = !this.blitzing;
    this.stasis = Math.max(0, this.stasis - dt);
    if (!this.stasis) { this.phantom = undefined; this.count = 0; this.fx.push({ t: 'stasisEnd' }); return; }
    if (!this.blitzing) return;
    if (calm) {
      this.shield = Math.max(this.shield, STASIS.blitz + 0.5);
      this.fx.push({ t: 'blitz' });
      this.waves.push(...Array.from({ length: STASIS.legs }, (_, i) => ({ delay: (i + 0.5) * STASIS.leg, power: STASIS.power })), { delay: STASIS.legs * STASIS.leg + 0.03, power: STASIS.crush });
    }
    const p = (STASIS.blitz - this.stasis) / STASIS.leg, leg = Math.floor(p);
    if (leg >= STASIS.legs) { this.phantom = undefined; return; }
    if (leg !== this.phantom?.leg && leg) this.fx.push({ t: 'edge' });
    const a = this.dashSpot(leg), b = this.dashSpot(leg + 1), k = Math.min(1, (p - leg) / STASIS.rush);
    this.phantom = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: Math.atan2(b.y - a.y, b.x - a.x), leg };
  }
  /** El tiempo ya corre y los enemigos se acercan, pero nada lo hiere mientras cuenta. A la de tres, chasquea los dedos. */
  private stepCount(dt: number): void {
    if (this.count !== undefined) {
      const was = this.count, now = (this.count += dt);
      this.shield = Math.max(this.shield, 0.3);
      COUNT.at.forEach((at, i) => { if (now >= at && was < at) this.fx.push({ t: 'count', n: (i + 1) as 1 | 2 | 3 }); });
      if (now >= COUNT.at[2] && was < COUNT.at[2]) for (const foe of this.inSight()) this.dusted.push({ foe, delay: Math.hypot(foe.x - this.x, foe.y - this.y) / COUNT.speed });
      if (now >= COUNT.end) this.count = undefined;
    }
    if (!this.dusted.length) return;
    for (const d of this.dusted) {
      if ((d.delay -= dt) > 0 || d.foe.dead) continue;
      this.by = 'especial';
      if (d.foe.boss) { this.strikeEnemy(d.foe, COUNT.boss); continue; }
      d.foe.blasted = d.foe.dusted = true;
      this.fx.push({ t: 'dust', enemy: d.foe });
      this.hurt(d.foe, d.foe.hp);
    }
    this.dusted = this.dusted.filter((d) => d.delay > 0 && !d.foe.dead);
  }
  /** Bordes de la embestida atemporal: sale del centro y vuelve a él. */
  dashSpot(i: number): { x: number; y: number } {
    const p = i >= STASIS.legs ? BOUNCES[0] : BOUNCES[i];
    return { x: this.x + p.x * this.view.w, y: this.y + p.y * this.view.h };
  }

  /** La transformación de Hielo está comprada. */
  ascends = false;
  /** Segundos que le quedan como Emperatriz glacial. */
  frost = 0;
  /** Al acabarse, las alas estallan y congelan a los que tiene cerca. */
  private stepFrost(dt: number): void {
    if (!this.frost || (this.frost = Math.max(0, this.frost - dt)) > 0) return;
    this.by = 'especial';
    this.strikeCircle(this.x, this.y, FROST.burst, FROST.power, FREEZE_AT);
    this.fx.push({ t: 'thaw' });
  }

  /** Cuenta atrás de la forma demonio y del agotamiento que deja. */
  private stepDemon(dt: number): void {
    this.tired = Math.max(0, this.tired - dt);
    if (this.demon > RAGE.time && this.demon - dt <= RAGE.time) {
      this.fx.push({ t: 'rage' });
      this.waves.push(...RAGE.hits.map((delay) => ({ delay, power: RAGE.power })), { delay: RAGE.last, power: RAGE.crush });
    }
    if (!this.demon || (this.demon = Math.max(0, this.demon - dt)) > 0) return;
    this.tired = DEMON.tired;
    // Mientras recupera el aliento nada la hiere.
    this.shield = Math.max(this.shield, DEMON.tired + 0.5);
    this.fx.push({ t: 'undemon' });
  }

  /** Garras de la forma demonio: cada zarpazo abre una grieta sobre un enemigo. Con el arma evolucionada alcanza a más. */
  private claw(dt: number): void {
    if ((this.attackIn -= dt) > 0) return;
    const first = this.nearest(DEMON.range);
    if (!first) { this.attackIn = 0; return; }
    this.attackIn = DEMON.every / Math.min(2, this.stats.attackSpeed);
    this.attacks++;
    this.by = 'especial';
    const v = weaponAt(CHARACTERS.oscuridad.weapon, this.mastery + 1), seen = new Set<Enemy>([first]);
    const angle = Math.atan2(first.y - this.y, first.x - this.x);
    this.fx.push({ t: 'attack', angle, every: this.attackIn });
    if (Math.abs(Math.cos(angle)) > 0.1) this.facing = Math.sign(Math.cos(angle));
    for (let i = 0; i < 3 + Math.max(0, this.mastery + 1 - EVOLVE_LEVEL); i++) {
      const e = i ? this.randomNear(DEMON.range, seen) : first;
      if (!e) break;
      seen.add(e);
      const { x, y } = e;
      this.fx.push({ t: 'claw', x, y, r: DEMON.radius, angle: Math.atan2(y - this.y, x - this.x), n: this.attacks + i });
      this.strikeCircle(x, y, DEMON.radius, DEMON.power * v.power);
      // Es semivampira: cada zarpazo le devuelve un poco de vida.
      this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * DEMON.drain);
    }
  }

  /** Cruza la pantalla de punta a punta de la estrella; cada tajo hiere a los que están en su línea. */
  private carve(t: number, dt: number): void {
    for (const [at, kind] of [[ZERO.daggers, 'daggers'], [ZERO.shatter, 'shatter']] as const) if (t >= at && t - dt < at) this.fx.push({ t: kind });
    const p = (t - ZERO.from) / ZERO.leg, leg = Math.floor(p);
    if (p < 0 || (!this.phantom && leg >= ZERO.legs)) return;
    const at = (i: number) => ({ x: this.x + STAR[i].x * this.view.w, y: this.y + STAR[i].y * this.view.h });
    for (let i = (this.phantom?.leg ?? -1) + 1; i <= Math.min(leg, ZERO.legs - 1); i++) {
      const a = at(i), b = at(i + 1);
      this.phantom = { ...a, angle: Math.atan2(b.y - a.y, b.x - a.x), leg: i };
      this.fx.push({ t: 'cut' });
      for (const e of this.enemies) if (!e.dead && segmentDistance(e.x, e.y, a.x, a.y, b.x, b.y) < 55 + e.r) this.strikeEnemy(e, 2);
    }
    if (leg >= ZERO.legs) { this.phantom = undefined; return; }
    const a = at(leg), b = at(leg + 1), k = p - leg;
    this.phantom!.x = a.x + (b.x - a.x) * k;
    this.phantom!.y = a.y + (b.y - a.y) * k;
  }

  /** El huracán atrae a todos a su alrededor, los hace girar y al final los suelta. */
  private whirl(t: number, dt: number): void {
    const end = CHARACTERS.viento.special.finale!.at;
    if (t < 0.3) return;
    for (const e of this.enemies) {
      if (e.boss || Math.abs(e.x - this.x) > this.view.w + 80 || Math.abs(e.y - this.y) > this.view.h + 80) continue;
      const dx = e.x - this.x, dy = e.y - this.y, d = Math.hypot(dx, dy) || 1;
      if (t > end) { this.push(e, 420 * dt); continue; }
      const goal = 120 + ((e.maxHp % 7) || 0) * 16, r = d + (goal - d) * Math.min(1, dt * 3), a = Math.atan2(dy, dx) + dt * 4.6;
      // Sin salirse de la pantalla: fuera no le llegaría el golpe.
      const { w, h } = this.view, keep = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      e.x = this.x + keep(Math.cos(a) * r, w * 0.95);
      e.y = this.y + keep(Math.sin(a) * r, h * 0.92);
    }
  }

  /** Flota y deja caer planetas sobre los que se ven; al acabarse el tiempo, abre el agujero negro. */
  private dusk(t: number, dt: number, end: number): void {
    const { from, first, every, fall, radius: r, power } = GRAVITY;
    if (t >= GRAVITY.press && t - dt < GRAVITY.press) this.fx.push({ t: 'press' });
    const n = Math.floor((t - first) / every);
    if (n >= 0 && n !== Math.floor((t - dt - first) / every) && t < from - fall) {
      const seen = this.inSight(), foe = seen[Math.floor(this.rng() * seen.length)];
      const x = foe?.x ?? this.x + (this.rng() * 1.4 - 0.7) * this.view.w, y = foe?.y ?? this.y + (this.rng() * 1.4 - 0.7) * this.view.h;
      this.strikes.push({ x, y, r, damage: power, delay: fall, leavesZone: false, by: this.by });
      this.fx.push({ t: 'planet', x, y, r, delay: fall, n });
    }
    if (t < from) return;
    if (t - dt < from) {
      this.pole = { x: this.x + (this.facing || 1) * this.view.w * 0.36, y: this.y - this.view.h * 0.14 };
      this.fx.push({ t: 'dusk' });
    }
    this.gather(t - from, dt, end - from);
  }

  /** El polo o el agujero negro arrastra a cuantos se ven, y al final los suelta. Alrededor del agujero giran. */
  private gather(t: number, dt: number, end: number): void {
    if (t < 0.3) return;
    const { w, h } = this.view, p = this.pole, turn = this.element === 'astral' ? 4.4 : 1.2;
    for (const e of this.enemies) {
      if (e.boss || Math.abs(e.x - this.x) > w + 80 || Math.abs(e.y - this.y) > h + 80) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (t > end) { e.x += (dx / d) * 460 * dt; e.y += (dy / d) * 460 * dt; continue; }
      const goal = 24 + ((e.maxHp % 7) || 0) * 11, r = d + (goal - d) * Math.min(1, dt * (1.6 + 1.6 * t)), a = Math.atan2(dy, dx) + dt * turn * Math.min(1, 170 / d);
      // El giro no puede sacar de la pantalla a quien ya estaba dentro: se libraría de los golpes.
      e.x = this.x + clamp(p.x + Math.cos(a) * r - this.x, Math.max(w - 20, Math.abs(e.x - this.x)));
      e.y = this.y + clamp(p.y + Math.sin(a) * r - this.y, Math.max(h - 20, Math.abs(e.y - this.y)));
    }
  }

  /** Con el tiempo detenido, aparece y desaparece por la pantalla. El daño llega todo al final. */
  private leap(t: number): void {
    const n = Math.floor((t - RIFT.from) / RIFT.leg);
    if (n < 0) return;
    if (n >= RIFTS.length) { this.phantom = undefined; return; }
    if (this.phantom?.leg === n) return;
    const from = this.phantom ?? this, p = RIFTS[n], x = this.x + p.x * this.view.w, y = this.y + p.y * this.view.h, angle = Math.atan2(y - from.y, x - from.x);
    this.phantom = { x, y, angle, leg: n };
    this.fx.push({ t: 'rift', x, y, angle });
  }

  /** Embiste de borde a borde. El daño lo reparten los golpes del especial, uno por embestida, a todo lo que se ve. */
  private rush(t: number, dt: number): void {
    const swift = legAt(LIGHT.calm), legs = LIGHT.legs;
    const p = t < swift ? (t - LIGHT.from) / LIGHT.leg : LIGHT.calm + (t - swift) / LIGHT.fast, leg = Math.floor(p);
    if (t >= LIGHT.cry && t - dt < LIGHT.cry) this.fx.push({ t: 'hasten' });
    if (t >= swift && t - dt < swift) this.fx.push({ t: 'swift' });
    if (p < 0 || (!this.phantom && leg >= legs)) return;
    const at = (i: number) => ({ x: this.x + lightSpot(i).x * this.view.w, y: this.y + lightSpot(i).y * this.view.h });
    for (let i = (this.phantom?.leg ?? -1) + 1; i <= Math.min(leg, legs); i++) if (i > 0) this.fx.push({ t: 'edge' });
    if (leg >= legs) { this.phantom = undefined; return; }
    const a = at(leg), b = at(leg + 1), k = Math.min(1, (p - leg) / LIGHT.rush);
    this.phantom = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle: Math.atan2(b.y - a.y, b.x - a.x), leg };
  }

  /** Golpes del especial sobre todo lo que se ve. */
  private stepWaves(dt: number): void {
    if (!this.waves.length) return;
    this.by = 'especial';
    const s = CHARACTERS[this.element].special;
    for (const w of this.waves) {
      if ((w.delay -= dt) > 0) continue;
      if (this.raging) this.fx.push({ t: 'rip', last: w.power === RAGE.crush });
      for (const e of this.enemies) {
        if (Math.abs(e.x - this.x) > this.view.w + e.r || Math.abs(e.y - this.y) > this.view.h + e.r) continue;
        this.fx.push({ t: 'impact', x: e.x, y: e.y, r: e.r });
        this.strikeEnemy(e, w.power);
        if (s.freeze && !this.stasis) e.frozen = Math.max(e.frozen, e.boss ? s.freeze / 2 : s.freeze);
      }
      if (this.element === 'fuego') {
        for (let i = 0; i < 6; i++) {
          this.addZone(this.x + (this.rng() * 2 - 1) * this.view.w, this.y + (this.rng() * 2 - 1) * this.view.h, 95, 0.4, 3.5);
        }
      }
    }
    this.waves = this.waves.filter((w) => w.delay > 0);
  }

  private shoot(angle: number, speed: number, power: number, pierce: number, blast: number, side = 0, size = 9, life = 0.85): void {
    this.shots.push({
      hostile: false, x: this.x - Math.sin(angle) * side, y: this.y + Math.cos(angle) * side,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: size, damage: power, pierce, blast, life, hit: new Set(), by: this.by,
    });
  }

  private useSkills(dt: number): void {
    this.orbitAngle += dt * 3.4;
    for (const s of SKILLS) {
      const level = this.skills.get(s.id);
      if (!level) continue;
      const v = skillAt(s, level);
      this.by = s.id;
      if (s.kind === 'orbit') {
        this.orbit(v, dt);
        if (this.element === 'tiempo' && (this.gestureIn -= dt) <= 0 && this.nearest(300)) { this.gestureIn = 7; this.fx.push({ t: 'cast', id: s.id }); }
        continue;
      }
      const left = (this.skillIn.get(s.id) ?? 0.4) - dt;
      if (left > 0) { this.skillIn.set(s.id, left); continue; }
      const done = this.cast(s, v);
      if (done && this.element === 'tiempo') this.fx.push({ t: 'cast', id: s.id });
      this.skillIn.set(s.id, done ? v.cooldown / Math.sqrt(this.stats.attackSpeed) : 0.1);
    }
  }

  /** Devuelve false si no había objetivo y conviene reintentar enseguida. */
  private cast(s: Skill, v: ReturnType<typeof skillAt>): boolean {
    const { x, y } = this;
    switch (s.kind) {
      case 'nova':
        if (!this.nearest(v.radius)) return false;
        this.fx.push({ t: 'nova', x, y, r: v.radius, evo: v.evo });
        this.strikeCircle(x, y, v.radius, v.power, FREEZE_AT);
        return true;
      case 'aura': {
        this.fx.push({ t: 'aura', x, y, r: v.radius });
        const dealt = this.strikeCircle(x, y, v.radius, v.power, 0.5);
        if (s.leech) this.hp = Math.min(this.stats.maxHp, this.hp + Math.min(dealt * s.leech, this.stats.maxHp * 0.004));
        return true;
      }
      case 'trail':
        if (this.moving) {
          // Al principio son pisadas, una a cada lado; evolucionada, un camino en llamas que no se corta.
          const angle = Math.atan2(this.heading.y, this.heading.x), foot = this.steps++ % 2 ? 1 : -1, path = v.evo > 0, side = path ? 0 : foot * 11;
          this.addZone(x - Math.sin(angle) * side, y + 16 + Math.cos(angle) * side, v.radius, v.power, path ? 2.6 : 2.2);
          this.zones[this.zones.length - 1].step = { angle, foot, path };
        }
        return this.moving;
      case 'radial': {
        if (!this.nearest(560)) return false;
        const offset = this.rng() * TAU, speed = s.speed ?? 620;
        for (let i = 0; i < v.count; i++) this.shoot(offset + (i / v.count) * TAU, speed, v.power, 2, 0, 0, v.radius, 527 / speed);
        this.fx.push(this.element !== 'hielo' ? { t: 'fan', x, y, evo: v.evo } : { t: 'icicles', x, y, r: v.radius });
        return true;
      }
      case 'strikes': {
        if (!this.nearest(520)) return false;
        // Cada golpe busca un enemigo distinto: así no caen todos sobre el mismo jefe.
        const hit = new Set<Enemy>();
        for (let i = 0; i < v.count; i++) {
          const e = this.randomNear(520, hit);
          if (!e) break;
          hit.add(e);
          const delay = 0.35 + i * 0.1;
          this.fx.push({ t: 'warn', x: e.x, y: e.y, r: v.radius, delay, evo: v.evo });
          this.strikes.push({ x: e.x, y: e.y, r: v.radius, damage: v.power, delay, leavesZone: !!s.leavesZone, by: s.id, evo: v.evo });
        }
        return true;
      }
      case 'beam': {
        const foe = this.nearest(620);
        if (!foe) return false;
        this.beam(Math.atan2(foe.y - y, foe.x - x), v.power, v.radius, v.evo);
        return true;
      }
      case 'chain': {
        const foe = this.nearest(480);
        if (foe) this.chain(foe, v.power, v.radius, v.count, v.evo);
        return !!foe;
      }
      case 'boomerang': {
        const foe = this.nearest(440);
        if (!foe) return false;
        const speed = s.speed ?? 780, at = Math.atan2(foe.y - y, foe.x - x);
        for (let i = 0; i < v.count; i++) {
          this.shoot(at + (i / v.count) * TAU - (i % 2 ? -0.3 : 0.3), speed, v.power, Infinity, 0, 0, v.radius, 4);
          this.shots[this.shots.length - 1].back = { age: 0, turn: 0.72, speed, curve: i % 2 ? -1 : 1 };
        }
        return true;
      }
      case 'well': {
        if (!this.nearest(500)) return false;
        const made: { x: number; y: number }[] = [];
        for (let i = 0; i < v.count; i++) {
          // Se abre donde hay más enemigos juntos, y cada uno en un grupo distinto.
          let best: Enemy | undefined, most = 0;
          for (let n = 0; n < 8; n++) {
            const e = this.randomNear(500);
            if (!e || made.some((m) => Math.hypot(m.x - e.x, m.y - e.y) < v.radius)) continue;
            const near = this.enemies.filter((q) => !q.dead && Math.hypot(q.x - e.x, q.y - e.y) < v.radius).length;
            if (near > most) { most = near; best = e; }
          }
          if (!best) break;
          made.push({ x: best.x, y: best.y });
          this.wells.push({ by: s.id, x: best.x, y: best.y, r: v.radius, power: v.power, time: WELL.time, total: WELL.time, tick: 0.25, evo: v.evo });
          this.fx.push({ t: 'well', x: best.x, y: best.y, r: v.radius, evo: v.evo });
        }
        return made.length > 0;
      }
      case 'orbit':
        return true;
    }
  }

  private beam(angle: number, power: number, radius: number, evo: number): void {
    const { x, y } = this, length = 900;
    this.fx.push({ t: 'beam', x, y, angle, length, width: radius * 2, evo });
    for (const e of this.enemies) {
      const along = (e.x - x) * Math.cos(angle) + (e.y - y) * Math.sin(angle);
      const across = Math.abs((e.y - y) * Math.cos(angle) - (e.x - x) * Math.sin(angle));
      if (along > -e.r && along < length && across < radius + e.r) this.strikeEnemy(e, power);
    }
  }

  private chain(first: Enemy, power: number, jump: number, count: number, evo: number): void {
    const seen = new Set<Enemy>();
    const points = [{ x: this.x, y: this.y }];
    let foe: Enemy | undefined = first;
    while (foe && seen.size < count) {
      seen.add(foe);
      points.push({ x: foe.x, y: foe.y });
      this.strikeEnemy(foe, power);
      // Las lianas lo dejan sujeto.
      if (this.element === 'flora') foe.frozen = Math.max(foe.frozen, foe.boss ? 0.2 : 1);
      foe = this.nearest(jump, foe.x, foe.y, seen);
    }
    this.fx.push({ t: 'chain', points, evo });
  }

  private orbit(v: ReturnType<typeof skillAt>, dt: number): void {
    const bursts = this.element === 'agua' && !v.evo;
    this.popped = this.popped.map((t) => Math.max(0, t - dt));
    for (const [i, p] of this.orbitPoints(v).entries()) {
      if (bursts) {
        // Al tocar a un enemigo estalla, y poco después se forma otra. Evolucionadas ya no se rompen.
        if (p.size < 0.75 || !this.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < v.reach + e.r)) continue;
        this.popped[i] = BUBBLE.back;
        this.fx.push({ t: 'pop', x: p.x, y: p.y, r: v.reach });
        this.strikeCircle(p.x, p.y, v.reach * BUBBLE.burst, v.power * BUBBLE.power);
        continue;
      }
      for (const e of this.enemies) {
        if (e.orbitWait > 0 || e.dead || Math.hypot(e.x - p.x, e.y - p.y) > v.reach + e.r) continue;
        e.orbitWait = v.cooldown;
        this.strikeEnemy(e, v.power);
      }
    }
  }

  /** Evolucionadas, giran en dos órbitas: con una sola tan ancha, el centro quedaría vacío. Las guadañas forman siempre un solo círculo, que se abre y se cierra.
   *  `size` va de 0 a 1 mientras se forma una burbuja. */
  orbitPoints(v = this.orbitValues()): { x: number; y: number; angle: number; reach: number; size: number; evo: number }[] {
    if (!v) return [];
    return Array.from({ length: v.count }, (_, i) => {
      const angle = this.orbitAngle + (i / v.count) * TAU;
      const r = v.radius * (this.element === 'oscuridad' ? 0.76 + 0.24 * Math.sin(this.orbitAngle * 0.55) : v.evo && !v.fixed && i % 2 ? 0.45 : 1);
      const size = this.element === 'agua' && !v.evo ? 1 - (this.popped[i] ?? 0) / BUBBLE.back : 1;
      return { x: this.x + Math.cos(angle) * r, y: this.y + Math.sin(angle) * r, angle, reach: v.reach, size, evo: v.evo };
    });
  }

  private orbitValues() {
    const s = SKILLS.find((k) => k.kind === 'orbit' && this.skills.has(k.id));
    return s && skillAt(s, this.skills.get(s.id)!);
  }

  // --- Proyectiles, zonas y objetos -------------------------------------------

  private addZone(x: number, y: number, r: number, damage: number, time: number): void {
    if (this.zones.length >= MAX_ZONES) this.zones.shift();
    this.zones.push({ x, y, r, damage, time, total: time, tick: 0.35, by: this.by });
  }

  private stepStrikes(dt: number): void {
    for (const s of this.strikes) {
      if ((s.delay -= dt) > 0) continue;
      this.by = s.by;
      this.fx.push({ t: s.look ?? 'strike', x: s.x, y: s.y, r: s.r, evo: s.evo });
      const dealt = this.strikeCircle(s.x, s.y, s.r, s.damage);
      if (s.look === 'grove') this.hp = Math.min(this.stats.maxHp, this.hp + Math.min(dealt * 0.01, this.stats.maxHp * 0.02));
      if (s.leavesZone) this.addZone(s.x, s.y, s.r * 0.85, s.damage * 0.16, 2.4);
    }
    this.strikes = this.strikes.filter((s) => s.delay > 0);
  }

  /** Los que se ven, del más cercano al más lejano. */
  private inSight(): Enemy[] {
    const far = (e: Enemy) => Math.hypot(e.x - this.x, e.y - this.y);
    return this.enemies.filter((e) => !e.dead && Math.abs(e.x - this.x) < this.view.w + e.r && Math.abs(e.y - this.y) < this.view.h + e.r).sort((a, b) => far(a) - far(b));
  }

  /** Alza la mano, la suelta y, donde cae, estalla: una onda alcanza a todos los que se ven. */
  private stepToss(dt: number): void {
    const b = this.toss;
    if (!b || (b.t += dt) < TOSS.land) return;
    this.toss = undefined;
    this.fx.push({ t: 'bomb', x: b.x, y: b.y });
    for (const foe of this.inSight()) this.bombed.push({ foe, delay: 0.12 + Math.hypot(foe.x - b.x, foe.y - b.y) / 1300 });
  }

  private stepBomb(dt: number): void {
    if (!this.bombed.length) return;
    for (const b of this.bombed) {
      if ((b.delay -= dt) > 0 || b.foe.dead) continue;
      const e = b.foe;
      this.by = 'bomba';
      this.fx.push({ t: 'bombed', x: e.x, y: e.y, r: e.r });
      if (e.boss) this.strikeEnemy(e, BOMB_BOSS);
      else { e.blasted = true; this.hurt(e, e.hp); }
    }
    this.bombed = this.bombed.filter((b) => b.delay > 0 && !b.foe.dead);
  }

  private stepZones(dt: number): void {
    for (const z of this.zones) {
      z.time -= dt;
      if ((z.tick -= dt) > 0) continue;
      z.tick = 0.5;
      this.by = z.by;
      this.strikeCircle(z.x, z.y, z.r, z.damage);
    }
    this.zones = this.zones.filter((z) => z.time > 0);
  }

  private stepShots(real: number): void {
    for (const s of this.shots) {
      const dt = s.hostile ? real * this.foePace : real;
      this.by = s.by;
      const px = s.x, py = s.y;
      if (s.back) {
        const b = s.back, was = b.age;
        b.age += dt;
        if (was < b.turn && b.age >= b.turn) s.hit.clear();
        const d = Math.hypot(this.x - s.x, this.y - s.y) || 1;
        if (b.age >= b.turn) {
          // De vuelta persigue la mano, cada vez más deprisa.
          const v = b.speed * Math.min(1.6, (b.age - b.turn) * 2.4);
          s.vx = ((this.x - s.x) / d) * v;
          s.vy = ((this.y - s.y) / d) * v;
          if (d < 26) { s.life = 0; continue; }
        } else {
          const a = Math.atan2(s.vy, s.vx) + b.curve * 0.9 * dt, v = Math.max(1, b.speed * (1 - b.age / b.turn));
          s.vx = Math.cos(a) * v;
          s.vy = Math.sin(a) * v;
        }
      }
      if (s.seek) this.steer(s, dt);
      if (s.look === 'iman') this.attract(s.x, s.y, 150, 190 * dt);
      if (s.helix) {
        const h = s.helix, v = Math.hypot(s.vx, s.vy), ux = s.vx / v, uy = s.vy / v;
        h.gone += v * dt;
        h.age += dt;
        const { off } = helixAt(h, h.gone);
        s.x = h.x + ux * h.gone - uy * off;
        s.y = h.y + uy * h.gone + ux * off;
      } else {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
      s.life -= dt;
      if (s.again && (s.again.in -= dt) <= 0) { s.again.in += s.again.every; s.hit.clear(); }
      if (s.hostile) {
        if (Math.hypot(s.x - this.x, s.y - this.y) < s.r + 13) { this.hurtPlayer(s.damage, s); s.life = 0; }
        continue;
      }
      for (const e of this.enemies) {
        if (e.dead || s.hit.has(e) || segmentDistance(e.x, e.y, px, py, s.x, s.y) > e.r + s.r) continue;
        s.hit.add(e);
        if (s.blast) {
          this.fx.push({ t: 'blast', x: e.x, y: e.y, r: s.blast });
          // La estrella implosiona: primero los junta y luego los golpea.
          if (this.element === 'astral') this.attract(e.x, e.y, s.blast * 1.7, 16);
          this.strikeCircle(e.x, e.y, s.blast, s.damage);
        } else {
          // Los jefes solo se enfrían: si no, quedarían congelados sin parar.
          this.strikeEnemy(e, s.damage, s.cross && !e.boss ? FREEZE_AT : 1);
          // Cada enemigo que atraviesa lo hace más grande. El siguiente tajo sale otra vez de su tamaño.
          if (s.cross) s.r = Math.min(CROSS.size * CROSS.top, s.r * CROSS.grow);
          if (s.by === ICICLES) this.fx.push({ t: 'icicle', x: e.x, y: e.y, angle: Math.atan2(s.vy, s.vx), r: s.r });
          if (s.charged) this.fx.push({ t: 'pierced', x: e.x, y: e.y });
          if (s.look === 'daga') e.slowed = LINGER.time;
          if (this.element === 'metal' && !s.look && !s.back) { this.attract(e.x, e.y, 95, 15); this.fx.push({ t: 'pulse', x: e.x, y: e.y }); }
        }
        if (--s.pierce < 0) { s.life = 0; break; }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  /** Curva una estrella hacia el enemigo más cercano que aún no ha tocado. */
  private steer(s: Shot, dt: number): void {
    const foe = this.nearest(420, s.x, s.y, s.hit);
    if (!foe) return;
    const speed = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), to = Math.atan2(foe.y - s.y, foe.x - s.x) - a;
    const b = a + Math.max(-s.seek! * dt, Math.min(s.seek! * dt, Math.atan2(Math.sin(to), Math.cos(to))));
    s.vx = Math.cos(b) * speed;
    s.vy = Math.sin(b) * speed;
  }

  private stepPickups(dt: number): void {
    this.pickups = this.pickups.filter((p) => {
      const dx = this.x - p.x, dy = this.y - p.y, d = Math.hypot(dx, dy);
      // Las pociones esperan en el suelo hasta que hagan falta, y las bombas, hasta que quepan.
      if ((p.kind === 'vida' && this.hp >= this.stats.maxHp) || (p.kind === 'bomba' && this.bombs >= SUPPLY_MAX)) { p.pulled = false; p.speed = 0; return true; }
      if (d < this.stats.pickupRadius || (this.magnetTime > 0 && p.kind !== 'moneda')) p.pulled = true;
      if (p.pulled) {
        p.speed = Math.min(1100, p.speed + 1500 * dt);
        const move = p.speed * dt;
        if (d <= move + 16) {
          if (p.item) this.takeGear(p);
          else if (p.kind === 'vida') {
            this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.maxHp * POTION_HEAL[p.value]);
            this.fx.push({ t: 'heal' });
          } else if (p.kind === 'bomba') {
            this.bombs++;
            this.fx.push({ t: 'pick', kind: 'bomba' });
          } else if (p.kind === 'iman') {
            this.magnetTime = MAGNET_SECONDS;
            this.fx.push({ t: 'pick', kind: 'iman' });
          } else {
            if (p.kind === 'exp') this.addXp(p.value); else this.coins += p.value;
            this.fx.push({ t: 'pick', kind: p.kind === 'exp' ? 'exp' : 'moneda' });
          }
          return false;
        }
        p.x += (dx / d) * move;
        p.y += (dy / d) * move;
      }
      return true;
    });
  }
}

function segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
