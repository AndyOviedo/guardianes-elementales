"""Globos de emoción de los diálogos, iconos del clima y corcho de pesca: siluetas infladas y pintadas con brillo.
python -I globos.py <carpeta de librerías> <raíz del proyecto>"""
import sys, os
sys.path.insert(0, sys.argv[1]); ROOT = sys.argv[2]
import numpy as np
from math import sin, cos, pi, tau
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as nd
N, K = 128, 4; M = N * K
def mask(f):
    im = Image.new('L', (M, M)); d = ImageDraw.Draw(im); f(d); return np.asarray(im) > 127
P = lambda *pts: [(x * K, y * K) for x, y in pts]
def el(d, x, y, r, r2=None, a=0, fill=255):
    r2 = r2 or r; d.polygon([((x + cos(t) * r * cos(a) - sin(t) * r2 * sin(a)) * K, (y + cos(t) * r * sin(a) + sin(t) * r2 * cos(a)) * K) for t in np.linspace(0, tau, 90)], fill=fill)
def line(d, pts, w, fill=255):
    p = P(*pts); d.line(p, fill=fill, width=int(w * K), joint='curve')
    for x, y in p: d.ellipse([x - w * K / 2, y - w * K / 2, x + w * K / 2, y + w * K / 2], fill=fill)
arc = lambda x, y, r, a, b, n=40: [(x + cos(t) * r, y + sin(t) * r) for t in np.linspace(a, b, n)]
c3 = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float) / 255
def inflar(m, dark, mid, light, out='2a1630', o=4.2, puff=11, rim=True):
    """Relieve a partir de la distancia al borde, luz desde arriba a la izquierda, brillo y contorno."""
    d = nd.distance_transform_edt(m) / K; h = np.sqrt(np.clip(1 - (1 - np.clip(d / puff, 0, 1)) ** 2, 0, 1)) * puff; h = nd.gaussian_filter(h, K * 1.1)
    gy, gx = np.gradient(h * K); n = np.dstack([-gx, -gy, np.full_like(h, 1.5)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    L = np.array([-.5, -.68, .54]); lit = np.clip(n @ L * .62 + .42, 0, 1)
    yy = np.mgrid[:M, :M][0] / M; lit = np.clip(lit + (.5 - yy) * .22, 0, 1)[..., None]
    rgb = np.where(lit < .5, c3(dark) + (c3(mid) - c3(dark)) * lit * 2, c3(mid) + (c3(light) - c3(mid)) * (lit * 2 - 1))
    H = L + [0, 0, 1]; H /= np.linalg.norm(H); sp = np.clip(n @ H, 0, 1) ** 46; rgb = rgb + sp[..., None] * .85
    if rim: rgb = rgb + (np.clip(n @ np.array([.55, .7, .1]), 0, 1) ** 3)[..., None] * c3(light) * .28
    a = nd.gaussian_filter(m.astype(float), 1.2); ring = np.clip(o + .5 - nd.distance_transform_edt(~m) / K, 0, 1)
    A = np.maximum(a, ring); C = rgb * a[..., None] + c3(out) * (1 - a[..., None])
    return np.dstack([np.clip(C, 0, 1), A])
def over(*ls):
    o = np.zeros((M, M, 4))
    for l in ls:
        a, b = l[..., 3:], o[..., 3:]; A = a + b * (1 - a); o = np.dstack([(l[..., :3] * a + o[..., :3] * b * (1 - a)) / np.maximum(A, 1e-6), A])
    return o
def plano(m, col, al=1): return np.dstack([np.broadcast_to(c3(col), (M, M, 3)), nd.gaussian_filter(m.astype(float), 1.2) * al])
def save(im, name, box=None, size=96):
    i = Image.fromarray((np.clip(im, 0, 1) * 255).astype(np.uint8)); i = i.crop(i.getbbox() if box is None else [v * K for v in box]); i.thumbnail((size, size), Image.LANCZOS)
    os.makedirs(os.path.dirname(f'{ROOT}/assets/interfaz/{name}'), exist_ok=True); i.save(f'{ROOT}/assets/interfaz/{name}.webp', quality=92, method=6); return i
F = ImageFont.truetype('C:/Windows/Fonts/seguibl.ttf', 112 * K)
def glifo(ch, x=64, y=64, k=1., ang=0):
    im = Image.new('L', (M, M)); f = F.font_variant(size=int(112 * K * k)); ImageDraw.Draw(im).text((x * K, y * K), ch, fill=255, font=f, anchor='mm'); return np.asarray(im.rotate(ang, Image.BICUBIC, center=(x * K, y * K))) > 127
RED, BLUE, GOLD, PINK, VIO = ('8e1020', 'f0343c', 'ffb09a'), ('1450a8', '3fa8f4', 'd4f6ff'), ('b65a08', 'ffc22e', 'fff6b0'), ('b01858', 'ff5f96', 'ffd0e0'), ('4a2a9a', '9a6cf0', 'e6d4ff')
def drop(d, x, y, r): d.polygon(P(*([(x, y - r * 2.1)] + arc(x, y, r, -.42, pi + .42))), fill=255)
def heart(d, x=64, y=62, k=1): d.polygon([((x + k * 2.9 * 16 * sin(t) ** 3 * .95) * K, (y - k * 2.9 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))) * K) for t in np.linspace(0, tau, 200)], fill=255)
def estrella(d, x, y, R, r, n=4, a=-pi / 2): d.polygon(P(*[(x + cos(a + i * pi / n) * (r if i % 2 else R), y + sin(a + i * pi / n) * (r if i % 2 else R)) for i in range(2 * n)]), fill=255)
def nota(d): el(d, 38, 96, 17, 12, -.35); el(d, 88, 86, 17, 12, -.35); line(d, [(51, 92), (51, 32)], 9); line(d, [(101, 82), (101, 22)], 9); d.polygon(P((47, 26), (105, 15), (105, 38), (47, 49)), fill=255)
def vena(d):
    for i in range(4):
        a = i * pi / 2 + pi / 4; x, y = 64 + cos(a) * 15, 64 + sin(a) * 15; e, f = (cos(a - pi / 4), sin(a - pi / 4)), (cos(a + pi / 4), sin(a + pi / 4))
        line(d, [(x + e[0] * 36, y + e[1] * 36), (x + e[0] * 12, y + e[1] * 12), (x + (e[0] + f[0]) * 4, y + (e[1] + f[1]) * 4), (x + f[0] * 12, y + f[1] * 12), (x + f[0] * 36, y + f[1] * 36)], 13)
