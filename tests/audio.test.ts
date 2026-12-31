import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readChoices } from '../src/audio/lugares';
import songs from '../assets/sonido/musica/canciones.json';

it('el catálogo tiene 35 canciones distintas, cada una con su archivo', () => {
  expect(songs).toHaveLength(35);
  expect(new Set(songs.map((s) => s.id)).size).toBe(35);
  for (const s of songs) {
    expect(existsSync(`assets/sonido/musica/${s.id}.mp3`), s.id).toBe(true);
    expect(s.segundos).toBeGreaterThan(80);
  }
});

it('hay música para cada momento y para cada personaje', () => {
  for (const uso of ['menu', 'calma', 'combate', 'jefe', 'victoria', 'fuego', 'hielo', 'luz', 'oscuridad', 'rayo', 'agua', 'viento', 'tierra', 'tiempo', 'metal', 'flora', 'astral', 'tienda']) expect(songs.some((s) => s.uso === uso), uso).toBe(true);
});

it('la música elegida ignora datos rotos y canciones que ya no existen', () => {
  expect(readChoices('{"tienda":"bazar_de_medianoche","menu":"no_existe","otro":"bazar_de_medianoche"}')).toEqual({ tienda: 'bazar_de_medianoche' });
  for (const raw of [null, 'roto', 'null', '[]']) expect(readChoices(raw)).toEqual({});
});
