"""Dibujos de Cero absoluto, el especial de Hielo.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I cero.py <assets/efectos> <src/render/vidrio.ts>
   daga_gigante_hielo, corte_hielo, marco_hielo, grietas_hielo y vidrio_hielo (la pantalla partida en trozos)."""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from base import grid, noise, sample, smooth
OUT, TS = sys.argv[1:3]
r = np.random.default_rng(12)
def save(im, n): im.save(f'{OUT}/{n}.webp', quality=88, method=5)
def halo(im, blur, k, c=(90, 190, 255)):
    g = im.getchannel('A').filter(ImageFilter.GaussianBlur(blur)).point(lambda a: min(255, int(a * k)))
    o = Image.new('RGBA', im.size, c + (0,)); o.putalpha(g); o.alpha_composite(im); return o

# --- Daga gigante, con la punta abajo -----------------------------------------
S, W, H = 3, 256, 768
im = Image.new('RGBA', (W * S, H * S)); d = ImageDraw.Draw(im)
P = lambda pts: [((W / 2 + x) * S, y * S) for x, y in pts]
def poly(pts, c): d.polygon(P(pts), fill=c)
NAVY = (14, 40, 104, 255)
left = [(0, 742), (-26, 660), (-40, 520), (-33, 470), (-50, 400), (-42, 330), (-56, 262), (-30, 236)]
right = [(-x, y) for x, y in left]
out = lambda pts, k=1.13: [(x * k + np.sign(x) * 3, y + (10 if y > 700 else 0)) for x, y in pts]
poly(out(left) + out(right)[::-1], NAVY)
poly(left + [(0, 236)], (120, 208, 250, 255)); poly(right + [(0, 236)], (44, 120, 214, 255))
# Biseles: filo claro a la izquierda, facetas internas y nervio central.
poly([(0, 742), (-26, 660), (-40, 520), (-24, 520), (-14, 650)], (232, 251, 255, 255)); poly([(-33, 470), (-50, 400), (-30, 400), (-20, 480)], (240, 253, 255, 255)); poly([(-42, 330), (-56, 262), (-34, 262), (-24, 330)], (240, 253, 255, 255))
poly([(0, 742), (26, 660), (40, 520), (26, 520), (14, 650)], (92, 178, 244, 255)); poly([(33, 470), (50, 400), (32, 400), (22, 480)], (110, 196, 250, 255)); poly([(42, 330), (56, 262), (36, 262), (26, 330)], (110, 196, 250, 255))
poly([(0, 700), (-9, 560), (-9, 250), (0, 240), (9, 250), (9, 560)], (20, 62, 150, 255)); poly([(0, 670), (-4, 560), (-4, 262), (4, 262), (4, 560)], (150, 236, 255, 255))
for y in (300, 372, 446, 520): poly([(0, y - 17), (-8, y), (0, y + 17), (8, y)], (255, 255, 255, 255))
# Guarda de cristales, empuñadura y gema.
for sx in (-1, 1):
    for x0, x1, y1, w in ((22, 116, 262, 24), (18, 92, 196, 20), (16, 62, 160, 15)):
        a = np.array([x0, 226.]); b = np.array([x1, float(y1)]); n = np.array([-(b - a)[1], (b - a)[0]]) / np.linalg.norm(b - a) * w / 2; m = a + (b - a) * .55
        q = lambda *pp: [(sx * p[0], p[1]) for p in pp]
        poly(q(a + n * 1.35, m + n * 1.5, b + (b - a) * .07, m - n * 1.5, a - n * 1.35), NAVY)
        poly(q(a + n, m + n * 1.1, b, a), (88, 180, 246, 255) if sx > 0 else (150, 224, 255, 255)); poly(q(a, b, m - n * 1.1, a - n), (206, 244, 255, 255) if sx < 0 else (160, 226, 255, 255))
poly([(-20, 236), (-15, 70), (15, 70), (20, 236)], NAVY); poly([(-14, 230), (-10, 76), (10, 76), (14, 230)], (38, 74, 158, 255))
for y in range(86, 226, 22): poly([(-14, y + 10), (-12, y), (13, y + 8), (14, y + 18)], (120, 170, 236, 255))
poly([(0, 6), (-28, 42), (0, 84), (28, 42)], NAVY); poly([(0, 14), (-21, 42), (0, 42)], (240, 253, 255, 255)); poly([(0, 14), (21, 42), (0, 42)], (134, 214, 252, 255)); poly([(-21, 42), (0, 76), (0, 42)], (120, 204, 250, 255)); poly([(21, 42), (0, 76), (0, 42)], (48, 126, 218, 255))
poly([(0, 206), (-22, 234), (0, 266), (22, 234)], NAVY); poly([(0, 214), (-16, 234), (0, 258), (0, 234)], (244, 254, 255, 255)); poly([(0, 214), (16, 234), (0, 258), (0, 234)], (110, 200, 250, 255))
save(halo(im.resize((W, H), Image.LANCZOS), 11, .85), 'daga_gigante_hielo')

# --- Corte que recorre la pantalla ---------------------------------------------
x, y = grid(1024, 96); taper = np.clip(1 - np.abs(x) ** 2.6, 0, 1); jag = (sample(x * 3, x * 0, 5, 1.1) - .5) * .5
wide = .3 * taper * (1 + jag); v = np.abs(y) / np.maximum(wide, .012)
a = np.zeros((96, 1024, 4)); core = smooth(.45, .2, v); mid = smooth(1, .75, v); aura = np.exp(-(y / np.maximum(wide * 1.5, .02)) ** 2) * .55 * taper
a[..., :3] = np.array((60, 150, 255)) / 255; a[..., :3] += (np.array((150, 226, 255)) / 255 - a[..., :3]) * mid[..., None]; a[..., :3] += (1 - a[..., :3]) * core[..., None]
a[..., 3] = np.maximum(aura, mid * .95)
save(Image.fromarray((a.clip(0, 1) * 255).astype('uint8')), 'corte_hielo')

