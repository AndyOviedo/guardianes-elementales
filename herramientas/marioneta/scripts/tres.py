"""Metal, Flora y Astral: de sus láminas a las tiras del juego.
   PYLIB=... python -I tres.py PROYECTO TRABAJO personaje medir|pedir|montar   (en medio: rife/py313/python.exe rife/mid.py rife/tr_personaje.json)
   Lienzo de trabajo 720x384, pies en y=376 y a doble tamaño que en el juego."""
import os, sys, json
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
P, S, WHO, STEP = sys.argv[1:5]
W, H, CX, FY = 720, 384, 360, 376
# Escala de cada hoja, columnas, y por fila: arriba, abajo, suelo y eje del cuerpo dentro de la celda.
SHEETS = {
    'metal': dict(k=(2.74, 1.39), cols=8, rows=[(0, 128, 123), (128, 254, 249), (254, 380, 373), (380, 506, 499), (506, 634, 628), (634, 756, 752)]),
    'flora': dict(k=(2.56, 1.5), cols=8, rows=[(0, 156, 147), (156, 308, 298), (308, 456, 446), (456, 610, 600), (610, 756, 748)]),
    'astral': dict(k=(2.86, 0), cols=10, rows=[(0, 128, 124), (128, 254, 248), (254, 382, 374), (382, 506, 497), (506, 636, 628), (636, 756, 752)]),
}
Q = SHEETS[WHO]
_a = {}
def sheet(n):
    if n not in _a: a = np.array(Image.open(f'{P}/laminas_originales/personajes3/{WHO}_0{n}.webp').convert('RGBA')); a[a[..., 3] < 12] = 0; _a[n] = a
    return _a[n]
def place(a, box, k, cx, fy):
    """Recorta una caja y la pone en el lienzo con el eje y el suelo en su sitio."""
    x0, y0, x1, y1 = box; o = np.zeros_like(a); o[y0:y1, x0:x1] = a[y0:y1, x0:x1]; m = o[..., 3] > 12; lab, n = nd.label(m, np.ones((3, 3)))
    if n:  # trozos sueltos del cuadro vecino que asoman por el borde
        for i, s in enumerate(nd.find_objects(lab)):
            w = s[1].stop - s[1].start
            if (s[1].start <= x0 or s[1].stop >= x1) and w < 9: o[lab == i + 1] = 0
    return Image.fromarray(o).convert('RGBa').transform((W, H), Image.AFFINE, (1 / k, 0, cx - CX / k, 0, 1 / k, fy - FY / k), Image.BICUBIC).convert('RGBA')
def head(im):
    a = np.asarray(im); m = (a[..., 3] > 200); m[230:] = 0; m[:, :CX - 110] = 0; m[:, CX + 110:] = 0
    return m
def cell(r, c, dx=0):
    y0, y1, fy = Q['rows'][r]; w = 1344 / Q['cols']; return place(sheet(1), (round(c * w), y0, round((c + 1) * w), y1), Q['k'][0], (c + .5) * w + dx, fy)
