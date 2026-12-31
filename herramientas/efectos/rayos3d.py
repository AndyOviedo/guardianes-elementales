"""Nubes de Tormenta y rayos con relieve, como los de sus iconos. python -I rayos3d.py carpeta_de_salida nombre..."""
import sys, os
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
OUT, only = sys.argv[1], sys.argv[2:]
TAU = np.pi * 2
def half(a): h, w = a.shape[:2]; p = a.copy(); p[..., :3] *= p[..., 3:]; p = p.reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-6); return p
def over(b, t): a = t[..., 3:]; k = b[..., 3:] * (1 - a); o = a + k; return np.dstack([(t[..., :3] * a + b[..., :3] * k) / np.maximum(o, 1e-6), o])
def flat(shape, c, a): o = np.zeros(shape + (4,)); o[..., :3] = np.array(c) / 255; o[..., 3] = np.clip(a, 0, 1); return o
def save(n, fr):
    o = np.concatenate(fr, 1); Image.fromarray((np.clip(o, 0, 1) * 255).round().astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=88, method=6); print(n, fr[0].shape[1], 'x', fr[0].shape[0], len(fr))
def ramp(v, stops):
    p = [s[0] for s in stops]; return np.dstack([np.interp(v, p, [s[1][i] for s in stops]) for i in range(3)]) / 255
# --- rayos ---------------------------------------------------------------------
BLUE = dict(edge=(10, 18, 84), glow=(48, 104, 255), body=[(0, (18, 52, 190)), (.3, (44, 118, 255)), (.55, (120, 200, 255)), (.74, (232, 250, 255)), (1, (255, 255, 255))])
GOLD = dict(edge=(24, 20, 96), glow=(110, 120, 255), body=[(0, (40, 72, 230)), (.26, (90, 160, 255)), (.42, (255, 190, 70)), (.66, (255, 238, 160)), (1, (255, 255, 250))])
def path(rng, a, b, amp, depth=5):
    p = np.array([a, b], float)
    for i in range(depth):
        d = p[1:] - p[:-1]; m = (p[:-1] + p[1:]) / 2 + np.stack([-d[:, 1], d[:, 0]], 1) * rng.uniform(-amp, amp, (len(d), 1)); q = np.empty((len(p) + len(m), 2)); q[::2] = p; q[1::2] = m; p = q
    return p
def bolt(w, h, a, b, seed, wide, c, branches, amp, taper):
    rng = np.random.default_rng(seed); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); L = np.hypot(*(np.array(b) - a))
    def draw(p, w0, w1):
        for i in range(len(p) - 1):
            r = w0 + (w1 - w0) * i / len(p); d.line([tuple(p[i]), tuple(p[i + 1])], fill=255, width=max(1, round(2 * r))); x, y = p[i + 1]; d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    m = path(rng, a, b, amp); u = (np.array(b) - a) / L
    for k in range(branches):
        i = int(len(m) * (k + rng.uniform(.5, 1.2)) / (branches + 1)); an = (1 if (k + seed) % 2 else -1) * rng.uniform(.55, .95); r = np.array([u[0] * np.cos(an) - u[1] * np.sin(an), u[0] * np.sin(an) + u[1] * np.cos(an)]); e = m[i] + r * L * rng.uniform(.13, .24)
        br = path(rng, m[i], e, .24, 4); draw(br, wide * .5, 1.2)
        if rng.random() < .6: j = len(br) // 2; draw(path(rng, br[j], br[j] + (r + u * .9) * L * .07, .2, 3), wide * .32, 1)
    draw(m, wide, wide * taper)
    M = nd.gaussian_filter(np.asarray(im) / 255., wide * .1) > .5; t = nd.distance_transform_edt(M); out = nd.distance_transform_edt(~M)
    v = np.clip(t / wide, 0, 1); gy, gx = np.gradient(nd.gaussian_filter(t, 1.5)); lit = np.clip(-(gx * .5 + gy * .8), -1, 1)
    img = flat((h, w), c['glow'], np.exp(-(out / (wide * 2.1)) ** 1.3) * .62); img = over(img, flat((h, w), c['edge'], np.clip(wide * .42 - out + .5, 0, 1)))
    body = np.zeros((h, w, 4)); body[..., :3] = ramp(np.clip(v * 1.15 + lit * .16, 0, 1), c['body']); body[..., 3] = np.clip(t, 0, 1); img = over(img, body)
    e = np.minimum(np.minimum(*np.mgrid[:h, :w][::-1]), np.minimum(w - 1 - np.mgrid[:h, :w][1], h - 1 - np.mgrid[:h, :w][0])); img[..., 3] *= np.clip(e / 14, 0, 1); return half(img)
