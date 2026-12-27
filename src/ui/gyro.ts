import { isTouch } from './touch';

const RAD = Math.PI / 180;
/** Grados que hay que girar el celular para que la carta llegue a su tope. */
const REACH = 20;
/** Segundos en que la postura actual pasa a ser la de reposo: cada quien sujeta el celular a su manera. */
const SETTLE = 7;

export interface Lean { side: number; tip: number }

/**
 * Inclinación en grados respecto a la pantalla, esté como esté girada: `side` crece al bajar el lado derecho
 * y `tip`, al levantar el borde de arriba. Sale de la dirección de la gravedad, porque los ángulos del
 * sensor dan saltos con el celular de pie.
 */
export function leanOf(beta: number, gamma: number, angle: number): Lean {
  const b = beta * RAD, g = gamma * RAD;
  return leanFrom({ x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) }, angle);
}

/** Lo mismo a partir de hacia dónde queda «arriba» en los ejes del celular, sin importar su largo. */
export function leanFrom(up: { x: number; y: number; z: number }, angle: number): Lean {
  const a = angle * RAD, l = Math.hypot(up.x, up.y, up.z) || 1, x = up.x / l, y = up.y / l;
  const right = x * Math.cos(a) - y * Math.sin(a), top = x * Math.sin(a) + y * Math.cos(a);
  return { side: Math.asin(Math.max(-1, Math.min(1, -right))) / RAD, tip: Math.atan2(top, up.z / l) / RAD };
}

/** Diferencia entre dos ángulos por el camino corto. */
const turn = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;
const place = (degrees: number) => Math.max(0, Math.min(1, 0.5 + degrees / (REACH * 2)));

/** De la inclinación a la posición que usa la carta: (0,5, 0,5) es de frente. */
export const spotOf = (now: Lean, rest: Lean): { x: number; y: number } => ({ x: place(turn(now.side, rest.side)), y: place(turn(now.tip, rest.tip)) });

type Asks = { requestPermission?: () => Promise<string> };

// iPhone solo deja leer los sensores si se pide al tocar algo: se pide una vez, al pulsar un botón principal.
const guarded = [globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent].filter((e) => typeof (e as unknown as Asks | undefined)?.requestPermission === 'function') as unknown as Required<Asks>[];
let asked = false;
addEventListener('click', (e) => {
  if (asked || !guarded.length || !isTouch() || !(e.target as Element | null)?.closest?.('button.go')) return;
  asked = true;
  for (const g of guarded) g.requestPermission().catch(() => {});
}, true);

/**
 * Inclina las cartas con el celular mientras estén en pantalla. Sin sensor siguen meciéndose solas.
 * Vale también con las animaciones reducidas, como el ratón: solo se mueven si se mueve la mano.
 */
export function leanWithPhone(cards: HTMLElement[]): void {
  if (!cards.length || !isTouch()) return;
  let now: Lean | undefined, rest: Lean | undefined, x = 0.5, y = 0.5, last = performance.now();
  let turned = -1e9;
  const angle = () => screen.orientation?.angle ?? ((window as unknown as { orientation?: number }).orientation ?? 0);
  const take = (l: Lean) => { now = l; rest ??= l; };
  const read = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    turned = performance.now();
    take(leanOf(e.beta, e.gamma, angle()));
  };
  // Hay celulares que no dan la orientación pero sí el acelerómetro: la gravedad basta para saber hacia dónde se inclinan.
  let gx = 0, gy = 0, gz = 0;
  const feel = (e: DeviceMotionEvent) => {
    const q = e.accelerationIncludingGravity;
    if (!q || q.x === null || q.y === null || q.z === null || performance.now() - turned < 500) return;
    // En iPhone la gravedad llega con el signo contrario.
    const sign = guarded.length ? -1 : 1, k = gx || gy || gz ? 0.2 : 1;
    gx += (q.x * sign - gx) * k; gy += (q.y * sign - gy) * k; gz += (q.z * sign - gz) * k;
    if (gx || gy || gz) take(leanFrom({ x: gx, y: gy, z: gz }, angle()));
  };
  const frame = (t: number) => {
    if (!cards[0].isConnected) { removeEventListener('deviceorientation', read); removeEventListener('devicemotion', feel); return; }
    const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    if (now && rest) {
      const k = dt / SETTLE, to = spotOf(now, rest), soft = Math.min(1, dt * 12);
      rest = { side: rest.side + turn(now.side, rest.side) * k, tip: rest.tip + turn(now.tip, rest.tip) * k };
      x += (to.x - x) * soft;
      y += (to.y - y) * soft;
      // La que se está tocando sigue al dedo.
      for (const c of cards) if (!c.classList.contains('held')) {
        c.classList.add('leaning');
        c.style.setProperty('--px', x.toFixed(3));
        c.style.setProperty('--py', y.toFixed(3));
      }
    }
    requestAnimationFrame(frame);
  };
  addEventListener('deviceorientation', read);
  addEventListener('devicemotion', feel);
  requestAnimationFrame(frame);
}
