import { SPECIAL_CARDS, SPECIAL_MAX } from './core/progression';
import * as Phaser from 'phaser';
import { closeBox, quip, say, setDuck, setMood, sfx, shush, soundOf, campfire, placeSound, weatherSound } from './audio/audio';
import { configured, type Cloud } from './cloud/firebase';
import { BACKUP_URL, withBackup } from './core/backup';
import { CloudSync, type Link } from './core/cloud';
import { cardIds } from './core/cards';
import { isBoon } from './core/boons';
import { RARITIES, price, type SetProgress } from './core/gear';
import { RESTOCK_AFTER, addItems, bank, buySupply, canHold, equipAll, heroName, lend, loadSave, ownedBy, STACK_MAX, SUPPLY_MAX, readySets, restock, spendSupply, stackOf, waiting, writeSave, wornBy, unequip, type Lent, type SaveData, type Store, type Supply } from './core/save';
import { World } from './core/world';
import { mixPlan } from './core/waves';
import { CHARACTERS, ELEMENTS, type Element } from './data/characters';
import { assetUrl } from './render/assets';
import { density } from './render/density';
import { SHARP, look, onLook, setGraphics, settings } from './render/quality';
import { GameScene } from './render/scene';
import { STATUS_TEXT, askWhich, showAccount, showErase, showSetup, showSignIn } from './ui/account';
import { showCutIn } from './ui/cutin';
import { askToTurn } from './ui/fullscreen';
import { showGraphics } from './ui/graphics';
import { itemName, rarityColor, setName, showGear } from './ui/gear';
import { showJukebox } from './ui/jukebox';
import { showLab } from './ui/lab';
import { showObjects } from './ui/objects';
import { showShop } from './ui/shop';
import { showStats } from './ui/stats';
import { startLang } from './i18n/idioma';
import { isTouch, joystick } from './ui/touch';
import * as ui from './ui/ui';
import { CHAPTERS, LATER, PROLOGUES } from './story/chapters';
import { showBells, showJoin, showParty } from './ui/grupo';
import { SHARE, gain, joinAt, storyStats } from './story/progress';
import { outfit } from './story/kit';
import { dark } from './story/daylight';
import { showSkills } from './ui/hoja';
import { STORY_MAX, newHero, newRun, stale } from './story/progress';
import { isOpen } from './story/roster';
import { everyone, hostsOf, partyOf, type Villager } from './story/types';
import { StoryWorld } from './story/world';
import { dressHud, gains, notice, showCounter, showEnd, showFallen, showFishing, showForge, showJournal, showModes, showApparition, showPaths, showTalk, tally, updateQuest } from './ui/story';

const local: Store = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
};
// Con `npm run dev` la partida también se copia a un archivo del proyecto.
await startLang();
const store = import.meta.env.DEV
  ? withBackup(local, await fetch(BACKUP_URL, { signal: AbortSignal.timeout(2000) }).then((r) => r.json()).catch(() => null), (b) => {
    fetch(BACKUP_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), keepalive: true }).catch(() => {});
  })
  : local;
const stocked = (d: SaveData) => (d.stock.length ? d : restock(d, Math.random));
let save = stocked(loadSave(store));
let world: World | undefined;
/** Último personaje usado en este dispositivo: es el que sale en la portada. */
const LAST = 'guardianes-ultimo';
let last: Element = 'fuego';
try { const kept = localStorage.getItem(LAST) as Element; if (ELEMENTS.includes(kept)) last = kept; } catch { /* sin almacenamiento: empieza por Fuego */ }
function remember(e: Element): void { last = e; try { localStorage.setItem(LAST, e); } catch { /* dura hasta cerrar */ } }
let banked = { xp: 0, coins: 0, loot: 0 };
let sinceBank = 0;

const scene = new GameScene();

// --- Teclado y palanca táctil ----------------------------------------------------------------

const keys = new Set<string>();
const held = (...codes: string[]) => codes.some((c) => keys.has(c));
const stick = joystick(document.getElementById('game')!, () => !!world && world.state === 'playing' && !scene.paused);
scene.input$ = () => (stick.value.x || stick.value.y ? stick.value : {
  x: Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft')),
  y: Number(held('KeyS', 'ArrowDown')) - Number(held('KeyW', 'ArrowUp')),
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (!world || talking) return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (!e.ctrlKey && !e.metaKey) {
    if (e.code === 'KeyC') toggleStats();
    if (e.code === 'KeyB') toggleGear();
    if (e.code === 'KeyT' && !tale()) toggleObjects();
    if (e.code === 'KeyH') toggleLab();
    if (e.code === 'KeyK') toggleSkills();
    if (e.code === 'KeyJ') toggleJournal();
    if (e.code === 'KeyG') toggleParty();
    // La misma tecla habla con quien esté cerca y, si no hay nadie, usa el imán.
    if (e.code === 'KeyE' && tale()?.near) return act();
    if (e.code === 'KeyF') useSpecial();
    if (e.code === 'Space') dash();
  }
  const supply = ({ KeyQ: 'pocion', KeyE: 'iman', KeyR: 'bomba', KeyX: 'escudo' } as Record<string, Supply>)[e.code];
  if (supply && !e.ctrlKey && !e.metaKey) useSupply(supply);
  const n = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
  if (n && world.state === 'cards' && !scene.paused) choose(world.cards[Number(n[1]) - 1]?.id);
});
addEventListener('keyup', (e) => keys.delete(e.code));
let away = false;
addEventListener('focus', () => { away = false; });
addEventListener('blur', () => {
  away = true;
  keys.clear();
  stick.release();
  if (world?.state === 'playing' && !scene.paused) togglePause();
});
addEventListener('pagehide', () => bankRun());
const upright = askToTurn((blocked) => {
  stick.release();
  if (blocked && world?.state === 'playing' && !scene.paused) togglePause();
});

