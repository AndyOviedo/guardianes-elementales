import { World, type Enemy, type Input } from '../core/world';
import type { ItemRoll } from '../core/gear';
import { BOSSES, ENEMIES, LORDS, type EnemyType } from '../data/enemies';
import { StoryMap, inside } from './map';
import { PAID, STORY_MAX, levelUp, raise, storyStats, storyXp, upgrade, type StatKey, type StoryHero, type StoryRun, type Upgrade } from './progress';
import { amount, type Camp, type Catch, type Chapter, type Line, type Option, type Point, type Reward, type Side, type Spot, type Step, type Villager, type Zone } from './types';

const typeOf = (id: string): EnemyType => [...ENEMIES, ...BOSSES, ...LORDS].find((t) => t.id === id)!;
/** Distancias: para hablar, para que un grupo aparezca, te vea y se retire. */
const REACH = 92, WAKE = 900, SIGHT = 330, GONE = 1350;
const RESPAWN = 45, RIFT_RATE = 1.1, RIFT_MAX = 9;
/** Defender un sitio: cuánto te puedes alejar, y cuántos monstruos hay a la vez. */
export const HOLD_R = 360;
const HOLD_MAX = 8;
/** Lo que tarda en prender lo que se lanza, y a qué distancia sigue quien acompaña. */
const CAST = 0.95, TRAIL = 8;
const SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos'] as const;
const NONE = new Map<string, number>();

export type StoryEvent =
  | { t: 'talk'; lines: Line[]; choices?: Option[]; then?: (pick: number) => void }
  | { t: 'level'; level: number; learned?: string; point: boolean }
  | { t: 'reward'; name: string; reward: Reward }
  /** Algo se ha cumplido; `who`, con quién hay que hablar ahora. `side` si es un encargo por cobrar. */
  | { t: 'done'; name: string; reward?: Reward; who?: string; side?: boolean }
  | { t: 'count'; name: string; n: number; of: number }
  /** Se acabó el tiempo o se escapó: hay que volver a pedirlo. */
  | { t: 'fail'; name: string; text: string }
  /** Tres golpes a tiempo en el yunque. */
  | { t: 'forge'; n: number; then: (ok: boolean) => void }
  /** Pescar: `luck` recuerda cuántas capturas van y en cuál sale lo que se busca. */
  | { t: 'fish'; haul: Catch[]; prize: Catch; luck: Luck; then: (ok: boolean) => void }
  | { t: 'comic'; boss: EnemyType; cry: string }
  | { t: 'step' } | { t: 'fire'; rest: boolean } | { t: 'travel' } | { t: 'end' };
export interface Luck { got: number; at: number }
/** Lo que hay al alcance de la mano. */
export type Near = { kind: 'villager'; who: Villager } | { kind: 'fire'; n: number } | { kind: 'find'; id: string } | { kind: 'spot'; label: string; spot: Spot; side?: Side } | { kind: 'chest'; id: string } | { kind: 'animal'; who: Runaway; label: string } | { kind: 'barn'; side: Side; label: string } | { kind: 'gate'; to: string; label: string } | { kind: 'exit'; label: string };

/** Animal de un encargo: se carga en brazos, o huye un poco y se cansa. */
export interface Runaway extends Point { art: string; side: string; held: boolean; gone: boolean; moving: boolean; left: boolean; tired: number; ran: number; home: Point; /** Donde estaba al principio. */ den: Point }
/** Cuánto alcanza un barril de aceite, y a qué distancia se pasa por un aro. */
export const BLAST_R = 250;
const RING_R = 62, SHY = 130;
/** A qué distancia se atrapa un animal, cuánto se aleja de su sitio y cuántos caben en brazos. */
const GRAB = 66, LEASH = 170, ARMS = 2;

export class StoryWorld extends World {
  override readonly tale = true;
  readonly zone: Zone;
  readonly map: StoryMap;
  events: StoryEvent[] = [];
  near?: Near;
  /** Monstruos que faltan por vencer en la grieta abierta. */
  rift = 0;
  private riftDebt = 0;
  /** Segundos aguantados junto a lo que se defiende. */
  held = 0;
  holding = false;
  /** Quien camina contigo o viene a buscarte, y el animal que se persigue. */
  buddy?: Point & { who: Villager; mode: 'sigue' | 'viene' | 'vuelve'; moving: boolean };
  prey?: Point & { art: string; moving: boolean; left: boolean };
  private trail: Point[] = [];
  /** Encargo con reloj en marcha. */
  trial?: { q: Side; left: number; of: number };
  /** Lo que le queda a la llama que se lleva de farol en farol. */
  flame = 0;
  /** Mechas encendidas. */
  fuses: { x: number; y: number; i: number; left: number }[] = [];
  /** Segundos sin moverse junto a lo que se escucha. */
  hush = 0;
  private still = false;
  /** Racha de la ráfaga, que se va perdiendo. */
  gust = 0;
  /** Cuándo cayeron los últimos, para las rachas. */
  private falls: number[] = [];
  flock: Runaway[] = [];
  private luck?: Luck;
  /** Algo lanzado que aún no ha llegado. */
  private later?: { t: number; run: () => void };
  /** Lo que sigue cuando caigan los que acaban de salir. */
  private onClear?: () => void;
  /** Los que faltan por salir, de uno en uno, de un mismo hueco. */
  private hatch?: { at: Point; types: string[]; left: number; t: number };
  /** Los que se han colado en el pueblo. */
  private raiders?: Enemy[];
  /** Monstruos de élite y sus nombres. */
  readonly elites = new Map<Enemy, string>();
  private known: Map<string, number>;
  private nest = new Map<Enemy, { camp: string; speed: number; home: Point; awake: boolean }>();
  /** Grupos presentes, y segundos hasta que vuelvan los vencidos. */
  private out = new Set<string>();
  private wait = new Map<string, number>();

  constructor(readonly chapter: Chapter, public hero: StoryHero, public run: StoryRun, gear: ItemRoll[] = [], rng: () => number = Math.random) {
    super(chapter.hero, hero.level, rng, gear);
    this.zone = chapter.zones.find((z) => z.id === run.zone) ?? chapter.zones[0];
    run.zone = this.zone.id;
    this.terrain = this.map = new StoryMap(this.zone, () => this.villagers, ([s, i]) => run.step > s || (run.step === s && run.seen.includes(i)));
    this.biome = this.map.biome;
    this.level = hero.level;
    this.xp = hero.xp;
    this.known = new Map(Object.entries(hero.skills));
    // Avances guardados antes de que se apuntaran las pistas una a una.
    if (run.seen.length < run.count && this.task?.kind === 'search') run.seen = Array.from({ length: run.count }, (_, i) => i);
    this.apply();
    this.hp = this.stats.maxHp;
    // Aparece en la última hoguera, junto al paso por el que entró o donde empieza todo.
    const fire = this.zone.fires[run.fire], gate = this.zone.gates.find((g) => g.to === run.came), b = this.zone.bounds;
    [this.x, this.y] = fire ? [fire.x, fire.y + 56] : gate ? [gate.x + Math.sign((b.x0 + b.x1) / 2 - gate.x) * 120, gate.y] : [this.zone.start.x, this.zone.start.y];
    this.flame = this.flameTime;
    for (const q of chapter.sides) if (this.pending(q)) this.release(q);
    if (!fire && !gate && !run.step) this.events.push({ t: 'talk', lines: chapter.intro });
  }

