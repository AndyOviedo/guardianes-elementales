import { QUIPS } from '../data/frases';
import { BAR, ChargeFx } from './charge';
import type { Card } from '../core/cards';
import { DASH_COOLDOWN, DEMON, FROST, STASIS, type World } from '../core/world';
import { mitigate, permXpToNext, specialLevel, type PermProgress } from '../core/progression';
import { RARITIES, SET_SLOTS, SLOTS, type ItemRoll } from '../core/gear';
import { SHIELD_WAIT } from '../core/boons';
import { NAME_MAX, SUPPLY_MAX, cleanName, heroName, type SaveData, type Supply } from '../core/save';
import { CHARACTERS, ELEMENTS, type Element } from '../data/characters';
import { assetUrl } from '../render/assets';
import { nowPlaying, say, setVolume, sfx, volumes, type Volumes } from '../audio/audio';
import { art, backdrop, click, closePanel, css, fmt, esc, panel, posterTag, root, tint } from './common';
import { fullButton } from './fullscreen';
import { offscreen } from './hunt';
import { leanWithPhone } from './gyro';
import { LANGS, lang, setLang, tr, type Lang } from '../i18n/idioma';
import { showLiving } from './living';
import { isOpen, lockText, opened, visible } from '../story/roster';
import { isTouch, tap } from './touch';
import { SUPPLY_INFO, emptyTile, itemName, itemTile, rarityColor, setInfo, slotName, supplyIcon } from './gear';

export { closePanel };
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Se queda hasta que el menú ocupa su sitio. */
export function showLoading(part: number): void {
  const el = root.querySelector('.loading') ?? panel('loading box', `<h2><img src="${art('logo')}" alt="Elemental Warriors: Survivors"></h2><p role="status"></p><div class="rgb"><i></i><b></b></div>`);
  text(el.querySelector('p')!, `Cargando ${Math.round(part * 100)} %`);
  el.querySelector<HTMLElement>('.rgb')!.style.setProperty('--part', part.toFixed(3));
}

// --- Menú -------------------------------------------------------------------

export interface MenuActions {
  pick: (e: Element) => void; gear: (e: Element) => void; shop: (e: Element) => void; stats: (e: Element) => void;
  player: () => void; options: () => void; modes: () => void; account?: { label: string; open: () => void };
}


