"""Escudo elemental en 3D, su emblema para la carta, el reloj de arena y la esfera del tiempo lento.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I escudo.py <assets> [fuego hielo luz oscuridad rayo agua viento tierra tiempo reloj]
   efectos/escudo_{elemento}: cúpula que gira; en el juego se dibuja dos veces, detrás y delante del personaje.
   interfaz/cartas/escudo_{elemento} y tiempo: dibujos de sus cartas. efectos/reloj: esfera que se posa en el suelo."""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
from base import grid, sample, smooth
A = sys.argv[1]; WHAT = sys.argv[2:] or ['fuego', 'hielo', 'luz', 'oscuridad', 'rayo', 'agua', 'viento', 'tierra', 'tiempo', 'reloj']
L = np.array([-.5, -.62, .6]); L /= np.linalg.norm(L)
PAL = {'fuego': ((120, 14, 4), (255, 106, 20), (255, 226, 130)), 'hielo': ((16, 62, 150), (92, 190, 255), (236, 252, 255)),
       'luz': ((150, 84, 8), (255, 200, 70), (255, 252, 220)), 'oscuridad': ((22, 4, 48), (134, 44, 230), (255, 120, 220)),
       'rayo': ((14, 26, 140), (70, 130, 255), (230, 246, 255)), 'agua': ((8, 34, 120), (40, 140, 255), (214, 248, 255)),
       'viento': ((8, 80, 60), (64, 210, 140), (232, 255, 236)), 'tierra': ((58, 32, 18), (176, 108, 54), (255, 214, 130)), 'tiempo': ((60, 28, 130), (176, 130, 255), (255, 244, 214)),
       'metal': ((44, 46, 84), (132, 150, 236), (232, 244, 255)), 'flora': ((18, 70, 20), (120, 200, 58), (246, 255, 190)), 'astral': ((18, 10, 60), (112, 84, 246), (255, 232, 180))}
def hexes(u, v):
    """Distancia al borde del hexágono más cercano (0 en el borde) y un número por celda."""
    s = np.array([1, np.sqrt(3)]); p = np.stack([u, v], -1)
    a = np.mod(p, s) - s / 2; b = np.mod(p - s / 2, s) - s / 2
    g = np.where((a ** 2).sum(-1, keepdims=True) < (b ** 2).sum(-1, keepdims=True), a, b); c = np.round((p - g) * 2)
    q = abs(g); return .5 - np.maximum(q[..., 0] * .5 + q[..., 1] * np.sqrt(3) / 2, q[..., 0]), np.mod(np.sin(c[..., 0] * 12.99 + c[..., 1] * 78.2) * 43758.5, 1)
