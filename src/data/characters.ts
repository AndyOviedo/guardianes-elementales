export type Element = 'fuego' | 'hielo' | 'luz' | 'oscuridad' | 'rayo' | 'agua' | 'viento' | 'tierra' | 'tiempo';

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
  /** shot: tamaño del proyectil y niveles que hacen falta para sumar otro; por defecto, 9 y 2. */
  size?: number;
  many?: number;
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
    special: { name: 'Cataclismo ígneo', japanese: '紅蓮大災厄', text: 'Un mar de fuego arrasa la pantalla y de su aura nace un dragón que embiste a todos antes de volver a ser fuego.', power: 24, waves: 6, time: 2.4, start: 0.15, span: 1.7, finale: { at: 2.05, share: 0.35 }, busy: true },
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
    special: { name: 'Juicio celestial', japanese: '天界の審判', text: 'Alza la lanza, despliega sus alas y embiste a la velocidad de la luz por toda la pantalla, dejando plumas que se vuelven polvo dorado. También te cura.', power: 84, waves: 20, time: 3.98, start: 1.135, span: 2.36, finale: { at: 3.55, share: 0.3 }, busy: true, heal: 0.25 },
  },
  oscuridad: {
    id: 'oscuridad', title: 'Semivampira Oscura', weaponName: 'Guadaña de sombras', color: 0xa35bff,
    blurb: 'Desgarra el espacio y convierte a sus enemigos en cenizas.',
    stats: { maxHp: 108, attack: 21, defense: 5, moveSpeed: 178, attackSpeed: 1, critChance: 0.08, critDamage: 1.8, pickupRadius: 85 },
    weapon: { kind: 'slash', interval: 1.0, range: 155, power: 1, arc: 4.2, reach: { level: 0.02, evo: 1.07 }, sharpen: 1.5 },
    special: { name: 'Eclipse carmesí', japanese: '深紅の月蝕', text: 'La sombra la envuelve y se transforma en demonio durante 7 segundos: vuela a toda velocidad, nada la hiere y sus garras abren grietas en los enemigos. Antes de volver a ser ella, su Danza de garras golpea toda la pantalla.', power: 19, waves: 1, time: 1.4, start: 1.36, span: 0, busy: true, heal: 0.25 },
  },
  rayo: {
    id: 'rayo', title: 'Aventurero del Rayo', weaponName: 'Pistolas duales', color: 0x4d8dff,
    blurb: 'Dispara dos pistolas a la vez, con balas que estallan en fuego.',
    stats: { maxHp: 118, attack: 16, defense: 4, moveSpeed: 215, attackSpeed: 1, critChance: 0.08, critDamage: 1.6, pickupRadius: 85 },
    weapon: { kind: 'shot', interval: 0.34, range: 520, power: 0.72, speed: 1100, pierce: 0, blast: 46, sharpen: 1.5 },
    special: { name: 'Tempestad final', japanese: '終焉の嵐', text: 'Gira disparando en espiral mientras cae la tormenta, hasta que toda la energía estalla en un relámpago colosal.', power: 34, waves: 6, time: 2.6, start: 0.3, span: 1.7, finale: { at: 2.15, share: 0.4 }, busy: true },
  },
  agua: {
    id: 'agua', title: 'Lancero de Agua', weaponName: 'Tridente', color: 0x2f8cff,
    blurb: 'Cada estocada lanza olas que atraviesan filas y frenan a la horda.',
    stats: { maxHp: 128, attack: 19, defense: 5, moveSpeed: 200, attackSpeed: 1, critChance: 0.08, critDamage: 1.6, pickupRadius: 85 },
    weapon: { kind: 'shot', interval: 0.62, range: 430, power: 1.15, speed: 720, pierce: 5, size: 20, many: 4 },
    special: { name: 'Gran tsunami', japanese: '海神の大津波', text: 'Alza el tridente y el mar responde: un dragón de agua da vueltas por la pantalla entre olas gigantes, hasta deshacerse en burbujas. También te cura.', power: 40, waves: 5, time: 3.2, start: 0.55, span: 2.1, finale: { at: 2.7, share: 0.4 }, busy: true, heal: 0.2 },
  },
  viento: {
    id: 'viento', title: 'Elfo del Viento', weaponName: 'Cetro esmeralda', color: 0x46d68a,
    blurb: 'Sus cuchillas de aire cortan y empujan a quien se acerca.',
    stats: { maxHp: 108, attack: 15, defense: 4, moveSpeed: 213, attackSpeed: 1, critChance: 0.1, critDamage: 1.6, pickupRadius: 90 },
    weapon: { kind: 'shot', interval: 0.42, range: 500, power: 1, speed: 860, pierce: 3, size: 15, many: 3 },
    special: { name: 'Huracán eterno', japanese: '永遠の大嵐', text: 'Invoca un huracán que levanta a todos los enemigos, los hace girar a su alrededor y los lanza por los aires.', power: 42, waves: 8, time: 2.8, start: 0.4, span: 1.9, finale: { at: 2.35, share: 0.4 }, busy: true },
  },
  tierra: {
    id: 'tierra', title: 'Luchador de Tierra', weaponName: 'Guanteletes', color: 0xd98a3a,
    blurb: 'Pelea a puñetazos. El más resistente: cada golpe hace temblar el suelo.',
    stats: { maxHp: 168, attack: 24, defense: 9, moveSpeed: 180, attackSpeed: 1, critChance: 0.07, critDamage: 1.7, pickupRadius: 85 },
    weapon: { kind: 'slash', interval: 0.72, range: 128, power: 0.72, arc: 2, reach: { level: 0.025, evo: 1.08 }, sharpen: 1.45 },
    special: { name: 'Furia del titán', japanese: '巨神の怒り', text: 'Alza los brazos y golpea el suelo tres veces: el último golpe parte la tierra entera.', power: 38, waves: 2, time: 2.9, start: 0.55, span: 1.2, finale: { at: 2.2, share: 0.6 }, busy: true },
  },
  // El personaje especial: supera a todos en todo. Se comprará por 999.999 monedas; de momento está abierto.
  tiempo: {
    id: 'tiempo', title: 'Guardián del Tiempo', weaponName: 'Dagas atemporales', color: 0xc79bff,
    blurb: 'Domina el tiempo: encadena tajos de varias formas, y su eco vuelve a golpear.',
    stats: { maxHp: 185, attack: 32, defense: 10, moveSpeed: 240, attackSpeed: 1.6, critChance: 0.18, critDamage: 2, pickupRadius: 100 },
    weapon: { kind: 'slash', interval: 0.44, range: 138, power: 0.6, arc: 2.3, reach: { level: 0, evo: 1 } },
    special: { name: 'Fin del tiempo', japanese: '時の終焉', text: 'Detiene el tiempo y salta de grieta en grieta dejando tajos y dagas suspendidos en el aire. Cuando el reloj vuelve a andar, la realidad se rompe y todo golpea a la vez. Los enemigos siguen detenidos 10 segundos más y, en el último, los embiste a la velocidad del tiempo.', power: 80, waves: 1, time: 3, start: 0.12, span: 0.1, finale: { at: 2.5, share: 0.92 }, busy: true, freeze: 2.8 },
  },
};

export const ELEMENTS = Object.keys(CHARACTERS) as Element[];
