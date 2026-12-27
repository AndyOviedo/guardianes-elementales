import { root } from './common';

/** Con pantalla táctil el juego muestra botones grandes y esconde las teclas. */
const html = document.documentElement;
export const isTouch = (): boolean => html.classList.contains('tactil');
if (matchMedia('(hover: none) and (pointer: coarse)').matches) html.classList.add('tactil');
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') html.classList.add('tactil'); }, true);

const RADIUS = 56, DEAD = 0.18;

/** Palanca que aparece donde se apoya el dedo. Devuelve la dirección, de largo 0 a 1. */
export function joystick(area: HTMLElement, active: () => boolean): { value: { x: number; y: number }; release: () => void } {
  const value = { x: 0, y: 0 };
  const el = document.createElement('div');
  el.className = 'stick';
  el.innerHTML = '<i></i>';
  el.hidden = true;
  root.before(el);
  const knob = el.firstElementChild as HTMLElement;
  let finger: number | undefined, cx = 0, cy = 0;
  const place = () => { el.style.transform = `translate(${cx}px, ${cy}px)`; };
  const release = () => { finger = undefined; value.x = value.y = 0; el.hidden = true; };
  area.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || finger !== undefined || !active()) return;
    finger = e.pointerId;
    [cx, cy] = [e.clientX, e.clientY];
    place();
    knob.style.transform = '';
    el.hidden = false;
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== finger) return;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const d = Math.hypot(dx, dy);
    // Si el dedo se aleja, la palanca lo sigue: así cambiar de rumbo es inmediato.
    if (d > RADIUS) {
      cx += dx * (1 - RADIUS / d); cy += dy * (1 - RADIUS / d);
      dx *= RADIUS / d; dy *= RADIUS / d;
      place();
    }
    const push = Math.min(1, d / RADIUS);
    // Pasada la zona muerta va siempre a toda velocidad, como con el teclado.
    [value.x, value.y] = push < DEAD ? [0, 0] : [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  for (const t of ['pointerup', 'pointercancel'] as const) addEventListener(t, (e) => { if (e.pointerId === finger) release(); });
  return { value, release };
}

/** Pulsación que también responde al segundo dedo: el navegador solo manda `click` con el primero. */
export function tap(el: HTMLElement, fn: () => void): void {
  let touched = -Infinity;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touched = e.timeStamp;
    fn();
  });
  // Tras el toque llega además un `click`, que no debe contar dos veces.
  el.addEventListener('click', (e) => { if (e.timeStamp - touched > 1500) fn(); });
}
