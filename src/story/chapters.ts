import { ALBORADA } from './alborada';
import { BRASA } from './brasa';
import { BRUMA } from './bruma';
import { RAIZALTA } from './raizalta';
import type { Chapter } from './types';

export const CHAPTERS: Record<string, Chapter> = Object.fromEntries([ALBORADA, BRASA, BRUMA, RAIZALTA].map((c) => [c.id, c]));
