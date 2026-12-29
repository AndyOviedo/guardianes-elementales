"""Piezas en 3D de Fuego, Hielo, Luz y Tierra: tajo de fuego, halo de escarcha, costra de cristal, daga gigante, rayo sagrado, aro y puño.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I ataques3d.py <assets> <pieza>
   piezas: tajo, halo, cristal, daga, rayo, aro, puno"""
import os, sys
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'objetos3d.py'), encoding='utf8').read().split('# Primitivas')[0])
V = lambda *a: np.array(a, float); TAU = 2 * np.pi
def plane(w, h): v, u = np.mgrid[0:h * SS, 0:w * SS]; return (u + .5) / (w * SS) * 2 - 1, -((v + .5) / (h * SS) * 2 - 1)
def col(c, s): return np.broadcast_to(V(*c), s + (3,))
def lay(img, c, a): return over(img, np.concatenate([np.broadcast_to(c, a.shape + (3,)), np.clip(a, 0, 1)[..., None]], -1))
def halo_(img, c, k, s): g = np.zeros_like(img); g[..., :3] = c; g[..., 3] = np.clip(nd.gaussian_filter(img[..., 3], SS * s) * k, 0, 1); return over(g, img)
def edge(img, u, v, m=.05): img[..., 3] *= np.clip((1 - np.maximum(np.abs(u), np.abs(v))) / m, 0, 1); return img
def shrink(o, w, h):
    p = o.copy(); p[..., :3] *= p[..., 3:]; p = p.reshape(h, SS, w, SS, 4).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-6); p[..., 3] *= 255; return Image.fromarray(p.clip(0, 255).astype('uint8'))
