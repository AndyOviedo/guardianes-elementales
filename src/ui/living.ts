import INFO_JSON from '../../assets/interfaz/menu/vivos.json';
import { CHARACTERS, type Element } from '../data/characters';
import { art } from './common';
import { look } from '../render/quality';

/** Medidas de una ilustración viva, en partes de su ancho y alto. Las genera `herramientas/menu/vivos.py`. */
interface Living {
  w: number; h: number;
  /** Centro, radios y altura del cuello. */
  head: number[];
  foot: number;
  /** Energía: amplitud, frecuencia, velocidad y chispeo. */
  wave: number[];
}
const INFO = INFO_JSON as unknown as Record<Element, Living>;
export const livingRatio = (e: Element): number => INFO[e].w / INFO[e].h;

/** Cada ilustración deja otro espacio al personaje: cuánto agrandarla para que todos midan lo mismo, y dónde tiene los pies. */
const BODY: Record<Element, [size: number, feet: number]> = {
  fuego: [0.95, 0.86], hielo: [1, 0.8], luz: [1.2, 0.95], oscuridad: [1.11, 0.94], rayo: [0.84, 0.92],
  agua: [1.17, 0.95], viento: [0.95, 0.87], tierra: [0.87, 0.92], tiempo: [0.95, 0.88],
  metal: [0.87, 0.93], flora: [1, 0.94], astral: [1.03, 0.91],
};

/** Margen alrededor del dibujo para que nada se corte al moverse. */
const PAD = 0.03;

const VERTEX = `#version 300 es
in vec2 a; out vec2 v; void main() { v = vec2(a.x, 1. - a.y) * ${(1 + PAD * 2).toFixed(3)} - ${PAD.toFixed(3)}; gl_Position = vec4(a * 2. - 1., 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D pic, map;
uniform float t, foot, ratio; uniform vec4 wave, head; uniform float neck; uniform vec3 tint;
const float TAU = 6.2832;
vec3 tile(vec2 p, float k) { return texture(map, vec2((clamp(p.x, .004, .996) + k) / 3., clamp(p.y, .004, .996))).rgb; }
float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }
void main() {
  vec2 p = v, q = p;
  // Respira: crece desde los pies.
  float up = smoothstep(foot, head.y, p.y);
  q.y += sin(t * TAU / 3.8) * .0045 * up;
  q.x += sin(t * TAU / 5.3) * .0022 * up;
  // La cabeza se ladea sobre el cuello un poco después.
  vec2 c = vec2(head.x, neck), d = (p - c) * vec2(ratio, 1);
  float near = 1. - smoothstep(.75, 1.7, length((p - head.xy) / head.zw)), turn = sin(t * TAU / 4.6 - .7) * .017 * near;
  q += vec2(-d.y / ratio, d.x) * turn;
  // Pelo y ropa: la onda llega más tarde a la punta.
  vec3 s = tile(q, 0.), e = tile(q, 1.);
  vec2 sway = (s.rg - .502) * 2.;
  if (dot(sway, sway) < .0002) sway = vec2(0);
  q += sway * vec2(1. / ratio, 1) * (sin(t * 1.75 - s.b * 2.1 + p.x * 3.) * .016 + sin(t * 3.1 - s.b * 3.4) * .004);
  // Piezas sueltas: cada una con su compás.
  float k = e.b * 40.;
  q += e.g * vec2(sin(t * .8 + k) * .005, sin(t * 1.25 + k * 1.7) * .0095);
  // Fuego, agua, viento y rayos.
  q += e.r * wave.x * vec2(sin(q.y * wave.y + t * wave.z + q.x * wave.y * .5), .7 * sin(q.x * wave.y * .8 + t * wave.z * .77 + q.y * 7.));
  vec4 col = texture(pic, q);
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) col = vec4(0);
  // Luz que late, y chispazos si es un rayo.
  float glow = tile(q, 2.).r, beat = .5 + .5 * sin(t * 2.1 + q.y * 5.), fizz = hash(floor(t * 11.) + floor(e.b * 9.));
  float lum = dot(col.rgb, vec3(.3, .5, .2));
  col.rgb += col.rgb * glow * smoothstep(.25, .8, lum) * beat * .34;
  col *= 1. - e.r * wave.w * fizz;
  // Motas del color del elemento que suben.
  float m = 0.;
  for (int i = 0; i < 16; i++) {
    float n = float(i), life = fract(t * (.07 + .06 * hash(n)) + hash(n + 40.));
    vec2 at = vec2(hash(n + 7.) * .9 + .05 + sin(t * .9 + n) * .02, 1. - life * (.7 + .3 * hash(n + 3.)));
    float r = .0035 + .0045 * hash(n + 11.), far = length((p - at) * vec2(ratio, 1));
    m += (smoothstep(r, 0., far) + .35 * smoothstep(r * 3.5, 0., far)) * sin(life * 3.1416);
  }
  m = min(m, 1.) * .85;
  o = vec4(col.rgb + mix(tint, vec3(1), m * .5) * m, min(1., col.a + m * .7));
}`;

