import { describe, expect, it } from 'vitest';
import { CHARACTERS, type Element } from '../src/data/characters';
import { ENEMIES } from '../src/data/enemies';
import { World } from '../src/core/world';
import { seeded } from './bot';

const still = { x: 0, y: 0 };
/** Partida vacía: sin refuerzos ni ataque básico, para probar una sola cosa. */
const quiet = (el: Element, basic = false) => {
  const w = new World(el, 1, seeded(5));
  Object.assign(w, { spawn: () => {}, ...(basic ? {} : { basicAttack: () => {} }) });
  return w;
};
const foe = (w: World, x: number, y = 0, boss = false) => Object.assign(w.addEnemy({ ...ENEMIES[0], speed: 0 }, boss), { x, y, hp: 1e6, maxHp: 1e6 });
const steps = (w: World, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { w.step(1 / 60, still); each?.(); } };

describe('Metal, Flora y Astral', () => {
  it.each([['metal', 'campo'], ['astral', 'singularidad']] as const)('%s junta a los enemigos y los aplasta, pero no arrastra a los jefes', (el, skill) => {
    const w = quiet(el), foes = [foe(w, 200), foe(w, 270, 40), foe(w, 210, 90)], boss = foe(w, 240, -60, true);
    // El jefe embiste por su cuenta: se deja quieto para ver solo si algo lo arrastra.
    boss.frozen = 1e9;
    const spread = () => Math.max(...foes.flatMap((a) => foes.map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
    const before = spread(), at = [boss.x, boss.y];
    w.tune(skill, 1);
    let closest = before, imploded = false;
    steps(w, 5, () => { closest = Math.min(closest, spread()); imploded ||= w.fx.some((f) => f.t === 'implode'); w.fx.length = 0; });
    expect(closest).toBeLessThan(before * 0.6);
    // Los demás lo empujan un poco al amontonarse; arrastrado se movería mucho más.
    expect(Math.hypot(boss.x - at[0], boss.y - at[1])).toBeLessThan(15);
    expect(imploded).toBe(true);
    expect(foes.every((e) => e.hp < e.maxHp)).toBe(true);
  });

  it('los pulsos de Metal acercan a quien está al lado del golpeado', () => {
    const w = quiet('metal', true), hit = foe(w, 150), other = foe(w, 170, 80);
    const before = Math.hypot(hit.x - other.x, hit.y - other.y);
    steps(w, 2);
    expect(Math.hypot(hit.x - other.x, hit.y - other.y)).toBeLessThan(before);
  });

  it('las estrellas del báculo de Astral persiguen a los enemigos', () => {
    const w = quiet('astral', true), e = foe(w, 450);
    for (let i = 0; i < 60 && !w.shots.length; i++) w.step(1 / 60, still);
    const s = w.shots[0];
    expect(s.seek).toBeGreaterThan(0);
    Object.assign(e, { x: s.x + 120, y: 160 });
    steps(w, 0.15);
    expect(s.vy).toBeGreaterThan(0);
  });

  it('las lianas dejan atrapado a quien golpean', () => {
    const w = quiet('flora'), e = foe(w, 120);
    w.tune('lianas', 1);
    let held = 0;
    steps(w, 4, () => { held = Math.max(held, e.frozen); });
    expect(held).toBeGreaterThan(0.8);
  });

  it.each(['metal', 'flora', 'astral'] as const)('el conjunto de %s golpea por su cuenta', (el) => {
    const w = quiet(el, true);
    foe(w, 90); foe(w, 120, 30);
    Object.assign(w, { setPower: 2 });
    steps(w, 8);
    expect(w.dealt.get('conjunto')).toBeGreaterThan(0);
  });

  it('el especial de Astral frena a los enemigos 10 segundos, lanza planetas y acaba con el agujero negro', () => {
    const w = quiet('astral'), far = foe(w, 300, 60);
    far.speed = 100;
    w.charge = w.chargeNeed; w.useSpecial(); w.releaseSpecial();
    const seen: string[] = [], log = () => { seen.push(...w.fx.map((f) => f.t)); w.fx.length = 0; };
    for (let i = 0; i < 120; i++) { w.step(1 / 60, { x: -1, y: 0 }); log(); }
    expect(w.x).toBeLessThan(-100);
    expect(w.foePace).toBeLessThan(0.3);
    expect(w.dash()).toBe(false);
    steps(w, 4, log);
    expect(seen.filter((t) => t === 'planet').length).toBeGreaterThan(9);
    expect(seen).not.toContain('dusk');
    steps(w, 3.9, log);
    expect(w.gravity).toBeGreaterThan(0);
    expect(seen).toContain('dusk');
    steps(w, 1, log);
    expect(seen).toContain('finale');
    expect(w.foePace).toBe(1);
    expect(w.act).toBeFalsy();
  });

  it.each(['metal', 'flora', 'astral'] as const)('el especial de %s alcanza a toda la pantalla y termina', (el) => {
    const w = quiet(el), foes = [foe(w, 380, 180), foe(w, -390, -170), foe(w, 60)];
    w.charge = w.chargeNeed;
    w.useSpecial();
    w.releaseSpecial();
    steps(w, CHARACTERS[el].special.time + 1);
    expect(foes.every((e) => e.hp < e.maxHp)).toBe(true);
    expect(w.act).toBeFalsy();
  });
});
