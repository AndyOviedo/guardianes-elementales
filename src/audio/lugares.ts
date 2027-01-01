import songs from '../../assets/sonido/musica/canciones.json';

/** Lugares donde se puede elegir la música. */
export const PLACES = [['menu', 'Menú'], ['tienda', 'Tienda'], ['partida', 'Partida'], ['pueblo', 'Pueblos'], ['campo', 'Caminos'], ['jefe', 'Jefes'], ['resultado', 'Fin de partida']] as const;
export type Place = typeof PLACES[number][0];

/** Lee lo guardado y descarta lo que no sea una canción del juego. */
export function readChoices(raw: string | null): Partial<Record<Place, string>> {
  try {
    const d = JSON.parse(raw ?? '{}') as Record<string, unknown> | null;
    return Object.fromEntries(PLACES.map(([p]) => [p, d?.[p]]).filter(([, id]) => songs.some((s) => s.id === id)));
  } catch { return {}; }
}
