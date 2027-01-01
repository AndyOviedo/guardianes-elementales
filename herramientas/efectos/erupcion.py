"""Estallido que brota del suelo donde avisa un jefe: las llamas del meteorito de Fuego, en gris, para teñirlas del elemento de cada jefe.
Uso: PYLIB=<carpeta con PIL y numpy> python -I herramientas/efectos/erupcion.py"""
import os, sys
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image
im = np.asarray(Image.open('assets/efectos/golpe_fuego.webp').convert('RGBA')).astype(float) / 255
n = im.shape[1] // 256; frames = []
for i in range(4, n):
    f = im[:, i * 256:(i + 1) * 256]
    # El brillo del fuego va en el rojo primero y en el azul al final: juntos dan una escala continua.
    v = np.clip(f[..., 0] * .42 + f[..., 1] * .42 + f[..., 2] * .5, 0, 1) ** .8
    a = f[..., 3] * np.clip(v * 2.2, 0, 1)
    frames.append(np.dstack([v, v, v, a]))
Image.fromarray((np.concatenate(frames, 1) * 255).astype('uint8')).save('assets/efectos/erupcion.webp', quality=90, method=6)
print(len(frames))
