"""Interfaz provisional de Agua, Viento, Tierra y Tiempo, a partir de la de los demás: equipo, marcos, barras, botones, iconos y retratos.
Uso: PYLIB=<PIL, numpy, scipy> python -I cuatro.py assets laminas_originales/personajes4 [equipo|barras|cartas|retratos]"""
import os, sys
sys.path[:0] = [os.environ['PYLIB']]
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
A, L = sys.argv[1], sys.argv[2]; WHAT = sys.argv[3:] or ['equipo', 'barras', 'cartas', 'retratos']
NEW = ['agua', 'viento', 'tierra', 'tiempo']; RANKS = ['normal', 'raro', 'epico', 'legendario', 'unico', 'divino']; OLD = ['fuego', 'hielo', 'luz', 'oscuridad', 'rayo']
SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos', 'anillo', 'brazalete']
load = lambda p: Image.open(f'{A}/{p}').convert('RGBA'); arr = lambda im: np.asarray(im).astype(float)
def img(a): return Image.fromarray(np.clip(a, 0, 255).round().astype('uint8'), 'RGBA')
def save(im, p): os.makedirs(os.path.dirname(f'{A}/{p}'), exist_ok=True); im.save(f'{A}/{p}', quality=90, method=6)
def tone(a, stops, keep=.0):
    """Vuelve a colorear según la luz: de oscuro a claro. `keep` conserva parte del color original."""
    lum = (a[..., :3] @ np.array([.3, .55, .15])) / 255; hi = a[..., :3].max(-1) / 255; v = np.clip(.5 * lum + .5 * hi, 0, 1); st = np.array(stops, float); p = v * (len(st) - 1.001); i = p.astype(int)
    c = st[i] + (st[np.minimum(i + 1, len(st) - 1)] - st[i]) * (p - i)[..., None]; out = a.copy(); out[..., :3] = c * (1 - keep) + a[..., :3] * keep; return out
BLUE = [(6, 12, 40), (20, 52, 128), (44, 116, 214), (134, 206, 255), (244, 252, 255)]; GREEN = [(8, 26, 20), (24, 82, 54), (62, 160, 98), (166, 232, 160), (250, 255, 238)]
BROWN = [(22, 12, 8), (78, 44, 24), (148, 92, 46), (228, 170, 96), (255, 244, 212)]; STEEL = [(14, 14, 26), (52, 50, 78), (126, 122, 160), (210, 206, 232), (255, 255, 255)]; GOLD = [(40, 20, 8), (122, 72, 26), (206, 148, 62), (255, 220, 134), (255, 252, 230)]; LILAC = [(14, 8, 36), (62, 40, 124), (134, 98, 210), (210, 182, 255), (255, 250, 255)]
def rainbow(a, k=.75, along=(.6, .8), phase=0.):
    h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; hue = (x / w * along[0] + y / h * along[1] + phase) % 1; c = np.stack([np.clip(np.abs((hue * 6 + o) % 6 - 3) - 1, 0, 1) for o in (0, 4, 2)], -1)
    v = a[..., :3].max(-1, keepdims=True) / 255; out = a.copy(); out[..., :3] = a[..., :3] * (1 - k) + 255 * k * v * (.35 + .65 * c) ; return out

# --- Armas y emblemas dibujados --------------------------------------------------
def draw(n, fn, k=4):
    im = Image.new('RGBA', (n * k, n * k)); d = ImageDraw.Draw(im); s = n * k
    P = lambda pts: [((x + 1) / 2 * s, (y + 1) / 2 * s) for x, y in pts]
    class Pen:
        def poly(self, pts, c): d.polygon(P(pts), fill=c)
        def line(self, pts, w, c): d.line(P(pts), fill=c, width=int(w * s / 2), joint='curve'); [d.ellipse([a - w * s / 4, b - w * s / 4, a + w * s / 4, b + w * s / 4], fill=c) for a, b in P(pts)]
        def oval(self, x, y, rx, ry, c, w=0): a, b = P([(x - rx, y - ry), (x + rx, y + ry)]); d.ellipse([*a, *b], fill=None if w else c, outline=c if w else None, width=int(w * s / 2))
        def arc(self, x, y, r, a0, a1, w, c): a, b = P([(x - r, y - r), (x + r, y + r)]); d.arc([*a, *b], a0, a1, fill=c, width=int(w * s / 2))
    fn(Pen()); return im.resize((n, n), Image.LANCZOS)
