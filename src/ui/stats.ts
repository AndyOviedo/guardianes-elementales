import { SET_EFFECTS, applyGear } from '../core/gear';
import { baseStats } from '../core/progression';
import { heroName, wornBy, type SaveData } from '../core/save';
import type { World } from '../core/world';
import { CHARACTERS, type Element } from '../data/characters';
import { EVOLUTION_NAMES, EVOLVE_LEVEL, SKILLS } from '../data/skills';
import { click, css, esc, fmt, panel, posterTag } from './common';
import { setInfo, statRows, wornList } from './gear';

const level = (n: number) => (n > EVOLVE_LEVEL ? `Evolución ${n - EVOLVE_LEVEL} de 3` : `Nivel ${n} de ${EVOLVE_LEVEL}`);

/** Ficha del personaje. Con `world` incluye lo conseguido en la partida. */
export function showStats(save: SaveData, who: Element, onClose: () => void, world?: World): void {
  const c = CHARACTERS[who];
  const base = baseStats(c, save.characters[who].level);
  const worn = world ? world.gear : wornBy(save, who);
  const now = world ? world.stats : applyGear(base, worn, who);
  const set = setInfo(worn, who);
  const row = (id: string, name: string, text: string, n: number) => {
    const evolved = n > EVOLVE_LEVEL;
    return `<li class="${evolved ? 'evolved' : n ? '' : 'off'}"><strong>${evolved ? EVOLUTION_NAMES[id][n - EVOLVE_LEVEL - 1] : name}</strong><small>${n ? level(n) : 'Se consigue con cartas'}</small><p>${text}</p></li>`;
  };
  const el = panel('stats', `
    ${posterTag(who)}
    <div class="scroll"><h2>${esc(heroName(save, who))}</h2>
      <p>${save.names[who] ? `${c.title}. ` : ''}Nivel ${save.characters[who].level} de 1000${world ? `. Nivel de partida ${world.level}, vida ${fmt(Math.ceil(world.hp))}` : ''}</p>
      <dl>${statRows(base, now)}</dl>
      <h3>Equipo puesto</h3>${wornList(worn, who)}
      <h3>Ataques</h3>
      <ul>${row(who, c.weaponName, c.blurb, world ? world.mastery + 1 : 1)}
        ${SKILLS.filter((s) => s.element === who).map((s) => row(s.id, s.name, s.text, world?.skills.get(s.id) ?? 0)).join('')}
        <li><strong>${c.special.name}</strong><small>Especial, tecla F</small><p>${c.special.text}</p></li>
        <li class="${set.on ? 'evolved' : 'off'} setrow"><strong>${SET_EFFECTS[who].name}</strong><small>${set.title}</small>${set.bonus}<p>${set.effect}</p></li></ul>
      <button class="go">${world ? 'Seguir jugando' : 'Volver'}</button></div>`);
  el.style.setProperty('--c', css(c.color));
  click(el, '.go', onClose);
}
