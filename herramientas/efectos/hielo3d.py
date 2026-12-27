"""Hielo en 2.5D: cristales modelados en 3D y vistos desde arriba en diagonal.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I hielo3d.py <assets/efectos>
   picos_hielo_{a,b,c}: cúmulo que brota, brilla y estalla (recto, hacia la derecha, hacia quien mira).
   trozo_hielo: fragmento girando.   onda_hielo: muro circular de escarcha.
   proyectil_rayo_carga: la bala de Rayo en rojo."""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from base import grid, noise, ramp, rim, sample, smooth
OUT = sys.argv[1]
SIN, COS, SS, N = .6, .8, 3, 256            # inclinación de la cámara, supermuestreo y lado del cuadro
LIGHT = np.array([-.55, .5, .67]); LIGHT /= np.linalg.norm(LIGHT)   # x derecha, y hacia quien mira, z arriba
VIEW = np.array([0, COS, SIN])
STOPS = [(0, (16, 52, 128)), (.28, (38, 112, 206)), (.52, (92, 186, 246)), (.75, (176, 234, 255)), (1, (250, 255, 255))]

def color(k):
    k = min(1, max(0, k))
    for (a, c), (b, d) in zip(STOPS, STOPS[1:]):
        if k <= b: return tuple(int(p + (q - p) * (k - a) / (b - a)) for p, q in zip(c, d))

def screen(p, base=.86):
    """Unidades del mundo (1 = medio cuadro) a píxeles."""
    return ((1 + p[0]) * N * SS / 2, (base * 2 - (p[2] * COS - p[1] * SIN)) * N * SS / 2)

def frame(axis):
    axis = axis / np.linalg.norm(axis); u = np.cross(axis, [0, 1, .01]); u /= np.linalg.norm(u)
    return axis, u, np.cross(axis, u)

def solid(img, rings, tip, low=None, base=.86, alpha=235, glint=-1):
    """Sólido de anillos de 6 vértices que acaba en punta. Se pinta con contorno, caras traseras tenues y delanteras con degradado."""
    faces = []
    for i, (A, B) in enumerate(zip(rings, rings[1:])):
        for j in range(6): faces.append(([A[j], A[(j + 1) % 6], B[(j + 1) % 6], B[j]], i / len(rings), (i + 1) / len(rings)))
    for j in range(6): faces.append(([rings[-1][j], rings[-1][(j + 1) % 6], tip], .8, 1.12))
    if low is not None:
        for j in range(6): faces.append(([rings[0][(j + 1) % 6], rings[0][j], low], .1, .35))
    mid = sum(p for r in rings for p in r) / (6 * len(rings)); front, back, pts = [], [], []
    for poly, k0, k1 in faces:
        n = np.cross(poly[1] - poly[0], poly[2] - poly[0]); L = np.linalg.norm(n)
        if L < 1e-9: continue
        n /= L
        if n @ (sum(poly) / len(poly) - mid) < 0: n = -n
        (front if n @ VIEW > 0 else back).append((poly, n, k0, k1)); pts += [screen(p, base) for p in poly]
    lay = Image.new('RGBA', img.size); d = ImageDraw.Draw(lay)
    for poly, n, k0, k1 in front: d.polygon([screen(p, base) for p in poly], fill=(14, 44, 112, 255))
    box = lay.getbbox()
    if not box: return
    m = SS * 3; box = (max(0, box[0] - m), max(0, box[1] - m), min(img.width, box[2] + m), min(img.height, box[3] + m))
    edge = lay.crop(box).getchannel('A').filter(ImageFilter.MaxFilter(SS * 2 + 1))
    img.paste((14, 44, 112, 255), box, edge)
    for poly, n, k0, k1 in front:
        lit = .16 + .72 * max(0, n @ LIGHT) + .3 * max(0, 2 * (n @ LIGHT) * (n @ VIEW) - LIGHT @ VIEW) ** 9
        s = [screen(p, base) for p in poly]
        if len(poly) == 4:
            for q in range(7):     # Degradado: fondo profundo abajo, claro hacia la punta.
                a, b = q / 7, (q + 1) / 7; mix = lambda u, v, t: (u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t)
                h = k0 + (k1 - k0) * (a + b) / 2
                shine = .5 * np.exp(-((h - glint) / .1) ** 2) if glint >= 0 else 0
                d.polygon([mix(s[0], s[3], a), mix(s[1], s[2], a), mix(s[1], s[2], b), mix(s[0], s[3], b)], fill=color(lit * (.7 + .55 * h) + shine) + (255,))
            # Reflejo interior y brillo de la arista.
            w0, w1 = mix(s[0], s[1], .28), mix(s[3], s[2], .28); v0, v1 = mix(s[0], s[1], .46), mix(s[3], s[2], .46)
            if lit > .42: d.polygon([mix(w0, w1, .18), mix(v0, v1, .3), mix(v0, v1, .86), mix(w0, w1, .94)], fill=color(lit + .3) + (255,))
        else: d.polygon(s, fill=color(lit + .16) + (255,))
        d.line(s[1:3], fill=color(lit + .32) + (255,), width=SS)
    img.alpha_composite(lay.crop(box), box[:2])