INK = (22, 16, 34, 255)
def trident(p):
    for w, c in ((.17, INK), (.1, (28, 70, 150, 255)), (.035, (130, 190, 255, 255))): p.line([(0, .92), (0, -.2)], w, c)
    for grow, c in ((.05, INK), (0, (74, 158, 240, 255))):
        p.poly([(-.1 - grow, -.3), (0, -.96 - grow * 1.6), (.1 + grow, -.3), (0, -.1 + grow)], c)
        for s in (-1, 1): p.poly([(s * .02, -.12 + grow), (s * (.3 + grow), -.22 + grow), (s * (.42 + grow), -.5), (s * .4, -.88 - grow * 1.6), (s * (.27 - grow), -.52), (s * .2, -.36 - grow), (s * .02, -.3)], c)
    p.poly([(-.08, -.32), (0, -.92), (0, -.16)], (206, 240, 255, 255)); p.poly([(-.38, -.52), (-.4, -.82), (-.29, -.52), (-.24, -.36)], (206, 240, 255, 255)); p.poly([(.3, -.5), (.39, -.8), (.36, -.5), (.26, -.32)], (180, 226, 255, 255))
    p.oval(0, -.14, .13, .13, INK); p.oval(0, -.14, .09, .09, (110, 235, 255, 255)); p.oval(-.03, -.17, .03, .03, (255, 255, 255, 255)); p.oval(0, .5, .09, .05, (222, 190, 110, 255)); p.oval(0, .9, .07, .07, (222, 190, 110, 255))
def scepter(p):
    for w, c in ((.16, INK), (.095, (190, 176, 150, 255)), (.035, (250, 244, 224, 255))): p.line([(0, .92), (0, -.18)], w, c)
    for w, c in ((.17, INK), (.1, (196, 146, 60, 255)), (.035, (255, 226, 140, 255))):
        for s in (-1, 1): p.line([(0, -.08), (s * .22, -.2), (s * .36, -.44), (s * .3, -.74), (s * .14, -.93)], w, c)
    p.oval(0, -.52, .25, .25, INK); p.oval(0, -.52, .205, .205, (22, 140, 88, 255)); p.oval(-.02, -.55, .15, .15, (70, 224, 140, 255)); p.oval(-.07, -.61, .055, .055, (240, 255, 246, 255)); p.arc(0, -.52, .13, 20, 160, .03, (210, 255, 220, 255))
    p.oval(0, -.1, .12, .06, INK); p.oval(0, -.1, .09, .04, (255, 220, 130, 255)); p.oval(0, .9, .07, .07, (255, 220, 130, 255))
def tilt(im, a): return im.rotate(a, Image.BICUBIC)
def emblem(el, n=96):
    W = (255, 255, 255, 255)
    def f(p):
        if el == 'agua': p.poly([(0, -.85), (.5, .1), (-.5, .1)], W); p.oval(0, .22, .52, .52, W); p.arc(0, .2, .32, 60, 150, .1, (0, 0, 0, 0))
        elif el == 'viento':
            for y, r, l in ((-.3, .24, .3), (.16, .3, .45), (.42, .17, .1)): p.line([(-.8, y), (l, y)], .14, W); p.arc(l, y - r if y < .4 else y + r, r + .07, -90 if y < .4 else -90, 90 if y < .4 else 90, .14, W)
        elif el == 'tierra': p.poly([(-.85, .65), (-.3, -.6), (.02, .02), (.3, -.32), (.85, .65)], W); p.poly([(-.3, -.6), (-.1, -.2), (-.3, -.02), (-.46, -.2)], (0, 0, 0, 0))
        else: p.oval(0, 0, .76, .76, W, .14); p.line([(0, 0), (0, -.46)], .13, W); p.line([(0, 0), (.32, .18)], .13, W)
    return draw(n, f)

# --- Equipo ----------------------------------------------------------------------
BASE = {  # de quién sale cada pieza, y sus tonos
    'agua': (dict(cabeza='rayo', torso='rayo', brazos='rayo', piernas='rayo', zapatos='rayo', anillo='fuego', brazalete='luz'), BLUE, .15),
    'viento': (dict(cabeza='luz', torso='rayo', brazos='luz', piernas='luz', zapatos='luz', anillo='luz', brazalete='luz'), GREEN, .25),
    'tierra': (dict(cabeza='oscuridad', torso='rayo', brazos='fuego', piernas='rayo', zapatos='rayo', anillo='fuego', brazalete='rayo'), BROWN, .05),
    'tiempo': (dict(cabeza='hielo', torso='rayo', brazos='rayo', piernas='rayo', zapatos='rayo', anillo='rayo', brazalete='fuego'), STEEL, .0)}
