"""Recorta las láminas de Agua, Viento, Tierra y Tiempo: equipo, barras, marcos de carta y viñetas.
Uso: PYLIB=<PIL, numpy, scipy> python -I laminas4.py laminas_originales/personajes4b assets [muestra.png]"""
import os, sys
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image
from scipy import ndimage as nd
L, A = sys.argv[1:3]
load = lambda n: Image.open(f'{L}/{n}.webp').convert('RGBA')
def save(im, p, q=90): im.save(f'{A}/{p}', quality=q, method=6)
SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos', 'anillo', 'brazalete']; RANKS = ['normal', 'raro', 'epico', 'legendario', 'unico', 'divino']
for el, n in (('tiempo', 79), ('tierra', 80), ('viento', 81), ('agua', 82)):
    im = load(n); solid = nd.binary_opening(nd.binary_fill_holes(np.array(im)[..., 3] > 225), iterations=6)
    box = [b for b in nd.find_objects(nd.label(solid)[0]) if b[0].stop - b[0].start > 120 and b[1].stop - b[1].start > 140]
    assert len(box) == 48, (el, len(box)); box.sort(key=lambda b: b[0].start)
    for r, rank in enumerate(RANKS):
        for s, b in zip(SLOTS, sorted(box[r * 8:r * 8 + 8], key=lambda b: b[1].start)):
            t = im.crop((b[1].start, b[0].start, b[1].stop, b[0].stop)); w, h = t.size
            o = Image.new('RGBA', t.size); o.paste((58, 61, 66, 255), (8, 8, w - 8, h - 8)); o.alpha_composite(t)
            save(o.resize((168, 168), Image.LANCZOS), f'equipo/{el}/{s}_{rank}.webp', 88)
# Barras: la llena es la vacía desplazada 860 px.
bars = load(90); X, W, H = 185, 830, 204
fade = np.clip(np.minimum(np.arange(H), np.arange(H)[::-1]) / 14, 0, 1)[:, None] * np.clip(np.minimum(np.arange(W), np.arange(W)[::-1]) / 14, 0, 1)[None]
for el, cy in (('agua', 185), ('viento', 391), ('tierra', 596), ('tiempo', 801)):
    for j, name in enumerate(('vacia', 'llena')):
        a = np.array(bars.crop((X + j * 860, cy - H // 2, X + j * 860 + W, cy + H // 2))); a[..., 3] = (a[..., 3] * fade).astype('uint8'); a[a[..., 3] < 8] = 0
        if name == 'vacia': a[:, :22] = 0
        save(Image.fromarray(a), f'interfaz/especial_{el}_{name}.webp')
# Marcos: cada lámina se ajusta para que el recuadro del texto caiga donde en los demás.
CARDS = {'tiempo': (83, (187, 245, 1313, 1903)), 'tierra': (84, (188, 243, 1312, 1908)), 'viento': (85, (186, 234, 1314, 1904)), 'agua': (86, (160, 220, 1340, 1935))}
REF = tuple(float(v) for v in os.environ.get('MARCO', '5,41,364,577').split(','))
for el, (n, b) in CARDS.items():
    sx, sy = (REF[2] - REF[0]) / (b[2] - b[0]), (REF[3] - REF[1]) / (b[3] - b[1]); im = load(n)
    o = im.convert('RGBa').transform((370 * 2, 584 * 2), Image.AFFINE, (1 / sx / 2, 0, b[0] - REF[0] / sx, 0, 1 / sy / 2, b[1] - REF[1] / sy), Image.BICUBIC).resize((370, 584), Image.LANCZOS).convert('RGBA')
    save(o, f'interfaz/cartas/marco_{el}.webp')
for el, n in (('viento', 87), ('agua', 88), ('tierra', 89)):
    im = load(n); a = np.array(im); a[a[..., 3] < 12] = 0; im = Image.fromarray(a); im = im.crop(im.getchannel('A').getbbox()); save(im, f'personajes/{el}/especial.webp')
