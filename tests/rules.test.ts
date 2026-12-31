import { describe, expect, it } from 'vitest';
import { CHARACTERS, ELEMENTS } from '../src/data/characters';
import { EVOLUTION_NAMES, SKILLS, skillAt, weaponAt } from '../src/data/skills';
import { applyCard, availableCards, drawCards, type CardTarget } from '../src/core/cards';
import { MAX_LEVEL, addPermXp, baseStats, mitigate, permXpToNext } from '../src/core/progression';
import { withBackup } from '../src/core/backup';
import { bank, loadSave, writeSave, type Store } from '../src/core/save';
import { BOSSES, LORDS } from '../src/data/enemies';
import { bossFor, isLord, mixPlan, pickEnemy, spawnRate } from '../src/core/waves';

const target = (): CardTarget => ({ element: 'fuego', stats: { ...CHARACTERS.fuego.stats }, hp: 50, magnetTime: 0, mastery: 0, dashes: 1, specialCards: 0, slowTime: 0, skills: new Map() });
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('personajes', () => {
  it('sin contar a Tiempo ni a Astral, Luz es la más veloz y Rayo el segundo, al moverse y al atacar', () => {
    const by = (f: (e: (typeof ELEMENTS)[number]) => number) => ELEMENTS.filter((e) => e !== 'tiempo' && e !== 'astral').sort((a, b) => f(b) - f(a)).slice(0, 2);
    expect(by((e) => CHARACTERS[e].stats.moveSpeed)).toEqual(['luz', 'rayo']);
    expect(by((e) => 1 / CHARACTERS[e].weapon.interval)).toEqual(['luz', 'rayo']);
  });
});

describe('nivel permanente', () => {
  it('sube varios niveles de golpe y conserva el resto', () => {
    expect(addPermXp({ level: 1, xp: 0 }, permXpToNext(1) + permXpToNext(2) + 5)).toEqual({ level: 3, xp: 5 });
  });
  it('se detiene en 1000', () => {
    expect(addPermXp({ level: 1, xp: 0 }, 1e9)).toEqual({ level: MAX_LEVEL, xp: 0 });
  });
  it('mejora las estadísticas y la defensa nunca anula el daño', () => {
    expect(baseStats(CHARACTERS.luz, 101).attack).toBeCloseTo(CHARACTERS.luz.stats.attack * 1.5);
    expect(mitigate(10, 1e6)).toBe(1);
  });
});

describe('cartas', () => {
  it('ofrece 3 distintas y solo ataques del propio elemento', () => {
    const mine = new Set(SKILLS.filter((s) => s.element !== 'fuego').map((s) => s.id));
    for (let i = 0; i < 200; i++) {
      const ids = drawCards(target(), Math.random).map((c) => c.id);
      expect(new Set(ids).size).toBe(3);
      expect(ids.some((id) => mine.has(id))).toBe(false);
    }
  });
  it('todas se pueden aplicar, y siguen saliendo 3 con todo al máximo', () => {
    const t = target();
    for (let i = 0; i < 60; i++) for (const c of availableCards(t)) applyCard(t, c.id);
    expect(t.stats.critChance).toBe(1);
    expect([...t.skills.values()]).toEqual([13, 13, 13]);
    expect(t.mastery).toBe(12);
    expect(drawCards(t, Math.random)).toHaveLength(3);
  });
  it('a nivel 10 ofrece 3 evoluciones seguidas, y luego nada', () => {
    const t = target();
    t.skills.set('meteoro', 9);
    const card = () => availableCards(t).find((c) => c.id === 'meteoro');
    expect(card()).toMatchObject({ kind: 'skill', tag: 'Ataque, nivel 10' });
    applyCard(t, 'meteoro');
    const names = [1, 2, 3].map((n) => {
      expect(card()).toMatchObject({ kind: 'evolution', tag: `Evolución ${n} de 3` });
      const { name } = card()!;
      applyCard(t, 'meteoro');
      return name;
    });
    expect(new Set(names).size).toBe(3);
    expect(card()).toBeUndefined();
  });
  it('cada evolución es más fuerte, más grande y más veloz; las de Tiempo y Astral no crecen', () => {
    for (const s of SKILLS) for (const n of [10, 11, 12]) {
      const [a, b] = [skillAt(s, n), skillAt(s, n + 1)];
      expect(b.power > a.power && (s.fixed ? b.radius === a.radius : b.radius > a.radius) && b.cooldown < a.cooldown, s.id).toBe(true);
    }
    for (const e of ELEMENTS) for (const n of [10, 11, 12]) {
      const w = CHARACTERS[e].weapon, [a, b] = [weaponAt(w, n), weaponAt(w, n + 1)];
      expect(b.power > a.power && b.interval < a.interval && (w.steady ? b.range === a.range : b.range > a.range || b.size > a.size), e).toBe(true);
    }
  });
  it('todos los ataques y armas tienen nombres de evolución', () => {
    for (const id of [...SKILLS.map((s) => s.id), ...ELEMENTS]) expect(EVOLUTION_NAMES[id]).toHaveLength(3);
  });
  it('la poción no pasa de la vida máxima', () => {
    const t = target();
    t.hp = t.stats.maxHp - 1;
    applyCard(t, 'pocion');
    expect(t.hp).toBe(t.stats.maxHp);
  });
});