def skin(el, lon, lat, k):
    """Brillo (0 a 1) y cuerpo (0 a 1) del dibujo de cada elemento sobre la esfera. lon y lat, en vueltas; k, instante del ciclo."""
    if el == 'fuego':
        w = lon * 4 + .16 * np.sin(lat * 11 + k * 2 * np.pi) + .1 * np.sin(lon * 6 * np.pi + lat * 7 + k * 2 * np.pi); n = sample(w, lat * .8 + k, 3, 2.1); e = abs(2 * n - 1); v = smooth(.3, .0, e) * (.5 + .5 * smooth(-.5, .4, lat)); return v, .35 + .65 * smooth(.6, .0, e)
    if el == 'hielo':
        e, r = hexes((lon + k / 7) * 7, lat * 7 * .95); f = .25 + .6 * r; return np.maximum(smooth(.07, .02, e), f * .35 + .55 * smooth(.55, 1, r) * smooth(.3, .1, abs(np.mod(r + k, 1) - .5))), f
    if el == 'agua':
        n = sample(lon * 3 + .08 * np.sin(lat * 16 + k * 2 * np.pi), lat * 1.4 + k, 31, 2.1); m = sample(lon * 2 - k, lat * 1.1, 32, 2.); return np.maximum(smooth(.1, .0, abs(2 * n - 1)), .7 * smooth(.08, .0, abs(2 * m - 1))), .3 + .4 * n
    if el == 'viento':
        n = sample(lon * 1 + k, lat * 3.2 + lon * 2, 41, 1.9); return smooth(.62, .78, n) * .9, .15 + .3 * n
    if el == 'tierra':
        e, r = hexes((lon + k / 5) * 5, lat * 5 * .95); return np.maximum(smooth(.035, .0, e) * .95, .25 * r), .75 + .5 * r
    if el == 'tiempo':
        a = (lon * 12 + k) % 1; tick = smooth(.06, .02, abs(a - .5)) * smooth(.12, .1, abs(lat - .02)); band = sum(np.exp(-((abs(lat - .02) - q) / .007) ** 2) for q in (.12, .15, .33)); e, r = hexes((lon - k / 9) * 9, lat * 9 * .95); return np.clip(np.maximum.reduce([tick, band, smooth(.03, .0, e) * .4]), 0, 1), .2 + .25 * r
    if el == 'metal':
        e, r = hexes((lon + k / 6) * 6, lat * 6 * .95); n = sample(lon * 2 - k, lat * 1.2, 51, 2.); return np.maximum(smooth(.05, .012, e), .8 * smooth(.07, .0, abs(2 * n - 1))), .3 + .5 * r
    if el == 'flora':
        # Hojas nervadas que se solapan.
        u, v = (lon + k / 8) * 8, lat * 8; row = np.floor(v); u = u + .5 * (row % 2); a, b = u % 1 - .5, v % 1; w = .47 * np.sin(np.pi * np.clip(b, 0, 1)) ** .7; q = abs(a) / np.maximum(w, 1e-3)
        return np.maximum.reduce([smooth(.2, .05, abs(q - 1)), .7 * smooth(.05, .015, abs(a)) * (q < 1), .4 * smooth(.2, .05, abs(((b - abs(a) * 1.2) * 5) % 1 - .5)) * (q < 1)]), .2 + .5 * (q < 1)
    if el == 'astral':
        c = lon * 14 + k * 2, lat * 9; i, j = np.floor(c[0]), np.floor(c[1]); h = lambda s: np.mod(np.sin((i % 14) * 12.99 + j * 78.2 + s) * 43758.5, 1); d = np.hypot(c[0] - i - .2 - .6 * h(0), c[1] - j - .2 - .6 * h(3)); n = sample(lon * 2 + k, lat * 1.1, 61, 2.)
        band = sum(np.exp(-((abs(lat - .1 * np.sin(lon * 2 * np.pi + s)) - .02) / .008) ** 2) for s in (0, 2.1)); return np.clip(np.maximum.reduce([smooth(.16, .02, d) * (h(7) > .45), .75 * band, .45 * smooth(.6, .85, n)]), 0, 1), .3 + .5 * n
    if el == 'luz':
        e, r = hexes((lon + k / 10) * 10, lat * 10 * .95); b = np.exp(-((abs(lat) - .13) / .008) ** 2) + np.exp(-((abs(lat) - .02) / .005) ** 2)
        star = smooth(.05, .0, abs(e - .28)) * (r > .55); return np.clip(np.maximum.reduce([smooth(.06, .015, e) * .8, b, star]), 0, 1), .18 + .3 * r
    if el == 'oscuridad':
        n = sample(lon * 2 + lat * 1.6 + k, lat * 1.2 + .1 * np.sin(lon * 4 * np.pi), 9, 2.0); w = abs(2 * n - 1); return smooth(.12, .0, w) * .95, .35 + .65 * smooth(.3, .75, n)
    n = sample(lon * 2 + k, lat * 1.3 + .3 * np.sin(k * 2 * np.pi), 14, 2.15); m = sample(lon * 3 - k, lat * 2 + k, 21, 2.0)
    return np.maximum(smooth(.13, .02, abs(2 * n - 1)), .75 * smooth(.09, .01, abs(2 * m - 1))), .3 + .3 * n
def put(d, rgb, a):
    a = np.clip(a, 0, 1)[..., None]; o = a + d[..., 3:] * (1 - a)
    d[..., :3] = (np.asarray(rgb, float) * a + d[..., :3] * d[..., 3:] * (1 - a)) / np.maximum(o, 1e-6); d[..., 3:] = o
def image(d, size): return Image.fromarray(np.concatenate([d[..., :3].clip(0, 255), d[..., 3:].clip(0, 1) * 255], -1).round().astype('uint8')).resize(size, Image.LANCZOS)
def mix(a, b, t): return np.array(a, float) + (np.array(b, float) - np.array(a, float)) * np.clip(t, 0, 1)[..., None]

