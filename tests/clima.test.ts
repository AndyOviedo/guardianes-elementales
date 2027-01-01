import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/story/chapters';
import { feeling, TOLD } from '../src/story/emotion';
import { Climate, SKIES, WEATHER_NAMES } from '../src/story/weather';

const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
/** Climas vistos en diez ratos largos. */
const seen = (zone: string, step: number) => {
  const out = new Set<string>();
  for (let i = 1; i <= 10; i++) { const c = new Climate(zone, seeded(i * 77)); for (let t = 0; t < 900; t += 0.1) { c.tick(0.1, step); out.add(c.kind); } }
  return [...out].sort();
};

describe('clima de Historia', () => {
  it('cada sitio tiene el suyo y las cuevas ninguno', () => {
    expect(seen('pradera', 0)).toEqual(['lluvia', 'sol', 'tormenta', 'viento']);
    expect(seen('callado', 0)).toEqual(['lluvia', 'nieve', 'sol']);
    for (const cave of ['mina', 'faro']) expect(seen(cave, 0)).toEqual(['sol']);
  });
  it('no contradice la historia: ni viento en Raízalta ni ceniza con los hornos fríos', () => {
    expect(seen('raizalta', 14)).not.toContain('viento');
    expect(seen('forja', 0)).not.toContain('ceniza');
    expect(seen('forja', 3)).toContain('ceniza');
  });
  it('empieza con sol, llega y se va poco a poco', () => {
    const c = new Climate('pradera', seeded(5));
    let last = 0, peak = 0;
    expect(c.kind).toBe('sol');
    for (let t = 0; t < 600; t += 1 / 60) { const was = c.kind; c.tick(1 / 60, 0); expect(Math.abs(c.k - last)).toBeLessThan(0.01); if (c.kind !== was) expect(c.k).toBeLessThan(0.05); last = c.k; peak = Math.max(peak, c.k); expect(c.soak).toBeGreaterThanOrEqual(0); expect(c.soak).toBeLessThanOrEqual(1); }
    expect(peak).toBe(1);
  });
  it('solo truena en tormenta', () => {
    const c = new Climate('pradera', seeded(5));
    c.set('lluvia', 60); for (let t = 0; t < 40; t += 0.1) c.tick(0.1, 0); expect(c.bolts).toBe(0);
    c.set('tormenta', 60); for (let t = 0; t < 40; t += 0.1) c.tick(0.1, 0); expect(c.bolts).toBeGreaterThan(2);
  });
  it('todos tienen nombre', () => { for (const l of Object.values(SKIES)) for (const [w] of l) expect(WEATHER_NAMES[w]).toBeTruthy(); });
});

describe('globos de emoción', () => {
  const said: string[] = []; let own = 0;
  const walk = (o: unknown): void => { if (!o || typeof o !== 'object') return; if (Array.isArray(o) && o.length === 3 && typeof o[1] === 'string' && /[ .?!…]/.test(o[1]) && typeof o[2] === 'string') { own++; return; } if (Array.isArray(o) && o.length === 2 && o.every((x) => typeof x === 'string') && /[ .?!]/.test(o[1])) { said.push(o[1]); return; } for (const v of Object.values(o)) walk(v); };
  walk(CHAPTERS);
  it('cada trozo señala una sola frase y una sola emoción', () => {
    const all = Object.values(TOLD).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const b of all) expect([b, said.filter((t) => t.includes(b)).length]).toEqual([b, 1]);
    for (const t of said) expect([t, Object.values(TOLD).filter((l) => l.some((b) => t.includes(b))).length < 2]).toEqual([t, true]);
  });
  it('hay globo en la mayoría de las frases, pero no en todas', () => {
    const n = (said.filter((t) => feeling(t)).length + own) / (said.length + own);
    expect(n).toBeGreaterThan(0.6); expect(n).toBeLessThan(0.95);
  });
});
