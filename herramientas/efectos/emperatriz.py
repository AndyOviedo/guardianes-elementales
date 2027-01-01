"""Transformación de Hielo: alas de cristal que se abren, corona y la imagen de la tienda.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I emperatriz.py <assets>"""
import math, os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageFilter
from base import smooth
ROOT = sys.argv[1]; OUT = f'{ROOT}/efectos'
def ramp(t, *stops):
    xs = [s[0] for s in stops]; return np.stack([np.interp(t, xs, [s[1][c] for s in stops]) for c in range(3)], -1)
def img(c, a): return Image.fromarray(np.concatenate([np.clip(c, 0, 255), np.clip(a, 0, 1)[..., None] * 255], -1).round().astype('uint8'))

def shard(w, h, seed, belly=.34):
    """Hoja de cristal: base abajo y punta arriba, con una arista central, tallas al sesgo y el canto encendido."""
    rng = np.random.default_rng(seed); yy, xx = np.mgrid[0:h, 0:w]; u = 1 - (yy + .5) / h; x = (xx + .5) / w * 2 - 1
    x = x - .2 * np.sin(u * 2.2) + .1
    knots = [0, .1, belly, .7, 1]; half = np.interp(u, knots, [.1, .5, .8, .44, 0]) + 1e-3; ridge = np.interp(u, knots, [0, -.12, .1, -.04, 0]) * half * 2
    q = abs(x) / half; a = smooth(1.02, .95, q)
    left = x < ridge; c = ramp(u, (0, (42, 104, 220)), (.35, (86, 176, 250)), (.75, (170, 232, 255)), (1, (244, 254, 255)))
    c = np.where(left[..., None], c * .55 + 255 * .45 * np.array([.88, .97, 1]), c * np.array([.55, .74, .96]))
    for _ in range(5):  # tallas: planos que cambian de luz al cruzar una línea
        k, m, s = rng.uniform(.1, .9), rng.uniform(-.5, .5), rng.uniform(-.2, .22); side = (u - k - m * x > 0) & (left == (rng.random() < .5))
        c = np.where(side[..., None], c + s * 255 * np.array([.55, .8, 1]), c)
        line = np.exp(-((u - k - m * x) / .006) ** 2) * (left == (s > 0)); c = c + (255 - c) * (line * .5)[..., None]
    c = c + (255 - c) * (np.exp(-((x - ridge) / .07) ** 2) * .9)[..., None]
    c = c + (np.array([226, 250, 255]) - c) * (smooth(.78, .97, q) * .8)[..., None]
    return img(c, a * (.72 + .28 * smooth(.2, .9, q) + .1 * u))
BIG = [shard(96, 420, i) for i in range(5)]; MID = [shard(110, 320, 10 + i) for i in range(4)]; SMALL = [shard(120, 230, 20 + i, .42) for i in range(4)]