def dome(el, N=256, F=16, SS=2):
    dark, mid, light = PAL[el]; x, y = grid(N * SS); R = .84; d = np.hypot(x, y); inside = smooth(R + .008, R - .008, d)
    z = np.sqrt(np.maximum(0, R * R - d * d)) / R; nx, ny = x / R, y / R
    # Un poco vista desde arriba: el polo asoma.
    c, s = np.cos(.42), np.sin(.42); py, pz = ny * c + z * s * -1, ny * s + z * c
    lon = np.arctan2(nx, pz) / (2 * np.pi); lat = np.arcsin(np.clip(py, -1, 1)) / np.pi; fres = (1 - z) ** 2.2; lit = np.clip(nx * L[0] + ny * L[1] + z * L[2], 0, 1)
    out = []
    for f in range(F):
        v, body = skin(el, lon, lat, f / F); im = np.zeros(x.shape + (4,))
        put(im, np.broadcast_to(np.array(mid), x.shape + (3,)), .7 * np.exp(-np.maximum(0, d - R) / .05) * smooth(1, .86, d) * (d > R - .02))
        col = mix(dark, mid, .25 + .6 * lit + .3 * fres); col = col + (np.array(light) - col) * np.clip(v * (.65 + .5 * lit) + fres * .55, 0, 1)[..., None]
        # Casi transparente en el centro para que se vea al personaje.
        put(im, col, inside * np.clip(.07 + .16 * body + .62 * v * (.45 + .55 * fres ** .5) + .85 * fres, 0, .97))
        put(im, np.full(x.shape + (3,), 255.), inside * .75 * smooth(1.05, .5, np.hypot((x * .78 + y * .62 + .56) / .07, (x * -.62 + y * .78 + .03) / .25)))
        out.append(image(im, (N, N)))
    sh = Image.new('RGBA', (N * F, N)); [sh.paste(i, (n * N, 0)) for n, i in enumerate(out)]; sh.save(f'{A}/efectos/escudo_{el}.webp', quality=78, method=6); print(el, 'cúpula')

