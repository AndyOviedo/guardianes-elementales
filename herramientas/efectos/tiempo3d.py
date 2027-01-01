"""Piezas en 3D de Tiempo, Agua y Tierra: engranajes, dagas, aros, tajos, portal, burbujas y rocas.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I tiempo3d.py <assets> <pieza>
   piezas: engranaje, daga, aro, tajos, tajos_hielo, portal, burbuja, roca"""
import os, sys
WHICH = sys.argv[2]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'objetos3d.py'), encoding='utf8').read().split('# Primitivas')[0])
def box(p, b, r): q = np.abs(p) - b; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def cyl(p, r, h, e=.02): d = np.stack([ln(p[..., 0], p[..., 2]) - r + e, np.abs(p[..., 1]) - h + e], -1); return np.minimum(d.max(-1), 0) + np.linalg.norm(np.maximum(d, 0), axis=-1) - e
V = lambda *a: np.array(a, float); TAU = 2 * np.pi
def hue(h):
    h = np.asarray(h) % 1; return 255 * np.stack([np.clip(np.abs((h * 6 + o) % 6 - 3) - 1, 0, 1) for o in (0, 4, 2)], -1)
def candy(h): return hue(h) * .68 + 255 * .32
GOLD = V(236, 172, 66)
def spinx(p, a): c, s = np.cos(a), np.sin(a); return np.stack([p[..., 0], p[..., 1] * c + p[..., 2] * s, p[..., 2] * c - p[..., 1] * s], -1)

def gear(tilt, roll, name):
    """Doce dientes y seis radios: se repite cada 60 grados."""
    def parts(q):
        r = ln(q[..., 0], q[..., 2]); a = np.arctan2(q[..., 2], q[..., 0]); y = np.abs(q[..., 1])
        rim = np.maximum(np.maximum(r - .72, .5 - r), y - .13) - .02
        ta = (a + TAU / 24) % (TAU / 12) - TAU / 24; tx, tz = r * np.cos(ta), r * np.sin(ta); wide = .115 - .13 * np.clip(tx - .72, 0, .3)
        tooth = np.maximum(np.maximum(np.abs(tx - .8) - .12, np.abs(tz) - wide), y - .105) - .02
        sa = a % (TAU / 6) - TAU / 12; sx, sz = r * np.cos(sa), r * np.sin(sa); spoke = np.maximum(np.maximum(np.abs(sx - .36) - .2, np.abs(sz) - .055), y - .07) - .015
        hub = cyl(q, .22, .17, .04); gem = (ln(q[..., 0] / .14, (q[..., 1] - .15) / .1, q[..., 2] / .14) - 1) * .1
        return np.stack([rim, tooth, spoke, hub, gem])
    out = []
    for f in range(F):
        a = f / F * TAU / 6; T = lambda p: rot(p, a, tilt, roll); sdf = lambda p: parts(T(p)).min(0)
        def shade(p, n):
            q = T(p); d = parts(q); m = d.argmin(0); r = ln(q[:, 0], q[:, 2]); base = np.where((m == 2)[:, None], V(196, 122, 44), np.where((m == 1)[:, None], V(248, 190, 82), GOLD))
            groove = np.exp(-((r - .61) / .022) ** 2) * (m == 0) * (np.abs(q[:, 1]) > .1); base = mix(base, V(120, 60, 22), groove * .8)
            c = light(n, base, .75, 22, .38); g = light(n, candy(np.arctan2(q[:, 2], q[:, 0]) / TAU + f / F), .9, 14, .7); c = np.where((m == 4)[:, None], g, c)
            # Reflejo irisado en los cantos.
            c = mix(c, candy(p[:, 0] * .5 + p[:, 1] * .4 + .1), np.clip(1 - n[:, 2], 0, 1) ** 2 * .5); return c, np.ones(len(p))
        im, hit = render(sdf, shade, steps=60); out.append(finish(im, hit, (58, 26, 20), (255, 206, 110), .5, 2))
    save(name, out)

