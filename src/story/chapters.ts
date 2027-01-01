import { ALBORADA } from './alborada';
import { BRASA } from './brasa';
import { BRUMA } from './bruma';
import { ENCRUCIJADA } from './encrucijada';
import { RAIZALTA } from './raizalta';
import { UMBRIA } from './umbria';
import type { Chapter } from './types';

export const CHAPTERS: Record<string, Chapter> = Object.fromEntries([ALBORADA, BRASA, BRUMA, RAIZALTA, ENCRUCIJADA, UMBRIA].map((c) => [c.id, c]));
/** Los cuatro comienzos, y lo que viene después: se abre al completarlos. */
export const PROLOGUES = Object.values(CHAPTERS).filter((c) => !c.party);
export const LATER = Object.values(CHAPTERS).filter((c) => c.party);
/** Un capítulo se abre al acabar el anterior; el primero, al completar los prólogos. */
export const isReady = (c: Chapter, runs: Runs): boolean => { const before = LATER[LATER.indexOf(c) - 1]; return before ? !!(runs[before.id]?.done || runs[before.id]?.prized) : ready(runs); };
type Runs = Record<string, { done?: boolean; prized?: boolean } | undefined>;
export const ready = (runs: Record<string, { done?: boolean; prized?: boolean } | undefined>): boolean => PROLOGUES.every((c) => runs[c.id]?.done || runs[c.id]?.prized);