def emblem(el, N=192, SS=4):
    dark, mid, light = PAL[el]; M = N * SS; x, y = grid(M)
    # Silueta de escudo como máscara; el relieve sale de la distancia al borde.
    t = np.clip((y + .82) / 1.66, 0, 1); half = .7 * np.where(t < .38, 1, np.sqrt(np.maximum(0, 1 - np.maximum(0, (t - .38) / .62) ** 2.1))); top = -.74 - .1 * np.cos(np.clip(x / .7, -1, 1) * np.pi)
    mask = (abs(x) < half) & (y > top) & (y < .85); dist = nd.distance_transform_edt(mask) / M * 2
    rimw = .13; h = np.where(dist < rimw, np.sqrt(np.maximum(0, 1 - ((dist / rimw) * 2 - 1) ** 2)) * .06, .055 * (1 - np.exp(-(dist - rimw) / .22)))
    h = nd.gaussian_filter(h, SS * .9); gy, gx = np.gradient(h, 2 / M); n = np.stack([-gx, -gy, np.ones_like(h) * .75], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    lit = np.clip((n * L).sum(-1), 0, 1); spec = np.clip((n * ((L + [0, 0, 1]) / np.linalg.norm(L + [0, 0, 1]))).sum(-1), 0, 1) ** 40
    v, body = skin(el, x * .16 + .5, y * .16, .3); field = mix(dark, mid, .1 + .75 * lit * (.5 + .6 * body)); field = field + (np.array(light) - field) * np.clip(v * .8, 0, 1)[..., None]
    metal = mix((70, 44, 26), (255, 226, 150), lit ** 1.3 * 1.15) if el in ('fuego', 'luz', 'tierra', 'tiempo', 'flora', 'astral') else mix((34, 38, 62), (236, 242, 255), lit ** 1.3 * 1.1)
    m = smooth(rimw + .012, rimw - .012, dist)[..., None]; col = field * (1 - m) + metal * m; col = col + (255 - col) * (spec * .85)[..., None]
    im = np.zeros((M, M, 4)); g = nd.gaussian_filter(mask.astype(float), M * .03); put(im, np.broadcast_to(np.array(mid), im[..., :3].shape), g * .9)
    put(im, np.full(im[..., :3].shape, 14.), nd.binary_dilation(mask, iterations=SS * 2).astype(float)); put(im, col, mask.astype(float))
    image(im, (N, N)).save(f'{A}/interfaz/cartas/escudo_{el}.webp', quality=92, method=6)

def hourglass(N=192, SS=4):
    M = N * SS; x, y = grid(M); im = np.zeros((M, M, 4)); ca, sa = np.cos(.2), np.sin(.2); x, y = x * ca + y * sa, -x * sa + y * ca
    full = np.full(x.shape + (3,), 255.)
    put(im, np.broadcast_to(np.array((70, 210, 255.)), full.shape), .85 * np.exp(-(np.hypot(x / .8, y) / .72) ** 4) * .7)
    def turned(r, on, dark, light, a, gloss=30):
        q = np.clip(x / np.maximum(r, 1e-4), -1, 1); nz = np.sqrt(1 - q * q); lit = np.clip(q * L[0] + nz * L[2] + .25, 0, 1); s = np.clip(q * L[0] * .8 + nz * .82, 0, 1) ** gloss
        put(im, mix(dark, light, lit) * (1 - s[..., None] * .6) + 255 * .6 * s[..., None], a * on * (abs(x) < r))
        return q
    r = .06 + .4 * np.sin(np.clip(abs(y) / .62, 0, 1) * np.pi * .62) ** .9; g = abs(y) < .6
    put(im, np.full(full.shape, 12.), (abs(x) < r + .025) * g * .9); turned(r, g, (20, 40, 110), (140, 220, 255), .85)
    top = g & (y > -.36) & (y < -.02); low = g & (y > .28 + .22 * np.abs(x) / .4) ; sand = ((190, 90, 20), (255, 232, 130))
    turned(r - .035, top, *sand, 1, 60); turned(r - .035, low, *sand, 1, 60); put(im, np.broadcast_to(np.array((255, 226, 120.)), full.shape), (abs(x) < .014) * (y > -.05) * (y < .4) * 1.)
    put(im, full, .75 * g * smooth(.03, .012, abs(x + r * .62)) * (abs(y) > .12))
    for s in (-1, 1):
        for a, b, w in ((.58, .68, .52), (.68, .8, .6)):
            on = (y * s > a) & (y * s < b); put(im, np.full(full.shape, 12.), ((y * s > a - .02) & (y * s < b + .02) & (abs(x) < w + .02)) * 1.); turned(np.full_like(x, w), on, (84, 44, 14), (255, 220, 130), 1)
    for s in (-1, 1): q = x - s * .5; on = (abs(q) < .045) & (abs(y) < .59); put(im, mix((84, 44, 14), (255, 226, 150), .75 - abs(q + .012) / .05), on * 1.)
    image(im, (N, N)).save(f'{A}/interfaz/cartas/tiempo.webp', quality=92, method=6)

def dial(N=640, SS=2):
    M = N * SS; im = Image.new('RGBA', (M, M)); d = ImageDraw.Draw(im); c = M / 2; font = ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf', int(M * .062)); cy, gd = (120, 226, 255), (255, 226, 150)
    ring = lambda r, w, col, a: d.ellipse([c - r * c, c - r * c, c + r * c, c + r * c], outline=col + (a,), width=int(w * c))
    d.ellipse([c * .06, c * .06, M - c * .06, M - c * .06], fill=(10, 34, 92, 105))
    for r, w, col, a in ((.94, .02, gd, 255), (.9, .008, cy, 220), (.68, .012, gd, 235), (.64, .006, cy, 200), (.3, .012, gd, 220), (.1, .02, gd, 255)): ring(r, w, col, a)
    P = lambda r, a: (c + r * c * np.cos(a), c + r * c * np.sin(a))
    for i in range(60): a = i * np.pi / 30; d.line([P(.9 if i % 5 else .87, a), P(.935, a)], fill=gd + (230,), width=int(c * (.006 if i % 5 else .014)))
    for i in range(24):                                     # Engranaje del centro.
        a = i * np.pi / 12; d.polygon([P(.3, a - .07), P(.35, a - .045), P(.35, a + .045), P(.3, a + .07)], fill=gd + (210,))
    for j in range(2):
        q = [P(.63, j * np.pi / 6 + k * np.pi / 3 * 2 - np.pi / 2) for k in range(3)]; q2 = [P(.63, np.pi + j * np.pi / 6 + k * np.pi / 3 * 2 - np.pi / 2) for k in range(3)]
        for t in (q, q2): d.line(t + [t[0]], fill=cy + (130,), width=int(c * .007))
    for i, t in enumerate(('XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')):
        g = Image.new('RGBA', (int(M * .2),) * 2); ImageDraw.Draw(g).text((g.width / 2, g.height / 2), t, font=font, fill=(255, 246, 214, 255), anchor='mm'); g = g.rotate(-i * 30, Image.BICUBIC); x, y = P(.785, i * np.pi / 6 - np.pi / 2); im.alpha_composite(g, (int(x - g.width / 2), int(y - g.height / 2)))
    g = im.filter(ImageFilter.GaussianBlur(M * .008)); im = Image.alpha_composite(g, im).resize((N, N), Image.LANCZOS); im.save(f'{A}/efectos/reloj.webp', quality=90, method=6)

for w in WHAT:
    if w == 'reloj': hourglass(); dial()
    else: emblem(w); dome(w)