def dagger():
    """Hoja de cristal de cuatro caras que gira sobre su eje, con la punta a la derecha."""
    def parts(q):
        x, y, z = q[..., 0], q[..., 1], q[..., 2]; k = np.clip((x + .22) / 1.14, 0, 1); w = .2 * (1 - k ** 2.4) * (.8 + .35 * np.sin(k * 2.6)) + 1e-3; t = .1 * (1 - k ** 3) + 1e-3
        blade = np.maximum((np.abs(y) / w + np.abs(z) / t - 1) * np.minimum(w, t) * .62, np.maximum(-.22 - x, x - .93))
        gx = x + .27 + .5 * y * y; guard = np.maximum(np.maximum(np.abs(gx) - .05, np.abs(y) - .3), np.abs(z) - .075) - .02
        grip = np.maximum(ln(y, z) - .06 - .008 * np.sin(x * 60), np.abs(x + .52) - .2); pom = ln(x + .78, y, z) - .1; gem = ln(x + .27, y, z) - .105
        return np.stack([blade, guard, grip, pom, gem])
    out = []
    for f in range(F):
        a = f / F * np.pi; T = lambda p: spinx(p, a); sdf = lambda p: parts(T(p)).min(0)
        def shade(p, n):
            q = T(p); m = parts(q).argmin(0); side = np.sign(q[:, 1]) * np.sign(q[:, 2]); h = q[:, 0] * .62 + .12 + .05 * side
            b = light(n, candy(h), .95, 10, .66); ridge = np.exp(-(q[:, 1] / .018) ** 2); b = mix(b, V(255, 255, 255), ridge * .65)
            c = np.where((m == 0)[:, None], b, light(n, np.where((m == 2)[:, None], V(92, 62, 140), GOLD), .7, 20, .4)); c = np.where((m == 4)[:, None], light(n, candy(f / F + p[:, 1]), 1, 8, .7), c); return c, np.where(m == 0, .96, 1)
        im, hit = render(sdf, shade, steps=70); out.append(finish(im, hit, (64, 34, 110), (214, 190, 255), .7, 1.6))
    save('daga3d_tiempo', out)
    s = out[0].getchannel('A').point(lambda v: 255 * (v > 150)); from PIL import ImageFilter
    g = Image.new('RGBA', s.size, (255, 255, 255, 0)); g.putalpha(s.filter(ImageFilter.GaussianBlur(1.6))); save('daga_sombra_tiempo', [g])

def hoop():
    """Aro de reloj que da vueltas. La mitad de delante y la de atrás van aparte, para que rodee al personaje."""
    n, frames = 256, 24; front, back = [], []
    def parts(q):
        r = ln(q[..., 0], q[..., 2]); a = np.arctan2(q[..., 2], q[..., 0]); y = np.abs(q[..., 1]); band = np.maximum(np.abs(r - .84) - .045, y - .05) - .012
        rail = np.minimum(ln(r - .9, q[..., 1]) - .028, ln(r - .775, q[..., 1]) - .02); ta = (a + TAU / 24) % (TAU / 12) - TAU / 24; tx, tz = r * np.cos(ta), r * np.sin(ta)
        mark = np.maximum(np.maximum(np.abs(tx - .9) - .075, np.abs(tz) - .035), y - .075) - .01; gem = ln(tx - .84, q[..., 1], tz) - .055
        return np.stack([band, rail, mark, gem])
    for f in range(frames):
        a = f / frames * np.pi; T = lambda p: spinx(p, a + .02); sdf = lambda p: parts(T(p)).min(0)
        def shade(p, n_):
            q = T(p); m = parts(q).argmin(0); w = np.arctan2(q[:, 2], q[:, 0]) / TAU; c = light(n_, np.where((m == 0)[:, None], V(110, 66, 176), GOLD), .7, 18, .45)
            rune = (np.sin(w * TAU * 36) > .35) & (np.sin(w * TAU * 60 + 1) > -.4) & (np.abs(np.abs(q[:, 1])) > .04); c = np.where((rune & (m == 0))[:, None], candy(w + f / frames), c)
            c = np.where((m == 3)[:, None], light(n_, candy(w * 2), 1, 8, .8), c); depth[0] = p[:, 2]; return c, np.ones(len(p))
        depth = [None]; im, hit = render(sdf, shade, n, 1.0, 60); z = np.full(hit.shape, -9.); z[hit] = depth[0]
        for lst, part in ((front, hit & (z >= 0)), (back, hit & (z < 0))): lst.append(finish(np.where(part[..., None], im, 0), part, (60, 30, 90), (222, 190, 255), .55, 1.6, n))
    save('aro_delante_tiempo', front); save('aro_detras_tiempo', back)

