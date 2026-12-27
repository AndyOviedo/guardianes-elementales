import { describe, expect, it } from 'vitest';
import { World } from '../src/core/world';
import { ELEMENTS, type Element } from '../src/data/characters';
import { ENEMIES } from '../src/data/enemies';
import { SKILLS } from '../src/data/skills';
import { seeded } from './bot';

const still = { x: 0, y: 0 };
const run = (w: World, s: number) => { for (let i = 0; i < s * 60; i++) w.step(1 / 60, still); };
const foe = (w: World, x: number, y = 0, hp = 1e6) => {
  const e = w.addEnemy({ ...ENEMIES[0], speed: 0 }, false);
  return Object.assign(e, { x, y, hp, maxHp: hp });
};
const world = (el: Element) => new World(el, 1, seeded(7));

describe('ataques básicos', () => {
  it.each(ELEMENTS)('%s daña a un enemigo a su alcance', (el) => {
    const w = world(el);
    const e = foe(w, 80);
    run(w, 1.5);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('Fuego deja el suelo ardiendo y quema', () => {
    const w = world('fuego');
    const e = foe(w, 80);
    run(w, 0.5);
    expect(w.zones.length).toBeGreaterThan(0);
    expect(e.burnTime).toBeGreaterThan(0);
  });
  it('Hielo congela', () => {
    const w = world('hielo');
    const e = foe(w, 80);
    let frozen = false;
    for (let i = 0; i < 240; i++) { w.step(1 / 60, still); frozen ||= e.frozen > 0; }
    expect(frozen).toBe(true);
  });
  it('la flecha de Luz atraviesa varios enemigos', () => {
    const w = world('luz');
    const line = [150, 220, 290].map((x) => foe(w, x));
    run(w, 0.8);
    for (const e of line) expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('la bala de Rayo estalla y alcanza a los vecinos', () => {
    const w = world('rayo');
    foe(w, 150);
    const beside = foe(w, 160, 45);
    run(w, 0.6);
    expect(beside.hp).toBeLessThan(beside.maxHp);
  });
});

describe('ataques dobles', () => {
  it('Hielo da dos cortes por ataque, el segundo al revés', () => {
    const w = world('hielo');
    const e = foe(w, 80);
    run(w, 0.55);
    const cuts = w.fx.filter((f) => f.t === 'slash');
    expect(w.fx.filter((f) => f.t === 'attack')).toHaveLength(1);
    expect(cuts.map((f) => f.t === 'slash' && f.mirrored)).toEqual([false, true]);
    expect(w.fx.filter((f) => f.t === 'hit')).toHaveLength(2);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('Rayo evolucionado entrelaza sus balas y sigue acertando al frente', () => {
    const w = world('rayo');
    w.mastery = 10;
    const e = foe(w, 480);
    let sides = 0, apart = 0, before = 0;
    for (let i = 0; i < 60; i++) {
      w.step(1 / 60, still);
      const [a, b] = w.shots;
      if (!a?.helix || !b) continue;
      expect(a.y - w.y).toBeCloseTo(w.y - b.y);
      apart = Math.max(apart, Math.abs(a.y - b.y));
      const now = Math.sign(a.y - b.y);
      if (now && before && now !== before) sides++;
      before = now || before;
    }
    expect(apart).toBeGreaterThan(25);
    expect(sides).toBeGreaterThan(1);
    expect(e.hp).toBeLessThan(e.maxHp);
  });
  it('Rayo evolucionado dispara ráfagas de cuatro parejas con el daño repartido', () => {
    const w = world('rayo');
    w.tune('rayo', 11);
    foe(w, 500);
    const pairs: number[] = [];
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      w.step(1 / 60, still);
      if (w.fx.filter((f) => f.t === 'attack').length > 1) break;
      if (w.shots.length > seen) { pairs.push(w.shots.length - seen); seen = w.shots.length; }
    }
    expect(pairs).toEqual([2, 2, 2, 2]);
  });
  it('Rayo dispara dos balas a la vez', () => {
    const w = world('rayo');
    foe(w, 400);
    while (!w.shots.length) w.step(1 / 60, still);
    expect(w.shots).toHaveLength(2);
    expect(w.shots[0].y).not.toBe(w.shots[1].y);
  });
});

describe('especial', () => {
  it('se llena con bajas y no se puede usar antes', () => {
    const w = world('fuego');
    expect(w.useSpecial()).toBe(false);
    foe(w, 60, 0, 1);
    run(w, 0.5);
    expect(w.charge).toBe(1);
  });
  it.each(ELEMENTS)('%s: golpea toda la pantalla, no lo de fuera, y luego pide más', (el) => {
    const w = world(el);
    (w as any).basicAttack = () => {};
    const inside = [foe(w, 690, 380), foe(w, -690, -380)], outside = foe(w, 1100);
    const need = w.chargeNeed;
    w.charge = need;
    expect(w.useSpecial()).toBe(true);
    const t = w.time;
    run(w, 0.5);
    expect(w.time).toBe(t);
    w.releaseSpecial();
    run(w, 3.2);
    for (const e of inside) expect(e.maxHp - e.hp).toBeGreaterThan(w.stats.attack * 10);
    expect(outside.hp).toBe(outside.maxHp);
    expect(w.charge).toBe(0);
    expect(w.act).toBeUndefined();
    expect(w.chargeNeed).toBeGreaterThan(need);
  });
  const release = (el: Element) => { const w = world(el); w.charge = w.chargeNeed; w.useSpecial(); w.releaseSpecial(); return w; };
  it('oscuridad: la guadaña recorre la pantalla y vuelve a la mano', () => {
    const w = release('oscuridad');
    let left = 0, right = 0, up = 0, down = 0, last = Infinity;
    for (let i = 0; i < 60 * 4 && w.act; i++) {
      run(w, 1 / 60);
      if (!w.scythe) continue;
      const dx = w.scythe.x - w.x, dy = w.scythe.y - w.y;
      left = Math.min(left, dx); right = Math.max(right, dx); up = Math.min(up, dy); down = Math.max(down, dy);
      last = Math.hypot(dx, dy);
    }
    expect(Math.min(-left, right)).toBeGreaterThan(w.view.w * 0.55);
    expect(Math.min(-up, down)).toBeGreaterThan(w.view.h * 0.5);
    expect(last).toBeLessThan(80);
    expect(w.scythe).toBeUndefined();
  });
  it('hielo: detiene el mundo, traza la estrella por toda la pantalla y lo rompe', () => {
    const w = release('hielo'), e = foe(w, 300, 200), at = { x: w.x, y: w.y };
    w.skills.set('estallido_glacial', 13);
    const seen: string[] = [], legs = new Set<number>();
    let left = 0, right = 0, up = 0, down = 0;
    for (let i = 0; i < 60 * 4 && w.act; i++) {
      w.step(1 / 60, { x: 1, y: 0 });
      seen.push(...w.fx.map((f) => f.t));
      w.fx = [];
      if (i > 12) expect(e.frozen).toBeGreaterThan(0);
      if (!w.phantom) continue;
      legs.add(w.phantom.leg);
      left = Math.min(left, w.phantom.x - w.x); right = Math.max(right, w.phantom.x - w.x);
      up = Math.min(up, w.phantom.y - w.y); down = Math.max(down, w.phantom.y - w.y);
    }
    expect([w.x, w.y]).toEqual([at.x, at.y]);
    expect(legs.size).toBe(7);
    expect(Math.min(-left, right)).toBeGreaterThan(w.view.w * 0.7);
    expect(Math.min(-up, down)).toBeGreaterThan(w.view.h * 0.6);
    expect(seen.filter((t) => t === 'cut').length).toBe(7);
    expect(seen.filter((t) => t === 'daggers' || t === 'shatter')).toEqual(['daggers', 'shatter']);
    expect(seen).not.toContain('nova');
    expect(w.phantom).toBeUndefined();
  });
  it('rayo: gira varias veces y dispara en todas direcciones', () => {
    const w = release('rayo');
    let turns = 0;
    const sides = new Set<number>();
    for (let i = 0; i < 60 * 4 && w.act; i++) {
      run(w, 1 / 60);
      turns = Math.max(turns, w.spin / (Math.PI * 2));
      for (const s of w.shots) sides.add(Math.floor(((Math.atan2(s.vy, s.vx) + Math.PI) / (Math.PI * 2)) * 7.99));
    }
    expect(turns).toBeGreaterThan(4);
    expect(sides.size).toBe(8);
  });
});

describe('dash', () => {
  it('avanza rápido, protege y tiene recarga', () => {
    const w = world('fuego');
    w.step(1 / 60, { x: 0, y: -1 });
    expect(w.dash()).toBe(true);
    expect(w.dash()).toBe(false);
    const e = foe(w, 0, w.y);
    e.damage = 50;
    for (let i = 0; i < 12; i++) w.step(1 / 60, still);
    expect(w.y).toBeLessThan(-140);
    expect(w.hp).toBe(w.stats.maxHp);
    e.x = 2000;
    run(w, 2);
    expect(w.dash()).toBe(true);
  });
});

describe('cartas de ataque', () => {
  it.each(SKILLS.map((s) => [s.id, s] as const))('%s hace daño', (_, s) => {
    const w = world(s.element);
    w.skills.set(s.id, 1);
    (w as any).basicAttack = () => {};
    const foes = [foe(w, 60, 12), foe(w, -90), foe(w, 0, 125)];
    for (let i = 0; i < 300; i++) w.step(1 / 60, s.kind === 'trail' ? { x: Math.sin(i / 20), y: 0 } : still);
    expect(foes.some((e) => e.hp < e.maxHp)).toBe(true);
  });
});

describe('partida', () => {
  it('el jefe sale a los 2 minutos, no antes', () => {
    const w = world('luz');
    w.time = 119.5;
    w.step(1 / 60, still);
    expect(w.boss).toBeUndefined();
    w.time = 120;
    w.step(1 / 60, still);
    expect(w.boss?.type.id).toBe('orco');
  });
  it('mucha experiencia de golpe ofrece las cartas una tras otra', () => {
    const w = world('luz');
    w.addXp(5 + 9 + 13);
    w.step(1 / 60, still);
    let picks = 0;
    while (w.state === 'cards') { w.choose(w.cards[0].id); picks++; }
    expect(picks).toBe(3);
    expect(w.level).toBe(4);
  });
  it('el imán trae experiencia lejana', () => {
    const w = world('luz');
    w.pickups.push({ kind: 'exp', value: 1, x: 700, y: 0, pulled: false, speed: 0 });
    run(w, 1);
    expect(w.totalXp).toBe(0);
    w.magnetTime = 8;
    run(w, 2);
    expect(w.totalXp).toBe(1);
  });
  it('quedarse quieto acaba en derrota', () => {
    const w = world('luz');
    w.skills.clear();
    (w as any).basicAttack = () => {};
    run(w, 60);
    expect(w.state).toBe('dead');
    const t = w.time;
    w.step(1, still);
    expect(w.time).toBe(t);
  });
});

describe('daño recibido', () => {
  it('distingue un golpe normal de uno grave', () => {
    for (const [share, grave] of [[0.05, false], [0.6, true]] as const) {
      const w = world('rayo');
      w.stats.defense = 0;
      (w as unknown as { hurtPlayer(raw: number): void }).hurtPlayer(w.stats.maxHp * share);
      expect(w.fx.find((f) => f.t === 'hurt')).toEqual({ t: 'hurt', grave });
    }
  });
});

describe('prueba de habilidades', () => {
  it.each(ELEMENTS)('%s: pone cada nivel y mide el daño de cada ataque', (el) => {
    const w = world(el) as any, own = SKILLS.filter((s) => s.element === el);
    w.spawn = () => {};
    w.tune(el, 13);
    for (const s of own) w.tune(s.id, 13);
    expect(w.mastery).toBe(12);
    const foes = [foe(w, 90), foe(w, 330)];
    for (let i = 0; i < 60 * 8; i++) w.step(1 / 60, { x: Math.sin(i / 20) * 0.4, y: 0 });
    for (const id of [el, ...own.map((s) => s.id)]) expect(w.dealt.get(id), id).toBeGreaterThan(0);
    const lost = foes.reduce((n, e) => n + e.maxHp - e.hp, 0);
    expect([...w.dealt.values()].reduce((a, b) => a + b, 0) / lost).toBeCloseTo(1, 6);
    w.tune(own[0].id, 0);
    expect(w.skills.has(own[0].id)).toBe(false);
    expect(w.dealt.size).toBe(0);
  });
});

it('Danza de guadañas hace más daño a una horda con cada evolución', () => {
  const dps = [10, 11, 12, 13].map((level) => {
    const w = world('oscuridad') as any;
    Object.assign(w, { spawn: () => {}, basicAttack: () => {} });
    for (let i = 0; i < 40; i++) { const e = foe(w, 0), d = 60 + i * 9; Object.assign(e, { x: Math.cos(i * 2.4) * d, y: Math.sin(i * 2.4) * d }); }
    w.tune('danza_guadanas', level);
    for (let i = 0; i < 360; i++) w.step(1 / 60, still);
    return w.dealt.get('danza_guadanas');
  });
  expect(dps).toEqual([...dps].sort((a, b) => a - b));
});
