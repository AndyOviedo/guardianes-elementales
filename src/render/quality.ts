/** Opciones gráficas. Son de cada dispositivo: no viajan con la partida a la nube. */
export type Level = 'baja' | 'media' | 'alta';
export interface Look {
  /** Cuadros por segundo como mucho. */
  fps: 30 | 60;
  /** Píxeles reales por cada píxel de la página. */
  sharp: Level;
  /** Cantidad de chispas y destellos de los ataques. */
  effects: Level;
  /** Luces de faroles, hogueras y ventanas de noche. */
  lights: boolean;
  /** Motas, luciérnagas y rayos de sol. */
  motes: boolean;
  /** Lluvia, nieve, viento y tormentas en Historia. */
  weather: boolean;
  /** Ilustraciones que se mueven en el menú. */
  living: boolean;
}
export type Mode = 'auto' | Level | 'propia';
export interface Settings { mode: Mode; /** Nivel al que ha llegado el modo automático. */ found?: Level; own: Look; meter: boolean }

export const LEVELS: Level[] = ['baja', 'media', 'alta'];
export const PRESETS: Record<Level, Look> = {
  baja: { fps: 30, sharp: 'baja', effects: 'baja', lights: false, motes: false, weather: true, living: false },
  media: { fps: 60, sharp: 'media', effects: 'media', lights: true, motes: true, weather: true, living: true },
  alta: { fps: 60, sharp: 'alta', effects: 'alta', lights: true, motes: true, weather: true, living: true },
};
export const SHARP: Record<Level, number> = { baja: 1.2, media: 1.6, alta: 2 };
/** Efectos a la vez como mucho, y parte de las chispas que se dibuja. */
export const EFFECTS: Record<Level, { max: number; sparks: number }> = { baja: { max: 320, sparks: 0.35 }, media: { max: 800, sparks: 0.7 }, alta: { max: 1500, sparks: 1 } };

/** Por dónde empezar según lo que cuenta el navegador. El resto lo decide lo que se mida jugando. */
export function guess(d: { memory?: number; cores?: number; touch: boolean }): Level {
  if ((d.memory ?? 8) <= 2 || (d.cores ?? 8) <= 2) return 'baja';
  if (d.touch && ((d.memory ?? 8) <= 4 || (d.cores ?? 8) <= 4)) return 'media';
  return 'alta';
}

const isLevel = (v: unknown): v is Level => LEVELS.includes(v as Level);
export function clean(raw: any): Settings {
  const o = raw?.own ?? {}, base = PRESETS.alta, yes = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);
  return {
    mode: raw?.mode === 'propia' || isLevel(raw?.mode) ? raw.mode : 'auto',
    ...(isLevel(raw?.found) && { found: raw.found }),
    own: { fps: o.fps === 30 ? 30 : 60, sharp: isLevel(o.sharp) ? o.sharp : base.sharp, effects: isLevel(o.effects) ? o.effects : base.effects, lights: yes(o.lights, true), motes: yes(o.motes, true), weather: yes(o.weather, true), living: yes(o.living, true) },
    meter: yes(raw?.meter, false),
  };
}
export const lookOf = (s: Settings, start: Level): Look => (s.mode === 'propia' ? s.own : PRESETS[s.mode === 'auto' ? s.found ?? start : s.mode]);

/** Mira si el juego va fluido. Avisa cuando lleva varios segundos seguidos sin llegar: un tirón suelto no cuenta. */
export class Pace {
  private time = 0;
  private frames = 0;
  private slow = 0;
  private warm = 3;
  constructor(private window = 4, private strikes = 2) {}
  reset(): void { this.time = this.frames = this.slow = 0; this.warm = 3; }
  /** `ms`: lo que tardó el cuadro. Devuelve si hay que bajar un nivel. */
  tick(ms: number, target: number): boolean {
    // Volver de otra pestaña o cargar algo no dice nada del dispositivo.
    if (ms > 400) return false;
    const s = ms / 1000;
    if (this.warm > 0) { this.warm -= s; return false; }
    this.time += s;
    this.frames++;
    if (this.time < this.window) return false;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;
    this.slow = fps < target * 0.75 ? this.slow + 1 : 0;
    if (this.slow < this.strikes) return false;
    this.reset();
    return true;
  }
}

// --- En este dispositivo -------------------------------------------------------

const KEY = 'guardianes-graficos';
const here = typeof window !== 'undefined';
const first: Level = here ? guess({ memory: (navigator as { deviceMemory?: number }).deviceMemory, cores: navigator.hardwareConcurrency, touch: matchMedia('(hover: none) and (pointer: coarse)').matches }) : 'alta';
const read = (): Settings => { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return clean({}); } };
export let settings: Settings = here ? read() : clean({});
/** Lo que vale ahora mismo. */
export let look: Look = lookOf(settings, first);
/** Nivel elegido por el modo automático. */
export const autoLevel = (): Level => settings.found ?? first;

const watchers: (() => void)[] = [];
export const onLook = (fn: () => void): void => { watchers.push(fn); };
export function setGraphics(next: Partial<Settings>): void {
  settings = clean({ ...settings, ...next });
  look = lookOf(settings, first);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* dura hasta cerrar */ }
  for (const f of watchers) f();
}
/** Al tocar una opción suelta se parte de lo que se estaba viendo. */
export const setOne = (part: Partial<Look>): void => setGraphics({ mode: 'propia', own: { ...look, ...part } });
/** Elegir «Automática» vuelve a probar desde el principio. */
export const setMode = (mode: Mode): void => { settings = { ...settings, found: undefined }; setGraphics({ mode, own: mode === 'propia' ? { ...look } : settings.own }); };

const pace = new Pace();
/** Un cuadro de partida. En automático baja un nivel si el dispositivo no llega. Devuelve si lo ha hecho. */
export function measureFrame(ms: number): boolean {
  if (settings.mode !== 'auto') return false;
  const at = LEVELS.indexOf(autoLevel());
  if (!pace.tick(ms, look.fps) || !at) return false;
  setGraphics({ found: LEVELS[at - 1] });
  return true;
}
export const restartPace = (): void => pace.reset();
