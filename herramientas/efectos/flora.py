"""Plantas ilustradas de Flora: carnívora (lámina propia), ramas con espinas y árbol (piezas de las láminas de biomas).
   PYLIB=<PIL, numpy, scipy> python -I flora.py <proyecto> pedir|planta|ramas|arbol [carpeta de rife]
   «pedir» deja los cuadros clave; en medio va rife/py313/python.exe mid.py f_planta.json; «planta» los une."""
import os, sys, json, math
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
P, what = sys.argv[1:3]; A = P + '/assets/efectos/'; L = P + '/laminas_originales/'; N = 256; W0 = 288; FOOT = .25
arr = lambda im: np.asarray(im).astype(float); img = lambda a: Image.fromarray(a.clip(0, 255).round().astype('uint8'))
def save(name, frames, q=90):
    w = frames[0].width; o = Image.new('RGBA', (w * len(frames), frames[0].height)); [o.paste(f, (i * w, 0)) for i, f in enumerate(frames)]; o.save(A + name + '.webp', quality=q, method=5); print(name, len(frames), o.size)

def poses():
    a = arr(Image.open(L + 'personajes3/plantas_flora.png').convert('RGB'))[:1130]; bg = np.median(a[:40].reshape(-1, 3), 0); print('fondo', bg)
    # Magenta: rojo y azul a la vez por encima del verde. La planta no lo tiene, salvo el rojo de la boca, sin azul.
    m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; full = min(bg[0], bg[2]) - bg[1]; al = np.clip(1 - (m - .06 * full) / (.8 * full), 0, 1); rgb = np.where(al[..., None] > .02, (a - bg * (1 - al[..., None])) / np.maximum(al[..., None], .05), 0).clip(0, 255)
    x = np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1]; rgb[..., 2] -= np.clip(x, 0, 255) * .85; al = np.where(al < .12, 0, al); H, W = al.shape; out = []
    for i in range(8):
        # Cada pose ocupa su celda, pero la que embiste invade la de al lado: se cogen las manchas por su centro.
        r, c = divmod(i, 4); lab, n = nd.label(nd.binary_dilation(al[r * H // 2:(r + 1) * H // 2] > .3, iterations=5)); keep = np.zeros(lab.shape, bool)
        for k, cx in enumerate(nd.center_of_mass(lab > 0, lab, range(1, n + 1)), 1):
            if c * W / 4 - 8 <= cx[1] < (c + 1) * W / 4 - 8: keep |= lab == k
        s = np.dstack([rgb[r * H // 2:(r + 1) * H // 2], 255 * al[r * H // 2:(r + 1) * H // 2] * keep]); ys, xs = np.where(s[..., 3] > 100); y1 = ys.max(); foot = xs[ys > y1 - 60]; out.append((s, (foot.min() + foot.max()) / 2, y1)); print(i + 1, 'pie', out[-1][1:], 'caja', xs.min(), xs.max(), ys.min())
    return out
def keys():
    # Todas a la misma escala, con el pie en el mismo sitio.
    k = N * .92 / 500; r = []
    for s, x, y in poses():
        s = s.copy(); s[..., :3] *= s[..., 3:] / 255; yy, xx = np.mgrid[:N * 2, :W0 * 2] + .5; q = np.dstack([nd.map_coordinates(nd.gaussian_filter(s[..., c], .5), [y + (yy - N * 2 * .955) / 2 / k, x + (xx - W0 * 2 * FOOT) / 2 / k], order=1) for c in range(4)]); q[..., :3] *= 255 / np.maximum(q[..., 3:], 1); r.append(img(q).resize((W0, N), Image.LANCZOS))
    return r
STEPS = [(0, 1, 0), (1, 2, 1), (2, 3, 1), (3, 4, 1), (4, 5, 2), (5, 6, 0), (6, 7, 1)]
if what == 'pedir':
    R = sys.argv[3]; ks = keys(); [k.save(f'{R}/in/planta{i}.png') for i, k in enumerate(ks)]
    json.dump([(f'planta{a}', f'planta{b}', [(j + 1) / (m + 1) for j in range(m)], f'planta{a}_') for a, b, m in STEPS if m], open(f'{R}/f_planta.json', 'w'))
def squash(im, h, w=1.):
    """Encoge hacia el pie."""
    a, b = max(1, round(im.width * w)), max(1, round(im.height * h)); o = Image.new('RGBA', im.size); o.paste(im.resize((a, b), Image.LANCZOS), (round(im.width * FOOT * (1 - w)), round(im.height * .955 * (1 - h)))); return o
if what == 'planta':
    R = sys.argv[3]; ks = [Image.open(f'{R}/in/planta{i}.png') for i in range(8)]; out = [squash(ks[0], .55, .8), ks[0]]
    for a, b, m in STEPS: out += [Image.open(f'{R}/out/planta{a}__{j}.png') for j in range(m)] + [ks[b]]
    out += [squash(ks[7], .62, .85), squash(ks[7], .2, .6)]; save('planta_flora', out)

# --- Ramas y árbol: la textura del tallo pintado, estirada en una tira, se dobla por el camino que haga falta ---
def strip():
    s = poses_all()[0]; P_ = np.array([(684, 1030), (687, 985), (670, 935), (656, 890), (660, 860), (680, 836), (715, 816), (760, 808), (810, 800), (862, 793)], float)
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P_, axis=0).T))]; n = int(d[-1]); t = np.arange(n); c = np.stack([nd.gaussian_filter1d(np.interp(t, d, P_[:, j]), 9, mode='nearest') for j in (0, 1)], 1); g = np.gradient(c, axis=0); g /= np.linalg.norm(g, axis=1, keepdims=True); nx = np.stack([-g[:, 1], g[:, 0]], 1); h = np.linspace(-34, 34, 137)
    X = c[None] + nx[None] * h[:, None, None]; s = s.copy(); s[..., :3] *= s[..., 3:] / 255; return np.dstack([nd.map_coordinates(s[..., k], [X[..., 1], X[..., 0]], order=1) for k in range(4)])
_all = []
def poses_all():
    if not _all:
        a = arr(Image.open(L + 'personajes3/plantas_flora.png').convert('RGB'))[:1130]; bg = np.median(a[:40].reshape(-1, 3), 0); m = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; full = min(bg[0], bg[2]) - bg[1]; al = np.clip(1 - (m - .06 * full) / (.8 * full), 0, 1)
        rgb = np.where(al[..., None] > .02, (a - bg * (1 - al[..., None])) / np.maximum(al[..., None], .05), 0).clip(0, 255); rgb[..., 2] -= np.clip(np.minimum(rgb[..., 0], rgb[..., 2]) - rgb[..., 1], 0, 255) * .85; _all.append(np.dstack([rgb, 255 * np.where(al < .12, 0, al)]))
    return _all
def ramp(a, stops, keep=0.):
    al = np.maximum(a[..., 3:], 1) / 255; c = a[..., :3] / al; v = np.clip((c @ np.array([.3, .6, .1])) / 200, 0, 1); st = np.array(stops, float); p = v * (len(st) - 1.001); i = p.astype(int); q = st[i] + (st[np.minimum(i + 1, len(st) - 1)] - st[i]) * (p - i)[..., None]; return np.dstack([(q * (1 - keep) + c * keep) * al, a[..., 3]])
BARK = [(16, 9, 8), (58, 34, 22), (112, 72, 42), (176, 128, 76), (232, 200, 140)]
over = lambda a, b: a * (1 - b[..., 3:] / 255) + b   # con alfa premultiplicado
def ribbon(size, tex, path, wide, reach=1., scale=1., off=0.):
    """Tira doblada por `path` (puntos en píxeles), de grosor `wide(s)`; `reach` es cuánto ha crecido."""
    path = np.asarray(path, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]; T = d[-1]; t = np.linspace(0, T, 400); c = np.stack([nd.gaussian_filter1d(np.interp(t, d, path[:, j]), 12, mode='nearest') for j in (0, 1)], 1); g = np.gradient(c, axis=0); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)
    from scipy.spatial import cKDTree
    yy, xx = np.mgrid[:size, :size] + .5; q = np.stack([xx.ravel(), yy.ravel()], 1); dist, i = cKDTree(c).query(q); e = q - c[i]; side = e[:, 0] * -g[i, 1] + e[:, 1] * g[i, 0]; along = t[i] + (e * g[i]).sum(1); u = along / max(T * reach, 1e-3)
    w = np.array([wide(z) for z in np.linspace(0, 1, 200)])[np.clip(u * 199, 0, 199).astype(int)]; h, n = tex.shape[:2]; ok = (u < 1) & (along > -4) & (w > .3); v = h / 2 + side / np.maximum(w, .3) * h / 2; r = (along * scale + off) % (2 * n - 2); r = np.where(r > n - 1, 2 * n - 2 - r, r)
    o = np.dstack([(nd.map_coordinates(tex[..., k], [v, r], order=1, cval=0) * ok).reshape(size, size) for k in range(4)]); return o
def stamp(o, piece, x, y, s, turn=0., pivot=(.5, 1.)):
    """Pega una pieza (premultiplicada) girada y escalada con el pivote en (x, y)."""
    if s <= .02: return o
    n = o.shape[0]; h, w = piece.shape[:2]; R = int(np.hypot(h, w) * s) + 3; x0, x1, y0, y1 = max(0, int(x - R)), min(n, int(x + R)), max(0, int(y - R)), min(n, int(y + R))
    if x1 <= x0 or y1 <= y0: return o
    yy, xx = np.mgrid[y0:y1, x0:x1] + .5; c, z = math.cos(turn), math.sin(turn); X, Y = (xx - x) / s, (yy - y) / s; px, py = X * c + Y * z + w * pivot[0], Y * c - X * z + h * pivot[1]; b = np.dstack([nd.map_coordinates(piece[..., k] if s > .8 else nd.gaussian_filter(piece[..., k], .4 / s), [py, px], order=1, cval=0) for k in range(4)]); o[y0:y1, x0:x1] = over(o[y0:y1, x0:x1], b); return o
def pm(im): a = arr(im.convert('RGBA')); a[..., :3] *= a[..., 3:] / 255; return a
def cut(sheet, x, y, w, h):
    """Pieza suelta de una lámina de bioma: la mancha más grande del recuadro."""
    a = arr(Image.open(L + f'biomas/{sheet}.webp').convert('RGBA'))[y - 3:y + h + 3, x - 3:x + w + 3]; lab, n = nd.label(nd.binary_dilation(a[..., 3] > 40, iterations=2)); a[..., 3] *= lab == 1 + np.argmax(nd.sum(lab > 0, lab, range(1, n + 1))); a[..., :3] *= a[..., 3:] / 255; return a
def finish(o, n): o = o.copy(); o[..., :3] *= 255 / np.maximum(o[..., 3:], 1); q = pm(img(o)); q = np.dstack([np.asarray(Image.fromarray(q[..., k].astype(np.float32)).resize((n, n), Image.LANCZOS)) for k in range(4)]).clip(0, 255); q[..., :3] *= 255 / np.maximum(q[..., 3:], 1); return img(q)
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
def leaf():
    """Hoja verde del brote de la lámina, tendida hacia la derecha desde su tallo."""
    a = poses_all()[0][308:368, 283:352].copy(); a[..., :3] *= a[..., 3:] / 255; return a
def rosette():
    a = poses_all()[0][925:1090, 545:830].copy(); t = nd.gaussian_filter((a[..., 2] > a[..., 0] + 14).astype(float), 1.5) > .3; lab, n = nd.label(t); t = nd.binary_dilation(lab == 1 + np.argmax(nd.sum(lab > 0, lab, range(1, n + 1))), iterations=3); a[..., 3] *= t; a[..., :3] *= a[..., 3:] / 255; return a
if what == 'ramas':
    tx = strip(); wood = ramp(tx, BARK, .16); vine = tx; base = rosette(); S = 512; FR = 14; lf = leaf()
    for kind in [int(k) for k in os.environ.get('CUAL', '0 1').split()]:
        r = np.random.default_rng(4 + kind); out = []
        for f in range(FR):
            k = f / (FR - 1); up = (1 - (1 - min(1, k / .36)) ** 3) * (1 - ease(.74, 1, k)); sway = math.sin(k * 9) * 16 * up; o = np.zeros((S, S, 4)); C = np.linspace(0, 1, 40); X0, Y0 = S * [.4, .55][kind], S * .93
            # Se retuerce y acaba en un gancho, como un zarcillo vivo.
            curl = [(lambda c: (S * (.52 * c ** 1.7 - .1 * np.sin(c * 6)), -S * (.86 * c - .34 * np.clip(c - .72, 0, 1) ** 1.2 * 2.2))), (lambda c: (S * (-.2 * np.sin(c * 5.4)), -S * (.84 * c)))][kind](C)
            path = np.stack([X0 + curl[0] + sway * C ** 1.6, Y0 + curl[1]], 1); fat = [68, 74][kind]
            other = np.stack([X0 + [-60, 70][kind] * C + np.sin(C * 7 + 2) * 26 + sway * C, Y0 - S * .52 * C], 1)
            o = over(o, ribbon(S, wood * np.array([.72, .72, .72, 1]), other, lambda s: 46 * (1 - s) ** .7, max(.04, up), 1.1, 60)); o = over(o, ribbon(S, wood, path, lambda s: fat * (1 - s) ** .62, max(.05, up), .8)); tw = path + np.stack([np.sin(C * 17 + kind) * fat * .62 * (1 - C) ** .6, 0 * C], 1); o = over(o, ribbon(S, vine, tw, lambda s: 21 * (1 - s) ** .5, max(.04, up * .97), 1.4))
            for j, c in enumerate((.3, .38, .48, .56, .66, .74, .84, .92)):
                if c < up: i = int(c * 39); o = stamp(o, lf if j % 2 else lf[:, ::-1], path[i, 0], path[i, 1], (1.35 - .5 * c) * min(1, (up - c) * 7), (-.5 if j % 2 else .35) + sway * .012, (.08 if j % 2 else .92, .85))
            o[int(Y0) + 4:] = 0
            o = stamp(o, base, X0 - 2, Y0 + 26, (.92 + .1 * kind) * ease(0, .12, k) * (1 - ease(.86, 1, k)), 0, (.49, 1)); out.append(finish(o, 288))
        save(f'rama_{"ab"[kind]}_flora', out)
if what == 'arbol':
  if 'COPA' not in os.environ:
    tx = strip(); wood = ramp(tx, BARK, .12); S = 896; FR = 12; out = []; C = np.linspace(0, 1, 40); X0, Y0 = S / 2, S * .9; base = rosette()
    # Troncos trenzados que se abren en ramas, y raíces que agarran el suelo.
    LIMBS = [(-.36, .74, 44, -1, .2), (.38, .72, 44, 1, .24), (-.16, .86, 54, -.6, .1), (.2, .84, 54, .7, .12), (.02, .8, 74, 0, 0)]; ROOTS = [(-.4, .05, 40), (.42, .04, 40), (-.26, .085, 44), (.24, .09, 44), (-.07, .1, 40)]
    for f in range(FR):
        k = f / (FR - 1); g = 1 - (1 - k) ** 1.7; o = np.zeros((S, S, 4))
        for x, y, w in ROOTS[:2] + ROOTS[2:]: o = over(o, ribbon(S, wood * np.array([.8, .8, .8, 1]), np.stack([X0 + S * x * C ** .8, Y0 - 60 * (1 - C) ** 2 + S * y * C ** 2 + np.sin(C * 8 + x * 20) * 9], 1), lambda s: w * (1 - s) ** .6, max(.05, min(1, g * 1.3)), .7, x * 300 + 200))
        for n, (x, y, w, tw, late) in enumerate(LIMBS):
            t = max(.03, min(1, (g - late * .5) / (1 - late * .5))); q = np.stack([X0 + S * x * np.clip((C - .3) / .7, 0, 1) ** 1.25 + tw * np.sin(C * 8) * 34 * (1 - C), Y0 + 24 - S * y * C ** .94], 1); shade = [.66, .7, .86, .92, 1][n]
            o = over(o, ribbon(S, wood * np.array([shade, shade, shade, 1]), q, lambda s, w=w: w * (1 - s * .86) ** .8, t, .62, n * 77)); n > 1 and (o := over(o, ribbon(S, tx, q + np.stack([np.sin(C * 15 + n) * w * .7 * (1 - C * .7), 0 * C], 1), lambda s: 19 * (1 - s) ** .5, t * .96, 1.1, n * 50)))
        out.append(finish(o, 448))
    save('arbol_flora', out)
  if 1:
    # Matas de la copa: cada una es un sprite aparte, para que broten y se mezan por su cuenta.
    B = [cut('bosque', 1281, 304, 204, 171), cut('pradera', 1719, 635, 205, 135), cut('pradera', 1528, 658, 164, 108), cut('bosque', 1722, 530, 225, 206)]; q = np.random.default_rng(9); out = []
    for j in range(4):
        o = np.zeros((512, 512, 4)); P2 = sorted([(256 + np.clip(q.normal(), -1.3, 1.3) * 80, 262 + np.clip(q.normal(), -1.3, 1.2) * 55) for _ in range(9)], key=lambda p: p[1])
        for i, (x, y) in enumerate(P2): b = B[[0, 2, 0, 1][(i + j) % 4]].copy(); b[..., :3] *= .62 + .42 * (1 - i / 9) if i % 2 else .8 + .25 * (1 - i / 9); o = stamp(o, np.minimum(b, b[..., 3:]), x, y, q.uniform(.95, 1.2), q.normal() * .35, (.5, .5))
        o = stamp(o, B[3], 256, 250, 1.3, q.normal() * .3, (.5, .2)); o = stamp(o, B[1], 256 + q.normal() * 40, 220, 1.35, q.normal() * .2, (.5, .5)); out.append(finish(o, 288))
    save('copa_flora', out)
if what == 'flor':
    # La flor de cristal del centro de su carta, que se abre girando.
    a = arr(Image.open(L + 'personajes3/carta_flora.webp').convert('RGB'))[408 - 90:408 + 90, 322 - 90:322 + 90]; yy, xx = np.mgrid[:180, :180] - 89.5; v = a.max(-1) / 255; al = np.clip((v - .42) / .3, 0, 1) * np.clip((86 - np.hypot(xx, yy)) / 12, 0, 1); al = np.maximum(al, nd.gaussian_filter(nd.binary_fill_holes(nd.binary_closing(al > .5, iterations=2)).astype(float), 1) * np.clip((80 - np.hypot(xx, yy)) / 10, 0, 1)); p = np.dstack([a * al[..., None], al * 255]); out = []
    for f in range(12):
        k = f / 11; s = (1 - (1 - min(1, k / .4)) ** 3) * (1 + .12 * math.sin(min(1, k / .55) * math.pi)); o = np.zeros((384, 384, 4)); o = stamp(o, p, 192, 192, 2.0 * s, -.9 * (1 - ease(0, .6, k)), (.5, .5)); o *= 1 - ease(.76, 1, k); out.append(finish(o, 192))
    save('flor_flora', out)
