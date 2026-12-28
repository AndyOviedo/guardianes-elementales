import * as Phaser from 'phaser';
import { ICICLES, helixAt, type Enemy, type Fx, type Input, type World } from '../core/world';
import { CHARACTERS, ELEMENTS, type Element } from '../data/characters';
import { RARITIES } from '../core/gear';
import type { Biome } from '../data/biomes';
import { CELL, DECOR_SCALE, type Prop } from '../core/terrain';
import { FOOT, SLAMS } from '../core/world';
import { keysOf, loadPacks, spares, spriteConfig, unload, type Pack, type Anim, type Pose, type View } from './assets';
import { FxLayer, woven } from './fx';
import { RISE } from './vfx';
import { MONSTERS, SMALL, canvas, drawCharacter, drawGround } from './placeholders';

type Sprite = Phaser.GameObjects.Sprite;
/** Dibujo animado y alto en pantalla de lo que cae al suelo, menos los cofres. */
function dropLook(p: World['pickups'][number], element: string): [key: string, size: number] {
  const tier = p.tier ?? (p.value > 40 ? 2 : p.value > 8 ? 1 : 0);
  switch (p.kind) {
    case 'exp': return [`orbe_${'abc'[tier]}`, [38, 48, 62][tier]];
    case 'vida': return [`pocion3d_${'abc'[p.value]}`, [60, 70, 84][p.value]];
    case 'iman': return ['iman3d', 68];
    case 'bomba': return [`bomba3d_${element}`, 80];
    default: return ['moneda3d', [30, 38, 48][tier]];
  }
}
/** Lo mínimo que se ve de lado a lado. */
const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 800;
/** En un celular tumbado se ve menos alto, para que los personajes no queden diminutos. */
const LOW_SCREEN = 500, LOW_VIEW_HEIGHT = 510;
const HERO_HEIGHT = 88;
/** Segundos en calma antes de recargar, y entre una recarga y la siguiente. */
const RELOAD_AFTER = 1.5, RELOAD_EVERY = 5;
/** Distancia habitual del centro del héroe a sus pies. */
const FEET = 37;
/** Lo que gira alrededor de cada personaje; por defecto, la guadaña. */
const ORBIT: Record<string, string> = { agua: 'giro_agua' };
/** Modelos en 3D que ruedan sobre su eje: dos distintos que se alternan, y su tamaño. */
const ORBIT_3D: Partial<Record<Element, { keys: string[]; size: number }>> = {
  tierra: { keys: ['roca3d_a_tierra', 'roca3d_b_tierra'], size: 88 }, tiempo: { keys: ['engranaje_a_tiempo', 'engranaje_b_tiempo'], size: 80 },
};
/** Gesto de Tiempo con cada habilidad, y segundos mínimos entre dos gestos. */
const GESTURE: Record<string, 'reloj' | 'chasquido'> = { dagas_eternas: 'chasquido', grieta: 'reloj', engranajes: 'reloj' };
const GESTURE_EVERY = 3;
/** Dibujos de los proyectiles grandes de los conjuntos: imagen y tamaño respecto a su radio. */
const BIG = { ola: ['ola_agua', 4.4], tornado: ['tornado_viento', 4.6], daga: ['daga3d_tiempo', 7] } as const;
/** Cuerpo a cuerpo: salta antes de cada puñetazo de su especial. */
const leap = (t: number) => { const n = SLAMS.findIndex((at) => t < at), to = SLAMS[n], from = n > 0 ? SLAMS[n - 1] + 0.1 : 0.08; return n < 0 || t < from ? 0 : Math.sin(((t - from) / (to - from)) * Math.PI) ** 0.8 * (n === 3 ? 130 : 78); };
/** Monstruos que flotan en vez de dar pasos. */
const FLOATERS = new Set(['viento', 'agua', 'fuego', 'fantasma']);
/** Lo que el dibujo recuerda de cada monstruo. */
interface Mood { view: View; seed: number; hurt: number; calm: number }
const GROUND_DEPTH = -1e6, OVER_DEPTH = 1e6;

/** Reutiliza sprites: cada objeto de la simulación conserva el suyo mientras exista. */
class Pool<T extends object> {
  private used = new Map<T, Sprite>();
  private free: Sprite[] = [];
  constructor(private scene: Phaser.Scene) {}

  sync(items: T[], setup: (s: Sprite, item: T) => void, update: (s: Sprite, item: T) => void): void {
    const alive = new Set(items);
    for (const [item, s] of this.used) {
      if (alive.has(item)) continue;
      s.setVisible(false).stop();
      this.free.push(s);
      this.used.delete(item);
    }
    for (const item of items) {
      let s = this.used.get(item);
      if (!s) {
        s = this.free.pop() ?? this.scene.add.sprite(0, 0, 'objetos/exp');
        s.setVisible(true).setOrigin(0.5).setRotation(0).setFlip(false, false).setAlpha(1).clearTint();
        setup(s, item);
        this.used.set(item, s);
      }
      update(s, item);
    }
  }
}

export class GameScene extends Phaser.Scene {
  world?: World;
  paused = false;
  input$: () => Input = () => ({ x: 0, y: 0 });
  onFx: (fx: Fx) => void = () => {};
  onFrame: (dt: number) => void = () => {};
  onReady: () => void = () => {};
  onLoading: (part: number) => void = () => {};

  private ground?: Phaser.GameObjects.TileSprite;
  /** Bioma que se está cargando. */
  private coming?: Biome;
  private biome?: Biome;
  private decorAlpha = 1;
  private decor: Prop[] = [];
  private decorAt = '';
  private moods = new WeakMap<Enemy, Mood>();
  private shadows!: Phaser.GameObjects.Graphics;
  private hero!: Sprite;
  /** Piernas sueltas, bajo el torso, al atacar en marcha. */
  private legs!: Sprite;
  private fxLayer!: FxLayer;
  private orbs = new WeakMap<object, number>();
  private seals: Phaser.GameObjects.Container[] = [];
  private pools!: { enemies: Pool<Enemy>; shots: Pool<object>; pickups: Pool<object>; blades: Pool<object>; embers: Pool<object>; zones: Pool<object>; decor: Pool<Prop> };
  private acting = false;
  private view: View = '_abajo';
  /** Hacia dónde iba la última vez que se movió. */
  private headed: View = '_abajo';
  /** Segundos que le quedan apuntando tras el último disparo. */
  private aiming = 0;
  private strafing = false;
  /** Segundos que le quedan a la pose de dash. */
  private dashing = 0;
  /** Segundos que le quedan al fogonazo, y pasos dados mientras dispara en marcha. */
  private flash = 0;
  private steps = 0;
  /** Segundos que lleva pidiendo otra dirección. */
  private turning = 0;
  private volleys = 0;
  /** Segundos quieto y sin disparar. */
  private rest = 0;
  private blades: object[] = Array.from({ length: 12 }, () => ({}));
  private numbers: Phaser.GameObjects.Text[] = [];
  private nextNumber = 0;