def slashes():
    """Cintas de luz en 3D: un corte barrido sobre un plano inclinado, con canto y grosor. `tajos_hielo` las talla en cristal."""
    ICE = WHICH == 'tajos_hielo'
    n = 256; M = n * 2; v, u = np.mgrid[0:M, 0:M]; u = (u + .5) / M * 2 - 1; v = -((v + .5) / M * 2 - 1); FR = 9
    e0 = lambda r: np.clip(1 - r, -.2, 1)
    def ribbon(img, k, tilt, roll, a0, a1, R, W, shift=(0, 0), h0=0., thick=.045, flat=1.):
        c, s = np.cos(roll), np.sin(roll); x = (u - shift[0]) * c + (v - shift[1]) * s; y = (v - shift[1]) * c - (u - shift[0]) * s
        head = a0 + (a1 - a0) * (1 - (1 - min(1, k * 1.75)) ** 2.2); tail = a0 + (a1 - a0) * np.clip((k - .3) / .7, 0, 1) ** 1.3; span = (head - tail) or 1e-3; sg = np.sign(a1 - a0)
        for j, z in enumerate(np.linspace(-thick, thick, 6)):
            top = j / 5; Y = (y - z * np.sin(tilt)) / np.cos(tilt); X = x / flat; r = np.hypot(X, Y); a = np.arctan2(Y, X)
            best = np.zeros(x.shape + (4,))
            for turn in ((-1, 0, 1) if abs(a1 - a0) > 4 else (0,)):
                p = (a + turn * TAU - tail) / span; ins = (p > 0) & (p < 1); q = np.clip(p, 0, 1)
                # El hielo acaba en dientes de cristal por dentro del filo, cada uno con su cara clara y su cara oscura.
                g = a * 1.9 + .55 * np.sin(a * 2.7 + 1) + .3 * np.sin(a * 6.1) - e0(r) * 1.5; tooth = g % 1 if ICE else 0; w = W * ((.5 + .5 * (1 - tooth) + .2 * np.sin(np.floor(g) * 2.4)) if ICE else 1) * np.clip(np.sin(np.pi * q ** 1.45), 0, 1) ** 1.15 * (1 - .6 * max(0, k - .45) / .55) + 1e-4
                e = (R + .12 - r) / w; body = ins & (e > 0) & (e < 1); al = body * np.clip(e * w * 90, 0, 1) * np.clip((1 - e) * 2.4, 0, 1) * (.25 + .75 * q ** .6)
                wisp = .5 + .5 * np.sin(e * 15 + a * 5)
                if ICE:
                    face = np.clip((.5 - tooth) * 9, -1, 1) * .5 + .5; col = mix(np.broadcast_to(V(96, 190, 255), x.shape + (3,)), V(196, 244, 255), np.clip(face * .45 + q * .35, 0, 1)); col = mix(col, V(28, 92, 224), np.clip(e * 1.5 - .35, 0, 1) * (.55 + .3 * (1 - face)))
                    col = mix(col, V(240, 253, 255), np.exp(-((tooth - .5) / .03) ** 2) * .6)
                else: col = mix(candy(.02 + q * .85 + a / TAU * .25), V(104, 52, 214), np.clip(e * 1.3 - .35, 0, 1) * (.45 + .4 * wisp))
                col = mix(col, V(255, 255, 255), np.exp(-(e / .2) ** 2) * (.6 + .4 * q))
                col = col * (.42 + .58 * top); col = mix(col, V(255, 255, 255), (top > .95) * np.clip(q - .8, 0, .2) * 4)
                g = np.concatenate([col, (al * (.62 + .38 * top))[..., None]], -1); best = np.where((al > best[..., 3])[..., None], g, best)
            img = over(img, best)
        return img
    pi = np.pi
    forms = {'a': [dict(tilt=.95, roll=-.3, a0=-2.0, a1=1.95, R=.8, W=.5)],
             'b': [dict(tilt=1.12, roll=.85, a0=2.0, a1=-1.9, R=.84, W=.62)],
             'c': [dict(tilt=1.2, roll=.1, a0=-1.75, a1=1.75, R=.86, W=.6, shift=(-.02, .12)), dict(tilt=1.2, roll=-.1, a0=1.75, a1=-1.75, R=.86, W=.6, shift=(-.02, -.12))],
             'd': [dict(tilt=.98, roll=-.12, a0=-pi, a1=pi, R=.82, W=.46, thick=.06)],
             'e': [dict(tilt=1.25, roll=.78, a0=-1.9, a1=1.9, R=.84, W=.6, shift=(.05, 0)), dict(tilt=1.25, roll=-.78, a0=1.9, a1=-1.9, R=.84, W=.6, shift=(.05, 0))]}
    if ICE:
        # Las diagonales cruzan el cuadro de punta a punta: dos forman la X.
        line = dict(tilt=1.22, a0=pi * .97, a1=pi * .03, R=.9, W=.72, thick=.06)
        forms['b'] = [dict(line, roll=-.785, shift=(-.1, -.1))]; forms['e'] = [dict(line, roll=-.785, shift=(-.1, -.1)), dict(line, roll=.785, shift=(.1, -.1))]
    for name, rs in forms.items():
        if len(sys.argv) > 3 and name not in sys.argv[3]: continue
        out = []
        for f in range(FR):
            k = (f + .7) / FR; img = np.zeros((M, M, 4))
            for i, o in enumerate(rs): img = ribbon(img, max(.02, k * 1.12 - i * .12) if len(rs) > 1 else k, **o)
            a = img[..., 3]; g = np.zeros_like(img); g[..., :3] = V(70, 160, 255) if ICE else V(196, 150, 255); g[..., 3] = np.clip(nd.gaussian_filter(a, 13) * .75, 0, 1)
            img = over(g, img); rng = np.random.default_rng(f + ord(name))
            ys, xs = np.nonzero(a > .5)
            for _ in range(5 if len(xs) else 0): i = rng.integers(len(xs)); img = star4(img, (xs[i] + .5) / M * 2 - 1, -((ys[i] + .5) / M * 2 - 1), rng.uniform(.04, .1) * (1.2 - k))
            edge = np.clip((1 - np.maximum(np.abs(u), np.abs(v))) / .06, 0, 1); img[..., 3] *= edge * (1 - max(0, k - .72) / .34); out.append(down(img, n))
        save(f'tajo3d_{"hielo" if ICE else "tiempo"}_{name}', out)

