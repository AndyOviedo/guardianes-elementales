import { it } from 'vitest';
import { SLOTS } from '../src/core/gear';
import { ELEMENTS } from '../src/data/characters';
import { play } from './bot';

// Informe para ajustar números. Solo se ejecuta con la variable BALANCE=1.
// Para un solo personaje: BALANCE=1 npx vitest run tests/balance.test.ts -t rayo
it.runIf(import.meta.env.BALANCE).each(ELEMENTS)('balance %s', (element) => {
  const times: string[] = [];
  for (const rarity of [0, 2, 5]) {
    const gear = SLOTS.map((slot) => ({ slot, family: 'cazador' as const, rarity }));
    const runs = [1, 2, 3, 4].map((seed) => play(element, 1200, seed, { gear, perm: 1 + rarity * 20 }));
    const mins = runs.map((w) => w.time / 60).sort((a, b) => a - b);
    times.push(`rango ${rarity}: mediana ${((mins[1] + mins[2]) / 2).toFixed(1)} min (${mins.map((m) => m.toFixed(1)).join(' ')}), nivel ${Math.round(runs.reduce((n, w) => n + w.level, 0) / 4)}, primera evolución ${runs.map((w) => (w.evolvedAt / 60).toFixed(1)).join(' ')}`);
  }
  console.log(times.map((t) => `${element.padEnd(10)} ${t}`).join('\n'));
}, 110000);
