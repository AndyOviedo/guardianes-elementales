/** El día de Historia: ocho minutos, con algo más de luz que de noche. */
export const DAY = 480;
/** Hora a la que empieza cada prólogo. */
export const START_HOUR = 9;
export const NIGHT = { from: 20.5, to: 5.5 };
/** De noche el reloj corre más: se disfruta, pero no se hace largo. */
export function tickHour(hour: number, dt: number): number {
  const night = hour >= 20 || hour < 5, rate = (24 / DAY) * (night ? 1.35 : 0.9);
  return (hour + rate * dt) % 24;
}
type RGB = [number, number, number];
/** Color con que se tiñe todo a cada hora. Nunca tan oscuro que no se vea a los monstruos. */
const SKY: [hour: number, tint: RGB][] = [
  [0, [92, 104, 176]], [4.5, [98, 108, 178]], [5.8, [196, 150, 172]], [7, [255, 224, 190]], [9, [255, 255, 255]],
  [16.5, [255, 255, 255]], [18, [255, 218, 168]], [19.2, [236, 154, 132]], [20.5, [128, 116, 178]], [22, [92, 104, 176]], [24, [92, 104, 176]],
];
/** Bajo tierra no hay cielo. */
export const CAVE: RGB = [94, 82, 126];
export function sky(hour: number): RGB {
  const i = Math.max(1, SKY.findIndex(([h]) => h >= hour)), [h0, a] = SKY[i - 1], [h1, b] = SKY[i], k = (hour - h0) / (h1 - h0);
  return a.map((v, n) => Math.round(v + (b[n] - v) * k)) as RGB;
}
/** 0 de día, 1 en plena noche: cuánto se notan faroles y luciérnagas. */
export function dark(hour: number): number {
  const h = hour < 12 ? hour + 24 : hour;
  return Math.max(0, Math.min(1, h < 26 ? (h - 18) / 2.5 : (30.6 - h) / 1.6));
}
export const isNight = (hour: number): boolean => hour >= NIGHT.from || hour < NIGHT.to;