def portal():
    """Grieta: borde roto de luz dorada e interior que gira en varias profundidades."""
    n, FR = 192, 12; M = n * 2; v, u = np.mgrid[0:M, 0:M]; u = (u + .5) / M * 2 - 1; v = -((v + .5) / M * 2 - 1); out = []
    x, y = u / .52, v / .9; a = np.arctan2(y, x); r = np.hypot(x, y); rng = np.random.default_rng(5); teeth = np.zeros(M * 0 + 1)
    def spikes(a, f): return .13 * np.abs(np.sin(a * 3.5 + .6)) ** 3 + .09 * np.abs(np.sin(a * 5.5 + 1.9)) ** 4 + .035 * np.sin(a * 11 + TAU * f / FR) + .16 * np.abs(np.sin(a)) ** 14
    dots = rng.uniform(-1, 1, (60, 2)); size = rng.uniform(.4, 1, 60)
    for f in range(FR):
        t = f / FR; R = .74 + spikes(a, f); d = r - R; img = np.zeros((M, M, 4)); inside = d < 0
        sw = np.sin(3 * a + 7.5 * np.log(r + .12) - TAU * t); sw2 = np.sin(2 * a + 5 * np.log(r + .1) - TAU * t + 2); deep = np.clip(r / R, 0, 1)
        col = mix(np.broadcast_to(V(8, 4, 32), u.shape + (3,)), V(96, 34, 190), deep ** 1.5); col = mix(col, V(168, 96, 255), np.clip(sw, 0, 1) ** 2 * deep * .8); col = mix(col, candy(a / TAU + t), np.clip(sw2, 0, 1) ** 5 * .75 * deep); col = mix(col, V(4, 2, 18), np.exp(-(r / .2) ** 2))
        img[..., :3] = col; img[..., 3] = np.clip(-d * 40, 0, 1)
        for (px, py), s in zip(dots, size):
            q = (s * 3 + t) % 1; rr = (1 - q) * .8; an = np.arctan2(py, px) + q * 3; img = np.where((inside & (np.hypot(x - rr * np.cos(an), (y - rr * np.sin(an)) * 1.7) < .016 + .012 * s))[..., None], V(255, 246, 214, 1), img)
        rim = np.exp(-(d / .045) ** 2); g = np.zeros_like(img); g[..., :3] = mix(mix(np.broadcast_to(V(255, 150, 40), u.shape + (3,)), V(255, 226, 130), rim), V(255, 255, 255), rim ** 4); g[..., 3] = np.clip(rim * 1.15 + np.exp(-np.maximum(d, 0) / .1) * .5 * (d > 0), 0, 1); img = over(img, g)
        # Grosor del canto, como un cristal roto.
        d2 = np.hypot((u - .035) / .52, (v + .025) / .9) - R; lip = (d2 > 0) & (d < -.02); img[..., :3] = np.where(lip[..., None], mix(img[..., :3], V(255, 190, 90), .5 * np.ones(u.shape)), img[..., :3])
        img[..., 3] *= np.clip((1 - np.maximum(np.abs(u), np.abs(v))) / .05, 0, 1); out.append(down(img, n))
    save('portal_tiempo', out)

