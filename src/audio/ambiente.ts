/** Sonidos del lugar en Historia: qué se oye y cuánto, según la zona, la hora, el clima y lo que hay cerca. */
export const AMBIENT = ['pajaros', 'grillos', 'fragua', 'hoguera', 'mar', 'ranas', 'hojas', 'cueva', 'gentio'] as const;
export type Ambient = (typeof AMBIENT)[number];

const SOUNDS: Record<string, Partial<Record<Ambient, number>>> = {
  aldea: { pajaros: 0.5, gentio: 0.16, grillos: 0.3 }, pradera: { pajaros: 0.45, hojas: 0.3, grillos: 0.4 },
  forja: { fragua: 0.4, gentio: 0.16 }, ceniza: { hojas: 0.22, hoguera: 0.25 }, mina: { cueva: 0.6 },
  puerto: { mar: 0.5, gentio: 0.14 }, marisma: { ranas: 0.45, grillos: 0.25, hojas: 0.15 }, faro: { mar: 0.35, cueva: 0.45 },
  raizalta: { hojas: 0.4, pajaros: 0.35, grillos: 0.2 }, callado: { hojas: 0.4, grillos: 0.15 }, santuario: { hojas: 0.3, cueva: 0.25 },
  encrucijada: { gentio: 0.42, pajaros: 0.25, grillos: 0.2 }, llanura: { hojas: 0.35, grillos: 0.3 }, laberinto: { cueva: 0.6 },
  garganta: { hojas: 0.15, pajaros: 0.2 }, ribera: { ranas: 0.35, pajaros: 0.3, mar: 0.2 }, viejo: { hojas: 0.45, grillos: 0.3 },
  umbria: { hojas: 0.35, grillos: 0.35, gentio: 0.14 }, espesura: { hojas: 0.45, grillos: 0.3, ranas: 0.15 }, nido: { cueva: 0.6 },
};
/** `night` va de 0 a 1; `wet`, cuánto llueve o nieva; `fire`, distancia a la hoguera más cercana. */
export function ambience(zone: string, { night, wet, fire }: { night: number; wet: number; fire: number }): Partial<Record<Ambient, number>> {
  const out: Partial<Record<Ambient, number>> = {};
  for (const [k, v] of Object.entries(SOUNDS[zone] ?? {}) as [Ambient, number][]) {
    // Los pájaros duermen de noche y se callan con lluvia; los grillos, al revés con la hora. La gente se recoge.
    const now = k === 'pajaros' ? (1 - night) * (1 - wet) : k === 'grillos' ? night * (1 - wet) : k === 'gentio' ? (1 - night * 0.7) * (1 - wet * 0.5) : k === 'fragua' ? 1 - night * 0.75 : 1;
    out[k] = v * now;
  }
  const near = Math.max(0, 1 - fire / 520);
  if (near) out.hoguera = Math.max(out.hoguera ?? 0, 0.75 * near ** 1.5);
  return out;
}

/** Tema de cada zona. Las profundas comparten el suyo. */
const THEMES: Record<string, string> = { mina: 'hondo', faro: 'hondo', santuario: 'hondo', laberinto: 'hondo', nido: 'hondo', garganta: 'llanura', ribera: 'pradera', viejo: 'callado', umbria: 'raizalta', espesura: 'callado' };
export const themeOf = (zone: string): string => THEMES[zone] ?? zone;