  /** Pone en juego lo que lleva aprendido. */
  private apply(): void {
    const part = this.hp / this.stats.maxHp;
    this.base = storyStats(this.element, this.hero);
    this.mastery = this.hero.arma - 1;
    this.dashes = 1 + this.hero.dash;
    this.known = new Map(Object.entries(this.hero.skills));
    this.refresh();
    this.hp = this.stats.maxHp * part;
  }
  raise(id: StatKey): void { this.hero = raise(this.hero, id); this.apply(); }
  spend(id: Upgrade): void { this.hero = upgrade(this.hero, id); this.apply(); }
  learn(id: string): void { this.hero = { ...this.hero, skills: { ...this.hero.skills, [id]: Math.max(1, this.hero.skills[id] ?? 0) } }; this.apply(); }

  get task(): Step | undefined { return this.chapter.steps[this.run.step]; }
  get villagers(): Villager[] { const n = this.run?.step ?? 0; return this.zone.villagers.filter((v) => n >= (v.from ?? 0) && n < (v.until ?? Infinity) && this.buddy?.who !== v); }
  get danger(): boolean { return this.rift > 0 || !!this.boss || !!this.raiders || this.holding; }
  /** En el pueblo y sin peligro cerca. */
  get peaceful(): boolean { return !this.danger && inside(this.zone.town, this); }
  /** La misión principal ocurre en esta zona. */
  get onSite(): boolean { return (this.task?.zone ?? this.chapter.zones[0].id) === this.zone.id; }
  /** El jefe de esta zona ya cayó: no queda ni uno. */
  get cleared(): boolean { return this.chapter.steps.some((s, i) => s.kind === 'boss' && i < this.run.step && s.zone === this.zone.id); }
  /** Encargo elegido para la flecha, si sigue en marcha. */
  get tracked(): Side | undefined { const q = this.chapter.sides.find((x) => x.id === this.run.track); return q && this.pending(q) ? q : undefined; }
  track(id?: string): void { this.run.track = id; }
  /** Dibujos que esta zona necesita además de los suyos: quien se escolta viene de otra, y el animal que se persigue. */
  get extras(): { looks: string[]; arts: string[] } {
    const steps = this.chapter.steps.filter((s) => (s.zone ?? this.chapter.zones[0].id) === this.zone.id), all = this.chapter.zones.flatMap((z) => z.villagers);
    return { looks: steps.flatMap((s) => (s.kind === 'escort' ? all.filter((v) => v.id === s.who).map((v) => v.look) : [])), arts: [...steps.flatMap((s) => (s.kind === 'chase' ? [s.art] : [])), ...this.chapter.sides.flatMap((q) => ('flock' in q.goal ? [q.goal.flock.art] : []))] };
  }
  /** Pistas que se pueden atender ahora. */
  spotsLeft(s = this.task): Spot[] { return s?.kind !== 'search' ? [] : s.free || s.order ? s.spots.filter((_, i) => !this.run.seen.includes(i) && !this.fuses.some((f) => f.i === i)) : s.spots.slice(this.run.count, this.run.count + 1); }
  /** Sitios que faltan de un encargo; los que van con pistas, de uno en uno. */
  sideSpots(q: Side): Spot[] { const g = q.goal; return 'spots' in g && this.pending(q) && this.zoneOf(q.from) === this.zone.id ? g.spots.filter((_, i) => !this.run.found.includes(`${q.id}:${i}`)).slice(0, g.hints ? 1 : undefined) : []; }
  /** Aro por el que toca pasar. */
  ring(q: Side): Point | undefined { return 'rings' in q.goal && this.trial?.q === q ? q.goal.rings[this.run.sides[q.id]] : undefined; }
  /** Reloj de lo que se está haciendo, para enseñarlo. */
  get clock(): { name: string; left: number; of: number } | undefined {
    const s = this.onSite ? this.task : undefined, relay = s?.kind === 'search' && s.relay && this.run.seen.length ? s.relay : 0;
    if (this.trial) return { name: this.trial.q.name, left: this.trial.left, of: this.trial.of };
    if (relay) return { name: 'La llama se apaga', left: this.flame, of: relay };
    if (s?.kind === 'hold' && this.holding) return { name: 'Aguanta junto a la luz', left: s.secs - this.held, of: s.secs };
    return undefined;
  }
  private get flameTime(): number { const s = this.task; return s?.kind === 'search' && s.relay ? s.relay : 0; }
  /** Grupos cuyo monstruo con nombre sigue en pie. */
  private standing(camps: string[]): Camp[] { return this.zone.camps.filter((c) => camps.includes(c.id) && !this.run.found.includes(`elite:${c.id}`)); }
  /** Sitio de la grieta, que puede ir saltando. */
  riftAt(s: Step & { kind: 'rift' }): Point { const all = [s.at, ...(s.hops ?? [])], gone = this.rift ? s.n - this.rift : 0; return all[Math.min(all.length - 1, Math.floor((gone * all.length) / s.n))]; }
  /** Adónde lleva la misión elegida. */
  get goal(): Point | undefined { const q = this.danger ? undefined : this.tracked; return q ? this.sideGoal(q) : this.mainGoal; }
  private gateTo(zone: string): Point | undefined {
    const at = (id: string) => this.chapter.zones.findIndex((z) => z.id === id), here = at(this.zone.id), ahead = at(zone) > here;
    const open = this.zone.gates.filter((g) => this.run.step >= g.from);
    return open.find((g) => at(g.to) > here === ahead) ?? open[0];
  }
  private zoneOf(id: string): string { return this.chapter.zones.find((z) => z.villagers.some((v) => v.id === id))!.id; }
  sideGoal(q: Side): Point | undefined {
    const who = this.ready(q) ? q.from : 'to' in q.goal ? q.goal.to : undefined, zone = this.zoneOf(who ?? q.from);
    if (zone !== this.zone.id) return this.gateTo(zone);
    if ('clues' in q.goal && !this.ready(q)) { const ask = q.goal.clues.filter((c) => !this.run.found.includes(`${q.id}:${c.who}`)); return this.closest(this.villagers.filter((v) => ask.some((c) => c.who === v.id))); }
    if (who) return this.villagers.find((v) => v.id === who) ?? this.villagers.find((v) => v.name === this.nameOf(who));
    if ('item' in q.goal) return this.closest(this.left(q.goal.item));
    if ('spots' in q.goal) return q.goal.hints ? undefined : this.closest(this.sideSpots(q));
    if ('rings' in q.goal) return this.ring(q);
    if ('flock' in q.goal) return this.herd(q);
    if ('forge' in q.goal || 'casts' in q.goal) return this.villagers.find((v) => v.id === q.from);
    if ('elite' in q.goal) return this.standing([q.goal.elite])[0];
    if ('types' in q.goal) { const { types } = q.goal, camps = this.zone.camps.filter((c) => c.types.some((x) => types.includes(x))); return this.closest(camps.filter((c) => (this.wait.get(c.id) ?? 0) <= 0)) ?? this.closest(camps); }
    return undefined;
  }
  private get mainGoal(): Point | undefined {
    const s = this.task;
    if (!s) return undefined;
    if (!this.onSite) return this.gateTo(s.zone ?? this.chapter.zones[0].id);
    if (this.raiders) return this.closest(this.raiders.filter((e) => !e.dead));
    if (s.kind === 'talk' || s.kind === 'choice') return this.buddy ?? this.villagers.find((v) => v.id === s.who);
    if (s.kind === 'help') return this.errand();
    // En los que hay que acertar el orden, la flecha solo lleva hasta la zona.
    if (s.kind === 'search') { const next = this.closest(this.spotsLeft()); return s.order && next && s.spots.some((p) => Math.hypot(p.x - this.x, p.y - this.y) < 620) ? undefined : next; }
    if (s.kind === 'rift') return this.riftAt(s);
    if (s.kind === 'raid') return this.raidAt(s);
    if (s.kind === 'chase') return this.prey ?? s.spots[this.run.count];
    if (s.kind === 'boss' && this.boss) return this.boss;
    if (s.kind === 'bounty') return this.closest(this.standing(s.camps));
    if (s.kind === 'level' || s.kind === 'hunt' || s.kind === 'gust') {
      // Señala al grupo en pie más cercano entre los de su talla: ni tan flojos que no enseñen, ni demasiado fuertes.
      const far = (c: Camp) => Math.hypot(c.x - this.x, c.y - this.y) + 420 * Math.max(0, c.level - this.level - 1, this.level - 3 - c.level);
      // Un grupo no reaparece encima de quien está pisando su sitio.
      return this.zone.camps.filter((c) => (this.wait.get(c.id) ?? 0) <= 0 && (this.out.has(c.id) || Math.hypot(c.x - this.x, c.y - this.y) > 260)).sort((a, b) => far(a) - far(b))[0];
    }
    return s.at;
  }
  private raidAt(s: Step & { kind: 'raid' }): Point { const p = this.chapter.steps[this.run.step - 1]; return s.burst && p?.kind === 'search' ? p.spots[this.run.last ?? 0] ?? s.at : s.at; }
  private closest<T extends Point>(list: T[]): T | undefined { return [...list].sort((a, b) => Math.hypot(a.x - this.x, a.y - this.y) - Math.hypot(b.x - this.x, b.y - this.y))[0]; }
  /** Lo más cercano que se puede hacer por los vecinos. */
  private errand(): Point | undefined {
    const spots: Point[] = this.villagers.filter((v) => this.mark(v) === '!');
    for (const q of this.chapter.sides) if (this.pending(q) && 'item' in q.goal) spots.push(...this.left(q.goal.item));
    for (const q of this.chapter.sides) if (this.pending(q) && !this.ready(q)) {
      if ('spots' in q.goal && !q.goal.hints) spots.push(...this.sideSpots(q));
      if ('flock' in q.goal) { const p = this.herd(q); if (this.flock.some((a) => a.side === q.id && a.held)) return p; if (p) spots.push(p); }
      const r = this.ring(q);
      if (r) return r;
    }
    return this.closest(spots);
  }
  private left(item: string) { return this.zone.finds.filter((f) => f.item === item && !this.run.found.includes(f.id)); }