def bubble():
    """Pompa casi transparente: se ve sobre todo el borde, con irisado que resbala, y dos reflejos."""
    n, FR = 128, 16; M = n * 2; v, u = np.mgrid[0:M, 0:M]; u = (u + .5) / M * 2 - 1; v = -((v + .5) / M * 2 - 1); out = []
    def look(f, wob=1.):
        t = f / FR * TAU; X, Y = u / (.84 * (1 + .035 * wob * np.sin(t))), v / (.84 * (1 - .035 * wob * np.sin(t))); r = np.hypot(X, Y); a = np.arctan2(Y, X); z = np.sqrt(np.clip(1 - r * r, 0, 1)); fres = (1 - z) ** 2.4
        film = np.sin(5 * z + 2.2 * np.sin(X * 2.6 + t) + 1.8 * np.sin(Y * 3 + t + 1) + a) * .5 + .5; c = mix(candy(.48 + .42 * film + .08 * np.sin(a + t)), V(206, 246, 255), .35 * np.ones(u.shape))
        al = np.clip(.09 + .98 * fres + .14 * film * r ** 3, 0, .95) * np.clip((1 - r) * 34, 0, 1); img = np.concatenate([c, al[..., None]], -1)
        def shine(img, x, y, sx, sy, ang, al, col=(255, 255, 255)):
            c_, s_ = np.cos(ang), np.sin(ang); p, q = ((X - x) * c_ + (Y - y) * s_) / sx, ((Y - y) * c_ - (X - x) * s_) / sy; g = np.zeros_like(img); g[..., :3] = col; g[..., 3] = np.clip((1 - np.hypot(p, q)) * 4, 0, 1) * al * (r < .98); return over(img, g)
        img = shine(img, -.46, .5, .25, .11, .8, .95); img = shine(img, -.66, .2, .06, .05, 0, .85); img = shine(img, .5, -.52, .2, .06, .8, .5, (190, 240, 255))
        # Luz que se concentra al otro lado, como en una pompa de verdad.
        g = np.zeros_like(img); g[..., :3] = (214, 250, 255); g[..., 3] = np.exp(-(((X - .34) / .36) ** 2 + ((Y + .4) / .3) ** 2)) * .22 * (r < .97); return over(img, g)
    for f in range(FR): out.append(down(look(f), n))
    save('burbuja3d_agua', out); pops = []; rng = np.random.default_rng(2); ang = np.sort(rng.uniform(0, TAU, 18)); sp = rng.uniform(.7, 1.1, 18)
    for f in range(7):
        k = f / 6; img = np.zeros((M, M, 4)); r = np.hypot(u, v); a = np.arctan2(v, u); R = .8 + .14 * k; gap = np.sin(a * 9 + 1) * .5 + .5; ring = np.exp(-((r - R) / (.05 * (1 - k) + .008)) ** 2) * (gap > k * .9) * (1 - k); img[..., :3] = candy(a / TAU + .5) * .5 + 127; img[..., 3] = np.clip(ring, 0, 1)
        for q, s in zip(ang, sp): img = glowdot(img, np.cos(q) * (.7 + .28 * k) * s * .95, np.sin(q) * (.7 + .28 * k) * s * .95 - .1 * k * k, .055 * (1.1 - k), (150, 226, 255), 1 - k * .8)
        pops.append(down(img, n))
    save('burbuja_pop_agua', pops)

