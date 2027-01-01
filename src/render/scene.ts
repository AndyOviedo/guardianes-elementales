import * as Phaser from 'phaser';
import { styleOf } from '../core/jefes';
import { Warnings } from './avisos';
import { ICICLES, LINGER, helixAt, type Enemy, type Fx, type Input, type World } from '../core/world';
import { CHARACTERS, ELEMENTS, type Element } from '../data/characters';
import { RARITIES, XG } from '../core/gear';
import type { Biome } from '../data/biomes';
import { CELL, DECOR_SCALE, type Prop } from '../core/terrain';
import { tr, lang } from '../i18n/idioma';
import { COUNT, LIGHT, DEMON, FOOT, FREEZE_AT, SLAMS, TOSS } from '../core/world';
import { Demon, Remains } from './demonio';
import { Empress } from './emperatriz';
import { HERO_HEIGHT, keysOf, loadPacks, sizeOf, spares, spriteConfig, unload, type Pack, type Anim, type Pose, type View } from './assets';
import { FxLayer, woven } from './fx';
import { DAGGER, RISE, hue } from './vfx';
import { FLOAT, aloft } from './tres';
import { isTrio } from './tres';
import { MONSTERS, SMALL, canvas, drawCharacter, drawGround } from './placeholders';
import { StoryWorld } from '../story/world';
import { StoryLayer, prepareStory } from './story';
import { measureFrame, restartPace } from './quality';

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
/** Segundos en calma antes de recargar, y entre una recarga y la siguiente. */
const RELOAD_AFTER = 1.5, RELOAD_EVERY = 5;
/** Distancia habitual del centro del héroe a sus pies. */
const FEET = 37;
/** Guadaña de la Danza de guadañas: la normal y la de cada evolución. */
const SCYTHES = ['a', 'b', 'c', 'd'].map((k) => `guadana3d_${k}_oscuridad`);
/** Modelos en 3D que ruedan sobre su eje: dos distintos que se alternan, y su tamaño. */
const ORBIT_3D: Partial<Record<Element, { keys: string[]; size: number }>> = {
  oscuridad: { keys: SCYTHES, size: 128 }, agua: { keys: ['burbuja3d_agua'], size: 80 },
  tierra: { keys: ['roca3d_a_tierra', 'roca3d_b_tierra'], size: 88 }, tiempo: { keys: ['engranaje_a_tiempo', 'engranaje_b_tiempo'], size: 64 },
  metal: { keys: ['placa3d_a_metal', 'placa3d_b_metal'], size: 62 }, astral: { keys: ['planeta3d_a_astral', 'planeta3d_b_astral', 'planeta3d_c_astral'], size: 62 },
};
/** Gesto de Tiempo con cada habilidad, y segundos mínimos entre dos gestos. */
const GESTURE: Record<string, 'reloj' | 'chasquido'> = { dagas_eternas: 'chasquido', grieta: 'reloj', engranajes: 'reloj' };
const GESTURE_EVERY = 3;
/** Segundos sin moverse, aunque siga atacando, para que haga uno de sus gestos al azar. */
const IDLE_AFTER = 60;
/** Dibujos de los proyectiles grandes de los conjuntos: imagen y tamaño respecto a su radio. */
const BIG = { ola: ['ola_agua', 4.4], tornado: ['tornado_viento', 4.6], daga: ['daga3d_tiempo', DAGGER.set], iman: ['esfera_metal', 2.9], astro: ['estrella3d_astral', 5.2] } as const;
/** Proyectiles en 3D de Metal, Flora y Astral: dibujo y tamaño respecto a su radio. */
const BOLT = { metal: ['proyectil3d_metal', 6], flora: ['hoja3d_flora', 3.1], astral: ['estrella3d_astral', 5.2], back: ['esquirla3d_metal', 3.3] } as const;
/** Cuadro de `golpear`: agachado tras el golpe anterior, sube los brazos, los sostiene en alto y los deja caer. */
const poundAt = (t: number): { frame: number; held: number } => {
  const n = SLAMS.findIndex((at) => t < at), at = SLAMS[n], from = n < 0 ? SLAMS[SLAMS.length - 1] : n ? SLAMS[n - 1] : -1, since = t - from;
  if (n < 0 || (n && since < 0.22)) return { frame: 11 + Math.min(2, Math.floor(since / 0.08)), held: 0 };
  if (t > at - 0.09) return { frame: t > at - 0.045 ? 10 : 9, held: 0 };
  const start = n ? from + 0.22 : 0, rise = Math.min(1, (t - start) / Math.min(0.42, at - 0.09 - start));
  return { frame: Math.round(8 * Math.sin((rise * Math.PI) / 2)), held: rise < 1 ? 0 : n === SLAMS.length - 1 ? 1 : 0.4 };
};
/** Las ocho vistas en orden de giro, y lo que tarda en pasar de una a la vecina. */
const RING: View[] = ['', '_abajo_derecha', '_abajo', '_abajo_izquierda', '_izquierda', '_arriba_izquierda', '_arriba', '_arriba_derecha'];
const TURN = 0.034, BLEND = 0.1;
/** Monstruos que flotan en vez de dar pasos. */
const FLOATERS = new Set(['viento', 'agua', 'fuego', 'fantasma', 'serafin', 'senor_viento']);
/** Lo que el dibujo recuerda de cada monstruo. */
interface Mood { view: View; seed: number; hurt: number; calm: number }
const GROUND_DEPTH = -1e6, OVER_DEPTH = 1e6;

/** Reutiliza sprites: cada objeto de la simulación conserva el suyo mientras exista. */
class Pool<T extends object> {
  private used = new Map<T, Sprite>();
  private free: Sprite[] = [];
  constructor(private scene: Phaser.Scene) {}

  of(item: T): Sprite | undefined { return this.used.get(item); }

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
  /** El modo automático acaba de bajar la calidad. */
  onLighter: () => void = () => {};
  onLoading: (part: number) => void = () => {};

