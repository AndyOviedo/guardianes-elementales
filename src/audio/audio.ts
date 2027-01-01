import { readChoices, type Place } from './lugares';
import { LIGHT, legAt, type Fx, type World } from '../core/world';
import type { Element } from '../data/characters';
import { AMBIENT, ambience, themeOf } from './ambiente';
import catalog from '../../assets/sonido/musica/canciones.json';

/** Una canción del catálogo. `uso` dice cuándo suena. */
export interface Song { id: string; titulo: string; uso: string; animo: string; bpm: number; tono: string; segundos: number; instrumentos: string[] }
export const SONGS: Song[] = catalog;
export type Mood = 'menu' | 'tienda' | 'partida' | 'pueblo' | 'campo' | 'jefe' | 'victoria' | 'derrota';

const urls = (files: Record<string, string>) => new Map(Object.entries(files).map(([p, u]) => [p.split('/').pop()!.replace(/\.\w+$/, ''), u]));
const EFFECTS = urls(import.meta.glob<string>('/assets/sonido/efectos/*.{wav,mp3,ogg}', { eager: true, query: '?url', import: 'default' }));
const VOICES = urls(import.meta.glob<string>('/assets/sonido/voces/*.{wav,mp3,ogg}', { eager: true, query: '?url', import: 'default' }));
const MUSIC = urls(import.meta.glob<string>('/assets/sonido/musica/*.{mp3,ogg,wav}', { eager: true, query: '?url', import: 'default' }));

// --- Volumen ------------------------------------------------------------------

const KEY = 'guardianes-elementales:sonido';
export interface Volumes { music: number; effects: number; voices: number }
const unit = (v: unknown, or: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : or);
function load(): Volumes {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Volumes>;
    return { music: unit(d.music, 0.6), effects: unit(d.effects, 0.8), voices: unit(d.voices, 0.9) };
  } catch { return { music: 0.6, effects: 0.8, voices: 0.9 }; }
}
export const volumes = load();
export function setVolume(which: keyof Volumes, v: number): void {
  volumes[which] = unit(v, volumes[which]);
  try { localStorage.setItem(KEY, JSON.stringify(volumes)); } catch { /* solo se pierde el ajuste */ }
  if (ctx && bus) bus.gain.setTargetAtTime(volumes.effects ** 2, ctx.currentTime, 0.02);
  if (ctx && voiceBus) voiceBus.gain.setTargetAtTime(voiceGain(), ctx.currentTime, 0.02);
}

// --- Efectos ------------------------------------------------------------------

let ctx: AudioContext | undefined;
let bus: GainNode | undefined;
let voiceBus: GainNode | undefined;
const voiceGain = () => volumes.voices ** 2 * 1.5;
const buffers = new Map<string, AudioBuffer>();
const lastAt = new Map<string, number>();
let voices = 0;
const MAX_VOICES = 22;

/** El navegador solo deja sonar tras el primer clic o tecla. */
function unlock(): void {
  if (!ctx) {
    ctx = new AudioContext();
    bus = ctx.createGain();
    bus.gain.value = volumes.effects ** 2;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.15;
    bus.connect(limiter).connect(ctx.destination);
    voiceBus = ctx.createGain();
    voiceBus.gain.value = voiceGain();
    voiceBus.connect(limiter);
    for (const [name, url] of [...[...EFFECTS].filter(([n]) => !n.startsWith('amb_')), ...[...VOICES].filter(([n]) => !n.startsWith('elige')).map(([n, u]) => [`voz_${n}`, u] as const)]) {
      fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).then((b) => buffers.set(name, b)).catch(() => console.warn('Sonido no disponible:', name));
    }
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
  blocked = false;
}
// En móvil no basta con apoyar el dedo: cuenta al levantarlo.
for (const e of ['pointerdown', 'pointerup', 'click', 'keydown'] as const) addEventListener(e, unlock, true);

