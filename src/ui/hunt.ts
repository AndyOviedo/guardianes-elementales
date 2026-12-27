export interface Spot { x: number; y: number; angle: number }

/**
 * Posición en la página de la marca de cada jefe que no se ve, sobre el borde de la zona libre de botones.
 * `view` es la mitad de lo que se ve, en unidades del mundo.
 */
export function offscreen(
  bosses: { x: number; y: number; r: number }[],
  w: { x: number; y: number; view: { w: number; h: number } },
  page: { W: number; H: number },
  edge: { left: number; right: number; top: number; bottom: number },
): Spot[] {
  return bosses.filter((b) => Math.abs(b.x - w.x) > w.view.w + b.r * 0.4 || Math.abs(b.y - w.y) > w.view.h + b.r * 0.4).map((b) => {
    const dx = ((b.x - w.x) / w.view.w) * page.W / 2, dy = ((b.y - w.y) / w.view.h) * page.H / 2;
    const cx = page.W / 2, cy = page.H / 2;
    // Hasta dónde se puede avanzar en esa dirección sin salir de la zona libre.
    const k = Math.min(dx > 0 ? (cx - edge.right) / dx : dx < 0 ? (cx - edge.left) / -dx : Infinity, dy > 0 ? (cy - edge.bottom) / dy : dy < 0 ? (cy - edge.top) / -dy : Infinity);
    return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) };
  });
}