def cast(sdf, shade, w, h, vw, vh, steps=64, near=1.6, tilt=0., k=.8, only=None):
    """Rayos paralelos sobre un cuadro de w por h. `tilt` mira desde arriba: el suelo es y = 0."""
    u, v = plane(w, h); u, v = u * vw, v * vh; c, s = np.cos(tilt), np.sin(tilt)
    O = lambda t: np.stack([u, v * c + (near - t) * s, (near - t) * c - v * s], -1)
    t = np.zeros_like(u); live = np.ones(u.shape, bool) if only is None else only.copy(); d = np.full(u.shape, 9.)
    for _ in range(steps):
        d[live] = sdf(O(t)[live]); t[live] += d[live] * k; live &= (np.abs(d) > .003) & (t < near * 2)
        if not live.any(): break
    hit = (np.abs(d) < .02) & (t < near * 2); out = np.zeros(u.shape + (4,))
    if hit.any():
        p = O(t)[hit]; e = .006; n = np.stack([sdf(p + e * q) - sdf(p - e * q) for q in np.eye(3)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        # La luz y el brillo se calculan como los ve quien mira.
        q = np.stack([n[:, 0], n[:, 1] * c - n[:, 2] * s, n[:, 1] * s + n[:, 2] * c], -1); a = shade(p, q); out[hit] = np.concatenate([a, np.ones((len(p), 1))], -1)
    return out, hit
def noise(shape, seed, cells):
    """Ruido suave que se repite en los dos ejes."""
    r = np.random.default_rng(seed); o = np.zeros(shape)
    for i, (cy, cx) in enumerate(cells):
        g = r.random((cy, cx)); y = np.arange(shape[0]) / shape[0] * cy; x = np.arange(shape[1]) / shape[1] * cx; o += nd.map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3, mode='grid-wrap') / 2 ** i
    o -= o.min(); return o / o.max()
def look(tex, y, x): return nd.map_coordinates(tex, [np.mod(y, 1) * tex.shape[0], np.mod(x, 1) * tex.shape[1]], order=1, mode='grid-wrap')

def slash():
    """Media luna de lava: filo blanco, cuerpo con grosor y lenguas de fuego que se quedan atrás."""
    n = 288; u, v = plane(n, n); out = []; FR = 11; a0, a1, tilt = 2.2, -2.0, .46; N1 = noise((256, 256), 3, [(5, 7), (11, 13), (23, 29)]); rng = np.random.default_rng(2); sp = [(rng.uniform(-1.8, 1.9), rng.uniform(.5, .92), rng.uniform(.2, .6), rng.uniform(.012, .03)) for _ in range(38)]
    ramp = [(0, (70, 8, 10)), (.22, (170, 22, 10)), (.45, (244, 84, 14)), (.68, (255, 168, 34)), (.86, (255, 236, 130)), (1, (255, 255, 240))]
    def fire(h): h = np.clip(h, 0, 1); return np.stack([np.interp(h, [k for k, _ in ramp], [c[i] for _, c in ramp]) for i in range(3)], -1)
    for f in range(FR):
        k = (f + .7) / FR; head = a0 + (a1 - a0) * (1 - (1 - min(1, k * 1.75)) ** 2.3); tail = a0 + (a1 - a0) * .72 * np.clip((k - .34) / .66, 0, 1) ** 1.25; img = np.zeros(u.shape + (4,)); fat = .46 * (1 - .7 * max(0, k - .5) / .5)
        for j in range(8):
            z = j / 7; Y = (v + .05 - .1 * z) / np.cos(tilt * .6); r = np.hypot(u, Y); a = np.arctan2(Y, u); q = (a - tail) / ((head - tail) or 1e-3); ins = (q > 0) & (q < 1); q = np.clip(q, 0, 1)
            R = .9 - .03 * (1 - q); w = fat * np.sin(np.pi * q ** 1.55) ** .75 + 1e-3; e = (R - r) / w
            # Las llamas salen hacia dentro y hacia atrás del giro.
            t = look(N1, r * .5 + k * .5, a * .62 - k * .55 + (R - r) * .9); t2 = look(N1, r * 1.7 + k * 1.1, a * 1.1 - k * .9 + (R - r) * 1.6); reach = .3 + 2.3 * np.clip(t - .2, 0, 1) ** 1.5 * (1.2 - .5 * q); burn = np.clip(1 - e / reach, 0, 1)
            al = ins * np.clip((R - r) * 60, 0, 1) * np.clip(burn * 5, 0, 1) * np.clip(q * 6, 0, 1); heat = burn * (.55 + .5 * t2) + .5 * np.exp(-(e / .17) ** 2) + .1 * z - .34 * (1 - z) - .3 * max(0, k - .6)
            c = fire(heat); c = mix(c, V(255, 255, 246), np.exp(-(e / .07) ** 2) * (z > .5)); img = lay(img, c, al * (.75 + .25 * z))
        img = halo_(img, (255, 92, 10), .7, 10)
        for sa, sr, off, s in sp:
            q = (sa - a0) / (a1 - a0); at = (1 - (1 - min(1, k * 1.75)) ** 2.3); g = (at - q) * 1.1
            if not 0 < q < at or g > off + .35: continue
            rr = sr + g * .28; x, y = np.cos(sa) * rr, np.sin(sa) * rr * .8 + g * .12; img = glowdot(img, x, y, s * 1.9 * (1.2 - g), (255, 150, 30), 1)
        img = edge(img, u, v); img[..., 3] *= 1 - max(0, k - .62) / .44; out.append(shrink(img, n, n))
    save('tajo3d_fuego', out)

def hexspike(x, y, z, h, w):
    """Cristal de seis caras con punta, de pie en y."""
    a = np.maximum(np.abs(x), np.abs(x) * .5 + np.abs(z) * .866); t = w * np.clip((h - y) / (h * .42), 0, 1) ** 1; t = np.where(y < h * .58, w * (.82 + .3 * np.clip(y / h, 0, .58)), t); return np.maximum(np.maximum((a - t) * .62, -y - .1), (y - h) * .9 + .006)

def ringhalo():
    """Halo de hielo tendido en el suelo: aro de cristales que gira, estrella de escarcha dentro y bruma."""
    n = 384; FR = 16; tilt = .82; vw = 1.18; out = []; u, v = plane(n, n); X = u * vw; S = np.sin(tilt); Z = v * vw / S; r = np.hypot(X, Z); th = np.arctan2(Z, X); M = 12; N1 = noise((256, 256), 9, [(4, 12), (9, 24), (19, 48)])
    for f in range(FR):
        rot_ = f / FR * TAU / M; a = th - rot_; img = np.zeros(u.shape + (4,)); s = (a + TAU / M / 2) % (TAU / M) - TAU / M / 2; cs = np.abs(s) * r
        # Suelo helado y copo gigante de doce brazos.
        fl = look(N1, r * .8, a / TAU); img = lay(img, mix(col((60, 150, 230), u.shape), V(196, 240, 255), fl ** 1.4), (r < .97) * (.1 + .42 * np.clip((r - .35) / .6, 0, 1) ** 1.6) * (.55 + .7 * fl))
        arm = np.exp(-(cs / .009) ** 2) * (r > .3) * (r < .86); br = np.zeros(u.shape)
        for d, l in ((.44, .1), (.58, .14), (.72, .1)): m = np.abs((r * np.cos(s) - d) - cs * .9); br = np.maximum(br, np.exp(-(m / .011) ** 2) * (cs < l))
        w = np.maximum(arm, br); img = lay(img, V(238, 252, 255), w * .8 * np.clip((r - .26) * 5, 0, 1))
        for k, wd, A in ((.9, .012, .95), (.32, .008, .5)): img = lay(img, V(214, 246, 255), np.exp(-((r - k) / wd) ** 2) * A)
        for q in range(3):
            # Ráfagas de nieve que giran más despacio que el aro.
            b = th + rot_ * 0 - q * TAU / 3 - f / FR * TAU / 3; b = (b % TAU); g = np.exp(-((r - .5 - .12 * np.sin(b * 2)) / .1) ** 2) * np.clip(1 - b / 2.2, 0, 1) ** 1.4 * np.clip(b * 7, 0, 1); img = lay(img, V(226, 247, 255), g * .5 * (.5 + .8 * look(N1, r * 2, th / TAU * 3 - f / FR)))
        def sdf(p):
            x, y, z = p[..., 0], p[..., 1], p[..., 2]; R = np.hypot(x, z); A = np.arctan2(z, x) * -1 - rot_; o = np.maximum(np.abs(R - 1.) - .05, np.abs(y) - .035) * .8
            for off, h, wd, lean, rad in ((0, .34, .066, .38, 1.), (.32, .2, .05, .6, .985), (-.3, .24, .052, .2, 1.02)):
                b = (A + off * TAU / M + TAU / M / 2) % (TAU / M) - TAU / M / 2; lx, lz = R * np.cos(b) - rad, R * np.sin(b); c_, s_ = np.cos(lean), np.sin(lean); yy, xx = y * c_ + lx * s_, lx * c_ - y * s_; o = np.minimum(o, hexspike(lz, yy, xx, h, wd))
            return o
        def shade(p, m):
            h = np.clip(p[:, 1] / .34, 0, 1); b = mix(np.broadcast_to(V(34, 116, 214), p.shape), V(150, 226, 255), h ** .7); c = light(m, b, 1, 8, .5); g = np.clip(np.sin(p[:, 0] * 31 + p[:, 1] * 44 + p[:, 2] * 23), 0, 1) ** 6; return mix(c, V(255, 255, 255), np.clip(h ** 3 * .75 + g * .35 + (np.abs(m[:, 0]) > .86) * .25, 0, 1))
        im, hit = cast(sdf, shade, n, n, vw, vw, 46, 1.7, tilt, .75, (r > .6) & (r < 1.5)); g = np.zeros_like(im); g[..., :3] = (16, 56, 130); g[..., 3] = nd.gaussian_filter(nd.binary_dilation(hit, iterations=2).astype(float), 1) * .9; img = over(img, over(g, im)); img = halo_(img, (90, 190, 255), .35, 6)
        out.append(shrink(edge(img, u, v, .03), n, n))
    save('halo_hielo', out)

def crust():
    """Cristales que crecen alrededor de un enemigo: seis cuadros de crecimiento. Se dibuja por delante de su cuerpo."""
    n = 160; out = []; rng = np.random.default_rng(12); sp = [(-.62, .5, .13, -.42, .1), (-.4, .92, .17, -.2, .32), (-.12, .6, .14, -.06, .55), (.2, .74, .15, .1, .5), (.46, 1.0, .17, .24, .26), (.68, .52, .13, .46, .08), (.02, .36, .12, 0, .7), (-.3, .4, .11, -.3, .66), (.38, .38, .11, .34, .66)]
    for f in range(6):
        g = [.18, .42, .68, .9, 1.04, 1][f]
        def sdf(p):
            o = np.full(p.shape[:-1], 9.)
            for i, (x0, h, w, lean, z0) in enumerate(sp):
                h2 = max(.05, h * np.clip(g * 1.25 - (i % 3) * .12, .1, 1.05)); x, y, z = p[..., 0] - x0, p[..., 1] + .8, p[..., 2] - z0; c, s = np.cos(lean), np.sin(lean); o = np.minimum(o, hexspike(x * c - y * s, y * c + x * s, z * .98 + (x * s) * .2, h2, w * (.6 + .4 * g)))
            return o
        def shade(p, m):
            h = np.clip((p[:, 1] + .8) / 1., 0, 1); b = mix(np.broadcast_to(V(40, 128, 222), p.shape), V(168, 234, 255), h); c = light(m, b, 1, 7, .5); g_ = np.clip(np.sin(p[:, 0] * 21 + p[:, 1] * 33), 0, 1) ** 8; return mix(c, V(255, 255, 255), np.clip(h ** 3 * .5 + g_ * .4, 0, 1))
        im, hit = cast(sdf, shade, n, n, 1.06, 1.06, 60, 1.6, .25); im[..., 3] *= .82; g2 = np.zeros_like(im); g2[..., :3] = (18, 70, 150); g2[..., 3] = nd.gaussian_filter((nd.binary_dilation(hit, iterations=3) & ~hit).astype(float), 1); im = over(g2, im); im = halo_(im, (120, 210, 255), .5, 6)
        if f > 3: im = star4(im, -.36, .3, .2, 1, (255, 255, 255)); im = star4(im, .5, .38, .15, 1, (255, 255, 255))
        out.append(shrink(im, n, n))
    save('cristal_hielo', out)

def dagger():
    """Daga gigante tallada en hielo: hoja facetada con luz dentro, guarda de cristales, empuñadura y gema. La punta queda abajo."""
    w, h = 320, 960; vw, vh = .5, 1.5; N1 = noise((512, 256), 5, [(7, 4), (15, 9), (31, 19), (62, 38)]); rng = np.random.default_rng(6); pts = rng.uniform((-.3, -1.5), (.3, .6), (46, 2))
    def parts(p):
        x, y, z = p[..., 0], p[..., 1], p[..., 2]; k = np.clip((.52 - y) / 1.96, 0, 1)
        # Hoja: hombros anchos, cintura y vientre antes de la punta; filos mellados.
        wd = np.interp(k, [0, .05, .22, .5, .72, .9, 1], [.13, .2, .15, .2, .175, .085, .0]) - .02 * np.clip(1 - np.abs((y * 3.1 + .21 * np.sign(x) + 50) % 1 - .5) * 9, 0, 1) * (k > .1) * (k < .9); wd = np.maximum(wd, .014); ax = np.abs(x); ridge = np.maximum(.075 * np.clip((1 - k) * 4, 0, 1), .012)
        blade = np.maximum((ax / np.maximum(wd, .004) + np.abs(z) / np.maximum(ridge, .004) - 1) * np.minimum(wd, ridge + .001) * .55, np.maximum(y - .53, -1.44 - y))
        fuller = np.maximum(ln(x, z - .085) - .034, np.maximum(y - .42 , -.62 - y) ); blade = np.maximum(blade, -fuller)
        guard = np.full(x.shape, 9.)
        for sx in (-1, 1):
            for ang, l, r_, y0 in ((1.32, .44, .062, .56), (.92, .33, .05, .6), (1.75, .3, .046, .53), (.5, .2, .036, .62)): c, s = np.cos(ang), np.sin(ang); a, b = x * sx, y - y0; guard = np.minimum(guard, hexspike(a * c - b * s, b * c + a * s, z, l, r_))
        guard = np.minimum(guard, ln(x * .8, y - .57, z) - .085); gem = ln(x * 1.15, (y - .57) * .8, z - .06) - .064
        tw = .006 * np.sin(y * 62 + np.arctan2(z, x) * 2); grip = np.maximum(ln(x, z) - .05 - tw - .012 * np.cos((y - .87) * 6), np.abs(y - .87) - .25); band = np.minimum(ln(ln(x, z) - .055, y - .68) - .02, ln(ln(x, z) - .055, y - 1.1) - .02)
        pom = np.maximum(np.abs(x) + np.abs(z) * .9 + np.abs(y - 1.25) * .62 - .115, -9) * .6; side = np.minimum(hexspike((x + .02) * .9 - (y - 1.14) * .6, (y - 1.14) * .8 + (x) * .6, z, .15, .03), hexspike((x - .02) * .9 + (y - 1.14) * .6, (y - 1.14) * .8 - x * .6, z, .15, .03)); return np.stack([blade, guard, gem, grip, band, np.minimum(pom, side)])
    sdf = lambda p: parts(p).min(0)
    def shade(p, m):
        i = parts(p).argmin(0); x, y = p[:, 0], p[:, 1]; k = np.clip((.52 - y) / 1.96, 0, 1); t = look(N1, y * .33, x * .8 + m[:, 0] * .16); wd = np.interp(k, [0, .05, .22, .5, .72, .9, 1], [.13, .2, .15, .2, .175, .085, .01]); e = np.clip(np.abs(x) / wd, 0, 1)
        d = np.sort(np.hypot(x[:, None] + m[:, :1] * .05 - pts[None, :, 0], (y[:, None] - pts[None, :, 1]) * .55), 1); crack = np.exp(-((d[:, 1] - d[:, 0]) / .006) ** 2); face = np.floor(d[:, 0] * 23) % 2
        # Más oscura y profunda en el centro, clara en el filo; luz que sube desde la punta.
        b = mix(np.broadcast_to(V(8, 40, 128), p.shape), V(64, 160, 240), .1 + .6 * t + .22 * (m[:, 0] < 0)); b = mix(b, V(196, 242, 255), e ** 4 * .8); b = mix(b, V(96, 226, 255), np.clip(k - .5, 0, 1) * .7); c = light(m, b, .55, 16, .55); c = mix(c, V(214, 246, 255), crack * .55 * (1 - e * .5)); c = mix(c, V(255, 255, 255), np.exp(-((1 - e) / .05) ** 2) * .9); c = mix(c, V(236, 250, 255), np.clip(t - .74, 0, 1) * 1.6); c = mix(c, V(90, 226, 255), np.exp(-(x / .024) ** 2) * np.clip((.42 - y) * 12, 0, 1) * np.clip((y + .62) * 1.6, 0, 1) * .9)
        fr = np.clip((y - .28) / .22, 0, 1) * np.clip(t * 1.7 - .3, 0, 1); c = mix(c, V(244, 252, 255), fr * .85); g = light(m, mix(np.broadcast_to(V(44, 128, 220), p.shape), V(200, 242, 255), np.clip(np.abs(x) / .42, 0, 1) ** .8), 1, 8, .5); g = mix(g, V(255, 255, 255), np.clip(t - .6, 0, 1) * 1.6)
        gm = light(m, V(20, 214, 255) * np.ones(p.shape), 1.2, 6, .7); wr = .5 + .5 * np.sin(y * 62 + np.arctan2(p[:, 2], x) * 2); gr = light(m, mix(np.broadcast_to(V(20, 28, 74), p.shape), V(66, 92, 176), wr), .6, 16, .45); sl = light(m, V(196, 214, 236) * np.ones(p.shape), 1.1, 14, .4); return np.choose(i[:, None], [c, g, gm, gr, sl, g])
    im, hit = cast(sdf, shade, w, h, vw, vh, 90, .8, 0, .7); g = np.zeros_like(im); g[..., :3] = (8, 28, 84); g[..., 3] = nd.gaussian_filter(nd.binary_dilation(hit, iterations=4).astype(float), 1.2); im = over(g, im); u, v = plane(w, h); im = glowdot_(im, u * vw, v * vh, 0, .57, .16, (120, 236, 255), .55); im = halo_(im, (70, 180, 255), .6, 9); out = []
    for f in range(8):
        # Un destello recorre la hoja.
        s = im.copy(); q = v * vh + u * vw * .9; b = np.exp(-((q - (1.5 - f / 7 * 3.4)) / .09) ** 2) * hit * .75; s[..., :3] = mix(s[..., :3], V(255, 255, 255), b); out.append(shrink(edge(s, u, v, .02), w, h))
    save('daga_gigante_hielo', out)
def glowdot_(img, x, y, x0, y0, r, c, a): d = np.hypot(x - x0, y - y0) / r; return lay(img, mix(col(c, d.shape), V(255, 255, 255), np.exp(-(d * 2.4) ** 2)), np.exp(-d ** 2 * 2) * a)

def ray():
    """Tramo de rayo sagrado: columna de luz con volumen y cuatro cintas de oro que se enroscan. Se repite a lo largo."""
    w, h = 512, 192; FR = 12; u, v = plane(w, h); x = (u + 1) / 2; out = []; N1 = noise((256, 512), 21, [(3, 5), (7, 11), (15, 23)]); rng = np.random.default_rng(4); mot = [(rng.random(), rng.uniform(-.8, .8), rng.uniform(.02, .05), rng.integers(1, 3)) for _ in range(16)]
    for f in range(FR):
        t = f / FR; img = np.zeros(u.shape + (4,)); img = lay(img, mix(col((255, 150, 24), u.shape), V(255, 214, 92), np.exp(-(v / .3) ** 2)), np.exp(-(np.abs(v) / .46) ** 2.4) * .62)
        def ribbon(img, ph, R, wd, turns, spin, front):
            p = TAU * (turns * x - spin * t) + ph; y0 = R * np.sin(p); z = np.cos(p); on = z > 0 if front else z <= 0; ww = wd * (.35 + .75 * np.abs(z)) + .012; d = np.abs(v - y0) / ww; a = on * np.clip((1 - d) * 5, 0, 1); lit = np.clip(.5 + .5 * z, 0, 1)
            c = mix(col((196, 96, 8), u.shape), V(255, 206, 74), lit); c = mix(c, V(255, 252, 214), np.exp(-((v - y0 - ww * .35) / (ww * .4)) ** 2) * (.25 + .65 * np.clip(z, 0, 1))); return lay(img, c, a * (.75 + .25 * np.clip(z * 2, 0, 1)))
        rb = [(0, .56, .085, 1, 1), (np.pi, .56, .085, 1, 1), (np.pi / 2, .38, .05, 2, 1), (3 * np.pi / 2, .38, .05, 2, 1)]
        for q in rb: img = ribbon(img, *q, False)
        # Columna: sombreado de cilindro, más clara en el centro, con vetas que avanzan.
        R = .3 * (1 + .05 * np.sin(TAU * (2 * x - 2 * t))); s = np.clip(np.abs(v) / R, 0, 1); n_ = look(N1, v * .5 + .5, x - t); c = mix(col((255, 178, 40), u.shape), V(255, 240, 160), 1 - s ** 2); c = mix(c, V(255, 255, 252), np.clip(1.25 - s * 1.75, 0, 1)); c = mix(c, V(255, 255, 255), np.clip(n_ - .5, 0, 1) * 1.4 * (1 - s)); c = mix(c, V(255, 128, 10), np.clip(s - .8, 0, 1) * 2.4); img = lay(img, c, np.clip((1 - s) * 9, 0, 1))
        for q in rb: img = ribbon(img, *q, True)
        for mx, my, s_, sp in mot:
            px = (mx + sp * t) % 1
            for o in (-1, 0, 1): 
                x0 = (px + o) * w * SS; a_ = slice(max(0, int(x0 - s_ * h)), max(0, int(x0 + s_ * h))); b_ = x[:, a_]
                if b_.shape[1]: d1, d2 = np.abs(b_ - px - o) * w / h * 2 / s_, np.abs(v[:, a_] - my) / s_; img[:, a_] = lay(img[:, a_], V(255, 250, 214), np.clip(1.3 - (np.sqrt(d1) + np.sqrt(d2)) * 1.1, 0, 1))
        img[..., 3] *= np.clip((1 - np.abs(v)) / .12, 0, 1); out.append(shrink(img, w, h))
    save('haz3d_luz', out)

def ring():
    """Aro sagrado de oro con puntas, visto de lado: primer cuadro la mitad de atrás, segundo la de delante. El rayo pasa por dentro."""
    w, h = 160, 320; out = []; tl = 1.12; u, v = plane(w, h); vw, vh = .6, 1.2
    def sdf(p):
        # El eje del aro apunta casi a quien mira: gira sobre el vertical.
        c, s = np.cos(tl), np.sin(tl); x, y, z = p[..., 0] * c - p[..., 2] * s, p[..., 1], p[..., 2] * c + p[..., 0] * s; R = np.hypot(x, y); a = np.arctan2(y, x); o = np.minimum(np.maximum(np.abs(R - .8) - .055, np.abs(z) - .05), ln(R - .66, z) - .022); b = (a + TAU / 16) % (TAU / 8) - TAU / 16
        o = np.minimum(o, np.maximum(np.abs(R * np.sin(b)) * 1. + (R * np.cos(b) - .82) * .3 - .085, np.maximum(np.abs(z) - .03, .82 - R)) * .7); return np.minimum(o, ln(R * np.cos(b) - .8, R * np.sin(b), z) - .072)
    def shade(p, m): R = np.hypot(p[:, 1], np.hypot(p[:, 0], p[:, 2])); return light(m, mix(np.broadcast_to(V(214, 130, 22), p.shape), V(255, 226, 120), np.clip(m[:, 1] * .5 + .5, 0, 1)), 1.1, 9, .55)
    im, hit = cast(sdf, shade, w, h, vw, vh, 60, 1.6, 0, .7); g = np.zeros_like(im); g[..., :3] = (96, 44, 4); g[..., 3] = nd.gaussian_filter(nd.binary_dilation(hit, iterations=3).astype(float), 1) * .9; im = halo_(over(g, im), (255, 190, 50), .7, 6)
    for front in (False, True):
        q = im.copy(); k = np.clip((u * (1 if front else -1)) * 14 + .5, 0, 1); q[..., 3] *= k; q[..., :3] *= 1 if front else .8; out.append(shrink(edge(q, u, v, .04), w, h))
    save('aro_luz', out)

def fist():
    """Puño de roca con grietas de lava que golpea hacia la derecha. El antebrazo se deshace en polvo detrás."""
    n = 224; FR = 8; out = []; N1 = noise((256, 256), 17, [(5, 5), (11, 11), (23, 23)]); rng = np.random.default_rng(5); pt = rng.uniform(-1, 1, (30, 3))
    box = lambda x, y, z, a, b, c, r: ln(np.maximum(np.abs(x) - a + r, 0), np.maximum(np.abs(y) - b + r, 0), np.maximum(np.abs(z) - c + r, 0)) + np.minimum(np.maximum(np.maximum(np.abs(x) - a, np.abs(y) - b), np.abs(z) - c) + r, 0) - r
    for f in range(FR):
        k = f / (FR - 1); roll = -.75 + .95 * (1 - (1 - min(1, k * 1.6)) ** 2); yaw = -.42; gone = np.clip((k - .55) / .45, 0, 1)
        def T(p):
            c, s = np.cos(yaw), np.sin(yaw); x, y, z = p[..., 0] * c + p[..., 2] * s, p[..., 1], p[..., 2] * c - p[..., 0] * s; c, s = np.cos(roll), np.sin(roll); return x - .1, y * c + z * s, z * c - y * s
        def parts(p):
            x, y, z = T(p); fing = np.full(x.shape, 9.)
            for i in range(4):
                q = y - (.27 - .185 * i); sz = [.96, 1.04, 1., .88][i]; fing = np.minimum(fing, box(x - .34 * sz, q, z - .06, .17 * sz, .088, .2, .055)); fing = np.minimum(fing, box(x - .16, q, z - .25, .2 * sz, .086, .1, .05))
            palm = box(x - .08, y, z - .02, .24, .36, .22, .09); th = np.minimum(box(x - .2, y - .24 + (x - .2) * .5, z - .35, .2, .085, .085, .06), 9); cuff = np.maximum(np.abs(ln(y, z) - .28) - .1, np.abs(x + .3) - .13) - .03; arm = np.maximum(ln(y, z) - (.27 - .1 * (x + .6)), np.abs(x + .62) - .3) - .02
            a = np.arctan2(z, y); b = (a + TAU / 12) % (TAU / 6) - TAU / 12; rr = ln(y, z); sp = np.maximum(np.abs(rr * np.sin(b)) + (x + .36) * .0 + (rr - .36) * .42 - .1, np.maximum(.3 - rr, np.abs(x + .3 + (rr - .36) * .5) - .085)) * .6; return np.stack([np.minimum(fing, th), palm, np.minimum(cuff, sp), arm])
        def sdf(p): q = p * 1.02; return parts(q).min(0) - .014 * look(N1, q[..., 1] * .6 + q[..., 2] * .3, q[..., 0] * .6 - q[..., 2] * .4)
        def shade(p, m):
            i = parts(p * 1.02).argmin(0); x, y, z = T(p * 1.02); q = np.stack([x, y, z], -1); t = look(N1, y * .7 + z * .4, x * .7 - z * .3); d = np.sort(np.linalg.norm(q[:, None] - pt[None] * V(.95, .55, .55), axis=-1), 1); crack = np.exp(-((d[:, 1] - d[:, 0]) / .02) ** 2)
            b = mix(np.broadcast_to(V(92, 62, 42), p.shape), V(190, 148, 102), t); b = np.where((i == 2)[:, None], mix(np.broadcast_to(V(70, 50, 44), p.shape), V(150, 118, 92), t), b); c = light(m, b, .35, 14, .42); hot = crack * np.where(i == 3, .5, 1); c = mix(c, V(255, 122, 20), hot); c = mix(c, V(255, 236, 140), hot ** 3); kn = np.clip((x - .44) / .08, 0, 1) * (i == 0); return mix(c, V(255, 214, 130), kn * .55)
        im, hit = cast(sdf, shade, n, n, 1.0, 1.0, 54, 1.4, 0, .7); g = np.zeros_like(im); g[..., :3] = (38, 20, 12); g[..., 3] = nd.gaussian_filter(nd.binary_dilation(hit, iterations=4).astype(float), 1); im = over(g, im); u, v = plane(n, n)
        # Por detrás se pierde en polvo; al final se rompe en pedazos.
        t = look(N1, v * .8, u * .8); im[..., 3] *= np.clip((u + .52 + .42 * t) * 5, 0, 1) * np.clip((t * 1.25 + .1 - gone * 1.4 + .25 * (u > .2)) * 9, 0, 1) if gone else np.clip((u + .52 + .42 * t) * 5, 0, 1); im = halo_(im, (255, 140, 40), .45 * (1 - gone * .6), 7)
        for y0, l in ((.46, .8), (.24, 1.), (-.05, 1.1), (-.3, .95), (-.5, .7)):
            z = np.clip((-.3 - u) / (.62 * l), 0, 1); im = over(np.concatenate([col((255, 210, 140), u.shape), (np.exp(-((v - y0) / (.045 * (1 - z) + .004)) ** 2) * (u < -.3) * (1 - z) ** .8 * (1 - gone))[..., None]], -1), im)
        out.append(shrink(edge(im, u, v), n, n))
    save('puno_tierra', out)

{'tajo': slash, 'halo': ringhalo, 'cristal': crust, 'daga': dagger, 'rayo': ray, 'aro': ring, 'puno': fist}[WHAT]()
