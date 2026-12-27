"""Tajos rectos de Hielo: el que se anima (tajo_cruz_hielo) y la X que sale volando (cruz_hielo). Uso: PYLIB=... python -I cruz.py assets/efectos"""
import os, sys
if os.environ.get('PYLIB'): sys.path.insert(0, os.environ['PYLIB'])
from pathlib import Path
import numpy as np
from PIL import Image
out = Path(sys.argv[1]); rng = np.random.default_rng(4)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
teeth = rng.uniform(0.55, 1.25, 40)

def stroke(x, y, half, wide, tail=-9.0, head=9.0):
    """Luz (núcleo, hielo, halo) de una hoja horizontal: `tail` y `head` son lo ya apagado y lo ya trazado, de -1 a 1."""
    u = x / half
    body = np.clip(1 - np.abs(u) ** 1.9, 0, 1)
    y = y - 0.07 * half * (u * u - 0.4)
    saw = np.interp((u + 1) * 19, np.arange(40), teeth)   # filo de esquirlas por un lado
    w = wide * body * np.where(y > 0, saw, 0.8) + 1e-3
    d = np.abs(y) / w
    on = smooth(tail - 0.02, tail + 0.55, u) * (1 - smooth(head - 0.3, head, u)) * (np.abs(u) < 1)
    core = (1 - smooth(0.25, 0.62, d)) * on
    ice = (1 - smooth(0.82, 1.0, d)) * on
    halo = np.exp(-(np.abs(y) / (wide * (0.35 + body) * 1.15)) ** 2) * body ** 0.5 * on * 0.6
    return core, ice, halo

def paint(layers):
    core, ice, halo = (np.max([l[i] for l in layers], axis=0) for i in range(3))
    a = np.clip(np.maximum(halo, ice), 0, 1)
    rgb = np.array([40, 130, 255.]) * (1 - ice[..., None]) + np.array([120, 218, 255.]) * ice[..., None]
    rgb = rgb * (1 - core[..., None]) + 255 * core[..., None]
    return Image.fromarray(np.dstack([rgb, a * 255]).clip(0, 255).astype('uint8'), 'RGBA')

N, S = 10, 288
yy, xx = np.mgrid[0:S * 2, 0:S * 2] / 2 - S / 2 + 0.25
strip = Image.new('RGBA', (N * S, S))
for f in range(N):
    head = -1 + 2.1 * min(1, (f + 1) / 4) ** 0.8
    tail = -1.6 + 2.6 * max(0, (f - 2) / (N - 2)) ** 1.1
    strip.paste(paint([stroke(xx, yy, 138, 17 * (1 - 0.35 * f / N), tail, head)]).resize((S, S), Image.LANCZOS), (f * S, 0))
strip.save(out / 'tajo_cruz_hielo.webp', quality=92, method=6)
c = np.sqrt(0.5); a, b = (xx + yy) * c, (yy - xx) * c
paint([stroke(a, b, 138, 21), stroke(b, a, 138, 21)]).resize((S, S), Image.LANCZOS).save(out / 'cruz_hielo.webp', quality=92, method=6)
if len(sys.argv) > 2:
    s = Image.new('RGB', (N * S // 2 + S, S), (58, 84, 46)); t = strip.resize((N * S // 2, S // 2)); s.paste(t, (0, 70), t)
    x = Image.open(out / 'cruz_hielo.webp').convert('RGBA'); s.paste(x, (N * S // 2, 0), x); s.save(sys.argv[2])
