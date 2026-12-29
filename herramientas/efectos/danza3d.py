"""Danza de garras de Oscuridad transformada: esfera negra, cúpula de aire oscuro y su estallido, en 3D.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I danza3d.py <assets> <esfera|cupula|estallido>"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
_what = sys.argv[2]; _dir = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_dir, 'ataques3d.py'), encoding='utf8').read().split('\ndef slash():')[0].replace('os.path.abspath(__file__)', repr(os.path.join(_dir, 'x'))))
INK = (16, 4, 24); BLOOD, HOT = V(226, 22, 62), V(255, 206, 222)
def strip(fn, n): return list(ThreadPoolExecutor(6).map(fn, range(n)))
def turn(p, ax, a): c, s = np.cos(a), np.sin(a); i, j = [(1, 2), (2, 0), (0, 1)][ax]; o = p.copy(); o[..., i] = p[..., i] * c - p[..., j] * s; o[..., j] = p[..., i] * s + p[..., j] * c; return o

def orb():
    """Esfera negra de energía: corrientes que giran por dentro y por fuera, y cometas que la orbitan."""
    n, FR = 224, 16; Z = 1.42; u, v = plane(n, n); x, y = u * Z, v * Z; r2 = x * x + y * y; ins = r2 < 1; z = np.sqrt(np.clip(1 - r2, 0, 1)); rad = np.sqrt(r2)
    def flow(p, ph, k, m, sharp):
        lon = np.arctan2(p[..., 2], p[..., 0]); lat = np.arcsin(np.clip(p[..., 1], -1, 1)); s = np.sin(k * (lon + ph) + m * lat + 1.1 * np.sin(2 * (lon + ph) - 3 * lat)); return np.clip(s, 0, 1) ** sharp * np.cos(lat) ** .6
    def comet(img, tilt, roll, R, ph, w, front):
        c, s = np.cos(roll), np.sin(roll); X, Y = x * c + y * s, (y * c - x * s) / tilt; q = np.hypot(X, Y); a = np.arctan2(Y, X); back = (ph - a) % TAU; tail = np.clip(1 - back / 2.3, 0, 1)
        al = np.exp(-(((q - R) * (tilt + (1 - tilt) * np.abs(np.cos(a)))) / (w * (.25 + tail))) ** 2) * tail ** 1.2 * ((Y < 0) == front); return lay(img, mix(col((236, 30, 96), al.shape), V(255, 236, 246), tail ** 3), al)
    def frame(f):
        t = f / FR * TAU; img = np.zeros(u.shape + (4,)); beat = .5 + .5 * np.sin(t * 2); C = [(.34, .5, 1.17, 1, .034), (.22, -.7, 1.27, 1, .026), (.52, 1.9, 1.12, 2, .024), (.30, 2.6, 1.32, 1, .020)]
        g = np.exp(-((rad - .9) / (.30 + .05 * beat)) ** 2); img = lay(img, V(150, 14, 84), g * .75)
        for j, (ti, ro, R, sp, w) in enumerate(C): img = comet(img, ti, ro, R, -t * sp + j * 1.7, w, False)
        P = np.stack([x, y, z], -1); s1 = turn(turn(P, 0, .5), 2, .4); s2 = turn(turn(P * 1.0, 0, -.9), 2, -.7); s3 = turn(turn(P, 0, 1.3), 1, .3)
        c = mix(col((6, 2, 12), x.shape), V(44, 14, 74), (1 - z) ** 1.6)
        deep = np.stack([x * .72, y * .72, np.sqrt(np.clip(1 - r2 * .52, 0, 1)) * .8], -1); c = mix(c, V(116, 34, 190), flow(turn(deep, 0, .2), -t, 2, 4, 5) * .55)
        a = flow(s1, t, 2, 5.5, 9); b = flow(s2, t, 3, -4.5, 13); d = flow(s3, -t, 2, 7, 15); h = np.clip(a + .85 * b + .7 * d, 0, 1.3); c = mix(c, BLOOD + 14, np.clip(h * 1.5, 0, 1)); c = mix(c, V(255, 244, 250), sm(.62, 1.05, h))
        fr = np.clip(1 - z, 0, 1); c = mix(c, V(255, 60, 130), sm(.55, .95, fr) * .8); c = mix(c, V(255, 226, 240), sm(.86, 1., fr) * .9); hl = np.exp(-(np.hypot(x + .42, y - .48) / .2) ** 2); c = mix(c, V(255, 255, 255), hl * .55)
        img = lay(img, c, np.clip((1 - rad) * 60, 0, 1))
        for j, (ti, ro, R, sp, w) in enumerate(C): img = comet(img, ti, ro, R, -t * sp + j * 1.7, w, True)
        for j in range(5): q = t * (1 + j % 2) + j * 1.26; img = star4(img, np.cos(q) * .78, np.sin(q) * .74, .10 + .06 * np.sin(t * 3 + j * 2), .9, (255, 214, 232))
        return shrink(edge(img, u, v, .08), n, n)
    save('esfera_oscuridad', strip(frame, FR))

def dome():
    """Cúpula de aire oscuro: primero sube en espiral hasta cerrarse, y luego gira. La mitad de atrás va aparte para que ella quede dentro."""
    w, h, FR = 320, 226, 10; u, v = plane(w, h); s, c = .41, .912; x = u * 1.06; yv = (v + 1) / 2 * 1.47 - .44; q2 = 1 - x * x - yv * yv; q = np.sqrt(np.clip(q2, 0, 1)); N1 = noise((256, 256), 21, [(9, 3), (20, 5), (44, 9)])
    def side(front, f, k):
        sg = 1 if front else -1; Y = yv * c + sg * q * s; Zz = -yv * s + sg * q * c; ok = (q2 > 0) & (Y >= -.004); lon = np.arctan2(Zz, x) / TAU; lat = np.arcsin(np.clip(Y, 0, 1)) / (TAU / 4); g = f / FR
        st = look(N1, lat * 1.05, lon * 2 + lat * .75 - g); st2 = look(N1, lat * 2.1 + .4, lon * 3 + lat * 1.3 - g); m = st * .62 + st2 * .38; rim = 1 - q
        ridge = np.exp(-((m - .56) / .022) ** 2) + .7 * np.exp(-((m - .72) / .018) ** 2)
        cc = mix(col((10, 3, 18), x.shape), V(78, 30, 124), sm(.35, .85, m)); cc = cc * (.72 + .5 * np.clip(-x * .5 + Y * .75, 0, 1))[..., None]; cc = mix(cc, V(232, 34, 104), np.clip(ridge * (.65 + .35 * rim), 0, 1) * .9); cc = mix(cc, V(255, 196, 220), ridge * sm(.6, 1, rim) * .7)
        al = (.10 + .62 * sm(.42, .72, m) + .55 * ridge) * (.45 + .55 * rim) + .75 * sm(.7, 1, rim) if front else .80 + .2 * m
        if k < 1:                                                                     # frente en espiral que trepa
            top = k * 1.35 - .16 + .13 * np.sin(TAU * (lon * 2 - k * 1.7)) + .10 * (m - .5); al = al * sm(top + .015, top - .05, lat); lip = np.exp(-((lat - top + .03) / .028) ** 2); cc = mix(cc, V(255, 90, 150), lip * .95); al = np.maximum(al, lip * .9)
        foot = np.exp(-(lat / .045) ** 2); cc = mix(cc, V(255, 70, 140), foot * .6)
        o = lay(np.zeros(x.shape + (4,)), cc, np.clip(al, 0, 1) * ok * np.clip(q2 * 40, 0, 1)); return shrink(halo_(o, (160, 14, 84), .5, 5), w, h)
    for name, front in (('b', True), ('a', False)):
        save(f'cupula_oscuridad_{name}', strip(lambda f: side(front, f, 1), FR)); save(f'cupula_nace_oscuridad_{name}', strip(lambda f: side(front, f, (f + .7) / FR), FR))

def burst():
    """La esfera revienta: una masa negra con púas se abre por grietas de luz y se deshace en jirones."""
    n, FR = 352, 11; r = np.random.default_rng(12); M = 17; i = np.arange(M) + .5; ph = np.arccos(1 - 2 * i / M); th = np.pi * (1 + 5 ** .5) * i; D = np.stack([np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)], -1); LEN = r.uniform(.75, 1.15, M); rs = r.normal(size=(9, 3)); pz = r.uniform(0, 6, 9)
    def wob(p, s, sh=0): return sum(np.sin(p @ (rs[j] * s * (1 + j // 3)) + pz[j] + sh) / (1 + j // 3) for j in range(9)) / 3.2
    G = r.normal(size=(20, 3)); G /= np.linalg.norm(G, axis=1, keepdims=True)
    def frame(f):
        k = (f + .55) / FR; go = 1 - (1 - k) ** 3; core = .20 + .40 * go; ln_ = (.30 + .66 * go) * LEN; fat = .15 * (1 - .62 * k)
        def sdf(p):
            d = np.linalg.norm(p, axis=-1); al = p @ D.T; far = np.sqrt(np.clip((d * d)[..., None] - al * al, 0, None)); sp = ((far - fat * np.clip(1 - al / ln_, 0, 1) * 1.25) * .72 + 9 * (al < 0)).min(-1); a, b = d - core, sp; e = np.clip(.5 + .5 * (b - a) / .12, 0, 1); return (b * (1 - e) + a * e - .12 * e * (1 - e) - .022 * wob(p, 5, k * 2)) * .72
        def shade(p, m):
            d = np.linalg.norm(p, axis=-1); q = p / np.maximum(d, 1e-6)[:, None]; ss = np.sort((q + .10 * wob(p, 4)[:, None]) @ G.T, -1); crack = sm(.030, .004, ss[:, -1] - ss[:, -2]) * sm(.95, .45, d); c = light(m, mix(col((26, 9, 40), d.shape), V(74, 20, 108), sm(.3, .95, d)), .6, 18, .4); rim = np.clip(1 - m[:, 2], 0, 1)
            c = mix(c, BLOOD, rim ** 3 * .6); c = mix(c, V(255, 60, 120), np.clip(crack * 1.5, 0, 1) * (1 - .4 * k)); return mix(c, V(255, 240, 248), np.clip(crack ** 3 + max(0, .20 - k) * 2.2, 0, 1) * (1 - k * .5))
        img, hit = cast(sdf, shade, n, n, 1.12, 1.12, 34, 1.2); u, v = plane(n, n)
        if k > .42: w = .5 + .5 * wob(np.stack([u * 1.1, v * 1.1, 0 * u + k * .35], -1), 8); cut = (k - .42) / .58 * 1.05; keep = sm(cut - .05, cut + .03, w); lip = np.exp(-((w - cut) / .035) ** 2) * (img[..., 3] > .5); img[..., :3] = mix(img[..., :3], V(255, 70, 140), lip); img[..., 3] *= keep; hit = hit & (keep > .5)
        img = finish_big(img, hit, k); R = np.hypot(u, v)
        if k < .4: img = over(img, np.concatenate([col((255, 214, 232), R.shape), (np.exp(-(R / (.5 + k)) ** 2) * (1 - k / .4) * .85)[..., None]], -1))
        ringr = .25 + .72 * go; img = lay(img, col((255, 86, 150), R.shape), np.exp(-((R - ringr) / (.012 + .01 * k)) ** 2) * (1 - k) * .8)
        q = np.random.default_rng(f)
        for _ in range(10): a, d = q.uniform(0, TAU), q.uniform(.3, .95) * (.4 + .6 * go); img = star4(img, np.cos(a) * d, np.sin(a) * d, q.uniform(.03, .08) * (1.2 - k), 1, (255, 190, 216))
        return shrink(edge(img, u, v, .05), n, n)
    def finish_big(img, hit, k):
        o = np.zeros_like(img); o[..., :3] = INK; o[..., 3] = nd.gaussian_filter(nd.binary_dilation(hit, iterations=2 * SS).astype(float), SS * .6) * .9; return halo_(over(o, img), (200, 14, 84), .75 * (1 - k * .5), 9)
    save('coloso_oscuridad', strip(frame, FR))
{'esfera': orb, 'cupula': dome, 'estallido': burst}[_what]()
