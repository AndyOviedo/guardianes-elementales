import { lang, tr } from '../i18n/idioma';
import * as Phaser from 'phaser';
import { DEMON, RAGE, type World } from '../core/world';
import { HERO_HEIGHT, spriteConfig } from './assets';
import { OVER, TILT, rnd, sparks, type Part, type Vfx } from './vfx';


type Sprite = Phaser.GameObjects.Sprite;
const TAU = Math.PI * 2;

/** Sombras que giran a su alrededor mientras se transforma, sin taparla. */
export function cocoon(v: Vfx, w: World): void {
  const { x, y } = w, life = DEMON.cocoon;
  for (let i = 0; i < 30; i++) {
    const a = rnd(0, TAU), far = rnd(150, 420), size = rnd(50, 95);
    v.add(i % 4 ? 'niebla' : 'llama_oscuridad', x, y, { size, life: rnd(0.4, life), delay: rnd(0, life * 0.4), frame: i % 4 ? i : 'loop', tint: i % 4 ? (i % 3 ? 0x1a0a26 : 0x5a1048) : undefined, alpha: 0.6, layer: 'medio', fade: [0.25, 0.3], step: (s, k) => {
      const d = 60 + far * (1 - k) ** 1.7, b = a + k * 3.4; s.setPosition(x + Math.cos(b) * d, y - 10 + Math.sin(b) * d * 0.7);
    } });
  }
  v.add('brillo', x, y - 12, { size: 330, life: life + 0.06, add: true, tint: 0xc81e6a, alpha: 0.6, layer: 'medio', fade: [0.5, 0.1] });

  v.add('vortice_oscuridad', x, y + 22, { size: 330 * TILT, w: 330, life: life + 0.3, layer: 'suelo', frame: 'loop', fps: 24, fade: [0.2, 0.3] });
}

/** Hacia dónde apuntan las garras en su dibujo. */
const TIP = 2.38;
/** Un desgarro que avanza hacia `angle`; al azar, con una mano o con la otra. */
export function rip(v: Vfx, x: number, y: number, angle: number, p: Omit<Part, 'angle' | 'flipY'>): void {
  const flipY = Math.random() < 0.5;
  v.add('garra_oscuridad', x, y, { ...p, flipY, angle: angle + (flipY ? TIP : -TIP) });
}

/** Un zarpazo: las garras desgarran el aire, estallan en fragmentos y dejan motas que flotan un momento. */
export function claw(v: Vfx, x: number, y: number, r: number, angle: number, n: number): void {
  const flip = n % 2 > 0, turn = angle + (flip ? -0.5 : 0.5) + rnd(-0.2, 0.2);
  rip(v, x, y, turn, { size: r * 2.8, life: 0.42 });
  if (v.count > 800) return;
  v.add('brillo', x, y, { size: r * 2.2, life: 0.24, add: true, tint: 0xff2f7a, alpha: 0.6, fade: [0, 1] });
  for (let i = 0; i < 7; i++) {
    const u = (i / 6 - 0.5) * r * 2.2, px = x + Math.cos(turn) * u + rnd(-14, 14), py = y + Math.sin(turn) * u + rnd(-14, 14);
    v.add(i % 3 ? 'chispa' : 'brillo', px, py, { size: rnd(8, 16), life: rnd(0.6, 1.1), delay: rnd(0.15, 0.35), add: i % 3 > 0, tint: i % 3 ? 0xff4f8e : 0x2a0f3c, vx: rnd(-22, 22), vy: rnd(-55, -15), fade: [0.1, 0.7], grow: 0.4 });
  }
}

/** Una burbuja de la órbita revienta al tocar a un enemigo. */
export function popBubble(v: Vfx, x: number, y: number, r: number): void {
  v.add('burbuja_pop_agua', x, y, { size: r * 3.6, life: 0.28 });
  v.add('brillo', x, y, { size: r * 3.4, life: 0.18, add: true, tint: 0x6fc4ff, alpha: 0.6, fade: [0, 1] });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + rnd(-0.4, 0.4), f = rnd(90, 190); v.add('brillo', x, y, { size: rnd(6, 11), life: rnd(0.3, 0.5), tint: 0xc8efff, vx: Math.cos(a) * f, vy: Math.sin(a) * f - 60, gravity: 420, fade: [0, 0.4] }); }
}

