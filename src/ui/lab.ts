import type { World } from '../core/world';
import { RARITIES, XG, linesFor, SET_EFFECTS, SLOTS, type Family } from '../core/gear';
import { SPECIAL_MAX } from '../core/progression';
import { CHARACTERS } from '../data/characters';
import { EVOLUTION_NAMES, EVOLVE_LEVEL, MAX_ATTACK_LEVEL, SKILLS } from '../data/skills';
import { css, fmt, panel, tint } from './common';
import { FAMILY_NAME, setInfo } from './gear';
import { cardIcon } from './ui';

export interface LabActions {
  /** Pone un conjunto prestado entero, el equipo propio (`mine`) o nada. */
  set: (s?: { family: Family; rarity: number } | 'mine') => void;
  /** Abre todas las piezas para combinarlas una a una. */
  pieces: () => void;
  close: () => void;
}

const STEPS: [number, string][] = [[0, 'No'], [1, '1'], [5, '5'], [10, '10'], [11, 'Ev. 1'], [12, 'Ev. 2'], [13, 'Ev. 3']];
let tab: 'skills' | 'sets' = 'skills';

/** Modo de prueba: nivel de cada habilidad, conjunto puesto y cuánto daño hace cada ataque. */
export function showLab(w: World, on: LabActions): void {
  const c = CHARACTERS[w.element];
  const rows = [{ id: w.element as string, name: c.weaponName }, ...SKILLS.filter((s) => s.element === w.element)];
  const level = (id: string) => (id === w.element ? w.mastery + 1 : w.skills.get(id) ?? 0);
  const measure = () => { w.dealt.clear(); w.dealtFrom = w.time; };

  const draw = () => {
    const total = [...w.dealt.values()].reduce((a, b) => a + b, 0), secs = w.time - w.dealtFrom;
    const share = (id: string) => {
      const d = w.dealt.get(id) ?? 0, part = total ? Math.round((d / total) * 100) : 0;
      return `<div class="share"><i style="--v:${part}%"></i><span>${total ? `${part} %, ${fmt(d / Math.max(1, secs))} por segundo` : 'Sin medir'}</span></div>`;
    };
    const maxed = w.specialCards >= SPECIAL_MAX, ready = w.charge >= w.chargeNeed;
    const skills = () => `
      <div class="quick"><button data-act="all:${MAX_ATTACK_LEVEL}">Todo al máximo</button><button data-act="all:10">Todo a nivel 10</button><button data-act="all:0">Solo el arma</button><button data-act="special" aria-pressed="${maxed}">Especial al máximo: ${maxed ? 'sí' : 'no'}</button><button data-act="charge" ${ready ? 'disabled' : ''}>${ready ? 'Especial listo' : 'Llenar el especial'}</button></div>
      <ul>${rows.map(({ id, name }) => {
        const n = level(id);
        return `<li>${cardIcon(id === w.element ? 'maestria' : id, w.element)}<div><strong>${n > EVOLVE_LEVEL ? EVOLUTION_NAMES[id][n - EVOLVE_LEVEL - 1] : name}</strong><small>${n > EVOLVE_LEVEL ? `${name}, evolución ${n - EVOLVE_LEVEL}` : n ? `Nivel ${n}` : 'Sin usar'}</small></div>
          <div class="steps">${STEPS.filter(([v]) => v || id !== w.element).map(([v, label]) => `<button data-act="${id}:${v}" ${v > EVOLVE_LEVEL ? 'class="evo"' : ''} aria-pressed="${v === n}" aria-label="${name}: ${label}">${label}</button>`).join('')}</div>${share(id)}</li>`;
      }).join('')}
        ${[['especial', c.special.name, 'Ataque especial'], ['conjunto', SET_EFFECTS[w.element].name, 'Efecto del conjunto']].filter(([id]) => w.dealt.has(id)).map(([id, name, text]) => `<li><span></span><div><strong>${name}</strong><small>${text}</small></div>${share(id)}</li>`).join('')}</ul>`;
    const sets = () => {
      const info = setInfo(w.gear, w.element);
      return `<div class="quick"><button data-act="set:mine">Mi equipo</button><button data-act="set:none">Sin equipo</button><button data-act="pieces">Elegir pieza por pieza</button></div>
      <div class="sets">${[...RARITIES.keys()].filter((n) => linesFor(w.element).some((l) => l.rarity === n)).map((n) => ({ r: RARITIES[n], n })).map(({ r, n }) => `<b style="--r:${css(r.color)}">${r.name}</b>${linesFor(w.element).filter((l) => l.rarity === n).map((l) => l.family).map((f) => `<button data-act="set:${f}:${n}"${n === XG ? ' class="xg"' : ''} aria-pressed="${w.gear.length === SLOTS.length && w.gear.every((i) => i.family === f && i.rarity === n)}" style="--r:${css(r.color)}">${FAMILY_NAME[f]}</button>`).join('')}`).join('')}</div>
      <div class="set ${info.on ? 'on' : ''}"><strong>${SET_EFFECTS[w.element].name}</strong><small>${info.title}</small>${info.bonus}<p>${info.effect}</p></div>`;
    };
    const el = panel('lab box', `<div class="bench">
      <header><div class="tabs"><button class="plain" data-act="tab:skills" aria-pressed="${tab === 'skills'}">Habilidades</button><button class="plain" data-act="tab:sets" aria-pressed="${tab === 'sets'}">Conjuntos</button></div><button class="go">Combatir</button></header>
      <p>${tab === 'sets' ? 'Son piezas prestadas, con anillo y brazalete. Tu inventario no cambia.' : total ? `Daño de los últimos ${Math.round(secs)} segundos. Al cambiar algo se vuelve a medir.` : 'Elige niveles y pulsa Combatir. Al volver aquí verás cuánto daño hizo cada ataque.'} El tiempo no cuenta como récord.</p>
      ${tab === 'sets' ? sets() : skills()}</div>`);
    tint(el, w.element);
    el.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.classList.contains('go')) return on.close();
      const act = b.dataset.act!, [id, arg, rank] = act.split(':'), top = el.scrollTop;
      if (id === 'pieces') return on.pieces();
      if (id === 'tab') tab = arg as typeof tab;
      else if (id === 'charge') w.charge = w.chargeNeed;
      else if (id === 'special') { w.specialCards = maxed ? 0 : SPECIAL_MAX; measure(); }
      else if (id === 'set') { on.set(arg === 'none' ? undefined : arg === 'mine' ? 'mine' : { family: arg as Family, rarity: Number(rank) }); measure(); }
      else if (id === 'all') rows.forEach((r) => w.tune(r.id, Number(arg)));
      else w.tune(id, Number(arg));
      const next = draw();
      next.scrollTop = id === 'tab' ? 0 : top;
      next.querySelector<HTMLElement>(`[data-act="${act}"]`)?.focus({ preventScroll: true });
    };
    return el;
  };
  draw();
}
