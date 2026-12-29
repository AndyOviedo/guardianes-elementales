import { describe, expect, it } from 'vitest';
import { BUBBLE, DEMON, HALO, RAGE, SLAMS, STASIS, World, type Fx } from '../src/core/world';
import { CHARACTERS, type Element } from '../src/data/characters';
import { ENEMIES } from '../src/data/enemies';
import { seeded } from './bot';

const still = { x: 0, y: 0 };
function scene(el: Element, spots: [number, number][] = []): World {
  const w = new World(el, 1, seeded(5));
  Object.assign(w, { spawn: () => {} });
  w.addXp = () => {};
  for (const [x, y] of spots) foe(w, x, y);
  return w;
}
const foe = (w: World, x: number, y: number) => Object.assign(w.addEnemy(ENEMIES[0], false), { x: w.x + x, y: w.y + y, hp: 1e9, maxHp: 1e9, speed: 0, damage: 0 });
const run = (w: World, seconds: number, each: () => void = () => {}, input = still): Fx[] => {
  const seen: Fx[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) { w.step(1 / 60, input); seen.push(...w.fx); w.fx.length = 0; each(); }
  return seen;
};
const special = (w: World) => { w.charge = w.chargeNeed; expect(w.useSpecial()).toBe(true); w.releaseSpecial(); };
const calm = (w: World): World => { (w as unknown as { attackIn: number }).attackIn = 1e9; return w; };

describe('Furia del titán', () => {
  it('da tres golpes y el último, que tarda más, hace la mayor parte del daño', () => {
    const w = scene('tierra', [[200, 0]]), e = w.enemies[0], s = CHARACTERS.tierra.special;
    special(w);
    const hits: number[] = [];
    let hp = e.hp;
    const seen = run(w, s.time, () => { if (hp - e.hp > 1) hits.push(hp - e.hp); hp = e.hp; });
    expect(seen.filter((f) => f.t === 'slam')).toHaveLength(3);
    expect(hits).toHaveLength(3);
    expect(hits[2]).toBeGreaterThan(hits[0] + hits[1]);
    expect(SLAMS[2] - SLAMS[1]).toBeGreaterThan(1.4 * (SLAMS[1] - SLAMS[0]));
  });
});

describe('Burbujas', () => {
  it('estallan al tocar a un enemigo y se vuelven a formar', () => {
    const w = calm(scene('agua', [[115, 0]]));
    w.skills.set('burbujas', 1);
    const seen = run(w, 0.8);
    expect(seen.some((f) => f.t === 'pop')).toBe(true);
    w.enemies.length = 0;
    run(w, BUBBLE.back + 0.1);
    expect(w.orbitPoints().every((p) => p.size === 1)).toBe(true);
  });
  it('evolucionadas no estallan y siguen golpeando', () => {
    const w = calm(scene('agua', [[140, 0], [0, 140], [-140, 0]])), hp = w.enemies.map((e) => e.hp);
    w.skills.set('burbujas', 11);
    const seen = run(w, 3);
    expect(seen.some((f) => f.t === 'pop')).toBe(false);
    expect(w.enemies.some((e, i) => e.hp < hp[i])).toBe(true);
  });
});

describe('Danza de guadañas', () => {
  it('forma siempre un solo círculo con las guadañas repartidas por igual', () => {
    const w = calm(scene('oscuridad'));
    for (const level of [1, 6, 10, 13]) {
      w.skills.set('danza_guadanas', level);
      run(w, 0.4);
      const p = w.orbitPoints(), r = p.map((q) => Math.hypot(q.x - w.x, q.y - w.y));
      expect(Math.max(...r) - Math.min(...r)).toBeLessThan(1e-6);
      p.forEach((q, i) => i && expect(q.angle - p[i - 1].angle).toBeCloseTo((Math.PI * 2) / p.length));
    }
  });
});