def llama(d): d.polygon(P(*[(64, 8), (78, 30), (88, 44), (94, 38), (104, 62), (106, 84), (94, 106), (76, 118), (52, 118), (32, 106), (22, 84), (25, 62), (36, 44), (42, 54), (50, 34)]), fill=255)
def llama2(d): d.polygon(P((66, 58), (78, 76), (84, 92), (76, 110), (62, 115), (48, 110), (42, 94), (50, 80), (56, 86)), fill=255)
def cara(ojos):
    y = inflar(mask(lambda d: el(d, 64, 64, 50)), 'c06a0a', 'ffcf3a', 'fff8c0', puff=34); return over(y, plano(mask(ojos), '4a2208'))
def risa(d):
    for x in (44, 84): line(d, [(x - 10, 46), (x, 57), (x - 10, 62)] if x < 64 else [(x + 10, 46), (x, 57), (x + 10, 62)], 6)
    d.pieslice([38 * K, 50 * K, 90 * K, 104 * K], 8, 172, fill=255)
def feliz(d):
    for x in (45, 83): line(d, arc(x, 58, 9, pi * 1.08, pi * 1.92), 6)
    line(d, arc(64, 62, 24, .25, pi - .25), 6.5)
def triste(d):
    for x in (45, 83): el(d, x, 58, 6, 8)
    line(d, arc(64, 96, 17, pi + .35, tau - .35), 6); line(d, [(34, 44), (52, 38)], 5); line(d, [(94, 44), (76, 38)], 5)
