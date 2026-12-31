import type { Element, Weapon } from './characters';

export type SkillKind = 'nova' | 'strikes' | 'trail' | 'radial' | 'aura' | 'beam' | 'orbit' | 'chain' | 'boomerang' | 'well';

/** Ataques que se obtienen con cartas. `power` multiplica el ataque del personaje. */
export interface Skill {
  id: string;
  element: Element;
  name: string;
  text: string;
  kind: SkillKind;
  cooldown: number;
  power: number;
  radius: number;
  /** Golpes, proyectiles, guadañas o saltos, según `kind`. */
  count: number;
  /** Los golpes dejan el suelo dañino. */
  leavesZone?: boolean;
  /** Parte del daño que cura al jugador. */
  leech?: number;
  /** radial: velocidad de los proyectiles. */
  speed?: number;
  /** Niveles que hacen falta para sumar un golpe más; por defecto, 2. */
  step?: number;
  /** Nunca crece: ni con los niveles ni al evolucionar. */
  fixed?: boolean;
  /** Lo que cambia con cada evolución; sin esto, `GROW`. */
  grow?: Grow;
}
/** Multiplicadores de tamaño, daño y espera por evolución, y golpes que añade. */
export interface Grow { size: number; power: number; rate: number; count?: number }

/** Desde este nivel, las siguientes mejoras son evoluciones. */
export const EVOLVE_LEVEL = 10;
export const EVOLUTIONS = 3;
export const MAX_ATTACK_LEVEL = EVOLVE_LEVEL + EVOLUTIONS;

