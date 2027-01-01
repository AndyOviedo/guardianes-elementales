import { heroName, type SaveData } from '../core/save';
import { CHARACTERS } from '../data/characters';
import { EVOLUTION_NAMES, EVOLVE_LEVEL } from '../data/skills';
import { DASH_MAX, LEARN_COST, LEARN_EVERY, POINT_EVERY, STATS, STORY_MAX, VIDA_MAX, VIDA_STEP, blocked, costOf, levelFor, rankOf, skillsOf, storyXp, type StatKey } from '../story/progress';
import type { StoryWorld } from '../story/world';
import { click, esc, fmt } from './common';
import { figure } from './figura';
import { repaint } from './gear';
import { cardIcon } from './ui';

/** Hoja del personaje en Historia. Hay dos clases de puntos y cada una tiene su página, su gema y su color, para que no se confundan. */
type Page = 'stats' | 'skills';
const CLS: Record<Page, string> = { stats: 'rasgo', skills: 'arte' };
const ICONS: Record<StatKey, string> = { attack: 'ataque', defense: 'defensa', moveSpeed: 'movimiento', attackSpeed: 'vel_ataque', critDamage: 'dano_critico', critChance: 'prob_critico' };
/** La gema de cada clase: un rombo ámbar y una estrella azul. */
export const gem = (p: Page): string => `<svg class="gem ${CLS[p]}" viewBox="0 0 40 40" aria-hidden="true">${p === 'stats'
  ? '<path d="M20 2 37 20 20 38 3 20Z" fill="#8a4a08"/><path d="M20 5 34 20 20 35 6 20Z" fill="#ffb52e"/><path d="M20 5 34 20H20Z" fill="#ffd97a"/><path d="M20 5 6 20h14Z" fill="#fff0c0"/><path d="M6 20 20 35V20Z" fill="#f08a1c"/>'
  : '<path d="m20 1 5.6 12.2L39 15l-9.8 9.2L31.8 38 20 31 8.2 38l2.6-13.8L1 15l13.4-1.8Z" fill="#153a86"/><path d="m20 5 4.4 10L35 16.6l-7.8 7.2 2 10.6L20 28.8l-9.2 5.6 2-10.6L5 16.6 15.6 15Z" fill="#4fb4ff"/><path d="m20 5 4.4 10L20 28.8Z" fill="#a8e4ff"/><path d="m20 5-4.4 10L20 28.8Z" fill="#e6f8ff"/>'}</svg>`;
const plural = (n: number, of: string) => `${n === 1 ? 'punto' : 'puntos'} de ${of}`;

