"""Fuego, rayo y sombra en 2.5D. PYLIB=<carpeta con PIL, numpy y scipy> python -I elementos.py <assets/efectos> [nombre...]
   onda_{fuego,rayo}: muro circular que se abre por el suelo.   meteorito_fuego: roca ardiendo con su cola, hacia la derecha.
   roca_fuego: pedazo girando.   brasas_{fuego,oscuridad}: suelo quemado y agrietado.
   esfera_rayo: núcleo de plasma.   coloso_rayo: relámpago gigante, con el pie abajo."""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree
import base
from base import glow, grid, over, ramp, rim, sample, save, smooth, ss, fade
base.OUT = sys.argv[1]; only = sys.argv[2:]
TAU = 2 * np.pi; SIN, COS = .6, .8

def wall(el, tall, seed):
    """Anillos apilados en altura, vistos en diagonal: lenguas de fuego o púas eléctricas."""
    out = []; M = 384; x, y = grid(M); y = y - .12; fire = el != 'rayo'
    for f in range(14):
        k = f / 13; R = .12 + .74 * (1 - (1 - k) ** 2.2); H = tall * np.sin(np.pi * min(1, k * 1.05 + .16)); v = np.zeros((M, M)); L = 18
        for q in range(L):
            h = q / (L - 1); yy = (y + h * H * COS) / SIN; rr = np.hypot(x, yy); a = np.arctan2(yy, x) / TAU
            n = sample(a * (5 if fire else 7), np.full_like(a, h * .45 - k * 1.1), seed, 1.5); fine = sample(a * (13 if fire else 26), np.full_like(a, h * .8 - k * 1.7), seed + 1, 1.2)
            if not fire: n = 1 - np.abs(n * 2 - 1); fine = 1 - np.abs(fine * 2 - 1)
            th = (.03 if fire else .018) + .035 * (1 - h) + .015 * k
            near = .7 + .3 * smooth(-.3, .3, yy / max(R, .01))
            tongue = smooth(h * 1.05 - .2, h * 1.05 + .06, .38 * fine + .7 * n + .02)
            v = np.maximum(v, smooth(1.5, 0, np.abs(rr - R - .035 * (n - .5)) / th) * near * tongue * (1 - .5 * h))
        rr = np.hypot(x, y / SIN); a = np.arctan2(y / SIN, x) / TAU
        inner = sample(a * 3, rr * .8 - k, seed + 2, 1.4) if fire else 1 - 5 * np.abs(sample(a * 5, rr * 1.2 - k, seed + 2, 1.5) - .5)
        v = np.maximum(v, .5 * smooth(R - .4, R, rr) * (rr < R) * np.clip(inner, 0, 1))
        c = ramp(v * (1 - smooth(.55, 1, k) * .95), el, .1); c[..., 3] *= (1 - smooth(.62, 1, k)) * .96
        out.append(rim(glow(c, 7, {'fuego': (255, 96, 24), 'agua': (40, 130, 255), 'viento': (60, 220, 140), 'tierra': (230, 140, 60), 'tiempo': (190, 140, 255), 'metal': (130, 160, 255), 'flora': (150, 230, 70), 'astral': (120, 96, 255)}.get(el, (80, 140, 255)), .5)))
    return out

def rock(s, spin, seed, cx=0., cy=0., r=.6):
    """Roca de superficie irregular con grietas incandescentes; `spin` la hace rodar."""
    x, y = grid(s); X, Y = (x - cx) / r, (y - cy) / r; a = np.arctan2(Y, X) / TAU
    edge = .82 + .3 * (sample(a + spin * .16, np.full_like(a, .3), seed, 1.6) - .5); rr = np.hypot(X, Y) / edge
    z = np.sqrt(np.clip(1 - rr ** 2, 0, 1)); u, w = np.arctan2(X / edge, z + 1e-6) / TAU + spin, Y / edge * .3
    n = sample(u * 1.5, w * 1.5, seed + 1, 1.5); gy, gx = np.gradient(nd.gaussian_filter(n, s / 90)); lum = .5 + .42 * (-X * .5 - Y * .6 + z * .3) - (gx + gy) * s * .09
    img = np.zeros((s, s, 4)); lum = np.floor(np.clip(lum, 0, .99) * 5) / 4
    img[..., :3] = np.array((52, 20, 22)) / 255 + lum[..., None] * np.array((104, 58, 44)) / 255; img[..., 3] = smooth(1.02, .97, rr)
    crack = smooth(.07, .02, np.abs(sample(u * 2, w * 2, seed + 2, 1.3) - .5)); hot = ramp(crack * .8 * (rr < .97), 'fuego', .3)
    img = over(img, hot); line = smooth(.86, .93, rr) * img[..., 3]; img[..., :3] = img[..., :3] * (1 - line[..., None]) + np.array((38, 10, 14)) / 255 * line[..., None]
    return img

