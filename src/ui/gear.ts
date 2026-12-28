import { FAMILIES, RARITIES, SET_EFFECTS, SET_SLOTS, SLOTS, itemBonus, setBonus, applyGear, price, sellPrice, setProgress, type Bonus, type Family, type ItemRoll, type Slot } from '../core/gear';
import { baseStats } from '../core/progression';
import {
  BAG_PRICES, BAG_STEP, RESTOCK_PRICE, STACK_MAX, SUPPLIES, SUPPLY_MAX, SUPPLY_PRICE, bagSize, bulkLots, buyBag, buyItem, buySupply, canHold, equip, equipAll, heroName, lotsWorth, ownedBy, payRestock,
  readySets, rebuy, sell, sellBulk, sellSet, setWorth, spareOf, stackOf, unequip, waiting, wearerOf, wornBy, type ReadySet, type SaveData, type Supply,
} from '../core/save';
import { CHARACTERS, ELEMENTS, type Element, type Stats } from '../data/characters';
import { assetUrl } from '../render/assets';
import { canvas, drawGear, drawSupply } from '../render/placeholders';
import { css, esc, fmt, panel, portraits, tint } from './common';

const SLOT_NAME: Record<Slot, string> = {
  arma: 'Arma', cabeza: 'Casco', torso: 'Peto', brazos: 'Guanteletes', piernas: 'Cintura', zapatos: 'Botas', anillo: 'Anillo', brazalete: 'Brazalete',
};
const FAMILY_NAME: Record<Family, string> = { guardian: 'del Guardián', cazador: 'del Cazador', arcano: 'del Arcano' };
const STAT_NAME: Record<keyof Bonus, string> = {
  maxHp: 'vida', attack: 'ataque', defense: 'defensa', moveSpeed: 'velocidad', attackSpeed: 'vel. de ataque', critChance: 'prob. crítico', critDamage: 'daño crítico',
};
export const SUPPLY_INFO: Record<Supply, { name: string; text: string; key: string }> = {
  pocion: { name: 'Poción', text: 'Recupera la mitad de la vida', key: 'Q' },
  iman: { name: 'Imán', text: 'Atrae toda la experiencia 8 s', key: 'E' },
  bomba: { name: 'Bomba elemental', text: 'Elimina a los 3 enemigos más cercanos. En la partida mejora con cartas', key: 'R' },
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
  return assetUrl(`equipo/${who}/${i.slot}_${RARITIES[i.rarity].id}`) ?? drawn(`${i.slot}:${i.rarity}:${i.family}:${i.slot === 'arma' ? who : ''}`, drawGear(i.slot, rarityColor(i), FAMILIES.indexOf(i.family), who));
}
export const supplyIcon = (s: Supply): string => assetUrl(`objetos/${s}`) ?? drawn(s, drawSupply(s));

const dec = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
/** En los conjuntos la defensa también va en porcentaje. */
const bonusLines = (b: Bonus, set = false): string => (Object.entries(b) as [keyof Bonus, number][])
  .map(([k, v]) => `<li>+${k === 'defense' && !set ? dec(v) : `${dec(v * 100)} %`} ${STAT_NAME[k]}</li>`).join('');

/** Los ocho huecos con lo que lleva puesto en cada uno. */
export const wornList = (worn: ItemRoll[], who: Element): string => `<ul class="worn">${SLOTS.map((s) => {
  const i = worn.find((x) => x.slot === s);
  return i ? `<li style="--r:${rarityColor(i)}">${itemTile(i, who)}<div><strong>${itemName(i, who)}</strong><small>${RARITIES[i.rarity].name}</small><ul>${bonusLines(itemBonus(i, who))}</ul></div></li>`
    : `<li class="none">${emptyTile(s, who)}<div><strong>${SLOT_NAME[s]}</strong><small>Sin equipar</small></div></li>`;
}).join('')}</ul>`;

export const itemTile = (i: ItemRoll, who: Element): string =>
  `<img class="fine" src="${icon(i, who)}" alt="" style="--r:${rarityColor(i)}">`;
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
  get: () => SaveData;
  set: (d: SaveData) => void;
  back: () => void;
}

