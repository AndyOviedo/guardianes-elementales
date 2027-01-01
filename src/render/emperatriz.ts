import type * as Phaser from 'phaser';
import { FROST, crossOf, type Fx, type World } from '../core/world';
import { TILT, rnd, type Vfx } from './vfx';

type Sprite = Phaser.GameObjects.Sprite;
const TAU = Math.PI * 2;
const ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
/** Alto de las alas y de la corona en pantalla. */
const WING = 128, CROWN = 42, DAGGERS = 4;

/** Hielo transformada: alas y corona de cristal, dagas que la rodean y escarcha bajo sus pies. */
export class Empress {
  static readonly SIZE = 1.1;
  private readonly wings: Sprite[]; private readonly crown: Sprite; private readonly rim: Sprite; private readonly floor: Sprite; private readonly daggers: Sprite[];
  private age = 0; private debt = 0;
  /** Hacia dónde mira, suavizado: así las alas giran con ella sin saltos. */
  private vx = 0; private vy = 1;

  constructor(private v: Vfx, hero: Sprite, w: World) {
    this.rim = hero.scene.add.sprite(0, 0, hero.texture.key);
    this.wings = [0, 1].map(() => v.own('ala_hielo'));
    this.crown = v.own('corona_hielo');
    this.floor = v.own('circulo_hielo', 'suelo').setAlpha(0);
    this.daggers = Array.from({ length: DAGGERS }, () => v.own('daga_gigante_hielo'));
    // El hielo sube del suelo, la envuelve y revienta al abrirse las alas.
    const { x, y } = w;
    v.add('onda_hielo', x, y + 14, { size: 560 * TILT, w: 560, life: 0.55, layer: 'suelo', fade: [0, 0.4] });
    v.add('brillo', x, y - 24, { size: 520, life: 0.4, add: true, tint: 0x9be6ff, alpha: 0.8, fade: [0, 1] });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, d = 96; v.add(`picos_hielo_${'abc'[i % 3]}`, x + Math.cos(a) * d, y + 24 + Math.sin(a) * d * 0.5, { size: rnd(48, 70), life: 0.6, delay: i * 0.014, layer: 'medio', origin: [0.5, 0.9], fade: [0.02, 0.35] }); }
    this.shatter(x, y - 24, 26, 430);
  }

  private shatter(x: number, y: number, n: number, force: number): void {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), f = rnd(0.35, 1) * force;
      this.v.add(i % 3 ? 'trozo_hielo' : 'copo_hielo', x + rnd(-30, 30), y + rnd(-30, 20), { size: rnd(13, 30), life: rnd(0.5, 0.95), frame: 'loop', angle: rnd(0, 6), spin: rnd(-7, 7), vx: Math.cos(a) * f, vy: Math.sin(a) * f * 0.7 - 90, gravity: 300, fade: [0, 0.45] });
    }
  }

  /** Va después de situar y escalar al personaje. `view` es su vista en curso. */
  pose(hero: Sprite, legs: Sprite, w: World, view: string, dt: number): void {
    this.age += dt;
    const open = ease(this.age / 0.5), last = Math.min(1, w.frost / 0.25), up = (7 + 2.5 * Math.sin(this.age * 3)) * ease(this.age / 0.4);
    hero.y -= up;
    legs.y -= up;
    const tx = view === '' || view.endsWith('_derecha') ? 1 : view.endsWith('_izquierda') ? -1 : 0, ty = view.startsWith('_arriba') ? -1 : view.startsWith('_abajo') ? 1 : 0;
    const go = Math.min(1, dt * 12);
    this.vx += (tx - this.vx) * go; this.vy += (ty - this.vy) * go;
    // De espaldas las alas quedan delante del cuerpo; de perfil se pliegan hacia atrás, una detrás de otra.
    const side = Math.abs(this.vx), back = this.vy < -0.3, beat = Math.sin(this.age * (w.moving ? 8.5 : 4.4)), deep = hero.depth + (back ? 0.02 : -0.03);
    this.wings.forEach((s, i) => {
      const out = i ? -1 : 1, far = out * this.vx > 0, profile = side * (1 - Math.abs(this.vy) * 0.75);
      // El ala del lado hacia el que mira se estrecha hasta pasar al otro.
      const wide = far ? 1 - 1.55 * profile : 1 - 0.12 * profile, size = WING * (far ? 1 - 0.14 * profile : 1) * (0.6 + 0.4 * open);
      s.setFrame(Math.round(open * 9)).setOrigin(0.12, 0.74).setDisplaySize(size * (320 / 448), size);
      s.setScale(s.scaleX * wide * out * (0.95 + 0.1 * beat), s.scaleY * (1 - 0.035 * beat));
      s.setPosition(hero.x + out * 4 * (1 - profile) - this.vx * 7, hero.y + 7).setRotation(out * (0.04 - 0.09 * beat) + hero.rotation).setDepth(deep - (far ? 0.005 : 0)).setAlpha(0.94 * last).setVisible(true);
      if (far && profile > 0.5) s.setTint(0xa9c6f2); else s.clearTint();
    });
    const head = hero.displayHeight * 0.36;
    this.crown.setDisplaySize(CROWN, CROWN).setPosition(hero.x + this.vx * 1.5 + hero.rotation * head, hero.y - head + 5 - 34 * (1 - ease((this.age - 0.25) / 0.35)) + Math.sin(this.age * 3.4)).setRotation(hero.rotation + this.vx * 0.05)
      .setDepth(hero.depth + 0.03).setAlpha(Math.min(1, Math.max(0, this.age - 0.25) * 5) * last);
    // Contorno de luz: la misma figura, algo mayor, por detrás.
    this.rim.setTexture(hero.texture.key, hero.frame.name).setScale(hero.scaleX * 1.07, hero.scaleY * 1.05).setFlipX(hero.flipX).setRotation(hero.rotation).setPosition(hero.x, hero.y).setDepth(hero.depth - 0.02)
      .setTint(0x86dcff).setTintMode(1).setBlendMode(1).setAlpha((0.42 + 0.1 * Math.sin(this.age * 5)) * open * last);
    this.floor.setDisplaySize(FROST.aura * 2 * open, FROST.aura * 2 * TILT * open).setPosition(w.x, w.y + 22).setAlpha(0.3 * open * last).setVisible(true);
    this.daggers.forEach((s, i) => {
      const a = this.age * 2.3 + (i / DAGGERS) * TAU, z = Math.sin(a), tall = 50 + 6 * z;
      s.setFrame(Math.floor(this.age * 9 + i * 2) % 8).setOrigin(0.5, 0.5).setDisplaySize(tall / 2.4, tall).setPosition(w.x + Math.cos(a) * 76, w.y - 12 + z * 25 - up).setRotation(Math.cos(a) * 0.22)
        .setDepth(w.y + z * 25).setAlpha((0.8 + 0.2 * z) * ease((this.age - 0.3 - i * 0.05) / 0.3) * last).setVisible(true);
    });
    for (this.debt += dt * 20; this.debt >= 1; this.debt--) {
      if (this.v.count > 800) continue;
      const a = rnd(0, TAU), d = rnd(20, 110);
      if (Math.random() < 0.55) this.v.add('copo_hielo', w.x + Math.cos(a) * d, w.y + Math.sin(a) * d * 0.5 - 20, { size: rnd(9, 19), life: rnd(0.7, 1.2), frame: 'loop', spin: rnd(-2, 2), vx: rnd(-20, 20), vy: rnd(-46, -12), alpha: 0.9, layer: 'medio', fade: [0.2, 0.4] });
      else this.v.add('chispa', w.x + rnd(-60, 60), w.y - rnd(0, 70), { size: rnd(8, 16), life: rnd(0.35, 0.6), add: true, tint: 0xbdf0ff, vy: 26, fade: [0.2, 0.5] });
    }
  }

  /** Las alas estallan y el frío alcanza a los que están cerca. */
  burst(w: World): void {
    const { x, y } = w, r = FROST.burst;
    this.v.add('onda_hielo', x, y + 8, { size: r * 2 * TILT, w: r * 2, life: 0.5, layer: 'suelo', fade: [0, 0.5] });
    this.v.add('brillo', x, y - 24, { size: 420, life: 0.3, add: true, tint: 0xa8ecff, alpha: 0.75, fade: [0, 1] });
    this.shatter(x - 52, y - 46, 20, 380);
    this.shatter(x + 52, y - 46, 20, 380);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + rnd(-0.1, 0.1), d = r * rnd(0.5, 0.85); this.v.add(`picos_hielo_${'abc'[i % 3]}`, x + Math.cos(a) * d, y + 20 + Math.sin(a) * d * 0.62, { size: rnd(66, 104), life: 0.7, delay: d / 1700, origin: [0.5, 0.9], fade: [0.02, 0.4] }); }
    this.destroy();
  }
  destroy(): void { for (const s of [...this.wings, this.crown, this.rim, this.floor, ...this.daggers]) s.destroy(); }
}

