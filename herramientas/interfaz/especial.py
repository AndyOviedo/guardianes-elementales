"""Recorta las barras del especial (vacía y llena) y el icono de estadísticas. Uso: PYLIB=... python -I especial.py laminas_originales assets/interfaz [muestra.png]"""
import os, sys
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])
from pathlib import Path
import numpy as np
from PIL import Image
src, out = Path(sys.argv[1]), Path(sys.argv[2])
sheet = Image.open(src / 'barras_especial.webp').convert('RGBA')
# Centro de cada fila. La barra llena es la vacía desplazada 860 px.
ROWS = {'rayo': 185, 'fuego': 391, 'hielo': 596, 'oscuridad': 801, 'luz': 1005}
X, W, H, SHIFT = 185, 830, 204, 860
show = Image.new('RGB', (W * 2, H * 5), (58, 84, 46))
fade = np.clip(np.minimum(np.arange(H), np.arange(H)[::-1]) / 14, 0, 1)[:, None]
side = np.clip(np.minimum(np.arange(W), np.arange(W)[::-1]) / 14, 0, 1)[None]
for k, (el, cy) in enumerate(ROWS.items()):
    for j, name in enumerate(['vacia', 'llena']):
        im = sheet.crop((X + j * SHIFT, cy - H // 2, X + j * SHIFT + W, cy + H // 2))
        a = np.array(im)
        # Los brillos no acaban en un corte recto.
        a[..., 3] = (a[..., 3] * fade * side).astype('uint8')
        im = Image.fromarray(a); im.save(out / f'especial_{el}_{name}.webp', quality=90, method=6)
        show.paste(im, (j * W, k * H), im)
im = Image.open(src / 'estadisticas.webp').convert('RGBA')
box = im.getchannel('A').point(lambda v: 255 * (v > 200)).getbbox()
n = max(box[2] - box[0], box[3] - box[1]) + 30; cx, cy = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
im.crop((cx - n // 2, cy - n // 2, cx + n // 2, cy + n // 2)).resize((256, 256), Image.LANCZOS).save(out / 'estadisticas.webp', quality=90, method=6)
print(box)
if len(sys.argv) > 3: show.save(sys.argv[3])
