"""Piezas en 3D de Oscuridad y Viento: guadaña, tajo de guadaña, cuchilla de aire, chakram y tornado.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I formas3d.py <assets> <pieza>
   piezas: guadana, tajo, cuchilla, chakram, tornado"""
import os, sys
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'objetos3d.py'), encoding='utf8').read().split('# Primitivas')[0])
V = lambda *a: np.array(a, float); TAU = 2 * np.pi
def grid(n): M = n * SS; v, u = np.mgrid[0:M, 0:M]; return (u + .5) / M * 2 - 1, -((v + .5) / M * 2 - 1)
def ink(img, a, c=(24, 6, 34), w=2.):
    """Contorno alrededor de lo que ya hay."""
    k = nd.gaussian_filter(nd.binary_dilation(a > .45, iterations=int(w * SS)).astype(float), SS * .5); g = np.zeros_like(img); g[..., :3] = c; g[..., 3] = k * .95; return over(g, img)
def halo(img, c, k, s): g = np.zeros_like(img); g[..., :3] = c; g[..., 3] = np.clip(nd.gaussian_filter(img[..., 3], SS * s) * k, 0, 1); return over(g, img)
def fade_edge(img, u, v, m=.05): img[..., 3] *= np.clip((1 - np.maximum(np.abs(u), np.abs(v))) / m, 0, 1); return img

def spinz(p, a, tilt):
    """Gira en el plano de la pantalla, que se ve inclinado."""
    c, s = np.cos(tilt), np.sin(tilt); x, y, z = p[..., 0], p[..., 1] * c + p[..., 2] * s, p[..., 2] * c - p[..., 1] * s
    c, s = np.cos(a), np.sin(a); return np.stack([x * c + y * s, y * c - x * s, z], -1)

def scythe():
    """Hoja curva con filo de sangre, mango retorcido y una gema."""
    out = []; n = 128
    def parts(q):
        x, y, z = q[..., 0], q[..., 1], q[..., 2]
        # Hoja: media luna entre dos círculos, más fina hacia el filo.
        outer, inner = np.hypot(x + .02, y - .02) - .8, .6 - np.hypot(x + .214, y + .032); e = np.maximum(outer, inner); thick = np.clip(-outer * .5, .006, .06)
        blade = np.maximum(np.maximum(e, np.abs(z) - thick), np.maximum(-.3 - y, x - .6)) * .7
        hx = x - .52 - .05 * np.sin(y * 5); grip = np.maximum(ln(hx, z) - .045 - .008 * np.sin(y * 34), np.abs(y + .28) - .72)
        collar = np.maximum(ln(hx, z) - .1, np.abs(y - .38) - .07) - .01; gem = ln(x - .56, y - .4, (z) * .8) - .105; pom = ln(x - .47, y + .98, z) - .07
        return np.stack([blade, grip, collar, gem, pom])
    for f in range(F):
        a = -f / F * TAU; T = lambda p: spinz(p * 1.3, a, .72); sdf = lambda p: parts(T(p)).min(0) / 1.3
        def shade(p, m_):
            q = T(p); m = parts(q).argmin(0); edge = np.clip((np.hypot(q[:, 0] + .02, q[:, 1] - .02) - .56) / .24, 0, 1)
            b = mix(np.broadcast_to(V(74, 46, 118), (len(p), 3)), V(150, 92, 214), edge ** 1.5); b = mix(b, V(255, 86, 150), np.clip((edge - .72) / .28, 0, 1)); c = light(m_, b, .95, 14, .5)
            c = mix(c, V(255, 232, 246), np.clip((edge - .93) / .07, 0, 1) * .8); w = light(m_, np.where((m == 1)[:, None], V(58, 36, 62), V(170, 132, 190)), .6, 18, .42)
            c = np.where((m == 0)[:, None], c, w); return np.where((m == 3)[:, None], light(m_, V(255, 48, 116), 1, 8, .72), c), np.ones(len(p))
        im, hit = render(sdf, shade, n, 1.0, 56); out.append(finish(im, hit, (20, 6, 30), (196, 60, 200), .55, 1.8, n))
    save('guadana3d_oscuridad', out)