describe('Chakram del céfiro', () => {
  it('atraviesa al enemigo a la ida y a la vuelta, y desaparece en la mano', () => {
    const w = calm(scene('viento', [[150, 20]])), e = w.enemies[0];
    w.skills.set('chakram', 1);
    let hits = 0, hp = e.hp;
    run(w, 0.45);
    expect(w.shots).toHaveLength(1);
    w.skills.clear();
    hp = e.hp + 0;
    hits = e.hp < e.maxHp ? 1 : 0;
    run(w, 3, () => { if (e.hp < hp) hits++; hp = e.hp; }, still);
    expect(hits).toBeGreaterThanOrEqual(2);
    expect(w.shots).toHaveLength(0);
  });
  it('vuelve aunque quien lo lanza se aleje', () => {
    const w = calm(scene('viento', [[150, 0]]));
    w.skills.set('chakram', 13);
    run(w, 0.45);
    w.skills.clear();
    run(w, 3.5, () => {}, { x: -1, y: 0 });
    expect(w.shots).toHaveLength(0);
  });
});

describe('halo de Ventisca', () => {
  it('frena a quien pisa dentro, menos a los jefes, y lo suelta al salir', () => {
    const gone = (skill: boolean, boss = false) => {
      const w = scene('hielo', []);
      w.skills.clear();
      if (skill) w.skills.set('ventisca', 1);
      const e = foe(w, 125, 0);
      Object.assign(e, { boss, speed: 60, chill: 0, damage: 0 });
      const hits = w as unknown as { strikeEnemy: () => number };
      hits.strikeEnemy = () => 0;
      const x = e.x;
      run(w, 0.4);
      return { far: x - e.x, iced: e.iced };
    };
    const free = gone(false), held = gone(true);
    expect(free.iced).toBe(0);
    expect(held.iced).toBeGreaterThan(0);
    expect(held.far / free.far).toBeCloseTo(HALO.pace, 1);
  });
});

describe('forma demonio', () => {
  const change = (spots: [number, number][] = [[120, 0], [-140, 30]]) => {
    const w = scene('oscuridad', spots);
    special(w);
    return { w, seen: run(w, CHARACTERS.oscuridad.special.time + 0.05) };
  };
  it('llega al acabar el especial, dura 7 segundos y termina agotada', () => {
    const { w, seen } = change();
    expect(seen.filter((f) => f.t === 'cocoon' || f.t === 'demon').map((f) => f.t)).toEqual(['cocoon', 'demon']);
    expect(w.demon).toBeGreaterThan(DEMON.time - 0.2);
    run(w, DEMON.time - 1);
    expect(w.demon).toBeGreaterThan(0);
    const end = run(w, 1.2);
    expect(end.some((f) => f.t === 'undemon')).toBe(true);
    expect([w.demon, w.tired > 0]).toEqual([0, true]);
  });
  it('antes de acabar, la Danza de garras golpea toda la pantalla y remata más fuerte', () => {
    const { w } = change([[330, 120], [-340, -110]]);
    run(w, DEMON.time - RAGE.time - 0.2);
    for (const e of w.enemies) e.hp = e.maxHp = 1e9;
    const at = w.time, blows: [number, number][] = [];
    let hp = w.enemies[0].hp;
    const seen = run(w, RAGE.time + 0.1, () => {
      const now = w.enemies[0].hp;
      if (hp - now > 20) blows.push([w.time - at, hp - now]);
      hp = now;
    });
    expect(seen.filter((f) => f.t === 'rage')).toHaveLength(1);
    const rips = seen.filter((f) => f.t === 'rip');
    expect(rips).toHaveLength(RAGE.hits.length + 1);
    expect(rips.map((f) => f.t === 'rip' && f.last).lastIndexOf(true)).toBe(RAGE.hits.length);
    const big = Math.max(...blows.map((b) => b[1]));
    expect(big).toBeGreaterThan(blows[blows.length - 2][1] * 2);
    expect(blows[blows.length - 1][1]).toBe(big);
    expect(w.enemies[1].hp).toBeLessThan(1e9);
    expect(w.raging).toBe(true);
  });
  it('la segunda viñeta detiene el combate y lo reanuda donde estaba', () => {
    const { w } = change(), left = w.demon;
    expect(w.hold()).toBe(true);
    run(w, 1);
    expect([w.demon, w.state]).toEqual([left, 'special']);
    w.resume();
    run(w, 0.5);
    expect([w.demon < left, w.state]).toEqual([true, 'playing']);
  });
  it('sus garras abren grietas en los enemigos en vez del tajo de guadaña', () => {
    const { w } = change(), hp = w.enemies.map((e) => e.hp), seen = run(w, 2);
    expect(seen.some((f) => f.t === 'claw')).toBe(true);
    expect(seen.some((f) => f.t === 'slash')).toBe(false);
    expect(w.enemies.every((e, i) => e.hp < hp[i])).toBe(true);
  });
  it('mientras dura nada la hiere, y al acabar vuelve a su velocidad', () => {
    const { w } = change(), full = w.hp = w.stats.maxHp;
    for (const e of w.enemies) { e.damage = 60; e.x = w.x; e.y = w.y; }
    run(w, DEMON.time - 0.2);
    expect(w.hp).toBe(full);
    w.enemies.length = 0;
    run(w, DEMON.tired + 0.4);
    const x = w.x;
    run(w, 0.5, () => {}, { x: 1, y: 0 });
    expect(w.x - x).toBeLessThan(w.stats.moveSpeed * 0.5 * 1.1);
  });
  it('va más deprisa y sus bajas no recargan el especial', () => {
    const { w } = change([]), x = w.x;
    run(w, 0.5, () => {}, { x: 1, y: 0 });
    expect(w.x - x).toBeGreaterThan(w.stats.moveSpeed * 0.5 * 1.15);
    foe(w, 60, 0).hp = 1;
    run(w, 1);
    expect([w.kills, w.charge]).toEqual([1, 0]);
  });
  it('agotada no se mueve ni la hieren, y después sigue jugando con su guadaña', () => {
    const { w } = change();
    run(w, DEMON.time);
    expect(w.tired).toBeGreaterThan(0);
    const { x, hp } = w;
    w.enemies[0].damage = 50;
    Object.assign(w.enemies[0], { x: w.x, y: w.y });
    run(w, 1, () => {}, { x: 1, y: 0 });
    expect([w.x, w.hp]).toEqual([x, hp]);
    w.enemies[0].damage = 0;
    const seen = run(w, 2.5, () => {}, { x: 1, y: 0 });
    expect(w.x).toBeGreaterThan(x);
    expect(seen.some((f) => f.t === 'slash')).toBe(true);
  });
});