/** Trozos de la transformación y su frase: avanzan con la partida, así que la pausa también los detiene. */
export class Remains {
  private bits: { s: Phaser.GameObjects.Sprite | Phaser.GameObjects.Text; age: number; life: number; step: (k: number) => void }[] = [];
  add(s: Sprite | Phaser.GameObjects.Text, wait: number, life: number, step: (k: number) => void): void { this.bits.push({ s, age: -wait, life, step }); }
  update(dt: number): void {
    this.bits = this.bits.filter((b) => {
      b.age += dt;
      if (b.age >= b.life) { b.s.destroy(); return false; }
      if (b.age > 0) b.step(b.age / b.life);
      return true;
    });
  }
}

/** Alto y ancho de la cúpula, y a qué altura queda el centro de su base. */
const DOME = { w: 600, h: 424, foot: 0.7 };
/** Altura a la que se forma la esfera negra, sobre las garras. */
const ORB = { from: 1.45, y: 232, size: 230 };

/** La Danza de garras: el aire oscuro la rodea y se cierra en cúpula, los zarpazos cruzan la pantalla, y la esfera negra que junta entre las garras revienta. */
export function dance(v: Vfx, w: World): void {
  const { x, y } = w, { w: W, h: H } = w.view, end = RAGE.last, floor = y + 26;
  // Luz a su espalda: su silueta se recorta contra la cúpula.
  v.add('brillo', x, y - 74, { size: 400, life: end, add: true, tint: 0xff3f86, alpha: 0.75, layer: 'suelo', fade: [0.2, 0.05] });
  v.add('vortice_oscuridad', x, floor, { size: 560 * TILT, w: 560, life: end + 0.2, layer: 'suelo', frame: 'loop', fps: 24, fade: [0.15, 0.1] });
  // Aire oscuro: jirones que suben girando a su alrededor, por delante y por detrás.
  for (let i = 0; i < 44; i++) {
    const a0 = rnd(0, TAU), turns = rnd(3.4, 5.2), top = rnd(60, 200), wide = rnd(120, 230), big = i % 3 === 0;
    v.add(big ? 'niebla' : i % 3 === 1 ? 'chispa' : 'llama_oscuridad', x, floor, { size: big ? rnd(60, 105) : i % 3 === 1 ? rnd(12, 22) : rnd(40, 70), life: rnd(0.55, 0.8), delay: rnd(0, 0.35), frame: big ? i : i % 3 === 1 ? undefined : 'loop', add: i % 3 === 1, tint: big ? 0x1c0a2c : i % 3 === 1 ? 0xff4f8e : undefined, alpha: 0.8, layer: 'medio', fade: [0.15, 0.35], step: (s, k) => {
      const a = a0 + turns * k, d = wide * (1 - 0.35 * k); s.setPosition(x + Math.cos(a) * d, floor + Math.sin(a) * d * 0.42 - top * k * k).setDepth(floor + Math.sin(a) * d * 0.42);
    } });
  }
  // La cúpula: la mitad de atrás queda bajo los personajes y la de delante, encima.
  const shell = { size: DOME.h, w: DOME.w, origin: [0.5, DOME.foot] as [number, number] }, rise = 0.5, shut = end - 0.62;
  for (const [side, layer] of [['a', 'suelo'], ['b', undefined]] as const) {
    v.add(`cupula_nace_oscuridad_${side}`, x, floor, { ...shell, life: rise, delay: 0.12, layer });
    v.add(`cupula_oscuridad_${side}`, x, floor, { ...shell, life: shut, delay: 0.12 + rise - 0.02, layer, frame: 'loop', fps: 20 });
    // Al reventar la esfera, la cúpula sale despedida.
    v.add(`cupula_oscuridad_${side}`, x, floor, { ...shell, life: 0.32, delay: end, layer, frame: 'loop', fps: 30, grow: 2.3, fade: [0, 1] });
  }
  RAGE.hits.forEach((at, i) => {
    // Uno grande que alterna lados y alturas, y dos más repartidos: vienen de todas partes.
    for (let j = 0; j < 3; j++) {
      const a = i * 2.4 + j * 2.1, far = j ? rnd(0.35, 0.95) : 0.42 + 0.14 * (i % 3), px = x + Math.cos(a) * W * far, py = y - 20 + Math.sin(a) * H * far, size = (j ? rnd(210, 300) : rnd(380, 450)) * Math.min(1, H / 330);
      rip(v, px, py, a + rnd(-0.7, 0.7), { size, life: j ? 0.36 : 0.42, delay: at - 0.09 + j * 0.022 });
      if (j) continue;
      v.add('brillo', px, py, { size: size * 1.1, life: 0.16, delay: at, add: true, tint: 0xff2f6a, alpha: 0.5, fade: [0, 1] });
      if (i % 2) v.add('grieta_oscuridad', px, py + 40, { size: 120, w: 320, life: 0.6, delay: at, angle: rnd(-0.4, 0.4), layer: 'suelo' });
      for (let k = 0; k < 4; k++) v.add(k ? 'chispa' : 'pluma3d_luz', px + rnd(-120, 120), py + rnd(-80, 80), { size: k ? rnd(12, 24) : rnd(24, 36), life: rnd(0.5, 0.9), delay: at + rnd(0, 0.1), frame: k ? undefined : 'loop', add: k > 0, tint: k ? 0xff3f78 : 0x3a2450, vx: Math.cos(a) * rnd(40, 220), vy: Math.sin(a) * rnd(40, 160) - 30, fade: [0.08, 0.5] });
    }
  });
  // La esfera negra: crece sobre sus garras tragándose el aire oscuro, y cae a sus pies.
  // En pantallas bajas se forma más cerca y más pequeña, para que se vea entera.
  const life = end - ORB.from, drop = 0.1 / life, full = Math.min(ORB.size, H - 105), orbY = y - Math.min(ORB.y, H - 70), sink = y - 12;
  const place = (k: number) => orbY + (sink - orbY) * Math.max(0, (k - 1 + drop) / drop) ** 2;
  v.add('brillo', x, orbY, { size: full * 2.2, life, delay: ORB.from, add: true, tint: 0xd01460, alpha: 0.75, fade: [0.4, 0.05], step: (s, k) => s.setY(place(k)) });
  v.add('esfera_oscuridad', x, orbY, { size: full, life, delay: ORB.from, frame: 'loop', fps: 34, step: (s, k, age) => {
    const grown = Math.min(1, k / 0.75), size = full * (0.12 + 0.88 * (1 - (1 - grown) ** 2)) * (1 + 0.05 * Math.sin(age * 46) * grown);
    s.setPosition(x + rnd(-3, 3) * grown, place(k)).setDisplaySize(size, size).setDepth(OVER + 1);
  } });
  for (let i = 0; i < 54; i++) {
    const a = rnd(0, TAU), far = rnd(150, 380), mist = i % 3 === 0;
    v.add(mist ? 'niebla' : 'chispa', x, orbY, { size: mist ? rnd(46, 80) : rnd(12, 26), life: 0.36, delay: ORB.from + rnd(0, life - 0.46), frame: mist ? i : undefined, add: !mist, tint: mist ? 0x1c0830 : i % 2 ? 0xff2f66 : 0xb060ff, fade: [0.3, 0.1], grow: 0.35, step: (s, k) => { const d = far * (1 - k * k), b = a + k * 2.6; s.setPosition(x + Math.cos(b) * d, orbY + Math.sin(b) * d * 0.8); } });
  }
  v.add('coloso_oscuridad', x, y - 30, { size: H * 1.7, life: 0.68, delay: end - 0.02 });
  v.add('nova_oscuridad', x, y, { size: W * 2.1 * TILT, w: W * 2.1, life: 0.65, delay: end, layer: 'suelo' });
  v.add('brillo', x, y, { size: W * 2, life: 0.26, delay: end, add: true, tint: 0xff2f5a, alpha: 0.6, fade: [0, 1] });
  // Un último abanico de garras sale con la onda.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.2, f = 1500;
    rip(v, x, y - 20, a, { size: 330, life: 0.5, delay: end + 0.01, step: (s, _k, age) => { const d = 130 + f * (1 - Math.exp(-2.2 * age)) * 0.5; s.setPosition(x + Math.cos(a) * d, y - 20 + Math.sin(a) * d * 0.75); } });
  }
  for (let i = 0; i < 26; i++) {
    const a = rnd(0, TAU), f = rnd(140, 620), sway = rnd(0, TAU);
    v.add('pluma3d_luz', x, y - 20, { size: rnd(22, 40), life: rnd(0.9, 1.5), delay: end + rnd(0, 0.08), frame: 'loop', fps: rnd(9, 15), tint: i % 4 ? 0x3a2450 : 0x8a1f48, fade: [0.05, 0.4], step: (s, _k, age) => { const d = f * (1 - Math.exp(-3 * age)); s.setPosition(x + Math.cos(a) * d + Math.sin(age * 3 + sway) * 10, y - 20 + Math.sin(a) * d * 0.7 + 60 * age * age); } });
  }
}

