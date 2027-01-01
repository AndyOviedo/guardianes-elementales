import { START_HOUR, tickHour } from './daylight';
import { Climate } from './weather';
import { World, type Enemy, type Input } from '../core/world';
import type { ItemRoll } from '../core/gear';
import { CHARACTERS, type Element } from '../data/characters';
import { BOSSES, ENEMIES, LORDS, NESTS, type EnemyType } from '../data/enemies';
import { StoryMap, inside } from './map';
import { PAID, STORY_MAX, levelUp, raise, storyStats, storyXp, upgrade, type StatKey, type StoryHero, type Lying, type StoryRun, type Upgrade } from './progress';
import { amount, partyOf, type Camp, type Catch, type Chapter, type Host, type Line, type Option, type Point, type Reward, type Side, type Spot, type Step, type Villager, type Way, type Zone } from './types';

const typeOf = (id: string): EnemyType => [...ENEMIES, ...NESTS, ...BOSSES, ...LORDS].find((t) => t.id === id)!;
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
/** Cómo se nombra a cada uno cuando hace falta otro del grupo. */
const NAMES = Object.fromEntries(Object.values(CHARACTERS).map((c) => [c.id, `el personaje de ${c.title.split(' ').pop()}`])) as Record<Element, string>;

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
  /** Repetir una melodía de campanas. */
  | { t: 'song'; lengths: number[]; then: (ok: boolean) => void }
  /** Alguien se une; hace falta otro personaje; empieza o acaba la noche junto al fuego. */
  | { t: 'join'; who: Element } | { t: 'need'; who: Element } | { t: 'camp'; on: boolean }
  /** El claro cambia: la pantalla se funde un instante. */
  | { t: 'blink' }
  | { t: 'comic'; boss: EnemyType; cry: string }
  | { t: 'step' } | { t: 'fire'; rest: boolean } | { t: 'travel' } | { t: 'end' };
export interface Luck { got: number; at: number }
/** Lo que hay al alcance de la mano. */
export type Near = { kind: 'villager'; who: Villager } | { kind: 'fire'; n: number } | { kind: 'find'; id: string } | { kind: 'spot'; label: string; spot: Spot; side?: Side } | { kind: 'chest'; id: string } | { kind: 'animal'; who: Runaway; label: string } | { kind: 'barn'; side: Side; label: string } | { kind: 'gate'; to: string; label: string } | { kind: 'exit'; label: string } | { kind: 'host'; label: string };

