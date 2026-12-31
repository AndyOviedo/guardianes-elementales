"""Aura de hielo, huellas y camino de fuego, y grieta dimensional.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I auras3d.py <assets> <aura|huella|camino|desgarro>"""
import os, sys
_dir = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_dir, 'ataques3d.py'), encoding='utf8').read().split('\ndef slash():')[0].replace('os.path.abspath(__file__)', repr(os.path.join(_dir, 'x'))))
from PIL import ImageDraw

def aura():
    """Cintas de escarcha que suben enroscadas, en dos capas: la de detrás del cuerpo y la de delante."""
    W, H, FR = 192, 224, 16; u, v = plane(W, H); y = (v + 1) / 2; back, front = [], []; N1 = noise((256, 256), 4, [(4, 5), (9, 11), (21, 23)]); rng = np.random.default_rng(8)
    motes = [(rng.uniform(0, TAU), rng.uniform(.45, .9), rng.uniform(), rng.uniform(.018, .04)) for _ in range(26)]
    wide = .80 - .34 * y + .10 * np.sin(np.pi * np.clip(y * 1.4, 0, 1))
    for f in range(FR):
        t = f / FR; L_ = [np.zeros(u.shape + (4,)) for _ in range(2)]
        # Llamas de frío pegadas al cuerpo: huecas en el centro para que se vea el personaje.
        for q, (sh, sp, dens) in enumerate(((0., 1, 1.), (.37, 1, .92))):
            n1 = look(N1, y * .62 - t * sp, u * .42 + sh); n2 = look(N1, y * 1.5 - 2 * t * sp, u * 1.1 + sh * 2); n3 = look(N1, y * 2.6 - 3 * t * sp, u * 2 + sh)
            reach = wide * (.80 + .62 * n1 + .22 * (n2 - .5)); e = np.abs(u) / np.maximum(reach, .05); tall = .52 + .62 * n1 + .16 * n3
            body = sm(1.02, .80, e) * sm(tall + .10, tall - .10, y) * sm(0, .05, y) * sm(.99, .62, y); hollow = sm(.30, .95, e); heat = np.clip(.25 + .62 * e + .45 * (n2 - .45) + .25 * (n3 - .5) - .30 * y, 0, 1)
            c = mix(col((24, 78, 190), u.shape), V(66, 164, 246), sm(.2, .45, heat)); c = mix(c, V(168, 232, 255), sm(.48, .62, heat)); c = mix(c, V(252, 255, 255), sm(.72, .84, heat))
            L_[q] = lay(L_[q], c, body * hollow * (.80 if q == 0 else .50) * (.45 + .75 * heat) * dens)
        # Aro de escarcha a los pies.
        ey = (y - .10) / .085; ring = np.exp(-((np.hypot(u / .84, ey) - 1) / .16) ** 2)
        for q in (0, 1): L_[q] = lay(L_[q], V(196, 238, 255), ring * (.8 if q else .55) * sm(.35, -.35, ey if q else -ey) * (.65 + .5 * look(N1, t + 0 * u, np.arctan2(ey, u) / TAU)))
        for j in range(2):
            ph = y * 1.05 * TAU + .5 * np.sin(y * 5 + j) - t * TAU + j * np.pi; cx = wide * np.sin(ph) * 1.02; cut = sm(.30, .52, look(N1, y * .8 - t + j * .4, .2 + .3 * j + 0 * u)); z = np.cos(ph); w = (.050 + .022 * z) * (1 - .55 * y); d = (u - cx) / w; slope = np.abs(np.cos(ph)); d = d / (1 + 1.9 * slope)
            a = cut * np.clip(1.25 - np.abs(d), 0, 1) ** .8 * sm(.98, .78, y) * sm(.07, .16, y); body = mix(col((58, 140, 228), u.shape), V(178, 234, 255), .5 + .5 * z); body = mix(body, V(255, 255, 255), np.exp(-((d + .35) / .3) ** 2) * .95)
            glow = np.exp(-(d / 2.4) ** 2) * sm(1., .7, y) * sm(.05, .16, y) * .30 * cut
            for q in (0, 1):
                m = sm(-.12, .12, z if q else -z); L_[q] = lay(L_[q], V(110, 196, 255), glow * m); L_[q] = lay(L_[q], body, a * m * (.95 if q else .7))
        for a0, r, p0, s in motes:
            k = (p0 + t) % 1; an = a0 + k * 2.2; X = np.sin(an) * r * (.86 - .3 * k); Y = -0.86 + 1.75 * k; q = int(np.cos(an) > 0); L_[q] = star4s(L_[q], u, v, X, Y, s * 3.2 * np.sin(np.pi * k), .95)
        for q, o in ((0, back), (1, front)): o.append(shrink(edge(L_[q], u, v, .06), W, H))
    save('aura_hielo_a', back); save('aura_hielo_b', front)
