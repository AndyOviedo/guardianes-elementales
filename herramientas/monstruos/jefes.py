"""Lobo, Coloso, Rey Limo y Caballero, y los pasos intermedios de orco, vampiro y demonio.
   python -I jefes.py <scratch> <proyecto> 1|2     (1: encargos a RIFE en j38.json, 2: hojas)"""
import sys, os
SP, P, FASE = sys.argv[1], sys.argv[2], int(sys.argv[3])
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'generados.py'), encoding='utf8').read(); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(src.split('# limo: salto')[0]); LOAD = load
AN = lambda *a: np.array(a, float)
# --- piezas 3D: corona y cristales
o3 = dict(__name__='o3'); av = sys.argv; sys.argv = ['x', '.', 'nada']
exec(compile(open(P + '/herramientas/efectos/objetos3d.py', encoding='utf8').read().split("if WHAT == 'moneda'")[0], 'objetos3d', 'exec'), o3); sys.argv = av
def crown(tilt=.30, yaw=.0):
    r_, seg, ell, light, mix = (o3[k] for k in ('rot', 'seg', 'ell', 'light', 'mix'))
    def parts(p):
        q = r_(p + AN(0, .18, 0), yaw, tilt); x, y, z = q[..., 0], q[..., 1], q[..., 2]; a = np.arctan2(x, z); r = np.hypot(x, z); wide = .60 + .16 * (y + .2)
        pt = np.abs((a / (2 * np.pi) * 7 + .5) % 1 - .5) * 2; top = .52 - pt * .52
        wall = np.maximum(np.maximum(np.abs(r - wide) - .045, y - top), -.28 - y) * .62
        band = np.minimum.reduce([np.maximum(np.abs(r - wide) - .085, np.abs(y + v) - .035) for v in (.24, .02)]) * .8
        k = np.arange(7) * 2 * np.pi / 7; tips = np.minimum.reduce([np.linalg.norm(q - AN(np.sin(t) * .69, .58, np.cos(t) * .69), axis=-1) - .085 for t in k])
        gems = np.minimum.reduce([ell(q - AN(np.sin(t) * .63, -.11, np.cos(t) * .63), (.085, .075, .085)) for t in k]); velvet = ell(q - AN(0, -.02, 0), (.55, .34, .55))
        return np.stack([np.minimum(wall, band), tips, gems, velvet])
    def shade(p, n):
        i = parts(p).argmin(0); c = np.zeros(p.shape)
        for k, (b, s) in enumerate([(AN(255, 190, 52), .95), (AN(235, 30, 66), 1), (AN(60, 190, 255), 1), (AN(150, 20, 62), .15)]): m = i == k; c[m] = light(n[m], np.broadcast_to(b, (m.sum(), 3)), s, 22, .4)
        return c, 1.
    im, hit = o3['render'](lambda p: parts(p).min(0) * .9, shade, 160, 1.0, 60); return o3['finish'](im, hit, (58, 26, 12), None, 0, 2.6, 160)
