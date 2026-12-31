import * as Phaser from 'phaser';
import type { Boon } from '../core/boons';
import { RARITIES, XG } from '../core/gear';
import { ICICLES, crossOf, type Fx, type Shot, type World } from '../core/world';
import { SKILLS, skillAt } from '../data/skills';
import { claw, cocoon, dance, popBubble } from './demonio';
import { Aura, Clock, DAGGER, Dust, OVER, Rainbow, Vfx, Ward, hue, arc, beam, bombBlast, bombHit, glacier, icicleHit, icicles, inferno, meteor, overload, rnd, sparks, special, thunder } from './vfx';
import { Dragon } from './dragon';
import { chain, discharge, gather } from './rayos';
import { blitz, echo, isLate, lateFan, lateImpact, lateMuzzle, lateNova, lateSlash, lateStrike, lateTrail, quake, resume, rift, slam } from './cuatro';
import { dusk, grove, implode, isTrio, lash, planet, press, pulse, trioBlast, trioFan, trioImpact, trioMuzzle, trioOrbit, trioSlash, trioStrike, trioTrail, trioWarn, well } from './tres';

const WASH = { fuego: 0x5c1004, hielo: 0x071a40, luz: 0x4a3a10, oscuridad: 0x06020c, rayo: 0x0b1436, agua: 0x04163c, viento: 0x052a1c, tierra: 0x2a1408, tiempo: 0x140a38, metal: 0x101430, flora: 0x0a2408, astral: 0x07031c } as const;
/** Giro y colocación del dibujo del tajo: cuánto se adelanta su centro respecto al del arco. */
const LEAD = { fuego: 0.18, hielo: 0, oscuridad: 0, luz: 0, rayo: 0 } as Record<World['element'], number>;

/** Tonos de las hebras de Rayo: los de su bala, y los del disparo cargado. */
const BLUE = { dark: 0x1b2fa8, mid: 0x3f7bff, light: 0xa9d6ff, glow: 0x2f62ff };

/** Sitio de una bala del giro de Rayo: las seguidas alternan entre dos hebras que se cruzan. `z` va de -1 (detrás) a 1 (delante). */
const armSpot = (x: number, y: number, angle: number, r: number, n: number, strand: number) => {
  const phase = n * 0.72 + strand * Math.PI, d = r + Math.min(1, r / 90) * (16 + r * 0.055) * Math.sin(phase);
  return { x: x + Math.cos(angle) * d, y: y + Math.sin(angle) * d, z: Math.cos(phase) };
};
export function woven(s: Shot): { x: number; y: number; z: number } {
  const a = s.arm!;
  return armSpot(a.x, a.y, Math.atan2(s.vy, s.vx), Math.hypot(s.x - a.x, s.y - a.y), a.n, a.n % 2);
}
interface Knot { x: number; y: number; z: number; a: number }
interface Strand { pts: Knot[]; thick: number; c: typeof BLUE }

/** Color con que se nota cada objeto al usarlo. */
const BOON_TINT: Record<Boon, number> = { tomo: 0x5fd8ff, frenesi: 0xffa52e, hierro: 0xa9cdf0, amuleto: 0x6df59b, sello: 0xff3f7a, escudo: 0xffffff };

/** Convierte los sucesos de la partida en efectos. Lo que marca un lugar en el suelo se dibuja con formas. */
export class FxLayer {
  readonly v: Vfx;
  private aura?: Aura;
  private rainbow: Rainbow;
  private dust: Dust;
  private ward?: Ward;
  private clock: Clock;
  private strands: Phaser.GameObjects.Graphics;
  private frost = 0;
  private rime = 0;
  private embers = 0;
  private cores?: Phaser.GameObjects.Sprite[];
  private sips = 0;
  private warns: { x: number; y: number; r: number; age: number; life: number }[] = [];
  private act = { age: 0, life: 0 };
  private shade = 0;
  private shades = 0;
  private impacts = 0;
  private dragon?: Dragon;
  private burst = { at: -1, x: 0, y: 0 };

  constructor(scene: Phaser.Scene, private g: Phaser.GameObjects.Graphics, private color: number) {
    this.v = new Vfx(scene);
    this.rainbow = new Rainbow(this.v);
    this.dust = new Dust(this.v);
    this.clock = new Clock(this.v);
    this.strands = scene.add.graphics().setDepth(OVER - 1);
  }