def rock(seed, name):
    """Peñasco tallado en caras, con vetas de magma y cristales de ámbar. Da una vuelta entera."""
    rng = np.random.default_rng(seed); D = rng.normal(size=(17, 3)); D /= np.linalg.norm(D, axis=1)[:, None]; H = rng.uniform(.5, .68, 17); tone = rng.uniform(.75, 1.2, 17)
    C = [V(.5, .42, .2), V(-.42, .5, -.3), V(.1, -.5, -.55)] if seed % 2 else [V(-.5, .4, .3), V(.35, .3, -.55)]; frames = 20; out = []
    def parts(q):
        k = q @ D.T - H; body = k.max(-1) * .92 - .02 + .012 * np.sin(q[..., 0] * 17) * np.sin(q[..., 1] * 19) * np.sin(q[..., 2] * 15); cr = []
        for c in C:
            d = c / np.linalg.norm(c); h = q @ d; w = np.linalg.norm(q - h[..., None] * d, axis=-1); s = np.arctan2(q @ np.cross(d, V(.3, 1, .2)), q @ np.cross(d, V(1, .1, .4))); cr.append(np.maximum(np.maximum(w * (1 + .05 * np.cos(s * 6)) - np.clip((.98 - h) * .5, 0, .115), .3 - h), h - .98) * .7)
        return np.stack([body, np.min(cr, 0)])
    for f in range(frames):
        a = f / frames * TAU; T = lambda p: rot(p, a, .45, .3); sdf = lambda p: parts(T(p)).min(0)
        def shade(p, n):
            q = T(p); m = parts(q).argmin(0); i = (q @ D.T - H).argmax(-1); base = V(134, 92, 58) * tone[i][:, None]; c = light(n, base, .22, 12, .4); k = np.sort(q @ D.T - H, axis=-1); edge = np.exp(-((k[:, -1] - k[:, -2]) / .02) ** 2); c = mix(c, V(226, 180, 126), edge * .55)
            vein = np.exp(-((np.sin(q[:, 0] * 5 + 2.2 * np.sin(q[:, 1] * 5 + seed)) + np.sin(q[:, 2] * 6 + 1.6 * np.sin(q[:, 0] * 4))) / .13) ** 2); c = mix(c, mix(np.broadcast_to(V(255, 120, 24), c.shape), V(255, 240, 160), vein ** 3), vein * .95)
            c = np.where((m == 1)[:, None], light(n, V(255, 178, 48), 1, 10, .62), c); return c, np.ones(len(p))
        im, hit = render(sdf, shade, steps=60); out.append(finish(im, hit, (40, 22, 16), (255, 150, 50), .45, 2))
    save(name, out)

{'engranaje_a': lambda: gear(.95, .28, 'engranaje_a_tiempo'), 'engranaje_b': lambda: gear(.5, -.45, 'engranaje_b_tiempo'), 'daga': dagger, 'aro': hoop, 'tajos': slashes, 'tajos_hielo': slashes, 'portal': portal, 'burbuja': bubble,
 'roca_a': lambda: rock(3, 'roca3d_a_tierra'), 'roca_b': lambda: rock(8, 'roca3d_b_tierra')}[WHICH]()
