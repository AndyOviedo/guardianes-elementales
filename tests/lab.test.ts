import { it } from 'vitest';
import { World } from '../src/core/world';
import { ELEMENTS } from '../src/data/characters';
import { ENEMIES } from '../src/data/enemies';
import { SKILLS } from '../src/data/skills';
import { seeded } from './bot';

// Informe: daño por segundo de cada ataque por separado, como múltiplo del ataque del personaje.
// Una horda que rodea a quien juega y no muere. Solo con LAB=1.
it.runIf(import.meta.env.LAB).each(ELEMENTS)('habilidades %s', (el) => {
  const measure = (id: string, level: number, crowd: number) => {
    const w = new World(el, 1, seeded(5));
    Object.assign(w, { spawn: () => {}, basicAttack: id === el ? (w as any).basicAttack : () => {} });
    for (let i = 0; i < crowd; i++) {
      const e = w.addEnemy({ ...ENEMIES[i % 5], speed: crowd > 1 ? 40 : 0 }, false), a = i * 2.4, d = crowd > 1 ? 70 + (i * 430) / crowd : 90;
      Object.assign(e, { x: Math.cos(a) * d, y: Math.sin(a) * d, hp: 1e9, maxHp: 1e9 });
    }
    w.tune(id, level);
    for (let i = 0; i < 60 * 15; i++) { w.hp = 1e9; w.step(1 / 60, { x: Math.sin(i / 60), y: Math.cos(i / 60) }); w.fx.length = 0; }
    return [...w.dealt.values()].reduce((a, b) => a + b, 0) / 15;
  };
  const rows = [el as string, ...SKILLS.filter((s) => s.element === el).map((s) => s.id)].map((id) =>
    `${el.padEnd(10)}${id.padEnd(20)} horda: ${[1, 10, 11, 12, 13].map((l) => Math.round(measure(id, l, 60)).toLocaleString('es').padStart(9)).join('')}   uno solo: ${[1, 10, 13].map((l) => Math.round(measure(id, l, 1)).toString().padStart(6)).join('')}`);
  console.log(rows.join('\n'));
}, 100000);
