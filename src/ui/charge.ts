import type { Element } from '../data/characters';

/** Medidas del dibujo de la barra del especial: tamaño y ventana que se llena. */
export const BAR = { w: 830, h: 204, from: 180, to: 752, top: 66, bottom: 140 };

interface Mote { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; hue: number; turn: number; path?: [number, number][] }
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** Por elemento: partículas por segundo, tono y su variación. */
const LOOK: Record<Element, { rate: number; hue: number; vary: number }> = {
  fuego: { rate: 34, hue: 12, vary: 34 }, hielo: { rate: 20, hue: 190, vary: 24 }, luz: { rate: 18, hue: 42, vary: 16 },
  oscuridad: { rate: 24, hue: 275, vary: 50 }, rayo: { rate: 13, hue: 205, vary: 40 },
  agua: { rate: 22, hue: 205, vary: 26 }, viento: { rate: 22, hue: 145, vary: 30 }, tierra: { rate: 26, hue: 30, vary: 20 }, tiempo: { rate: 24, hue: 180, vary: 360 },
  metal: { rate: 14, hue: 235, vary: 70 }, flora: { rate: 22, hue: 100, vary: 60 }, astral: { rate: 24, hue: 262, vary: 60 },
};

/** Efectos sobre la barra: brasas, copos, destellos, sombras o chispas eléctricas. Al estar lista, en arcoíris y por toda ella. */
export class ChargeFx {
  private c: CanvasRenderingContext2D;
  private motes: Mote[] = [];
  private debt = 0; private t = 0; private shown = 0; private flash = 0;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement, private el: Element) {
    canvas.width = BAR.w;
    canvas.height = BAR.h;
    this.c = canvas.getContext('2d')!;
  }

  draw(level: number, ready: boolean, dt: number): void {
    if (!dt) return;
    const { c, el } = this, look = LOOK[el], front = BAR.from + (BAR.to - BAR.from) * level;
    if (level > this.shown) this.flash = 1;
    this.shown = level;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 3);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, BAR.w, BAR.h);
    if (this.calm || level <= 0) { this.motes = []; return; }
    c.globalCompositeOperation = 'lighter';

    // Borde brillante por donde avanza la carga.
    const glow = (x: number, r: number, hue: number, a: number) => {
      const g = c.createRadialGradient(x, 103, 0, x, 103, r);
      g.addColorStop(0, `hsl(${hue} 100% 85% / ${a})`);
      g.addColorStop(0.35, `hsl(${hue} 100% 60% / ${a * 0.45})`);
      g.addColorStop(1, `hsl(${hue} 100% 50% / 0)`);
      c.fillStyle = g;
      c.save(); c.translate(x, 0); c.scale(0.45, 1); c.translate(-x, 0); c.fillRect(x - r, 103 - r, r * 2, r * 2); c.restore();
    };
    if (!ready) glow(front, 62 + 26 * this.flash, look.hue, 0.55 + 0.45 * this.flash);
    else {
      // Un destello recorre la barra llena.
      const k = (this.t * 0.55) % 1.35;
      if (k < 1) glow(BAR.from + (BAR.to - BAR.from) * k, 95, k * 330, 0.85 * Math.sin(k * Math.PI));
    }

    const rate = look.rate * (ready ? 2.2 : 0.35 + level) + 60 * this.flash * (ready ? 0 : 0.5);
    for (this.debt += dt * rate; this.debt >= 1; this.debt--) this.spawn(front, ready);
    this.motes = this.motes.filter((m) => (m.age += dt) < m.life);
    for (const m of this.motes) { m.x += m.vx * dt; m.y += m.vy * dt; this.mote(m); }
  }

  private spawn(front: number, ready: boolean): void {
    const { el } = this, look = LOOK[el], x = !ready && Math.random() < 0.4 ? front + rnd(-14, 4) : rnd(BAR.from, front);
    const hue = ready ? ((x - BAR.from) / (BAR.to - BAR.from)) * 320 + rnd(-15, 15) : look.hue + rnd(-0.5, 0.5) * look.vary;
    const m: Mote = { x, y: rnd(BAR.top, BAR.bottom), vx: 0, vy: 0, age: 0, life: rnd(0.5, 1), size: rnd(3, 6), hue, turn: rnd(0, 6) };
    if (el === 'fuego') Object.assign(m, { y: rnd(105, BAR.bottom), vy: rnd(-120, -55), vx: rnd(-14, 14), size: rnd(4, 9) });
    if (el === 'hielo') Object.assign(m, { y: rnd(BAR.top - 6, 110), vy: rnd(14, 42), vx: rnd(-16, 16), size: rnd(5, 10), life: rnd(0.8, 1.4) });
    if (el === 'luz') Object.assign(m, { size: rnd(8, 19), vy: rnd(-16, 0) });
    if (el === 'oscuridad') Object.assign(m, { vy: rnd(-46, -14), size: rnd(9, 19), life: rnd(0.7, 1.2) });
    // Burbujas que suben, brisa que corre, piedrecitas que saltan y destellos de todos los colores.
    if (el === 'agua') Object.assign(m, { y: rnd(105, BAR.bottom), vy: rnd(-70, -30), vx: rnd(-10, 10), size: rnd(4, 9), life: rnd(0.7, 1.2) });
    if (el === 'viento') Object.assign(m, { vx: rnd(90, 210), vy: rnd(-14, 14), size: rnd(5, 11) });
    if (el === 'tierra') Object.assign(m, { y: BAR.bottom - 6, vy: rnd(-110, -40), vx: rnd(-30, 30), size: rnd(4, 9), life: rnd(0.4, 0.8) });
    if (el === 'tiempo') Object.assign(m, { size: rnd(8, 18), vy: rnd(-12, 12) });
    // Hojas que se mecen y estrellas que se encienden; en Metal saltan chispas como en Rayo.
    if (el === 'flora') Object.assign(m, { vy: rnd(-34, 10), vx: rnd(20, 90), size: rnd(5, 10), life: rnd(0.7, 1.2) });
    if (el === 'astral') Object.assign(m, { size: rnd(8, 18), vx: rnd(-20, 20), hue: ready ? m.hue : Math.random() < 0.35 ? 42 : m.hue });
    if (el === 'rayo' || el === 'metal') {
      const to = Math.max(BAR.from, Math.min(front, x + rnd(-150, 150))), n = 7, y = rnd(80, 126);
      m.life = 0.13;
      m.path = Array.from({ length: n + 1 }, (_, i) => [x + ((to - x) * i) / n, y + (i % n ? rnd(-19, 19) : 0)]);
    }
    this.motes.push(m);
  }

  private mote(m: Mote): void {
    const { c, el } = this, k = m.age / m.life, a = Math.min(1, k * 6) * (1 - k);
    if (m.path) {
      for (const [w, light, o] of [[7, 60, 0.35], [2.4, 92, 1]]) {
        c.strokeStyle = `hsl(${m.hue} 100% ${light}% / ${o * (1 - k)})`;
        c.lineWidth = w;
        c.beginPath();
        m.path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.stroke();
      }
      return;
    }
    const star = el === 'luz' || el === 'tiempo' || el === 'astral';
    if (el === 'hielo' || star) {
      // Copo de seis puntas o destello de cuatro.
      const arms = el === 'hielo' ? 3 : 2, r = m.size * (star ? Math.sin(k * Math.PI) : 1);
      c.strokeStyle = `hsl(${m.hue} 100% 86% / ${star ? 0.95 : a * 1.3})`;
      c.lineWidth = star ? 2.2 : 1.8;
      c.beginPath();
      for (let i = 0; i < arms; i++) {
        const q = (i / arms) * Math.PI + (el === 'hielo' ? m.turn + k * 1.5 : 0);
        c.moveTo(m.x - Math.cos(q) * r, m.y - Math.sin(q) * r);
        c.lineTo(m.x + Math.cos(q) * r, m.y + Math.sin(q) * r);
      }
      c.stroke();
      return;
    }
    const wave = el === 'oscuridad' ? Math.sin(m.turn + m.age * 6) * 12 : 0, r = Math.max(0.5, m.size * (1 - 0.6 * k));
    const g = c.createRadialGradient(m.x + wave, m.y, 0, m.x + wave, m.y, r);
    g.addColorStop(0, `hsl(${m.hue} 100% ${el === 'fuego' ? 78 : 68}% / ${a})`);
    g.addColorStop(1, `hsl(${m.hue} 100% 50% / 0)`);
    c.fillStyle = g;
    c.fillRect(m.x + wave - r, m.y - r, r * 2, r * 2);
  }
}
