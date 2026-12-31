"""Genera los sprites de efectos del juego. Uso: python generar.py carpeta_de_salida [nombre...]"""
import sys, os
sys.path.insert(0, os.environ.get('PYLIB', '')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, base
from base import *
TAU = np.pi * 2
base.OUT = sys.argv[1]; only = sys.argv[2:]
todo = {}
def sheet(*names):
    def deco(f):
        for n in names: todo[n] = f
        return f
    return deco
MAIN = {'fuego': (255, 96, 24), 'hielo': (90, 190, 255), 'luz': (255, 205, 80), 'oscuridad': (150, 60, 255), 'rayo': (80, 140, 255), 'neutro': (200, 205, 240), 'enemigo': (255, 40, 90), 'agua': (40, 130, 255), 'viento': (60, 220, 140), 'tierra': (230, 140, 60), 'tiempo': (190, 140, 255), 'metal': (130, 160, 255), 'flora': (150, 230, 70), 'astral': (120, 96, 255)}
el_of = lambda n: n.rsplit('_', 1)[1]

# --- Llamas -------------------------------------------------------------------
def flame(s, t, seed=1, wide=.6, tall=1.0, cx=0., base_y=.92):
    """Intensidad de una llama. t de 0 a 1 es un ciclo completo."""
    x, y = grid(s); h = (base_y - y) / (1.8 * tall)
    x = (x - cx) / wide
    n1 = sample(x * .28 + seed * .37, h * .55 + t, seed); n2 = sample(x * .6 + .5, h * 1.1 + 2 * t, seed + 7)
    hh = np.clip(h, 0, 1)
    x = x + (n1 - .5) * 1.1 * hh + (n2 - .5) * .35 * hh
    w = .82 * np.clip(1 - hh, 0, 1) ** .75 * (.62 + .38 * smooth(0, .25, h)) + 1e-3
    v = 1 - np.abs(x) / w
    v = v * 1.05 - hh * .35 + (n2 - .5) * .9 * hh ** .6 + (n1 - .5) * .5 * hh
    bottom = smooth(-.035, .05, h - .05 * x ** 2)
    return np.where(h > 1, -1, v) * bottom - (1 - bottom)

@sheet('llama_fuego', 'llama_oscuridad')
def f(n):
    e = el_of(n)
    return [rim(glow(ss(lambda s: ramp(flame(s, i / 12, 3), e), 192), 9, MAIN[e], .55)) for i in range(12)]

@sheet('zona_fuego', 'zona_oscuridad')
def f(n):
    e = el_of(n); out = []
    for i in range(12):
        def one(s):
            v = np.full((s, s), -1.)
            for j, (cx, w, t) in enumerate([(-.55, .3, .42), (.52, .32, .46), (-.2, .36, .66), (.22, .34, .6), (0, .3, .4), (-.76, .2, .26), (.76, .2, .28)]):
                v = np.maximum(v, flame(s, (i / 12 + j * .31) % 1, 3 + j, w, t, cx, .86 - .1 * abs(cx) + (.05 if j == 4 else 0)))
            return ramp(v, e)
        out.append(rim(glow(ss(one, 224), 10, MAIN[e], .5)))
    return out

@sheet('pilar_fuego')
def f(n):
    out = []
    for i in range(14):
        k = i / 13
        def one(s):
            x, y = grid(s); h = (.88 - y) / 1.78
            rise = smooth(0, .22, k) * 1.12; die = smooth(.5, 1, k)
            n1 = sample(x * .5, h * .5 + k * 1.6, 5); n2 = sample(x * 1.1, h * .9 + k * 2.6, 9)
            w = (.36 + .16 * np.sin(k * 3) + .22 * np.exp(-h * 7)) * (1 - .55 * die) * (.75 + .5 * np.clip(h, 0, 1))
            v = 1.12 - np.abs(x + (n1 - .5) * .35) / w - die * (.55 + 1.1 * n2) + (n2 - .5) * .6
            v = np.minimum(v, (rise - h) * 5 + (n2 - .5) * 1.2)
            v = np.minimum(v, (h + .02 + .05 * (1 - (x / .7) ** 2)) * 14) - smooth(.55, 1, h) * (.5 + 1.1 * n2)
            return ramp(v, 'fuego')
        out.append(rim(glow(ss(one, 224), 12, MAIN['fuego'], .6)))
    return out

# --- Ondas --------------------------------------------------------------------
@sheet('nova_fuego', 'nova_hielo', 'nova_luz', 'nova_oscuridad', 'nova_rayo')
def f(n):
    e = el_of(n); out = []
    for i in range(12):
        k = i / 11; r0 = .12 + .74 * (1 - (1 - k) ** 2.2); die = smooth(.45, 1, k)
        def one(s):
            x, y = grid(s); r = np.hypot(x, y); a = np.arctan2(y, x) / TAU
            wob = sample(a * 2, r * .8 - k * 1.2, 11); fine = sample(a * 5, r * 1.6 - k * 2, 12, 1.2)
            if e == 'hielo':
                m = 22; seg = np.abs((a * m) % 1 - .5) * 2; h = np.array([.5 + .5 * np.sin(j * 7.3) for j in range(m)])[np.floor(a * m).astype(int) % m]
                tip = r0 + .13 * (.4 + h) * (1 - k * .3)
                spike = (1 - seg) - np.clip((r - r0 + .1) / (tip - r0 + .1), 0, 1.4)
                v = np.where(r > r0 - .1, spike * 1.3, -1) + .1
                v = np.maximum(v, .7 - np.abs(r - r0 + .06) / .06)
                v = v + np.where(((a * m) % 1) > .5, .18, 0) * (v > 0)
            elif e == 'rayo':
                v = -np.ones_like(r)
                for j in range(4):
                    jag = (sample(a * 3 + j * .23, np.full_like(a, .1 * i + j * .3), 30 + j, 1.1) - .5) * .26
                    v = np.maximum(v, 1 - np.abs(r - r0 + jag + .03 * j) / (.03 + .012 * j))
                v = np.maximum(v, .35 - np.abs(r - r0) / .3 + (fine - .5) * .5)
            elif e == 'luz':
                rays = np.abs(np.sin(a * TAU * 9)) ** 6
                v = np.maximum(1 - np.abs(r - r0) / .05, .62 - np.abs(r - r0 * .82) / .03)
                v = np.maximum(v, .6 * rays * smooth(r0 - .45, r0, r) * (r < r0) - .08)
                v = np.maximum(v, 1 - (np.abs(((a * 18) % 1) - .5) * 2 * r * .5 + np.abs(r - r0 * .91) ) / .06)
            else:
                th = .2 + .1 * wob
                v = 1.05 - np.abs(r - r0 + .05 + (wob - .5) * .22) / th + (fine - .5) * .85
                v = np.where(r > r0, v - (r - r0) * 3, v)
            return ramp(v - die * (.35 + .9 * fine), e)
        out.append(fade(rim(glow(ss(one, 320, 2), 10, MAIN[e], .6)), 1 - smooth(.85, 1.05, k)))
    return out

# --- Tajos --------------------------------------------------------------------
@sheet('tajo_fuego', 'tajo_hielo', 'tajo_oscuridad', 'tajo_tierra', 'tajo_tiempo')
def f(n):
    e = el_of(n); out = []; N = 12; half = {'fuego': 1.35, 'hielo': 1.15, 'oscuridad': 1.95, 'tierra': 1.05, 'tiempo': 1.25}[e]
    for i in range(N):
        k = i / (N - 1)
        def one(s):
            x, y = grid(s); x = x + (.18 if e != 'oscuridad' else .06); r = np.hypot(x, y); a = np.arctan2(y, x)
            head = -half + 2 * half * 1.12 * smooth(-.15, .42, k); tail = -half + 2 * half * smooth(.3, 1.15, k)
            u = np.clip((a - tail) / max(head - tail, .05), 0, 1)
            n1 = sample(a * .35 - k * .5, r * .7, 21); n2 = sample(a * .9 - k, r * 1.5, 22, 1.4)
            R = .86; th = .36 * np.sin(np.pi * np.clip(u, 0, 1) ** 1.5) ** .8 + .005
            q = (R - r) / th
            v = np.where((a > tail) & (a < head) & (r < R + .06), 1.15 - q * 1.15, -1)
            v = v - np.clip(r - R, 0, 1) * 16
            tip = np.minimum(1, np.minimum(u, 1 - u) * 5)
            if e == 'hielo':
                v = v + (np.floor(n2 * 5) / 5 - .45) * .5
                for d in (.13, .24): v = np.maximum(v, np.where((a > tail) & (a < head), .75 - np.abs(r - R + d * (1 + u * .4)) / (.012 * tip + .0005), -1))
            else:
                v = v + (n2 - .5) * 1.1 * np.clip(q, 0, 1) + (n1 - .5) * .5
                tongue = sample(a * .8 - k * .6, r * 1.2 - k * .8, 23, 1.5)
                outer = np.where((a > tail) & (a < head - .05), .75 - np.abs(r - R - .02) / (.13 * tongue * tip + .002) , -1)
                v = np.maximum(v, outer * (.55 + .45 * tongue))
            v = v - smooth(.62, 1, k) * (.3 + n2)
            img = ramp(v, e)
            if e == 'oscuridad':
                # Filo carmesí con centro blanco.
                l = np.where((a > tail) & (a < head), 1 - np.abs(r - R + .012) / (.034 * tip + .0005), -1) - smooth(.6, .95, k) * 1.2
                img = over(img, ramp(l, [(.0, (214, 20, 74), .95), (.45, (255, 120, 150), 1), (.72, (255, 244, 248), 1)]))
            return img
        out.append(rim(glow(ss(one, 288), 9, MAIN[e], .6)))
    return out

# --- Rayos --------------------------------------------------------------------
def bolt_line(rng, a, b, rough=.22, depth=7):
    p = np.array([a, b], float)
    for _ in range(depth):
        m = (p[:-1] + p[1:]) / 2; d = p[1:] - p[:-1]
        nrm = np.stack([-d[:, 1], d[:, 0]], 1)
        m = m + nrm * rng.uniform(-rough, rough, (len(m), 1))
        q = np.empty((len(p) + len(m), 2)); q[::2] = p; q[1::2] = m; p = q
    return p
def stroke(shape, p, w0, w1):
    """Distancia normalizada a la línea: 1 en el centro y 0 en el borde."""
    from PIL import ImageDraw
    h, w = shape; out = np.zeros(shape)
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); n = len(p)
    for i in range(n - 1):
        r = max(.6, w0 + (w1 - w0) * i / n)
        d.line([tuple(p[i]), tuple(p[i + 1])], fill=255, width=int(max(1, round(r * 2)))); d.ellipse([p[i][0] - r, p[i][1] - r, p[i][0] + r, p[i][1] + r], fill=255)
    return np.asarray(im) / 255.
