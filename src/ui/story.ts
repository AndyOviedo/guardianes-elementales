import { figure } from './figura';
import { isNight } from '../story/daylight';
import { WEATHER_NAMES } from '../story/weather';
import { price, type ItemRoll } from '../core/gear';
import { SUPPLIES, SUPPLY_MAX, SUPPLY_PRICE, canHold, heroName, type SaveData, type Supply } from '../core/save';
import { CHARACTERS, type Element } from '../data/characters';
import type { EnemyType } from '../data/enemies';
import { assetUrl, spriteConfig } from '../render/assets';
import { LATER, PROLOGUES, isReady } from '../story/chapters';
import { PAID, skillsOf, stale } from '../story/progress';
import { feeling, type Mood } from '../story/emotion';
import { amount, everyone, type Catch, type Chapter, type Line, type Option, type Reward, type Side, type Villager } from '../story/types';
import type { Luck, StoryWorld } from '../story/world';
import { art, backdrop, click, esc, fmt, panel, posters, posterTag, root, tint } from './common';
import { SUPPLY_INFO, itemName, itemTile, rarityColor, repaint, supplyIcon } from './gear';
import { isTouch, tap } from './touch';
import { gem } from './hoja';
import { cardIcon } from './ui';

// --- Elegir modo ----------------------------------------------------------------

const MODES = [
  { id: 'historia', name: 'Historia', kind: 'Aventura de acción', text: 'Recorre pueblos, cumple misiones y aprende habilidades. Quien se une a tu grupo queda libre para Hordas.' },
  { id: 'hordas', name: 'Hordas', kind: 'Supervivencia', text: 'Aguanta oleadas sin fin y elige una carta de mejora en cada nivel. Juegas con quienes ya has conseguido en Historia.' },
];
/** El último que se miró: al volver, la lista sigue donde estaba. */
let lastMode = MODES[0].id;

/** Lista de modos a la derecha; a la izquierda, la ilustración del que se señala. */
export function showModes(d: SaveData, go: { story: () => void; horde: () => void; back: () => void }): void {
  const el = panel('modes', `
    <div class="views">${MODES.map((m) => `<i data-id="${m.id}" style="background-image:url('${art(`modo_${m.id}`)}')"></i>`).join('')}</div>
    <header><button class="plain back">← Volver</button><b class="coin">${fmt(d.coins)}</b></header>
    <div class="pickmode"><h2>Modos de juego</h2>
      <nav class="column" style="--normal:url('${art('boton')}');--lit:url('${art('boton_lleno')}')">${MODES.map((m) => `<button class="big" data-id="${m.id}"><span>${m.name}</span></button>`).join('')}</nav>
      <div class="about" aria-live="polite"><b></b><p></p></div>
      <button class="go">Jugar</button></div>`);
  const enter = () => (lastMode === 'historia' ? go.story : go.horde)();
  const see = (id: string) => {
    lastMode = id;
    const m = MODES.find((x) => x.id === id)!;
    el.querySelectorAll<HTMLElement>('.views i').forEach((v) => v.classList.toggle('on', v.dataset.id === id));
    el.querySelectorAll<HTMLElement>('.big').forEach((b) => { b.classList.toggle('on', b.dataset.id === id); b.setAttribute('aria-pressed', String(b.dataset.id === id)); });
    el.querySelector('.about b')!.textContent = m.kind; el.querySelector('.about p')!.textContent = m.text;
    el.querySelector('.go')!.textContent = `Jugar ${m.name}`;
  };
  el.querySelectorAll<HTMLElement>('.big').forEach((b) => {
    const id = b.dataset.id!;
    // Con el ratón o el teclado basta señalar. Con el dedo, el primer toque enseña el modo y el segundo entra.
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') see(id); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) see(id); });
    b.addEventListener('click', () => { if (lastMode === id) enter(); else see(id); });
  });
  click(el, '.back', go.back); click(el, '.go', enter);
  see(lastMode);
}