  constructor() { super('juego'); }

  create(): void {
    this.scale.on('resize', this.fit, this);
    loadPacks(this, ['base'], (part) => this.onLoading(part)).then(() => {
      this.addPlaceholders();
      this.onReady();
      // Mientras se elige personaje se van trayendo los monstruos.
      return loadPacks(this, ['enemigos']);
    });
  }

  /** Trae lo que necesita una partida y suelta lo de la anterior. */
  async prepare(world: World): Promise<void> {
    const packs: Pack[] = ['base', 'enemigos', `heroe/${world.element}`, `bioma/${world.biome.id}`];
    const old = spares(packs);
    if (old.length) {
      this.clear();
      unload(this, old);
    }
    await loadPacks(this, packs, (part) => this.onLoading(part));
    this.addPlaceholders();
  }

  private clear(): void {
    this.world = undefined;
    this.tweens.killAll();
    this.children.removeAll(true);
    this.ground = undefined;
  }

  private addPlaceholders(): void {
    const add = (key: string, size: number, draw: (c: CanvasRenderingContext2D) => void) => {
      if (!this.textures.exists(key)) this.textures.addCanvas(key, canvas(size, size, draw));
    };
    for (const e of ELEMENTS) add(`provisional:personajes/${e}`, 128, drawCharacter(e));
    for (const [k, d] of Object.entries(MONSTERS)) add(`provisional:${k}`, 128, d);
    for (const [k, d] of Object.entries(SMALL)) add(k, 64, d);
    add('escenarios/suelo', 512, drawGround);
  }

  start(world: World): void {
    this.clear();
    this.world = world;
    this.paused = false;
    this.biome = this.coming = undefined;
    this.shadows = this.add.graphics().setDepth(GROUND_DEPTH + 5);
    this.fxLayer = new FxLayer(this, this.add.graphics().setDepth(GROUND_DEPTH + 1), CHARACTERS[world.element].color);
    this.acting = false;
    this.view = this.headed = '_abajo';
    this.aiming = this.rest = this.volleys = this.flash = this.steps = this.turning = this.dashing = this.conjuring = this.conjureIn = 0;
    this.pools = { enemies: new Pool(this), shots: new Pool(this), pickups: new Pool(this), blades: new Pool(this), embers: new Pool(this), zones: new Pool(this), decor: new Pool(this) };
    this.enter(world.biome);
    this.decorAlpha = 1;
    this.numbers = Array.from({ length: 48 }, () =>
      this.add.text(0, 0, '', { fontFamily: 'Bahnschrift, "Arial Narrow", sans-serif', fontSize: '22px', color: '#fff', stroke: '#12101c', strokeThickness: 4 })
        .setOrigin(0.5).setDepth(OVER_DEPTH + 1).setVisible(false));
    this.legs = this.add.sprite(0, 0, 'objetos/exp').setVisible(false);
    this.hero = this.add.sprite(0, 0, `provisional:personajes/${world.element}`);
    this.look(this.hero, `personajes/${world.element}`, 'quieto', HERO_HEIGHT);
    this.act(`personajes/${world.element}`, this.anims.exists(`personajes/${world.element}/aparecer`) ? 'aparecer' : 'entrar');
    this.fit();
  }

  /** Entra en un bioma: su suelo aparece poco a poco sobre el anterior. */
  private enter(biome: Biome): void {
    const was = this.biome, old = was && this.ground, own = `escenarios/${biome.id}/suelo`;
    this.biome = biome;
    this.decor = [];
    this.decorAt = '';
    this.decorAlpha = 0;
    this.ground = this.add.tileSprite(0, 0, 100, 100, this.textures.exists(own) ? own : 'escenarios/suelo').setDepth(GROUND_DEPTH + 0.1);
    this.fit();
    if (!old) return;
    old.setDepth(GROUND_DEPTH);
    this.tweens.add({ targets: this.ground.setAlpha(0), alpha: 1, duration: 1400, onComplete: () => {
      old.destroy();
      if (was && was !== this.biome) unload(this, keysOf(`bioma/${was.id}`));
    } });
  }

  /** Trae el bioma nuevo; mientras llega se sigue viendo el anterior. */
  private approach(w: World): void {
    const biome = w.biome;
    if (this.coming === biome) return;
    this.coming = biome;
    loadPacks(this, [`bioma/${biome.id}`]).then(() => { if (this.world === w && w.biome === biome) this.enter(biome); });
  }

  /** Adornos cercanos. Los sólidos tapan a quien pasa por detrás; el resto queda pegado al suelo. */
  private scatter(w: World): void {
    const sheet = `escenarios/${w.biome.id}/adornos`;
    const cx = Math.round(w.x / CELL), cy = Math.round(w.y / CELL), at = `${cx},${cy},${w.view.w}`;
    if (at !== this.decorAt && w.biome === this.biome && this.textures.exists(sheet)) {
      this.decorAt = at;
      const nx = Math.ceil((w.view.w + 130) / CELL) + 1, ny = Math.ceil((w.view.h + 130) / CELL) + 1;
      this.decor = [];
      for (let x = cx - nx; x <= cx + nx; x++) for (let y = cy - ny; y <= cy + ny; y++) {
        const p = w.terrain.prop(x, y);
        if (p) this.decor.push(p);
      }
    }
    const valuable = w.pickups.filter((p) => p.item || p.kind === 'vida' || p.kind === 'iman');
    this.pools.decor.sync(this.decor, (s, d) => {
      s.setTexture(sheet, d.frame).setScale(DECOR_SCALE).setPosition(d.x, d.y).setFlipX(d.flip)
        .setDepth(d.solid ? d.footY - FOOT : GROUND_DEPTH + 0.5).setTint(d.solid ? 0xffffff : 0xc4c4cc);
    }, (s, d) => {
      if (!d.solid) { s.setAlpha(this.decorAlpha); return; }
      this.shadows.fillEllipse(d.x, d.footY + d.ry * 0.4, d.rx * 2.3, d.ry * 2.2, 18);
      // Se transparenta si esconde a quien juega o algo que recoger.
      const top = d.y - s.displayHeight / 2, wide = s.displayWidth / 2;
      const hides = (x: number, y: number) => y < d.footY && y > top - 4 && Math.abs(x - d.x) < wide;
      const goal = hides(w.x, w.y + FOOT) || valuable.some((p) => hides(p.x, p.y)) ? 0.5 : 1;
      s.setAlpha(Math.min(this.decorAlpha, s.alpha + Math.max(-0.08, Math.min(0.08, goal - s.alpha))));
    });
  }

