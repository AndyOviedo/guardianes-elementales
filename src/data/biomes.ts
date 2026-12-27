export interface Biome {
  id: string;
  name: string;
  /** Monstruos que abundan en él. */
  monsters: string[];
}

export const BIOMES: Biome[] = [
  { id: 'pradera', name: 'Praderas', monsters: ['limo', 'seta', 'viento', 'lobo'] },
  { id: 'bosque', name: 'Bosque profundo', monsters: ['tronco', 'seta', 'arana', 'lobo'] },
  { id: 'pantano', name: 'Pantano oscuro', monsters: ['limo', 'agua', 'zombi', 'arana'] },
  { id: 'nieve', name: 'Tundra helada', monsters: ['viento', 'agua', 'fantasma', 'lobo'] },
  { id: 'volcan', name: 'Tierras de magma', monsters: ['fuego', 'golem', 'esqueleto', 'murcielago'] },
  { id: 'ruinas', name: 'Ruinas antiguas', monsters: ['esqueleto', 'zombi', 'fantasma', 'golem'] },
  { id: 'cristal', name: 'Caverna de cristales', monsters: ['murcielago', 'arana', 'fantasma', 'golem'] },
];

/** Un bioma al azar, distinto del actual. */
export function nextBiome(rng: () => number, now?: Biome): Biome {
  const others = BIOMES.filter((b) => b !== now);
  return others[Math.floor(rng() * others.length)];
}
