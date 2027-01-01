"""Piezas del bosque enfermo: nido de huevos, capullos, seta luminosa, hilo de seda, telaraña, zarza y árboles enfermos.
   PYLIB=<librerías> python -I bosque3d.py <assets> <pieza>"""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
# Se aprovecha el motor de `objetos3d.py`, sin su orden final de dibujar.
WHAT = sys.argv[2]
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'objetos3d.py'), encoding='utf8').read().split("\nif WHAT == 'moneda'")[0])
import json
from PIL import ImageFilter, ImageEnhance
SEDA = rgb(232, 230, 244)
def hilos(p, n=9, k=1.):
    """Vueltas de seda alrededor de un bulto: 1 en el hilo, 0 entre hilos."""
    a = np.arctan2(p[..., 0], p[..., 2]); o = 0
    for i in range(n): o = np.maximum(o, np.exp(-((np.sin(p[..., 1] * (7 + i * 1.7) * k + a * (1 if i % 2 else -1) * (1 + i % 3) + i * 2.1)) / .16) ** 2) * (.6 + .4 * ((i * 7) % 5) / 4))
    return o
def recorta(f):
    b = f.getbbox(); return f.crop(b)

def nido():
    """Racimo de huevos que late, con telas; al recibir un golpe se encoge y al morir se abre."""
    r = np.random.default_rng(5); huevos = [((0, -.16, 0), .42), ((-.42, -.34, .1), .3), ((.42, -.32, .08), .31), ((-.2, -.42, .42), .27), ((.24, -.44, .4), .26), ((-.16, .26, .02), .27), ((.2, .2, .1), .24), ((-.58, -.54, .3), .17), ((.6, -.54, .28), .18), ((.02, .52, 0), .15)]
    def cuadro(f, n, golpe=0., muerte=0.):
        late = np.sin(f / n * 2 * np.pi)
        def d_all(p):
            q = rot(p, 0, .34); ds = []
            for i, (c, s) in enumerate(huevos):
                s2 = s * (1 + .045 * np.sin(f / n * 2 * np.pi + i * 1.1)) * (1 - .1 * golpe) * (1 - muerte * (.35 + .5 * ((i * 3) % 4) / 3)); c2 = np.array(c) * (1 + muerte * .5) - np.array([0, muerte * .3, 0])
                ds.append(ell(q - c2, (s2, s2 * 1.16, s2)))
            return np.stack(ds)
        suelo = lambda p: ell(rot(p, 0, .34) - np.array([0, -.72, .1]), (.82, .12, .6))
        def sdf(p):
            ds = d_all(p); m = ds[0]
            for k in ds[1:]: h = np.clip(.5 + .5 * (k - m) / .05, 0, 1); m = k + (m - k) * h - .05 * h * (1 - h)
            s = suelo(p); h = np.clip(.5 + .5 * (s - m) / .16, 0, 1); return s + (m - s) * h - .16 * h * (1 - h) + turb(p * 5) * .006
        def shade(p, n_):
            q = rot(p, 0, .34); ds = d_all(p); i = ds.argmin(0); alto = np.clip((q[..., 1] + .7) / 1.2, 0, 1)
            fuera = suelo(p) < ds.min(0)
            base = mix(rgb(126, 64, 150), rgb(214, 148, 226), alto); borde = np.sort(ds, 0); junta = np.exp(-((borde[1] - borde[0]) / .05) ** 2)
            base = base * (1 - .5 * junta)[..., None]
            # Algo se mueve dentro: la luz atraviesa la cáscara y deja ver una sombra.
            cen = np.array([huevos[k][0] for k in range(len(huevos))])[i]; rad = np.array([h[1] for h in huevos])[i]; d = np.hypot(q[..., 0] - cen[..., 0] - .02 * late, q[..., 1] - cen[..., 1]) / rad
            dentro = np.exp(-(d / .6) ** 2); base = base + rgb(255, 120, 190) * (dentro * (.38 + .2 * late))[..., None]; base = base * (1 - .62 * np.exp(-((d - .1) / .22) ** 2))[..., None]
            c = light(n_, base.clip(0, 255), .85, 34, .42); t = hilos(q, 6, .8) * (.35 + .5 * turb(q * 2.2 + 4).clip(0, 1)); t = np.where(fuera, .55 + .45 * hilos(q, 9, 1.6), t)
            return mix(c, light(n_, np.broadcast_to(SEDA, c.shape), .3, 20, .5), np.clip(t, 0, .95)), np.full(len(p), 1. - muerte ** 3)
        o, hit = render(sdf, shade, 176, 1.02)
        return finish(o, hit, (34, 12, 44), (214, 96, 220), .42, 2.2, 176)
    vivos = [cuadro(i, 12) for i in range(12)]; golpe = [cuadro(0, 12, 1.), cuadro(3, 12, .6)]; fin = [cuadro(0, 12, 0, k) for k in np.linspace(.08, .97, 8)]
    todo = vivos + golpe + fin; w = 176; cols = 8; filas = -(-len(todo) // cols); h = Image.new('RGBA', (w * cols, w * filas))
    for i, f in enumerate(todo): h.paste(f, ((i % cols) * w, (i // cols) * w))
    os.makedirs(f'{OUT}/monstruos/nido', exist_ok=True); h.save(f'{OUT}/monstruos/nido/hoja.webp', quality=92, method=6)
    json.dump({'pixel': False, 'ancho': w, 'alto': w, 'pie': 158, 'escala': 1.15, 'fps': {'caminar': 9, 'atacar': 9, 'herido': 8, 'morir': 14}, 'animaciones': {'caminar': list(range(12)), 'atacar': list(range(12)), 'herido': [12, 13], 'morir': list(range(14, 22))}}, open(f'{OUT}/monstruos/nido/sprite.json', 'w'))

def capullo():
    """Alguien envuelto en seda, de pie; asoma un mechón."""
    for n, giro in (('capullo', .3), ('capullo_b', -.5)):
        cuerpo = lambda q: np.minimum(ell(q - np.array([0, -.12, 0]), (.36, .7, .33)), ell(q - np.array([.02, .46, .02]), (.26, .3, .26)))
        def sdf(p): q = rot(p, giro, .2, .06 * np.sign(giro)); return cuerpo(q) - hilos(q, 9, 1.3) * .016 + turb(q * 3) * .01
        def shade(p, n_):
            q = rot(p, giro, .2, .06 * np.sign(giro)); t = hilos(q, 9, 1.3); base = mix(rgb(150, 142, 178), rgb(240, 238, 250), t * .75 + .25 * np.clip(turb(q * 2), 0, 1)); return light(n_, base, .35, 18, .42), np.ones(len(p))
        o, hit = render(sdf, shade, 224, 1.06); recorta(finish(o, hit, (40, 34, 62), (190, 180, 240), .25, 2., 224)).save(f'{OUT}/historia/{n}.webp', quality=94, method=6)

def seta():
    """Setas grandes que alumbran."""
    for n, col, luz, semilla in (('seta_luz', rgb(40, 168, 176), rgb(150, 255, 236), 1), ('seta_luz_b', rgb(122, 84, 200), rgb(222, 190, 255), 2)):
        r = np.random.default_rng(semilla); pies = [((-.06, 0), 1.), ((.46, .16), .56), ((-.5, .2), .44)] if semilla == 1 else [((.1, 0), .92), ((-.44, .12), .62), ((.56, .22), .36)]
        def partes(p):
            q = rot(p, .2, .26); ds, tipo = [], []
            for (x, z), s in pies:
                y0 = -.82; a = q - np.array([x, 0, z]); ta = y0 + 1.15 * s
                tallo = seg(a, (0, y0, 0), (.05 * s, ta, 0), .085 * s + .03 * s * np.clip((-.4 - a[..., 1]), 0, 1))
                s2 = .46 * s; b = a - np.array([.05 * s, ta, 0]); gorro = np.maximum(ell(b, (s2, s2 * .78, s2)), -(b[..., 1] + .05 * s)); hueco = ell(b + np.array([0, .1 * s, 0]), (s2 * .86, s2 * .3, s2 * .86)); gorro = np.maximum(gorro, -hueco)
                ds += [tallo, gorro]; tipo += [0, 1]
            return np.stack(ds), q
        sdf = lambda p: partes(p)[0].min(0)
        def shade(p, n_):
            ds, q = partes(p); i = ds.argmin(0); gorro = i % 2 == 1; b = np.array([[x, -.82 + 1.15 * s, z] for (x, z), s in pies])[i // 2]; s = np.array([k for _, k in pies])[i // 2]; d = (q - b) / s[..., None]
            base = np.where(gorro[..., None], mix(col, col * .55 + luz * .45, np.clip(d[..., 1] * 1.6 + .2, 0, 1)), mix(rgb(196, 190, 176), rgb(236, 240, 222), np.clip(d[..., 1] + .8, 0, 1)))
            m = np.zeros(len(p))
            for k in range(11): v = r0[k]; m = np.maximum(m, sm(.985 - .012 * (k % 3), .995 - .008 * (k % 3), (d / (np.linalg.norm(d * np.array([1, 1.28, 1]), axis=-1, keepdims=True) + 1e-6) * np.array([1, 1.28, 1])) @ v))
            base = mix(base, luz, m * gorro); lam = gorro & (n_[..., 1] < -.25); c = light(n_, base, .5, 24, .46); ang = np.arctan2(d[..., 0], d[..., 2]); c = np.where(lam[..., None], mix(luz * .55, luz, .5 + .5 * np.sin(ang * 34)), c)
            return c + luz * (m * gorro * .25)[..., None], np.ones(len(p))
        r0 = r.normal(size=(11, 3)); r0[:, 1] = np.abs(r0[:, 1]) + .3; r0[:, 2] = np.abs(r0[:, 2]); r0 /= np.linalg.norm(r0, axis=1, keepdims=True)
        o, hit = render(sdf, shade, 240, 1.06, 60); recorta(finish(o, hit, (20, 26, 48), luz, .5, 2., 240)).save(f'{OUT}/historia/{n}.webp', quality=94, method=6)

def hilo():
    """Cordón de seda con gotas, que se repite a lo largo. Tenso brilla; flojo es casi transparente."""
    W, H, K = 512, 40, 3; y, x = np.mgrid[0:H * K, 0:W * K] / K; o = np.zeros((H * K, W * K, 4)); c = H / 2
    for i in range(5):
        f = i / 5 * 2 * np.pi; yy = c + np.sin(x / W * 2 * np.pi * 6 + f) * 4.2; z = np.cos(x / W * 2 * np.pi * 6 + f); d = np.abs(y - yy) / (1.5 + .35 * z); a = np.clip(1.4 - d, 0, 1) * (.55 + .45 * (z > -.2)); l = np.clip(.72 + .3 * z - .22 * (y - yy) / 1.6, .3, 1.15); q = np.dstack([SEDA[0] * l, SEDA[1] * l, np.minimum(255, 255 * l), a]); o = over(o, q)
    for i in range(7):
        cx = 36 + i * 73.1; r = 3.4 + (i * 5 % 4); cy = c + 3 + r * .4; dx = np.minimum(np.abs(x - cx), W - np.abs(x - cx)); sx = x - cx; d = np.hypot(dx, y - cy) / r; a = np.clip((1 - d) * r, 0, 1); b = np.exp(-(np.hypot(sx + r * .35, y - cy + r * .4) / (r * .28)) ** 2); col = np.dstack([150 + 90 * d + 120 * b, 200 + 40 * d + 90 * b, 255 * np.ones_like(d)]).clip(0, 255); o = over(o, np.dstack([col, a * .92]))
    o[..., 3] *= 255; im = Image.fromarray(o.clip(0, 255).astype('uint8')).resize((W, H), Image.LANCZOS); im.save(f'{OUT}/efectos/hilo_seda.webp', quality=92, method=6)

def tela():
    """Telaraña con hilos que ceden por su peso y gotas de rocío."""
    N, K = 360, 2; M = N * K; r = np.random.default_rng(3); im = Image.new('RGBA', (M, M)); from PIL import ImageDraw; d = ImageDraw.Draw(im); cx, cy = M * .48, M * .46; an = np.sort(np.linspace(0, 2 * np.pi, 15)[:-1] + r.uniform(-.1, .1, 14)); R = r.uniform(.4, .5, 14) * M
    P = lambda a, q: (cx + np.cos(a) * q, cy + np.sin(a) * q)
    for a, q in zip(an, R): d.line([P(a, 0), P(a, q)], fill=(236, 236, 250, 215), width=3)
    for v in np.linspace(.1, .94, 12):
        for i in range(14):
            a0, a1 = an[i], an[(i + 1) % 14] + (2 * np.pi if i == 13 else 0); q0, q1 = R[i] * v, R[(i + 1) % 14] * v; pts = []
            for k in np.linspace(0, 1, 9): a = a0 + (a1 - a0) * k; q = (q0 + (q1 - q0) * k) * (1 - .13 * np.sin(k * np.pi)); pts.append(P(a, q))
            d.line(pts, fill=(228, 230, 250, 190), width=2)
            if r.random() < .3: x, y = pts[4]; s = r.uniform(2, 5); d.ellipse([x - s, y - s, x + s, y + s], fill=(190, 226, 255, 240)); d.ellipse([x - s * .5, y - s * .6, x, y - s * .1], fill=(255, 255, 255, 255))
    b = im.filter(ImageFilter.GaussianBlur(5)); q = np.asarray(b).astype(float); q[..., :3] = (170, 160, 240); q[..., 3] *= .8; f = Image.alpha_composite(Image.fromarray(q.astype('uint8')), im).resize((N, N), Image.LANCZOS); recorta(f).save(f'{OUT}/historia/telarana.webp', quality=92, method=6)

def enfermos():
    """Los mismos árboles, resecos por tanto sol: copa ocre y violeta, savia que brilla en las grietas."""
    import colorsys
    for n in ('v_sagrado', 'v_sagrado_b', 'mangle'):
        a = np.asarray(Image.open(f'{OUT}/historia/{n}.webp').convert('RGBA')).astype(float); c = a[..., :3] / 255; mx, mn = c.max(-1), c.min(-1); hoja = ((c[..., 1] >= c[..., 0] * 1.02) & (mx - mn > .05)).astype(float); hoja = nd.gaussian_filter(hoja, 1.)
        y = np.linspace(0, 1, a.shape[0])[:, None]; l = mx; m = nd.gaussian_filter(np.random.default_rng(4).random(l.shape), 16); m = (m - m.min()) / (m.max() - m.min())
        seca = mix(rgb(.30, .17, .30), rgb(.93, .66, .36), np.clip(l * 1.25 - .1 + (m - .5) * .5, 0, 1)); seca = mix(seca, rgb(.62, .36, .62) * (.5 + l[..., None]), np.clip((m - .55) * 3, 0, .8))
        tronco = mix(c, np.stack([l * .78, l * .66, l * .72], -1), np.full(l.shape, .7)); o = mix(tronco, seca, hoja)
        a[..., :3] = (o * 255).clip(0, 255); Image.fromarray(a.astype('uint8')).save(f'{OUT}/historia/{n}_seco.webp', quality=94, method=6)

def zarza():
    """Maraña de raíces con espinas que cierra el paso."""
    fr = lambda n, i: Image.open(f'{OUT}/efectos/{n}.webp').convert('RGBA').crop((i * 288, 0, i * 288 + 288, 288))
    for nombre, lista in (('zarza', [('rama_a_flora', 7, 40, 0, 1., 0), ('rama_b_flora', 7, 190, 4, 1., 1), ('rama_b_flora', 6, 110, -6, 1.08, 0), ('rama_a_flora', 6, 250, 20, .84, 1), ('rama_a_flora', 5, -10, 30, .8, 1)]), ('zarza_b', [('rama_b_flora', 7, 20, 0, 1.05, 0), ('rama_a_flora', 7, 120, 12, .92, 1)])):
        o = Image.new('RGBA', (560, 360))
        for n, i, x, y, k, f in lista:
            q = fr(n, i); q = q.transpose(Image.FLIP_LEFT_RIGHT) if f else q; q = q.resize((int(288 * k),) * 2, Image.LANCZOS); t = np.asarray(q).astype(float); l = t[..., :3].max(-1, keepdims=True); t[..., :3] = t[..., :3] * .72 + l * np.array([.3, .16, .26]); o.alpha_composite(Image.fromarray(t.clip(0, 255).astype('uint8')), (max(0, x), 350 - q.height + min(0, y) if y < 0 else max(0, 350 - q.height - 8 + min(8, y))))
        recorta(o).save(f'{OUT}/historia/{nombre}.webp', quality=94, method=6)
{'nido': nido, 'capullo': capullo, 'seta': seta, 'hilo': hilo, 'tela': tela, 'enfermos': enfermos, 'zarza': zarza}[WHAT]()
