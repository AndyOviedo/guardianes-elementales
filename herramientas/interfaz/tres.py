"""Metal, Flora y Astral: equipo, barras, retratos, botones y marcos de carta a partir de sus láminas.
   PYLIB=<PIL, numpy, scipy> python -I tres.py <proyecto> [muestra.jpg]"""
import os, sys
sys.path[:0] = [os.environ['PYLIB']]
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
P = sys.argv[1]; L = P + '/laminas_originales/personajes3/'; A = P + '/assets/'
arr = lambda im: np.asarray(im).astype(float); img = lambda a: Image.fromarray(a.clip(0, 255).round().astype('uint8'))
def save(im, p, q=90): os.makedirs(os.path.dirname(A + p), exist_ok=True); im.save(A + p, quality=q, method=6)
def tone(a, stops, keep=0.):
    v = np.clip(.5 * (a[..., :3] @ np.array([.3, .55, .15])) / 255 + .5 * a[..., :3].max(-1) / 255, 0, 1); st = np.array(stops, float); p = v * (len(st) - 1.001); i = p.astype(int); c = st[i] + (st[np.minimum(i + 1, len(st) - 1)] - st[i]) * (p - i)[..., None]; o = a.copy(); o[..., :3] = c * (1 - keep) + a[..., :3] * keep; return o
STEEL = [(12, 13, 20), (50, 54, 70), (112, 116, 138), (186, 194, 218), (250, 252, 255)]; COPPER = [(18, 12, 14), (74, 44, 34), (160, 98, 66), (226, 168, 128), (255, 240, 224)]
MOSS = [(10, 20, 10), (36, 62, 26), (92, 138, 50), (184, 216, 110), (252, 255, 226)]; NIGHT = [(8, 6, 28), (38, 28, 92), (104, 76, 186), (216, 180, 130), (255, 244, 214)]
SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos', 'anillo', 'brazalete']; RANKS = ['normal', 'raro', 'epico', 'legendario', 'unico', 'divino']
def equip(el):
    im = Image.open(L + f'equipo_{el}.webp').convert('RGB'); a = arr(im); solid = nd.binary_opening(nd.binary_fill_holes(a.min(-1) < 215), iterations=8); lab, n = nd.label(solid); box = [(b, i + 1) for i, b in enumerate(nd.find_objects(lab)) if b[0].stop - b[0].start > 75 and b[1].stop - b[1].start > 75]
    assert len(box) == 48, (el, len(box)); box.sort(key=lambda b: b[0][0].start)
    for r, rank in enumerate(RANKS):
        for s, (b, i) in zip(SLOTS, sorted(box[r * 8:r * 8 + 8], key=lambda b: b[0][1].start)):
            y0, y1, x0, x1 = b[0].start - 1, b[0].stop + 1, b[1].start - 1, b[1].stop + 1; t = im.crop((x0, y0, x1, y1)).resize((336, 336), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2.4, 70, 2)); m = Image.fromarray((nd.binary_erosion(lab == i, iterations=1) * 255).astype('uint8')).crop((x0, y0, x1, y1)).resize((336, 336), 3).filter(ImageFilter.GaussianBlur(1.4))
            t.putalpha(m); save(t.resize((168, 168), Image.LANCZOS), f'equipo/{el}/{s}_{rank}.webp', 88)