export function showSkills(w: StoryWorld, save: SaveData, close: () => void): void {
  const who = w.element, c = CHARACTERS[who], own = skillsOf(who);
  // Abre por donde hay algo que gastar.
  let page: Page = w.hero.spare || !w.hero.points ? 'stats' : 'skills', chosen = 'arma', lit = '';
  const info = (id: string) => id === 'arma' ? { name: c.weaponName, text: c.blurb, icon: cardIcon('maestria', who), max: 13 } : id === 'vida' ? { name: 'Vitalidad', text: `Un ${Math.round(VIDA_STEP * 100)} % más de vida por nivel.`, icon: cardIcon('vida', who), max: VIDA_MAX } : id === 'dash' ? { name: 'Dash', text: 'Un dash seguido más antes de la espera.', icon: cardIcon('dash', who), max: DASH_MAX }
    : (() => { const s = own.find((x) => x.id === id)!; return { name: s.name, text: s.text, icon: cardIcon(id, who), max: 13 }; })();
  const draw = (): void => {
    const h = w.hero, need = h.level < STORY_MAX ? storyXp(h.level) : 1, learnAt = (Math.floor(h.level / LEARN_EVERY) + 1) * LEARN_EVERY, upcoming = own.find((s) => !h.skills[s.id])?.id;
    const titleOf = (id: string) => { const n = rankOf(h, id), i = info(id); return n > EVOLVE_LEVEL && i.max > VIDA_MAX ? EVOLUTION_NAMES[id === 'arma' ? who : id][n - EVOLVE_LEVEL - 1] : i.name; };
    const knows = (id: string) => id === 'vida' || id === 'dash' || rankOf(h, id) > 0;
    const value = (id: StatKey, v: number) => { const k = STATS.find((x) => x.id === id)!.unit; return k < 1 ? `${Math.round(v * 100)} %` : String(Math.round(v * 10) / 10).replace('.', ','); };
    const purse = (p: Page, n: number, what: string, how: string) => `<div class="bolsa ${CLS[p]}">${gem(p)}<b>${n}</b><div><strong>${plural(n, what)}</strong><p>${how}</p></div></div>`;
    const stats = () => `${purse('stats', h.spare, 'estadística', 'Ganas 1 en cada nivel. Solo cuentan en Historia.')}
      <ul class="traits scroll">${STATS.map((x) => { const put = h.stats[x.id] ?? 0; return `<li class="${lit === x.id ? 'lit' : ''}"><span class="ico">${cardIcon(ICONS[x.id], who)}</span><div><strong>${x.name}</strong><p>${x.text}</p></div><output><b>${value(x.id, w.bare[x.id])}</b><small>${put ? `+${put} ${put === 1 ? 'punto tuyo' : 'puntos tuyos'}` : ''}</small></output><button class="plus" data-act="s:${x.id}" aria-label="Subir ${x.name}" ${h.spare ? '' : 'disabled'}>+1</button></li>`; }).join('')}</ul>`;
    const medal = (id: string) => { const n = rankOf(h, id), i = info(id), ready = !blocked(h, id); return `<button class="medal${knows(id) ? '' : ' off'}${chosen === id ? ' on' : ''}${ready ? ' ready' : ''}${lit === id ? ' lit' : ''}" data-act="m:${id}" aria-pressed="${chosen === id}"><span class="ico">${i.icon}</span><small>${!knows(id) ? (id === upcoming ? `Nivel ${learnAt}` : 'Sin aprender') : n > EVOLVE_LEVEL && i.max > VIDA_MAX ? `Evolución ${n - EVOLVE_LEVEL}` : `${n}/${Math.min(i.max, EVOLVE_LEVEL)}`}</small></button>`; };
    const detail = () => {
      const id = chosen, i = info(id), n = rankOf(h, id), no = blocked(h, id), evolves = i.max > VIDA_MAX, cost = costOf(h, id), top = Math.min(i.max, EVOLVE_LEVEL);
      const track = `<div class="track" role="img" aria-label="Nivel ${n}">${Array.from({ length: top }, (_, k) => `<i class="${k < n ? 'full' : ''}"></i>`).join('')}${evolves ? [0, 1, 2].map((k) => `<em class="${n > EVOLVE_LEVEL + k ? 'full' : ''}"></em>`).join('') : ''}</div>`;
      const next = n >= i.max ? 'Has llegado al máximo.' : !knows(id) ? `Cuesta ${LEARN_COST} ${plural(LEARN_COST, 'habilidad')}.${id === upcoming ? ` También la aprendes sin gastar nada en el nivel ${learnAt}.` : ''}`
        : evolves && n >= EVOLVE_LEVEL ? `Siguiente: ${EVOLUTION_NAMES[id === 'arma' ? who : id][n - EVOLVE_LEVEL]}, desde el nivel ${levelFor(n + 1)} de personaje.` : `El siguiente nivel cuesta ${cost} ${plural(cost, 'habilidad')}.`;
      return `<section class="detail"><div><h3>${titleOf(id)}</h3><p>${i.text}</p>${track}<p class="next">${next}</p></div><button class="go" data-act="u:${id}" ${no ? 'disabled' : ''}>${no ?? (!knows(id) ? 'Aprender' : evolves && n >= EVOLVE_LEVEL ? 'Evolucionar' : 'Mejorar')}</button></section>`;
    };
    const skills = () => `${purse('skills', h.points, 'habilidad', h.level < STORY_MAX ? `Ganas 1 cada ${POINT_EVERY} niveles. El próximo, en el nivel ${(Math.floor(h.level / POINT_EVERY) + 1) * POINT_EVERY}.` : 'Ya has ganado todos.')}
      <div class="scroll"><div class="path">${['arma', ...own.map((s) => s.id)].map(medal).join('<i class="link"></i>')}<span class="apart">${medal('vida')}${medal('dash')}</span></div>${detail()}</div>`;
    const tab = (p: Page, name: string, n: number) => `<button class="tab ${CLS[p]}" role="tab" aria-selected="${page === p}" data-act="p:${p}">${gem(p)}<span>${name}</span>${n ? `<b>${n}</b>` : ''}</button>`;
    const el = repaint('hoja', who, `<aside><div class="pose"><i class="aura"></i>${figure(who)}</div><div class="placa"><h2>${esc(heroName(save, who))}</h2><p>Nivel <b>${h.level}</b> de ${STORY_MAX}</p><div class="bar" style="--p:${h.level < STORY_MAX ? Math.min(1, w.xp / need).toFixed(3) : 1}"></div><small>${h.level < STORY_MAX ? `${fmt(Math.floor(w.xp))} de ${fmt(need)} de experiencia` : 'Nivel máximo'}</small></div></aside>
      <main><nav role="tablist">${tab('stats', 'Estadísticas', h.spare)}${tab('skills', 'Habilidades', h.points)}<button class="side leave">Volver</button></nav><div class="page ${CLS[page]}" role="tabpanel">${page === 'stats' ? stats() : skills()}</div></main>`);
    lit = '';
    click(el, '.leave', close);
    el.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const [a, id] = b.dataset.act!.split(':');
      if (a === 'p') page = id as Page; else if (a === 'm') chosen = id; else { lit = id; if (a === 's') w.raise(id as StatKey); else w.spend(id); }
      draw();
    }));
  };
  draw();
}