const POSE = 'personajes/oscuridad/demonio_ataque';

/** Forma demonio de Oscuridad: avanza batiendo las alas y ataca con las garras hacia el enemigo. */
export class Demon {
  static readonly SIZE = 1.1;
  /** Lado hacia el que mira el zarpazo en curso. */
  mirror = false;
  private age = 0; private debt = 0; private hand = false; private raged = 0; private held = 0; private wing = 0;

  constructor(private scene: Phaser.Scene, private v: Vfx, w: World) {
    const { x, y } = w;
    v.add('nova_oscuridad', x, y, { size: 620, life: 0.6, layer: 'suelo' });
    v.add('brillo', x, y, { size: 760, life: 0.4, add: true, tint: 0xff2f7a, alpha: 0.7, fade: [0, 1] });
    sparks(v, x, y, 26, 0xff4f8e, 520, 26);
    for (let i = 0; i < 16; i++) this.feather(x + rnd(-40, 40), y - rnd(20, 70), rnd(-190, 190), rnd(0, 0.2));
  }

  private feather(x: number, y: number, vx: number, delay = 0): void {
    const sway = rnd(0, TAU);
    this.v.add('pluma3d_luz', x, y, { size: rnd(22, 36), life: rnd(1, 1.7), delay, frame: 'loop', fps: rnd(9, 15), tint: 0x3a2450, fade: [0.05, 0.4], step: (s, _k, age) => s.setPosition(x + vx * (1 - Math.exp(-2 * age)) + Math.sin(age * 3 + sway) * 12, y - 30 * age + 52 * age * age).setRotation(Math.sin(age * 2.4 + sway) * 0.7) });
  }