/** Portada: la ilustración del último personaje usado, animada, en su marco y se cambia como en un carrusel; a la derecha, las opciones. */
export function showMenu(save: SaveData, selected: Element, go: MenuActions): void {
  const team = opened(save);
  if (!team.includes(selected)) selected = team[0];
  hideHud();
  const el = panel('menu home', `
    <header><p><button class="who" title="Cambiar tu nombre">${esc(save.player)}</button>${go.account ? `<button class="who cloud" data-go="account">${go.account.label}</button>` : ''}</p>
      <p><b class="coin">${fmt(save.coins)}</b>${save.bestTime ? `<span>Mejor tiempo ${clock(save.bestTime)}</span>` : ''}</p></header>
    <h1><img src="${art('logo')}" alt="Elemental Warriors: Survivors"></h1>
    <div class="stage">
      <div class="pickhero"><div class="frame" style="background-image:url('${art('marco')}')">
          <i class="glow"></i><div class="walker"></div>
          <button class="prev" aria-label="Personaje anterior"></button><button class="next" aria-label="Personaje siguiente"></button>
          <div class="plate"><button data-go="stats" title="Estadísticas" aria-label="Estadísticas"><img src="${assetUrl('interfaz/estadisticas') ?? ''}" alt=""></button>
            <p aria-live="polite"><strong></strong><small></small></p>
            <button data-go="gear" title="Equipo" aria-label="Equipo"><img src="${assetUrl('interfaz/morral') ?? ''}" alt=""></button></div></div>
        <div class="pips">${team.map((id) => `<button data-id="${id}" style="--c:${css(CHARACTERS[id].color)}" aria-label="${CHARACTERS[id].title}"></button>`).join('')}</div></div>
      <nav class="column" style="--normal:url('${art('boton')}');--lit:url('${art('boton_lleno')}')">
        <button class="big first" data-go="modes"><span>Modos de juego</span></button>
        <button class="big" data-go="shop"><span>Tienda</span></button>
        <button class="big" data-go="options"><span>Opciones</span></button>
        ${fullButton('big')}</nav>
    </div>`);
  if (art('fondo')) el.style.backgroundImage = `url("${art('fondo')}")`;
  const walker = el.querySelector<HTMLElement>('.walker')!, name = el.querySelector('.plate strong')!, info = el.querySelector('.plate small')!;
  const pick = (id: Element) => {
    selected = id; go.pick(id);
    tint(el, id);
    showLiving(walker, id);
    // Los vecinos se piden ya, para que al pasar no haya huecos.
    for (const by of [1, -1]) new Image().src = art(team[(team.indexOf(id) + by + team.length) % team.length]);
    const c = CHARACTERS[id], own = save.names[id];
    name.textContent = heroName(save, id);
    info.textContent = own ? `${c.title}, nivel ${save.characters[id].level}` : `Nivel ${save.characters[id].level}`;
    el.querySelectorAll<HTMLElement>('.pips button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  };
  const turn = (by: number) => pick(team[(team.indexOf(selected) + by + team.length) % team.length]);
  el.querySelectorAll<HTMLElement>('.pips button').forEach((b) => b.addEventListener('click', () => pick(b.dataset.id as Element)));
  click(el, '.prev', () => turn(-1));
  click(el, '.next', () => turn(1));
  // Con el dedo se pasa de personaje deslizando sobre el marco.
  const frame = el.querySelector<HTMLElement>('.frame')!;
  let from: number | undefined;
  frame.addEventListener('pointerdown', (e) => { from = e.clientX; });
  frame.addEventListener('pointerup', (e) => { const d = e.clientX - (from ?? e.clientX); from = undefined; if (Math.abs(d) > 36 && !(e.target as HTMLElement).closest('button')) turn(d < 0 ? 1 : -1); });
  frame.addEventListener('pointercancel', () => { from = undefined; });
  const keys = (e: KeyboardEvent) => {
    if (!el.isConnected) return removeEventListener('keydown', keys);
    if (e.key === 'ArrowLeft') turn(-1); else if (e.key === 'ArrowRight') turn(1);
  };
  addEventListener('keydown', keys);
  click(el, '.who', go.player);
  if (go.account) click(el, '[data-go=account]', go.account.open);
  click(el, '[data-go=options]', go.options);
  click(el, '[data-go=modes]', go.modes);
  click(el, '[data-go=stats]', () => go.stats(selected));
  click(el, '[data-go=gear]', () => go.gear(selected));
  click(el, '[data-go=shop]', () => go.shop(selected));
  pick(selected);
}

const TOP = { attack: Math.max(...ELEMENTS.map((e) => CHARACTERS[e].stats.attack)), pace: Math.max(...ELEMENTS.map((e) => pace(e))), moveSpeed: Math.max(...ELEMENTS.map((e) => CHARACTERS[e].stats.moveSpeed)), maxHp: Math.max(...ELEMENTS.map((e) => CHARACTERS[e].stats.maxHp)) };
function pace(e: Element): number { return CHARACTERS[e].stats.attackSpeed / CHARACTERS[e].weapon.interval; }
const bar = (label: string, v: number) => `<li><span>${label}</span><i style="--v:${Math.round(Math.min(1, v) * 100)}%"></i></li>`;

/** Selección de personaje: la ficha de quien se elija y, debajo, los demás. */
export function showSelect(save: SaveData, selected: Element, go: { pick: (e: Element) => void; play: (e: Element) => void; stats: (e: Element) => void; gear: (e: Element) => void; story: () => void; speak: (e: Element, n: 0 | 1) => void; back: () => void }): void {
  const all = visible(save), said: Partial<Record<Element, 0 | 1>> = {};
  if (!all.includes(selected)) selected = all[0];
  const el = panel('scenic select', `
    <header><button class="plain back">← Volver</button><h2>Hordas: elige tu personaje</h2><b class="coin">${fmt(save.coins)}</b></header>
    <div class="sheet"><div class="portrait"></div><div class="framed-box about" aria-live="polite"></div></div>
    <div class="faces" role="group" aria-label="Personajes">${all.map((id) => `<button data-id="${id}" class="${isOpen(save, id) ? '' : 'locked'}" style="--c:${css(CHARACTERS[id].color)}">${posterTag(id)}<span><b>${esc(heroName(save, id))}</b>${isOpen(save, id) ? `Nivel ${save.characters[id].level}` : 'Bloqueado'}</span></button>`).join('')}</div>`);
  backdrop(el);
  const pick = (id: Element, aloud = true) => {
    // Alterna sus dos frases; al abrir la pantalla solo se lee.
    const n = said[id] = said[id] === undefined ? (Math.random() < 0.5 ? 0 : 1) : said[id] ? 0 : 1;
    if (aloud) go.speak(id, n);
    const open = isOpen(save, id);
    selected = id; if (open) go.pick(id); tint(el, id);
    const c = CHARACTERS[id], level = save.characters[id].level, s = c.stats;
    el.querySelector('.portrait')!.classList.toggle('locked', !open);
    el.querySelector('.portrait')!.innerHTML = `${posterTag(id)}<p class="quip">${QUIPS[id][n]}</p>`;
    el.querySelector('.about')!.innerHTML = `<h3>${esc(heroName(save, id))}</h3><p class="who-is">${save.names[id] ? `${c.title}, nivel` : 'Nivel'} ${level}</p>
      <p>${c.blurb}</p>
      <ul>${bar('Daño', s.attack / TOP.attack)}${bar('Ritmo', pace(id) / TOP.pace)}${bar('Velocidad', (s.moveSpeed - 120) / (TOP.moveSpeed - 120))}${bar('Vida', s.maxHp / TOP.maxHp)}</ul>
      <dl><div>${cardIcon('maestria', id)}<dt>Arma</dt><dd>${c.weaponName}</dd></div><div class="sp">${cardIcon('especial', id)}<dt>Especial, nivel ${specialLevel(level)}</dt><dd>${c.special.name}</dd></div></dl>
      ${open ? '' : `<p class="lock">${lockText(id)}</p>`}<div class="acts">${open ? '<button class="side" data-go="stats">Estadísticas</button><button class="side" data-go="gear">Equipo</button><button class="go">Empezar</button>' : '<button class="go">Ir a Historia</button>'}</div>`;
    click(el, '.go', () => (open ? go.play(id) : go.story()));
    if (open) { click(el, '[data-go=stats]', () => go.stats(id)); click(el, '[data-go=gear]', () => go.gear(id)); }
    el.querySelectorAll<HTMLElement>('.faces button').forEach((b) => { const on = b.dataset.id === id; b.setAttribute('aria-pressed', String(on)); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
  };
  el.querySelectorAll<HTMLElement>('.faces button').forEach((b) => b.addEventListener('click', () => pick(b.dataset.id as Element)));
  const keys = (e: KeyboardEvent) => {
    if (!el.isConnected) return removeEventListener('keydown', keys);
    const by = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (by) pick(all[(all.indexOf(selected) + by + all.length) % all.length]);
    if (e.key === 'Escape') go.back();
    if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON' && isOpen(save, selected)) go.play(selected);
  };
  addEventListener('keydown', keys);
  click(el, '.back', go.back);
  pick(selected, false);
}

/** Todo lo que no cabe en la portada. */
export function showOptions(who: string, go: { sound: () => void; graphics: () => void; music: () => void; rename: () => void; player: () => void; stats: () => void; gear: () => void; trial?: { on: boolean; toggle: () => void }; account?: { label: string; open: () => void }; back: () => void }): void {
  const el = panel('box options', `<section class="framed-box"><h2>Opciones</h2>
    <label class="lang"><span>Idioma</span><select translate="no" aria-label="Idioma">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" lang="${k}" ${k === lang() ? 'selected' : ''}>${n}</option>`).join('')}</select></label><div class="grid">
    <button class="side" data-go="music">Caja de música</button><button class="side" data-go="sound">Sonido</button><button class="side" data-go="graphics">Gráficos</button><button class="side" data-go="player">Cambiar tu nombre</button>
    <button class="side" data-go="rename">Renombrar a ${esc(who)}</button><button class="side" data-go="stats">Estadísticas</button>
    <button class="side" data-go="gear">Equipo</button>${go.trial ? `<button class="side" data-go="trial" aria-pressed="${go.trial.on}">Modo de prueba: ${go.trial.on ? 'sí' : 'no'}</button>` : ''}
    ${go.account ? `<button class="side cloud" data-go="account">${go.account.label}</button>` : ''}</div>
    <p class="touch">Arrastra el dedo para moverte. Los ataques salen solos.</p><p class="keys">Muévete con WASD o las flechas. Espacio: dash. F: especial. Esc: pausa.</p>
    <button class="go">Volver</button></section>`);
  const pickLang = el.querySelector('select')!;
  pickLang.onchange = () => void setLang(pickLang.value as Lang).catch(() => { pickLang.value = lang(); });
  el.style.setProperty('--portada', `url("${art('fondo')}")`);
  for (const k of ['music', 'sound', 'graphics', 'player', 'rename', 'stats', 'gear'] as const) click(el, `[data-go=${k}]`, go[k]);
  if (go.trial) click(el, '[data-go=trial]', go.trial.toggle);
  if (go.account) click(el, '[data-go=account]', go.account.open);
  click(el, '.go', go.back);
}

export function updateAccount(label: string): void {
  root.querySelectorAll('.cloud').forEach((el) => { el.textContent = label; });
}

export interface NameForm {
  title: string; text: string; label: string; value: string; placeholder: string; submit: string;
  who?: Element;
  onDone: (name: string) => void;
  /** Texto del botón para no elegir nombre, y lo que hace. */
  skip?: [string, () => void];
}

/** Pide un nombre: el de quien juega o el de un personaje. */
export function showNameForm(f: NameForm): void {
  hideHud();
  const el = panel(`naming ${f.who ? '' : 'alone'}`, `${f.who ? posterTag(f.who) : ''}
    <form autocomplete="off"><h2>${f.title}</h2><p>${f.text}</p>
      <label>${f.label}<input name="name" maxlength="${NAME_MAX}" spellcheck="false" value="${esc(f.value)}" placeholder="${esc(f.placeholder)}"></label>
      <div><button class="go">${f.submit}</button>${f.skip ? `<button type="button" class="plain">${f.skip[0]}</button>` : ''}</div></form>`);
  if (f.who) tint(el, f.who);
  const input = el.querySelector('input')!;
  el.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); f.onDone(cleanName(input.value)); });
  if (f.skip) {
    click(el, '.plain', f.skip[1]);
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') f.skip![1](); });
  }
  input.focus();
  input.select();
}

// --- Partida ----------------------------------------------------------------

let hud: HTMLElement | undefined;
let parts: Record<string, HTMLElement> = {};

export interface HudActions { supply: (s: Supply) => void; objects: () => void; special: () => void; dash: () => void; stats: () => void; gear: () => void; lab: () => void; pause: () => void }

export function showHud(w: World, on: HudActions, trial = false): void {
  hideHud();
  closePanel();
  hud = document.createElement('div');
  hud.className = 'hud';
  tint(hud, w.element);
  shownGear = undefined;
  shownBoons = '';
  const pic = (name: string) => assetUrl(`interfaz/${name}`) ?? '';
  hud.innerHTML = `<div class="vitals">
      <div class="vital hp"><div class="win"><i data-p="hp" style="background-image:url('${pic('vida_relleno')}')"></i></div><div class="guard" title="Daño que frena la defensa"><i data-p="guard"></i></div><img class="fine" src="${pic('vida_marco')}" alt=""><span data-p="hpText"></span></div>
      <div class="vital exp"><div class="win"><i data-p="xp" style="background-image:url('${pic('exp_relleno')}')"></i></div><img class="fine" src="${pic('exp_marco')}" alt=""><b data-p="level"></b><span data-p="xpText"></span></div></div>
    <time data-p="time"></time>
    <div class="right"><span data-p="kills"></span><span class="coin" data-p="coins"></span></div>
    <div class="boss" data-p="boss" hidden><span data-p="bossName"></span><div><i data-p="bossHp"></i></div></div>
    <div class="hunts" data-p="hunts" aria-hidden="true"></div>
    <div class="feed" data-p="feed" role="log"></div>
    <div class="tools"><button tabindex="-1" class="pause" data-do="pause"><i></i><span>Pausa</span></button>${trial ? `<button tabindex="-1" data-do="lab">${cardIcon('maestria', w.element)}<kbd>H</kbd><span>Prueba</span></button>` : ''}<button tabindex="-1" data-do="objects"><img class="fine" src="${supplyIcon('pocion')}" alt=""><kbd>T</kbd><span>Objetos</span></button><button tabindex="-1" data-do="stats"><img class="fine" src="${pic('estadisticas')}" alt=""><kbd>C</kbd><span>Estadísticas</span></button><button tabindex="-1" data-do="gear"><img class="fine" src="${pic('morral')}" alt=""><kbd>B</kbd><span>Equipo</span></button></div>
    <button class="special" tabindex="-1" data-do="special" data-p="special"><img class="fine" src="${pic(`especial_${w.element}_vacia`)}" alt=""><img class="fine full" data-p="charge" src="${pic(`especial_${w.element}_llena`)}" alt=""><canvas></canvas><span data-p="chargeText"></span></button>
    <div class="dock"><button tabindex="-1" class="dash" data-do="dash" title="Dash"><img class="fine" src="${pic('dash')}" alt="Dash"><i data-p="dash"></i><b data-p="dashLeft"></b><kbd>Espacio</kbd></button>
      <div class="kit" data-p="kit"><p data-p="setText"></p><div data-p="pieces"></div></div></div>
    <div class="boons" data-p="boons"></div>
    <div class="supplies">${QUICK.map((s) => `<button tabindex="-1" data-s="${s}" data-p="${s}" title="${SUPPLY_INFO[s].name}: ${SUPPLY_INFO[s].text}"><kbd>${SUPPLY_INFO[s].key}</kbd><img class="fine" src="${supplyIcon(s, w.element)}" alt="${SUPPLY_INFO[s].name}">${s === 'escudo' ? '<i></i>' : ''}<b></b></button>`).join('')}</div>
    <i class="slowmo" data-p="slowmo"></i>
    <p class="banner" data-p="banner" role="status"></p>`;
  root.prepend(hud);
  chargeFx = new ChargeFx(hud.querySelector('.special canvas')!, w.element);
  chargeAt = w.time;
  hud.querySelector('.kit')!.addEventListener('click', on.gear);
  hud.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => tap(b, () => on.supply(b.dataset.s as Supply)));
  hud.querySelectorAll<HTMLElement>('[data-do]').forEach((b) => tap(b, () => on[b.dataset.do as Exclude<keyof HudActions, 'supply'>]()));
  // Sin foco: si no, Espacio volvería a pulsar el último botón.
  hud.addEventListener('mousedown', (e) => e.preventDefault());
  parts = Object.fromEntries([...hud.querySelectorAll<HTMLElement>('[data-p]')].map((e) => [e.dataset.p!, e]));
}
/** Los que tienen su propio botón durante el combate. */
const QUICK = ['pocion', 'iman', 'escudo', 'bomba'] as const;
let owned = 0;
let shownBoons = '';
export function updateSupplies(save: SaveData): void {
  if (!hud) return;
  owned = save.supplies.escudo;
  for (const s of QUICK) {
    if (s === 'escudo') continue;
    text(parts[s].querySelector('b')!, String(save.supplies[s]));
    // La bomba deja su sitio a la vista aunque no quede ninguna.
    parts[s].classList.toggle(s === 'bomba' ? 'out' : 'none', !save.supplies[s]);
    parts[s].classList.toggle('full', s === 'bomba' && save.supplies[s] >= SUPPLY_MAX);
  }
}
/** Llama la atención sobre el botón al guardar una bomba. */
export function gotBomb(): void {
  if (hud) parts.bomba.animate([{ transform: 'none' }, { transform: 'scale(1.35)', filter: 'brightness(1.6)' }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });
}
export function hideHud(): void { hud?.remove(); hud = undefined; }

const text = (el: HTMLElement, s: string) => { const t = tr(s); if (el.textContent !== t) el.textContent = t; };
const fill = (el: HTMLElement, v: number) => { el.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`; };

/** Descubre el dibujo de izquierda a derecha, sin deformarlo. */
const reveal = (el: HTMLElement, v: number) => { el.style.clipPath = `inset(0 ${(100 - 100 * Math.max(0, Math.min(1, v))).toFixed(1)}% 0 0)`; };

let chargeFx: ChargeFx | undefined;
let chargeAt = 0;
let shownGear: ItemRoll[] | undefined;
/** Solo muestra las piezas cuando forman un conjunto completo; si no, los huecos vacíos. */
function updateKit(w: World): void {
  if (shownGear === w.gear) return;
  shownGear = w.gear;
  const set = setInfo(w.gear, w.element);
  parts.pieces.innerHTML = SLOTS.map((s) => {
    const i = set.on && (SET_SLOTS.includes(s) || w.set!.full) ? w.gear.find((x) => x.slot === s) : undefined;
    const name = i ? `${itemName(i, w.element)}, ${RARITIES[i.rarity].name}` : slotName(s);
    return `<span class="${SET_SLOTS.includes(s) ? '' : 'extra'}" title="${name}"${i ? ` style="--r:${rarityColor(i)}"` : ''}>${i ? itemTile(i, w.element) : emptyTile(s, w.element)}</span>`;
  }).join('');
  text(parts.setText, set.short);
  parts.kit.classList.toggle('on', set.on);
  parts.kit.style.setProperty('--r', css(RARITIES[w.set?.rarity ?? 0].color));
}

/** Escudo listo, encendido o recargándose, y los objetos que siguen activos. */
function updateBoons(w: World): void {
  const has = w.boons.has('escudo'), el = parts.escudo;
  el.classList.toggle('none', !has && !owned);
  el.classList.toggle('lit', w.wardTime > 0);
  el.style.setProperty('--wait', `${(w.wardTime > 0 ? 0 : w.wardIn / SHIELD_WAIT).toFixed(3)}turn`);
  text(el.querySelector('b')!, w.wardTime > 0 ? `${Math.ceil(w.wardTime)} s` : w.wardIn > 0 ? `${Math.ceil(w.wardIn)} s` : has ? '✓' : String(owned));
  const now = [...w.boons].filter((b) => b !== 'escudo');
  if (now.join() === shownBoons) return;
  shownBoons = now.join();
  parts.boons.innerHTML = now.map((b) => `<img class="fine" src="${supplyIcon(b)}" alt="${SUPPLY_INFO[b].name}" title="${SUPPLY_INFO[b].name}: ${SUPPLY_INFO[b].text}">`).join('');
}

export function updateHud(w: World): void {
  if (!hud) return;
  updateBoons(w);
  updateKit(w);
  reveal(parts.xp, w.xp / w.xpNeed);
  reveal(parts.hp, w.hp / w.stats.maxHp);
  reveal(parts.guard, 1 - mitigate(1000, w.stats.defense) / 1000);
  text(parts.xpText, `${fmt(w.xp)} / ${fmt(w.xpNeed)}`);
  text(parts.hpText, `${Math.ceil(w.hp)} / ${Math.round(w.stats.maxHp)}`);
  text(parts.level, `Nivel ${w.level}`);
  text(parts.time, clock(w.time));
  text(parts.kills, `${fmt(w.kills)} bajas`);
  text(parts.coins, fmt(w.purse + w.coins));
  const ready = w.charge >= w.chargeNeed;
  // Transformada, la barra muestra lo que le queda a la forma demonio.
  const level = w.demon > 0 ? w.demon / DEMON.time : w.frost > 0 ? w.frost / FROST.time : w.stasis > 0 ? w.stasis / STASIS.time : w.gravity > 0 ? w.gravity / CHARACTERS.astral.special.finale!.at : Math.min(1, w.charge / w.chargeNeed);
  // La llena asoma solo por la ventana; al completarse se ve entera, con su medallón.
  parts.charge.style.clipPath = ready ? 'none' : `inset(0 ${(100 - (100 * (BAR.from + (BAR.to - BAR.from) * level)) / BAR.w).toFixed(1)}% 0 ${((100 * BAR.from) / BAR.w).toFixed(1)}%)`;
  // Con el tiempo de la partida: en pausa también se detiene.
  chargeFx?.draw(level, ready, Math.min(0.05, w.time - chargeAt));
  chargeAt = w.time;
  parts.special.classList.toggle('ready', ready);
  text(parts.chargeText, ready ? (isTouch() ? '' : 'F  ') + tr(`¡${CHARACTERS[w.element].special.name}!`) : w.demon > 0 ? `Forma demonio: ${Math.ceil(w.demon)} s` : w.frost > 0 ? `Emperatriz glacial: ${Math.ceil(w.frost)} s` : w.stasis > 0 ? `Tiempo detenido: ${Math.ceil(w.stasis)} s` : w.count !== undefined ? 'El tiempo vuelve a correr' : w.gravity > 0 ? `Gravedad: ${Math.ceil(w.gravity)} s` : `Especial ${w.charge} / ${w.chargeNeed}`);
  parts.dash.style.setProperty('--wait', `${(w.dashLeft ? 0 : w.dashIn / DASH_COOLDOWN).toFixed(3)}turn`);
  parts.dashLeft.hidden = w.dashes < 2;
  text(parts.dashLeft, String(w.dashLeft));
  parts.slowmo.classList.toggle('on', w.slowTime > 0.3 || w.stasis > 0.3);
  // Mientras no se le puede herir, su barra de vida solo confundiría.
  const b = (w as { bull?: unknown }).bull ? undefined : w.boss;
  parts.boss.hidden = !b;
  updateHunts(w);
  if (b) { text(parts.bossName, b.lord ? `Jefe de dominio: ${b.type.name}` : b.type.name); parts.boss.classList.toggle('lord', b.lord); fill(parts.bossHp, b.hp / b.maxHp); }
}

/** Dónde está cada jefe que no se ve: la corona se pega al borde y su punta señala hacia él. */
function updateHunts(w: World): void {
  const W = innerWidth, H = innerHeight, touch = isTouch(), low = H < 500;
  const bosses = w.enemies.filter((e) => e.boss), spots = offscreen(bosses, w, { W, H }, low
    ? { left: 58, right: touch ? 124 : 58, top: 120, bottom: 142 }
    : { left: 74, right: touch ? 130 : 74, top: 200, bottom: 262 });
  const box = parts.hunts;
  while (box.children.length < spots.length) box.insertAdjacentHTML('beforeend', `<div class="hunt"><i></i><img src="${assetUrl('interfaz/jefe') ?? ''}" alt=""></div>`);
  [...box.children].forEach((c, i) => {
    const el = c as HTMLElement, p = spots[i];
    el.hidden = !p;
    if (!p) return;
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    el.style.setProperty('--a', `${p.angle.toFixed(3)}rad`);
  });
}

export function banner(message: string, color = ''): void {
  if (!hud) return;
  const el = parts.banner;
  el.textContent = message;
  el.style.color = color;
  el.getAnimations().forEach((a) => a.cancel());
  el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 2600 });
}

/** Aviso pequeño de lo recogido; se ven los últimos cuatro. */
export function feedItem(i: ItemRoll, who: Element, note = ''): void {
  if (!hud) return;
  const el = document.createElement('p');
  el.style.setProperty('--r', rarityColor(i));
  el.innerHTML = `${itemTile(i, who)}<span>${itemName(i, who)}<small>${RARITIES[i.rarity].name}${note && `. ${note}`}</small></span>`;
  parts.feed.append(el);
  while (parts.feed.children.length > 4) parts.feed.firstChild!.remove();
  el.animate([{ opacity: 0, transform: 'translateX(-16px)' }, { opacity: 1, transform: 'none', offset: 0.06 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 3600 }).onfinish = () => el.remove();
}

/** Encuadre de la ilustración del especial en su carta: ancho y punto que queda en el centro, en % del dibujo. */
const FACE: Record<Element, [number, number, number]> = { fuego: [142, 49.6, 32], hielo: [155, 48.5, 28], luz: [152, 50.5, 49], oscuridad: [162, 53, 46], rayo: [150, 49, 24], agua: [180, 51, 48.5], viento: [165, 56, 26.5], tierra: [165, 50.5, 29], tiempo: [165, 53.5, 36], metal: [165, 49, 24], flora: [170, 50, 31], astral: [175, 50, 30] };

export function cardIcon(id: string, who: Element): string {
  const url = assetUrl(id === 'dash' ? 'interfaz/dash' : id === 'especial' ? `personajes/${who}/especial` : `interfaz/cartas/${id === 'maestria' ? (assetUrl(`interfaz/cartas/arma_${who}`) ? `arma_${who}` : who) : id}`) ?? (id === 'iman' ? supplyIcon(id) : undefined);
  const [size, x, y] = FACE[who], face = id === 'especial' ? ` style="--size:${size}%;--at:${-x}%,${-y}%"` : '';
  return url ? `<img${/\.webp/.test(url) ? ' class="fine"' : ''}${face} src="${url}" alt="">` : '';
}

const cardFrame = (e: Element) => assetUrl(`interfaz/cartas/marco_${e}`);
/** Dibujos de las cartas ya listos para pintarse. Se guardan para que el navegador no los suelte. */
const ready = new Map<string, HTMLImageElement>();
/** Descarga y prepara el marco y los iconos antes de combatir: si no, las primeras cartas salen a oscuras.
    Con mala conexión no espera más de `patience` ms; el resto sigue llegando durante la partida. */
export async function warmCards(who: Element, ids: string[], patience = 8000): Promise<void> {
  const icons = ids.map((id) => /src="([^"]+)"/.exec(cardIcon(id, who))?.[1]);
  const all = [cardFrame(who), ...icons].filter((u): u is string => !!u && !ready.has(u)).map(async (u) => {
    const img = Object.assign(new Image(), { src: u });
    await img.decode();
    ready.set(u, img);
  });
  await Promise.race([Promise.allSettled(all), new Promise((r) => setTimeout(r, patience))]);
}

/** La del especial lleva otro nombre porque `special` es la barra del combate. */
const look = (c: Card, el?: Element) => (c.kind === 'special' ? 'foiled prism' : c.kind === 'time' ? 'foiled chrono' : el === 'tiempo' || el === 'astral' ? `foiled eon ${c.kind}` : c.kind);
/** Capas de la carta holográfica: aura, marco, reflejo de colores, destellos y brillo que la cruza. */
const HOLO = '<i class="holo aura"></i><i class="holo base"></i><i class="holo foil"></i><i class="holo glint"></i><i class="holo sheen"></i>';

/** La carta holográfica se inclina hacia el puntero y su reflejo lo sigue. */
function tilt(card: HTMLElement): void {
  card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--px', x.toFixed(3));
    card.style.setProperty('--py', y.toFixed(3));
    card.classList.add('held');
  });
  card.addEventListener('pointerleave', () => card.classList.remove('held'));
}