  /** Monstruo con dibujos en cuatro direcciones, golpe y daño. El vaivén da fluidez entre cuadro y cuadro. */
  private beast(s: Sprite, e: Enemy, w: World, dt: number): void {
    const folder = enemyFolder(e), cfg = spriteConfig(folder);
    let m = this.moods.get(e);
    if (!m) this.moods.set(e, m = { view: '', seed: Math.random() * 6.3, hurt: 0, calm: 0 });
    const dx = w.x - e.x, dy = w.y - e.y, upright = m.view === '_abajo' || m.view === '_arriba';
    // Le cuesta un poco cambiar de eje, para que en diagonal no parpadee.
    const side: View = dx < 0 ? '_izquierda' : '';
    m.view = Math.abs(dy) > Math.abs(dx) * (upright ? 0.8 : 1.25) ? (dy > 0 ? '_abajo' : '_arriba') : side;
    m.hurt -= dt;
    m.calm -= dt;
    if (e.flash > 0 && m.calm <= 0) { m.hurt = 0.24; m.calm = 1.1; }
    const pick = (pose: Pose) => [`${folder}/${pose}${m.view}`, `${folder}/${pose}${side}`, `${folder}/${pose}`].find((k) => this.anims.exists(k))!;
    const pose: Pose = e.attack > 0 ? 'atacar' : m.hurt > 0 ? 'herido' : 'caminar';
    s.play(pick(pose), true);
    const still = e.frozen > 0;
    s.anims.timeScale = still ? 0 : w.foePace;
    const k = ((e.r * 2.7) / s.frame.height) * (cfg.escala ?? 1);
    const t = still ? m.seed : w.foeTime * (4 + e.speed * 0.05) + m.seed, floats = FLOATERS.has(e.type.id), walks = pose === 'caminar';
    const hop = floats ? (0.5 + 0.5 * Math.sin(t * 0.6)) * e.r * 0.4 : walks ? Math.abs(Math.sin(t)) * e.r * 0.16 : 0;
    const squash = walks ? Math.cos(t * 2) * 0.03 : 0;
    s.setOrigin(0.5, cfg.pie! / cfg.alto!).setScale(k * (1 + squash), k * (1 - squash)).setRotation(walks ? Math.sin(floats ? t * 0.6 : t) * (e.boss ? 0.025 : 0.05) : 0);
    s.setPosition(e.x, e.y + e.r * 0.85 - hop).setDepth(e.y).setFlipX(pose === 'herido' && dx > 0);
    this.shadows.fillEllipse(e.x, e.y + e.r * 0.85, e.r * (floats ? 1.5 : 1.9), e.r * 0.6, 14);
  }

  private fit(): void {
    if (!this.ground) return;
    // En vertical se aleja la cámara: si no, apenas se vería a los lados.
    const zoom = Math.min(this.scale.height / (innerHeight < LOW_SCREEN ? LOW_VIEW_HEIGHT : VIEW_HEIGHT), this.scale.width / VIEW_WIDTH), tall = this.scale.height / zoom;
    this.cameras.main.setZoom(zoom);
    if (this.world) this.world.view = { w: this.scale.width / zoom / 2, h: tall / 2 };
    this.ground.setSize(this.scale.width / zoom + 1100, tall + 1100);
  }

  /** Pone la animación pedida; si falta, `caminar` de lado, luego `quieto` y por último la figura provisional. */
  private look(s: Sprite, folder: string, anim: Anim, height: number): void {
    const found = [anim, ...(anim === 'habilidad' ? ['atacar', 'quieto'] : ['caminar', 'quieto']), 'caminar'].map((a) => `${folder}/${a}`).find((k) => this.anims.exists(k));
    if (found) {
      if (s === this.hero && s.anims.getName() !== found) s.anims.timeScale = 1;
      s.play(found, true);
    }
    else if (s.texture.key !== `provisional:${folder}`) s.stop().setTexture(`provisional:${folder}`);
    s.setScale((height / s.frame.height) * (spriteConfig(folder).escala ?? 1));
  }

  update(_time: number, ms: number): void {
    const w = this.world;
    if (!w) return;
    const dt = Math.min(ms / 1000, 0.05);
    const running = !this.paused && w.state === 'playing';
    if (running) {
      w.step(dt, this.input$());
      for (const f of w.fx) this.show(f);
      w.fx.length = 0;
    }
    this.draw(w, running ? dt : 0);
    this.onFrame(running ? dt : 0);
  }

