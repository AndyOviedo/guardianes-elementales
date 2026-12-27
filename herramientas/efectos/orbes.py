"""Orbes de experiencia en 3D y círculo del jefe de dominio.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I orbes.py <assets/efectos>
   orbe_{a,b,c}: esfera de cristal con un núcleo que gira y un anillo en órbita (poca, media y mucha experiencia).
   dominio: círculo mágico carmesí que gira bajo el jefe."""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from base import grid, sample, smooth
OUT, N, SS, F = sys.argv[1], 96, 3, 16
LIGHT = np.array([-.5, -.62, .6]); LIGHT /= np.linalg.norm(LIGHT)
COLORS = {'a': ((4, 58, 74), (24, 196, 160), (190, 255, 226), (150, 255, 235)),
          'b': ((28, 22, 110), (84, 112, 255), (206, 222, 255), (190, 160, 255)),
          'c': ((110, 24, 20), (255, 158, 30), (255, 244, 190), (255, 120, 190))}
def lerp(a, b, t): return np.array(a) + (np.array(b, float) - np.array(a)) * t[..., None]
def over(dst, rgb, a):
    a = np.clip(a, 0, 1)[..., None]; o = a + dst[..., 3:] * (1 - a)
    dst[..., :3] = (rgb * a + dst[..., :3] * dst[..., 3:] * (1 - a)) / np.maximum(o, 1e-6); dst[..., 3:] = o

x, y = grid(N * SS); R = .56; d = np.hypot(x, y)
z = np.sqrt(np.maximum(0, R * R - d * d)) / R; nx, ny = x / R, y / R; inside = smooth(R + .012, R - .012, d)
for name, (dark, mid, light, ring) in COLORS.items():
    frames = []
    for f in range(F):
        t = f / F * 2 * np.pi; img = np.zeros((N * SS, N * SS, 4)); one = np.ones_like(x)
        over(img, np.array(mid) * one[..., None], .62 * np.exp(-np.maximum(0, d - R) / .13) * smooth(1, .72, d))
        # Anillo inclinado: la mitad del fondo se pinta antes que la esfera y la otra, después.
        ca, sa = np.cos(-.42), np.sin(-.42); u, v = x * ca - y * sa, (x * sa + y * ca) / .3
        band = np.exp(-((np.hypot(u, v) - .84) / .05) ** 2) * (.35 + .65 * (.5 + .5 * np.cos(np.arctan2(v, u) - t)) ** 2)
        over(img, np.array(ring) * .75 * one[..., None], band * (v < 0))
        # Contorno oscuro, para que se distinga sobre cualquier suelo.
        over(img, np.array(dark) * .45 * one[..., None], smooth(R + .075, R + .05, d))
        # Cristal: fondo profundo, vetas pegadas a la esfera que giran, y borde encendido.
        lon = np.arctan2(nx, np.maximum(z, 1e-3)) / (2 * np.pi) + f / F; lat = np.arcsin(np.clip(ny, -1, 1)) / np.pi
        vein = sample(lon + lat * .35, lat * .8, 5, 1.9); vein = smooth(.52, .8, vein)
        lit = np.clip(nx * LIGHT[0] + ny * LIGHT[1] + z * LIGHT[2], 0, 1)
        c = lerp(dark, mid, np.clip(.12 + .95 * lit, 0, 1)); c = c + (np.array(light) - c) * (vein * (.3 + .5 * lit))[..., None]
        # Núcleo facetado que gira por dentro.
        k = np.zeros_like(x)
        for j in range(4):
            a = t / 4 + j * np.pi / 2; w = abs(np.cos(a)) * .3 + .02; side = np.sin(a) > 0
            k = np.maximum(k, (np.abs(x - np.sin(a) * .06) / w + np.abs(y) / .42 < 1) * (.45 + .5 * side))
        k = nd.gaussian_filter(k, SS * .8); c = c + (np.array(light) - c) * (k * .75)[..., None]
        rim = (1 - z) ** 3; c = c + (np.array(light) - c) * (np.clip(rim * (.35 + .65 * smooth(-.3, .9, ny + nx * .5)), 0, 1) * .85)[..., None]
        over(img, c, inside)
        # Reflejos: ventana arriba a la izquierda y destello abajo.
        over(img, 255 * one[..., None], .95 * smooth(1.05, .75, np.hypot((x * .8 + y * .6 + .33) / .1, (x * -.6 + y * .8 + .04) / .2)))
        over(img, 255 * one[..., None], .55 * smooth(1.1, .5, np.hypot((x - .24) / .09, (y - .28) / .06)))
        over(img, np.array(ring) * one[..., None], band * (v >= 0))
        spark = np.arctan2(1, 0); a = t; px, py = np.cos(a) * .84, np.sin(a) * .84 * .3; qx, qy = px * ca + py * sa, -px * sa + py * ca
        if np.sin(a) > 0: over(img, 255 * one[..., None], np.exp(-(np.hypot(x - qx, y - qy) / .05) ** 2))
        im = Image.fromarray(np.concatenate([img[..., :3].clip(0, 255), img[..., 3:] * 255], -1).astype('uint8')).resize((N, N), Image.LANCZOS); frames.append(im)
    s = Image.new('RGBA', (N * F, N)); [s.paste(i, (n * N, 0)) for n, i in enumerate(frames)]; s.save(f'{OUT}/orbe_{name}.webp', quality=92, method=6)

M = 512; x, y = grid(M * 2); d, a = np.hypot(x, y), np.arctan2(y, x); v = np.zeros_like(x)
line = lambda r, w: np.exp(-((d - r) / w) ** 2)
v = np.maximum.reduce([line(.9, .012), line(.84, .007), line(.6, .009), line(.34, .008)])
for tri in range(2):                                        # Dos triángulos cruzados y runas entre los aros.
    p = np.stack([np.cos(a - tri * np.pi / 3 - j * 2 * np.pi / 3) * d for j in range(3)]); v = np.maximum(v, np.exp(-((p.max(0) - .42) / .009) ** 2) * (d < .85))
seg = (a / (2 * np.pi) * 24) % 1; cell = np.floor(a / (2 * np.pi) * 24).astype(int) % 24; h = (d - .72) / .07
for j in range(3):
    r = np.random.default_rng(9 + j); off, slope = r.uniform(.3, .7, 24)[cell], r.uniform(-.25, .25, 24)[cell]
    v = np.maximum(v, np.exp(-((seg - off - slope * h) / .05) ** 2) * (np.abs(h) < 1))
for j in range(6):
    b = j * np.pi / 3; e = np.hypot(x - np.cos(b) * .84, y - np.sin(b) * .84); v = np.maximum(v, np.exp(-(e / .035) ** 2) * 1.2)
g = nd.gaussian_filter(v, 14) * 1.6 + nd.gaussian_filter(v, 5) * .6; fill = .32 * smooth(.95, .3, d)
out = np.zeros((M * 2, M * 2, 4)); one = np.ones_like(x)[..., None]
over(out, np.array((120, 6, 40)) * one, fill); over(out, np.array((255, 38, 70)) * one, np.clip(g, 0, .85)); over(out, np.array((255, 214, 150)) * one, np.clip(v, 0, 1))
Image.fromarray(np.concatenate([out[..., :3].clip(0, 255), out[..., 3:] * 255], -1).astype('uint8')).resize((M, M), Image.LANCZOS).save(f'{OUT}/dominio.webp', quality=88, method=6)