  private ground?: Phaser.GameObjects.TileSprite;
  private story?: StoryLayer;
  private warnings?: Warnings;
  private warned = new Set<string>();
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
  private pools!: { enemies: Pool<Enemy>; shots: Pool<object>; pickups: Pool<object>; blades: Pool<object>; embers: Pool<object>; zones: Pool<object>; dials: Pool<Enemy>; crusts: Pool<Enemy>; seals: Pool<object>; beams: Pool<object>; cores: Pool<object>; decor: Pool<Prop> };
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
  /** Segundos que lleva pidiendo otra dirección, la que pide, y lo que falta para girar otro paso. */
  private turning = 0;
  private goal: View = '_abajo';
  private turnIn = 0;
  /** Último cuadro de la postura anterior: se funde con la nueva para que no haya saltos. */
  private blend?: Sprite;
  private before = { anim: '', key: '', frame: '' as string | number, w: 1, h: 1, flip: false };
  private tossed?: Sprite;
  private demon?: Demon;
  private empress?: Empress;
  private remains = new Remains();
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
    const packs: Pack[] = ['base', 'enemigos', `jefe/${world.nextBoss.id}`, `heroe/${world.element}`, `bioma/${world.biome.id}`, ...(world instanceof StoryWorld && world.stormy ? ['tormenta' as const] : [])];
    const old = spares(packs);
    if (old.length) {
      this.clear();
      unload(this, old);
    }
    await loadPacks(this, packs, (part) => this.onLoading(part));
    this.addPlaceholders();
    if (world instanceof StoryWorld) await prepareStory(this, world.zone, world.extras);
  }

  private clear(): void {
    this.world = undefined;
    this.tweens.killAll();
    this.children.removeAll(true);
    this.ground = undefined;
    this.story = undefined;
    this.warnings = undefined; this.warned.clear();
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
    restartPace();
    this.world = world;
    this.bossIds = new Set([world.nextBoss.id]);
    this.paused = false;
    this.biome = this.coming = undefined;
    this.shadows = this.add.graphics().setDepth(GROUND_DEPTH + 5);
    this.fxLayer = new FxLayer(this, this.add.graphics().setDepth(GROUND_DEPTH + 1), CHARACTERS[world.element].color);
    this.acting = false;
    this.view = this.headed = this.goal = '_abajo';
    this.blend = this.tossed = this.demon = this.empress = undefined;
    this.before.anim = '';
    this.remains = new Remains();
    this.aiming = this.rest = this.volleys = this.flash = this.steps = this.turning = this.dashing = this.conjuring = this.conjureIn = this.still = 0;
    this.pools = { enemies: new Pool(this), shots: new Pool(this), pickups: new Pool(this), blades: new Pool(this), embers: new Pool(this), zones: new Pool(this), dials: new Pool(this), crusts: new Pool(this), seals: new Pool(this), beams: new Pool(this), cores: new Pool(this), decor: new Pool(this) };
    this.enter(world.biome);
    if (world instanceof StoryWorld) this.story = new StoryLayer(this, world);
    this.warnings = new Warnings(this, GROUND_DEPTH, OVER_DEPTH);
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
    const anim = pick(pose);
    // Su hoja aún se está descargando: queda la figura provisional hasta que llegue.
    if (!anim) { this.look(s, folder, 'caminar', e.r * 2.7); s.setPosition(e.x, e.y).setDepth(e.y); return; }
    s.play(anim, true);
    const still = e.frozen > 0;
    s.anims.timeScale = still ? 0 : w.foePace * (e.slowed > 0 ? LINGER.pace : 1);
    const k = ((e.r * 2.7) / s.frame.height) * (cfg.escala ?? 1);
    const t = still ? m.seed : w.foeTime * (4 + e.speed * 0.05) + m.seed, floats = FLOATERS.has(e.type.id), walks = pose === 'caminar' && e.type.id !== 'nido';
    const hop = floats ? (0.5 + 0.5 * Math.sin(t * 0.6)) * e.r * 0.4 : walks ? Math.abs(Math.sin(t)) * e.r * 0.16 : 0;
    const squash = walks ? Math.cos(t * 2) * 0.03 : 0;
    s.setOrigin(0.5, cfg.pie! / cfg.alto!).setScale(k * (1 + squash), k * (1 - squash)).setRotation(walks ? Math.sin(floats ? t * 0.6 : t) * (e.boss ? 0.025 : 0.05) : 0);
    const lift = e.mind?.lift ?? 0;
    s.setPosition(e.x, e.y + e.r * 0.85 - hop - lift).setDepth(e.y + lift).setFlipX(pose === 'herido' && dx > 0);
    const far = 1 - lift / 420;
    this.shadows.fillEllipse(e.x, e.y + e.r * 0.85, e.r * (floats ? 1.5 : 1.9) * far, e.r * 0.6 * far, 14);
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

  /** Jefes con sus dibujos en memoria. */
  private bossIds = new Set<string>();
  /** Trae los dibujos del jefe que viene con dos minutos de margen y suelta los de quienes ya cayeron. */
  private herald(w: World): void {
    const coming = w.nextBoss.id, here = w.enemies.filter((e) => e.boss).map((e) => e.type.id);
    for (const id of [coming, ...here]) if (!this.bossIds.has(id)) { this.bossIds.add(id); void loadPacks(this, [`jefe/${id}`]); }
    if (this.bossIds.size < 4) return;
    for (const id of this.bossIds) if (id !== coming && !here.includes(id) && this.release(`jefes/${id}/cuadros`)) { this.bossIds.delete(id); unload(this, keysOf(`jefe/${id}`)); }
  }

  /** Deja libre una hoja para poder soltarla. No puede si aún se ve, por ejemplo mientras el jefe cae. */
  private release(texture: string): boolean {
    const users = this.children.list.filter((o): o is Sprite => (o as Sprite).texture?.key === texture);
    if (users.some((s) => s.visible)) return false;
    // Los sprites guardados para otro monstruo no pueden quedarse con un dibujo que ya no existe.
    for (const s of users) s.stop().setTexture('objetos/exp');
    return true;
  }

  update(_time: number, ms: number): void {
    const w = this.world;
    // Sin partida también avisa: así se apagan el ambiente y el clima del mapa que se acaba de dejar.
    if (!w) { this.onFrame(0); return; }
    const dt = Math.min(ms / 1000, 0.05);
    const running = !this.paused && w.state === 'playing';
    if (running) {
      w.step(dt, this.input$());
      for (const f of w.fx) this.show(f);
      w.fx.length = 0;
    }
    this.herald(w);
    // Los menús y las viñetas tapan la partida: ahí no se mide.
    if (running && measureFrame(ms)) this.onLighter();
    this.draw(w, running ? dt : 0, dt);
    this.onFrame(running ? dt : 0);
  }

  private draw(w: World, dt: number, real: number): void {
    // Se parte cada vez de la medida sin igualar. Si un ataque acaba de cambiar la postura, ya lo está.
    if (this.hero.scaleY === this.levelled) this.hero.setScale(this.hero.scaleX / this.grown, this.hero.scaleY / this.grown);
    this.cameras.main.centerOn(w.x, w.y);
    if (w.biome !== this.biome) this.approach(w);
    this.decorAlpha = Math.min(1, this.decorAlpha + dt / 1.4);
    this.shadows.clear().fillStyle(0x080612, 0.3).fillEllipse(w.x, w.y + FEET - 20, 40, 13, 16);
    this.scatter(w);
    this.story?.update(this.shadows, real);
    const ground = this.ground!, tw = ground.frame.width, th = ground.frame.height;
    ground.setPosition(Math.round(w.x / tw) * tw, Math.round(w.y / th) * th);

    const folder = `personajes/${w.element}`;
    this.aiming -= dt;
    this.flash -= dt;
    this.dashing -= dt;
    const dodging = this.dashing > 0;
    this.rest = w.moving || w.act || this.aiming > 0 || this.playing('herido') ? 0 : this.rest + (this.resting ? 0 : dt);
    this.conjuring -= dt;
    this.conjureIn -= dt;
    this.still = w.moving || w.act || dodging ? 0 : this.still + dt;
    if (this.still > IDLE_AFTER && this.gestures(folder).length && w.state !== 'dead' && !this.playing('herido') && this.conjuring <= 0) this.idle(folder);
    if (w.moving) {
      const next = this.viewOf(folder, w.heading.x, w.heading.y);
      this.turning = next === this.goal ? 0 : this.turning + dt;
      // Las dos teclas de una diagonal nunca se sueltan a la vez: espera un instante antes de dejarla.
      if (!/_.+_/.test(this.goal) || /_.+_/.test(next) || this.turning > 0.09) this.goal = next;
    }
    this.turn(folder, dt);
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
    } else if (this.changed(w, folder)) {
      // La forma demonio y el agotamiento tienen sus propias poses.
    } else if (w.blitzing) {
      this.blitz(w, folder);
    } else if (w.act && w.element === 'tierra') {
      this.view = '_abajo';
      this.look(this.hero, folder, 'golpear', HERO_HEIGHT * 1.3);
      const { anims } = this.hero;
      if (anims.getName().endsWith('/golpear')) anims.pause(anims.currentAnim!.frames[poundAt(w.act.t).frame]);
    } else if (w.act && w.element === 'rayo') {
      this.spinHero(w, folder);
    } else if (w.act && (w.element === 'hielo' || w.element === 'luz' || w.element === 'tiempo')) {
      this.carver(w, folder);
    } else if (w.act) {
      if (!this.acting) this.look(this.hero, folder, 'habilidad', HERO_HEIGHT);
    } else if (dashes) {
      this.view = this.headed;
      this.look(this.hero, folder, this.toward(folder, 'dash', this.view), HERO_HEIGHT);
    } else if (w.count !== undefined && w.count > COUNT.at[2] - 0.12) {
      this.conjure(w, folder, 'chasquido');
    } else if (this.conjuring > 0 && this.gesture) {
      this.conjure(w, folder, this.gesture);
    } else if (!busy) {
      // Al soltar la tecla se queda mirando hacia donde iba.
      this.view = this.headed;
      if (w.moving) this.look(this.hero, folder, this.toward(folder, 'caminar', this.view), HERO_HEIGHT);
      else if (this.rest > RELOAD_AFTER && !this.gestures(folder).length && this.anims.exists(`${folder}/${this.toward(folder, 'recargar', this.view)}`)) {
        this.act(folder, 'recargar');
        this.rest = RELOAD_AFTER - RELOAD_EVERY;
      } else this.stand(folder);
    }
    this.acting = !!w.act;
    const bob = this.hero.texture.key.startsWith('provisional') && w.moving ? Math.abs(Math.sin(w.time * 11)) * 5
      // Al disparar en marcha los dibujos no dan pasos: un leve vaivén los sugiere.
      : w.moving && !w.act && this.playing('atacar') && !this.anims.exists(`${folder}/atacar_caminando`) ? Math.abs(Math.sin(w.time * 11)) * 3 : 0;
    this.hero.setPosition(w.x, w.y - 18 - bob - this.lift(folder)).setDepth(w.act || w.demon > 0 || w.blitzing || w.element === 'flora' || w.element === 'metal' ? OVER_DEPTH : w.y);
    if (!w.spin) this.hero.setFlipX((this.view.endsWith('_izquierda') || (this.view !== '' && w.facing < 0)) && !this.fixedView(folder));
    if (w.act && w.element === 'luz') this.hero.y -= RISE * Math.min(1, Math.max(0, w.act.t - 0.3) / 0.3, Math.max(0, w.act.total - w.act.t) / 0.3);
    if (w.act && w.element === 'astral') this.hero.y -= aloft(w.act.t, w.act.total) * (FLOAT + 5 * Math.sin(w.act.t * 3));
    // Reúne fuerza con los puños en alto: tiembla más antes del último golpe.
    if (w.act && w.element === 'tierra') this.hero.x += Math.sin(w.time * 70) * 2.4 * poundAt(w.act.t).held;
    if (w.phantom) this.hero.setPosition(w.phantom.x, w.phantom.y - 18).setFlipX(Math.cos(w.phantom.angle) < 0);
    // Sus dibujos miran a la derecha; de frente y de espaldas alterna la mano que golpea.
    if (/\/(demonio|transformar|volver)/.test(this.hero.anims.getName())) this.hero.setFlipX(this.demon?.striking(this.hero) ? this.demon.mirror : this.view.endsWith('_izquierda'));
    this.demon?.pose(this.hero, w, dt);
    this.timeless(w, folder);
    this.level(dt);
    this.drawLegs(w, folder, dt);
    this.throwing(w, folder);
    if (w.frost > 0) (this.empress ??= new Empress(this.fxLayer.v, this.hero, w)).pose(this.hero, this.legs, w, this.view, dt);
    this.melt(w, dt);
    this.remains.update(dt);
    // Con dibujo de daño no hace falta teñirlo de rojo.
    if (w.grace > 0 && w.state === 'playing' && (w.demon > 0 || !this.anims.exists(`${folder}/herido`))) this.hero.setTint(0xff7a7a);
    else this.hero.clearTint();

    this.pools.enemies.sync(w.enemies, (s, e) => this.look(s, enemyFolder(e), 'caminar', e.r * 2.7), (s, e) => {
      if (spriteConfig(enemyFolder(e)).animaciones) this.beast(s, e, w, dt);
      else {
      const hop = s.texture.key.startsWith('provisional') && e.frozen <= 0 ? Math.sin(w.time * 9 + e.maxHp + e.speed) * 3 : 0;
      s.anims.timeScale = e.frozen > 0 ? 0 : w.stasis || w.gravity ? w.foePace : e.slowed > 0 ? LINGER.pace : 1;
      s.setPosition(e.x, e.y - e.r * 0.4 + hop).setDepth(e.y).setFlipX(e.x > w.x);
      this.shadows.fillEllipse(e.x, e.y + e.r * 0.9, e.r * 1.9, e.r * 0.6, 14);
      }
      // En la Danza de garras los golpes van tan seguidos que se quedarían en blanco: parpadean.
      if (e.flash > 0 && !(w.raging && Math.sin(w.time * 40 + e.x) < 0.55)) s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else {
        s.setTintMode(Phaser.TintModes.MULTIPLY);
        s.setTint(e.frozen > 0 ? (w.element === 'tierra' ? 0xd8a868 : w.element === 'tiempo' ? 0xc0a0ff : w.element === 'flora' ? 0x9ade58 : 0x5cc8ff) : w.stasis ? 0x9d86e6 : w.gravity ? 0x9a80f0 : e.slowed > 0 ? 0xb48cff : e.burnTime > 0 ? (w.element === 'oscuridad' ? 0x9a70c8 : 0xffa07a) : e.chill > 0 ? (w.element === 'agua' ? 0x94c4ff : w.element === 'tiempo' || w.element === 'astral' ? 0xdcc8ff : 0xb4e4ff) : 0xffffff);
      }
    });
    // Costra de hielo: le crece a quien pisa el halo de Ventisca y lo encierra al congelarse.
    this.pools.crusts.sync(w.element === 'hielo' ? w.enemies.filter((e) => e.iced > 0 || e.frozen > 0) : [], (s) => { s.setTexture('efectos/cristal_hielo').setOrigin(0.5, 0.86); }, (s, e) => {
      const full = e.frozen > 0, size = e.r * (full ? 3.4 : 2.8);
      s.setFrame(full ? 5 : Math.min(4, 1 + Math.floor((e.chill / FREEZE_AT) * 4))).setPosition(e.x, e.y + e.r * 0.8 + 3).setDisplaySize(size, size).setDepth(e.y + e.r + 0.01);
      s.setAlpha((full ? 0.92 : 0.8) * Math.min(1, Math.max(e.iced / 0.4, e.frozen / 0.25)));
    });
    // Quien está atrapado en el tiempo lento lleva a los pies un reloj que gira despacio y se apaga al soltarlo.
    this.pools.dials.sync(w.stasis ? w.enemies : w.enemies.filter((e) => e.slowed > 0), (s) => { s.setTexture('efectos/reloj').setDepth(GROUND_DEPTH + 3); }, (s, e) => {
      const size = Math.max(54, e.r * 3.1) / s.width;
      s.setPosition(e.x, e.y + e.r * 0.8).setScale(size, size * 0.62).setAlpha(w.stasis ? 0.7 * Math.min(1, w.stasis / 0.4) : 0.9 * Math.min(1, e.slowed / 0.5));
    });
    this.warnings?.sync(w);
    if (w.boss && !this.warned.has(w.boss.type.id)) { this.warned.add(w.boss.type.id); this.warnings?.ready(styleOf(w.boss.type.id).look); }
    this.pools.shots.sync(w.shots, (s, o) => {
      const shot = o as World['shots'][number];
      if (shot.look) {
        const [name, size] = BIG[shot.look];
        s.setTexture(`efectos/${name}`, 0).setScale((size * shot.r) / s.height).setOrigin(0.5, shot.look === 'tornado' ? 0.72 : 0.5).setDepth(OVER_DEPTH - 1).setRotation(shot.look === 'tornado' ? 0 : Math.atan2(shot.vy, shot.vx));
        return;
      }
      if (isTrio(w.element) && !shot.hostile) {
        const [name, size] = BOLT[shot.back ? 'back' : w.element];
        s.setTexture(`efectos/${name}`, 0).setScale((size * shot.r) / s.width).setRotation(w.element === 'astral' ? 0 : Math.atan2(shot.vy, shot.vx)).setDepth(OVER_DEPTH - 1);
        return;
      }
      const bullet = w.element === 'rayo' && !shot.hostile;
      // Viento lanza cuchillas de aire y discos que vuelven, los dos en 3D.
      if (w.element === 'viento' && !shot.hostile) {
        s.setTexture(shot.back ? 'efectos/chakram_viento' : 'efectos/proyectil3d_viento', 0).setScale(((shot.back ? 3.7 : 5.6) * shot.r) / s.width).setRotation(shot.back ? 0 : Math.atan2(shot.vy, shot.vx)).setDepth(OVER_DEPTH);
        return;
      }
      const key = shot.hostile ? 'efectos/proyectil_enemigo' : shot.cross ? 'efectos/cruz_hielo' : bullet ? (shot.charged ? 'efectos/bala_carga_rayo' : 'efectos/bala_rayo') : shot.by === ICICLES ? 'efectos/carambano_hielo' : w.element === 'tiempo' ? 'efectos/daga3d_tiempo' : `efectos/proyectil_${w.element}`;
      s.setTexture(key, bullet || shot.by === ICICLES || (w.element === 'tiempo' && !shot.hostile) ? 0 : undefined).clearTint().setScale((shot.hostile ? 30 : (shot.by === ICICLES ? 6.4 : shot.cross ? 2.9 : bullet ? 7.2 : w.element === 'tiempo' ? DAGGER.skill : 3.8) * shot.r) / s.width).setDepth(OVER_DEPTH - 1).setRotation(shot.cross ? 0 : Math.atan2(shot.vy, shot.vx));
      // Las lanzas de luz se estiran con la velocidad.
      if (w.element === 'luz' && !shot.hostile) s.scaleX *= Math.min(1.6, Math.hypot(shot.vx, shot.vy) / 900);
    }, (s, o) => {
      const shot = o as World['shots'][number], h = shot.helix;
      s.setPosition(shot.x, shot.y);
      if (shot.look && shot.look !== 'daga') s.setFrame(Math.floor(w.time * 18) % (s.texture.frameTotal - 1)).setRotation(shot.look === 'ola' ? s.rotation : 0).setAlpha(Math.min(1, shot.life * 5));
      // El tajo helado crece con cada enemigo que atraviesa.
      if (shot.cross) { const size = (2.9 * shot.r) / s.width; s.setScale(s.scaleX + (size - s.scaleX) * Math.min(1, dt * 14)); }
      if (shot.by === ICICLES) {
        // Gira sobre su eje, crece al salir y su sombra lo separa del suelo.
        s.setFrame(Math.floor(w.time * 26 + Math.abs(shot.vx)) % 12).setScale((6.4 * shot.r * Math.min(1, 0.35 + (0.85 - shot.life) * 7)) / s.width);
        this.shadows.fillEllipse(shot.x, shot.y + 26, shot.r * (2 + 2.6 * Math.abs(shot.vx) / 620), shot.r * (0.7 + 1.5 * Math.abs(shot.vy) / 620), 12);
      }
      if (isTrio(w.element) && !shot.hostile) {
        if (!shot.look) {
          s.setFrame(Math.floor(w.time * 26 + shot.damage * 9 + Math.abs(shot.vx)) % (s.texture.frameTotal - 1)).setAlpha(Math.min(1, shot.life * 7));
          // Las esquirlas y las hojas apuntan hacia donde van.
          if (w.element !== 'astral') s.setRotation(Math.atan2(shot.vy, shot.vx));
        }
        this.shadows.fillEllipse(shot.x, shot.y + 26, shot.r * 2.2, shot.r * 0.8, 12);
        return;
      }
      if (w.element === 'viento' && !shot.hostile && !shot.look) {
        s.setFrame(shot.back ? Math.floor(w.time * 34 + shot.damage) % 16 : Math.floor(w.time * 26 + Math.abs(shot.vx)) % 12);
        if (!shot.back) s.setAlpha(Math.min(1, shot.life * 6));
        this.shadows.fillEllipse(shot.x, shot.y + 26, shot.r * (shot.back ? 2.4 : 2.8), shot.r * 0.8, 12);
        return;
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
      s.setScale((shot.charged ? 3.5 * shot.r : 27 + 1.35 * shot.r) * (1 + (shot.charged ? 0.28 : 0.34) * z) / s.width).setDepth(OVER_DEPTH + (z > 0 ? 0 : -2));
      if (shot.charged) return;
      // La del fondo se oscurece, y cada una apunta hacia donde se curva.
      const dim = Math.round(255 - 95 * Math.max(0, -z));
      s.setTint((dim << 16) | (dim << 8) | 255).setRotation(Math.atan2(shot.vy, shot.vx) + Math.atan((z * h.wide * Math.PI * 2 * 0.75) / h.twist));
    });
    this.pools.pickups.sync(w.pickups, (s, o) => {
      const p = o as World['pickups'][number];
      if (p.item) {
        s.setTexture(`efectos/cofre3d_${RARITIES[p.item.rarity].id}`, 0).setScale((92 + p.item.rarity * 5) / s.height);
        return;
      }
      const [key, size] = dropLook(p, w.element);
      s.setTexture(`efectos/${key}`, 0).setScale(size / s.height).setDepth(GROUND_DEPTH + (p.kind === 'bomba' ? 2.5 : 2));
    }, (s, o) => {
      const p = o as World['pickups'][number];
      if (p.item) { this.chest(s, p, w, dt); return; }
      // Flota sobre su sombra, gira y, al ir hacia quien juega, se estira y deja un rastro de luz.
      let seed = this.orbs.get(p);
      if (seed === undefined) this.orbs.set(p, seed = Math.random() * 16);
      const t = w.time * 2.6 + seed, lift = p.pulled ? 6 : 6 + 3 * Math.sin(t);
      s.setFrame(Math.floor(w.time * (p.kind === 'moneda' ? 17 : p.kind === 'exp' ? 14 : 11) + seed) % 16).setPosition(p.x, p.y - lift);
      this.shadows.fillEllipse(p.x, p.y + s.displayHeight * 0.26, s.displayWidth * (0.5 - lift * 0.012), s.displayWidth * 0.17, 10);
      if (p.pulled) this.fxLayer.orbTrail(p.x, p.y - lift, s.displayWidth, p.kind === 'exp' ? p.tier ?? 0 : 2);
      if (p.kind === 'bomba') this.fxLayer.fuse(p.x, p.y - lift - 30);
    });
    this.chestLight(w);
    this.lords(w);

    const points = w.orbitPoints(), solid = ORBIT_3D[w.element];
    this.pools.blades.sync(this.blades.slice(0, points.length), (s, o) => {
      if (solid) s.setTexture(`efectos/${solid.keys[this.blades.indexOf(o) % solid.keys.length]}`, 0).setDepth(OVER_DEPTH - 1);
    }, (s, o) => {
      const i = this.blades.indexOf(o), p = points[i];
      if (solid) {
        // Más grande y por delante cuando pasa cerca de quien mira; al fondo, menor y en penumbra.
        if (w.element === 'oscuridad') { const key = `efectos/${SCYTHES[Math.min(3, p.evo)]}`; if (s.texture.key !== key && this.textures.exists(key)) s.setTexture(key, 0); }
        const n = s.texture.frameTotal - 1, near = (p.y - w.y) / (Math.hypot(p.x - w.x, p.y - w.y) || 1), dim = w.element === 'agua' ? 255 : Math.round(228 + 27 * near);
        const hover = Math.sin(w.time * 5 + i * 2) * 4, wob = w.element === 'agua' ? 1 + 0.05 * Math.sin(w.time * 9 + i * 2.3) : 1;
        // Una burbuja recién nacida crece hasta su tamaño.
        const scythe = w.element === 'oscuridad';
        // La doble guadaña llena más su cuadro: algo menor, para que se distingan unas de otras.
        const size = ((solid.size * p.reach) / 34) * (scythe && p.evo > 2 ? 0.84 : 1) * (1 + 0.15 * near) * Math.max(0.01, 1 - (1 - p.size) ** 3) * (p.size < 0.35 ? 0.01 : 1);
        // Las guadañas giran a la vez, cada una según su sitio en el círculo.
        s.setFrame(Math.floor(w.element === 'oscuridad' ? w.time * 24 + (p.angle / (Math.PI * 2)) * n : w.time * (w.element === 'agua' ? 13 : 20) + i * 5) % n).setPosition(p.x, p.y - 6 + hover).setScale((size / s.width) * wob, (size / s.width) * (2 - wob)).setDepth(OVER_DEPTH - 1.5 + near * 0.4).setTint((dim << 16) | (dim << 8) | dim);
        this.shadows.fillEllipse(p.x, p.y + size * 0.46, size * ((scythe ? 0.46 : 0.66) - hover * 0.01), size * (scythe ? 0.17 : 0.24), 14);
        if (p.size >= 1) this.fxLayer.orbiting(p.x, p.y - 6 + hover, size, w.element, dt, s.frame.name as unknown as number, p.evo);
      }
    });
    // Suelo quemado bajo las llamas.
    const ember = `efectos/brasas_${w.element}`;
    this.pools.embers.sync(this.textures.exists(ember) ? w.zones : [], (s, o) => {
      const z = o as World['zones'][number];
      if (z.step) {
        s.setTexture(z.step.path ? 'efectos/camino_fuego' : 'efectos/huella_fuego', 0).setDisplaySize(z.r * (z.step.path ? 2.9 : 0.95), z.r * (z.step.path ? 1.6 : 0.95)).setRotation(z.step.angle).setFlip(false, z.step.foot < 0).setPosition(z.x, z.y).setDepth(GROUND_DEPTH + 1.5);
        return;
      }
      const size = (z.r * 2.5) / s.setTexture(ember).setRotation(0).width;
      s.setScale(size, size * 0.72).setPosition(z.x, z.y).setDepth(GROUND_DEPTH + 1.5).setFlip(Math.random() < 0.5, Math.random() < 0.5);
    }, (s, o) => { const z = o as World['zones'][number]; if (z.step) s.setFrame(Math.floor(w.time * 11 + z.x) % 12).setAlpha(Math.min(1, z.time / 0.9, (z.total - z.time) / 0.1)); else s.setAlpha(0.8 * Math.min(1, z.time / 0.8, (z.total - z.time) / 0.15)); });
    const zone = `efectos/zona_${w.element}`;
    this.pools.zones.sync(this.anims.exists(zone) ? w.zones : [], (s, o) => {
      const z = o as World['zones'][number];
      s.play({ key: zone, startFrame: Math.floor(Math.random() * this.anims.get(zone)!.frames.length) });
      // De cada huella sale apenas una llama; el camino arde entero sin ensancharse.
      const wide = z.r * (z.step ? (z.step.path ? 1.7 : 0.62) : 1.9);
      s.setOrigin(0.5, 0.85).setScale(wide / s.width).setPosition(z.x, z.y + (z.step ? wide * 0.12 : z.r * 0.3)).setDepth(GROUND_DEPTH + 3);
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
    if (this.demon) { this.demon.strike(this.hero, angle); return; }
    if (this.conjuring > 0 || this.idling) return;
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

  /** Unas posturas están dibujadas más bajas que otras: las iguala, y pasa de una medida a otra sin saltos. */
  private level(dt: number): void {
    const h = this.hero, goal = sizeOf(h.anims.getName()) * (this.world!.frost > 0 ? Empress.SIZE : 1);
    this.grown += (goal - this.grown) * Math.min(1, dt * 22);
    h.setScale(h.scaleX * this.grown, h.scaleY * this.grown);
    this.levelled = h.scaleY;
  }
  private grown = 1;
  private levelled = 0;

  /** Las piernas siguen al torso solo mientras ataca en marcha; al retroceder andan hacia atrás. */
  private drawLegs(w: World, folder: string, dt: number): void {
    const h = this.hero, on = !!spriteConfig(folder).capas && /\/(atacar|reloj|chasquido|lanzar)_caminando/.test(h.anims.getName());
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

  /** Segundos que lleva sin moverse. */
  private still = 0;
  /** Gestos propios del personaje para cuando pasa mucho rato quieto. */
  private gestures(folder: string): Pose[] {
    return (['gesto_grieta', 'gesto_galleta', 'gesto_capucha', 'gesto_a', 'gesto_b', 'gesto_c'] as const).filter((p) => this.anims.exists(`${folder}/${p}`));
  }
  /** Hace uno al azar, distinto del anterior. Mientras tanto las dagas atacan solas; moverse o recibir un golpe lo corta. */
  private idle(folder: string): void {
    const all = this.gestures(folder).filter((p) => p !== this.lastGesture);
    this.lastGesture = all[Math.floor(Math.random() * all.length)];
    this.still = 0;
    this.aiming = 0;
    this.act(folder, this.lastGesture);
  }
  private lastGesture?: Pose;
  private get idling(): boolean { return this.hero.anims.isPlaying && this.hero.anims.getName().includes('/gesto_'); }

  /** Saca el reloj o chasquea los dedos. En marcha es solo el torso, sobre las piernas que caminan. */
  private gesture?: 'reloj' | 'chasquido' | 'lanzar';
  private conjuring = 0;
  private conjureIn = 0;
  private conjure(w: World, folder: string, pose: 'reloj' | 'chasquido' | 'lanzar'): void {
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
    // `quieto` a secas es de frente solo si no hay otro de frente; si lo hay, es de perfil y se voltea.
    if (/\/(reloj|chasquido|lanzar|golpear|agotada|gesto_|aparecer|invocar)/.test(name)) return true;
    if (name.endsWith('_derecha') && this.view.endsWith('_izquierda')) return false;
    return /_(abajo|arriba|izquierda|derecha)$/.test(name) || this.anims.exists(`${name}_izquierda`) || (name === `${folder}/quieto` && !this.anims.exists(`${folder}/quieto_abajo`) && this.anims.exists(`${folder}/caminar_abajo`));
  }

  private show(f: Fx): void {
    this.fxLayer.add(f, this.world!);
    this.story?.flare(f);
    this.onFx(f);
    const cam = this.cameras.main;
    if (f.t === 'attack' && this.world) {
      if (!this.playing('herido') && !(this.dashing > 0 && this.anims.exists(`personajes/${this.world.element}/dash`))) this.aim(f.angle, f.every);
    } else if (f.t === 'cast' && this.world) {
      const pose = GESTURE[f.id], folder = `personajes/${this.world.element}`, anim = this.anims.get(`${folder}/${pose}`);
      if (!anim || this.idling || this.world.toss || this.conjureIn > 0 || this.dashing > 0 || this.world.act || this.playing('herido') || this.playing('aparecer')) return;
      this.gesture = pose;
      this.conjuring = anim.frames.length / anim.frameRate;
      this.conjureIn = GESTURE_EVERY;
    } else if ((f.t === 'toss' || f.t === 'ignite') && this.world) {
      if (this.world.act || this.demon) return;
      this.gesture = 'lanzar';
      this.conjuring = this.anims.exists(`personajes/${this.world.element}/lanzar`) ? 16 / 26 : 0;
    } else if (f.t === 'demon' && this.world) {
      this.demon = new Demon(this, this.fxLayer.v, this.world);
      cam.shake(420, 0.012);
    } else if (f.t === 'frost') cam.shake(380, 0.011);
    else if (f.t === 'thaw') { this.empress?.burst(this.world!); this.empress = undefined; cam.shake(300, 0.01, true); }
    else if (f.t === 'undemon') { this.demon?.fade(this.hero, this.world!, this.remains); this.demon = undefined; }

    else if (f.t === 'barrel') cam.shake(320, 0.011, true);
    else if (f.t === 'pillar') cam.shake(420, 0.014, true);
    else if (f.t === 'thunder') cam.shake(110, 0.004);
    else if (f.t === 'claw') cam.shake(45, 0.0025);
    else if (f.t === 'hit') this.number(f);
    else if (f.t === 'dash') { this.dashing = 0.1; this.conjuring = 0; if (this.world?.demon && this.demon) this.demon.fly(this.world); else this.ghost(f); }
    else if (f.t === 'special') { if (['hielo', 'luz', 'tierra', 'tiempo', 'metal', 'flora', 'astral'].includes(this.world?.element ?? '')) cam.shake(220, 0.005); else cam.shake(f.life * 800, 0.008); }
    else if (f.t === 'slam') cam.shake(f.n === SLAMS.length - 1 ? 700 : 220, f.n === SLAMS.length - 1 ? 0.021 : 0.011, true);
    else if (f.t === 'stasis') cam.shake(260, 0.006);
    else if (f.t === 'count') { cam.shake(f.n === 3 ? 620 : 70, f.n === 3 ? 0.018 : 0.003, true); this.cry(['いち…', 'に…', 'さん！！'][f.n - 1], ['Uno…', 'Dos…', '¡¡Tres!!'][f.n - 1], f.n === 3 ? 38 : 27, f.n === 3 ? 0.95 : 1.15, '#f1e4ff', '#43207e'); }
    else if (f.t === 'dust') this.crumble(f.enemy);
    else if (f.t === 'hasten') this.cry('スピードを上げましょう！！', '¡¡Subamos la velocidad!!', 27, 1.35, '#fff6cf', '#8a5200');
    else if (f.t === 'swift') cam.shake(260, 0.012, true);
    else if (f.t === 'cheer') this.cry('ああ、楽しかったです！', '¡Qué divertido!', 20, 1.9, '#fff6cf', '#8a5200');
    else if (f.t === 'press') cam.shake(380, 0.012, true);
    else if (f.t === 'dusk') cam.shake(300, 0.006, true);
    else if (f.t === 'planet') this.time.delayedCall(f.delay * 1000, () => cam.shake(90, 0.005));
    else if (f.t === 'stasisEnd') { this.hero.setRotation(0); cam.shake(520, 0.014, true); }
    else if (f.t === 'rift') cam.shake(60, 0.004, true);
    else if (f.t === 'cut') cam.shake(70, 0.004);
    // Luz da casi cien embestidas seguidas: cada golpe sacude menos.
    else if (f.t === 'edge') cam.shake(95, this.world?.element === 'luz' ? (this.world.phantom && this.world.phantom.leg >= LIGHT.calm ? 0.0036 : 0.0048) : 0.0085, true);
    else if (f.t === 'daggers') cam.shake(260, 0.014);
    else if (f.t === 'shatter' || f.t === 'finale') cam.shake(480, 0.012);
    else if (f.t === 'hurt') {
      if (!this.world?.toss) this.conjuring = 0;
      cam.shake(f.grave ? 180 : 110, f.grave ? 0.008 : 0.004);
      if (this.world && !this.world.toss && !this.demon && !this.world.act) this.act(`personajes/${this.world.element}`, this.anims.exists(`personajes/${this.world.element}/herido_grave`) && f.grave ? 'herido_grave' : 'herido');
    }
    else if (f.t === 'bomb') cam.shake(480, 0.013);
    else if (f.t === 'boss' || f.t === 'bossDown' || f.t === 'furia') cam.shake(350, 0.007);
    else if (f.t === 'caida') cam.shake(240, 0.01, true);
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

  private trailed = 0;
  /** La embestida atemporal: cruza de borde a borde dejando copias de todos los colores. */
  private blitz(w: World, folder: string): void {
    const p = w.phantom;
    if (!p) { this.hero.setRotation(0); this.look(this.hero, folder, 'habilidad', HERO_HEIGHT * 1.25); return; }
    const right = Math.cos(p.angle) >= 0, tilt = Math.asin(Math.sin(p.angle));
    this.look(this.hero, folder, 'dash', HERO_HEIGHT * 1.3);
    this.hero.setRotation((right ? tilt : -tilt) * 0.7);
    this.shadows.clear();
    this.ghost({ x: p.x, y: p.y }, 520, hue(w.time * 1.9));
  }
  /** Con el tiempo detenido él se mueve normal, y cada paso deja una copia arcoíris que se apaga despacio. */
  private timeless(w: World, folder: string): void {
    if (!w.stasis || w.blitzing || w.act || !w.moving || Math.abs(w.time - this.trailed) < 0.12) return;
    this.trailed = w.time;
    this.ghost({ x: this.hero.x, y: this.hero.y + 18 + this.lift(folder) }, 620, hue(w.time * 1.7));
  }
  /** Oscuridad transformada, o recuperando el aliento. Dice si ya se ha ocupado de la pose. */
  private changed(w: World, folder: string): boolean {
    if (w.demon > 0 && !w.act) {
      // Va tan deprisa que deja copias de sí misma.
      if (w.moving && Math.abs(w.time - this.trailed) > 0.1) { this.trailed = w.time; this.ghost({ x: this.hero.x, y: this.hero.y + 18 + this.lift(folder) }, 260); }
      this.demon ??= new Demon(this, this.fxLayer.v, w);
      this.view = this.headed;
      if (w.raging) this.demon.rage(this.hero, w);
      if (this.demon.flying) {
        // En el dash bate las alas y sale volando, dejando sombras muy seguidas.
        this.view = this.goal;
        const fly = this.toward(folder, 'demonio_vuelo', this.view);
        if (!this.hero.anims.getName().includes('/demonio_vuelo')) this.hero.stop();
        this.look(this.hero, folder, fly, HERO_HEIGHT * Demon.SIZE);
        if (Math.abs(w.time - this.trailed) > 0.055) { this.trailed = w.time; this.ghost({ x: this.hero.x, y: this.hero.y + 18 + this.lift(folder) }, 260); }
      } else if (!this.demon.striking(this.hero)) this.look(this.hero, folder, this.toward(folder, 'demonio', this.view), HERO_HEIGHT * Demon.SIZE);
      return true;
    }
    this.hero.setAlpha(1);
    if (w.act && w.element === 'oscuridad' && this.anims.exists(`${folder}/transformar`)) {
      // Se transforma a la vista: le brotan las garras y las alas mientras crece un poco.
      this.view = this.headed;
      const size = HERO_HEIGHT * (1 + (Demon.SIZE - 1) * Math.min(1, w.act.t / w.act.total));
      if (!this.acting) { this.hero.stop(); this.look(this.hero, folder, this.toward(folder, 'transformar', this.view), size); }
      this.hero.setScale((size / this.hero.frame.height) * (spriteConfig(folder).escala ?? 1));
      return true;
    }
    if (!w.tired || !this.anims.exists(`${folder}/agotada`)) return false;
    const since = DEMON.tired - w.tired, back = this.anims.get(`${folder}/${this.toward(folder, 'volver', this.view)}`);
    if (back && since < 1.05) {
      // Las alas se vuelven humo y queda ella, ya con su tamaño.
      const { frames } = back, size = HERO_HEIGHT * (1 + (Demon.SIZE - 1) * Math.max(0, 1 - since / 0.8));
      if (this.hero.anims.getName() !== back.key) { this.hero.stop(); this.look(this.hero, folder, this.toward(folder, 'volver', this.view), size); }
      this.hero.anims.pause(frames[Math.min(frames.length - 1, Math.floor((since / 0.95) * frames.length))]);
      this.hero.setScale((size / this.hero.frame.height) * (spriteConfig(folder).escala ?? 1));
      return true;
    }
    this.view = this.headed = this.goal = '_abajo';
    this.look(this.hero, folder, 'agotada', HERO_HEIGHT);
    return true;
  }

  /** Gira pasando por las vistas intermedias, por el lado más corto. */
  private turn(folder: string, dt: number): void {
    const a = RING.indexOf(this.headed), b = RING.indexOf(this.goal);
    if (a === b) { this.turnIn = 0; return; }
    if (!this.anims.exists(`${folder}/caminar_abajo_derecha`)) { this.headed = this.goal; return; }
    for (this.turnIn -= dt; this.turnIn <= 0 && this.headed !== this.goal; this.turnIn += TURN) {
      const at = RING.indexOf(this.headed), gap = (b - at + 8) % 8;
      this.headed = RING[(at + (gap <= 4 ? 1 : 7)) % 8];
    }
  }

  /** Al cambiar de postura o de vista, la anterior se desvanece encima en una décima de segundo. */
  private melt(w: World, dt: number): void {
    const h = this.hero, p = this.before, anim = h.anims.getName();
    this.blend ??= this.add.sprite(0, 0, h.texture.key).setVisible(false).setAlpha(0);
    const b = this.blend;
    if (anim !== p.anim && p.anim && p.key.startsWith('personajes/') && !w.raging && this.textures.exists(p.key) && !w.phantom && !w.spin) b.setTexture(p.key, p.frame).setScale(p.w, p.h).setFlipX(p.flip).setAlpha(0.75);
    else b.setAlpha(Math.max(0, b.alpha - dt / BLEND));
    // En pausa el fundido no avanza: se quita, para que no quede el personaje doble detrás de un diálogo.
    if (!dt) b.setAlpha(0);
    b.setVisible(b.alpha > 0.02 && !w.phantom).setPosition(h.x, h.y).setRotation(h.rotation).setDepth(h.depth + 0.004);
    p.anim = anim; p.key = h.texture.key; p.frame = h.frame.name; p.w = h.scaleX; p.h = h.scaleY; p.flip = h.flipX;
  }

  /** La bomba: aparece en la mano, sube con ella y vuela en arco hasta donde estalla. */
  private readonly palm = { x: 0, y: 0 };
  private throwing(w: World, folder: string): void {
    const b = w.toss, key = `efectos/bomba3d_${w.element}`;
    if (!b || !this.textures.exists(key)) { this.tossed?.setVisible(false); return; }
    const s = this.tossed ??= this.add.sprite(0, 0, key), h = this.hero, { palm } = this, held = b.t < TOSS.release;
    if (held) {
      const hand = this.playing('lanzar') || h.anims.getName().includes('/lanzar') ? spriteConfig(folder).mano?.[h.anims.currentFrame!.index - 1] : undefined;
      palm.x = hand ? h.x + (hand[0] - 0.5) * h.displayWidth : w.x + 24 * (w.facing || 1);
      palm.y = hand ? h.y + (hand[1] - 0.5) * h.displayHeight - 13 * Math.min(1, b.t / 0.2) : w.y - 52;
    }
    const k = held ? 0 : Math.min(1, (b.t - TOSS.release) / (TOSS.land - TOSS.release)), x = palm.x + (b.x - palm.x) * k, floor = w.y + FOOT + (b.y - w.y - FOOT) * k;
    const y = palm.y + (b.y - 14 - palm.y) * k - Math.sin(k * Math.PI) * 95, size = 52 * Math.min(1, b.t / 0.14) * (1 + 0.45 * Math.sin(k * Math.PI));
    s.setVisible(true).setFrame(Math.floor(b.t * (held ? 14 : 34)) % 16).setPosition(x, y).setScale(size / s.frame.height).setDepth(held ? h.depth + 0.01 : OVER_DEPTH);
    if (held) return;
    this.shadows.fillEllipse(x, floor, 34 - 12 * Math.sin(k * Math.PI), 12, 12);
    this.fxLayer.orbTrail(x, y, 70, 2);
    this.fxLayer.fuse(x, y - 22);
  }

  /** Última grieta en la que apareció Tiempo. */
  private leg = -1;

  /** Estela que deja el dash. */
  private ghost(f: { x: number; y: number }, fade = 260, color = CHARACTERS[this.world!.element].color): void {
    const h = this.hero;
    const s = this.add.sprite(f.x, f.y - 18 - this.lift(`personajes/${this.world!.element}`), h.texture.key, h.frame.name).setScale(h.scaleX, h.scaleY).setFlipX(h.flipX).setRotation(h.rotation).setDepth(this.world!.phantom ? OVER_DEPTH - 1 : GROUND_DEPTH + 4);
    s.setTint(color).setTintMode(Phaser.TintModes.FILL).setAlpha(0.45);
    this.tweens.add({ targets: s, alpha: 0, duration: fade, onComplete: () => s.destroy() });
  }

  /** Lo que dice en japonés, con su traducción debajo, sobre su cabeza. */
  private cry(jp: string, es: string, size: number, life: number, color: string, edge: string): void {
    const w = this.world!, t = this.add.text(w.x, w.y - 58, lang() === 'ja' ? jp : `${tr(es)}\n${jp}`, { fontFamily: 'Bahnschrift, "Yu Gothic UI", sans-serif', fontStyle: 'bold', fontSize: `${size}px`, align: 'center', color, stroke: edge, strokeThickness: 6 }).setOrigin(0.5, 1).setDepth(1e6 + 50).setResolution(2);
    this.remains.add(t, 0, life, (k) => t.setPosition(this.world?.x ?? w.x, (this.world?.y ?? w.y) - 58).setScale(1 + 0.5 * Math.max(0, 1 - (k * life) / 0.14)).setAlpha(Math.min(1, (1 - k) * 5)));
  }

  /** Se deshace en polvo de arriba abajo, justo como estaba. */
  private crumble(e: Enemy): void {
    const from = this.pools.enemies.of(e), v = this.fxLayer.v;
    if (!from) return;
    const s = this.add.sprite(from.x, from.y, from.texture.key, from.frame.name).setOrigin(from.originX, from.originY).setScale(from.scaleX, from.scaleY).setFlipX(from.flipX).setDepth(from.depth);
    const fw = s.frame.width, fh = s.frame.height, top = s.y - s.originY * s.displayHeight, tone = Math.random();
    let grain = 0;
    this.remains.add(s, 0, 0.75, (k) => {
      s.setCrop(0, fh * k, fw, fh * (1 - k)).setTint(Phaser.Display.Color.HSVToRGB((tone + k * 0.5) % 1, 0.25 + 0.4 * k, 1).color as number);
      for (grain += e.boss ? 2 : 0.55; grain >= 1; grain--) v.add(Math.random() < 0.6 ? 'chispa' : 'brillo', s.x + (Math.random() - 0.5) * e.r * 2, top + s.displayHeight * k, { size: 7 + Math.random() * 12, life: 0.4 + Math.random() * 0.6, add: true, tint: hue(tone + k * 0.4 + Math.random() * 0.15), vx: (s.x >= (this.world?.x ?? 0) ? 1 : -1) * (40 + Math.random() * 110), vy: -30 - Math.random() * 90, fade: [0.05, 0.6] });
    });
  }

  private corpse(e: Enemy): void {
    if (e.dusted) return;
    const folder = enemyFolder(e);
    if (!this.anims.exists(`${folder}/morir`)) return;
    const cfg = spriteConfig(folder), right = e.x > (this.world?.x ?? 0);
    const s = this.add.sprite(e.x, e.y - e.r * 0.4, 'objetos/exp').setDepth(e.y).setFlipX(cfg.animaciones ? !right : right);
    if (cfg.animaciones) s.setOrigin(0.5, cfg.pie! / cfg.alto!).setY(e.y + e.r * 0.85);
    this.look(s, folder, 'morir', e.r * 2.7);
    s.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.destroy());
  }

  /** Cuándo cayó cada cofre, y las motas que le faltan por soltar. */
  private chests = new WeakMap<object, { at: number; owed: number }>();

  /** El cofre cae, rebota y se queda quieto entreabriendo la tapa. */
  private chest(s: Sprite, p: World['pickups'][number], w: World, dt: number): void {
    let own = this.chests.get(p);
    if (!own) this.chests.set(p, own = { at: w.time, owed: 0 });
    const age = w.time - own.at, rarity = p.item!.rarity;
    const drop = age < 0.28 ? 70 * (1 - (age / 0.28) ** 2) : age < 0.5 ? 16 * Math.sin(((age - 0.28) / 0.22) * Math.PI) : 0;
    s.setFrame(Math.floor(age * 8) % 16).setPosition(p.x, p.y - drop).setDepth(p.y + 14);
    this.shadows.fillEllipse(p.x, p.y + 27, s.displayWidth * (0.74 - drop * 0.004), 22, 14);
    if (Math.abs(p.x - w.x) > w.view.w + 80 || Math.abs(p.y - w.y) > w.view.h + 160) return;
    for (own.owed += dt * (4 + 7 * rarity); own.owed >= 1; own.owed--) this.fxLayer.chestMote(p, rarity);
  }

  /** Sello en el suelo y columna de luz del color del rango. El cofre normal solo lleva un sello tenue. */
  private chestLight(w: World): void {
    const all = w.pickups.filter((p) => p.item), rare = all.filter((p) => p.item!.rarity > 0);
    const of = (o: object) => (o as World['pickups'][number]), age = (o: object) => w.time - (this.chests.get(o)?.at ?? w.time);
    // La luz del XG recorre el arcoíris.
    const color = (o: object) => of(o).item!.rarity === XG ? hue(w.time * 0.3) : RARITIES[of(o).item!.rarity].color;
    this.pools.seals.sync(all, (s, o) => { s.setTexture('efectos/aro_cofre', 0).setTint(color(o)).setDepth(GROUND_DEPTH + 1.8); }, (s, o) => {
      const p = of(o), r = p.item!.rarity, k = Math.min(1, Math.max(0, age(o) - 0.22) / 0.35), size = (118 + 9 * r) * (1 - (1 - k) ** 3) + 0.01;
      if (r === XG) s.setTint(color(o));
      s.setFrame(Math.floor(age(o) * (5 + r)) % 12).setDisplaySize(size, size / 2).setPosition(p.x, p.y + 25).setAlpha((r ? 0.9 : 0.45) * (0.85 + 0.15 * Math.sin(w.time * 4)));
    });
    const beam = (thin: number, alpha: number) => (s: Sprite, o: object) => {
      const p = of(o), r = p.item!.rarity, k = Math.min(1, Math.max(0, age(o) - 0.26) / 0.4), up = 1 - (1 - k) ** 3;
      if (r === XG) s.setTint(hue(w.time * 0.3 + (thin < 1 ? 0.33 : 0)));
      s.setFrame(Math.floor(age(o) * 13) % 12).setDisplaySize((94 + 15 * r) * thin * (1.6 - 0.6 * up), (168 + 32 * r) * up + 0.01).setPosition(p.x, p.y + 27).setDepth(p.y + 13).setAlpha(alpha * up * (0.86 + 0.14 * Math.sin(w.time * 5)));
    };
    this.pools.beams.sync(rare, (s, o) => { s.setTexture('efectos/haz_cofre', 0).setOrigin(0.5, 1).setTint(color(o)); }, beam(1, 0.95));
    this.pools.cores.sync(rare, (s, o) => { s.setTexture('efectos/haz_cofre', 0).setOrigin(0.5, 1).setTint(color(o)).setBlendMode(Phaser.BlendModes.ADD); }, beam(0.8, 0.6));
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
    // Tiempo golpea tan seguido que sus números taparían a los enemigos: salen menos y más pequeños.
    const flurry = this.world!.element === 'tiempo' || this.world!.element === 'hielo' || isTrio(this.world!.element) || this.world!.raging;
    if (flurry && Math.random() < (this.world!.stats.attackSpeed > 4 ? 0.88 : 0.6)) return;
    const t = this.numbers[this.nextNumber];
    // Con todos los números ocupados, solo los críticos quitan el sitio a otro.
    if (t.visible && !f.crit) return;
    this.nextNumber = (this.nextNumber + 1) % this.numbers.length;
    this.tweens.killTweensOf(t);
    t.setText(String(Math.round(f.damage))).setColor(f.crit ? '#ffd84a' : '#ffffff').setScale((f.crit ? 1.35 : 0.8) * (flurry ? 0.62 : 1));
    t.setPosition(f.x + (Math.random() - 0.5) * 24, f.y).setAlpha(1).setVisible(true);
    this.tweens.add({ targets: t, y: f.y - 34, alpha: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => t.setVisible(false) });
  }
}

const enemyFolder = (e: Enemy) => `${e.boss ? 'jefes' : 'monstruos'}/${e.type.id}`;