  private draw(w: World, dt: number): void {
    this.cameras.main.centerOn(w.x, w.y);
    if (w.biome !== this.biome) this.approach(w);
    this.decorAlpha = Math.min(1, this.decorAlpha + dt / 1.4);
    this.shadows.clear().fillStyle(0x080612, 0.3).fillEllipse(w.x, w.y + FEET - 20, 40, 13, 16);
    this.scatter(w);
    const ground = this.ground!, tw = ground.frame.width, th = ground.frame.height;
    ground.setPosition(Math.round(w.x / tw) * tw, Math.round(w.y / th) * th);

    const folder = `personajes/${w.element}`;
    this.aiming -= dt;
    this.flash -= dt;
    this.dashing -= dt;
    this.rest = w.moving || w.act || this.aiming > 0 || this.playing('herido') ? 0 : this.rest + (this.resting ? 0 : dt);
    this.conjuring -= dt;
    this.conjureIn -= dt;
    if (w.moving) {
      const next = this.viewOf(folder, w.heading.x, w.heading.y);
      this.turning = next === this.headed ? 0 : this.turning + dt;
      // Las dos teclas de una diagonal nunca se sueltan a la vez: espera un instante antes de dejarla.
      if (!/_.+_/.test(this.headed) || /_.+_/.test(next) || this.turning > 0.09) this.headed = next;
    }
    const volley = !!spriteConfig(folder).golpe;
    // Si arranca o se detiene a mitad del disparo, cambia de piernas sin repetir el fogonazo.
    const dashes = this.dashing > 0 && !w.act && this.anims.exists(`${folder}/dash`);
    if (volley && this.aiming > 0 && !dashes && !w.act && w.state !== 'dead' && this.hero.anims.getName().includes('/atacar')) {
      if (w.moving && spriteConfig(folder).pasos) this.stride(w, folder, dt);
      else if (w.moving !== this.strafing) this.swapLegs(folder);
    }
    const busy = this.playing('herido') || (this.resting && !w.moving)
      || (volley ? this.aiming > 0 && this.hero.anims.getName().includes('/atacar') : this.playing('atacar'));
    if (w.state === 'dead') {
      // Una sola vez: al terminar se queda en el último cuadro.
      if (this.anims.exists(`${folder}/morir`)) { if (!/\/morir/.test(this.hero.anims.getName())) this.act(folder, 'morir'); }
      else this.hero.setAngle(-90).setAlpha(0.6);
    } else if (w.act && w.element === 'rayo') {
      this.spinHero(w, folder);
    } else if (w.act && (w.element === 'hielo' || w.element === 'luz' || w.element === 'tiempo')) {
      this.carver(w, folder);
    } else if (w.act) {
      if (!this.acting) this.look(this.hero, folder, 'habilidad', HERO_HEIGHT);
    } else if (dashes) {
      this.view = this.headed;
      this.look(this.hero, folder, this.toward(folder, 'dash', this.view), HERO_HEIGHT);
    } else if (this.conjuring > 0 && this.gesture) {
      this.conjure(w, folder, this.gesture);
    } else if (!busy) {
      // Al soltar la tecla se queda mirando hacia donde iba.
      this.view = this.headed;
      if (w.moving) this.look(this.hero, folder, this.toward(folder, 'caminar', this.view), HERO_HEIGHT);
      else if (this.rest > RELOAD_AFTER && this.anims.exists(`${folder}/${this.toward(folder, 'recargar', this.view)}`)) {
        this.act(folder, this.pastime(folder));
        this.rest = RELOAD_AFTER - RELOAD_EVERY;
      } else this.stand(folder);
    }
    this.acting = !!w.act;
    const bob = this.hero.texture.key.startsWith('provisional') && w.moving ? Math.abs(Math.sin(w.time * 11)) * 5
      // Al disparar en marcha los dibujos no dan pasos: un leve vaivén los sugiere.
      : w.moving && !w.act && this.playing('atacar') && !this.anims.exists(`${folder}/atacar_caminando`) ? Math.abs(Math.sin(w.time * 11)) * 3 : 0;
    this.hero.setPosition(w.x, w.y - 18 - bob - this.lift(folder)).setDepth(w.act ? OVER_DEPTH : w.y);
    if (!w.spin) this.hero.setFlipX((this.view.endsWith('_izquierda') || (this.view !== '' && w.facing < 0)) && !this.fixedView(folder));
    if (w.act && w.element === 'luz') this.hero.y -= RISE * Math.min(1, Math.max(0, w.act.t - 0.3) / 0.3, Math.max(0, w.act.total - w.act.t) / 0.3);
    if (w.act && w.element === 'tierra') this.hero.y -= leap(w.act.t);
    if (w.phantom) this.hero.setPosition(w.phantom.x, w.phantom.y - 18).setFlipX(Math.cos(w.phantom.angle) < 0);
    this.drawLegs(w, folder, dt);
    // Con dibujo de daño no hace falta teñirlo de rojo.
    if (w.grace > 0 && w.state === 'playing' && !this.anims.exists(`${folder}/herido`)) this.hero.setTint(0xff7a7a);
    else this.hero.clearTint();

    this.pools.enemies.sync(w.enemies, (s, e) => this.look(s, enemyFolder(e), 'caminar', e.r * 2.7), (s, e) => {
      if (spriteConfig(enemyFolder(e)).animaciones) this.beast(s, e, w, dt);
      else {
      const hop = s.texture.key.startsWith('provisional') && e.frozen <= 0 ? Math.sin(w.time * 9 + e.maxHp + e.speed) * 3 : 0;
      s.anims.timeScale = e.frozen > 0 ? 0 : 1;
      s.setPosition(e.x, e.y - e.r * 0.4 + hop).setDepth(e.y).setFlipX(e.x > w.x);
      this.shadows.fillEllipse(e.x, e.y + e.r * 0.9, e.r * 1.9, e.r * 0.6, 14);
      }
      if (e.flash > 0) s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else {
        s.setTintMode(Phaser.TintModes.MULTIPLY);
        s.setTint(e.frozen > 0 ? (w.element === 'tierra' ? 0xd8a868 : w.element === 'tiempo' ? 0xc0a0ff : 0x5cc8ff) : e.burnTime > 0 ? (w.element === 'oscuridad' ? 0x9a70c8 : 0xffa07a) : e.chill > 0 ? (w.element === 'agua' ? 0x94c4ff : w.element === 'tiempo' ? 0xdcc8ff : 0xb4e4ff) : e.lord ? 0xffb4ac : 0xffffff);
      }
    });
    this.pools.shots.sync(w.shots, (s, o) => {
      const shot = o as World['shots'][number];
      if (shot.look) {
        const [name, size] = BIG[shot.look];
        s.setTexture(`efectos/${name}`, 0).setScale((size * shot.r) / s.height).setOrigin(0.5, shot.look === 'tornado' ? 0.72 : 0.5).setDepth(OVER_DEPTH - 1).setRotation(shot.look === 'tornado' ? 0 : Math.atan2(shot.vy, shot.vx));
        return;
      }
      const bullet = w.element === 'rayo' && !shot.hostile;
      const key = shot.hostile ? 'efectos/proyectil_enemigo' : shot.cross ? 'efectos/cruz_hielo' : bullet ? (shot.charged ? 'efectos/bala_carga_rayo' : 'efectos/bala_rayo') : shot.by === ICICLES ? 'efectos/carambano_hielo' : w.element === 'tiempo' ? 'efectos/daga3d_tiempo' : `efectos/proyectil_${w.element}`;
      s.setTexture(key, bullet || shot.by === ICICLES || (w.element === 'tiempo' && !shot.hostile) ? 0 : undefined).clearTint().setScale((shot.hostile ? 30 : (shot.by === ICICLES ? 6.4 : shot.cross ? 2.9 : bullet ? 7.2 : w.element === 'tiempo' ? 8 : 3.8) * shot.r) / s.width).setDepth(OVER_DEPTH - 1).setRotation(shot.cross ? 0 : Math.atan2(shot.vy, shot.vx));
      // Las lanzas de luz se estiran con la velocidad.
      if (w.element === 'luz' && !shot.hostile) s.scaleX *= Math.min(1.6, Math.hypot(shot.vx, shot.vy) / 900);
    }, (s, o) => {
      const shot = o as World['shots'][number], h = shot.helix;
      s.setPosition(shot.x, shot.y);
      if (shot.look && shot.look !== 'daga') s.setFrame(Math.floor(w.time * 18) % (shot.look === 'ola' ? 10 : 12)).setAlpha(Math.min(1, shot.life * 5));
      if (shot.by === ICICLES) {
        // Gira sobre su eje, crece al salir y su sombra lo separa del suelo.
        s.setFrame(Math.floor(w.time * 26 + Math.abs(shot.vx)) % 12).setScale((6.4 * shot.r * Math.min(1, 0.35 + (0.85 - shot.life) * 7)) / s.width);
        this.shadows.fillEllipse(shot.x, shot.y + 26, shot.r * (2 + 2.6 * Math.abs(shot.vx) / 620), shot.r * (0.7 + 1.5 * Math.abs(shot.vy) / 620), 12);
      }
      if (w.element === 'tiempo' && !shot.hostile) {
        // La daga gira sobre su filo, con su sombra en el suelo.
        s.setFrame(Math.floor(w.time * 30 + shot.damage + Math.abs(shot.vx)) % 16);
        const lean = Math.abs(shot.vx) / Math.hypot(shot.vx, shot.vy);
        this.shadows.fillEllipse(shot.x, shot.y + 26, shot.r * (1.4 + 3.4 * lean), shot.r * (2 - 1.2 * lean), 12);
      }
      if (w.element !== 'rayo' || shot.hostile) return;
      // Bala de metal que gira sobre su eje y deja sombra en el suelo.
      const at = shot.arm ? woven(shot) : shot;
      s.setPosition(at.x, at.y).setFrame(Math.floor(w.time * 34 + shot.damage + (h?.side ?? 0) * 3) % 16);
      const lean = Math.abs(shot.vx) / Math.hypot(shot.vx, shot.vy);
      this.shadows.fillEllipse(at.x, at.y + 24 + shot.r * 0.4, shot.r * (1.5 + 2 * lean), shot.r * (1.7 - 0.8 * lean), 12);
      if (shot.arm) {
        const z = (at as { z: number }).z;
        s.setScale((5.6 * shot.r * (1 + 0.3 * z)) / s.width).setDepth(OVER_DEPTH + (z > 0 ? 0 : -2));
      }
      if (!h) return;
      // La bala que pasa por delante se ve mayor y tapa a la otra.
      const z = Math.cos(helixAt(h, h.gone).phase) * h.side;
      s.setScale((shot.charged ? 4.3 * shot.r : 42 + 2 * shot.r) * (1 + (shot.charged ? 0.28 : 0.34) * z) / s.width).setDepth(OVER_DEPTH + (z > 0 ? 0 : -2));
      if (shot.charged) return;
      // La del fondo se oscurece, y cada una apunta hacia donde se curva.
      const dim = Math.round(255 - 95 * Math.max(0, -z));
      s.setTint((dim << 16) | (dim << 8) | 255).setRotation(Math.atan2(shot.vy, shot.vx) + Math.atan((z * h.wide * Math.PI * 2 * 0.75) / h.twist));
    });
    this.pools.pickups.sync(w.pickups, (s, o) => {
      const p = o as World['pickups'][number];
      if (p.item) {
        const chest = `objetos/cofre_${RARITIES[p.item.rarity].id}`;
        s.setTexture(this.textures.exists(chest) ? chest : 'objetos/cofre').setScale((74 + p.item.rarity * 5) / s.height).setDepth(GROUND_DEPTH + 2);
        return;
      }
      const [key, size] = dropLook(p, w.element);
      s.setTexture(`efectos/${key}`, 0).setScale(size / s.height).setDepth(GROUND_DEPTH + (p.kind === 'bomba' ? 2.5 : 2));
    }, (s, o) => {
      const p = o as World['pickups'][number];
      if (p.item) { s.setPosition(p.x, p.y); return; }
      // Flota sobre su sombra, gira y, al ir hacia quien juega, se estira y deja un rastro de luz.
      let seed = this.orbs.get(p);
      if (seed === undefined) this.orbs.set(p, seed = Math.random() * 16);
      const t = w.time * 2.6 + seed, lift = p.pulled ? 6 : 6 + 3 * Math.sin(t);
      s.setFrame(Math.floor(w.time * (p.kind === 'moneda' ? 17 : p.kind === 'exp' ? 14 : 11) + seed) % 16).setPosition(p.x, p.y - lift);
      this.shadows.fillEllipse(p.x, p.y + s.displayHeight * 0.26, s.displayWidth * (0.5 - lift * 0.012), s.displayWidth * 0.17, 10);
      if (p.pulled) this.fxLayer.orbTrail(p.x, p.y - lift, s.displayWidth, p.kind === 'exp' ? p.tier ?? 0 : 2);
      if (p.kind === 'bomba') this.fxLayer.fuse(p.x, p.y - lift - 30);
    });
    this.lords(w);

    const points = w.orbitPoints(), solid = ORBIT_3D[w.element];
    this.pools.blades.sync(this.blades.slice(0, points.length), (s, o) => {
      if (solid) { s.setTexture(`efectos/${solid.keys[this.blades.indexOf(o) % 2]}`, 0).setDepth(OVER_DEPTH - 1); return; }
      s.setTexture(`efectos/${ORBIT[w.element] ?? 'guadana'}`).setScale(62 / s.width).setDepth(OVER_DEPTH - 1);
    }, (s, o) => {
      const i = this.blades.indexOf(o), p = points[i];
      if (solid) {
        // Más grande y por delante cuando pasa cerca de quien mira; al fondo, menor y en penumbra.
        const n = s.texture.frameTotal - 1, near = (p.y - w.y) / (Math.hypot(p.x - w.x, p.y - w.y) || 1), dim = Math.round(228 + 27 * near);
        const size = (solid.size * p.reach) / 34 * (1 + 0.15 * near), hover = Math.sin(w.time * 5 + i * 2) * 4;
        s.setFrame(Math.floor(w.time * 20 + i * 5) % n).setPosition(p.x, p.y - 6 + hover).setScale(size / s.width).setDepth(OVER_DEPTH - 1.5 + near * 0.4).setTint((dim << 16) | (dim << 8) | dim);
        this.shadows.fillEllipse(p.x, p.y + size * 0.46, size * (0.66 - hover * 0.01), size * 0.24, 14);
        this.fxLayer.orbiting(p.x, p.y, size, w.element, dt);
        return;
      }
      s.setPosition(p.x, p.y).setRotation(w.time * (w.element === 'agua' ? 1.5 : 14)).setScale((62 * p.reach) / 34 / s.width);
    });
    // Suelo quemado bajo las llamas.
    const ember = `efectos/brasas_${w.element}`;
    this.pools.embers.sync(this.textures.exists(ember) ? w.zones : [], (s, o) => {
      const z = o as World['zones'][number], size = (z.r * 2.5) / s.setTexture(ember).width;
      s.setScale(size, size * 0.72).setPosition(z.x, z.y).setDepth(GROUND_DEPTH + 1.5).setFlip(Math.random() < 0.5, Math.random() < 0.5);
    }, (s, o) => { const z = o as World['zones'][number]; s.setAlpha(0.8 * Math.min(1, z.time / 0.8, (z.total - z.time) / 0.15)); });
    const zone = `efectos/zona_${w.element}`;
    this.pools.zones.sync(this.anims.exists(zone) ? w.zones : [], (s, o) => {
      const z = o as World['zones'][number];
      s.play({ key: zone, startFrame: Math.floor(Math.random() * this.anims.get(zone)!.frames.length) });
      s.setOrigin(0.5, 0.85).setScale((z.r * 1.9) / s.width).setPosition(z.x, z.y + z.r * 0.3).setDepth(GROUND_DEPTH + 3);
    }, (s, o) => { const z = o as World['zones'][number]; s.setAlpha(Math.min(0.85, z.time / 0.5)); });
    this.fxLayer.draw(w, dt);
  }