def bolt_img(w, h, a, b, seed, width, branches=4, rough=.2):
    rng = np.random.default_rng(seed); main = bolt_line(rng, a, b, rough)
    core = stroke((h, w), main, width, width * .75); thin = np.zeros((h, w)); L = np.hypot(*(np.array(b) - a))
    for _ in range(branches):
        i = rng.integers(12, len(main) - 20); d = (np.array(b) - a) / L; ang = rng.choice([-1, 1]) * rng.uniform(.4, .9)
        rot = np.array([d[0] * np.cos(ang) - d[1] * np.sin(ang), d[0] * np.sin(ang) + d[1] * np.cos(ang)])
        end = main[i] + rot * L * rng.uniform(.14, .34)
        br = bolt_line(rng, main[i], end, .26, 5); thin = np.maximum(thin, stroke((h, w), br, width * .5, .4))
    m = np.maximum(core, thin * .9); s = width
    img = np.zeros((h, w, 4))
    for sig, c, k in [(s * 3.2, (40, 70, 255), 1.5), (s * 1.3, (70, 140, 255), 1.6), (s * .5, (150, 210, 255), 1.7)]:
        g = np.zeros_like(img); g[..., :3] = np.array(c) / 255; g[..., 3] = np.clip(nd.gaussian_filter(m, sig) * k, 0, 1); img = over(img, g)
    g = np.ones_like(img); g[..., 3] = np.clip(nd.gaussian_filter(np.maximum(core, thin * .8), s * .18) * 1.1, 0, 1)
    return over(img, g)
