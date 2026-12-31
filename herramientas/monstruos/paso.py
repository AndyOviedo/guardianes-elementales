"""Paso de lado de los monstruos. De un solo dibujo de perfil recorta las piernas, las dobla por cadera, rodilla y tobillo
y las mueve en un ciclo completo: el pie apoya, empuja hacia atrás, se levanta y vuelve delante.
   python -I paso.py <scratch> <proyecto> prueba|ver|montar [nombre...]
laminas.py lo usa al montar las hojas; `montar` es para los de OLD, que parten de su hoja ya hecha: una sola vez, sobre la original."""
import sys, os, json
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
N = 12
def leg(poly, hip, knee, ankle, ph, stride=17, lift=11, far=0, bend=1, x=None, of=0, wide=None):
    return dict(poly=poly if isinstance(poly[0][0], (list, tuple)) else [poly], hip=hip, knee=knee, ankle=ankle, ph=ph, stride=stride, lift=lift, far=far, bend=bend, x=x, wide=wide, **({'of': 1} if of else {}))
def stick(poly, pivot, ph, turn=9, lift=7, far=0): return dict(poly=[poly], pivot=pivot, ph=ph, turn=turn, lift=lift, far=far)
# legs: piernas, de la del fondo a la de delante. sway: zonas que se mecen (centro, radio, eje, grados, fase). bob: cuánto sube el cuerpo.
R = dict(
    dragon_hielo=dict(bob=3, clean=5, legs=[leg([(250, 357), (262, 350), (274, 352), (280, 365), (287, 369), (286, 386), (250, 386)], (264, 338), (269, 352), (264, 366), .5, 11, 8, 1), leg([(212, 352), (232, 358), (252, 354), (250, 390), (212, 390)], (236, 336), (241, 352), (231, 368), 0, 11, 8)],
        sway=[((175, 335), 45, (215, 340), 7, .1), ((195, 270), 45, (240, 285), 6, 0), ((300, 345), 26, (290, 325), 8, .4)]),
    coloso=dict(bob=3, legs=[leg([(225, 322), (252, 335), (253, 350), (240, 362), (250, 370), (250, 388), (208, 388), (194, 358), (208, 336)], (246, 318), (238, 341), (216, 364), .5, 24, 12, 1), leg([(224, 310), (238, 302), (256, 297), (268, 303), (280, 313), (292, 317), (298, 330), (300, 350), (324, 350), (326, 388), (262, 388), (253, 352), (251, 337), (228, 330)], (240, 308), (278, 329), (273, 361), 0, 24, 12)],
        sway=[((195, 300), 48, (205, 235), 9, .5), ((325, 300), 42, (295, 245), 9, 0)]),
    lobo_lunar=dict(bob=3, legs=[leg([(276, 356), (290, 350), (300, 352), (303, 362), (324, 370), (324, 388), (288, 388), (278, 366)], (266, 326), (284, 346), (293, 366), .5, 18, 11, 1), leg([(210, 334), (250, 341), (248, 353), (232, 354), (226, 362), (233, 388), (196, 388), (199, 355)], (240, 318), (228, 344), (212, 367), 0, 18, 11)],
        sway=[((170, 280), 50, (225, 255), 7, .1), ((165, 325), 38, (215, 325), 8, .35), ((330, 310), 50, (290, 280), 4, .2)]),
    hombre_lobo=dict(bob=3, legs=[leg([(284, 305), (305, 299), (320, 330), (312, 347), (298, 351), (302, 357), (328, 368), (328, 388), (288, 388), (284, 361), (272, 353), (276, 335)], (284, 304), (300, 334), (290, 364), .5, 20, 12, 1), leg([(203, 334), (214, 339), (232, 346), (242, 350), (222, 358), (221, 363), (229, 388), (188, 388), (192, 366), (201, 350)], (232, 320), (218, 345), (208, 367), 0, 20, 12)],
        sway=[((170, 265), 42, (225, 245), 7, .1), ((170, 320), 38, (212, 325), 8, .35), ((215, 310), 34, (215, 255), 6, .5), ((335, 305), 34, (305, 250), 6, 0)]),
    lobo=dict(bob=3, legs=[leg([(217, 328), (243, 320), (243, 332), (232, 345), (252, 362), (252, 380), (222, 380), (212, 345)], (236, 310), (221, 344), (234, 365), .5, 19, 11, 1, -1), leg([(292, 336), (306, 328), (318, 340), (324, 356), (342, 366), (342, 382), (308, 380), (300, 352)], (299, 312), (311, 345), (318, 365), 0, 19, 11, 1), leg([(172, 338), (184, 336), (204, 342), (193, 352), (199, 388), (168, 388)], (206, 312), (184, 343), (181, 367), 0, 19, 12, 0, -1), leg([(260, 336), (287, 338), (283, 352), (294, 368), (294, 390), (260, 390), (258, 345)], (272, 312), (274, 346), (272, 369), .5, 19, 12)],
        sway=[((160, 305), 42, (200, 295), 9, .2), ((320, 275), 50, (285, 295), 3, .3)]),
    serafin=dict(bob=3, legs=[leg([(222, 361), (232, 364), (246, 350), (246, 388), (220, 388)], (258, 322), (246, 346), (234, 369), .5, 17, 10, 1), leg([(279, 339), (290, 344), (299, 349), (296, 364), (310, 370), (310, 388), (281, 388), (279, 350)], (274, 316), (290, 343), (287, 368), 0, 17, 10)],
        sway=[((200, 250), 62, (245, 262), 6, 0), ((205, 330), 34, (240, 310), 6, .3), ((330, 330), 50, (280, 305), 3, .2)]),
    caballero_maldito=dict(bob=3, legs=[leg([[(262, 342), (280, 330), (294, 328), (292, 350), (284, 364), (272, 377), (266, 377), (261, 355)], [(291, 374), (299, 363), (312, 366), (312, 384), (291, 384)]], (258, 322), (277, 346), (283, 367), .5, 19, 10, 1, of=1), leg([(210, 350), (222, 338), (244, 343), (244, 352), (226, 362), (235, 378), (235, 390), (206, 390), (203, 355)], (242, 322), (230, 347), (217, 369), 0, 19, 10)],
        sway=[((185, 320), 50, (235, 290), 6, .1), ((320, 320), 60, (265, 305), 3, .3)]),
    senor_viento=dict(bob=3, legs=[leg([(222, 363), (232, 359), (242, 352), (244, 388), (220, 388)], (256, 326), (245, 349), (233, 369), .5, 17, 10, 1), leg([(272, 332), (290, 322), (298, 345), (296, 364), (306, 372), (306, 388), (280, 388), (277, 366), (270, 352)], (274, 318), (288, 345), (289, 369), 0, 17, 10)],
        sway=[((205, 230), 60, (250, 250), 6, 0), ((215, 340), 40, (250, 310), 6, .3), ((190, 320), 30, (235, 305), 7, .1)]),
    caballero_hielo=dict(bob=3, legs=[leg([(214, 353), (232, 341), (246, 348), (243, 362), (246, 388), (214, 388)], (250, 322), (237, 346), (229, 369), .5, 18, 10, 1), leg([(268, 342), (284, 338), (293, 346), (298, 360), (314, 370), (314, 388), (278, 388), (270, 360)], (266, 320), (282, 345), (287, 367), 0, 18, 10)],
        sway=[((180, 300), 50, (230, 270), 6, .1), ((180, 345), 40, (225, 335), 8, .35), ((335, 330), 50, (285, 315), 3, .2)]),
    caballero_magma=dict(bob=3, legs=[leg([(262, 332), (282, 329), (288, 352), (286, 361), (306, 366), (306, 388), (262, 388), (260, 355)], (260, 314), (276, 344), (274, 367), .5, 20, 11, 1), leg([(198, 356), (212, 344), (240, 347), (240, 357), (218, 366), (230, 376), (230, 390), (194, 390), (188, 362)], (234, 324), (220, 349), (206, 369), 0, 20, 11)],
        sway=[((180, 325), 48, (220, 285), 6, .1), ((325, 280), 60, (270, 300), 3, .2)]),
    guardian_cronos=dict(bob=3, legs=[leg([(266, 352), (282, 338), (292, 355), (290, 367), (302, 373), (302, 390), (265, 390), (268, 365)], (264, 328), (281, 354), (277, 371), .5, 17, 9, 1), leg([(211, 358), (225, 347), (248, 351), (241, 364), (232, 370), (238, 390), (206, 390), (206, 362)], (242, 330), (229, 355), (218, 372), 0, 17, 9)],
        sway=[((195, 340), 42, (230, 310), 6, .1), ((335, 295), 50, (290, 315), 3, .2)]),
    minotauro=dict(bob=3, legs=[leg([(250, 365), (270, 360), (277, 360), (292, 368), (290, 386), (262, 390), (256, 372)], (250, 334), (264, 358), (267, 375), .5, 17, 9, 1), leg([(209, 358), (218, 348), (240, 355), (237, 364), (229, 372), (233, 390), (208, 390), (202, 368)], (236, 332), (224, 356), (214, 374), 0, 17, 9)],
        sway=[((180, 350), 26, (212, 340), 10, .3), ((325, 320), 48, (285, 330), 4, .2)]),
    hidrarana=dict(bob=3, front=1, fill=[(168, 300), (170, 328), (184, 343), (212, 351), (290, 350), (300, 335), (292, 300), (270, 296), (200, 296)], legs=[stick([(191, 348), (203, 348), (203, 370), (191, 370)], (198, 338), .25, 14, 6, 1), stick([(270, 350), (288, 344), (290, 352), (282, 364), (270, 364)], (282, 336), .75, 14, 6, 1), stick([(311, 306), (322, 303), (347, 335), (352, 368), (338, 368), (318, 330)], (316, 308), .5, 9, 9, 1), stick([(186, 312), (197, 322), (191, 345), (174, 382), (154, 382), (163, 340), (176, 326)], (188, 316), 0, 13, 10), stick([(218, 310), (231, 318), (229, 345), (228, 390), (208, 390), (211, 345), (213, 322)], (224, 314), .5, 11, 10), stick([(268, 310), (280, 312), (300, 335), (318, 380), (305, 384), (290, 355), (268, 338)], (270, 312), 0, 9, 9)],
        sway=[((255, 215), 50, (260, 290), 5, 0), ((225, 235), 40, (245, 300), 5, .35), ((325, 250), 45, (285, 300), 5, .6)]),
    # Estos salen de su hoja ya montada, que es más pequeña.
    orco=dict(bob=2.4, legs=[leg([(158, 199), (163, 191), (172, 186), (177, 200), (178, 212), (191, 216), (191, 233), (157, 233), (152, 206)], (160, 178), (168, 202), (167, 218), .5, 13, 8, 1), leg([(101, 198), (104, 193), (118, 196), (130, 197), (124, 208), (113, 214), (116, 233), (90, 233), (84, 212)], (126, 184), (112, 204), (101, 218), 0, 13, 8)],
        sway=[((195, 165), 40, (165, 155), 3, .2), ((100, 175), 26, (100, 140), 5, .5)]),
    vampiro=dict(bob=2, legs=[leg([(112, 215), (122, 207), (130, 210), (137, 212), (131, 218), (135, 233), (112, 233)], (143, 183), (134, 205), (124, 219), .5, 12, 7, 1, wide=5, x=151), leg([(152, 193), (160, 190), (170, 192), (175, 211), (189, 217), (189, 233), (164, 233), (156, 210)], (146, 178), (162, 202), (170, 218), 0, 12, 7, wide=6.5, x=153)],
        sway=[((92, 195), 34, (125, 165), 7, .1), ((200, 190), 36, (165, 180), 3, .2)]),
    demonio=dict(bob=2.4, legs=[leg([(114, 212), (126, 200), (134, 197), (151, 202), (150, 207), (136, 211), (142, 222), (142, 233), (116, 233)], (150, 184), (134, 204), (125, 218), .5, 13, 8, 1), leg([(170, 204), (176, 191), (186, 187), (189, 205), (187, 213), (200, 219), (200, 233), (170, 233), (167, 210)], (158, 182), (178, 203), (179, 218), 0, 13, 8)],
        sway=[((92, 130), 36, (122, 150), 5, 0), ((95, 195), 28, (125, 170), 7, .1), ((205, 160), 34, (178, 166), 3, .2)]),
    zombi=dict(bob=2, legs=[leg([(82, 128), (90, 131), (98, 132), (99, 138), (92, 150), (85, 154), (86, 167), (66, 167), (67, 152), (72, 145), (81, 138)], (96, 118), (90, 141), (78, 156), .5, 11, 7, 1), leg([(100, 137), (104, 130), (111, 127), (117, 139), (120, 151), (116, 153), (126, 158), (126, 167), (104, 167), (102, 150)], (105, 118), (111, 141), (111, 156), 0, 11, 7)],
        sway=[((130, 105), 30, (105, 100), 5, .2)]),
    tronco=dict(bob=2, fill=[(86, 118), (88, 134), (98, 141), (116, 138), (124, 122)], legs=[leg([(88, 139), (100, 143), (104, 147), (95, 153), (100, 166), (80, 166), (74, 152)], (100, 131), (94, 146), (88, 156), .5, 11, 7, 1), leg([(97, 128), (104, 131), (116, 135), (122, 145), (125, 149), (136, 152), (135, 159), (122, 164), (108, 167), (108, 150), (103, 143), (97, 137)], (104, 129), (117, 141), (113, 157), 0, 11, 7)],
        sway=[((70, 125), 26, (85, 105), 8, .5), ((145, 122), 26, (130, 112), 8, 0), ((75, 45), 26, (95, 60), 5, .2)]),
    arana=dict(bob=1.6, front=1, legs=[stick([(102, 133), (111, 133), (111, 148), (102, 148)], (106, 132), .5, 13, 3, 1), stick([(163, 118), (172, 117), (182, 130), (182, 151), (172, 151), (168, 132)], (168, 118), .5, 12, 3), stick([(66, 122), (74, 127), (67, 135), (63, 153), (52, 153), (55, 135), (59, 126)], (70, 124), .25, 13, 3), stick([(92, 118), (104, 118), (98, 136), (95, 165), (83, 165), (81, 140)], (98, 118), 0, 12, 3), stick([(121, 118), (134, 118), (144, 140), (145, 165), (135, 165), (129, 140)], (127, 118), .6, 12, 3)], sway=[]),
    seta=dict(bob=2.4, fill=[(84, 128), (90, 142), (105, 148), (122, 145), (130, 130)], legs=[leg([(88, 140), (100, 146), (102, 149), (92, 152), (97, 166), (80, 166), (76, 148)], (102, 134), (93, 146), (87, 156), .5, 10, 7, 1), leg([(103, 139), (110, 137), (120, 141), (127, 151), (137, 149), (138, 156), (130, 164), (112, 167), (110, 152), (104, 147)], (108, 134), (118, 147), (117, 158), 0, 10, 7)],
        sway=[((72, 125), 24, (90, 115), 8, .5), ((143, 125), 22, (132, 117), 8, 0)]),
    mimico=dict(bob=2.4, legs=[stick([(60, 140), (68, 139), (78, 143), (88, 145), (85, 154), (74, 153), (73, 166), (53, 166), (57, 150)], (74, 140), 0, 15, 6), stick([(125, 145), (140, 139), (143, 150), (159, 159), (158, 166), (127, 164), (128, 152)], (134, 140), .5, 15, 6)], sway=[]),
)
OLD = ('orco', 'vampiro', 'demonio', 'zombi', 'tronco', 'arana', 'seta', 'mimico')
def rot(p, c, a): s, k = np.sin(a), np.cos(a); x, y = p[..., 0] - c[0], p[..., 1] - c[1]; return np.stack([c[0] + x * k - y * s, c[1] + x * s + y * k], -1)
def curve(h, k, a, n=48):
    """Cadera, rodilla y tobillo como una curva suave, con su dirección en cada punto."""
    h, k, a = (np.array(q, float) for q in (h, k, a)); l1, l2 = np.linalg.norm(k - h), np.linalg.norm(a - k); s = np.linspace(-.25 * l1, l1 + l2 * 1.3, n)[:, None]; u, v = (k - h) / max(l1, 1e-6), (a - k) / max(l2, 1e-6)
    r = min(l1, l2) * .7; t = np.clip((s - l1 + r) / (2 * r), 0, 1); p = h + u * np.minimum(s, l1 - r) + np.where(s > l1 - r, u * 2 * r * (t - t * t / 2) + v * r * t * t, 0) + v * np.maximum(0, s - l1 - r); d = u * (1 - t) + v * t
    return p, d / np.linalg.norm(d, axis=1, keepdims=True)