  override get xpNeed(): number { return this.level >= STORY_MAX ? Infinity : storyXp(this.level); }
  override get chargeNeed(): number { return 45; }
  override get nextBoss(): EnemyType {
    const s = this.chapter.steps.slice(this.run.step).find((x) => x.kind === 'boss') ?? this.chapter.steps.find((x) => x.kind === 'boss')!;
    return typeOf((s as { type: string }).type);
  }

  override step(dt: number, input: Input): void {
    if (this.state !== 'playing') return;
    // Sin enemigos cerca, las habilidades descansan.
    this.skills = this.enemies.some((e) => Math.hypot(e.x - this.x, e.y - this.y) < 620) ? this.known : NONE;
    this.still = !input.x && !input.y && !this.dashing;
    // Mientras lanza algo, no se mueve.
    super.step(dt, this.later ? { x: 0, y: 0 } : input);
    if (this.state !== 'playing') return;
    if (this.later && (this.later.t -= dt) <= 0) { const { run } = this.later; this.later = undefined; run(); }
    this.hero = { ...this.hero, level: this.level, xp: this.xp };
    this.tend(dt);
    this.advance(dt);
    this.company(dt);
    this.errands(dt);
    this.near = this.reach();
  }

  // --- Monstruos ------------------------------------------------------------

  protected override spawn(): void { /* No hay oleadas: los grupos los lleva `tend`. */ }

  /** Nivel a partir del cual este capítulo ya no hace subir más. */
  private get peak(): number { return Math.max(15, ...this.chapter.steps.map((s) => (s.kind === 'level' ? s.n : 0))) + 1; }
  /** Monstruo de cierto nivel en un sitio. */
  private put(id: string, level: number, at: Point, spread: number, boss = false): Enemy {
    const type = typeOf(id), e = this.addEnemy(type, boss);
    // Quien vuelve con más nivel del previsto encuentra monstruos a su altura, que ya no enseñan casi nada.
    level = boss ? level + Math.max(0, this.level - this.peak) : Math.max(level, this.level - 5);
    e.hp = e.maxHp = type.hp * (1 + 0.32 * (level - 1)) * (boss ? 3 : 1);
    e.damage = type.damage * (1 + 0.15 * (level - 1)) * (level > 2 ? 1.05 : 0.75);
    e.xp = Math.max(1, Math.round(type.xp * (boss ? 0.1 : 1) * (1 + 0.15 * (level - 1)) * (this.level >= this.peak && !boss ? 0.06 : 1)));
    const a = this.rng() * Math.PI * 2, d = Math.sqrt(this.rng()) * spread;
    e.x = at.x + Math.cos(a) * d;
    e.y = at.y + Math.sin(a) * d;
    return e;
  }

  private tend(dt: number): void {
    // Pasar junto a una hoguera ya la deja como punto de regreso.
    const lit = this.zone.fires.findIndex((f) => Math.hypot(f.x - this.x, f.y - this.y) < 170);
    if (lit >= 0 && lit !== this.run.fire) { this.run.fire = lit; this.events.push({ t: 'fire', rest: false }); }
    if (this.cleared) return;
    for (const c of this.zone.camps) {
      const d = Math.hypot(c.x - this.x, c.y - this.y);
      const wait = this.wait.get(c.id) ?? 0;
      if (wait > 0) this.wait.set(c.id, wait - dt);
      if (!this.out.has(c.id)) {
        if (d < WAKE && d > 260 && wait <= 0 && !this.danger) this.wake(c);
      } else if (d > GONE) {
        // Se retira el grupo entero, con su élite y su nombre.
        this.enemies = this.enemies.filter((e) => { if (this.nest.get(e)?.camp !== c.id) return true; this.nest.delete(e); this.elites.delete(e); return false; });
        this.out.delete(c.id);
      } else if (!this.enemies.some((e) => this.nest.get(e)?.camp === c.id)) {
        this.out.delete(c.id);
        this.wait.set(c.id, RESPAWN);
      }
    }
    if (this.nest.size > 400) for (const e of this.nest.keys()) if (e.dead) this.nest.delete(e);
  }
  private wake(c: Camp): void {
    this.out.add(c.id);
    for (let i = 0; i < c.n; i++) {
      const e = this.put(c.types[i % c.types.length], c.level, c, 190);
      this.nest.set(e, { camp: c.id, speed: e.speed, home: { x: e.x, y: e.y }, awake: false });
      e.speed = 0;
      // El de élite solo se vence una vez.
      if (i || !c.elite || this.run.found.includes(`elite:${c.id}`)) continue;
      // El de élite es más grande y resistente, y suelta equipo.
      this.crown(e, c.elite, 7);
    }
  }

