import * as Phaser from 'phaser';
import { want } from './assets';
import { FOOT } from '../core/world';
import type { StoryWorld } from '../story/world';
import { EFFECTS, look } from './quality';

type Img = Phaser.GameObjects.Image;
/** El rayo de Tormenta, el ataque de Rayo. */
const BOLT = 'efectos/centella3d_a_rayo';
const TOP = 1e6 - 2, GROUND = -1e6;
const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** Azar fijo para cada sitio o partícula. */
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const CLEAR = [255, 255, 255];
/** Color del aire, cuánto se encienden los faroles y cuánto sol y polvo dorado tapa. */
const AIR = {
  sol: { tint: CLEAR, lamps: 0, hide: 0 }, lluvia: { tint: [150, 168, 204], lamps: 0.12, hide: 1 }, tormenta: { tint: [98, 112, 160], lamps: 0.3, hide: 1 },
  viento: { tint: [250, 246, 236], lamps: 0, hide: 0.35 }, nieve: { tint: [196, 214, 246], lamps: 0.08, hide: 1 }, ceniza: { tint: [206, 168, 152], lamps: 0.14, hide: 0.9 },
};
/** Lo que arrastra el viento en cada región. */
const BLOWN: Record<string, number[]> = { pradera: [0xffb7d2, 0xffd9e8, 0x9fd46a, 0xe8d06a], volcan: [0xb09a92, 0x7d6a66, 0xff9a4a, 0x9a8880], pantano: [0x8fae7a, 0xb7a66a, 0x6f8f72], bosque: [0x8fdc9a, 0xd8f09a, 0xbfeedd], ruinas: [0x8fdc9a, 0xd8f0c8, 0xbfeedd] };
const MAX = 170;