def ik(h, a, l1, l2, bend):
    d = a - h; q = np.linalg.norm(d); lim = (l1 + l2) * .995
    if q > lim: k = q / lim; l1, l2 = l1 * k, l2 * k
    q = max(q, abs(l1 - l2) + .01); c = np.clip((l1 * l1 + q * q - l2 * l2) / (2 * l1 * q), -1, 1); n = d / np.linalg.norm(d); return h + n * l1 * c + np.array([n[1], -n[0]]) * l1 * np.sqrt(1 - c * c) * bend
def sample(im, p, o): x, y = (p[..., 0] - o[0]) * Z, (p[..., 1] - o[1]) * Z; return np.dstack([nd.map_coordinates(im[..., i], [y, x], order=1, mode='constant') for i in range(4)])
def over(a, b): return b + a * (1 - b[..., 3:] / 255)
Z = 2
def walk(frame, rig, n=N, part=None):
    """Los n cuadros del paso, a partir de un dibujo de perfil que mira a la derecha."""
    # Solo se trabaja la zona del dibujo; cada pierna, en su propio recorte.
    B = frame.getbbox(); B = (max(0, B[0] - 26), max(0, B[1] - 16), min(frame.width, B[2] + 26), min(frame.height, B[3] + 16)); full, frame = frame.size, frame.crop(B); O = np.array(B[:2], float)
    W, H = frame.size; src = np.asarray(frame.convert('RGBa').resize((W * Z, H * Z), Image.BICUBIC)).astype(float); src[..., 3] = np.clip(src[..., 3], 0, 255); yy, xx = np.mgrid[:H * Z, :W * Z].astype(float); P = np.stack([xx, yy], -1) / Z + O
    body = src.copy(); parts = []
    def mask(polys, grow=0):
        m = Image.new('L', (W * Z, H * Z)); d = ImageDraw.Draw(m)
        for q in polys: d.polygon([((x - O[0]) * Z, (y - O[1]) * Z) for x, y in q], fill=255)
        m = np.asarray(m) > 0; return nd.binary_dilation(m, iterations=grow) if grow else m
    for g in rig['legs']:
        m = mask(g['poly']); soft = np.clip(nd.gaussian_filter(m.astype(float), 1.1), 0, 1); own = src * soft[..., None]; a = own[..., 3] > 70; fine = nd.binary_dilation(nd.binary_opening(a, np.hypot(*np.mgrid[-3:4, -3:4]) <= 2.9), iterations=2); own = own * np.clip(nd.gaussian_filter(fine.astype(float), .7) * 1.3, 0, 1)[..., None]; body = body * (1 - soft[..., None]); zone = m if len(parts) == 0 else zone | m; parts.append((g, own))
        solid = nd.binary_erosion((own[..., 3] > 235), iterations=2); idx = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); paint = src[tuple(idx)]; paint[..., 3] = 255
        if 'hip' in g:
            # Lo que la ropa tapa en el dibujo: se prolonga la pierna hacia la cadera, solo hasta donde empieza lo visible.
            c, d = curve(g['hip'], g['knee'], g['ankle']); e = P[..., None, :] - c; j = (e ** 2).sum(-1).argmin(-1); dist = np.sqrt((e ** 2).sum(-1).min(-1)); L1, L2 = (np.hypot(*(np.subtract(g[q], g[k]))) for q, k in (('knee', 'hip'), ('ankle', 'knee')))
            arc = np.linspace(-.25 * L1, L1 + L2 * 1.3, len(c)); at = arc[j]; at = np.where(j == len(c) - 1, arc[-1] + ((P - c[-1]) * d[-1]).sum(-1), at); end = L1 + L2
            near = solid & (at < end - 5); wide = g['wide'] or (np.percentile(dist[near], 88) if near.any() else 7)
            hit = [bool(solid[int(np.clip((q[1] - O[1]) * Z, 0, H * Z - 1)), int(np.clip((q[0] - O[0]) * Z, 0, W * Z - 1))]) for q in c]; first = arc[hit.index(True)] if True in hit else L1
            stub = np.clip((wide - dist) * Z, 0, 1)[..., None] * (at < first + 4)[..., None]; dark = paint.copy(); dark[..., :3] *= .62 * (1 - .75 * np.clip(dist - wide + 1.8, 0, 1)[..., None])
            own[:] = over(dark * stub, own)
            # Corva y pliegues: hueco del dibujo que se abriría al estirar la pierna.
            have = own[..., 3] > 120; pad = np.pad(have, 20); disk = np.hypot(*np.mgrid[-11:12, -11:12]) <= 11; shut = nd.binary_closing(pad, disk)[20:-20, 20:-20]; dark = paint.copy(); dark[..., :3] *= .55; own[:] = over(dark * np.clip(nd.gaussian_filter(shut.astype(float), .9), 0, 1)[..., None], own)
            # Pie: lo que queda más allá del tobillo o sobresale de la pierna junto a él.
            foot = (at > end - 4) | ((at > end - .5 * L2) & (dist > wide * 1.12) & (P[..., 1] > g['ankle'][1] - 9) & (P[..., 0] > g['ankle'][0] + 2)); f2 = np.clip(nd.gaussian_filter(nd.binary_dilation(foot, iterations=5).astype(float), 1), 0, 1)[..., None]; f1 = np.clip(nd.gaussian_filter((~foot).astype(float), 1), 0, 1)[..., None]
            keep = nd.binary_dilation((at > end - 4) & (at < end + 2) & (dist < wide * 1.3), iterations=1)[..., None]; g['foot'] = own * f2; g['shin'] = own * np.maximum(f1, keep)
    # Del cuerpo se quitan las hebras que deja el corte junto a las piernas.
    solid = body[..., 3] > 60; ball = np.hypot(*np.mgrid[-4:5, -4:5]) <= rig.get('clean', 3.2); open_ = nd.binary_dilation(nd.binary_opening(solid, ball), iterations=2); lab, k = nd.label(open_); big = nd.sum(open_, lab, range(k + 1)); open_ &= (big > 900)[lab]
    edge = nd.binary_dilation(zone, iterations=9) & ~open_; body = body * (1 - np.clip(nd.gaussian_filter(edge.astype(float), .8), 0, 1) * edge)[..., None]; lab, k = nd.label(body[..., 3] > 20); sz = nd.sum(lab > 0, lab, range(k + 1)); body = body * (1 - ((sz < 500) & (sz > 0))[lab] * nd.binary_dilation(zone, iterations=36))[..., None]
    if rig.get('fill'):
        # Cuerpo que las patas tapaban en el dibujo.
        solid = (body[..., 3] > 245) & ~nd.binary_dilation(zone, iterations=5); idx = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True); q = body[tuple(idx)]; q[..., 3] = 255; q = np.dstack([nd.gaussian_filter(q[..., i], 2.5) for i in range(4)]); q[..., :3] *= .9; body = over(q * np.clip(nd.gaussian_filter(mask([rig['fill']]).astype(float), 1.2), 0, 1)[..., None], body)
    for i, (g, own) in enumerate(parts):
        if 'of' in g:
            q = next(p for p, _ in parts if p is g['of'] or p['ph'] != g['ph'] and 'shin' in p); dx = g['hip'][0] - q['hip'][0]; g['x'] = g['hip'][0] + 1; g['shift'] = dx; g.update(hip=q['hip'], knee=q['knee'], ankle=q['ankle'], shin=q['shin'], foot=q['foot']); parts[i] = (g, q['shin'] + q['foot'])
    for g, own in parts:
        ys, xs = np.where(own[..., 3] > 8); m = 34 * Z; g['box'] = np.s_[max(0, ys.min() - m // 2):ys.max() + m // 2, max(0, xs.min() - m):xs.max() + m]
    out = []
    for i in range(n):
        t = i / n; bob = rig['bob'] * (.5 - .5 * np.cos(4 * np.pi * (t - .06))); bob -= rig['bob'] * .35; im = np.zeros_like(src); top = np.zeros_like(src)
        for g, own in parts:
            box = g['box']; PP = P[box]
            q = (t + g['ph']) % 1; duty = .6
            if q < duty: u = q / duty; fx, fy = 1 - 2 * u, 0; roll = -.16 * max(0, 1 - u * 5) + .5 * max(0, u - .72) / .28
            else: u = (q - duty) / (1 - duty); e = u * u * (3 - 2 * u); fx, fy = -1 + 2 * e, np.sin(np.pi * u) ** .9; roll = .5 * (1 - e) ** 1.6 - .16 * e ** 3
            shade = np.array([.86, .86, .88, 1]) if g['far'] and rig.get('dim', 0) else 1
            if 'pivot' in g:
                a = np.radians(-g['turn'] * fx); p = PP + [0, bob * .5 + g['lift'] * fy]; s = rot(p, np.array(g['pivot'], float), a); q2 = sample(own, s, O); to = top if rig.get('front') and not g['far'] else im; to[box] = over(to[box], q2 * shade); continue
            h0, k0, a0 = (np.array(g[k], float) for k in ('hip', 'knee', 'ankle')); l1, l2 = np.linalg.norm(k0 - h0), np.linalg.norm(a0 - k0); mid = g['x'] if g['x'] is not None else h0[0] + 1
            tip = 0 if roll <= 0 else roll * 7; a = np.array([mid + fx * g['stride'], a0[1] - g['lift'] * fy - tip]); h = h0 + [g.get('shift', 0), -bob]; k = ik(h, a, l1, l2, g['bend'])
            c0, d0 = curve(h0, k0, a0); c1, d1 = curve(h, k, a); D = (PP[..., None, :] - c1); r2 = (D ** 2).sum(-1); j = r2.argmin(-1); D = np.take_along_axis(D, j[..., None, None], 2)[..., 0, :]; dd = d1[j]
            al = (D * dd).sum(-1); si = D[..., 1] * dd[..., 0] - D[..., 0] * dd[..., 1]; e0 = d0[j]; s = c0[j] + e0 * al[..., None] + np.stack([-e0[..., 1], e0[..., 0]], -1) * si[..., None]
            ok = ((np.abs(al) < 2.5) | (j > 0) & (j < len(c1) - 1)) & (np.sqrt(r2.min(-1)) < 34); shin = sample(g['shin'], s, O) * ok[..., None]
            f = rot(PP - (a - a0), a0, -roll); foot = sample(g['foot'], f, O)
            im[box] = over(over(im[box], shin * shade), foot * shade)
        # El cuerpo sube y baja, y capa, cola, alas y armas se mecen con retraso.
        p = P + [0, bob]; dx = np.zeros_like(P)
        for (c, r, ax, deg, ph) in rig['sway']:
            w = np.exp(-(((P - c) ** 2).sum(-1) / (r * r)) ** 1.5) * np.clip(np.linalg.norm(P - ax, axis=-1) / max(10, np.hypot(c[0] - ax[0], c[1] - ax[1])), 0, 1.4)
            dx += (rot(P, np.array(ax, float), np.radians(deg) * np.sin(2 * np.pi * (t - ph))) - P) * w[..., None]
        p = p + dx; im = im if part == 'piernas' else over(over(im, sample(body, p, O)), top); im = np.clip(im, 0, 255); im[..., :3] = np.minimum(im[..., :3], im[..., 3:]); o = Image.new('RGBA', full); o.paste(Image.fromarray(im.round().astype(np.uint8), 'RGBa').resize((W, H), Image.BOX).convert('RGBA'), B[:2]); out.append(o)
    return out
if __name__ == '__main__':
    SP, P0, F, ONLY = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]; names = ONLY or list(R)
    sys.argv = ['x', SP, P0, 'nada']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import laminas as L
    def old(n):
        """Hoja ya montada de los jefes anteriores: primer cuadro de su caminar de perfil."""
        d = next(p for p in (f'{P0}/assets/jefes/{n}/', f'{P0}/assets/monstruos/{n}/') if os.path.exists(p)); c = json.load(open(d + 'sprite.json')); im = Image.open(d + 'hoja.webp').convert('RGBA'); w, h = c['ancho'], c['alto']; cols = im.width // w; return d, c, [im.crop((k % cols * w, k // cols * h, k % cols * w + w, k // cols * h + h)) for k in range(max(map(max, c['animaciones'].values())) + 1)]
    im_h = lambda n: old(n)[1]['alto']
    for n in names:
        if n in OLD and F == 'montar':
            d, c, fr = old(n); an = c['animaciones']; w = walk(fr[an['caminar'][0]], R[n]); keep, out = {}, []
            for a in an:
                if a in ('caminar', 'caminar_izquierda'): an[a] = list(range(len(out), len(out) + N)); out += w if a == 'caminar' else [f.transpose(Image.FLIP_LEFT_RIGHT) for f in w]; continue
                for k in an[a]:
                    if k not in keep: keep[k] = len(out); out.append(fr[k])
                an[a] = [keep[k] for k in an[a]]
            cols = 2048 // c['ancho']; o = Image.new('RGBA', (cols * c['ancho'], c['alto'] * -(-len(out) // cols)))
            for i, f in enumerate(out): o.paste(f, (i % cols * c['ancho'], i // cols * c['alto']))
            o.save(d + 'hoja.webp', quality=88, method=5); v = c['fps'].get('caminar', 8); c['fps'].update({'caminar': max(16, v), 'caminar_abajo': v, 'caminar_arriba': v}); json.dump(c, open(d + 'sprite.json', 'w'), indent=1); print(n, len(out), o.size); continue
        if n in OLD: w = walk((lambda t: t[2][t[1]['animaciones']['caminar'][0]])(old(n)), R[n]); z = (75, 135, 215, 235) if im_h(n) > 200 else (45, 85, 185, 170)
        else: w = walk(L.poses(n)[1, 4], R[n]); z = (130, 270, 350, 400)
        o = Image.new('RGB', (6 * 300, 2 * 290), (96, 130, 80))
        for i, f in enumerate(w): q = f.crop(z).resize((300, 300 * (z[3] - z[1]) // (z[2] - z[0])), Image.LANCZOS).crop((0, 0, 300, 214 if n in OLD else 177)) if F == 'ver' else f if n in OLD else f.crop((106, 110, 406, 400)); o.paste(q, (i % 6 * 300, i // 6 * 290), q)
        k = 214 if n in OLD else 177
        if F == 'ver': o = Image.fromarray(np.vstack([np.asarray(o)[:k], np.asarray(o)[290:290 + k]]))
        o.save(f'{SP}/j40/{n}.png'); print(n)