/** Animal de un encargo: se carga en brazos, o huye un poco y se cansa. */
export interface Runaway extends Point { art: string; side: string; held: boolean; gone: boolean; moving: boolean; left: boolean; tired: number; ran: number; home: Point; /** Donde estaba al principio. */ den: Point }
/** Cuánto alcanza un barril de aceite, y a qué distancia se pasa por un aro. */
export const BLAST_R = 250;
const RING_R = 62, SHY = 130;
/** A qué distancia se atrapa un animal, cuánto se aleja de su sitio y cuántos caben en brazos. */
const GRAB = 66, LEASH = 170, ARMS = 2;
/** Embestida: lo que tarda en apuntar, en qué momento fija el rumbo, lo que corre y cuánto se queda aturdido. */
export const CHARGE = { aim: 1.5, lock: 0.5, speed: 640, reach: 950, stun: 2.3, r: 92 };
/** Rayos de la tormenta: avisan, caen y quitan esta parte de la vida. */
export const BOLT = { warn: 1.5, r: 84, hurt: 0.16, flash: 0.28 };
/** Raíces: avisan, brotan y quitan esta parte de la vida. */
export const ROOT = { warn: 1.05, r: 46, hurt: 0.1, up: 0.75 };
/** Hilos de seda: cada cuánto se tensan y cuánto duran tensos. */
export const SILK = { every: 3.8, taut: 1.5, warn: 0.5 };
/** Nidos: cada cuánto sale una cría, desde qué distancia despiertan y cuántas hay a la vez. */
/** La roca que persigue: su tamaño, lo que quita y cuánto corre respecto a ti. Las que caen avisan. */
export const ROCK = { r: 92, hurt: 0.16, pace: 0.86, back: 460, every: 1.15, warn: 1.05, fall: 54, sting: 0.09 };
/** Cada tanda de la manada: cuánto avisa, lo ancha que es su calle y lo deprisa que va. */
export const PACK = { every: 1.5, warn: 1.35, half: 44, speed: 690, n: 6, gap: 104, ahead: 860, hurt: 0.13 };
const HATCH = { every: 2.4, near: 560, max: 12 };
const WAYS: Record<Way, Point> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, o: { x: -1, y: 0 } };
const leadOf = (c: Chapter, run: StoryRun): Element => { const all = partyOf(c, run.step); return run.hero && all.includes(run.hero) ? run.hero : all[0]; };
/** Compañero que camina detrás. */
export interface Mate extends Point { who: Element; moving: boolean; dx: number; dy: number }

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
  /** La roca que rueda y lo que ha rodado; las piedras que caen; y las tandas de la manada, con el que va delante. */
  rock?: Point & { roll: number };
  rubble: (Point & { t: number })[] = [];
  runs: { y: number; t: number; x: number; seed: number }[] = [];
  private nextRubble = 1; private nextRun = 0.6;
  prey?: Point & { art: string; moving: boolean; left: boolean };
  private trail: Point[] = [];
  /** Encargo con reloj en marcha. */
  trial?: { q: Side; left: number; of: number };
  /** Lo que le queda a la llama que se lleva de farol en farol. */
  flame = 0;
  /** Mechas encendidas. */
  fuses: { x: number; y: number; i: number; left: number; full: number }[] = [];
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
  /** La prueba del jefe: si ya la explicó, si empezó, el respiro entre oleadas y si se aceptó pelear con él. */
  private told = false;
  private begun = false;
  private lull = 0;
  private dared = false;
  /** Monstruos de élite y sus nombres. */
  readonly elites = new Map<Enemy, string>();
  readonly climate: Climate;
  private known: Map<string, number>;
  private nest = new Map<Enemy, { camp: string; speed: number; home: Point; awake: boolean }>();
  /** Grupos presentes, y segundos hasta que vuelvan los vencidos. */
  private out = new Set<string>();
  private wait = new Map<string, number>();

  /** Los demás del grupo, que siguen tus pasos. */
  mates: Mate[] = [];
  private prints: Point[] = [];
  private idle = 0;
  /** Experiencia ganada desde que se repartió por última vez. */
  earned = 0;
  /** El que embiste los pilares. */
  bull?: { e: Enemy; mode: 'apunta' | 'corre' | 'aturdido'; t: number; dx: number; dy: number; run: number };
  /** Rayos que van a caer o acaban de hacerlo. */
  bolts: { x: number; y: number; t: number }[] = [];
  private nextBolt = 2;
  /** Raíces que van a brotar o acaban de hacerlo. */
  roots: { x: number; y: number; t: number }[] = [];
  private nextRoot = 1.6;
  /** Segundos que le quedan a lo que se lleva. */
  sap = 0;
  /** Nidos en pie: cuál es cada uno y cuánto falta para la próxima cría. */
  readonly brood = new Map<Enemy, { i: number; t: number; at: Point }>();
  /** Ya está dentro del claro que engaña. */
  astray = false;
  /** Hilos recién rozados, que se quedan flojos un rato. */
  private loose = new Map<number, number>();
  private was: Point = { x: 0, y: 0 };

  constructor(readonly chapter: Chapter, public hero: StoryHero, public run: StoryRun, gear: ItemRoll[] = [], rng: () => number = Math.random) {
    super(leadOf(chapter, run), hero.level, rng, gear);
    this.zone = chapter.zones.find((z) => z.id === run.zone) ?? chapter.zones[0];
    run.zone = this.zone.id;
    this.climate = new Climate(this.zone.id);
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
    if (run.at) { [this.x, this.y] = [run.at.x, run.at.y]; }
    for (const p of run.ground ?? []) this.pickups.push({ ...p, fromBoss: p.kind === 'equipo', pulled: false, speed: 0 });
    this.muster();
    this.flame = this.flameTime;
    for (const q of chapter.sides) if (this.pending(q)) this.release(q);
    if (!fire && !gate && !run.step && !run.at) this.events.push({ t: 'talk', lines: chapter.intro });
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

  get hour(): number { return this.run.hour ?? START_HOUR; }
  get task(): Step | undefined { return this.chapter.steps[this.run.step]; }
  get villagers(): Villager[] { const n = this.run?.step ?? 0; return this.zone.villagers.filter((v) => n >= (v.from ?? 0) && n < (v.until ?? Infinity) && (v.turn === undefined || v.turn === this.run.count) && this.buddy?.who !== v); }
  get party(): Element[] { return partyOf(this.chapter, this.run.step); }
  /** Se puede cambiar de personaje: nadie pelea ni hay nada a medias. */
  get canSwap(): boolean { return this.party.length > 1 && this.run.step >= (this.chapter.together ?? 0) && this.state === 'playing' && !this.fighting && !this.trial && !this.buddy && !this.later && !this.fuses.length && !this.carried.length && this.sap <= 0 && this.task?.kind !== 'parley' && !this.crossed; }
  /** Deja listo el cambio; quien lleva la partida vuelve a entrar con el otro. */
  swap(who: Element): boolean {
    if (!this.canSwap || who === this.element || !this.party.includes(who)) return false;
    Object.assign(this.run, { hero: who, at: { x: Math.round(this.x), y: Math.round(this.y) } });
    // La experiencia y el oro del suelo son de quien los ganó; los cofres esperan a quien llegue.
    for (const p of this.pickups) if (p.kind === 'exp') this.addXp(p.value); else if (p.kind === 'moneda') this.coins += p.value;
    this.pickups = this.pickups.filter((p) => p.kind !== 'exp' && p.kind !== 'moneda');
    this.crossed = true;
    return true;
  }
  /** Antes de guardar: lo que hay en el suelo se apunta para encontrarlo al volver. Al dejar la zona se recoge, que ya no se vuelve a por ello. */
  stow(): void {
    const left = this.run.done || this.run.zone !== this.zone.id;
    if (left) { for (const p of this.pickups) if (p.item) this.loot.push(p.item); this.pickups = this.pickups.filter((p) => !p.item); }
    this.run.ground = left ? [] : this.pickups.flatMap((p): Lying[] => (p.kind === 'exp' || p.kind === 'moneda' ? [] : [{ kind: p.kind, value: p.value, x: Math.round(p.x), y: Math.round(p.y), ...(p.item && { item: { slot: p.item.slot, family: p.item.family, rarity: p.item.rarity } }) }])).slice(0, 40);
  }
  /** A la llamada del jefe acuden los de su tierra. */
  protected override minions(e: Enemy, n: number): void {
    const s = this.task, past = this.chapter.steps[this.run.step - 1], types = past?.kind === 'waves' ? past.waves[0].types : this.zone.camps[0]?.types ?? ['limo'], level = Math.max(1, (s?.kind === 'boss' ? s.level : this.level) - 3);
    for (let i = 0; i < n; i++) this.beside(e, this.put(types[i % types.length], level, e, 10), i / n);
  }
  /** Los demás se ponen en camino contigo. */
  private muster(): void { if (this.run.step >= (this.chapter.together ?? 0)) this.mates = this.party.filter((e) => e !== this.element).map((who, i) => ({ who, x: this.x - 46 * (i + 1), y: this.y + (i % 2 ? 22 : -14), moving: false, dx: 1, dy: 0 })); }
  override addXp(amount: number): void { const before = this.xp; super.addXp(amount); this.earned += this.xp - before; }
  /** En esta zona hay un tramo con rayos. */
  get stormy(): boolean { return this.chapter.steps.some((s) => ((s.kind === 'search' && !!s.bolts) || s.kind === 'lure' || s.kind === 'flee' || s.kind === 'herd') && s.zone === this.zone.id); }
  get danger(): boolean { return !!this.bull || this.rift > 0 || !!this.boss || !!this.raiders || this.holding; }
  /** En el pueblo y sin peligro cerca. */
  get peaceful(): boolean { return !this.danger && inside(this.zone.town, this); }
  /** Hay pelea: un peligro de la historia o monstruos que ya te han visto. */
  get fighting(): boolean { return this.danger || this.enemies.some((e) => this.nest.get(e)?.awake !== false && Math.hypot(e.x - this.x, e.y - this.y) < 700); }
  /** La misión principal ocurre en esta zona. */
  get onSite(): boolean { return (this.task?.zone ?? this.chapter.zones[0].id) === this.zone.id; }
  /** El jefe de esta zona ya cayó: no queda ni uno. */
  get cleared(): boolean { return this.chapter.steps.some((s, i) => s.kind === 'boss' && i < this.run.step && s.zone === this.zone.id); }
  /** El jefe que puso la prueba. Sigue ahí, mirando, hasta que se acepta pelear con él. */
  get host(): Host | undefined {
    const s = this.onSite ? this.task : undefined, past = this.chapter.steps[this.run.step - 1];
    return s?.kind === 'waves' ? s.host : s?.kind === 'boss' && !this.boss && past?.kind === 'waves' ? past.host : undefined;
  }
  /** Encargo elegido para la flecha, si sigue en marcha. */
  get tracked(): Side | undefined { const q = this.chapter.sides.find((x) => x.id === this.run.track); return q && this.pending(q) ? q : undefined; }
  track(id?: string): void { this.run.track = id; }
  /** Dibujos que esta zona necesita además de los suyos: quien se escolta viene de otra, y el animal que se persigue. */
  get extras(): { looks: string[]; arts: string[] } {
    const steps = this.chapter.steps.filter((s) => (s.zone ?? this.chapter.zones[0].id) === this.zone.id), all = this.chapter.zones.flatMap((z) => z.villagers);
    return { looks: [...(this.chapter.party ? partyOf(this.chapter, this.chapter.steps.length).map((e) => `h_${e}`) : []), ...steps.flatMap((s) => (s.kind === 'escort' ? all.filter((v) => v.id === s.who).map((v) => v.look) : []))], arts: [...steps.flatMap((s) => (s.kind === 'chase' ? [s.art] : s.kind === 'lost' ? ['mariposa', 'mariposa_b'] : [])), ...this.chapter.sides.flatMap((q) => ('flock' in q.goal ? [q.goal.flock.art] : []))] };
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
    if (s?.kind === 'search' && s.carry && this.sap > 0) return { name: s.carry.name, left: this.sap, of: s.carry.secs };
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
    const who = this.ready(q) ? q.from : 'to' in q.goal ? q.goal.to : undefined, { goal } = q;
    // Un monstruo con nombre se busca donde vive, no donde lo encargaron.
    const zone = (!who && 'elite' in goal && this.chapter.zones.find((z) => z.camps.some((c) => c.id === goal.elite))?.id) || this.zoneOf(who ?? q.from);
    if (zone !== this.zone.id) return this.gateTo(zone);
    if ('clues' in q.goal && !this.ready(q)) { const ask = q.goal.clues.filter((c) => !this.run.found.includes(`${q.id}:${c.who}`)); return this.closest(this.villagers.filter((v) => ask.some((c) => c.who === v.id))); }
    if (who) return this.villagers.find((v) => v.id === who) ?? this.villagers.find((v) => v.name === this.nameOf(who));
    if ('item' in q.goal) return this.closest(this.left(q.goal.item));
    if ('spots' in q.goal) return q.goal.hints ? undefined : this.closest(this.sideSpots(q));
    if ('rings' in q.goal) return this.ring(q);
    if ('flock' in q.goal) return this.herd(q);
    if ('forge' in q.goal || 'casts' in q.goal) return this.villagers.find((v) => v.id === q.from);
    if ('greet' in q.goal) return this.closest(this.villagers.filter((v) => this.greeting(v)?.hit)) ?? this.closest(this.villagers.filter((v) => this.greeting(v)));
    if ('song' in q.goal) return this.villagers.find((v) => v.id === q.from);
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
    if (s.kind === 'search' && s.carry && this.sap <= 0) return s.carry;
    if (s.kind === 'search') { const next = this.closest(this.spotsLeft()); return s.order && next && s.spots.some((p) => Math.hypot(p.x - this.x, p.y - this.y) < 620) ? undefined : next; }
    if (s.kind === 'parley') return s.stands[this.run.count]?.at;
    if (s.kind === 'nests') return this.closest(s.eggs.filter((_, i) => !this.run.seen.includes(i)));
    if (s.kind === 'lost') return this.astray ? undefined : s.at;
    if (s.kind === 'rest') return this.zone.fires[s.fire];
    if (s.kind === 'lure' && this.bull) return this.closest(s.pillars.filter((_, i) => !this.run.seen.includes(i)));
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

  /** Ya cruzó a otra zona: aquí no pasa nada más mientras carga la siguiente. */
  private crossed = false;

  override step(dt: number, input: Input): void {
    if (this.state !== 'playing' || this.crossed) return;
    // Sin enemigos cerca, las habilidades descansan.
    this.skills = this.enemies.some((e) => Math.hypot(e.x - this.x, e.y - this.y) < 620) ? this.known : NONE;
    this.still = !input.x && !input.y && !this.dashing;
    // Mientras lanza algo, no se mueve.
    super.step(dt, this.later ? { x: 0, y: 0 } : input);
    if (this.state !== 'playing') return;
    if (this.later && (this.later.t -= dt) <= 0) { const { run } = this.later; this.later = undefined; run(); }
    this.hero = { ...this.hero, level: this.level, xp: this.xp };
    this.run.hour = tickHour(this.hour, dt);
    delete this.run.at;
    this.climate.tick(dt, this.run.step);
    this.tend(dt);
    this.advance(dt);
    this.company(dt);
    this.follow(dt);
    this.storm(dt);
    this.wild(dt);
    this.perils(dt);
    this.errands(dt);
    this.near = this.reach();
  }

  // --- Monstruos ------------------------------------------------------------

  protected override spawn(): void { /* No hay oleadas: los grupos los lleva `tend`. */ }

  /** Nivel a partir del cual este capítulo ya no hace subir más. */
  private get peak(): number { return this.chapter.peak ?? Math.max(15, ...this.chapter.steps.map((s) => (s.kind === 'level' ? s.n : 0))) + 1; }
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
    const home = this.brood?.get(e as Enemy)?.at;
    if (home) { e.x = home.x; e.y = home.y; return; }
    const n = this.nest?.get(e as Enemy), s = this.run && this.task;
    if (n) { e.x = n.home.x; e.y = n.home.y; } else if (s && 'at' in s && this.onSite) { const at = s.kind === 'rift' ? this.riftAt(s) : s.kind === 'raid' ? this.raidAt(s) : s.kind === 'escort' ? this : s.at; e.x = at.x + (s.kind === 'escort' ? 420 : 0); e.y = at.y; } else super.placeAround(e);
  }

  protected override kill(e: Enemy): void {
    // A este no se le puede vencer a golpes.
    if (this.bull?.e === e) { e.hp = e.maxHp; return; }
    super.kill(e);
    const egg = this.brood.get(e);
    if (egg) { this.brood.delete(e); this.crack(egg.i); }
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
    // Si su prueba ya dio un conjunto raro, él deja algo mejor.
    const past = this.chapter.steps[this.run.step - 1], s = this.task, own = s?.kind === 'boss' ? s.spoils : undefined, { slots, family, rarity } = own ?? { slots: ['arma', 'torso', 'cabeza'] as const, family: 'guardian' as const, rarity: past?.kind === 'waves' && past.host ? 2 : 1 };
    for (const slot of slots) this.dropGear({ slot, family, rarity }, e, true);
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
      if (this.raiders || !this.begun && !this.told && Math.hypot(s.at.x - this.x, s.at.y - this.y) > 260) return;
      if (s.host) {
        // Primero pone su regla; entre oleadas, un respiro para recoger.
        if (!this.told) { this.told = true; this.lull = 0.6; if (!this.run.count) { this.events.push({ t: 'talk', lines: s.host.lines }); return; } }
        if (this.events.some((e) => e.t === 'talk') || (this.lull -= dt) > 0) return;
      }
      this.begun = true;
      const v = s.waves[this.run.count];
      this.surround(v.types, v.n, v.level, v.elite);
      this.onClear = () => { if (s.host) this.prize(s.host, this.run.count, s.waves.length); if (++this.run.count >= s.waves.length) this.finishStep(); else this.fx.push({ t: 'boss', name: this.run.count === s.waves.length - 1 ? 'la última oleada' : 'otra oleada', lord: false }); };
    }
    if (s?.kind === 'lure') this.ram(s, dt);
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
      else if (this.run.count < s.spots.length - 1) { p.left = this.x < p.x; if (far < 165) { this.run.count++; this.events.push({ t: 'count', name: s.text, n: this.run.count, of: s.spots.length - 1 }); } }
      else if (far < 95) { this.prey = undefined; this.finishStep(); }
    } else if (s?.kind === 'help') {
      if (this.run.count !== this.helped) this.run.count = this.helped;
      if (this.helped >= s.n) this.finishStep();
    } else if (s?.kind === 'level') {
      if (this.level >= s.n) this.finishStep();
    } else if (s?.kind === 'boss' && !this.boss && (this.host ? this.dared : Math.hypot(s.at.x - this.x, s.at.y - this.y) < 640)) {
      const e = this.put(s.type, s.level, s.at, 0, true);
      this.fx.push({ t: 'boss', name: e.type.name, lord: false });
      this.events.push({ t: 'comic', boss: e.type, cry: s.cry }, { t: 'talk', lines: s.lines });
    }
  }

  /** Apunta, fija el rumbo y corre en línea recta. Contra un pilar, lo rompe y se queda aturdido. */
  private ram(s: Step & { kind: 'lure' }, dt: number): void {
    const b = this.bull;
    if (!b) {
      if (Math.hypot(s.at.x - this.x, s.at.y - this.y) > 520 || this.events.some((e) => e.t === 'talk')) return;
      const e = this.put(s.type, s.level, s.at, 0, true);
      e.hp = e.maxHp = 1e12; e.speed = 0; e.xp = 0;
      this.bull = { e, mode: 'apunta', t: CHARGE.aim + 0.6, dx: -1, dy: 0, run: 0 };
      this.events.push({ t: 'talk', lines: s.lines });
      return;
    }
    const e = b.e;
    e.hp = e.maxHp; e.frozen = 0; e.speed = 0;
    b.t -= dt;
    if (b.mode === 'apunta') {
      // Los pilares en pie le dan su fuerza mientras apunta.
      if (Math.floor((b.t + dt) / 0.34) !== Math.floor(b.t / 0.34)) for (const [k, p] of s.pillars.entries()) if (!this.run.seen.includes(k)) this.fx.push({ t: 'feed', x: p.x, y: p.y - 150, to: { x: e.x, y: e.y - e.r * 0.5 } });
      // Hasta el último instante te sigue con la mirada; después ya no corrige.
      if (b.t > CHARGE.lock) { const d = Math.hypot(this.x - e.x, this.y - e.y) || 1; b.dx = (this.x - e.x) / d; b.dy = (this.y - e.y) / d; }
      if (b.t <= 0) { b.mode = 'corre'; b.run = 0; }
    } else if (b.mode === 'corre') {
      const v = CHARGE.speed * dt, z = this.zone.bounds;
      e.x += b.dx * v; e.y += b.dy * v; b.run += v;
      if (Math.floor((b.run - v) / 74) !== Math.floor(b.run / 74)) this.fx.push({ t: 'stomp', x: e.x, y: e.y + e.r * 0.7 });
      if (Math.hypot(e.x - this.x, e.y - this.y) < e.r + 22) this.hurtPlayer(e.damage * 1.5, e);
      const i = s.pillars.findIndex((p, k) => !this.run.seen.includes(k) && Math.hypot(p.x - e.x, p.y - 20 - e.y) < CHARGE.r);
      if (i >= 0) {
        this.run.seen.push(i); this.run.count = this.run.seen.length;
        this.map.open(this.zone.structures.filter((q) => q.gone?.[0] === this.run.step && q.gone[1] === i));
        this.fx.push({ t: 'pillar', x: s.pillars[i].x, y: s.pillars[i].y });
        this.events.push({ t: 'count', name: s.text, n: this.run.count, of: s.pillars.length });
        b.mode = 'aturdido'; b.t = CHARGE.stun;
        if (this.run.count >= s.pillars.length) { this.fx.push({ t: 'poof', x: e.x, y: e.y }); this.enemies = this.enemies.filter((o) => o !== e); this.bull = undefined; this.finishStep(); }
      } else if (b.run > CHARGE.reach || e.x < z.x0 + 40 || e.x > z.x1 - 40 || e.y < z.y0 + 40 || e.y > z.y1 - 40) { e.x = Math.max(z.x0 + 60, Math.min(z.x1 - 60, e.x)); e.y = Math.max(z.y0 + 60, Math.min(z.y1 - 60, e.y)); b.mode = 'aturdido'; b.t = 0.8; }
    } else if (b.t <= 0) { b.mode = 'apunta'; b.t = CHARGE.aim; }
  }

  /** Rayos que caen cerca de donde vas: el círculo avisa y hay que salir. También alcanzan a los monstruos. */
  /** Mientras usas tu elemento, y un momento después, los rayos no te hieren ni te buscan. */
  private sheltered = 0;
  private storm(dt: number): void {
    this.sheltered = this.later ? 0.7 : Math.max(0, this.sheltered - dt);
    const s = this.onSite ? this.task : undefined, every = s?.kind === 'search' ? s.bolts : undefined;
    for (const b of this.bolts) {
      const before = b.t; b.t -= dt;
      if (before <= 0 || b.t > 0) continue;
      this.fx.push({ t: 'thunder', x: b.x, y: b.y });
      if (!this.sheltered && Math.hypot(b.x - this.x, b.y - this.y) < BOLT.r) this.hurtPlayer(this.stats.maxHp * BOLT.hurt + this.stats.defense, b);
      for (const e of [...this.enemies]) if (!e.dead && Math.hypot(b.x - e.x, b.y - e.y) < BOLT.r + e.r) this.hurt(e, e.maxHp * 0.45);
    }
    this.bolts = this.bolts.filter((b) => b.t > -BOLT.flash);
    if (!every || inside(this.zone.town, this)) { this.nextBolt = 2; return; }
    if (this.sheltered || (this.nextBolt -= dt) > 0) return;
    this.nextBolt = every;
    const last = this.prints[this.prints.length - 1] ?? this, lead = this.still ? 0 : 90, d = Math.hypot(this.x - last.x, this.y - last.y) || 1, j = () => (this.rng() - 0.5) * 70;
    this.bolts.push({ x: this.x + ((this.x - last.x) / d) * lead + j(), y: this.y + ((this.y - last.y) / d) * lead + j(), t: BOLT.warn });
    const b = this.bolts[this.bolts.length - 1];
    this.fx.push({ t: 'cloud', x: b.x, y: b.y, delay: BOLT.warn });
  }

  protected override hurtPlayer(raw: number, from: Point): void {
    const before = this.hp, s = this.task;
    super.hurtPlayer(raw, from);
    if (this.sap > 0 && this.hp < before && s?.kind === 'search' && s.carry) this.sap = Math.max(0.01, this.sap - s.carry.secs * 0.22);
  }
  /** Cuánto se ve tenso un hilo, de 0 a 1; a partir de 1 ya avisa a los suyos. */
  silk(i: number): number {
    if (this.loose.has(i)) return 0;
    const k = (this.time + i * 1.37) % SILK.every;
    return k < SILK.taut ? 1 : Math.max(0, 1 - (SILK.every - k) / SILK.warn) * 0.9;
  }
  /** Otro nido menos. */
  private crack(i: number): void {
    const s = this.task;
    if (s?.kind !== 'nests' || this.run.seen.includes(i)) return;
    this.run.seen.push(i); this.run.count = this.run.seen.length;
    this.events.push({ t: 'count', name: s.text, n: this.run.count, of: s.eggs.length }, { t: 'step' });
    if (this.run.count >= s.eggs.length) this.finishStep();
  }
  /** Lo que hace el bosque: raíces, savia que gotea, nidos, el claro que engaña y los hilos. */
  private wild(dt: number): void {
    const s = this.onSite ? this.task : undefined, was = this.was;
    this.was = { x: this.x, y: this.y };
    for (const r of this.roots) {
      const before = r.t; r.t -= dt;
      if (before <= 0 || r.t > 0) continue;
      this.fx.push({ t: 'stomp', x: r.x, y: r.y });
      if (Math.hypot(r.x - this.x, (r.y - this.y - 14) * 1.3) < ROOT.r + 12) this.hurtPlayer(this.stats.maxHp * ROOT.hurt + this.stats.defense, r);
    }
    this.roots = this.roots.filter((r) => r.t > -ROOT.up);
    if (this.events.some((e) => e.t === 'talk')) return;
    if (s?.kind === 'parley') {
      const now = s.stands[this.run.count], d = Math.hypot(now.at.x - this.x, now.at.y - this.y);
      if (d < 118) {
        this.roots = []; this.nextRoot = 1.8;
        this.events.push({ t: 'talk', lines: now.lines, then: () => { this.fx.push({ t: 'poof', x: now.at.x, y: now.at.y }); if (++this.run.count >= s.stands.length) this.finishStep(); else this.events.push({ t: 'count', name: s.text, n: this.run.count, of: s.stands.length }, { t: 'step' }); } });
      } else if (d < 760 && (this.nextRoot -= dt) <= 0) {
        this.nextRoot = s.every;
        // Una fila hacia ti; cada vez que la alcanzas, abre más el abanico.
        const a = Math.atan2(this.y - now.at.y, this.x - now.at.x), fans = [[0], [0, this.rng() < 0.5 ? 1 : -1], [-1, 0, 1]][Math.min(2, this.run.count)];
        for (const f of fans) for (let i = 0; i < 9; i++) { const q = a + f * 0.42, r = 130 + i * 86; this.roots.push({ x: now.at.x + Math.cos(q) * r, y: now.at.y + 14 + Math.sin(q) * r, t: ROOT.warn + i * 0.07 }); }
      }
    } else if (s?.kind === 'search' && s.carry && this.sap > 0 && !this.later && (this.sap -= dt) <= 0) {
      this.sap = 0;
      this.events.push({ t: 'fail', name: 'Se ha derramado todo', text: 'Vuelve al manantial, llena otra vez y ve por donde haya menos monstruos' }, { t: 'step' });
    } else if (s?.kind === 'nests') {
      s.eggs.forEach((p, i) => {
        if (this.run.seen.includes(i) || Math.hypot(p.x - this.x, p.y - this.y) > WAKE || [...this.brood.values()].some((b) => b.i === i)) return;
        const e = this.put('nido', s.level, p, 0);
        e.speed = 0;
        this.brood.set(e, { i, t: 0.8, at: p });
      });
      for (const [e, b] of this.brood) {
        // No se mueve aunque lo empujen.
        e.x = b.at.x; e.y = b.at.y;
        if (Math.hypot(e.x - this.x, e.y - this.y) > HATCH.near || e.frozen > 0 || (b.t -= dt) > 0) continue;
        b.t = HATCH.every;
        if (this.enemies.length - this.brood.size >= HATCH.max) continue;
        const a = this.rng() * 6.28, c = this.put(s.types[Math.floor(this.rng() * s.types.length)], s.level, { x: e.x + Math.cos(a) * 52, y: e.y + 20 + Math.abs(Math.sin(a)) * 30 }, 6);
        c.r *= 0.72; c.hp = c.maxHp *= 0.45; c.damage *= 0.6; c.xp = Math.max(1, Math.round(c.xp * 0.3)); c.speed *= 1.15;
        this.fx.push({ t: 'poof', x: c.x, y: c.y });
      }
    } else if (s?.kind === 'lost') {
      const dx = this.x - s.at.x, dy = this.y - s.at.y;
      if (!this.astray) { this.astray = Math.abs(dx) < s.half.x - 120 && Math.abs(dy) < s.half.y - 90; return; }
      const way: Way | undefined = dx > s.half.x - 62 ? 'e' : dx < 62 - s.half.x ? 'o' : dy < 50 - s.half.y ? 'n' : dy > s.half.y - 50 ? 's' : undefined;
      if (!way) return;
      const right = way === s.route[this.run.count];
      this.enemies = this.enemies.filter((e) => this.nest.has(e));
      if (right) { this.run.count++; this.events.push({ t: 'count', name: s.text, n: this.run.count, of: s.route.length }, { t: 'step' }); if (this.run.count >= s.route.length) { this.finishStep(); return; } }
      else { this.run.count = 0; this.events.push({ t: 'fail', name: 'Este árbol ya lo has visto', text: 'El bosque te devuelve al principio. Sigue a las mariposas, no a las luces' }, { t: 'step' }); }
      // Se entra en el claro siguiente por el lado contrario.
      const v = WAYS[way], to = { x: v.x ? s.at.x - v.x * (s.half.x - 130) : s.at.x + dx, y: v.y ? s.at.y - v.y * (s.half.y - 110) : s.at.y + dy }, by = { x: to.x - this.x, y: to.y - this.y };
      for (const p of [...this.mates, ...this.prints, ...this.pickups]) { p.x += by.x; p.y += by.y; }
      this.x = to.x; this.y = to.y; this.was = { ...to };
      this.events.push({ t: 'blink' });
      if (!right) for (let i = 0; i < s.foes.n; i++) this.put(s.foes.types[i % s.foes.types.length], s.foes.level, s.at, 150);
    } else if (s?.kind === 'search' && s.threads) {
      for (const [i, t] of this.loose) if (t <= dt) this.loose.delete(i); else this.loose.set(i, t - dt);
      const side = (a: Point, b: Point, p: Point) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)), a = { x: was.x, y: was.y + 15 }, b = { x: this.x, y: this.y + 15 };
      s.threads.forEach(([p, q], i) => {
        if (this.silk(i) < 1 || Math.hypot(a.x - b.x, a.y - b.y) > 200 || side(p, q, a) === side(p, q, b) || side(a, b, p) === side(a, b, q)) return;
        this.loose.set(i, 5);
        this.events.push({ t: 'fail', name: 'Has tocado un hilo tenso', text: 'Las arañas lo han notado. Cruza cuando el hilo deje de brillar' });
        const g = s.guard!;
        if (this.enemies.length < 14) for (let k = 0; k < g.n; k++) { const e = this.put(g.types[k % g.types.length], g.level, { x: this.x + (k % 2 ? 1 : -1) * 260, y: this.y }, 90); this.fx.push({ t: 'poof', x: e.x, y: e.y }); }
      });
    }
  }

  /** Los peligros del viaje: la roca que rueda detrás y la manada que viene de frente. */
  private perils(dt: number): void {
    const s = this.onSite ? this.task : undefined;
    for (const b of this.rubble) {
      const before = b.t; b.t -= dt;
      if (before <= 0 || b.t > 0) continue;
      this.fx.push({ t: 'stomp', x: b.x, y: b.y });
      if (Math.hypot(b.x - this.x, (b.y - this.y) * 1.3) < ROCK.fall + 10) this.hurtPlayer(this.stats.maxHp * ROCK.sting + this.stats.defense, b);
    }
    this.rubble = this.rubble.filter((b) => b.t > -0.2);
    if (this.events.some((e) => e.t === 'talk')) return;
    if (s?.kind === 'flee') {
      const r = this.rock ??= { x: Math.min(s.from, this.x - 560), y: s.at.y, roll: 0 }, gap = this.x - r.x;
      // Corre algo menos que tú; si te alejas mucho, acelera para que se la siga oyendo.
      const v = (this.stats.moveSpeed * ROCK.pace + Math.max(0, gap - 430) * 0.8) * dt;
      r.x += v; r.roll += v; r.y += Math.max(-70 * dt, Math.min(70 * dt, this.y - r.y));
      if (Math.floor((r.roll - v) / 96) !== Math.floor(r.roll / 96)) this.fx.push({ t: 'stomp', x: r.x, y: r.y + 60 });
      if (gap < ROCK.r + 12) {
        // Te atropella, rebota contra la pared y te da otra oportunidad.
        this.grace = 0; this.hurtPlayer(this.stats.maxHp * ROCK.hurt + this.stats.defense, r);
        this.fx.push({ t: 'poof', x: this.x, y: this.y }); this.grace = 1.2;
        r.x = this.x - ROCK.back;
        this.events.push({ t: 'fail', name: 'Te ha alcanzado', text: 'La roca rebota y vuelve a coger carrerilla. Corre hacia la derecha y rodea las piedras' });
      }
      if ((this.nextRubble -= dt) <= 0 && this.x < s.at.x - 320) { this.nextRubble = ROCK.every; this.rubble.push({ x: this.x + (this.still ? 0 : 150) + this.rng() * 150, y: Math.max(s.at.y - 130, Math.min(s.at.y + 150, this.y + (this.rng() - 0.5) * 190)), t: ROCK.warn }); }
      if (this.x > s.at.x) { this.fx.push({ t: 'pillar', x: r.x + 60, y: r.y }); this.rubble = []; this.finishStep(); }
    } else if (s?.kind === 'herd') {
      for (const q of this.runs) {
        if (q.t > 0) { q.t -= dt; q.x = this.x + PACK.ahead; continue; }
        q.x -= PACK.speed * dt;
        for (let i = 0; i < PACK.n; i++) { const p = { x: q.x + i * PACK.gap, y: q.y }; if (Math.abs(p.x - this.x) < 40 && Math.abs(q.y - this.y) < PACK.half) this.hurtPlayer(this.stats.maxHp * PACK.hurt + this.stats.defense, p); }
      }
      this.runs = this.runs.filter((q) => q.x + PACK.n * PACK.gap > this.x - 1000);
      if (this.x > s.at.x) { this.finishStep(); return; }
      if (this.x < s.from || (this.nextRun -= dt) > 0) return;
      this.nextRun = PACK.every;
      // Una calle por donde estás y otra al lado: siempre queda sitio para apartarse.
      const lane = Math.round(this.y / 96) * 96, side = this.rng() < 0.5 ? 1 : -1, busy = (y: number) => this.runs.some((q) => Math.abs(q.y - y) < 50 && q.t > 0);
      for (const y of [lane, lane + 96 * side * (this.rng() < 0.5 ? 2 : 3)]) if (!busy(y) && Math.abs(y) < 780) this.runs.push({ y, t: PACK.warn, x: this.x + PACK.ahead, seed: this.rng() * 12 });
    }
  }

  /** El resto del grupo pisa donde pisaste; al parar junto a una hoguera, se sientan alrededor. */
  private follow(dt: number): void {
    if (!this.mates.length) return;
    const last = this.prints[this.prints.length - 1];
    if (!last || Math.hypot(last.x - this.x, last.y - this.y) > 9) { this.prints.push({ x: this.x, y: this.y }); if (this.prints.length > 60) this.prints.shift(); this.idle = 0; } else this.idle += dt;
    const fire = this.zone.fires.find((f) => Math.hypot(f.x - this.x, f.y - this.y) < 210);
    this.mates.forEach((m, i) => {
      let to = this.prints[this.prints.length - 1 - (i + 1) * 6] ?? m;
      if (fire && this.idle > 0.5) { const own = Math.atan2(this.y - fire.y, this.x - fire.x), a = own + ((i + 1) / (this.mates.length + 1)) * Math.PI * 2; to = { x: fire.x + Math.cos(a) * 104, y: fire.y + 8 + Math.sin(a) * 66 }; }
      const dx = to.x - m.x, dy = to.y - m.y, d = Math.hypot(dx, dy), v = Math.max(260, this.stats.moveSpeed * (d > 120 ? 1.5 : 1.05)) * dt;
      if (d > 900) { m.x = to.x; m.y = to.y; return; }
      m.moving = d > 5;
      if (m.moving) { m.x += dx * Math.min(1, v / d); m.y += dy * Math.min(1, v / d); m.dx = dx; m.dy = dy; }
      else if (fire && this.idle > 0.5) { m.dx = fire.x - m.x; m.dy = fire.y - m.y; }
    });
  }

  private ambush(at: Point, types: string[], n: number, level: number, spread: number): void {
    this.raiders = Array.from({ length: n }, (_, i) => this.put(types[i % types.length], level, at, spread));
    this.fx.push({ t: 'poof', x: at.x, y: at.y });
  }

  /** Cada oleada de la prueba deja unas piezas: entre todas, un conjunto raro completo para quien juegas. */
  private prize(host: Host, wave: number, of: number): void {
    const each = Math.ceil(SLOTS.length / of), { family, rarity } = host.gift ?? { family: 'guardian' as const, rarity: 1 };
    for (const slot of SLOTS.slice(wave * each, (wave + 1) * each)) {
      const a = this.rng() * Math.PI * 2;
      this.dropGear({ slot, family, rarity }, { x: this.x + Math.cos(a) * 190, y: this.y + Math.sin(a) * 130 }, true);
      // Viene solo: no se queda en el suelo si se sigue adelante.
      this.pickups[this.pickups.length - 1].pulled = true;
    }
    this.drop('vida', wave === of - 1 ? 2 : 1, { x: this.x, y: this.y }, 90);
    this.lull = 2.4;
    if (host.says[wave]) this.events.push({ t: 'talk', lines: [host.says[wave]] });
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
    // Lo que cerraba el paso hasta terminar esto, se abre.
    this.map.open(this.zone.structures.filter((q) => q.gone?.[0] === this.run.step));
    this.roots = []; this.runs = []; this.rock = undefined; this.sap = 0; this.astray = false; this.loose.clear();
    this.run.step++;
    this.run.count = 0;
    this.run.seen = [];
    this.told = this.begun = this.dared = false;
    this.flame = this.flameTime;
    this.hush = this.gust = 0;
    // Lo que no es una conversación se celebra, y se dice con quién hay que hablar ahora.
    const next = this.task, plain = s.kind === 'talk' || s.kind === 'exit' || s.kind === 'choice';
    const got = this.give('', s.reward, !plain);
    if (!plain) this.events.push({ t: 'done', name: s.text.replace(/\. Oleada$/, ''), reward: got, who: next?.kind === 'talk' && !next.comes ? this.nameOf(next.who) : undefined });
    if (s.after) this.events.push({ t: 'talk', lines: s.after });
    if (!this.mates.length || s.joins) this.muster();
    if (s.joins) this.events.push({ t: 'join', who: s.joins });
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
    const hi = this.greeting(v);
    if (hi) return hi.hit ? '!' : '?';
    if (!q || this.late(q) || this.run.sides[q.id] === PAID || this.run.step < 1) return undefined;
    return this.run.sides[q.id] === undefined || this.ready(q) || 'forge' in q.goal || 'casts' in q.goal || 'song' in q.goal ? '!' : '?';
  }

  /** Pide vencer monstruos que ya no quedan. */
  private late(q: Side): boolean { return this.cleared && ('types' in q.goal || 'elite' in q.goal || 'streak' in q.goal) && this.run.sides[q.id] === undefined; }
  /** Encargo que trae algo para este habitante. */
  private parcel(v: Villager): Side | undefined { return this.chapter.sides.find((q) => 'to' in q.goal && this.nameOf(q.goal.to) === v.name && this.pending(q)); }

  /** Encargo en el que este habitante espera a alguien del grupo, y si es quien juegas. */
  private greeting(v: Villager): { q: Side; needs: Element; lines: Line[]; hit: boolean } | undefined {
    for (const q of this.chapter.sides) if ('greet' in q.goal && this.pending(q)) { const g = q.goal.greet.find((x) => x.who === v.id && !this.run.found.includes(`${q.id}:${v.id}`)); if (g) return { q, needs: g.needs, lines: g.lines, hit: g.needs === this.element }; }
    return undefined;
  }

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
    if (s?.kind === 'boss' && this.host) list.push({ d: near(this.host.at) - 90, it: { kind: 'host', label: 'Aceptar el combate' } });
    if (!this.later) for (const q of this.chapter.sides) if (!('still' in q.goal && q.goal.still)) for (const p of this.sideSpots(q)) list.push({ d: near(p) - 20, it: { kind: 'spot', label: p.label, spot: p, side: q } });
    if (!this.later && !(s?.kind === 'search' && s.still)) if (s?.kind === 'search' && s.carry && this.sap <= 0) list.push({ d: near(s.carry) - 20, it: { kind: 'spot', label: s.carry.label, spot: { ...s.carry, lines: [] } } }); else for (const p of this.spotsLeft(s)) list.push({ d: near(p) - 20, it: { kind: 'spot', label: p.label, spot: p } });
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
    const it = this.state === 'playing' && !this.crossed && !this.later && !this.events.some((e) => e.t === 'talk') ? this.near : undefined;
    if (!it) return undefined;
    if (it.kind === 'fire') {
      this.hp = this.stats.maxHp;
      this.run.fire = it.n;
      this.fx.push({ t: 'heal' });
      const s = this.onSite ? this.task : undefined;
      if (s?.kind === 'rest' && s.fire === it.n) {
        this.run.hour = 21.5;
        this.events.push({ t: 'camp', on: true }, { t: 'talk', lines: s.lines, then: () => { this.run.hour = 7; this.events.push({ t: 'camp', on: false }); this.finishStep(); } });
      } else this.events.push({ t: 'fire', rest: true });
    } else if (it.kind === 'host') {
      this.dared = true;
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
      this.crossed = true;
      this.events.push({ t: 'travel' });
    } else if (it.kind === 'exit') {
      this.leave();
    } else {
      const s = this.task, q = this.chapter.sides.find((x) => x.from === it.who.id), brought = this.parcel(it.who), knows = this.clue(it.who), hi = this.greeting(it.who);
      if (s?.kind === 'talk' && s.who === it.who.id) this.events.push({ t: 'talk', lines: s.lines, then: () => this.finishStep() });
      else if (s?.kind === 'choice' && s.who === it.who.id) this.events.push({ t: 'talk', lines: s.lines, choices: s.options, then: (n) => {
        const o = s.options[n] ?? s.options[0];
        this.events.push({ t: 'talk', lines: o.lines, then: () => { if (o.ok === false) return; this.give('', o.reward); this.finishStep(); } });
      } });
      else if (brought) this.events.push({ t: 'talk', lines: (brought.goal as { hand: Line[] }).hand, then: () => this.pay(brought) });
      else if (knows && 'clues' in knows.goal) this.events.push({ t: 'talk', lines: knows.goal.clues.find((c) => c.who === it.who.id)!.lines, then: () => { this.run.found.push(`${knows.id}:${it.who.id}`); this.progress(knows); } });
      else if (hi?.hit) this.events.push({ t: 'talk', lines: hi.lines, then: () => { this.run.found.push(`${hi.q.id}:${it.who.id}`); this.progress(hi.q); this.events.push({ t: 'step' }); } });
      else if (hi) this.events.push({ t: 'talk', lines: [...it.who.idle, ['voz', `Busca a alguien con la mirada. Querrá hablar con ${NAMES[hi.needs]}.`]], then: () => this.events.push({ t: 'need', who: hi.needs }) });
      else if (q && this.run.step > 0 && this.run.sides[q.id] === undefined && !this.late(q)) {
        this.run.sides[q.id] = 0;
        if (q.lend) this.loot.push(q.lend);
        if (this.gear.some((i) => i.slot === 'brazos')) this.practice('wear');
        // Lo recién aceptado no quita la guía a otro encargo ya elegido.
        if (this.task?.kind === 'help' && !this.tracked) this.run.track = q.id;
        this.events.push({ t: 'talk', lines: q.ask, then: () => this.begin(q) }, { t: 'step' });
      }
      else if (q && this.pending(q) && ('forge' in q.goal || 'casts' in q.goal || 'song' in q.goal) && !this.ready(q)) this.begin(q);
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
    if ('song' in q.goal) this.events.push({ t: 'song', lengths: q.goal.song, then });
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
    // No es un sitio que atender, sino de donde se trae lo que hace falta.
    if (i < 0 && s.carry) { this.sap = s.carry.secs; this.fx.push({ t: 'pick', kind: 'iman' }); this.events.push({ t: 'step' }); return; }
    this.sap = 0;
    if (p.needs && p.needs !== this.element) { this.events.push({ t: 'need', who: p.needs }); return; }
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
      this.fuses.push({ x: p.x, y: p.y, i, left: s.fuse, full: s.fuse });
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