interface Shot { vol?: number; rate?: number; pan?: number; gap?: number; key?: boolean }
/** `gap`: segundos mínimos entre dos iguales. `key`: suena aunque haya muchos a la vez. */
export function sfx(name: string, { vol = 1, rate = 1, pan = 0, gap = 0.05, key = false }: Shot = {}): void {
  const b = buffers.get(name);
  if (!ctx || !bus || !b || ctx.state !== 'running' || !volumes.effects) return;
  const now = ctx.currentTime;
  if (now - (lastAt.get(name) ?? -9) < gap || (!key && voices >= MAX_VOICES)) return;
  lastAt.set(name, now);
  const src = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner();
  src.buffer = b;
  src.playbackRate.value = rate;
  g.gain.value = vol;
  p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
  src.connect(g).connect(p).connect(bus);
  voices++;
  src.onended = () => { voices--; src.disconnect(); g.disconnect(); p.disconnect(); };
  src.start();
}

const loops = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
/** Sonido continuo, como la lluvia. Sube y baja poco a poco; a cero, se apaga. */
function loop(name: string, level: number): void {
  const now = loops.get(name), b = buffers.get(name);
  if (!ctx || !bus) return;
  if (now) {
    now.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.5);
    if (level > 0) return;
    loops.delete(name);
    now.src.onended = () => { now.src.disconnect(); now.gain.disconnect(); };
    now.src.stop(ctx.currentTime + 2.5);
  } else if (b && level > 0.01 && ctx.state === 'running') {
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = b; src.loop = true; gain.gain.value = 0;
    src.connect(gain).connect(bus);
    gain.gain.setTargetAtTime(level, ctx.currentTime, 0.5);
    src.start();
    loops.set(name, { src, gain });
  }
}
const asked2 = new Set<string>();
/** Los sonidos del lugar. Cada uno se trae la primera vez que hace falta: en Hordas no se usan. */
export function placeSound(zone?: string, now = { night: 0, wet: 0, fire: 9999 }): void {
  const want = zone ? ambience(zone, now) : {};
  for (const k of AMBIENT) {
    const name = `amb_${k}`, level = want[k] ?? 0, url = EFFECTS.get(name);
    if (level > 0.01 && ctx && url && !buffers.has(name) && !asked2.has(name)) {
      asked2.add(name);
      fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b)).then((b) => buffers.set(name, b)).catch(() => console.warn('Sonido no disponible:', name));
    }
    loop(name, level > 0.01 ? level : 0);
  }
}
let heard = 0;
/** Lluvia, viento y truenos de Historia. Sin clima, silencio. */
export function weatherSound(c?: { kind: string; k: number; bolts: number }): void {
  const at = (...kinds: string[]) => (c && kinds.includes(c.kind) ? c.k : 0), storm = at('tormenta');
  loop('lluvia', at('lluvia') * 0.3 + storm * 0.48);
  loop('viento', at('viento') * 0.5 + storm * 0.2 + at('nieve') * 0.1 + at('ceniza') * 0.14);
  if (c && c.bolts > heard) { const far = Math.random(); setTimeout(() => sfx('trueno', { vol: 0.75 - far * 0.3, rate: 0.85 + Math.random() * 0.25, key: true }), 250 + far * 900); }
  heard = c?.bolts ?? 0;
}

let speaking: AudioBufferSourceNode | undefined;
/** El personaje habla en japonés: el nombre de su especial, o su frase al evolucionar un ataque. */
export function say(who: Element = hero, line: '' | 'evolucion_' | 'agotada_' | 'danza_' | 'elige_' | 'elige2_' | 'uno_' | 'dos_' | 'tres_' | 'prisa_' | 'fin_' = ''): void {
  const b = buffers.get(`voz_${line}${who}`);
  if (!ctx || !voiceBus || !b || ctx.state !== 'running' || !volumes.voices) return;
  speaking?.stop();
  const src = speaking = ctx.createBufferSource();
  src.buffer = b;
  src.connect(voiceBus);
  src.onended = () => { src.disconnect(); if (speaking === src) speaking = undefined; };
  src.start(ctx.currentTime + 0.12);
}

let asked = '';
/** Frase de la selección de personaje. Se trae al pedirla: son muchas y no hacen falta para jugar. */
export async function quip(who: Element, n: 0 | 1): Promise<void> {
  const name = `${n ? 'elige2_' : 'elige_'}${who}`, url = VOICES.get(name), key = `voz_${name}`;
  asked = name;
  if (!ctx || !url) return;
  if (!buffers.has(key)) try { buffers.set(key, await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer())); } catch { return; }
  // Mientras llegaba pudo elegirse a otro.
  if (asked === name) say(who, n ? 'elige2_' : 'elige_');
}
/** Calla a quien esté hablando. */
export function shush(): void { asked = ''; speaking?.stop(); }

