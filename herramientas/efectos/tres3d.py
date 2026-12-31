"""Efectos propios en 3D de Metal, Flora y Astral.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I tres3d.py <assets> <pieza>
   piezas: pulso, placa_a, placa_b, esquirla, polo, bola, prensa; tajo, hoja, planta, rama_a, rama_b, flor, arbol; estrella, agujero, implosion, planeta_a, planeta_b, planeta_c, impacto"""
import os, sys
_d = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_d, 'objetos3d.py'), encoding='utf8').read().split('def coin()')[0])
V = lambda *a: np.array(a, float); TAU = 2 * np.pi
def grid(n): M = n * SS; v, u = np.mgrid[0:M, 0:M]; return (u + .5) / M * 2 - 1, -((v + .5) / M * 2 - 1)
def halo(img, c, k, s): g = np.zeros_like(img); g[..., :3] = c; g[..., 3] = np.clip(nd.gaussian_filter(img[..., 3], SS * s) * k, 0, 1); return over(g, img)
def edge(img, u, v, m=.06): img[..., 3] *= np.clip((1 - np.maximum(np.abs(u), np.abs(v))) / m, 0, 1); return img
def layer(c, a, u): return np.concatenate([np.broadcast_to(V(*c), u.shape + (3,)) if len(np.shape(c)) == 1 else c, np.clip(a, 0, 1)[..., None]], -1)
def rainbow(h): h = np.asarray(h) % 1; return np.stack([np.clip(np.abs((h * 6 + o) % 6 - 3) - 1, 0, 1) for o in (0, 4, 2)], -1) * 190 + 65
rng = np.random.default_rng(5); K = rng.normal(size=(9, 3)); PH = rng.uniform(0, 6.3, 9)
def turb(p, s=3., shift=0.):
    o = 0
    for i in range(9): k = K[i] * s * (1 + i // 3); o = o + np.sin(p @ k + PH[i] + shift * (1 + i % 3)) / (1 + i // 3)
    return o / 3.2
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def arcs(img, seed, n, r0, r1, c, w=.012, cx=0., cy=0., flat=1.):
    q = np.random.default_rng(seed)
    for _ in range(n):
        a = q.uniform(0, TAU); d = q.choice([-1, 1]); R = q.uniform(r0, r1); img = bolt(img, [(cx + np.cos(a + d * k * .22) * (R + q.uniform(-.06, .06)), cy + flat * np.sin(a + d * k * .22) * (R + q.uniform(-.06, .06))) for k in range(6)], w, c)
    return img
VIO, CYA, GOLD = (150, 120, 255), (120, 214, 255), (255, 206, 110)

# --- Metal --------------------------------------------------------------------
def pulse():
    """Pulso electromagnético: un núcleo encendido que atraviesa aros de campo, hacia la derecha."""
    n = 160; u, v = grid(n); out = []
    for f in range(12):
        t = f / 12; img = np.zeros(u.shape + (4,)); tail = np.clip((u + .95) / 1.4, 0, 1)
        for i in range(4):
            y0 = .2 * np.sin(u * 7 - t * TAU + i * TAU / 4) * tail; al = np.exp(-((v - y0) / .03) ** 2) * tail ** 1.5 * (u < .45); img = over(img, layer(VIO if i % 2 else CYA, al * .9, u))
        def ring(img, front):
            for i in range(3):
                x = -.55 + ((i + t) % 3) * .36; R = .3 + .2 * (x + .55); d = np.hypot((u - x) / .34, v) / R; al = np.exp(-((d - 1) * R / .035) ** 2) * ((u - x > 0) == front) * np.clip((x + .7) * 4, 0, 1) * np.clip((.62 - x) * 5, 0, 1); img = over(img, layer(mix(np.broadcast_to(V(*VIO), u.shape + (3,)), V(235, 246, 255), al ** 2), al * (1 if front else .55), u))
            return img
        img = ring(img, False); r = np.hypot((u - .3) / 1.25, v); a = np.arctan2(v, u - .3); core = np.exp(-(r / .2) ** 2); img = over(img, layer(CYA, np.exp(-(r / .34) ** 2) * .8, u)); img = over(img, layer((255, 255, 255), core * 1.3, u)); img = ring(img, True)
        img = arcs(img, f, 3, .2, .36, (150, 170, 255), .011, .3); out.append(down(edge(halo(img, (110, 110, 255), .45, 7), u, v), n))
    save('proyectil3d_metal', out)

STEEL, DARK, COPPER = rgb(150, 160, 186), rgb(66, 70, 92), rgb(212, 132, 74)
def plate(kind):
    """Placa de acero remachada con ribete de cobre, que gira sobre su eje."""
    out = []; r = np.random.default_rng(3 + kind)
    pts = [(np.cos(a) * R, np.sin(a) * R) for a, R in ([(.1, .8), (1.0, .62), (1.9, .86), (3.0, .6), (4.1, .84), (5.2, .66)] if kind == 0 else [(.5, .9), (1.4, .5), (2.4, .82), (3.6, .74), (4.7, .56), (5.6, .8)])]
    E = [(np.array(p), np.array(q)) for p, q in zip(pts, pts[1:] + pts[:1])]
    def poly(x, y): return np.max(np.stack([((x - p[0]) * (q[1] - p[1]) - (y - p[1]) * (q[0] - p[0])) / np.hypot(*(q - p)) for p, q in E]), 0)
    for f in range(F):
        t = f / F * TAU; T = lambda p: rot(p, t, .3, .35 + .12 * np.sin(t))
        def parts(p):
            q = T(p) * 1.08; d = poly(q[..., 0], q[..., 1]); z = np.abs(q[..., 2]); body = np.maximum(d, z - .13 + .06 * sm(-.12, .0, d)); inner = np.maximum(d + .2, z - .165)
            riv = np.min(np.stack([ln(q[..., 0] - x * .74, q[..., 1] - y * .74, z - .13) - .06 for x, y in pts]), 0); return [body, inner, riv]
        sdf = lambda p: pick(parts(p))[0] * .8
        def shade(p, n_):
            _, m = pick(parts(p)); q = T(p) * 1.08; b = np.zeros_like(p) + STEEL; b[m == 1] = DARK * 1.25; b[m == 2] = COPPER; b[(m == 0) & (poly(q[:, 0], q[:, 1]) > -.05)] = COPPER
            c = light(n_, b * (1 + .1 * turb(q, 5))[:, None], 1., 20, .42); s = np.abs(q[:, 0] * .8 + q[:, 1] * .6 + .1 * np.sin(q[:, 1] * 9)); g = sm(.05, .015, s) * (m == 1); return mix(c, V(170, 226, 255), g), 1
        img, hit = render(sdf, shade, N, 1.02); img = arcs(img, f // 2, 2, .5, .85, (140, 160, 255), .012); out.append(finish(img, hit, (22, 18, 40), (120, 130, 255), .55))
    save(f'placa3d_{"ab"[kind]}_metal', out)

def shard():
    """Fragmento de acero afilado que rueda, con la punta a la derecha."""
    out = []
    for f in range(12):
        t = f / 12 * TAU; c_, s_ = np.cos(t), np.sin(t)
        def T(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; return np.stack([x, y * c_ - z * s_, y * s_ + z * c_], -1)
        def sdf(p): q = T(p); w = np.where(q[..., 0] > -.25, (.88 - q[..., 0]) / 1.13, (q[..., 0] + .85) / .6) * .34; return (np.abs(q[..., 1]) + np.abs(q[..., 2]) * 1.9 - w) * .5
        def shade(p, n_): q = T(p); return mix(light(n_, np.where((q[:, 1] > 0)[:, None], STEEL * 1.1, rgb(118, 122, 170)), 1.1, 14, .5), V(200, 226, 255), sm(.035, .0, np.abs(q[:, 1])) * .8), 1
        img, hit = render(sdf, shade); img = arcs(img, f, 2, .3, .7, (150, 150, 255), .01); out.append(finish(img, hit, (22, 18, 44), (130, 120, 255), .7))
    save('esquirla3d_metal', out)

def pole():
    """Polo magnético: esfera cargada entre líneas de campo que la rodean por delante y por detrás."""
    n = 224; u, v = grid(n); out = []
    for f in range(12):
        t = f / 12; img = np.zeros(u.shape + (4,))
        def field(img, front):
            for i in range(6):
                a = (i + t) / 6 * np.pi; c, s = np.cos(a), np.sin(a); wide = .82 * abs(c) + .02
                if (s > 0) != front and i: pass
                for sg in (-1, 1):
                    if ((sg * s) > 0) != front: continue
                    th = np.linspace(.12, np.pi - .12, 40); R = .92 * np.sin(th) ** 2; X, Y = sg * R * np.sin(th) * c * 1.15, R * np.cos(th) * 1.5 + .2 * s * sg * np.sin(th) ** 3
                    d = np.full(u.shape, 9.)
                    for k in range(39):
                        ax, ay, bx, by = X[k], Y[k], X[k + 1], Y[k + 1]; L = (bx - ax) ** 2 + (by - ay) ** 2 + 1e-9; q = np.clip(((u - ax) * (bx - ax) + (v - ay) * (by - ay)) / L, 0, 1); d = np.minimum(d, np.hypot(u - ax - (bx - ax) * q, v - ay - (by - ay) * q))
                    al = np.exp(-(d / (.016 if front else .011)) ** 2); img = over(img, layer((255, 120, 150) if sg > 0 else (110, 180, 255), np.exp(-(d / .05) ** 2) * (.45 if front else .25), u)); img = over(img, layer((250, 250, 255), al * (1 if front else .5), u))
            return img
        img = field(img, False)
        def sdf(p): return np.linalg.norm(p, axis=-1) - .24
        def shade(p, n_): up = p[:, 1] > 0; c = light(n_, np.where(up[:, None], rgb(226, 60, 92), rgb(62, 108, 226)), 1, 18, .5); c = mix(c, V(226, 232, 246), sm(.05, .02, np.abs(p[:, 1]))); return mix(c, V(255, 255, 255), sm(.35, .8, turb(p, 8, t * TAU)) * .6), 1
        ball, hit = render(sdf, shade, n); img = over(img, layer((20, 14, 40), nd.gaussian_filter(nd.binary_dilation(hit, iterations=4).astype(float), 1), u)); img = over(img, ball); img = field(img, True); img = arcs(img, f, 4, .28, .6, (170, 190, 255), .009); out.append(down(edge(halo(img, (110, 110, 255), .5, 8), u, v), n))
    save('polo_metal', out)

def ironball():
    """Bola de chatarra comprimida: placas, engranajes y tornillos apretados alrededor de un núcleo que arde en azul."""
    n = 256; out = []; q = np.random.default_rng(12); D = q.normal(size=(44, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); H = q.uniform(.0, .12, 44); TONE = q.uniform(.6, 1.25, 44); CU = q.random(44) < .25
    spikes = [(D[i], .86 + .1 * (i % 3)) for i in range(0, 44, 6)]
    for f in range(F):
        T = lambda p: rot(p, f / F * TAU, .35, .2)
        def cell(q_): r = np.linalg.norm(q_, axis=-1); s = (q_ / np.maximum(r, 1e-6)[..., None]) @ D.T; o = np.argsort(s, -1)[..., -2:]; a, b = np.take_along_axis(s, o[..., 1:], -1)[..., 0], np.take_along_axis(s, o[..., :1], -1)[..., 0]; return r, o[..., 1], a - b
        def sdf(p): q_ = T(p); r, i, gap = cell(q_); body = r - .62 - H[i] + .1 * sm(.05, .0, gap); sp = np.min(np.stack([seg(q_, d * .5, d * l, .035) for d, l in spikes]), 0); return np.minimum(body * .62, sp)
        def shade(p, n_):
            q_ = T(p); r, i, gap = cell(q_); b = np.where(CU[i][:, None], COPPER, STEEL) * TONE[i][:, None] * (1 + .12 * turb(q_, 9))[:, None]; c = light(n_, b, .9, 18, .36); hot = sm(.05, .008, gap) * (r < .82); return mix(c, V(170, 220, 255), hot), 1
        img, hit = render(sdf, shade, n, 1.0, 50); img = arcs(img, f // 2, 5, .66, .92, (140, 170, 255), .009); out.append(finish(img, hit, (16, 14, 34), (110, 120, 255), .7, 2.2, n))
    save('esfera_metal', out)

def crush():
    """El campo se cierra: las limaduras caen al centro, un destello y una onda de choque plana."""
    n = 256; u, v = grid(n); out = []; q = np.random.default_rng(8); A, B, Z = q.uniform(0, TAU, 46), q.uniform(.55, 1, 46), q.uniform(.03, .075, 46)
    for f in range(13):
        k = f / 12; img = np.zeros(u.shape + (4,)); go = np.clip((k - .22) / .78, 0, 1); R = .1 + .86 * (1 - (1 - go) ** 2.4)
        if go > 0:
            for w, c, a in ((.16, (96, 84, 240), .6), (.07, (150, 200, 255), .9), (.025, (255, 255, 255), 1)): d = np.abs(np.hypot(u, v / .62) - R); img = over(img, layer(c, np.exp(-(d / (w * (1.1 - go))) ** 2) * a * (1 - go ** 3), u))
        for a, b, z in zip(A, B, Z):
            r = b * (1 - k / .24) if k < .24 else (k - .24) * 1.25 * b; al = 1 if k < .24 else 1 - go ** 2; x, y = np.cos(a) * r, np.sin(a) * r * .8 - (0 if k < .24 else .5 * go * (1 - go)); c, s = np.cos(a), np.sin(a) * .8; X, Y = (u - x) * c + (v - y) * s, (v - y) * c - (u - x) * s
            m = np.clip((1 - np.abs(X) / (z * 1.9) - np.abs(Y) / (z * .55)) * 14, 0, 1); img = over(img, layer((24, 20, 44), np.clip((1.35 - np.abs(X) / (z * 1.9) - np.abs(Y) / (z * .55)) * 8, 0, 1) * al, u)); img = over(img, layer(np.where((Y > 0)[..., None], V(224, 232, 250), V(120, 128, 168)), m * al, u))
        g = np.exp(-((k - .26) / .13) ** 2); r = np.hypot(u, v); img = over(img, layer((130, 150, 255), np.exp(-(r / (.5 * g + .02)) ** 2) * g, u)); img = over(img, layer((255, 255, 255), np.exp(-(r / (.3 * g + .02)) ** 2) * g * 1.4, u))
        if .2 < k < .8: img = arcs(img, f, 6, R * .5, R * .95, (150, 180, 255), .01, 0, 0, .7)
        out.append(down(edge(halo(img, (110, 110, 255), .4, 7), u, v), n))
    save('golpe_metal', out)

# --- Flora --------------------------------------------------------------------
GRN, LIME, BARK = rgb(70, 150, 46), rgb(176, 232, 84), rgb(122, 80, 48)
def slash():
    """Tajo de la guja: una hoja de luz verde con el filo irisado y pétalos que se desprenden."""
    n = 256; u, v = grid(n); FR = 10; out = []; tilt = .5; a0, a1 = 1.75, -1.65; q = np.random.default_rng(4); PT = q.uniform(0, 1, (22, 4))
    for f in range(FR):
        k = (f + .8) / FR; head = a0 + (a1 - a0) * (1 - (1 - min(1, k * 1.7)) ** 2.4); tail = a0 + (a1 - a0) * .6 * np.clip((k - .38) / .62, 0, 1) ** 1.3; img = np.zeros(u.shape + (4,)); wide = .46 * (1 - .85 * max(0, k - .45) / .55)
        for j in range(6):
            z = -.05 + .02 * j; top = j / 5; Y = (v - z * np.sin(tilt)) / np.cos(tilt * .62); r = np.hypot(u, Y); a = np.arctan2(Y, u); p = (a - tail) / ((head - tail) or 1e-3); ins = (p > 0) & (p < 1); p = np.clip(p, 0, 1); w = wide * np.sin(np.pi * p ** 1.7) ** .8 + 1e-3; e = (.9 - .05 * (1 - p) - r) / w
            al = ins * np.clip(e * w * 70, 0, 1) * np.clip((1 - e) * 5, 0, 1) * np.clip(p * 5, 0, 1); vein = .5 + .5 * np.sin(e * 16 - a * 7); c = mix(np.broadcast_to(V(22, 84, 26), u.shape + (3,)), V(110, 208, 58), np.clip(1 - e, 0, 1) * (.5 + .5 * vein)); c = mix(c, rainbow(.28 + p * .85), np.exp(-(e / .26) ** 2) * .95); c = mix(c, V(255, 255, 255), np.exp(-(e / .07) ** 2)); img = over(img, layer(c * (.45 + .55 * top), al * (.5 + .5 * p) * (.5 + .5 * top), u))
        img = halo(img, (120, 230, 70), .5, 9)
        for p0, p1, p2, p3 in PT:
            if p0 > min(1, k * 1.7): continue
            age = k - p0 / 1.7; a = a0 + (a1 - a0) * p0; r = .8 - .25 * p1 + age * .35; x, y = np.cos(a) * r, np.sin(a) * r * .87 - age * .12; th = p2 * TAU + age * 7; X, Y = (u - x) * np.cos(th) + (v - y) * np.sin(th), (v - y) * np.cos(th) - (u - x) * np.sin(th); s = .035 + .03 * p3; m = np.hypot(X / s, Y / (s * .45)); img = over(img, layer(rainbow(.8 + .2 * p1) if p3 > .65 else V(168, 236, 84), np.clip((1.05 - m) * 9, 0, 1) * (1 - k) ** .4, u))
        img = edge(img, u, v); img[..., 3] *= 1 - max(0, k - .6) / .46; out.append(down(img, n))
    save('tajo3d_flora', out)

def leafsdf(q, L=.86, W=.36, curl=.5):
    """Hoja nervada tendida sobre x: ancha en el centro y con punta."""
    x = np.clip((q[..., 0] + L) / (2 * L), 0, 1); w = W * np.sin(np.pi * x ** .8) ** .85 * (1 - .25 * x) + .004; z = q[..., 2] - curl * (x - .5) ** 2 + .35 * np.abs(q[..., 1]) - .1; return np.maximum(np.maximum(np.abs(q[..., 1]) - w, np.abs(q[..., 0]) - L), np.abs(z) - .035) * .6, x, w
def leaf():
    out = []
    for f in range(12):
        t = f / 12 * TAU; c_, s_ = np.cos(t), np.sin(t)
        def T(p): x, y, z = p[..., 0], p[..., 1], p[..., 2]; return np.stack([x, y * c_ - z * s_, y * s_ + z * c_], -1)
        def shade(p, n_): q = T(p); _, x, w = leafsdf(q); b = mix(rgb(48, 140, 40), rgb(196, 244, 90), np.abs(q[:, 1]) / np.maximum(w, .02)); b = mix(b, rgb(240, 255, 190), sm(.03, .008, np.abs(q[:, 1]))); b = mix(b, rgb(226, 255, 150), .6 * sm(.1, .03, np.abs(((x * 7 - np.abs(q[:, 1]) * 4) % 1) - .5))); return light(n_, b, .8, 14, .62), 1
        img, hit = render(lambda p: leafsdf(T(p))[0], shade, N, 1.02, 60); out.append(finish(img, hit, (14, 52, 14), (170, 255, 80), .6))
    save('hoja3d_flora', out)

def plant():
    """Planta carnívora: brota, abre las fauces, muerde y se encoge."""
    n = 256; out = []; FR = 16
    for f in [int(os.environ['CUADRO'])] if 'CUADRO' in os.environ else range(FR):
        k = f / (FR - 1); grow = sm(0, .26, k) * (1 - .95 * sm(.84, 1, k)); gape = .95 * sm(.1, .32, k) * (1 - sm(.4, .5, k)) + .3 * sm(.6, .7, k) * (1 - sm(.7, .8, k)) + .05; lunge = sm(.32, .48, k) * (1 - sm(.6, .85, k))
        g = max(.14, grow); hx, hy = .1 + .2 * lunge, -.78 + 1.0 * g - .16 * lunge; hr = .47 * g
        def head(p): q = p - V(hx, hy, .05); c, s = np.cos(.35), np.sin(.35); return np.stack([q[..., 0] * c + q[..., 2] * s, q[..., 1], q[..., 2] * c - q[..., 0] * s], -1) / hr
        def jaw(q, up):
            a = up * gape * .75; c, s = np.cos(a), np.sin(a); x, y = q[..., 0] + .75, q[..., 1]; X, Y = x * c + y * s - .75, (y * c - x * s) * up; z = q[..., 2]
            r = ln(X / 1.05, Y / .8, z / .86); shell = np.maximum(np.abs(r - 1) * .8 - .1, -Y + .02); th = np.arctan2(z, X) * 9 / TAU * 2; rad = ln(X / 1.05, z / .86); tooth = np.maximum(ln(rad - .97, ((th + .5) % 1 - .5) * .36) - .13 * np.clip((Y + .3) / .32, 0, 1), np.maximum(-.3 - Y, Y - .06)) * .7
            return shell, np.where(X > -.7, tooth, 9.), X, Y, z
        STEM = [((-.05, -.86, 0), (-.2, -.86 + .45 * g, 0)), ((-.2, -.86 + .45 * g, 0), (hx - hr * .7, hy, .0))]
        LV = [(.5, .3), (2.5, .1), (3.7, .5), (5.6, .45), (4.6, .2)]
        def parts(p):
            q = head(p); a, b = jaw(q, 1), jaw(q, -1); stem = np.minimum(seg(p, *STEM[0], .085 * g + .01), seg(p, *STEM[1], .075 * g + .01)); lv = []
            for an, el_ in LV:
                w = p - V(-.05, -.84, 0); c, s = np.cos(an), np.sin(an); X, Z = w[..., 0] * c + w[..., 2] * s, w[..., 2] * c - w[..., 0] * s; L = .36 * g; lv.append(leafsdf(np.stack([(X - L), Z, w[..., 1] - X * el_], -1) / max(g, .05), .4, .2, .8)[0] * max(g, .05))
            return [np.minimum(a[0], b[0]) * hr, np.minimum(a[1], b[1]) * hr, stem, np.min(np.stack(lv), 0)]
        sdf = lambda p: pick(parts(p))[0] * .72
        def shade(p, n_):
            _, m = pick(parts(p)); q = head(p); a, b = jaw(q, 1), jaw(q, -1); up = a[0] < b[0]; X, Y, z = (np.where(up, a[i], b[i]) for i in (2, 3, 4)); r = ln(X / 1.05, Y / .8, z / .86); inside = r < 1.0
            base = np.where(up[:, None], rgb(122, 196, 52), rgb(86, 160, 44)); spots = sm(.35, .6, turb(q, 4)); base = mix(base, rgb(196, 60, 150), spots * .85); base = np.where(inside[:, None], mix(rgb(120, 10, 54), rgb(255, 92, 140), sm(.3, 1, r)), base); base = mix(base, rgb(236, 90, 170), sm(.14, .04, np.abs(Y)) * (~inside)); base[m == 1] = rgb(255, 250, 224); base[m == 2] = rgb(74, 138, 40); base[m == 3] = rgb(98, 184, 52); return light(n_, base, .8, 18, .42), 1
        img, hit = render(sdf, shade, n, 1.0, 64); i = finish(img, hit, (18, 34, 12), (150, 255, 80), .35, 2., n); out.append(i)
    save('planta_flora' if len(out) > 1 else f"planta_{os.environ['CUADRO']}", out)

def branch(kind):
    """Rama gruesa con espinas que sale del suelo, se retuerce y se hunde."""
    n = 224; out = []; FR = 14; r = np.random.default_rng(20 + kind); C = np.linspace(0, 1, 13); bend = [.55, -.2][kind]
    path = np.stack([bend * C ** 1.6 + .13 * np.sin(C * 7 + kind), -.9 + 1.66 * C, .16 * np.cos(C * 6)], -1); thorn = [(r.uniform(.12, .92), r.uniform(0, TAU)) for _ in range(15)]; buds = [(.42, .8, 1), (.62, 3.6, 1), (.8, .6, .9), (.97, 1.6, 1.1), (.3, 3.4, .9)]
    for f in range(FR):
        k = f / (FR - 1); top = max(.04, (1 - (1 - min(1, k / .3)) ** 3) * (1 - sm(.76, 1, k) ** 1.4)); at = lambda s: np.array([np.interp(s, C, path[:, j]) for j in range(3)])
        S = np.linspace(0, top, 11); P = [at(s) for s in S]; W = [.17 * (1 - s) ** .7 + .03 for s in (S / max(top, .3))]
        def trunk(p):
            d = np.full(p.shape[:-1], 9.)
            for i in range(10): a, b = P[i], P[i + 1]; ab = b - a; h = np.clip(((p - a) @ ab) / (ab @ ab + 1e-9), 0, 1); d = smin(d, np.linalg.norm(p - a - ab * h[..., None], axis=-1) - (W[i] + (W[i + 1] - W[i]) * h), .03)
            return d
        TH = [(at(s), at(s) + (.17 * (1 - s) + .11) * V(np.cos(a), .45, np.sin(a)), s) for s, a in thorn if s < top]; LF = [(at(s), a, z) for s, a, z in buds if s < top]
        def parts(p):
            th = np.full(p.shape[:-1], 9.); lf = th.copy()
            for a, b, s in TH: ab = b - a; h = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); th = np.minimum(th, np.linalg.norm(p - a - ab * h[..., None], axis=-1) - .05 * (1 - h) - .004)
            for c0, a, z in LF: w = p - c0; c, s = np.cos(a), np.sin(a); X = w[..., 0] * c + w[..., 1] * s * .9; Y = w[..., 1] * c - w[..., 0] * s; lf = np.minimum(lf, leafsdf(np.stack([X - .2, Y, w[..., 2] - .1], -1) / .5, .4, .24, .6)[0] * .5)
            return [trunk(p) - .012 * turb(p, 9), th, lf]
        sdf = lambda p: pick(parts(p))[0] * .75
        def shade(p, n_): _, m = pick(parts(p)); b = np.zeros_like(p) + BARK * (1 + .35 * turb(p * V(1, .35, 1), 12))[:, None]; b = mix(b, rgb(110, 176, 60), sm(.2, .6, turb(p, 4)) * .7); b[m == 1] = rgb(226, 200, 140); b[m == 2] = rgb(126, 208, 60); return light(n_, b, .5, 16, .4), 1
        img, hit = render(sdf, shade, n, 1.0, 56); out.append(finish(img, hit, (30, 18, 10), (160, 240, 80), .3, 2., n))
    save(f'rama_{"ab"[kind]}_flora', out)

def flower():
    """Flor arcoíris que se abre de golpe y suelta polen."""
    n = 192; out = []; FR = 12
    for f in range(FR):
        k = f / (FR - 1); o = sm(0, .45, k); s = (.25 + .75 * o); T = lambda p: rot(p, k * .8, -.95) / s
        def parts(p):
            q = T(p); r = ln(q[..., 0], q[..., 2]); a = np.arctan2(q[..., 2], q[..., 0]); ds = []
            for j, (m, L, lift) in enumerate(((6, .92, .25), (6, .66, .5), (5, .42, .8))):
                g = (a * m / TAU + j * .5) % 1 - .5; w = np.sin(np.pi * np.clip(r / L, 0, 1) ** .75) * .43; up = (lift + (1 - o) * 1.2) * r ** 1.5; ds.append(np.maximum(np.maximum((np.abs(g) - w) * TAU / m * r, r - L), np.abs(q[..., 1] - up * .6 + .4 * g * g) - .03))
            ds.append(ell(q - V(0, .06, 0), (.15, .12, .15))); return [d * s for d in ds]
        sdf = lambda p: pick(parts(p))[0] * .55
        def shade(p, n_): _, m = pick(parts(p)); q = T(p); r = ln(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 2], q[:, 0]) / TAU; b = mix(rainbow(a + .1 * m), V(255, 255, 255), .35 + .4 * (1 - np.clip(r * 1.3, 0, 1))); b[m == 3] = rgb(255, 214, 70); return light(n_, b, .7, 16, .6), 1
        img, hit = render(sdf, shade, n, 1.0, 60); q = np.random.default_rng(3)
        for j in range(16): a, d = q.uniform(0, TAU), q.uniform(.4, .95); img = star4(img, np.cos(a) * d * o, np.sin(a) * d * o * .7 + .25 * k, .1 * (1 - k) + .03, 1 - k, tuple(rainbow(j / 16)))
        img[..., 3] *= 1 - sm(.72, 1, k); out.append(finish(img, hit * (1 - sm(.72, 1, k)) > .5, (60, 30, 60), (255, 200, 240), .5 * (1 - k), max(.6, 1.6 * (1 - k)), n))
    save('flor_flora', out)

def tree():
    """Árbol del mundo: crece desde el suelo, abre la copa y florece."""
    n = 352; out = []; FR = 14; q = np.random.default_rng(31)
    LIMB = [((0, -.95, 0), (0, -.1, 0), .15), ((0, -.35, 0), (-.42, .18, .1), .075), ((0, -.3, 0), (.44, .2, -.05), .075), ((0, -.1, 0), (-.18, .42, -.1), .07), ((0, -.1, 0), (.2, .46, .1), .07), ((0, -.86, 0), (-.42, -.97, .15), .07), ((0, -.86, 0), (.42, -.97, .12), .07), ((0, -.88, 0), (.12, -.98, .4), .06)]
    B = np.array([(-.5, .24, .1), (.52, .26, 0), (-.24, .5, -.05), (.26, .54, .05), (0, .7, 0), (-.68, .06, .05), (.7, .08, .05), (0, .34, .3), (-.32, .3, .3), (.34, .32, .28)]); R = np.array([.27, .27, .29, .28, .25, .19, .19, .25, .22, .22])
    # Cada bola de la copa se llena de ramilletes para que el follaje se vea mullido.
    q2 = np.random.default_rng(7); D = q2.normal(size=(200, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); D[:, 2] = np.abs(D[:, 2]); D[:, 1] += .25; OWN = q2.integers(0, 10, 200); B = np.concatenate([B, B[OWN] + D * R[OWN][:, None] * .96]); R = np.concatenate([R, q2.uniform(.045, .085, 200)]); TINT = np.concatenate([np.zeros(10), q2.uniform(-.25, .3, 200)]); BL = np.concatenate([np.zeros(10), (q2.random(200) < .13) * q2.random(200)])
    # Con CUADRO=n dibuja solo ese; sin él lanza todos a la vez, en procesos aparte, y los une.
    one = os.environ.get('CUADRO')
    if one is None:
        import subprocess
        # De cuatro en cuatro, para no agotar la memoria.
        for g in range(0, FR, 4): [p.wait() for p in [subprocess.Popen([sys.executable, '-I', __file__, OUT, 'arbol'], env={**os.environ, 'CUADRO': str(f)}) for f in range(g, min(FR, g + 4))]]
        P = [f'{OUT}/efectos/arbol_{f}.webp' for f in range(FR)]; save('arbol_flora', [Image.open(p).convert('RGBA') for p in P]); [os.remove(p) for p in P]; return
    for f in [int(one)]:
        k = f / (FR - 1); up = max(.06, 1 - (1 - min(1, k / .45)) ** 2.6); crown = sm(.22, .62, k); own = [None]
        def parts(p):
            w = p.copy(); w[..., 1] = (p[..., 1] + .95) / up - .95; tr = np.full(p.shape[:-1], 9.)
            for a, b, r in LIMB: a, b = np.array(a), np.array(b); ab = b - a; h = np.clip(((w - a) @ ab) / (ab @ ab), 0, 1); tr = smin(tr, np.linalg.norm(w - a - ab * h[..., None], axis=-1) - r * (1.15 - .55 * h), .06)
            C = B * (.35 + .65 * crown) + V(0, (up - 1) * .5, 0); fo = np.full(p.shape[:-1], 9.); who = np.zeros(p.shape[:-1], int)
            for n_b, (c, r) in enumerate(zip(C, R)): d = np.sqrt(((p - c) ** 2).sum(-1)) - r * crown - .001; m = d < fo; fo = np.where(m, d, fo); who = np.where(m, n_b, who)
            own[0] = who; fo = fo - .01 * turb(p, 26); return [tr * min(1, up + .2) - .01 * turb(p, 9), fo if crown > .02 else fo + 9]
        sdf = lambda p: pick(parts(p))[0] * .6
        def shade(p, n_):
            _, m = pick(parts(p)); b = np.zeros_like(p) + BARK * (1 + .4 * turb(p * V(1, .25, 1), 14))[:, None]; g = mix(rgb(44, 128, 40), rgb(182, 238, 86), sm(-.6, 1., .5 * turb(p, 6) + n_[:, 1] + TINT[own[0]] * 1.5)); fl = (BL[own[0]] > 0) * sm(.6, .85, k); g = mix(g, mix(rainbow(BL[own[0]]), V(255, 255, 255), .35), fl); b[m == 1] = g[m == 1]; veins = sm(.12, .02, np.abs(turb(p * V(1, .4, 1), 6))) * (m == 0); return mix(light(n_, b, .35, 14, .44), V(200, 255, 130), veins * .75), 1
        img, hit = render(sdf, shade, n, 1.0, 60, 1.2); out.append(finish(img, hit, (22, 26, 10), (190, 255, 100), .5, 2., n))
    save(f'arbol_{one}', out)

def vine():
    """Tramo de liana con espinas y hojas, que se repite a lo largo; ocho cuadros de vaivén."""
    W_, H_ = 256, 80; S = 2; v, u = np.mgrid[0:H_ * S, 0:W_ * S]; u = (u + .5) / (W_ * S); v = (v + .5) / (H_ * S) * 2 - 1; asp = 2 * W_ / H_; out = []; q = np.random.default_rng(9); TH = [(i / 11 + q.uniform(-.02, .02), q.choice([-1, 1]), q.uniform(.3, .42)) for i in range(11)]; LF = [(.09, 1, .8), (.3, -1, .9), (.5, 1, .95), (.72, -1, .8), (.9, 1, .75)]
    for f in range(8):
        t = f / 8 * TAU; mid = lambda x: .1 * np.sin(2 * TAU * x + t) + .05 * np.sin(3 * TAU * x - t); img = np.zeros(u.shape + (4,))
        def put(img, d, c, r=.05): img = over(img, layer((16, 34, 8), np.clip((.075 - d) * 18, 0, 1), u)); return over(img, layer(c, np.clip(-d * 22 + .5, 0, 1), u))
        for x, s, z in LF:
            y0 = mid(x); dx = ((u - x + .5) % 1 - .5) * asp; dy = (v - y0) * s; a = .75 + .1 * np.sin(t + x * 9); X = dx * np.cos(a) + dy * np.sin(a); Y = dy * np.cos(a) - dx * np.sin(a); k = np.clip(X / z, 0, 1); w = .3 * z * np.sin(np.pi * k ** .75); d = np.maximum(np.abs(Y) - w, np.maximum(-X, X - z)); c = mix(np.broadcast_to(V(62, 150, 40), u.shape + (3,)), V(206, 250, 104), np.clip(.5 + Y / .3, 0, 1)); c = mix(c, V(236, 255, 180), np.exp(-(Y / .02) ** 2)); img = put(img, d, c)
        for x, s, z in TH: y0 = mid(x) + .12 * s; dx = ((u - x + .5) % 1 - .5) * asp; h = (v - y0) * s / z; d = np.maximum(np.abs(dx - .1 * h) - .085 * (1 - h), np.maximum(-h, h - 1) * z); img = put(img, d, mix(np.broadcast_to(V(226, 196, 130), u.shape + (3,)), V(255, 250, 222), np.clip(.5 - dx * 7, 0, 1)))
        for ph in (np.pi, 0):
            y0 = mid(u) + .11 * np.sin(3 * TAU * u + ph + t); r = .125; h = (v - y0) / r; nz = np.sqrt(np.clip(1 - h * h, 0, 1)); l = np.clip(.25 + .75 * (-.6 * h + .6 * nz), 0, 1); st = .5 + .5 * np.sin(18 * TAU * u + h * 2.4 + ph); c = mix(np.broadcast_to(V(40, 74, 22), u.shape + (3,)), V(150, 204, 76) if ph == 0 else V(166, 126, 66), l * (.78 + .22 * st)); img = put(img, np.abs(v - y0) - r, c)
        g = halo(np.concatenate([img] * 3, 1), (150, 240, 70), .5, 5)[:, W_ * S:2 * W_ * S]; out.append(Image.fromarray((np.clip(np.concatenate([np.clip(g[..., :3], 0, 255) / 255, g[..., 3:]], -1), 0, 1) * 255).astype(np.uint8), 'RGBA').resize((W_, H_), Image.LANCZOS))
    save('liana_flora', out)

# --- Astral -------------------------------------------------------------------
def star():
    """Estrella diminuta y densa: cristal de cinco puntas que gira, con dos anillos de órbita."""
    out = []; n = 128; u, v = grid(n)
    for f in range(F):
        t = f / F * TAU; T = lambda p: rot(p, t * .4 if False else f / F * TAU / 1., .25, .2)
        def sdf(p): q = T(p); s = starfish(q[..., 0], q[..., 1], .52, .48); return np.maximum(s + np.abs(q[..., 2]) * .9, np.abs(q[..., 2]) - .3) * .55
        def shade(p, n_): q = T(p); r = ln(q[:, 0], q[:, 1]); return mix(light(n_, mix(rgb(255, 250, 220), rgb(255, 184, 74), np.clip(r * 1.9, 0, 1)), 1, 12, .72), V(255, 255, 255), np.exp(-(r / .16) ** 2)), 1
        img, hit = render(sdf, shade, n); base = np.zeros_like(img)
        for front in (False, True):
            if front: base = over(base, layer((60, 30, 110), nd.gaussian_filter(nd.binary_dilation(hit, iterations=3).astype(float), 1), u)); base = over(base, img)
            for i, (R, ti, c) in enumerate(((.74, .5, VIO), (.88, -.6, GOLD))):
                X, Y = u * np.cos(ti) + v * np.sin(ti), v * np.cos(ti) - u * np.sin(ti); d = np.abs(np.hypot(X, Y / .32) - R); al = np.exp(-(d / .035) ** 2) * ((Y < 0) == front); base = over(base, layer(c, al * (.95 if front else .5), u)); a = t * (1 + i) + i * 2; x, y = np.cos(a) * R, np.sin(a) * R * .32
                if (y < 0) == front: base = over(base, layer((255, 255, 255), np.exp(-(np.hypot(X - x, Y - y) / .05) ** 2) * 1.4, u))
        out.append(down(edge(halo(base, (130, 90, 255), .75, 6), u, v), n))
    save('estrella3d_astral', out)

def hole():
    """Agujero negro: esfera sin luz, disco de acreción en 3D que la rodea y el anillo de luz curvada por encima."""
    n = 256; u, v = grid(n); out = []; FL = .3
    def disk(t, front):
        y = v / FL; r = np.hypot(u, y); a = np.arctan2(y, u); L = np.log(np.maximum(r, .05)); s = .5 + .5 * np.sin(3 * a + 9 * L + 2 * t * TAU); s2 = .5 + .5 * np.sin(5 * a + 17 * L + 3 * t * TAU + 1); al = sm(.36, .44, r) * (1 - sm(.62, .95, r)) * (.35 + .4 * s + .4 * s2 * s) * ((v < 0) == front); h = np.clip((r - .38) / .5, 0, 1)
        c = mix(np.broadcast_to(V(255, 246, 214), u.shape + (3,)), V(255, 170, 90), sm(0, .25, h)); c = mix(c, V(176, 84, 240), sm(.2, .6, h)); c = mix(c, V(60, 40, 170), sm(.55, 1, h)); beam = 1 + .35 * np.cos(a); return layer(np.minimum(255, c * beam[..., None]), al * 1.15, u)
    for f in range(F):
        t = f / F; img = np.zeros(u.shape + (4,)); r = np.hypot(u, v); a = np.arctan2(v, u); img = over(img, layer((70, 40, 190), np.exp(-(r / .6) ** 2) * .5, u)); img = over(img, disk(t, False))
        lens = np.exp(-((r - .335) / .035) ** 2) * (.75 + .25 * np.sin(a * 4 + t * TAU)); img = over(img, layer((255, 196, 130), np.exp(-((r - .35) / .08) ** 2) * .7, u)); img = over(img, layer((4, 0, 14), sm(.335, .315, r), u)); img = over(img, layer((255, 250, 230), lens, u)); img = over(img, disk(t, True))
        q = np.random.default_rng(6)
        for j in range(18):
            k = (q.random() + t * (1 + j % 2)) % 1; b, R = q.uniform(0, TAU) + 3 * k * k + k, .95 - .6 * k; img = star4(img, np.cos(b) * R, np.sin(b) * R * .5, .05 + .05 * (1 - k), np.sin(np.pi * k), (220, 200, 255) if j % 3 else (255, 220, 150))
        out.append(down(edge(halo(img, (110, 70, 255), .4, 8), u, v), n))
    save('agujero_astral', out)

def implosion(name, n, FR, fall):
    """Todo cae al centro, se queda en un punto y estalla en un anillo y una estrella de luz. `fall`: la estrella llega desde arriba."""
    u, v = grid(n); out = []; q = np.random.default_rng(17); A, B, H = q.uniform(0, TAU, 40), q.uniform(.6, 1, 40), q.random(40); IN = .3
    for f in range(FR):
        k = f / (FR - 1); img = np.zeros(u.shape + (4,)); r = np.hypot(u, v); y0 = 0.
        if k < IN:
            p = k / IN
            if not fall:
                R = .84 * (1 - p) ** .8 + .04
                for w, c, a in ((.12, (70, 40, 200), .6), (.045, (180, 140, 255), .95), (.016, (255, 246, 220), 1)): img = over(img, layer(c, np.exp(-((np.hypot(u, v / .8) - R) / w) ** 2) * a, u))
            img = over(img, layer((8, 2, 26), sm(.2 * p + .02, .14 * p, r) * .95, u))
        else:
            p = (k - IN) / (1 - IN); R = .92 * (1 - (1 - p) ** 2.6); fade = 1 - p ** 2.2
            for w, c, a in ((.15, (74, 40, 210), .6), (.07, (170, 110, 255), .85), (.026, (255, 214, 140), 1), (.01, (255, 255, 255), 1)): img = over(img, layer(c, np.exp(-((np.hypot(u, v / .7) - R) / (w * (1.15 - p))) ** 2) * a * fade, u))
            for s, c in ((1, (150, 100, 255)), (.62, (255, 220, 150)), (.36, (255, 255, 255))): L = s * 1.05 * (1 - p) ** 1.3 + .001; img = over(img, layer(c, np.clip(1.2 - (np.sqrt(np.abs(u) / L) + np.sqrt(np.abs(v) / L)) * 1.15, 0, 1) * 1.6 * fade, u)); X, Y = (u + v) * .707, (v - u) * .707; L *= .6; img = over(img, layer(c, np.clip(1.2 - (np.sqrt(np.abs(X) / L) + np.sqrt(np.abs(Y) / L)) * 1.15, 0, 1) * 1.3 * fade, u))
            img = over(img, layer((255, 255, 255), np.exp(-(r / (.34 * (1 - p) ** 1.5 + .01)) ** 2) * fade * 1.3, u))
        for a, b, h in zip(A, B, H):
            s = k / IN; R = b * (1 - s) ** .9 if k < IN else b * (1 - (1 - (k - IN) / (1 - IN)) ** 2); a2 = a + (2.2 * s if k < IN else 2.2 + .4 * k); al = 1 if k < IN else (1 - (k - IN) / (1 - IN)) ** .8
            if not (fall and k < IN): img = star4(img, np.cos(a2) * R, np.sin(a2) * R * .8, .05 + .06 * h, al, (255, 224, 160) if h > .6 else (200, 180, 255))
        out.append(down(edge(halo(img, (110, 70, 255), .45, 7), u, v), n))
    save(name, out)

def planet(kind):
    """Planeta en miniatura con relieve; el primero lleva anillos."""
    out = []; ring = kind == 0; R = .52 if ring else .7
    LOOK = [((120, 84, 210), (255, 190, 120), (240, 226, 255)), ((24, 70, 170), (70, 200, 210), (236, 252, 255)), ((150, 46, 40), (255, 140, 60), (255, 230, 150))][kind]
    for f in range(F):
        T = lambda p: rot(p, f / F * TAU, .3, .35)
        def parts(p):
            q = T(p); d = [np.linalg.norm(p, axis=-1) - R]
            if ring: r = ln(q[..., 0], q[..., 2]); d.append(np.maximum(np.maximum(r - .97, .66 - r), np.abs(q[..., 1]) - .018))
            return d
        sdf = lambda p: pick(parts(p))[0] * .85
        def shade(p, n_):
            _, m = pick(parts(p)); q = T(p) / R; r = ln(q[:, 0], q[:, 2]) * R; band = q[:, 1] * 7 + .8 * turb(q, 3) if ring else 3 * turb(q, 2.4); s = .5 + .5 * np.sin(band); b = mix(np.broadcast_to(V(*LOOK[0]), p.shape), V(*LOOK[1]), sm(.35, .6, s)); b = mix(b, V(*LOOK[2]), sm(.8, .95, s) if not kind == 2 else sm(.1, .0, np.abs(turb(q, 4)))); c = light(n_, b, .55, 20, .3)
            if ring: g = .5 + .5 * np.sin(r * 60); rc = mix(np.broadcast_to(V(150, 110, 230), p.shape), V(255, 226, 170), g); c = np.where((m == 1)[:, None], rc * (.65 + .35 * sm(-.3, .4, q[:, 0] * L[0] + q[:, 1]))[:, None], c)
            return c, 1
        img, hit = render(sdf, shade, N, 1.02); out.append(finish(img, hit, (14, 8, 38), LOOK[1], .55))
    save(f'planeta3d_{"abc"[kind]}_astral', out)

{'pulso': pulse, 'placa_a': lambda: plate(0), 'placa_b': lambda: plate(1), 'esquirla': shard, 'polo': pole, 'bola': ironball, 'prensa': crush,
 'tajo': slash, 'hoja': leaf, 'planta': plant, 'rama_a': lambda: branch(0), 'rama_b': lambda: branch(1), 'flor': flower, 'arbol': tree, 'liana': vine,
 'estrella': star, 'agujero': hole, 'implosion': lambda: implosion('implosion_astral', 192, 13, False), 'impacto': lambda: implosion('golpe_astral', 224, 13, True), 'planeta_a': lambda: planet(0), 'planeta_b': lambda: planet(1), 'planeta_c': lambda: planet(2)}[WHAT]()
print(WHAT, 'listo')