def meteor():
    out = []
    for i in range(8):
        def one(s):
            x, y = grid(s); X = x * 2; hx = 1.25; back = np.clip(hx - X, 0, 9) / 3.0            # x de -1 a 1 abarca un cuadro el doble de ancho
            n1 = sample(back * .9 + i / 8, y * .45, 61); n2 = sample(back * 1.8 + i / 4, y * .9 + .3, 62)
            w = .6 * np.clip(1 - back, 0, 1) ** .8 * smooth(-.1, .2, back + .1) + .05
            tail = np.where(X < hx + .1, 1.25 - np.abs(y + (n1 - .5) * .5 * back) / w - back * .75 + (n2 - .5) * 1.5 * back ** .5, -1)
            halo = 1.1 - np.hypot(X - hx, y) / .7 + (n2 - .5) * .25
            return ramp(np.maximum(tail, halo * .7), 'fuego')
        wide = lambda s: np.asarray(Image.fromarray((one(s) * 255).astype(np.uint8), 'RGBA').resize((s, s // 2), Image.LANCZOS)) / 255.
        im = wide(512); r = rock(256, i / 8, 71, 0, 0, .5); pad = np.zeros_like(im); cx = int((1.25 / 2 + 1) / 2 * 512); lo = cx - 128
        pad[:, lo:min(512, lo + 256)] = r[:, :min(256, 512 - lo)]
        out.append(glow(over(im, pad), 8, (255, 96, 24), .7))
    return out

def cracks(el):
    s = 512; x, y = grid(s); r = np.random.default_rng(5); p = r.uniform(-1.1, 1.1, (150, 2)); q = np.stack([x + .1 * (sample(x, y, 81) - .5), y + .1 * (sample(x + .4, y, 81) - .5)], -1)
    d = cKDTree(p).query(q.reshape(-1, 2), 2)[0].reshape(s, s, 2); gap = d[..., 1] - d[..., 0]
    rr = np.hypot(x, y) + .5 * (sample(x * .7, y * .7, 82, 1.7) - .5); body = smooth(.92, .45, rr); hot = smooth(.75, .1, rr)
    img = np.zeros((s, s, 4)); dark = (30, 13, 12) if el == 'fuego' else (13, 5, 24); tone = .75 + .7 * sample(x, y, 83, 1.4)
    img[..., :3] = np.array(dark) / 255 * tone[..., None]; img[..., 3] = body * .82
    v = smooth(.045 * (.4 + hot), 0, gap) * (.2 + .8 * hot) * (.55 + .6 * sample(x * 1.5, y * 1.5, 84))
    stops = 'fuego' if el == 'fuego' else [(.0, (90, 24, 170), .6), (.25, (190, 50, 210), 1), (.6, (255, 90, 150), 1)]
    lava = ramp(v, stops, .2); lava[..., 3] *= body
    return [np.asarray(Image.fromarray((np.clip(over(img, glow(lava, 6, (255, 80, 10) if el == 'fuego' else (150, 40, 220), .9)), 0, 1) * 255).astype(np.uint8), 'RGBA').resize((256, 256), Image.LANCZOS)) / 255.]

def bolt(rng, a, b, rough=.2, depth=7):
    p = np.array([a, b], float)
    for _ in range(depth):
        d = p[1:] - p[:-1]; m = (p[:-1] + p[1:]) / 2 + np.stack([-d[:, 1], d[:, 0]], 1) * rng.uniform(-rough, rough, (len(d), 1)); q = np.empty((len(p) + len(m), 2)); q[::2] = p; q[1::2] = m; p = q
    return p
def ink(w, h, lines):
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
    for p, w0, w1 in lines:
        for i in range(len(p) - 1):
            r = w0 + (w1 - w0) * i / len(p); d.line([tuple(p[i]), tuple(p[i + 1])], fill=255, width=max(1, round(r * 2))); d.ellipse([p[i][0] - r, p[i][1] - r, p[i][0] + r, p[i][1] + r], fill=255)
    return np.asarray(im) / 255.
def electric(m, s):
    img = np.zeros(m.shape + (4,))
    for sig, c, k in [(s * 3.4, (40, 70, 255), 1.5), (s * 1.4, (70, 140, 255), 1.7), (s * .55, (150, 210, 255), 1.8)]:
        g = np.zeros_like(img); g[..., :3] = np.array(c) / 255; g[..., 3] = np.clip(nd.gaussian_filter(m, sig) * k, 0, 1); img = over(img, g)
    g = np.ones_like(img); g[..., 3] = np.clip(nd.gaussian_filter(m, s * .16) * 1.1, 0, 1); return over(img, g)
def shrink(im, k=2):
    h, w = im.shape[:2]; p = im.copy(); p[..., :3] *= p[..., 3:]; p = p.reshape(h // k, k, w // k, k, 4).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-6); return p

def colossus():
    """Varios rayos trenzados en un tronco muy grueso, con ramas."""
    out = []; W, H = 768, 1536
    for i in range(5):
        rng = np.random.default_rng(300 + i); a, b = (384 + rng.uniform(-60, 60), 0), (384, 1490); trunk = bolt(rng, a, b, .09); lines = [(trunk, 34, 22)]
        for _ in range(3): lines.append((bolt(rng, (a[0] + rng.uniform(-60, 60), 0), b, .13), 9, 6))
        for _ in range(11):
            j = rng.integers(8, 105); ang = np.pi / 2 + rng.choice([-1, 1]) * rng.uniform(.35, 1.05); L = rng.uniform(170, 420); q = trunk[j]; lines.append((bolt(rng, q, q + L * np.array([np.cos(ang), np.sin(ang)]), .22, 6), 9, 1))
        im = electric(ink(W, H, lines), 20); x, _ = grid(W, H); im[..., 3] *= smooth(1, .9, np.abs(x)); out.append(shrink(im))
    return out

def sphere():
    """Bola de plasma: interior oscuro, borde encendido y descargas que recorren su superficie."""
    out = []; s = 512; x, y = grid(s); r = np.hypot(x, y) / .7; z = np.sqrt(np.clip(1 - r ** 2, 0, 1))
    for i in range(12):
        u = np.arctan2(x, z + 1e-6) / TAU; n1 = sample(u * 1.2 + i / 12, y * .45, 91, 1.6); n2 = sample(u * 2.4 - i / 12, y * .9 + .4, 92, 1.5)
        vein = np.maximum(smooth(.05, 0, np.abs(n1 - .5)), .8 * smooth(.035, 0, np.abs(n2 - .45))) * (r < 1)
        shell = smooth(.62, 1, r) * (r < 1) * .55 + smooth(.09, 0, np.abs(r - .985)) * .75; core = np.clip(1 - r / .5, 0, 1) ** 1.3
        img = np.zeros((s, s, 4)); img[..., :3] = np.array((20, 38, 150)) / 255; img[..., 3] = (r < 1) * .42
        img = over(img, ramp(np.maximum.reduce([shell, vein * .95, core]), 'rayo', .18)); rng = np.random.default_rng(400 + i); lines = []
        for q in range(7):
            a = rng.uniform(0, TAU); c = np.array([np.cos(a), np.sin(a)]); lines.append((bolt(rng, 256 + c * 172, 256 + c * rng.uniform(205, 245) + rng.uniform(-22, 22, 2), .3, 5), 3.2, .8))
        out.append(rim(shrink(over(glow(img, 16, (70, 130, 255), .8), electric(ink(s, s, lines), 4)))))
    return out

todo = {'onda_fuego': lambda: wall('fuego', .52, 121), 'onda_rayo': lambda: wall('rayo', .5, 131), 'onda_agua': lambda: wall('agua', .46, 141), 'onda_viento': lambda: wall('viento', .4, 151), 'onda_tierra': lambda: wall('tierra', .3, 161), 'onda_tiempo': lambda: wall('tiempo', .3, 171), 'onda_metal': lambda: wall('metal', .4, 181), 'onda_flora': lambda: wall('flora', .42, 191), 'onda_astral': lambda: wall('astral', .32, 199), 'meteorito_fuego': meteor,
        'roca_fuego': lambda: [rim(ss(lambda s: rock(s, i / 10, 75, r=.85), 96)) for i in range(10)],
        'brasas_fuego': lambda: cracks('fuego'), 'brasas_oscuridad': lambda: cracks('oscuridad'), 'coloso_rayo': colossus, 'esfera_rayo': sphere}
for name, fn in todo.items():
    if not only or name in only: save(name, fn())