export function showCards(w: World, onPick: (id: string) => void): void {
  // Sin el marco a mano, la carta lisa se lee igual de bien.
  const url = cardFrame(w.element), frame = url && ready.has(url) ? url : undefined;
  const el = panel('cards', `<h2>Nivel ${w.level}</h2><div class="row">${w.cards.map((c, i) => frame ? `
    <button class="card framed ${look(c, w.element)}" data-id="${c.id}" style="background-image:url('${frame}');--frame:url('${frame}');--len:${Math.max(17, c.name.length)}">
      <strong>${c.name}</strong><span class="rune">${cardIcon(c.id, w.element)}</span><span class="words"><small>${c.tag}</small><span>${c.text}</span></span>${/foiled/.test(look(c, w.element)) ? HOLO : ''}<kbd>${i + 1}</kbd></button>` : `
    <button class="card ${look(c)}" data-id="${c.id}"><kbd>${i + 1}</kbd>${cardIcon(c.id, w.element)}<small>${c.tag}</small><strong>${c.name}</strong><span>${c.text}</span></button>`).join('')}</div>`);
  tint(el, w.element);
  const foiled = [...el.querySelectorAll<HTMLElement>('.card.foiled')];
  foiled.forEach(tilt);
  leanWithPhone(foiled);
  el.querySelectorAll<HTMLElement>('.card').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.id!)));
}