def slash():
    """El arco que deja una hoja de guadaña: ancho y con filo donde está la hoja, y una punta que se deshace detrás."""
    n = 256; u, v = grid(n); FR = 10; out = []; tilt = .5; rng = np.random.default_rng(4); a0, a1 = 2.25, -2.0
    def layer(z, head, tail, wide, top):
        Y = (v - z * np.sin(tilt)) / np.cos(tilt * .62); r = np.hypot(u, Y); a = np.arctan2(Y, u); q = (a - tail) / ((head - tail) or 1e-3); ins = (q > 0) & (q < 1); q = np.clip(q, 0, 1)
        # Media luna: gruesa cerca de la hoja, y con el borde interior mucho más curvo que el exterior.
        w = wide * np.sin(np.pi * np.clip(q, 0, 1) ** 1.9) ** .8 + 1e-3; R = .9 - .05 * (1 - q); e = (R - r) / w
        al = ins * np.clip((R - r) * 70, 0, 1) * np.clip((1 - e) * 7, 0, 1) * np.clip(q * 5, 0, 1); streak = .5 + .5 * np.sin(e * 22 + a * 2.2 + 3 * np.sin(a * 3))
        c = mix(np.broadcast_to(V(30, 8, 50), u.shape + (3,)), V(112, 30, 152), np.clip(1 - e, 0, 1) * (.55 + .45 * streak)); c = mix(c, V(236, 40, 120), np.exp(-(e / .2) ** 2)); c = mix(c, V(255, 236, 246), np.exp(-(e / .055) ** 2))
        return np.concatenate([c * (.4 + .6 * top), (al * (.55 + .45 * q) * (.55 + .45 * top))[..., None]], -1)
    for f in range(FR):
        k = (f + .8) / FR; head = a0 + (a1 - a0) * (1 - (1 - min(1, k * 1.7)) ** 2.4); tail = a0 + (a1 - a0) * .55 * np.clip((k - .4) / .6, 0, 1) ** 1.3; img = np.zeros(u.shape + (4,)); wide = .5 * (1 - .85 * max(0, k - .45) / .55)
        for j in range(6): img = over(img, layer(-.06 + .02 * j, head, tail, wide, j / 5))
        img = halo(img, (190, 30, 130), .6, 9); ys, xs = np.nonzero(img[..., 3] > .7)
        for _ in range(4 if len(xs) else 0): i = rng.integers(len(xs)); img = star4(img, u[0, xs[i]], v[ys[i], 0], rng.uniform(.03, .08) * (1.2 - k), 1, (255, 190, 226))
        img = fade_edge(img, u, v); img[..., 3] *= 1 - max(0, k - .6) / .46; out.append(down(img, n))
    save('tajo3d_oscuridad', out)

