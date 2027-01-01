export interface EnemyType {
  id: string;
  name: string;
  hp: number;
  damage: number;
  speed: number;
  radius: number;
  xp: number;
  /** Segundo de la partida en el que empieza a aparecer. */
  from: number;
  weight: number;
  /** Pasa por encima de los obstáculos. */
  flies?: boolean;
  /** Siempre suelta un cofre y monedas. */
  hoard?: boolean;
}

export const ENEMIES: EnemyType[] = [
  { id: 'limo', name: 'Limo', hp: 20, damage: 8, speed: 62, radius: 17, xp: 2, from: 0, weight: 7 },
  { id: 'seta', name: 'Seta gruñona', hp: 22, damage: 8, speed: 58, radius: 18, xp: 2, from: 0, weight: 6 },
  { id: 'murcielago', name: 'Murciélago', hp: 13, damage: 6, speed: 118, radius: 14, xp: 2, from: 30, weight: 4, flies: true },
  { id: 'viento', name: 'Espíritu del viento', hp: 15, damage: 6, speed: 108, radius: 16, xp: 2, from: 40, weight: 4, flies: true },
  { id: 'zombi', name: 'Zombi', hp: 40, damage: 11, speed: 60, radius: 18, xp: 4, from: 65, weight: 4 },
  { id: 'esqueleto', name: 'Esqueleto', hp: 42, damage: 12, speed: 74, radius: 18, xp: 4, from: 80, weight: 3.5 },
  { id: 'agua', name: 'Espíritu del agua', hp: 32, damage: 10, speed: 84, radius: 17, xp: 4, from: 95, weight: 3 },
  { id: 'mimico', name: 'Mímico', hp: 130, damage: 16, speed: 80, radius: 21, xp: 14, from: 100, weight: 0.1, hoard: true },
  { id: 'fuego', name: 'Espíritu del fuego', hp: 30, damage: 13, speed: 112, radius: 17, xp: 5, from: 150, weight: 2.5 },
  { id: 'lobo', name: 'Lobo sombrío', hp: 34, damage: 13, speed: 138, radius: 18, xp: 5, from: 160, weight: 2.5 },
  { id: 'arana', name: 'Araña venenosa', hp: 46, damage: 14, speed: 100, radius: 20, xp: 6, from: 190, weight: 2.5 },
  { id: 'fantasma', name: 'Fantasma', hp: 44, damage: 14, speed: 94, radius: 17, xp: 6, from: 220, weight: 2, flies: true },
  { id: 'tronco', name: 'Tronco viviente', hp: 125, damage: 19, speed: 46, radius: 25, xp: 11, from: 235, weight: 1.5 },
  { id: 'golem', name: 'Gólem', hp: 150, damage: 22, speed: 48, radius: 27, xp: 12, from: 250, weight: 1.5 },
];

/** Solo en Historia: nidos que no se mueven y de los que salen crías. */
export const NESTS: EnemyType[] = [{ id: 'nido', name: 'Nido de arañas', hp: 260, damage: 8, speed: 0, radius: 34, xp: 40, from: 0, weight: 0 }];

/** Jefes normales. Su fuerza depende además de cuándo salen: ver `RANKS` en `core/waves`. */
export const BOSSES: EnemyType[] = [
  { id: 'orco', name: 'Orco Verdugo', hp: 1000, damage: 25, speed: 74, radius: 42, xp: 300, from: 0, weight: 0 },
  { id: 'hombre_lobo', name: 'Hombre Lobo Sanguinario', hp: 900, damage: 26, speed: 98, radius: 40, xp: 300, from: 0, weight: 0 },
  { id: 'rey_limo', name: 'Rey Limo', hp: 1050, damage: 24, speed: 76, radius: 44, xp: 300, from: 0, weight: 0 },
  { id: 'coloso', name: 'Coloso Rúnico', hp: 1200, damage: 26, speed: 64, radius: 50, xp: 330, from: 0, weight: 0 },
  { id: 'vampiro', name: 'Conde Vampiro', hp: 900, damage: 26, speed: 95, radius: 38, xp: 300, from: 0, weight: 0 },
  { id: 'dragon_hielo', name: 'Dragón de Escarcha', hp: 950, damage: 25, speed: 88, radius: 40, xp: 300, from: 0, weight: 0, flies: true },
  { id: 'limo_magma', name: 'Limo de Magma', hp: 1050, damage: 25, speed: 80, radius: 42, xp: 300, from: 0, weight: 0 },
  { id: 'lobo_lunar', name: 'Lobo de la Luna', hp: 950, damage: 27, speed: 94, radius: 41, xp: 310, from: 0, weight: 0 },
  { id: 'limo_solar', name: 'Limo Solar', hp: 1100, damage: 24, speed: 78, radius: 42, xp: 310, from: 0, weight: 0 },
  { id: 'limo_cosmico', name: 'Limo Cósmico', hp: 1100, damage: 25, speed: 80, radius: 42, xp: 310, from: 0, weight: 0 },
];

/** Jefes de dominio: solo salen cada tercer jefe, más grandes y mucho más fuertes. */
export const LORDS: EnemyType[] = [
  { id: 'demonio', name: 'Señor Demonio', hp: 1050, damage: 25, speed: 84, radius: 46, xp: 300, from: 0, weight: 0 },
  { id: 'hidrarana', name: 'Hidra Arácnida', hp: 1050, damage: 25, speed: 82, radius: 46, xp: 300, from: 0, weight: 0 },
  { id: 'minotauro', name: 'Minotauro del Trueno', hp: 1100, damage: 26, speed: 84, radius: 44, xp: 310, from: 0, weight: 0 },
  { id: 'caballero_hielo', name: 'Caballero Dragón de Hielo', hp: 1000, damage: 25, speed: 86, radius: 42, xp: 300, from: 0, weight: 0 },
  { id: 'caballero_maldito', name: 'Caballero Maldito', hp: 1000, damage: 26, speed: 90, radius: 42, xp: 300, from: 0, weight: 0 },
  { id: 'senor_viento', name: 'Señor de los Vendavales', hp: 950, damage: 25, speed: 98, radius: 42, xp: 300, from: 0, weight: 0, flies: true },
  { id: 'caballero_magma', name: 'Caballero de Magma', hp: 1100, damage: 26, speed: 80, radius: 43, xp: 310, from: 0, weight: 0 },
  { id: 'serafin', name: 'Serafín Caído', hp: 950, damage: 26, speed: 96, radius: 42, xp: 310, from: 0, weight: 0, flies: true },
  { id: 'guardian_cronos', name: 'Centinela de Cronos', hp: 1100, damage: 25, speed: 86, radius: 43, xp: 320, from: 0, weight: 0 },
];
