import * as Phaser from 'phaser';
import { CHARACTERS } from '../data/characters';
import type { World } from '../core/world';
import { want } from './assets';

interface Look { flat?: number; turn?: number; tint?: number; alpha?: number; add?: boolean; over?: number; frame?: number }

/** El mismo color, a medio camino del blanco. */
const mix = (c: number): number => [16, 8, 0].reduce((n, k) => n | (Math.round(((c >> k & 255) + 255) / 2) << k), 0);

/** Lo que los jefes avisan en el suelo: un círculo marca el alcance, otro se cierra con el tiempo que queda, y después estalla. */
export class Warnings {
  private pool: Phaser.GameObjects.Container[] = [];
  private used = 0;
  private heat: Phaser.GameObjects.Graphics;
  constructor(private scene: Phaser.Scene, private ground: number, private over: number) { this.heat = scene.add.graphics().setDepth(ground + 4.3); }

  /** Dibujo de un solo cuadro de juego, que se reutiliza. `flat` lo tumba en el suelo, también al girar. */
  private put(key: string, x: number, y: number, size: number, o: Look): void {
    const id = `efectos/${key}`;
    if (!this.scene.textures.exists(id)) { want(this.scene, id); return; }
    const c = this.pool[this.used++] ??= this.scene.add.container(0, 0, [this.scene.add.sprite(0, 0, id)]), s = c.first as Phaser.GameObjects.Sprite;
    if (s.texture.key !== id) s.setTexture(id, 0);
    if (o.frame !== undefined) s.setFrame(Math.min(s.texture.frameTotal - 2, Math.floor(o.frame * (s.texture.frameTotal - 1))));
    s.setScale(size / s.frame.width, size / s.frame.height).setRotation(o.turn ?? 0).setTint(o.tint ?? 0xffffff).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    c.setVisible(true).setPosition(x, y).setScale(1, o.flat ?? 1).setAlpha(o.alpha ?? 1).setDepth(o.over ?? this.ground + 4.4);
  }

  sync(w: World): void {
    this.used = 0;
    this.heat.clear();
    for (const b of w.blasts) {
      if (b.t > 0) {
        const k = 1 - b.t / b.full, late = b.t < 0.28;
        // El rojo llena el círculo: cuando llega al borde, cae.
        this.heat.fillStyle(0x3a0610, 0.2 + 0.2 * k).fillEllipse(b.x, b.y, b.r * 2, b.r * 1.6, 28).fillStyle(late ? 0xff6a3a : 0xff2f3c, 0.16 + 0.3 * k).fillEllipse(b.x, b.y, b.r * 2 * k, b.r * 1.6 * k, 28);
        this.put(`circulo_${b.look}`, b.x, b.y, b.r * 2.3, { flat: 0.8, turn: w.time * 0.9, alpha: 0.55 + 0.45 * k, tint: late ? 0xffd0b0 : 0xff8f86, add: true });
      } else {
        // Brota del propio círculo, del color del jefe y con el centro casi blanco.
        const size = b.r * 2.5, o = { frame: -b.t / 0.5, over: this.over - 3 + b.y / 1e5 }, color = CHARACTERS[b.look].color, y = b.y - size * 0.33;
        this.put('erupcion', b.x, y, size, { ...o, tint: color });
        this.put('erupcion', b.x, y, size, { ...o, tint: mix(color), add: true, alpha: 0.85 });
      }
    }
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].setVisible(false);
  }
  /** Trae antes del combate lo que va a hacer falta. */
  ready(look: keyof typeof CHARACTERS): void { for (const k of [`circulo_${look}`, 'erupcion']) want(this.scene, `efectos/${k}`); }
}