# --- Ala derecha. La raíz queda en (0.12, 0.74) del cuadro. ---
W, H, S = 320, 448, 2; U = 196 * S; RX, RY = .12 * W * S, .74 * H * S
def put(cv, f, px, py, ang, length, wide):
    l = max(4, int(length * U)); f = f.resize((max(3, int(wide * U)), l), Image.LANCZOS)
    p = Image.new('RGBA', (l * 2, l * 2)); p.paste(f, (l - f.width // 2, 0)); p = p.rotate(ang - 90, Image.BICUBIC)
    cv.alpha_composite(p, (int(RX + px * U) - l + W * S, int(RY - py * U) - l + H * S))
def wing(o):
    cv = Image.new('RGBA', (W * S * 3, H * S * 3)); mix = lambda a, b: a + (b - a) * o
    pts = [(0, 0), (mix(.05, .28), mix(.22, .26)), (mix(.12, .46), mix(.42, .7)), (mix(.16, .64), mix(.5, .92))]
    def on(t): t = min(.9999, max(0, t)) * 3; i = int(t); k = t - i; return tuple(pts[i][j] + (pts[i + 1][j] - pts[i][j]) * k for j in (0, 1))
    for i in range(9):
        t = i / 8; ang = mix(-80 + 22 * t, -66 + 136 * t ** 1.1); ln = mix(.45 + .25 * t, (.44 + .56 * math.sin(math.pi * (.14 + .66 * t))) * (1 if i % 2 else .84))
        put(cv, BIG[i % 5], *on(.06 + .94 * t), ang, ln, .17)
    for f, n, ln, wd, turn in ((MID, 8, .44, .135, 9), (SMALL, 9, .25, .12, 18)):
        for i in range(n): t = i / (n - 1); put(cv, f[i % 4], *on(.03 + .95 * t), mix(-76 + 24 * t, -60 + 130 * t ** 1.08 + turn * (t - .3)), ln * mix(.8, .8 + .35 * t) * (1 if i % 2 else .86), wd)
    for i in range(4): put(cv, SMALL[i], *[(a + b) / 2 for a, b in zip(pts[min(i, 2)], pts[min(i, 2) + 1])], math.degrees(math.atan2(pts[min(i, 2) + 1][1] - pts[min(i, 2)][1], pts[min(i, 2) + 1][0] - pts[min(i, 2)][0])), .3, .1)
    cv = cv.crop((W * S, H * S, W * S * 2, H * S * 2)); glow = Image.new('RGBA', cv.size, (70, 160, 255, 0)); glow.putalpha(cv.getchannel('A').filter(ImageFilter.GaussianBlur(9 * S)).point(lambda v: int(v * .6)))
    glow.alpha_composite(cv); return glow.resize((W, H), Image.LANCZOS)
frames = [wing(1 - (1 - i / 9) ** 1.7) for i in range(10)]
strip = Image.new('RGBA', (W * 10, H))
for i, f in enumerate(frames): strip.paste(f, (i * W, 0))
strip.save(f'{OUT}/ala_hielo.webp', quality=90, method=6)

def crown():
    """Cristales en abanico sobre un aro visto de perspectiva: los de atrás asoman por detrás del aro."""
    n = 640; cv = Image.new('RGBA', (n, n)); cx, cy, rx, ry = n / 2, n * .66, n * .33, n * .1
    def spike(a, tall, wide, dark):
        x, y = cx + math.sin(a) * rx, cy + math.cos(a) * ry; l = int(n * tall); f = SMALL[int(abs(a) * 7) % 4].resize((int(n * wide), l), Image.LANCZOS)
        if dark: f = Image.merge('RGBA', [c.point(lambda v, k=k: int(v * k)) for c, k in zip(f.split(), (.5, .66, .86, 1))])
        p = Image.new('RGBA', (l * 2, l * 2)); p.paste(f, (l - f.width // 2, int(l * .04))); p = p.rotate(-math.degrees(math.sin(a) * .42), Image.BICUBIC); cv.alpha_composite(p, (int(x) - l, int(y) - l))
    def band(front):
        yy, xx = np.mgrid[0:n, 0:n]; d = np.hypot((xx - cx) / rx, (yy - cy) / ry); dy = (yy - cy) / ry; rim = np.zeros((n, n)); a = np.arctan2(yy - cy, xx - cx)
        y0 = cy + (1 if front else -1) * ry * np.sqrt(np.clip(1 - ((xx - cx) / rx) ** 2, 0, 1)); t = (yy - y0) / (n * .036); rim = (abs(t) < 1) * (abs(xx - cx) < rx)
        c = ramp((t + 1) / 2, (0, (236, 252, 255)), (.3, (128, 206, 255)), (.75, (48, 112, 226)), (1, (150, 220, 255))) * (1 if front else .55); c = c + 90 * (np.sin(xx / n * 60) > .8)[..., None]
        cv.alpha_composite(img(c, rim))
    for a in (2.5, 3.14, -2.5): spike(a, .3, .13, True)
    band(False)
    for a, t in ((1.35, .28), (-1.35, .28), (.72, .4), (-.72, .4), (0, .56)): spike(a, t, .15 if t < .5 else .18, False)
    band(True)
    yy, xx = np.mgrid[0:n, 0:n]; d = abs(xx - cx) / 34 + abs(yy - cy - ry) / 46; c = ramp(np.clip(d, 0, 1), (0, (255, 255, 255)), (.5, (96, 226, 255)), (1, (20, 70, 200))); c = np.where((xx < cx)[..., None], c, c * .78); cv.alpha_composite(img(c, smooth(1.05, .97, d)))
    glow = Image.new('RGBA', cv.size, (90, 180, 255, 0)); glow.putalpha(cv.getchannel('A').filter(ImageFilter.GaussianBlur(20)).point(lambda v: int(v * .6))); glow.alpha_composite(cv); return glow.resize((160, 160), Image.LANCZOS), glow
small, big = crown(); small.save(f'{OUT}/corona_hielo.webp', quality=92, method=6)

# --- Imagen de la tienda: ella, de frente, ya transformada. ---
hero = Image.open(f'{ROOT}/personajes/hielo/frente.webp').convert('RGBA'); box = hero.getbbox(); hero = hero.crop(box); hero = hero.resize((round(hero.width * 520 / hero.height), 520), Image.LANCZOS)
cv = Image.new('RGBA', (720, 720)); w = frames[9].resize((370, 518), Image.LANCZOS); cx = 360
for im, side in ((w, 1), (w.transpose(Image.FLIP_LEFT_RIGHT), -1)): cv.alpha_composite(im, (int(cx + 6 - .12 * 370) if side > 0 else int(cx - 6 - .88 * 370), int(470 - .74 * 518)))
halo = Image.new('RGBA', cv.size, (120, 205, 255, 0)); m = Image.new('L', cv.size); m.paste(hero.getchannel('A'), (cx - hero.width // 2, 185)); halo.putalpha(m.filter(ImageFilter.GaussianBlur(13))); cv.alpha_composite(halo)
cv.alpha_composite(hero, (cx - hero.width // 2, 185)); c = big.resize((190, 190), Image.LANCZOS); cv.alpha_composite(c, (cx - 95, 62))
cv.resize((440, 440), Image.LANCZOS).save(f'{ROOT}/interfaz/emperatriz.webp', quality=90, method=6)