// --- Partida ----------------------------------------------------------------

/** Guarda solo lo ganado desde la última vez. */
function bankRun(): void {
  if (!world) return;
  if (world instanceof StoryWorld) return bankTale(world);
  // En una prueba el tiempo no cuenta como récord.
  save = bank(save, world.element, world.totalXp - banked.xp, world.coins - banked.coins, trial ? 0 : world.time, world.loot.slice(banked.loot));
  banked = { xp: world.totalXp, coins: world.coins, loot: world.loot.length };
  sinceBank = 0;
  writeSave(store, save);
  sync?.touch(30_000);
}

let starting: World | undefined;
async function play(element: Element): Promise<void> {
  if (starting) return;
  remember(element);
  banked = { xp: 0, coins: 0, loot: 0 };
  shown = undefined;
  before = save.characters[element];
  trial = testing;
  recordBefore = trial ? Infinity : Math.max(60, save.bestTime);
  if (trial) lent[element] ??= lend(save, element);
  const next = starting = new World(element, before.level, Math.random, wornBy(wardrobe(element), element), ownedBy(save, element));
  // La prueba sigue con los niveles de la vez anterior.
  if (trial) { for (const [id, n] of tuned[element]?.levels ?? []) next.tune(id, n); next.specialCards = tuned[element]?.special ?? 0; }
  // En la prueba se ve aunque no esté comprada.
  next.ascends = trial || save.forms.includes(element);
  next.plan = mixPlan(Math.random);
  next.bombs = save.supplies.bomba;
  await Promise.all([scene.prepare(next), ui.warmCards(element, cardIds(element))]);
  starting = undefined;
  world = next;
  scene.start(world);
  ui.showHud(world, { supply: useSupply, objects: toggleObjects, special: useSpecial, dash, stats: toggleStats, gear: toggleGear, lab: toggleLab, pause: togglePause }, trial);
  ui.updateSupplies(save);
  charged = false;
  setMood('partida', element);
  // Si se cambió de ventana mientras cargaba, el combate espera.
  if (away || upright()) togglePause();
  else if (trial) toggleLab();
}

function dash(): void {
  if (!scene.paused) world?.dash();
}

function useSpecial(): void {
  if (!world || scene.paused || !world.useSpecial()) return;
  const mine = world;
  sfx('vineta', { vol: 0.6, key: true });
  say(mine.element);
  showCutIn(mine.element, heroName(save, mine.element), mine.specialLevel, mine.specialCards >= SPECIAL_MAX, () => {
    if (world !== mine) return;
    mine.releaseSpecial();
    // Si se cambió de ventana durante la viñeta, el combate espera.
    if (away || upright()) togglePause();
  });
}

/** Golpe final de un especial que dura, con su propia viñeta. */
const ENCORE: Partial<Record<Element, { art?: string; name: string; japanese: string }>> = {
  oscuridad: { art: 'personajes/oscuridad/especial_demonio', name: 'Danza de garras', japanese: '魔爪乱舞' },
  tiempo: { name: 'Instante infinito', japanese: '無限の刹那' },
};
let rage: World | undefined;
function rampage(mine: World): void {
  const who = mine.element;
  rage = undefined;
  sfx('vineta', { vol: 0.6, key: true });
  say(who, 'danza_');
  showCutIn(who, heroName(save, who), mine.specialLevel, mine.specialCards >= SPECIAL_MAX, () => {
    if (world !== mine) return;
    mine.resume();
    if (away || upright()) togglePause();
  }, ENCORE[who]);
}

function toggleStats(): void {
  if (!world || world.state !== 'playing') return;
  if (scene.paused) return togglePause();
  scene.paused = true;
  showStats(world instanceof StoryWorld ? taleSave(world) : save, world.element, togglePause, world);
}

/** Cambia de equipo sin salir de la partida. */
function toggleGear(): void {
  if (!world || world.state !== 'playing') return;
  if (scene.paused) return togglePause();
  const mine = world;
  bankRun();
  scene.paused = true;
  const had = mine.set;
  const story = mine instanceof StoryWorld ? mine : undefined;
  const back = () => {
    if (trial) return openLab(mine);
    togglePause();
    const now = mine.set;
    if (now?.active && (!had?.active || had.family !== now.family || had.rarity !== now.rarity)) cheer(now, '¡activado!');
  };
  showGear({
    bare: story && ((e) => talePure(story, e)),
    heroes: story?.party,
    get: () => (story ? taleSave(story) : wardrobe(mine.element)),
    set: (d) => {
      if (story) return keepTale(story, d);
      if (trial) { dress(mine, d); return; }
      commit(d);
      mine.wear(wornBy(d, mine.element), ownedBy(save, mine.element));
    },
    back,
  }, mine.element, story && story.party.length > 1 ? () => undefined : undefined, trial ? 'Piezas prestadas para la prueba. Tu inventario no cambia.' : 'La partida está en pausa. Lo que te pongas cuenta desde ya.', trial);
}