/** Los cuatro prólogos, en el orden que se quiera, y los capítulos que siguen. */
export function showPaths(d: SaveData, go: { play: (id: string, again: boolean) => void; back: () => void }): void {
  const all = PROLOGUES, done = all.filter((c) => d.story.runs[c.id]?.done).length;
  const el = panel('scenic paths', `
    <header><button class="plain back">← Volver</button><h2>Historia</h2><b class="coin">${fmt(d.coins)}</b></header>
    <div class="four">${all.map((c) => { const old = d.story.runs[c.id], run = old && !old.done && stale(c, old) ? undefined : old, hero = d.story.heroes[c.hero], nv = hero?.level ?? 1; return `<article data-id="${c.id}" style="--c:#${CHARACTERS[c.hero].color.toString(16).padStart(6, '0')}">${posterTag(c.hero)}
      <div><h3>${c.short}</h3><p>${esc(heroName(d, c.hero))}, ${c.place}</p><p class="hook">${c.hook}</p><p class="at">${run?.done ? `Completado. Nivel ${nv}` : run ? `Misión ${Math.min(run.step + 1, c.steps.length)} de ${c.steps.length}. Nivel ${nv}` : 'Sin empezar'}</p>
      <button class="go">${run?.done ? 'Jugar otra vez' : run ? 'Continuar' : 'Empezar'}</button>${run && !run.done ? '<button class="plain again">Empezar de nuevo</button>' : ''}</div></article>`; }).join('')}</div>
    ${LATER.map((c) => { const old = d.story.runs[c.id], run = old && !old.done && stale(c, old) ? undefined : old, open = isReady(c, d.story.runs), before = LATER[LATER.indexOf(c) - 1]; return `<article class="chapter${open ? '' : ' shut'}" data-id="${c.id}"><div class="crew">${c.party!.map((e) => `<i>${figure(e)}</i>`).join('')}</div>
      <div><h3>${c.title}</h3><p class="hook">${open ? c.hook : before ? `Completa el ${before.title.split(':')[0].toLowerCase()} para abrirlo.` : `Completa los cuatro prólogos para abrirlo, en el orden que quieras. Llevas ${done} de ${all.length}.`}</p>${open ? `<p class="at">${run?.done ? 'Completado' : run ? `Misión ${Math.min(run.step + 1, c.steps.length)} de ${c.steps.length}` : 'Sin empezar'}</p>` : ''}</div>
      ${open ? `<div class="does"><button class="go">${run?.done ? 'Jugar otra vez' : run ? 'Continuar' : 'Empezar'}</button>${run && !run.done ? '<button class="plain again">Empezar de nuevo</button>' : ''}</div>` : '<i class="lock" role="img" aria-label="Cerrado"></i>'}</article>`; }).join('')}`);
  backdrop(el);
  click(el, '.back', go.back);
  el.querySelectorAll<HTMLElement>('article').forEach((card) => {
    const id = card.dataset.id!, again = card.querySelector<HTMLButtonElement>('.again');
    card.querySelector('.go')?.addEventListener('click', () => go.play(id, !!d.story.runs[id]?.done));
    // Pide confirmarlo: la misión vuelve al principio.
    again?.addEventListener('click', () => { if (again.dataset.sure) go.play(id, true); else { again.dataset.sure = '1'; again.textContent = '¿Seguro? Conservas nivel y equipo'; } });
  });
}

// --- Aparición de un jefe -------------------------------------------------------

