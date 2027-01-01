import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { CHAPTERS, LATER, PROLOGUES, isReady, ready } from '../src/story/chapters';
import { ALBORADA } from '../src/story/alborada';
import { StoryWorld } from '../src/story/world';
import { gain, joinAt, storyXp, type StoryHero, PAID, STORY_RULES, blocked, levelUp, newHero, newRun, sanitizeStory, skillsOf, upgrade } from '../src/story/progress';
import { artKeys } from '../src/render/story-art';
import { PIECES } from '../src/story/pieces';
import { everyone, hostsOf, partyOf, type Chapter } from '../src/story/types';
import { seeded } from './bot';
import { SET_SLOTS } from '../src/core/gear';
import { sanitize } from '../src/core/save';
import { ELEMENTS, type Element } from '../src/data/characters';
import { BOLT, PACK, ROCK, CHARGE, ROOT, SILK } from '../src/story/world';

import { ROSTER, opened, visible } from '../src/story/roster';
import { outfit } from '../src/story/kit';
import { power } from '../src/story/poder';
import { storyStats } from '../src/story/progress';
import { equip, ownedBy, wornBy } from '../src/core/save';

const start = (hero = newHero(), run = newRun(), seed = 1, c: Chapter = ALBORADA) => new StoryWorld(c, hero, run, [], seeded(seed));
/** Atiende los diálogos y lo que dejan pendiente. */
const listen = (w: StoryWorld) => { let n = 0; while (w.events.length && n++ < 50) { const e = w.events.shift()!; if (e.t === 'forge' || e.t === 'fish' || e.t === 'song') e.then(true); else if (e.t === 'talk') e.then?.(Math.max(0, (e.choices ?? []).findIndex((o) => o.ok !== false))); } };
const person = (id: string) => everyone(ALBORADA).find((v) => v.id === id)!;
const talk = (w: StoryWorld, id: string) => { w.near = { kind: 'villager', who: person(id) }; w.interact(); listen(w); };