# Ventana de la barra vacía en su lámina: principio, final, centro en alto, y escala.
BARS = {'metal': (216, 608, 401, 1.2), 'flora': (222, 596, 370, 1.1), 'astral': (218, 596, 382, 1.1)}; MEDAL = {}
def bars(el):
    a = arr(Image.open(L + f'barra_{el}.png').convert('RGB')); x0, x1, cy, k = BARS[el]; half = a[:, :672]; gray = a.mean(-1)
    body = nd.binary_fill_holes(nd.binary_opening(half.max(-1) < 205, iterations=1)); lab, n = nd.label(nd.binary_closing(np.pad(body, 8), iterations=5)[8:-8, 8:-8]); body = nd.binary_fill_holes(lab == 1 + np.argmax(nd.sum(lab > 0, lab, range(1, n + 1))))
    e = lambda g: np.hypot(nd.sobel(g, 0), nd.sobel(g, 1)); E0, E1 = e(gray), 0; reg = np.s_[cy - 45:cy + 45, x0 + 60:x1 + 40]; ref = E0[reg]; best = max(((ref * E0[reg[0].start + dy:reg[0].stop + dy, reg[1].start + d:reg[1].stop + d]).sum(), d, dy) for d in range(590, 670) for dy in range(-6, 7)); d, dy = best[1:]; print(el, 'desplazada', d, dy)
    full = np.full_like(half, 255); w = min(672, 1344 - d); src = np.roll(a, -dy, 0)[:, d:d + w]; full[:, :w] = src
    def cut(q, glow):
        al = 1 - q.min(-1) / 255; b = nd.gaussian_filter(nd.binary_erosion(body, iterations=1).astype(float), .8); al = np.clip(al * 1.15, 0, 1) if glow else al * 0; al = np.where(al < .04, 0, al); c = np.where(al[..., None] > .02, (q - 255 * (1 - al[..., None])) / np.maximum(al[..., None], .02), q); al2 = np.maximum(al, b); rgb = c * (1 - b[..., None]) + q * b[..., None]; return np.dstack([rgb.clip(0, 255) * al2[..., None], al2 * 255])
    W, H = 830, 204; X = np.arange(W) + .5; sx = np.where(X < 180, x0 - (180 - X) / k, np.where(X > 752, x1 + (X - 752) / k, x0 + (X - 180) * (x1 - x0) / 572)); sy = cy + (np.arange(H) + .5 - 103) / k; yy, xx = np.meshgrid(sy, sx, indexing='ij')
    for name, q, glow in (('vacia', half, 0), ('llena', full, 1)):
        z = cut(q, glow); o = np.dstack([nd.map_coordinates(z[..., c], [yy, xx], order=1, cval=0) for c in range(4)]); f = np.clip(np.minimum(np.arange(H), np.arange(H)[::-1]) / 10, 0, 1)[:, None] * np.clip(np.minimum(np.arange(W), np.arange(W)[::-1]) / 10, 0, 1)[None]; o *= f[..., None] if glow else 1; o[..., :3] *= 255 / np.maximum(o[..., 3:], 1); save(img(o), f'interfaz/especial_{el}_{name}.webp')
        # El medallón, para los marcos.
        cx = {'metal': 84, 'flora': 70, 'astral': 70}[el] * 2 + 2; r = {'metal': 70, 'flora': 92, 'astral': 94}[el]; m = z[cy - r:cy + r, max(0, cx - r):cx + r].copy(); m[..., :3] *= 255 / np.maximum(m[..., 3:], 1); yy2, xx2 = np.mgrid[:m.shape[0], :m.shape[1]]; m[..., 3] *= np.clip((r - np.hypot(yy2 - r, xx2 - (cx - max(0, cx - r)))) / 5, 0, 1); MEDAL[el, name] = img(m)
# Su propia lámina de carta: filas del título y del texto, y columnas del papel.
CARD = {'metal': ((153, 200), (572, 749), (108, 504)), 'flora': ((167, 208), (605, 760), (118, 528)), 'astral': ((168, 213), (587, 761), (91, 479))}
def frames(el):
    """Encaja la lámina en la medida de las demás cartas: título en 78-110 y texto en 406-544."""
    a = arr(Image.open(L + f'carta_{el}.webp').convert('RGBA')); a[a[..., 3] < 8] = 0; H, W = a.shape[:2]; (t0, _), (b0, b1), (x0, x1) = CARD[el]; ys, xs = np.where(a[..., 3] > 120); top, bot, lef, rig = ys.min(), ys.max(), xs.min(), xs.max()
    k = 466 / (b1 - t0); up = min(k, 74 / (t0 - top)); dn = min(k, 37 / (bot - b1)); kx = 288 / (x1 - x0); kl = min(kx, 38 / (x0 - lef)); kr = min(kx, 40 / (rig - x1)); print(el, 'escala', round(k, 3), round(up, 3), round(dn, 3), round(kx, 3), round(kl, 3), round(kr, 3))
    Y = np.interp(np.arange(1168) / 2 + .25, [78 - up * t0, 78, 544, 544 + dn * (H - b1)], [0, t0, b1, H], left=-9, right=H + 9); X = np.interp(np.arange(740) / 2 + .25, [41 - kl * x0, 41, 329, 329 + kr * (W - x1)], [0, x0, x1, W], left=-9, right=W + 9)
    a[..., :3] *= a[..., 3:] / 255; yy, xx = np.meshgrid(Y, X, indexing='ij'); o = np.dstack([nd.map_coordinates(a[..., c], [yy - .5, xx - .5], order=1) for c in range(4)]); o = np.dstack([np.asarray(Image.fromarray(o[..., c].astype(np.float32)).resize((370, 584), Image.LANCZOS)) for c in range(4)]).clip(0, 255); o[..., :3] *= 255 / np.maximum(o[..., 3:], 1)
    # La punta del emblema de Metal no debe tapar el título: ahí sigue el papel de al lado.
    if el == 'metal': o[80:112, 157:213] = o[80:112, 213:269][:, ::-1]
    save(img(o).filter(ImageFilter.UnsharpMask(1, 45, 1)), f'interfaz/cartas/marco_{el}.webp', 92)
