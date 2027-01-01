import { lang } from '../i18n/idioma';
import { FAMILIES, RARITIES, XG, SET_EFFECTS, SET_SLOTS, SLOTS, itemBonus, setBonus, applyGear, sellPrice, setProgress, type Bonus, type Family, type ItemRoll, type Slot } from '../core/gear';
import { baseStats } from '../core/progression';
import {
  BAG_PRICES, STACK_MAX, bagSize, equip, equipAll, heroName, ownedBy, 
  readySets, sell, sellSet, setWorth, spareOf, unequip, waiting, wearerOf, wornBy, type ReadySet, type SaveData, type Supply,
} from '../core/save';
import { CHARACTERS, type Element, type Stats } from '../data/characters';
import { opened } from '../story/roster';
import { assetUrl } from '../render/assets';
import { canvas, drawGear, drawSupply } from '../render/placeholders';
import { css, esc, fmt, panel, tint } from './common';
import { enter, figure, shine } from './figura';

const SLOT_NAME: Record<Slot, string> = {
  arma: 'Arma', cabeza: 'Casco', torso: 'Peto', brazos: 'Guanteletes', piernas: 'Cintura', zapatos: 'Botas', anillo: 'Anillo', brazalete: 'Brazalete',
};
export const FAMILY_NAME: Record<Family, string> = { guardian: 'del Guardián', cazador: 'del Cazador', arcano: 'del Arcano', chronos: 'de Chronos' };
const STAT_NAME: Record<keyof Bonus, string> = {
  maxHp: 'vida', attack: 'ataque', defense: 'defensa', moveSpeed: 'velocidad', attackSpeed: 'vel. de ataque', critChance: 'prob. crítico', critDamage: 'daño crítico',
};
export const SUPPLY_INFO: Record<Supply, { name: string; text: string; key: string }> = {
  pocion: { name: 'Poción', text: 'Recupera la mitad de la vida', key: 'Q' },
  iman: { name: 'Imán', text: 'Atrae toda la experiencia 8 s', key: 'E' },
  bomba: { name: 'Bomba elemental', text: 'Elimina a todos los monstruos que ves y hiere de gravedad a los jefes', key: 'R' },
  tomo: { name: 'Tomo de sabiduría', text: 'Ganas un 30 % más de experiencia toda la partida', key: '' },
  frenesi: { name: 'Elixir de frenesí', text: 'Atacas un 25 % más rápido toda la partida', key: '' },
  hierro: { name: 'Elixir de hierro', text: 'Tu defensa sube un 35 % toda la partida', key: '' },
  amuleto: { name: 'Amuleto de vida', text: 'Recuperas un 1 % de la vida cada segundo toda la partida', key: '' },
  sello: { name: 'Sello del verdugo', text: 'Cada golpe tiene un 3 % de probabilidad de eliminar al monstruo. No funciona con jefes', key: '' },
  escudo: { name: 'Escudo elemental', text: 'Nada te hiere durante 20 s. Se recarga en 35 s y puedes encenderlo toda la partida', key: 'X' },
};

export const itemName = (i: ItemRoll, who: Element): string =>
  `${i.slot === 'arma' ? CHARACTERS[who].weaponName : SLOT_NAME[i.slot]} ${FAMILY_NAME[i.family]}`;
export const rarityColor = (i: ItemRoll): string => css(RARITIES[i.rarity].color);

const cache = new Map<string, string>();
function drawn(key: string, draw: (c: CanvasRenderingContext2D) => void): string {
  if (!cache.has(key)) cache.set(key, canvas(128, 128, draw).toDataURL());
  return cache.get(key)!;
}

/** Cada personaje ve las piezas con su propio diseño. Guía en assets/LEEME.md. */
function icon(i: ItemRoll, who: Element): string {
  return assetUrl(`equipo/${who}/${i.slot}_${RARITIES[i.rarity].id}`) ?? drawn(`${i.slot}:${i.rarity}:${i.family}:${i.slot === 'arma' ? who : ''}`, drawGear(i.slot, rarityColor(i), Math.max(0, FAMILIES.findIndex((f) => f === i.family)), who));
}
export const supplyIcon = (s: Supply, who: Element = 'fuego'): string => assetUrl(s === 'escudo' ? `interfaz/cartas/escudo_${who}` : `objetos/${s}`) ?? drawn(s, drawSupply(s));