  /** Gira sobre sí mismo: con sprites de frente y de espalda pasa por todos los lados; si faltan, se voltea. */
  private spinHero(w: World, folder: string): void {
    const pose = (['atacar', 'caminar'] as const).find((p) => this.anims.exists(`${folder}/${p}_arriba`) && this.anims.exists(`${folder}/${p}_abajo`));
    if (pose) this.view = this.viewOf(folder, Math.cos(w.spin), Math.sin(w.spin));
    this.look(this.hero, folder, pose ? this.toward(folder, pose, this.view) : 'atacar', HERO_HEIGHT);
    this.hero.setFlipX(pose ? this.view.endsWith('_izquierda') && !this.fixedView(folder) : Math.cos(w.spin) < 0);
  }

  /** El dibujo de esa dirección o, si falta, el de la derecha (que se voltea hacia la izquierda). */
  private toward(folder: string, pose: Pose, view: View): Anim {
    // En diagonal, si falta el dibujo, vale el de perfil.
    const side: View = view.endsWith('_izquierda') ? '_izquierda' : '';
    // Lo dibujado hacia la derecha sirve volteado para la izquierda.
    const twin = view.replace('_izquierda', '_derecha') as View;
    if (!this.anims.exists(`${folder}/${pose}${view}`) && this.anims.exists(`${folder}/${pose}${twin}`)) return `${pose}${twin}`;
    return this.anims.exists(`${folder}/${pose}${view}`) ? `${pose}${view}` : this.anims.exists(`${folder}/${pose}${side}`) && view.includes('_', 1) ? `${pose}${side}` : pose;
  }

