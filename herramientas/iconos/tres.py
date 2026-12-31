"""Iconos de las habilidades de Metal, Flora y Astral, con sus efectos 3D. PYLIB=... python -I tres.py <assets>"""
import os, sys, math; sys.path.insert(0, os.environ['PYLIB']); A = sys.argv[1]
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
N, Z = 192, 384
def fx(n, i, w=None): a = Image.open(f'{A}/efectos/{n}.webp').convert('RGBA'); w = w or a.height; return a.crop((i * w, 0, i * w + w, a.height))
def new(): return Image.new('RGBA', (Z, Z))
def put(o, s, x, y, size, ang=0, k=1.):
    s = s.crop(s.getbbox()); r = size / max(s.size); s = s.resize((round(s.width * r), round(s.height * r)), Image.LANCZOS)
    if ang: s = s.rotate(ang, Image.BICUBIC, expand=True)
    if k != 1: s.putalpha(s.getchannel('A').point(lambda v: min(255, int(v * k))))
    t = new(); t.paste(s, (round(x - s.width / 2), round(y - s.height / 2))); o.alpha_composite(t)
def halo(o, c, r=13, k=.9): a = o.getchannel('A').filter(ImageFilter.GaussianBlur(r)).point(lambda v: int(min(255, v * k))); g = Image.new('RGBA', o.size, c + (0,)); g.putalpha(a); g.alpha_composite(o); return g
def save(n, o): b = o.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox(); o = o.crop(b); s = (N - 8) / max(o.size); o = o.resize((round(o.width * s), round(o.height * s)), Image.LANCZOS); t = Image.new('RGBA', (N, N)); t.paste(o, ((N - o.width) // 2, (N - o.height) // 2)); t.save(f'{A}/interfaz/cartas/{n}.webp', quality=92, method=6)
def trail(o, x0, y0, x1, y1, w, c):
    y, x = np.mgrid[:Z, :Z].astype(float); dx, dy = x1 - x0, y1 - y0; L = dx * dx + dy * dy; t = np.clip(((x - x0) * dx + (y - y0) * dy) / L, 0, 1); d = np.hypot(x - x0 - dx * t, y - y0 - dy * t) / (w * (1 - t) ** .8 + .5); al = np.clip(1.3 - d * 1.3, 0, 1) * (1 - t) ** .6; q = np.clip(1 - d * 1.9, 0, 1)[..., None]
    o.alpha_composite(Image.fromarray(np.dstack([np.array(c) * (1 - q) + 255 * q, al * 255]).astype(np.uint8)))
BL, GR, VI = (110, 130, 255), (150, 235, 60), (130, 80, 255); P = math.pi
o = new(); put(o, fx('polo_metal', 2), 192, 192, 330, k=1.5)
for i in range(6): a = i * P / 3 + .5; put(o, fx('esquirla3d_metal', 0 if i % 2 else 6), 192 + math.cos(a) * 146, 192 + math.sin(a) * 146, 96, 180 - math.degrees(a))
put(o, fx('polo_metal', 2).crop((76, 76, 148, 148)), 192, 192, 128); save('campo', halo(o, BL))
o = new()
for i, (n, f, s) in enumerate((('a', 7, 200), ('b', 1, 196), ('a', 1, 196))): a = -P / 2 + i * 2 * P / 3; put(o, fx(f'placa3d_{n}_metal', f), 192 + math.cos(a) * 98, 200 + math.sin(a) * 98, s)
put(o, fx('impacto_metal', 1), 192, 200, 120); save('placas', halo(o, BL))
o = new()
for d, s, f in ((-34, 250, 6), (34, 250, 1), (0, 310, 0)): a = math.radians(45 + d); trail(o, 70 + 185 * math.cos(a), 314 - 185 * math.sin(a), 60, 324, 20, (120, 150, 255)); put(o, fx('esquirla3d_metal', f), 70 + 185 * math.cos(a), 314 - 185 * math.sin(a), s, 45 + d)
save('esquirlas', halo(o, BL))
o = new()
for i in range(8): a = i * P / 4 + .2; put(o, fx('hoja3d_flora', (0, 7)[i % 2]), 192 + math.cos(a) * 112, 192 + math.sin(a) * 112, 166 if i % 2 else 186, -math.degrees(a))
put(o, fx('flor_flora', 6), 192, 192, 170); save('hojas', halo(o, GR))
o = new(); put(o, fx('planta_flora', 8, 288), 192, 192, 360); save('carnivoras', halo(o, GR))
s = np.asarray(fx('liana_flora', 0, 256)).astype(float); s = np.concatenate([s, s, s, s], 1); y, x = np.mgrid[:Z, :Z].astype(float); a = (np.arctan2(y - 192, x - 192) / (2 * P)) % 1; r = np.hypot(x - 192, y - 192)
q = np.concatenate([s[..., :3] * s[..., 3:] / 255, s[..., 3:]], -1); c = np.stack([nd.map_coordinates(q[..., k], [(134 - r) / 1.25 + 40, a * 1024], order=1, mode='constant') for k in range(4)], -1); c[..., :3] = c[..., :3] * 255 / np.maximum(c[..., 3:], 1)
o = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA'); put(o, fx('flor_flora', 6), 192, 192, 210); save('lianas', halo(o, GR))
o = new(); put(o, fx('agujero_astral', 3), 192, 192, 380, 18, 1.35); save('singularidad', halo(o, VI, 8, .7))
o = new()
for X, Y, s, f in ((292, 176, 104, 1), (112, 292, 122, 11), (232, 268, 236, 0)): trail(o, X, Y, X - s * .95 if X - s * .95 > 4 else 4, max(4, Y - s * 1.25), s * .3, (150, 100, 255)); put(o, fx('estrella3d_astral', f), X, Y, s)
save('estrellas', halo(o, VI))
o = new(); put(o, fx('circulo_astral', 0), 192, 192, 372, k=.9); put(o, fx('estrella3d_astral', 0).crop((28, 28, 100, 100)), 192, 192, 104)
for i, (n, z) in enumerate((('a', 214), ('b', 132), ('c', 140))): a = -P * .72 + i * 2 * P / 3; put(o, fx(f'planeta3d_{n}_astral', 2), 192 + math.cos(a) * 108, 192 + math.sin(a) * 108, z)
save('planetas', halo(o, VI))