FACE = {'metal': (.49, .235, .42), 'flora': (.5, .3, .4), 'astral': (.5, .29, .4)}
def portraits(el):
    p = Image.open(L + f'portada_{el}.webp').convert('RGBA'); s = Image.open(L + f'especial_{el}.webp').convert('RGB'); W, H = p.size; a = np.array(p); a[a[..., 3] < 10] = 0; p = Image.fromarray(a); p.save(P + f'/laminas_originales/menu_personajes/{el}.webp', quality=95)
    bg = s.filter(ImageFilter.GaussianBlur(16)); v = arr(bg); yy, xx = np.mgrid[:H, :W]; v *= (.62 - .3 * np.hypot((xx - W / 2) / W, (yy - H / 2) / H))[..., None]; b = img(v).convert('RGBA'); sh = Image.new('RGBA', p.size, (6, 4, 16, 0)); sh.putalpha(p.getchannel('A').filter(ImageFilter.GaussianBlur(18)).point(lambda q: int(q * .7))); b.alpha_composite(sh, (0, 10)); b.alpha_composite(p); s.save(A + f'personajes/{el}/seleccion.jpg', quality=90)
    x, y, w = FACE[el]; n = int(W * w * 1.25); x0, y0 = int(W * x - n / 2), max(0, int(H * y - n * .52)); b.crop((x0, y0, x0 + n, y0 + n)).resize((520, 520), Image.LANCZOS).save(A + f'personajes/{el}/retrato.png'); save(p, f'personajes/{el}/especial.webp', 90)
    w = Image.open(L + f'arma_{el}.webp').convert('RGBA'); w = w.crop(w.getchannel('A').point(lambda q: 255 * (q > 30)).getbbox()); n = max(w.size); o = Image.new('RGBA', (n, n)); o.paste(w, ((n - w.width) // 2, (n - w.height) // 2)); save(o.resize((192, 192), Image.LANCZOS), f'interfaz/cartas/arma_{el}.webp')
# SOLO=metal rehace un personaje; con SIN_EQUIPO=1 se salta las piezas de equipo. Los botones ya están hechos; aquí no se tocan.
for el in os.environ.get('SOLO', 'metal flora astral').split(): ('SIN_EQUIPO' in os.environ) or equip(el); bars(el); portraits(el); frames(el)
if len(sys.argv) > 2:
    o = Image.new('RGB', (1700, 1230), (70, 84, 104)); put = lambda p, x, y, w: (lambda im: o.paste(im, (x, y), im))((lambda i: i.resize((w, round(i.height * w / i.width)), Image.LANCZOS))(Image.open(A + p).convert('RGBA')))
    for i, el in enumerate(('metal', 'flora', 'astral')):
        y = i * 410; put(f'interfaz/especial_{el}_vacia.webp', 0, y, 560); put(f'interfaz/especial_{el}_llena.webp', 0, y + 140, 560); put(f'interfaz/botones/{el}.webp', 10, y + 290, 230); put(f'interfaz/botones/{el}_lleno.webp', 260, y + 290, 230); put(f'interfaz/cartas/marco_{el}.webp', 580, y, 250); put(f'personajes/{el}/seleccion.jpg', 850, y, 290); put(f'personajes/{el}/retrato.png', 1160, y, 200); put(f'interfaz/cartas/arma_{el}.webp', 1160, y + 205, 190)
        for q, s in enumerate(('arma_normal', 'cabeza_raro', 'torso_epico', 'brazos_unico', 'piernas_legendario', 'anillo_divino')): put(f'equipo/{el}/{s}.webp', 1380 + q % 2 * 160, y + q // 2 * 134, 130)
    o.save(sys.argv[2], quality=90)
