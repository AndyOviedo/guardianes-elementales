/** Clima de Historia. Solo ambienta: no cambia el combate. */
export type Weather = 'sol' | 'lluvia' | 'tormenta' | 'viento' | 'nieve' | 'ceniza';
export const WEATHER_NAMES: Record<Weather, string> = { sol: 'Soleado', lluvia: 'Lluvia', tormenta: 'Tormenta', viento: 'Viento fuerte', nieve: 'Nieve', ceniza: 'Lluvia de ceniza' };
/** Qué puede caer en cada sitio, con qué peso y desde qué paso. En Raízalta no sopla el viento hasta que se recupera; en Forja Brasa no cae ceniza hasta que arden los hornos. Las cuevas no están. */
type Chance = [kind: Exclude<Weather, 'sol'>, weight: number, from?: number];
export const SKIES: Record<string, Chance[]> = {
  aldea: [['lluvia', 3], ['tormenta', 1]],
  pradera: [['viento', 3], ['lluvia', 2], ['tormenta', 2]],
  forja: [['viento', 2], ['ceniza', 4, 2]],
  ceniza: [['ceniza', 4], ['viento', 2], ['tormenta', 1]],
  puerto: [['lluvia', 3], ['tormenta', 2, 6]],
  marisma: [['lluvia', 3], ['tormenta', 2], ['viento', 1]],
  raizalta: [['nieve', 2], ['lluvia', 1]],
  callado: [['nieve', 3], ['lluvia', 1], ['viento', 3, 12]],
  santuario: [['nieve', 2], ['viento', 3, 15]],
  garganta: [['viento', 3], ['lluvia', 1]],
  ribera: [['lluvia', 2], ['viento', 3], ['tormenta', 1]],
  viejo: [['lluvia', 3], ['viento', 2]],
  umbria: [['lluvia', 3], ['tormenta', 1]],
  espesura: [['lluvia', 3], ['viento', 2]],
  encrucijada: [['lluvia', 2], ['viento', 1]],
  llanura: [['tormenta', 5], ['viento', 3], ['lluvia', 2]],
};
/** Lo que tarda en llegar y en irse. */
const FADE = 6;

export class Climate {
  kind: Weather = 'sol';
  /** De 0 a 1: cuánto se nota. */
  k = 0;
  /** Suelo mojado o nevado: tarda en cuajar y en irse. */
  soak = 0;
  wet: 'lluvia' | 'nieve' = 'lluvia';
  /** Relámpagos: cuántos van, hace cuánto cayó el último y dónde, de -1 a 1. */
  bolts = 0;
  since = Infinity;
  at = 0;
  private left: number;
  private next = 4;
  private last?: Weather;
  constructor(private zone: string, private rng: () => number = Math.random) { this.left = 22 + rng() * 16; }

  /** Pone un clima ya mismo. */
  set(kind: Weather, secs = 75): void { this.kind = kind; this.left = secs; }

  tick(dt: number, step: number): void {
    const sky = SKIES[this.zone];
    if (!sky) return;
    if ((this.left -= dt) <= 0) this.turn(sky.filter(([, , from]) => step >= (from ?? 0)));
    const to = this.kind === 'sol' ? 0 : Math.min(1, this.left / FADE);
    this.k += Math.max(-dt / FADE, Math.min(dt / FADE, to - this.k));
    const falls = this.kind === 'nieve' ? 'nieve' : this.kind === 'lluvia' || this.kind === 'tormenta' ? 'lluvia' : undefined;
    if (falls && falls !== this.wet && this.soak < 0.02) this.wet = falls;
    this.soak = Math.max(0, Math.min(1, this.soak + (falls === this.wet ? (this.k * dt) / 22 : -dt / 26)));
    this.since += dt;
    if (this.kind === 'tormenta' && this.k > 0.6 && (this.next -= dt) <= 0) { this.next = 6 + this.rng() * 7; this.bolts++; this.since = 0; this.at = this.rng() * 1.6 - 0.8; }
  }

  /** Entre un mal tiempo y otro siempre sale el sol, y no se repite el anterior si hay más. */
  private turn(open: Chance[]): void {
    if (this.kind !== 'sol' || !open.length) { this.kind = 'sol'; this.left = 40 + this.rng() * 30; return; }
    const other = open.filter(([w]) => w !== this.last), list = other.length ? other : open;
    let r = this.rng() * list.reduce((s, [, w]) => s + w, 0);
    this.kind = this.last = (list.find(([, w]) => (r -= w) < 0) ?? list[0])[0];
    this.left = 60 + this.rng() * 30;
  }
}