describe('historia: prólogo', () => {
  it('los datos encajan: quién habla, qué se recoge, qué dibujos usa y qué monstruos salen', () => {
    for (const c of Object.values(CHAPTERS)) {
      const people = everyone(c), ids = new Set(people.map((v) => v.id)), finds = c.zones.flatMap((z) => z.finds);
      expect(ids.size).toBe(people.length);
      for (const s of c.steps) { if (s.kind === 'talk' || s.kind === 'choice' || s.kind === 'escort') expect(ids.has(s.who)).toBe(true); if (s.zone) expect(c.zones.some((z) => z.id === s.zone)).toBe(true); }
      for (const q of c.sides) {
        expect(ids.has(q.from)).toBe(true);
        if ('item' in q.goal) { const { item, n } = q.goal; expect(finds.filter((f) => f.item === item).length).toBe(n); }
        const g = q.goal;
        if ('elite' in g) expect(c.zones.some((z) => z.camps.some((x) => x.id === g.elite && x.elite)), q.id).toBe(true);
        if ('hints' in g && g.hints) expect(g.hints.length).toBe(g.spots.length);
        if ('clues' in g) { for (const x of g.clues) expect(ids.has(x.who)).toBe(true); expect(g.options.filter((o) => o.ok !== false).length).toBe(1); continue; }
        if ('greet' in g) for (const x of g.greet) { expect(ids.has(x.who)).toBe(true); expect(c.party).toContain(x.needs); }
        if ('to' in q.goal) expect(ids.has(q.goal.to)).toBe(true); else expect(q.thanks.length).toBeGreaterThan(0);
      }
      // Lo que se enciende, se quema o vuela apunta a un sitio que existe.
      for (const z of c.zones) for (const a of z.structures) {
        const at = a.gone ?? a.lit ?? a.grown; if (at && at[1] < 99) { const s = c.steps[at[0]]; expect((s.kind === 'search' || s.kind === 'lure') && (s.zone ?? c.zones[0].id) === z.id, `${c.id} ${a.art} ${at}`).toBe(true); if (s.kind === 'lure') expect(s.pillars[at[1]]).toMatchObject({ x: a.x, y: a.y }); if (s.kind === 'search') expect(Math.hypot(s.spots[at[1]].x - a.x, s.spots[at[1]].y - a.y), `${c.id} ${a.art} ${at}`).toBeLessThan(170); }
        if (a.glow) { const q = c.sides.find((x) => x.id === a.glow![0])!; if (!('spots' in q.goal)) throw new Error(q.id); const p = q.goal.spots[a.glow[1]]; expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeLessThan(80); }
      }
      for (const s of c.steps) if (s.kind === 'bounty') for (const id of s.camps) expect(c.zones.find((z) => z.id === s.zone)!.camps.find((x) => x.id === id)?.elite, id).toBeTruthy();
      for (const z of c.zones) for (const a of [...z.structures, ...z.animals]) { expect(PIECES[a.art], a.art).toBeTruthy(); expect(artKeys.includes(a.art) || existsSync(`assets/historia/${a.art}.webp`), a.art).toBe(true); }
      for (const v of people) expect(existsSync(`assets/historia/habitantes/${v.look}.webp`), v.look).toBe(true);
      for (const z of c.zones) for (const f of z.finds) expect(PIECES[f.art ?? f.item], f.item).toBeTruthy();
      const all = [...c.intro, ...c.outro, ...Object.values(c.lessons).flat(), ...c.steps.flatMap((s) => [...(s.after ?? []), ...(s.kind === 'talk' || s.kind === 'boss' || s.kind === 'rest' || s.kind === 'lure' ? s.lines : s.kind === 'parley' ? s.stands.flatMap((p) => p.lines) : s.kind === 'waves' ? [...(s.host?.lines ?? []), ...(s.host?.says ?? [])] : s.kind === 'search' ? [...(s.wrong ?? []), ...s.spots.flatMap((p) => p.lines)] : s.kind === 'choice' ? [...s.lines, ...s.options.flatMap((o) => o.lines)] : [])]), ...c.sides.flatMap((q) => [...q.ask, ...q.wait, ...q.thanks, ...('to' in q.goal ? q.goal.hand : 'spots' in q.goal ? q.goal.spots.flatMap((p) => p.lines) : 'greet' in q.goal ? q.goal.greet.flatMap((x) => x.lines) : 'clues' in q.goal ? [...q.goal.ask, ...q.goal.clues.flatMap((x) => x.lines), ...q.goal.options.flatMap((o) => o.lines)] : [])]), ...people.flatMap((v) => v.idle)];
      for (const [who, text] of all) { expect(who === 'voz' || who === 'heroe' || hostsOf(c).some((h) => h.id === who) || ids.has(who) || partyOf(c, 99).includes(who as Element), who).toBe(true); expect(text.length).toBeLessThan(170); }
    }
  });
  it('se puede llegar andando a cada habitante, hoguera, objeto, pista y paso', () => {
    for (const c of Object.values(CHAPTERS)) for (const z of c.zones) {
      const w = start(newHero(), { ...newRun(), zone: z.id, step: 99 }, 1, c);
      const open = (x: number, y: number) => !w.map.pushOut(x, y, 14), S = 24, seen = new Set<string>(), q = [[Math.round(w.x / S), Math.round((w.y + 30) / S)]];
      while (q.length) { const [a, b] = q.pop()!, k = `${a},${b}`; if (seen.has(k) || !open(a * S, b * S)) continue; seen.add(k); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
      const cells = [...seen].map((k) => k.split(',').map((n) => +n * S));
      const near = (p: { x: number; y: number }) => cells.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 70);
      const spots = c.steps.flatMap((s) => ((s.zone ?? c.zones[0].id) !== z.id ? [] : s.kind === 'search' && s.carry ? [...s.spots, s.carry] : s.kind === 'search' || s.kind === 'chase' ? s.spots : s.kind === 'parley' ? s.stands.map((p) => p.at) : s.kind === 'nests' ? s.eggs : s.kind === 'escort' ? [s.at, ...s.ambush.map((a) => a.at)] : s.kind === 'rift' ? [s.at, ...(s.hops ?? [])] : s.kind === 'hold' ? [s.at, ...s.from] : 'at' in s ? [s.at] : [])), extra = c.sides.flatMap((q) => (!z.villagers.some((v) => v.id === q.from) ? [] : 'spots' in q.goal ? q.goal.spots : 'rings' in q.goal ? q.goal.rings : 'flock' in q.goal ? q.goal.flock.at : []));
      for (const p of [...z.villagers, ...z.fires, ...z.finds, ...z.camps, ...z.gates, ...(z.chests ?? []), ...spots, ...extra]) expect([p, near(p)]).toEqual([p, true]);
    }
  });
  it('en el pueblo no hay monstruos, oleadas ni cartas', () => {
    const w = start();
    listen(w);
    for (let i = 0; i < 60 * 20; i++) w.step(1 / 60, { x: 0, y: 0 });
    expect(w.enemies.length).toBe(0);
    expect(w.state).toBe('playing');
    expect(w.cards.length).toBe(0);
  });
  it('un punto cada 5 niveles y una habilidad cada 15; con 3 puntos se aprende antes', () => {
    const [a, b, c] = skillsOf('tierra');
    let h = newHero();
    const got: string[] = [], points: number[] = [];
    for (let i = 1; i < 45; i++) { const r = levelUp('tierra', h); if (r.hero.points > h.points) points.push(r.hero.level); h = r.hero; if (r.learned) got.push(`${h.level}:${r.learned.id}`); }
    expect(got).toEqual([`15:${a.id}`, `30:${b.id}`, `45:${c.id}`]);
    expect(points).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45]);
    const young = { ...newHero(), level: 12, points: 2 };
    expect(blocked(young, b.id)).toBe('Cuesta 3 puntos');
    expect(upgrade({ ...young, points: 4 }, b.id)).toMatchObject({ points: 1, skills: { [b.id]: 1 } });
    // Lo aprendido con puntos no se repite: a los 15 llega la siguiente.
    expect(levelUp('tierra', { ...young, level: 14, skills: { [a.id]: 1 } }).learned?.id).toBe(b.id);
    expect(upgrade({ ...h, points: 0 }, 'arma').arma).toBe(1);
    expect(blocked({ ...h, arma: 10 }, 'arma')).toBe('Pide nivel 50');
  });
  it('a nivel 5 se explica qué son los puntos, sin abrir cartas', () => {
    const w = start();
    listen(w);
    w.addXp(400);
    w.step(1 / 60, { x: 0, y: 0 });
    expect(w.state).toBe('playing');
    expect(w.level).toBeGreaterThanOrEqual(5);
    expect(w.hero).toMatchObject({ level: w.level, points: 1 });
    expect(w.events.some((e) => e.t === 'talk' && e.lines === ALBORADA.lessons[5])).toBe(true);
  });
  it('cada tipo de encargo se acepta, se cumple y se cobra una sola vez', () => {
    const w = start(newHero(), { ...newRun(), step: 1 });
    listen(w);
    const paid = (id: string) => w.run.sides[id] === PAID;
    talk(w, 'mirta'); expect(w.mark(person('pell'))).toBe('!');
    talk(w, 'pell'); expect(paid('pan')).toBe(true);
    const coins = w.coins; talk(w, 'pell'); expect(w.coins).toBe(coins);
    talk(w, 'timo');
    for (let i = 0; i < 60 * 14; i++) { if (i % 150 === 0) w.dash(); w.step(1 / 60, { x: 0, y: 0 }); }
    talk(w, 'timo'); expect(paid('carrera')).toBe(true);
    talk(w, 'bram'); expect(w.loot.length).toBe(1);
    // Con el encargo a medias, la herrería también abre.
    w.near = { kind: 'villager', who: person('bram') }; expect(w.interact()?.id).toBe('bram'); listen(w); expect(paid('guantes')).toBe(false);
    w.wear([w.loot[0]]); talk(w, 'bram'); expect(paid('guantes')).toBe(true);
    talk(w, 'tolo');
    // Las gallinas se cogen, dos como mucho, y se sueltan en el granero.
    expect(w.flock.length).toBe(4);
    const take = () => { const a = w.flock.find((x) => !x.held)!; w.x = a.x; w.y = a.y - 30; w.step(1 / 60, { x: 0, y: 0 }); expect(w.near?.kind).toBe('animal'); w.interact(); };
    take(); take(); expect(w.carried.length).toBe(2);
    for (const a of [w.flock.find((x) => !x.held)!]) { w.x = a.x; w.y = a.y - 30; w.step(1 / 60, { x: 0, y: 0 }); expect(w.near?.kind).not.toBe('animal'); }
    const drop = () => { w.x = -1110; w.y = -60; w.step(1 / 60, { x: 0, y: 0 }); expect(w.near?.kind).toBe('barn'); w.interact(); listen(w); };
    drop(); expect(w.run.sides.gallinas).toBe(2); expect(w.flock.length).toBe(2);
    take(); take(); drop();
    talk(w, 'tolo'); expect(paid('gallinas')).toBe(true);
    // Con cuatro basta para seguir.
    w.step(1 / 60, { x: 0, y: 0 });
    expect(w.run.step).toBe(2);
  });
  it('el anillo sale del agua entre la tercera y la sexta captura, y dejarlo no pierde lo pescado', () => {
    const c = CHAPTERS.prologo_agua, seen = new Set<number>(), step = 2;
    for (let seed = 1; seed <= 60; seed++) {
      const w = start(newHero(), { ...newRun(), step }, seed, c), who = w.zone.villagers.find((v) => v.id === 'nereo')!;
      const ask = () => { w.near = { kind: 'villager', who }; w.interact(); for (let i = 0; i < 9; i++) { const e = w.events.shift(); if (e?.t === 'fish') return e; if (e?.t === 'talk') e.then?.(0); } throw new Error('no pesca'); };
      w.events = [];
      const e = ask();
      seen.add(e.luck.at); e.luck.got = 2; e.then(false); listen(w);
      const again = ask();
      expect(again.luck.got).toBe(2);
      again.then(true); listen(w);
      expect(w.run.sides.anillo).toBe(PAID);
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });
  it('los cangrejos se alcanzan corriendo detrás, sin acorralarlos', () => {
    const c = CHAPTERS.prologo_agua, w = start(newHero(), { ...newRun(), step: 2 }, 3, c);
    w.events = []; w.near = { kind: 'villager', who: w.zone.villagers.find((v) => v.id === 'red')! }; w.interact(); listen(w);
    expect(w.flock.length).toBe(5);
    let t = 0;
    for (; t < 60 * 40 && w.flock.length; t++) { const g = w.sideGoal(c.sides.find((q) => q.id === 'cangrejos')!)!, dx = g.x - w.x, dy = g.y - w.y, d = Math.hypot(dx, dy) || 1; w.step(1 / 60, { x: dx / d, y: dy / d }); }
    expect(w.flock.length).toBe(0);
  });
  it('los jefes se anuncian con su viñeta, y los de élite aguantan más y sueltan equipo', () => {
    for (const c of Object.values(CHAPTERS)) {
      const step = c.steps.findIndex((s) => s.kind === 'boss'), b = c.steps[step];
      if (b.kind !== 'boss') throw new Error('sin jefe');
      const w = start({ ...newHero(), level: 15 }, { ...newRun(), step, zone: b.zone }, 1, c);
      listen(w);
      w.x = b.at.x - 300; w.y = b.at.y;
      const seen: string[] = [];
      // Donde hubo prueba, el jefe espera a que se acepte.
      if (w.host) { w.near = { kind: 'host', label: '' }; w.interact(); }
      for (let i = 0; i < 30; i++) { w.step(1 / 60, { x: 0, y: 0 }); seen.push(...w.events.splice(0).map((e) => e.t)); }
      expect(seen.filter((t) => t === 'comic').length).toBe(1);
      expect(seen.indexOf('talk')).toBeGreaterThan(seen.indexOf('comic'));
      expect(w.enemies.filter((e) => e.boss).length).toBe(1);
    }
  });
  it('el agua no se pisa, salvo por los muelles, y cada cofre se abre una vez', () => {
    const w = start(newHero(), { ...newRun(), zone: 'marisma', step: 11 }, 1, CHAPTERS.prologo_agua), l = w.zone.lakes![0], d = w.zone.decks![0];
    expect(w.map.pushOut(l.x - l.rx / 2, l.y, 14)).toBeTruthy();
    expect(w.map.pushOut((d.x0 + d.x1) / 2, l.y, 14)).toBeFalsy();
    const id = w.zone.chests![0].id, coins = w.coins;
    w.near = { kind: 'chest', id }; w.interact();
    expect(w.coins).toBeGreaterThan(coins);
    expect(w.run.found).toContain(id);
  });
  it('cruzar a la pradera guarda la zona, y se vuelve a entrar por el mismo paso', () => {
    const run = { ...newRun(), step: 10 }, w = start(newHero(), run);
    w.near = { kind: 'gate', to: 'pradera', label: '' };
    w.interact();
    expect(w.events.some((e) => e.t === 'travel')).toBe(true);
    expect(run).toMatchObject({ zone: 'pradera', came: 'aldea', step: 11 });
    const next = start(newHero(), run);
    expect(next.zone.id).toBe('pradera');
    expect(next.x).toBeLessThan(400);
  });
  it('al salir, la hoguera de la entrada no cambia el punto de llegada, ni se cruza dos veces', () => {
    let near = 0;
    for (const c of Object.values(CHAPTERS)) for (const z of c.zones) for (const g of z.gates) {
      const run = { ...newRun(), zone: z.id, step: 11 }, w = start(newHero(), run, 1, c), f = z.fires.reduce((a, b) => (Math.hypot(a.x - g.x, a.y - g.y) < Math.hypot(b.x - g.x, b.y - g.y) ? a : b));
      // Junto a la hoguera y con el paso a mano, como en el celular.
      [w.x, w.y] = [f.x, f.y + 56]; w.near = { kind: 'gate', to: g.to, label: '' }; w.events.length = 0;
      w.interact(); w.near = { kind: 'gate', to: g.to, label: '' }; w.interact();
      for (let i = 0; i < 30; i++) w.step(1 / 60, { x: 0, y: 0 });
      expect(w.events.filter((e) => e.t === 'travel').length).toBe(1);
      expect(run).toMatchObject({ zone: g.to, came: z.id, fire: -1 });
      const next = start(newHero(), run, 1, c), back = next.zone.gates.find((x) => x.to === z.id)!;
      expect(next.zone.id).toBe(g.to);
      expect(Math.hypot(next.x - back.x, next.y - back.y)).toBeLessThan(140);
      near++;
    }
    expect(near).toBeGreaterThan(6);
  });
  it('un punto de estadística por nivel: suma a la base de Historia, y quien ya tenía niveles los recibe', () => {
    const old = sanitizeStory({ rules: STORY_RULES, heroes: { tierra: { level: 20 } }, runs: {} }).heroes.tierra!;
    expect(old.spare).toBe(19);
    expect(levelUp('tierra', newHero()).hero.spare).toBe(1);
    const w = start({ ...old });
    const before = { ...w.bare };
    w.raise('attack'); w.raise('critChance'); w.raise('attackSpeed');
    expect(w.bare.attack).toBeCloseTo(before.attack + 1);
    expect(w.bare.critChance).toBeCloseTo(before.critChance + 0.01);
    expect(w.bare.attackSpeed).toBeCloseTo(before.attackSpeed + 0.01);
    expect(w.hero.spare).toBe(16);
    expect(sanitizeStory({ rules: STORY_RULES, heroes: { tierra: w.hero }, runs: {} }).heroes.tierra).toEqual(w.hero);
    // No se pueden gastar más de los ganados.
    expect(sanitizeStory({ rules: STORY_RULES, heroes: { tierra: { level: 3, stats: { attack: 50 } } }, runs: {} }).heroes.tierra).toMatchObject({ spare: 0, stats: { attack: 2 } });
  });
  it('el monstruo de élite se va con su grupo, sin dejar el nombre, y vencido no vuelve', () => {
    const c = ALBORADA, w = start({ ...newHero(), level: 14 }, { ...newRun(), step: 11, zone: 'pradera' }), camp = w.zone.camps.find((x) => x.elite)!;
    listen(w);
    const go = (x: number, n = 20) => { w.x = x; w.y = camp.y; for (let i = 0; i < n; i++) { w.hp = 1e6; w.step(1 / 60, { x: 0, y: 0 }); } };
    go(camp.x - 700); expect(w.elites.size).toBe(1);
    go(camp.x + 1600); expect([...w.elites.values()]).not.toContain(camp.elite);
    go(camp.x - 700); expect([...w.elites.values()].filter((n) => n === camp.elite).length).toBe(1);
    const e = [...w.elites].find(([, n]) => n === camp.elite)![0];
    (w as unknown as { hurt: (e: unknown, n: number) => void }).hurt(e, 1e9);
    expect(w.run.found).toContain(`elite:${camp.id}`);
    go(camp.x + 1600); go(camp.x - 700);
    expect([...w.elites.values()]).not.toContain(camp.elite);
    expect(c.zones.length).toBe(2);
  });
  it('vencido el jefe no queda ni sale un monstruo más, y los encargos de caza se dan por cumplidos', () => {
    const step = ALBORADA.steps.findIndex((s) => s.kind === 'boss'), w = start({ ...newHero(), level: 15 }, { ...newRun(), step, zone: 'pradera', sides: { lobos: 0 } });
    listen(w); w.x = 3900; w.y = -60;
    for (let i = 0; i < 5; i++) w.step(1 / 60, { x: 0, y: 0 });
    listen(w);
    (w as unknown as { hurt: (e: unknown, n: number) => void }).hurt(w.boss!, 1e9);
    expect(w.ready(ALBORADA.sides.find((q) => q.id === 'lobos')!)).toBe(true);
    listen(w);
    for (const camp of w.zone.camps) { w.x = camp.x - 500; w.y = camp.y; for (let i = 0; i < 10; i++) w.step(1 / 60, { x: 0, y: 0 }); expect(w.enemies.length).toBe(0); }
  });
  it('la flecha sigue la misión elegida, y al cumplirla lleva a quien la pidió', () => {
    const w = start(newHero(), { ...newRun(), step: 1 });
    listen(w);
    talk(w, 'oda'); talk(w, 'mirta');
    w.track('lena');
    const piles = w.zone.finds.filter((f) => f.item === 'lena');
    expect(piles).toContainEqual(w.goal);
    for (const f of piles) { w.near = { kind: 'find', id: f.id }; w.interact(); }
    expect(w.goal).toBe(person('oda'));
    expect(w.events.some((e) => e.t === 'done' && e.who === 'Oda' && e.side)).toBe(true);
    talk(w, 'oda');
    expect(w.tracked).toBeUndefined();
  });
  const until = (w: StoryWorld, secs: number, ok: () => boolean) => { for (let i = 0; i < secs * 60 && !ok(); i++) { w.hp = w.stats.maxHp; w.step(1 / 60, { x: 0, y: 0 }); listen(w); } return ok(); };
  const at = (id: string, step: number, zone: string, level = 14) => { const w = start({ ...newHero(), level }, { ...newRun(), step, zone }, 1, CHAPTERS[id]); listen(w); return w; };
  const stepOf = (id: string, ok: (s: Chapter['steps'][number]) => boolean) => CHAPTERS[id].steps.findIndex(ok);
  const accept = (w: StoryWorld, id: string) => { w.near = { kind: 'villager', who: everyone(w.chapter).find((v) => v.id === id)! }; w.interact(); listen(w); };
  it('no hay dos prólogos que pidan lo mismo: cada reto de campo es distinto y solo uno manda subir de nivel', () => {
    const all = PROLOGUES;
    expect(all.filter((c) => c.steps.some((s) => s.kind === 'level')).length).toBe(1);
    expect(all.filter((c) => c.sides.some((q) => 'types' in q.goal)).length).toBeLessThanOrEqual(1);
    const kind = (c: Chapter) => c.sides.map((q) => ('to' in q.goal && !q.goal.secs ? '' : Object.keys(q.goal).filter((k) => !['n', 'hand', 'item'].includes(k)).sort().join('+'))).filter(Boolean);
    const seen = all.flatMap((c) => [...new Set(kind(c))]);
    expect(seen.filter((k, i) => seen.indexOf(k) !== i)).toEqual([]);
  });
  it('contra el reloj: si se acaba, el encargo se puede pedir otra vez', () => {
    const w = at('prologo_fuego', 5, 'brasa', 1);
    accept(w, 'brisa');
    expect(w.trial).toBeTruthy();
    expect(until(w, 40, () => !w.trial)).toBe(true);
    expect(w.run.sides.luces).toBeUndefined();
    accept(w, 'brisa'); expect(w.trial?.q.id).toBe('luces');
  });
  it('la llama se apaga si se tarda, y solo se pierde el último farol', () => {
    const step = stepOf('prologo_agua', (s) => s.kind === 'search' && !!s.relay), w = at('prologo_agua', step, 'marisma');
    for (let i = 0; i < 2; i++) { const p = w.spotsLeft()[0]; w.near = { kind: 'spot', label: '', spot: p }; w.interact(); }
    expect(w.run.count).toBe(2);
    expect(until(w, 25, () => w.run.count === 1)).toBe(true);
    expect(w.spotsLeft()[0]).toBe((CHAPTERS.prologo_agua.steps[step] as { spots: unknown[] }).spots[1]);
  });
  it('la mecha vuela el derrumbe y a los monstruos, y abre el paso', () => {
    const step = stepOf('prologo_fuego', (s) => s.kind === 'search' && !!s.fuse), w = at('prologo_fuego', step, 'mina'), r = w.zone.structures.find((s) => s.gone?.[1] === 0)!;
    expect(w.map.pushOut(r.x, r.y - 10, 10)).toBeTruthy();
    const p = w.spotsLeft()[0]; w.x = p.x; w.y = p.y; w.near = { kind: 'spot', label: '', spot: p }; w.interact();
    w.x = p.x + 600;
    expect(w.enemies.length).toBeGreaterThan(5);
    expect(until(w, 8, () => w.run.count === 1)).toBe(true);
    expect(w.map.pushOut(r.x, r.y - 10, 10)).toBeFalsy();
  });
  it('para escuchar hay que quedarse sin moverse', () => {
    const w = at('prologo_viento', stepOf('prologo_viento', (s) => s.kind === 'search' && !!s.still), 'santuario'), p = w.spotsLeft()[0];
    const stay = (n: number, x: number) => { for (let i = 0; i < n * 60; i++) { w.x = p.x; w.y = p.y; w.hp = w.stats.maxHp; w.step(1 / 60, { x, y: 0 }); listen(w); } };
    stay(6, 1); expect(w.run.count).toBe(0);
    stay(5, 0); expect(w.run.count).toBe(1);
  });
  it('la manada rodea en oleadas, y la última trae a su jefa', () => {
    const step = stepOf('prologo_viento', (s) => s.kind === 'waves'), w = at('prologo_viento', step, 'santuario'), s = w.task as Extract<Chapter['steps'][number], { kind: 'waves' }>;
    w.x = s.at.x; w.y = s.at.y;
    let named = false;
    for (let i = 0; i < 60 * 60 && w.run.step === step; i++) { w.hp = w.stats.maxHp; w.step(1 / 60, { x: 0, y: 0 }); named ||= [...w.elites.values()].includes('Madre de la Manada'); if (i % 120 === 119) for (const e of [...w.enemies]) (w as unknown as { hurt: (e: unknown, n: number) => void }).hurt(e, 1e9); listen(w); }
    expect(named).toBe(true);
    expect(w.run.step).toBe(step + 1);
  });
  it('el acertijo se resuelve preguntando, y fallar no lo cierra', () => {
    const w = at('prologo_agua', 3, 'puerto', 1), g = CHAPTERS.prologo_agua.sides.find((q) => q.id === 'plato')!;
    accept(w, 'tabera');
    for (const id of ['nereo', 'mercante', 'chica']) accept(w, id);
    expect(w.ready(g)).toBe(true);
    w.near = { kind: 'villager', who: everyone(w.chapter).find((v) => v.id === 'tabera')! }; w.interact();
    const e = w.events.shift()!; if (e.t !== 'talk') throw new Error(); e.then!(0); listen(w);
    expect(w.pending(g)).toBe(true);
    accept(w, 'tabera'); expect(w.run.sides.plato).toBe(PAID);
  });
  it('nada de lo que hay que recoger se confunde con un adorno igual al lado', () => {
    for (const c of Object.values(CHAPTERS)) for (const z of c.zones) for (const f of z.finds) expect(z.structures.filter((s) => s.art === (f.art ?? f.item) && Math.hypot(s.x - f.x, s.y - f.y) < 700), `${z.id} ${f.id}`).toEqual([]);
  });
  it('los cuatro prólogos cuentan cosas distintas y abren su grieta en otro sitio', () => {
    const all = PROLOGUES, shape = all.map((c) => c.steps.map((s) => s.kind).join(' '));
    expect(new Set(shape).size).toBe(4);
    const rifts = all.flatMap((c) => c.steps.flatMap((s) => (s.kind === 'rift' ? [s.at] : [])));
    for (const [i, a] of rifts.entries()) for (const b of rifts.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < 90) expect([a, b]).toBe('lejos');
  });
  it('los hornos se encienden en cualquier orden, y los monstruos salen del último', () => {
    const c = CHAPTERS.prologo_fuego;
    for (const order of [[0, 1, 2], [2, 0, 1], [1, 2, 0]]) {
      const w = start(newHero(), { ...newRun(), step: 1 }, 1, c), s = c.steps[1] as Extract<Chapter['steps'][number], { kind: 'search' }>;
      listen(w);
      for (const i of order) { const p = s.spots[i]; w.x = p.x; w.y = p.y; w.near = { kind: 'spot', label: p.label, spot: p }; w.interact(); for (let k = 0; k < 70; k++) { w.step(1 / 60, { x: 0, y: 0 }); listen(w); } }
      expect(w.run.step).toBe(2);
      const last = s.spots[order[2]], born = new Set<unknown>();
      // Se aparta para que no los venza nada más salir.
      w.x = last.x + 500; w.y = last.y;
      for (let k = 0; k < 260; k++) { w.hp = 1e6; w.step(1 / 60, { x: 0, y: 0 }); for (const e of w.enemies) if (!born.has(e)) { born.add(e); expect(Math.hypot(e.x - last.x, e.y - last.y)).toBeLessThan(120); } }
      // El primero puede haber caído ya mientras seguía junto al horno.
      expect(born.size).toBeGreaterThanOrEqual(7);
    }
  });
  it('lo guardado se limpia, y lo de las reglas anteriores empieza de nuevo', () => {
    const s = sanitizeStory({ rules: STORY_RULES, heroes: { tierra: { level: 999, points: -4, skills: { rocas: 99, robo: 3 } }, nadie: {} }, runs: { prologo_tierra: { step: 'x', found: [1, 'c1'], sides: { lobos: -9 }, zone: 7 } } });
    expect(s.heroes.tierra).toMatchObject({ level: 100, points: 0, skills: { rocas: 13 } });
    expect(Object.keys(s.heroes)).toEqual(['tierra']);
    expect(s.runs.prologo_tierra).toMatchObject({ step: 0, found: ['c1'], sides: { lobos: PAID } });
    const none = { rules: STORY_RULES, heroes: {}, runs: {}, kits: [] };
    expect(sanitizeStory(undefined)).toEqual(none);
    expect(sanitizeStory({ heroes: { tierra: { level: 7 } } })).toEqual(none);
  });

  /** Juega el prólogo solo: ayuda a los vecinos, sigue la flecha por los caminos despejados y pelea. */
  const auto = (c: Chapter, seed: number) => {
    // Cada capítulo se empieza con el nivel con el que se acaba el anterior.
    const first = 15 + 5 * Math.max(0, LATER.indexOf(c));
    const team: Partial<Record<Element, StoryHero>> = Object.fromEntries((c.party ?? []).map((e) => [e, joinAt(e, first)])), names = new Set<string>();
    let want: Element | undefined;
    let w = start(team[c.hero] ?? newHero(), newRun(), seed, c), t = 0, deaths = 0, kills = 0, field = new Map<number, number>(), aim = '', bag: StoryWorld['loot'] = [];
    const S = 22, key = (a: number, b: number) => a * 10000 + b, log: string[] = [];
    const flow = (g: { x: number; y: number }) => {
      field = new Map(); let ring = [[Math.round(g.x / S), Math.round((g.y + 40) / S)]], d = 0;
      while (ring.length && d < 400) { const next: number[][] = []; for (const [a, b] of ring) { const k = key(a, b); if (field.has(k) || (d > 2 && w.map.pushOut(a * S, b * S, 16))) continue; field.set(k, d); next.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } ring = next; d++; }
    };
    let step = -1;
    const low: number[] = [];
    /** Lo que se pondría cualquiera: el mejor conjunto completo que tenga o, si no, los guantes del encargo. */
    const outfit = (all: StoryWorld['loot']) => { for (const rarity of [3, 2, 1]) for (const family of ['arcano', 'cazador', 'guardian']) { const set = SET_SLOTS.map((slot) => all.find((i) => i.slot === slot && i.family === family && i.rarity === rarity)); if (set.every(Boolean)) return set as StoryWorld['loot']; } return all.filter((i) => i.slot === 'brazos').slice(0, 1); };
    const reload = () => { bag = [...bag, ...w.loot]; kills += w.kills; if (c.party) { const xp = w.earned * 0.5; for (const e of w.party) team[e] = e === w.element ? { ...w.hero } : gain(e, team[e] ?? joinAt(e, w.level), xp, Math.max(w.level, team[e]?.level ?? 1)); } w = new StoryWorld(c, c.party ? team[w.run.hero ?? w.element]! : { ...w.hero }, w.run, outfit(bag), seeded(seed + Math.round(t))); aim = ''; };
    listen(w);
    while (!w.run.done && t < 3000) {
      if (w.run.step !== step) { step = w.run.step; log.push(`${step}:${Math.round(t)}s/n${w.level}`); low.push(1); }
      low[low.length - 1] = Math.min(low[low.length - 1], w.hp / w.stats.maxHp);
      const task = w.task, q = w.danger ? undefined : w.tracked, goal = task?.kind === 'search' && task.order && w.onSite ? task.spots[task.order[w.run.seen.length]] : task?.kind === 'hold' ? task.at : w.goal ?? (q && w.sideSpots(q)[0]);
      const g = goal;
      if (g) { const G = 80, k = `${w.run.step}:${Math.round(g.x / G)},${Math.round(g.y / G)}`; if (k !== aim && (t * 60) % 20 < 1) { aim = k; flow(g); } }
      const a = Math.round(w.x / S), b = Math.round((w.y + 17) / S);
      let best = Infinity, x = 0, y = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const v = field.get(key(a + i, b + j)); if (v !== undefined && v + Math.hypot(i, j) * 0.1 < best) { best = v + Math.hypot(i, j) * 0.1; x = (a + i) * S - w.x; y = (b + j) * S - 17 - w.y; } }
      const foes = w.enemies.filter((e) => Math.hypot(e.x - w.x, e.y - w.y) < 200 && e.speed > 0);
      if (foes.length) { x = 0; y = 0; for (const e of foes) { const d = Math.hypot(e.x - w.x, e.y - w.y) || 1, s = d < 95 ? -1 : 0.3; x += ((e.x - w.x) / d) * s; y += ((e.y - w.y) / d) * s; } }
      // Lo que se escucha pide quedarse quieto.
      if (!foes.length && w.onSite && task?.kind === 'search' && task.still && w.spotsLeft().some((p) => Math.hypot(p.x - w.x, p.y - w.y - 20) < 80)) x = y = 0;
      // Se aparta de lo que avisa un jefe.
      const near = w.blasts.filter((z) => z.t > 0 && Math.hypot(z.x - w.x, z.y - w.y - 17) < z.r + 26); if (near.length) { x = y = 0; for (const z of near) { const d = Math.hypot(w.x - z.x, w.y + 17 - z.y) || 1; x += ((w.x - z.x || 1) / d) * 40; y += ((w.y + 17 - z.y) / d) * 40; } }
      // Se sale del círculo del rayo, y se pone el pilar en medio de la embestida.
      const hit = w.bolts.find((z) => z.t > 0 && Math.hypot(z.x - w.x, z.y - w.y) < BOLT.r + 20);
      if (hit) { x = w.x - hit.x || 1; y = w.y - hit.y; }
      if (w.bull && task?.kind === 'lure') { const b = w.bull.e, p = task.pillars.filter((_, i) => !w.run.seen.includes(i)).sort((m, o) => Math.hypot(m.x - w.x, m.y - w.y) - Math.hypot(o.x - w.x, o.y - w.y))[0], d = Math.hypot(p.x - b.x, p.y - b.y) || 1; x = p.x + ((p.x - b.x) / d) * 150 - w.x; y = p.y + ((p.y - b.y) / d) * 150 - w.y; if (Math.hypot(x, y) < 20) x = y = 0; }
      // Huye de la roca rodeando lo que cae, y cambia de calle cuando viene la manada.
      if (task?.kind === 'flee' && w.onSite) { foes.length = 0; const z = w.rubble.find((q) => q.t > 0 && q.x > w.x - 60 && q.x - w.x < 150 && Math.abs(q.y - w.y) < ROCK.fall + 26); if (z) { x = 40; y = (w.y >= z.y ? 1 : -1) * 60; if (w.map.pushOut(w.x, w.y + 17 + Math.sign(y) * 24, 16)) y = -y; } }
      if (task?.kind === 'herd' && w.onSite && w.x > task.from - 60) { const z = w.runs.filter((q) => Math.abs(q.y - w.y) < PACK.half + 18 && q.x + PACK.n * PACK.gap > w.x - 60).sort((m, o) => Math.abs(m.y - w.y) - Math.abs(o.y - w.y))[0]; if (z) { x = 45; y = w.y >= z.y ? 60 : -60; if (w.map.pushOut(w.x, w.y + 17 + Math.sign(y) * 24, 16)) y = -y; } }
      // Se aparta de las raíces, sale del claro por donde van las mariposas y pega al nido sin subirse a él.
      const root = w.roots.find((r) => r.t > 0 && r.t < 0.6 && Math.hypot(r.x - w.x, r.y - w.y) < ROOT.r + 24);
      if (root && task?.kind === 'parley') { const g0 = task.stands[w.run.count].at, a0 = Math.atan2(g0.y - w.y, g0.x - w.x) + Math.PI / 2, s0 = Math.sign((w.x - root.x) * Math.cos(a0) + (w.y - root.y) * Math.sin(a0)) || 1; x = Math.cos(a0) * s0 * 50; y = Math.sin(a0) * s0 * 50; }
      if (task?.kind === 'lost' && w.astray && !foes.length) { const d = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }[task.route[w.run.count]], ox = task.at.x - w.x, oy = task.at.y - w.y; x = d[0] * 90 + (d[0] ? 0 : ox); y = d[1] * 90 + (d[1] ? 0 : oy); if (d[0] && Math.abs(oy) > 60) { x = 0; y = oy; } if (d[1] && Math.abs(ox) > 60) { y = 0; x = ox; } }
      if (task?.kind === 'nests' && !foes.length && [...w.brood.keys()].some((e) => Math.hypot(e.x - w.x, e.y - w.y) < 78)) x = y = 0;
      const n = Math.hypot(x, y);
      w.step(1 / 60, n > 1e-3 ? { x: x / Math.max(1, n), y: y / Math.max(1, n) } : { x: 0, y: 0 });
      while (w.hero.spare) w.raise((['attack', 'defense'] as const)[w.hero.spare % 2]);
      while (w.hero.points && !blocked(w.hero, 'arma')) w.spend('arma');
      if (c.sides.some((q) => 'do' in q.goal && q.goal.do === 'dash' && w.pending(q))) w.dash();
      if (w.loot.some((i) => i.slot === 'brazos') && !w.gear.length) w.wear(w.loot.slice(0, 1));
      if (w.near?.kind === 'host' && !w.danger) { const set = outfit([...bag, ...w.loot]); if (set.length > 1) w.wear(set); }
      if (w.charge >= w.chargeNeed && foes.length > 3 && w.useSpecial()) w.releaseSpecial();
      const it = w.near, to = w.task;
      if (it && (it.kind === 'exit' || it.kind === 'host' || it.kind === 'find' || it.kind === 'animal' || it.kind === 'barn' || it.kind === 'spot' || (it.kind === 'fire' && to?.kind === 'rest' && w.onSite) || (it.kind === 'gate' && to?.kind === 'exit' && to.to === it.to) || (it.kind === 'villager' && w.mark(it.who) === '!'))) { if (it.kind === 'spot' && to?.kind === 'search' && to.order) { const p = to.spots[to.order[w.run.seen.length]]; if (it.spot === p) w.interact(); } else w.interact(); }
      let go = w.events.some((e) => e.t === 'travel');
      for (const e of w.events) if (e.t === 'need') want = e.who;
      const hi = c.party && w.canSwap && !w.events.length ? c.sides.flatMap((q) => ('greet' in q.goal && w.pending(q) ? q.goal.greet : [])).find((m) => it?.kind === 'villager' && it.who.id === m.who && !w.run.found.some((f) => f.endsWith(`:${m.who}`)) && m.needs !== w.element) : undefined;
      if (hi) want = hi.needs;
      listen(w);
      if (want && w.swap(want)) { names.add(want); want = undefined; go = true; }
      if (go) reload();
      t += 1 / 60;
      if (w.state === 'dead') { if (++deaths > 12) break; reload(); }
    }
    return { done: w.run.done, step: w.run.step, t: Math.round(t), level: w.level, kills: kills + w.kills, deaths, log: log.join(' '), low: low.map((v) => Math.round(v * 100)).join(' '), at: [w.zone.id, Math.round(w.x), Math.round(w.y)], who: [...names].join(), sides: Object.keys(w.run.sides).length, team: Object.entries(team).map(([e, h]) => `${e}${h!.level}`).join(' ') };
  };
  it.each([...Object.keys(CHAPTERS).map((id) => [id, 1] as const), ['prologo_tierra', 2] as const])('se termina de principio a fin (%s, %i)', (id, seed) => {
    const r = auto(CHAPTERS[id], seed);
    if (process.env.RITMO) console.log(JSON.stringify(r));
    expect(r.done, JSON.stringify(r)).toBe(true);
    const nth = LATER.indexOf(CHAPTERS[id]), [lo, hi] = nth < 0 ? [15, 18] : [18 + 5 * nth, 25 + 6 * nth];
    expect(r.level).toBeGreaterThanOrEqual(lo);
    expect(r.level).toBeLessThan(hi);
  }, 90000);
});