// --- Modo de prueba: habilidades y conjuntos a elegir -----------------------------------------

const TRIAL = 'guardianes-elementales:modo-prueba';
/** La web publicada no lo lleva: daría monedas y experiencia gratis. El paso que publica define VITE_WEB. */
const CAN_TEST = !import.meta.env.VITE_WEB;
let testing = CAN_TEST && (() => { try { return localStorage.getItem(TRIAL) === 'si'; } catch { return false; } })();
/** La partida en curso es de prueba. */
let trial = false;
const tuned: Partial<Record<Element, { levels: [string, number][]; special: number }>> = {};
/** Equipo prestado a cada personaje. Vive solo hasta cerrar la página. */
const lent: Partial<Record<Element, Lent>> = {};
const wardrobe = (e: Element): SaveData => (trial && lent[e] ? { ...save, ...lent[e] } : save);
function dress(w: World, { items, equipped, nextId, bag }: SaveData): void {
  lent[w.element] = { items, equipped, nextId, bag };
  w.wear(wornBy(wardrobe(w.element), w.element), ownedBy(save, w.element));
}
function toggleLab(): void {
  if (!trial || !world || world.state !== 'playing') return;
  if (scene.paused) return togglePause();
  openLab(world);
}
function openLab(w: World): void {
  const who = w.element;
  scene.paused = true;
  showLab(w, {
    set: (s) => {
      const d = wardrobe(who), bare = wornBy(d, who).reduce((q, i) => unequip(q, i.id), d);
      if (s === 'mine') lent[who] = lend(save, who);
      dress(w, s === 'mine' ? wardrobe(who) : s ? equipAll(bare, who, ownedBy(bare, who).filter((i) => i.family === s.family && i.rarity === s.rarity).map((i) => i.id)) : bare);
    },
    pieces: () => { scene.paused = false; toggleGear(); },
    close: () => {
      tuned[who] = { levels: [[who, w.mastery + 1], ...w.skills], special: w.specialCards };
      togglePause();
    },
  });
}

function cheer(s: Pick<SetProgress, 'family' | 'rarity'>, what: string): void {
  ui.banner(`${setName(s)}: ${what}`, `#${RARITIES[s.rarity].color.toString(16).padStart(6, '0')}`);
  sfx('nivel', { vol: 0.6, key: true });
  sfx('listo', { vol: 0.7, key: true });
}

function useSupply(s: Supply): void {
  if (!scene.paused) spend(s);
}
/** Usa un objeto y lo descuenta. En la prueba, los que duran toda la partida son prestados. */
function spend(s: Supply): boolean {
  if (!world) return false;
  if (s === 'escudo' && world.boons.has(s)) return world.raiseWard();
  const lentOne = trial && isBoon(s);
  if ((!save.supplies[s] && !lentOne) || !world.useSupply(s)) return false;
  if (!lentOne) save = spendSupply(save, s);
  writeSave(store, save);
  ui.updateSupplies(save);
  return true;
}
function toggleObjects(): void {
  if (!world || world.state !== 'playing') return;
  if (scene.paused) return togglePause();
  scene.paused = true;
  showObjects(world, () => save, { use: spend, close: togglePause }, trial);
}

let before = save.characters.fuego;
let recordBefore = 0;
let charged = false;

/** Guarda ya lo ganado y deja ver la caída antes del resultado. */
let falling: World | undefined;
function fall(): void {
  if (!world || falling === world) return;
  const mine = falling = world;
  bankRun();
  sfx('derrota', { vol: 0.8, key: true });
  setTimeout(() => { if (world === mine) finish(); }, scene.fallMs);
}

function finish(): void {
  if (!world) return;
  if (world instanceof StoryWorld) return leaveTale();
  bankRun();
  const done = world;
  setMood(done.time > recordBefore ? 'victoria' : 'derrota');
  if (done.time >= RESTOCK_AFTER) commit(restock(save, Math.random));
  world = undefined;
  sync?.touch(0);
  ui.updateHud(done);
  ui.showResult(done, heroName(save, done.element), before, save.characters[done.element], () => play(done.element), menu);
}

/** La primera vez que se elige un personaje se le puede poner nombre. */
function pick(e: Element): void {
  if (save.names[e] === undefined) nameHero(e, 'Empezar', () => play(e), () => play(e));
  else play(e);
}

function nameHero(who: Element, submit: string, next: () => void, skipped?: () => void): void {
  const { title } = CHARACTERS[who];
  remember(who);
  const put = (name: string) => commit({ ...save, names: { ...save.names, [who]: name } });
  ui.showNameForm({
    who, title: skipped ? 'Ponle nombre' : 'Cambiar nombre', text: `${title}. Déjalo vacío para usar su nombre original.`,
    label: 'Nombre del personaje', value: save.names[who] ?? '', placeholder: title, submit,
    onDone: (name) => { put(name); next(); },
    skip: skipped ? ['Dejar el original', () => { put(''); skipped(); }] : ['Cancelar', next],
  });
}