const mixer = () => `<div class="mixer">${([['music', 'Música'], ['effects', 'Efectos'], ['voices', 'Voces']] as const).map(([k, label]) => `<label>${label}<input type="range" min="0" max="100" step="5" value="${Math.round(volumes[k] * 100)}" data-vol="${k}"><output>${Math.round(volumes[k] * 100)}</output></label>`).join('')}${nowPlaying() ? `<p>Suena: ${nowPlaying()!.titulo}</p>` : ''}</div>`;
function wireMixer(el: HTMLElement): void {
  el.querySelectorAll<HTMLInputElement>('[data-vol]').forEach((i) => {
    const which = i.dataset.vol as keyof Volumes;
    i.addEventListener('input', () => { setVolume(which, i.valueAsNumber / 100); i.nextElementSibling!.textContent = i.value; });
    if (which === 'effects') i.addEventListener('change', () => sfx('moneda', { vol: 0.4, key: true }));
    if (which === 'voices') i.addEventListener('change', () => say());
  });
}

export function showSound(onBack: () => void): void {
  const el = panel('box', `<h2>Sonido</h2>${mixer()}<p class="credit">Voces: VOICEVOX:四国めたん, VOICEVOX:冥鳴ひまり, VOICEVOX:春日部つむぎ, VOICEVOX:雨晴はう, VOICEVOX:九州そら, VOICEVOX:玄野武宏</p><button class="go">Volver</button>`);
  wireMixer(el);
  click(el, '.go', onBack);
}

