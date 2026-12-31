import keysText from './es.txt?raw';

/** El juego está escrito en español. Aquí se traduce lo que se ve: cada idioma tiene un archivo con las mismas líneas que `es.txt`.
    En una línea, `{}` es cualquier texto (que también se traduce) y `#`, un número. `{2}{1}` cambia el orden. */
export const LANGS = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français', de: 'Deutsch', ja: '日本語' } as const;
export type Lang = keyof typeof LANGS;
const KEY = 'guardianes-idioma';
const files = import.meta.glob<string>(['./*.txt', '!./es.txt'], { query: '?raw', import: 'default' });

const lines = (t: string) => t.replace(/\r/g, '').split('\n').filter((l) => l && !l.startsWith('## '));
export const KEYS = lines(keysText);

type Rule = { re: RegExp; to: string; weight: number };
/** `nouns`: el idioma escribe los sustantivos con mayúscula. `dot`: los decimales van con punto. */
export interface Book { exact: Map<string, string>; rules: Rule[]; nouns: boolean; dot: boolean }
const WILD = /\{\}|#/g;

export function compile(keys: string[], values: string[], lang: Lang = 'es'): Book {
  const exact = new Map<string, string>(), rules: Rule[] = [];
  keys.forEach((k, i) => {
    if (!k.match(WILD)) { exact.set(k, values[i]); return; }
    const re = k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\}/g, '\u0001').replace(/#/g, '([\\d.,:/∞]+)').replace(/\u0001/g, '(.*?)');
    let n = 0;
    rules.push({ re: new RegExp(`^${re}$`, 's'), to: values[i].replace(WILD, () => `{${++n}}`), weight: k.replace(WILD, '').length });
  });
  // Primero la regla más concreta.
  rules.sort((a, b) => b.weight - a.weight);
  return { exact, rules, nouns: lang === 'de', dot: lang === 'en' || lang === 'ja' };
}

export function translate(book: Book, source: string, miss?: (s: string) => void): string {
  const body = source.trim();
  if (!/\p{L}{2}/u.test(body)) return source;
  const back = (s: string) => source.replace(body, () => s);
  const whole = book.exact.get(body);
  if (whole !== undefined) return back(whole);
  for (const r of book.rules) {
    const m = r.re.exec(body);
    if (m) return back(r.to.replace(/\{(\d)\}/g, (_, i) => translate(book, book.dot ? (m[+i] ?? '').replace(/^(\d+),(\d)$/, '$1.$2') : m[+i] ?? '', miss)));
  }
  // «vida» usa la línea de «Vida».
  const up = body[0].toUpperCase() + body.slice(1), cap = up === body ? undefined : book.exact.get(up);
  if (cap !== undefined) return back(book.nouns || /^\P{Ll}{2}/u.test(cap) ? cap : cap[0].toLowerCase() + cap.slice(1));
  // «Nombre: descripción» con varias frases.
  const at = body.indexOf(': '), rest = at > 0 ? book.exact.get(body.slice(at + 2)) : undefined;
  if (rest !== undefined) return back(`${translate(book, body.slice(0, at), miss)}: ${rest}`);
  // Varias frases o una lista: cada parte por su lado.
  for (const [cut, join] of [[/(?<=[.!?])\s+/, ' '], [/: /, ': '], [/, /, ', ']] as const) {
    const parts = body.split(cut);
    // Las frases que van juntas en una sola línea se traducen de una vez.
    for (let i = 0; i < parts.length; i++) for (let j = parts.length; j > i + 1 && parts.length > 2; j--) {
      const run = parts.slice(i, j).join(join), hit = book.exact.get(run);
      if (hit !== undefined) return back([parts.slice(0, i), [hit], parts.slice(j)].map((g, n) => n === 1 ? hit : g.length ? translate(book, g.join(join), miss) : '').filter(Boolean).join(join));
    }
    if (parts.length > 1) return back(parts.map((p) => {
      const dot = cut.source.startsWith('(') && /[^.]\.$/.test(p) && !book.exact.has(p) ? '.' : '';
      return dot ? (book.exact.has(p.slice(0, -1)) ? book.exact.get(p.slice(0, -1))! + dot : translate(book, p, miss)) : translate(book, p, miss);
    }).join(join));
  }
  if (body.endsWith('.') && body.length > 1) return back(translate(book, body.slice(0, -1), miss) + '.');
  miss?.(body);
  return source;
}