def star4s(img, u, v, x, y, r, a, c=(240, 252, 255)):
    r = max(r, 1e-3); s = (np.sqrt(np.abs(u - x) / r) + np.sqrt(np.abs(v - y) * u.shape[0] / u.shape[1] / r)); return lay(img, V(*c), np.clip(1.25 - 1.25 * s, 0, 1) * a)

EMBER = [(0, (30, 10, 8)), (.3, (120, 20, 6)), (.5, (232, 70, 10)), (.72, (255, 160, 36)), (.9, (255, 236, 150)), (1, (255, 255, 236))]
def ember(h): h = np.clip(h, 0, 1); return np.stack([np.interp(h, [k for k, _ in EMBER], [c[i] for _, c in EMBER]) for i in range(3)], -1)
def cracks(x, y, seed, n=26, box=1.2):
    r = np.random.default_rng(seed); P = r.uniform(-box, box, (n, 2)); d = np.sort(np.stack([np.hypot(x - a, y - b) for a, b in P]), 0); return d[1] - d[0]
def step():
    """Pisada de bota que mira a la derecha: suela y tacón hundidos, con brasas dentro."""
    n, FR = 112, 12; u, v = plane(n, n); out = []; N1 = noise((256, 256), 6, [(5, 5), (11, 11), (23, 23)]); X, Y = u, v
    half = np.interp(X, [-.92, -.86, -.70, -.45, -.18, .10, .40, .66, .84, .92], [0, .20, .30, .29, .21, .29, .38, .36, .22, 0]); mid = np.interp(X, [-.9, -.2, .3, .9], [0, .03, .02, -.05]); arch = np.exp(-((X + .20) / .055) ** 2)
    d = (np.abs(Y - mid) - half) * .8 + .035 * (look(N1, Y * .6, X * .6) - .5) + .30 * arch * 0; d = np.maximum(d, .055 - np.abs(X + .22 + .10 * (Y - mid) ** 2)) ; d = np.maximum(d, np.abs(X) - .92)
    tread = sm(.2, .8, .5 + .5 * np.sin(X * 30 + 16 * np.abs(Y - mid))); ck = cracks(X, Y, 3, 40, 1.)
    for f in range(FR):
        t = f / FR; pul = .5 + .5 * np.sin(TAU * t + 5 * look(N1, X * .5, Y * .5)); img = np.zeros(u.shape + (4,))
        img = lay(img, V(22, 9, 7), sm(.17, .02, d) * .62 * (.6 + .5 * look(N1, X, Y)))
        heat = .30 + .40 * tread + .26 * np.exp(-(ck / .05) ** 2) + .16 * pul - .25 * sm(-.10, 0., d) * 0; img = lay(img, ember(heat), sm(.012, -.012, d))
        img = lay(img, ember(.80 + .14 * pul), np.exp(-(d / .022) ** 2) * .95); img = lay(img, V(255, 90, 14), np.exp(-(np.clip(d, 0, 9) / .075) ** 2) * (d > 0) * .5 * (.7 + .3 * pul))
        # Sombra del borde de arriba: la huella está hundida.
        img = lay(img, V(40, 8, 4), sm(-.005, -.05, d) * sm(-.13, -.05, d) * (Y > 0) * .45); out.append(shrink(edge(img, u, v), n, n))
    save('huella_fuego', out)