describe('historia: personajes con candado', () => {
  it('quien empieza de cero tiene cuatro; quien ya jugaba conserva a todos', () => {
    expect(opened(sanitize(null))).toEqual(['tierra', 'agua', 'fuego', 'viento']);
    expect(opened(sanitize({ player: 'Ana', coins: 10 }))).toEqual(ROSTER);
    expect(opened(sanitize({ unlocked: ['hielo', 'nadie'] }))).toEqual(['tierra', 'agua', 'fuego', 'viento', 'hielo']);
    expect(visible(sanitize(null))).not.toContain('astral');
    expect(visible(sanitize(null))).toContain('oscuridad');
    expect([...ROSTER].sort()).toEqual([...ELEMENTS].sort());
  });
  it('guardar y volver a leer no cambia el avance ni mezcla los equipos', () => {
    const d = sanitize({ coins: 5, story: { heroes: { tierra: { level: 7, xp: 3 } }, gear: { items: [{ id: 1, slot: 'arma', family: 'guardian', rarity: 1, who: 'tierra' }], equipped: { tierra: { arma: 1 } } } } });
    expect(sanitize(JSON.parse(JSON.stringify(d)))).toEqual(d);
    expect(d.items.length).toBe(0);
    expect(d.story.gear.equipped.tierra.arma).toBe(1);
  });
});

