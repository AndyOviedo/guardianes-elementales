import { setDuck, sfx } from '../audio/audio';
import { applyGear } from '../core/gear';
import { heroName, wornBy, type SaveData } from '../core/save';
import { CHARACTERS, type Element, type Stats } from '../data/characters';
import { EVOLUTION_NAMES, EVOLVE_LEVEL } from '../data/skills';
import { assetUrl } from '../render/assets';
import { power } from '../story/poder';
import { DASH_MAX, STORY_MAX, VIDA_MAX, newHero, rankOf, skillsOf, storyStats, storyXp, type StoryHero } from '../story/progress';
import type { StoryWorld } from '../story/world';
import { click, css, esc, fmt, panel, posters, root, tint } from './common';
import { enter, figure } from './figura';
import { setInfo, wornList } from './gear';
import { cardIcon } from './ui';

interface Member { e: Element; h: StoryHero; worn: ReturnType<typeof wornBy>; stats: Stats; power: number }
const TRAITS: { id: keyof Stats & string; name: string; icon: string; pct?: boolean }[] = [
  { id: 'maxHp', name: 'Vida', icon: 'vida' }, { id: 'attack', name: 'Ataque', icon: 'ataque' }, { id: 'defense', name: 'Defensa', icon: 'defensa' }, { id: 'attackSpeed', name: 'Vel. de ataque', icon: 'vel_ataque', pct: true },
  { id: 'moveSpeed', name: 'Velocidad', icon: 'movimiento' }, { id: 'critChance', name: 'Prob. crítico', icon: 'prob_critico', pct: true }, { id: 'critDamage', name: 'Daño crítico', icon: 'dano_critico', pct: true },
];
const PAGES = [['rasgos', 'Atributos'], ['equipo', 'Equipo'], ['artes', 'Habilidades']] as const;
type Page = (typeof PAGES)[number][0];
/** La última página mirada, para comparar a varios sin volver a pulsarla. */
let page: Page = 'rasgos';

