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

/** Los jefes salen en este orden y vuelven a empezar, cada vez más fuertes. */
export const BOSSES: EnemyType[] = [
  { id: 'orco', name: 'Orco Verdugo', hp: 750, damage: 20, speed: 74, radius: 42, xp: 120, from: 0, weight: 0 },
  { id: 'vampiro', name: 'Conde Vampiro', hp: 850, damage: 24, speed: 95, radius: 38, xp: 200, from: 0, weight: 0 },
  { id: 'demonio', name: 'Señor Demonio', hp: 1050, damage: 25, speed: 84, radius: 46, xp: 300, from: 0, weight: 0 },
  { id: 'coloso', name: 'Coloso', hp: 1400, damage: 28, speed: 66, radius: 52, xp: 420, from: 0, weight: 0 },
  { id: 'rey_limo', name: 'Rey Limo', hp: 1400, damage: 27, speed: 76, radius: 46, xp: 440, from: 0, weight: 0 },
  { id: 'caballero_maldito', name: 'Caballero Maldito', hp: 1450, damage: 28, speed: 88, radius: 42, xp: 460, from: 0, weight: 0 },
];