let book: Book | null = null;
let current: Lang = 'es';
let cache = new Map<string, string>();
const missed = new Set<string>();
if (import.meta.env.DEV) (globalThis as unknown as { faltan: Set<string> }).faltan = missed;

export const lang = (): Lang => current;
/** Traduce un texto escrito en español. */
export function tr(source: string): string {
  if (!book) return source;
  let out = cache.get(source);
  if (out === undefined) {
    if (cache.size > 3000) cache = new Map();
    cache.set(source, out = translate(book, source, import.meta.env.DEV ? (s) => missed.add(s) : undefined));
  }
  return out;
}

/* Todo lo que entra en la interfaz pasa por aquí antes de pintarse. Se guarda el original, para poder cambiar de idioma en cualquier momento. */
const ATTRS = ['title', 'alt', 'aria-label', 'placeholder'];
const origin = new WeakMap<Node, { from: string; to: string }>();
const originAttr = new WeakMap<Element, Record<string, { from: string; to: string }>>();
const kept = (n: Node) => !!(n instanceof Element ? n : n.parentElement)?.closest('[translate=no]');

function textNode(n: Text, force = false): void {
  const was = origin.get(n), same = was?.to === n.data;
  if (same && !force) return;
  if (kept(n)) return;
  const from = same ? was!.from : n.data, to = tr(from);
  if (!was && to === from) return;
  origin.set(n, { from, to });
  if (n.data !== to) n.data = to;
}
function attributes(el: Element, force = false): void {
  for (const a of ATTRS) {
    const now = el.getAttribute(a);
    if (!now) continue;
    const all = originAttr.get(el) ?? {}, was = all[a], same = was?.to === now;
    if (same && !force) continue;
    const from = same ? was.from : now, to = tr(from);
    if (!was && to === from) continue;
    all[a] = { from, to };
    originAttr.set(el, all);
    if (now !== to) el.setAttribute(a, to);
  }
}
function sweep(n: Node, force = false): void {
  if (n instanceof Text) return textNode(n, force);
  if (!(n instanceof Element)) return;
  attributes(n, force);
  const w = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const x = w.currentNode; if (x instanceof Text) textNode(x, force); else attributes(x as Element, force); }
}

export async function setLang(next: Lang, save = true): Promise<void> {
  if (save) { try { localStorage.setItem(KEY, next); } catch { /* sin almacenamiento, dura hasta cerrar */ } }
  book = next === 'es' ? null : compile(KEYS, lines(await files[`./${next}.txt`]()), next);
  current = next;
  cache = new Map();
  document.documentElement.lang = next;
  sweep(document.body, true);
}

/** Idioma guardado; si no hay, el del dispositivo; y si no está entre los del juego, inglés. */
function preferred(): Lang {
  let own: string | null = null;
  try { own = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
  const want = [own, ...(navigator.languages ?? [navigator.language])].map((l) => l?.slice(0, 2)).find((l) => l && l in LANGS);
  return (want ?? 'en') as Lang;
}

export async function startLang(): Promise<void> {
  new MutationObserver((list) => {
    if (!book) return;
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach((n) => sweep(n));
      else if (m.type === 'characterData') textNode(m.target as Text);
      else attributes(m.target as Element);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  const l = preferred();
  if (l !== 'es') await setLang(l, false).catch(() => { /* sin el archivo, queda en español */ });
}