/** Página de cómic: el jefe, la cara de quien lo ve y el grito. Se puede pasar con un toque. */
export function showApparition(boss: EnemyType, cry: string, who: Element, done: () => void): void {
  const folder = `jefes/${boss.id}`, cfg = spriteConfig(folder), url = assetUrl(`${folder}/hoja`);
  const art = assetUrl(`personajes/${who}/especial`) ?? posters[who];
  const el = document.createElement('div');
  el.className = 'apparition';
  el.innerHTML = `<div class="foe"><i class="rays"></i><i class="ink"></i><canvas></canvas></div><div class="eyes"><img src="${art}" alt=""${who === 'agua' ? ' class="low"' : ''}><b>!</b></div><strong role="alert">${esc(cry)}</strong>`;
  tint(el, who);
  root.append(el);
  const pic = el.querySelector('canvas')!, w = pic.width = cfg.ancho as number, h = pic.height = cfg.alto as number;
  if (url) { const i = new Image(); i.src = url; void i.decode().then(() => { const n = ((cfg.animaciones as Record<string, number[]> | undefined)?.atacar_abajo ?? [0])[0], cols = Math.max(1, Math.floor(i.width / w)); pic.getContext('2d')!.drawImage(i, (n % cols) * w, Math.floor(n / cols) * h, w, h, 0, 0, w, h); }).catch(() => {}); }
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const pop = 'cubic-bezier(.2, 1.25, .4, 1)';
    el.querySelector('.foe')!.animate([{ transform: 'translateX(-104%)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' });
    pic.animate([{ transform: 'translateY(46%) scale(.7)' }, { transform: 'translateY(-3%) scale(1.06)', offset: 0.24 }, { transform: 'none', offset: 0.34 }, { transform: 'scale(1.05)' }], { duration: 2600, delay: 140, easing: 'ease-out', fill: 'both' });
    el.querySelector('.eyes')!.animate([{ transform: 'translateX(110%)' }, { transform: 'none' }], { duration: 260, delay: 620, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'both' });
    el.querySelector('strong')!.animate([{ transform: 'rotate(-4deg) scale(2.6)', opacity: 0 }, { transform: 'rotate(-4deg) scale(1)', opacity: 1 }], { duration: 240, delay: 940, easing: pop, fill: 'both' });
    el.animate([{ translate: '0 0' }, { translate: '-9px 5px' }, { translate: '7px -6px' }, { translate: '-4px 3px' }, { translate: '0 0' }], { duration: 260, delay: 1150 });
  }
  let over = false;
  const end = () => { if (over) return; over = true; clearTimeout(timer); removeEventListener('keydown', key, true); el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).onfinish = () => el.remove(); done(); };
  const born = performance.now(), key = (e: KeyboardEvent) => { if (['KeyE', 'Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && performance.now() - born > 500) end(); } };
  const timer = setTimeout(end, 3200);
  addEventListener('keydown', key, true);
  el.addEventListener('click', () => { if (performance.now() - born > 500) end(); });
}

// --- Diálogos -------------------------------------------------------------------

const face = (v: Villager): string => (v.look.startsWith('h_') ? figure(v.look.slice(2) as Element) : `<img src="${assetUrl(`historia/retratos/${v.look}`) ?? assetUrl(`historia/habitantes/${v.look}`) ?? ''}" alt="">`);

/**
 * Conversación: quien habla está a la izquierda, quien juegas a la derecha, y se apaga el que escucha.
 * Con `choices`, al final se elige una respuesta; no se puede saltar sin decidir.
 */
export function showTalk(people: Villager[], who: Element, name: string, lines: Line[], done: (pick: number) => void, choices?: Option[]): void {
  const el = panel('talk', `<div class="stage"><figure class="them"><span class="pic"></span><i class="feel" hidden><img alt=""></i></figure><figure class="me hero"><span class="pic">${figure(who)}</span><i class="feel" hidden><img alt=""></i></figure></div>
    <div class="say" role="dialog" aria-live="polite" translate="no"><strong></strong><p></p><div class="answers" hidden></div><footer><button class="plain skip">Saltar</button><span class="next">${isTouch() ? 'Toca para seguir' : 'E o clic para seguir'}</span></footer></div>`);
  tint(el, who);
  let at = -1, typing = 0, asking = false, ear = '';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const box = el.querySelector<HTMLElement>('.say')!, them = el.querySelector<HTMLElement>('.them')!, title = el.querySelector('strong')!, body = el.querySelector('p')!, answers = el.querySelector<HTMLElement>('.answers')!;
  const heroTalks = lines.some(([id]) => id === 'heroe' || id === who) || !!choices;
  el.querySelector<HTMLElement>('.me')!.hidden = !heroTalks;
  them.hidden = true;
  const end = (pick = 0) => { clearInterval(typing); removeEventListener('keydown', keys, true); if (el.isConnected) el.remove(); done(pick); };
  const show = (by: string) => {
    // Si quien juegas es del grupo y le toca hablar, habla desde su sitio.
    const id = by === who ? 'heroe' : by;
    const v = people.find((x) => x.id === id);
    if (v && v.id !== ear) { ear = v.id; them.classList.toggle('hero', v.look.startsWith('h_')); them.querySelector('.pic')!.innerHTML = face(v); them.hidden = false; if (!still) them.animate([{ transform: 'translateX(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.16, 1, .3, 1)' }); }
    el.dataset.speaks = id === 'voz' ? 'none' : v ? 'them' : 'me';
    box.classList.toggle('voice', id === 'voz');
    title.textContent = id === 'heroe' ? name : v ? (v.role ? `${v.name}, ${v.role.toLowerCase()}` : v.name) : '';
    // Un pequeño salto al tomar la palabra.
    const pic = id === 'heroe' ? el.querySelector('.me') : v ? them : undefined;
    if (pic && !still) pic.animate([{ translate: '0 0' }, { translate: '0 -9px' }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' });
  };
  /** Globo con lo que siente quien habla. */
  const feel = (by: string, words: string, own?: Mood) => {
    const id = by === who ? 'heroe' : by;
    const mood = id === 'voz' ? undefined : own ?? feeling(words);
    el.querySelectorAll<HTMLElement>('.feel').forEach((b) => {
      const on = !!mood && b.parentElement!.classList.contains(id === 'heroe' ? 'me' : 'them');
      b.hidden = !on;
      if (!on) return;
      b.dataset.mood = mood;
      b.querySelector('img')!.src = assetUrl(`interfaz/globos/${mood}`) ?? '';
      if (!still) b.animate([{ scale: 0, opacity: 0 }, { scale: 1.16, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
    });
  };
  const ask = () => {
    asking = true;
    // Pregunta la otra persona y responde quien juegas: se ven las dos.
    el.dataset.speaks = 'both';
    box.classList.remove('voice'); box.classList.add('asking');
    answers.hidden = false;
    answers.innerHTML = choices!.map((c, i) => `<button class="answer" data-n="${i}"><kbd>${i + 1}</kbd><span>${esc(c.text)}</span></button>`).join('');
    answers.querySelectorAll<HTMLElement>('.answer').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); end(+b.dataset.n!); }));
  };
  const next = () => {
    if (asking) return;
    if (typing) { clearInterval(typing); typing = 0; body.textContent = lines[at][1]; if (choices && at === lines.length - 1) ask(); return; }
    if (++at >= lines.length) return choices ? ask() : end();
    const [id, words, own] = lines[at], last = () => { if (choices && at === lines.length - 1) ask(); };
    show(id); feel(id, words, own);
    let n = 0;
    body.textContent = '';
    if (still) { body.textContent = words; last(); return; }
    typing = window.setInterval(() => { n += 2; body.textContent = words.slice(0, n); if (n >= words.length) { clearInterval(typing); typing = 0; last(); } }, 24);
  };
  const skip = () => { if (!choices) return end(); clearInterval(typing); typing = 0; at = lines.length - 1; show(lines[at][0]); feel(...lines[at]); body.textContent = lines[at][1]; if (!asking) ask(); };
  const keys = (e: KeyboardEvent) => {
    if (!el.isConnected) return removeEventListener('keydown', keys, true);
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (asking && n && choices![+n[1] - 1]) { e.preventDefault(); e.stopPropagation(); return end(+n[1] - 1); }
    if (asking || !['KeyE', 'Space', 'Enter', 'Escape'].includes(e.code)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') skip(); else next();
  };
  addEventListener('keydown', keys, true);
  el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('.skip')) skip(); else next(); });
  next();
}

// --- Avisos ---------------------------------------------------------------------

export const gains = (r: Reward): string => [r.xp && `+${fmt(r.xp)} de experiencia`, r.coins && `+${fmt(r.coins)} monedas`].filter(Boolean).join(', ');
interface Note { title: string; lines: (string | undefined | false | 0)[]; tone?: 'done' | 'level' }
const waiting: Note[] = [];
let busy = false;
/** Aviso en el centro. Salen de uno en uno, y esperan a que termine la conversación. */
export function notice(n: Note): void { if (waiting.length < 8) waiting.push(n); if (!busy) turnNote(); }
function turnNote(): void {
  const box = quest?.isConnected ? quest.querySelector<HTMLElement>('.news') : undefined;
  if (!box) { busy = false; waiting.length = 0; return; }
  if (root.querySelector('.talk, .apparition, .panel')) { busy = true; setTimeout(turnNote, 300); return; }
  const n = waiting.shift();
  busy = !!n;
  if (!n) { box.hidden = true; return; }
  box.hidden = false;
  box.className = `news ${n.tone ?? ''}`;
  box.innerHTML = `<strong>${esc(n.title)}</strong>${n.lines.filter(Boolean).map((x) => `<p>${esc(String(x))}</p>`).join('')}`;
  const long = 1700 + n.lines.filter(Boolean).length * 600;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ opacity: 0, transform: 'translateX(-50%) scale(.86)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.07 }, { opacity: 1, transform: 'translateX(-50%) scale(1)', offset: 0.92 }, { opacity: 0, transform: 'translateX(-50%) scale(1)' }], { duration: long, easing: 'ease-out' });
  setTimeout(turnNote, long);
}
let tallyOff = 0;
/** Contador en el centro: lo que llevas de lo que piden. */
export function tally(name: string, n: number, of: number, secs = false): void {
  const box = quest?.isConnected ? quest.querySelector<HTMLElement>('.lleva') : undefined;
  if (!box) return;
  box.hidden = false;
  box.innerHTML = `<b>${n}<i>${secs ? ' s' : `/${of}`}</i></b><span>${esc(name)}</span><em style="--p:${(n / of).toFixed(3)}"></em>`;
  if (!secs && !matchMedia('(prefers-reduced-motion: reduce)').matches) box.querySelector('b')!.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2, 1.25, .4, 1)' });
  clearTimeout(tallyOff);
  tallyOff = window.setTimeout(() => { box.hidden = true; }, 2200);
}

// --- Diario ---------------------------------------------------------------------

/** Texto de la misión principal, con lo que se lleva hecho. */
function mainText(w: StoryWorld): string {
  const s = w.task;
  if (!s) return 'Completado';
  if (w.rift > 0) return `Monstruos por vencer: ${w.rift}`;
  if (s.kind === 'gust') return `${s.text}: ${Math.floor(w.gust)} de ${s.n}`;
  if (s.kind === 'hold') return w.holding ? `Aguanta junto a la luz: ${Math.max(0, Math.ceil(s.secs - w.held))} s` : s.text;
  if (s.kind === 'search' && s.carry) return `${w.sap > 0 ? 'Llega a un árbol enfermo antes de que se vacíe el odre' : 'Llena el odre en el manantial'}: ${w.run.count} de ${s.spots.length}`;
  if (s.kind === 'lure') return `${s.text}: ${w.run.seen.length} de ${s.pillars.length}`;
  const [n, of] = s.kind === 'help' ? [w.helped, s.n] : s.kind === 'hunt' ? [w.run.count, s.n] : s.kind === 'search' && s.spots.length > 1 ? [w.run.count, s.spots.length] : s.kind === 'parley' ? [w.run.count, s.stands.length] : s.kind === 'nests' ? [w.run.count, s.eggs.length] : s.kind === 'lost' ? [w.run.count, s.route.length] : s.kind === 'level' ? [w.level, s.n] : s.kind === 'bounty' ? [s.camps.filter((c) => w.run.found.includes(`elite:${c}`)).length, s.camps.length] : s.kind === 'waves' ? [Math.min(s.waves.length, w.run.count + 1), s.waves.length] : [0, 0];
  return of ? `${s.text}: ${Math.min(of, n)} de ${of}` : s.text;
}
const giver = (w: StoryWorld, q: Side) => everyone(w.chapter).find((v) => v.id === q.from)!.name;
const hint = (w: StoryWorld, q: Side) => ('spots' in q.goal && q.goal.hints ? q.goal.hints[w.run.sides[q.id]] : undefined);
const sideText = (w: StoryWorld, q: Side) => (hint(w, q) ? `${q.text}. Pista: ${hint(w, q)}` : w.ready(q) ? `Habla con ${giver(w, q)} y reclama tu recompensa` : q.text + (amount(q) > 1 ? `: ${w.run.sides[q.id]} de ${amount(q)}` : ''));

/** Todas las misiones en marcha: se elige cuál señala la flecha. */
export function showJournal(w: StoryWorld, close: () => void): void {
  const draw = () => {
    const mine = w.chapter.sides.filter((q) => w.pending(q)), now = w.tracked, paid = w.chapter.sides.filter((q) => w.run.sides[q.id] === PAID);
    const row = (id: string, name: string, text: string, reward: string, main = false) => { const on = main ? !now : now?.id === id; return `<li class="${on ? 'on' : ''}${main ? ' main' : ''}"><div><strong>${esc(name)}</strong><p>${esc(text)}</p>${reward ? `<small>${reward}</small>` : ''}</div><button class="side" data-track="${id}" aria-pressed="${on}">${on ? 'Guiando' : 'Guíame'}</button></li>`; };
    const el = repaint('journal', w.element, `<header><h2>Misiones</h2><p>La flecha te lleva a la que elijas.</p><button class="go">Volver</button></header>
      <div class="scroll"><h3>Principal</h3><ul>${row('', w.chapter.short, mainText(w), '', true)}</ul>
      <h3>Encargos</h3>${mine.length ? `<ul>${mine.map((q) => row(q.id, q.name, sideText(w, q), `${giver(w, q)} te dará ${[q.reward.coins && `${q.reward.coins} monedas`, q.reward.xp && `${q.reward.xp} de experiencia`].filter(Boolean).join(' y ')}`)).join('')}</ul>` : '<p class="none">No tienes encargos. Habla con los vecinos que llevan una señal encima.</p>'}
      ${paid.length ? `<h3>Cumplidos</h3><p class="none">${paid.map((q) => esc(q.name)).join(', ')}</p>` : ''}</div>`);
    click(el, '.go', close);
    el.querySelectorAll<HTMLElement>('[data-track]').forEach((b) => b.addEventListener('click', () => { w.track(b.dataset.track || undefined); draw(); }));
  };
  draw();
}

// --- Mercaderes -----------------------------------------------------------------

export interface Counter { /** Habilidades de quien juega, y cómo se compra una. */ known: () => Record<string, number>; learn: (id: string, cost: number) => void; get: () => SaveData; buyItem: (i: ItemRoll) => void; buySupply: (s: Supply) => void; gear: () => void; close: () => void }
const FORGE: ItemRoll[] = [0, 1].flatMap((rarity) => (['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos'] as const).map((slot): ItemRoll => ({ slot, family: 'guardian', rarity })));
/** Lo que cuesta cada lección de la escuela de magia: sube con cada habilidad que ya sabes. */
export const LESSON = [3000, 6000, 12000];
const FLASKS: Supply[] = SUPPLIES.filter((s) => ['pocion', 'iman', 'escudo', 'bomba'].includes(s));

export function showCounter(seller: Villager, who: Element, on: Counter): void {
  const kind = seller.shop;
  const draw = () => {
    const d = on.get();
    const has = (i: ItemRoll) => d.items.find((x) => x.who === who && x.slot === i.slot && x.family === i.family && x.rarity === i.rarity)?.n ?? 0;
    const deal = (act: string, icon: string, name: string, text: string, cost: number, no?: string, color = '') => `<li${color ? ` style="--r:${color}"` : ''}><span class="ico">${icon}</span><div><strong>${name}</strong><p>${text}</p></div><button class="side" data-act="${act}" ${no || d.coins < cost ? 'disabled' : ''}>${no ?? `<span class="coin">${fmt(cost)}</span>`}</button></li>`;
    const known = on.known(), fee = LESSON[Math.min(LESSON.length - 1, skillsOf(who).filter((s) => known[s.id]).length)];
    const goods = kind === 'magia'
      ? skillsOf(who).map((s) => deal(`m:${s.id}`, cardIcon(s.id, who), s.name, s.text, fee, known[s.id] ? 'Aprendida' : undefined))
      : kind === 'objetos'
      ? FLASKS.map((x) => deal(`s:${x}`, `<img class="fine" src="${supplyIcon(x, who)}" alt="">`, SUPPLY_INFO[x].name, `${SUPPLY_INFO[x].text.replace(/\.$/, "")}. Tienes ${d.supplies[x]}.`, SUPPLY_PRICE[x], d.supplies[x] >= SUPPLY_MAX ? 'Al máximo' : undefined))
      : FORGE.map((i, n) => deal(`i:${n}`, itemTile(i, who), itemName(i, who), `${['Normal', 'Raro'][i.rarity]}.${has(i) ? ` Tienes ${has(i)}.` : ''}`, price(i), canHold(d, who, i) ? undefined : 'No cabe', rarityColor(i)));
    const el = repaint('stall', who, `<header><img src="${face(seller)}" alt=""><h2>${esc(seller.stall ?? seller.name)}</h2><b class="coin">${fmt(d.coins)}</b>${kind === 'herreria' ? '<button class="side" data-act="gear">Ponerte equipo</button>' : ''}<button class="go">Salir</button></header><ul class="scroll">${goods.join('')}</ul>`);
    click(el, '.go', on.close);
    el.querySelectorAll<HTMLElement>('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const [a, x] = b.dataset.act!.split(':');
      if (a === 'gear') return on.gear();
      if (a === 'm') on.learn(x, fee); else if (a === 's') on.buySupply(x as Supply); else on.buyItem(FORGE[+x]);
      draw();
    }));
  };
  draw();
}

