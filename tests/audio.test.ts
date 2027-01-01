import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readChoices } from '../src/audio/lugares';
import { AMBIENT, ambience, themeOf } from '../src/audio/ambiente';
import { CHAPTERS } from '../src/story/chapters';
import { ELEMENTS } from '../src/data/characters';
import songs from '../assets/sonido/musica/canciones.json';

it('el catálogo tiene 47 canciones distintas, cada una con su archivo', () => {
  expect(songs).toHaveLength(47);
  expect(new Set(songs.map((s) => s.id)).size).toBe(47);
  for (const s of songs) {
    expect(existsSync(`assets/sonido/musica/${s.id}.mp3`), s.id).toBe(true);
    expect(s.segundos).toBeGreaterThan(70);
  }
});

it('hay música para cada momento y para cada personaje', () => {
  for (const uso of ['menu', 'calma', 'combate', 'jefe', 'victoria', 'fuego', 'hielo', 'luz', 'oscuridad', 'rayo', 'agua', 'viento', 'tierra', 'tiempo', 'metal', 'flora', 'astral', 'tienda']) expect(songs.some((s) => s.uso === uso), uso).toBe(true);
});

it('la música elegida ignora datos rotos y canciones que ya no existen', () => {
  expect(readChoices('{"tienda":"bazar_de_medianoche","menu":"no_existe","otro":"bazar_de_medianoche"}')).toEqual({ tienda: 'bazar_de_medianoche' });
  for (const raw of [null, 'roto', 'null', '[]']) expect(readChoices(raw)).toEqual({});
});

it('cada zona de Historia tiene su tema y su ambiente, y cada personaje su dash', () => {
  for (const c of Object.values(CHAPTERS)) for (const z of c.zones) {
    expect(songs.some((s) => s.uso === themeOf(z.id)), z.id).toBe(true);
    expect(Object.values(ambience(z.id, { night: 0.5, wet: 0, fire: 9999 })).some((v) => v! > 0.05), z.id).toBe(true);
  }
  for (const k of AMBIENT) expect(existsSync(`assets/sonido/efectos/amb_${k}.wav`), k).toBe(true);
  for (const e of ELEMENTS) expect(existsSync(`assets/sonido/efectos/dash_${e}.wav`), e).toBe(true);
});

it('de noche cantan los grillos y no los pájaros, la lluvia los calla y la hoguera se oye de cerca', () => {
  const at = (night: number, wet = 0, fire = 9999) => ambience('pradera', { night, wet, fire });
  expect(at(0).pajaros).toBeGreaterThan(0.3); expect(at(0).grillos).toBe(0);
  expect(at(1).grillos).toBeGreaterThan(0.3); expect(at(1).pajaros).toBe(0);
  expect(at(0, 1).pajaros).toBe(0);
  expect(at(0, 0, 60).hoguera!).toBeGreaterThan(at(0, 0, 400).hoguera!);
  expect(at(0).hoguera).toBeUndefined();
});