function namePlayer(): void {
  const first = !save.player;
  ui.showNameForm({
    title: first ? 'Elemental Warriors: Survivors' : 'Tu nombre', text: first ? sync?.user ? '¿Cómo te llamas?' : '¿Cómo te llamas? Juegas como invitado y tu progreso se guarda en este equipo.' : 'Así te verás en el juego.',
    label: 'Nombre de jugador', value: save.player, placeholder: 'Invitado', submit: first ? 'Entrar' : 'Guardar',
    onDone: (name) => { commit({ ...save, player: name || 'Invitado' }); menu(); },
    skip: !first ? ['Cancelar', menu] : cloud && !sync?.user ? ['Ya tengo cuenta', account] : undefined,
  });
}

function menu(): void {
  scene.world = undefined;
  replaced = false;
  setMood('menu');
  if (sync && (sync.status === 'pendiente' || sync.dirty)) sync.touch(0);
  if (!save.player) return namePlayer();
  if (!isOpen(save, last)) last = 'tierra';
  ui.showMenu(save, last, {
    modes,
    pick: remember,
    player: namePlayer,
    options,
    account: canSignIn ? { label: accountLabel(), open: account } : undefined,
    stats: (e) => showStats(save, e, menu),
    gear: (e) => showGear(shell, e, remember),
    shop: (e) => { setMood('tienda'); showShop(shell, e, remember); },
  });
}

/** Hordas: se elige con quién y se confirma. */
function select(): void {
  ui.showSelect(save, last, {
    pick: remember, play: (e) => { shush(); pick(e); }, back: () => { shush(); menu(); }, speak: (e, n) => void quip(e, n),
    stats: (e) => showStats(save, e, select),
    gear: (e) => showGear({ ...shell, back: select }, e, remember),
    story: paths,
  });
}

// --- Historia ---------------------------------------------------------------------------------

const tale = (): StoryWorld | undefined => (world instanceof StoryWorld ? world : undefined);
/** Hay una conversación o un mostrador en pantalla: las teclas del combate esperan. */
let talking = false;
/** Segundos que le quedan a la música de combate en Historia. */
let battle = 0;

function modes(): void { showModes(save, { story: paths, horde: select, back: menu }); }
function paths(): void { showPaths(save, { back: modes, play: (id, again) => void playTale(id, again) }); }

/** El guardado tal como lo ve Historia: su nivel y su equipo, con las monedas y los objetos de siempre. */
function taleSave(w: StoryWorld): SaveData {
  return { ...save, ...save.story.gear, sold: [], characters: { ...save.characters, [w.element]: { level: w.hero.level, xp: 0 } } };
}
function keepTale(w: StoryWorld, { items, equipped, nextId, bag, coins, supplies }: SaveData): void {
  commit({ ...save, coins, supplies, story: { ...save.story, gear: { items, equipped, nextId, bag } } });
  w.wear(wornBy(taleSave(w), w.element));
  w.purse = save.coins - banked.coins;
  ui.updateSupplies(save);
}
/** Atributos sin equipo de cualquiera del grupo. */
const talePure = (w: StoryWorld, e: Element) => (e === w.element ? w.bare : storyStats(e, save.story.heroes[e] ?? newHero()));
function bankTale(w: StoryWorld): void {
  w.stow();
  const { items, equipped, nextId, bag } = addItems(taleSave(w), w.loot.slice(banked.loot), w.element);
  // Quien no pelea también aprende, a medias.
  const xp = w.earned * SHARE, rest = Object.fromEntries(w.party.filter((e) => e !== w.element).map((e) => [e, gain(e, save.story.heroes[e] ?? joinAt(e, 1), xp, Math.max(w.level, save.story.heroes[e]?.level ?? 1))]));
  w.earned = 0;
  save = { ...save, coins: save.coins + w.coins - banked.coins, story: { ...save.story, heroes: { ...save.story.heroes, ...rest, [w.element]: { ...w.hero, level: Math.min(STORY_MAX, w.level), xp: Math.floor(w.xp) } }, runs: { ...save.story.runs, [w.chapter.id]: structuredClone(w.run) }, gear: { items, equipped, nextId, bag } } };
  banked = { xp: 0, coins: w.coins, loot: w.loot.length };
  w.purse = save.coins - w.coins;
  sinceBank = 0;
  writeSave(store, save);
  sync?.touch(30_000);
}

async function playTale(id: string, again = false): Promise<void> {
  if (starting) return;
  const c = CHAPTERS[id], old = save.story.runs[id];
  banked = { xp: 0, coins: 0, loot: 0 };
  shown = undefined;
  trial = talking = false;
  const run = again || !old || stale(c, old) ? newRun(old?.prized, c.v) : structuredClone(old);
  const party = partyOf(c, run.step);
  if (c.party) save = outfit(save, party);
  const who = run.hero && party.includes(run.hero) ? run.hero : party[0];
  const next = new StoryWorld(c, save.story.heroes[who] ?? newHero(), run, wornBy({ ...save, ...save.story.gear }, who));
  starting = next;
  next.bombs = save.supplies.bomba;
  await scene.prepare(next);
  starting = undefined;
  world = next;
  scene.start(next);
  ui.showHud(next, { supply: useSupply, objects: toggleObjects, special: useSpecial, dash, stats: toggleStats, gear: toggleGear, lab: toggleLab, pause: togglePause });
  dressHud(next, { act, skills: toggleSkills, journal: toggleJournal, party: toggleParty });
  ui.updateSupplies(save);
  charged = false;
  battle = 0;
  setMood(Math.abs(next.zone.town.x1 - next.zone.town.x0) > 1200 ? 'pueblo' : 'campo', who, next.zone.id);
  bankTale(next);
  if (away || upright()) togglePause();
}