  /** Quieto, mirando hacia donde iba. Si `quieto` solo existe de frente, usa el primer paso de esa dirección. */
  private stand(folder: string): void {
    const own = this.anims.exists(`${folder}/quieto_abajo`), step = this.toward(folder, 'caminar', this.view);
    if (own || this.view === '_abajo' || !this.anims.exists(`${folder}/${step}`)) this.look(this.hero, folder, own ? this.toward(folder, 'quieto', this.view) : 'quieto', HERO_HEIGHT);
    else {
      this.look(this.hero, folder, step, HERO_HEIGHT);
      this.hero.anims.pause(this.hero.anims.currentAnim!.frames[0]);
    }
  }

  /** Animación de una sola vez en la dirección a la que mira. Sin dibujo, no hace nada. */
  private act(folder: string, pose: Pose): void {
    const anim = this.toward(folder, pose, this.view);
    if (!this.anims.exists(`${folder}/${anim}`)) return;
    this.hero.stop();
    this.look(this.hero, folder, anim, HERO_HEIGHT);
  }

  /** Ataca mirando hacia el objetivo. Si ataca más rápido que la animación, la acelera. */
  private aim(angle: number, every: number): void {
    // Mientras hace un gesto, las dagas atacan solas.
    if (this.conjuring > 0) return;
    const folder = `personajes/${this.world!.element}`, perShot = spriteConfig(folder).golpe;
    this.view = this.viewOf(folder, Math.cos(angle), Math.sin(angle));
    if (perShot) {
      this.volleys++;
      this.flash = Math.min(1 / 7, every / 2);
      // Un poco más que la espera entre disparos, para no bajar el arma entre uno y otro.
      this.aiming = Math.min(every * 1.3, 0.45);
      this.fire(folder, true);
      this.hero.anims.timeScale = Math.max(1, perShot / this.hero.anims.frameRate / every);
      return;
    }
    this.act(folder, 'atacar');
    if (!this.playing('atacar')) return;
    // El último cuadro es el reposo: solo se ve cuando deja de atacar.
    const { frames, frameRate } = this.hero.anims.currentAnim!;
    this.hero.anims.timeScale = Math.max(1, (frames.length - 1) / frameRate / every);
  }

  /** Una de las ocho direcciones, o de las cuatro si no hay dibujos en diagonal. */
  private viewOf(folder: string, x: number, y: number): View {
    const h = x < 0 ? '_izquierda' : '', v = y > 0 ? '_abajo' : '_arriba', ax = Math.abs(x), ay = Math.abs(y);
    if (!this.anims.exists(`${folder}/caminar_abajo_derecha`)) return ay > ax * 1.2 ? v : h;
    // Sectores de 45°: tan(22,5°) = 0,414.
    return ay < ax * 0.414 ? h : ax < ay * 0.414 ? v : `${v}${h || '_derecha'}`;
  }

  /** Camina y dispara a la vez: las piernas llevan su propio ritmo, y van al revés si retrocede. */
  private stride(w: World, folder: string, dt: number): void {
    const n = spriteConfig(folder).pasos!, anim = this.toward(folder, 'atacar_caminando', this.view);
    this.strafing = true;
    this.look(this.hero, folder, anim, HERO_HEIGHT);
    const { frames, frameRate } = this.hero.anims.currentAnim!;
    this.steps = (this.steps + dt * frameRate * this.pace(w) + n) % n;
    this.hero.anims.pause(frames[Math.min(n - 1, Math.floor(this.steps)) + (this.flash > 0 ? n : 0)]);
  }