const dec = (n: number) => (Math.round(n * 10) / 10).toLocaleString(lang(), { useGrouping: false });
/** En los conjuntos la defensa también va en porcentaje. */
export const bonusLines = (b: Bonus, set = false): string => (Object.entries(b) as [keyof Bonus, number][])
  .map(([k, v]) => `<li>+${k === 'defense' && !set ? dec(v) : `${dec(v * 100)} %`} ${STAT_NAME[k]}</li>`).join('');

/** Los ocho huecos con lo que lleva puesto en cada uno. */
export const wornList = (worn: ItemRoll[], who: Element): string => `<ul class="worn">${SLOTS.map((s) => {
  const i = worn.find((x) => x.slot === s);
  return i ? `<li style="--r:${rarityColor(i)}">${itemTile(i, who)}<div><strong>${itemName(i, who)}</strong><small>${RARITIES[i.rarity].name}</small><ul>${bonusLines(itemBonus(i, who))}</ul></div></li>`
    : `<li class="none">${emptyTile(s, who)}<div><strong>${SLOT_NAME[s]}</strong><small>Sin equipar</small></div></li>`;
}).join('')}</ul>`;

export const itemTile = (i: ItemRoll, who: Element): string =>
  `<img class="fine${i.rarity === XG ? ' xg' : ''}" src="${icon(i, who)}" alt="" style="--r:${rarityColor(i)}">`;
/** Silueta de la pieza que iría en un hueco vacío. */
export const emptyTile = (slot: Slot, who: Element): string => `<img class="fine ghost" src="${icon({ slot, family: 'guardian', rarity: 0 }, who)}" alt="">`;
export const slotName = (s: Slot): string => SLOT_NAME[s];

export const setName = (s: { family: Family; rarity: number }): string => `Conjunto ${FAMILY_NAME[s.family]}, ${RARITIES[s.rarity].name}`;

/** Textos del conjunto que forma lo que lleva puesto. */
export function setInfo(worn: ItemRoll[], who: Element): { on: boolean; title: string; short: string; bonus: string; effect: string } {
  const set = setProgress(worn), n = SET_SLOTS.length;
  const shown = set ?? { family: 'arcano' as const, rarity: 0, full: false };
  return {
    on: !!set?.active,
    short: set?.active ? setName(set) : 'Sin conjunto completo',
    title: set?.active ? `Bonificación ${FAMILY_NAME[set.family]}, rango ${RARITIES[set.rarity].name}${set.full ? ', un 25 % mayor por el anillo y el brazalete' : ''}`
      : set ? `${set.count} de ${n} piezas ${FAMILY_NAME[set.family]}, ${RARITIES[set.rarity].name}. Al completarlo:`
        : `Ponte las ${n} piezas de la misma clase y el mismo rango. Por ejemplo, ${FAMILY_NAME[shown.family]} y Normal:`,
    bonus: `<ul>${bonusLines(setBonus(shown), true)}</ul>`,
    effect: SET_EFFECTS[who].text(shown.rarity + 1),
  };
}

export interface Shell {
  /** Atributos sin equipo, si no son los de Hordas. */
  bare?: (who: Element) => Stats;
  /** Entre quiénes se puede pasar. Sin esto, todos los disponibles. */
  heroes?: readonly Element[];
  get: () => SaveData;
  set: (d: SaveData) => void;
  back: () => void;
}

const heroNav = (d: SaveData, who: Element, list: readonly Element[]) =>
  `<nav>${list.map((e) => `<button data-act="hero:${e}" aria-pressed="${e === who}" title="${esc(heroName(d, e))}" style="--c:${css(CHARACTERS[e].color)}"><i class="face">${figure(e)}</i><span>${esc(heroName(d, e))}</span></button>`).join('')}</nav>`;
const head = (title: string, coins: number) =>
  `<header><button class="plain back">← Volver</button><h2>${title}</h2><b class="coin">${fmt(coins)}</b></header>`;