function hush(): void { talking = false; scene.paused = false; keys.clear(); if (away || upright()) togglePause(); }

/** Atiende lo que va contando la historia, de uno en uno. */
function tell(w: StoryWorld): void {
  updateQuest(w);
  if (scene.paused || w.state !== 'playing') return;
  const e = w.events.shift();
  if (!e) return;
  if (e.t === 'talk') {
    scene.paused = talking = true;
    stick.release();
    showTalk([...everyone(w.chapter), ...hostsOf(w.chapter), ...ELEMENTS.map((e) => ({ id: e, name: heroName(save, e), role: '', x: 0, y: 0, look: `h_${e}`, idle: [] }))], w.element, heroName(save, w.element), e.lines, (pick) => { if (world !== w) return; e.then?.(pick); hush(); bankTale(w); }, e.choices);
  } else if (e.t === 'comic') {
    scene.paused = talking = true;
    stick.release();
    showApparition(e.boss, e.cry, w.element, () => { if (world === w) hush(); });
  } else if (e.t === 'level') notice({ title: `Nivel ${e.level}`, lines: [e.learned && `Aprendes ${e.learned}`, `1 punto de estadística${e.point ? ' y 1 punto de habilidad' : ''}`], tone: 'level' });
  else if (e.t === 'reward') { notice({ title: 'Recompensa', lines: [e.name, gains(e.reward)] }); sfx('listo', { vol: 0.6, key: true }); }
  else if (e.t === 'done') {
    notice({ title: e.side ? 'Misión completada' : 'Objetivo cumplido', lines: [e.name, e.reward && gains(e.reward), e.who && `Ve a hablar con ${e.who}${e.side ? ' para reclamar tu recompensa' : ''}`], tone: 'done' });
    sfx('listo', { vol: 0.75, key: true });
  } else if (e.t === 'count') { tally(e.name, e.n, e.of); sfx('moneda', { vol: 0.3 }); }
  else if (e.t === 'fire') { ui.banner(e.rest ? 'Descansas y recuperas toda la vida' : 'Hoguera encendida: si caes, vuelves aquí', '#ffc27a'); bankTale(w); }
  else if (e.t === 'fail') { notice({ title: e.name, lines: [e.text] }); sfx('golpe', { vol: 0.4 }); }
  else if (e.t === 'forge') { scene.paused = talking = true; stick.release(); showForge(e.n, w.element, (ok) => { if (world !== w) return; e.then(ok); hush(); }); }
  else if (e.t === 'fish') { scene.paused = talking = true; stick.release(); showFishing(e, w.element, (ok) => { if (world !== w) return; e.then(ok); hush(); }); }
  else if (e.t === 'song') { scene.paused = talking = true; stick.release(); showBells(e.lengths, w.element, (ok) => { if (world !== w) return; e.then(ok); hush(); }); }
  else if (e.t === 'camp') campfire(e.on);
  else if (e.t === 'blink') scene.cameras.main.fadeIn(420, 8, 22, 16);
  else if (e.t === 'need') party(w, e.who);
  else if (e.t === 'join') {
    const { who } = e, level = Math.min(...w.party.filter((x) => x !== who).map((x) => (x === w.element ? w.level : save.story.heroes[x]?.level ?? 1)));
    commit({ ...save, unlocked: ELEMENTS.filter((x) => x === who || save.unlocked.includes(x)), story: { ...save.story, heroes: { ...save.story.heroes, [who]: joinAt(who, level, save.story.heroes[who]) } } });
    commit(outfit(save, [who]));
    bankTale(w);
    scene.paused = talking = true;
    stick.release();
    showJoin(who, heroName(save, who), () => { if (world === w) hush(); });
  }
  else if (e.t === 'step') bankTale(w);
  else if (e.t === 'travel') { bankTale(w); void playTale(w.chapter.id); }
  else if (e.t === 'end') {
    const prize = w.run.prized ? 0 : w.chapter.prize;
    w.run.prized = true;
    w.coins += prize;
    bankTale(w);
    closeTale();
    setMood('victoria');
    // El siguiente prólogo sin completar; con los cuatro hechos, el capítulo que los reúne.
    const ids = PROLOGUES.map((c) => c.id), from = ids.indexOf(w.chapter.id), left = [...ids.slice(from + 1), ...ids.slice(0, from)].filter((id) => !save.story.runs[id]?.done), chapter = LATER.find((c) => !save.story.runs[c.id]?.done), next = w.chapter.party ? LATER[LATER.indexOf(w.chapter) + 1] : left[0] ? CHAPTERS[left[0]] : chapter;
    showEnd(w, prize, left.length, next, { next: () => void playTale(next!.id), modes: () => { setMood('menu'); modes(); }, menu });
  }
}

