import { sanitize, type SaveData } from './save';

/** Partida guardada en la nube. `rev` sube en 1 con cada escritura. */
export interface Remote { rev: number; data: string }
/** Con qué cuenta y versión coincidió por última vez este equipo. */
export interface Link { uid: string; rev: number; data: string }
export interface User { uid: string; email: string }

export interface Backend {
  read(uid: string): Promise<Remote | null>;
  /** Escribe solo si la nube sigue en `expected` (0: aún no hay partida). Si no, devuelve null. */
  write(uid: string, data: string, expected: number): Promise<Remote | null>;
}

/** Texto comparable: dos partidas iguales dan siempre el mismo. */
export const pack = (d: SaveData): string => JSON.stringify(sanitize(d));
export const unpack = (data: string): SaveData => sanitize(JSON.parse(data));

export const isBlank = (d: SaveData): boolean =>
  !d.coins && !d.bestTime && !d.items.length && !Object.values(d.supplies).some(Boolean)
  && Object.values(d.characters).every((c) => c.level === 1 && !c.xp) && !Object.keys(d.story.heroes).length;

export type Plan = 'nada' | 'subir' | 'bajar' | 'preguntar';

/** Decide sin perder progreso: solo reemplaza lo que ya está a salvo o vacío; en la duda, pregunta. */
export function plan(uid: string, local: SaveData, link: Link | null, remote: Remote | null): Plan {
  const mine = pack(local);
  if (remote && pack(unpack(remote.data)) === mine) return 'nada';
  if (link?.uid === uid) {
    if (!remote) return 'subir';
    const changed = mine !== link.data;
    if (remote.rev === link.rev) return changed ? 'subir' : 'nada';
    return changed ? 'preguntar' : 'bajar';
  }
  if (isBlank(local)) return remote ? 'bajar' : 'subir';
  // Progreso de otra cuenta: no se mezcla sin preguntar.
  return remote || link ? 'preguntar' : 'subir';
}

export type Status = 'invitado' | 'sincronizando' | 'guardado' | 'pendiente';

export interface SyncHost {
  get(): SaveData;
  /** Cambia la partida de este equipo por otra. */
  adopt(d: SaveData): void;
  /** Falso en mitad de un combate o de otra pantalla: entonces no se reemplaza nada. */
  canReplace(): boolean;
  link(): Link | null;
  setLink(l: Link | null): void;
  /** Aparta el progreso que se va a reemplazar. */
  archive(data: string): void;
  /** Borra el progreso apartado. */
  forget(): void;
  ask(local: SaveData, remote: SaveData | null): Promise<'equipo' | 'nube'>;
  /** Partida nueva. */
  fresh(): SaveData;
  onStatus(s: Status): void;
}

const RETRY_MS = 60_000;

export class CloudSync {
  user: User | null = null;
  status: Status = 'invitado';
  private running: Promise<void> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private due = Infinity;

  constructor(private backend: Backend, private host: SyncHost) {}

  private set(s: Status): void {
    this.status = s;
    this.host.onStatus(s);
  }

  async setUser(user: User | null): Promise<void> {
    this.user = user;
    if (user) return this.sync();
    clearTimeout(this.timer);
    this.due = Infinity;
    this.set('invitado');
  }

  /** Hay cambios: sube dentro de `ms`, o antes si ya había una subida prevista. */
  touch(ms: number): void {
    if (!this.user) return;
    const at = Date.now() + ms;
    if (at >= this.due) return;
    clearTimeout(this.timer);
    this.due = at;
    this.timer = setTimeout(() => { this.due = Infinity; void this.sync(); }, ms);
  }

  get dirty(): boolean {
    const link = this.host.link();
    return !!this.user && (link?.uid !== this.user.uid || link.data !== pack(this.host.get()));
  }

  /** Una sincronización a la vez; quien llega mientras tanto espera a la misma. */
  sync(): Promise<void> {
    return this.running ??= this.run().finally(() => { this.running = undefined; });
  }

  private async run(): Promise<void> {
    const { user, host } = this;
    if (!user) return;
    this.set('sincronizando');
    const gone = () => this.user?.uid !== user.uid;
    try {
      // Si otro equipo escribe justo a la vez, se vuelve a mirar.
      for (let tries = 0; tries < 4; tries++) {
        const remote = await this.backend.read(user.uid);
        if (gone()) return;
        let todo = plan(user.uid, host.get(), host.link(), remote);
        if (todo === 'nada') {
          if (remote) host.setLink({ uid: user.uid, rev: remote.rev, data: pack(host.get()) });
          return this.set('guardado');
        }
        if (todo !== 'subir' && !host.canReplace()) return this.set('pendiente');
        if (todo === 'preguntar') {
          const keep = await host.ask(host.get(), remote && unpack(remote.data));
          if (gone()) return;
          todo = keep === 'equipo' ? 'subir' : 'bajar';
          if (todo === 'subir' && remote) host.archive(remote.data);
        }
        if (todo === 'bajar') {
          host.archive(pack(host.get()));
          const next = remote ? unpack(remote.data) : host.fresh();
          host.adopt(next);
          if (remote) {
            host.setLink({ uid: user.uid, rev: remote.rev, data: pack(next) });
            return this.set('guardado');
          }
        }
        const data = pack(host.get());
        const done = await this.backend.write(user.uid, data, remote?.rev ?? 0);
        if (gone()) return;
        if (!done) continue;
        host.setLink({ uid: user.uid, rev: done.rev, data });
        // Lo ganado mientras se subía va en la próxima.
        if (this.dirty) this.touch(RETRY_MS / 2);
        return this.set('guardado');
      }
      throw new Error('La nube no deja de cambiar');
    } catch (e) {
      if (gone()) return;
      console.warn('No se pudo sincronizar:', e);
      this.set('pendiente');
      this.touch(RETRY_MS);
    }
  }

  /** Sube lo pendiente y deja el equipo limpio para quien venga. Devuelve false si no se pudo subir. */
  async leave(signOut: () => Promise<void>): Promise<boolean> {
    await this.running;
    if (this.dirty || this.status !== 'guardado') await this.sync();
    if (this.dirty || this.status !== 'guardado') return false;
    await signOut();
    await this.setUser(null);
    this.host.archive(pack(this.host.get()));
    this.host.setLink(null);
    this.host.adopt(this.host.fresh());
    return true;
  }

  /** Borra la cuenta con `remove` y después lo que queda en este equipo. Si falla, todo sigue como estaba. */
  async erase(remove: () => Promise<void>): Promise<void> {
    await this.running;
    clearTimeout(this.timer);
    this.due = Infinity;
    const { user } = this;
    // Sin usuario no se sube nada mientras se borra.
    this.user = null;
    try {
      await remove();
    } catch (e) {
      this.user = user;
      this.touch(0);
      throw e;
    }
    await this.setUser(null);
    this.host.setLink(null);
    this.host.adopt(this.host.fresh());
    this.host.forget();
  }
}