describe('historia: capítulo 1', () => {
  const c = CHAPTERS.capitulo_1, lv = (e: Element, n = 15) => joinAt(e, n);
  const go = (step: number, zone: string, hero: Element = 'tierra') => { const w = start(lv(hero), { ...newRun(), step, zone, hero }, 3, c); w.events.length = 0; return w; };
  it('se abre al completar los cuatro prólogos, no antes', () => {
    const done = Object.fromEntries(PROLOGUES.map((p) => [p.id, { ...newRun(), done: true }]));
    expect(ready(done)).toBe(true);
    for (const p of PROLOGUES) expect(ready({ ...done, [p.id]: newRun() })).toBe(false);
    expect(ready({})).toBe(false);
  });
  it('se juega con los cuatro, y desde que Hielo se une, con cinco', () => {
    const join = c.steps.findIndex((s) => s.joins === 'hielo');
    expect(partyOf(c, join)).toEqual(['tierra', 'agua', 'fuego', 'viento']);
    expect(partyOf(c, join + 1)).toContain('hielo');
  });
  it('cambiar de personaje conserva el sitio, y no se puede en pleno combate', () => {
    const w = go(2, 'encrucijada');
    w.x = 120; w.y = 330;
    expect(w.mates.map((m) => m.who)).toEqual(['agua', 'fuego', 'viento']);
    expect(w.swap('fuego')).toBe(true);
    const n = new StoryWorld(c, lv('fuego'), w.run, [], seeded(1));
    expect([n.element, n.x, n.y]).toEqual(['fuego', 120, 330]);
    const f = go(0, 'encrucijada'); f.x = 0; f.y = 90;
    expect(f.canSwap).toBe(false);
    for (let i = 0; i < 240; i++) { f.step(1 / 60, { x: 0, y: 0 }); f.events.length = 0; }
    expect(f.swap('agua')).toBe(false);
  });
  it('cada avería la arregla quien toca; con otro se pide el cambio', () => {
    const s = c.steps[2] as Extract<Chapter['steps'][number], { kind: 'search' }>, p = s.spots[0];
    const use = (e: Element) => { const w = go(2, 'encrucijada', e); w.x = p.x; w.y = p.y; w.near = { kind: 'spot', label: p.label, spot: p }; w.interact(); const asked = w.events.find((x) => x.t === 'need'); for (let i = 0; i < 90; i++) { w.step(1 / 60, { x: 0, y: 0 }); listen(w); } return [asked, w.run.seen.length]; };
    expect(use('tierra')).toEqual([{ t: 'need', who: 'agua' }, 0]);
    expect(use('agua')).toEqual([undefined, 1]);
  });
  it('quien no pelea aprende la mitad y nunca adelanta; quien llega trae el nivel del grupo', () => {
    const h = lv('agua');
    expect(gain('agua', h, 100).xp).toBe(h.xp + 100);
    expect(gain('agua', h, storyXp(15), 99).level).toBe(16);
    expect(gain('agua', h, 1e9, 17).level).toBe(17);
    expect(lv('hielo', 17).level).toBe(17);
    expect(gain('agua', h, -50)).toEqual(h);
  });
  it('el rayo avisa: quien se aparta no recibe daño, y quien se queda sí', () => {
    const s = c.steps.findIndex((x) => x.kind === 'search' && x.bolts);
    const run = (dodge: boolean) => {
      const w = go(s, 'llanura'); w.x = 900; w.y = 0; w.enemies.length = 0; const full = w.hp; w.bolts.push({ x: 900, y: 0, t: BOLT.warn });
      for (let i = 0; i < 60 * BOLT.warn + 6; i++) { w.enemies.length = 0; w.step(1 / 60, dodge ? { x: 0, y: -1 } : { x: 0, y: 0 }); w.bolts.length = Math.min(1, w.bolts.length); }
      return w.hp < full;
    };
    expect(run(false)).toBe(true);
    expect(run(true)).toBe(false);
  });
  it('mientras despiertas un pararrayos, los rayos no te hieren ni te buscan', () => {
    const s = c.steps.findIndex((x) => x.kind === 'search' && x.bolts), w = go(s, 'llanura'), p = w.spotsLeft()[0];
    w.x = p.x; w.y = p.y; w.enemies.length = 0; w.step(1 / 60, { x: 0, y: 0 }); const full = w.hp;
    w.interact(); w.bolts = [{ x: w.x, y: w.y, t: 0.4 }];
    for (let i = 0; i < 50; i++) { w.enemies.length = 0; w.step(1 / 60, { x: 0, y: 0 }); }
    expect(w.hp).toBe(full);
    expect(w.bolts.filter((b) => b.t > 0)).toHaveLength(0);
  });
  it('al Minotauro no le hacen nada los golpes; solo cuentan los pilares que embiste', () => {
    const i = c.steps.findIndex((s) => s.kind === 'lure'), s = c.steps[i] as Extract<Chapter['steps'][number], { kind: 'lure' }>, w = go(i, 'laberinto');
    w.x = s.at.x - 380; w.y = s.at.y;
    for (let k = 0; k < 60 && !w.bull; k++) { w.step(1 / 60, { x: 0, y: 0 }); listen(w); }
    expect(w.bull).toBeTruthy();
    (w as unknown as { hurt: (e: unknown, n: number) => void }).hurt(w.bull!.e, 1e15);
    expect(w.enemies).toContain(w.bull!.e);
    const near = s.pillars[0];
    for (let k = 0; k < 60 * (CHARGE.aim + 4) && !w.run.count; k++) { const b = w.bull!.e, d = Math.hypot(near.x - b.x, near.y - b.y) || 1; w.x = near.x + ((near.x - b.x) / d) * 150; w.y = near.y + ((near.y - b.y) / d) * 150; w.hp = w.stats.maxHp; w.step(1 / 60, { x: 0, y: 0 }); listen(w); }
    expect(w.run.count).toBe(1);
    expect(w.run.step).toBe(i);
  });
  it('en los capítulos, cada jefe pone antes una prueba que da un conjunto completo', () => {
    for (const k of LATER) k.steps.forEach((s, i) => { if (s.kind === 'boss') { const p = k.steps[i - 1]; expect(p.kind === 'waves' && p.host?.type, k.id).toBe(s.type); } });
  });
  it('el Minotauro explica su regla, deja equipo y no pelea hasta que se acepta', () => {
    const i = c.steps.findIndex((s) => s.kind === 'waves' && s.host), s = c.steps[i] as Extract<Chapter['steps'][number], { kind: 'waves' }>, w = go(i, 'laberinto', 'hielo');
    w.x = s.at.x; w.y = s.at.y;
    w.step(1 / 60, { x: 0, y: 0 });
    expect(w.events.some((e) => e.t === 'talk')).toBe(true);
    expect(w.danger).toBe(false);
    for (let k = 0; k < 60 * 60 && w.run.step === i; k++) { w.hp = w.stats.maxHp; w.step(1 / 60, { x: 0, y: 0 }); if (k % 90 === 89) for (const e of [...w.enemies]) (w as unknown as { hurt: (e: unknown, n: number) => void }).hurt(e, 1e9); listen(w); }
    expect(w.run.step).toBe(i + 1);
    for (let k = 0; k < 300; k++) { w.step(1 / 60, { x: 0, y: 0 }); listen(w); }
    expect(new Set(w.loot.filter((g) => g.rarity === 1).map((g) => g.slot)).size).toBe(6);
    expect(w.boss).toBeUndefined();
    w.x = s.host!.at.x - 70; w.y = s.host!.at.y;
    for (let k = 0; k < 3; k++) { w.enemies.length = 0; w.step(1 / 60, { x: 0, y: 0 }); listen(w); }
    expect(w.near?.kind).toBe('host');
    w.interact(); w.step(1 / 60, { x: 0, y: 0 });
    expect(w.boss?.type.id).toBe('minotauro');
  });
  it('la hoguera trae la noche, y al terminar de hablar amanece', () => {
    const i = c.steps.findIndex((s) => s.kind === 'rest'), s = c.steps[i] as Extract<Chapter['steps'][number], { kind: 'rest' }>, w = go(i, 'llanura'), f = w.zone.fires[s.fire];
    w.x = f.x; w.y = f.y + 60; w.near = { kind: 'fire', n: s.fire } as NonNullable<StoryWorld['near']>; w.interact();
    expect(w.hour).toBeCloseTo(21.5, 1);
    listen(w);
    expect(w.hour).toBeCloseTo(7, 1);
    expect(w.run.step).toBe(i + 1);
  });
});