interface Art { pic: WebGLTexture; map: WebGLTexture }
let canvas: HTMLCanvasElement | undefined;
let gl: WebGL2RenderingContext | null = null;
let program: WebGLProgram;
let spots: Record<string, WebGLUniformLocation | null> = {};
let broken = false;
const loaded = new Map<Element, Art>();
let running = 0;

function start(): boolean {
  if (gl) return true;
  if (broken) return false;
  canvas = document.createElement('canvas');
  gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { broken = true; return false; }
  // Si el dispositivo retira el contexto, queda el dibujo quieto.
  canvas.addEventListener('webglcontextlost', () => { broken = true; gl = null; loaded.clear(); canvas!.closest('.living')?.classList.remove('on'); });
  const g = gl, part = (kind: number, src: string) => { const s = g.createShader(kind)!; g.shaderSource(s, src); g.compileShader(s); g.attachShader(program, s); };
  program = g.createProgram()!;
  part(g.VERTEX_SHADER, VERTEX);
  part(g.FRAGMENT_SHADER, FRAGMENT);
  g.linkProgram(program);
  if (!g.getProgramParameter(program, g.LINK_STATUS)) { console.warn('Ilustración viva:', g.getProgramInfoLog(program)); broken = true; gl = null; return false; }
  g.useProgram(program);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
  const a = g.getAttribLocation(program, 'a');
  g.enableVertexAttribArray(a);
  g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  spots = Object.fromEntries(['pic', 'map', 't', 'foot', 'ratio', 'wave', 'head', 'neck', 'tint'].map((n) => [n, g.getUniformLocation(program, n)]));
  ['pic', 'map'].forEach((n, i) => g.uniform1i(spots[n], i));
  return true;
}

async function texture(name: string, smooth: boolean): Promise<WebGLTexture> {
  const img = new Image();
  img.src = art(name);
  await img.decode();
  const g = gl;
  if (!g) throw new Error('sin WebGL');
  const x = g.createTexture()!;
  g.activeTexture(g.TEXTURE3);
  g.bindTexture(g.TEXTURE_2D, x);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, smooth);
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, smooth ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR);
  if (smooth) g.generateMipmap(g.TEXTURE_2D);
  return x;
}
async function load(e: Element): Promise<Art> {
  const has = loaded.get(e);
  if (has) { loaded.delete(e); loaded.set(e, has); return has; }
  const [pic, map] = await Promise.all([texture(e, true), texture(`${e}_mapa`, false)]);
  const now = { pic, map };
  loaded.set(e, now);
  // Solo se guardan los tres últimos: en un móvil la memoria cuenta.
  for (const [old, a] of loaded) { if (loaded.size <= 3) break; loaded.delete(old); for (const x of Object.values(a)) gl?.deleteTexture(x); }
  return now;
}

/** Pone en `host` la ilustración del personaje y la anima. Es un vaivén leve, así que también se mueve
    con «reducir movimiento». Sin WebGL queda quieta. */
export function showLiving(host: HTMLElement, e: Element): void {
  const turn = ++running, i = INFO[e];
  host.classList.add('living');
  host.classList.remove('on');
  host.style.aspectRatio = `${i.w}/${i.h}`;
  const [size, feet] = BODY[e], tall = 88 * size;
  host.style.height = `${tall}%`;
  host.style.bottom = `${25 - (1 - feet) * tall}%`;
  const still = host.querySelector('img') ?? host.appendChild(new Image());
  still.alt = '';
  still.src = art(e);
  if (!look.living || !start()) return;
  load(e).then((a) => {
    if (turn !== running || !gl || !canvas || !host.isConnected) return;
    const g = gl, c = canvas, color = CHARACTERS[e].color;
    host.append(c);
    [a.pic, a.map].forEach((x, k) => { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, x); });
    g.uniform1f(spots.foot, i.foot);
    g.uniform1f(spots.ratio, i.w / i.h);
    g.uniform1f(spots.neck, i.head[4]);
    g.uniform4fv(spots.wave, i.wave);
    g.uniform4fv(spots.head, i.head.slice(0, 4));
    g.uniform3f(spots.tint, (color >> 16) / 255, (color >> 8 & 255) / 255, (color & 255) / 255);
    const born = performance.now();
    let last = 0;
    const frame = (now: number) => {
      if (turn !== running || !host.isConnected || !gl) return;
      requestAnimationFrame(frame);
      // 40 cuadros por segundo bastan y gastan menos batería.
      if (now - last < 24) return;
      last = now;
      const box = host.getBoundingClientRect(), zoom = Math.min(devicePixelRatio, 2) * (1 + PAD * 2), w = Math.round(box.width * zoom), h = Math.round(box.height * zoom);
      if (!w || !h) return;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; g.viewport(0, 0, w, h); }
      g.uniform1f(spots.t, Math.max(0, now - born) / 1000);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      host.classList.add('on');
    };
    requestAnimationFrame(frame);
  }).catch(() => { /* queda el dibujo quieto */ });
}
