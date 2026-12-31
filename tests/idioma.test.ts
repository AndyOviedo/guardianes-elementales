import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compile, translate } from '../src/i18n/idioma';

const read = (l: string) => readFileSync(`src/i18n/${l}.txt`, 'utf8').replace(/\r/g, '').split('\n').filter(Boolean);
const only = (l: string) => read(l).filter((x) => !x.startsWith('## '));
const holes = (s: string) => s.match(/\{\d?\}|#/g)?.length ?? 0;
const es = read('es');

describe('idiomas', () => {
  for (const l of ['en', 'pt', 'fr', 'de', 'ja']) it(`${l} tiene las mismas líneas y huecos que el español`, () => {
    const t = read(l);
    expect(t.length).toBe(es.length);
    es.forEach((k, i) => { if (k.startsWith('## ')) expect(t[i]).toBe(k); else expect([k, holes(t[i])]).toEqual([k, holes(k)]); });
  });
  const en = compile(only('es'), only('en'), 'en'), ja = compile(only('es'), only('ja'), 'ja'), fr = compile(only('es'), only('fr'), 'fr');
  it('traduce frases con datos dentro', () => {
    expect(translate(en, 'Casco del Guardián, Épico')).toBe('Guardian Helmet, Epic');
    expect(translate(en, '+31,2 % ataque')).toBe('+31.2% attack');
    expect(translate(en, 'Ya tenías Botas de Chronos: vendida')).toBe('You already had Chronos Boots: sold');
    expect(translate(en, 'Falta: arma, casco.')).toBe('Missing: weapon, helmet.');
    expect(translate(en, '¡Fin del tiempo!')).toBe('End of time!');
    expect(translate(en, 'Bonificación de Chronos, rango XG, un 25 % mayor por el anillo y el brazalete')).toBe('Chronos bonus, rank XG, 25% higher thanks to the ring and bracelet');
    expect(translate(en, 'Bonificación del Arcano, rango Único')).toBe('Arcane bonus, rank Unique');
    const long = only('es').find((l) => l.startsWith('Detiene el tiempo y salta'))!;
    expect(translate(en, `${long} Hace un 40 % más de daño.`)).toMatch(/^[^¡áéíóúñ]+Deals 40% more damage\.$/);
    expect(translate(ja, '+4 % vida')).toBe('HP +4%');
    expect(translate(fr, '3 de 6 piezas del Arcano, Único. Al completarlo:')).toMatch(/^3 pièces .* sur 6, Unique\./);
  });
  it('deja intactos los nombres propios y los números', () => {
    expect(translate(en, 'Andy')).toBe('Andy');
    expect(translate(en, '1.250 / 3.000')).toBe('1.250 / 3.000');
    expect(translate(en, 'Renombrar a Ecco')).toBe('Rename Ecco');
  });
});