/** Un tajo del combo de dagas dobles. Las diagonales y la cruz se ven siempre como una X; los demás giran hacia el enemigo. */
export function iceCombo(v: Vfx, f: Extract<Fx, { t: 'slash' }>): void {
  const form = f.form ?? 'b', gap = f.gap ?? 0.1, c = crossOf(f.r, f.arc), ux = Math.cos(f.angle), uy = Math.sin(f.angle), cross = form === 'b' || form === 'e';
  // Al evolucionar crece lo que alcanza, no el dibujo: los tajos se reparten por la zona, y así se ve a la horda y a ella.
  const near = Math.min(f.r, 135 + (f.r - 135) * 0.12), a0 = rnd(0, TAU), loose = cross && !f.last ? Math.max(0, c.r - 62) * Math.sqrt(Math.random()) : 0;
  const at = form === 'd' ? 0 : cross ? Math.max(c.ahead, 62) : near * 0.2, x = f.x + ux * at + Math.cos(a0) * loose, y = f.y + uy * at + Math.sin(a0) * loose * 0.8;
  const size = near * (form === 'd' ? 1.75 : cross ? (f.last ? 1.42 : 1.12) : 1.5) * (f.last ? 1 : rnd(0.88, 1.04));
  // Cuanto más rápido es el combo, antes se va cada tajo: se distinguen uno a uno y no tapan a la horda.
  const life = Math.max(0.13, Math.min(0.28, gap * 3.2)) * (f.last ? 1.35 : 1), angle = cross || form === 'd' ? 0 : f.angle + (f.mirrored ? 0.2 : -0.2);
  v.add(`tajo3d_hielo_${form}`, x, y, { size, life, angle, flipY: f.mirrored && form !== 'e', flipX: cross && ux < 0, alpha: f.last ? 0.92 : form === 'd' ? 0.66 : 0.8, fade: [0, 0.2] });
  if (f.last) v.add('brillo', x, y, { size: size * 0.85, life: 0.2, add: true, tint: 0x6cc4ff, alpha: 0.5, fade: [0, 1] });
  if (v.count > 700) return;
  const n = f.last ? 7 : 2;
  for (let i = 0; i < n; i++) {
    const a = cross ? (i / n) * TAU + rnd(0, 0.8) : f.angle + rnd(-1, 1), d = size * rnd(0.15, 0.42), p = rnd(80, 210);
    v.add(i % 4 === 3 ? 'copo_hielo' : 'trozo_hielo', x + Math.cos(a) * d, y + Math.sin(a) * d, { size: rnd(9, f.last ? 20 : 15), life: rnd(0.3, 0.5), frame: 'loop', angle: rnd(0, 6), spin: rnd(-9, 9), vx: Math.cos(a) * p, vy: Math.sin(a) * p - 50, gravity: 260, fade: [0, 0.5] });
  }
}
