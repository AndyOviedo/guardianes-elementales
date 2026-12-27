import { expect, it, vi } from 'vitest';
vi.hoisted(() => Object.assign(globalThis, { addEventListener: () => {} }));
vi.mock('../src/ui/touch', () => ({ isTouch: () => true }));
import { leanFrom, leanOf, spotOf } from '../src/ui/gyro';

const near = (a: { side: number; tip: number }, side: number, tip: number) => { expect(a.side).toBeCloseTo(side, 4); expect(a.tip).toBeCloseTo(tip, 4); };

it('mide lo mismo con el celular tumbado hacia cualquiera de los dos lados', () => {
  near(leanOf(0, 0, 0), 0, 0);
  // En horizontal, sujeto a 45 grados: el borde de arriba está levantado y los lados, a nivel.
  near(leanOf(0, -45, 90), 0, 45);
  near(leanOf(0, 45, 270), 0, 45);
  // Baja el lado derecho de la pantalla.
  near(leanOf(10, 0, 90), 10, 0);
  near(leanOf(-10, 0, 270), 10, 0);
});

it('no da saltos al pasar por la vertical', () => {
  // Al cruzarla, el sensor cambia de golpe de (0, -89) a (180, 89).
  const a = leanOf(0, -89, 90), b = leanOf(180, 89, 90);
  expect(Math.abs(a.tip - b.tip)).toBeLessThan(3);
  expect(Math.abs(a.side - b.side)).toBeLessThan(1);
});

it('la carta va hacia donde se inclina, parte de la postura de cada quien y tiene tope', () => {
  const rest = leanOf(0, -45, 90);
  expect(spotOf(rest, rest)).toEqual({ x: 0.5, y: 0.5 });
  expect(spotOf(leanOf(8, -45, 90), rest).x).toBeGreaterThan(0.6);
  expect(spotOf(leanOf(0, -35, 90), rest).y).toBeLessThan(0.4);
  expect(spotOf(leanOf(0, 40, 90), rest).y).toBe(0);
});

it('con solo el acelerómetro da la misma inclinación', () => {
  // Tumbado hacia la izquierda y a 45 grados: la gravedad se reparte entre dos ejes.
  near(leanFrom({ x: 6.94, y: 0, z: 6.94 }, 90), 0, 45);
  expect(leanFrom({ x: 0, y: 1.7, z: 9.66 }, 90).side).toBeCloseTo(10, 0);
});
