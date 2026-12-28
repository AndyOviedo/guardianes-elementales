import * as Phaser from 'phaser';
import type { World } from '../core/world';
import { CHARACTERS } from '../data/characters';
import { bubble } from './cuatro';
import { OVER, rnd, type Vfx } from './vfx';

type Sprite = Phaser.GameObjects.Sprite;
interface Spot { x: number; y: number; z: number; at: number }

/** Hasta cuándo se enrosca como un aura, y cuándo se lanza el de fuego al centro. */
const COIL = 0.62, DIVE = 1.82;
const STEP = 0.01, SEGMENTS = 40, GAP = 27;
/** Los dibujos van de -72° a 72° hacia quien mira, de 24 en 24. */
const FACES = 7;
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };

/** Dragón de Fuego o de Agua: nace del personaje como un aura, recorre la pantalla en 3D y se convierte en fuego o en burbujas. */
export class Dragon {
  private head?: Sprite; private body: Sprite[] = []; private path: Spot[] = []; private burnt = false; private debt = 0;
  private readonly end: number;
  constructor(private v: Vfx, private el: 'fuego' | 'agua') { this.end = CHARACTERS[el].special.finale!.at; }

  /** Sitio en la pantalla respecto a quien juega; `z` va de -1 (al fondo) a 1 (delante). */
  private spot(t: number, W: number, H: number): { x: number; y: number; z: number } {
    const a = t * 11.5, k = t / COIL, r = 34 + 34 * k;
    const coil = { x: Math.cos(a) * r, y: 34 - 105 * k + Math.sin(a) * r * 0.3, z: Math.sin(a) * 0.7 };
    const b = (t - COIL) * 5.6 + 0.4;
    // El de agua da vueltas completas, cada una más abierta o más cerrada, y pasa por delante y por detrás.
    const c = (t - COIL) * 7.4 - 0.6, wide = 0.66 + 0.2 * Math.sin(c * 0.5);
    const fly = this.el === 'agua' ? { x: Math.cos(c) * W * wide * 1.12, y: Math.sin(c) * H * wide - 10, z: Math.sin(c + 0.35) * 0.95 } : { x: Math.sin(b) * W * 0.76, y: Math.sin(b * 1.63 - 0.9) * H * 0.62 - 10, z: Math.cos(b * 1.27) };
    const go = ease((t - COIL * 0.72) / 0.42), end = this.el === 'agua' ? 0 : ease((t - DIVE) / (this.end - DIVE));
    const mix = (p: number, q: number) => (p + (q - p) * go) * (1 - end);
    return { x: mix(coil.x, fly.x), y: mix(coil.y, fly.y), z: mix(coil.z, fly.z) + end * 0.6 };
  }

  private plan(w: World): void {
    const end = this.end + 0.05;
    this.path = [];
    let at = 0;
    for (let t = 0; t <= end; t += STEP) {
      const p = this.spot(t, w.view.w, w.view.h), q = this.path[this.path.length - 1];
      if (q) at += Math.hypot(p.x - q.x, p.y - q.y, (p.z - q.z) * 110);
      this.path.push({ ...p, at });
    }
  }

  update(w: World, dt: number): void {
    const t = w.act && w.element === this.el ? w.act.t : -1, end = this.end;
    if (t < 0 || t > end) {
      if (t > end && !this.burnt && this.path.length) { if (this.el === 'agua') this.dissolve(w); else this.burn(w); }
      this.head?.setVisible(false);
      this.body.forEach((s) => s.setVisible(false));
      if (t < 0) { this.path = []; this.burnt = false; }
      return;
    }
    if (!this.path.length) this.plan(w);
    this.head ??= this.v.own(`dragon_${this.el}`);
    if (!this.body.length) this.body = Array.from({ length: SEGMENTS }, () => this.v.own(`dragon_cuerpo_${this.el}`));
    const now = this.path[Math.min(this.path.length - 1, Math.floor(t / STEP))].at, born = Math.min(1, t / 0.25);
    // Primero el fondo, como un aura traslúcida; al echar a volar se vuelve sólido.
    const alpha = born * (0.6 + 0.4 * ease((t - 0.3) / 0.4)), grow = 0.42 + 0.58 * ease((t - 0.25) / 0.6);
    this.place(this.head, now, w, 1.28 * grow, alpha, true);
    this.body.forEach((s, i) => {
      const back = now - (i + 0.75) * GAP * grow, thin = 1 - (i / SEGMENTS) ** 1.6 * 0.78, swell = 0.82 + 0.3 * Math.sin(Math.min(1, i / 9) * Math.PI * 0.75);
      s.setVisible(back > 0);
      if (back > 0) this.place(s, back, w, thin * swell * grow * 1.12, alpha * Math.min(1, (SEGMENTS - i) / 5), false);
    });
    for (this.debt += dt * 70; this.debt >= 1; this.debt--) {
      const i = Math.floor(rnd(0, SEGMENTS)), s = i < 6 ? this.head : this.body[i];
      if (!s.visible) continue;
      const near = s.depth > 1e6;
      if (this.el === 'agua') {
        if (Math.random() < 0.16) bubble(this.v, s.x + rnd(-20, 20), s.y + rnd(-20, 20), rnd(22, 54), rnd(0.5, 1.1));
        else this.v.add('brillo', s.x + rnd(-28, 28), s.y + rnd(-24, 24), { size: rnd(9, 22), life: rnd(0.4, 0.8), tint: Math.random() < 0.6 ? 0xc8efff : 0x5cc0ff, vx: rnd(-90, 90), vy: rnd(-160, 20), gravity: 420, fade: [0, 0.5] });
        continue;
      }
      if (Math.random() < 0.55) this.v.add('llama_fuego', s.x + rnd(-14, 14), s.y + 22, { size: rnd(46, 92) * grow, life: rnd(0.3, 0.5), frame: 'loop', layer: near ? 'encima' : 'medio', origin: [0.5, 0.9], alpha: 0.85, fade: [0.15, 0.5] });
      else this.v.add('chispa', s.x + rnd(-26, 26), s.y + rnd(-22, 22), { size: rnd(12, 28), life: rnd(0.4, 0.8), add: true, tint: Math.random() < 0.6 ? 0xff8a2a : 0xffe08a, vx: rnd(-60, 60), vy: rnd(-170, -40), fade: [0, 0.6] });
    }
  }

