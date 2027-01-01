import { DASH_MAX, SLOW_SECONDS, availableCards } from '../src/core/cards';
import { BOON, BOONS, SHIELD_TIME, SHIELD_WAIT } from '../src/core/boons';
import { SPECIAL_CARDS, runXpToNext, specialLevel, specialPower } from '../src/core/progression';
import { describe, expect, it } from 'vitest';
import { DASH_COOLDOWN, ICE_COMBOS, LIGHT, LINGER, World } from '../src/core/world';
import { CHARACTERS, ELEMENTS, type Element } from '../src/data/characters';
import { ENEMIES } from '../src/data/enemies';
import { SKILLS, skillAt, weaponAt } from '../src/data/skills';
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
  it('Hielo encadena un combo de tajos que alternan de daga, más largo con cada evolución, y lo cierra la cruz', () => {
    const made = [0, 10, 11, 12].map((mastery) => {
      const w = world('hielo'), e = foe(w, 80);
      w.mastery = mastery;
      e.hp = e.maxHp = 1e9;
      const made = () => w.fx.filter((f) => f.t === 'attack').length;
      while (made() < 2) w.step(1 / 60, still);
      // Lo que hay hasta el segundo ataque: un combo entero.
      const second = w.fx.findIndex((f, i) => f.t === 'attack' && w.fx.slice(0, i).some((g) => g.t === 'attack'));
      w.fx.length = second;
      const cuts = w.fx.flatMap((f) => (f.t === 'slash' ? [f] : []));
      expect(cuts.slice(0, 2).map((f) => f.mirrored)).toEqual([false, true]);
      expect(cuts.map((f) => !!f.last)).toEqual(cuts.map((_, k) => k === cuts.length - 1));
      expect(cuts[cuts.length - 1].form).toBe('e');
      expect(w.fx.filter((f) => f.t === 'hit')).toHaveLength(cuts.length);
      return cuts.length;
    });
    expect(made).toEqual([4, 5, 6, 8]);
  });
  it('los combos de Hielo suman lo mismo que sus dos cortes de antes', () => {
    for (const set of ICE_COMBOS) for (const forms of set) expect(forms[forms.length - 1]).toBe('e');
    const w = world('hielo'), e = foe(w, 80), from = (e.hp = e.maxHp = 1e9);
    w.stats.critChance = 0;
    run(w, 0.66);
    const v = weaponAt(CHARACTERS.hielo.weapon, 1).power * w.stats.attack;
    expect((from - e.hp) / v).toBeGreaterThan(2 * 0.9);
    expect((from - e.hp) / v).toBeLessThan(2 * 1.1);
  });
  it('Tiempo encadena un combo de tajos distintos, más largo al evolucionar, y lo cierra un eco', () => {
    const seen = [0, 12].map((mastery) => {
      const w = world('tiempo');
      w.mastery = mastery;
      const e = foe(w, 80);
      e.hp = e.maxHp = 1e9;
      run(w, 0.65);
      const cuts = w.fx.flatMap((f) => (f.t === 'slash' ? [f.form] : []));
      const first = cuts.slice(0, mastery ? 6 : 3);
      expect(new Set(first).size).toBeGreaterThanOrEqual(3);
      return cuts.length / w.fx.filter((f) => f.t === 'attack').length;
    });
    expect(seen[1]).toBeGreaterThan(seen[0]);
  });
  it('el giro completo de Tiempo alcanza también a los de detrás', () => {
    const w = world('tiempo');
    w.mastery = 12;
    foe(w, 60);
    const back = foe(w, -90);
    run(w, 0.8);
    expect(back.hp).toBeLessThan(back.maxHp);
  });
  it('Tiempo hace un gesto con cada habilidad', () => {
    const w = world('tiempo');
    w.skills.set('grieta', 1).set('dagas_eternas', 1);
    foe(w, 200);
    run(w, 1);
    expect(new Set(w.fx.flatMap((f) => (f.t === 'cast' ? [f.id] : [])))).toEqual(new Set(['grieta', 'dagas_eternas']));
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
  it('Rayo evolucionado dispara de dos en dos y sin pausas entre un ataque y el siguiente', () => {
    const w = world('rayo');
    w.tune('rayo', 11);
    foe(w, 500, 0, 1e9);
    const at: number[] = [];
    const seen = new Set<unknown>();
    for (let i = 0; i < 90; i++) {
      w.step(1 / 60, still);
      const fresh = w.shots.filter((s) => !seen.has(s));
      fresh.forEach((s) => seen.add(s));
      if (fresh.length) { expect(fresh).toHaveLength(2); at.push(i); }
    }
    const gaps = at.slice(1).map((n, i) => n - at[i]);
    expect(w.fx.filter((f) => f.t === 'attack').length).toBeGreaterThan(2);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(3);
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
    Object.assign(w, { basicAttack: () => {}, spawn: () => {} });
    const inside = [foe(w, 690, 380), foe(w, -690, -380)], outside = foe(w, 1100);
    const need = w.chargeNeed;
    w.charge = need;
    expect(w.useSpecial()).toBe(true);
    const t = w.time;
    run(w, 0.5);
    expect(w.time).toBe(t);
    w.releaseSpecial();
    run(w, Math.max(3.3, CHARACTERS[el].special.time + 0.1));
    for (const e of inside) expect(e.maxHp - e.hp).toBeGreaterThan(w.stats.attack * 10);
    expect(outside.hp).toBe(outside.maxHp);
    expect(w.charge).toBe(0);
    expect(w.act).toBeUndefined();
    expect(w.chargeNeed).toBeGreaterThan(need);
  });
  const release = (el: Element) => { const w = world(el); w.charge = w.chargeNeed; w.useSpecial(); w.releaseSpecial(); return w; };
  it('hielo: detiene el mundo, traza la estrella por toda la pantalla y lo rompe', () => {
    const w = release('hielo'), e = foe(w, 300, 200), at = { x: w.x, y: w.y };
    w.skills.set('estallido_glacial', 13);
    const seen: string[] = [], legs = new Set<number>();
    let left = 0, right = 0, up = 0, down = 0;
    for (let i = 0; i < 60 * 11 && w.act; i++) {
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
  it('luz: alza la lanza y embiste de borde a borde sin poder ser herida', () => {
    const w = release('luz'), at = { x: w.x, y: w.y }, full = w.hp;
    foe(w, 0, 0);
    w.skills.set('juicio', 13);
    const legs = new Set<number>(), seen: string[] = [];
    let left = 0, right = 0, up = 0, down = 0, first = 0;
    for (let i = 0; i < 60 * 11 && w.act; i++) {
      w.step(1 / 60, { x: 1, y: 0 });
      seen.push(...w.fx.map((f) => f.t));
      w.fx = [];
      expect(w.hp).toBe(full);
      if (!w.phantom) continue;
      first ||= w.act!.t;
      legs.add(w.phantom.leg);
      left = Math.min(left, w.phantom.x - w.x); right = Math.max(right, w.phantom.x - w.x);
      up = Math.min(up, w.phantom.y - w.y); down = Math.max(down, w.phantom.y - w.y);
    }
    expect([w.x, w.y]).toEqual([at.x, at.y]);
    expect(first).toBeGreaterThan(0.8);
    expect(legs.size).toBe(77);
    expect(Math.min(-left, right)).toBeGreaterThan(w.view.w * 0.9);
    expect(Math.min(-up, down)).toBeGreaterThan(w.view.h * 0.85);
    // Una sacudida en cada borde y otra al volver al centro.
    expect(seen.filter((t) => t === 'edge').length).toBe(77);
    // Avisa, acelera durante tres segundos y al acabar dice que se ha divertido.
    expect(seen.filter((t) => t === 'hasten' || t === 'swift' || t === 'cheer')).toEqual(['hasten', 'swift', 'cheer']);
    expect((LIGHT.legs - LIGHT.calm) * LIGHT.fast).toBeCloseTo(3);
    expect(LIGHT.leg / LIGHT.fast).toBeGreaterThan(2);
    expect(seen.filter((t) => t === 'finale').length).toBe(1);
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
  it('cada carta añade uno seguido hasta 5, y ninguno deja que te hieran', () => {
    const w = world('fuego'), card = () => availableCards(w).find((c) => c.id === 'dash');
    for (let n = 2; n <= DASH_MAX; n++) {
      expect(card()?.tag).toBe(`Dash, nivel ${n} de 5`);
      Object.assign(w, { state: 'cards', cards: [card()] });
      w.choose('dash');
      expect([w.dashes, w.dashLeft]).toEqual([n, n]);
    }
    expect(card()).toBeUndefined();
    let used = 0;
    for (let i = 0; i < 75; i++) {
      const e = foe(w, w.x, w.y);
      e.damage = 50;
      if (w.dash()) used++;
      if (used === DASH_MAX && i > 60) break;
      w.step(1 / 60, still);
      if (used < DASH_MAX || w.dashIn > 1.75) expect(w.hp).toBe(w.stats.maxHp);
      w.enemies = [];
    }
    w.enemies = [];
    expect([used, w.dashLeft, w.dash()]).toEqual([5, 0, false]);
    run(w, DASH_COOLDOWN + 0.1);
    expect(w.dashLeft).toBe(5);
  });
  it('si no los gastas todos, también se recuperan tras la espera', () => {
    const w = world('fuego');
    w.dashes = w.dashLeft = 3;
    w.dash();
    expect(w.dashLeft).toBe(2);
    run(w, DASH_COOLDOWN + 0.1);
    expect(w.dashLeft).toBe(3);
  });
});

describe('objetos de partida', () => {
  const calm = (el: Element): World => { const w = world(el); Object.assign(w, { spawn: () => {} }); return w; };
  it('el escudo dura 20 segundos sin recibir daño, se recarga en 35 y ya no sale en cartas', () => {
    const w = calm('luz');
    Object.assign(w, { basicAttack: () => {} });
    expect(availableCards(w).some((c) => c.id === 'escudo')).toBe(false);
    expect(w.raiseWard()).toBe(false);
    expect(w.useSupply('escudo')).toBe(true);
    const e = foe(w, w.x, w.y);
    e.damage = 30;
    run(w, SHIELD_TIME - 0.3);
    expect(w.wardTime).toBeGreaterThan(0);
    expect(w.hp).toBe(w.stats.maxHp);
    w.enemies = [];
    run(w, 0.5);
    expect(w.wardTime).toBe(0);
    run(w, SHIELD_WAIT - 1);
    expect(w.raiseWard()).toBe(false);
    run(w, 1.5);
    expect(w.raiseWard()).toBe(true);
    expect([SHIELD_TIME, SHIELD_WAIT]).toEqual([20, 35]);
  });
  it('cada uno da lo suyo y solo se usa una vez por partida', () => {
    const w = calm('fuego'), { defense, attackSpeed } = w.stats;
    for (const id of BOONS) { expect(w.useSupply(id)).toBe(true); expect(w.useSupply(id)).toBe(false); }
    expect(w.stats.defense / defense).toBeCloseTo(BOON.armor);
    expect(w.stats.attackSpeed / attackSpeed).toBeCloseTo(BOON.haste);
    w.hp = 10;
    run(w, 1);
    expect(w.hp).toBeGreaterThan(10 + w.stats.maxHp * BOON.regen * 0.9);
  });
  it('el sello elimina de un golpe a los monstruos, nunca a los jefes', () => {
    const w = calm('hielo'), hit = (e: object) => (w as unknown as { strikeEnemy(e: object, p: number): void }).strikeEnemy(e, 0.01);
    w.useSupply('sello');
    const boss = Object.assign(foe(w, 100), { boss: true });
    for (let i = 0; i < 400; i++) hit(boss);
    expect(boss.hp).toBeGreaterThan(0);
    const e = foe(w, 100);
    for (let i = 0; i < 400 && e.hp > 0; i++) hit(e);
    expect(e.hp).toBeLessThanOrEqual(0);
  });
});

describe('tiempo lento', () => {
  it('frena a los enemigos y no a quien juega, y luego todo vuelve a su ritmo', () => {
    const w = world('fuego');
    Object.assign(w, { spawn: () => {}, basicAttack: () => {} });
    const e = foe(w, 2000);
    e.speed = 100;
    const moved = (s: number) => { e.x = 700; w.x = 0; run(w, s); return 700 - e.x; };
    const normal = moved(1);
    Object.assign(w, { state: 'cards', cards: availableCards(w).filter((c) => c.id === 'tiempo') });
    w.choose('tiempo');
    expect(availableCards(w).some((c) => c.id === 'tiempo')).toBe(false);
    expect(moved(1) / normal).toBeCloseTo(0.3, 1);
    const x = w.x;
    for (let i = 0; i < 30; i++) w.step(1 / 60, { x: 1, y: 0 });
    expect(w.x - x).toBeGreaterThan(70);
    run(w, SLOW_SECONDS);
    expect(moved(1)).toBeCloseTo(normal, 0);
  });
});

it('los monstruos normales tienen un 25 % menos de vida y de daño, y los jefes los suyos enteros', () => {
  const w = world('luz');
  expect(w.addEnemy(ENEMIES[0], false).maxHp).toBeCloseTo(ENEMIES[0].hp * 0.75);
  expect(w.addEnemy(ENEMIES[0], false).damage).toBeCloseTo(ENEMIES[0].damage * 0.75);
  expect(w.addEnemy(ENEMIES[0], true)).toMatchObject({ maxHp: ENEMIES[0].hp, damage: ENEMIES[0].damage });
});

describe('nivel del ataque especial', () => {
  it('sube cada 10 niveles del personaje', () => {
    expect([1, 9, 10, 19, 20, 239, 1000].map(specialLevel)).toEqual([1, 1, 2, 2, 3, 24, 101]);
    for (let l = 1; l < 101; l++) expect(specialPower(l + 1)).toBeGreaterThan(specialPower(l));
  });
  it('las cartas y cada jefe superado lo refuerzan, y las cartas se acaban', () => {
    const w = world('luz'), card = () => availableCards(w).find((c) => c.id === 'especial');
    for (let n = 1; n <= SPECIAL_CARDS; n++) {
      expect(card()).toMatchObject({ kind: 'special', name: 'Juicio celestial', tag: `Especial, mejora ${n} de 5` });
      Object.assign(w, { state: 'cards', cards: [card()] });
      w.choose('especial');
      expect(w.specialBoost).toBeCloseTo(1 + 0.4 * n);
    }
    // Queda una sola carta más, la evolución máxima, que lo duplica todo.
    expect(card()).toMatchObject({ kind: 'special', name: 'Juicio divino', tag: 'Evolución máxima' });
    Object.assign(w, { state: 'cards', cards: [card()] });
    w.choose('especial');
    expect(w.specialBoost).toBeCloseTo(6);
    expect(card()).toBeUndefined();
    w.bossesDown = 2;
    expect(w.specialBoost).toBeCloseTo(6 * 1.44);
  });
  it.each(ELEMENTS)('%s: más nivel, más daño del especial, y el resto igual', (el) => {
    const hit = (level: number, by: string) => {
      const w = new World(el, 1, () => 0.5);
      Object.assign(w, { specialLevel: level, spawn: () => {}, basicAttack: () => {} });
      const e = foe(w, 100, 0);
      e.hp = e.maxHp = 1e9;
      if (by === 'especial') { w.charge = w.chargeNeed; w.useSpecial(); w.releaseSpecial(); } else w.skills.set(by, 1);
      for (let i = 0; i < 240; i++) { e.x = w.x + 100; e.y = w.y; e.frozen = 0; w.hp = w.stats.maxHp; w.step(1 / 60, still); }
      return w.dealt.get(by)!;
    };
    expect(hit(21, 'especial') / hit(1, 'especial')).toBeCloseTo(2, 1);
    const id = SKILLS.find((s) => s.element === el)!.id;
    expect(hit(21, id)).toBe(hit(1, id));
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
    w.addXp(runXpToNext(1) + runXpToNext(2) + runXpToNext(3));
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

it('Astral es el segundo más poderoso: por debajo de Tiempo y por encima de los demás', () => {
  const { tiempo, astral, ...rest } = CHARACTERS;
  for (const k of Object.keys(astral.stats) as (keyof typeof astral.stats)[]) {
    expect(astral.stats[k], k).toBeLessThan(tiempo.stats[k]);
    for (const c of Object.values(rest)) expect(astral.stats[k], `${k} de ${c.id}`).toBeGreaterThan(c.stats[k]);
  }
});

it('Tiempo supera a los demás en todas las estadísticas y en ritmo de ataque', () => {
  const { tiempo, astral: _, ...rest } = CHARACTERS;
  for (const c of Object.values(rest)) {
    for (const k of Object.keys(tiempo.stats) as (keyof typeof tiempo.stats)[]) expect(tiempo.stats[k], `${k} de ${c.id}`).toBeGreaterThan(c.stats[k]);
    expect(tiempo.stats.attackSpeed / tiempo.weapon.interval, c.id).toBeGreaterThan(c.stats.attackSpeed / c.weapon.interval);
  }
});

describe('Tiempo no tapa la pantalla', () => {
  it('sus ataques no crecen con los niveles ni al evolucionar, pero sí hacen más daño', () => {
    for (const s of SKILLS.filter((k) => k.element === 'tiempo')) {
      const [a, b] = [skillAt(s, 1), skillAt(s, 13)];
      expect([b.radius, b.reach], s.id).toEqual([a.radius, a.reach]);
      expect(b.power, s.id).toBeGreaterThan(a.power * 3);
      expect(b.cooldown, s.id).toBeLessThan(a.cooldown);
    }
    const w = CHARACTERS.tiempo.weapon;
    expect(weaponAt(w, 13).range).toBe(weaponAt(w, 1).range);
  });
  it('las dagas de su conjunto dejan a los enemigos en tiempo lento un rato', () => {
    const w = world('tiempo');
    w.wear(['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos'].map((slot) => ({ slot, family: 'arcano', rarity: 0 }) as never));
    const e = foe(w, 90);
    e.hp = e.maxHp = 1e9;
    run(w, 4);
    expect(e.slowed).toBeGreaterThan(0);
    // Sin más golpes, avanza más despacio hasta que se suelta.
    const pace = (slowed: number) => { const q = world('hielo'), f = foe(q, 400); Object.assign(f, { slowed, speed: 100 }); run(q, 0.5); return 400 - Math.hypot(f.x - q.x, f.y - q.y); };
    expect(pace(3) / pace(0)).toBeCloseTo(LINGER.pace, 1);
  });
});