  add(f: Fx, w: World): void {
    const { v } = this, el = w.element;
    switch (f.t) {
      case 'slash': this.slash(f, el); break;
      case 'attack': if (el === 'rayo' && v.count < 800) this.muzzle(f.angle, w); else if (isLate(el) && v.count < 800) lateMuzzle(v, el, f.angle, w); else if (isTrio(el) && v.count < 800) trioMuzzle(v, el, f.angle, w); this.angle = f.angle; break;
      case 'nova':
        if (el === 'hielo') { glacier(v, f.x, f.y, f.r); break; }
        if (el === 'fuego') { inferno(v, f.x, f.y, f.r, f.evo); break; }
        if (el === 'rayo') { overload(v, f.x, f.y, f.r, f.evo); break; }
        if (isLate(el)) { lateNova(v, el, f.x, f.y, f.r, f.evo); break; }
        v.add(`nova_${el}`, f.x, f.y, { size: f.r * 2.32, life: 0.62 });
        v.add('brillo', f.x, f.y, { size: f.r * 2.4, life: 0.35, add: true, tint: this.color, alpha: 0.6, fade: [0, 1] });
        sparks(v, f.x, f.y, 12, this.color, f.r * 1.8, 22);
        break;
      case 'fan':
        if (isLate(el)) { lateFan(v, el, f.x, f.y, f.evo); break; }
        if (isTrio(el)) { trioFan(v, el, f.x, f.y, f.evo); break; }
        v.add('circulo_luz', f.x, f.y + 10, { size: 150 + 22 * f.evo, w: 210 + 30 * f.evo, life: 0.3, layer: 'suelo', add: true, fade: [0.1, 0.6], grow: 1.35 });
        v.add('impacto_luz', f.x, f.y, { size: 150 + 25 * f.evo, life: 0.22, angle: rnd(0, 6), alpha: 0.7 });
        break;
      case 'pick': if (f.kind === 'exp' && v.count < 700) v.add('brillo', w.x + rnd(-12, 12), w.y + rnd(-16, 10), { size: rnd(26, 40), life: 0.22, add: true, tint: 0x7dffd8, alpha: 0.6, fade: [0, 1], vy: -50 }); break;
      case 'barrel':
        inferno(v, f.x, f.y, f.r, 1);
        v.add('estallido_fuego', f.x, f.y - 20, { size: f.r * 1.5, life: 0.5, angle: rnd(0, 6), grow: 1.25 });
        v.add('brillo', f.x, f.y, { size: f.r * 2.4, life: 0.4, add: true, tint: 0xffb060, fade: [0, 1] });
        sparks(v, f.x, f.y, 34, 0xff9a40, f.r * 2.2, 26); sparks(v, f.x, f.y, 20, 0x6b5a58, f.r * 1.6, 34);
        break;
      case 'bomb': bombBlast(v, w, f.x, f.y, this.color); break;
      case 'bombed': if (v.count < 900) bombHit(v, w, f.x, f.y, f.r); break;
      case 'pop': if (v.count < 800) popBubble(v, f.x, f.y, f.r); break;
      case 'rage': dance(v, w); break;
      case 'claw': claw(v, f.x, f.y, f.r, f.angle, f.n); break;
      case 'cocoon': cocoon(v, w); break;
      case 'icicles': icicles(v, f.x, f.y, f.r); break;
      // Con la horda encima hay decenas de golpes a la vez: a partir de ahí no se distinguen.
      case 'icicle': if (v.count < 500) icicleHit(v, f.x, f.y, f.angle, f.r); break;
      case 'quake': quake(v, f.x, f.y, f.r); break;
      case 'echo': echo(v, f.x, f.y, f.r, this.angle); break;
      case 'well': if (isTrio(el)) well(v, el, f.x, f.y, f.r, f.evo); break;
      case 'implode': if (isTrio(el)) implode(v, el, f.x, f.y, f.r, f.evo); break;
      case 'pulse': if (v.count < 700) pulse(v, f.x, f.y); break;
      case 'grove': grove(v, f.x, f.y, f.r); break;
      case 'slam': slam(v, w, f.n); break;
      case 'rift': rift(v, w, f.x, f.y, f.angle, this.last ?? w); this.last = { x: f.x, y: f.y }; break;
      case 'strike':
        if (isLate(el)) { lateStrike(v, el, f.x, f.y, f.r); break; }
        if (isTrio(el)) { trioStrike(v, el, f.x, f.y, f.r); break; }
        if (el === 'luz') { v.add('golpe_luz', f.x, f.y, { size: f.r * 4.6, w: f.r * 3.6, life: 0.6, origin: [0.5, 0.86] }); sparks(v, f.x, f.y, 5, 0xffe28a, 200, 20); }
        else if (el === 'oscuridad') {
          // Bajo los personajes, para que las grietas no los tapen.
          v.add('desgarro3d_oscuridad', f.x, f.y, { size: f.r * 2.9, life: 0.85, layer: 'suelo', angle: rnd(-0.45, 0.45), flipX: Math.random() < 0.5 });
          sparks(v, f.x, f.y, 5, 0xff3f7a, 170, 18);
        } else if (el === 'rayo') { if (f.evo === undefined) thunder(v, f.x, f.y, f.r * 3.4); else discharge(v, f.x, f.y, f.r, f.evo); }
        else if (el === 'hielo') v.add('impacto_hielo', f.x, f.y, { size: f.r * 2.4, life: 0.4 });
        // El meteoro de Fuego empieza a caer con el aviso.
        break;
      case 'warn':
        if (f.foe) this.warns.push({ x: f.x, y: f.y, r: f.r, age: 0, life: f.delay });
        else if (el === 'fuego') meteor(v, f.x, f.y, f.r, f.delay);
        else if (isTrio(el)) trioWarn(v, el, f.x, f.y, f.r, f.delay);
        else if (el === 'rayo') gather(v, f.x, f.y, f.delay, f.evo ?? 0, w);
        // Los ataques propios se anuncian con un resplandor que se concentra.
        else v.add('brillo', f.x, f.y, { size: f.r * 2, w: f.r * 2.8, life: f.delay, layer: 'suelo', add: true, tint: this.color, alpha: 0.55, fade: [0.7, 0], grow: 0.6 });
        break;
      case 'ignite': {
        // Sale de la mano, vuela hasta su sitio y prende.
        const from = { x: w.x + 22 * (w.facing || 1), y: w.y - 34 }, go = 0.42, fly = 0.4, size = el === 'fuego' ? 92 : 78;
        v.add('brillo', from.x, from.y, { size: 130, life: go + 0.05, add: true, tint: this.color, alpha: 0.9, fade: [0.8, 1] });
        v.add(v.has(`proyectil_${el}`) ? `proyectil_${el}` : 'brillo', from.x, from.y, { size, life: fly, delay: go, angle: Math.atan2(f.y - from.y, f.x - from.x), vx: (f.x - from.x) / fly, vy: (f.y - from.y) / fly });
        const at = go + fly;
        v.add(v.has(`estallido_${el}`) ? `estallido_${el}` : `impacto_${el}`, f.x, f.y, { size: 190, life: 0.55, delay: at });
        v.add('brillo', f.x, f.y, { size: 420, life: 0.8, delay: at, add: true, tint: this.color, alpha: 0.9, fade: [0, 1] });
        for (let i = 0; i < 22; i++) { const a = rnd(0, Math.PI * 2), s = rnd(60, 210); v.add('chispa', f.x, f.y, { size: rnd(14, 30), life: rnd(0.5, 1), delay: at, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, gravity: 190, tint: this.color, add: true, fade: [0, 1] }); }
        if (el === 'fuego') for (let i = 0; i < 5; i++) v.add('llama_fuego', f.x + (i - 2) * 17, f.y + 26, { size: 74 - Math.abs(i - 2) * 12, life: 1.6, delay: at + i * 0.03, fade: [0.1, 0.4] });
        break;
      }
      case 'poof':
        v.add('vortice_oscuridad', f.x, f.y, { size: 210, life: 0.7, layer: 'suelo', fade: [0.1, 0.5] });
        for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; v.add('niebla', f.x, f.y, { size: rnd(70, 130), life: rnd(0.5, 0.9), vx: Math.cos(a) * 110, vy: Math.sin(a) * 60 - 20, tint: 0x5a3a86, alpha: 0.6, fade: [0, 1], grow: 1.6 }); }
        break;
      case 'blast':
        // La ráfaga de Rayo acierta varias veces seguidas en el mismo sitio: un solo estallido basta.
        if (w.time - this.burst.at < 0.09 && w.time >= this.burst.at && Math.hypot(f.x - this.burst.x, f.y - this.burst.y) < f.r) break;
        this.burst = { at: w.time, x: f.x, y: f.y };
        if (isTrio(el)) { trioBlast(v, f.x, f.y, f.r); break; }
        v.add(`estallido_${el}`, f.x, f.y, { size: f.r * 2.2, life: 0.32, angle: rnd(0, 6), flipX: Math.random() < 0.5 }); break;
      // El Sello del verdugo marca a quien elimina, y cada objeto usado envuelve un instante al personaje.
      case 'hit': if (f.doom) { v.add('chispa', f.x, f.y + 10, { size: 96, life: 0.32, add: true, tint: 0xff2f62, fade: [0, 0.7], grow: 1.5 }); sparks(v, f.x, f.y + 10, 7, 0xff5a86, 230, 20); } break;
      case 'boon': {
        const tint = BOON_TINT[f.id];
        v.add('brillo', w.x, w.y - 8, { size: 190, life: 0.5, add: true, tint, alpha: 0.8, fade: [0.1, 0.8] });
        for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; v.add('chispa', w.x + Math.cos(a) * 44, w.y + 26 + Math.sin(a) * 18, { size: rnd(14, 26), life: rnd(0.5, 0.9), delay: rnd(0, 0.15), add: true, tint, vy: rnd(-170, -70), fade: [0.1, 0.5] }); }
        break;
      }
      case 'aura': this.aura?.pulse(f.x, f.y, f.r); break;
      case 'beam': beam(v, f.x, f.y, f.angle, f.length, f.width, f.evo); break;
      case 'charged': {
        const x = w.x + Math.cos(f.angle) * 34, y = w.y + Math.sin(f.angle) * 34;
        v.add('impacto_rayo', x, y, { size: 170, life: 0.3, tint: 0xff5048 });
        v.add('brillo', x, y, { size: 230, life: 0.3, add: true, tint: 0xff2a20, fade: [0, 1] });
        sparks(v, x, y, 12, 0xff5a40, 330, 24);
        break;
      }
      case 'pierced':
        v.add('brillo', f.x, f.y, { size: 95, life: 0.22, add: true, tint: 0xff2a20, fade: [0, 1] });
        sparks(v, f.x, f.y, 4, 0xff6a50, 260, 20);
        break;
      case 'chain': if (el === 'flora') lash(v, f.points, f.evo); else chain(v, f.points, f.evo); break;
      case 'ash':
        for (let i = 0; i < 4; i++) v.add('niebla', f.x + rnd(-0.5, 0.5) * f.r, f.y, { size: f.r * rnd(0.6, 1.1), life: rnd(0.5, 0.9), frame: i, tint: i % 2 ? 0x2a1a3c : 0x6b5a86, alpha: 0.75, vx: rnd(-26, 26), vy: rnd(-80, -30), fade: [0.05, 0.7] });
        break;
      case 'death': if (!f.enemy.blasted) v.add('muerte', f.x, f.y - f.enemy.r * 0.3, { size: f.enemy.r * 3.6, life: 0.42 }); break;
      case 'level': v.add('nivel', w.x, w.y + 24, { size: 250, life: 0.9, origin: [0.5, 0.87] }); break;
      case 'ward': case 'warded': case 'wardEnd': this.shell(w).add(f.t, w, f.t === 'warded' ? f.angle : 0); break;
      case 'stasis': case 'stasisEnd': this.clock.add(f.t === 'stasis', w); if (f.t === 'stasisEnd') resume(v, w); break;
      case 'blitz': blitz(v, w); break;
      case 'press': press(v, w); break;
      case 'planet': planet(v, w, f.x, f.y, f.r, f.delay, f.n); break;
      case 'dusk': dusk(v, w); break;
      case 'slow': case 'slowEnd': this.clock.add(f.t === 'slow', w); break;
      case 'special':
        this.act = { age: 0, life: f.life };
        this.last = undefined;
        special(v, w, f.life);
        if (el === 'fuego' || el === 'agua') this.dragon ??= new Dragon(v, el);
        break;
      case 'impact': this.impact(f, w); break;
      case 'heal': for (let i = 0; i < 9; i++) v.add('chispa', w.x + rnd(-22, 22), w.y + rnd(-20, 24), { size: rnd(12, 22), life: rnd(0.5, 0.9), delay: i * 0.03, add: true, tint: 0x7dff9b, vy: rnd(-110, -50), fade: [0.1, 0.5] }); break;
    }
  }

  private shell(w: World): Ward { return this.ward ??= new Ward(this.v, w.element, this.color); }

  /** Rastro de un orbe de experiencia que vuela hacia quien juega. */
  orbTrail(x: number, y: number, size: number, tier: number): void {
    if (this.v.count > 500 || Math.random() > 0.4) return;
    this.v.add('brillo', x + rnd(-3, 3), y + rnd(-3, 3), { size: size * 0.62, life: 0.26, add: true, tint: [0x40ffc8, 0x7a90ff, 0xffb040][tier], alpha: 0.55, fade: [0, 1], grow: 0.3 });
  }

  /** Lo que sueltan los engranajes y las rocas que giran alrededor. */
  orbiting(x: number, y: number, size: number, el: World['element'], dt: number, frame = 0, evo = 0): void {
    if (el === 'oscuridad') {
      // Copias de la guadaña que se quedan atrás, y ascuas de su fuego. Con cada evolución suelta más.
      const e = Math.min(3, evo), glow = [0xa050ff, 0xb45cff, 0xff2c46, 0xff3c96][e];
      if (this.v.count > 700) return;
      if (Math.random() < dt * 34) this.v.add(`guadana3d_${'abcd'[e]}_oscuridad`, x, y, { size, life: 0.26, frame: Number(frame), tint: glow, alpha: e > 2 ? 0.24 : 0.38, fade: [0, 1], grow: 0.9 });
      if (Math.random() < dt * (5 + 5 * e)) {
        const a = rnd(0, 6.283), d = size * rnd(0.2, 0.42), gold = e === 3 && Math.random() < 0.4;
        this.v.add('chispa', x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, { size: rnd(9, 20), life: rnd(0.35, 0.65), add: true, tint: gold ? 0xffc850 : glow, vx: Math.cos(a) * 36, vy: Math.sin(a) * 30 - 40, fade: [0, 0.6] });
      }
      return;
    }
    if (isTrio(el)) { trioOrbit(this.v, el, x, y, size, dt); return; }
    if (el === 'agua') {
      if (this.v.count < 700 && Math.random() < dt * 3) this.v.add('burbuja3d_agua', x + rnd(-0.3, 0.3) * size, y, { size: rnd(9, 17), life: rnd(0.4, 0.7), frame: 'loop', alpha: 0.8, vy: -45, fade: [0.1, 0.3] });
      return;
    }
    if (this.v.count > 700 || Math.random() > dt * 9) return;
    const a = rnd(0, 6.283), px = x + Math.cos(a) * size * 0.36, py = y + Math.sin(a) * size * 0.36;
    if (el === 'tiempo') this.v.add('chispa', px, py, { size: rnd(12, 22), life: 0.45, add: true, tint: Math.random() < 0.6 ? 0xffd070 : 0xd8a0ff, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, fade: [0, 0.6] });
    else if (Math.random() < 0.5) this.v.add('trozo_tierra', px, py, { size: rnd(8, 16), life: 0.55, frame: 'loop', vx: Math.cos(a) * 40, vy: -40, gravity: 420, fade: [0, 0.4] });
    else this.v.add('niebla', px, y + size * 0.3, { size: size * 0.5, life: 0.5, frame: Math.floor(rnd(0, 8)), tint: 0xc9a077, alpha: 0.35, layer: 'suelo', fade: [0.1, 0.8] });
  }

  /** Mecha encendida de una bomba en el suelo. */
  fuse(x: number, y: number): void {
    if (this.v.count > 600 || Math.random() > 0.3) return;
    this.v.add('chispa', x + rnd(-6, 10), y + rnd(-6, 4), { size: rnd(9, 17), life: rnd(0.3, 0.55), add: true, tint: this.color, vx: rnd(-50, 50), vy: rnd(-90, -30), gravity: 160, fade: [0, 0.5] });
  }

  /** Una diagonal de la X de Hielo; la otra daga traza la contraria. En pantalla siempre se ve como una X. */
  private cut(f: Extract<Fx, { t: 'slash' }>): void {
    const { v } = this, c = crossOf(f.r, f.arc), x = f.x + Math.cos(f.angle) * c.ahead, y = f.y + Math.sin(f.angle) * c.ahead;
    const angle = f.mirrored ? Math.PI * 0.75 : Math.PI / 4, size = c.r * 2.25;
    v.add('tajo_cruz_hielo', x, y, { size, life: f.mirrored ? 0.27 : 0.34, angle });
    v.add('brillo', x, y, { size: size * 0.32, w: size * 1.05, life: 0.22, angle, add: true, tint: 0x4db4ff, alpha: 0.5, fade: [0.1, 0.8] });
    for (let i = 0; i < 5; i++) {
      const u = (i / 4 - 0.5) * 1.7 * c.r, side = i % 2 ? 1 : -1;
      v.add('trozo_hielo', x + Math.cos(angle) * u, y + Math.sin(angle) * u, { size: rnd(9, 17), life: 0.35, delay: i * 0.02, frame: i, vx: -Math.sin(angle) * side * 130, vy: Math.cos(angle) * side * 130, spin: 9, fade: [0, 0.5] });
    }
  }

  /** Estela corta y recta de las balas sin evolucionar y de las del giro del especial. Las evolucionadas no llevan: se ve solo cómo se entrelazan. */
  private helices(w: World): void {
    const g = this.strands.clear();
    if (w.element !== 'rayo') return;
    const strands = w.shots.filter((s) => !s.helix && !s.hostile && (s.blast || s.arm)).map((s) => this.wake(s));
    // Capa por capa, para que los tramos se fundan en un tubo continuo.
    const tube = (front: boolean) => {
      for (const { pts, thick, c } of strands) {
        const layers: [number, number, number][] = front ? [[1.9, c.glow, 0.14], [1.3, c.dark, 1], [1, c.mid, 1], [0.6, c.light, 1], [0.26, 0xffffff, 1]] : [[1.9, c.glow, 0.12], [1, c.dark, 1], [0.35, c.mid, 1]];
        for (const [n, color, a] of layers) for (let i = 1; i < pts.length; i++) {
          const p = pts[i], q = pts[i - 1];
          if (p.z >= 0 !== front) continue;
          const wide = (3 + 7 * (0.5 + 0.5 * p.z)) * thick * n * p.a, ex = (p.x - q.x) * 0.12, ey = (p.y - q.y) * 0.12;
          // La luz viene de arriba: el brillo va desplazado y la estela parece redonda.
          const lift = n < 0.7 ? wide * (0.5 / n - 0.5) * 0.45 : 0;
          g.lineStyle(wide, color, a).lineBetween(q.x - ex, q.y - ey - lift, p.x + ex, p.y + ey - lift);
        }
      }
    };
    tube(false);
    tube(true);
  }

  /** Estela recta de una bala sin evolucionar, o de las del giro del especial. */
  private wake(s: Shot): Strand {
    const speed = Math.hypot(s.vx, s.vy), ux = s.vx / speed, uy = s.vy / speed, at = s.arm ? woven(s) : { x: s.x, y: s.y, z: 0.2 }, pts = [];
    const long = s.arm ? Math.min(62, Math.hypot(s.x - s.arm.x, s.y - s.arm.y)) : Math.min(95, speed * (0.85 - s.life));
    for (let d = 6; d <= long; d += 9) { const x = at.x - ux * d, y = at.y - uy * d; pts.push({ x, y, z: at.z, a: (1 - d / (long + 5)) ** 0.9 }); }
    return { pts, thick: 0.3 + s.r / 34, c: BLUE };
  }

  /** Dirección del último ataque, y última grieta de Tiempo. */
  private angle = 0;
  private last?: { x: number; y: number };
  private spray = 0;

  /** Fogonazo de las dos pistolas: anillos que se abren de perfil, como atravesados por las balas. */
  private muzzle(angle: number, w: World): void {
    const { v } = this, evolved = w.mastery >= 10, ux = Math.cos(angle), uy = Math.sin(angle);
    for (const side of [-1, 1]) {
      const x = w.x + ux * 40 - uy * side * 11, y = w.y + uy * 40 + ux * side * 11;
      v.add('impacto_rayo', x, y, { size: evolved ? 62 : 50, w: evolved ? 92 : 72, life: 0.14, angle, frame: Math.floor(rnd(1, 4)), fade: [0, 0.6] });
      v.add('brillo', x, y, { size: evolved ? 105 : 80, life: 0.13, add: true, tint: 0x5f9dff, fade: [0, 1] });
      sparks(v, x, y, evolved ? 3 : 2, side > 0 ? 0xffd27a : 0x9cc8ff, 230, 13);
    }
    for (let i = 0; i < (evolved ? 3 : 1); i++) v.add('circulo_rayo', w.x + ux * (50 + i * 24), w.y + uy * (50 + i * 24), { size: 58 + i * 12, w: 22 + i * 4, life: 0.24, delay: i * 0.035, angle, add: true, alpha: 0.85 - i * 0.18, grow: 1.7, fade: [0, 0.8], vx: ux * 90, vy: uy * 90 });
  }

  /** Energía roja que Rayo acumula entre sus pistolas: dos núcleos que se persiguen y crecen. */
  private charging(w: World, dt: number): void {
    const { v } = this, k = w.state === 'dead' ? 0 : w.loading;
    this.cores ??= [0, 1].flatMap(() => [v.own('brillo').setTint(0xff2a2a).setBlendMode(Phaser.BlendModes.ADD), v.own('brillo').setTint(0xffd0c8).setBlendMode(Phaser.BlendModes.ADD)]);
    const t = w.time * (7 + 9 * k), cy = w.y - 4;
    this.cores.forEach((s, i) => {
      if (!s.setVisible(k > 0).visible) return;
      const a = t + (i >> 1) * Math.PI, z = Math.sin(a), size = (i % 2 ? 20 : 66) * (0.35 + 0.65 * k) * (1 + 0.3 * z) * (k >= 1 ? 1.15 + 0.12 * Math.sin(w.time * 40) : 1);
      s.setPosition(w.x + Math.cos(a) * (38 - 8 * k), cy + z * 13).setDisplaySize(size, size).setDepth(w.y + z * 20).setAlpha(0.95);
    });
    if (!k) return;
    for (this.sips += dt * 34; this.sips >= 1; this.sips--) {
      const a = rnd(0, 6.283), far = rnd(60, 105);
      v.add('chispa', w.x, cy, { size: rnd(10, 18), life: rnd(0.25, 0.42), add: true, tint: Math.random() < 0.3 ? 0xffc0a0 : 0xff3a3a, fade: [0.3, 0.2], step: (s, q) => { const d = far * (1 - q) ** 1.5, b = a + q * 2.2; s.setPosition(w.x + Math.cos(b) * d, cy + Math.sin(b) * d * 0.7); } });
    }
  }

  private slash(f: Extract<Fx, { t: 'slash' }>, el: World['element']): void {
    if (el === 'hielo') { this.cut(f); return; }
    if (isLate(el)) { lateSlash(this.v, el, f); return; }
    if (isTrio(el)) { trioSlash(this.v, f); return; }
    const { v } = this, size = (f.r * 2.05) / 0.86, d = (LEAD[el] * size) / 2, dir = f.mirrored ? -1 : 1;
    const x = f.x + Math.cos(f.angle) * d, y = f.y + Math.sin(f.angle) * d, life = el === 'fuego' ? 0.4 : 0.44;
    v.add(`tajo3d_${el}`, x, y, { size, life, angle: f.angle, flipY: f.mirrored });
    if (el === 'fuego') this.scorch(f, x, y, size, life, dir);
    if (el === 'oscuridad') {
      v.add('brillo', f.x, f.y, { size: size * 0.95, life: 0.3, layer: 'suelo', add: true, tint: 0x8a1f6a, alpha: 0.4, fade: [0.1, 0.8] });
    }
    const n = el === 'oscuridad' ? 4 : 9;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = f.angle + dir * (u - 0.5) * Math.min(f.arc, 4), delay = u * life * 0.45, r = f.r * rnd(0.78, 0.98);
      const px = f.x + Math.cos(a) * r, py = f.y + Math.sin(a) * r;
      if (el === 'oscuridad') v.add('llama_oscuridad', px, py + 14, { size: rnd(32, 54), life: rnd(0.4, 0.65), delay, frame: 'loop', layer: 'medio', origin: [0.5, 0.93], fade: [0.1, 0.5] });
      else v.add('chispa', px, py, { size: rnd(12, 24), life: 0.45, delay, add: true, tint: 0xff9a3a, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110 - 60, fade: [0, 0.6] });
      if (el === 'oscuridad' && i % 2) v.add('chispa', px, py, { size: rnd(14, 26), life: 0.4, delay, add: true, tint: 0xff3f7a, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, fade: [0, 0.6] });
    }
  }

  /** Calor del tajo de fuego: luz en el suelo, llamas que nacen por donde pasa la hoja y, evolucionado, una segunda media luna que la sigue. */
  private scorch(f: Extract<Fx, { t: 'slash' }>, x: number, y: number, size: number, life: number, dir: number): void {
    const { v } = this;
    v.add('brillo', f.x + Math.cos(f.angle) * f.r * 0.5, f.y + Math.sin(f.angle) * f.r * 0.5, { size: f.r * 1.7, life: life * 0.9, layer: 'suelo', add: true, tint: 0xff5a14, alpha: 0.5, fade: [0.15, 0.7] });
    if (f.evo) v.add('tajo3d_fuego', x, y, { size: size * 0.74, life: life * 0.95, delay: 0.07, angle: f.angle, flipY: f.mirrored, alpha: 0.75 });
    if (v.count > 700) return;
    for (let i = 0, n = 4 + (f.evo ?? 0); i < n; i++) {
      const u = i / (n - 1), a = f.angle + dir * (u - 0.5) * Math.min(f.arc, 3.4), r = f.r * rnd(0.72, 0.9), h = rnd(38, 60) + f.r * 0.08;
      v.add('llama_fuego', f.x + Math.cos(a) * r, f.y + Math.sin(a) * r + 14, { size: h, life: rnd(0.3, 0.5), delay: 0.04 + u * life * 0.45, frame: 'loop', layer: 'medio', origin: [0.5, 0.93], fade: [0.15, 0.5], flipX: i % 2 > 0 });
    }
  }

  /** Cada enemigo alcanzado por el especial. Con mucha horda se simplifica. */
  private impact(f: Extract<Fx, { t: 'impact' }>, w: World): void {
    const { v } = this, el = w.element, size = Math.max(100, f.r * 4), rich = this.impacts++ < 14;
    // La Danza de garras golpea tantas veces que un destello entero por golpe la taparía.
    if (w.raging) { if (Math.random() < 0.4) v.add('chispa', f.x + rnd(-14, 14), f.y + rnd(-14, 14), { size: rnd(26, 44), life: 0.2, add: true, tint: 0xff4f86, fade: [0, 0.6] }); return; }
    v.add(`impacto_${el}`, f.x, f.y, { size, life: 0.4, angle: rnd(0, 6) });
    if (!rich) return;
    if (isLate(el)) { lateImpact(v, el, f.x, f.y, size); return; }
    if (isTrio(el)) { trioImpact(v, el, f.x, f.y, size); return; }
    // En plena embestida, el tajo sigue la dirección en que pasa.
    if (el === 'luz' && w.phantom) v.add('estela_luz', f.x, f.y, { size: size * 0.5, w: size * 2.3, life: 0.22, angle: w.phantom.angle + rnd(-0.25, 0.25), origin: [0.6, 0.5], fade: [0, 0.7] });
    else if (el === 'luz') v.add('golpe_luz', f.x, f.y + f.r * 0.5, { size: size * 2.2, w: size * 1.3, life: 0.45, origin: [0.5, 0.86] });
    else if (el === 'oscuridad') v.add('golpe_oscuridad', f.x, f.y, { size: size * 1.4, life: 0.5, angle: rnd(-0.8, 0.8) });
    else if (el === 'rayo') { const a = rnd(0, 6.283), d = rnd(90, 170); arc(v, { x: f.x + Math.cos(a) * d, y: f.y + Math.sin(a) * d }, f, 80); }
    else if (el === 'fuego') v.add('estallido_fuego', f.x, f.y, { size: size * 1.5, life: 0.45 });
    else sparks(v, f.x, f.y, 4, 0xd6f3ff, 220, 22);
  }

  /** Mota que sube enroscándose por la luz de un cofre. Las del divino son de todos los colores. */
  chestMote(p: { x: number; y: number }, rarity: number): void {
    if (this.v.count > 700) return;
    const from = rnd(0, 6.28), wide = rnd(16, 34 + 3 * rarity), turn = rnd(1.6, 3.4), climb = rnd(50, 80) + 13 * rarity, star = Math.random() < 0.4;
    this.v.add(star ? 'chispa' : 'brillo', p.x, p.y, {
      size: star ? rnd(14, 22) : rnd(10, 17), life: rnd(1, 1.8), tint: rarity === XG || (rarity === 5 && Math.random() < 0.65) ? hue(Math.random()) : RARITIES[rarity].color, add: !star, fade: [0.15, 0.45],
      step: (s, _k, age) => {
        const a = from + age * turn, r = wide * (1 - 0.25 * age);
        s.setPosition(p.x + Math.cos(a) * r, p.y + 24 + Math.sin(a) * r * 0.36 - age * climb).setDepth(p.y + 14 + Math.sin(a) * 2);
      },
    });
  }

  draw(w: World, dt: number): void {
    const { g, color, v } = this;
    const dark = w.element === 'oscuridad';
    this.impacts = 0;
    g.clear();
    if ((this.act.age += dt) < this.act.life) {
      const k = this.act.age / this.act.life, a = Math.min(1, k * 8, w.element === 'astral' ? this.act.life - this.act.age : (1 - k) * 4) * (dark ? 0.86 : w.element === 'hielo' || w.element === 'tiempo' ? 0.78 : w.floating ? 0.42 : 0.62);
      g.fillStyle(WASH[w.element], a).fillRect(w.x - w.view.w - 60, w.y - w.view.h - 60, w.view.w * 2 + 120, w.view.h * 2 + 120);
    }
    if (w.stasis > 0) g.fillStyle(0x1c0a52, 0.5 * Math.min(1, w.stasis * 3)).fillRect(w.x - w.view.w - 60, w.y - w.view.h - 60, w.view.w * 2 + 120, w.view.h * 2 + 120);
    else if (w.slowTime > 0) g.fillStyle(0x0a2a6a, 0.42 * Math.min(1, w.slowTime * 2)).fillRect(w.x - w.view.w - 60, w.y - w.view.h - 60, w.view.w * 2 + 120, w.view.h * 2 + 120);
    this.warns = this.warns.filter((q) => (q.age += dt) < q.life);
    for (const q of this.warns) {
      const k = q.age / q.life;
      g.lineStyle(2, color, 0.3 + 0.5 * k).strokeEllipse(q.x, q.y, q.r * 2, q.r * 1.8).fillStyle(color, 0.18 * k).fillEllipse(q.x, q.y, q.r * 2 * k, q.r * 1.8 * k);
    }

    const s = SKILLS.find((q) => q.kind === 'aura' && w.skills.has(q.id));
    if (!s && this.aura) this.aura.hide();
    if (s) (this.aura ??= new Aura(v, w.element)).update(w.x, w.y, skillAt(s, w.skills.get(s.id)!).radius, dt);
    this.rainbow.update(w.x, w.y, w.state !== 'dead' && w.charge >= w.chargeNeed, w.moving, dt);
    this.dust.update(w, w.state !== 'dead' && w.set?.active && w.set.rarity >= 3 ? w.set.rarity : 0, dt);
    if (w.boons.has('escudo')) this.shell(w).update(w, dt);
    this.clock.update(w, dt);
    this.helices(w);
    this.dragon?.update(w, dt);
    this.charging(w, dt);
    // Ascuas que suben del círculo de un jefe de dominio.
    for (this.embers += dt * 26; this.embers >= 1; this.embers--) for (const e of w.enemies) if (e.lord && v.count < 700) {
      const a = rnd(0, Math.PI * 2), q = e.r * rnd(1.2, 2.6);
      v.add('chispa', e.x + Math.cos(a) * q, e.y + e.r * 0.8 + Math.sin(a) * q * 0.5, { size: rnd(12, 26), life: rnd(0.6, 1.2), add: true, tint: Math.random() < 0.6 ? 0xff3a50 : 0xffb050, vy: rnd(-130, -60), fade: [0.1, 0.6], grow: 0.3 });
    }
    // Estela de los carámbanos.
    for (this.rime += dt * 22; this.rime >= 1; this.rime--) for (const s of w.shots) if (s.by === ICICLES && v.count < 600) {
      const u = rnd(1, 3) * s.r, l = Math.hypot(s.vx, s.vy), x = s.x - (s.vx / l) * u, y = s.y - (s.vy / l) * u;
      if (Math.random() < 0.5) v.add('copo_hielo', x + rnd(-6, 6), y + rnd(-6, 6), { size: rnd(8, 15) + s.r * 0.2, life: rnd(0.3, 0.55), frame: Math.floor(rnd(0, 8)), vx: s.vx * 0.1, vy: s.vy * 0.1 + 18, spin: rnd(-4, 4), fade: [0, 0.6] });
      else v.add('brillo', x, y, { size: s.r * 1.5, w: s.r * 5, life: 0.22, angle: Math.atan2(s.vy, s.vx), add: true, tint: 0x4fb8ff, alpha: 0.5, fade: [0, 0.9] });
    }
    // Sombras que las dagas de Tiempo dejan atrás, como a cámara lenta.
    if (w.element === 'tiempo') for (this.shade += dt * 12; this.shade >= 1; this.shade--) for (const s of w.shots) if (!s.hostile && v.count < 800) {
      const size = s.r * (s.look ? DAGGER.set : DAGGER.skill), angle = Math.atan2(s.vy, s.vx), i = this.shades++;
      v.add('daga_sombra_tiempo', s.x, s.y, { size, life: 0.36, angle, tint: i % 3 ? 0x2c1458 : hue(i * 0.07), alpha: i % 3 ? 0.62 : 0.45, vx: s.vx * 0.1, vy: s.vy * 0.1, fade: [0, 0.95], grow: 0.82, step: (q) => q.setDepth(OVER - 1) });
    }
    for (this.spray += dt * 40; this.spray >= 1; this.spray--) for (const s of w.shots) if (s.look === 'iman' || s.look === 'astro') trioTrail(v, s.look, s.x, s.y, s.r);
    else if (s.look) lateTrail(v, s.look, s.x, s.y, s.r);
    else if (s.back && v.count < 700) v.add(Math.random() < 0.3 ? 'chispa' : 'brillo', s.x + rnd(-0.6, 0.6) * s.r, s.y + rnd(-0.6, 0.6) * s.r, { size: s.r * rnd(0.6, 1.2), life: 0.26, add: true, tint: w.element === 'metal' ? 0xa0b0ff : 0x7dffb0, alpha: 0.6, fade: [0, 1], grow: 0.4 });
    // Escarcha que deja el tajo helado del conjunto.
    for (this.frost += dt * 45; this.frost >= 1; this.frost--) for (const s of w.shots) if (s.cross) {
      const x = s.x + rnd(-50, 50), y = s.y + rnd(-50, 50);
      v.add('copo_hielo', x, y, { size: rnd(12, 26), life: rnd(0.4, 0.8), frame: Math.floor(rnd(0, 8)), vx: s.vx * 0.12, vy: s.vy * 0.12 + 20, spin: rnd(-4, 4), fade: [0, 0.6] });
      v.add('niebla', x, y, { size: rnd(50, 95), life: 0.55, frame: Math.floor(rnd(0, 8)), tint: 0xbfeaff, alpha: 0.4, layer: 'suelo', fade: [0.1, 0.7] });
    }
    v.update(dt);
  }
}