export const SKILLS: Skill[] = [
  { id: 'anillo_igneo', element: 'fuego', name: 'Anillo ígneo', text: 'Una muralla de fuego se abre a tu alrededor.', kind: 'nova', cooldown: 3.4, power: 1.1, radius: 180, count: 1, grow: { size: 1.1, power: 1.5, rate: 0.8 } },
  { id: 'meteoro', element: 'fuego', name: 'Meteoro', text: 'Caen meteoros que dejan el suelo ardiendo.', kind: 'strikes', cooldown: 3, power: 1.5, radius: 78, count: 1, leavesZone: true, step: 4, grow: { size: 1.06, power: 1.2, rate: 0.85 } },
  { id: 'estela_ardiente', element: 'fuego', name: 'Estela ardiente', text: 'Tus pasos dejan huellas de fuego.', kind: 'trail', cooldown: 0.3, power: 0.2, radius: 44, count: 1, fixed: true, grow: { size: 1, power: 1.65, rate: 0.85 } },

  { id: 'lluvia_carambanos', element: 'hielo', name: 'Carámbanos', text: 'Lanzas carámbanos en todas direcciones.', kind: 'radial', cooldown: 2.6, power: 1.2, radius: 10, count: 8 },
  { id: 'ventisca', element: 'hielo', name: 'Ventisca', text: 'Un aura de hielo te rodea y casi congela a quien se acerca.', kind: 'aura', cooldown: 0.5, power: 0.5, radius: 120, count: 1, grow: { size: 1.1, power: 1.6, rate: 0.8 } },
  { id: 'estallido_glacial', element: 'hielo', name: 'Estallido glacial', text: 'Una onda que congela al instante.', kind: 'nova', cooldown: 6, power: 2, radius: 230, count: 1 },

  { id: 'abanico_sagrado', element: 'luz', name: 'Abanico sagrado', text: 'Un círculo de lanzas a la velocidad de la luz.', kind: 'radial', cooldown: 1.9, power: 1.2, radius: 10, count: 9, speed: 1150, grow: { size: 1.1, power: 1.35, rate: 0.6, count: 1 } },
  { id: 'juicio', element: 'luz', name: 'Juicio', text: 'Columnas de luz caen sobre los enemigos.', kind: 'strikes', cooldown: 1.7, power: 2.1, radius: 66, count: 2, step: 3, grow: { size: 1.07, power: 1.25, rate: 0.84 } },
  { id: 'rayo_sagrado', element: 'luz', name: 'Rayo sagrado', text: 'Un haz atraviesa toda la pantalla.', kind: 'beam', cooldown: 2.8, power: 4, radius: 34, count: 1, grow: { size: 1.2, power: 1.6, rate: 0.72 } },

  { id: 'desgarro', element: 'oscuridad', name: 'Desgarro', text: 'Abres grietas dimensionales sobre los enemigos.', kind: 'strikes', cooldown: 2.3, power: 3, radius: 62, count: 2, leavesZone: true, step: 4, fixed: true, grow: { size: 1, power: 1.3, rate: 0.85, count: 2 } },
  { id: 'danza_guadanas', element: 'oscuridad', name: 'Danza de guadañas', text: 'Guadañas espectrales giran a tu alrededor.', kind: 'orbit', cooldown: 0.35, power: 0.78, radius: 125, count: 2, grow: { size: 1.09, power: 1.4, rate: 0.8 } },
  { id: 'llamas_negras', element: 'oscuridad', name: 'Llamas negras', text: 'Un aura que quema y te devuelve vida.', kind: 'aura', cooldown: 0.5, power: 0.25, radius: 125, count: 1, leech: 0.012, grow: { size: 1.09, power: 1.7, rate: 0.8 } },

  { id: 'cadena', element: 'rayo', name: 'Relámpago en cadena', text: 'Un rayo salta de enemigo en enemigo.', kind: 'chain', cooldown: 1.7, power: 2.2, radius: 230, count: 5, grow: { size: 1.15, power: 1.65, rate: 0.8 } },
  { id: 'tormenta', element: 'rayo', name: 'Tormenta', text: 'Rayos caen sobre los enemigos cercanos.', kind: 'strikes', cooldown: 1.5, power: 2, radius: 58, count: 2, step: 3, grow: { size: 1.08, power: 1.25, rate: 0.84 } },
  { id: 'sobrecarga', element: 'rayo', name: 'Sobrecarga', text: 'Tu cuerpo estalla en rayos que prenden fuego.', kind: 'nova', cooldown: 2.4, power: 1.6, radius: 185, count: 1, grow: { size: 1.1, power: 1.3, rate: 0.72 } },

  { id: 'geiser', element: 'agua', name: 'Géiser', text: 'Columnas de agua brotan bajo los enemigos.', kind: 'strikes', cooldown: 1.8, power: 2, radius: 66, count: 2, step: 3, grow: { size: 1.07, power: 1.25, rate: 0.84 } },
  { id: 'marea', element: 'agua', name: 'Marea viva', text: 'Una muralla de agua se abre a tu alrededor.', kind: 'nova', cooldown: 2.8, power: 1.6, radius: 185, count: 1, grow: { size: 1.1, power: 1.4, rate: 0.78 } },
  { id: 'burbujas', element: 'agua', name: 'Burbujas', text: 'Esferas de agua que estallan al tocar a un enemigo y se vuelven a formar.', kind: 'orbit', cooldown: 0.4, power: 0.55, radius: 115, count: 3, step: 3, grow: { size: 1.09, power: 1.4, rate: 0.82 } },

  { id: 'tornado', element: 'viento', name: 'Tornado', text: 'Remolinos levantan a los enemigos cercanos.', kind: 'strikes', cooldown: 1.7, power: 1.9, radius: 64, count: 2, step: 3, grow: { size: 1.07, power: 1.25, rate: 0.84 } },
  { id: 'cuchillas', element: 'viento', name: 'Cuchillas de viento', text: 'Medias lunas de aire salen en todas direcciones.', kind: 'radial', cooldown: 2, power: 1.2, radius: 14, count: 7, speed: 820, grow: { size: 1.1, power: 1.35, rate: 0.7, count: 1 } },
  { id: 'chakram', element: 'viento', name: 'Chakram del céfiro', text: 'Un disco de aire atraviesa a los enemigos y vuelve a tu mano.', kind: 'boomerang', cooldown: 2.1, power: 2.1, radius: 24, count: 1, step: 4, speed: 780, grow: { size: 1.12, power: 1.4, rate: 0.82 } },

  { id: 'terremoto', element: 'tierra', name: 'Terremoto', text: 'El suelo se parte y levanta rocas a tu alrededor.', kind: 'nova', cooldown: 3, power: 1.7, radius: 180, count: 1, grow: { size: 1.1, power: 1.4, rate: 0.78 } },
  { id: 'pilares', element: 'tierra', name: 'Pilares de roca', text: 'Picos de piedra atraviesan a los enemigos.', kind: 'strikes', cooldown: 1.9, power: 2, radius: 64, count: 2, step: 3, grow: { size: 1.07, power: 1.25, rate: 0.84 } },
  { id: 'rocas', element: 'tierra', name: 'Rocas orbitales', text: 'Rocas ardientes giran a tu alrededor.', kind: 'orbit', cooldown: 0.4, power: 0.55, radius: 118, count: 2, grow: { size: 1.09, power: 1.4, rate: 0.82 } },

  { id: 'dagas_eternas', element: 'tiempo', name: 'Dagas eternas', text: 'Dagas arcoíris salen disparadas en círculo.', kind: 'radial', cooldown: 2, power: 1.2, radius: 11, count: 8, speed: 900, step: 2, fixed: true, grow: { size: 1, power: 1.75, rate: 0.8, count: 0 } },
  { id: 'grieta', element: 'tiempo', name: 'Grieta temporal', text: 'El tiempo se rompe bajo los enemigos.', kind: 'strikes', cooldown: 1.7, power: 2, radius: 62, count: 2, step: 3, fixed: true, grow: { size: 1, power: 1.5, rate: 0.84, count: 0 } },
  { id: 'engranajes', element: 'tiempo', name: 'Engranajes', text: 'Engranajes de un reloj eterno giran a tu alrededor.', kind: 'orbit', cooldown: 0.4, power: 0.55, radius: 120, count: 3, step: 3, fixed: true, grow: { size: 1, power: 1.6, rate: 0.82, count: 0 } },

  { id: 'campo', element: 'metal', name: 'Campo magnético', text: 'Un polo atrae a los enemigos, los junta y los aplasta.', kind: 'well', cooldown: 3.2, power: 2.8, radius: 135, count: 1, step: 6, grow: { size: 1.08, power: 1.4, rate: 0.82 } },
  { id: 'placas', element: 'metal', name: 'Placas orbitales', text: 'Placas de acero giran a tu alrededor.', kind: 'orbit', cooldown: 0.4, power: 0.6, radius: 118, count: 3, step: 3, grow: { size: 1.08, power: 1.4, rate: 0.82 } },
  { id: 'esquirlas', element: 'metal', name: 'Esquirlas imantadas', text: 'Fragmentos de metal salen en todas direcciones y vuelven a ti.', kind: 'boomerang', cooldown: 2.4, power: 1.05, radius: 15, count: 4, step: 3, speed: 820, grow: { size: 1.08, power: 1.35, rate: 0.82 } },

  { id: 'hojas', element: 'flora', name: 'Hojas afiladas', text: 'Hojas cortantes salen en todas direcciones.', kind: 'radial', cooldown: 2, power: 1.15, radius: 13, count: 8, speed: 800, grow: { size: 1.08, power: 1.35, rate: 0.72, count: 1 } },
  { id: 'carnivoras', element: 'flora', name: 'Plantas carnívoras', text: 'Brotan bajo los enemigos y los devoran.', kind: 'strikes', cooldown: 1.8, power: 2.1, radius: 64, count: 2, step: 3, grow: { size: 1.07, power: 1.25, rate: 0.84 } },
  { id: 'lianas', element: 'flora', name: 'Lianas', text: 'Un látigo de espinas salta de enemigo en enemigo y los deja atrapados.', kind: 'chain', cooldown: 1.9, power: 1.9, radius: 220, count: 4, grow: { size: 1.1, power: 1.45, rate: 0.82 } },

  { id: 'singularidad', element: 'astral', name: 'Singularidad', text: 'Un agujero negro diminuto atrae a los enemigos e implosiona.', kind: 'well', cooldown: 2.8, power: 3.4, radius: 125, count: 1, step: 5, fixed: true, grow: { size: 1, power: 1.5, rate: 0.84, count: 0 } },
  { id: 'estrellas', element: 'astral', name: 'Estrellas fugaces', text: 'Estrellas pequeñas y devastadoras caen sobre los enemigos.', kind: 'strikes', cooldown: 1.6, power: 2.2, radius: 50, count: 3, step: 3, fixed: true, grow: { size: 1, power: 1.5, rate: 0.84, count: 0 } },
  { id: 'planetas', element: 'astral', name: 'Sistema solar', text: 'Planetas en miniatura giran a tu alrededor.', kind: 'orbit', cooldown: 0.4, power: 0.55, radius: 120, count: 3, step: 3, fixed: true, grow: { size: 1, power: 1.6, rate: 0.82, count: 0 } },
];