// --- En partida -----------------------------------------------------------------

export interface StoryHud { party: () => void; act: () => void; skills: () => void; journal: () => void }
let quest: HTMLElement | undefined;
/** Añade al panel de partida la misión, el botón de hablar y la flecha hacia el objetivo. */
export function dressHud(w: StoryWorld, on: StoryHud): void {
  const hud = root.querySelector<HTMLElement>('.hud')!;
  hud.classList.add('tale');
  quest = document.createElement('div');
  quest.className = 'quest';
  quest.innerHTML = `<section class="tasks"><header><i class="hour" role="img"></i><img class="sky" alt="" hidden><strong></strong><button tabindex="-1" class="book"><kbd>J</kbd>Misiones</button></header><button tabindex="-1" class="main"></button><ul></ul></section>
    <div class="lleva" hidden role="status"></div><div class="news" hidden role="status"></div>
    <button tabindex="-1" class="act" hidden><kbd>E</kbd><span></span></button>
    <button tabindex="-1" class="learn"><span class="ico">${cardIcon('maestria', w.element)}</span><b class="due"><span data-p="stats" hidden>${gem('stats')}<i></i></span><span data-p="skills" hidden>${gem('skills')}<i></i></span></b><kbd>K</kbd><small>Personaje</small></button>
    ${w.chapter.party ? '<button tabindex="-1" class="crew"><span></span><kbd>G</kbd><small>Grupo</small></button>' : ''}
    <div class="way" hidden aria-hidden="true"><i></i><span></span></div>`;
  hud.append(quest);
  quest.querySelector('.tasks strong')!.textContent = w.zone.place;
  tap(quest.querySelector('.act')!, on.act);
  tap(quest.querySelector('.learn')!, on.skills);
  const crew = quest.querySelector<HTMLElement>('.crew');
  if (crew) tap(crew, on.party);
  tap(quest.querySelector('.book')!, on.journal);
  tap(quest.querySelector('.main')!, () => w.track());
  // Tocar un encargo de la lista basta para que la flecha lo señale.
  quest.querySelector('ul')!.addEventListener('pointerdown', (e) => { const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id; if (id) { e.preventDefault(); e.stopPropagation(); w.track(w.tracked?.id === id ? undefined : id); } });
}
const put = (el: HTMLElement, s: string) => { if (el.textContent !== s) el.textContent = s; };
const FIND: Record<string, string> = { gallina: 'Atrapar gallina', lena: 'Recoger leña', caja: 'Recoger caja', carbon: 'Recoger carbón', martillo: 'Recoger martillo', mapa: 'Recoger hoja', red: 'Recoger red', pluma: 'Recoger pluma', flauta: 'Recoger flauta', loto: 'Recoger loto', flor_viento: 'Recoger flor', carta: 'Atrapar carta', seta_azul: 'Recoger seta' };