  protected override moveEnemies(dt: number): void {
    const town = this.zone.town, safe = inside(town, this);
    for (const e of this.enemies) {
      const n = this.nest.get(e);
      if (!n) continue;
      const seen = Math.hypot(e.x - this.x, e.y - this.y) < SIGHT && !safe;
      if (!n.awake && (seen || e.hp < e.maxHp)) {
        // Uno avisa a los de al lado.
        for (const o of this.enemies) { const m = this.nest.get(o); if (m?.camp === n.camp && Math.hypot(o.x - e.x, o.y - e.y) < 230) { m.awake = true; o.speed = m.speed; } }
      }
      if (n.awake && (safe || Math.hypot(e.x - n.home.x, e.y - n.home.y) > 950)) { n.awake = false; e.speed = 0; }
      if (!n.awake) {
        // Vuelve a su sitio y da vueltas por él.
        const t = this.time * 0.5 + n.home.x, hx = n.home.x + Math.cos(t) * 34 - e.x, hy = n.home.y + Math.sin(t * 0.8) * 24 - e.y, d = Math.hypot(hx, hy);
        if (d > 3 && e.frozen <= 0) { const v = Math.min(d, (d > 90 ? n.speed : 26) * dt); e.x += (hx / d) * v; e.y += (hy / d) * v; }
      }
    }
    super.moveEnemies(dt);
    // El pueblo es seguro: solo entran los de la grieta.
    for (const e of this.enemies) if (this.nest.has(e) && inside(town, e, 30)) {
      const out = [[town.x0 - 30, e.y, e.x - town.x0], [town.x1 + 30, e.y, town.x1 - e.x], [e.x, town.y0 - 30, e.y - town.y0], [e.x, town.y1 + 30, town.y1 - e.y]].sort((a, b) => a[2] - b[2])[0];
      [e.x, e.y] = out;
    }
  }
  /** Quien se aleja demasiado vuelve a casa; los de una grieta reaparecen junto a ella. */
  protected override placeAround(e: Point): void {
    const n = this.nest?.get(e as Enemy), s = this.run && this.task;
    if (n) { e.x = n.home.x; e.y = n.home.y; } else if (s && 'at' in s && this.onSite) { const at = s.kind === 'rift' ? this.riftAt(s) : s.kind === 'raid' ? this.raidAt(s) : s.kind === 'escort' ? this : s.at; e.x = at.x + (s.kind === 'escort' ? 420 : 0); e.y = at.y; } else super.placeAround(e);
  }

  protected override kill(e: Enemy): void {
    super.kill(e);
    if (this.elites.delete(e)) {
      const camp = this.nest.get(e)?.camp;
      if (camp) {
        this.run.found.push(`elite:${camp}`);
        const s = this.onSite ? this.task : undefined;
        if (s?.kind === 'bounty' && s.camps.includes(camp)) this.events.push({ t: 'count', name: s.text, n: s.camps.length - this.standing(s.camps).length, of: s.camps.length });
        for (const q of this.chapter.sides) if ('elite' in q.goal && q.goal.elite === camp && this.pending(q)) this.progress(q);
      }
      this.dropGear({ slot: SLOTS[Math.floor(this.rng() * SLOTS.length)], family: 'guardian', rarity: this.rng() < 0.3 ? 1 : 0 }, e, true);
      for (let i = 0; i < 6; i++) this.drop('moneda', 5, e, 60);
    }
    this.falls = [...this.falls.filter((t) => this.time - t < 60), this.time];
    for (const q of this.chapter.sides) if ('streak' in q.goal && this.pending(q)) {
      const { streak, secs } = q.goal, n = this.falls.filter((t) => this.time - t <= secs).length;
      if (n >= streak) this.progress(q); else if (n > 1 && !this.ready(q)) this.events.push({ t: 'count', name: q.name, n, of: streak });
    }
    const s = this.onSite ? this.task : undefined;
    if (s?.kind === 'gust') { this.gust++; this.events.push({ t: 'count', name: 'Ráfaga', n: Math.min(s.n, Math.floor(this.gust)), of: s.n }); }
    if (s?.kind === 'rift' && this.rift > 0) {
      const from = this.riftAt(s);
      this.rift--;
      this.events.push({ t: 'count', name: 'Monstruos vencidos', n: s.n - this.rift, of: s.n });
      if (this.rift <= 0) this.finishStep();
      else if (this.riftAt(s) !== from) this.fx.push({ t: 'boss', name: 'la grieta, que ha saltado a otro sitio', lord: false });
    } else if (s?.kind === 'boss' && e.boss) { this.finishStep(); this.scatterAll(); }
    else if (s?.kind === 'hunt') { this.events.push({ t: 'count', name: s.text, n: ++this.run.count, of: s.n }); if (this.run.count >= s.n) this.finishStep(); }
    for (const q of this.chapter.sides) if ('types' in q.goal && this.pending(q) && q.goal.types.includes(e.type.id)) this.progress(q);
  }
  /** Vencido el jefe, los demás huyen, y se dan por hechos los encargos que los buscaban. */
  private scatterAll(): void {
    for (const e of this.enemies) if (this.nest.has(e)) this.fx.push({ t: 'death', x: e.x, y: e.y, enemy: e });
    this.enemies = this.enemies.filter((e) => !this.nest.has(e));
    this.nest.clear(); this.elites.clear(); this.out.clear();
    for (const q of this.chapter.sides) if (('types' in q.goal || 'elite' in q.goal || 'streak' in q.goal) && this.pending(q) && this.zoneOf(q.from) === this.zone.id) this.progress(q, amount(q));
  }
  /** Un paso más en un encargo; al cumplirlo se avisa de con quién hay que hablar. */
  private progress(q: Side, by = 1): void {
    if (this.ready(q)) return;
    const of = amount(q), n = this.run.sides[q.id] = Math.min(of, this.run.sides[q.id] + by);
    if (of > 1) this.events.push({ t: 'count', name: q.name, n, of });
    if (n >= of) this.events.push({ t: 'done', name: q.name, who: this.nameOf(q.from), side: true });
  }
  private nameOf(id: string): string { return this.chapter.zones.flatMap((z) => z.villagers).find((v) => v.id === id)!.name;
  }
  protected override bossSpoils(e: Enemy): void {
    for (const slot of ['arma', 'torso', 'cabeza'] as const) this.dropGear({ slot, family: 'guardian', rarity: 1 }, e, true);
    this.drop('vida', 2, e, 90);
    for (let i = 0; i < 10; i++) { this.drop('exp', Math.ceil(e.xp / 10), e, 70, 1); this.drop('moneda', 6, e, 80); }
    this.fx.push({ t: 'bossDown', name: e.type.name, lord: false });
  }

  // --- Misiones ---------------------------------------------------------------

