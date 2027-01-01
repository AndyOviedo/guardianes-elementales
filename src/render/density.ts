/** Con más de esto el celular dibuja mucho más y a simple vista no se nota. */
const MAX_DENSITY = 2, MAX_PIXELS = 4e6;

/** Píxeles reales que se dibujan por cada píxel de la página. Con 1, en un celular todo se ve borroso. */
export const density = (w: number, h: number, dpr: number, cap = MAX_DENSITY): number =>
  Math.max(1, Math.min(dpr, cap, Math.sqrt(MAX_PIXELS / Math.max(1, w * h))));