/** El grupo: quién es quién, quién está más fuerte y con quién se juega. `needs`: quien hace falta ahora. */
export function showParty(w: StoryWorld, get: () => SaveData, on: { pick: (who: Element) => void; gear: (who: Element) => void; close: () => void }, needs?: Element, first?: Element): void {
  const save = get(), gear = { ...save, ...save.story.gear };
  const team: Member[] = w.party.map((e) => {
    const h = e === w.element ? { ...w.hero, level: w.level, xp: w.xp } : save.story.heroes[e] ?? newHero(), worn = wornBy(gear, e), stats = applyGear(storyStats(e, h), worn, e);
    return { e, h, worn, stats, power: power(stats, h) };
  });
  const rank = (m: Member, f: (x: Member) => number) => 1 + team.filter((x) => f(x) > f(m) + 1e-9).length, star = team.reduce((a, b) => (b.power > a.power ? b : a));
  let chosen = team.find((m) => m.e === (first ?? needs ?? w.element)) ?? team[0];
  const el = panel('party', `<header><h2>Tu grupo</h2><p>${needs ? `Aquí hace falta: ${esc(heroName(save, needs))}.` : 'Toca a alguien para ver su ficha. Quien no pelea gana la mitad de la experiencia.'}</p><button class="side leave">Volver</button></header>
    <div class="team" role="tablist" aria-label="Personajes">${team.map((m) => `<button role="tab" data-who="${m.e}" style="--h:${css(CHARACTERS[m.e].color)}" class="${m.e === needs ? 'needed' : ''}">${figure(m.e)}<span class="tag"><strong>${esc(heroName(save, m.e))}</strong><small>Nivel ${m.h.level}</small></span>${m === star && team.length > 1 ? '<i class="crown" title="El más fuerte del grupo"></i>' : ''}${m.e === w.element ? '<em>Jugando</em>' : ''}</button>`).join('')}</div>
    <div class="ficha"><aside></aside><main><nav role="tablist">${PAGES.map(([id, name]) => `<button role="tab" data-page="${id}">${name}</button>`).join('')}</nav><div class="page" role="tabpanel"></div></main></div>`);
  const side = el.querySelector<HTMLElement>('aside')!, body = el.querySelector<HTMLElement>('.page')!;
  const show = (v: number, pct?: boolean) => (pct ? `${Math.round(v * 100)} %` : fmt(Math.round(v)));

  const traits = (m: Member) => `<ul class="bars">${TRAITS.map((t) => {
    const v = m.stats[t.id] as number, most = Math.max(...team.map((x) => x.stats[t.id] as number)), n = rank(m, (x) => x.stats[t.id] as number), mine = team.find((x) => x.e === w.element)!.stats[t.id] as number, diff = t.pct ? Math.round((v - mine) * 100) : Math.round(v) - Math.round(mine);
    return `<li class="${n === 1 && team.length > 1 ? 'best' : ''}"><span class="ico">${cardIcon(t.icon, m.e)}</span><strong>${t.name}</strong><b>${show(v, t.pct)}</b><i class="bar"><i style="--p:${(v / most).toFixed(3)}"></i></i><small>${team.length > 1 ? (n === 1 ? 'El mejor' : `${n}.º de ${team.length}`) : ''}</small>${m.e === w.element ? '' : `<small class="${diff > 0 ? 'more' : diff < 0 ? 'less' : ''}">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${diff ? fmt(Math.abs(diff)) + (t.pct ? ' %' : '') : 'Igual'}</small>`}</li>`;
  }).join('')}</ul>${m.e === w.element ? '' : `<p class="note">La última columna compara con ${esc(heroName(save, w.element))}, con quien juegas ahora.</p>`}`;
  const kit = (m: Member) => { const s = setInfo(m.worn, m.e); return `${wornList(m.worn, m.e)}<div class="lot ${s.on ? 'on' : ''}"><strong>${s.on ? s.short : 'Conjunto sin completar'}</strong><p>${s.title}</p>${s.bonus}</div>`; };
  const arts = (m: Member) => {
    const c = CHARACTERS[m.e], row = (id: string, name: string, text: string, icon: string, max: number) => {
      const n = rankOf(m.h, id), evo = max > VIDA_MAX && n > EVOLVE_LEVEL;
      return `<li class="${id !== 'vida' && id !== 'dash' && !n ? 'off' : evo ? 'evo' : ''}"><span class="ico">${icon}</span><div><strong>${evo ? EVOLUTION_NAMES[id === 'arma' ? m.e : id][n - EVOLVE_LEVEL - 1] : name}</strong><p>${text}</p></div><small>${evo ? `Evolución ${n - EVOLVE_LEVEL}` : n || id === 'vida' || id === 'dash' ? `Nivel ${n} de ${Math.min(max, EVOLVE_LEVEL)}` : 'Sin aprender'}</small></li>`;
    };
    return `<ul class="arts">${row('arma', c.weaponName, c.blurb, cardIcon('maestria', m.e), 13)}${skillsOf(m.e).map((s) => row(s.id, s.name, s.text, cardIcon(s.id, m.e), 13)).join('')}${row('vida', 'Vitalidad', 'Más vida por nivel.', cardIcon('vida', m.e), VIDA_MAX)}${row('dash', 'Dash', 'Más dash seguidos antes de la espera.', cardIcon('dash', m.e), DASH_MAX)}
      <li><span class="ico">${cardIcon('especial', m.e)}</span><div><strong>${c.special.name}</strong><p>Ataque especial. Se carga derrotando monstruos.</p></div><small></small></li></ul>`;
  };
  const due = (m: Member) => [m.h.spare && `${m.h.spare} de estadística`, m.h.points && `${m.h.points} de habilidad`].filter(Boolean).join(' y ');
  const plate = (m: Member) => `<div class="pose"><i class="aura"></i>${figure(m.e)}</div><div class="placa"><h3>${esc(heroName(save, m.e))}</h3>${heroName(save, m.e) === CHARACTERS[m.e].title ? '' : `<small>${CHARACTERS[m.e].title}</small>`}
      <p class="lv">Nivel <b>${m.h.level}</b></p><div class="xp" style="--p:${m.h.level < STORY_MAX ? Math.min(1, m.h.xp / storyXp(m.h.level)).toFixed(3) : 1}"></div>
      <p class="might" title="Resume lo que pega, lo que aguanta y lo que ha aprendido. Es orientativo."><span>Poder</span><b>${fmt(m.power)}</b>${team.length > 1 ? `<small>${m === star ? 'El más fuerte' : `${rank(m, (x) => x.power)}.º de ${team.length}`}</small>` : ''}</p></div>
      <div class="acts">${m.e === w.element ? '<p class="here">Juegas con este personaje</p>' : `<button class="go" data-do="pick"><span>Jugar<i> con este personaje</i></span></button>`}<button class="side" data-do="gear"><span><i>Cambiar </i>equipo</span></button></div>${due(m) ? `<p class="due">Por repartir: ${due(m)}.</p>` : ''}`;

  const grow = () => body.querySelectorAll<HTMLElement>('.bar > i').forEach((b, i) => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) b.animate([{ width: '0%' }, {}], { duration: 420, delay: i * 28, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' }); });
  const turn = (dir = 1) => {
    body.className = `page ${page} scroll`; body.scrollTop = 0;
    body.innerHTML = page === 'rasgos' ? traits(chosen) : page === 'equipo' ? kit(chosen) : arts(chosen);
    el.querySelectorAll<HTMLElement>('[data-page]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.page === page)));
    if (page === 'rasgos') grow();
    enter(body.querySelectorAll('li, .lot'), { x: 26 * dir }, 260, 22);
  };
  const choose = (m: Member, dir = 1) => {
    chosen = m; tint(el, m.e); el.style.setProperty('--h', css(CHARACTERS[m.e].color));
    el.querySelectorAll<HTMLElement>('.team [data-who]').forEach((b) => { const me = b.dataset.who === m.e; b.setAttribute('aria-selected', String(me)); b.tabIndex = me ? 0 : -1; if (me) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    side.innerHTML = plate(m);
    enter(side.querySelector('.fig'), { x: 54 * dir, scale: 0.94 }, 340); enter(side.querySelector('.placa'), { y: 12 }, 260);
    turn(dir);
  };
  const go = (m: Member) => { if (m !== chosen) { sfx('carta', { vol: 0.35, key: true }); choose(m, team.indexOf(m) > team.indexOf(chosen) ? 1 : -1); } };
  el.onclick = (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.who) go(team.find((m) => m.e === b.dataset.who)!);
    else if (b.dataset.page) { const at = (id: string) => PAGES.findIndex(([p]) => p === id), dir = at(b.dataset.page) >= at(page) ? 1 : -1; page = b.dataset.page as Page; turn(dir); }
    else if (b.dataset.do === 'pick') on.pick(chosen.e);
    else if (b.dataset.do === 'gear') on.gear(chosen.e);
  };
  el.onkeydown = (ev) => {
    const d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0, tabs = (ev.target as HTMLElement).closest('nav');
    if (!d) return;
    ev.preventDefault(); ev.stopPropagation();
    if (tabs) { const at = PAGES.findIndex(([p]) => p === page); page = PAGES[(at + d + PAGES.length) % PAGES.length][0]; turn(d); el.querySelector<HTMLElement>(`[data-page="${page}"]`)!.focus(); }
    else { choose(team[(team.indexOf(chosen) + d + team.length) % team.length], d); el.querySelector<HTMLElement>(`.team [data-who="${chosen.e}"]`)!.focus({ preventScroll: true }); }
  };
  click(el, '.leave', on.close);
  choose(chosen);
  if (!first) enter(el.querySelectorAll('.team button'), { y: 34 }, 380, 40);
  el.querySelector<HTMLElement>(needs && needs !== w.element ? '[data-do="pick"]' : `.team [data-who="${chosen.e}"]`)?.focus({ preventScroll: true });
}

/** Alguien se une: su ilustración a pantalla completa. */
export function showJoin(who: Element, name: string, done: () => void): void {
  const el = panel('joined', `<img src="${posters[who]}" alt=""><div><p>Se une a tu grupo</p><h2>${esc(name)}</h2><p class="art-of">${CHARACTERS[who].blurb}</p><p class="free">También puedes jugar con este personaje en Hordas.</p><button class="go">Seguir</button></div>`);
  tint(el, who);
  sfx('equipo_raro', { vol: 0.7, key: true });
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.querySelector('img')!.animate([{ transform: 'scale(1.14)', filter: 'brightness(2.4)' }, { transform: 'none', filter: 'none' }], { duration: 700, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  click(el, '.go', () => { el.remove(); done(); });
}

/** Las cuatro campanas, una por camino: elemento y tono. */
const BELLS = [['tierra', 1], ['agua', 1.25], ['fuego', 1.5], ['viento', 2]] as const;
/** Melodía nueva: nunca tres veces seguidas la misma. */
export function melody(n: number, rng: () => number = Math.random): number[] {
  const out: number[] = [];
  while (out.length < n) { const k = Math.floor(rng() * 4); if (out[out.length - 1] === k && out[out.length - 2] === k) continue; out.push(k); }
  return out;
}
/** Nola toca y hay que repetirlo. Al fallar, toca la misma otra vez; con tres fallos se deja para luego. */
export function showBells(lengths: number[], who: Element, done: (ok: boolean) => void): void {
  const el = document.createElement('section');
  el.className = 'bells'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<h3>Las cuatro campanas</h3><p aria-live="polite"></p><div class="row">${BELLS.map(([e], i) => `<button data-n="${i}" style="--b:${css(CHARACTERS[e].color)}" aria-label="Campana de ${CHARACTERS[e].title.split(' ').pop()}"><i aria-hidden="true"></i><img src="${assetUrl(`interfaz/campanas/${e}`)}" alt="" draggable="false"><kbd>${i + 1}</kbd></button>`).join('')}</div><div class="dots"></div><button class="side leave">Dejarlo</button>`;
  tint(el, who); root.append(el);
  setDuck(true);
  const text = el.querySelector('p')!, dots = el.querySelector('.dots')!, bells = [...el.querySelectorAll<HTMLElement>('[data-n]')], timers = new Set<number>();
  let round = 0, song = melody(lengths[0]), at = 0, listening = false, slips = 0, over = false;
  const later = (ms: number, f: () => void) => { const id = window.setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); };
  const ring = (n: number) => { sfx('campana', { vol: 0.7, rate: BELLS[n][1], gap: 0, key: true }); bells[n].classList.remove('rings'); void bells[n].offsetWidth; bells[n].classList.add('rings'); };
  const mark = () => { dots.innerHTML = song.map((_, i) => `<i class="${i < at ? 'full' : ''}"></i>`).join(''); };
  const play = (words: string) => {
    listening = false; at = 0; mark(); text.textContent = words; el.classList.remove('turn');
    song.forEach((n, i) => later(900 + i * 620, () => ring(n)));
    later(900 + song.length * 620, () => { listening = true; text.textContent = 'Te toca. Repítela.'; el.classList.add('turn'); });
  };
  const end = (ok: boolean) => { if (over) return; over = true; timers.forEach(clearTimeout); removeEventListener('keydown', keys, true); setDuck(false); el.remove(); done(ok); };
  const press = (n: number) => {
    if (!listening || over) return;
    ring(n);
    if (song[at] !== n) {
      listening = false; el.classList.remove('turn');
      if (++slips >= 3) { text.textContent = 'Otra vez será.'; later(900, () => end(false)); return; }
      text.textContent = 'Casi.'; later(700, () => play('Escucha otra vez.')); return;
    }
    at++; mark();
    if (at < song.length) return;
    listening = false; el.classList.remove('turn');
    if (++round >= lengths.length) { text.textContent = '¡Perfecto!'; sfx('listo', { vol: 0.7, key: true }); later(900, () => end(true)); return; }
    song = melody(lengths[round]); text.textContent = '¡Bien!'; later(800, () => play(`Melodía ${round + 1} de ${lengths.length}. Escucha.`));
  };
  const keys = (e: KeyboardEvent) => { const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); return end(false); } if (n) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) press(+n[1] - 1); } };
  addEventListener('keydown', keys, true);
  bells.forEach((b, i) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); press(i); }));
  bells.forEach((b, i) => b.addEventListener('click', (e) => { if (!e.detail) press(i); }));
  click(el, '.leave', () => end(false));
  play(`Melodía 1 de ${lengths.length}. Escucha.`);
}
