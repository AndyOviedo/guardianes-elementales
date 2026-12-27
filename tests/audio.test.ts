import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import songs from '../assets/sonido/musica/canciones.json';

it('el catálogo tiene 20 canciones distintas, cada una con su archivo', () => {
  expect(songs).toHaveLength(20);
  expect(new Set(songs.map((s) => s.id)).size).toBe(20);
  for (const s of songs) {
    expect(existsSync(`assets/sonido/musica/${s.id}.mp3`), s.id).toBe(true);
    expect(s.segundos).toBeGreaterThan(80);
  }
});

it('hay música para cada momento y para cada personaje', () => {
  for (const uso of ['menu', 'calma', 'combate', 'jefe', 'victoria', 'fuego', 'hielo', 'luz', 'oscuridad', 'rayo']) expect(songs.some((s) => s.uso === uso), uso).toBe(true);
});
