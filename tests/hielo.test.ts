import { expect, it } from 'vitest';
import { CHARACTERS } from '../src/data/characters';
import { SKILLS, skillAt, weaponAt } from '../src/data/skills';

/** El equilibrio de Hielo está aprobado: estos números no deben moverse al ajustar a los demás. */
it('Hielo conserva sus valores en los niveles 1, 10 y evolución 3', () => {
  const round = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +(v as number).toFixed(3)]));
  const all = [1, 10, 13].map((l) => ({
    arma: round(weaponAt(CHARACTERS.hielo.weapon, l)),
    ...Object.fromEntries(SKILLS.filter((s) => s.element === 'hielo').map((s) => [s.id, round(skillAt(s, l))])),
  }));
  expect(all).toMatchSnapshot();
});
it('nadie multiplica su tamaño por más de 1,5 al evolucionar del todo, salvo Hielo y los haces', () => {
  for (const s of SKILLS.filter((q) => q.element !== 'hielo' && q.kind !== 'beam' && q.kind !== 'chain'))
    expect(skillAt(s, 13).radius / skillAt(s, 10).radius, s.id).toBeLessThan(1.5);
});