/** Elegir con quién se sigue: se vuelve a entrar en el mismo sitio con el otro. */
function party(w: StoryWorld, needs?: Element): void {
  if (!w.canSwap) { ui.banner('Ahora no puedes cambiar de personaje'); return; }
  scene.paused = talking = true;
  stick.release();
  const back = () => { ui.closePanel(); hush(); };
  // Lo recogido entra en la mochila antes de mirarla.
  bankTale(w);
  const open = (first?: Element) => showParty(w, () => save, { close: back, gear: (e) => showGear({ bare: (x) => talePure(w, x), heroes: w.party, get: () => taleSave(w), set: (d) => keepTale(w, d), back: () => open(at) }, at = e, (x) => { at = x; }), pick: (who) => { if (world !== w || !w.swap(who)) return back(); ui.closePanel(); talking = false; bankTale(w); void playTale(w.chapter.id); } }, needs, first);
  let at = w.element;
  open();
}
function toggleParty(): void {
  const w = tale();
  if (!w || w.state !== 'playing' || !w.chapter.party) return;
  if (scene.paused) { if (document.querySelector('.panel.party')) { ui.closePanel(); hush(); } return; }
  party(w);
}

function act(): void {
  const w = tale();
  // Recién llegado, la puerta de vuelta espera un instante: un toque de más no te devuelve.
  if (!w || scene.paused || starting || (w.near?.kind === 'gate' && w.time < 0.8)) return;
  const seller = w.interact();
  if (!seller) return;
  // El saludo primero, y después el mostrador.
  const hi = w.events.pop();
  if (hi?.t !== 'talk') return;
  w.events.push({ t: 'talk', lines: hi.lines, then: () => setTimeout(() => { if (world === w && !scene.paused) counter(w, seller); }) });
}
function counter(w: StoryWorld, seller: Villager): void {
  scene.paused = talking = true;
  const again = () => counter(w, seller);
  showCounter(seller, w.element, {
    get: () => taleSave(w),
    known: () => w.hero.skills,
    learn: (id, cost) => { if (save.coins < cost || w.hero.skills[id]) return; keepTale(w, { ...taleSave(w), coins: save.coins - cost }); w.learn(id); bankTale(w); },
    buyItem: (i) => { const d = taleSave(w), cost = price(i); if (d.coins >= cost && canHold(d, w.element, i)) keepTale(w, addItems({ ...d, coins: d.coins - cost }, [i], w.element)); },
    buySupply: (s) => { keepTale(w, buySupply(taleSave(w), s)); w.bombs = save.supplies.bomba; },
    gear: () => showGear({ bare: (e) => talePure(w, e), heroes: w.party, get: () => taleSave(w), set: (d) => keepTale(w, d), back: again }, w.element, w.party.length > 1 ? () => undefined : undefined),
    close: () => { ui.closePanel(); hush(); bankTale(w); },
  });
}
function toggleSkills(): void {
  const w = tale();
  if (!w || w.state !== 'playing') return;
  if (scene.paused) return togglePause();
  scene.paused = true;
  showSkills(w, save, () => { togglePause(); bankTale(w); });
}
/** Diario: todas las misiones, y cuál señala la flecha. */
function toggleJournal(): void {
  const w = tale();
  if (!w || w.state !== 'playing') return;
  if (scene.paused) return togglePause();
  scene.paused = true;
  showJournal(w, () => { togglePause(); bankTale(w); });
}
function closeTale(): void { world = undefined; talking = false; scene.world = undefined; ui.hideHud(); }
function leaveTale(): void {
  const w = tale()!, dead = w.state === 'dead';
  bankTale(w);
  closeTale();
  sync?.touch(0);
  if (dead) showFallen(w, { again: () => void playTale(w.chapter.id), leave: menu }); else menu();
}

function options(): void {
  ui.showOptions(heroName(save, last), {
    sound: () => ui.showSound(options),
    graphics: () => showGraphics(options),
    music: () => showJukebox(() => { closeBox(); options(); }),
    rename: () => nameHero(last, 'Guardar', menu),
    player: namePlayer,
    stats: () => showStats(save, last, options),
    gear: () => showGear(shell, last, remember),
    trial: !CAN_TEST ? undefined : { on: testing, toggle: () => { testing = !testing; try { localStorage.setItem(TRIAL, testing ? 'si' : 'no'); } catch { /* dura hasta cerrar */ } options(); } },
    account: canSignIn ? { label: accountLabel(), open: account } : undefined,
    back: menu,
  });
}

function commit(d: SaveData): void {
  if (d === save) return;
  save = d;
  writeSave(store, save);
  sync?.touch(2000);
}
const shell = { get: () => save, set: commit, back: menu };

// --- Cuenta -------------------------------------------------------------------

const canSignIn = configured || import.meta.env.DEV;
const LINK = 'guardianes-elementales:nube';
let cloud: Cloud | undefined;
let sync: CloudSync | undefined;
let explain: (e: unknown) => string = String;
let replaced = false;
/** Mientras se borra la cuenta, su pantalla manda: nada vuelve al menú por su cuenta. */
let erasing = false;

