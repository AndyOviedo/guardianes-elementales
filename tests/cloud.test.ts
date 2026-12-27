import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudSync, pack, plan, unpack, type Backend, type Link, type Remote, type SyncHost } from '../src/core/cloud';
import { sanitize, type SaveData } from '../src/core/save';

const game = (coins: number) => sanitize({ player: 'Ana', coins });
const blank = sanitize(null);
const at = (rev: number, d: SaveData): Remote => ({ rev, data: pack(d) });
const linked = (uid: string, rev: number, d: SaveData): Link => ({ uid, ...at(rev, d) });

describe('plan', () => {
  it('sube el progreso de invitado a una cuenta nueva', () => expect(plan('a', game(5), null, null)).toBe('subir'));
  it('baja la partida a un equipo vacío', () => expect(plan('a', blank, null, at(3, game(5)))).toBe('bajar'));
  it('pregunta si el invitado y la cuenta tienen progreso distinto', () => expect(plan('a', game(9), null, at(3, game(5)))).toBe('preguntar'));
  it('no hace nada si son iguales', () => expect(plan('a', game(5), null, at(3, game(5)))).toBe('nada'));
  it('sube, baja o pregunta según quién cambió', () => {
    const link = linked('a', 3, game(5));
    expect(plan('a', game(6), link, at(3, game(5)))).toBe('subir');
    expect(plan('a', game(5), link, at(4, game(7)))).toBe('bajar');
    expect(plan('a', game(6), link, at(4, game(7)))).toBe('preguntar');
  });
  it('no mete el progreso de una cuenta en otra sin preguntar', () => {
    expect(plan('b', game(6), linked('a', 3, game(5)), null)).toBe('preguntar');
    expect(plan('b', game(6), linked('a', 3, game(5)), at(1, game(2)))).toBe('preguntar');
  });
});

function setup(save: SaveData, link: Link | null, remote: Remote | null) {
  const s = { save, link, remote, busy: false, answer: 'nube' as 'equipo' | 'nube', offline: false, asked: 0, archived: [] as string[], onRead: () => {} };
  const backend: Backend = {
    read: async () => { if (s.offline) throw new Error('sin red'); const r = s.remote; s.onRead(); return r; },
    write: async (_u, data, expected) => {
      if (s.offline) throw new Error('sin red');
      if ((s.remote?.rev ?? 0) !== expected) return null;
      return s.remote = { rev: expected + 1, data };
    },
  };
  const host: SyncHost = {
    get: () => s.save, adopt: (d) => { s.save = d; }, canReplace: () => !s.busy, link: () => s.link, setLink: (l) => { s.link = l; },
    archive: (d) => { s.archived.push(d); }, forget: () => { s.archived = []; }, ask: async () => { s.asked++; return s.answer; }, fresh: () => blank, onStatus: () => {},
  };
  return { s, sync: new CloudSync(backend, host) };
}
const ana = { uid: 'a', email: 'a@prueba.test' };
const coins = (r: Remote | null) => r && unpack(r.data).coins;

describe('CloudSync', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('vincula al invitado y sigue subiendo lo nuevo', async () => {
    const { s, sync } = setup(game(5), null, null);
    await sync.setUser(ana);
    expect([coins(s.remote), sync.status, sync.dirty]).toEqual([5, 'guardado', false]);
    s.save = game(8);
    sync.touch(30_000);
    sync.touch(60_000);
    await vi.advanceTimersByTimeAsync(30_000);
    expect([coins(s.remote), s.remote!.rev]).toEqual([8, 2]);
  });
  it('al elegir, aparta el progreso que se reemplaza', async () => {
    const a = setup(game(9), null, at(3, game(5)));
    await a.sync.setUser(ana);
    expect([a.s.asked, a.s.save.coins, a.s.archived]).toEqual([1, 5, [pack(game(9))]]);
    const b = setup(game(9), null, at(3, game(5)));
    b.s.answer = 'equipo';
    await b.sync.setUser(ana);
    expect([coins(b.s.remote), b.s.remote!.rev, b.s.archived]).toEqual([9, 4, [pack(game(5))]]);
  });
  it('en combate no reemplaza nada y lo resuelve al volver al menú', async () => {
    const { s, sync } = setup(game(5), linked('a', 3, game(5)), at(4, game(7)));
    s.busy = true;
    await sync.setUser(ana);
    expect([s.save.coins, sync.status]).toEqual([5, 'pendiente']);
    s.busy = false;
    await sync.sync();
    expect([s.save.coins, sync.status]).toEqual([7, 'guardado']);
  });
  it('si otro equipo escribe a la vez, no lo pisa', async () => {
    const { s, sync } = setup(game(6), linked('a', 1, game(5)), at(1, game(5)));
    s.onRead = () => { s.onRead = () => {}; s.remote = at(2, game(50)); };
    await sync.setUser(ana);
    expect([s.asked, s.save.coins, coins(s.remote)]).toEqual([1, 50, 50]);
  });
  it('sin red reintenta solo', async () => {
    const { s, sync } = setup(game(5), null, null);
    s.offline = true;
    await sync.setUser(ana);
    expect([sync.status, s.save.coins]).toEqual(['pendiente', 5]);
    s.offline = false;
    await vi.advanceTimersByTimeAsync(60_000);
    expect([sync.status, coins(s.remote)]).toEqual(['guardado', 5]);
  });
  it('cerrar sesión sube lo último y deja el equipo limpio, o no la cierra', async () => {
    const { s, sync } = setup(game(5), null, null);
    await sync.setUser(ana);
    s.save = game(6);
    s.offline = true;
    const out = vi.fn(async () => {});
    expect(await sync.leave(out)).toBe(false);
    expect([out.mock.calls.length, s.save.coins]).toEqual([0, 6]);
    s.offline = false;
    expect(await sync.leave(out)).toBe(true);
    expect([coins(s.remote), s.save.coins, s.link, sync.status]).toEqual([6, 0, null, 'invitado']);
  });
  it('borrar la cuenta no deja nada, ni en la nube ni en el equipo', async () => {
    const { s, sync } = setup(game(5), null, null);
    await sync.setUser(ana);
    s.archived = ['vieja'];
    s.save = game(6);
    sync.touch(2000);
    await sync.erase(async () => { s.remote = null; });
    await vi.advanceTimersByTimeAsync(120_000);
    expect([s.remote, s.save.coins, s.link, s.archived, sync.status]).toEqual([null, 0, null, [], 'invitado']);
  });
  it('si no se pudo borrar, no se pierde nada y vuelve a quedar guardado', async () => {
    const { s, sync } = setup(game(5), null, null);
    await sync.setUser(ana);
    await expect(sync.erase(async () => { s.remote = null; throw new Error('sin red'); })).rejects.toThrow('sin red');
    await vi.advanceTimersByTimeAsync(10);
    expect([coins(s.remote), s.save.coins, sync.status]).toEqual([5, 5, 'guardado']);
  });
});
