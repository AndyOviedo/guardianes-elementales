"""Dragón de fuego del especial de Fuego, esculpido en 3D (campo de distancias) y pintado como fuego.
   Cabeza y tramo de cuerpo miran a la derecha y se giran hacia quien mira en 7 cuadros, de -72 a 72 grados.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I dragon.py <assets>"""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image
from base import smooth
OUT = sys.argv[1] + '/efectos'; TURNS = np.radians([-72, -48, -24, 0, 24, 48, 72])
V = lambda *a: np.array(a, float)
def ell(p, c, r): q = (p - V(*c)) / V(*r); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r)
def cone(p, a, b, ra, rb):
    a, b = V(*a), V(*b); ab = b - a; h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * ab, axis=-1) - (ra + (rb - ra) * h)
def su(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def chain(p, pts, rs): return np.min([cone(p, pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)], 0)

def head(p):
    """Distancia y material: 0 piel, 1 cuerno, 2 diente, 3 ojo, 4 boca."""
    m = p.copy(); m[..., 2] = abs(m[..., 2])
    skin = ell(p, (0, .02, 0), (.44, .3, .3)); skin = su(skin, cone(p, (.15, .02, 0), (.92, -.0, 0), .23, .135), .12)
    skin = su(skin, cone(m, (.9, .06, .07), (.99, .05, .09), .07, .05), .07)
    skin = su(skin, cone(m, (0, .24, .17), (.42, .19, .15), .085, .04), .06)
    skin = su(skin, ell(p, (-.45, -.03, 0), (.5, .27, .27)), .15)
    skin = su(skin, cone(m, (-.02, -.14, .1), (.75, -.4, .035), .12, .065), .06)
    skin = su(skin, cone(m, (-.05, -.08, .22), (-.42, -.3, .42), .1, .012), .05)
    # Boca abierta: se talla entre las dos mandíbulas.
    gap = np.maximum(cone(p, (.22, -.17, 0), (1.05, -.25, 0), .045, .12), abs(p[..., 2]) - .16); skin = np.maximum(skin, -gap)
    skin = skin + .008 * np.sin(p[..., 0] * 38) * np.sin(p[..., 1] * 34 + p[..., 2] * 30) * (p[..., 0] < .5)
    horn = chain(m, [(-.12, .22, .15), (-.42, .42, .24), (-.75, .5, .33), (-1.08, .72, .36)], [.095, .075, .05, .008])
    horn = np.minimum(horn, chain(m, [(-.2, .08, .25), (-.52, .13, .4), (-.82, .3, .5)], [.07, .045, .006]))
    for i, x in enumerate((-.62, -.42, -.2)): horn = np.minimum(horn, cone(p, (x + .06, .2, 0), (x - .14, .42 + .04 * i, 0), .07, .008))
    tooth = np.min([cone(m, (x, -.07, z), (x + .015, -.07 - l, z), .032, .004) for x, z, l in ((.42, .13, .09), (.56, .12, .1), (.7, .1, .11), (.86, .08, .17))] +
                   [cone(m, (x, y, z), (x + .01, y + l, z), .026, .004) for x, y, z, l in ((.45, -.27, .07, .09), (.58, -.31, .06, .1), (.72, -.345, .045, .12))], 0)
    eye = np.linalg.norm(m - V(.25, .125, .185), axis=-1) - .062
    mouth = np.maximum(cone(p, (.1, -.15, 0), (.8, -.24, 0), .06, .05), abs(p[..., 2]) - .09)
    return np.stack([skin, horn, tooth, eye, mouth])
def body(p):
    ring = .5 + .5 * np.cos(p[..., 0] * 6.2832 / .25)
    skin = cone(p, (-.42, 0, 0), (.42, 0, 0), .3, .3) - .022 * ring - .01 * np.cos(np.arctan2(p[..., 1], p[..., 2]) * 9) * ring
    horn = np.minimum(cone(p, (.1, .24, 0), (-.3, .62, 0), .11, .008), cone(p, (-.24, .24, 0), (-.5, .46, 0), .07, .006))
    far = np.full_like(skin, 9.); return np.stack([skin, horn, far, far, far])

def render(sdf, w, h, unit, cx, cy, turn, s=2):
    """Cámara ortográfica; `unit`: píxeles por unidad."""
    yy, xx = np.mgrid[0:h * s, 0:w * s]; X = ((xx + .5) / s - cx) / unit; Y = -((yy + .5) / s - cy) / unit
    c, n = np.cos(turn), np.sin(turn); local = lambda x, y, z: np.stack([x * c + z * n, y, -x * n + z * c], -1)
    Z = np.full(X.shape, 1.6); hit = np.zeros(X.shape, bool); alive = np.ones(X.shape, bool); near = np.full(X.shape, 9.)
    for _ in range(70):
        i = np.nonzero(alive); d = sdf(local(X[i], Y[i], Z[i])).min(0); near[i] = np.minimum(near[i], d); done = d < .004; hit[i[0][done], i[1][done]] = True
        Z[i] -= np.maximum(d * .8, .003); alive[i] = ~done & (Z[i] > -1.6)
    i = np.nonzero(hit); P = (X[i], Y[i], Z[i]); mat = sdf(local(*P)).argmin(0); e = .012
    f = lambda dx, dy, dz: sdf(local(P[0] + dx, P[1] + dy, P[2] + dz)).min(0)
    N = np.stack([f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True) + 1e-9
    q = local(*P); key = np.clip(N @ (V(.35, .75, .56)), 0, 1); rim = (1 - np.clip(N[:, 2], 0, 1)) ** 2.2
    # Piel de brasa: rojo hondo en sombra, naranja a la luz y borde incandescente.
    t = np.clip(.12 + .6 * key + .1 * np.sin(q[:, 0] * 21 + q[:, 1] * 13) * key, 0, 1)
    ramp = lambda t, st: np.stack([np.interp(t, [a for a, _ in st], [b[k] for _, b in st]) for k in range(3)], -1)
    col = ramp(t, [(0, (92, 10, 8)), (.3, (196, 34, 10)), (.55, (246, 98, 18)), (.78, (255, 176, 46)), (1, (255, 236, 150))])
    belly = smooth(.05, -.2, q[:, 1]) * (mat == 0); col += (V(255, 190, 70) - col) * (belly * .55 * (.4 + .6 * key))[:, None]
    vein = np.exp(-(np.sin(q[:, 0] * 9 + 3 * np.sin(q[:, 1] * 7) + q[:, 2] * 5) / .12) ** 2) * (mat == 0); col += (V(255, 214, 96) - col) * (vein * .45)[:, None]
    hc = ramp(np.clip(.15 + .75 * key, 0, 1), [(0, (60, 12, 16)), (.4, (150, 44, 20)), (.75, (255, 178, 70)), (1, (255, 246, 206))]); col = np.where((mat == 1)[:, None], hc, col)
    col += (V(255, 200, 80) - col) * (rim * .85 * (mat < 2))[:, None]
    col = np.where((mat == 2)[:, None], ramp(key, [(0, (255, 206, 130)), (1, (255, 255, 240))]), col)
    col = np.where((mat == 3)[:, None], V(255, 255, 214), col); col = np.where((mat == 4)[:, None], V(255, 226, 120), col)
    out = np.zeros(X.shape + (4,)); out[..., :3] = V(255, 116, 20)
    out[..., 3] = np.clip(np.exp(-np.maximum(near, 0) / .07) * .62, 0, 1) * smooth(0, .09, np.minimum(np.minimum((xx + .5) / w / s, 1 - (xx + .5) / w / s), np.minimum((yy + .5) / h / s, 1 - (yy + .5) / h / s)))
    out[i[0], i[1], :3] = col; out[i[0], i[1], 3] = 1
    pre = out.copy(); pre[..., :3] *= pre[..., 3:]; pre = pre.reshape(h, s, w, s, 4).mean((1, 3)); a = pre[..., 3:]
    return Image.fromarray(np.concatenate([np.clip(pre[..., :3] / np.maximum(a, 1e-4), 0, 255), a * 255], -1).round().astype('uint8'))
for name, sdf, (w, h, unit, cx, cy) in (('dragon_fuego', head, (288, 208, 118, 152, 116)), ('dragon_cuerpo_fuego', body, (144, 144, 74, 72, 84))):
    st = Image.new('RGBA', (w * 7, h))
    for i, t in enumerate(TURNS): st.paste(render(sdf, w, h, unit, cx, cy, t), (i * w, 0))
    st.save(f'{OUT}/{name}.webp', quality=92, method=6); print(name, st.size)
# El de Agua es el mismo, pintado como agua: azul hondo en sombra y espuma en los bordes.
from scipy.ndimage import gaussian_filter
for name in ('dragon', 'dragon_cuerpo'):
    a = np.asarray(Image.open(f'{OUT}/{name}_fuego.webp').convert('RGBA')).astype(float); lum = (a[..., :3] @ V(.34, .52, .14)) / 255; t = np.clip((lum - .1) / .8, 0, 1); st = [(0, (8, 30, 104)), (.22, (18, 84, 188)), (.48, (46, 158, 236)), (.74, (150, 228, 255)), (1, (250, 255, 255))]
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]; t = np.clip(t + .07 * np.sin(xx * .16 + 2.4 * np.sin(yy * .09)) * (a[..., 3] > 250), 0, 1)
    a[..., :3] = np.stack([np.interp(t, [q for q, _ in st], [c[k] for _, c in st]) for k in range(3)], -1); solid = a[..., 3] > 250; a[..., 3] = np.where(solid, 226 + 29 * t, a[..., 3] * .8)
    Image.fromarray(a.round().astype('uint8')).save(f'{OUT}/{name}_agua.webp', quality=92, method=5)