export function showPause(onResume: () => void, onQuit: () => void, quit = 'Terminar partida y salir'): void {
  const el = panel('box duo', `<h2>Pausa</h2>${mixer()}<div class="acts"><button class="go">Continuar</button>${fullButton('side')}<button class="side">${quit}</button></div>`);
  wireMixer(el);
  click(el, '.go', onResume);
  click(el, '.side:not(.full)', onQuit);
}

export function showResult(w: World, name: string, before: PermProgress, after: PermProgress, onRetry: () => void, onMenu: () => void): void {
  const el = panel('box duo result', `<h2>${w.state === 'dead' ? 'Has caído' : 'Partida terminada'}</h2>
    <div class="tally"><dl><dt>Tiempo</dt><dd>${clock(w.time)}</dd><dt>Bajas</dt><dd>${fmt(w.kills)}</dd><dt>Nivel de partida</dt><dd>${w.level}</dd><dt>Monedas</dt><dd>+${fmt(w.coins)}</dd></dl>
    <p>${esc(name)}: nivel ${before.level}${after.level > before.level ? ` → <b>${after.level}</b>` : ''} de 1000</p>
    ${specialLevel(after.level) > specialLevel(before.level) ? `<p>${CHARACTERS[w.element].special.name}: nivel ${specialLevel(before.level)} → <b>${specialLevel(after.level)}</b></p>` : ''}
    <div class="meter"><i style="transform:scaleX(${after.xp / permXpToNext(after.level)})"></i></div>
    ${w.loot.length ? `<div class="loot">${[...w.loot].sort((a, b) => b.rarity - a.rarity).slice(0, 12).map((i) => `<div style="--r:${rarityColor(i)}">${itemTile(i, w.element)}<span>${itemName(i, w.element)}<small>${RARITIES[i.rarity].name}</small></span></div>`).join('')}</div>${w.loot.length > 12 ? `<p>y ${w.loot.length - 12} piezas más en tu inventario</p>` : ''}` : ''}
    </div><div class="acts"><button class="go">Otra partida</button><button class="side">Volver al menú</button></div>`);
  tint(el, w.element);
  click(el, '.go', onRetry);
  click(el, '.side', onMenu);
}