/** Tres golpes en el yunque: la marca va y viene, y hay que pulsar cuando cruza la zona al rojo. */
interface Timing { css: string; name: string; intro: string; go: string; tray: string; /** Espera antes de cada intento, y lo que se dice al empezar. */ wait?: () => number; cue?: string; /** La marca acelera y frena con suavidad en vez de rebotar. */ smooth?: true; wide: (hits: number) => number; pace: (hits: number) => number; hit: (hits: number, el: HTMLElement) => [text: string, over: boolean]; miss: (n: number) => [text: string, over: boolean] }
/** Acertar cuando la marca pasa por la zona. Lo comparten el yunque y la caña. */
function timing(o: Timing, who: Element, done: (ok: boolean) => void): void {
  const el = panel(`forge ${o.css}`, `<div class="say asking"><strong>${o.name}</strong><p>${o.intro}</p>${o.tray}<div class="bar"><b></b><em></em></div><button class="go">${o.go}</button><footer><button class="plain skip">Dejarlo</button><span class="next">${isTouch() ? `Toca ${o.go}` : `E o espacio para ${o.go.toLowerCase()}`}</span></footer></div>`);
  tint(el, who);
  const zone = el.querySelector<HTMLElement>('.bar b')!, mark = el.querySelector<HTMLElement>('.bar em')!, bar = el.querySelector<HTMLElement>('.bar')!, text = el.querySelector('p')!;
  let hit = 0, miss = 0, last = 0, pos = 0, wide = 0.26, from = 0.5, born = 0, over = false, ended = false, frame = 0, timer = 0, phase = o.smooth ? 0.5 : 0, pace = 1;
  const start = () => { bar.classList.remove('calm'); if (o.cue) text.textContent = o.cue; if (!o.smooth) phase = 0; /* Una sola vez por intento: si cambia en cada cuadro, la marca tiembla. */ pace = o.pace(hit); born = last = performance.now(); };
  const place = () => {
    wide = o.wide(hit); from = 0.08 + Math.random() * (0.84 - wide); zone.style.cssText = `left:${from * 100}%;width:${wide * 100}%`;
    if (!o.wait) return start();
    born = Infinity; bar.classList.add('calm'); timer = window.setTimeout(start, o.wait());
  };
  const tick = () => { if (over || !el.isConnected) { if (!over) close(false); return; } if (born < Infinity) { const now = performance.now(), k = phase = (phase + Math.min(60, now - last) / pace) % 2; last = now; pos = o.smooth ? (1 - Math.cos(k * Math.PI)) / 2 : k < 1 ? k : 2 - k; mark.style.transform = `translateX(${pos * bar.clientWidth}px)`; } frame = requestAnimationFrame(tick); };
  const close = (ok: boolean) => { if (over) return; over = true; clearTimeout(timer); cancelAnimationFrame(frame); removeEventListener('keydown', keys, true); el.remove(); done(ok); };
  const strike = () => {
    if (over || ended || performance.now() - born < 180 || born === Infinity) return;
    const ok = pos >= from - 0.012 && pos <= from + wide + 0.012;
    bar.animate(ok ? [{ filter: 'brightness(1.9)' }, { filter: 'none' }] : o.smooth ? [{ filter: 'brightness(.55)' }, { filter: 'none' }] : [{ translate: '-7px 0' }, { translate: '7px 0' }, { translate: '0 0' }], { duration: o.smooth ? 420 : 260 });
    const [say, end] = ok ? o.hit(++hit, el) : o.miss(++miss);
    text.textContent = say;
    if (end) { ended = true; born = Infinity; timer = window.setTimeout(() => close(ok), o.wait ? 1500 : 620); } else place();
  };
  const keys = (e: KeyboardEvent) => { if (!['KeyE', 'Space', 'Enter', 'Escape'].includes(e.code)) return; e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (e.code === 'Escape') { if (!ended) close(false); } else strike(); };
  addEventListener('keydown', keys, true);
  el.querySelector('.go')!.addEventListener('pointerdown', (e) => { e.preventDefault(); strike(); });
  click(el, '.skip', () => { if (!ended) close(false); });
  if (o.smooth) mark.style.transform = `translateX(${bar.clientWidth / 2}px)`;
  place(); tick();
}
/** Yunque: `n` golpes en la zona al rojo; con tres fallos hay que volver a empezar. */
export function showForge(n: number, who: Element, done: (ok: boolean) => void): void {
  timing({
    css: '', name: 'Yunque', intro: 'Golpea cuando la marca pase por la zona al rojo.', go: 'Golpear', tray: `<div class="hits">${'<i></i>'.repeat(n)}</div>`,
    wide: (k) => 0.27 - k * 0.045, pace: (k) => 1500 - k * 180,
    hit: (k, el) => { el.querySelectorAll('.hits i')[k - 1].classList.add('on'); return [k < n ? ['¡Eso es! Otra vez.', '¡Perfecto! Una más.'][Math.min(1, k - 1)] : '¡Templado!', k >= n]; },
    miss: (k) => [k < 3 ? 'Has golpeado en frío. Espera a la zona al rojo.' : 'Se ha enfriado.', k >= 3],
  }, who, done);
}
/** Caña: cada acierto saca algo, hasta que sale lo que se busca. Un fallo solo hace esperar otra picada. */
export function showFishing(e: { haul: Catch[]; prize: Catch; luck: Luck }, who: Element, done: (ok: boolean) => void): void {
  const pic = (c: Catch) => `<img src="${assetUrl(`historia/${c.art}`) ?? ''}" alt="">`, bag = [...e.haul].sort(() => Math.random() - 0.5);
  timing({
    css: 'fishing', name: 'Pesca', intro: 'Lanzas la caña. A ver qué pica.', cue: '¡Pica! Tira cuando el corcho pase por la zona clara.', go: 'Tirar', smooth: true, tray: '<div class="haul"></div>',
    wait: () => 1100 + Math.random() * 700, wide: () => 0.22 + Math.random() * 0.06, pace: () => 2300 + Math.random() * 500,
    hit: (_, el) => {
      const won = ++e.luck.got >= e.luck.at, c = won ? e.prize : bag[e.luck.got % bag.length], box = el.querySelector('.haul')!;
      box.innerHTML = pic(c); box.classList.toggle('won', won);
      box.firstElementChild!.animate([{ translate: '0 70px', opacity: 0 }, { translate: '0 -8px', opacity: 1, offset: 0.7 }, { translate: '0 0' }], { duration: 380, easing: 'ease-out' });
      return [c.text, won];
    },
    miss: () => ['Se ha escapado. Lanzas otra vez.', false],
  }, who, done);
}
let second = -1;
export function updateQuest(w: StoryWorld): void {
  const c = w.clock, left = c ? Math.max(0, Math.ceil(c.left)) : -1;
  if (c && left !== second) tally(c.name, left, c.of, true);
  second = left;
  if (!quest?.isConnected) return;
  const q = (sel: string) => quest!.querySelector<HTMLElement>(sel)!, now = w.tracked;
  put(q('.main'), mainText(w));
  q('.main').classList.toggle('on', !now);
  const hour = q('.hour'), late = isNight(w.hour) ? 'Noche' : 'Día';
  if (hour.title !== late) { hour.title = hour.ariaLabel = late; hour.classList.toggle('night', late === 'Noche'); hour.hidden = !!w.zone.cave; }
  const sky = q('.sky') as HTMLImageElement, weather = w.climate.kind;
  if (sky.dataset.now !== weather) { sky.dataset.now = weather; sky.hidden = weather === 'sol'; if (weather !== 'sol') { sky.src = assetUrl(`interfaz/clima/${weather}`) ?? ''; sky.alt = sky.title = WEATHER_NAMES[weather]; } }
  const sides = w.chapter.sides.filter((x) => w.pending(x)).map((x) => ({ id: x.id, text: w.ready(x) ? `${x.name}: habla con ${giver(w, x)}` : sideText(w, x), on: now?.id === x.id, ready: w.ready(x) }));
  const list = q('ul'), key = JSON.stringify(sides);
  if (list.dataset.now !== key) { list.dataset.now = key; list.innerHTML = sides.map((x) => `<li><button tabindex="-1" data-id="${x.id}" class="${x.on ? 'on' : ''} ${x.ready ? 'ready' : ''}">${esc(x.text)}</button></li>`).join(''); }
  const n = w.near, act = q('.act');
  act.hidden = !n;
  if (n) put(act.querySelector<HTMLElement>('span')!, n.kind === 'villager' ? `Hablar con ${n.who.name}` : n.kind === 'fire' ? 'Descansar' : n.kind === 'chest' ? 'Abrir cofre' : n.kind === 'find' ? FIND[w.zone.finds.find((f) => f.id === n.id)!.item] : n.label);
  // Cada clase de punto, con su gema.
  for (const [p, n] of [['stats', w.hero.spare], ['skills', w.hero.points]] as const) { const b = q(`.learn [data-p=${p}]`); b.hidden = !n; put(b.querySelector<HTMLElement>('i')!, String(n)); }
  const crew = quest.querySelector<HTMLElement>('.crew');
  if (crew) {
    const all = w.party.filter((e) => e !== w.element), key = all.join();
    if (crew.dataset.who !== key) { crew.dataset.who = key; crew.querySelector('span')!.innerHTML = all.map((e) => `<i class="face">${figure(e)}</i>`).join(''); }
    crew.classList.toggle('busy', !w.canSwap);
    crew.hidden = w.run.step < (w.chapter.together ?? 0);
  }
  // La flecha rodea al personaje y desaparece al llegar.
  const g = w.goal, way = q('.way'), d = g ? Math.hypot(g.x - w.x, g.y - w.y) : 0;
  way.hidden = !g || d < 260 || w.holding;
  way.classList.toggle('extra', !!now && !w.danger);
  if (!way.hidden) {
    const a = Math.atan2(g!.y - w.y, g!.x - w.x), r = Math.min(innerWidth, innerHeight) * 0.3;
    way.style.transform = `translate(${(innerWidth / 2 + Math.cos(a) * r).toFixed(1)}px, ${(innerHeight / 2 + Math.sin(a) * r * (Math.sin(a) > 0 ? 0.62 : 1)).toFixed(1)}px)`;
    way.style.setProperty('--a', `${a.toFixed(3)}rad`);
    put(q('.way span'), `${Math.round(d / 40)} m`);
  }
}