  private advance(dt: number): void {
    const s = this.onSite ? this.task : undefined;
    if (this.hatch && (this.hatch.t -= dt) <= 0) {
      const h = this.hatch;
      h.t = 0.45;
      this.raiders!.push(this.put(h.types[h.left % h.types.length], 1, h.at, 26));
      this.fx.push({ t: 'poof', x: h.at.x, y: h.at.y });
      if (--h.left <= 0) this.hatch = undefined;
    }
    if (!this.hatch && this.raiders?.every((e) => e.dead)) {
      const next = this.onClear;
      this.raiders = this.onClear = undefined;
      if (next) next(); else if (s?.kind === 'raid') this.finishStep();
      return;
    }
    // Se sale andando: al cruzar entre las torres, el camino sigue.
    if (s?.kind === 'exit' && !s.to && this.x > s.at.x + 56 && Math.abs(this.y - s.at.y) < 150 && !this.events.some((e) => e.t === 'talk' || e.t === 'end')) { this.leave(); return; }
    this.burn(dt);
    if (s?.kind === 'search' && s.relay && this.run.seen.length && !this.raiders && (this.flame -= dt) <= 0) {
      // Se apaga la última: hay que volver a prenderla.
      this.run.seen.pop(); this.run.count = this.run.seen.length; this.flame = s.relay;
      this.events.push({ t: 'fail', name: 'Se ha apagado la llama', text: 'El último farol se apaga. Vuelve a encenderlo y corre al siguiente' });
    } else if (s?.kind === 'search' && s.still) {
      const p = this.spotsLeft(s).find((q) => Math.hypot(q.x - this.x, q.y - this.y - 20) < 95);
      if (this.listen(p, s.still, dt)) this.attend(s, p!);
    } else if (s?.kind === 'bounty') { if (!this.standing(s.camps).length) this.finishStep(); }
    else if (s?.kind === 'gust') { this.gust = Math.max(0, this.gust - s.drain * dt); if (this.gust >= s.n - 0.5) { this.gust = 0; this.finishStep(); } }
    else if (s?.kind === 'waves') {
      if (this.raiders || !this.run.count && Math.hypot(s.at.x - this.x, s.at.y - this.y) > 260) return;
      const v = s.waves[this.run.count];
      this.surround(v.types, v.n, v.level, v.elite);
      this.onClear = () => { if (++this.run.count >= s.waves.length) this.finishStep(); else this.fx.push({ t: 'boss', name: this.run.count === s.waves.length - 1 ? 'la última oleada' : 'otra oleada', lord: false }); };
    }
    if (s?.kind === 'rift') {
      const at = this.riftAt(s), d = Math.hypot(at.x - this.x, at.y - this.y);
      if (!this.rift && d < 330) { this.rift = s.n; this.fx.push({ t: 'boss', name: 'la horda de la grieta', lord: false }); }
      if (!this.rift) return;
      this.riftDebt += RIFT_RATE * dt;
      while (this.riftDebt >= 1) {
        this.riftDebt--;
        // Nunca salen más de los que faltan.
        if (this.enemies.length < Math.min(RIFT_MAX, this.rift)) this.put(s.types[Math.floor(this.rng() * s.types.length)], 1, at, 60);
      }
    } else if (s?.kind === 'raid') {
      const at = this.raidAt(s);
      if (!this.raiders && Math.hypot(at.x - this.x, at.y - this.y) < 760) { if (s.burst) { this.raiders = []; this.hatch = { at, types: s.types, left: s.n, t: 0 }; } else this.ambush(at, s.types, s.n, 1, 130); }
    } else if (s?.kind === 'hold') {
      const d = Math.hypot(s.at.x - this.x, s.at.y - this.y);
      if (!this.holding && d < 170) { this.holding = true; this.fx.push({ t: 'boss', name: 'una horda. ¡Protege la luz!', lord: false }); }
      if (!this.holding) return;
      // El tiempo solo corre si sigues cerca.
      if (d < HOLD_R) this.held += dt;
      this.riftDebt += (0.8 + this.held / s.secs) * dt;
      while (this.riftDebt >= 1) { this.riftDebt--; if (this.enemies.length < HOLD_MAX) this.put(s.types[Math.floor(this.rng() * s.types.length)], s.level ?? 1, s.from[Math.floor(this.rng() * s.from.length)], 30); }
      if (this.held >= s.secs) {
        this.holding = false; this.held = this.riftDebt = 0;
        for (const e of this.enemies) this.fx.push({ t: 'death', x: e.x, y: e.y, enemy: e });
        this.enemies = [];
        this.finishStep();
      }
    } else if (s?.kind === 'escort') {
      const next = s.ambush[this.run.count];
      if (next && !this.raiders && Math.hypot(next.at.x - this.x, next.at.y - this.y) < 250) { this.run.count++; this.ambush(next.at, next.types, next.n, next.level, 150); }
      else if (!this.raiders && Math.hypot(s.at.x - this.x, s.at.y - this.y) < 130) { this.buddy = undefined; this.finishStep(); }
    } else if (s?.kind === 'chase') {
      const to = s.spots[this.run.count], p = this.prey ??= { ...to, art: s.art, moving: false, left: false };
      const dx = to.x - p.x, dy = to.y - p.y, d = Math.hypot(dx, dy), v = 520 * dt, far = Math.hypot(p.x - this.x, p.y - this.y);
      p.moving = d > 4;
      if (p.moving) { const k = Math.min(1, v / d); p.x += dx * k; p.y += dy * k; if (Math.abs(dx) > 2) p.left = dx < 0; }
      else if (this.run.count < s.spots.length - 1) { p.left = this.x < p.x; if (far < 165) { this.run.count++; this.events.push({ t: 'count', name: 'Rastro del zorro', n: this.run.count, of: s.spots.length - 1 }); } }
      else if (far < 95) { this.prey = undefined; this.finishStep(); }
    } else if (s?.kind === 'help') {
      if (this.run.count !== this.helped) this.run.count = this.helped;
      if (this.helped >= s.n) this.finishStep();
    } else if (s?.kind === 'level') {
      if (this.level >= s.n) this.finishStep();
    } else if (s?.kind === 'boss' && !this.boss && Math.hypot(s.at.x - this.x, s.at.y - this.y) < 640) {
      const e = this.put(s.type, s.level, s.at, 0, true);
      this.fx.push({ t: 'boss', name: e.type.name, lord: false });
      this.events.push({ t: 'comic', boss: e.type, cry: s.cry }, { t: 'talk', lines: s.lines });
    }
  }

  private ambush(at: Point, types: string[], n: number, level: number, spread: number): void {
    this.raiders = Array.from({ length: n }, (_, i) => this.put(types[i % types.length], level, at, spread));
    this.fx.push({ t: 'poof', x: at.x, y: at.y });
  }

  /** Aparecen en círculo a tu alrededor. */
  private surround(types: string[], n: number, level: number, elite?: string): void {
    const turn = this.rng() * 6.28;
    this.raiders = Array.from({ length: n }, (_, i) => {
      const a = turn + (i / n) * Math.PI * 2, b = this.zone.bounds, at = { x: Math.max(b.x0 + 60, Math.min(b.x1 - 60, this.x + Math.cos(a) * 400)), y: Math.max(b.y0 + 60, Math.min(b.y1 - 60, this.y + Math.sin(a) * 300)) };
      const e = this.put(types[i % types.length], level, at, 20);
      this.fx.push({ t: 'poof', x: e.x, y: e.y });
      if (!i && elite) this.crown(e, elite, 5);
      return e;
    });
  }
  private crown(e: Enemy, name: string, k: number): void { this.elites.set(e, name); e.r *= 1.5; e.hp = e.maxHp *= k; e.damage *= 1.35; e.xp *= 8; }

  /** Mechas: al acabarse, el barril se lleva por delante a los monstruos, el derrumbe y a quien se quede cerca. */
  private burn(dt: number): void {
    for (const f of this.fuses) {
      if ((f.left -= dt) > 0) continue;
      this.fx.push({ t: 'barrel', x: f.x, y: f.y, r: BLAST_R });
      for (const e of [...this.enemies]) if (!e.dead && Math.hypot(e.x - f.x, e.y - f.y) < BLAST_R) { this.fx.push({ t: 'bombed', x: e.x, y: e.y, r: e.r }); this.hurt(e, e.boss ? e.maxHp * 0.1 : e.hp); }
      if (Math.hypot(this.x - f.x, this.y - f.y) < BLAST_R * 0.8 && this.shield <= 0) this.hp = Math.max(1, this.hp - this.stats.maxHp * 0.3);
      const s = this.task;
      if (s?.kind !== 'search' || !s.fuse) continue;
      this.run.seen.push(f.i); this.run.last = f.i; this.run.count = this.run.seen.length;
      this.map.open(this.zone.structures.filter((q) => q.gone?.[0] === this.run.step && q.gone[1] === f.i));
      this.events.push({ t: 'count', name: s.text, n: this.run.count, of: s.spots.length }, { t: 'step' });
      if (this.run.count >= s.spots.length) { this.fuses = []; this.finishStep(); return; }
    }
    this.fuses = this.fuses.filter((f) => f.left > 0);
  }

