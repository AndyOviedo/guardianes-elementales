"""Recorta las láminas de equipo único: una fila de 8 piezas. Uso: PYLIB=... python -I unico.py laminas_originales/equipo_unico assets/equipo [hoja_de_muestra.png]"""
import os, sys
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
SLOTS = ['arma', 'cabeza', 'torso', 'brazos', 'piernas', 'zapatos', 'anillo', 'brazalete']
SIZE = 168
out = Path(sys.argv[2]); rows = []
for f in sorted(Path(sys.argv[1]).glob('*.webp')):
    im = Image.open(f).convert('RGBA')
    solid = nd.binary_opening(nd.binary_fill_holes(np.array(im)[..., 3] > 235), iterations=6)
    boxes = sorted((b for b in nd.find_objects(nd.label(solid)[0]) if b[0].stop - b[0].start > 100), key=lambda b: b[1].start)
    assert len(boxes) == 8, (f.name, len(boxes))
    row = Image.new('RGB', (SIZE * 9, SIZE), (30, 34, 50))
    for k, (s, b) in enumerate(zip(SLOTS, boxes)):
        t = im.crop((b[1].start, b[0].start, b[1].stop, b[0].stop)).resize((SIZE, SIZE), Image.LANCZOS)
        t.save(out / f.stem / f'{s}_unico.webp', quality=88, method=6); row.paste(t, (k * SIZE, 0), t)
    e = Image.open(out / f.stem / 'arma_epico.webp').convert('RGBA'); row.paste(e, (8 * SIZE, 0), e); rows.append(row)
    print(f.stem, [(b[1].stop - b[1].start, b[0].stop - b[0].start) for b in boxes])
if len(sys.argv) > 3:
    s = Image.new('RGB', (SIZE * 9, SIZE * len(rows)))
    for k, r in enumerate(rows): s.paste(r, (0, k * SIZE))
    s.save(sys.argv[3])