# --- Escarcha que cierra los bordes de la pantalla -----------------------------
VW, VH = 1280, 720; x, y = grid(VW, VH)
edge = np.maximum(np.abs(x) ** 1.0, np.abs(y)); n = sample(x * 1.1, y * .62, 31, 1.5); f = sample(x * 4, y * 2.25, 32, 1.1)
ridge = 1 - np.abs(sample(x * 2.2, y * 1.24, 33, 1.7) * 2 - 1); ridge = np.maximum(ridge, 1 - np.abs(sample(x * 3.4, y * 1.9, 34, 1.7) * 2 - 1))
k = smooth(.56, 1.02, edge + (n - .5) * .42 + (ridge - .75) * .28); a = np.zeros((VH, VW, 4)); vein = smooth(.9, .99, ridge)
a[..., :3] = np.array((112, 196, 246)) / 255; a[..., :3] += (np.array((236, 251, 255)) / 255 - a[..., :3]) * np.clip(vein * .9 + f * .5 * k, 0, 1)[..., None]
a[..., 3] = np.clip(k * (.5 + .3 * f + .45 * vein), 0, .95)
save(Image.fromarray((a * 255).astype('uint8')), 'marco_hielo')

# --- La pantalla partida: celdas alrededor de un golpe central -----------------
pts = [(0, 0)]
for q, (n_, rad) in enumerate(((6, .2), (11, .5), (15, .84), (15, 1.2))):
    for i in range(n_):
        t = (i + .5 * (q % 2) + r.uniform(-.22, .22)) / n_ * 2 * np.pi; rr = rad * r.uniform(.88, 1.12); pts.append((np.cos(t) * rr, np.sin(t) * rr))
pts = np.array([p for p in pts if abs(p[0]) < 1.12 and abs(p[1]) < 1.12][:42]); px = np.stack([(pts[:, 0] + 1) * VW / 2, (pts[:, 1] + 1) * VH / 2], 1)
yy, xx = np.mgrid[0:VH, 0:VW]
cell = np.argmin((xx[..., None] - px[:, 0]) ** 2 + (yy[..., None] - px[:, 1]) ** 2, -1)
border = nd.maximum_filter(cell, 3) != nd.minimum_filter(cell, 3)
C, FR = 192, 0; boxes = []
for i in range(len(pts)):
    ys, xs = np.nonzero(cell == i)
    if len(xs) < 1500: continue
    boxes.append((i, (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, max(np.ptp(xs), np.ptp(ys))))
FR = max(b[3] for b in boxes) + 14; strip = Image.new('RGBA', (C * len(boxes), C)); data = []
for j, (i, cx, cy, _) in enumerate(boxes):
    m = np.pad(cell == i, 200); x0, y0 = int(cx - FR / 2) + 200, int(cy - FR / 2) + 200; m = m[y0:y0 + int(FR), x0:x0 + int(FR)]
    dist = nd.distance_transform_edt(m); gy, gx = np.gradient(nd.gaussian_filter(dist, 1.5)); lit = np.clip(.5 - .5 * (gx * .6 + gy * .8), 0, 1)
    u, v_ = np.meshgrid(np.linspace(0, 1, m.shape[1]), np.linspace(0, 1, m.shape[0])); s = r.uniform(.2, .9)
    streak = np.maximum(smooth(.055, .03, np.abs(u + v_ * .6 - .45 - s * .5)), .7 * smooth(.02, .008, np.abs(u + v_ * .6 - .57 - s * .5)))
    bev = smooth(9, 3, dist); rim_ = smooth(3.4, 1.6, dist); a = np.zeros(m.shape + (4,)); base = np.array((96, 178, 236)) / 255 * r.uniform(.8, 1.2)
    a[..., :3] = base + (np.array((225, 247, 255)) / 255 - base) * (np.clip(.25 * v_ + .55 * streak + bev * lit * .9, 0, 1))[..., None]
    a[..., :3] += (np.array((18, 60, 140)) / 255 - a[..., :3]) * (bev * (1 - lit) * .55)[..., None]; a[..., :3] += (1 - a[..., :3]) * (rim_ * (.45 + .5 * lit))[..., None]
    a[..., 3] = m * np.clip(.42 + .34 * streak + .42 * bev + .3 * rim_, 0, 1)
    strip.paste(Image.fromarray((a.clip(0, 1) * 255).astype('uint8')).resize((C, C), Image.LANCZOS), (C * j, 0)); data.append((round(float(cx) / VW * 2 - 1, 3), round(float(cy) / VH * 2 - 1, 3)))
save(strip, 'vidrio_hielo')
line = Image.fromarray((nd.gaussian_filter(border.astype(float), .8) * 1.5).clip(0, 1).__mul__(255).astype('uint8')); w = Image.new('RGBA', (VW, VH), (255, 255, 255, 0)); w.putalpha(line)
save(halo(w, 5, 1.5, (110, 205, 255)), 'grietas_hielo')
open(TS, 'w', encoding='utf8', newline='\n').write(f"""// Generado por herramientas/efectos/cero.py: centro de cada trozo de `vidrio_hielo`, de -1 a 1 en la pantalla.
export const PIECES: [number, number][] = {str([list(p) for p in data])};
/** Parte del ancho y del alto de la pantalla que abarca un cuadro. */
export const PIECE = {{ w: {FR / VW:.4f}, h: {FR / VH:.4f} }};
""")
print(len(boxes), FR, strip.size)