  private at(d: number): { p: Spot; q: Spot } {
    let lo = 0, hi = this.path.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.path[m].at < d) lo = m; else hi = m; }
    return { p: this.path[lo], q: this.path[hi] };
  }

  /** Coloca un trozo según hacia dónde va: gira en el plano y escoge el dibujo por cuánto viene hacia la pantalla. */
  private place(s: Sprite, d: number, w: World, size: number, alpha: number, head: boolean): void {
    const { p, q } = this.at(d), k = q.at > p.at ? Math.min(1, (d - p.at) / (q.at - p.at)) : 0;
    const x = p.x + (q.x - p.x) * k, y = p.y + (q.y - p.y) * k, z = p.z + (q.z - p.z) * k, dx = q.x - p.x, dy = q.y - p.y;
    const toward = Math.atan2((q.z - p.z) * 110, Math.hypot(dx, dy) || 1e-3), left = dx < 0;
    const face = Math.max(0, Math.min(FACES - 1, Math.round((toward * 180) / Math.PI / 24 + 3)));
    const wide = this.v.frames(`dragon_${head ? '' : 'cuerpo_'}${this.el}`);
    s.setVisible(true).setFrame(Math.min(wide - 1, face)).setFlipY(left).setRotation(Math.atan2(dy, dx));
    // El cuello del dibujo de la cabeza no está en el centro del cuadro.
    if (head) s.setOrigin(0.46, left ? 1 - 0.558 : 0.558);
    const base = head ? 208 : 144, scale = ((this.el === 'agua' ? 1.06 : 1) * (base * size * (1 + 0.36 * z)) / s.frame.height) * (head ? 0.92 : 0.8);
    s.setScale(scale).setPosition(w.x + x, w.y - 14 + y).setAlpha(alpha);
    const lit = Math.round(200 + 55 * Math.min(1, Math.max(0, z + 0.7)));
    s.setTint(this.el === 'agua' ? (Math.round(lit * 0.92) << 16) | (lit << 8) | 255 : (255 << 16) | (lit << 8) | Math.round(lit * 0.94)).setDepth(OVER + (z > 0 ? 4 : -3) + z + (head ? 0.01 : 0));
  }

  /** El cuerpo entero se deshace en burbujas que suben y revientan. */
  private dissolve(w: World): void {
    this.burnt = true;
    const last = this.path[this.path.length - 1].at;
    for (let i = 0; i < SEGMENTS; i++) {
      const { p } = this.at(Math.max(1, last - i * GAP)), x = w.x + p.x, y = w.y - 14 + p.y, thick = 1 - (i / SEGMENTS) * 0.6;
      this.v.add('brillo', x, y, { size: 150 * thick, life: 0.35, add: true, tint: 0x6fc8ff, alpha: 0.7, fade: [0, 0.9] });
      for (let q = 0; q < 3; q++) { const a = rnd(0, 6.283), d = rnd(20, 150); bubble(this.v, x + rnd(-30, 30), y + rnd(-26, 26), rnd(40, 120) * thick + 14, rnd(0.8, 2.3), rnd(0, 0.12), { x: Math.cos(a) * d, y: Math.sin(a) * d }); }
    }
  }

  /** Cada trozo del cuerpo se deshace en una llamarada. */
  private burn(w: World): void {
    this.burnt = true;
    const last = this.path[this.path.length - 1].at;
    for (let i = 0; i < SEGMENTS; i += 2) {
      const { p } = this.at(Math.max(1, last - i * GAP)), x = w.x + p.x, y = w.y + p.y, delay = i * 0.006;
      this.v.add('estallido_fuego', x, y, { size: rnd(130, 210), life: 0.42, delay, angle: rnd(0, 6) });
      this.v.add('llama_fuego', x, y + 30, { size: rnd(110, 180), life: rnd(0.5, 0.8), delay, frame: 'loop', origin: [0.5, 0.9], fade: [0.1, 0.6], vy: -90 });
    }
  }
}
