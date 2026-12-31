"""Iguala el cuerpo de Rayo en las diagonales hacia abajo con el del resto de direcciones: la cabeza y el torso eran más pequeños.
   python -I diagonal_rayo.py <carpeta original> <carpeta destino>"""
import sys, os, json
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image
from scipy import ndimage as nd
A, B = sys.argv[1:3]; c = json.load(open(A + '/sprite.json')); H = c['alto']; HEAD, BODY, WIDE, CHIN = 1.12, .945, 1.07, 78
for f in sorted(os.listdir(A)):
    if not f.endswith(('_abajo_derecha.webp', '_abajo_izquierda.webp')): continue
    im = Image.open(f'{A}/{f}').convert('RGBa'); pose = f[:-5].replace('_abajo_derecha', '').replace('_abajo_izquierda', ''); W = min(c['ancho'].get(pose, H), im.width); src = np.asarray(im).astype(float); out = np.zeros_like(src); fr = []
    for y in range(0, im.height - H + 1, H):
        for x in range(0, im.width - W + 1, W):
            q = src[y:y + H, x:x + W]; a = q[..., 3] > 128
            if a.sum() < 200: continue
            v = q[..., :3]; hair = a & (v.min(-1) > 150) & (v.max(-1) - v.min(-1) < 45); hair[int(H * .42):] = 0; ys = np.where(a.any(1))[0]; fr.append((y, x, q, ys[0], ys[-1], np.where(hair)[1].mean()))
    cx = np.median([t[5] for t in fr]); base = np.median([t[4] for t in fr])
    for y, x, q, top, _, hx in fr:
        neck = top + CHIN; Y, X = np.mgrid[:H, :W].astype(float); out_neck = base - (base - neck) * BODY; d = (Y - out_neck) / 7; t = np.clip(.5 + d / 2, 0, 1); t = t * t * (3 - 2 * t)   # 0 cabeza, 1 cuerpo
        sy = np.where(Y < out_neck, neck + (Y - out_neck) / HEAD, neck + (Y - out_neck) / BODY); k = HEAD * (1 - t) + WIDE * t; sx = cx + (X - cx) / k
        r = np.dstack([nd.map_coordinates(q[..., i], [sy, sx], order=3, mode='constant') for i in range(4)]); r[..., 3] = np.clip(r[..., 3], 0, 255); r[..., :3] = np.clip(r[..., :3], 0, r[..., 3:]); out[y:y + H, x:x + W] = r
    Image.fromarray(out.round().astype(np.uint8), 'RGBa').convert('RGBA').save(f'{B}/{f}', quality=92, method=5); print(f, len(fr), W)