let expStep = 0;
let expAt = 0;
const vary = (n = 0.08) => 1 + (Math.random() * 2 - 1) * n;

/** Sonido de cada suceso del combate. */
export function soundOf(f: Fx, w: World): void {
  const el = w.element, pan = 'x' in f ? (f.x - w.x) / 700 : 0;
  switch (f.t) {
    case 'attack': return sfx(`ataque_${el}`, { vol: 0.34, rate: vary(), gap: 0.09 });
    case 'nova': return sfx(`nova_${el}`, { vol: 0.5, rate: vary(0.05), pan, gap: 0.16 });
    case 'strike': return sfx(`golpe_${el}`, { vol: w.floating ? 0.5 : w.act ? 0.2 : 0.42, rate: vary(), pan, gap: 0.09 });
    case 'well': return sfx(el === 'astral' ? 'agujero' : 'iman', { vol: 0.42, rate: vary(0.05), pan, gap: 0.2 });
    case 'implode': return sfx(`golpe_${el}`, { vol: 0.5, rate: 0.85 * vary(0.05), pan, gap: 0.12 });
    case 'pulse': return sfx('cadena', { vol: 0.13, rate: 1.5 * vary(0.12), pan, gap: 0.12 });
    case 'grove': return sfx('golpe_flora', { vol: 0.6, rate: 0.75, pan, gap: 0.12 });
    case 'blast': return el === 'astral' ? sfx('golpe_astral', { vol: 0.24, rate: 1.3 * vary(0.1), pan, gap: 0.09 }) : sfx('estallido', { vol: 0.3, rate: vary(0.12), pan, gap: 0.09 });
    case 'aura': return sfx(el === 'hielo' || el === 'viento' ? 'ventisca' : 'llamas', { vol: 0.26, rate: vary(0.05), pan, gap: 0.62 });
    case 'pillar': sfx('trueno', { vol: 0.5, rate: 0.9, gap: 0.1, key: true }); return sfx('estallido', { vol: 0.9, rate: 0.55, pan, gap: 0, key: true });
    case 'furia': return sfx('jefe', { vol: 0.6, rate: 1.25, key: true });
    case 'caida': return sfx('estallido', { vol: 0.75, rate: 0.6, pan, gap: 0.1, key: true });
    case 'brinco': return sfx('golpe', { vol: 0.4, rate: 0.6, pan, gap: 0.1 });
    case 'stomp': return sfx('estallido', { vol: 0.26, rate: 0.5, pan, gap: 0.08 });
    case 'barrel': sfx('estallido', { vol: 0.9, rate: 0.6, gap: 0.1, key: true }); return sfx('estallido', { vol: 0.6, rate: 0.95, pan, gap: 0 });
    case 'thunder': return sfx('trueno', { vol: 0.6, rate: 1.25 * vary(0.12), pan, gap: 0.12, key: true });
    case 'bomb': sfx('estallido', { vol: 0.9, rate: 0.55, gap: 0.1, key: true }); return sfx(`nova_${el}`, { vol: 0.85, rate: 0.85, gap: 0.1, key: true });
    case 'bombed': return sfx(`golpe_${el}`, { vol: 0.4, rate: vary(), pan, gap: 0.05 });
    case 'beam': return sfx('haz', { vol: 0.45, rate: vary(0.04), pan, gap: 0.14 });
    case 'charged': return sfx('cadena', { vol: 0.6, rate: 0.62, gap: 0.2, key: true });
    case 'chain': return el === 'flora' ? sfx('latigo', { vol: 0.45, rate: vary(0.08), gap: 0.12 }) : sfx('cadena', { vol: 0.4, rate: vary(0.1), gap: 0.12 });
    case 'hit': return f.doom ? sfx('nova_oscuridad', { vol: 0.35, rate: 1.7, pan, gap: 0.1 }) : f.crit ? sfx('critico', { vol: 0.26, rate: vary(0.1), pan, gap: 0.08 }) : sfx('golpe', { vol: 0.17, rate: vary(0.14), pan, gap: 0.05 });
    case 'death': return sfx('muerte', { vol: 0.24, rate: vary(0.16), pan, gap: 0.06 });
    // El especial ya lleva su propio sonido: estos son los del combate normal.
    case 'quake': return w.act ? undefined : sfx('nova_tierra', { vol: 0.5, rate: vary(0.06), pan, gap: 0.16 });
    case 'echo': return sfx('ataque_tiempo', { vol: 0.2, rate: 1.35 * vary(), pan, gap: 0.09 });
    case 'rift': return w.act ? undefined : sfx('golpe_tiempo', { vol: 0.42, rate: vary(), pan, gap: 0.12 });
    case 'slam': return;
    case 'ignite': sfx('dash', { vol: 0.4, rate: 1.2, key: true }); setTimeout(() => sfx(`nova_${el}`, { vol: 0.6, rate: 1.25, key: true }), 820); return;
    case 'poof': return sfx('nova_oscuridad', { vol: 0.4, rate: 1.4, pan, key: true });
    case 'toss': return sfx('dash', { vol: 0.45, rate: 1.35, key: true });
    case 'pop': return sfx('exp', { vol: 0.3, rate: 0.62 * vary(0.12), pan, gap: 0.06 });
    case 'claw': return sfx('golpe_oscuridad', { vol: 0.3, rate: 1.3 * vary(), pan, gap: 0.08 });
    // Cada tajo del combo suena por su cuenta; el que lo cierra, más fuerte y más grave.
    case 'slash': return el === 'hielo' ? sfx('ataque_hielo', { vol: f.last ? 0.3 : 0.16, rate: (f.last ? 0.95 : 1.35) * vary(0.12), gap: 0.05 }) : undefined;
    case 'frost': return sfx('nova_hielo', { vol: 0.9, rate: 0.7, key: true });
    case 'thaw': return sfx('nova_hielo', { vol: 0.85, rate: 1.15, key: true });
    case 'cocoon': return sfx('tiempo', { vol: 0.6, rate: 0.7, key: true });
    case 'demon': return sfx('nova_oscuridad', { vol: 0.95, rate: 0.62, key: true });
    case 'rage': return sfx('especial_oscuridad', { vol: 0.55, rate: 1.1, key: true });
    case 'rip':
      if (!f.last) return sfx('ataque_oscuridad', { vol: 0.42, rate: 1.6 * vary(0.16), key: true });
      sfx('golpe_tierra', { vol: 0.7, rate: 0.7, key: true });
      return sfx('nova_oscuridad', { vol: 1, rate: 0.72, key: true });
    case 'undemon': return sfx('nova_oscuridad', { vol: 0.5, rate: 1.5, key: true });
    case 'special': if (el === 'astral') return sfx('agujero', { vol: 0.8, rate: 0.7, key: true }); return sfx(`especial_${el}`, { vol: 0.9, gap: 0.5, key: true });
    case 'press': return sfx('nova_astral', { vol: 0.8, rate: 0.6, key: true });
    case 'planet': return sfx('dash', { vol: 0.35, rate: 0.55 * vary(), pan, gap: 0.1 });
    case 'dusk': return sfx('especial_astral', { vol: 0.9, gap: 0.5, key: true });
    case 'dash': sfx('dash', { vol: 0.22, rate: vary(0.05), key: true }); return sfx(`dash_${el}`, { vol: 0.5, rate: vary(0.06), key: true });
    case 'boon': return f.id === 'escudo' ? undefined : sfx('equipo_raro', { vol: 0.5, key: true });
    case 'ward': return sfx('escudo', { vol: 0.6, key: true });
    case 'warded': return sfx('escudo_golpe', { vol: 0.45, rate: vary(), gap: 0.1, key: true });
    case 'wardEnd': return sfx('escudo_golpe', { vol: 0.4, rate: 0.6, key: true });
    case 'stasis': return sfx('tiempo', { vol: 0.9, rate: 0.8, key: true });
    case 'blitz': return sfx('embestida_tiempo', { vol: 0.5, rate: 1.7, key: true });
    case 'stasisEnd': return sfx('tiempo_fin', { vol: 0.8, key: true });
    case 'count':
      if (f.n < 3) return sfx('escudo_golpe', { vol: 0.35, rate: 0.55, key: true });
      sfx('estallido', { vol: 0.8, rate: 0.6, key: true });
      return sfx('nova_tiempo', { vol: 1, rate: 0.7, key: true });
    case 'dust': return sfx('exp', { vol: 0.3, rate: 0.5 * vary(0.2), pan: (f.enemy.x - w.x) / 700, gap: 0.05 });
    case 'hasten': return sfx('listo', { vol: 0.5, rate: 1.2, key: true });
    case 'swift': return sfx('embestida_tiempo', { vol: 0.6, rate: 1.3, key: true });
    case 'edge': return el === 'luz' && w.act && w.act.t > legAt(LIGHT.calm) ? sfx('dash', { vol: 0.32, rate: 1.7 * vary(0.12), gap: 0.09 }) : undefined;
    case 'slow': return sfx('tiempo', { vol: 0.8, key: true });
    case 'slowEnd': return sfx('tiempo_fin', { vol: 0.6, key: true });
    case 'hurt': return sfx(f.grave ? 'herido_grave' : 'herido', { vol: 0.6, rate: vary(0.05), gap: 0.12, key: true });
    case 'heal': return sfx('pocion', { vol: 0.5, key: true });
    case 'level': return sfx('nivel', { vol: 0.55, key: true });
    case 'boss': return sfx('jefe', { vol: 0.8, key: true });
    case 'bossDown': return sfx('jefe_muere', { vol: 0.8, key: true });
    case 'loot': return f.item.rarity >= 2 ? sfx('equipo_raro', { vol: 0.6, key: true }) : sfx('equipo', { vol: 0.45, key: true });
    case 'biome': return sfx('listo', { vol: 0.6, key: true });
    case 'pick':
      if (f.kind === 'iman' || f.kind === 'bomba') return sfx('equipo_raro', { vol: 0.5, key: true });
      if (f.kind === 'moneda') return sfx('moneda', { vol: 0.3, gap: 0.08 });
      // Recoger seguido va subiendo de tono.
      expStep = w.time - expAt < 0.45 ? Math.min(12, expStep + 1) : 0;
      expAt = w.time;
      return sfx('exp', { vol: 0.13, rate: 2 ** (expStep / 24), gap: 0.045 });
  }
}

