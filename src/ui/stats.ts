import { SET_EFFECTS, applyGear } from '../core/gear';
import { BOMBS, BOMB_FOES, BOMB_MAX, DASH_MAX, SHIELDS, SHIELD_SECONDS, SHIELD_WAIT, SPECIAL_EVOLVED } from '../core/cards';
import { MAX_LEVEL, SPECIAL_CARDS, SPECIAL_EVERY, SPECIAL_MAX, baseStats, specialLevel, specialPower } from '../core/progression';
import { SUPPLY_MAX, heroName, wornBy, type SaveData } from '../core/save';
import type { World } from '../core/world';
import { CHARACTERS, type Element, type Special } from '../data/characters';
import { EVOLUTION_NAMES, EVOLVE_LEVEL, SKILLS } from '../data/skills';
import { click, esc, fmt, panel, posterTag, tint } from './common';
import { setInfo, statRows, wornList } from './gear';

const level = (n: number) => (n > EVOLVE_LEVEL ? `Evolución ${n - EVOLVE_LEVEL} de 3` : `Nivel ${n} de ${EVOLVE_LEVEL}`);

const dash = (n: number) => `<li class="${n >= DASH_MAX ? 'evolved' : ''}"><strong>Dash</strong><small>Nivel ${n} de ${DASH_MAX}</small><p>${n > 1 ? `${n} seguidos` : 'Uno'} antes de la espera. Nada te hiere mientras dura. Mejora con cartas</p></li>`;

const ward = (who: Element, n: number) => `<li class="${n >= SHIELD_SECONDS.length ? 'evolved' : n ? '' : 'off'}"><strong>${SHIELDS[who]}</strong><small>${n ? `Escudo, nivel ${n} de ${SHIELD_SECONDS.length}` : 'Se consigue con cartas'}</small><p>Se enciende solo cuando hay peligro cerca. ${n ? `Nada te hiere durante ${SHIELD_SECONDS[n - 1]} s y vuelve` : 'Vuelve'} a los ${SHIELD_WAIT} s</p></li>`;

/** Sube con el nivel del personaje y, en la partida, con cartas y con cada jefe superado. */
const special = (s: Special, name: string, n: number, cards: number, boost: number) => `<li class="${cards >= SPECIAL_MAX ? 'evolved' : ''}"><strong>${cards >= SPECIAL_MAX ? name : s.name}</strong><small>Especial, nivel ${n}. ${cards >= SPECIAL_MAX ? 'Evolución máxima' : `Mejoras ${cards} de ${SPECIAL_CARDS}`}</small><p>${s.text} ${boost > 1 ? `Hace un ${fmt(Math.round(100 * (boost - 1)))} % más de daño. ` : ''}Crece con cada jefe superado y con cartas. ${n * SPECIAL_EVERY <= MAX_LEVEL ? `Sube al llegar al nivel ${n * SPECIAL_EVERY} del personaje.` : ''}</p></li>`;

/** La bomba no se consigue con cartas: la dan los jefes o la tienda, y las cartas la mejoran. */
const bomb = (who: Element, n: number, held: number) => (n >= BOMB_MAX
  ? `<li class="evolved"><strong>${BOMBS[who][1]}</strong><small>Bomba evolucionada, tienes ${held} de ${SUPPLY_MAX}</small><p>Barre a todos los monstruos que ves</p></li>`
  : `<li><strong>${BOMBS[who][0]}</strong><small>Bomba, nivel ${n} de ${BOMB_MAX - 1}. Tienes ${held} de ${SUPPLY_MAX}</small><p>Elimina a los ${BOMB_FOES[n - 1]} enemigos más cercanos. La sueltan los jefes y se vende en la tienda</p></li>`);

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
  const specialAt = world?.specialLevel ?? specialLevel(save.characters[who].level);
  const el = panel('stats', `
    ${posterTag(who)}
    <div class="scroll"><h2>${esc(heroName(save, who))}</h2>
      <p>${save.names[who] ? `${c.title}. ` : ''}Nivel ${save.characters[who].level} de 1000${world ? `. Nivel de partida ${world.level}, vida ${fmt(Math.ceil(world.hp))}` : ''}</p>
      <dl>${statRows(base, now)}</dl>
      <h3>Equipo puesto</h3>${wornList(worn, who)}
      <h3>Ataques</h3>
      <ul>${row(who, c.weaponName, c.blurb, world ? world.mastery + 1 : 1)}
        ${SKILLS.filter((s) => s.element === who).map((s) => row(s.id, s.name, s.text, world?.skills.get(s.id) ?? 0)).join('')}
        ${bomb(who, world?.bomb ?? 1, world?.bombs ?? save.supplies.bomba)}
        ${dash(world?.dashes ?? 1)}
        ${ward(who, world?.ward ?? 0)}
        ${special(c.special, SPECIAL_EVOLVED[who], specialAt, world?.specialCards ?? 0, world?.specialBoost ?? specialPower(specialAt))}
        <li class="${set.on ? 'evolved' : 'off'} setrow"><strong>${SET_EFFECTS[who].name}</strong><small>${set.title}</small>${set.bonus}<p>${set.effect}</p></li></ul>
      <button class="go">${world ? 'Seguir jugando' : 'Volver'}</button></div>`);
  tint(el, who);
  click(el, '.go', onClose);
}