def equip():
    tiles = {r: np.stack([arr(load(f'equipo/{e}/{s}_{r}.webp').resize((168, 168))) for e in OLD for s in SLOTS]) for r in RANKS}
    blank = {}
    for r in RANKS:
        # El fondo de la casilla: lo que se repite en las 40 piezas. El centro, tapado siempre, sale de la luz de alrededor.
        t = np.percentile(tiles[r], 50, axis=0); y, x = np.mgrid[0:168, 0:168]; d = np.hypot(x - 83.5, y - 83.5); lo = np.percentile(tiles[r], 25, axis=0) if r != 'divino' else np.percentile(tiles[r], 70, axis=0)
        prof = np.stack([np.median(lo[(d > q - 3) & (d < q + 3)], axis=0) for q in range(3, 74)]); prof = nd.gaussian_filter1d(prof, 6, axis=0); rad = prof[np.clip(d.astype(int) - 3, 0, 70)]
        m = np.clip((d - 58) / 14, 0, 1)[..., None]; q = rad * (1 - m) + t * m; q[..., 3] = t[..., 3]; blank[r] = q
    for el, (who, pal, keep) in BASE.items():
        for r in RANKS:
            for s in SLOTS:
                if s == 'arma': im = weapon(el, r, blank[r])
                else:
                    a = arr(load(f'equipo/{who[s]}/{s}_{r}.webp').resize((168, 168))); y, x = np.mgrid[0:168, 0:168]; frame = np.minimum.reduce([x, y, 167 - x, 167 - y])
                    diff = np.abs(a[..., :3] - blank[r][..., :3]).max(-1); core = nd.binary_opening(diff > 46, iterations=1) & (frame > 13); lab, n = nd.label(core); big = np.isin(lab, 1 + np.flatnonzero(nd.sum(core, lab, range(1, n + 1)) > 260)) if n else core
                    m = nd.gaussian_filter(nd.binary_dilation(nd.binary_fill_holes(big), iterations=1).astype(float), .8)[..., None]; c = tone(a, pal, keep)
                    if el == 'tiempo': c = np.where((a[..., :3].max(-1) - a[..., :3].min(-1) > 70)[..., None], rainbow(a, .8), c)
                    a[..., :3] = a[..., :3] * (1 - m) + c[..., :3] * m; im = img(a)
                save(im, f'equipo/{el}/{s}_{r}.webp')
def item(el, n=132):
    if el == 'agua': return tilt(draw(n, trident), -42)
    if el == 'viento': return tilt(draw(n, scepter), -38)
    d = load('efectos/daga_arcoiris.webp').resize((n, n), Image.LANCZOS); o = Image.new('RGBA', (n, n)); o.alpha_composite(tilt(d, 45)); o.alpha_composite(tilt(d, 135)); return o
def fists():
    """Dos puños: el guantelete de Fuego en piedra, y su espejo. Del rango divino, que se separa mejor del fondo."""
    global _fists
    if _fists: return _fists
    a = arr(load('equipo/fuego/brazos_divino.webp').resize((168, 168))); y, x = np.mgrid[0:168, 0:168]; edge = np.minimum.reduce([x, y, 167 - x, 167 - y]); sat = a[..., :3].max(-1) - a[..., :3].min(-1)
    core = nd.binary_closing((sat > 60) & (edge > 13), iterations=3); lab, n = nd.label(nd.binary_opening(core, iterations=1)); big = lab == 1 + np.argmax(nd.sum(core, lab, range(1, n + 1)))
    g = tone(a, BROWN, .3); g[..., 3] = 255 * np.clip(nd.gaussian_filter(nd.binary_fill_holes(big).astype(float), 1) * 1.6 - .5, 0, 1); f = img(g); f = f.crop(f.getchannel('A').point(lambda v: 255 * (v > 128)).getbbox()); f = f.resize((round(f.width * 100 / f.height), 100), Image.LANCZOS)
    o = Image.new('RGBA', (168, 168)); o.alpha_composite(f.transpose(Image.FLIP_LEFT_RIGHT), (152 - f.width, 20)); o.alpha_composite(f, (16, 48)); _fists = o; return o