addEventListener('click', (e) => { if ((e.target as Element2)?.closest?.('button')) sfx('boton', { vol: 0.4, key: true }); }, true);
type Element2 = globalThis.Element | null;

// --- Música -------------------------------------------------------------------

/** Lugares a los que se les puede elegir canción. */
const CHOICES = 'guardianes-elementales:musica';
/** Canción elegida en cada lugar. Sin elegir, suenan las suyas en automático. */
export const choices: Partial<Record<Place, string>> = readChoices((() => { try { return localStorage.getItem(CHOICES); } catch { return null; } })());
export function choose(place: Place, id: string | undefined): void {
  if (id) choices[place] = id; else delete choices[place];
  try { localStorage.setItem(CHOICES, JSON.stringify(choices)); } catch { /* dura hasta cerrar */ }
}
const placeOf = (m: Mood | undefined): Place => (m === 'victoria' || m === 'derrota' ? 'resultado' : m ?? 'menu');

/** Alrededor de la hoguera suena su propio tema. */
export function campfire(on: boolean): void { night = on; queue = []; if (!box) next(true); }
let night = false;
let mood: Mood | undefined;
/** La caja de música suena por encima del ambiente hasta que se cierra. */
let box = false;
let held = false;
let hero: Element = 'fuego';
/** Zona de Historia, para su tema. */
let place = '';
let queue: string[] = [];
let current: { song: Song; el: HTMLAudioElement; gain: number; out: boolean } | undefined;
const leaving = new Set<NonNullable<typeof current>>();
let blocked = true;
let duck = 1;
let duckTo = 1;

