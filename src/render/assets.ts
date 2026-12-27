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
  /** Todas las animaciones en una sola imagen, `hoja`: qué cuadros usa cada una. Así van los monstruos. */
  animaciones?: Record<string, number[]>;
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
const FPS = { quieto: 6, caminar: 10, atacar: 16, atacar_caminando: 16, piernas: 14, dash: 20, recargar: 4, habilidad: 12, herido: 12, herido_grave: 10, morir: 10 };
export type Pose = keyof typeof FPS;
/** Dirección del dibujo. Sin sufijo mira a la derecha. */
export type View = '' | '_abajo' | '_arriba' | '_izquierda' | '_abajo_derecha' | '_abajo_izquierda' | '_arriba_derecha' | '_arriba_izquierda';
export type Anim = `${Pose}${View}`;
const POSES = Object.keys(FPS) as Pose[];
const VIEWS: View[] = ['', '_abajo', '_arriba', '_izquierda', '_abajo_derecha', '_abajo_izquierda', '_arriba_derecha', '_arriba_izquierda'];
const ANIMS = POSES.flatMap((p) => VIEWS.map((v): Anim => `${p}${v}`));
const LOOPS = /\/((quieto|caminar)(_abajo|_arriba)?(_derecha|_izquierda)?|zona_\w+)$/;

const poseOf = (anim: string) => anim.replace(/(_abajo|_arriba)?(_derecha|_izquierda)?$/, '') as Pose;
const perPose = (value: SpriteConfig['ancho'], anim: string) => (typeof value === 'number' ? value : (value as Record<string, number> | undefined)?.[poseOf(anim)]);

export const isAnim = (key: string): boolean =>
  (/^(personajes|monstruos|jefes)\//.test(key) && ANIMS.some((a) => key.endsWith(`/${a}`))) || isFx(key);
/** Efectos con varios cuadros: tiras de cuadros cuadrados, salvo lo que diga su sprite.json. */
const isFx = (key: string) => /^efectos\/(tajo|nova|golpe|estallido|zona|impacto|muerte|nivel|pilar|llama|vortice|luna|haz|arco|trueno|grieta|copo|niebla|pluma|picos|trozo|onda|vidrio|meteorito|roca|coloso|esfera)(_\w+)?$/.test(key);

export function preloadAssets(scene: Phaser.Scene): void {
  for (const [key, url] of images) {
    if (!key.startsWith('interfaz/') && !key.startsWith('equipo/') && !/\/(retrato|seleccion|especial)$/.test(key)) {
      scene.load.image(isAnim(key) ? `hoja:${key}` : key, url);
    }
  }
}

/** Corta las tiras en cuadros. Por defecto los cuadros son cuadrados, del alto de la imagen. */
export function buildAnimations(scene: Phaser.Scene): void {
  for (const [path, cfg] of Object.entries(configs)) {
    const folder = path.slice('/assets/'.length, -'/sprite.json'.length), sheet = `${folder}/hoja`;
    if (!cfg.animaciones || !scene.textures.exists(sheet)) continue;
    const source = scene.textures.get(sheet).getSourceImage() as HTMLImageElement;
    const texture = `${folder}/cuadros`;
    scene.textures.remove(sheet);
    scene.textures.addSpriteSheet(texture, source, { frameWidth: cfg.ancho as number, frameHeight: cfg.alto! });
    for (const [anim, frames] of Object.entries(cfg.animaciones)) {
      const key = `${folder}/${anim}`;
      scene.anims.create({ key, frames: frames.map((frame) => ({ key: texture, frame })), frameRate: perPose(cfg.fps, anim) ?? FPS[poseOf(anim)], repeat: LOOPS.test(key) ? -1 : 0 });
    }
  }
  for (const [path, boxes] of Object.entries(decor)) {
    const key = path.slice('/assets/'.length, -'.json'.length);
    if (scene.textures.exists(key)) boxes.forEach(([x, y, w, h], i) => scene.textures.get(key).add(i, 0, x, y, w, h));
  }
  for (const key of images.keys()) {
    if (scene.textures.exists(key)) sharpen(scene.textures.get(key), key);
    const sheet = `hoja:${key}`;
    if (!isAnim(key) || !scene.textures.exists(sheet)) continue;
    const slash = key.lastIndexOf('/');
    const cfg = spriteConfig(key.slice(0, slash));
    const anim = key.slice(slash + 1);
    const source = scene.textures.get(sheet).getSourceImage() as HTMLImageElement;
    const frameHeight = Math.min(cfg.alto ?? source.height, source.height);
    const frameWidth = Math.min(perPose(cfg.ancho, anim) ?? frameHeight, source.width);
    sharpen(scene.textures.addSpriteSheet(key, source, { frameWidth, frameHeight })!, key);
    scene.anims.create({
      key, frames: scene.anims.generateFrameNumbers(key), frameRate: perPose(cfg.fps, anim) ?? FPS[poseOf(anim)] ?? 24,
      repeat: LOOPS.test(key) ? -1 : 0,
    });
  }
}

function sharpen(texture: Phaser.Textures.Texture, key: string): void {
  const pixel = spriteConfig(key.slice(0, key.lastIndexOf('/'))).pixel ?? pixelArt;
  if (pixel && !key.startsWith('escenarios/')) texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