describe('historia: capítulo 2', () => {
  const c = CHAPTERS.capitulo_2, still = { x: 0, y: 0 }, town = c.steps.findIndex((s) => s.zone === 'umbria');
  const go = (kind: string, hero: Element = 'tierra', more: Partial<ReturnType<typeof newRun>> = {}, skip = town) => { const step = c.steps.findIndex((s, i) => s.kind === kind && i >= skip), w = start(joinAt(hero, 22), { ...newRun(), step, zone: c.steps[step].zone ?? 'umbria', hero, ...more }, 3, c); w.events.length = 0; return w; };
  type Of<K> = Extract<Chapter['steps'][number], { kind: K }>;
  const wipe = (w: StoryWorld) => { for (const e of [...w.enemies]) (w as unknown as { hurt: (e: unknown, n: number) => void }).hurt(e, 1e12); };
  it('se abre al terminar el capítulo 1, y Flora se une a mitad de camino', () => {
    const done = Object.fromEntries(PROLOGUES.map((p) => [p.id, { ...newRun(), done: true }]));
    expect(isReady(CHAPTERS.capitulo_1, done)).toBe(true);
    expect(isReady(c, done)).toBe(false);
    expect(isReady(c, { ...done, capitulo_1: { ...newRun(), done: true } })).toBe(true);
    // Repetir el capítulo 1 no vuelve a cerrar el 2.
    expect(isReady(c, { capitulo_1: { ...newRun(true) } })).toBe(true);
    const join = c.steps.findIndex((s) => s.joins === 'flora');
    expect(partyOf(c, join)).not.toContain('flora');
    expect(partyOf(c, join + 1)).toContain('flora');
  });
  it('el viaje empieza en la garganta y llega a Umbría pasando por el río y el bosque', () => {
    expect(c.steps.map((s) => s.zone).filter((z, i, a) => z !== a[i - 1]).slice(0, 4)).toEqual(['garganta', 'ribera', 'viejo', 'umbria']);
    expect(c.zones[0].id).toBe('garganta');
  });
  it('quien corre no es alcanzado por la roca; quien se para, sí, pero puede seguir', () => {
    const flee = (run: boolean) => { const w = go('flee', 'tierra', {}, 0); w.x = 230; w.y = 50; let hits = 0; for (let i = 0; i < 60 * 5; i++) { w.rubble.length = 0; w.step(1 / 60, run ? { x: 1, y: 0 } : still); hits += w.events.filter((e) => e.t === 'fail').length; w.events.length = 0; } return [hits, w.hp] as const; };
    expect(flee(true)[0]).toBe(0);
    const [hits, hp] = flee(false); expect(hits).toBeGreaterThan(0); expect(hp).toBeGreaterThan(0);
  });
  it('las piedras que caen y la manada avisan: quien se aparta no recibe daño', () => {
    const rock = (away: boolean) => { const w = go('flee', 'tierra', {}, 0); w.x = 900; w.y = 50; const full = w.hp; w.rubble = [{ x: 900, y: 50, t: ROCK.warn }]; for (let i = 0; i < 60 * ROCK.warn + 4; i++) { w.rock = undefined; w.step(1 / 60, away ? { x: 1, y: 0 } : still); } return w.hp < full; };
    expect(rock(false)).toBe(true); expect(rock(true)).toBe(false);
    const herd = (away: boolean) => { const w = go('herd', 'tierra', {}, 0), s = w.task as Of<'herd'>; w.x = s.from + 300; w.y = 0; const full = w.hp; w.runs = [{ y: 0, t: PACK.warn, x: w.x + PACK.ahead, seed: 0 }]; for (let i = 0; i < 60 * 4; i++) { w.runs.length = 1; w.enemies.length = 0; w.step(1 / 60, away && Math.abs(w.y) < 90 ? { x: 0, y: 1 } : still); w.events.length = 0; } return w.hp < full; };
    expect(herd(false)).toBe(true); expect(herd(true)).toBe(false);
  });
  it('el río no se cruza hasta congelarlo', () => {
    const w = go('search', 'hielo', { zone: 'ribera' }, c.steps.findIndex((s) => s.zone === 'ribera')), s = w.task as Of<'search'>;
    expect(w.map.pushOut(1320, 40, 12)).toBeTruthy();
    w.x = s.spots[0].x; w.y = s.spots[0].y; w.step(1 / 60, still); w.interact();
    for (let i = 0; i < 300 && !w.run.count; i++) { listen(w); w.step(1 / 60, still); }
    expect(w.map.pushOut(1320, 40, 12)).toBeFalsy(); expect(w.map.pushOut(1320, 400, 12)).toBeTruthy(); expect(w.map.pushOut(2520, 40, 12)).toBeTruthy();
  });
  it('un muro hecho de piezas pegadas no se atraviesa por las juntas', () => {
    const last = c.steps.length - 1;
    for (let y = -640; y < -160; y += 7) for (const turn of [0, 0.5, -0.5]) {
      const w = start(joinAt('tierra', 28), { ...newRun(), step: last, zone: 'nido', hero: 'tierra' }, 3, c); w.x = 4380; w.y = y;
      for (let i = 0; i < 45; i++) { w.events.length = 0; w.step(1 / 60, { x: Math.cos(turn), y: Math.sin(turn) }); }
      expect(w.x, `desde ${y}`).toBeLessThan(4440);
    }
  });
  it('las raíces avisan: quien se aparta no recibe daño, y acercarse tres veces convence a la Guardiana', () => {
    const hit = (dodge: boolean) => { const w = go('parley'); w.x = 700; w.y = -60; const full = w.hp; w.roots = [{ x: 700, y: -46, t: ROOT.warn }]; for (let i = 0; i < 60 * ROOT.warn + 4; i++) { w.enemies.length = 0; w.roots.length = Math.min(1, w.roots.length); w.step(1 / 60, dodge ? { x: 0, y: 1 } : still); } return w.hp < full; };
    expect(hit(false)).toBe(true); expect(hit(true)).toBe(false);
    const w = go('parley'), s = w.task as Of<'parley'>, step = w.run.step;
    for (const p of s.stands) { expect(w.villagers.filter((v) => v.look === 'h_flora').map((v) => v.x)).toEqual([p.at.x]); w.x = p.at.x - 80; w.y = p.at.y; w.step(1 / 60, still); listen(w); }
    expect(w.run.step).toBe(step + 1);
  });
  it('la savia gotea, un golpe derrama una parte y solo riega quien llega con algo', () => {
    const w = go('search', 'agua', {}, town + 5), s = w.task as Of<'search'>, near = (p: { x: number; y: number }) => { w.x = p.x; w.y = p.y - 30; w.enemies.length = 0; w.step(1 / 60, still); w.events = w.events.filter((e) => e.t === 'talk'); };
    near(s.spots[0]); expect(w.near?.kind === 'spot' && w.near.label).not.toBe('Regar las raíces');
    near(s.carry!); w.interact(); expect(w.sap).toBe(s.carry!.secs);
    (w as unknown as { hurtPlayer: (n: number, f: unknown) => void }).hurtPlayer(200, { x: 0, y: 0 });
    expect(w.sap).toBeLessThan(s.carry!.secs * 0.8);
    near(s.spots[0]); w.interact(); listen(w);
    expect([w.run.count, w.sap]).toEqual([1, 0]);
    near(s.carry!); w.interact(); w.events.length = 0;
    for (let i = 0; i < 60 * (s.carry!.secs + 1); i++) { w.enemies.length = 0; w.hp = w.stats.maxHp; w.step(1 / 60, still); }
    expect(w.sap).toBe(0); expect(w.events.some((e) => e.t === 'fail')).toBe(true); expect(w.run.count).toBe(1);
  });
  it('los nidos no se mueven, sueltan crías y dejan de hacerlo al romperse', () => {
    const w = go('nests'), s = w.task as Of<'nests'>, step = w.run.step;
    w.x = s.eggs[0].x - 300; w.y = s.eggs[0].y;
    for (let i = 0; i < 60 * 9; i++) { w.hp = 1e6; w.step(1 / 60, still); }
    const nest = [...w.brood.keys()].find((e) => w.brood.get(e)!.i === 0)!;
    expect([nest.x, nest.y]).toEqual([s.eggs[0].x, s.eggs[0].y]);
    expect(w.enemies.filter((e) => !w.brood.has(e)).length).toBeGreaterThan(1);
    for (const p of s.eggs) { w.x = p.x - 200; w.y = p.y; w.step(1 / 60, still); listen(w); wipe(w); w.step(1 / 60, still); listen(w); }
    expect(w.run.step).toBe(step + 1);
  });
  it('del claro se sale siguiendo a las mariposas; equivocarse devuelve al principio y trae monstruos', () => {
    const w = go('lost'), s = w.task as Of<'lost'>, step = w.run.step, d = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] };
    const leave = (way: keyof typeof d) => { const [a, b] = d[way]; w.x = s.at.x; w.y = s.at.y; w.step(1 / 60, still); w.x = s.at.x + a * (s.half.x - 10); w.y = s.at.y + b * (s.half.y - 10); w.step(1 / 60, still); listen(w); };
    expect(w.map.pushOut(s.at.x + s.half.x + 30, s.at.y, 10)).toBeTruthy();
    leave(s.route[0]); leave(s.route[1]); expect(w.run.count).toBe(2);
    // Aparece dentro, por el lado contrario.
    expect(Math.abs(w.x - s.at.x)).toBeLessThan(s.half.x - 24);
    leave('o'); expect(w.run.count).toBe(0); expect(w.enemies.length).toBeGreaterThanOrEqual(s.foes.n);
    for (const way of s.route) leave(way);
    expect(w.run.step).toBe(step + 1);
    expect(w.map.pushOut(s.at.x + s.half.x + 30, s.at.y, 10)).toBeFalsy();
  });
  it('un hilo flojo se cruza sin más; uno tenso llama a las arañas', () => {
    const cross = (taut: boolean) => { const w = go('search', 'flora', {}, town + 15), s = w.task as Of<'search'>, [a] = s.threads![0]; w.x = a.x - 6; w.y = 0; for (let i = 0; i < 60 * SILK.every * 2 && !(taut ? w.silk(0) === 1 : w.silk(0) === 0); i++) w.step(1 / 60, still); w.enemies.length = 0; w.x = a.x - 2; w.step(1 / 60, still); w.x = a.x + 6; w.step(1 / 60, still); return w.enemies.length; };
    expect(cross(false)).toBe(0); expect(cross(true)).toBeGreaterThan(3);
  });
  it('cada prueba da un conjunto completo, y el segundo es mejor', () => {
    const gift = (skip: number) => { const w = go('waves', 'flora', {}, skip), s = w.task as Of<'waves'>, step = w.run.step; w.x = s.at.x; w.y = s.at.y; for (let k = 0; k < 60 * 70 && w.run.step === step; k++) { w.hp = w.stats.maxHp; w.step(1 / 60, still); if (k % 60 === 59) wipe(w); listen(w); } for (let k = 0; k < 300; k++) { w.step(1 / 60, still); listen(w); } return [s.host!.gift!, new Set(w.loot.filter((i) => i.family === s.host!.gift!.family && i.rarity === s.host!.gift!.rarity).map((i) => i.slot)).size] as const; };
    const [a, n] = gift(town), [b, m] = gift(town + 12);
    expect([n, m]).toEqual([6, 6]); expect(b.rarity).toBeGreaterThan(a.rarity);
  });
});

