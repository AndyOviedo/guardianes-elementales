import { SUPPLIES, SUPPLY_MAX, type SaveData, type Supply } from '../core/save';
import { isBoon } from '../core/boons';
import type { World } from '../core/world';
import { panel, tint } from './common';
import { SUPPLY_INFO, supplyIcon } from './gear';

/** Objetos comprados, para usarlos sin salir del combate. `free`: en la prueba, los que duran toda la partida no se gastan. */
export function showObjects(w: World, get: () => SaveData, on: { use: (s: Supply) => boolean; close: () => void }, free = false): void {
  let said = '';
  const draw = () => {
    const have = get().supplies;
    const el = panel('objects box', `<header><h2>Objetos</h2><button class="go">Seguir jugando</button></header>
      <p role="status">${said || 'Los que duran toda la partida se gastan una vez y siguen activos hasta que termine.'}</p>
      <ul>${SUPPLIES.map((s) => {
        const active = isBoon(s) && w.boons.has(s), n = have[s], lent = free && isBoon(s);
        const why = active ? 'Activo' : !n && !lent ? 'No tienes' : s === 'pocion' && w.hp >= w.stats.maxHp ? 'Vida llena' : s === 'iman' && w.magnetTime > 0 ? 'En uso' : '';
        return `<li class="${active ? 'active' : n || lent ? '' : 'off'}"><span class="pic"><img class="fine" src="${supplyIcon(s, w.element)}" alt=""><b class="n">${lent ? '∞' : `${n}/${SUPPLY_MAX}`}</b></span>
          <div><strong>${SUPPLY_INFO[s].name}</strong><small>${SUPPLY_INFO[s].text}</small></div><button class="plain" data-use="${s}" ${why ? 'disabled' : ''}>${why || 'Usar'}</button></li>`;
      }).join('')}</ul>`);
    tint(el, w.element);
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.classList.contains('go')) return on.close();
      const s = b.dataset.use as Supply;
      // La bomba se lanza ya en el combate, para ver dónde cae.
      if (s === 'bomba') { on.close(); on.use(s); return; }
      said = on.use(s) ? `${SUPPLY_INFO[s].name}: en uso.` : 'Espera un momento para usarlo.';
      draw();
      document.querySelector<HTMLElement>('.objects .go')?.focus();
    };
  };
  draw();
}