  /** Empieza lo que se mueve o va contra el reloj en un encargo. */
  private release(q: Side): void {
    const g = q.goal;
    if ('secs' in g && g.secs && !('streak' in g)) this.trial = { q, left: g.secs, of: g.secs };
    if ('flock' in g && this.zoneOf(q.from) === this.zone.id) this.flock.push(...g.flock.at.slice(this.run.sides[q.id]).map((p): Runaway => ({ ...p, home: p, den: p, art: g.flock.art, side: q.id, held: false, gone: false, moving: false, left: false, tired: 0, ran: 0 })));
  }
  /** Escuchar: quedarse sin moverse junto a algo. Si te mueves, se pierde lo ganado. */
  private listen(p: Spot | undefined, secs: number, dt: number): boolean {
    if (!p || !this.still || this.later) { this.hush = Math.max(0, this.hush - dt * 3); return false; }
    if ((this.hush += dt) < secs) return false;
    this.hush = 0;
    return true;
  }
  /** Relojes, aros y animales de los encargos. */
  private errands(dt: number): void {
    const t = this.trial;
    if (t) {
      const r = this.ring(t.q);
      if (this.zoneOf(t.q.from) !== this.zone.id || !this.pending(t.q) || this.ready(t.q)) this.trial = undefined;
      else if (r && Math.hypot(r.x - this.x, r.y - this.y) < RING_R) { this.progress(t.q); this.fx.push({ t: 'pick', kind: 'iman' }); if (this.ready(t.q)) this.trial = undefined; }
      else if ((t.left -= dt) <= 0) {
        this.trial = undefined;
        delete this.run.sides[t.q.id];
        this.run.found = this.run.found.filter((f) => !f.startsWith(`${t.q.id}:`));
        if (this.run.track === t.q.id) this.run.track = undefined;
        this.events.push({ t: 'fail', name: 'Se acabó el tiempo', text: `Habla con ${this.nameOf(t.q.from)} para intentarlo otra vez` }, { t: 'step' });
      }
    }
    for (const q of this.chapter.sides) if ('spots' in q.goal && q.goal.still && this.pending(q)) { const p = this.sideSpots(q).find((o) => Math.hypot(o.x - this.x, o.y - this.y - 20) < 95); if (p && this.listen(p, q.goal.still, dt)) this.serve(q, p); else if (!p && this.task?.kind !== 'search') this.hush = 0; }
    for (const a of this.flock) {
      const q = this.chapter.sides.find((x) => x.id === a.side)!, tame = 'barn' in q.goal && !!q.goal.barn;
      if (a.held) continue;
      const dx = a.x - this.x, dy = a.y - this.y, d = Math.hypot(dx, dy) || 1;
      if (!tame && d < GRAB) { a.gone = true; this.progress(q); this.fx.push({ t: 'pick', kind: 'iman' }); continue; }
      // Los que se atrapan corren menos que tú, un ratito, y nunca lejos de donde estaban.
      const far = Math.hypot(a.x - a.den.x, a.y - a.den.y) > LEASH, scared = !tame && d < SHY && a.tired <= 0 && !far;
      a.tired -= dt;
      let vx = 0, vy = 0;
      if (scared) {
        const v = this.stats.moveSpeed * 0.7;
        vx = (dx / d) * v; vy = (dy / d) * v;
        if ((a.ran += dt) > 0.7) { a.ran = 0; a.tired = 2; }
      } else {
        const k = this.time * 0.6 + a.home.x, hx = a.home.x + Math.cos(k) * 30 - a.x, hy = a.home.y + Math.sin(k * 0.7) * 20 - a.y, h = Math.hypot(hx, hy);
        if (h < 90 && h > 4) { vx = (hx / h) * 24; vy = (hy / h) * 24; } else if (h >= 90) a.home = { x: a.x, y: a.y };
      }
      a.moving = Math.hypot(vx, vy) > 60;
      if (Math.abs(vx) > 5) a.left = vx < 0;
      a.x += vx * dt; a.y += vy * dt;
      const out = this.map.pushOut(a.x, a.y, 10);
      if (out) { a.x = out.x; a.y = out.y; }
    }
    this.flock = this.flock.filter((a) => !a.gone);
  }
  private sideOf(a: Runaway): Side { return this.chapter.sides.find((q) => q.id === a.side)!; }
  /** Los que llevas en brazos. */
  get carried(): Runaway[] { return this.flock.filter((a) => a.held); }
  /** Adónde llevar los animales de un encargo, o el siguiente por recoger. */
  private herd(q: Side): Point | undefined {
    const mine = this.flock.filter((a) => a.side === q.id), loose = mine.filter((a) => !a.held), held = mine.length - loose.length;
    return 'barn' in q.goal && q.goal.barn && held && (held >= ARMS || !loose.length) ? q.goal.barn : this.closest(loose);
  }

  /** Quien acompaña pisa donde pisaste; quien trae un recado corre hacia ti, lo cuenta y se vuelve. */
  private company(dt: number): void {
    const s = this.onSite ? this.task : undefined, b = this.buddy;
    if (s?.kind === 'escort' && b?.mode !== 'sigue') { this.buddy = { x: this.x - 60, y: this.y + 10, who: this.chapter.zones.flatMap((z) => z.villagers).find((v) => v.id === s.who)!, mode: 'sigue', moving: false }; this.trail = []; return; }
    if (s?.kind === 'talk' && s.comes && !b && !this.danger) {
      const who = this.villagers.find((v) => v.id === s.who)!, d = Math.hypot(who.x - this.x, who.y - this.y) || 1, k = Math.min(1, 620 / d);
      this.buddy = { x: this.x + (who.x - this.x) * k, y: this.y + (who.y - this.y) * k, who, mode: 'viene', moving: true };
      return;
    }
    if (!b) return;
    let to: Point = b;
    if (b.mode === 'sigue') {
      const last = this.trail[this.trail.length - 1];
      if (!last || Math.hypot(last.x - this.x, last.y - this.y) > 9) this.trail.push({ x: this.x, y: this.y });
      if (this.trail.length > TRAIL) to = this.trail[0];
      if (this.trail.length > TRAIL && Math.hypot(to.x - b.x, to.y - b.y) < 6) this.trail.shift();
    } else to = b.mode === 'viene' ? this : b.who;
    const dx = to.x - b.x, dy = to.y - b.y, d = Math.hypot(dx, dy), v = Math.max(290, this.stats.moveSpeed * 1.15) * dt;
    b.moving = d > 6 && !(b.mode === 'viene' && d < 74);
    if (b.moving) { b.x += dx * Math.min(1, v / d); b.y += dy * Math.min(1, v / d); }
    else if (b.mode === 'viene' && s?.kind === 'talk' && s.comes) { b.mode = 'vuelve'; this.events.push({ t: 'talk', lines: s.lines, then: () => this.finishStep() }); }
    else if (b.mode === 'vuelve') this.buddy = undefined;
  }