def crystal(img, foot, axis, L, w, turn, grow, glint):
    if grow <= .02: return
    a, u, v = frame(axis); L = L * grow; w = w * (.45 + .55 * min(1, grow))
    ring = lambda h, r: [foot + a * h + (u * np.cos(turn + j * np.pi / 3) + v * np.sin(turn + j * np.pi / 3)) * r for j in range(6)]
    solid(img, [ring(-.02, w * .8), ring(L * .34, w * 1.06), ring(L * .7, w)], foot + a * L + u * w * .18, glint=glint)

def shard(img, c, size, rot, base=.86):
    cy, sy, cx, sx = np.cos(rot[0]), np.sin(rot[0]), np.cos(rot[1]), np.sin(rot[1])
    R = np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    P = lambda x, y, z: c + R @ (np.array([x, y, z]) * size)
    ring = [P(np.cos(j * np.pi / 3) * (.42 + .1 * (j % 2)), np.sin(j * np.pi / 3) * .34, .1 * (-1) ** j) for j in range(6)]
    solid(img, [ring], P(.06, 0, 1), P(-.08, 0, -.8), base)

pop = lambda t: 0 if t <= 0 else 1 + 2.4 * (min(1, t) - 1) ** 3 + 1.4 * (min(1, t) - 1) ** 2
def finish(img, blur=7, k=.6):
    """Reduce y añade el resplandor azul por detrás."""
    s = img.resize((N, N), Image.LANCZOS) if img.width != N else img
    g = s.getchannel('A').filter(ImageFilter.GaussianBlur(blur)).point(lambda a: int(a * k))
    o = Image.new('RGBA', s.size, (92, 190, 255, 0)); o.putalpha(g); o.alpha_composite(s)
    return o
def strip(name, frames):
    s = Image.new('RGBA', (sum(f.width for f in frames), frames[0].height)); x = 0
    for f in frames: s.paste(f, (x, 0)); x += f.width
    s.save(f'{OUT}/{name}.webp', quality=90, method=5)

F = 16
for name, lean, seed in (('a', (0, -.12), 4), ('b', (.5, .02), 9), ('c', (.05, .5), 15)):
    r = np.random.default_rng(seed); cs = []
    for i in range(10):
        a = i * 2.4 + r.uniform(-.3, .3); d = 0 if i == 0 else .13 + .2 * np.sqrt(i / 9)
        foot = np.array([np.cos(a) * d, np.sin(a) * d, 0.]); big = 1 if i == 0 else r.uniform(.42, .78) * (1.1 - d * .8)
        axis = np.array([lean[0] + np.cos(a) * d * 1.5, lean[1] + np.sin(a) * d * 1.2, 1.]) + np.append(r.uniform(-.1, .1, 2), 0)
        cs.append((foot, axis, 1.5 * big, .125 * (.62 + .5 * big), r.uniform(0, 1), d * 5 + r.uniform(0, .6)))
    cs.sort(key=lambda c: c[0][1] + c[1][1] * .15)
    bits = []
    for foot, axis, L, w, *_ in cs:
        a = axis / np.linalg.norm(axis)
        for q in range(4 if L > .8 else 2):
            p = foot + a * L * r.uniform(.15, .95); v = np.array([p[0] * 1.6 + r.uniform(-.5, .5), p[1] * 1.6 + r.uniform(-.5, .5), r.uniform(.2, 1.1)])
            bits.append((p, v, w * r.uniform(.7, 1.35), r.uniform(0, 6, 2), r.uniform(-7, 7, 2)))
    bits.sort(key=lambda b: b[0][1]); frames = []
    for f in range(F):
        img = Image.new('RGBA', (N * SS, N * SS)); d = ImageDraw.Draw(img)
        # Placa de escarcha y sombra en el suelo.
        g = min(1, (f + 1) / 4) * (1 if f < 11 else 1 - (f - 10) / 6); cx, cy = screen((0, 0, 0))
        for rr, c in ((.42, (18, 66, 140, 90)), (.36, (120, 208, 250, 120)), (.27, (214, 244, 255, 130))):
            q = rr * g * N * SS / 2; d.ellipse((cx - q, cy - q * SIN, cx + q, cy + q * SIN), fill=c)
        img = img.filter(ImageFilter.GaussianBlur(SS * 3))
        if f < 11:
            for foot, axis, L, w, turn, wait in cs: crystal(img, foot, axis, L, w, turn, pop((f + 1 - wait) / 3.2), (f - 5) / 4.2 if f >= 5 else -1)
        else:
            t = (f - 10) / 6
            for p, v, size, rot, spin in bits:
                q = p + v * t * .62; q[2] = max(.02, q[2] - 1.5 * t * t)
                shard(img, q, size * (1.25 - .75 * t), rot + spin * t)
        out = finish(img)
        if f > 12: out.putalpha(out.getchannel('A').point(lambda a, k=1 - (f - 12) / 4.4: int(a * k)))
        frames.append(Image.fromarray((rim(np.asarray(out) / 255.) * 255).astype('uint8')))
    strip(f'picos_hielo_{name}', frames)