describe('historia: grupo y botín', () => {
  const c = CHAPTERS.capitulo_2, last = c.steps.length - 1;
  it('los cofres siguen en el suelo al cambiar de personaje y al guardar, y se recogen al dejar la zona', () => {
    const run = { ...newRun(true, c.v), step: 3, zone: c.steps[3].zone ?? c.zones[0].id }, w = new StoryWorld(c, joinAt('tierra', 20), run, [], seeded(1));
    w.events.length = 0;
    const item = { slot: 'arma', family: 'arcano', rarity: 2 } as const;
    w.pickups.push({ kind: 'equipo', value: 0, x: w.x + 400, y: w.y, pulled: false, speed: 0, item, fromBoss: true }, { kind: 'moneda', value: 7, x: w.x + 400, y: w.y, pulled: false, speed: 0 });
    const coins = w.coins;
    expect(w.swap('agua')).toBe(true);
    expect(w.coins).toBe(coins + 7);
    w.stow();
    const saved = sanitizeStory(JSON.parse(JSON.stringify({ rules: STORY_RULES, heroes: {}, runs: { capitulo_2: w.run } }))).runs.capitulo_2, n = new StoryWorld(c, joinAt('agua', 20), saved, [], seeded(1));
    expect(n.element).toBe('agua');
    expect(n.pickups.filter((p) => p.item).map((p) => p.item)).toEqual([item]);
    expect(w.loot).toEqual([]);
    // Al marcharse nada se queda atrás.
    n.run.zone = c.zones.find((z) => z.id !== n.zone.id)!.id;
    n.stow();
    expect(n.loot).toEqual([item]);
    expect(n.run.ground).toEqual([]);
    // Lo guardado a mano no cuela piezas imposibles.
    expect(sanitizeStory({ rules: STORY_RULES, runs: { x: { ground: [{ kind: 'equipo', x: 1, y: 1, value: 0, item: { slot: 'arma', family: 'chronos', rarity: 6 } }, { kind: 'equipo', x: 1, y: 1, value: 0 }, 4] } } }).runs.x.ground).toEqual([]);
    expect(last).toBeGreaterThan(3);
  });
  it('cada recluta llega con un conjunto normal completo, una sola vez, y quien ya lleva algo no cambia', () => {
    const bare = sanitize({}), d = outfit(bare, ['tierra', 'hielo']), all = { ...d, ...d.story.gear };
    for (const e of ['tierra', 'hielo'] as const) { expect(wornBy(all, e)).toHaveLength(8); expect(new Set(wornBy(all, e).map((i) => `${i.family}${i.rarity}`)).size).toBe(1); }
    expect(outfit(d, ['tierra', 'hielo'])).toBe(d);
    expect(sanitize(JSON.parse(JSON.stringify(d))).story.kits.sort()).toEqual(['hielo', 'tierra']);
    const own = structuredClone(bare); own.story.gear.items = [{ id: 1, slot: 'arma', family: 'cazador', rarity: 3, who: 'agua', n: 1 }];
    own.story.gear.equipped = equip({ ...own, ...own.story.gear }, 'agua', 1).equipped;
    const kept = outfit(own, ['agua']);
    expect(ownedBy({ ...kept, ...kept.story.gear }, 'agua')).toHaveLength(1);
  });
  it('quien venció a la Hidra recupera una vez los cofres que se perdían', () => {
    const d = sanitize({}); d.story.runs.capitulo_2 = { ...newRun(true, c.v), done: true };
    const n = outfit(d, ['tierra', 'flora']), rare = (x: typeof n) => ownedBy({ ...x, ...x.story.gear }, 'flora').filter((i) => i.rarity === 2).length;
    expect(rare(n)).toBe(3);
    expect(rare(outfit(n, ['tierra', 'flora']))).toBe(3);
    expect(rare(outfit(sanitize({}), ['flora']))).toBe(0);
  });
  it('el poder sube con el nivel, los atributos y las habilidades', () => {
    for (const e of ELEMENTS) {
      const a = joinAt(e, 10), b = joinAt(e, 20), p = (h: StoryHero) => power(storyStats(e, h), h);
      expect(p(b)).toBeGreaterThan(p(a));
      expect(p({ ...a, arma: 5 })).toBeGreaterThan(p(a));
      expect(p({ ...a, stats: { attack: 9 } })).toBeGreaterThan(p(a));
    }
  });
});