/** Firebase se carga aparte, para no retrasar el menú ni a quien juega como invitado. */
async function connectCloud(): Promise<void> {
  if (!configured) return;
  const firebase = await import('./cloud/firebase-sdk');
  explain = firebase.explain;
  cloud = firebase.connect();
  sync = new CloudSync(cloud.backend, {
    get: () => save,
    adopt: (d) => {
      save = stocked(d);
      replaced = true;
      writeSave(store, save);
    },
    canReplace: () => !world && !!document.querySelector('.panel.menu, .panel.alone'),
    link: () => { try { return JSON.parse(localStorage.getItem(LINK) ?? 'null') as Link | null; } catch { return null; } },
    setLink: (l) => { if (l) localStorage.setItem(LINK, JSON.stringify(l)); else localStorage.removeItem(LINK); },
    archive: (data) => { try { localStorage.setItem('guardianes-elementales:anterior', data); } catch { /* sin sitio: es solo una copia extra */ } },
    forget: () => localStorage.removeItem('guardianes-elementales:anterior'),
    ask: (mine, other) => askWhich(mine, other).then((keep) => { menu(); return keep; }),
    fresh: () => stocked(loadSave({ getItem: () => null, setItem: () => {} })),
    onStatus: (s) => {
      ui.updateAccount(accountLabel());
      // La partida que se estaba viendo ya es otra.
      if (!erasing && replaced && s !== 'sincronizando' && !world && document.querySelector('.panel.menu, .panel.alone')) menu();
    },
  });
  let first = true;
  cloud.onUser(async (user) => {
    if (user || !first) await sync!.setUser(user);
    if (!world && !erasing && (user ? !!document.querySelector('.panel.account') : first && !save.player && !document.querySelector<HTMLInputElement>('.naming input')?.value)) menu();
    first = false;
  });
  addEventListener('online', () => sync!.touch(0));
}

const accountLabel = () => STATUS_TEXT[sync?.status ?? 'invitado'];

function account(): void {
  if (!configured) return showSetup(menu);
  if (!cloud || !sync) return;
  const { user } = sync;
  if (user) {
    showAccount(user.email, sync.status, async () => {
      const left = await sync!.leave(cloud!.signOut);
      if (left) menu();
      return left;
    }, () => showErase(user.email, {
      method: cloud!.method(),
      erase: async (password) => {
        await cloud!.confirm(password);
        erasing = true;
        try { await sync!.erase(cloud!.erase); } finally { erasing = false; }
      },
      explain, back: account, done: menu,
    }), menu);
  } else showSignIn({ ...cloud, explain, back: menu });
}

function togglePause(): void {
  if (!world || world.state !== 'playing') return;
  scene.paused = !scene.paused;
  if (scene.paused) ui.showPause(togglePause, finish, tale() ? 'Guardar y salir' : undefined);
  else ui.closePanel();
}

/** Cartas que ya están en pantalla, para no repintarlas en cada cuadro. */
let shown: unknown;
function choose(id: string | undefined): void {
  if (!world || !id) return;
  const evolves = world.cards.find((c) => c.id === id)?.kind === 'evolution' || (id === 'especial' && world.specialCards === SPECIAL_CARDS);
  world.choose(id);
  if (evolves) say(world.element, 'evolucion_');
  sfx('carta', { vol: 0.6, key: true });
  if (world.state !== 'cards') ui.closePanel();
}