export function showFallen(w: StoryWorld, on: { again: () => void; leave: () => void }): void {
  const el = panel('box duo', `<h2>Has caído</h2><p class="notes">${w.run.fire >= 0 ? 'Vuelves a la última hoguera.' : 'Vuelves a la entrada del pueblo.'} Conservas el nivel, el equipo y las misiones.</p><div class="acts"><button class="go">Levantarse</button><button class="side">Salir al menú</button></div>`);
  tint(el, w.element);
  click(el, '.go', on.again); click(el, '.side', on.leave);
}

export function showEnd(w: StoryWorld, prize: number, left: number, next: Chapter | undefined, on: { next: () => void; modes: () => void; menu: () => void }): void {
  const first = !w.chapter.party, gang = next?.party;
  const el = panel('box duo ended', `<h2>${first ? 'Prólogo completado' : 'Capítulo completado'}</h2><div class="tally notes"><p>${CHARACTERS[w.element].title} llega a nivel ${w.level} de Historia.${prize ? ` Ganas ${fmt(prize)} monedas.` : ''}</p>
    <p>${!first ? (gang ? 'El primer Rey Demonio ha caído. El bosque del norte pide ayuda.' : 'Dos Reyes Demonio menos. Sobre la tundra los rayos suben al cielo: el capítulo 3 todavía no está hecho.') : gang ? 'Los cuatro caminos se han completado. Se encuentran en la Encrucijada.' : `Todos los caminos llevan a la Encrucijada. ${left === 1 ? 'Falta 1 prólogo' : `Faltan ${left} prólogos`} por completar.`}</p></div>
    ${next ? `<div class="ahead"><img src="${posters[next.hero]}" alt=""><p><b>${gang ? next.title : `Siguiente prólogo: ${next.short}`}</b><span>${gang ? (first ? 'Juegas con los cuatro' : `Viajan ${['', '', '', '', 'cuatro', 'cinco', 'seis', 'siete'][gang.length]} personajes`) : `${CHARACTERS[next.hero].title}, ${next.place}`}</span></p></div>` : ''}
    <div class="acts">${next ? `<button class="go">${gang ? `Empezar el ${next.title.split(':')[0].toLowerCase()}` : 'Siguiente prólogo'}</button>` : ''}<button class="side tomodes">Modos de juego</button><button class="side tohome">Menú principal</button></div>`);
  tint(el, w.element);
  if (next) click(el, '.go', on.next); click(el, '.tomodes', on.modes); click(el, '.tohome', on.menu);
}
