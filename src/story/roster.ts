import type { Element } from '../data/characters';

/** Orden en que se consiguen. */
export const ROSTER: Element[] = ['tierra', 'agua', 'fuego', 'viento', 'hielo', 'flora', 'rayo', 'metal', 'luz', 'oscuridad', 'astral', 'tiempo'];
/** Los cuatro caminos: están desde el principio. */
export const STARTERS: Element[] = ['tierra', 'agua', 'fuego', 'viento'];
/** Quienes no se enseñan hasta que la historia los descubre. */
const SECRET: Element[] = ['astral', 'tiempo'];
/** Capítulo de Historia en que se une cada uno. */
const JOINS: Partial<Record<Element, number>> = { hielo: 1, flora: 2, rayo: 3, metal: 4, luz: 5, oscuridad: 6 };

export const isOpen = (d: { unlocked: Element[] }, e: Element): boolean => d.unlocked.includes(e);
export const opened = (d: { unlocked: Element[] }): Element[] => ROSTER.filter((e) => isOpen(d, e));
/** Los que salen en la selección, con candado o sin él. */
export const visible = (d: { unlocked: Element[] }): Element[] => ROSTER.filter((e) => isOpen(d, e) || !SECRET.includes(e));
export const lockText = (e: Element): string => (JOINS[e] ? `Se une a ti en el capítulo ${JOINS[e]} de Historia.` : 'Aún no se sabe nada de este personaje.');