  /** Sigue en posición de ataque un instante tras cada zarpazo: entre uno y otro no vuelve a la pose de caminar. */
  striking(hero: Sprite): boolean { return this.held > 0 && !this.wing && hero.anims.getName().startsWith(POSE); }

  get flying(): boolean { return this.wing > 0; }
  /** Dash: un aletazo que levanta aire oscuro y suelta plumas. */
  fly(w: World): void {
    // El aviso llega en cada cuadro del dash: basta con el primero.
    if (this.wing > 0.12) return;
    const { x, y } = w, a = Math.atan2(w.heading.y, w.heading.x), bx = -Math.cos(a), by = -Math.sin(a);
    this.wing = 0.34;
    this.v.add('nova_oscuridad', x, y + 16, { size: 230 * TILT, w: 230, life: 0.4, layer: 'suelo', alpha: 0.8 });
    for (let i = 0; i < 10; i++) this.v.add(i % 3 ? 'niebla' : 'chispa', x + rnd(-26, 26), y + rnd(-20, 22), { size: i % 3 ? rnd(36, 64) : rnd(12, 22), life: rnd(0.35, 0.6), frame: i % 3 ? i : undefined, add: i % 3 === 0, tint: i % 3 ? 0x24103a : 0xff4f8e, alpha: 0.75, vx: bx * rnd(40, 220), vy: by * rnd(40, 220) - 12, layer: 'medio', fade: [0.08, 0.6] });
    for (let i = 0; i < 7; i++) this.feather(x + rnd(-46, 46), y - rnd(4, 52), bx * rnd(30, 150) + rnd(-30, 30), rnd(0, 0.18));
  }

  /** Zarpazo hacia ese lado. Si ya está dando uno, lo termina: solo cambia de vista, por el mismo punto. */
  strike(hero: Sprite, angle: number, speed = 1.1): void {
    const c = Math.cos(angle), s = Math.sin(angle), wide = Math.abs(c) > Math.abs(s) * 0.8, key = wide ? POSE : `${POSE}${s > 0 ? '_abajo' : '_arriba'}`;
    if (!this.scene.anims.exists(key) || (this.wing && !this.raged)) return;
    const going = this.striking(hero) && hero.anims.isPlaying, same = hero.anims.getName() === key;
    this.held = 0.38;
    if (!going) this.hand = !this.hand;
    this.mirror = wide ? c < 0 : this.hand;
    if (going && same) return;
    hero.play({ key, startFrame: going ? hero.anims.currentFrame!.index - 1 : 0 });
    hero.setScale((HERO_HEIGHT * Demon.SIZE / hero.frame.height) * (spriteConfig('personajes/oscuridad').escala ?? 1));
    hero.anims.timeScale = speed;
  }

