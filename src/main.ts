import { SPECIAL_CARDS, SPECIAL_MAX } from './core/progression';
import * as Phaser from 'phaser';
import { closeBox, say, setDuck, setMood, sfx, soundOf } from './audio/audio';
import { configured, type Cloud } from './cloud/firebase';
import { BACKUP_URL, withBackup } from './core/backup';
import { CloudSync, type Link } from './core/cloud';
import { RARITIES, type SetProgress } from './core/gear';
import { RESTOCK_AFTER, bank, equipAll, heroName, lend, loadSave, ownedBy, STACK_MAX, SUPPLY_MAX, readySets, restock, spendSupply, stackOf, waiting, writeSave, wornBy, unequip, type Lent, type SaveData, type Store, type Supply } from './core/save';
import { World } from './core/world';
import { CHARACTERS, ELEMENTS, type Element } from './data/characters';
import { assetUrl } from './render/assets';
import { density } from './render/density';
import { GameScene } from './render/scene';
import { STATUS_TEXT, askWhich, showAccount, showErase, showSetup, showSignIn } from './ui/account';
import { showCutIn } from './ui/cutin';
import { askToTurn } from './ui/fullscreen';
import { itemName, rarityColor, setName, showGear } from './ui/gear';
import { showJukebox } from './ui/jukebox';
import { showLab } from './ui/lab';
import { showShop } from './ui/shop';
import { showStats } from './ui/stats';
import { isTouch, joystick } from './ui/touch';
import * as ui from './ui/ui';

const local: Store = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
};
// Con `npm run dev` la partida también se copia a un archivo del proyecto.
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
  if (!world) return;
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (!e.ctrlKey && !e.metaKey) {
    if (e.code === 'KeyC') toggleStats();
    if (e.code === 'KeyB') toggleGear();
    if (e.code === 'KeyH') toggleLab();
    if (e.code === 'KeyF') useSpecial();
    if (e.code === 'Space') dash();
  }
  const supply = ({ KeyQ: 'pocion', KeyE: 'iman', KeyR: 'bomba' } as Record<string, Supply>)[e.code];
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
  next.bombs = save.supplies.bomba;
  await scene.prepare(next);
  starting = undefined;
  world = next;
  scene.start(world);
  ui.showHud(world, { supply: useSupply, special: useSpecial, dash, stats: toggleStats, gear: toggleGear, lab: toggleLab, pause: togglePause }, trial);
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
  showStats(save, world.element, togglePause, world);
}

/** Cambia de equipo sin salir de la partida. */
function toggleGear(): void {
  if (!world || world.state !== 'playing') return;
  if (scene.paused) return togglePause();
  const mine = world;
  bankRun();
  scene.paused = true;
  const had = mine.set;
  const back = () => {
    if (trial) return openLab(mine);
    togglePause();
    const now = mine.set;
    if (now?.active && (!had?.active || had.family !== now.family || had.rarity !== now.rarity)) cheer(now, '¡activado!');
  };
  showGear({
    get: () => wardrobe(mine.element),
    set: (d) => {
      if (trial) { dress(mine, d); return; }
      commit(d);
      mine.wear(wornBy(d, mine.element), ownedBy(save, mine.element));
    },
    back,
  }, mine.element, undefined, trial ? 'Piezas prestadas para la prueba. Tu inventario no cambia.' : 'La partida está en pausa. Lo que te pongas cuenta desde ya.', trial);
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
  if (!world || scene.paused || !save.supplies[s] || !world.useSupply(s)) return;
  save = spendSupply(save, s);
  writeSave(store, save);
  ui.updateSupplies(save);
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
  ui.showMenu(save, last, {
    pick: remember,
    play: () => select(),
    player: namePlayer,
    options,
    account: canSignIn ? { label: accountLabel(), open: account } : undefined,
    stats: (e) => showStats(save, e, menu),
    gear: (e) => showGear(shell, e, remember),
    shop: (e) => { setMood('tienda'); showShop(shell, e, remember); },
  });
}

/** «Nuevo juego»: se elige con quién y se confirma. */
function select(): void {
  ui.showSelect(save, last, {
    pick: remember, play: pick, back: menu,
    stats: (e) => showStats(save, e, select),
    gear: (e) => showGear({ ...shell, back: select }, e, remember),
  });
}

function options(): void {
  ui.showOptions(heroName(save, last), {
    sound: () => ui.showSound(options),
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
  if (scene.paused) ui.showPause(togglePause, finish);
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
  if (f.t === 'rage' || f.t === 'blitz') rage = world;
  if (f.t === 'stasis') ui.banner('¡Tiempo detenido!', '#d9b8ff');
  if (f.t === 'undemon') setTimeout(() => say('oscuridad', 'agotada_'), 250);
  if (f.t === 'bossDown') ui.banner(f.lord ? '¡Dominio conquistado! Recoge el tesoro' : `${f.name} derrotado`, f.lord ? '#ffd76a' : '');
};
scene.onFrame = (dt) => {
  setDuck(!!world && (scene.paused || world.state === 'cards' || world.state === 'special'));
  if (!world) return;
  if (world.state !== 'dead') setMood(world.boss ? 'jefe' : 'partida', world.element);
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
  const d = density(innerWidth, innerHeight, devicePixelRatio);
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

addEventListener('resize', () => {
  const { width, height, zoom } = measure();
  game.scale.setZoom(zoom);
  game.scale.resize(width, height);
});

if (import.meta.env.DEV) Object.assign(window, { juego: { game, scene, play, get world() { return world; } } });
