import type { Element } from '../data/characters';
import { assetUrl } from '../render/assets';
import { posters } from './common';

/** Dónde están la coronilla, los pies y el centro del cuerpo en cada ilustración de frente: las armas, llamas y halos no cuentan. */
const W = 864, H = 1152;
const BODY: Record<Element, [top: number, feet: number, cx: number]> = {
  tierra: [100, 1075, 430], agua: [120, 1100, 440], fuego: [125, 1112, 430], viento: [135, 1080, 437], hielo: [65, 1107, 433], flora: [222, 1072, 430],
  rayo: [90, 1110, 430], metal: [95, 1112, 430], luz: [165, 1112, 435], oscuridad: [282, 1098, 465], astral: [215, 1072, 440], tiempo: [95, 1117, 432],
};
/** El personaje de frente. El alto de la caja es el de su cuerpo, así que en cajas iguales todos miden lo mismo. */
export function figure(e: Element, cls = ''): string {
  const url = assetUrl(`personajes/${e}/frente`);
  if (!url) return `<span class="fig ${cls}"><img class="whole" src="${posters[e]}" alt=""></span>`;
  const [top, feet, cx] = BODY[e], body = feet - top;
  return `<span class="fig ${cls}"><img src="${url}" alt="" draggable="false" style="height:${(H / body * 100).toFixed(1)}%;bottom:${(-(H - feet) / body * 100).toFixed(1)}%;transform:translateX(${(-cx / W * 100).toFixed(1)}%)"></span>`;
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Entrada breve, en respuesta a lo que se ha pulsado. Con varias piezas, una detrás de otra. */
export function enter(els: Iterable<Element_> | Element_ | null, from: { x?: number; y?: number; scale?: number } = {}, ms = 240, gap = 0): void {
  if (calm.matches || !els) return;
  let i = 0;
  for (const el of els instanceof HTMLElement ? [els] : els as Iterable<Element_>)
    el.animate([{ opacity: 0, transform: `translate(${from.x ?? 0}px, ${from.y ?? 0}px) scale(${from.scale ?? 1})` }, {}], { duration: ms, delay: gap * Math.min(i++, 14), easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
}
type Element_ = globalThis.Element;
/** Un destello en lo que acaba de cambiar. */
export function shine(el: Element_ | null): void {
  if (!calm.matches) el?.animate([{ filter: 'brightness(2.2)', scale: 1.1 }, { filter: 'none', scale: 1 }], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
}