  private give(name: string, r?: Reward, quiet = false): Reward | undefined {
    if (!r) return undefined;
    // Lo que falte para un nivel concreto, o un mínimo si ya lo tiene.
    let xp = r.xp ?? 0;
    if (r.level) { xp = -this.xp; for (let l = this.level; l < r.level; l++) xp += storyXp(l); xp = Math.max(40, Math.ceil(xp)); }
    this.coins += r.coins ?? 0;
    if (!quiet) this.events.push({ t: 'reward', name, reward: { ...r, xp } });
    if (xp) this.addXp(xp);
    return { ...r, xp };
  }
  private finishStep(): void {
    const s = this.task!;
    this.run.step++;
    this.run.count = 0;
    this.run.seen = [];
    this.flame = this.flameTime;
    this.hush = this.gust = 0;
    // Lo que no es una conversación se celebra, y se dice con quién hay que hablar ahora.
    const next = this.task, plain = s.kind === 'talk' || s.kind === 'exit' || s.kind === 'choice';
    const got = this.give('', s.reward, !plain);
    if (!plain) this.events.push({ t: 'done', name: s.text, reward: got, who: next?.kind === 'talk' && !next.comes ? this.nameOf(next.who) : undefined });
    if (s.after) this.events.push({ t: 'talk', lines: s.after });
    this.events.push({ t: 'step' });
  }

  pending(q: Side): boolean { const n = this.run.sides[q.id]; return n !== undefined && n !== PAID; }
  ready(q: Side): boolean { return this.pending(q) && this.run.sides[q.id] >= amount(q); }
  /** Encargos cobrados. */
  get helped(): number { return Object.values(this.run.sides).filter((n) => n === PAID).length; }
  private pay(q: Side): void { this.run.sides[q.id] = PAID; if (this.run.track === q.id) this.run.track = undefined; this.give(q.name, q.reward); this.events.push({ t: 'step' }); }
  /** Encargos de hacer algo con los controles. */
  private practice(what: 'dash' | 'wear'): void {
    for (const q of this.chapter.sides) if ('do' in q.goal && q.goal.do === what && this.pending(q)) this.progress(q);
  }
  override dash(): boolean { const ok = super.dash(); if (ok) this.practice('dash'); return ok; }
  override wear(gear: ItemRoll[], owned?: ItemRoll[]): void {
    super.wear(gear, owned);
    // Se llama también al crear la partida, antes de que haya misiones.
    if (this.run && gear.some((i) => i.slot === 'brazos')) this.practice('wear');
  }

  /** Señal sobre un habitante: `!` si tiene algo que decir, `?` si espera algo. */
  mark(v: Villager): '!' | '?' | undefined {
    const s = this.task, q = this.chapter.sides.find((x) => x.from === v.id);
    if (((s?.kind === 'talk' || s?.kind === 'choice') && s.who === v.id) || this.parcel(v) || this.clue(v)) return '!';
    if (!q || this.late(q) || this.run.sides[q.id] === PAID || this.run.step < 1) return undefined;
    return this.run.sides[q.id] === undefined || this.ready(q) || 'forge' in q.goal || 'casts' in q.goal ? '!' : '?';
  }

  /** Pide vencer monstruos que ya no quedan. */
  private late(q: Side): boolean { return this.cleared && ('types' in q.goal || 'elite' in q.goal || 'streak' in q.goal) && this.run.sides[q.id] === undefined; }
  /** Encargo que trae algo para este habitante. */
  private parcel(v: Villager): Side | undefined { return this.chapter.sides.find((q) => 'to' in q.goal && this.nameOf(q.goal.to) === v.name && this.pending(q)); }

  /** Encargo en el que este habitante sabe algo y aún no se le ha preguntado. */
  private clue(v: Villager): Side | undefined { return this.chapter.sides.find((q) => 'clues' in q.goal && this.pending(q) && q.goal.clues.some((c) => c.who === v.id) && !this.run.found.includes(`${q.id}:${v.id}`)); }

  private reach(): Near | undefined {
    const near = (p: Point) => Math.hypot(p.x - this.x, p.y - this.y - 30);
    const list: { d: number; it: Near }[] = this.villagers.map((who) => ({ d: near(who) * (this.mark(who) === '!' ? 0.6 : 1), it: { kind: 'villager', who } as Near }));
    this.zone.fires.forEach((f, n) => list.push({ d: near(f), it: { kind: 'fire', n } }));
    for (const q of this.chapter.sides) if ('item' in q.goal && this.pending(q)) for (const f of this.left(q.goal.item)) list.push({ d: near(f), it: { kind: 'find', id: f.id } });
    for (const g of this.zone.gates) if (this.run.step >= g.from) list.push({ d: near(g) - 60, it: { kind: 'gate', to: g.to, label: g.label } });
    for (const c of this.zone.chests ?? []) if (!this.run.found.includes(c.id)) list.push({ d: near(c), it: { kind: 'chest', id: c.id } });
    const s = this.onSite ? this.task : undefined;
    if (s?.kind === 'exit' && !s.to) list.push({ d: near(s.at) - 60, it: { kind: 'exit', label: s.label } });
    if (!this.later) for (const q of this.chapter.sides) if (!('still' in q.goal && q.goal.still)) for (const p of this.sideSpots(q)) list.push({ d: near(p) - 20, it: { kind: 'spot', label: p.label, spot: p, side: q } });
    if (!this.later && !(s?.kind === 'search' && s.still)) for (const p of this.spotsLeft(s)) list.push({ d: near(p) - 20, it: { kind: 'spot', label: p.label, spot: p } });
    const hands = this.carried;
    for (const a of this.flock) { const q = this.sideOf(a); if (!a.held && 'barn' in q.goal && q.goal.barn && hands.length < ARMS) list.push({ d: near(a), it: { kind: 'animal', who: a, label: `Coger ${q.goal.flock.name}` } }); }
    // Con las manos llenas, soltarlas va antes que charlar.
    for (const q of this.chapter.sides) if ('barn' in q.goal && q.goal.barn && hands.some((a) => a.side === q.id)) list.push({ d: near(q.goal.barn) * 0.5, it: { kind: 'barn', side: q, label: q.goal.barn.label } });
    const best = list.sort((a, b) => a.d - b.d)[0];
    return best?.d < REACH && !this.danger && !this.later ? best.it : undefined;
  }

