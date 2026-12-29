"""Zarpazo de Oscuridad a partir de la lámina de seis poses (grieta, garras, barrido, impacto, fragmentos y humo).
   PYLIB=<carpeta con PIL, numpy y scipy> python -I zarpazo.py <assets> <lamina>
   Las poses avanzan hacia la punta de las garras (abajo a la izquierda) y cada una deja paso a la siguiente desde la cola, por un borde rasgado."""
import os, sys
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np, scipy.ndimage as nd
from PIL import Image
N, CELL = 400, 580
sheet = Image.open(sys.argv[2]).convert('RGBA'); W, H = sheet.width / 3, sheet.height / 2
def pose(i):
    cx, cy = (i % 3 + .5) * W, (i // 3 + .5) * H; o = Image.new('RGBA', (CELL, CELL)); a = (int(cx - W / 2), int(cy - H / 2)); c = sheet.crop((a[0], a[1], int(a[0] + W), int(a[1] + H)))
    b = c.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox(); mx, my = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2; o.paste(c, (CELL // 2 - mx, CELL // 2 - my)); p = np.array(o).astype(float) / 255; p[..., :3] *= p[..., 3:]; return p
P = [pose(i) for i in range(6)]; D = np.array([-.72, .69]); v, u = np.mgrid[0:N, 0:N]; u, v = (u + .5 - N / 2) * CELL / N, (v + .5 - N / 2) * CELL / N; along = (u * D[0] + v * D[1]) / 270; r = np.random.default_rng(3); rag = nd.gaussian_filter(r.random((N, N)), 7); rag = (rag - rag.mean()) / rag.std() * .09
def take(i, shift=0, scale=1., lo=-9, hi=9, alpha=1., smear=0):
    """Una pose desplazada hacia la punta; `lo` y `hi` son el tramo que se ve, de cola (-1) a punta (1)."""
    n = 9 if smear else 1; out = np.zeros((N, N, 4)); tot = 0
    for j in range(n):
        s = shift - smear * j / n; k = 1. if j == 0 else .5 * (1 - j / n); y, x = (v - s * D[1]) / scale + CELL / 2 - .5, (u - s * D[0]) / scale + CELL / 2 - .5
        src = nd.gaussian_filter(P[i], (.55, .55, 0)) if j == 0 else P[i]; t = np.stack([nd.map_coordinates(src[..., c], [y, x], order=1) for c in range(4)], -1)
        out = out + t * k * (1 - out[..., 3:])
    m = np.clip((along + rag - lo) * 22, 0, 1) * np.clip((hi - along - rag) * 22, 0, 1); return out * (m * alpha)[..., None]
def over(*L):
    o = np.zeros((N, N, 4))
    for t in L: o = t + o * (1 - t[..., 3:])
    return o
def lit(t, k): t = t.copy(); t[..., :3] = np.minimum(t[..., :3] * (1 + k), t[..., 3:]); return t
F = [lit(take(0, scale=.8), .45), over(take(0, scale=1.05), lit(take(1, -70, .98, hi=-.05, smear=70), .3)), over(take(0, scale=1.15, alpha=.6), lit(take(1, -34, 1., hi=.5, smear=54), .2)), take(1, 0, 1.06, smear=34),
     take(2, -10, 1., smear=20), take(3, -12, .96, smear=16), take(3, 0, 1.), take(3, 5, 1.02), over(take(4, 0, .98, hi=-.2), take(3, 8, 1.03, lo=-.2)), over(take(4, 5, 1., hi=.38), take(3, 11, 1.04, lo=.38)),
     take(4, 10, 1.05), over(take(5, 4, 1., alpha=.7), take(4, 16, 1.12, alpha=.55)), take(5, 10, 1.08, alpha=.75)]
e = np.clip((1 - np.maximum(np.abs(u), np.abs(v)) / (CELL / 2)) / .03, 0, 1)[..., None]; sheet_ = np.concatenate([f * e for f in F], 1); sheet_[..., :3] /= np.maximum(sheet_[..., 3:], 1e-6)
im = Image.fromarray((sheet_.clip(0, 1) * 255).round().astype('uint8'), 'RGBA'); im.save(os.path.join(sys.argv[1], 'efectos', 'garra_oscuridad.webp'), quality=90, method=5); print(im.size)