const count = (n: number) => (n > 1 ? `<b class="n">${n}</b>` : '');
const SURE = '¿Seguro? Pulsa otra vez';
/** Una fila por conjunto completo, para ponerlo o venderlo. */
const setRows = (d: SaveData, sets: ReadySet[], sure: string | undefined, wear: boolean, lent = false): string => sets.map((r) => {
  const key = `${r.family}-${r.rarity}`, gain = (times: number, act: string) => (sure === act ? SURE : `${times > 1 ? `Vender los ${times}` : 'Vender conjunto'} <span class="coin">+${fmt(setWorth(d, r, times))}</span>`);
  return `<div class="setline" style="--r:${css(RARITIES[r.rarity].color)}"><strong>${setName(r)}</strong><span>
    ${wear ? `<button class="plain" data-act="set:${key}" ${r.worn || r.outside ? 'disabled' : ''}>${r.worn ? 'Puesto' : r.outside ? 'Haz sitio para ponértelo' : 'Equipar'}</button>` : ''}
    ${r.spare && !lent ? `<button class="plain cash" data-act="sellset:${key}:1">${gain(1, `sellset:${key}:1`)}</button>` : ''}
    ${r.spare > 1 ? `<button class="plain cash" data-act="sellset:${key}:${r.spare}">${gain(r.spare, `sellset:${key}:${r.spare}`)}</button>` : ''}</span></div>`;
}).join('');
const findSet = (sets: ReadySet[], key: string) => sets.find((r) => `${r.family}-${r.rarity}` === key)!;

/** Repinta sin perder el foco del teclado ni la posición de la lista. */
export function repaint(cls: string, who: Element, html: string): HTMLElement {
  const old = document.querySelector<HTMLElement>(`.panel.${cls}`);
  const focus = (document.activeElement as HTMLElement | null)?.dataset?.act;
  const scroll = old?.querySelector('.list, .scroll:not(.complete)')?.scrollTop ?? 0;
  const el = panel(cls, html);
  tint(el, who);
  const list = el.querySelector('.list, .scroll:not(.complete)');
  if (list) list.scrollTop = scroll;
  if (focus) el.querySelector<HTMLElement>(`[data-act="${focus}"]`)?.focus();
  return el;
}

// --- Equipo -------------------------------------------------------------------

export function statRows(before: Stats, after: Stats): string {
  const rows: [string, (s: Stats) => string][] = [
    ['Vida', (s) => fmt(s.maxHp)], ['Ataque', (s) => dec(s.attack)], ['Defensa', (s) => dec(s.defense)],
    ['Velocidad', (s) => fmt(s.moveSpeed)], ['Vel. de ataque', (s) => `${dec(s.attackSpeed * 100)} %`],
    ['Prob. crítico', (s) => `${dec(s.critChance * 100)} %`], ['Daño crítico', (s) => `${dec(s.critDamage * 100)} %`],
  ];
  return rows.map(([n, f]) => `<dt>${n}</dt><dd${f(before) === f(after) ? '' : ' class="up"'}>${f(after)}</dd>`).join('');
}

