// Piezas de dibujo con sombreado plano de dibujo animado. La luz viene de arriba a la izquierda.
export const INK = '#1a1226';
let id = 0;
export const g = (t, ...c) => `<g transform="${t}">${c.join('')}</g>`;
export const move = (x, y, ...c) => g(`translate(${x} ${y})`, ...c);
export const turn = (a, x, y, ...c) => g(`rotate(${a} ${x} ${y})`, ...c);
/** Forma con contorno, sombra y luz. pal = [base, sombra, luz]. */
export function shape(d, [base, dark, light], { ink = INK, w = 5, dx = -9, dy = -10, lit = 3.1, inside = '' } = {}) {
  const k = `c${id++}`;
  return `<clipPath id="${k}"><path d="${d}"/></clipPath><g clip-path="url(#${k})"><path d="${d}" fill="${dark}"/><path d="${d}" fill="${base}" transform="translate(${dx} ${dy})"/>${light ? `<path d="${d}" fill="${light}" transform="translate(${dx * lit} ${dy * lit})"/>` : ''}${inside}</g><path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
}
export const flat = (d, fill, o = '') => `<path d="${d}" fill="${fill}" ${o}/>`;
export const line = (d, color, w, o = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
export const oval = (x, y, rx, ry, fill, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${o}/>`;
export const ball = (x, y, rx, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
/** Extremidad: línea gruesa con contorno y sombra. */
export const limb = (d, w, [base, dark, light]) => line(d, INK, w + 9) + line(d, dark, w) + g('translate(-1.6 -1.8)', line(d, base, w * 0.68)) + (light ? g('translate(-3 -3)', line(d, light, w * 0.18)) : '');
export const glow = (x, y, r, color, a = 0.8) => { const k = `g${id++}`; return `<radialGradient id="${k}"><stop offset="0" stop-color="${color}" stop-opacity="${a}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${k})"/>`; };
/** Ojo de ánime: iris con degradado, pupila y brillos. brow inclina el párpado. */
export function eye(x, y, r, color, { tall = 1.25, brow = 0, side = 1, white = '#fff', shut = false } = {}) {
  if (shut) return line(`M${x - r * .8} ${y - r * .8}L${x + r * .8} ${y + r * .8}M${x + r * .8} ${y - r * .8}L${x - r * .8} ${y + r * .8}`, INK, r * .5);
  const k = `e${id++}`;
  return `<clipPath id="${k}"><path d="${ball(x, y, r, r * tall)}"/></clipPath>${oval(x, y, r, r * tall, white, `stroke="${INK}" stroke-width="3.5"`)}<g clip-path="url(#${k})">${oval(x + r * .16, y + r * .1, r * .76, r * tall * .84, color)}${oval(x + r * .16, y + r * .55, r * .6, r * .5, '#fff', 'opacity=".35"')}${oval(x + r * .18, y + r * .05, r * .36, r * tall * .5, INK)}${oval(x - r * .2, y - r * .42, r * .27, r * .32, '#fff')}${oval(x + r * .45, y + r * .5, r * .13, r * .15, '#fff')}${brow ? flat(`M${x - r * 1.5} ${y - r * 2.4}H${x + r * 1.5}L${x + r * 1.5} ${y - r * (side > 0 ? 1.15 - brow : .1 + brow * .2)}L${x - r * 1.5} ${y - r * (side > 0 ? .1 + brow * .2 : 1.15 - brow)}Z`, INK, 'opacity=".9"') : ''}</g>`;
}
export const TAU = Math.PI * 2;
export const sin = (t, p = 0) => Math.sin((t + p) * TAU);