const heroNav = (d: SaveData, who: Element, list: readonly Element[]) =>
  `<nav>${list.map((e) => `<button data-act="hero:${e}" aria-pressed="${e === who}" title="${esc(heroName(d, e))}" style="--c:${css(CHARACTERS[e].color)}"><img src="${portraits[e]}" alt=""><span>${esc(heroName(d, e))}</span></button>`).join('')}</nav>`;
const head = (title: string, coins: number) =>
  `<header><button class="plain back">← Volver</button><h2>${title}</h2><b class="coin">${fmt(coins)}</b></header>`;

const count = (n: number) => (n > 1 ? `<b class="n">${n}</b>` : '');
const SURE = '¿Seguro? Pulsa otra vez';
/** Una fila por conjunto completo, para ponerlo o venderlo. */
const setRows = (d: SaveData, sets: ReadySet[], sure: string | undefined, wear: boolean): string => sets.map((r) => {
  const key = `${r.family}-${r.rarity}`, gain = (times: number, act: string) => (sure === act ? SURE : `${times > 1 ? `Vender los ${times}` : 'Vender conjunto'} <span class="coin">+${fmt(setWorth(d, r, times))}</span>`);
  return `<div class="setline" style="--r:${css(RARITIES[r.rarity].color)}"><strong>${setName(r)}</strong><span>
    ${wear ? `<button class="plain" data-act="set:${key}" ${r.worn || r.outside ? 'disabled' : ''}>${r.worn ? 'Puesto' : r.outside ? 'Haz sitio para ponértelo' : 'Equipar'}</button>` : ''}
    ${r.spare ? `<button class="plain cash" data-act="sellset:${key}:1">${gain(1, `sellset:${key}:1`)}</button>` : ''}
    ${r.spare > 1 ? `<button class="plain cash" data-act="sellset:${key}:${r.spare}">${gain(r.spare, `sellset:${key}:${r.spare}`)}</button>` : ''}</span></div>`;
}).join('');
const findSet = (sets: ReadySet[], key: string) => sets.find((r) => `${r.family}-${r.rarity}` === key)!;

