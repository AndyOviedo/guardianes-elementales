import { expect, it } from 'vitest';
import { MAX_ENEMIES } from '../src/core/waves';
import { play } from './bot';

it('una partida larga no se descontrola', () => {
  const w = play('oscuridad', 480, 3, { immortal: true });
  expect(w.time).toBeGreaterThanOrEqual(480);
  expect(w.enemies.length).toBeLessThanOrEqual(MAX_ENEMIES + 4);
  // El tope es para experiencia y monedas: lo valioso no desaparece aunque el suelo esté lleno.
  const small = w.pickups.filter((p) => p.kind === 'exp' || p.kind === 'moneda').length;
  expect(small).toBeLessThanOrEqual(262);
  expect(w.pickups.length - small).toBeLessThanOrEqual(45);
  expect(Number.isFinite(w.x + w.y + w.hp + w.xp)).toBe(true);
}, 60000);