def crystals(seed, n=9, spread=1.35, S=260):
    """Racimo de amatistas en abanico: la base queda en el centro."""
    rg = np.random.default_rng(seed); K = []
    for i in range(n):
        a = (i / (n - 1) * 2 - 1) * spread + rg.uniform(-.07, .07); l = .92 - .30 * abs(i / (n - 1) * 2 - 1) - (.24 if i % 2 else 0); d = AN(np.sin(a), np.cos(a), rg.uniform(-.1, .35)); d /= np.linalg.norm(d); K.append((d, l, .115 - .025 * (i % 2)))
    def one(p, d, l, w):
        u = np.cross(d, AN(0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(d, u); y, x, z = p @ d, np.abs(p @ u), np.abs(p @ v); hexa = np.maximum(x * .866 + z * .5, z); t = np.clip((l - y) / (w * 2.4), 0, 1)
        return np.maximum(np.maximum(hexa - w * t, -y - .1), y - l) * .62
    def sdf(p): return np.min(np.stack([one(p, *k) for k in K]), 0)
    def shade(p, n):
        r = np.linalg.norm(p[..., :2], axis=-1); b = o3['mix'](AN(96, 26, 190), AN(206, 120, 255), np.clip(r * 1.1 - .1 + .35 * np.sin(n[..., 0] * 5), 0, 1)); c = o3['light'](n, b, 1, 16, .5); return c + (AN(255, 226, 255) - c) * (np.clip(n[..., 0] * -.7 + n[..., 1] * .4, 0, 1) ** 6 * .6)[..., None], 1.
    im, hit = o3['render'](sdf, shade, S, 1.0, 70); return o3['finish'](im, hit, (34, 10, 62), (170, 70, 255), .35, 2.4, S)
def hsv(a):
    v = a.max(-1); m = a.min(-1); d = np.maximum(v - m, 1e-6); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(v == r, ((g - b) / d) % 6, np.where(v == g, (b - r) / d + 2, (r - g) / d + 4)) * 60; return h, np.where(v > 0, (v - m) / np.maximum(v, 1e-6), 0), v
def torgb(h, s, v):
    k = lambda n: (n + h / 60) % 6; f = lambda n: v - v * s * np.clip(np.minimum(k(n), 4 - k(n)), 0, 1); return np.dstack([f(5), f(3), f(1)])
def recolor(im, how):
    a = im.astype(float); h, s, v = hsv(a[..., :3]); L = a[..., :3] @ AN(.3, .59, .11)
    if how == 'coloso':
        moss = (h > 48) & (h < 130) & (s > .28); fire = (h >= 18) & (h <= 52) & (s > .55) & (v > 150)
        stone = np.dstack([L * .74 + 4, L * .64 + 2, L * 1.02 + 16]); vein = torgb(np.full(h.shape, 276.), np.clip(s * 1.05, 0, .82), np.clip(v * 1.25 + 14, 0, 255)); glow = torgb(np.full(h.shape, 296.), np.clip(s * .85, 0, .9), np.clip(v * 1.05, 0, 255)); hot = fire & (L > 205)
        k = nd.gaussian_filter(moss.astype(float), .8)[..., None]; o = stone * (1 - k) + vein * k; o[fire] = glow[fire]; o[hot] = (255, 226, 255)
    else:
        blue = (h > 180) & (h < 244) & (s > .12); t = np.clip((v - 60) / 195, 0, 1); green = torgb(158 - 16 * t, np.clip(s * .98, 0, 1), np.clip(v * .98, 0, 255)); k = nd.gaussian_filter(blue.astype(float), .7)[..., None]; o = a[..., :3] * (1 - k) + green * k
    a[..., :3] = o; return a.clip(0, 255).astype(np.uint8)
def under(im, dec, x, y, z=1., ang=0, over=False):
    d = dec.resize((round(dec.width * z), round(dec.height * z)), Image.LANCZOS).rotate(ang, Image.BICUBIC, expand=True); o = Image.new('RGBA', im.size); g = Image.new('RGBA', im.size); g.paste(d, (round(x - d.width / 2), round(y - d.height / 2))); a, b = (im, g) if over else (g, im); o.alpha_composite(a); o.alpha_composite(b); return o
R = {}
if FASE == 2 or True:
    # Lobo: galope con las cuatro patas; el humo del fondo pasa a lila.
    im = np.load(f'{SP}/canva31/lobo.npy').astype(float); r, g, b = im[..., 0], im[..., 1], im[..., 2]; lum = im[..., :3] @ AN(.3, .59, .11); eye = (r > 84) & (b < r - 9) & (lum > 78); sm_ = (g >= b - 5) & ~nd.binary_dilation(eye) & (im[..., 3] > 0); sf = nd.gaussian_filter(sm_.astype(float), 1.)[..., None]; im[..., :3] = im[..., :3] * (1 - sf) + np.dstack([lum * .80 + 22 * (lum > 60) + 6, lum * .62 + 8 * (lum > 60), lum * .95 + 40 * (lum > 60) + 14]) * sf; im[..., 3] *= 1 - .30 * sf[..., 0]
    # Ojos encendidos: el amarillo que dejó el recorte vuelve a violeta.
    e = nd.binary_dilation(eye) & (lum > 60) & (im[..., 3] > 200); im[e, :3] = np.stack([np.minimum(255, lum[e] * 1.1 + 40), lum[e] * .75, np.full(e.sum(), 255.)], -1); c = cells(im.clip(0, 255).astype(np.uint8), 6, 5)
    ground = {0: 389, 1: 756, 2: 1083, 3: 1430, 4: 1758}
    def W_(r_, j, lift=1., ax=None):
        q, x0, y0, x1, y1 = c[(r_, j)]; m = q[..., 3] > 120; ax = nd.center_of_mass(m)[1] if ax is None else ax; return put(c, (r_, j), ax, (ground[r_] - y1) * lift)
    A, B = W_(0, 0), W_(0, 1); U, D = W_(1, 0), W_(1, 1)
    R['lobo'] = dict(z=.52, escala=1.5, fps=dict(caminar=17, atacar=12, herido=9, morir=11), caminar_abajo=cyc([A, B, mir(A), mir(B)], 'lo_d'), caminar_arriba=cyc([U, D, mir(U), mir(D)], 'lo_u'), caminar=cyc([W_(2, j, .6) for j in (0, 1, 2, 3, 5)], 'lo_r'),
        atacar=[W_(3, 0), W_(3, 0), W_(3, 1), W_(3, 2, .8), W_(3, 2, .5), W_(3, 3)], herido=[W_(3, 4), W_(3, 5)], morir=[W_(4, 0), W_(4, 1), W_(4, 2), W_(4, 3), W_(4, 3), W_(4, 4), fade(W_(4, 4), .7), fade(W_(4, 4), .35)])
    # Coloso: el gólem en obsidiana, con amatistas en la espalda.
    c = {k: (recolor(v[0], 'coloso'),) + v[1:] for k, v in LOAD('golem').items()}; g = [c[(q, 0)][0] for q in range(3)]; big, back = crystals(3), crystals(8, 7, 1.15)
    def on(im, x, y, ang=0, z=1., over=False): return under(im, back if over else big, x, y, z, ang, over)
    X = lambda x, box, ax: AX - ax + (x / .41813 - box[1])
    def Yy(y, box): return AY - (box[4] - box[2]) + (y / .41813 - box[2])
    A = frame(Image.fromarray(pad(g[0])), 155, g[0].shape[0]); B = twin(g[0], 155, g[0].shape[0], [(101, 186), (101, 254), (84, 258), (84, 310), (206, 310), (206, 186)], 146); q = c[(0, 0)]; x, y = X(80, q, 155), Yy(60, q); A, B = on(A, x, y, 0, 1.12), on(B, x, y, 0, 1.12)
    U = frame(Image.fromarray(pad(g[1])), 155, g[1].shape[0]); V_ = twin(g[1], 155, g[1].shape[0], [(104, 172), (104, 300), (212, 300), (212, 172)], 157); q = c[(1, 0)]; x, y = X(82, q, 155), Yy(214, q); U, V_ = on(U, x, y, 0, .92, True), on(V_, x, y, 0, .92, True)
    def gait(a, b_, n, ang, up): xs = cyc([a, b_], n, (.25, .5, .75)); return [tilt(f, ang * np.cos(2 * np.pi * i / len(xs)), up * abs(np.sin(2 * np.pi * i / len(xs)))) for i, f in enumerate(xs)]
    S = g[2]; side = stride(S, 128, S.shape[0], [(8, 236), (88, 236), (120, 262), (120, 300), (8, 300)], [(112, 190), (178, 190), (200, 212), (200, 238), (242, 242), (242, 300), (124, 300), (120, 255), (104, 215)], 212, 196, 78, 72, 5, 16, 12); q = c[(2, 0)]
    side = [on(f, X(62, q, 128), Yy(357, q) - 5 * abs(np.sin(2 * np.pi * i / 12)) * -1, 34, .95) for i, f in enumerate(side)]
    HEAD = {(3, 0): (76, 520, 22), (3, 1): (246, 517, 22), (3, 2): (388, 530, 24), (3, 3): (548, 524, 20), (3, 4): (722, 512, -14), (3, 5): (858, 512, 14), (4, 0): (78, 650, 8), (4, 1): (246, 676, 26), (4, 2): (392, 652, 20), (4, 3): (546, 676, 24), (4, 4): (700, 700, 26)}
    def G(j, r_=3, ax=None, dy=0):
        q = c[(r_, j)]; ax_ = (q[3] - q[1]) / 2 if ax is None else ax; f = put(c, (r_, j), ax_)
        if (r_, j) not in HEAD: return f
        x, y, an = HEAD[(r_, j)]; return on(f, X(x, q, ax_), Yy(y, q), an, .9 if r_ == 3 or j < 2 else .7)
    R['coloso'] = dict(z=.62, escala=1.62, fps=dict(caminar=11, atacar=10, herido=9, morir=11), caminar_abajo=gait(A, B, 'co_d', 1.6, 4), caminar_arriba=gait(U, V_, 'co_u', 1.6, 4), caminar=side,
        atacar=[G(0, ax=118), G(1, ax=118), G(3, ax=112), G(2, ax=172), G(2, ax=172)], herido=[G(4, ax=184), mir(G(5, ax=150))], morir=[G(0, 4, 155), G(1, 4, 140), G(2, 4, 150), G(3, 4, 155), G(4, 4, 155), G(5, 4), fade(G(5, 4), .55)])
    # Rey Limo: gelatina esmeralda con corona, que va con la cabeza en cada salto.
    c = {k: (recolor(v[0], 'limo'),) + v[1:] for k, v in LOAD('limo').items()}; hop = [0, 4, 20, 34, 16, 0]; CR = crown()
    def L_(r_, j, dy=0, size=.62, ang=None, sink=.16):
        f = put(c, (r_, j), dy=dy); m = np.asarray(f)[..., 3] > 150; w = m.sum(1); wide = w[w > 0].max(); lab, k = nd.label(m); body = lab == 1 + np.argmax(nd.sum(m, lab, range(1, k + 1))); w = body.sum(1); cw = min(150, max(84, wide * size)); ys = np.where(w > cw * .74)[0]; y = ys[0]; xs = np.where(body[y])[0]; x = (xs[0] + xs[-1]) / 2
        if ang is None: y2 = min(ys[-1], y + 40); xb = np.where(body[y2])[0]; ang = float(np.clip((x - (xb[0] + xb[-1]) / 2) * -.5, -20, 20))
        z = cw * 1.18 / 160; return under(f, CR, x, y - cw * (.30 - sink), z, ang, True)
    ground_crown = lambda f, x, y, a, z=.8: under(f, CR, x, y, z, a, True)
    R['rey_limo'] = dict(z=.66, escala=1.46, fps=dict(caminar=17, atacar=12, herido=9, morir=14), caminar_abajo=squish([L_(0, j, hop[j]) for j in range(6)]), caminar_arriba=squish([L_(1, j, hop[j]) for j in range(6)]), caminar=squish([L_(2, j, hop[j]) for j in range(6)]),
        atacar=[L_(3, 0), L_(3, 0), L_(3, 1), L_(3, 2), L_(3, 2), L_(3, 3)], herido=[mir(L_(3, 4, 8)), mir(L_(3, 5))], morir=[L_(4, 0), L_(4, 1), ground_crown(put(c, (4, 2)), AX, AY - 150, -14), ground_crown(put(c, (4, 3)), AX + 14, AY - 96, 18), ground_crown(put(c, (4, 4)), AX + 20, AY - 46, 32), ground_crown(put(c, (4, 4)), AX + 20, AY - 46, 32), fade(ground_crown(put(c, (4, 4)), AX + 20, AY - 46, 32), .5)])
    if FASE == 2:
        def K(n): im = Image.open(f'{SP}/cab/{n}.png').convert('RGBA'); o = Image.new('RGBA', (W, H)); im = im.resize((400, 400), Image.LANCZOS); o.paste(im, (AX - 200, AY - 341)); return o
        R['caballero_maldito'] = dict(z=.66, escala=1.75, fps=dict(caminar=13, atacar=11, herido=9, morir=11), caminar_abajo=[K(f'abajo_{i}') for i in range(10)], caminar_arriba=[K(f'arriba_{i}') for i in range(10)], caminar=[K(f'lado_{i}') for i in range(10)], atacar=[K(f'golpe_{i}') for i in range(7)], herido=[K('herido_0'), K('herido_1')], morir=[K(f'morir_{i}') for i in range(8)])
# Orco, vampiro y demonio: las mismas poses, con otra en medio.
for n in ('orco', 'vampiro', 'demonio'):
    d = f'{P}/assets/jefes/{n}'; bak = f'{SP}/jefes_antes/{n}'; os.makedirs(bak, exist_ok=True)
    if not os.path.exists(bak + '/hoja.webp'):
        for f in ('hoja.webp', 'sprite.json'): open(f'{bak}/{f}', 'wb').write(open(f'{d}/{f}', 'rb').read())
    J = json.load(open(bak + '/sprite.json', encoding='utf8')); w, h = J['ancho'], J['alto']; sh = Image.open(bak + '/hoja.webp').convert('RGBA'); cols = sh.width // w; cell = lambda i: sh.crop((i % cols * w, i // cols * h, (i % cols + 1) * w, (i // cols + 1) * h)); fr, an, raw = [], {}, {}
    def add(k, f):
        if k not in raw: raw[k] = len(fr); fr.append(f)
        return raw[k]
    for a, idx in J['animaciones'].items():
        loop = a.startswith('caminar'); an[a] = []
        for t, i in enumerate(idx):
            an[a].append(add(i, cell(i))); nx = idx[(t + 1) % len(idx)]
            if (t + 1 == len(idx) and not loop) or nx == i or a.startswith('morir') and t >= 1: continue
            nm = f'{n[:2]}j_{i}_{nx}'
            if FASE == 1: ask(cell(i), cell(nx), [.5], nm)
            else: an[a].append(add(nm, Image.open(f'{OUTR}/{nm}_0.png').convert('RGBA').crop((0, 0, w, h))))
    if FASE == 2:
        cols = min(8, 2048 // w); o = Image.new('RGBA', (w * cols, h * -(-len(fr) // cols))); [o.paste(f, (i % cols * w, i // cols * h)) for i, f in enumerate(fr)]; o.save(d + '/hoja.webp', quality=90, method=5); J['animaciones'] = an
        for k in J['fps']: J['fps'][k] = round(J['fps'][k] * (1.7 if k != 'morir' else 1)); 
        json.dump(J, open(d + '/sprite.json', 'w'), indent=1); print(n, len(fr), o.size)
if FASE == 1: json.dump(jobs, open(SP + '/rife/j38.json', 'w')); print(len(jobs))
tail = src.split('prev=[]')[1].replace("d=f'{P}/assets/monstruos/{n}'", "d=f'{P}/assets/'+('monstruos/' if n=='lobo' else 'jefes/')+n")
if FASE == 1:
    for n, s in R.items():
        pr = Image.new('RGB', (12 * 150, 6 * 136), (84, 110, 84))
        for y, a in enumerate(['caminar_abajo', 'caminar_arriba', 'caminar', 'atacar', 'herido', 'morir']):
            for x, f in enumerate(s[a][:12]): t = f.resize((150, 136)); pr.paste(t, (x * 150, y * 136), t)
        pr.save(f'{SP}/canva31/p1_{n}.jpg', quality=88)
else: prev = []; exec(tail)