describe('tiempo detenido', () => {
  const halt = (spots: [number, number][] = [[300, 0], [-280, 90]]) => {
    const w = scene('tiempo', spots);
    for (const e of w.enemies) { e.hp = e.maxHp = 1e9; e.speed = 100; }
    special(w);
    run(w, CHARACTERS.tiempo.special.time + 0.05);
    for (const e of w.enemies) e.frozen = 0;
    return w;
  };
  it('sigue al especial, dura 10 segundos y casi no deja moverse a los enemigos, pero a él sí', () => {
    const w = calm(halt()), e = w.enemies[0], from = e.x;
    expect(w.stasis).toBeGreaterThan(STASIS.time - 0.2);
    run(w, 1, () => {}, { x: 0, y: 1 });
    expect(Math.abs(e.x - from)).toBeLessThan(6);
    expect(w.y).toBeGreaterThan(w.stats.moveSpeed * 0.8);
    const end = run(w, STASIS.time);
    expect(end.filter((f) => f.t === 'stasisEnd')).toHaveLength(1);
    expect([w.stasis, w.foePace]).toEqual([0, 1]);
  });
  it('en el último segundo embiste a todo lo que se ve, sin que nada lo hiera, y vuelve a su sitio', () => {
    const w = calm(halt());
    run(w, w.stasis - STASIS.blitz - 0.05);
    const hp = w.enemies.map((e) => e.hp), { x, y } = w;
    expect(w.phantom).toBeUndefined();
    let crossed = 0;
    const seen = run(w, STASIS.blitz, () => { if (w.phantom) crossed = Math.max(crossed, w.phantom.leg); }, { x: 1, y: 0 });
    expect(seen.filter((f) => f.t === 'blitz')).toHaveLength(1);
    expect(crossed).toBe(STASIS.legs - 1);
    expect(w.enemies.every((e, i) => e.hp < hp[i])).toBe(true);
    expect(Math.hypot(w.x - x, w.y - y)).toBeLessThan(w.stats.moveSpeed * 0.15);
    run(w, 0.2);
    expect(w.phantom).toBeUndefined();
  });
  it('sus bajas no recargan el especial mientras dura', () => {
    const w = halt([]);
    foe(w, 60, 0).hp = 1;
    run(w, 1);
    expect([w.kills, w.charge]).toEqual([1, 0]);
  });
});
