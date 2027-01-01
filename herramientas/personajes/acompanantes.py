"""Pasa los pasos de los héroes al formato de los habitantes, para que acompañen en Historia: python -I acompanantes.py <librerías> [elemento...]"""
import sys
sys.path.insert(0, sys.argv[1])
import numpy as np
from PIL import Image
for e in sys.argv[2:]:
    for view, walk, still in (('', 'caminar_abajo', 'quieto_abajo'), ('_espalda', 'caminar_arriba', 'quieto_arriba'), ('_lado', 'caminar', 'quieto')):
        def cuadros(n, k):
            im = Image.open(f'assets/personajes/{e}/{n}.webp').convert('RGBA'); w = im.width // k; return [im.crop((i * w, 0, i * w + w, im.height)) for i in range(k)]
        pasos = cuadros(walk, 16)[::2]; quieto = cuadros(still, 8)[0]
        # Misma caja para los ocho pasos: así no tiembla.
        cajas = np.array([p.getbbox() for p in pasos]); w = pasos[0].width; media = max(w / 2 - cajas[:, 0].min(), cajas[:, 2].max() - w / 2); x0, x1 = int(w / 2 - media), int(np.ceil(w / 2 + media)); y0, y1 = cajas[:, 1].min(), cajas[:, 3].max(); h = y1 - y0
        out = Image.new('RGBA', ((x1 - x0) * 8, h + 12))
        for i, p in enumerate(pasos): out.paste(p.crop((x0, y0, x1, y1)), (i * (x1 - x0), 6))
        out.save(f'assets/historia/habitantes/h_{e}{view}_anda.webp', quality=92, method=6); quieto.crop(quieto.getbbox()).save(f'assets/historia/habitantes/h_{e}{view}.webp', quality=94, method=6)