/** Nombres de las 3 evoluciones de cada ataque y de cada arma. */
export const EVOLUTION_NAMES: Record<string, [string, string, string]> = {
  anillo_igneo: ['Corona solar', 'Erupción', 'Supernova'],
  meteoro: ['Lluvia de meteoros', 'Cometa carmesí', 'Fin de los tiempos'],
  estela_ardiente: ['Senda de brasas', 'Río de lava', 'Paso del fénix'],
  lluvia_carambanos: ['Lanzas de escarcha', 'Granizo afilado', 'Mil agujas de hielo'],
  ventisca: ['Tormenta blanca', 'Vórtice polar', 'Era glacial'],
  estallido_glacial: ['Flor de hielo', 'Onda ártica', 'Silencio blanco'],
  abanico_sagrado: ['Halo de lanzas', 'Coro celestial', 'Mil auroras'],
  juicio: ['Sentencia', 'Pilares del cielo', 'Juicio final'],
  rayo_sagrado: ['Lanza del alba', 'Haz divino', 'Luz primordial'],
  desgarro: ['Fisura abisal', 'Grieta del vacío', 'Horizonte roto'],
  danza_guadanas: ['Vals macabro', 'Carrusel de almas', 'Danza de la muerte'],
  llamas_negras: ['Fuego fatuo', 'Hoguera maldita', 'Sol negro'],
  cadena: ['Arco voltaico', 'Red de relámpagos', 'Cólera del trueno'],
  tormenta: ['Tormenta eléctrica', 'Ojo del huracán', 'Cielo desatado'],
  sobrecarga: ['Pulso de plasma', 'Reactor inestable', 'Big bang'],
  geiser: ['Fuente abisal', 'Pilar del océano', 'Aliento de Leviatán'],
  marea: ['Marejada', 'Maremoto', 'Diluvio'],
  burbujas: ['Perlas del mar', 'Corona de mareas', 'Lunas de agua'],
  tornado: ['Torbellino', 'Ciclón', 'Dedos del cielo'],
  cuchillas: ['Hojas del vendaval', 'Danza de hojas', 'Mil brisas cortantes'],
  chakram: ['Discos gemelos', 'Órbita del vendaval', 'Corona de tempestades'],
  terremoto: ['Falla sísmica', 'Cataclismo', 'Fin del continente'],
  pilares: ['Colmillos de piedra', 'Bosque de obsidiana', 'Espinas del mundo'],
  rocas: ['Cinturón de rocas', 'Lunas de magma', 'Planetas menores'],
  dagas_eternas: ['Segundos afilados', 'Lluvia de horas', 'Mil eternidades'],
  grieta: ['Paradoja', 'Colapso temporal', 'Horizonte de sucesos'],
  engranajes: ['Maquinaria eterna', 'Reloj astral', 'Motor del destino'],
  campo: ['Polo opuesto', 'Prensa de hierro', 'Corazón de imán'],
  placas: ['Escudería de acero', 'Rueda dentada', 'Fortaleza orbital'],
  esquirlas: ['Metralla fiel', 'Enjambre de hierro', 'Mil fragmentos'],
  hojas: ['Otoño cortante', 'Remolino de pétalos', 'Mil hojas del bosque'],
  carnivoras: ['Mandíbulas verdes', 'Jardín voraz', 'Reina de las espinas'],
  lianas: ['Zarza viva', 'Red de enredaderas', 'Raíces del mundo'],
  singularidad: ['Pozo de gravedad', 'Estrella muerta', 'Vacío primigenio'],
  estrellas: ['Lluvia de estrellas', 'Constelación caída', 'Mil soles'],
  planetas: ['Danza planetaria', 'Alineación', 'Cosmos en miniatura'],
  metal: ['Cañón de riel', 'Acelerador de masas', 'Estrella de neutrones'],
  flora: ['Guja de primavera', 'Guja del bosque eterno', 'Guja del árbol del mundo'],
  astral: ['Báculo de las lunas', 'Báculo de las galaxias', 'Báculo del infinito'],
  agua: ['Tridente de las mareas', 'Tridente abisal', 'Tridente del dios del mar'],
  viento: ['Cetro del vendaval', 'Cetro de la tempestad', 'Cetro del cielo eterno'],
  tierra: ['Puños de granito', 'Puños del volcán', 'Manos del titán'],
  tiempo: ['Dagas del pasado', 'Dagas del futuro', 'Dagas de la eternidad'],
  fuego: ['Espada del volcán', 'Mandoble infernal', 'Hoja del sol'],
  hielo: ['Colmillos de escarcha', 'Garras del invierno', 'Gemelas eternas'],
  luz: ['Lanza del alba', 'Lanza seráfica', 'Lanza del firmamento'],
  oscuridad: ['Segadora de almas', 'Luna de sangre', 'Fin de la existencia'],
  rayo: ['Pistolas de plasma', 'Cañones del trueno', 'Dúo a la velocidad de la luz'],
};

