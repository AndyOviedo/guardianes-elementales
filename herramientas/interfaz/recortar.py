"""Recorta las láminas de equipo, barras, objetos y morral. Uso: PYLIB=... python -I recortar.py láminas assets
Láminas: equipo_<elemento>.webp, barras.webp, objetos.webp y morral.webp."""
import os, sys
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC, OUT = Path(sys.argv[1]), Path(sys.argv[2])
SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos', 'anillo', 'brazalete']
ROWS = ['normal', 'raro', 'epico', 'legendario', 'divino']
SIZE = 168

def load(name): return Image.open(SRC / f'{name}.webp').convert('RGBA')
def save(im, path):
    p = OUT / path; p.parent.mkdir(parents=True, exist_ok=True)
    im.save(p, quality=88, method=6)

def crimson(im):
    """El rango único de Rayo no tiene lámina (los demás, en unico.py): es el épico con su violeta pasado a carmesí."""
    a = np.array(im); hsv = np.array(im.convert('RGB').convert('HSV')).astype(int)
    h = hsv[..., 0]
    hit = (h > 172) & (h < 226) & (hsv[..., 1] > 25)
    hsv[..., 0] = np.where(hit, (249 + (h - 190) * 0.25).astype(int) % 256, h)
    hsv[..., 1] = np.where(hit, np.minimum(255, hsv[..., 1] * 1.25), hsv[..., 1])
    hsv[..., 2] = np.where(hit, np.minimum(255, hsv[..., 2] * 1.08), hsv[..., 2])
    rgb = np.array(Image.fromarray(hsv.astype('uint8'), 'HSV').convert('RGB'))
    return Image.fromarray(np.dstack([rgb, a[..., 3]]))

for el in ['fuego', 'hielo', 'luz', 'oscuridad', 'rayo']:
    im = load(f'equipo_{el}')
    solid = nd.binary_opening(nd.binary_fill_holes(np.array(im)[..., 3] > 200), iterations=6)
    boxes = [b for b in nd.find_objects(nd.label(solid)[0]) if b[0].stop - b[0].start > 120]
    assert len(boxes) == 40, (el, len(boxes))
    boxes.sort(key=lambda b: b[0].start)
    for r, rank in enumerate(ROWS):
        for s, b in zip(SLOTS, sorted(boxes[r * 8:r * 8 + 8], key=lambda b: b[1].start)):
            tile = im.crop((b[1].start, b[0].start, b[1].stop, b[0].stop))
            # Interior transparente (fila normal de Hielo): fondo gris como en las demás.
            inner = Image.new('RGBA', tile.size, (0, 0, 0, 0))
            w, h = tile.size
            inner.paste((58, 61, 66, 255), (6, 6, w - 6, h - 6))
            inner.alpha_composite(tile)
            inner = inner.resize((SIZE, SIZE), Image.LANCZOS)
            save(inner, f'equipo/{el}/{s}_{rank}.webp')
            if rank == 'epico' and el == 'rayo': save(crimson(inner), f'equipo/{el}/{s}_unico.webp')

# --- Barras: el marco con su ventana vacía, y el relleno aparte --------------
bars = np.array(load('barras'))
TICKS = [547, 698, 849, 1000, 1151, 1302, 1453, 1603]
def fill_strip(x0, x1, y0, y1, name):
    f = bars[y0:y1, x0:x1].copy()
    for t in TICKS:  # tapa las marcas: se quedan en el marco
        if x0 + 20 < t < x1 - 8: f[:, t - x0 - 7:t - x0 + 8] = f[:, t - x0 - 22:t - x0 - 7]
    f[..., 3] = 255
    save(Image.fromarray(f).resize((760, 58), Image.LANCZOS), f'interfaz/{name}.webp')
fill_strip(448, 1468, 326, 403, 'vida_relleno')
fill_strip(448, 1362, 764, 822, 'exp_relleno')
def clear(x0, y0, x1, y1): bars[y0:y1, x0:x1, 3] = 0
def window(x0, x1, y0, y1, marks):
    keep = [(t, bars[a:b, t - 5:t + 6].copy(), a, b) for t in TICKS for a, b in marks(t)]
    clear(x0, y0, x1, y1)
    for t, px, a, b in keep: bars[a:b, t - 5:t + 6] = px
window(448, 1742, 327, 402, lambda t: [(374 if t == 1000 else 383, 402)])
window(430, 1742, 765, 821, lambda t: [(765, 783 if t == 1000 else 778), (802 if t == 1000 else 807, 821)])
# Escudo: vacía los segmentos.
seg = bars[427:455, 462:1146]; c = seg.astype(int)
seg[((c[..., 0] > 200) & (c[..., 2] < 150)) | (c[..., :3].max(-1) < 105), 3] = 0
clear(1500, 250, 1738, 293); clear(1548, 437, 1738, 472); clear(1560, 655, 1755, 712); clear(1755, 655, 1776, 700); clear(1560, 655, 1700, 722)
im = Image.fromarray(bars)
save(im.crop((105, 198, 1902, 538)).resize((1000, 189), Image.LANCZOS), 'interfaz/vida_marco.webp')
save(im.crop((158, 650, 1858, 928)).resize((1000, 164), Image.LANCZOS), 'interfaz/exp_marco.webp')

# --- Objetos sueltos -----------------------------------------------------------
def icon(im, box, path, size):
    c = im.crop(box); c = c.crop(c.getchannel('A').point(lambda v: 255 * (v > 24)).getbbox())
    n = max(c.size); sq = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    sq.alpha_composite(c, ((n - c.width) // 2, (n - c.height) // 2))
    save(sq.resize((size, size), Image.LANCZOS), path)
obj = load('objetos')
icon(obj, (120, 415, 350, 745), 'objetos/vida.webp', 128)
icon(obj, (465, 370, 765, 765), 'objetos/vida_mediana.webp', 144)
icon(obj, (825, 255, 1185, 808), 'objetos/vida_grande.webp', 192)
icon(obj, (825, 255, 1185, 808), 'objetos/pocion.webp', 192)
icon(obj, (825, 255, 1185, 808), 'interfaz/cartas/pocion.webp', 192)
icon(obj, (1215, 380, 1562, 755), 'objetos/iman.webp', 192)
icon(obj, (1215, 380, 1562, 755), 'interfaz/cartas/iman.webp', 192)
icon(obj, (1590, 385, 1956, 752), 'interfaz/dash.webp', 220)
bag = load('morral')
icon(bag, (70, 340, 1450, 1745), 'interfaz/morral.webp', 256)