def grid(ims, name, box, z, cols):
    w, h = (box[2] - box[0]) * z, (box[3] - box[1]) * z; o = Image.new('RGB', (w * cols, h * -(-len(ims) // cols)), (70, 120, 90)); d = ImageDraw.Draw(o)
    for i, im in enumerate(ims):
        X, Y = i % cols * w, i // cols * h; q = im.crop(box).resize((w, h), 3); o.paste(q, (X, Y), q)
        for x in range(-(-box[0] // 20) * 20, box[2], 20): d.line((X + (x - box[0]) * z, Y, X + (x - box[0]) * z, Y + h), fill=(170, 215, 175)); d.text((X + (x - box[0]) * z + 2, Y + 1), str(x), fill='white')
        for y in range(-(-box[1] // 20) * 20, box[3], 20): d.line((X, Y + (y - box[1]) * z, X + w, Y + (y - box[1]) * z), fill=(170, 215, 175)); d.text((X + 2, Y + (y - box[1]) * z), str(y), fill='yellow')
    o.save(name)
sys.path.insert(0, os.path.join(P, 'herramientas/monstruos'))
from paso import walk, leg
N = 16
over = lambda *l: (lambda o: ([o.alpha_composite(q) for q in l], o)[1])(Image.new('RGBA', l[0].size))
def mask(p, soft=.9):
    m = Image.new('L', (W * 2, H * 2)); d = ImageDraw.Draw(m)
    for q in (p if isinstance(p[0][0], (tuple, list)) else [p]): d.polygon([(x * 2, y * 2) for x, y in q], fill=255)
    return nd.gaussian_filter(np.asarray(m.resize((W, H), 3)) / 255., soft)
def alpha(im, k): a = np.array(im).astype(float); a[..., 3] *= k; return Image.fromarray(a.round().astype('uint8'))
def solo(im, least=60, near=None):
    """Quita motas y hebras sueltas que deja el corte (dentro de `near`)."""
    a = np.array(im); lab, n = nd.label(a[..., 3] > 40, np.ones((3, 3))); z = np.bincount(lab.ravel()); bad = (z < least)[lab] & (lab > 0)
    if near is not None: bad &= near
    a[nd.binary_dilation(bad, iterations=2) & ((lab == 0) | bad)] = 0; return Image.fromarray(a)
take = lambda im, p: alpha(im, mask(p))
def drop(im, p):
    m = mask(p); low = np.mgrid[:H, :W][0] > 322; least = 260 if WHO == 'metal' else 700; return solo(solo(alpha(im, 1 - m), 260, nd.binary_dilation(m > .1, iterations=14)), least, nd.binary_dilation(m > .1, iterations=30) & low)
aff = lambda im, m: im.convert('RGBa').transform(im.size, Image.AFFINE, m, Image.BICUBIC).convert('RGBA')
shift = lambda im, dx, dy=0: aff(im, (1, 0, -dx, 0, 1, -dy))
lean = lambda im, d: aff(im, (1, d, -d * FY, 0, 1, 0))
turn = lambda im, deg, c, mv=(0, 0): im.convert('RGBa').rotate(deg, Image.BICUBIC, center=c, translate=mv).convert('RGBA')
flip = lambda im: im.transpose(Image.FLIP_LEFT_RIGHT)
skew = lambda im: aff(im, (1 / .94, -.03, CX - CX / .94 + .03 * FY, 0, 1, 0))
dark = lambda im, k: Image.merge('RGBA', [c.point(lambda v: int(v * k)) for c in im.split()[:3]] + [im.split()[3]])
def warp(im, fx=None, fy=None):
    a = np.asarray(im.convert('RGBa')).astype(float); yy, xx = np.mgrid[:H, :W].astype(float); x, y = xx - (fx(xx, yy) if fx else 0), yy - (fy(xx, yy) if fy else 0)
    return Image.fromarray(np.dstack([nd.map_coordinates(a[..., c], [y, x], order=1) for c in range(4)]).round().astype('uint8'), 'RGBa').convert('RGBA')
def breathe(im, i, n=8): u = .5 - .5 * np.cos(2 * np.pi * i / n); return warp(im, fy=lambda x, y: -2.6 * u * np.clip((330 - y) / 130, 0, 1))
def sway(im, t, amp=3.5): return warp(im, fx=lambda x, y: amp * np.sin(2 * np.pi * t - (y - 240) / 60) * np.clip((y - 240) / 110, 0, 1) ** 1.5 * np.clip(abs(x - CX) / 45, 0, 1), fy=lambda x, y: -3 * abs(np.sin(2 * np.pi * t)))
R = {
 'metal': dict(side=(1, 4), rig=dict(bob=3, legs=[leg([(320, 338), (335, 346), (356, 322), (356, 345), (358, 380), (320, 380)], (352, 285), (356, 325), (358, 358), .5, 19, 11, 1, of=1), leg([(357, 292), (387, 290), (388, 322), (386, 350), (400, 358), (400, 374), (366, 374), (360, 340)], (370, 285), (374, 325), (376, 359), 0, 19, 11)], sway=[((312, 315), 38, (335, 280), 7, .1)], dim=1),
   fl=[(322, 296), (357, 296), (357, 325), (350, 345), (350, 380), (316, 380), (322, 345)], fr=[(364, 296), (394, 296), (394, 325), (392, 345), (406, 380), (368, 380), (370, 330)], fy=296, fcut=[(324, 303), (396, 303), (394, 335), (408, 381), (314, 381), (328, 335)],
   bl=[(316, 335), (346, 338), (350, 380), (314, 380)], br=[(364, 338), (392, 334), (400, 380), (364, 380)], by=318, bcut=[(316, 334), (330, 331), (346, 336), (357, 306), (367, 336), (384, 331), (396, 334), (400, 381), (314, 381)],
   atk=((5, (4, 5, 6)), 20, [(248, 381), (248, 345), (272, 325), (300, 308), (328, 292), (360, 291), (374, 302), (386, 320), (402, 352), (402, 381)]), atkF=(4, (0, 1, 3)), atkB=(4, (4, 5, 7)), dash=[(3, (4, 5, 6, 7)), (2, (0, 1, 2, 3)), (2, (4, 5, 6, 7))],
   arm=((400, 210), [(388, 200), (408, 199), (421, 222), (430, 245), (433, 275), (427, 291), (411, 289), (407, 262), (398, 243), (390, 222)], [(340, 190), (391, 200), (389, 240), (396, 275), (340, 300)])),
 'flora': dict(side=(1, 4), rig=dict(bob=3, legs=[leg([(338, 297), (351, 293), (352, 310), (342, 327), (324, 343), (313, 357), (319, 377), (303, 380), (289, 362), (298, 342), (303, 325), (318, 312)], (348, 290), (320, 332), (303, 362), .5, 19, 11, 1, x=364), leg([(383, 292), (393, 290), (401, 318), (404, 345), (410, 356), (431, 361), (430, 371), (394, 380), (389, 358), (375, 342), (375, 328), (380, 312)], (380, 288), (388, 327), (396, 363), 0, 19, 11, x=364)], sway=[((268, 285), 45, (312, 230), 6, .1), ((252, 235), 34, (300, 190), 5, .3), ((358, 320), 22, (358, 280), 5, 0)], dim=1),
   fl=[(330, 298), (340, 289), (353, 304), (359, 320), (359, 380), (338, 380), (335, 345), (331, 318)], fr=[(368, 312), (380, 290), (393, 297), (396, 318), (386, 345), (386, 380), (361, 380), (361, 330)], fy=292, fcut=[(329, 300), (341, 290), (354, 306), (360, 324), (369, 310), (380, 289), (395, 298), (397, 320), (388, 381), (334, 381)],
   bl=[(325, 332), (346, 331), (353, 318), (354, 380), (330, 380)], br=[(358, 322), (384, 305), (387, 340), (383, 380), (357, 380)], by=305, bcut=[(325, 333), (345, 331), (354, 319), (384, 306), (389, 330), (387, 381), (330, 381)],
   atk=((4, (4, 5, 7)), 24, [[(250, 381), (254, 351), (280, 326), (300, 306), (310, 296), (329, 295), (329, 313), (312, 332), (292, 350), (300, 381)], [(355, 312), (360, 292), (373, 291), (383, 318), (386, 345), (414, 357), (414, 381), (360, 381), (350, 335)]]), atkF=(3, (0, 1, 3)), atkB=(3, (4, 6, 7)), dash=[(2, (6, 7)), (2, (0, 1)), (2, (2, 3))],
   arm=((400, 212), [(391, 213), (409, 211), (417, 235), (431, 262), (434, 281), (416, 282), (404, 252), (392, 232)], [(340, 200), (412, 205), (428, 240), (450, 300), (340, 300)])),
 'astral': dict(side=(1, 3, 1), rig=dict(bob=3, legs=[leg([(304, 341), (322, 340), (338, 346), (334, 354), (330, 362), (342, 374), (334, 380), (316, 373), (300, 362)], (350, 300), (330, 338), (316, 362), .5, 15, 9, 1, x=358), leg([(371, 339), (392, 335), (396, 352), (416, 360), (414, 371), (378, 378), (371, 362)], (372, 300), (380, 336), (384, 362), 0, 15, 9, x=358)], sway=[((275, 305), 42, (312, 255), 7, .1), ((298, 215), 24, (315, 195), 7, .3), ((402, 315), 20, (394, 280), 5, 0)], dim=1),
   fl=[(333, 336), (353, 338), (359, 346), (359, 380), (333, 380)], fr=[(369, 346), (374, 338), (394, 335), (394, 380), (369, 380)], fy=318, fcut=[[(333, 337), (354, 339), (360, 346), (360, 381), (333, 381)], [(368, 346), (374, 339), (394, 336), (394, 381), (368, 381)]],
   bl=[(320, 333), (348, 333), (351, 380), (322, 380)], br=[(357, 333), (384, 332), (384, 380), (357, 380)], by=312, bcut=[(320, 332), (350, 333), (384, 331), (386, 381), (320, 381)],
   atk=((5, (5, 7, 9)), 12, [[(296, 381), (290, 345), (300, 336), (318, 329), (337, 336), (328, 350), (344, 381)], [(362, 381), (362, 345), (374, 339), (392, 334), (398, 345), (416, 358), (416, 381)]]), atkF=(4, (0, 1, 3)), atkB=(4, (4, 7, 9)), dash=[(3, (6, 7, 8, 9)), (2, (0, 1, 3, 5)), (2, (6, 7, 8))], batk=[(312, 334), (346, 331), (380, 326), (381, 381), (312, 381)],
   arm=((400, 222), [(387, 224), (412, 218), (421, 245), (431, 270), (429, 286), (413, 285), (402, 263), (391, 249)], [(340, 200), (415, 222), (440, 260), (458, 300), (340, 310)])),
}[WHO]
def side(): r = R['side']; im = cell(*r[:2]); return flip(im) if len(r) > 2 else im
def pair(src, ls, y0, t, up):
    """De frente y de espaldas: cada pierna se encoge al levantarse y vuelve al suelo."""
    a = np.sin(2 * np.pi * t); o = []
    for p, u in zip(ls, (max(0, a), max(0, -a))):
        l = take(src, p); y = np.where((np.asarray(l)[..., 3] > 120).any(1))[0]; top, bot = y.min(), y.max() + 1
        if top > y0 + 6: cap = l.crop((0, top + 6, W, top + 12)).resize((W, top + 6 - y0)); q = Image.new('RGBA', (W, H)); q.paste(cap, (0, y0)); q.alpha_composite(l); l = dark(q, .92)
        z = (FY - y0) / (bot - y0) * (1 - up * u); o.append((u, aff(dark(l, 1 - .2 * u), (1, 0, 0, 0, 1 / z, y0 - y0 / z))))
    return over(*[l for u, l in sorted(o, key=lambda v: -v[0])])
def sheet2():
    """Poses de la segunda hoja: 4 de daño, 5 de caída y 5 de espera, cada una con su eje."""
    X = {'metal': [[(60, 285, 157), (375, 605, 525), (745, 960, 832), (1060, 1275, 1185)], [(20, 260, 145), (295, 535, 410), (540, 805, 668), (812, 1085, 935), (1075, 1344, 1205)], [(50, 210, 142), (315, 470, 405), (580, 740, 670), (845, 1000, 948), (1125, 1285, 1210)]],
         'flora': [[(60, 300, 180), (370, 615, 510), (725, 985, 850), (1040, 1300, 1170)], [(45, 250, 150), (275, 530, 410), (540, 800, 670), (805, 1068, 940), (1070, 1344, 1210)], [(50, 230, 135), (320, 500, 405), (585, 765, 672), (855, 1035, 940), (1125, 1310, 1210)]]}[WHO]
    Y = {'metal': [(0, 256, 246), (262, 500, 494), (505, 756, 750)], 'flora': [(0, 250, 243), (250, 500, 493), (500, 756, 748)]}[WHO]
    return [[place(sheet(2), (a, y0, b, y1), Q['k'][1], c, fy) for a, b, c in l] for l, (y0, y1, fy) in zip(X, Y)]
SWING = [12, 40, 78, 112, 136, 150, 157, 160, 164, 138, 102, 74, 56, 42, 27, 12]
LEAN = [0, .01, .02, .035, .05, .055, .06, .06, .055, 0, -.05, -.065, -.055, -.035, -.015, 0]
HAND = []
def throwing(full, torso):
    piv, arm, body = R['arm']; A = take(full, arm); A = A if WHO != 'flora' else (lambda a: Image.fromarray(np.dstack([a[..., :3], np.where((a[..., 2].astype(int) > a[..., 1] + 14) & (a[..., 2].astype(int) > a[..., 0] - 12), 0, a[..., 3])]).astype('uint8')))(np.array(A)); A = solo(A, 90); tip = sorted(arm, key=lambda p: -p[1])[:4]; hx, hy = np.mean(tip, 0); rest = np.degrees(np.arctan2(hx - piv[0], hy - piv[1])); L = np.hypot(hx - piv[0], hy - piv[1])
    def bare(im):
        a = np.array(im); yy, xx = np.mgrid[:H, :W]; h = nd.binary_dilation(mask(arm) > .05, iterations=2) & (np.hypot(xx - piv[0], yy - piv[1]) > 8); b = mask(body) > .5; src = ~nd.binary_dilation(h, iterations=3) & b & (a[..., 3] > 220) & (a[..., :3].max(-1) < (255 if WHO == 'metal' else 128)); j = nd.distance_transform_edt(~src, return_distances=False, return_indices=True); o = a.copy(); z = h & b; o[z] = a[j[0][z], j[1][z]]; o[h & ~b] = 0
        s = np.dstack([nd.gaussian_filter(o[..., c].astype(float), 1.3) for c in range(4)]); o[h] = s[h].astype('uint8'); return Image.fromarray(o)
    def frame(b, i):
        up = SWING[i]; z = 1 + .22 * min(1, up / 150); im = aff(A, (1 / z, 0, piv[0] - piv[0] / z, 0, 1 / z, piv[1] - piv[1] / z)); im = turn(im, max(0, up - rest), piv); a = np.radians(max(up, rest)); r = L * z + 20; h = (piv[0] + np.sin(a) * r, piv[1] + np.cos(a) * r); d = LEAN[i]
        return aff(over(b, im), (1, -d, d * FY, 0, 1, 0)), (h[0] + d * (h[1] - FY), h[1])
    o = [frame(bare(full), i) for i in range(16)]; HAND[:] = [h for _, h in o]; return [f for f, _ in o], [frame(bare(torso), i)[0] for i in range(16)]
def strips():
    o = {}; S0 = side(); F, B = cell(0, 0), cell(0, 4); rig = lambda: json.loads(json.dumps(R['rig']))
    o['caminar'] = walk(S0, rig(), N); o['piernas'] = walk(S0, rig(), N, 'piernas')
    fl = [pair(F, (R['fl'], R['fr']), R['fy'], i / N, .24) for i in range(N)]; bl = [pair(B, (R['bl'], R['br']), R['by'], i / N, .22) for i in range(N)]; fb, bb = drop(F, R['fcut']), drop(B, R['bcut'])
    o['piernas_abajo'], o['piernas_arriba'] = fl, bl
    o['caminar_abajo'] = [over(l, sway(fb, i / N)) for i, l in enumerate(fl)]; o['caminar_arriba'] = [over(l, sway(bb, i / N)) for i, l in enumerate(bl)]
    for v in ('abajo', 'arriba'): o[f'caminar_{v}_derecha'] = [skew(f) for f in o['caminar_' + v]]
    still = {'': S0, '_abajo': over(fl[0], fb), '_arriba': over(bl[0], bb)}
    for v, im in still.items(): o['quieto' + v] = [breathe(im, i) for i in range(8)]
    for v in ('abajo', 'arriba'): o[f'quieto_{v}_derecha'] = [skew(f) for f in o['quieto_' + v]]
    (row, cs), dx, cut = R['atk']; kick = (0, -.035, -.012)
    legs = take(cell(row, cs[0]), cut); T = [drop(cell(row, c), cut) for c in cs]
    o['atacar'] = [shift(over(legs, lean(t, k)), dx) for t, k in zip(T, kick)]; o['atacar_caminando'] = [shift(lean(t, k), dx) for t, k in zip(T, kick)]
    for v, (row, cs), cut, l in (('_abajo', R['atkF'], R['fcut'], fl[0]), ('_arriba', R['atkB'], R.get('batk', R['bcut']), bl[0])):
        T = [drop(cell(row, c), cut) for c in cs]; o['atacar_caminando' + v] = T; o['atacar' + v] = [over(l, t) for t in T]
    for p in ('atacar', 'atacar_caminando'): o[p + '_abajo_derecha'] = o[p]; o[p + '_arriba_derecha'] = [skew(f) for f in o[p + '_arriba']]
    for v, (row, cs) in zip(('', '_abajo', '_arriba'), R['dash']): o['dash' + v] = [cell(row, c) for c in cs]
    o['habilidad'] = [still['_abajo']] + [cell(R['atkF'][0], c) for c in (0, 1, 3)]
    full, torso = throwing(still['_abajo'], fb); o['lanzar'], o['lanzar_caminando'] = full, torso
    if WHO != 'astral':
        hurt, ko, idle = sheet2()
        for v, i in (('_abajo', 0), ('_arriba', 1), ('', 2), ('_izquierda', 3)): p = hurt[i]; o['herido' + v] = [lean(p, -.05), p]; o['herido_grave' + v] = [lean(p, -.09), p, lean(p, .03), p]
        o['morir'] = [hurt[0]] + ko; q = still['_abajo']; a, b, c, d, e = idle
        o['gesto_a'], o['gesto_b'], o['gesto_c'] = [q, e, c, c, c, a, a, e, q], [q, b, b, b, b, q], [q, e, d, d, d, d, e, q]
    else: astral(o, still, F)
    return o
def shut(im, eyes, skin):
    """Cierra los ojos: piel encima y una pestaña curva."""
    z = 4; o = im.resize((W * z, H * z), 3); d = ImageDraw.Draw(o)
    for x, y, w, h in eyes: d.ellipse(((x - w) * z, (y - h) * z, (x + w) * z, (y + h) * z), fill=skin); d.arc(((x - w) * z, (y - h * .7) * z, (x + w) * z, (y + h * .75) * z), 15, 165, fill=(38, 24, 52, 255), width=int(2.6 * z))
    o = o.resize((W, H), Image.LANCZOS); a = np.asarray(im)[..., 3]; o.putalpha(Image.fromarray(np.minimum(np.asarray(o)[..., 3], a))); return o
def star(o, x, y, r, col, k=1.):
    """Estrella de cuatro puntas con resplandor."""
    m = int(r * 2 + 3); x0, y0 = max(0, int(x) - m), max(0, int(y) - m); box = (x0, y0, min(W, x0 + 2 * m), min(H, y0 + 2 * m)); a = np.asarray(o.crop(box).convert('RGBa')).astype(float); yy, xx = np.mgrid[y0:box[3], x0:box[2]]; dx, dy = abs(xx - x), abs(yy - y)
    g = np.clip((np.clip(1.5 - (np.sqrt(dx / r) + np.sqrt(dy / r)) * 1.5, 0, 1) + .55 * np.exp(-(dx ** 2 + dy ** 2) / (r * .55) ** 2)) * k, 0, 1)[..., None]
    white = np.clip(1 - np.hypot(dx, dy) / (r * .35), 0, 1)[..., None]; c = np.array(col, float) * (1 - white) + 255 * white; src = np.dstack([c * g, 255 * g]); q = o.copy(); q.paste(Image.fromarray((src + a * (1 - g)).clip(0, 255).astype('uint8'), 'RGBa').convert('RGBA'), box[:2]); return q
EYES = dict(F=[(341, 161, 13, 11), (384, 161, 14, 11)], D=[(337, 169, 13, 11), (379, 168, 14, 11)])
def astral(o, still, F):
    """Sin láminas de daño, caída ni espera: salen de sus propios dibujos."""
    skin = tuple(int(v) for v in np.asarray(F)[176, 360, :3]) + (255,); d = shut(cell(2, 1), EYES['D'], skin); sd, bk = cell(5, 0), cell(2, 7)
    for v, p in (('_abajo', d), ('_arriba', bk), ('', sd)): h = [turn(p, 5, (CX, FY)), turn(p, 11, (CX, FY), (-3, 0)), turn(p, 7, (CX, FY))]; o['herido' + v] = h[:2]; o['herido_grave' + v] = [h[0], h[1], h[2], h[1]]
    arma = Image.open(f'{P}/laminas_originales/personajes3/arma_astral.webp').convert('RGBA'); arma = arma.crop(arma.getbbox()); arma.thumbnail((262, 262), Image.LANCZOS); fr = []; n = 18
    for i in range(n):
        t = i / (n - 1); fall = min(1, t / .62); e = fall * fall * (2.2 - 1.2 * fall); deg = 11 + 74 * e; hop = 34 * np.sin(np.pi * min(1, t / .6)); bounce = 7 * max(0, np.sin(np.pi * (t - .62) / .2)) if .62 < t < .82 else 0; im = turn(d, deg, (CX, FY - 60)); ys = np.where((np.asarray(im)[..., 3] > 120).any(1))[0].max() + 1; im = shift(im, 26 * e, FY - ys - hop * (1 - fall ** 3) - bounce)
        k = Image.new('RGBA', (W, H)); g = min(1, t / .72); q = arma.rotate(-20 - 250 * g, Image.BICUBIC, expand=True); k.paste(q, (int(CX + 80 + 95 * g - q.width / 2), int(150 - 90 * np.sin(np.pi * g) + 190 * g * g - q.height / 2 - (0 if g < 1 else 0))), q)
        ys = np.where((np.asarray(k)[..., 3] > 120).any(1))[0]; k = shift(k, 0, min(0, FY + 4 - ys.max() - 1)) if len(ys) else k; fr.append(over(k, im))
    o['morir'] = fr
    calm = shut(still['_abajo'], EYES['F'], skin); a, b = [], []; n = 40
    for i in range(n):
        # Medita: se eleva y varias estrellas giran a su alrededor.
        t = i / n; k = np.clip(min(t, 1 - t) * 6, 0, 1); k = k * k * (3 - 2 * k); im = shift(calm if .1 < t < .9 else still['_abajo'], 0, -k * (20 + 5 * np.sin(4 * np.pi * t))); back, front = Image.new('RGBA', (W, H)), None; st = []
        for q in range(6): an = 2 * np.pi * (q / 6 + 2 * t); st.append((np.sin(an), CX + np.cos(an) * 128, 225 + np.sin(an) * 34 - k * 20, 15 * (1 + .3 * np.sin(an)), [(255, 214, 120), (190, 120, 255), (120, 190, 255)][q % 3]))
        for z, x, y, r, c in st:
            if z < 0: back = star(back, x, y, r, c, k)
        im = over(back, im)
        for z, x, y, r, c in st:
            if z >= 0: im = star(im, x, y, r, c, k)
        a.append(im)
        # Hace girar una galaxia diminuta sobre la palma.
        k2 = k; im = breathe(still['_abajo'], i % 20, 20); cx, cy = 452, 238 - 10 * np.sin(4 * np.pi * t)
        for q in range(26): u = q / 26; an = 2 * np.pi * (u * 1.6 + (q % 2) * .5 + 2 * t); rr = 6 + 40 * u; im = star(im, cx + np.cos(an) * rr, cy + np.sin(an) * rr * .42, 7.5 - 4 * u, [(235, 190, 255), (150, 110, 255), (120, 200, 255)][q % 3], k2)
        b.append(star(im, cx, cy, 20, (255, 225, 170), k2))
    o['gesto_a'], o['gesto_b'] = a, b
def show(o, name, box=(150, 0, 570, 384), k=.42, most=16):
    w, h = round((box[2] - box[0]) * k), round((box[3] - box[1]) * k); rows = list(o.items()); s = Image.new('RGB', (w * most, h * len(rows)), (96, 126, 110)); d = ImageDraw.Draw(s)
    for r, (n, l) in enumerate(rows):
        for c, im in enumerate(l[::max(1, -(-len(l) // most))][:most]): q = im.crop(box).resize((w, h), 1); s.paste(q, (c * w, r * h), q)
        d.text((2, r * h + 2), n, fill='yellow')
    s.save(name)
BAD = [0, 0]
def clean(a, b, m, t):
    A, B, Z = [np.asarray(i.convert('RGBa')).astype(float) for i in (a, b, m)]; soft = lambda q: ((q[..., 3] > 25) & (q[..., 3] < 215)).sum(); lum = Z[..., :3].max(-1); n = max(1, (A[..., 3] > 60).sum())
    dirt = nd.binary_opening((Z[..., 3] > 40) & (lum < Z[..., 3] * .33) & (np.minimum(abs(Z - A).max(-1), abs(Z - B).max(-1)) > 45), np.ones((4, 4))).sum() / n; haze = (soft(Z) - max(soft(A), soft(B))) / n; BAD[1] += 1
    if dirt < .05 and haze < .2: return m
    BAD[0] += 1; near, far, k = (A, B, t) if t < .5 else (B, A, 1 - t); o = near + far * k * .9 * (1 - near[..., 3:] / 255); return Image.fromarray(o.clip(0, 255).astype('uint8'), 'RGBa').convert('RGBA')
MIDS = dict(atacar=2, atacar_caminando=2, dash=1, habilidad=3, herido=2, herido_grave=2, morir=2, gesto_a=3, gesto_b=3, gesto_c=3)
def build(o, ask):
    RI = f'{S}/rife'; jobs = []; seen = {}; r = {}
    for n, l in o.items():
        p = n.split('_abajo')[0].split('_arriba')[0].replace('_izquierda', ''); m = 0 if WHO == 'astral' and p in ('morir', 'gesto_a', 'gesto_b') else MIDS.get(p, 0)
        key = tuple(hash(i.tobytes()) for i in l) + (m,)
        if key in seen: r[n] = r[seen[key]]; continue
        seen[key] = n; out = []
        for i, im in enumerate(l):
            out.append(im); last = i + 1 == len(l)
            if not m or (last and p != 'dash'): continue
            nx = l[(i + 1) % len(l)]; ts = [(q + 1) / (m + 1) for q in range(m)]; tag = f'tr_{WHO}_{n}_{i}'
            if im.tobytes() == nx.tobytes(): out += [im] * m; continue
            if ask: im.save(f'{RI}/in/{tag}_a.png'); nx.save(f'{RI}/in/{tag}_b.png'); jobs.append([tag + '_a', tag + '_b', ts, tag]); continue
            out += [clean(im, nx, Image.open(f'{RI}/out/{tag}_{q}.png').convert('RGBA'), ts[q]) for q in range(m)]
        r[n] = out
    if ask: json.dump(jobs, open(f'{RI}/tr_{WHO}.json', 'w')); print(WHO, 'pares', len(jobs))
    return r
if STEP == 'probar': o = strips(); show(o, f'{S}/n40/{WHO}_tiras.jpg')
if STEP == 'pedir': build(strips(), True)
if STEP == 'montar':
    r = build(strips(), False); D = f'{P}/assets/personajes/{WHO}'; os.makedirs(D, exist_ok=True); half = {}; pose = lambda n: n.split('_abajo')[0].split('_arriba')[0].replace('_izquierda', '')
    for n, l in r.items():
        a = np.zeros(W, bool)
        for im in l: a |= (np.asarray(im)[..., 3] > 10).any(0)
        x = np.where(a)[0]; half[pose(n)] = max(half.get(pose(n), 0), min(W / 4, max(CX - x[0], x[-1] + 1 - CX) / 2 + 4))
    wide = {k: int(np.ceil(v / 2) * 4) for k, v in half.items()}; cfg = dict(ancho=wide, alto=192, pie=188, escala=1.17, pixel=False, golpe=7, capas=True, fps=dict(caminar=26, quieto=8, atacar=33, atacar_caminando=33, piernas=28, dash=16, herido=26, herido_grave=26, habilidad=22, morir=15, lanzar=26, lanzar_caminando=26, gesto_a=9 if WHO != 'astral' else 11, gesto_b=9 if WHO != 'astral' else 11, gesto_c=9), cuadros={})
    for n, l in r.items():
        w = wide[pose(n)]; cols = min(len(l), 3400 // w); st = Image.new('RGBA', (w * cols, 192 * -(-len(l) // cols))); x0 = W // 4 - w // 2
        for i, im in enumerate(l): st.paste(im.convert('RGBa').resize((W // 2, 192), Image.LANCZOS).convert('RGBA').crop((x0, 0, x0 + w, 192)), (i % cols * w, i // cols * 192))
        st.save(f'{D}/{n}.webp', quality=88, method=4, exact=False); cfg['cuadros'][n] = len(l)
    w = wide['lanzar']; cfg['mano'] = [[round((x / 2 - W / 4 + w / 2) / w, 3), round(y / 384, 3)] for x, y in HAND]; json.dump(cfg, open(D + '/sprite.json', 'w', newline='\n'), indent=1); print(WHO, 'fundidos', BAD); show(r, f'{S}/n40/{WHO}_final.jpg')
if STEP == 'medir':
    A = {'metal': ([4, 5, 6, 7], [0, 1, 2, 3], [4, 5, 6, 7]), 'flora': ([4, 5, 6, 7], [0, 1, 2, 3], [4, 5, 6, 7]), 'astral': ([1, 3, 5, 7], [0, 1, 2, 3], [4, 5, 7, 9])}[WHO]; r = {'metal': (5, 4, 4), 'flora': (4, 3, 3), 'astral': (5, 4, 4)}[WHO]
    ims = [cell(q, c) for q, l in zip(r, A) for c in l]
    if WHO == 'astral': ims += [cell(1, c).transpose(Image.FLIP_LEFT_RIGHT) for c in range(4)]
    grid(ims, f'{S}/n40/{WHO}_atk.jpg', (230, 190, 490, 384), 2, 4)
if STEP == 'cara':
    grid([cell(0, 0), cell(2, 1), cell(0, 3)], f'{S}/n40/cara.jpg', (300, 90, 420, 220), 5, 3)
if STEP == 'detalle':
    o = strips(); z = lambda l, *i: [l[k] for k in i]; mix = lambda v, k: [over(o['piernas' + v][q], o['atacar_caminando' + v][j]) for q, j in k]
    rows = [z(o['caminar'], 0, 2, 4, 6, 8, 10, 12, 14), z(o['caminar_abajo'], 0, 3, 4, 8, 12) + z(o['caminar_arriba'], 0, 4, 12), mix('', ((0, 0), (4, 1), (8, 2))) + mix('_abajo', ((0, 0), (4, 1))) + mix('_arriba', ((0, 0), (4, 1), (12, 2))), z(o['lanzar'], 1, 3, 5, 8, 10, 12) + [o['atacar'][0], o['atacar_abajo'][1]],
            ([o['herido_abajo'][1], o['herido'][1], o['herido_arriba'][1]] + z(o['morir'], 5, 9, 12, 17) + [o['gesto_b'][15]]) if WHO == 'astral' else [o['herido_abajo'][1], o['quieto_abajo'][0], o['herido'][1], o['quieto'][0], o['gesto_a'][1], o['gesto_a'][3], o['morir'][1], o['morir'][5]]]
    if WHO == 'astral': rows[4][1:3] = [o['gesto_a'][12], o['herido'][1]]
    show({str(i): r for i, r in enumerate(rows)}, f'{S}/n40/{WHO}_det.jpg', (170, 0, 550, 384), .62, 8)