_fists = None
def weapon(el, r, bg):
    if el == 'tierra': o = img(bg); o.alpha_composite(fists()); return o
    o = img(bg); it = item(el); glow = Image.new('RGBA', it.size, {'agua': (90, 180, 255, 255), 'viento': (90, 255, 160, 255), 'tiempo': (230, 200, 255, 255)}[el]); glow.putalpha(it.getchannel('A').filter(ImageFilter.GaussianBlur(7)).point(lambda v: int(v * .75))); o.alpha_composite(glow, (18, 18)); o.alpha_composite(it, (18, 18)); return o

# --- Barras, botones y marcos ------------------------------------------------------
SKIN = {'agua': ('hielo', BLUE), 'viento': ('luz', GREEN), 'tierra': ('fuego', BROWN), 'tiempo': ('rayo', LILAC)}
def badge(im, el, cx, cy, r, full):
    """Medallón propio encima del que traía el dibujo."""
    c = {'agua': (24, 78, 190), 'viento': (20, 122, 76), 'tierra': (130, 74, 32), 'tiempo': (86, 58, 170)}[el]; n = r * 2
    disc = draw(n, lambda p: (p.oval(0, 0, .98, .98, (20, 14, 30, 255)), p.oval(0, 0, .9, .9, (238, 206, 130, 255)), p.oval(0, 0, .76, .76, (*c, 255)), p.oval(0, -.12, .6, .54, tuple(min(255, int(q * 1.35)) for q in c) + (255,))))
    if full: disc = img(rainbow(arr(disc), .6))
    e = emblem(el, int(n * .62)); sh = Image.new('RGBA', e.size, (16, 10, 30, 0)); sh.putalpha(e.getchannel('A').point(lambda v: int(v * .7))); o = (n - e.width) // 2; disc.alpha_composite(sh, (o + 2, o + 3)); disc.alpha_composite(e, (o, o)); im.alpha_composite(disc, (cx - r, cy - r))
def bars():
    for el, (who, pal) in SKIN.items():
        v = img(tone(arr(load(f'interfaz/especial_{who}_vacia.webp')), pal, .12)); badge(v, el, 97, 102, 52, False); save(v, f'interfaz/especial_{el}_vacia.webp')
        l = load(f'interfaz/especial_{who}_llena.webp'); badge(l, el, 97, 102, 52, True); save(l, f'interfaz/especial_{el}_llena.webp')
        b = tone(arr(load(f'interfaz/botones/{who}.webp')), pal, .1); save(img(b), f'interfaz/botones/{el}.webp')
        f = arr(load(f'interfaz/botones/{who}_lleno.webp')); g = tone(f, pal, .1); x = np.abs(np.arange(f.shape[1]) - f.shape[1] / 2)
        if el == 'tiempo': g = np.where(((np.abs(f - arr(load(f'interfaz/botones/{who}.webp')))[..., :3].max(-1)) > 40)[..., None], rainbow(f, .55, (1, 0)) * np.array([.72, .72, .8, 1]), g)
        save(img(g), f'interfaz/botones/{el}_lleno.webp')
        m = arr(load(f'interfaz/cartas/marco_{who}.webp')); t = tone(m, pal, .08)
        # El recuadro del texto sigue claro, para poder leerlo.
        im = img(t); badge(im, el, 185, 24, 24, False); save(im, f'interfaz/cartas/marco_{el}.webp')

# --- Iconos de las cartas -----------------------------------------------------------
def frame(name, i, fw=None):
    im = load(f'efectos/{name}.webp'); h = im.height; return im.crop((i * h, 0, (i + 1) * h, h))