const split = (level: number) => ({ n: Math.min(level, EVOLVE_LEVEL) - 1, evo: Math.max(0, level - EVOLVE_LEVEL) });

const GROW: Grow = { size: 1.25, power: 1.5, rate: 0.8 };

/** Valores de un ataque a un nivel: de 1 a 10, y 11 a 13 son sus evoluciones. */
export function skillAt(s: Skill, level: number) {
  const { n, evo } = split(level);
  const g = s.grow ?? GROW;
  const extra = s.kind === 'radial' ? Math.floor(n / (s.step ?? 1)) + (g.count ?? 3) * evo
    : s.kind === 'strikes' || s.kind === 'orbit' || s.kind === 'chain' || s.kind === 'boomerang' || s.kind === 'well' ? Math.floor(n / (s.step ?? 2)) + (g.count ?? 1) * evo : 0;
  return {
    power: s.power * (1 + 0.16 * n) * g.power ** evo,
    radius: s.fixed ? s.radius : s.radius * (1 + 0.04 * n) * g.size ** evo,
    cooldown: s.cooldown * (1 - 0.035 * n) * g.rate ** evo,
    count: s.count + extra,
    /** Tamaño de lo que gira alrededor. */
    reach: s.fixed ? 34 : 34 * 1.2 ** evo,
    fixed: !!s.fixed,
    evo,
  };
}

/** Lo mismo para el arma, que empieza en nivel 1. */
export function weaponAt(w: Weapon, level: number) {
  const { n, evo } = split(level), reach = w.reach ?? { level: 0.04, evo: 1.2 };
  return {
    interval: w.interval * 0.82 ** evo,
    power: w.power * (1 + 0.13 * n) * (w.sharpen ?? 1.4) ** evo,
    range: w.range * (w.kind === 'slash' ? (1 + reach.level * n) * reach.evo ** evo : 1),
    arc: Math.min(Math.PI * 2, (w.arc ?? 0) + 0.12 * n + 0.5 * evo),
    /** Lanzas, olas o cuchillas por ataque. */
    arrows: 1 + Math.floor(n / (w.many ?? 2)) + evo,
    speed: (w.speed ?? 0) * 1.15 ** evo,
    size: (w.size ?? 9) * (w.steady ? 1 : w.size ? 1.15 : 1.35) ** evo,
    pierce: w.pierce ? w.pierce + 2 * evo : 0,
    blast: (w.blast ?? 0) * (w.steady ? 1 : (1 + 0.04 * n) * 1.12 ** evo),
  };
}