@sheet('arco_rayo')
def f(n):
    out = []
    for i in range(8):
        im = bolt_img(1024, 256, (40, 128), (984, 128), 100 + i, 7, 5, .075)
        out.append(half(im))
    return out
def half(im):
    h, w = im.shape[:2]; p = im.copy(); p[..., :3] *= p[..., 3:]; p = p.reshape(h // 2, 2, w // 2, 2, 4).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-6); return p
@sheet('trueno_rayo')
def f(n):
    """Rayo vertical que cae. Cuadros de 256 x 512; el pie está abajo."""
    out = []
    for i in range(6):
        rng = np.random.default_rng(200 + i)
        im = bolt_img(512, 1024, (256 + rng.uniform(-120, 120), 10), (256, 985), 210 + i, 11, 7, .17)
        x, y = grid(512, 1024); im[..., 3] *= smooth(1, .93, abs(x)); out.append(half(im))
    return out

# --- Impactos -----------------------------------------------------------------
@sheet('estallido_fuego', 'estallido_rayo', 'estallido_oscuridad')
def f(n):
    e = el_of(n); out = []
    for i in range(12):
        k = i / 11
        def one(s):
            x, y = grid(s); r = np.hypot(x, y); a = np.arctan2(y, x) / TAU
            R = .2 + .62 * (1 - (1 - k) ** 3); n1 = sample(x * .5 + .2, y * .5 - k * .3, 41); n2 = sample(a * 3, r - k, 42)
            v = (1 - r / (R * (.75 + .5 * n2))) * 1.6 + (n1 - .5) * .9
            hole = smooth(.25, 1, k) * 1.6
            v = v - hole * (1.1 - r / R) * 1.1 - smooth(.55, 1, k) * (.2 + n1)
            pal = e
            if e == 'rayo': pal = [(.0, (40, 80, 255), .7), (.16, (90, 170, 255), 1), (.34, (255, 170, 60), 1), (.58, (255, 226, 130), 1), (.8, (255, 255, 255), 1)]
            img = ramp(v, pal)
            sp = np.abs(((a * 11 + .13) % 1) - .5) * 2
            l = 1 - sp * r * 9 - np.abs(r - R * 1.12) / .16 - k * .8
            return over(img, ramp(l, e if e != 'oscuridad' else 'enemigo'))
        out.append(rim(glow(ss(one, 224), 9, MAIN[e], .6)))
    return out

@sheet('golpe_fuego')
def f(n):
    """Meteoro: cae los primeros cuadros y estalla contra el suelo."""
    out = []
    for i in range(14):
        def one(s):
            x, y = grid(s); gy = .7
            if i < 4:
                p = (i + 1) / 4; cx, cy = .62 * (1 - p), -1 + (gy + .9) * p
                dx, dy = -.36, .93; ax = (x - cx) * dx + (y - cy) * dy; ac = (x - cx) * -dy + (y - cy) * dx
                n1 = sample(ac * .8, ax * .4 + i * .3, 51)
                tail = 1.1 - np.abs(ac + (n1 - .5) * .25 * np.clip(-ax, 0, 1)) / (.2 * (1 - np.clip(-ax / 1.2, 0, 1)) + .01)
                v = np.where((ax < .05) & (ax > -1.2), tail - np.clip(-ax, 0, 2) * .5 + (n1 - .5) * .6, -1)
                rock = 1 - np.hypot(ax, ac) / .19
                img = ramp(v, 'fuego')
                return over(img, ramp(rock + (sample(x, y, 52) - .5) * .4, [(0, (120, 24, 10), 1), (.25, (70, 28, 26), 1), (.7, (255, 150, 40), 1)]))
            k = (i - 4) / 9; X, Y = x, (y - gy); r = np.hypot(X, Y * 1.0); a = np.arctan2(Y, X) / TAU
            n1 = sample(x * .5, y * .5 + k * .5, 53); n2 = sample(a * 4, r * .8 - k, 54)
            R = .3 + .6 * (1 - (1 - k) ** 2.5)
            dome = (1 - np.hypot(X, Y * 1.05 - .0) / (R * (.8 + .45 * n2))) * 1.5 + (n1 - .5) * .8 - smooth(.35, 1, k) * (.3 + 1.1 * n1)
            dome = np.where(Y > .06, dome - (Y - .06) * 9, dome)
            ringd = np.hypot(X, Y * 3); rr = .35 + .62 * k ** .6
            ring = 1 - np.abs(ringd - rr) / (.1 * (1 - k) + .012) - k * .5
            return over(ramp(ring, 'fuego'), ramp(dome, 'fuego'))
        out.append(rim(glow(ss(one, 256), 11, MAIN['fuego'], .6)))
    return out

@sheet('golpe_luz')
def f(n):
    out = []
    for i in range(12):
        k = i / 11
        def one(s):
            x, y = grid(s); g = .72; h = g - y
            w = .26 * smooth(-.1, .15, k) * (1 - smooth(.4, 1, k) ** 1.4) + 1e-3
            n1 = sample(x * 1.2, y * .25 + k * 1.2, 61, 1.4)
            v = 1.2 - np.abs(x) / w + (n1 - .5) * .35
            v = np.where(h < 0, v - (h * h) * 60 , v); v = np.where(h > 1.45, v - (h - 1.45) * 6, v)
            rd = np.hypot(x, (y - g) * 3.2); rr = .25 + .6 * (1 - (1 - k) ** 2)
            ring = np.maximum(1 - np.abs(rd - rr) / (.07 * (1 - k) + .01), .7 - np.abs(rd - rr * .7) / .03) - k * .55
            a = np.arctan2(y - g, x); spikes = 1 - np.abs(np.sin(a * 5)) * 3.2 * rd - rd / (.4 + .4 * k) + .5 - k
            img = over(ramp(ring, 'luz'), ramp(np.where(h > -.05, spikes, -1), 'luz'))
            return over(img, ramp(v, 'luz'))
        out.append(rim(glow(ss(one, 256), 11, MAIN['luz'], .7)))
    return out

@sheet('golpe_oscuridad', 'grieta_oscuridad')
def f(n):
    """Desgarro del espacio: se abre, deja ver el vacío y se cierra."""
    out = []; big = n.startswith('grieta')
    for i in range(12):
        k = i / 11; op = smooth(0, .22, k) * (1 - smooth(.6, 1, k))
        def one(s):
            x, y = grid(s); c, sn = np.cos(-.5), np.sin(-.5)
            if not big: x, y = x * c - y * sn, x * sn + y * c
            L = .9 * smooth(-.1, .2, k) + .01
            jag = (sample(x * .7, np.full_like(x, .3), 71, 1.9) - .5) * (.16 if big else .22); n1 = sample(x * .8, y * .8 - k * .5, 72); 
            w = (.17 if big else .3) * op * np.clip(1 - (np.abs(x) / L) ** 1.6, 0, 1) * (.6 + .8 * sample(x * 1.6, np.full_like(x, .7), 73, 1.8)) + 1e-4
            d = np.abs(y - jag)
            edge = 1.0 - (d - w) / (.05 + .1 * n1) ; inside = d < w
            v = np.where(np.abs(x) < L, edge, -1) * smooth(L, L * .8, np.abs(x)) - (1 - op) * .7
            img = ramp(np.where(inside, 1, v), [(.0, (110, 30, 230), .45), (.35, (170, 60, 255), .9), (.62, (232, 40, 120), 1), (.85, (255, 190, 220), 1)])
            stars = (sample(x * 3, y * 3, 74, .4) > .985) * 1.
            hole = np.zeros_like(img); hole[..., :3] = np.array([8, 2, 18]) / 255 + np.array([.5, .1, .6]) * (n1[..., None] ** 4) * .8 + stars[..., None] * .7
            hole[..., 3] = smooth(0, .012, w - d - .012)
            sh = over(img, hole)
            a = np.arctan2(y, x) / TAU; r = np.hypot(x, y)
            cr = 1 - np.abs(((a * 7 + .2) % 1) - .5) * 2 * r * 9 - np.abs(r - .3 - .5 * k) / .3 - k
            return over(ramp(cr, 'enemigo'), sh)
        out.append(rim(glow(ss(one, 256), 10, (130, 40, 255), .7)))
    return out

@sheet('golpe_rayo')
def f(n):
    """Pie del rayo: destello, anillo y chispas. El rayo se dibuja aparte."""
    out = []
    for i in range(10):
        k = i / 9
        def one(s):
            x, y = grid(s); g = .55; Y = y - g; r = np.hypot(x, Y * 1.0); rd = np.hypot(x, Y * 2.8); a = np.arctan2(Y, x) / TAU
            rr = .2 + .7 * (1 - (1 - k) ** 2.2); n1 = sample(a * 4, rd - k, 81, 1.2)
            ring = 1 - np.abs(rd - rr + (n1 - .5) * .12) / (.09 * (1 - k) + .012) - k * .4
            core = (1 - r / (.42 * (1 - k) + .02)) * 1.6 + (n1 - .5) * .5
            sp = np.abs(((a * 13 + .3) % 1) - .5) * 2
            sparks = np.where(Y < .08, 1.1 - sp * r * 11 - np.abs(r - .2 - .75 * k) / .2 - k * .7, -1)
            img = over(ramp(ring, 'rayo'), ramp(core, [(.0, (40, 80, 255), .7), (.2, (110, 190, 255), 1), (.4, (255, 190, 80), 1), (.65, (255, 246, 200), 1)]))
            return over(img, ramp(sparks, 'rayo'))
        out.append(rim(glow(ss(one, 224), 9, MAIN['rayo'], .7)))
    return out

@sheet('impacto_fuego', 'impacto_hielo', 'impacto_luz', 'impacto_oscuridad', 'impacto_rayo', 'impacto_neutro', 'impacto_agua', 'impacto_viento', 'impacto_tierra', 'impacto_tiempo', 'impacto_metal', 'impacto_flora', 'impacto_astral')
def f(n):
    e = el_of(n); out = []
    for i in range(8):
        k = i / 7
        def one(s):
            x, y = grid(s); r = np.hypot(x, y) + 1e-6; a = np.arctan2(y, x) / TAU
            v = -np.ones_like(r); m = 9
            for j in range(m):
                aj = j / m + .03 * np.sin(j * 5); l = .55 + .3 * np.sin(j * 3.7) ** 2
                d = np.abs((a - aj + .5) % 1 - .5) * TAU * r
                p = r / l; w = .07 * np.clip(1 - np.abs(p - .35 - .55 * k) / (.42 * (1 - k * .6)), 0, 1) + 1e-4
                v = np.maximum(v, 1.1 - d / w)
            v = np.maximum(v, 1.5 * (1 - r / (.34 * (1 - k) + .01)))
            v = np.maximum(v, .9 - np.abs(r - .2 - .6 * k) / (.05 * (1 - k) + .006) - k * .4)
            return ramp(v - k ** 3 * .5, 'enemigo' if e == 'oscuridad' else e)
        out.append(rim(glow(ss(one, 160), 7, MAIN[e], .6)))
    return out

@sheet('muerte')
def f(n):
    out = []
    for i in range(10):
        k = i / 9
        def one(s):
            x, y = grid(s); v = -np.ones_like(x); rng = np.random.default_rng(5)
            for j in range(9):
                a = j / 9 * TAU + rng.uniform(-.2, .2); d = .62 * (1 - (1 - k) ** 2.4) * rng.uniform(.7, 1.1)
                R = rng.uniform(.2, .32) * (1 - k ** 1.6) * smooth(-.2, .15, k) + 1e-3
                v = np.maximum(v, 1 - np.hypot(x - np.cos(a) * d, y - np.sin(a) * d * .8 + k * .16) / R)
            return ramp(v * 1.3, [(.0, (40, 34, 66), .9), (.14, (120, 112, 160), .95), (.42, (206, 202, 232), 1), (.75, (255, 255, 255), 1)])
        out.append(rim(ss(one, 160)))
    return out

@sheet('nivel')
def f(n):
    out = []
    for i in range(14):
        k = i / 13
        def one(s):
            x, y = grid(s); g = .74; h = g - y
            rd = np.hypot(x, (y - g) * 3); v = np.maximum(1 - np.abs(rd - .3 - .5 * k) / .05, .7 - np.abs(rd - .2 - .4 * k) / .02) - smooth(.6, 1, k)
            b = -np.ones_like(x)
            for j in range(9):
                cx = np.sin(j * 2.4) * .55; sp = (k * 1.5 + j * .37) % 1; w = .035 * np.sin(np.pi * sp)
                b = np.maximum(b, 1.1 - np.abs(x - cx) / (w + 1e-4) - np.abs(h - sp * 1.5) / .32)
            beam = (.55 - np.abs(x) / .62) * smooth(0, .15, h) * (1 - smooth(.5, 1.6, h)) * (1 - k) 
            img = ramp(beam, [(.0, (255, 214, 90), .35), (.3, (255, 240, 170), .5)], .3)
            return over(over(img, ramp(np.where(h > -.03, b, -1), 'luz')), ramp(v, 'luz'))
        out.append(rim(glow(ss(one, 224), 8, MAIN['luz'], .6)))
    return out

# --- Aura y piezas sueltas ------------------------------------------------------
@sheet('vortice_hielo', 'vortice_oscuridad', 'vortice_rayo', 'vortice_viento')
def f(n):
    """Remolino visto desde arriba, en bucle: da una vuelta de 1/3 por ciclo."""
    e = el_of(n); out = []
    for i in range(12):
        t = i / 12
        def one(s):
            x, y = grid(s); r = np.hypot(x, y) + 1e-6; a = np.arctan2(y, x) / TAU
            tw = a * 3 - t + np.log(r + .08) * (1.1 if e != 'rayo' else 1.5)
            n1 = sample(tw / 3, r * .6, 91); n2 = sample(tw, r * 1.3, 92, 1.5)
            arm = np.abs((tw % 1) - .5) * 2
            env = smooth(.12, .45, r) * smooth(1, .78, r)
            v = (arm - .42) * 1.1 + (n1 - .5) * .7 + (n2 - .5) * .6
            v = v * env + env * .1 - .1
            edge = (.62 - np.abs(r - .87 + (n2 - .5) * .07) / .035)
            img = ramp(v, e, .12); img[..., 3] *= {'hielo': .62, 'oscuridad': .8, 'rayo': .8, 'viento': .75}[e]
            return over(img, fade(ramp(edge, e, .1), .85))
        out.append(rim(ss(one, 320)))
    return out

@sheet('haz_luz')
def f(n):
    """Haz horizontal que fluye, en bucle. Cuadros de 512 x 128."""
    out = []; pal = [(.0, (255, 160, 30), .45), (.22, (255, 206, 70), .9), (.42, (255, 236, 150), 1), (.6, (255, 252, 226), 1), (.8, (255, 255, 255), 1)]
    for i in range(8):
        t = i / 8; x, y = grid(1024, 256); u = (x + 1) / 2
        n1 = sample(u - t, y * .4, 95, 1.6); n2 = sample(u * 2 - t * 2, y * .9, 96, 1.3)
        w = .5 + .12 * np.sin(TAU * (u * 2 - t)) * .5 + (n1 - .5) * .35
        v = 1.15 - np.abs(y) / w + (n2 - .5) * .45 * (np.abs(y) * 2)
        for sgn in (1, -1): v = np.maximum(v, .9 - np.abs(y - sgn * .62 * np.sin(TAU * (u * 2 - t))) / .05)
        img = ramp(v, pal); img[..., 3] *= smooth(1, .82, np.abs(y)); out.append(half(glow(img, 12, MAIN['luz'], .5)))
    return out

def poly_mask(s, pts, k=4):
    from PIL import ImageDraw
    im = Image.new('L', (s * k, s * k)); ImageDraw.Draw(im).polygon([((px + 1) / 2 * s * k, (py + 1) / 2 * s * k) for px, py in pts], fill=255)
    return np.asarray(im.resize((s, s), Image.LANCZOS)) / 255.
def paint(img, pts, c, a=1.):
    s = img.shape[0]; g = np.zeros_like(img); g[..., :3] = np.array(c) / 255; g[..., 3] = poly_mask(s, pts) * a; return over(img, g)

@sheet('cristal_hielo')
def f(n):
    """Cúmulos de cristales, uno por cuadro. Se apoyan en el borde inferior."""
    out = []
    for j in range(4):
        rng = np.random.default_rng(300 + j); img = np.zeros((288, 288, 4)); cr = []
        for c in range(7 + j % 2):
            lean = (c - 3) * .21 + rng.uniform(-.06, .06); cr.append((abs(lean), lean, rng.uniform(.75, 1) * (1.75 - abs(lean) * 1.35), rng.uniform(.13, .18) * (1.15 - abs(lean) * .5)))
        for _, lean, L, w in sorted(cr, reverse=True):
            bx = lean * .5; d = np.array([np.sin(lean), -np.cos(lean)]); p = np.array([-d[1], d[0]]); b = np.array([bx, .9])
            q = lambda l, o: tuple(b + d * L * l + p * o * w)
            tip, L1, R1, m = q(1, .1), q(.72, -1), q(.66, 1), q(.62, .22); L0, R0, m0 = q(0, -.8), q(0, .8), q(0, .15)
            ol = .16; O = lambda l, o: tuple(b + d * L * l + p * o * w)
            img = paint(img, [O(1.05, .1), O(.735, -1 - ol), O(-.02, -.8 - ol), O(-.02, .8 + ol), O(.675, 1 + ol)], (20, 58, 130))
            img = paint(img, [tip, L1, L0, m0, m], (150, 226, 255)); img = paint(img, [tip, m, m0, R0, R1], (62, 146, 226)); img = paint(img, [tip, L1, m], (236, 252, 255)); img = paint(img, [tip, m, R1], (112, 196, 248))
            img = paint(img, [q(.68, -.72), q(.6, -.5), q(.15, -.4), q(.15, -.62)], (255, 255, 255), .85)
        x, y = grid(288); foot = np.zeros_like(img); foot[..., :3] = (.85, .96, 1); foot[..., 3] = smooth(.95, .3, np.hypot(x / .75, (y - .88) / .13)) * .9
        out.append(rim(glow(over(img, foot), 9, (110, 200, 255), .55)))
    return out

@sheet('esquirla_hielo')
def f(n):
    out = []
    for j in range(4):
        img = np.zeros((96, 96, 4)); r = np.random.default_rng(j); t, b, l, rr = (r.uniform(-.1, .1), -.85), (r.uniform(-.15, .15), .8), (-.42 - .1 * r.random(), r.uniform(-.2, .2)), (.36 + .1 * r.random(), r.uniform(-.1, .3)); m = (.04, 0)
        img = paint(img, [(t[0], t[1] - .1), (rr[0] + .09, rr[1]), (b[0], b[1] + .1), (l[0] - .09, l[1])], (24, 70, 150))
        for p, c in [([t, l, m], (232, 251, 255)), ([t, m, rr], (128, 208, 250)), ([l, b, m], (150, 224, 255)), ([m, b, rr], (62, 146, 226))]: img = paint(img, p, c)
        out.append(rim(glow(img, 5, (120, 205, 255), .6)))
    return out

@sheet('copo_hielo')
def f(n):
    out = []
    for j in range(3):
        def one(s):
            x, y = grid(s); r = np.hypot(x, y); a = np.abs(((np.arctan2(y, x) / TAU * 6) % 1) - .5) / 6 * TAU; X, Y = r * np.cos(a), r * np.sin(a); L = .84
            v = np.where(X < L, 1 - Y / .05, -1)
            for p, l in [(.3, .2), (.52, .24), (.7, .12)][: 3 if j != 1 else 2]:
                u = (X - p) * .5 + Y * .866; w = np.abs(-(X - p) * .866 + Y * .5); v = np.maximum(v, np.where((u > 0) & (u < l * (1 + .3 * (j == 2))), 1 - w / .04, -1))
            v = np.maximum(v, 1 - np.abs(X - (.2 + .06 * j)) / .04)
            return ramp(v, [(.0, (110, 200, 255), .9), (.3, (225, 248, 255), 1), (.6, (255, 255, 255), 1)], .2)
        out.append(rim(glow(ss(one, 128, 3), 5, (110, 200, 255), .8)))
    return out

@sheet('escarcha_hielo')
def f(n):
    """Suelo helado con dibujo de copo, una sola imagen."""
    def one(s):
        x, y = grid(s); r = np.hypot(x, y); th = np.arctan2(y, x); a = np.abs(((th / TAU * 12) % 1) - .5) / 12 * TAU; X, Y = r * np.cos(a), r * np.sin(a)
        n1 = sample(x, y, 97, 1.5); disk = smooth(.95 - .18 * n1, .6, r)
        v = np.where(X < .92, 1 - Y / (.014 + .012 * (1 - X)), -1)
        for p in np.arange(.14, .86, .09):
            u = (X - p) * .5 + Y * .866; w = np.abs(-(X - p) * .866 + Y * .5); v = np.maximum(v, np.where((u > 0) & (u < .05 + .16 * p), 1 - w / .011, -1))
        for R in (.24, .5, .76): v = np.maximum(v, .8 - np.abs(X - R) / .012)
        img = np.zeros((s, s, 4)); img[..., :3] = np.array([120, 205, 250]) / 255 + (n1[..., None] - .5) * .25; img[..., 3] = disk * (.3 + .35 * n1)
        l = np.ones_like(img); l[..., :3] = (.93, .99, 1); l[..., 3] = np.clip(v * 1.6, 0, 1) * disk * .95
        return over(img, l)
    return [rim(ss(one, 768))]

@sheet('circulo_fuego', 'circulo_hielo', 'circulo_luz', 'circulo_oscuridad', 'circulo_rayo', 'circulo_agua', 'circulo_viento', 'circulo_tierra', 'circulo_tiempo', 'circulo_metal', 'circulo_flora', 'circulo_astral')
def f(n):
    """Sello mágico, una sola imagen que gira en el juego."""
    e = el_of(n); m = {'fuego': 5, 'hielo': 6, 'luz': 8, 'oscuridad': 7, 'rayo': 4, 'agua': 6, 'viento': 5, 'tierra': 4, 'tiempo': 12, 'metal': 4, 'flora': 6, 'astral': 8}[e]
    def one(s):
        x, y = grid(s); r = np.hypot(x, y); th = np.arctan2(y, x) / TAU
        v = -np.ones_like(r)
        for R, w in [(.93, .012), (.88, .005), (.7, .008), (.42, .007), (.38, .004)]: v = np.maximum(v, 1 - np.abs(r - R) / w)
        for step in ((2, 3) if m > 4 else (1,)):
            for j in range(m):
                a0, a1 = TAU * j / m - TAU / 4, TAU * (j + step) / m - TAU / 4; p0, p1 = np.array([np.cos(a0), np.sin(a0)]) * .7, np.array([np.cos(a1), np.sin(a1)]) * .7
                d = p1 - p0; L = np.hypot(*d); d = d / L; t = (x - p0[0]) * d[0] + (y - p0[1]) * d[1]; w = np.abs((x - p0[0]) * -d[1] + (y - p0[1]) * d[0]); v = np.maximum(v, np.where((t > 0) & (t < L), 1 - w / .007, -1))
        g = 36; cell = np.floor(th * g) % g; u = (th * g) % 1 - .5; q = (r - .79) / .065; rng = np.random.default_rng(m); bits = rng.integers(1, 64, g)[cell.astype(int)]
        for b, (cu, cq, hor) in enumerate([(-.22, 0, 0), (.22, 0, 0), (0, -.8, 1), (0, 0, 1), (0, .8, 1), (0, 0, 0)]):
            on = (bits >> b) & 1; l = np.where(hor == 1, np.where(np.abs(u) < .24, 1 - np.abs(q - cq) / .16, -1), np.where(np.abs(q) < .85, 1 - np.abs(u - cu) / .055, -1)); v = np.maximum(v, np.where((on == 1) & (np.abs(q) < 1), l, -1))
        for j in range(m):
            a0 = TAU * j / m - TAU / 4; d = np.hypot(x - np.cos(a0) * .7, y - np.sin(a0) * .7); v = np.maximum(v, np.maximum(1 - np.abs(d - .07) / .01, 1.3 * (1 - d / .03)))
        c = MAIN[e]; hi = tuple(min(255, int(q * .4 + 255 * .6)) for q in c)
        return ramp(v, [(.0, c, .9), (.45, hi, 1)], .3)
    im = ss(one, 640); d = grid(640); r = np.hypot(*d); g = np.zeros_like(im); g[..., :3] = np.array(MAIN[e]) / 255; g[..., 3] = smooth(.95, .1, r) * .16
    return [rim(over(g, glow(im, 8, MAIN[e], 1.3)))]

@sheet('eclipse_oscuridad')
def f(n):
    def one(s):
        x, y = grid(s); r = np.hypot(x, y); a = np.arctan2(y, x) / TAU
        n1 = sample(a * 3, r * .35, 111, 1.5); n2 = sample(a * 9, r * .2, 112, 1.2); R = .5
        cor = 1.05 - (r - R) / (.12 + .3 * n1 * n2 * 1.6)
        img = ramp(np.where(r > R - .02, cor, -1), [(.0, (90, 10, 90), .5), (.2, (170, 14, 70), .85), (.5, (240, 40, 80), 1), (.78, (255, 150, 140), 1), (.93, (255, 250, 240), 1)], .12)
        disc = np.zeros((s, s, 4)); disc[..., :3] = np.array([9, 3, 16]) / 255 + (sample(x * .5, y * .5, 113)[..., None] ** 3) * np.array([.16, .02, .12]); disc[..., 3] = smooth(R, R - .012, r)
        return over(img, disc)
    return [rim(glow(ss(one, 640), 26, (210, 20, 70), .8))]

@sheet('luna_oscuridad')
def f(n):
    """Guadaña lanzada: disco de filos con llamas negras, en bucle."""
    out = []
    for i in range(8):
        t = i / 8
        def one(s):
            x, y = grid(s); r = np.hypot(x, y) + 1e-6; a = np.arctan2(y, x) / TAU; v = -np.ones_like(r); ed = -np.ones_like(r)
            for j in range(3):
                u = (a - t / 3 - j / 3) % 1; sp = np.clip(1 - u / .33, 0, 1); n2 = sample(a * 2 - t, r + j * .3, 121, 1.4)
                R = .86 - .1 * (1 - sp); th = .42 * sp ** .8 * smooth(0, .1, u) + 1e-3; q = (R - r) / th
                b = np.where((u < .33) & (r < R + .03), 1.1 - q + (n2 - .5) * .9 * np.clip(q, 0, 1), -1); v = np.maximum(v, b * np.minimum(1, sp * 4))
                ed = np.maximum(ed, np.where(u < .33, 1 - np.abs(r - R) / (.035 * sp * smooth(0, .08, u) + .0005), -1))
            return over(ramp(v, 'oscuridad'), ramp(ed, [(.0, (214, 20, 74), .95), (.4, (255, 130, 160), 1), (.7, (255, 246, 250), 1)]))
        out.append(rim(glow(ss(one, 288), 10, (150, 40, 255), .7)))
    return out

@sheet('brillo')
def f(n):
    x, y = grid(128); r = np.hypot(x, y); im = np.ones((128, 128, 4)); im[..., 3] = np.clip(1 - r, 0, 1) ** 2.2; return [im]
@sheet('chispa')
def f(n):
    def one(s):
        x, y = grid(s); v = np.maximum(1 - np.abs(x) * 14 - np.abs(y) * 1.1, 1 - np.abs(y) * 14 - np.abs(x) * 1.1); v = np.maximum(v, 1 - np.hypot(x, y) / .22)
        im = np.ones((s, s, 4)); im[..., 3] = np.clip(v * 1.6, 0, 1); return im
    return [ss(one, 96)]
@sheet('niebla')
def f(n):
    out = []
    for j in range(3):
        x, y = grid(192); r = np.hypot(x, y); v = sample(x * .4 + j * .3, y * .4, 131 + j, 2); im = np.ones((192, 192, 4)); im[..., 3] = smooth(.98, .15, r + (v - .5) * .7) * (.35 + .6 * v); out.append(rim(im))
    return out
@sheet('pluma_luz')
def f(n):
    out = []
    for j in range(2):
        def one(s):
            x, y = grid(s); yy = y; c = .18 * np.sin(yy * 2 + j); X = x - c * (1 - j * 2 * .5); w = .3 * np.sqrt(np.clip(1 - (yy + .1) ** 2 / .72, 0, 1)) * (.75 + .25 * smooth(.9, -.4, yy))
            v = 1 - np.abs(X) / (w + 1e-4); v = v + .18 * np.sin((yy * 1.0 + np.abs(X) * 1.4) * 30) * (np.abs(X) / (w + .01)); v = np.maximum(np.where(np.abs(yy + .05) < .82, v, -1), np.where((yy > .5) & (yy < .95), 1 - np.abs(X) / .025, -1))
            return ramp(v, [(.0, (226, 168, 60), .95), (.16, (255, 236, 180), 1), (.45, (255, 255, 250), 1)], .1)
        out.append(rim(glow(ss(one, 96, 3), 5, (255, 210, 100), .6)))
    return out

# --- Proyectiles ----------------------------------------------------------------
@sheet('proyectil_hielo')
def f(n):
    img = np.zeros((128, 128, 4)); img = paint(img, [(.98, 0), (-.1, -.38), (-.9, -.14), (-.96, .02), (-.9, .16), (-.1, .38)], (22, 70, 150))
    for p, c in [([(.88, 0), (-.1, -.28), (-.84, -.08), (-.1, .02)], (228, 250, 255)), ([(.88, 0), (-.1, .02), (-.84, -.08), (-.84, .1), (-.1, .28)], (92, 180, 242)), ([(.88, 0), (-.1, -.28), (-.2, -.1)], (255, 255, 255))]: img = paint(img, p, c)
    return [rim(glow(img, 7, (100, 200, 255), .7))]
@sheet('proyectil_luz', 'lanza_luz')
def f(n):
    s = 256; img = np.zeros((s, s, 4)); x, y = grid(s)
    tr = ramp(np.where(x < .3, .9 - np.abs(y) / (.16 * smooth(-1, .3, x) + .001), -1), [(.0, (255, 180, 50), .35), (.4, (255, 230, 140), .6)], .3); img = over(img, tr)
    G, D, W = (224, 150, 30), (120, 66, 10), (255, 252, 232)
    img = paint(img, [(-.95, -.035), (.45, -.05), (.45, .05), (-.95, .035)], D); img = paint(img, [(-.93, -.018), (.45, -.03), (.45, .03), (-.93, .018)], (255, 226, 130))
    img = paint(img, [(.99, 0), (.5, -.17), (.36, -.05), (.36, .05), (.5, .17)], D); img = paint(img, [(.94, 0), (.51, -.13), (.4, 0)], W); img = paint(img, [(.94, 0), (.4, 0), (.51, .13)], (255, 214, 96))
    for g in (-1, 1): img = paint(img, [(.42, .03 * g), (.3, .3 * g), (.2, .33 * g), (.27, .16 * g), (.24, .03 * g)], D); img = paint(img, [(.4, .04 * g), (.29, .26 * g), (.24, .28 * g), (.3, .14 * g), (.28, .04 * g)], G)
    return [rim(glow(img, 9, (255, 206, 90), .9))]
@sheet('proyectil_rayo', 'proyectil_enemigo', 'proyectil_fuego', 'proyectil_oscuridad')
def f(n):
    e = el_of(n)
    def one(s):
        x, y = grid(s); ball = e == 'enemigo'; hx = .3 if not ball else 0; n1 = sample(x * .7, y * .7, 141, 1.4)
        if ball: v = 1.5 * (1 - np.hypot(x, y) / .62) + (n1 - .5) * .2
        else:
            w = np.where(x < hx, .4 * np.clip((x + .95) / (hx + .95), 0, 1) ** .8, .4 * np.sqrt(np.clip(1 - ((x - hx) / .55) ** 2, 0, 1))) + 1e-3; v = 1.25 * (1 - np.abs(y) / w) - np.clip(hx - x, 0, 2) * .35 + (n1 - .5) * .4
        return ramp(v, e)
    return [rim(glow(ss(one, 128, 3), 7, MAIN[e], .9))]

for name, fn in todo.items():
    if not only or name in only or any(name.startswith(o) for o in only if o.endswith('_')): save(name, fn(name))
