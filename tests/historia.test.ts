import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { CHAPTERS } from '../src/story/chapters';
import { ALBORADA } from '../src/story/alborada';
import { StoryWorld } from '../src/story/world';
import { PAID, STORY_RULES, blocked, levelUp, newHero, newRun, sanitizeStory, skillsOf, upgrade } from '../src/story/progress';
import { artKeys } from '../src/render/story-art';
import { PIECES } from '../src/story/pieces';
import { everyone, type Chapter } from '../src/story/types';
import { seeded } from './bot';
import { sanitize } from '../src/core/save';
import { ELEMENTS } from '../src/data/characters';
import { ROSTER, opened, visible } from '../src/story/roster';

const start = (hero = newHero(), run = newRun(), seed = 1, c: Chapter = ALBORADA) => new StoryWorld(c, hero, run, [], seeded(seed));
/** Atiende los diálogos y lo que dejan pendiente. */
const listen = (w: StoryWorld) => { let n = 0; while (w.events.length && n++ < 50) { const e = w.events.shift()!; if (e.t === 'forge' || e.t === 'fish') e.then(true); else if (e.t === 'talk') e.then?.(Math.max(0, (e.choices ?? []).findIndex((o) => o.ok !== false))); } };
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
        if ('to' in q.goal) expect(ids.has(q.goal.to)).toBe(true); else expect(q.thanks.length).toBeGreaterThan(0);
      }
      // Lo que se enciende, se quema o vuela apunta a un sitio que existe.
      for (const z of c.zones) for (const a of z.structures) {
        const at = a.gone ?? a.lit; if (at && at[1] < 99) { const s = c.steps[at[0]]; expect(s.kind === 'search' && s.zone === z.id || s.kind === 'search' && !s.zone, `${c.id} ${a.art} ${at}`).toBe(true); if (s.kind === 'search') expect(Math.hypot(s.spots[at[1]].x - a.x, s.spots[at[1]].y - a.y), `${c.id} ${a.art} ${at}`).toBeLessThan(170); }
        if (a.glow) { const q = c.sides.find((x) => x.id === a.glow![0])!; if (!('spots' in q.goal)) throw new Error(q.id); const p = q.goal.spots[a.glow[1]]; expect(Math.hypot(p.x - a.x, p.y - a.y)).toBeLessThan(80); }
      }
      for (const s of c.steps) if (s.kind === 'bounty') for (const id of s.camps) expect(c.zones.find((z) => z.id === s.zone)!.camps.find((x) => x.id === id)?.elite, id).toBeTruthy();
      for (const z of c.zones) for (const a of [...z.structures, ...z.animals]) { expect(PIECES[a.art], a.art).toBeTruthy(); expect(artKeys.includes(a.art) || existsSync(`assets/historia/${a.art}.webp`), a.art).toBe(true); }
      for (const v of people) expect(existsSync(`assets/historia/habitantes/${v.look}.webp`), v.look).toBe(true);
      for (const z of c.zones) for (const f of z.finds) expect(PIECES[f.art ?? f.item], f.item).toBeTruthy();
      const all = [...c.intro, ...c.outro, ...Object.values(c.lessons).flat(), ...c.steps.flatMap((s) => [...(s.after ?? []), ...(s.kind === 'talk' || s.kind === 'boss' ? s.lines : s.kind === 'search' ? [...(s.wrong ?? []), ...s.spots.flatMap((p) => p.lines)] : s.kind === 'choice' ? [...s.lines, ...s.options.flatMap((o) => o.lines)] : [])]), ...c.sides.flatMap((q) => [...q.ask, ...q.wait, ...q.thanks, ...('to' in q.goal ? q.goal.hand : 'spots' in q.goal ? q.goal.spots.flatMap((p) => p.lines) : 'clues' in q.goal ? [...q.goal.ask, ...q.goal.clues.flatMap((x) => x.lines), ...q.goal.options.flatMap((o) => o.lines)] : [])]), ...people.flatMap((v) => v.idle)];
      for (const [who, text] of all) { expect(who === 'voz' || who === 'heroe' || ids.has(who)).toBe(true); expect(text.length).toBeLessThan(170); }
    }
  });
  it('se puede llegar andando a cada habitante, hoguera, objeto, pista y paso', () => {
    for (const c of Object.values(CHAPTERS)) for (const z of c.zones) {
      const w = start(newHero(), { ...newRun(), zone: z.id, step: 99 }, 1, c);
      const open = (x: number, y: number) => !w.map.pushOut(x, y, 14), S = 24, seen = new Set<string>(), q = [[Math.round(w.x / S), Math.round((w.y + 30) / S)]];
      while (q.length) { const [a, b] = q.pop()!, k = `${a},${b}`; if (seen.has(k) || !open(a * S, b * S)) continue; seen.add(k); q.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); }
      const cells = [...seen].map((k) => k.split(',').map((n) => +n * S));
      const near = (p: { x: number; y: number }) => cells.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 70);
      const spots = c.steps.flatMap((s) => ((s.zone ?? c.zones[0].id) !== z.id ? [] : s.kind === 'search' || s.kind === 'chase' ? s.spots : s.kind === 'escort' ? [s.at, ...s.ambush.map((a) => a.at)] : s.kind === 'rift' ? [s.at, ...(s.hops ?? [])] : s.kind === 'hold' ? [s.at, ...s.from] : 'at' in s ? [s.at] : [])), extra = c.sides.flatMap((q) => (!z.villagers.some((v) => v.id === q.from) ? [] : 'spots' in q.goal ? q.goal.spots : 'rings' in q.goal ? q.goal.rings : 'flock' in q.goal ? q.goal.flock.at : []));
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
    const all = Object.values(CHAPTERS);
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
    const all = Object.values(CHAPTERS), shape = all.map((c) => c.steps.map((s) => s.kind).join(' '));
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
    const none = { rules: STORY_RULES, heroes: {}, runs: {} };
    expect(sanitizeStory(undefined)).toEqual(none);
    expect(sanitizeStory({ heroes: { tierra: { level: 7 } } })).toEqual(none);
  });

  /** Juega el prólogo solo: ayuda a los vecinos, sigue la flecha por los caminos despejados y pelea. */
  const auto = (c: Chapter, seed: number) => {
    let w = start(newHero(), newRun(), seed, c), t = 0, deaths = 0, kills = 0, field = new Map<number, number>(), aim = '', bag: StoryWorld['loot'] = [];
    const S = 22, key = (a: number, b: number) => a * 10000 + b, log: string[] = [];
    const flow = (g: { x: number; y: number }) => {
      field = new Map(); let ring = [[Math.round(g.x / S), Math.round((g.y + 40) / S)]], d = 0;
      while (ring.length && d < 400) { const next: number[][] = []; for (const [a, b] of ring) { const k = key(a, b); if (field.has(k) || (d > 2 && w.map.pushOut(a * S, b * S, 16))) continue; field.set(k, d); next.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]); } ring = next; d++; }
    };
    let step = -1;
    const reload = () => { bag = [...bag, ...w.loot]; kills += w.kills; w = new StoryWorld(c, { ...w.hero }, w.run, bag.filter((i) => i.slot === 'brazos').slice(0, 1), seeded(seed + Math.round(t))); aim = ''; };
    listen(w);
    while (!w.run.done && t < 3000) {
      if (w.run.step !== step) { step = w.run.step; log.push(`${step}:${Math.round(t)}s/n${w.level}`); }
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
      const n = Math.hypot(x, y);
      w.step(1 / 60, n > 1e-3 ? { x: x / Math.max(1, n), y: y / Math.max(1, n) } : { x: 0, y: 0 });
      while (w.hero.spare) w.raise((['attack', 'defense'] as const)[w.hero.spare % 2]);
      while (w.hero.points && !blocked(w.hero, 'arma')) w.spend('arma');
      if (c.sides.some((q) => 'do' in q.goal && q.goal.do === 'dash' && w.pending(q))) w.dash();
      if (w.loot.some((i) => i.slot === 'brazos') && !w.gear.length) w.wear(w.loot.slice(0, 1));
      if (w.charge >= w.chargeNeed && foes.length > 3 && w.useSpecial()) w.releaseSpecial();
      const it = w.near, to = w.task;
      if (it && (it.kind === 'exit' || it.kind === 'find' || it.kind === 'animal' || it.kind === 'barn' || it.kind === 'spot' || (it.kind === 'gate' && to?.kind === 'exit' && to.to === it.to) || (it.kind === 'villager' && w.mark(it.who) === '!'))) { if (it.kind === 'spot' && to?.kind === 'search' && to.order) { const p = to.spots[to.order[w.run.seen.length]]; if (it.spot === p) w.interact(); } else w.interact(); }
      const go = w.events.some((e) => e.t === 'travel');
      listen(w);
      if (go) reload();
      t += 1 / 60;
      if (w.state === 'dead') { if (++deaths > 12) break; reload(); }
    }
    return { done: w.run.done, step: w.run.step, t: Math.round(t), level: w.level, kills: kills + w.kills, deaths, log: log.join(' '), at: [w.zone.id, Math.round(w.x), Math.round(w.y)] };
  };
  it.each([...Object.keys(CHAPTERS).map((id) => [id, 1] as const), ['prologo_tierra', 2] as const])('se termina de principio a fin (%s, %i)', (id, seed) => {
    const r = auto(CHAPTERS[id], seed);
    if (process.env.RITMO) console.log(JSON.stringify(r));
    expect(r.done, JSON.stringify(r)).toBe(true);
    expect(r.level).toBeGreaterThanOrEqual(15);
    expect(r.level).toBeLessThan(18);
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