/** Baraja una lista sin repetir de entrada la que acaba de sonar. */
export function shuffled(ids: string[], last?: string, rng: () => number = Math.random): string[] {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  if (a.length > 1 && a[0] === last) a.push(a.shift()!);
  return a;
}
const used = (...u: string[]) => SONGS.filter((s) => u.includes(s.uso) && MUSIC.has(s.id)).map((s) => s.id);

function refill(first: boolean): string[] {
  const last = current?.song.id, own = choices[placeOf(mood)];
  // La caja sigue con la siguiente de la lista.
  if (box) return [SONGS[(SONGS.findIndex((s) => s.id === last) + 1) % SONGS.length].id];
  if (night) return used('fogata');
  if (own) return [own];
  switch (mood) {
    case 'jefe': return shuffled(used('jefe'), last);
    case 'victoria': return [...used('victoria'), ...used('calma'), ...used('menu')];
    case 'derrota': return [...used('calma'), ...used('menu')];
    // La partida abre con el tema del personaje y sigue con las de combate.
    case 'partida': return first ? [...used(hero), ...shuffled(used('combate'))] : shuffled([...used('combate'), ...used(hero)], last);
    case 'tienda': return shuffled(used('tienda'), last);
    // Cada pueblo y cada camino tiene el suyo; entre vuelta y vuelta, uno tranquilo.
    case 'pueblo': case 'campo': { const own2 = used(themeOf(place)); return own2.length ? (first ? own2 : [...used('calma').slice(0, 1), ...own2]) : shuffled(used('calma'), last); }
    default: return [...used('menu'), ...used('calma')];
  }
}