/** Repinta sin perder el foco del teclado ni la posición de la lista. */
function repaint(cls: string, who: Element, html: string): HTMLElement {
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

/** Sin `onHero` queda fijo en un personaje, como durante la partida. */
export function showGear(shell: Shell, start: Element, onHero?: (e: Element) => void, note = ''): void {
  let who = start;
  let filter: Slot | undefined;
  let chosen: number | undefined;
  /** Venta que espera la segunda pulsación, y cuántas piezas se van a vender. */
  let sure: string | undefined;
  let amount = 1;

  const draw = () => {
    const d = shell.get();
    const worn = wornBy(d, who);
    const base = baseStats(CHARACTERS[who], d.characters[who].level);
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
      ${note ? `<p class="run">${note}</p>` : ''}${heroNav(d, who, onHero ? ELEMENTS : [who])}
      <div class="cols">
        <section class="doll">
          <div class="slots">${SLOTS.map((s) => {
            const i = worn.find((x) => x.slot === s);
            return `<button class="tile" data-act="slot:${s}" aria-pressed="${filter === s}" ${i ? `style="--r:${rarityColor(i)}"` : ''}>${i ? itemTile(i, who) : emptyTile(s, who)}<span>${SLOT_NAME[s]}</span></button>`;
          }).join('')}</div>
          <dl>${statRows(base, applyGear(base, worn, who))}</dl>
          <div class="set ${set.on ? 'on' : ''}"><strong>${effect.name}</strong><small>${set.title}</small>
            ${set.bonus}<p>${set.effect}</p></div>
        </section>
        <section class="bag">
          <p>${filter ? `${SLOT_NAME[filter]}: ${items.length} <button class="link" data-act="all">Ver todo</button>` : `Equipo de ${esc(heroName(d, who))}: ${mine.length - out.length} de ${bagSize(d)} casillas${!onHero || d.bag >= BAG_PRICES.length ? '' : '. Amplíala en la Tienda'}`}</p>
          ${ready.length ? `<div class="complete scroll">${setRows(d, ready, sure, true)}</div>` : ''}
          <div class="scroll grid list">${tiles(items.filter((i) => !out.includes(i)))
            + (items.some((i) => out.includes(i)) ? `<p class="outside">En espera, no caben en la mochila. Puedes venderlas, o entran solas al hacer sitio.</p>${tiles(items.filter((i) => out.includes(i)))}` : '') || `<p class="empty">${filter ? 'No tienes piezas para este hueco.' : 'Aún no tienes equipo. Lo sueltan los jefes, a veces los monstruos, y lo vende la tienda.'}</p>`}</div>
        </section>
        <section class="detail">${item ? `
          <div class="big">${itemTile(item, who)}</div>
          <h3 style="color:${rarityColor(item)}">${itemName(item, who)}</h3><small>${RARITIES[item.rarity].name}. Tienes ${item.n}${item.n >= STACK_MAX ? ', el máximo' : ''}</small>
          <ul>${bonusLines(itemBonus(item, who))}</ul>
          ${owner === who ? '<button class="go" data-act="off">Quitar</button>' : out.includes(item) ? '<p class="note">Está en espera: haz sitio en la mochila para ponértela.</p>' : '<button class="go" data-act="on">Equipar</button>'}
          ${spare ? `<div class="sellbox">
            ${spare > 1 ? `<div class="qty"><button data-act="less" aria-label="Una menos" ${amount <= 1 ? 'disabled' : ''}>−</button><output>${amount} de ${spare}</output><button data-act="more" aria-label="Una más" ${amount >= spare ? 'disabled' : ''}>+</button><button data-act="most" ${amount >= spare ? 'disabled' : ''}>Todas</button></div>` : ''}
            <button class="sell" data-act="sell">${sure === 'sell' ? SURE : `Vender${amount > 1 ? ` ${amount}` : ''}<span class="coin">+${fmt(sellPrice(item) * amount)}</span>`}</button></div>` : ''}
          <p class="note">${setName(item)}: tienes ${mates!.length} de ${SET_SLOTS.length}.${mates!.length && mates!.length < SET_SLOTS.length ? ` Falta: ${SET_SLOTS.filter((s) => !mates!.includes(s)).map((s) => SLOT_NAME[s].toLowerCase()).join(', ')}.` : ''}</p>
          ${current ? `<div class="now"><small>Ahora llevas: ${itemName(current, who)}, ${RARITIES[current.rarity].name}</small><ul>${bonusLines(itemBonus(current, who))}</ul></div>` : ''}
          ` : '<p class="empty">Elige una pieza para ver qué hace.</p>'}</section>
      </div>`);

    el.onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!t) return;
      if (t.classList.contains('back')) return shell.back();
      const full = t.dataset.act ?? '', [act, arg, times] = full.split(':');
      const asked = sure;
      sure = undefined;
      if (act === 'hero') { onHero?.(who = arg as Element); chosen = undefined; }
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

// --- Tienda -------------------------------------------------------------------

export function showShop(shell: Shell, who: Element, onHero?: (e: Element) => void): void {
  let selling = false;
  let sure: string | undefined;
  const cash = (act: string, coins: number, label = '', name = '') =>
    `<button class="buy" data-act="${act}" ${name ? `aria-label="${name}"` : ''}>${sure === act ? '¿Seguro?' : `${label}<span class="coin">+${fmt(coins)}</span>`}</button>`;

  const wares = (d: SaveData): string => {
    const free = ownedBy(d, who).map((i) => ({ i, n: spareOf(d, i) })).filter((x) => x.n)
      .sort(({ i: a }, { i: b }) => b.rarity - a.rarity || a.family.localeCompare(b.family) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
    const pieces = free.reduce((t, x) => t + x.n, 0), sets = readySets(d, who).filter((r) => r.spare);
    const bulk = [undefined, ...RARITIES.keys()].map((rarity) => ({ rarity, lots: bulkLots(d, who, rarity) })).filter((b) => b.lots.length);
    return `<div class="bar"><h3>Equipo de ${esc(heroName(d, who))}</h3><p>${pieces ? `${pieces} ${pieces === 1 ? 'pieza suelta' : 'piezas sueltas'}. Lo que lleva puesto no se vende.` : 'No tiene piezas sueltas para vender.'}</p></div>
      ${bulk.length ? `<div class="bulk">${bulk.map(({ rarity, lots }) => {
        const act = `bulk:${rarity ?? ''}`, n = lots.reduce((t, l) => t + l.n, 0);
        return `<button class="plain cash" data-act="${act}" ${rarity === undefined ? '' : `style="--r:${css(RARITIES[rarity].color)}"`}>${sure === act ? SURE : `${rarity === undefined ? 'Repetidas' : `Todo ${RARITIES[rarity].name}`} (${n}) <span class="coin">+${fmt(lotsWorth(lots))}</span>`}</button>`;
      }).join('')}</div>` : ''}
      ${sets.length ? `<div class="bar"><h3>Conjuntos completos</h3><p>Enteros se pagan un 25 % más que por piezas.</p></div><div class="complete">${setRows(d, sets, sure, false)}</div>` : ''}
      ${free.length ? '<div class="bar"><h3>Por piezas</h3><p></p></div>' : ''}
      <div class="wares">${free.map(({ i, n }) => `
        <article style="--r:${rarityColor(i)}"><span class="pic">${itemTile(i, who)}${count(n)}</span>
          <div><strong>${itemName(i, who)}</strong><small>${RARITIES[i.rarity].name}</small><ul>${bonusLines(itemBonus(i, who))}</ul></div>
          <div class="acts">${cash(`sell:${i.id}:1`, sellPrice(i), n > 1 ? 'Una ' : '', `Vender ${itemName(i, who)}`)}${n > 1 ? cash(`sell:${i.id}:${n}`, sellPrice(i) * n, `Las ${n} `, `Vender las ${n} ${itemName(i, who)}`) : ''}</div></article>`).join('')}</div>
      ${d.sold.length ? `<div class="bar"><h3>Recuperar</h3><p>Tus últimas ventas, por lo mismo que te pagaron.</p></div>
      <div class="wares">${d.sold.map((l, k) => {
        const n = l.items.reduce((t, i) => t + i.n, 0), [top] = [...l.items].sort((a, b) => b.rarity - a.rarity);
        return `<article style="--r:${rarityColor(top)}"><span class="pic">${itemTile(top, l.who)}${count(n)}</span>
          <div><strong>${n > 1 && l.items.length > 1 ? `${n} piezas` : itemName(top, l.who)}</strong><small>${esc(heroName(d, l.who))}${l.items.length > 1 ? `. La mejor, ${RARITIES[top.rarity].name}` : `. ${RARITIES[top.rarity].name}`}</small></div>
          <button class="buy" data-act="rebuy:${k}" ${d.coins < l.coins ? 'disabled' : ''}><span class="coin">${fmt(l.coins)}</span></button></article>`;
      }).join('')}</div>` : ''}`;
  };

  const goods = (d: SaveData): string => {
    const cost = BAG_PRICES[d.bag], size = bagSize(d), used = ownedBy(d, who).length;
    return `<div class="bar"><h3>Equipo para ${esc(heroName(d, who))}</h3><p>${used >= size ? 'Mochila llena: amplíala o vende algo. Lo que ya tienes sí se puede repetir.' : 'Se renueva gratis tras cada partida de 1 minuto o más.'}</p>
        <button class="plain" data-act="restock" ${d.coins < RESTOCK_PRICE ? 'disabled' : ''}>Renovar por ${RESTOCK_PRICE}</button></div>
      <div class="wares">${d.stock.map(({ item, sold }, i) => {
        const has = stackOf(d, who, item)?.n;
        return `<article style="--r:${rarityColor(item)}" class="${sold ? 'sold' : ''}">${itemTile(item, who)}
          <div><strong>${itemName(item, who)}</strong><small>${RARITIES[item.rarity].name}${has ? `. Tienes ${has}` : ''}</small><ul>${bonusLines(itemBonus(item, who))}</ul></div>
          <button class="buy" data-act="item:${i}" ${sold || !canHold(d, who, item) || d.coins < price(item) ? 'disabled' : ''}>${sold ? 'Comprado' : `<span class="coin">${fmt(price(item))}</span>`}</button></article>`;
      }).join('')}</div>
      <div class="bar"><h3>Mochila</h3><p>Las piezas iguales comparten casilla, hasta ${STACK_MAX}.</p></div>
      <div class="wares"><article><img class="fine" src="${assetUrl('interfaz/morral') ?? supplyIcon('iman')}" alt=""><div><strong>${cost === undefined ? 'Mochila al máximo' : `Ampliar a ${size + BAG_STEP} casillas`}</strong><small>${esc(heroName(d, who))} usa ${Math.min(used, size)} de ${size}</small><p>Vale para todos tus personajes</p></div>
        <button class="buy" data-act="bag" ${cost === undefined || d.coins < cost ? 'disabled' : ''}>${cost === undefined ? 'Completa' : `<span class="coin">${fmt(cost)}</span>`}</button></article></div>
      <div class="bar"><h3>Para el combate</h3><p>Se usan durante la partida, con su botón o su tecla.</p></div>
      <div class="wares">${SUPPLIES.map((s) => `
        <article><img class="fine" src="${supplyIcon(s)}" alt=""><div><strong>${SUPPLY_INFO[s].name}</strong><small>Tecla ${SUPPLY_INFO[s].key}. Tienes ${d.supplies[s]} de ${SUPPLY_MAX}</small><p>${SUPPLY_INFO[s].text}</p></div>
          <button class="buy" data-act="supply:${s}" ${d.supplies[s] >= SUPPLY_MAX || d.coins < SUPPLY_PRICE[s] ? 'disabled' : ''}><span class="coin">${fmt(SUPPLY_PRICE[s])}</span></button></article>`).join('')}</div>`;
  };

  const draw = () => {
    const d = shell.get();
    const el = repaint('shop', who, `${head('Tienda', d.coins)}
      ${heroNav(d, who, ELEMENTS)}
      <div class="tabs"><button class="plain" data-act="tab:buy" aria-pressed="${!selling}">Comprar</button><button class="plain" data-act="tab:sell" aria-pressed="${selling}">Vender</button></div>
      <div class="scroll">${selling ? wares(d) : goods(d)}</div>`);
    el.onclick = (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!t) return;
      if (t.classList.contains('back')) return shell.back();
      const full = t.dataset.act ?? '', [act, arg, times] = full.split(':'), now = shell.get();
      // Vender en lote, o algo legendario o mejor, pide una segunda pulsación.
      const risky = act === 'bulk' || act === 'sellset' || (act === 'sell' && now.items.find((i) => i.id === Number(arg))!.rarity >= 3);
      if (risky && sure !== full) { sure = full; return draw(); }
      sure = undefined;
      if (act === 'tab') selling = arg === 'sell';
      if (act === 'sell') shell.set(sell(now, Number(arg), Number(times)));
      if (act === 'sellset') shell.set(sellSet(now, who, findSet(readySets(now, who), arg), Number(times)));
      if (act === 'bulk') shell.set(sellBulk(now, who, arg === '' ? undefined : Number(arg)));
      if (act === 'rebuy') shell.set(rebuy(now, Number(arg)));
      if (act === 'item') shell.set(buyItem(now, Number(arg), who));
      if (act === 'bag') shell.set(buyBag(now));
      if (act === 'hero') onHero?.(who = arg as Element);
      if (act === 'supply') shell.set(buySupply(now, arg as Supply));
      if (act === 'restock') shell.set(payRestock(now, Math.random));
      draw();
    };
  };
  draw();
}
