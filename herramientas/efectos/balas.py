"""Balas de Rayo en 3D: proyectil metálico con estrías de energía que gira sobre su eje. Apuntan a la derecha.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I balas.py <assets/efectos>
   bala_rayo: azul. bala_carga_rayo: roja, la del conjunto. 16 cuadros de 192 x 96."""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from base import smooth
OUT, W, H, SS, F = sys.argv[1], 192, 96, 4, 16
L = np.array([-.25, -.75, .62]); L /= np.linalg.norm(L); HALF = L + [0, 0, 1]; HALF /= np.linalg.norm(HALF)
KINDS = {'bala_rayo': ((14, 24, 92), (58, 112, 236), (206, 228, 255), (120, 210, 255), (44, 110, 255)),
         'bala_carga_rayo': ((78, 6, 14), (226, 36, 40), (255, 214, 196), (255, 206, 120), (255, 40, 24))}
yy, xx = np.mgrid[0:H * SS, 0:W * SS]; x = (xx + .5) / (H * SS) * 2 - W / H; y = (yy + .5) / (H * SS) * 2 - 1
def put(d, rgb, a):
    a = np.clip(a, 0, 1)[..., None]; o = a + d[..., 3:] * (1 - a)
    d[..., :3] = (np.asarray(rgb, float) * a + d[..., :3] * d[..., 3:] * (1 - a)) / np.maximum(o, 1e-6); d[..., 3:] = o
def mix(a, b, t): return np.array(a, float) + (np.array(b, float) - np.array(a, float)) * np.clip(t, 0, 1)[..., None]
# Perfil: culote, cintura y ojiva. u va de 0 (atrás) a 1 (punta).
A, B, R = -.72, 1.42, .4
u = np.clip((x - A) / (B - A), 0, 1); r = R * np.where(u < .06, .84 + 2.6 * u, np.where(u < .42, 1, np.sqrt(np.maximum(0, 1 - np.maximum(0, (u - .42) / .58) ** 2.1))))
r = r * (1 - .1 * np.exp(-((u - .2) / .022) ** 2)); inside = (x > A) & (x < B) & (abs(y) < r)
q = np.clip(y / np.maximum(r, 1e-4), -1, 1); slope = np.gradient(r, 2 / (H * SS), axis=1); nz = np.sqrt(1 - q * q)
n = np.stack([-slope, q, nz], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
lit = np.clip((n * L).sum(-1), 0, 1); spec = np.clip((n * HALF).sum(-1), 0, 1) ** 46; fres = (1 - nz) ** 2.2; lon = np.arcsin(q) / (2 * np.pi)
mask = nd.gaussian_filter(inside.astype(float), SS * .5)
for name, (dark, mid, light, core, halo) in KINDS.items():
    frames = []
    for f in range(F):
        im = np.zeros(x.shape + (4,)); full = im[..., :3].shape; k = f / F
        # Estela pegada al culote y cono de choque en la punta.
        tail = np.exp(-(y / (.34 * smooth(-2, A + .1, x) + .02)) ** 2) * smooth(-2, -.6, x) * smooth(.4, A, x)
        put(im, np.broadcast_to(np.array(halo, float), full), .8 * nd.gaussian_filter(inside.astype(float), SS * 7) * 1.5 * smooth(1, .8, abs(y)) * smooth(2, 1.8, abs(x)))
        put(im, np.broadcast_to(np.array(core, float), full), tail * (.62 + .2 * np.sin(k * 2 * np.pi)))
        cone = np.exp(-((abs(y) - (B + .14 - x) * .46) / .025) ** 2) * smooth(.35, 1.2, x) * (x < B + .14)
        put(im, np.broadcast_to(np.array(light, float), full), cone * .6)
        put(im, np.full(full, 8.) + np.array(dark) * .3, nd.gaussian_filter(nd.binary_dilation(inside, iterations=int(SS * 1.6)).astype(float), SS * .4))
        # Metal con reflejo del suelo, estrías que giran y anillo de energía en la cintura.
        c = mix(dark, mid, .1 + .95 * lit); c = c + (np.array(light) - c) * (np.exp(-((q + .42) / .16) ** 2) * .55 + fres * .28)[..., None]
        s = np.mod((lon + k / 3 + u * .55) * 3, 1); groove = smooth(.17, .06, abs(s - .5)) * smooth(.24, .3, u) * smooth(.97, .82, u); edge = smooth(.24, .19, abs(s - .5)) * smooth(.24, .3, u) * smooth(.97, .82, u)
        c = c * (1 - .55 * edge)[..., None]; c = c + (np.array(core) - c) * groove[..., None]; c = c + (255 - c) * (smooth(.07, .0, abs(s - .5)) * smooth(.24, .3, u) * smooth(.97, .82, u) * .85)[..., None]
        band = np.exp(-((u - .2) / .03) ** 2); c = c + (np.array(core) - c) * (band * (.65 + .35 * np.sin((lon + k) * 2 * np.pi * 2)))[..., None]
        c = c + (255 - c) * np.clip(spec * .95 + smooth(.93, 1, u) * .7, 0, 1)[..., None]; put(im, c, mask)
        put(im, np.broadcast_to(np.array(core, float), full), .28 * nd.gaussian_filter(groove * inside, SS * 2.2))
        a = np.concatenate([im[..., :3].clip(0, 255), im[..., 3:].clip(0, 1) * 255], -1).round().astype('uint8'); frames.append(Image.fromarray(a).resize((W, H), Image.LANCZOS))
    sh = Image.new('RGBA', (W * F, H)); [sh.paste(i, (j * W, 0)) for j, i in enumerate(frames)]; sh.save(f'{OUT}/{name}.webp', quality=90, method=6); print(name)