def airblade():
    """Cuchilla de aire: media luna de cristal verde que empuja anillos de viento a su paso."""
    n = 160; FR = 12; out = []; u, v = grid(n)
    def ring(img, x0, ry, rx, w, a, front, ph):
        d = np.hypot((u - x0) / rx, v / ry); an = np.arctan2(v / ry, (u - x0) / rx); half = np.cos(an) > 0 if front else np.cos(an) <= 0; t = w * (.55 + .45 * np.abs(np.sin(an + ph))) * (1.15 if front else .7)
        al = np.exp(-((d - 1) * min(rx, ry) / t * (1 + 1.2 * np.abs(np.sin(an)))) ** 2) * half * a * (.55 + .45 * np.sin(an * 2 + ph) ** 2); c = mix(np.broadcast_to(V(96, 232, 150), u.shape + (3,)), V(242, 255, 238), al ** 2); return over(img, np.concatenate([c, al[..., None]], -1))
    rs = [(-.62, .34, .1), (-.3, .52, .15), (.02, .66, .19)]
    for f in range(FR):
        t = f / FR * TAU; img = np.zeros(u.shape + (4,))
        for i, (x, ry, rx) in enumerate(rs): img = ring(img, x + .03 * np.sin(t + i), ry, rx, .035, .85, False, t + i)
        for i in range(5):
            # Hebras de aire que se enroscan alrededor del eje.
            y0 = .4 * np.sin(u * 5 - t + i * TAU / 5) * np.clip((u + .95) * .9, 0, 1); z = np.cos(u * 5 - t + i * TAU / 5); al = np.exp(-((v - y0) / (.012 + .012 * np.clip(z, 0, 1))) ** 2) * np.clip((u + .95) * 1.6, 0, 1) * np.clip((.5 - u) * 3, 0, 1) * (.35 + .5 * np.clip(z, 0, 1)); img = over(img, np.concatenate([np.broadcast_to(V(196, 255, 214), u.shape + (3,)), al[..., None]], -1))
        for j in range(7):
            z = j / 6; x = u - .1 + .05 * (1 - z); e1, e2 = .8 - np.hypot(x + .02, v), np.hypot(x + .42, v * .96) - .84; k = np.minimum(e1, e2); a = np.clip(k * 70, 0, 1); e = np.clip(e1 / .3, 0, 1)
            c = mix(np.broadcast_to(V(24, 140, 88), u.shape + (3,)), V(104, 240, 164), z * np.ones(u.shape)); c = mix(c, V(214, 255, 226), np.exp(-(e / .3) ** 2) * z); c = mix(c, V(255, 255, 255), np.exp(-(e / .1) ** 2) * z); c = mix(c, V(150, 255, 196), (.5 + .5 * np.sin(v * 14 - t + e * 9)) * .4 * z * np.ones(u.shape)); img = over(img, np.concatenate([c, (a * (.5 + .45 * z))[..., None]], -1))
        for i, (x, ry, rx) in enumerate(rs): img = ring(img, x + .03 * np.sin(t + i), ry, rx, .04, 1., True, t + i)
        img = halo(img, (60, 230, 140), .5, 6); out.append(down(fade_edge(img, u, v), n))
    save('proyectil3d_viento', out)

def chakram():
    """Disco de tres hojas de jade con aro de oro, inclinado y girando."""
    out = []; n = 128
    def parts(q):
        x, y, z = q[..., 0], q[..., 1], q[..., 2]; r = np.hypot(x, y); a = np.arctan2(y, x); ring = np.maximum(np.abs(r - .5) - .06, np.abs(z) - .06) - .02; rail = ln(r - .4, z) - .03
        b = (a - 1.5 * (r - .5) + TAU / 6) % (TAU / 3) - TAU / 6; w = .95 * np.clip((.99 - r) / .5, 0, 1); blade = np.maximum(np.maximum(np.abs(b + .3 * (r - .5)) * r - w * .42, .5 - r), np.maximum(r - .98, np.abs(z) - .05 * np.clip((.99 - r) * 3, .1, 1))) * .6
        g = (a + TAU / 6) % (TAU / 3) - TAU / 6; gem = ln(r * np.cos(g) - .5, r * np.sin(g), z - .06) - .085; return np.stack([ring, rail, blade, gem])
    for f in range(F):
        a = -f / F * TAU / 3; T = lambda p: spinz(p * 1.06, a, .78); sdf = lambda p: parts(T(p)).min(0) / 1.06
        def shade(p, m_):
            q = T(p); m = parts(q).argmin(0); r = np.hypot(q[:, 0], q[:, 1]); b = mix(np.broadcast_to(V(30, 164, 104), (len(p), 3)), V(170, 255, 200), np.clip((r - .5) / .45, 0, 1)); c = np.where((m == 2)[:, None], light(m_, b, 1, 10, .6), light(m_, np.where((m == 1)[:, None], V(60, 190, 124), V(240, 196, 92)), .8, 18, .42)); return np.where((m == 3)[:, None], light(m_, V(120, 255, 180), 1, 7, .8), c), np.where(m == 2, .94, 1)
        im, hit = render(sdf, shade, n, 1.0, 56); out.append(finish(im, hit, (6, 44, 32), (90, 250, 160), .6, 1.7, n))
    save('chakram_viento', out)