function next(first = false): void {
  if (!queue.length) queue = refill(first);
  const id = queue.shift();
  const song = SONGS.find((s) => s.id === id);
  if (!song) return;
  // Si toca la misma en los dos sitios, sigue sonando sin volver a empezar.
  if (current && current.song === song && !current.el.ended) return;
  if (current) { current.out = true; leaving.add(current); }
  const el = new Audio(MUSIC.get(song.id));
  el.volume = 0;
  const mine = current = { song, el, gain: first && leaving.size === 0 ? 0.6 : 0, out: false };
  el.onended = () => { if (current === mine) next(); };
  el.onerror = () => { console.warn('Canción no disponible:', song.id); if (current === mine) current = undefined; };
}

/** Cambia el ambiente musical, con fundido. */
export function setMood(m: Mood, who: Element = hero, zone = ''): void {
  if (m === mood && who === hero && zone === place) return;
  // Cambiar de personaje no corta el tema del lugar.
  if (m === mood && zone && zone === place) { hero = who; return; }
  place = zone;
  // Tras el jefe la partida sigue con otra de combate, no con la de apertura.
  const back = mood === 'jefe' && m === 'partida';
  mood = m;
  hero = who;
  queue = [];
  if (!box) next(!back);
}

// --- Caja de música

/** Pone una canción de la lista, o pausa y sigue si es la que ya suena. */
export function playSong(id: string): void {
  if (box && current?.song.id === id) { held = !held; return; }
  box = true; held = false;
  queue = [id];
  next();
}
export const boxState = () => ({ id: box ? current?.song.id : undefined, held, at: current?.el.currentTime || 0, of: current?.song.segundos ?? 0 });
export function seekSong(part: number): void {
  if (box && current && Number.isFinite(current.el.duration)) current.el.currentTime = part * current.el.duration;
}
/** Al salir vuelve la música del lugar. */
export function closeBox(): void {
  const was = box, own = choices[placeOf(mood)];
  box = held = false;
  queue = [];
  if (was || (own && current?.song.id !== own)) next(true);
}
export const setDuck = (on: boolean): void => { duckTo = on ? 0.4 : 1; };
export const nowPlaying = (): Song | undefined => (blocked ? undefined : current?.song);

setInterval(() => {
  const step = 0.05;
  duck += (duckTo - duck) * 0.15;
  const quiet = blocked || document.hidden || !volumes.music || held;
  for (const t of current ? [current, ...leaving] : [...leaving]) {
    t.gain = Math.max(0, Math.min(1, t.gain + (t.out ? -step : step * 1.4)));
    t.el.volume = Math.min(1, t.gain * duck * volumes.music ** 2 * 0.9);
    if (t.out && !t.gain) { t.el.pause(); t.el.removeAttribute('src'); leaving.delete(t); continue; }
    if (quiet) { if (!t.el.paused) t.el.pause(); } else if (t.el.paused && !t.el.ended) t.el.play().catch((e: Error) => { if (e.name === 'NotAllowedError') blocked = true; });
  }
}, 50);
document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend().catch(() => {}); else if (ctx) ctx.resume().catch(() => {}); });