frames = []
for f in range(12):
    img = Image.new('RGBA', (N * SS, N * SS)); t = f / 12 * 2 * np.pi
    shard(img, np.zeros(3), .78, (t, .5 + t), base=.5); frames.append(finish(img, 9).resize((96, 96), Image.LANCZOS))
strip('trozo_hielo', frames)

# Muro de escarcha que se abre: anillos apilados en altura, vistos en diagonal.
M, frames = 384, []
x, y = grid(M); y = y - .1
for f in range(14):
    k = f / 13; R = .1 + .76 * (1 - (1 - k) ** 2.4); H = .3 * np.sin(np.pi * min(1, k * 1.15 + .12)) ; v = np.zeros((M, M))
    for q in range(14):
        h = q / 13; yy = (y + h * H * COS) / SIN; rr = np.hypot(x, yy); a = np.arctan2(yy, x) / (2 * np.pi)
        n = sample(a * 4, np.full_like(a, h * .5 - k * .8), 21, 1.5); fine = sample(a * 11, np.full_like(a, h * .9 - k), 22, 1.2)
        th = .02 + .035 * (1 - h) + .02 * k
        near = .62 + .38 * smooth(-.3, .3, yy / max(R, .01))      # El tramo cercano tapa y brilla más.
        lit = smooth(1.5, 0, np.abs(rr - R - .02 * (n - .5)) / th) * near * smooth(h * 1.02 - .22, h * 1.02 + .1, .3 * fine + .75 * n + .08) * (1 - .45 * h)
        v = np.maximum(v, lit)
    rr = np.hypot(x, y / SIN); v = np.maximum(v, .42 * smooth(R - .42, R, rr) * (rr < R) * (.35 + sample(x, y / SIN, 23, 1.4)))
    c = ramp(v * (1 - smooth(.55, 1, k) * .95), 'hielo', .16); c[..., 3] *= (1 - smooth(.6, 1, k)) * .92
    frames.append(Image.fromarray((rim(c) * 255).clip(0, 255).astype('uint8')))
strip('onda_hielo', frames)

p = np.asarray(Image.open(f'{OUT}/proyectil_rayo.webp').convert('RGBA')).astype(float)
q = p.copy(); q[..., 0] = np.maximum(p[..., 2], p[..., 0]); q[..., 1] = p[..., 0] * .85; q[..., 2] = p[..., 0] * .8 + 20
Image.fromarray(q.clip(0, 255).astype('uint8')).save(f'{OUT}/proyectil_rayo_carga.webp', quality=92)

# Carámbano en vuelo hacia la derecha: una lanza facetada que gira sobre su eje, con cristales menores fundidos en la cola.
def icicle(img, roll):
    X = np.array([1., 0, 0])
    def spear(back, tip, w, tilt=0., side=0., turn=0.):
        a = roll + turn; out = np.array([0, np.cos(a + side), np.sin(a + side)])
        ax = X + out * tilt; ax /= np.linalg.norm(ax); u = np.cross(ax, [0, 1, .01]); u /= np.linalg.norm(u); v = np.cross(ax, u); L = tip - back
        foot = np.array([back, 0, 0]) + out * abs(tilt) * .1
        ring = lambda h, r: [foot + ax * L * h + (u * np.cos(a + j * np.pi / 3) + v * np.sin(a + j * np.pi / 3)) * r * (1 + .16 * (j % 2)) for j in range(6)]
        solid(img, [ring(.05, w * .5), ring(.2, w), ring(.5, w * .72), ring(.78, w * .36)], foot + ax * L, foot - ax * L * .03, base=.5, glint=.25 + .5 * ((roll / (2 * np.pi) * 6) % 1))
    minor = [(-.8, .02, .085, -.34, k * 2 * np.pi / 3 + .4, k) for k in range(3)]
    depth = lambda m: np.sin(roll + m[5] + m[4]) * SIN + np.cos(roll + m[5] + m[4]) * COS
    for m in sorted(minor, key=depth):
        if depth(m) < 0: spear(m[0], m[1], m[2], -m[3], m[4], m[5])
    spear(-.86, .93, .17)
    for m in sorted(minor, key=depth):
        if depth(m) >= 0: spear(m[0], m[1], m[2], -m[3], m[4], m[5])
frames = []
for f in range(12):
    img = Image.new('RGBA', (N * SS, N * SS)); icicle(img, f / 12 * 2 * np.pi / 1)
    out = finish(img, 6, .75).crop((0, N // 4, N, N * 3 // 4)); frames.append(Image.fromarray((rim(np.asarray(out) / 255.) * 255).astype('uint8')))
strip('carambano_hielo', frames)
