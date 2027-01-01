import { RARITIES, SET_SLOTS, SLOTS, itemBonus, price, sellPrice, type ItemRoll } from '../core/gear';
import {
  BAG_PRICES, BAG_STEP, FORM_PRICE, RESTOCK_PRICE, STACK_MAX, SUPPLIES, SUPPLY_MAX, SUPPLY_PRICE, bagSize, bulkLots, buyBag, buyForm, buyItem, buySupply, canHold, heroName, lotsWorth, ownedBy, payRestock,
  pickedLots, readySets, rebuy, sell, sellBulk, sellPicked, sellSet, setWorth, spareOf, stackOf, wornBy, type ReadySet, type SaveData, type Supply,
} from '../core/save';
import { CHARACTERS, type Element } from '../data/characters';
import { opened } from '../story/roster';
import { assetUrl } from '../render/assets';
import { sfx } from '../audio/audio';
import { art, backdrop, css, esc, fmt, portraits } from './common';
import { SUPPLY_INFO, bonusLines, itemName, itemTile, rarityColor, repaint, setName, supplyIcon, type Shell } from './gear';

const TABS = [['equipo', 'Equipo'], ['objetos', 'Objetos'], ['formas', 'Transformación'], ['vender', 'Vender'], ['recuperar', 'Recuperar']] as const;
type Tab = typeof TABS[number][0];
const FORM_INFO: Partial<Record<Element, { name: string; art: string; when: string; gives: string[] }>> = {
  hielo: {
    name: 'Emperatriz glacial', art: 'interfaz/emperatriz', when: 'Tras Cero absoluto, durante 9 segundos',
    gives: ['Alas y corona de hielo: nada la hiere', 'Corre y encadena tajos mucho más rápido', 'Lanza cruces que congelan a su paso', 'Al terminar, sus alas estallan'],
  },
};

/** Lo que muestra la ventana de compra o venta, y lo que hace al confirmar. */
interface Deal {
  title: string; pic: string; name: string; note?: string; color?: string; body?: string;
  verb: string;
  /** Precio de cada uno. En una venta, lo que se cobra. */
  coins: number; max: number; gain?: boolean;
  /** Por qué no se puede, si no se puede. */
  stop?: string;
  done: string;
  go: (d: SaveData, n: number) => SaveData;
}

const pill = (n: number) => (n > 1 ? `<b class="n">${n}</b>` : '');
const units = (n: number, one: string, many: string) => `${fmt(n)} ${n === 1 ? one : many}`;
const coins = (n: number, gain = false) => `<span class="coin">${gain ? '+' : ''}${fmt(n)}</span>`;

