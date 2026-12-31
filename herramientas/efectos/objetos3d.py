"""Objetos del suelo y estallidos modelados en 3D (campos de distancia) y dibujados con contorno.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I objetos3d.py <assets> <pieza>
   piezas: moneda, vida, iman, bomba_<elemento>, bombazo_<elemento>"""
import os, sys
sys.path[:0] = [os.environ['PYLIB']]
import numpy as np
from PIL import Image
from scipy import ndimage as nd
OUT, WHAT = sys.argv[1], sys.argv[2]
N, SS, F = 128, 2, 16
L = np.array([-.5, .68, .55]); L /= np.linalg.norm(L)
rgb = lambda *c: np.array(c, float)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]
ln = lambda *v: np.sqrt(sum(q * q for q in v))

def rot(p, a, tilt=0., roll=0.):
    """Mundo a objeto: cámara inclinada, balanceo y giro sobre el eje vertical."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    c, s = np.cos(tilt), np.sin(tilt); y, z = y * c + z * s, z * c - y * s
    c, s = np.cos(roll), np.sin(roll); x, y = x * c + y * s, y * c - x * s
    c, s = np.cos(a), np.sin(a); return np.stack([x * c - z * s, y, z * c + x * s], -1)

def render(sdf, shade, size=N, view=1.0, steps=44, near=1.5):
    """Lanza un rayo por píxel. sdf(p) da la distancia; shade(p, n, base) devuelve color y opacidad."""
    M = size * SS; v, u = np.mgrid[0:M, 0:M]; u = ((u + .5) / M * 2 - 1) * view; v = -((v + .5) / M * 2 - 1) * view
    t = np.zeros_like(u); live = np.ones(u.shape, bool)
    P = lambda t: np.stack([u, v, near - t], -1)
    d = np.full(u.shape, 9.)
    for _ in range(steps):
        d[live] = sdf(P(t)[live]); t[live] += d[live] * .8; live = live & (np.abs(d) > .003) & (t < near * 2)
        if not live.any(): break
    hit = (np.abs(d) < .02) & (t < near * 2); out = np.zeros((M, M, 4))
    if hit.any():
        p = P(t)[hit]; e = .006; n = np.stack([sdf(p + e * k) - sdf(p - e * k) for k in np.eye(3)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        c, a = shade(p, n); out[hit, :3] = c; out[hit, 3] = a
    return out, hit

def light(n, base, shine=.6, hard=26, amb=.34):
    """Sombreado de dibujo: luz suave en tramos, borde encendido y brillo."""
    k = n @ L; toon = .5 * np.clip(k, 0, 1) + .5 * (.55 * sm(-.05, .12, k) + .45 * sm(.5, .62, k))
    c = base * (amb + .86 * toon)[..., None]; h = L + rgb(0, 0, 1); h /= np.linalg.norm(h)
    c = c + (255 - c) * (np.clip(n @ h, 0, 1) ** hard * shine)[..., None]
    return c + (base * .5 + 90 - c * .2) * (np.clip(1 - n[..., 2], 0, 1) ** 4 * .4)[..., None]

def finish(img, hit, ink=(40, 14, 26), halo=None, k=.6, width=2.2, size=N):
    """Contorno, resplandor y reducción."""
    a = nd.binary_dilation(hit, iterations=int(width * SS)); a = nd.gaussian_filter(a.astype(float), SS * .5)
    o = np.zeros_like(img); o[..., :3] = ink; o[..., 3] = a
    o = over(o, img)
    if halo is not None:
        g = np.zeros_like(o); g[..., :3] = halo; g[..., 3] = np.clip(nd.gaussian_filter(hit.astype(float), SS * 6) * k, 0, 1); o = over(g, o)
    return down(o, size)
def over(a, b):
    ab, aa = b[..., 3:], a[..., 3:]; o = ab + aa * (1 - ab)
    return np.concatenate([(b[..., :3] * ab + a[..., :3] * aa * (1 - ab)) / np.maximum(o, 1e-6), o], -1)
def down(o, size):
    pre = o.copy(); pre[..., :3] *= pre[..., 3:]; pre = pre.reshape(size, SS, size, SS, 4).mean((1, 3))
    pre[..., :3] /= np.maximum(pre[..., 3:], 1e-6); pre[..., 3] *= 255
    return Image.fromarray(pre.clip(0, 255).astype('uint8'))
def glowdot(img, x, y, r, c, a=1.):
    """Punto de luz en coordenadas de -1 a 1 (y hacia arriba)."""
    M = img.shape[0]; v, u = np.mgrid[0:M, 0:M]; d = np.hypot((u + .5) / M * 2 - 1 - x, -((v + .5) / M * 2 - 1) - y) / r
    g = np.zeros_like(img); g[..., :3] = mix(rgb(*c), rgb(255, 255, 255), np.exp(-(d * 2.6) ** 2)); g[..., 3] = np.exp(-d ** 2 * 2) * a
    return over(img, g)
def star4(img, x, y, r, a=1., c=(255, 250, 220)):
    M = img.shape[0]; v, u = np.mgrid[0:M, 0:M]; dx, dy = np.abs((u + .5) / M * 2 - 1 - x) / r, np.abs(-((v + .5) / M * 2 - 1) - y) / r
    g = np.zeros_like(img); g[..., :3] = c; g[..., 3] = np.clip(1.25 - (np.sqrt(dx) + np.sqrt(dy)) * 1.25, 0, 1) * a; return over(img, g)
def bolt(img, pts, w, c):
    M = img.shape[0]; v, u = np.mgrid[0:M, 0:M]; x, y = (u + .5) / M * 2 - 1, -((v + .5) / M * 2 - 1); d = np.full(x.shape, 9.)
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        k = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-9), 0, 1); d = np.minimum(d, np.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k))
    g = np.zeros_like(img); g[..., :3] = mix(rgb(*c), rgb(255, 255, 255), np.exp(-(d / w) ** 2)); g[..., 3] = np.clip(np.exp(-(d / w / 2.4) ** 2), 0, 1); return over(img, g)
def save(name, frames, folder='efectos'):
    w, h = frames[0].size; s = Image.new('RGBA', (w * len(frames), h)); [s.paste(f, (i * w, 0)) for i, f in enumerate(frames)]
    s.save(f'{OUT}/{folder}/{name}.webp', quality=90, method=5)

# Primitivas
def box(p, b, r): q = np.abs(p) - b; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cyl(p, r, h, e=.02): d = np.stack([ln(p[..., 0], p[..., 2]) - r + e, np.abs(p[..., 1]) - h + e], -1); return np.minimum(d.max(-1), 0) + np.linalg.norm(np.maximum(d, 0), axis=-1) - e
def ell(p, r): r = np.array(r); k0 = np.linalg.norm(p / r, axis=-1); k1 = np.linalg.norm(p / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def seg(p, a, b, r): a, b = np.array(a), np.array(b); ab = b - a; k = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - ab * k[..., None], axis=-1) - r
def starfish(x, y, r, inner=.45):
    """Estrella de cinco puntas: distancia con signo, negativa dentro."""
    a = np.arctan2(x, y); a = np.abs((a / (2 * np.pi) * 5 + .5) % 1 - .5) * 2 * np.pi / 5; d = np.hypot(x, y)
    px, py = d * np.sin(a), d * np.cos(a); vx, vy = r * inner * np.sin(np.pi / 5), r * inner * np.cos(np.pi / 5) - r; n = np.hypot(vx, vy)
    return (px * -vy + (py - r) * vx) / n
def pick(ds): ds = np.stack(ds); return ds.min(0), ds.argmin(0)

def coin():
    frames = []
    for f in range(F):
        a = f / F * np.pi       # Media vuelta: las dos caras son iguales.
        T = lambda p: rot(p, a, .22)
        def sdf(p):
            q = T(p); r = ln(q[..., 0], q[..., 1]); z = np.abs(q[..., 2])
            half = .085 + .05 * sm(.60, .64, r) - .02 * sm(.70, .76, r) + .035 * sm(.03, -.03, starfish(q[..., 0], q[..., 1], .5))
            return np.maximum(r - .76, z - half) * .7
        def shade(p, n):
            q = T(p); r = ln(q[..., 0], q[..., 1]); st = starfish(q[..., 0], q[..., 1], .5)
            base = mix(rgb(255, 178, 34), rgb(255, 214, 72), sm(.60, .64, r)); base = mix(base, rgb(255, 236, 130), sm(.02, -.02, st))
            edge = (r > .735); ridge = np.sin(np.arctan2(q[..., 1], q[..., 0]) * 40) > 0; base[edge] = np.where(ridge[edge][:, None], rgb(226, 132, 20), rgb(255, 196, 60))
            c = light(n, base, .75, 18, .42); g = (q[..., 0] + q[..., 1]) - (f / F * 5 - 2.5); return c + (255 - c) * (np.exp(-(g / .16) ** 2) * .5)[..., None], 1
        img, hit = render(sdf, shade); i = down(over(np.zeros_like(img), img), N)
        big, h = img, hit
        if f in (2, 3, 4): big = star4(big, -.42, .5, .34 - .1 * abs(f - 3), 1)
        frames.append(finish(big, h, (92, 40, 6), (255, 190, 60), .45))
    save('moneda3d', frames)

RED = (rgb(110, 6, 30), rgb(232, 28, 58), rgb(255, 130, 140))
def potion(kind):
    frames = []; R = [.30, .44, .50][kind]; cy = [-.12, -.24, -.24][kind]
    for f in range(F):
        t = f / F * 2 * np.pi; T = lambda p: rot(p, t, .2, .16 * np.sin(t)); lean = .16 * np.sin(t)
        def body(q):
            if kind == 0: return cyl(q - rgb(0, -.18, 0), .27, .50, .2)
            r = ell(q - rgb(0, cy, 0), (R, R * .98, R)) if kind == 1 else ell(q - rgb(0, cy, 0), (R, R * 1.02 , R * .95))
            return np.minimum(r, cyl(q - rgb(0, .22, 0), .15, .2, .04))
        def parts(p):
            q = T(p); ds = [body(q)]
            top = .42 if kind else .46
            ds.append(cyl(q - rgb(0, top - .06, 0), .21, .035, .03))                     # aro del cuello
            if kind < 2: ds.append(cyl(q - rgb(0, top + .08, 0), .14, .12, .03))          # corcho
            else:                                                                        # cristal facetado
                g = q - rgb(0, top + .19, 0); ds.append((np.abs(g[..., 0]) + np.abs(g[..., 2]) + np.abs(g[..., 1]) * .62 - .17) * .6)
            if kind:                                                                     # alas de oro que giran con el frasco
                x = np.abs(q[..., 0]); w = np.stack([x, q[..., 1], q[..., 2]], -1); s = 1 if kind == 1 else 1.22
                ds.append(np.minimum.reduce([seg(w, (.30, .10, 0), (.40 + .24 * s, .16 + .27 * s, 0), .055), seg(w, (.36, .06, 0), (.42 + .26 * s, .06 + .2 * s, 0), .048), seg(w, (.40, 0, 0), (.42 + .2 * s, -.02 + .13 * s, 0), .04)]))
            else: ds.append(ell(q - rgb(.2, .16, .22), (.085, .085, .06)))              # corazón colgante
            if kind == 2: ds += [cyl(q - rgb(0, -.72, 0), .34, .05, .04), np.maximum(np.abs(ell(q - rgb(0, cy, 0), (R, R * 1.02, R * .95))) - .025, np.abs(q[..., 1] - cy - .2 * np.cos(np.arctan2(q[..., 2], q[..., 0]) * 3) * .35) - .03)]
            return ds
        sdf = lambda p: pick(parts(p))[0] * .85
        def shade(p, n):
            _, m = pick(parts(p)); q = T(p); c = np.zeros_like(p); a = np.ones(len(p)); base = np.zeros_like(p)
            gold = [rgb(255, 196, 66), rgb(255, 196, 66)]
            base[m == 1] = rgb(240, 184, 80) if kind else rgb(176, 120, 70); base[m == 2] = rgb(196, 128, 66) if kind < 2 else rgb(255, 54, 90); base[m == 3] = gold[0]; base[m >= 4] = gold[1]
            c = light(n, base, .7, 20)
            g = m == 0; wave = [-.02, -.06, .0][kind] - p[:, 0] * np.tan(lean) * 1.3 + .02 * np.sin(p[:, 0] * 14 + t * 2); lev = q[:, 1] * 0 + p[:, 1] - wave
            depth = np.clip(n[:, 2], 0, 1); liq = mix(RED[0], RED[1], depth ** .7 + .1); s = np.zeros(len(p))
            for j in range(7):                                                           # burbujas y chispas que suben
                bx, by = np.sin(j * 2.4 + t * (1 if j % 2 else -1) * .5) * R * .55, ((j * .37 + f / F * (1 + j % 2)) % 1) * .8 - .75 + (cy + .3); s = np.maximum(s, np.exp(-(np.hypot(p[:, 0] - bx, p[:, 1] - by) / (.03 + .012 * (j % 3))) ** 2))
            sw = .5 + .5 * np.sin(p[:, 0] * 9 + p[:, 1] * 7 + t + 2.5 * np.sin(p[:, 1] * 6 - t)); liq = mix(liq, RED[2], sm(.7, 1, sw) * .55 + s)
            liq = mix(liq, rgb(255, 170, 170), np.exp(-((lev + .02) / .022) ** 2))
            glass = mix(rgb(150, 205, 235), rgb(236, 250, 255), 1 - depth); inside = lev < 0
            c[g] = np.where(inside[g][:, None], liq[g], glass[g]); a[g] = np.where(inside[g], .97, .5 + .45 * (1 - depth[g]) ** 1.5)
            rim = sm(.55, .15, n[:, 2]) * g; c = mix(c, rgb(235, 248, 255), rim * .55)
            w = np.exp(-((n[:, 0] + .52) / .11) ** 2) * sm(-.45, -.1, n[:, 1]) * sm(.75, .4, n[:, 1]) * g; c = mix(c, rgb(255, 255, 255), w * .95); a = np.maximum(a, w)
            w = np.exp(-(np.hypot(n[:, 0] - .5, n[:, 1] + .45) / .16) ** 2) * g; return mix(c, rgb(255, 220, 220), w * .6), a
        img, hit = render(sdf, shade)
        img = star4(img, .62 * np.cos(t), .1 + .5 * np.sin(t * 2) * .6, .16, .5 + .5 * np.sin(t)); img = star4(img, -.66 * np.cos(t + .6), -.35, .13, .5 + .5 * np.cos(t))
        frames.append(finish(img, hit, (60, 12, 30), (255, 70, 90), [.35, .45, .6][kind]))
    save(f'pocion3d_{"abc"[kind]}', frames)

def magnet():
    frames = []
    for f in range(F):
        t = f / F * 2 * np.pi; T = lambda p: rot(p, .75 * np.sin(t), .18, -.42 + .08 * np.cos(t))
        def u(q):
            x, y, z = q[..., 0], q[..., 1] + .12, q[..., 2]; r = ln(x, y); arc = np.where(y < 0, np.abs(r - .43), np.maximum(np.abs(np.abs(x) - .43), 0)); w = np.stack([arc - .15, np.abs(z) - .13, y - .62], -1)
            return np.linalg.norm(np.maximum(w + .04, 0), axis=-1) + np.minimum((w + .04).max(-1), 0) - .04
        sdf = lambda p: u(T(p)) * .85
        def shade(p, n):
            q = T(p); y = q[..., 1] + .12; base = np.where((q[..., 0] < 0)[:, None], rgb(236, 38, 48), rgb(58, 92, 214)); base = np.where((y > .34)[:, None], rgb(222, 230, 242), base)
            c = light(n, base, .85, 22); c = mix(c, rgb(30, 14, 30), np.exp(-((y - .34) / .02) ** 2) * .8); g = q[..., 1] - (f / F * 4 - 2) + q[..., 0] * .4; return mix(c, rgb(255, 255, 255), np.exp(-(g / .1) ** 2) * .4), 1
        img, hit = render(sdf, shade)
        def world(x, y):
            a, r = .75 * np.sin(t), -.42 + .08 * np.cos(t); px, pz = x * np.cos(a), -x * np.sin(a); c, s = np.cos(r), np.sin(r); X, Y = px * c - y * s, px * s + y * c; return X, Y * np.cos(.18) - pz * np.sin(.18)
        r = np.random.default_rng(f // 2)
        for off in (.0, .1):
            A, B = world(-.43, .56 + off), world(.43, .56 + off); pts = [A] + [(A[0] + (B[0] - A[0]) * k + r.uniform(-.05, .05), A[1] + (B[1] - A[1]) * k + r.uniform(-.13, .16)) for k in (.2, .4, .6, .8)] + [B]; img = bolt(img, pts, .016, (255, 214, 70))
        for j in range(3):                                                               # chispas atraídas hacia las puntas
            k = (f / F + j / 3) % 1; A = world([-.43, .43, 0][j], .62); img = star4(img, A[0] * (1 + .5 * (1 - k)), A[1] + .34 * (1 - k), .13 * (.5 + k), np.sin(np.pi * k))
        frames.append(finish(img, hit, (34, 14, 36), (255, 200, 80), .45))
    save('iman3d', frames)

rng = np.random.default_rng(5); K = rng.normal(size=(9, 3)); PH = rng.uniform(0, 6.3, 9)
def turb(p, s=3., shift=0.):
    """Ruido suave en 3D, de -1 a 1 aproximadamente."""
    o = 0
    for i in range(9): k = K[i] * s * (1 + i // 3); o = o + np.sin(p @ k + PH[i] + shift * (1 + i % 3)) / (1 + i // 3)
    return o / 3.2
G = rng.normal(size=(26, 3)); G /= np.linalg.norm(G, axis=1, keepdims=True)
def cells(d):
    """Grietas de una esfera: 0 en el borde entre dos placas y mayor hacia su centro."""
    s = np.sort(d @ G.T, -1); return s[..., -1] - s[..., -2]
EL = {  # cáscara, brillo de las grietas, luz viva, contorno
    'fuego': (rgb(74, 40, 42), rgb(255, 92, 14), rgb(255, 226, 110), (36, 8, 8)),
    'hielo': (rgb(120, 196, 246), rgb(196, 240, 255), rgb(255, 255, 255), (12, 42, 104)),
    'luz': (rgb(255, 236, 190), rgb(255, 184, 34), rgb(255, 255, 235), (112, 58, 6)),
    'oscuridad': (rgb(48, 24, 78), rgb(214, 40, 150), rgb(255, 150, 230), (12, 2, 26)),
    'rayo': (rgb(44, 66, 128), rgb(70, 160, 255), rgb(235, 248, 255), (8, 14, 48)),
    'agua': (rgb(28, 92, 190), rgb(70, 200, 255), rgb(226, 252, 255), (6, 22, 84)),
    'viento': (rgb(44, 140, 104), rgb(150, 255, 190), rgb(240, 255, 240), (6, 50, 40)),
    'tierra': (rgb(122, 80, 50), rgb(255, 160, 60), rgb(255, 230, 150), (40, 22, 12)),
    'metal': (rgb(128, 136, 158), rgb(120, 150, 255), rgb(224, 244, 255), (20, 18, 44)),
    'flora': (rgb(74, 128, 44), rgb(190, 255, 90), rgb(255, 250, 190), (18, 42, 10)),
    'astral': (rgb(30, 20, 66), rgb(150, 110, 255), rgb(255, 226, 160), (8, 4, 28)),
    'tiempo': (rgb(74, 52, 130), rgb(255, 206, 110), rgb(255, 246, 220), (22, 10, 52)),
}
def bomb(el):
    shell, crack, hot, ink = EL[el]; frames = []; C = rgb(0, -.14, 0); r0 = .52
    spikes = [rgb(np.cos(a) * np.cos(b), np.sin(b), np.sin(a) * np.cos(b)) for a, b in [(0, .1), (1.26, -.2), (2.5, .15), (3.77, -.15), (5.0, .2), (.6, .75), (3.7, .8), (2.1, -.8), (5.3, -.7)]]
    for f in range(F):
        t = f / F * 2 * np.pi; T = lambda p: rot(p, t, .24, .1 * np.sin(t)); pulse = .5 + .5 * np.sin(t * 2)
        def parts(p):
            q = T(p); b = q - C; r = np.linalg.norm(b, axis=-1); d = b / np.maximum(r, 1e-6)[..., None]; ball = r - r0
            if el in ('fuego', 'oscuridad'): ball = ball + .03 * sm(.05, .0, cells(d))
            if el == 'hielo': ball = (b @ G.T).max(-1) - r0 * .93
            ds = [ball * .8]; cap = q - rgb(0, .42, 0); ds.append(cyl(cap, .17, .08, .03))
            fuse = np.minimum(seg(q, (0, .48, 0), (.05, .62, 0), .035), seg(q, (.05, .62, 0), (.17, .72, 0), .033)); ds.append(fuse)
            if el == 'hielo': ds.append(np.minimum.reduce([np.maximum(seg(b, s * .4, s * .80, .0) - .12 * np.clip((.84 - b @ s) / .4, 0, 1), -1) * .6 for s in spikes]))
            elif el == 'oscuridad': w = np.stack([np.abs(q[..., 0]), q[..., 1], q[..., 2]], -1); ds.append(np.minimum(seg(w, (.30, .22, 0), (.50, .42, 0), .075), seg(w, (.50, .42, 0), (.46, .68, 0), .04)))
            elif el == 'luz': ds.append(np.minimum(ln(ln(b[..., 0], b[..., 2]) - .74, b[..., 1] * 1. + .22 * b[..., 0]) - .035, 9))
            elif el in ('rayo', 'tiempo', 'metal', 'astral'): ds.append(np.minimum(ln(ln(b[..., 0], b[..., 2]) - .53, b[..., 1]) - .055, ln(ln(b[..., 1], b[..., 2]) - .53, b[..., 0]) - .055))
            else: ds.append(np.minimum.reduce([seg(b, s * .4, s * .6, .055) for s in spikes]))
            return ds
        sdf = lambda p: pick(parts(p))[0]
        def shade(p, n):
            _, m = pick(parts(p)); q = T(p); b = q - C; d = b / np.linalg.norm(b, axis=-1, keepdims=True); base = np.zeros_like(p) + shell
            metal = {'fuego': rgb(120, 62, 44), 'hielo': rgb(208, 236, 255), 'luz': rgb(255, 196, 60), 'oscuridad': rgb(96, 62, 120), 'rayo': rgb(255, 178, 56)}.get(el, rgb(214, 178, 110))
            base[m == 1] = metal; base[m == 2] = rgb(150, 112, 74); base[m == 3] = {'fuego': rgb(150, 66, 34), 'hielo': rgb(176, 226, 255), 'luz': rgb(255, 206, 70), 'oscuridad': rgb(40, 14, 58), 'rayo': rgb(255, 190, 70)}.get(el, rgb(226, 186, 110) if el in ('viento', 'tiempo', 'astral') else rgb(206, 132, 78) if el == 'metal' else rgb(120, 78, 44) if el == 'flora' else shell * 1.15)
            c = light(n, base, .8 if el != 'fuego' else .4, 24); g = m == 0
            if el in ('rayo', 'agua', 'viento', 'flora', 'astral'): k = sm(.55, .95, 1 - np.abs(turb(d, 3.4, t))) * .9
            elif el == 'luz': k = sm(.07, .02, np.abs(starfish(b[:, 0], b[:, 1], .4))) * (np.abs(b[:, 2]) > .2) + sm(.6, 1., turb(d, 2.5, t)) * .4
            elif el == 'hielo': k = sm(.5, 1, turb(d, 3, 0)) * .5 + .5 * np.exp(-((b[:, 0] + b[:, 1] - (f / F * 3 - 1.5)) / .12) ** 2)
            else: k = sm(.055, .012, cells(d))
            glow = mix(crack, hot, sm(.45, 1, k) * (.55 + .45 * pulse)); c = mix(c, glow, k * g * (.8 + .2 * pulse))
            w = np.exp(-(np.hypot(n[:, 0] + .45, n[:, 1] - .5) / .17) ** 2) * g; return mix(c, rgb(255, 255, 255), w * .85), 1
        img, hit = render(sdf, shade)
        a = t; x, y, z = .17, .72, 0.; X, Z = x * np.cos(a), -x * np.sin(a); ro = .1 * np.sin(t); X, Y = X * np.cos(ro) - y * np.sin(ro), X * np.sin(ro) + y * np.cos(ro); Y = Y * np.cos(.24) - Z * np.sin(.24)
        img = glowdot(img, X, Y, .2 + .05 * np.sin(t * 5), tuple(crack), .95); img = star4(img, X, Y, .3 + .08 * np.cos(t * 7), 1, tuple(hot))
        if el == 'rayo':
            r = np.random.default_rng(f)
            for j in range(2): s = r.uniform(0, 6.3); img = bolt(img, [(np.cos(s + k * .28) * (.56 + r.uniform(0, .2)), -.14 + np.sin(s + k * .28) * (.56 + r.uniform(0, .2))) for k in range(5)], .014, (90, 170, 255))
        frames.append(finish(img, hit, ink, crack, .55 + .25 * pulse))
    save(f'bomba3d_{el}', frames)

def blast(el):
    """Estallido con volumen: bolas de fuego que se abren, se enfrían y se deshacen. En Hielo son esquirlas que salen despedidas."""
    shell, crack, hot, ink = EL[el]; frames = []; n, S = 14, 176; cold = 0
    if el == 'oscuridad': crack, hot, cold = rgb(128, 26, 150), rgb(236, 70, 190), .3      # casi todo humo negro, con la luz en los pliegues
    deep = {'fuego': rgb(84, 30, 30), 'hielo': rgb(52, 128, 220), 'luz': rgb(226, 132, 20), 'oscuridad': rgb(40, 14, 66), 'rayo': rgb(30, 60, 176), 'agua': rgb(16, 62, 170), 'viento': rgb(14, 104, 78), 'tierra': rgb(74, 46, 32), 'tiempo': rgb(96, 60, 190), 'metal': rgb(66, 62, 120), 'flora': rgb(40, 92, 30), 'astral': rgb(34, 18, 92)}[el]
    M = 22; i = np.arange(M) + .5; ph = np.arccos(1 - 2 * i / M); th = np.pi * (1 + 5 ** .5) * i
    D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], -1); r = np.random.default_rng(9); big = r.uniform(.75, 1.25, M); far = r.uniform(.75, 1.15, M); late = r.uniform(0, .22, M)
    for f in range(n):
        k = (f + .6) / n; go = 1 - (1 - k) ** 3
        if el == 'hielo':
            pos = D * (.12 + .66 * go * far)[:, None]; long = .30 * big * sm(0, .15, k) * (1 - sm(.55, 1.05, k + late * .6)) + 1e-3; core = .34 * sm(0, .1, k) * (1 - sm(.12, .5, k)) + 1e-3
            U = np.cross(D, rgb(.3, 1, .2)); U /= np.linalg.norm(U, axis=1, keepdims=True); V = np.cross(D, U)
            def each(p): q = p[:, None] - pos; h = np.abs((q * D).sum(-1)); return (np.abs((q * U).sum(-1)) + np.abs((q * V).sum(-1)) + h * .3 - long * .3) * .62
            def sdf(p): return np.minimum(each(p).min(-1), (p @ G.T).max(-1) - core)
        else:
            pos = D * (.06 + .50 * go * far)[:, None]; rad = .29 * big * sm(-.06, .2, k) * (1 - sm(.42, 1.0, k + late)) + 1e-3; core = .27 * sm(0, .1, k) * (1 - sm(.25, .62, k)) + 1e-3
            def each(p): return np.linalg.norm(p[:, None] - pos, axis=-1) - rad
            def sdf(p):
                e = np.concatenate([each(p), (np.linalg.norm(p, axis=-1) - core)[:, None]], 1); w = 70.; m = e.min(-1); return (m - np.log(np.exp(-(e - m[:, None]) * w).sum(-1)) / w - .02 * turb(p, 7, k * 3)) * .75
        def shade(p, nr):
            d = np.linalg.norm(p, axis=-1)
            if el == 'hielo':
                c = light(nr, mix(rgb(70, 150, 235), rgb(214, 244, 255), .5 + .5 * nr @ L), 1., 14, .5); return mix(c, rgb(255, 255, 255), np.clip(1 - k * 3.2, 0, 1) * np.ones(len(p))), 1
            e = np.sort(each(p), -1); seam = sm(.075, .0, e[:, 1] - e[:, 0])                         # pliegue entre dos bolas
            heat = 1.02 - 1.05 * k - .30 * d + .2 * turb(p, 5, k * 2) + .34 * (nr[:, 2] - .55) + .3 * seam * (1 - k)   # lo de fuera se enfría antes
            heat = heat - cold; c = mix(deep, crack, sm(.12, .34, heat)); c = mix(c, hot, sm(.42, .66, heat)); c = mix(c, rgb(255, 255, 255), sm(.8, 1.05, heat))
            toon = .66 + .36 * sm(-.1, .1, nr @ L) + .2 * sm(.55, .65, nr @ L); return np.minimum(255, c * mix(toon[:, None], rgb(1.), heat * .7)), 1
        img, hit = render(sdf, shade, S, 1.05, 30)
        if k < .3: img = glowdot(img, 0, 0, .95 * (1 - k * 2), tuple(hot), 1 - k * 2.6)
        if el == 'rayo' and k < .75:
            q = np.random.default_rng(f)
            for j in range(5):
                a, R = q.uniform(0, 6.3), .5 + .45 * go; img = bolt(img, [(np.cos(a + q.uniform(-.16, .16)) * R * u, np.sin(a + q.uniform(-.16, .16)) * R * u) for u in (.35, .5, .66, .82, 1.)], .013, (80, 160, 255))
        frames.append(finish(img, hit, ink, crack, .8 * (1 - k * .8), 1.5, S))
    save(f'bombazo_{el}', frames)

if WHAT == 'moneda': coin()
elif WHAT == 'vida': [potion(k) for k in range(3)]
elif WHAT == 'iman': magnet()
else: {'bomba': bomb, 'bombazo': blast}[WHAT.split('_')[0]](WHAT.split('_')[1])