def tornado():
    """Embudo con volumen: varias capas de aire que giran, la de detrás en penumbra y la de delante con cintas de luz."""
    n = 256; FR = 12; out = []; u, v = grid(n); y = (v + .9) / 1.78; h = np.clip(y, 0, 1); ins = (y > 0) & (y < 1)
    rng = np.random.default_rng(8); bits = rng.uniform(0, 1, (26, 4))
    for f in range(FR):
        t = f / FR; img = np.zeros(u.shape + (4,)); sway = .07 * np.sin(h * 5 - t * TAU) * (1 - h * .4); R0 = .1 + .16 * h + .66 * h ** 2.3
        def shell(img, scale, front, al, dark, light_, turns, ph, speed):
            R = R0 * scale; s = (u - sway) / R; on = ins & (np.abs(s) < 1); a = np.arcsin(np.clip(s, -.999, .999)); a = a if front else np.pi - a
            # Cada cinta sube enroscada; `speed` vueltas enteras por ciclo para que no salte.
            w = np.sin(turns * a + 15 * h ** .8 + ph - speed * t * TAU); w2 = np.sin((turns + 1) * a + 31 * h + ph * 2 - (speed + 1) * t * TAU); k = np.clip(.5 + .5 * w, 0, 1); lim = np.sqrt(np.clip(1 - s * s, 0, 1)); fres = (1 - lim) ** 1.6
            shade = np.clip(.62 - .45 * s + (.15 if front else -.25), 0, 1); c = mix(np.broadcast_to(V(*dark), u.shape + (3,)), V(*light_), shade * (.35 + .65 * k)); c = mix(c, V(246, 255, 240), np.clip(w2, 0, 1) ** 7 * (.85 if front else .2)); A = on * np.clip(al * (.3 + .7 * k ** 1.4) + .5 * fres, 0, 1) * np.clip((1 - np.abs(s)) * 16, 0, 1) * np.clip(y * 14, 0, 1) * np.clip((1 - y) * 7, 0, 1); return over(img, np.concatenate([c, A[..., None]], -1))
        g = np.exp(-(((u) / .55) ** 2 + ((v + .84) / .13) ** 2)); swirl = .5 + .5 * np.sin(np.arctan2((v + .84) * 4, u) * 3 - t * TAU + np.hypot(u, (v + .84) * 4) * 14); img = over(img, np.concatenate([np.broadcast_to(V(190, 246, 208), u.shape + (3,)), (g * (.35 + .5 * swirl))[..., None]], -1))
        img = shell(img, 1., False, .85, (8, 58, 48), (54, 150, 104), 2, 0, 1); img = shell(img, .62, False, .8, (18, 84, 62), (96, 206, 146), 2, 2, 1)
        # Boca del embudo, abierta hacia quien mira.
        m = np.hypot((u - sway) / .9, (v - .8) / .15); lip = np.exp(-((m - .92) / .1) ** 2) * (v > .8 - .2); img = over(img, np.concatenate([np.broadcast_to(V(210, 255, 224), u.shape + (3,)), (lip * .75)[..., None]], -1))
        img = shell(img, .62, True, .7, (30, 122, 84), (150, 244, 184), 2, 1, 1); img = shell(img, 1., True, .62, (26, 128, 88), (134, 246, 178), 2, 3, 1)
        for p0, p1, p2, p3 in bits:
            q = (p0 + t * (1 + int(p3 * 2))) % 1; an = p1 * TAU + t * TAU * 2; r = (.12 + .16 * q + .7 * q ** 2.3) * 1.08; z = np.cos(an)
            if z < -.2: continue
            x0, y0 = np.sin(an) * r, q * 1.78 - .9 + .03 * z; s = .02 + .025 * p2; d = np.hypot((u - x0) / (s * 2), (v - y0) / s); img = np.where((d < 1)[..., None], np.concatenate([np.broadcast_to(V(214, 255, 190) if p2 > .4 else V(94, 160, 84), u.shape + (3,)), np.ones(u.shape + (1,)) * min(1, (1 - q) * 6, q * 8)], -1), img)
        img = halo(img, (70, 220, 140), .4, 7); out.append(down(fade_edge(img, u, v, .03), n))
    save('tornado_viento', out)

{'guadana': scythe, 'tajo': slash, 'cuchilla': airblade, 'chakram': chakram, 'tornado': tornado}[WHAT]()
