import { lang } from '../i18n/idioma';
import { CHARACTERS, ELEMENTS, type Element } from '../data/characters';
import { assetUrl, pixelArt, spriteConfig } from '../render/assets';
import { canvas, drawCharacter } from '../render/placeholders';

export const root = document.getElementById('ui')!;
// Aspecto de los menús según los recursos que haya. Guía en assets/LEEME.md.
root.classList.toggle('pixel', pixelArt);
for (const name of ['fondo']) {
  const url = assetUrl(`interfaz/${name}`);
  if (!url) continue;
  root.classList.add(`con-${name}`);
  root.style.setProperty(`--${name}`, `url("${url}")`);
}

export const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
/** Color y botones del personaje. Las pantallas que no son de nadie siguen con los del último. */
export function tint(el: HTMLElement, who: Element): void {
  for (const t of [root, el]) {
    t.style.setProperty('--c', css(CHARACTERS[who].color));
    t.style.setProperty('--boton', `url("${assetUrl(`interfaz/botones/${who}`) ?? ''}")`);
    t.style.setProperty('--boton-lleno', `url("${assetUrl(`interfaz/botones/${who}_lleno`) ?? ''}")`);
  }
}
/** Encoge una fila de botones para que quepa entera, sea cual sea la letra del dispositivo. */
export function fitRow(row: HTMLElement): void {
  const fit = () => {
    row.style.zoom = '1';
    if (getComputedStyle(row).flexWrap === 'nowrap' && row.scrollWidth > row.clientWidth) row.style.zoom = String(Math.floor(row.clientWidth / row.scrollWidth * 990) / 1000);
  };
  const watch = new ResizeObserver(fit);
  for (const el of [row.parentElement!, ...row.children]) watch.observe(el);
  fit();
}
export const art = (name: string) => assetUrl(`interfaz/menu/${name}`) ?? '';
root.style.setProperty('--paisaje', `url("${art('fondo')}")`);
root.style.setProperty('--marco', `url("${art('panel')}")`);
root.style.setProperty('--globo', `url("${assetUrl('interfaz/globos/globo') ?? ''}")`);
root.style.setProperty('--corcho', `url("${assetUrl('interfaz/corcho') ?? ''}")`);
/** Las pantallas del menú comparten el paisaje de la portada. */
export const backdrop = (el: HTMLElement): void => { el.classList.add('scenic'); };
export const fmt = (n: number) => Math.floor(n).toLocaleString(lang());

export const portraits = Object.fromEntries(ELEMENTS.map((e) => [e,
  assetUrl(`personajes/${e}/retrato`) ?? canvas(512, 512, (c) => { c.scale(4, 4); drawCharacter(e)(c); }).toDataURL()])) as Record<Element, string>;

/** Ilustración grande de la selección de personaje. Si falta, el retrato. */
export const posters = Object.fromEntries(ELEMENTS.map((e) => [e, assetUrl(`personajes/${e}/seleccion`) ?? portraits[e]])) as Record<Element, string>;
export const posterTag = (e: Element) => `<img ${posters[e] === portraits[e] ? '' : 'class="poster"'} src="${posters[e]}" alt="">`;

/** Los nombres los escribe quien juega: nunca van al HTML tal cual. */
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Personajes con `"pixel": false` en su sprite.json: sus retratos se suavizan aunque el resto sea pixel art.
const smooth = document.createElement('style');
smooth.textContent = ELEMENTS.filter((e) => spriteConfig(`personajes/${e}`).pixel === false)
  .flatMap((e) => [portraits[e], posters[e], assetUrl(`personajes/${e}/especial`), assetUrl(`personajes/${e}/especial_b`)])
  .filter(Boolean).map((url) => `.pixel img[src="${url}"] { image-rendering: auto; }`).join('\n');
document.head.append(smooth);

export function panel(cls: string, html: string): HTMLElement {
  root.querySelector('.panel')?.remove();
  const el = document.createElement('section');
  el.className = `panel ${cls}`;
  el.innerHTML = html;
  root.append(el);
  return el;
}
export const closePanel = () => root.querySelector('.panel')?.remove();
export const click = (el: ParentNode, sel: string, fn: () => void) => el.querySelector<HTMLElement>(sel)!.addEventListener('click', fn);
tint(root, 'fuego');
// Los botones se piden ya, para que no parpadeen al cambiar de personaje.
for (const e of ELEMENTS) for (const n of [e, `${e}_lleno`]) { const u = assetUrl(`interfaz/botones/${n}`); if (u) new Image().src = u; }
