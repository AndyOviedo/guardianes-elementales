import * as Phaser from 'phaser';
import { FOOT, type Fx } from '../core/world';
import { CAVE, dark, sky } from '../story/daylight';
import { pieceOf } from '../story/pieces';
import { BOLT, CHARGE, type StoryWorld } from '../story/world';
import { look } from './quality';

type Img = Phaser.GameObjects.Image;
/** Una luz: sitio, alcance, color y cuánto tiembla. */
interface Lamp { x: number; y: number; r: number; c: string; tint: number; flick: number; glow: number; n: number; gone?: [number, number] }
const WARM = ['255,190,110', 0xffb45a] as const, GREEN = ['150,255,215', 0x8dffd8] as const, BLUE = ['150,215,255', 0x9adcff] as const;
/** Dibujos que dan luz: altura del foco en partes del dibujo, alcance, color y temblor. */
const LIT: [RegExp, up: number, r: number, c: readonly [string, number], flick: number][] = [
  [/antorcha|pebetero|brasero/, 0.8, 230, WARM, 0.1], [/fragua|horno|crisol/, 0.35, 270, WARM, 0.1],
  [/^pilar_trueno/, 0.84, 330, BLUE, 0.06], [/^a_farol/, 0.78, 215, BLUE, 0.03], [/^v_farol|orbe/, 0.72, 215, GREEN, 0.04], [/^seta_luz_b/, 0.8, 200, ['205,170,255', 0xc8a4ff], 0.05], [/^seta_luz/, 0.8, 230, GREEN, 0.05], [/farol|linterna/, 0.76, 220, WARM, 0.04],
  [/^(v_)?(casa|cabana|posada|molino|torre|mirador)|^[fa]_(casa|cabana|posada)|herreria|panaderia|herbolaria/, 0.24, 200, WARM, 0.02],
];
/** El velo de luz se pinta en pequeño y se estira: sale suave y casi no cuesta. */
const W = 160, H = 90;
/** Por encima del mundo y por debajo de los efectos, los nombres y los avisos. */
const VEIL = 1e6 - 4;

const spot = (() => {
  const made = new Map<string, HTMLCanvasElement>();
  return (c: string): HTMLCanvasElement => {
    let k = made.get(c);
    if (!k) {
      made.set(c, k = document.createElement('canvas'));
      k.width = k.height = 64;
      const x = k.getContext('2d')!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (const [at, a] of [[0, 0.85], [0.3, 0.6], [0.65, 0.2], [1, 0]]) g.addColorStop(at, `rgba(${c},${a})`);
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    }
    return k;
  };
})();

const wrap = (v: number, n: number) => ((v % n) + n) % n;

/** Día y noche: el color de la hora, lo que alumbra y lo que brilla en el aire. */
export class Daylight {
  private veil?: { img: Img; tex: Phaser.Textures.CanvasTexture };
  private flat: Phaser.GameObjects.Rectangle;
  private lamps: Lamp[] = [];
  private halos: Img[] = [];
  private motes: Img[] = [];
  private rays: Img[] = [];
  private cave: boolean;
  /** Destellos de los ataques de Fuego: alumbran un momento y se apagan. */
  private flares: { x: number; y: number; r: number; at: number; life: number; a: number }[] = [];
  private now = 0;
  /** Resplandor naranja de esas mismas llamas sobre el suelo. */
  private glows: { x: number; y: number; r: number; a: number }[] = [];
  private embers: Img[] = [];

  /** Lo que el mal tiempo apaga el color y enciende los faroles. */
  gloom = { tint: [255, 255, 255], lamps: 0, hide: 0 };

  constructor(private scene: Phaser.Scene, private w: StoryWorld) {
    this.cave = !!w.zone.cave;
    this.flat = scene.add.rectangle(0, 0, 10, 10, 0xffffff).setDepth(VEIL).setBlendMode(Phaser.BlendModes.MULTIPLY).setVisible(false);
    for (const s of w.zone.structures) {
      const l = LIT.find(([re]) => re.test(s.art));
      if (!l || s.lit || s.glow) continue;
      const [, up, r, [c, tint], flick] = l, t = scene.textures.get(`h:${s.art}`).getSourceImage() as { height: number }, k = pieceOf(s.art).s * (s.scale ?? 1);
      this.lamps.push({ x: s.x, y: s.y - t.height * k * up, r: r * (s.scale ?? 1), c, tint, flick, glow: up > 0.5 ? 0.34 : 0.14, n: this.lamps.length, gone: s.gone });
    }
    for (const f of w.zone.fires) this.lamps.push({ x: f.x, y: f.y - 14, r: 360, c: WARM[0], tint: WARM[1], flick: 0.09, glow: 0.3, n: this.lamps.length });
    for (const l of w.zone.lakes ?? []) if (l.kind === 'lava') this.lamps.push({ x: l.x, y: l.y, r: l.rx * 1.7, c: '255,130,60', tint: 0xff7a30, flick: 0.04, glow: 0.12, n: this.lamps.length });
  }

