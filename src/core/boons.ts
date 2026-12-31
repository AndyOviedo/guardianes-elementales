/** Objetos que ayudan hasta que acaba la partida. Cada uno se gasta una vez por partida. */
export const BOONS = ['tomo', 'frenesi', 'hierro', 'amuleto', 'sello', 'escudo'] as const;
export type Boon = (typeof BOONS)[number];
export const isBoon = (id: string): id is Boon => (BOONS as readonly string[]).includes(id);

/** Tomo: experiencia de más. Elixires: velocidad de ataque y defensa. Amuleto: parte de la vida por segundo. Sello: probabilidad por golpe de eliminar a un monstruo normal. */
export const BOON = { exp: 1.3, haste: 1.25, armor: 1.35, regen: 0.01, execute: 0.03 };
/** Escudo elemental: segundos que dura y los que tarda en recargarse. */
export const SHIELD_TIME = 20;
export const SHIELD_WAIT = 35;