  /** Arranca o se detiene a mitad del ataque: cambia de piernas. Por capas, el golpe sigue por donde iba. */
  private swapLegs(folder: string): void {
    if (!spriteConfig(folder).capas) { this.fire(folder, false); return; }
    const { anims } = this.hero, at = anims.currentFrame!.index - 1, speed = anims.timeScale, going = anims.isPlaying;
    this.fire(folder, false);
    const { frames } = anims.currentAnim!, n = spriteConfig(folder).golpe!;
    if (!going) { anims.pause(frames[at]); return; }
    this.hero.play({ key: anims.getName(), startFrame: at });
    anims.timeScale = speed;
    anims.stopOnFrame(frames[Math.min(at - (at % n) + n, frames.length) - 1]);
  }

  /** Las piernas siguen al torso solo mientras ataca en marcha; al retroceder andan hacia atrás. */
  private drawLegs(w: World, folder: string, dt: number): void {
    const h = this.hero, on = !!spriteConfig(folder).capas && /\/(atacar|reloj|chasquido)_caminando/.test(h.anims.getName());
    this.legs.setVisible(on);
    if (!on) return;
    const key = `${folder}/${this.toward(folder, 'piernas', this.view)}`, { frames, frameRate } = this.anims.get(key)!;
    const n = frames.length;
    this.steps = (this.steps + dt * frameRate * this.pace(w) + n) % n;
    const step = Math.min(n - 1, Math.floor(this.steps));
    // El cuerpo baja al abrir el paso.
    h.y += Math.abs(Math.sin((step / n) * Math.PI * 2)) * 1.5;
    this.legs.setTexture(key, frames[step].textureFrame).setScale(h.scaleX, h.scaleY).setFlipX(h.flipX)
      .setPosition(w.x, w.y - 18 - this.lift(folder)).setDepth(w.y - 0.01);
  }

  /** 1 si avanza hacia donde mira, -1 si retrocede. */
  private pace(w: World): number {
    const vx = this.view === '' || this.view.endsWith('_derecha') ? 1 : this.view.endsWith('_izquierda') ? -1 : 0;
    const vy = this.view.startsWith('_abajo') ? 1 : this.view.startsWith('_arriba') ? -1 : 0;
    return vx * w.heading.x + vy * w.heading.y < -0.1 ? -1 : 1;
  }

  /** Lo que hay que subir el dibujo para que pise en el mismo sitio que los demás. */
  private lift(folder: string): number {
    const { pie, alto } = spriteConfig(folder), h = this.hero;
    return pie && h.texture.key.startsWith(folder) ? (pie / alto! - 0.5) * h.frame.height * h.scaleY - FEET : 0;
  }

  /** Dibuja el disparo actual, quieto o en marcha, y se queda en su último cuadro. */
  private fire(folder: string, flash: boolean): void {
    const n = spriteConfig(folder).golpe!;
    this.strafing = this.world!.moving;
    this.act(folder, this.strafing && this.anims.exists(`${folder}/${this.toward(folder, 'atacar_caminando', this.view)}`) ? 'atacar_caminando' : 'atacar');
    const { frames } = this.hero.anims.currentAnim!;
    const first = (this.volleys * n) % frames.length, last = frames[Math.min(first + n, frames.length) - 1];
    if (!flash) { this.hero.anims.pause(last); return; }
    this.hero.play({ key: this.hero.anims.getName(), startFrame: first });
    this.hero.anims.stopOnFrame(last);
  }

  /** Está en una pose de espera, que se corta al moverse o atacar. */
  private get resting(): boolean { return this.hero.anims.isPlaying && /\/(recargar|gesto_|entrar|aparecer)/.test(this.hero.anims.getName()); }

  /** Lo que hace para entretenerse: recargar, aburrirse o alguno de sus gestos. */
  private pastime(folder: string): Pose {
    const all = (['gesto_grieta', 'gesto_galleta', 'recargar', 'gesto_capucha'] as const).filter((p) => this.anims.exists(`${folder}/${p}`));
    return all[this.idles++ % all.length];
  }
  private idles = 0;

  /** Saca el reloj o chasquea los dedos. En marcha es solo el torso, sobre las piernas que caminan. */
  private gesture?: 'reloj' | 'chasquido';
  private conjuring = 0;
  private conjureIn = 0;
  private conjure(w: World, folder: string, pose: 'reloj' | 'chasquido'): void {
    this.view = '_abajo';
    const { anims } = this.hero, key = `${folder}/${w.moving ? `${pose}_caminando` : pose}`, was = anims.getName();
    if (was === key) return;
    const at = was.startsWith(`${folder}/${pose}`) ? anims.currentFrame!.index - 1 : 0;
    this.look(this.hero, folder, w.moving ? `${pose}_caminando` : pose, HERO_HEIGHT);
    this.hero.play({ key, startFrame: at });
  }

  private playing(pose: Pose): boolean {
    return this.hero.anims.isPlaying && this.hero.anims.getName().includes(`/${pose}`);
  }

  /** La derrota tiene dibujo propio: hay que dejar verla antes del resultado. */
  get fallMs(): number {
    return this.world && this.anims.exists(`personajes/${this.world.element}/morir`) ? 1500 : 0;
  }

  /** Vistas que no se voltean: de frente, de espalda y las que tienen su propia izquierda. */
  private fixedView(folder: string): boolean {
    const name = this.hero.anims.getName();
    if (/\/(reloj|chasquido|gesto_|aparecer|invocar)/.test(name)) return true;
    if (name.endsWith('_derecha') && this.view.endsWith('_izquierda')) return false;
    return /_(abajo|arriba|izquierda|derecha)$/.test(name) || this.anims.exists(`${name}_izquierda`) || (name === `${folder}/quieto` && this.anims.exists(`${folder}/caminar_abajo`));
  }