/** Sin `onHero` queda fijo en un personaje, como durante la partida. `lent`: piezas prestadas, que no se venden. */
export function showGear(shell: Shell, start: Element, onHero?: (e: Element) => void, note = '', lent = false): void {
  let who = start;
  let filter: Slot | undefined;
  let chosen: number | undefined;
  /** Venta que espera la segunda pulsación, y cuántas piezas se van a vender. */
  let sure: string | undefined;
  let amount = 1;
  /** Lo que se acaba de tocar: decide qué se mueve al repintar. */
  let did = 'abrir', dir = 1;
  const list = () => (onHero ? shell.heroes ?? opened(shell.get()) : [who]);

  const draw = () => {
    const d = shell.get();
    const worn = wornBy(d, who);
    const base = (shell.bare?.(who) ?? baseStats(CHARACTERS[who], d.characters[who].level));
    const set = setInfo(worn, who);
    const mine = ownedBy(d, who);
    // Las piezas del mismo conjunto quedan juntas.
    const out = waiting(d, who);
    const items = mine.filter((i) => !filter || i.slot === filter)
      .sort((a, b) => b.rarity - a.rarity || a.family.localeCompare(b.family) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot) || a.id - b.id);
    const ready = readySets(d, who);
    const item = mine.find((i) => i.id === chosen);
    const mates = item && SET_SLOTS.filter((s) => mine.some((i) => i.slot === s && i.family === item.family && i.rarity === item.rarity));
    const owner = item && wearerOf(d, item.id);
    const spare = item ? spareOf(d, item) : 0;
    amount = Math.max(1, Math.min(amount, spare));
    const current = item && worn.find((i) => i.slot === item.slot && i !== item);
    const effect = SET_EFFECTS[who];
    const tiles = (l: typeof items) => l.map((i) => `<button class="tile" data-act="item:${i.id}" aria-pressed="${i.id === chosen}" aria-label="${itemName(i, who)}, ${RARITIES[i.rarity].name}${i.n > 1 ? `, tienes ${i.n}` : ''}" style="--r:${rarityColor(i)}">${itemTile(i, who)}${worn.includes(i) ? '<i class="worn" title="Puesta"></i>' : ''}${count(i.n)}</button>`).join('');

    const el = repaint('gear', who, `${head('Equipo', d.coins)}
      ${note ? `<p class="run">${note}</p>` : ''}${heroNav(d, who, onHero ? shell.heroes ?? opened(d) : [who])}
      <div class="cols">
        <section class="doll">
          <div class="stand"><div class="pose"><i class="aura"></i>${figure(who)}</div><strong>${esc(heroName(d, who))}</strong></div>
          <div class="slots">${SLOTS.map((s) => {
            const i = worn.find((x) => x.slot === s);
            return `<button class="tile" data-act="slot:${s}" aria-pressed="${filter === s}" ${i ? `style="--r:${rarityColor(i)}"` : ''}>${i ? itemTile(i, who) : emptyTile(s, who)}<span>${SLOT_NAME[s]}</span></button>`;
          }).join('')}</div>
          <dl>${statRows(base, applyGear(base, worn, who))}</dl>
          <div class="set ${set.on ? 'on' : ''}"><strong>${effect.name}</strong><small>${set.title}</small>
            ${set.bonus}<p>${set.effect}</p></div>
        </section>
        <section class="bag">
          <p>${filter ? `${SLOT_NAME[filter]}: ${items.length} <button class="link" data-act="all">Ver todo</button>` : lent ? `Las ${mine.length} piezas de ${esc(heroName(d, who))}, prestadas para la prueba` : `Equipo de ${esc(heroName(d, who))}: ${mine.length - out.length} de ${bagSize(d)} casillas${!onHero || shell.heroes || d.bag >= BAG_PRICES.length ? '' : '. Amplíala en la Tienda'}`}</p>
          ${ready.length ? `<div class="complete scroll">${setRows(d, ready, sure, true, lent)}</div>` : ''}
          <div class="scroll grid list">${tiles(items.filter((i) => !out.includes(i)))
            + (items.some((i) => out.includes(i)) ? `<p class="outside">En espera, no caben en la mochila. Puedes venderlas, o entran solas al hacer sitio.</p>${tiles(items.filter((i) => out.includes(i)))}` : '') || `<p class="empty">${filter ? 'No tienes piezas para este hueco.' : 'Aún no tienes equipo. Lo sueltan los jefes, a veces los monstruos, y lo vende la tienda.'}</p>`}</div>
        </section>
        <section class="detail">${item ? `
          <div class="big">${itemTile(item, who)}</div>
          <h3 style="color:${rarityColor(item)}">${itemName(item, who)}</h3><small>${RARITIES[item.rarity].name}. Tienes ${item.n}${item.n >= STACK_MAX ? ', el máximo' : ''}</small>
          <ul>${bonusLines(itemBonus(item, who))}</ul>${item.rarity === XG ? `<p class="note">Exclusively God: solo existe para el ${CHARACTERS[who].title}. Lo sueltan los jefes de dominio.</p>` : ''}
          ${owner === who ? '<button class="go" data-act="off">Quitar</button>' : out.includes(item) ? '<p class="note">Está en espera: haz sitio en la mochila para ponértela.</p>' : '<button class="go" data-act="on">Equipar</button>'}
          ${spare && !lent ? `<div class="sellbox">
            ${spare > 1 ? `<div class="qty"><button data-act="less" aria-label="Una menos" ${amount <= 1 ? 'disabled' : ''}>−</button><output>${amount} de ${spare}</output><button data-act="more" aria-label="Una más" ${amount >= spare ? 'disabled' : ''}>+</button><button data-act="most" ${amount >= spare ? 'disabled' : ''}>Todas</button></div>` : ''}
            <button class="sell" data-act="sell">${sure === 'sell' ? SURE : `Vender${amount > 1 ? ` ${amount}` : ''}<span class="coin">+${fmt(sellPrice(item) * amount)}</span>`}</button></div>` : ''}
          <p class="note">${setName(item)}: tienes ${mates!.length} de ${SET_SLOTS.length}.${mates!.length && mates!.length < SET_SLOTS.length ? ` Falta: ${SET_SLOTS.filter((s) => !mates!.includes(s)).map((s) => SLOT_NAME[s].toLowerCase()).join(', ')}.` : ''}</p>
          ${current ? `<div class="now"><small>Ahora llevas: ${itemName(current, who)}, ${RARITIES[current.rarity].name}</small><ul>${bonusLines(itemBonus(current, who))}</ul></div>` : ''}
          ` : '<p class="empty">Elige una pieza para ver qué hace.</p>'}</section>
      </div>`);

    // Cada gesto mueve solo lo que cambia.
    const q = (s: string) => el.querySelectorAll(s), slot = item && el.querySelector(`[data-act="slot:${item.slot}"]`);
    if (did === 'abrir') { enter(q('.cols > section'), { y: 26 }, 340, 60); enter(q('.grid .tile'), { scale: 0.8 }, 220, 18); }
    else if (did === 'hero') { enter(q('.stand .fig'), { x: 54 * dir, scale: 0.94 }, 340); enter(q('.doll .slots .tile, .doll dl'), { x: 22 * dir }, 260, 16); enter(q('.grid .tile, .setline'), { x: 22 * dir }, 240, 14); }
    else if (did === 'slot' || did === 'all') { enter(q('.grid .tile'), { scale: 0.86 }, 200, 14); if (chosen) enter(q('.cols > .detail > *'), { x: 20 }, 220, 20); }
    else if (did === 'item') enter(q('.cols > .detail > *'), { x: 20 }, 220, 20);
    else if (did === 'on' || did === 'off') { shine(slot ?? null); enter(q('.doll dd.up'), { y: -6 }, 260, 24); }
    else if (did === 'set') { q('.doll .slots .tile').forEach((t) => shine(t)); enter(q('.doll .set'), { scale: 0.96 }, 320); }
    did = '';

    el.onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!t) return;
      if (t.classList.contains('back')) return shell.back();
      const full = t.dataset.act ?? '', [act, arg, times] = full.split(':');
      const asked = sure;
      sure = undefined;
      did = act;
      if (act === 'hero') { dir = list().indexOf(arg as Element) >= list().indexOf(who) ? 1 : -1; onHero?.(who = arg as Element); chosen = undefined; }
      else if (act === 'set') shell.set(equipAll(shell.get(), who, findSet(ready, arg).ids));
      else if (act === 'sellset') {
        if (asked !== full) sure = full;
        else shell.set(sellSet(shell.get(), who, findSet(ready, arg), Number(times)));
      } else if (act === 'less') amount--;
      else if (act === 'more') amount++;
      else if (act === 'most') amount = spare;
      else if (act === 'slot') {
        filter = filter === arg ? undefined : arg as Slot;
        chosen = filter && wornBy(shell.get(), who).find((i) => i.slot === arg)?.id;
      } else if (act === 'all') filter = undefined;
      else if (act === 'item') { chosen = Number(arg); amount = 1; }
      else if (act === 'on') shell.set(equip(shell.get(), who, chosen!));
      else if (act === 'off') shell.set(unequip(shell.get(), chosen!));
      else if (act === 'sell') {
        // Vender algo legendario o mejor pide una segunda pulsación.
        if (item!.rarity >= 3 && asked !== 'sell') sure = 'sell';
        else { shell.set(sell(shell.get(), chosen!, amount)); amount = 1; if (!shell.get().items.some((i) => i.id === chosen)) chosen = undefined; }
      }
      draw();
    };
  };
  draw();
}