def links(c): return lambda: [bolt(1024, 320, (26, 160), (998, 160), 40 + i, 17, c, 4, .1, .9) for i in range(8)]
def falls(c): return lambda: [bolt(448, 896, (224 + (-1) ** i * 34, 10), (224, 872), 80 + i, 21, c, 4, .13, .55) for i in range(6)]
# --- nubes ---------------------------------------------------------------------
def noise(seed, n=96):
    g = np.random.default_rng(seed).random((n, n)); f = sum(nd.gaussian_filter(g, s, mode='wrap') / nd.gaussian_filter(g, s, mode='wrap').std() * k for s, k in ((7, 1), (3.2, .55), (1.5, .28))); return (f - f.mean()) / f.std()
N1 = noise(3)
def tex(u, v): return nd.map_coordinates(N1, [np.mod(v * 96, 96), np.mod(u * 96, 96)], order=1, mode='wrap')
def cloud(kind):
    W, H, F = 288, 192, 12; Q = 2; w, h = W * Q, H * Q; y, x = np.mgrid[:h, :w].astype(float); x = (x - w / 2) / Q; y = (y - h * .53) / Q; rng = np.random.default_rng(11)
    dark, mid, light, edge, spark = {'a': ((38, 44, 92), (92, 108, 170), (196, 216, 252), (12, 16, 48), (120, 190, 255)), 'b': ((22, 26, 74), (62, 76, 156), (160, 192, 255), (8, 10, 40), (110, 185, 255)),
        'c': ((20, 34, 84), (52, 96, 170), (170, 226, 255), (6, 14, 44), (130, 220, 255)), 'd': ((28, 14, 70), (82, 56, 160), (206, 178, 255), (10, 6, 38), (255, 214, 110))}[kind]
    if kind == 'c': puffs = None
    else:
        puffs = [(-92, 14, -4, 34), (92, 14, -4, 33), (-58, -14, -14, 42), (58, -12, -16, 41), (0, -32, -18, 45), (-26, 18, 20, 38), (30, 20, 22, 37), (-66, 22, 12, 32), (68, 22, 10, 31), (0, -4, 10, 44)]
        if kind != 'a': puffs += [(-34, -36, -8, 32), (36, -36, -8, 32), (-108, 2, -16, 24), (108, 4, -16, 24), (0, 30, 26, 28)]
        if kind == 'd': puffs += [(-72, -30, -20, 28), (74, -28, -20, 28), (-14, -54, -14, 24), (18, -56, -18, 22)]
    out = []
    for f in range(F):
        p = f / F * TAU; Z = np.full((h, w), -1e3); col = np.zeros((h, w, 3)); lightv = np.zeros((h, w)); A = np.zeros((h, w))
        if kind == 'c':
            # Anillo de nubes que gira alrededor del ojo; los de delante tapan a los de detrás.
            P = []
            for i in range(13): a = i / 13 * TAU + p / 13 * 1; P.append((np.cos(a) * 88, np.sin(a) * 33 - 2, np.sin(a) * 60, 31 + 5 * np.sin(i * 2.4)))
            for i in range(9): a = i / 9 * TAU + p / 9 + .3; P.append((np.cos(a) * 54, np.sin(a) * 20 - 12, np.sin(a) * 34 - 4, 21 + 3 * np.sin(i * 1.7)))
        else: P = [(a + 2.2 * np.sin(p + i * 1.9), b + 1.8 * np.cos(p + i * 2.7), c, r * (1 + .03 * np.sin(p + i * 1.3))) for i, (a, b, c, r) in enumerate(puffs)]
        for i, (cx, cy, cz, r) in enumerate(P):
            dx, dy = (x - cx) / r, (y - cy) / r; n = tex(dx * .16 + i * .37 + .02 * np.sin(p), dy * .16 + i * .21 + .02 * np.cos(p)); q = dx * dx + dy * dy; q2 = q * (1 - .1 * n)
            m = q2 < 1; nz = np.sqrt(np.clip(1 - q2, 0, 1)); z = cz + nz * r + n * 1.6; b = m & (z > Z)
            l = np.clip(.36 + .72 * (-.42 * dx - .74 * dy + .42 * nz) + .085 * n, 0, 1); g = np.floor(l * 7) / 7 * .45 + l * .55
            Z[b] = z[b]; lightv[b] = g[b]; A[b] = 1
        ao = np.clip((nd.gaussian_filter(np.where(A > 0, Z, -30), 9) - np.where(A > 0, Z, -30)) / 26, 0, .55); g = np.clip(lightv - ao * .75, 0, 1)
        col = ramp(g, [(0, dark), (.45, mid), (1, light)])
        # Un relámpago la ilumina por dentro, en un sitio distinto cada vez.
        for k, (ff, ex, ey) in enumerate(((1, -48, 18), (2, -40, 14), (5, 50, 10), (6, 44, 16), (9, 0, 20), (10, 6, 14))):
            if f == ff: e = np.exp(-(((x - ex) / 46) ** 2 + ((y - ey) / 30) ** 2)) * (.95 if k % 2 == 0 else .55); col = col + e[..., None] * np.array(spark) / 255 * (.45 + .8 * (1 - g[..., None]))
        und = np.clip((y - 18) / 40, 0, 1) * .42; col = col + und[..., None] * np.array(spark) / 255 * .7
        A = nd.gaussian_filter(A, 1.0); img = flat((h, w), spark if kind != 'd' else (150, 100, 255), nd.gaussian_filter(A, 13) * .5); img = over(img, flat((h, w), edge, nd.gaussian_filter(nd.maximum_filter(A, 7), 1)))
        if kind == 'c':
            eye = np.exp(-((x / 34) ** 2 + ((y + 8) / 13) ** 2) ** 1.2); back = flat((h, w), (150, 230, 255), eye * .95); img = over(img, back)
        c4 = np.dstack([np.clip(col, 0, 1), A]); img = over(img, c4)
        if kind in 'bcd':
            # Venas eléctricas que corren por la superficie.
            rr = np.random.default_rng(100 + f // 2); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
            for _ in range({'b': 2, 'c': 2, 'd': 4}[kind]):
                a = np.array([rr.uniform(-84, 84), rr.uniform(-20, 26)]); q = path(rr, a, a + (rr.uniform(26, 52) * rr.choice([-1, 1]), rr.uniform(-16, 16)), .25, 4); d.line([((u + W / 2) * Q, (v + H * .53) * Q) for u, v in q], fill=255, width=4 - f % 2)
            v = np.asarray(im) / 255. * (A > .9); img = over(img, flat((h, w), spark, np.clip(nd.gaussian_filter(v, 5) * 2.2, 0, .8))); img = over(img, flat((h, w), (255, 255, 255), nd.gaussian_filter(v, .8)))
        out.append(half(img))
    return out
todo = dict(rayo3d_a_rayo=links(BLUE), rayo3d_b_rayo=links(GOLD), centella3d_a_rayo=falls(BLUE), centella3d_b_rayo=falls(GOLD), **{f'nube3d_{k}_rayo': (lambda k=k: cloud(k)) for k in 'abcd'})
for n in only or todo: save(n, todo[n]())