describe('guardado', () => {
  it('conserva monedas y niveles', () => {
    const s = memory();
    writeSave(s, bank(loadSave(s), 'hielo', 40, 7, 61.5));
    const d = loadSave(s);
    expect(d.coins).toBe(7);
    expect(d.bestTime).toBe(61);
    expect(d.characters.hielo).toEqual({ level: 2, xp: 5 });
    expect(d.characters.fuego).toEqual({ level: 1, xp: 0 });
  });
  it.each(['{roto', '[]', '"x"', '{"coins":-5,"characters":{"luz":{"level":"9","xp":null}}}'])('resiste datos dañados: %s', (raw) => {
    const d = loadSave({ getItem: () => raw, setItem: () => {} });
    expect(d.coins).toBe(0);
    expect(d.characters.luz).toEqual({ level: 1, xp: 0 });
  });
  it('resiste un almacenamiento bloqueado', () => {
    const blocked = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(writeSave(blocked, loadSave(blocked))).toBe(false);
  });
});

describe('oleadas', () => {
  it('aumentan con el tiempo y empiezan con los más débiles', () => {
    expect(spawnRate(300)).toBeGreaterThan(spawnRate(0) * 2);
    for (let i = 0; i < 50; i++) expect(['limo', 'seta']).toContain(pickEnemy(0, () => i / 50).id);
  });
  it('cada tercer jefe sale de los de dominio, y no se repite ninguno hasta que han salido todos', () => {
    const plan = mixPlan(() => 0.37), seen = Array.from({ length: 27 }, (_, i) => [isLord(i), bossFor(i, plan).id] as const);
    const lords = seen.filter(([l]) => l).map(([, id]) => id), rest = seen.filter(([l]) => !l).map(([, id]) => id);
    expect(new Set(lords)).toEqual(new Set(LORDS.map((b) => b.id)));
    expect(new Set(rest.slice(0, BOSSES.length))).toEqual(new Set(BOSSES.map((b) => b.id)));
    expect(bossFor(0).hp).toBeLessThan(bossFor(3).hp);
  });
});

describe('copia en archivo', () => {
  const browser = (): Store => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } }; };
  const file = (coins: number, savedAt: number) => ({ savedAt, save: { coins } });

  it('si el navegador pierde los datos, los recupera del archivo', () => {
    expect(loadSave(withBackup(browser(), file(383, 5), () => {})).coins).toBe(383);
  });
  it('usa la más reciente de las dos', () => {
    const b = browser();
    const s = withBackup(b, null, () => {});
    writeSave(s, { ...loadSave(s), coins: 50 });
    expect(loadSave(withBackup(b, file(10, 1), () => {})).coins).toBe(50);
    expect(loadSave(withBackup(b, file(90, Date.now() + 1000), () => {})).coins).toBe(90);
  });
  it('sin archivo o con uno dañado sigue con el navegador', () => {
    const b = browser();
    writeSave(b, { ...loadSave(b), coins: 7 });
    for (const bad of [null, 3, {}, { save: 'x' }]) expect(loadSave(withBackup(b, bad as never, () => {})).coins).toBe(7);
  });
  it('manda cada guardado al archivo aunque el navegador no deje guardar', () => {
    const sent: any[] = [];
    const s = withBackup({ getItem: () => null, setItem: () => { throw new Error('lleno'); } }, null, (b) => sent.push(b));
    writeSave(s, { ...loadSave(s), coins: 12 });
    expect(sent[0].save.coins).toBe(12);
  });
});