  /** Golpe final: encoge las garras mientras sube la cúpula, araña a toda velocidad hacia todos lados y alza las garras para juntar la esfera. */
  rage(hero: Sprite, w: World): void {
    const t = RAGE.time - w.demon, n = RAGE.hits.filter((at) => t >= at - 0.05).length, stage = t >= RAGE.last ? 102 : t >= ORB.from + 0.12 ? 101 : n || 100;
    if (stage === this.raged) return;
    this.raged = stage;
    if (stage >= 100) { this.gather(hero); if (stage === 102) this.scene.cameras.main.shake(700, 0.02, true); return; }
    hero.stop();
    this.strike(hero, [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI, Math.PI / 2, 0, -Math.PI / 2][n % 8], 3);
    this.scene.cameras.main.shake(70, 0.005, true);
  }
  /** De frente, con las dos garras en alto. */
  private gather(hero: Sprite): void {
    const key = `${POSE}_abajo`;
    if (!this.scene.anims.exists(key)) return;
    hero.play(key).stop().setFrame(0);
    hero.setScale((HERO_HEIGHT * Demon.SIZE / hero.frame.height) * (spriteConfig('personajes/oscuridad').escala ?? 1));
    this.held = RAGE.time; this.mirror = false;
  }

  /** Lo levanta un poco del suelo; va después de situar al personaje. */
  pose(hero: Sprite, w: World, dt: number): void {
    this.age += dt;
    this.held -= dt;
    this.wing = w.raging ? 0 : Math.max(0, this.wing - dt);
    const since = RAGE.time - w.demon, rise = w.raging ? Math.min(1, since / 0.3) * Math.min(1, Math.max(0, w.demon) / 0.3) : 0, up = 24 * rise;
    // El poder la agranda mientras dura el golpe final.
    if (w.raging) hero.setScale((HERO_HEIGHT * Demon.SIZE * (1 + 0.45 * rise) / hero.frame.height) * (spriteConfig('personajes/oscuridad').escala ?? 1));
    hero.y -= (4 + 2 * Math.sin(this.age * 3.2)) * Math.min(1, this.age / 0.4) + up + 13 * Math.sin(Math.PI * Math.min(1, this.wing / 0.34));
    // Se inclina hacia donde vuela.
    hero.rotation += ((w.moving && !w.raging ? w.heading.x * (this.wing ? 0.26 : 0.09) : 0) - hero.rotation) * Math.min(1, dt * 11);
    for (this.debt += dt * 26; this.debt >= 1; this.debt--) {
      if (this.v.count > 800) continue;
      const a = rnd(0, TAU);
      if (Math.random() < 0.08) this.feather(w.x + rnd(-60, 60), w.y - rnd(10, 50), rnd(-30, 30));
      else this.v.add(Math.random() < 0.5 ? 'chispa' : 'niebla', w.x + Math.cos(a) * rnd(14, 44), w.y + 14 + Math.sin(a) * 14, { size: rnd(12, 24), life: rnd(0.5, 0.9), frame: Math.floor(rnd(0, 8)), add: a < 3, tint: a < 3 ? 0xff3f8a : 0x2a0f3c, alpha: 0.7, vy: rnd(-95, -40), layer: 'medio', fade: [0.15, 0.6] });
    }
  }

  /** La forma demonio se deshace en motas y plumas que suben desde las alas y el cuerpo. */
  fade(hero: Sprite, w: World, remains: Remains): void {
    hero.setRotation(0);
    for (let i = 0; i < 90; i++) {
      const px = w.x + rnd(-95, 95), py = w.y - rnd(-20, 70), late = rnd(0, 0.75);
      this.v.add(i % 3 ? 'chispa' : 'niebla', px, py, { size: i % 3 ? rnd(8, 18) : rnd(18, 34), life: rnd(0.6, 1.2), delay: late, frame: i % 3 ? undefined : i, add: i % 3 > 0, tint: i % 3 ? (i % 2 ? 0xff5a9a : 0xa060ff) : 0x2a1040, vx: rnd(-34, 34), vy: rnd(-95, -30), fade: [0.12, 0.65], grow: 0.4 });
    }
    for (let i = 0; i < 10; i++) this.feather(w.x + rnd(-80, 80), w.y - rnd(20, 70), rnd(-60, 60), rnd(0, 0.5));
    // Lo que dice, para quien no entienda japonés o juegue sin sonido.
    const t = this.scene.add.text(w.x, w.y - 88, lang() === 'ja' ? 'もう、限界…' : `もう、限界…\n${tr('¡Estoy agotada!')}`, { fontFamily: 'Bahnschrift, "Yu Gothic UI", sans-serif', fontSize: '17px', align: 'center', color: '#ffe3f0', stroke: '#1c0a28', strokeThickness: 5 }).setOrigin(0.5, 1).setDepth(OVER + 3).setAlpha(0);
    remains.add(t, 0.35, 1.9, (k) => t.setAlpha(Math.min(1, k * 9, (1 - k) * 7)));
  }
}