def susto(d):
    for x in (45, 83): el(d, x, 54, 7, 10)
    line(d, [(38 + i * 7.4, 88 + (5 if i % 2 else -4)) for i in range(8)], 6)
mejillas = plano(mask(lambda d: (el(d, 32, 72, 8, 5), el(d, 96, 72, 8, 5))), 'ff7a5a', .75)
bulbo = mask(lambda d: (el(d, 64, 50, 36), d.polygon(P((42, 74), (86, 74), (78, 92), (50, 92)), fill=255)))
ICON = {
    'sorpresa': inflar(glifo('!', 64, 60, 1.05, -8), *RED), 'duda': inflar(glifo('?', 64, 58, 1, 7), *BLUE),
    'silencio': inflar(mask(lambda d: [el(d, x, 64, 13) for x in (26, 64, 102)]), '3a3652', '8f8aac', 'eeeaff', puff=12), 'enfado': inflar(mask(vena), *RED, puff=8),
    'alegria': over(cara(feliz), mejillas), 'risa': over(cara(risa), plano(mask(lambda d: d.pieslice([48 * K, 80 * K, 80 * K, 106 * K], 190, 350, fill=255)) & mask(risa), 'ff6a5a')),
    'amor': inflar(mask(heart), *PINK, puff=22), 'idea': over(inflar(mask(lambda d: (d.rounded_rectangle([50 * K, 88 * K, 78 * K, 114 * K], 7 * K, fill=255))), '4a4a66', '9a9ab8', 'f0f0ff'), inflar(bulbo, 'd07a08', 'ffdf4a', 'fffce0', puff=30), plano(mask(lambda d: line(d, [(56, 84), (54, 58), (64, 66), (74, 58), (72, 84)], 4)), 'b85a10')),
    'sudor': inflar(mask(lambda d: (drop(d, 54, 82, 27), drop(d, 98, 48, 14))), *BLUE, puff=18), 'miedo': over(inflar(mask(lambda d: el(d, 64, 64, 50)), '3a4a9a', '9cb8f4', 'f0f6ff', puff=34), plano(mask(susto), '241a50'), plano(mask(lambda d: [line(d, [(x, 20 + abs(x - 64) * .3), (x, 38)], 3.5) for x in (44, 54, 64, 74, 84)]), '4a4aa8', .8)),
    'sueno': inflar(glifo('Z', 42, 84, .62, 8) | glifo('Z', 78, 54, .46, 8) | glifo('Z', 104, 28, .32, 8), *VIO, puff=8), 'musica': inflar(mask(nota), *VIO, puff=10),
    'triste': over(inflar(mask(lambda d: el(d, 64, 64, 50)), '2a58a8', '7cbcf6', 'e8f8ff', puff=34), plano(mask(triste), '14205a'), inflar(mask(lambda d: drop(d, 94, 88, 11)), *BLUE, o=3, puff=8)),
    'animo': over(inflar(mask(llama), 'b81c08', 'ff6a18', 'ffc84a', puff=18), plano(mask(llama2), 'ffe878')),
    'brillo': inflar(mask(lambda d: (estrella(d, 52, 72, 46, 13), estrella(d, 98, 30, 25, 7))), *GOLD, puff=12),
}
nube = lambda y=0: mask(lambda d: (el(d, 40, 56 + y, 24), el(d, 68, 42 + y, 31), el(d, 94, 58 + y, 22), d.rounded_rectangle([18 * K, (52 + y) * K, 114 * K, (80 + y) * K], 14 * K, fill=255)))
GRIS, OSC, BLA = ('5a6890', 'a8b8dc', 'f4f8ff'), ('282848', '5c5c88', 'b0b0dc'), ('90a0c8', 'dfe8fa', 'ffffff')
copo = lambda x, y, r: mask(lambda d: [(line(d, [(x - cos(a) * r, y - sin(a) * r), (x + cos(a) * r, y + sin(a) * r)], r * .2), [line(d, [(x + cos(a + s * pi) * r * .55, y + sin(a + s * pi) * r * .55), (x + cos(a + s * pi) * r * .55 + cos(a + s * pi + e) * r * .36, y + sin(a + s * pi) * r * .55 + sin(a + s * pi + e) * r * .36)], r * .17) for s in (0, 1) for e in (-.9, .9)]) for a in (pi / 2, pi / 6, -pi / 6)])
CLIMA = {
    'lluvia': over(inflar(mask(lambda d: [drop(d, x, y, 8) for x, y in ((36, 108), (64, 116), (92, 108))]), *BLUE, o=3.5, puff=7), inflar(nube(), *GRIS, puff=22)),
    'tormenta': over(inflar(nube(-4), *OSC, puff=22), inflar(mask(lambda d: d.polygon(P((70, 58), (44, 96), (62, 96), (52, 124), (88, 84), (70, 84), (84, 58)), fill=255)), *GOLD, puff=8)),
    'viento': inflar(mask(lambda d: (line(d, [(12, 50)] + arc(84, 34, 16, pi / 2, -pi * .9), 10), line(d, [(24, 70), (112, 70)] , 10), line(d, [(12, 90)] + arc(76, 106, 16, -pi / 2, pi * .9), 10))), '2a8a80', '9ff0dc', 'f4fffa', puff=7),
    'nieve': inflar(copo(64, 64, 50), '3a8ad0', 'b4e6ff', 'ffffff', puff=7), 'ceniza': over(inflar(nube(-4), '3a2a30', '7a6468', 'd0b8b0', puff=22), inflar(mask(lambda d: [el(d, x, y, r) for x, y, r in ((36, 96, 7), (62, 110, 8), (90, 98, 7))]), 'a82c08', 'ff8a2a', 'ffe08a', o=3.5, puff=6)),
}
# Globo: papel crema con borde grueso y la punta abajo a la izquierda.
def globo(d): el(d, 66, 54, 54, 45); d.polygon(P((22, 74), (54, 92), (16, 122)), fill=255)
G = mask(globo); dd = nd.distance_transform_edt(G) / K; yy = np.mgrid[:M, :M][0] / M
paper = c3('fffdf4') * (1 - yy[..., None] * .16); paper = paper * (1 - .16 * np.clip(1 - dd / 9, 0, 1)[..., None] * np.clip(yy * 1.7 - .25, 0, 1)[..., None])
ring = np.clip(5 - nd.distance_transform_edt(~G) / K, 0, 1); ga = nd.gaussian_filter(G.astype(float), 1.2)
bub = np.dstack([paper * ga[..., None] + c3('2a1630') * (1 - ga[..., None]), np.maximum(ga, ring)])
save(bub, 'globos/globo', (0, 0, 128, 128), 220)
# Corcho: bola roja y blanca con su palito.
bola = mask(lambda d: el(d, 64, 70, 36)); mit = mask(lambda d: d.rectangle([0, 0, 128 * K, 68 * K], fill=255))
rojo, blanco = inflar(bola, *RED, puff=30), inflar(bola, '8a90b0', 'f2f2fa', 'ffffff', puff=30); cor = np.where(mit[..., None], rojo, blanco)
save(over(inflar(mask(lambda d: line(d, [(64, 12), (64, 40)], 9)), 'a06010', 'ffd870', 'fffbe0', puff=6), cor), 'corcho', size=96)
if __name__ == '__main__':
    ims = [save(v, f'globos/{k}') for k, v in ICON.items()] + [save(v, f'clima/{k}', size=72) for k, v in CLIMA.items()]
    b = Image.open(f'{ROOT}/assets/interfaz/globos/globo.webp').convert('RGBA'); S = Image.new('RGB', (1760, 760), (74, 96, 70))
    for i, k in enumerate(ims):
        x, y = (i % 7) * 240 + 10, (i // 7) * 250 + 10
        if i < len(ICON): S.paste(b, (x, y), b)
        S.paste(k, (x + 113 - k.width // 2, y + 92 - k.height // 2), k)
    c = Image.open(f'{ROOT}/assets/interfaz/corcho.webp').convert('RGBA'); S.paste(c, (1640, 620), c); S.save(os.environ.get('VER', ROOT + '/ver.png'))