def fit(im, n=192, pad=6):
    b = im.getchannel('A').point(lambda v: 255 * (v > 30)).getbbox(); c = im.crop(b); k = (n - pad * 2) / max(c.size); c = c.resize((max(1, round(c.width * k)), max(1, round(c.height * k))), Image.LANCZOS); o = Image.new('RGBA', (n, n)); o.alpha_composite(c, ((n - c.width) // 2, (n - c.height) // 2)); return o
def group(im, spots, n=192):
    o = Image.new('RGBA', (n, n))
    for x, y, s, a in spots: q = im.resize((s, s), Image.LANCZOS).rotate(a, Image.BICUBIC); p = Image.new('RGBA', (n, n)); p.paste(q, (x - s // 2, y - s // 2)); o.alpha_composite(p)
    return fit(o, n)
def cards():
    icons = {'geiser': fit(frame('golpe_agua', 5)), 'marea': fit(frame('ola_agua', 3)), 'burbujas': group(frame('burbuja3d_agua', 0), [(66, 118, 110, 0), (134, 78, 92, 0), (138, 146, 62, 0)]),
             'tornado': fit(frame('tornado_viento', 2)), 'cuchillas': group(frame('proyectil3d_viento', 2), [(60, 96, 150, 0), (100, 96, 150, 0), (140, 96, 150, 0)]), 'chakram': fit(frame('chakram_viento', 2)),
             'terremoto': fit(frame('onda_tierra', 7)), 'pilares': fit(frame('picos_tierra_a', 7)), 'rocas': group(fit(frame('giro_tierra', 0), 128), [(70, 116, 112, 0), (138, 70, 84, 60), (146, 146, 56, 120)]),
             'dagas_eternas': group(frame('daga_arcoiris', 0), [(96, 96, 150, a) for a in (20, 55, 90, 125, 160)]), 'grieta': fit(frame('golpe_tiempo', 5)), 'engranajes': group(frame('engranaje_oro', 0), [(74, 112, 128, 0), (142, 64, 84, 18)])}
    q = Image.new('RGBA', (192, 192)); base = frame('onda_tierra', 7).resize((192, 192), Image.LANCZOS); q.alpha_composite(base, (0, 22)); q.alpha_composite(frame('picos_tierra_a', 7).resize((140, 140), Image.LANCZOS), (26, 6)); icons['terremoto'] = fit(q)
    for k, im in icons.items(): save(im, f'interfaz/cartas/{k}.webp')
    for el in ('agua', 'viento', 'tiempo'): save(fit(item(el, 192)), f'interfaz/cartas/arma_{el}.webp')
    save(fit(fists()), 'interfaz/cartas/arma_tierra.webp')

# --- Ilustraciones --------------------------------------------------------------------
def portraits():
    for el, n in (('agua', 74), ('viento', 73), ('tierra', 75), ('tiempo', 76)):
        Image.open(f'{L}/{n}.jpg').convert('RGB').resize((864, 1152), Image.LANCZOS).save(f'{A}/personajes/{el}/seleccion.jpg', quality=88)
        # Viñeta del especial: medio cuerpo de la ilustración, con los bordes fundidos.
        if el != 'tiempo':
            x0, y0, w = {'agua': (330, 90, 900), 'viento': (380, 150, 900), 'tierra': (260, 130, 980)}[el]; c = Image.open(f'{L}/{n}.jpg').convert('RGBA').crop((x0, y0, x0 + w, y0 + round(w * 836 / 656))).resize((656, 836), Image.LANCZOS); a = arr(c); y, x = np.mgrid[0:836, 0:656]; q = np.minimum.reduce([x / 110, (655 - x) / 110, y / 60, (835 - y) / 90]); q = np.clip(q, 0, 1); a[..., 3] = 255 * q * q * (3 - 2 * q); save(img(a), f'personajes/{el}/especial.webp')
        f = load(f'personajes/{el}/quieto_abajo.webp').crop((0, 0, 272, 192)); b = f.getchannel('A').point(lambda v: 255 * (v > 30)).getbbox(); m = max(b[2] - b[0], b[3] - b[1]) + 8; cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        r = f.convert('RGBa').transform((520, 520), Image.EXTENT, (cx - m / 2, cy - m / 2, cx + m / 2, cy + m / 2), Image.BICUBIC).convert('RGBA'); k = r.getchannel('A'); r = r.filter(ImageFilter.UnsharpMask(3, 90, 2)); r.putalpha(k.point(lambda v: max(0, min(255, int((v - 60) * 1.7))) if v < 200 else 255)); r.save(f'{A}/personajes/{el}/retrato.png')
    # Tiempo trae dos dibujos: serio y, al soltar el ataque, sonriendo.
    for name, n in (('especial', 2), ('especial_b', 1)):
        im = load(f'personajes/tiempo/prueba_Tiempo_especial_{n}.webp').resize((1000, 1000), Image.LANCZOS); a = arr(im); a[..., 3] = np.where(a[..., 3] < 10, 0, a[..., 3]); save(img(a), f'personajes/tiempo/{name}.webp')
for w in WHAT: {'equipo': equip, 'barras': bars, 'cartas': cards, 'retratos': portraits}[w]()