def path():
    """Tramo de suelo fundido, alargado y con los bordes rotos, para encadenar uno tras otro."""
    W, H, FR = 208, 120, 12; u, v = plane(W, H); X, Y = u * W / H, v; out = []; N1 = noise((256, 256), 12, [(4, 4), (9, 9), (20, 20), (41, 41)]); ck = cracks(X, Y, 5, 70, 1.9); rag = look(N1, Y * .4, X * .4)
    d = np.maximum(np.abs(Y) / .74, 0) + .55 * (rag - .5) + 1.0 * np.clip(np.abs(u) - .62, 0, 1) ** 1.2 * 2
    for f in range(FR):
        t = f / FR; fl = look(N1, Y * .3 + .0, X * .22 - t); fl2 = look(N1, Y * .7, X * .5 + t); core = sm(.78, .1, d); img = np.zeros(u.shape + (4,)); img = lay(img, V(26, 11, 9), sm(1.02, .70, d) * .72)
        heat = .30 + .62 * core * (.45 + .75 * fl) + .55 * np.exp(-(ck / .045) ** 2) * sm(.95, .5, d) - .22 * (fl2 > .62); img = lay(img, ember(heat), sm(.86, .66, d) * np.clip(heat * 1.8 - .3, 0, 1))
        img = lay(img, V(255, 96, 16), np.exp(-((d - .72) / .16) ** 2) * .38); img[..., 3] *= sm(1., .74, np.abs(u)); out.append(shrink(edge(img, u, v), W, H))
    save('camino_fuego', out)