  private show(f: Fx): void {
    this.fxLayer.add(f, this.world!);
    this.onFx(f);
    const cam = this.cameras.main;
    if (f.t === 'attack' && this.world) {
      if (!this.playing('herido') && !(this.dashing > 0 && this.anims.exists(`personajes/${this.world.element}/dash`))) this.aim(f.angle, f.every);
    } else if (f.t === 'cast' && this.world) {
      const pose = GESTURE[f.id], folder = `personajes/${this.world.element}`, anim = this.anims.get(`${folder}/${pose}`);
      if (!anim || this.conjureIn > 0 || this.dashing > 0 || this.world.act || this.playing('herido') || this.playing('aparecer')) return;
      this.gesture = pose;
      this.conjuring = anim.frames.length / anim.frameRate;
      this.conjureIn = GESTURE_EVERY;
    } else if (f.t === 'hit') this.number(f);
    else if (f.t === 'dash') { this.dashing = 0.1; this.conjuring = 0; this.ghost(f); }
    else if (f.t === 'special') { if (['hielo', 'luz', 'tierra', 'tiempo'].includes(this.world?.element ?? '')) cam.shake(220, 0.005); else cam.shake(f.life * 800, 0.008); }
    else if (f.t === 'slam') cam.shake(f.n === 3 ? 520 : 200, f.n === 3 ? 0.016 : 0.011, true);
    else if (f.t === 'rift') cam.shake(60, 0.004, true);
    else if (f.t === 'cut') cam.shake(70, 0.004);
    else if (f.t === 'edge') cam.shake(95, 0.0085, true);
    else if (f.t === 'daggers') cam.shake(260, 0.014);
    else if (f.t === 'shatter' || f.t === 'finale') cam.shake(480, 0.012);
    else if (f.t === 'hurt') {
      this.conjuring = 0;
      cam.shake(f.grave ? 180 : 110, f.grave ? 0.008 : 0.004);
      if (this.world) this.act(`personajes/${this.world.element}`, this.anims.exists(`personajes/${this.world.element}/herido_grave`) && f.grave ? 'herido_grave' : 'herido');
    }
    else if (f.t === 'bomb') cam.shake(f.evolved ? 480 : 200, f.evolved ? 0.013 : 0.007);
    else if (f.t === 'boss' || f.t === 'bossDown') cam.shake(350, 0.007);
    else if (f.t === 'death') this.corpse(f.enemy);
  }

  /** Hielo y Luz cruzan la pantalla dejando copias de sí mismas y vuelven al centro para el golpe final. */
  private carver(w: World, folder: string): void {
    const p = w.phantom, running = this.hero.anims.getName() === `${folder}/dash`;
    if (p && w.element === 'tiempo') {
      // Aparece ya cortando en cada grieta.
      if (p.leg !== this.leg) { this.ghost({ x: this.hero.x, y: this.hero.y + 18 + this.lift(folder) }, 520); this.hero.stop(); this.look(this.hero, folder, 'atacar', HERO_HEIGHT * 1.3); }
      this.leg = p.leg;
      this.shadows.clear();
    } else if (p) {
      this.look(this.hero, folder, 'dash', HERO_HEIGHT * 1.25);
      // Se inclina con la carrera, sin llegar a ponerse cabeza abajo.
      const right = Math.cos(p.angle) >= 0, tilt = Math.asin(Math.sin(p.angle));
      // En el dibujo de Luz la lanza ya apunta hacia abajo: se endereza para que vaya por delante.
      this.hero.setRotation(w.element === 'luz' ? (right ? tilt - 0.42 : -tilt + 0.42) * 0.8 : (right ? tilt : -tilt) * 0.7);
      this.shadows.clear();
      this.ghost({ x: p.x, y: p.y }, 380);
    } else if (running || !this.acting || this.leg >= 0) {
      this.leg = -1;
      this.hero.setRotation(0);
      this.look(this.hero, folder, w.element !== 'hielo' && this.anims.exists(`${folder}/invocar`) ? 'invocar' : 'habilidad', HERO_HEIGHT * (w.element === 'hielo' ? 1 : 1.25));
    }
  }

  /** Última grieta en la que apareció Tiempo. */
  private leg = -1;

  /** Estela que deja el dash. */
  private ghost(f: { x: number; y: number }, fade = 260): void {
    const h = this.hero, color = CHARACTERS[this.world!.element].color;
    const s = this.add.sprite(f.x, f.y - 18 - this.lift(`personajes/${this.world!.element}`), h.texture.key, h.frame.name).setScale(h.scaleX, h.scaleY).setFlipX(h.flipX).setRotation(h.rotation).setDepth(this.world!.phantom ? OVER_DEPTH - 1 : GROUND_DEPTH + 4);
    s.setTint(color).setTintMode(Phaser.TintModes.FILL).setAlpha(0.45);
    this.tweens.add({ targets: s, alpha: 0, duration: fade, onComplete: () => s.destroy() });
  }

  private corpse(e: Enemy): void {
    const folder = enemyFolder(e);
    if (!this.anims.exists(`${folder}/morir`)) return;
    const cfg = spriteConfig(folder), right = e.x > (this.world?.x ?? 0);
    const s = this.add.sprite(e.x, e.y - e.r * 0.4, 'objetos/exp').setDepth(e.y).setFlipX(cfg.animaciones ? !right : right);
    if (cfg.animaciones) s.setOrigin(0.5, cfg.pie! / cfg.alto!).setY(e.y + e.r * 0.85);
    this.look(s, folder, 'morir', e.r * 2.7);
    s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  }

  /** Círculo mágico que gira en el suelo bajo cada jefe de dominio. */
  private lords(w: World): void {
    const list = w.enemies.filter((e) => e.lord);
    while (this.seals.length < list.length) {
      const seal = this.add.sprite(0, 0, 'efectos/dominio');
      this.seals.push(this.add.container(0, 0, [seal]).setDepth(GROUND_DEPTH + 3));
    }
    this.seals.forEach((c, i) => {
      const e = list[i], seal = c.first as Sprite;
      if (!c.setVisible(!!e).visible) return;
      const size = e.r * 5.4 * (1 + 0.04 * Math.sin(w.time * 3));
      c.setPosition(e.x, e.y + e.r * 0.8).setScale(1, 0.5).setAlpha(0.8 + 0.2 * Math.sin(w.time * 5));
      if (seal.texture.key !== 'efectos/dominio' || seal.frame.width < 40) seal.setTexture('efectos/dominio');
      seal.setDisplaySize(size, size).setRotation(w.time * 0.7);
    });
  }

  private number(f: Extract<Fx, { t: 'hit' }>): void {
    const t = this.numbers[this.nextNumber];
    // Con todos los números ocupados, solo los críticos quitan el sitio a otro.
    if (t.visible && !f.crit) return;
    this.nextNumber = (this.nextNumber + 1) % this.numbers.length;
    this.tweens.killTweensOf(t);
    t.setText(String(Math.round(f.damage))).setColor(f.crit ? '#ffd84a' : '#ffffff').setScale(f.crit ? 1.35 : 0.8);
    t.setPosition(f.x + (Math.random() - 0.5) * 24, f.y).setAlpha(1).setVisible(true);
    this.tweens.add({ targets: t, y: f.y - 34, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => t.setVisible(false) });
  }
}

const enemyFolder = (e: Enemy) => `${e.boss ? 'jefes' : 'monstruos'}/${e.type.id}`;
