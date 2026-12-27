import type { World } from '../core/world';
import { CHARACTERS } from '../data/characters';
import { EVOLUTION_NAMES, EVOLVE_LEVEL, SKILLS } from '../data/skills';
import { css, fmt, panel } from './common';
import { cardIcon } from './ui';

const STEPS: [number, string][] = [[0, 'No'], [1, '1'], [5, '5'], [10, '10'], [11, 'Ev. 1'], [12, 'Ev. 2'], [13, 'Ev. 3']];

/** Prueba de habilidades: nivel de cada ataque y cuánto daño ha hecho desde el último cambio. */
export function showLab(w: World, onClose: () => void): void {
  const c = CHARACTERS[w.element];
  const rows = [{ id: w.element as string, name: c.weaponName }, ...SKILLS.filter((s) => s.element === w.element)];
  const level = (id: string) => (id === w.element ? w.mastery + 1 : w.skills.get(id) ?? 0);

  const draw = () => {
    const total = [...w.dealt.values()].reduce((a, b) => a + b, 0), secs = w.time - w.dealtFrom;
    const share = (id: string) => {
      const d = w.dealt.get(id) ?? 0, part = total ? Math.round((d / total) * 100) : 0;
      return `<div class="share"><i style="--v:${part}%"></i><span>${total ? `${part} % · ${fmt(d / Math.max(1, secs))} por segundo` : 'Sin medir'}</span></div>`;
    };
    const el = panel('lab box', `<div class="bench"><h2>Prueba de habilidades</h2>
      <p>${total ? `Daño de los últimos ${Math.round(secs)} segundos. Al cambiar un nivel se vuelve a medir.` : 'Elige niveles y evoluciones y pulsa Combatir. Con H vuelves aquí y ves cuánto daño hizo cada una.'} El tiempo no cuenta como récord.</p>
      <ul>${rows.map(({ id, name }) => {
        const n = level(id);
        return `<li>${cardIcon(id, w.element)}<div><strong>${n > EVOLVE_LEVEL ? EVOLUTION_NAMES[id][n - EVOLVE_LEVEL - 1] : name}</strong><small>${n > EVOLVE_LEVEL ? `${name}, evolución ${n - EVOLVE_LEVEL}` : n ? `Nivel ${n}` : 'Sin usar'}</small></div>
          <div class="steps">${STEPS.filter(([v]) => v || id !== w.element).map(([v, label]) => `<button data-act="${id}:${v}" ${v > EVOLVE_LEVEL ? 'class="evo"' : ''} aria-pressed="${v === n}" aria-label="${name}: ${label}">${label}</button>`).join('')}</div>${share(id)}</li>`;
      }).join('')}
        ${[['especial', c.special.name, 'Especial'], ['conjunto', 'Efecto de conjunto', 'Con las 6 piezas iguales puestas']].filter(([id]) => w.dealt.has(id)).map(([id, name, text]) => `<li><span></span><div><strong>${name}</strong><small>${text}</small></div>${share(id)}</li>`).join('')}</ul>
      <div class="quick"><button class="plain" data-act="all:13">Todo evolucionado</button><button class="plain" data-act="all:10">Todo a nivel 10</button><button class="plain" data-act="all:0">Solo el arma, nivel 1</button><button class="plain" data-act="charge" ${w.charge >= w.chargeNeed ? 'disabled' : ''}>${w.charge >= w.chargeNeed ? 'Especial listo' : 'Llenar el especial'}</button></div>
      <button class="go">Combatir</button></div>`);
    el.style.setProperty('--c', css(c.color));
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.classList.contains('go')) return onClose();
      const act = b.dataset.act!, [id, n] = act.split(':'), top = el.scrollTop;
      if (id === 'charge') w.charge = w.chargeNeed;
      else if (id === 'all') rows.forEach((r) => w.tune(r.id, Number(n)));
      else w.tune(id, Number(n));
      const next = draw();
      next.scrollTop = top;
      next.querySelector<HTMLElement>(`[data-act="${act}"]`)?.focus();
    };
    return el;
  };
  draw();
}