def tear():
    """Grieta en el espacio: borde roto que brilla, paredes con fondo y un abismo que gira dentro. Alrededor flotan pedazos del mundo."""
    n, FR = 224, 18; u, v = plane(n, n); out = []; r = np.random.default_rng(14); N1 = noise((256, 256), 21, [(4, 4), (9, 9), (19, 19), (39, 39)])
    ys = np.linspace(-1, 1, 15); jl, jr = r.uniform(-.5, .5, 15) * np.tile([1, -.6], 8)[:15], r.uniform(-.5, .5, 15) * np.tile([-.7, 1], 8)[:15]; bend = np.cumsum(r.uniform(-.09, .09, 15)); bend -= np.linspace(bend[0], bend[-1], 15)
    a = .50; C, S = np.cos(a), np.sin(a); X0, Y0 = u * C - v * S, u * S + v * C                  # inclinada
    stars = [(r.uniform(-.4, .4), r.uniform(-.8, .8), r.uniform(.02, .05), r.uniform(0, 1)) for _ in range(16)]
    shards = [(r.uniform(0, TAU), r.uniform(.42, .8), r.uniform(-.75, .75), r.uniform(.045, .105), r.uniform(0, TAU), r.choice([-1, 1]), r.uniform(-1, 1)) for _ in range(15)]
    for f in range(FR):
        k = (f + .5) / FR; op = 1.12 * sm(0, .20, k) - .12 * sm(.18, .30, k); op *= 1 - sm(.74, .98, k) ** 1.2; ln_ = sm(-.05, .12, k); img = np.zeros(u.shape + (4,)); breathe = 1 + .05 * np.sin(k * TAU * 2)
        def inside(x, y, s):
            q = np.clip(y / (.90 * ln_ + 1e-3), -1, 1); base = (1 - np.abs(q) ** 1.7) * .33 * op * breathe; e = np.interp(q, ys, bend); hw_l = base * (1 + np.interp(q, ys, jl)); hw_r = base * (1 + np.interp(q, ys, jr)); x = x - e * .8
            return np.minimum(x + hw_l, hw_r - x) - s * (np.abs(y) < 9) - 9 * (np.abs(y) > .90 * ln_)
        d0 = inside(X0, Y0, 0)
        # Luz que escapa y oscurece el aire de alrededor.
        img = lay(img, V(60, 6, 90), np.exp(-(np.clip(-d0, 0, 9) / .16) ** 2) * .62 * op); img = lay(img, V(214, 40, 220), np.exp(-(np.clip(-d0, 0, 9) / .055) ** 2) * .6 * op)
        # Abismo: remolino y estrellas, lejos.
        R = np.hypot(X0 * 1.5, Y0); th = np.arctan2(Y0, X0 * 1.5); sw = look(N1, np.log(R + .08) * .35 + k * .8, th / TAU + R * .5 - k * .4); sw2 = look(N1, np.log(R + .08) * .7 + k * 1.4, 2 * th / TAU + R - k * .8)
        ab = mix(col((5, 1, 14), u.shape), V(84, 18, 150), np.clip(sw * 1.5 - .5, 0, 1)); ab = mix(ab, V(236, 70, 190), np.clip(sw2 * 2.4 - 1.55, 0, 1) * .85); ab = mix(ab, V(255, 226, 255), np.exp(-(R / .09) ** 2) * .9)
        inn = d0 > 0; img = lay(img, ab, inn * 1.)
        for sx, sy, s, p in stars: img = star4s(img, X0, Y0, sx * .5, sy * .7, s * 2.2 * (.5 + .5 * np.sin(TAU * (k * 2 + p))) * op, inn * 1.) if op > .3 else img
        # Paredes: capas del borde que se hunden hacia el fondo, con luz desde la izquierda.
        for j in range(12, 0, -1):
            z = j / 12; dj = inside(X0 + .085 * z, Y0 - .055 * z, .045 * z + .001); wall = inn & (dj < 0); shade = look(N1, Y0 * 1.6 + z, X0 * .7 + z * .3); lit = .35 + .65 * (X0 < 0)
            c = mix(col((26, 6, 52), u.shape), V(190, 50, 214), (1 - z) ** 1.3 * lit * (.55 + .7 * shade)); img = lay(img, c, wall * 1.) if j == 12 else np.where((wall & (dj > -.05))[..., None], lay(img, c, wall * .55), img)
        rim = np.exp(-(d0 / .020) ** 2) * min(1, op * 3 + .35 * (k < .3)); img = lay(img, V(255, 120, 236), np.clip(rim * 1.5, 0, 1)); img = lay(img, V(255, 246, 255), np.exp(-(d0 / .010) ** 2) * min(1, op * 3))
        if op < .25:                                                                             # línea de luz al abrirse y al cerrarse
            q = np.clip(Y0 / (.9 * ln_ + 1e-3), -1, 1); e = np.interp(q, ys, bend) * .8; w = .016 * (1 - np.abs(q)) + 1e-3; g = np.exp(-((X0 - e) / w) ** 2) * (np.abs(Y0) < .9 * ln_) * (1 - sm(.93, 1, k)); img = lay(img, V(255, 150, 246), np.exp(-((X0 - e) / (w * 3)) ** 2) * (np.abs(Y0) < .9 * ln_) * .6 * (1 - sm(.93, 1, k))); img = lay(img, V(255, 250, 255), g)
        # Pedazos de espacio roto, con canto.
        M = img.shape[0]; L1 = Image.new('RGBA', (M, M)); D = ImageDraw.Draw(L1); app = sm(.05, .22, k) * (1 - sm(.80, 1, k))
        for a0, rr, yy, s, rt, sg, tz in shards:
            far = rr * (.55 + .55 * sm(.04, .4, k)) - .5 * sm(.72, 1, k); side = np.sign(np.cos(a0)) or 1; px, py = side * far * .62, yy * (.9 + .15 * k); cx, cy = px * C + py * S, -px * S + py * C; g = rt + sg * k * 5; tilt = .35 + .65 * abs(np.cos(g * .7 + tz)); pts = [(np.cos(g + q) * s * m, np.sin(g + q) * s * m * tilt) for q, m in ((0, 1.25), (1.9, .8), (3.3, 1.05), (4.8, .7))]
            to = lambda p, dx=0, dy=0: ((cx + p[0] + dx + 1) * M / 2, (1 - (cy + p[1] + dy)) * M / 2); al = int(255 * app)
            D.polygon([to(p, .016, -.026) for p in pts], fill=(34, 8, 62, al)); D.polygon([to(p) for p in pts], fill=(118, 44, 178, al), outline=(255, 150, 246, al)); D.polygon([to(pts[0]), to(pts[1]), to((0, 0))], fill=(206, 110, 246, al))
        A = np.asarray(L1).astype(float); A[..., 3] /= 255; img = over(img, A); out.append(shrink(edge(img, u, v), n, n))
    save('desgarro3d_oscuridad', out)
{'aura': aura, 'huella': step, 'camino': path, 'desgarro': tear}[sys.argv[2]]()
