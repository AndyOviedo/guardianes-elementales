import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PRESETS, Pace, clean, guess, lookOf } from '../src/render/quality';
import { dark, isNight, sky, tickHour } from '../src/story/daylight';
import { QUIPS } from '../src/data/frases';
import { ELEMENTS } from '../src/data/characters';

describe('calidad gráfica', () => {
  it('empieza según el dispositivo y entiende cualquier ajuste guardado', () => {
    expect(guess({ memory: 2, cores: 8, touch: true })).toBe('baja');
    expect(guess({ memory: 4, cores: 8, touch: true })).toBe('media');
    expect(guess({ cores: 8, touch: true })).toBe('alta');
    expect(clean(null).mode).toBe('auto');
    expect(clean({ mode: 'x', found: 'y', own: { fps: 7, sharp: 1 } })).toEqual({ mode: 'auto', own: PRESETS.alta, meter: false });
    expect(lookOf(clean({}), 'media')).toBe(PRESETS.media);
    expect(lookOf(clean({ found: 'baja' }), 'alta')).toBe(PRESETS.baja);
    expect(lookOf(clean({ mode: 'alta', found: 'baja' }), 'baja')).toBe(PRESETS.alta);
  });
  it('baja si va lento varios segundos seguidos, no por un tirón', () => {
    const run = (ms: (i: number) => number, seconds: number, target = 60) => { const p = new Pace(); let n = 0; for (let t = 0, i = 0; t < seconds * 1000; t += ms(i++)) n += Number(p.tick(ms(i), target)); return n; };
    expect(run(() => 16.7, 60)).toBe(0);
    expect(run((i) => (i % 200 ? 16.7 : 350), 60)).toBe(0);
    expect(run(() => 30, 12)).toBe(1);
    expect(run(() => 33, 60, 30)).toBe(0);
  });
});

describe('día y noche', () => {
  it('da la vuelta entera en unos ocho minutos y nunca queda a oscuras', () => {
    let h = 9, s = 0, night = 0;
    do { h = tickHour(h, 0.5); s += 0.5; if (isNight(h)) night += 0.5; expect(Math.min(...sky(h))).toBeGreaterThan(80); expect(dark(h)).toBeGreaterThanOrEqual(0); } while (s < 60 || Math.abs(h - 9) > 0.05);
    expect(s).toBeGreaterThan(400); expect(s).toBeLessThan(540);
    expect(night / s).toBeLessThan(0.42);
    expect([dark(12), dark(0), dark(23.9)]).toEqual([0, 1, 1]);
  });
  it('el color cambia poco a poco, también a medianoche', () => {
    for (let h = 0; h < 24; h += 0.05) sky(h).forEach((v, i) => expect(Math.abs(v - sky((h + 0.05) % 24)[i])).toBeLessThan(7));
    for (let h = 0; h < 24; h += 0.05) expect(Math.abs(dark(h) - dark((h + 0.05) % 24))).toBeLessThan(0.05);
  });
});

it('cada personaje tiene sus dos frases con voz', () => {
  for (const e of ELEMENTS) for (const [i, p] of ['elige_', 'elige2_'].entries()) { expect(QUIPS[e][i].length).toBeGreaterThan(8); expect(existsSync(`assets/sonido/voces/${p}${e}.mp3`), p + e).toBe(true); }
});
