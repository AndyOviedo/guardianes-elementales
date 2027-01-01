import * as Phaser from 'phaser';

/** Vite detecta los archivos de /assets: basta con dejarlos en su carpeta. */
const files = import.meta.glob(['/assets/**/*.{png,webp,jpg,gif}', '!/assets/**/prueba_*'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const configs = import.meta.glob('/assets/**/sprite.json', { eager: true, import: 'default' }) as Record<string, SpriteConfig>;

const decor = import.meta.glob('/assets/escenarios/*/adornos.json', { eager: true, import: 'default' }) as Record<string, [number, number, number, number][]>;

/** Opcional, en la carpeta de un personaje, monstruo o jefe. */
interface SpriteConfig {
  ancho?: PerPose | Record<string, number>; alto?: number; fps?: PerPose; escala?: number; pixel?: boolean;
  /** Cuadros de `atacar` por cada ataque. La tira puede traer varios seguidos, que se van turnando. */
  golpe?: number;
  /** Pasos del ciclo de `atacar_caminando`. La tira trae el ciclo dos veces: apuntando y con el fogonazo. */
  pasos?: number;
  /** `atacar_caminando` es solo el torso, y se dibuja sobre `piernas`, que llevan su propio paso. */
  capas?: boolean;
  /** Orden de los cuadros de una animación, si no van seguidos: así se repiten o se sostienen sin ocupar más. */
  orden?: Record<string, number[]>;
  /** Cuánto se agranda una postura dibujada más baja que las demás. Vale para todas sus direcciones, salvo las que tengan la suya. */
  tamano?: Record<string, number>;
  /** Cuadros que trae la tira, si la última fila queda a medias. */
  cuadros?: Record<string, number>;
  /** Todas las animaciones en una sola imagen, `hoja`: qué cuadros usa cada una. Así van los monstruos. */
  animaciones?: Record<string, number[]>;
  /** Dónde está la mano en cada cuadro de `lanzar`, en partes del ancho y del alto. */
  mano?: [number, number][];
  /** Fila del cuadro donde pisa, si no es la habitual. */
  pie?: number;
}
/** Un número para toda la carpeta o uno por animación, sin la dirección. */
type PerPose = number | Partial<Record<Pose, number>>;

/** Estilo general: `pixel` dibuja con bordes nítidos en vez de suavizar. */
const style = Object.values(import.meta.glob('/assets/estilo.json', { eager: true, import: 'default' }) as Record<string, { pixel?: boolean }>)[0] ?? {};
export const pixelArt = !!style.pixel;

const clean = (path: string) => path.replace('/assets/', '').replace(/\.\w+$/, '');
const images = new Map(Object.entries(files).map(([p, url]) => [clean(p), url]));

export const assetUrl = (key: string): string | undefined => images.get(key);
export const spriteConfig = (folder: string): SpriteConfig => configs[`/assets/${folder}/sprite.json`] ?? {};

/** Cuadros por segundo de cada animación. */
/** Alto del personaje en el mundo. */
export const HERO_HEIGHT = 88;

const FPS = { lanzar: 26, lanzar_caminando: 26, golpear: 20, demonio: 15, demonio_ataque: 28, demonio_vuelo: 20, transformar: 11, volver: 12, agotada: 9, quieto: 6, caminar: 10, atacar: 16, atacar_caminando: 16, piernas: 14, dash: 20, recargar: 4, habilidad: 12, invocar: 11, herido: 12, herido_grave: 10, morir: 10, aparecer: 10, entrar: 7, gesto_galleta: 2.5, gesto_capucha: 2.5, gesto_grieta: 14, gesto_a: 11, gesto_b: 11, gesto_c: 9, reloj: 24, reloj_caminando: 24, chasquido: 26, chasquido_caminando: 26 };
export type Pose = keyof typeof FPS;
/** Dirección del dibujo. Sin sufijo mira a la derecha. */
export type View = '' | '_abajo' | '_arriba' | '_izquierda' | '_abajo_derecha' | '_abajo_izquierda' | '_arriba_derecha' | '_arriba_izquierda';
export type Anim = `${Pose}${View}`;
const POSES = Object.keys(FPS) as Pose[];
const VIEWS: View[] = ['', '_abajo', '_arriba', '_izquierda', '_abajo_derecha', '_abajo_izquierda', '_arriba_derecha', '_arriba_izquierda'];
const ANIMS = POSES.flatMap((p) => VIEWS.map((v): Anim => `${p}${v}`));
const LOOPS = /\/((quieto|caminar|demonio|agotada)(_abajo|_arriba)?(_derecha|_izquierda)?|zona_\w+)$/;

const poseOf = (anim: string) => anim.replace(/(_abajo|_arriba)?(_derecha|_izquierda)?$/, '') as Pose;
const perPose = (value: SpriteConfig['ancho'], anim: string) => (typeof value === 'number' ? value : (value as Record<string, number> | undefined)?.[poseOf(anim)]);

/** Escala con que una postura mide lo mismo que las demás. `key` es la animación entera, con su carpeta. */
export function sizeOf(key: string): number {
  const at = key.lastIndexOf('/'), sizes = spriteConfig(key.slice(0, at)).tamano, anim = key.slice(at + 1);
  if (!sizes) return 1;
  // El dibujo de la izquierda es el de la derecha volteado.
  return sizes[anim.replace(/_izquierda$/, '_derecha')] ?? sizes[anim] ?? sizes[poseOf(anim)] ?? 1;
}

export const isAnim = (key: string): boolean =>
  (/^(personajes|monstruos|jefes)\//.test(key) && ANIMS.some((a) => key.endsWith(`/${a}`))) || isFx(key);
/** Efectos con varios cuadros: tiras de cuadros cuadrados, salvo lo que diga su sprite.json. */
const isFx = (key: string) => /^efectos\/(copa|huella|camino|desgarro3d|halo|cristal|puno|haz3d|daga_gigante|guadana3d|proyectil3d|garra|cupula|cupula_nace|chakram|tajo|nova|golpe|estallido|zona|impacto|muerte|nivel|pilar|llama|vortice|luna|haz|arco|trueno|grieta|copo|niebla|pluma|picos|trozo|carambano|orbe|onda|vidrio|meteorito|roca|penasco3d|coloso|esfera|moneda3d|pocion3d|iman3d|bomba3d|cofre3d|bombazo|erupcion|escudo|bala|ala|aura|estela|pluma3d|dragon|ola|tornado|engranaje_[ab]|daga3d|aro|tajo3d|portal|burbuja|burbuja3d|roca3d|rayo3d|centella3d|nube3d|placa3d|esquirla3d|polo|hoja3d|planta|rama|flor|liana|arbol|estrella3d|agujero|implosion|planeta3d)(_\w+)?$/.test(key);

// --- Carga por partes ----------------------------------------------------------

/** `base` y `enemigos` se quedan siempre; de personajes y biomas solo está en memoria lo de la partida, y de los jefes, los que están y el que viene. */
export type Pack = 'base' | 'enemigos' | `jefe/${string}` | `heroe/${string}` | `bioma/${string}` | 'tormenta';
/** Lo que usan los retos de Historia: la tormenta (los de Tormenta, el ataque de Rayo) y el Minotauro que embiste pilares. */
const STORM = ['nube3d_a_rayo', 'centella3d_a_rayo', 'golpe_rayo', 'circulo_rayo', 'onda_rayo', 'rayo3d_a_rayo', 'impacto_rayo', 'bombazo_rayo', 'onda_tierra', 'trozo_tierra', 'bombazo_tierra', 'circulo_tierra', 'estrella3d_astral', 'arco_rayo', 'embestida', 'quemadura', 'quemadura_luz'].map((k) => `efectos/${k}`);

/** Efectos de otro elemento que también usa cada personaje. */
const BORROWED: Record<string, string[]> = {
  // La onda del tiempo lento es la de Luz, teñida.
  fuego: ['nova_luz'], hielo: ['nova_luz'], oscuridad: ['nova_luz', 'pluma3d_luz'], rayo: ['brasas_fuego', 'estallido_fuego', 'zona_fuego', 'nova_luz'],
  agua: ['nova_luz'], viento: ['nova_luz'], tierra: ['nova_luz'], tiempo: ['nova_luz', 'vidrio_hielo'],
  metal: ['nova_luz'], flora: ['nova_luz'], astral: ['nova_luz'],
};

/** Lo que falta aquí (menús, equipo, ilustraciones) lo carga la página cuando lo muestra. */
export function packOf(key: string): Pack | undefined {
  // En el suelo se ven sus modelos animados de `efectos/`; estos dibujos son para los menús.
  if (/^(interfaz|equipo)\//.test(key) || /^objetos\/(moneda|iman|pocion|bomba|cofre|vida\w*)$/.test(key) || /\/(retrato|seleccion|frente(_alas)?|especial(_b|_demonio)?)$/.test(key)) return undefined;
  const [group, name] = key.split('/');
  if (group === 'personajes') return `heroe/${name}`;
  if (group === 'monstruos') return 'enemigos';
  // Son muchos y grandes: cada uno se trae cuando se acerca su turno.
  if (group === 'jefes') return `jefe/${name}`;
  if (group === 'escenarios' && key.includes('/', group.length + 1)) return `bioma/${name}`;
  const element = group === 'efectos' && /_(fuego|hielo|luz|oscuridad|rayo|agua|viento|tierra|tiempo|metal|flora|astral)(_|$)/.exec(name)?.[1];
  return element ? `heroe/${element}` : 'base';
}
export const keysOf = (pack: Pack): string[] => [...images.keys()].filter((k) => packOf(k) === pack || (pack === 'tormenta' && STORM.includes(k))
  || (pack.startsWith('heroe/') && !!BORROWED[pack.slice(6)]?.some((b) => k === `efectos/${b}`)));

/** En un móvil casi todo se dibuja a menos de la mitad. Personajes y jefes se ven más grandes y necesitan más detalle. */
const PHONE = Math.min(screen.width, screen.height) < 600;
const shrinkOf = (key: string) => (!PHONE || /^efectos\/(orbe_|bala_|(moneda|pocion|iman|bomba|cofre)3d)/.test(key) ? 1 : /^((personajes|jefes)\/|efectos\/(garra|esfera|coloso|guadana3d_[a-d])_oscuridad$)/.test(key) ? 0.75 : 0.5);

/** Lo que hay en memoria, con las animaciones de cada imagen. */
const installed = new Map<string, { texture: string; anims: string[] }>();
const loading = new Map<string, Promise<void>>();

async function fetchImage(url: string): Promise<HTMLImageElement> {
  for (let tries = 0; ; tries++) {
    const img = new Image();
    img.src = url;
    try { await img.decode(); return img; } catch (e) { if (tries) throw e; }
  }
}

/** Reduce cuadro a cuadro, para que los vecinos no se mezclen por el borde. */
function shrink(img: HTMLImageElement, fw: number, fh: number, by: number): { source: HTMLImageElement; fw: number; fh: number } {
  if (by === 1) return { source: img, fw, fh };
  const cols = Math.floor(img.width / fw), rows = Math.floor(img.height / fh);
  const w = Math.round(fw * by), h = Math.round(fh * by), el = document.createElement('canvas');
  el.width = cols * w;
  el.height = rows * h;
  const c = el.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) c.drawImage(img, x * fw, y * fh, fw, fh, x * w, y * h, w, h);
  // Phaser acepta también un lienzo como hoja de cuadros, aunque sus tipos no lo digan.
  return { source: el as unknown as HTMLImageElement, fw: w, fh: h };
}

/** Pasa una imagen a Phaser. Las tiras se cortan en cuadros: por defecto cuadrados, del alto de la imagen. */
function install(scene: Phaser.Scene, key: string, img: HTMLImageElement): void {
  const { textures, anims } = scene, slash = key.lastIndexOf('/'), folder = key.slice(0, slash), anim = key.slice(slash + 1), cfg = spriteConfig(folder);
  const made: string[] = [];
  const animate = (name: string, frames: Phaser.Types.Animations.AnimationFrame[], fallback?: number) => {
    anims.create({ key: name, frames, frameRate: (cfg.fps as Record<string, number> | undefined)?.[name.slice(slash + 1)] ?? perPose(cfg.fps, name.slice(slash + 1)) ?? FPS[poseOf(name.slice(slash + 1))] ?? fallback, repeat: LOOPS.test(name) ? -1 : 0 });
    made.push(name);
  };
  let texture = key;
  if (cfg.animaciones && anim === 'hoja') {
    texture = `${folder}/cuadros`;
    const s = shrink(img, cfg.ancho as number, cfg.alto!, shrinkOf(key));
    textures.addSpriteSheet(texture, s.source, { frameWidth: s.fw, frameHeight: s.fh });
    for (const [name, frames] of Object.entries(cfg.animaciones)) animate(`${folder}/${name}`, frames.map((frame) => ({ key: texture, frame })));
  } else {
    // Puede haber una figura provisional con el mismo nombre.
    if (textures.exists(key)) textures.remove(key);
    if (isAnim(key)) {
      const fh = Math.min(cfg.alto ?? img.height, img.height), s = shrink(img, Math.min(perPose(cfg.ancho, anim) ?? fh, img.width), fh, shrinkOf(key));
      textures.addSpriteSheet(key, s.source, { frameWidth: s.fw, frameHeight: s.fh });
      animate(key, anims.generateFrameNumbers(key, { frames: cfg.orden?.[anim] ?? Array.from({ length: cfg.cuadros?.[anim] ?? textures.get(key).frameTotal - 1 }, (_, i) => i) }), 24);
    } else {
      textures.addImage(key, img);
      decor[`/assets/${key}.json`]?.forEach(([x, y, w, h], i) => textures.get(key).add(i, 0, x, y, w, h));
    }
    sharpen(textures.get(key), key);
  }
  installed.set(key, { texture, anims: made });
}

function load(scene: Phaser.Scene, key: string): Promise<void> {
  let p = loading.get(key);
  if (!p) {
    p = fetchImage(images.get(key)!).then((img) => install(scene, key, img))
      .catch((e) => console.warn('Imagen no disponible:', key, e)).finally(() => loading.delete(key));
    loading.set(key, p);
  }
  return p;
}

const missing = (packs: Pack[]) => [...new Set(packs.flatMap(keysOf))].filter((k) => !installed.has(k));

/** Carga lo que falte, unas pocas a la vez para no llenar la memoria de golpe. */
export async function loadPacks(scene: Phaser.Scene, packs: Pack[], onPart: (part: number) => void = () => {}): Promise<void> {
  const todo = missing(packs), total = todo.length;
  let done = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let key = todo.shift(); key; key = todo.shift()) { await load(scene, key); onPart(++done / total); }
  }));
}

/** Lo que sobra si solo hacen falta estas partes. */
export function spares(packs: Pack[]): string[] {
  const keep = new Set(packs.flatMap(keysOf));
  return [...installed.keys()].filter((k) => !keep.has(k));
}

export function unload(scene: Phaser.Scene, keys: string[]): void {
  for (const key of keys) {
    const it = installed.get(key);
    if (!it) continue;
    it.anims.forEach((a) => scene.anims.remove(a));
    scene.textures.remove(it.texture);
    installed.delete(key);
  }
}

/** Efecto que nadie había previsto: se trae para la próxima vez. */
export function want(scene: Phaser.Scene, key: string): void {
  if (!images.has(key) || installed.has(key) || loading.has(key)) return;
  if (import.meta.env.DEV) console.warn('Efecto fuera de su grupo:', key);
  void load(scene, key);
}

function sharpen(texture: Phaser.Textures.Texture, key: string): void {
  const pixel = spriteConfig(key.slice(0, key.lastIndexOf('/'))).pixel ?? pixelArt;
  if (pixel && !key.startsWith('escenarios/')) texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