scene.onFx = (f) => {
  if (world) soundOf(f, world);
  if (f.t === 'boss') ui.banner(f.lord ? `¡Jefe de dominio: ${f.name}!` : `¡Se acerca ${f.name}!`, f.lord ? '#ff6a6a' : '');
  if (world instanceof StoryWorld) {
    // En Historia el botín va a su propia mochila.
    if (f.t === 'loot') {
      bankRun(); ui.feedItem(f.item, world.element);
      const now = world.set, done = readySets(taleSave(world), world.element).find((s) => !s.worn && !s.outside && s.family === f.item.family && s.rarity === f.item.rarity);
      if (done && (!now?.active || done.rarity > now.rarity)) cheer(done, isTouch() ? '¡completo! Póntelo en Equipo' : '¡completo! Pulsa B para ponértelo');
      return;
    }
  }
  if (f.t === 'loot' && world) {
    const had = stackOf(save, world.element, f.item)?.n ?? 0;
    bankRun();
    const now = stackOf(save, world.element, f.item)!, out = waiting(save, world.element).includes(now);
    ui.feedItem(f.item, world.element, had === STACK_MAX ? `Ya tenías ${STACK_MAX}: vendida` : out ? 'Mochila llena: en espera' : now.n > 1 ? `Tienes ${now.n}` : '');
  }
  if (f.t === 'loot' && world && f.item.rarity >= 3) ui.banner(`${itemName(f.item, world.element)} (${RARITIES[f.item.rarity].name})`, rarityColor(f.item));
  if (f.t === 'loot' && world && !trial) {
    // Si con esta pieza se completa un conjunto mejor que el puesto, avisa.
    const now = world.set, done = readySets(save, world.element).find((s) => !s.worn && !s.outside && s.family === f.item.family && s.rarity === f.item.rarity);
    if (done && (!now?.active || done.rarity > now.rarity)) cheer(done, isTouch() ? '¡completo! Póntelo en Equipo' : '¡completo! Pulsa B para ponértelo');
  }
  if (f.t === 'pick' && f.kind === 'bomba') {
    save = { ...save, supplies: { ...save.supplies, bomba: Math.min(SUPPLY_MAX, save.supplies.bomba + 1) } };
    writeSave(store, save);
    ui.updateSupplies(save);
    ui.gotBomb();
  }
  if (f.t === 'biome') ui.banner(f.biome.name);
  // La viñeta del golpe final se va trayendo mientras dura la forma.
  if (f.t === 'demon') { ui.banner('¡Forma demonio!', '#ff5a9a'); new Image().src = assetUrl('personajes/oscuridad/especial_demonio') ?? ''; }
  if (f.t === 'frost') { ui.banner('¡Emperatriz glacial!', '#a8ecff'); setTimeout(() => say('hielo', 'danza_'), 120); }
  if (f.t === 'furia' || f.t === 'blitz') rage = world;
  if (f.t === 'stasis') ui.banner('¡Tiempo detenido!', '#d9b8ff');
  if (f.t === 'count') say('tiempo', (['uno_', 'dos_', 'tres_'] as const)[f.n - 1]);
  if (f.t === 'hasten') say('luz', 'prisa_');
  if (f.t === 'cheer') say('luz', 'fin_');
  if (f.t === 'dusk') say('astral', 'danza_');
  if (f.t === 'undemon') setTimeout(() => say('oscuridad', 'agotada_'), 250);
  if (f.t === 'furia') ui.banner(`¡${f.name} se enfurece!`, '#ff8a4a');
  if (f.t === 'bossDown') ui.banner(f.lord ? '¡Dominio conquistado! Recoge el tesoro' : `${f.name} derrotado`, f.lord ? '#ffd76a' : '');
};
scene.onFrame = (dt) => {
  setDuck(!!world && (scene.paused || world.state === 'cards' || world.state === 'special'));
  const outside = world && world.state !== 'dead' ? tale() : undefined;
  weatherSound(outside && !outside.zone.cave && look.weather && !away ? outside.climate : undefined);
  placeSound(outside && !away ? outside.zone.id : undefined, outside && { night: outside.zone.cave ? 1 : dark(outside.hour), wet: ['lluvia', 'tormenta', 'nieve'].includes(outside.climate.kind) && look.weather ? outside.climate.k : 0, fire: Math.min(9999, ...outside.zone.fires.map((f) => Math.hypot(f.x - outside.x, f.y - outside.y))) });
  if (!world) return;
  const t = tale();
  // Tras una pelea, la música tarda un poco en calmarse.
  if (t?.fighting) battle = 6; else battle = Math.max(0, battle - dt);
  if (world.state !== 'dead') setMood(world.boss ? 'jefe' : t && !battle ? (Math.abs(t.zone.town.x1 - t.zone.town.x0) > 1200 ? 'pueblo' : 'campo') : 'partida', world.element, t && !battle && !world.boss ? t.zone.id : '');
  // Si justo se abrieron las cartas de nivel, la viñeta espera a que se elija.
  if (rage === world && world.hold()) rampage(world);
  const ready = world.charge >= world.chargeNeed;
  if (ready && !charged) sfx('listo', { vol: 0.6, key: true });
  charged = ready;
  ui.updateHud(world);
  if (world.state === 'cards' && shown !== world.cards) {
    shown = world.cards;
    ui.showCards(world, choose);
  }
  // Puede ser el final del capítulo: entonces ya no hay mundo.
  if (world instanceof StoryWorld) tell(world);
  if (!world) return;
  if (world.state === 'dead') fall();
  else if ((sinceBank += dt) >= 5) bankRun();
};
scene.onLoading = ui.showLoading;
scene.onReady = () => {
  menu();
  connectCloud().catch((e) => console.warn('Sin cuentas por ahora:', e));
};
ui.showLoading(0);

/** El lienzo tiene los píxeles reales de la pantalla y se encoge al tamaño de la página. */
function measure(): { width: number; height: number; zoom: number } {
  const d = density(innerWidth, innerHeight, devicePixelRatio, SHARP[look.sharp]);
  return { width: Math.round(innerWidth * d), height: Math.round(innerHeight * d), zoom: 1 / d };
}
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#171a28',
  scale: { mode: Phaser.Scale.NONE, ...measure() },
  audio: { noAudio: true },
  // El teclado y los dedos los lleva este archivo.
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  banner: false,
  scene,
});

function resize(): void {
  const { width, height, zoom } = measure();
  if (game.scale.width === width && game.scale.height === height && game.scale.zoom === zoom) return;
  game.scale.setZoom(zoom);
  game.scale.resize(width, height);
}
addEventListener('resize', resize);

// --- Calidad gráfica ----------------------------------------------------------

/** Algo por encima del tope: así una pantalla de 60 no pierde cuadros, y una de 120 dibuja la mitad. */
const limit = () => (look.fps === 30 ? 30.5 : 66);
let meter: HTMLElement | undefined;
onLook(() => {
  game.loop.setFPSLimit(limit());
  resize();
  if (settings.meter && !meter) { meter = document.createElement('div'); meter.className = 'fps'; document.body.append(meter); }
  if (!settings.meter) { meter?.remove(); meter = undefined; }
});
let drawn = 0, since = 0;
game.events.on('poststep', (now: number) => {
  drawn++;
  if (now - since < 500) return;
  if (meter) meter.textContent = `${Math.round((drawn * 1000) / (now - since))} FPS`;
  drawn = 0;
  since = now;
});
game.events.once('ready', () => setGraphics({}));
scene.onLighter = () => ui.banner('Calidad ajustada para que el juego vaya fluido', '#a9f5ab');

if (import.meta.env.DEV) Object.assign(window, { juego: { game, scene, play, playTale, get world() { return world; } } });
