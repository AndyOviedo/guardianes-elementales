import { describe, expect, it } from 'vitest';
import { density } from '../src/render/density';

describe('densidad del dibujo', () => {
  it('aprovecha la pantalla del celular sin pasar del doble', () => {
    expect(density(800, 360, 3)).toBe(2);
    expect(density(800, 360, 1.5)).toBe(1.5);
  });
  it('no baja de 1 ni dispara los píxeles en pantallas enormes', () => {
    expect(density(1920, 1080, 1)).toBe(1);
    expect(density(3840, 2160, 2)).toBe(1);
    const d = density(1720, 1400, 2);
    expect(1720 * 1400 * d * d).toBeLessThanOrEqual(4e6 + 1);
  });
});