export function showShop(shell: Shell, who: Element, onHero?: (e: Element) => void): void {
  let tab: Tab = 'equipo';
  /** Ventana abierta: la clave del artículo y cuántos. */
  let open: string | undefined;
  let amount = 1;
  let said = '';
  let was: string | undefined;
  /** Vender varios: cuántas hay marcadas de cada pieza. Sin mapa, se vende de una en una. */
  let picks: Map<number, number> | undefined;

  const card = (key: string, pic: string, name: string, note: string, foot: string, o: { color?: string; n?: number; off?: boolean; dim?: boolean } = {}) =>
    `<button class="ware ${o.off ? 'sold' : ''}" data-act="open:${key}" ${o.off ? 'disabled' : ''} style="--r:${o.color ?? '#8d86b8'}"><span class="pic">${pic}${pill(o.n ?? 1)}</span><strong>${name}</strong><small>${note}</small><em class="${o.dim ? 'far' : ''}">${foot}</em></button>`;
  const img = (src: string) => `<img class="fine" src="${src}" alt="">`;
  const short = (d: SaveData, cost: number) => (d.coins < cost ? `Te faltan ${units(cost - d.coins, 'moneda', 'monedas')}.` : undefined);

  const loose = (d: SaveData) => ownedBy(d, who).map((i) => ({ i, n: spareOf(d, i) })).filter((x) => x.n)
    .sort(({ i: a }, { i: b }) => b.rarity - a.rarity || a.family.localeCompare(b.family) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
  const setOf = (d: SaveData, key: string) => readySets(d, who).find((r) => `${r.family}-${r.rarity}` === key && r.spare);
  const pieces = (d: SaveData, r: ReadySet) => r.ids.map((id) => d.items.find((i) => i.id === id)).filter((i) => i !== undefined);

  /** Compara con lo que lleva puesto en ese hueco. */
  const compare = (d: SaveData, i: ItemRoll): string => {
    const now = wornBy(d, who).find((x) => x.slot === i.slot);
    return `<ul class="gives">${bonusLines(itemBonus(i, who))}</ul>${now ? `<p class="versus">Ahora lleva: <b style="color:${rarityColor(now)}">${RARITIES[now.rarity].name}</b></p><ul class="gives old">${bonusLines(itemBonus(now, who))}</ul>` : '<p class="versus">Ahora no lleva nada en ese hueco.</p>'}`;
  };

  const deal = (d: SaveData, key: string): Deal | undefined => {
    const [kind, arg] = key.split('=');
    if (kind === 'item') {
      const s = d.stock[Number(arg)];
      if (!s || s.sold) return;
      const { item } = s, cost = price(item), has = stackOf(d, who, item)?.n ?? 0;
      return {
        title: 'Comprar equipo', pic: itemTile(item, who), name: itemName(item, who), color: rarityColor(item), verb: 'Comprar', coins: cost, max: 1,
        note: `${RARITIES[item.rarity].name}. ${has ? `Ya tienes ${has}` : 'No la tienes'}`, body: compare(d, item),
        stop: canHold(d, who, item) ? short(d, cost) : has ? `Ya tienes ${STACK_MAX}, el máximo.` : 'La mochila está llena: amplíala o vende algo.',
        done: `${itemName(item, who)} ya está en la mochila de ${esc(heroName(d, who))}.`, go: (x) => buyItem(x, Number(arg), who),
      };
    }
    if (kind === 'supply') {
      const s = arg as Supply, cost = SUPPLY_PRICE[s], room = SUPPLY_MAX - d.supplies[s];
      return {
        title: 'Comprar objeto', pic: img(supplyIcon(s, who)), name: SUPPLY_INFO[s].name, note: `Tienes ${d.supplies[s]} de ${SUPPLY_MAX}`, verb: 'Comprar', coins: cost, max: Math.max(1, Math.min(room, Math.floor(d.coins / cost))),
        body: `<p>${SUPPLY_INFO[s].text}.</p><p class="versus">${SUPPLY_INFO[s].key ? `En la partida, con su botón o la tecla ${SUPPLY_INFO[s].key}.` : 'En la partida, desde el botón Objetos.'}</p>`, stop: room ? short(d, cost) : `Ya tienes ${SUPPLY_MAX}, el máximo.`,
        done: `${SUPPLY_INFO[s].name}: compra hecha.`, go: (x, n) => { for (let i = 0; i < n; i++) x = buySupply(x, s); return x; },
      };
    }
    if (kind === 'bag') {
      const cost = BAG_PRICES[d.bag];
      if (cost === undefined) return;
      return {
        title: 'Ampliar mochila', pic: img(assetUrl('interfaz/morral') ?? supplyIcon('iman')), name: `De ${bagSize(d)} a ${bagSize(d) + BAG_STEP} casillas`, note: 'Vale para todos tus personajes', verb: 'Ampliar', coins: cost, max: 1,
        body: `<p>Las piezas iguales comparten casilla, hasta ${STACK_MAX}.</p>`, stop: short(d, cost), done: 'Mochila ampliada.', go: buyBag,
      };
    }
    if (kind === 'form') {
      const e = arg as Element, cost = FORM_PRICE[e], f = FORM_INFO[e];
      if (!cost || !f || d.forms.includes(e)) return;
      return {
        title: 'Comprar transformación', pic: img(assetUrl(f.art)!), name: f.name, color: css(CHARACTERS[e].color), note: f.when, verb: 'Comprar', coins: cost, max: 1,
        body: `<ul class="gives">${f.gives.map((g) => `<li>${g}</li>`).join('')}</ul><p class="versus">Solo en Hordas. En Historia no se transforma.</p>`,
        stop: opened(d).includes(e) ? short(d, cost) : 'Primero consigue a este personaje.', done: `${f.name}: ya es tuya para siempre.`, go: (x) => buyForm(x, e),
      };
    }
    if (kind === 'sell') {
      const i = d.items.find((x) => x.id === Number(arg)), n = i ? spareOf(d, i) : 0;
      if (!i || !n) return;
      return {
        title: 'Vender equipo', pic: itemTile(i, who), name: itemName(i, who), color: rarityColor(i), note: `${RARITIES[i.rarity].name}. ${n > 1 ? `${n} sueltas` : 'Una suelta'}`, body: `<ul class="gives">${bonusLines(itemBonus(i, who))}</ul>`,
        verb: 'Vender', coins: sellPrice(i), max: n, gain: true, done: 'Venta hecha. Puedes deshacerla en Recuperar.', go: (x, k) => sell(x, i.id, k),
      };
    }
    if (kind === 'set') {
      const r = setOf(d, arg);
      if (!r) return;
      return {
        title: 'Vender conjunto', pic: `<span class="heap">${pieces(d, r).slice(0, SET_SLOTS.length).map((i) => itemTile(i, who)).join('')}</span>`, name: setName(r), color: css(RARITIES[r.rarity].color), note: `Tienes ${units(r.spare, 'completo', 'completos')} sin usar`,
        body: '<p>Entero se paga un 25 % más que por piezas.</p>', verb: 'Vender', coins: setWorth(d, r, 1), max: r.spare, gain: true, done: 'Conjunto vendido. Puedes deshacerlo en Recuperar.', go: (x, k) => sellSet(x, who, setOf(x, arg)!, k),
      };
    }
    if (kind === 'bulk') {
      const rarity = arg === '' ? undefined : Number(arg), lots = bulkLots(d, who, rarity), n = lots.reduce((t, l) => t + l.n, 0);
      if (!n) return;
      const things = lots.map((l) => l.item);
      return {
        title: 'Vender varias', pic: `<span class="heap">${things.slice(0, 6).map((i) => itemTile(i, who)).join('')}</span>`, name: rarity === undefined ? 'Todas las repetidas' : `Todo lo ${RARITIES[rarity].name}`, color: rarity === undefined ? undefined : css(RARITIES[rarity].color),
        note: units(n, 'pieza', 'piezas'), body: `<p>${rarity === undefined ? 'Te quedas con una de cada.' : 'Lo que lleva puesto no se vende.'}</p>`, verb: `Vender ${n}`, coins: lotsWorth(lots), max: 1, gain: true, done: 'Venta hecha. Puedes deshacerla en Recuperar.', go: (x) => sellBulk(x, who, rarity),
      };
    }
    if (kind === 'picked') {
      const lots = pickedLots(d, who, picks ?? new Map()), n = lots.reduce((t, l) => t + l.n, 0), has = new Set(lots.map((l) => l.item.id));
      if (!n) return;
      const whole = readySets(d, who).some((r) => r.spare && r.ids.every((id) => has.has(id)));
      return {
        title: 'Vender varios', pic: `<span class="heap">${lots.slice(0, 6).map((l) => itemTile(l.item, who)).join('')}</span>`, name: units(n, 'pieza marcada', 'piezas marcadas'), note: `De ${esc(heroName(d, who))}`,
        body: `<p>${whole ? 'Hay un conjunto entero: en «Conjuntos completos» te pagarían un 25 % más por él.' : 'Si te equivocas, podrás deshacerlo en Recuperar.'}</p>`,
        verb: `Vender ${n}`, coins: lotsWorth(lots), max: 1, gain: true, done: 'Venta hecha. Puedes deshacerla en Recuperar.', go: (x) => sellPicked(x, who, picks ?? new Map()),
      };
    }
    const l = d.sold[Number(arg)];
    if (!l) return;
    const n = l.items.reduce((t, i) => t + i.n, 0), [top] = [...l.items].sort((a, b) => b.rarity - a.rarity);
    return {
      title: 'Recuperar', pic: itemTile(top, l.who), name: l.items.length > 1 ? units(n, 'pieza', 'piezas') : itemName(top, l.who), color: rarityColor(top), note: `De ${esc(heroName(d, l.who))}${n > 1 && l.items.length < 2 ? `. Eran ${n}` : ''}`,
      body: '<p>Vuelve por lo mismo que te pagaron.</p>', verb: 'Recuperar', coins: l.coins, max: 1, stop: short(d, l.coins), done: 'Recuperado.', go: (x) => rebuy(x, Number(arg)),
    };
  };

  const shelf = (d: SaveData): string => {
    const size = bagSize(d), used = ownedBy(d, who).length, title = (t: string, p: string, extra = '') => `<div class="bar"><h3>${t}</h3><p>${p}</p>${extra}</div>`;
    if (tab === 'equipo') return title(`Equipo para ${esc(heroName(d, who))}`, used >= size ? 'Mochila llena: amplíala en Objetos o vende algo.' : 'Se renueva gratis tras cada partida de 1 minuto o más.', `<button class="plain" data-act="restock" ${d.coins < RESTOCK_PRICE ? 'disabled' : ''}>Renovar ${coins(RESTOCK_PRICE)}</button>`)
      + `<div class="wares">${d.stock.map(({ item, sold }, k) => card(`item=${k}`, itemTile(item, who), itemName(item, who), RARITIES[item.rarity].name, sold ? 'Comprado' : coins(price(item)), { color: rarityColor(item), off: sold, dim: d.coins < price(item) })).join('')}</div>`;
    if (tab === 'objetos') {
      const cost = BAG_PRICES[d.bag];
      return title('Para el combate', 'Los usas durante la partida con el botón Objetos. Los que duran toda la partida se gastan una vez.')
        + `<div class="wares">${SUPPLIES.map((s) => card(`supply=${s}`, img(supplyIcon(s, who)), SUPPLY_INFO[s].name, `Tienes ${d.supplies[s]} de ${SUPPLY_MAX}`, coins(SUPPLY_PRICE[s]), { dim: d.coins < SUPPLY_PRICE[s] })).join('')}
        ${card('bag', img(assetUrl('interfaz/morral') ?? supplyIcon('iman')), cost === undefined ? 'Mochila al máximo' : 'Ampliar mochila', `Usas ${Math.min(used, size)} de ${size}`, cost === undefined ? 'Completa' : coins(cost), { off: cost === undefined, dim: d.coins < (cost ?? 0) })}</div>`;
    }
    // Solo la ve quien tiene una: con los demás, ni siquiera sale el botón.
    if (tab === 'formas') return title('Transformaciones', 'Se compran una sola vez y solo sirven en Hordas.')
      + `<div class="wares forms">${[who].map((e) => { const f = FORM_INFO[e]!, has = d.forms.includes(e), cost = FORM_PRICE[e]!; return card(`form=${e}`, img(assetUrl(f.art)!), f.name, `Para ${esc(heroName(d, e))}`, has ? 'Comprada' : coins(cost), { color: css(CHARACTERS[e].color), off: has, dim: d.coins < cost }); }).join('')}</div>`;
    if (tab === 'recuperar') return title('Tus últimas ventas', d.sold.length ? 'Vuelven por lo mismo que te pagaron.' : 'Todavía no has vendido nada. Aquí podrás deshacer una venta.')
      + `<div class="wares">${d.sold.map((l, k) => { const x = deal(d, `back=${k}`)!, n = l.items.reduce((t, i) => t + i.n, 0); return card(`back=${k}`, x.pic, x.name, x.note!, coins(l.coins), { color: x.color, n, dim: d.coins < l.coins }); }).join('')}</div>`;
    const free = loose(d), sets = readySets(d, who).filter((r) => r.spare), total = free.reduce((t, x) => t + x.n, 0);
    const bulk = [undefined, ...RARITIES.keys()].map((rarity) => ({ rarity, lots: bulkLots(d, who, rarity) })).filter((b) => b.lots.length);
    if (picks && !total) picks = undefined;
    if (picks) {
      const on = picks, all = (rarity?: number) => free.filter((x) => rarity === undefined || x.i.rarity === rarity), marked = (rarity?: number) => all(rarity).every((x) => on.get(x.i.id) === x.n);
      return title('Vender varios', 'Toca las piezas que quieras vender.')
        + `<div class="bulk">${[undefined, ...RARITIES.keys()].filter((r) => all(r).length).map((r) => `<button class="plain" data-act="mark:${r ?? ''}" aria-pressed="${marked(r)}" style="--r:${r === undefined ? '#e9e4f6' : css(RARITIES[r].color)}">${r === undefined ? 'Todas' : RARITIES[r].name} (${all(r).reduce((t, x) => t + x.n, 0)})</button>`).join('')}</div>
        <div class="wares">${free.map(({ i, n }) => { const k = on.get(i.id) ?? 0, name = itemName(i, who); return `<div class="choice ${k ? 'on' : ''}" style="--r:${rarityColor(i)}"><button class="ware" data-act="pick:${i.id}" aria-pressed="${k > 0}"><span class="pic">${itemTile(i, who)}${pill(n)}</span><strong>${name}</strong><small>${RARITIES[i.rarity].name}</small>${k && n > 1 ? '' : `<em>${coins(sellPrice(i), true)}</em>`}</button>${k && n > 1 ? `<span class="count"><button data-act="fewer:${i.id}" aria-label="Una menos de ${name}">−</button><output>${k} de ${n}</output><button data-act="plus:${i.id}" aria-label="Una más de ${name}" ${k >= n ? 'disabled' : ''}>+</button></span>` : ''}</div>`; }).join('')}</div>`;
    }
    return title(`Equipo de ${esc(heroName(d, who))}`, total ? `${units(total, 'pieza suelta', 'piezas sueltas')}. Lo que lleva puesto no se vende.` : 'No tiene piezas sueltas para vender.', total > 1 ? '<button class="plain" data-act="many">Vender varios</button>' : '')
      + (bulk.length ? `<div class="bulk">${bulk.map(({ rarity, lots }) => `<button class="plain" data-act="open:bulk=${rarity ?? ''}" style="--r:${rarity === undefined ? '#e9e4f6' : css(RARITIES[rarity].color)}">${rarity === undefined ? 'Repetidas' : `Todo ${RARITIES[rarity].name}`} (${lots.reduce((t, l) => t + l.n, 0)}) ${coins(lotsWorth(lots), true)}</button>`).join('')}</div>` : '')
      + (sets.length ? title('Conjuntos completos', 'Enteros se pagan un 25 % más.') + `<div class="wares">${sets.map((r) => card(`set=${r.family}-${r.rarity}`, `<span class="heap">${pieces(d, r).slice(0, 6).map((i) => itemTile(i, who)).join('')}</span>`, setName(r), units(r.spare, 'completo', 'completos'), coins(setWorth(d, r, 1), true), { color: css(RARITIES[r.rarity].color), n: r.spare })).join('')}</div>` : '')
      + (free.length ? title('Por piezas', '') + `<div class="wares">${free.map(({ i, n }) => card(`sell=${i.id}`, itemTile(i, who), itemName(i, who), RARITIES[i.rarity].name, coins(sellPrice(i), true), { color: rarityColor(i), n })).join('')}</div>` : '');
  };

  /** Cuenta de lo marcado, siempre a la vista. */
  const till = (d: SaveData): string => {
    if (tab !== 'vender' || !picks) return '';
    const lots = pickedLots(d, who, picks), n = lots.reduce((t, l) => t + l.n, 0);
    return `<div class="till"><p role="status">${n ? `${units(n, 'pieza', 'piezas')} ${coins(lotsWorth(lots), true)}` : 'Nada marcado todavía'}</p><button class="side" data-act="many">Cancelar</button><button class="side" data-act="none" ${n ? '' : 'disabled'}>Quitar marcas</button><button class="go" data-act="open:picked" ${n ? '' : 'disabled'}>Vender</button></div>`;
  };

  const window_ = (d: SaveData, x: Deal): string => {
    amount = Math.max(1, Math.min(amount, x.max));
    const sum = x.coins * amount;
    return `<div class="veil ${was === open ? 'still' : ''}" data-act="shut"><section class="framed-box deal" role="dialog" aria-modal="true" aria-label="${x.title}" style="--r:${x.color ?? '#b9a8ff'}">
      <h2>${x.title}</h2>
      <div class="what"><span class="pic">${x.pic}</span><div><h3>${x.name}</h3><small>${x.note ?? ''}</small>${x.body ?? ''}</div></div>
      ${x.max > 1 && !x.stop ? `<div class="qty"><button data-act="less" aria-label="Uno menos" ${amount <= 1 ? 'disabled' : ''}>−</button><output>${amount} de ${x.max}</output><button data-act="more" aria-label="Uno más" ${amount >= x.max ? 'disabled' : ''}>+</button><button data-act="most" ${amount >= x.max ? 'disabled' : ''}>Máximo</button></div>` : ''}
      <dl><dt>${x.gain ? 'Te pagan' : 'Precio'}</dt><dd>${coins(sum, x.gain)}</dd><dt>${x.gain ? 'Tendrás' : 'Te quedarán'}</dt><dd>${x.stop ? '–' : coins(d.coins + (x.gain ? sum : -sum))}</dd></dl>
      ${x.stop ? `<p class="stop">${x.stop}</p>` : ''}
      <div class="acts"><button class="side" data-act="shut">Cancelar</button><button class="go" data-act="yes" ${x.stop ? 'disabled' : ''}>${x.verb}</button></div></section></div>`;
  };

  const draw = () => {
    const d = shell.get(), x = open ? deal(d, open) : undefined;
    if (!x) open = undefined;
    const el = repaint('shop', who, `
      <header><button class="plain back">← Volver</button><h2>Tienda</h2><b class="coin purse">${fmt(d.coins)}</b></header>
      <div class="two" ${x ? 'inert' : ''}>
        <aside><nav aria-label="Personaje">${opened(d).map((e) => `<button data-act="hero:${e}" aria-pressed="${e === who}" title="${esc(heroName(d, e))}" aria-label="${esc(heroName(d, e))}" style="--c:${css(CHARACTERS[e].color)}"><img src="${portraits[e]}" alt=""></button>`).join('')}</nav>
          <p class="for">${esc(heroName(d, who))}</p>
          <div class="counter" style="--normal:url('${art('boton')}');--lit:url('${art('boton_lleno')}')">${TABS.filter(([id]) => id !== 'formas' || FORM_PRICE[who]).map(([id, name]) => `<button class="big" data-act="tab:${id}" aria-pressed="${tab === id}"><span>${name}</span></button>`).join('')}</div></aside>
        <div class="framed-box ${tab === 'vender' && picks ? 'picking' : ''}"><div class="scroll">${shelf(d)}</div>${till(d)}<p class="said" role="status">${said}</p></div>
      </div>${x ? window_(d, x) : ''}`);
    backdrop(el);
    if (x && was !== open) el.querySelector<HTMLElement>('[data-act=yes]:not(:disabled), .acts [data-act=shut]')!.focus();
    if (!x && was) el.querySelector<HTMLElement>(`[data-act="open:${was}"]:not(:disabled), [data-act="tab:${tab}"]`)?.focus();
    was = open;
    el.onkeydown = (e) => { if (e.key === 'Escape') { if (open) { open = undefined; draw(); } else if (picks) { picks = undefined; draw(); } else shell.back(); } };
    el.onclick = (e) => {
      const at = e.target as HTMLElement, t = at.closest<HTMLElement>('button') ?? (at.classList.contains('veil') ? at : null);
      if (!t) return;
      if (t.classList.contains('back')) return shell.back();
      const full = t.dataset.act ?? '', cut = full.indexOf(':'), act = cut < 0 ? full : full.slice(0, cut), arg = full.slice(cut + 1), now = shell.get();
      if (act === 'open') { open = arg; amount = 1; said = ''; }
      if (act === 'shut') open = undefined;
      if (act === 'less') amount--;
      if (act === 'more') amount++;
      if (act === 'most') amount = Infinity;
      if (act === 'yes' && x && !x.stop) {
        shell.set(x.go(now, amount));
        said = x.done;
        if (open === 'picked') picks = undefined;
        open = undefined;
        sfx('moneda', { vol: 0.6, key: true });
      }
      if (act === 'many') { picks = picks ? undefined : new Map(); said = ''; el.querySelector('.scroll')!.scrollTop = 0; }
      if (picks) {
        const id = Number(arg), n = loose(now).find((l) => l.i.id === id)?.n ?? 0, set = (k: number) => { if (k > 0) picks!.set(id, Math.min(k, n)); else picks!.delete(id); };
        if (act === 'pick') set(picks.has(id) ? 0 : n);
        if (act === 'fewer') set((picks.get(id) ?? 0) - 1);
        if (act === 'plus') set((picks.get(id) ?? 0) + 1);
        if (act === 'none') picks.clear();
        if (act === 'mark') {
          const some = loose(now).filter((l) => arg === '' || l.i.rarity === Number(arg)), off = some.every((l) => picks!.get(l.i.id) === l.n);
          for (const l of some) if (off) picks.delete(l.i.id); else picks.set(l.i.id, l.n);
        }
      }
      if (act === 'tab') { picks = undefined; tab = arg as Tab; said = ''; el.querySelector('.scroll')!.scrollTop = 0; }
      if (act === 'hero') { picks &&= new Map(); onHero?.(who = arg as Element); if (tab === 'formas' && !FORM_PRICE[who]) tab = 'equipo'; said = ''; el.querySelector('.scroll')!.scrollTop = 0; }
      if (act === 'restock') { shell.set(payRestock(now, Math.random)); said = 'Hay equipo nuevo.'; }
      draw();
    };
  };
  draw();
}