/** Dibujos del clima, hechos una vez. */
function brushes(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { if (scene.textures.exists(key)) return; const k = document.createElement('canvas'); k.width = w; k.height = h; draw(k.getContext('2d')!); scene.textures.addCanvas(key, k); };
  make('h:c_gota', 8, 96, (c) => { const g = c.createLinearGradient(0, 0, 0, 96); g.addColorStop(0, 'rgba(200,225,255,0)'); g.addColorStop(0.75, 'rgba(210,232,255,.75)'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.beginPath(); c.moveTo(4, 0); c.quadraticCurveTo(7, 80, 6, 91); c.arc(4, 91, 2.2, 0, Math.PI); c.quadraticCurveTo(1, 80, 4, 0); c.fill(); });
  make('h:c_onda', 64, 32, (c) => { c.scale(1, 0.5); for (const [r, a, w] of [[27, 0.9, 3], [16, 0.5, 2]]) { c.strokeStyle = `rgba(225,240,255,${a})`; c.lineWidth = w; c.beginPath(); c.arc(32, 32, r, 0, 7); c.stroke(); } });
  make('h:c_copo', 48, 48, (c) => { const g = c.createRadialGradient(24, 24, 0, 24, 24, 23); g.addColorStop(0, '#fff'); g.addColorStop(0.45, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(225,240,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 48, 48); });
  // Los copos cercanos enseñan su estrella.
  make('h:c_estrella', 64, 64, (c) => {
    c.translate(32, 32); c.lineCap = 'round'; c.shadowColor = 'rgba(190,225,255,.9)'; c.shadowBlur = 5; c.strokeStyle = '#fff';
    for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -25); c.stroke(); c.lineWidth = 2.6; c.beginPath(); for (const y of [-11, -18]) for (const s of [-1, 1]) { c.moveTo(0, y); c.lineTo(s * 6.5, y - 5.5); } c.stroke(); }
  });
  make('h:c_hoja', 48, 28, (c) => { const g = c.createLinearGradient(0, 2, 0, 26); g.addColorStop(0, '#fff'); g.addColorStop(1, '#a8a8a8'); c.fillStyle = g; c.beginPath(); c.moveTo(2, 15); c.quadraticCurveTo(18, -6, 46, 12); c.quadraticCurveTo(24, 32, 2, 15); c.fill(); c.strokeStyle = 'rgba(60,50,40,.35)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(4, 15); c.quadraticCurveTo(22, 10, 42, 12); c.stroke(); });
  // Ráfaga: un hilo de aire que se afina y termina en rizo.
  make('h:c_racha', 420, 110, (c) => {
    c.filter = 'blur(1px)';
    for (const [dy, a, w] of [[0, 0.95, 5], [20, 0.5, 3]]) for (let i = 0; i < 150; i++) {
      const u = i / 150, curl = Math.max(0, u - 0.74) / 0.26, r = 24 * (1 - curl * 0.55), th = Math.PI / 2 - curl * 4.9, x = curl ? 312 - dy + Math.cos(th) * r : u * 420, y = curl ? 46 + dy * 0.8 + Math.sin(th) * r : 70 + dy * 0.8 + Math.sin(u * 7) * 5 * (1 - u / 0.74);
      c.fillStyle = `rgba(255,255,255,${a * Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - curl * 0.75)})`; c.beginPath(); c.arc(x, y, (w / 2) * (0.4 + Math.sin(u * Math.PI) * 0.8), 0, 7); c.fill();
    }
  });
  // Nieve cuajada: muchos copos sueltos que se aclaran hacia el borde, no una mancha lisa.
  for (let v = 0; v < 3; v++) make(`h:c_nieve${v}`, 260, 150, (c) => {
    for (let i = 0; i < 620; i++) {
      const a = hash(i, v) * 6.283, lobe = 0.62 + 0.24 * Math.sin(a * 3 + v * 2) + 0.14 * Math.sin(a * 5 + v), d = hash(v + 11, i) ** 0.62 * lobe, r = (1 - d * 0.75) * 13 * (0.35 + hash(i, v + 20) * 0.65), x = 130 + Math.cos(a) * d * 122, y = 75 + Math.sin(a) * d * 66;
      const g = c.createRadialGradient(x, y - r * 0.2, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.6, 'rgba(240,247,255,.3)'); g.addColorStop(1, 'rgba(205,225,250,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  for (let v = 0; v < 3; v++) make(`h:c_mancha${v}`, 200, 110, (c) => { c.filter = 'blur(5px)'; c.fillStyle = '#fff'; for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28, r = 0.5 + hash(i, v) * 0.45; c.beginPath(); c.ellipse(100 + Math.cos(a) * 46 * r, 55 + Math.sin(a) * 22 * r, 30 + hash(v, i) * 14, 15 + hash(i + 5, v) * 8, 0, 0, 7); c.fill(); } });
}

/** Lluvia, nieve, viento, ceniza y tormentas alrededor de la cámara. */
export class Sky {
  /** Fuerza del viento ahora mismo, para mecer las plantas. */
  gale = 0;
  private drops: Img[] = [];
  private splashes: Img[] = [];
  private gusts: Img[] = [];
  private patches: Img[] = [];
  private clouds: Img[] = [];
  private flash?: Phaser.GameObjects.Rectangle;
  private bolt?: Phaser.GameObjects.Sprite;
  private drawn = 0;
  private dressed = '';
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private scene: Phaser.Scene, private w: StoryWorld) { if (!w.zone.cave) brushes(scene); }

  private pool(list: Img[], n: number, key: string, depth: number): Img[] {
    while (list.length < n) list.push(this.scene.add.image(0, 0, key).setDepth(depth));
    for (let i = n; i < list.length; i++) list[i].setVisible(false);
    return list;
  }

  update(t: number, _dt: number): { tint: number[]; lamps: number; hide: number } {
    const w = this.w, c = w.climate, on = look.weather && !w.zone.cave, k = on ? c.k : 0, kind = c.kind, air = AIR[this.kindShown()];
    if (w.zone.cave) return { tint: CLEAR, lamps: 0, hide: 0 };
    const vw = w.view.w, vh = w.view.h, part = EFFECTS[look.effects].sparks;
    const gust = 0.72 + 0.28 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1);
    this.gale = k * (kind === 'viento' ? 1.5 * gust : kind === 'tormenta' ? 1 * gust : kind === 'lluvia' ? 0.25 : 0);
    this.fall(t, k, vw, vh, part, gust);
    this.splash(t, k, vw, vh, part);
    this.blow(t, k, vw, vh, part);
    this.soil(t, on ? c.soak : 0, vw, vh);
    this.shade(t, on ? k : 0, vw, vh, on);
    // El dibujo del rayo se pide en cuanto amenaza tormenta, para que el primero ya se vea.
    if (on && kind === 'tormenta') want(this.scene, BOLT);
    this.thunder(on, vw, vh);
    return { tint: air.tint.map((v) => 255 + (v - 255) * k), lamps: air.lamps * k, hide: air.hide * k };
  }

  /** Al irse, el tono sigue siendo el del tiempo que se va. */
  private shown: keyof typeof AIR = 'sol';
  private kindShown(): keyof typeof AIR { if (this.w.climate.kind !== 'sol') this.shown = this.w.climate.kind; return this.shown; }

  private fall(t: number, k: number, vw: number, vh: number, part: number, gust: number): void {
    const { x, y } = this.w, kind = this.shown, n = k < 0.01 || kind === 'sol' ? 0 : Math.round({ lluvia: 120, tormenta: MAX, nieve: 120, ceniza: 90, viento: 46 }[kind] * part);
    const list = this.pool(this.drops, n, 'h:c_gota', TOP), W = vw * 2 + 260, H = vh * 2 + 260;
    if (this.dressed !== kind + n) { this.dressed = kind + n; list.slice(0, n).forEach((d, i) => this.dress(d, i, kind)); }
    const at = (d: Img, px: number, py: number) => d.setPosition(x - W / 2 + wrap(px - x, W), y - H / 2 + wrap(py - y, H));
    for (let i = 0; i < n; i++) {
      const d = list[i], near = hash(i, 1), n1 = hash(i, 2) * W, n2 = hash(i, 3) * H, show = Math.min(1, Math.max(0, k * 1.6 - hash(i, 4) * 0.6));
      d.setVisible(show > 0);
      if (kind === 'lluvia' || kind === 'tormenta') {
        const storm = kind === 'tormenta', v = (storm ? 1250 : 980) * (0.8 + near * 0.5), slant = storm ? 0.42 : 0.16;
        at(d, n1 - t * v * slant, n2 + t * v).setRotation(Math.atan(slant)).setScale(0.35 + near * 0.35, (storm ? 0.62 : 0.5) * (0.7 + near * 0.6)).setAlpha(show * (0.3 + near * 0.42));
      } else if (kind === 'nieve') {
        const v = 46 + near * 74;
        at(d, n1 + Math.sin(t * 0.8 + i) * 26 + Math.sin(t * 0.33 + i * 2) * 34, n2 + t * v).setRotation(t * (near - 0.5) * 1.6).setAlpha(show * (0.72 + near * 0.28));
      } else if (kind === 'ceniza') {
        const v = 34 + near * 46, hot = i % 7 === 0;
        at(d, n1 + t * 22 + Math.sin(t * 0.7 + i) * 30, n2 + t * v).setRotation(t * (near - 0.5)).setAlpha(show * (hot ? 0.6 + 0.4 * Math.sin(t * 6 + i) : 0.7 + near * 0.3));
      } else {
        const v = (430 + near * 330) * (0.8 + gust * 0.3);
        at(d, n1 + t * v, n2 + t * 40 + Math.sin(t * (2 + near * 2) + i) * 42).setRotation(t * (4 + near * 5) + i).setAlpha(show * 0.95);
        d.scaleY = d.scaleX * (0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i)));
      }
    }
  }
  private dress(d: Img, i: number, kind: string): void {
    const near = hash(i, 1);
    d.clearTint().setBlendMode(Phaser.BlendModes.NORMAL);
    if (kind === 'nieve') { const big = i % 6 === 0; d.setTexture(big ? 'h:c_estrella' : 'h:c_copo').setScale(big ? 0.22 + near * 0.16 : 0.12 + near * 0.16); }
    else if (kind === 'ceniza') { const hot = i % 7 === 0; d.setTexture('h:c_copo').setScale(hot ? 0.15 : 0.15 + near * 0.17).setTint(hot ? 0xff8a3a : [0xc9bdb8, 0xe0d6d0, 0x5c5252][i % 3]); if (hot) d.setBlendMode(Phaser.BlendModes.ADD); }
    else if (kind === 'viento') { const c = BLOWN[this.w.zone.biome] ?? BLOWN.pradera; d.setTexture('h:c_hoja').setScale(0.34 + near * 0.26).setTint(c[i % c.length]); }
    else d.setTexture('h:c_gota');
  }

  /** Gotas que rompen contra el suelo. */
  private splash(t: number, k: number, vw: number, vh: number, part: number): void {
    const wet = this.shown === 'lluvia' || this.shown === 'tormenta', n = wet && k > 0.05 ? Math.round((this.shown === 'tormenta' ? 46 : 30) * part) : 0, list = this.pool(this.splashes, n, 'h:c_onda', GROUND + 2.2), { x, y } = this.w;
    const W = vw * 2 + 60, H = vh * 2 + 60;
    for (let i = 0; i < n; i++) {
      const life = 0.42, p = t / life + i * 0.618, turn = Math.floor(p), u = p - turn;
      // El sitio es del mundo: al caminar, la onda no se arrastra.
      list[i].setVisible(true).setPosition(x - W / 2 + wrap(hash(i, turn) * W - x, W), y - H / 2 + wrap(hash(turn, i + 9) * H - y, H)).setScale(0.12 + u * 0.5).setAlpha((1 - u) * 0.75 * k);
    }
  }

  /** Hilos de aire que cruzan la pantalla. */
  private blow(t: number, k: number, vw: number, vh: number, part: number): void {
    const n = this.shown === 'viento' && k > 0.05 ? Math.max(3, Math.round(8 * part)) : 0, list = this.pool(this.gusts, n, 'h:c_racha', TOP), { x, y } = this.w;
    for (let i = 0; i < n; i++) {
      const life = 1.15 + hash(i, 7) * 0.5, p = t / life + i * 0.37, turn = Math.floor(p), u = p - turn;
      list[i].setVisible(true).setPosition(x + (hash(i, turn) * 2 - 1) * vw + (u - 0.5) * 620, y + (hash(turn, i) * 2 - 1) * vh * 0.9).setScale((0.55 + hash(i, turn + 3) * 0.55) * (0.6 + 0.5 * Math.min(1, u * 2)), 0.5 + hash(i, turn + 5) * 0.4).setAlpha(Math.sin(u * Math.PI) * 0.8 * k);
    }
  }

  /** Charcos o nieve cuajada, siempre en los mismos sitios. */
  private soil(t: number, soak: number, vw: number, vh: number): void {
    const snow = this.w.climate.wet === 'nieve', cell = snow ? 150 : 260, { x, y } = this.w;
    let n = 0;
    if (soak > 0.02) for (let cx = Math.floor((x - vw - 120) / cell); cx <= (x + vw + 120) / cell; cx++) for (let cy = Math.floor((y - vh - 80) / cell); cy <= (y + vh + 80) / cell; cy++) {
      const h = hash(cx, cy);
      if (h > (snow ? 0.86 : 0.6) || n >= 130) continue;
      const m = this.patches[n] ??= this.scene.add.image(0, 0, 'h:c_mancha0').setDepth(GROUND + 1.2), grow = Math.min(1, Math.max(0, soak * 1.7 - h * 0.7)), s = (snow ? 0.75 : 0.42) + hash(cy, cx) * (snow ? 0.6 : 0.4);
      n++;
      m.setVisible(grow > 0).setTexture(`h:c_${snow ? 'nieve' : 'mancha'}${Math.floor(h * 97) % 3}`).setPosition((cx + 0.2 + hash(cx + 3, cy) * 0.6) * cell, (cy + 0.2 + hash(cx, cy + 3) * 0.6) * cell + FOOT).setScale(s * (0.6 + 0.4 * grow));
      if (snow) m.clearTint().setAlpha(0.92 * grow); else m.setTint(0xa9cdf2).setAlpha(grow * (0.27 + 0.05 * Math.sin(t * 2 + h * 9)));
    }
    for (let i = n; i < this.patches.length; i++) this.patches[i].setVisible(false);
  }

  /** Sombras de nubes que pasan despacio cuando hace bueno. */
  private shade(t: number, bad: number, vw: number, vh: number, on: boolean): void {
    const n = on && look.effects !== 'baja' ? 3 : 0, list = this.pool(this.clouds, n, 'h:brillo', TOP - 3), { x, y } = this.w, W = vw * 2 + 1500, H = vh * 2 + 900, day = Math.max(0, 1 - Math.abs(this.w.hour - 12.5) / 6), sun = this.shown === 'viento' ? 1 : 1 - bad;
    for (let i = 0; i < n; i++) list[i].setVisible(day * sun > 0.02).setTint(0x101830).setPosition(x - W / 2 + wrap(i * 977 + t * (this.shown === 'viento' ? 14 + bad * 70 : 14) - x, W), y - H / 2 + wrap(i * 541 + t * 5 - y, H)).setDisplaySize(1100 + i * 180, 620 + i * 90).setAlpha(0.3 * day * sun);
  }

  /** Relámpago: un destello que se apaga y un rayo lejano. */
  private thunder(on: boolean, vw: number, vh: number): void {
    const c = this.w.climate, age = c.since, live = on && age < 0.5;
    if (live && !this.flash) { this.flash = this.scene.add.rectangle(0, 0, 10, 10, 0xcdd9ff).setDepth(TOP + 1).setBlendMode(Phaser.BlendModes.ADD); this.bolt = this.scene.add.sprite(0, 0, this.scene.textures.exists(BOLT) ? BOLT : 'h:brillo').setDepth(TOP).setBlendMode(Phaser.BlendModes.ADD); }
    this.flash?.setVisible(live); this.bolt?.setVisible(live && age < 0.3);
    if (!live) return;
    const { x, y } = this.w, peak = this.calm ? 0.12 : 0.42;
    this.flash!.setPosition(x, y).setSize(vw * 2 + 20, vh * 2 + 20).setDisplaySize(vw * 2 + 20, vh * 2 + 20).setAlpha(peak * Math.max(0, 1 - age / 0.5) ** 1.6 * (age > 0.07 && age < 0.12 ? 0.45 : 1));
    const s = this.bolt!;
    if (this.drawn !== c.bolts && this.scene.textures.exists(BOLT)) s.setTexture(BOLT, 0);
    if (s.texture.key !== BOLT) { want(this.scene, BOLT); s.setVisible(false); } else s.setFrame(Math.floor(age / 0.07 + c.bolts) % (s.texture.frameTotal - 1)).setAlpha(Math.max(0, 1 - age / 0.3));
    if (this.drawn === c.bolts) return;
    this.drawn = c.bolts;
    // Cae desde fuera de la pantalla, cada vez con otra forma.
    const top = y - vh - 30, tall = vh * (0.95 + Math.random() * 0.4);
    s.setOrigin(0.5, 0).setPosition(x + c.at * vw, top).setDisplaySize(tall * (0.5 + Math.random() * 0.25), tall).setFlipX(Math.random() < 0.5);
    if (!this.calm) this.scene.cameras.main.shake(160, 0.0022);
  }
}