  /** Crea o suelta lo que pide la calidad elegida. */
  private fit(): void {
    if (look.lights && !this.veil) {
      const key = 'h:velo', old = this.scene.textures.exists(key);
      const tex = old ? (this.scene.textures.get(key) as Phaser.Textures.CanvasTexture) : this.scene.textures.createCanvas(key, W, H)!;
      this.veil = { tex, img: this.scene.add.image(0, 0, key).setDepth(VEIL).setBlendMode(Phaser.BlendModes.MULTIPLY) };
    }
    const want = look.motes ? 34 : 0;
    while (this.motes.length < want) this.motes.push(this.scene.add.image(0, 0, 'h:brillo').setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6 - 2));
    this.motes.forEach((m, i) => m.setVisible(i < want));
    if (look.motes && !this.rays.length && !this.cave) {
      if (!this.scene.textures.exists('h:rayo_sol')) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 256;
        const x = c.getContext('2d')!, img = x.createImageData(128, 256);
        for (let v = 0; v < 256; v++) for (let u = 0; u < 128; u++) { const a = Math.sin((u / 127) * Math.PI) ** 2 * Math.sin(Math.min(1, v / 255) * Math.PI) ** 1.2; img.data.set([255, 255, 255, a * 255], (v * 128 + u) * 4); }
        x.putImageData(img, 0, 0);
        this.scene.textures.addCanvas('h:rayo_sol', c);
      }
      for (let i = 0; i < 5; i++) this.rays.push(this.scene.add.image(0, 0, 'h:rayo_sol').setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6 - 3).setRotation(0.5));
    }
  }

  /** Solo el fuego de Fuego da luz: tajos, estallidos, anillo, meteoros y bomba. */
  flare(f: Fx): void {
    if (this.w.element !== 'fuego' || !look.lights) return;
    const add = (x: number, y: number, r: number, life: number, a = 1) => { if (this.flares.length < 40) this.flares.push({ x, y, r, at: this.now, life, a }); };
    switch (f.t) {
      case 'slash': return add(f.x + Math.cos(f.angle) * f.r * 0.6, f.y + Math.sin(f.angle) * f.r * 0.6, f.r * 1.9, 0.55);
      case 'nova': return add(f.x, f.y, f.r * 2, 0.7);
      case 'strike': case 'blast': return add(f.x, f.y, Math.max(150, f.r * 2.4), 0.6);
      case 'aura': return add(f.x, f.y, f.r * 1.9, 0.8, 0.8);
      case 'bomb': return add(f.x, f.y, 900, 1.1);
      case 'bombed': case 'impact': return add(f.x, f.y, f.r * 5, 0.5, 0.7);
    }
  }

  /** Todo lo que arde ahora mismo por obra de Fuego. */
  private burning(put: (x: number, y: number, r: number, c: string, a: number) => void, t: number): void {
    const w = this.w, c = '255,150,70', shake = (n: number) => 1 + 0.07 * Math.sin(t * 13 + n * 2.1) * Math.sin(t * 7.7 + n);
    this.flares = this.flares.filter((q) => t - q.at < q.life && t >= q.at);
    this.glows = [];
    for (const q of this.flares) { const k = (t - q.at) / q.life, a = q.a * (1 - k * k); put(q.x, q.y, q.r * 1.15, c, a); this.glows.push({ x: q.x, y: q.y, r: q.r * 1.15, a: 0.95 * a }); }
    let n = 0;
    for (const z of w.zones) { if (n++ > 28) break; const a = Math.min(1, z.time * 1.5), r = z.r * 3 * shake(n); put(z.x, z.y, r, c, 0.7 * a); if (n < 14) this.glows.push({ x: z.x, y: z.y, r: r * 1.1, a: 0.6 * a }); }
    for (const e of w.enemies) if (e.burnTime > 0 && n++ < 48) put(e.x, e.y, 60 + e.r * 2.2 * shake(n), c, 0.5);
    // Su especial y el dragón alumbran la pantalla entera.
    if (w.act) put(w.x, w.y, Math.max(w.view.w, w.view.h) * 1.7 * shake(0), c, Math.min(1, w.act.t * 4, (w.act.total - w.act.t) * 4));
    // Muchas llamas juntas no deben quemar la imagen.
    const sum = this.glows.reduce((s, g) => s + g.a, 0), dim = Math.min(1, 2.8 / Math.max(sum, 0.01));
    for (const g of this.glows) g.a *= dim;
  }

  update(t: number): void {
    this.now = t;
    this.fit();
    const w = this.w, { x, y } = w, vw = w.view.w + 8, vh = w.view.h + 8, real = this.cave ? 0.75 : dark(w.hour), night = Math.max(real, this.gloom.lamps), [r, g, b] = (this.cave ? CAVE : sky(w.hour)).map((c, i) => Math.round((c * this.gloom.tint[i]) / 255));
    const plain = r + g + b > 762 && night === 0;
    const lamps = night > 0.02 ? this.lamps.filter((l) => !(l.gone && (w.run.step > l.gone[0] || (w.run.step === l.gone[0] && w.run.seen.includes(l.gone[1])))) && Math.abs(l.x - x) < vw + l.r && Math.abs(l.y - y) < vh + l.r) : [];
    this.veil?.img.setVisible(look.lights && !plain);
    this.flat.setVisible(!look.lights && !plain);
    if (!look.lights) {
      // Sin luces, la noche es más clara: solo cambia el color.
      const up = (v: number) => Math.round(v + (255 - v) * 0.3 * night);
      this.flat.setPosition(x, y).setSize(vw * 2, vh * 2).setDisplaySize(vw * 2, vh * 2).setFillStyle((up(r) << 16) | (up(g) << 8) | up(b));
    } else if (this.veil && !plain) this.paint(lamps, `rgb(${r},${g},${b})`, night, t, vw, vh);
    this.shine(look.lights ? lamps : [], night, t);
    this.float(real, t, vw, vh);
  }

  private paint(lamps: Lamp[], ambient: string, night: number, t: number, vw: number, vh: number): void {
    const { tex, img } = this.veil!, c = tex.context, w = this.w, kx = W / (vw * 2), ky = H / (vh * 2);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = ambient; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter';
    const put = (x: number, y: number, r: number, color: string, a: number) => { c.globalAlpha = Math.min(1, a) * night; c.drawImage(spot(color), (x - r - w.x + vw) * kx, (y - r * 0.8 - w.y + vh) * ky, r * 2 * kx, r * 1.6 * ky); };
    if (night > 0.02) {
      for (const l of lamps) put(l.x, l.y + l.r * 0.12, l.r * (1 + l.flick * Math.sin(t * 9 + l.n * 2.3) * Math.sin(t * 5.3 + l.n)), l.c, 0.95);
      // Quien juega lleva su propia claridad, y las grietas la suya.
      put(w.x, w.y + FOOT * 0.4, 250, '215,215,255', 0.55);
      if (w.element === 'fuego') this.burning(put, t);
      const s = w.onSite ? w.task : undefined;
      if (s?.kind === 'rift') { const at = w.riftAt(s); put(at.x, at.y - 40, 300, '190,120,255', 0.9); }
      if (s?.kind === 'boss') put(s.at.x, s.at.y - 40, 300, '190,120,255', 0.9);
      // El rayo que va a caer y el suelo por el que van a embestir se ven también de noche.
      for (const z of w.bolts) { const k = 1 - Math.max(0, z.t) / BOLT.warn; put(z.x, z.y + 8, BOLT.r * (1.5 + 1.3 * k), '150,200,255', 0.7 + 0.3 * k); }
      const b = w.bull;
      if (b?.mode === 'apunta') for (let i = 0, n = Math.ceil((CHARGE.reach * Math.min(1, 1 - (b.t - CHARGE.lock) / (CHARGE.aim - CHARGE.lock))) / 110); i < n; i++) put(b.e.x + b.dx * i * 110, b.e.y + b.e.r * 0.6 + b.dy * i * 110, 150, '255,170,130', b.t < CHARGE.lock ? 0.75 : 0.4);
      for (const e of w.enemies) if (e.boss) put(e.x, e.y, 280, '255,150,130', 0.6);
      for (const p of w.spotsLeft(s)) put(p.x, p.y, 130, '255,220,130', 0.7);
    }
    c.globalAlpha = 1;
    tex.refresh();
    img.setPosition(w.x, w.y).setDisplaySize(vw * 2, vh * 2);
  }

  /** Resplandor visible en torno a cada foco. */
  private shine(lamps: Lamp[], night: number, t: number): void {
    lamps.forEach((l, i) => {
      const h = this.halos[i] ??= this.scene.add.image(0, 0, 'h:brillo').setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6 - 3);
      const s = (l.r / 128) * (0.62 + l.flick * 0.6 * Math.sin(t * 8 + l.n * 1.7));
      h.setVisible(true).setTint(l.tint).setPosition(l.x, l.y).setScale(s).setAlpha(l.glow * night);
    });
    for (let i = lamps.length; i < this.halos.length; i++) this.halos[i].setVisible(false);
    const fire = look.lights && night > 0.02 && this.w.element === 'fuego' ? this.glows : [];
    fire.forEach((g, i) => (this.embers[i] ??= this.scene.add.image(0, 0, 'h:brillo').setBlendMode(Phaser.BlendModes.ADD).setDepth(1e6 - 3).setTint(0xff8a3c)).setVisible(true).setPosition(g.x, g.y).setScale(g.r / 105, g.r / 125).setAlpha(g.a * night));
    for (let i = fire.length; i < this.embers.length; i++) this.embers[i].setVisible(false);
  }

  /** De día, polvo dorado al sol y algún rayo entre las copas; de noche, luciérnagas. */
  private float(night: number, t: number, vw: number, vh: number): void {
    const { x, y, hour } = this.w, BW = vw * 2 + 160, BH = vh * 2 + 160, warm = this.w.zone.air === 'brasas';
    if (look.motes) this.motes.forEach((m, i) => {
      const fly = i % 3 !== 0, speed = fly ? 26 : 12, n = i * 1.9;
      // Quietas respecto al suelo, y dan la vuelta al salir de la pantalla.
      const px = i * 211 + Math.sin(t * 0.5 + n) * 60 + Math.sin(t * 0.23 + n * 2) * 90 + t * speed * 0.3, py = i * 137 + Math.cos(t * 0.43 + n) * 44 - t * speed * 0.35;
      m.setPosition(x - BW / 2 + wrap(px - x, BW), y - BH / 2 + wrap(py - y, BH));
      const blink = Math.max(0, Math.sin(t * (1.1 + (i % 5) * 0.23) + n * 3));
      const nightly = night > 0.35 && !warm && !this.cave;
      m.setTint(this.cave ? 0x9fc4ff : nightly ? (i % 4 ? 0xd8ff72 : 0xfff2a0) : 0xffe6a0);
      m.setScale((nightly ? 0.075 : 0.068) * (0.8 + (i % 4) * 0.2)).setAlpha(nightly ? blink * night : (0.4 + 0.6 * blink) * (this.cave ? 0.8 : 1 - night * 0.5));
      m.setAlpha(m.alpha * (1 - this.gloom.hide));
    });
    // El sol entra inclinado por la mañana y por la tarde.
    const sun = this.cave ? 0 : Math.max(0, 1 - Math.abs(hour - 8) / 2.6, 1 - Math.abs(hour - 17.4) / 2.2) * (1 - night) * (1 - this.gloom.hide);
    this.rays.forEach((s, i) => {
      s.setVisible(look.motes && sun > 0.02);
      if (!s.visible) return;
      const span = BW + 700;
      s.setPosition(x - span / 2 + wrap(i * (span / 5) + (i % 2) * 120 - x * 0.9, span), y - vh * 0.15).setDisplaySize(190 + (i % 3) * 80, vh * 2.5).setRotation(hour < 12 ? 0.5 : -0.5);
      s.setTint(hour < 12 ? 0xffe9b0 : 0xffc880).setAlpha(sun * (0.2 + 0.07 * Math.sin(t * 0.6 + i * 2)));
    });
  }
}