  /** Habla, recoge o descansa. Devuelve a quien abre su mostrador después, si lo hay. */
  interact(): Villager | undefined {
    // Con algo por decir todavía, otra pulsación no cuenta.
    const it = this.state === 'playing' && !this.later && !this.events.some((e) => e.t === 'talk') ? this.near : undefined;
    if (!it) return undefined;
    if (it.kind === 'fire') {
      this.hp = this.stats.maxHp;
      this.run.fire = it.n;
      this.fx.push({ t: 'heal' });
      this.events.push({ t: 'fire', rest: true });
    } else if (it.kind === 'find') {
      this.run.found.push(it.id);
      const item = this.zone.finds.find((f) => f.id === it.id)!.item, q = this.chapter.sides.find((x) => 'item' in x.goal && x.goal.item === item)!;
      this.progress(q);
      this.fx.push({ t: 'pick', kind: 'iman' });
    } else if (it.kind === 'spot') {
      if (it.side) this.serve(it.side, it.spot); else this.attend(this.task as Step & { kind: 'search' }, it.spot);
    } else if (it.kind === 'chest') {
      const c = this.zone.chests!.find((x) => x.id === it.id)!;
      this.run.found.push(it.id);
      this.give('Cofre', { coins: 25 + 5 * this.level });
      this.dropGear({ slot: SLOTS[Math.floor(this.rng() * SLOTS.length)], family: 'guardian', rarity: this.rng() < 0.2 ? 1 : 0 }, { x: c.x, y: c.y + 30 }, true);
      this.events.push({ t: 'step' });
    } else if (it.kind === 'animal') {
      it.who.held = true;
      this.fx.push({ t: 'pick', kind: 'iman' });
    } else if (it.kind === 'barn') {
      for (const a of this.carried) if (a.side === it.side.id) { a.gone = true; this.progress(it.side); }
      this.flock = this.flock.filter((a) => !a.gone);
      this.fx.push({ t: 'pick', kind: 'iman' });
      this.events.push({ t: 'step' });
    } else if (it.kind === 'gate') {
      const s = this.task;
      if (s?.kind === 'exit' && s.to === it.to) this.finishStep();
      Object.assign(this.run, { came: this.zone.id, zone: it.to, fire: -1 });
      this.events.push({ t: 'travel' });
    } else if (it.kind === 'exit') {
      this.leave();
    } else {
      const s = this.task, q = this.chapter.sides.find((x) => x.from === it.who.id), brought = this.parcel(it.who), knows = this.clue(it.who);
      if (s?.kind === 'talk' && s.who === it.who.id) this.events.push({ t: 'talk', lines: s.lines, then: () => this.finishStep() });
      else if (s?.kind === 'choice' && s.who === it.who.id) this.events.push({ t: 'talk', lines: s.lines, choices: s.options, then: (n) => {
        const o = s.options[n] ?? s.options[0];
        this.events.push({ t: 'talk', lines: o.lines, then: () => { if (o.ok === false) return; this.give('', o.reward); this.finishStep(); } });
      } });
      else if (brought) this.events.push({ t: 'talk', lines: (brought.goal as { hand: Line[] }).hand, then: () => this.pay(brought) });
      else if (knows && 'clues' in knows.goal) this.events.push({ t: 'talk', lines: knows.goal.clues.find((c) => c.who === it.who.id)!.lines, then: () => { this.run.found.push(`${knows.id}:${it.who.id}`); this.progress(knows); } });
      else if (q && this.run.step > 0 && this.run.sides[q.id] === undefined && !this.late(q)) {
        this.run.sides[q.id] = 0;
        if (q.lend) this.loot.push(q.lend);
        if (this.gear.some((i) => i.slot === 'brazos')) this.practice('wear');
        // Lo recién aceptado no quita la guía a otro encargo ya elegido.
        if (this.task?.kind === 'help' && !this.tracked) this.run.track = q.id;
        this.events.push({ t: 'talk', lines: q.ask, then: () => this.begin(q) }, { t: 'step' });
      }
      else if (q && this.pending(q) && ('forge' in q.goal || 'casts' in q.goal) && !this.ready(q)) this.begin(q);
      else if (q && this.ready(q) && 'clues' in q.goal) { const g = q.goal; this.events.push({ t: 'talk', lines: g.ask, choices: g.options, then: (n) => { const o = g.options[n] ?? g.options[0]; this.events.push({ t: 'talk', lines: o.lines, then: () => { if (o.ok !== false) this.pay(q); } }); } }); }
      else if (q && this.ready(q)) this.events.push({ t: 'talk', lines: q.thanks, then: () => this.pay(q) });
      else {
        // La tienda abre también con su encargo a medias.
        this.events.push({ t: 'talk', lines: q && this.pending(q) ? q.wait : it.who.idle });
        return it.who.shop && it.who;
      }
    }
    return undefined;
  }

  /** Fin del capítulo. */
  private leave(): void { this.run.step++; this.run.done = true; this.events.push({ t: 'talk', lines: this.chapter.outro, then: () => this.events.push({ t: 'end' }) }); }
  /** Lo que arranca al aceptar un encargo, cuando se cierra la conversación. */
  private begin(q: Side): void {
    this.release(q);
    // Contra el reloj, la guía lo señala enseguida; se puede cambiar después.
    if (this.trial?.q === q) this.run.track = q.id;
    if ('elite' in q.goal && this.run.found.includes(`elite:${q.goal.elite}`)) this.progress(q);
    const then = (ok: boolean) => { this.events.push(ok ? { t: 'talk', lines: q.thanks, then: () => this.pay(q) } : { t: 'talk', lines: q.wait }); };
    if ('forge' in q.goal) this.events.push({ t: 'forge', n: q.goal.forge, then });
    if ('casts' in q.goal) {
      const [lo, hi] = q.goal.casts;
      // Dejarlo a medias no pierde lo pescado.
      this.luck ??= { got: 0, at: lo + Math.floor(this.rng() * (hi - lo + 1)) };
      this.events.push({ t: 'fish', haul: q.goal.haul, prize: q.goal.prize, luck: this.luck, then });
    }
  }
  /** Atiende un sitio de un encargo. */
  private serve(q: Side, p: Spot): void {
    const g = q.goal;
    if (!('spots' in g)) return;
    const id = `${q.id}:${g.spots.indexOf(p)}`, count = () => { if (this.pending(q) && !this.run.found.includes(id)) { this.run.found.push(id); this.progress(q); this.events.push({ t: 'step' }); } };
    // Contra el reloj no se para a hablar.
    const say = () => { if (!p.lines.length) return count(); this.events.push({ t: 'talk', lines: p.lines, then: () => { if (!p.foes) return count(); this.ambush(p, p.foes.types, p.foes.n, p.foes.level, 120); this.onClear = count; } }); };
    if (g.cast) this.hurl(p, say); else say();
  }
  private hurl(p: Spot, run: () => void): void {
    const to = p.aim ?? { x: p.x, y: p.y - 50 };
    if (Math.abs(to.x - this.x) > 1) this.facing = Math.sign(to.x - this.x);
    this.fx.push({ t: 'ignite', x: to.x, y: to.y });
    this.later = { t: CAST, run };
  }

  /** Atiende una pista: primero lo que se lanza, luego lo que se dice y, si salen monstruos, al vencerlos cuenta. */
  private attend(s: Step & { kind: 'search' }, p: Spot): void {
    const i = s.spots.indexOf(p), of = s.spots.length;
    if (s.order && s.order[this.run.seen.length] !== i) {
      this.run.seen = []; this.run.count = 0;
      this.events.push({ t: 'talk', lines: s.wrong ?? [] });
      return;
    }
    const count = () => {
      if (this.task !== s || this.run.seen.includes(i)) return;
      this.run.seen.push(i); this.run.last = i;
      this.run.count = this.run.seen.length;
      this.flame = s.relay ?? 0;
      if (of > 1) this.events.push({ t: 'count', name: s.text, n: this.run.count, of });
      if (this.run.count >= of) this.finishStep(); else this.events.push({ t: 'step' });
    };
    if (s.fuse) {
      // No espera: prende la mecha, despierta a los de alrededor y hay que alejarse.
      this.fuses.push({ x: p.x, y: p.y, i, left: s.fuse });
      this.fx.push({ t: 'ignite', x: p.x, y: p.y - 20 });
      if (p.foes) for (let k = 0; k < p.foes.n; k++) this.put(p.foes.types[k % p.foes.types.length], p.foes.level, p, 200);
      return;
    }
    const foes = () => { if (!p.foes) return count(); this.ambush(p, p.foes.types, p.foes.n, p.foes.level, 120); this.onClear = count; };
    const say = (): void => { if (!p.lines.length) return foes(); this.events.push({ t: 'talk', lines: p.lines, then: foes }); };
    if (s.cast) this.hurl(p, say); else say();
  }

  // --- Niveles ------------------------------------------------------------------

  /** Aquí no hay cartas: algunos niveles dan un punto y otros enseñan una habilidad. */
  protected override checkLevel(): void {
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      const before = this.hero.points, { hero, learned } = levelUp(this.element, { ...this.hero, level: this.level });
      this.level++;
      this.hero = hero;
      this.apply();
      this.hp = this.stats.maxHp;
      this.fx.push({ t: 'level' });
      this.events.push({ t: 'level', level: this.level, learned: learned?.name, point: hero.points > before });
      const lesson = this.chapter.lessons[this.level];
      if (lesson) this.events.push({ t: 'talk', lines: lesson });
    }
  }
}
