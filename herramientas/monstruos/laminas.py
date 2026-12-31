"""Recorta las láminas de monstruos de 4 filas (caminar x2, atacar, herido y morir), pide los intermedios a RIFE y monta las hojas.
   python -I laminas.py <scratch> <proyecto> cortar|hojas [nombre...]"""
import sys, os, json
SP, P, FASE, ONLY = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import paso
A8 = [147, 365, 597, 805, 1113, 1305, 1495, 1680, 1869]
# Centro de cada dibujo de la fila 4 (en px de la lámina), altura en el juego respecto al radio y ritmo del paso.
L = dict(
    hidrarana=dict(c=[147, 367, 597, 825, 1080, 1290, 1500, 1705, 1885], z=1.72, fps=11),
    dragon_hielo=dict(c=[155, 385, 610, 820, 1105, 1300, 1490, 1680, 1865], z=1.72, fps=11),
    coloso=dict(c=[130, 380, 620, 875, 1100, 1295, 1495, 1695, 1893], z=1.6, fps=9),
    limo_solar=dict(c=A8, z=1.7, fps=11, limo=1), limo_magma=dict(c=A8, z=1.55, fps=11, limo=1), limo_cosmico=dict(c=A8, z=1.55, fps=11, limo=1),
    rey_limo=dict(c=[125, 375, 620, 870, 1125, 1368, 1590, 1770, 1915], z=1.55, fps=11, limo=1),
    lobo_lunar=dict(c=[95, 280, 465, 655, 825, 985, 1125, 1275, 1425], z=1.8, fps=10),
    hombre_lobo=dict(c=[130, 375, 620, 870, 1110, 1298, 1508, 1710, 1895], z=1.72, fps=11),
    lobo=dict(c=[135, 380, 630, 875, 1103, 1298, 1498, 1700, 1890], z=1.75, fps=14),
    serafin=dict(c=[70, 210, 350, 490, 632, 775, 915, 1055], z=1.85, fps=10),
    caballero_maldito=dict(c=[120, 375, 625, 875, 1130, 1375, 1590, 1875], z=1.78, fps=10),
    senor_viento=dict(c=[85, 250, 420, 585, 750, 918, 1085, 1250, 1415], z=1.8, fps=10),
    caballero_hielo=dict(c=[97, 285, 467, 657, 823, 980, 1125, 1275, 1425], z=1.78, fps=10),
    caballero_magma=dict(c=[125, 370, 610, 870, 1125, 1375, 1627, 1873], z=1.8, fps=10),
    guardian_cronos=dict(c=[120, 285, 450, 615, 800, 975, 1125, 1273, 1410], z=1.75, fps=10),
    minotauro=dict(c=[150, 365, 625, 850, 1110, 1300, 1480, 1675, 1863], z=1.78, fps=10))
if ONLY: L = {k: L[k] for k in ONLY}
S = 260   # ancho y alto de trabajo por cuadro, en px de la lámina de 2000
def rows(a):
    """Cortes horizontales: el hueco más vacío cerca de cada cuarto."""
    p = (a > 24).sum(1); h = len(p); cut = [0]
    for q in (1, 2, 3):
        m = round(h * q / 4); w = h // 11; seg = nd.uniform_filter1d(p[m - w:m + w].astype(float), 5); low = np.where(seg <= seg.min() + .01)[0]; cut.append(m - w + int(low[np.argmin(np.abs(low - w))]))
    return cut + [h]
def cells(n):
    im = np.asarray(Image.open(f'{P}/laminas_originales/monstruos/jefes/{n}.webp').convert('RGBA')); a = im[..., 3]; cut = rows(a); out = {}
    for r in range(4):
        y0, y1 = cut[r], cut[r + 1]; q = im[y0:y1]; m = q[..., 3] > 90; lab, k = nd.label(m); sz = nd.sum(m, lab, range(1, k + 1)); box = nd.find_objects(lab)
        if r < 3:
            big = sorted(sorted(range(k), key=lambda i: -sz[i])[:8], key=lambda i: box[i][1].start); cx = [(box[i][1].start + box[i][1].stop) / 2 for i in big]; seeds = [[i] for i in big]
        else:
            cx = L[n]['c']; seeds = [[] for _ in cx]
        own = np.zeros(k + 1, int)
        for i in range(k):
            x0, x1 = box[i][1].start, box[i][1].stop
            for j, s in enumerate(seeds):
                if i in s: own[i + 1] = j + 1; break
            else:
                x = (x0 + x1) / 2
                if r < 3: d = [max(0, box[b][1].start - x, x - box[b][1].stop) + abs(x - cx[j]) * .02 for j, b in enumerate(big)]
                else: d = [abs(x - c) for c in cx]
                own[i + 1] = int(np.argmin(d)) + 1
        idx = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); near = own[lab][tuple(idx)]
        for j in range(len(cx)):
            f = q.copy(); f[near != j + 1] = 0; ys, xs = np.where(f[..., 3] > 24)
            if not len(ys): print('vacío', n, r, j); continue
            f = f[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; f[f[..., 3] == 0] = 0; out[r, j] = (f, xs.min(), ys.min() + y0, cx[j])
    return out, cut
if __name__ == '__main__' and FASE == 'cortar':
    for n in L:
        c, cut = cells(n); pr = Image.new('RGB', (9 * 200, 4 * 200), (84, 112, 88))
        for (r, j), (f, x, y, _) in c.items():
            t = Image.fromarray(f); t.thumbnail((196, 196)); pr.paste(t, (j * 200 + 2, r * 200 + 198 - t.height), t)
        pr.save(f'{SP}/j39/c_{n}.jpg', quality=85); print(n, cut, len(c), {r: sorted({c[k][0].shape[0] for k in c if k[0] == r})[-1] for r in range(4)})
# --- poses -------------------------------------------------------------------
W, H, AX, AY = 512, 448, 256, 384
OUT = f'{SP}/rife/out'; IN = f'{SP}/rife/in'
FRONT, BACK, LEFT, RIGHT = [(0, j) for j in range(4)], [(0, j) for j in range(4, 8)], [(1, j) for j in range(4)], [(1, j) for j in range(4, 8)]
# Lo que se sale de lo normal en cada lámina: poses sin corona, de espaldas o en otro orden.
ODD = dict(
    dragon_hielo=dict(atacar_abajo=[0, 0, 3, 3], morir=[3, 5, 6, 7, 8]), limo_magma=dict(atacar_abajo=[0, 1, 1, 0], atacar=[4, 5, 5, 7]), limo_solar=dict(morir=[4, 6, 5, 7, 8]),
    lobo=dict(atacar=[0, 1, 2, 3], atacar_abajo=None, herido=[1, 2]), minotauro=dict(herido=[0, 3]), serafin=dict(morir=[3, 4, 5, 6, 7]),
    caballero_maldito=dict(morir=[4, 5, 6, 7]), caballero_magma=dict(morir=[4, 5, 6, 7]), rey_limo=dict(atacar_abajo=[0, 1, 2, 3]))
def poses(n):
    """Todos los dibujos en el mismo lienzo: pies sobre AY y cuerpo centrado en AX."""
    c, cut = cells(n); full = Image.open(f'{P}/laminas_originales/monstruos/jefes/{n}.webp').width; z = 2000 / full; F = {}
    def high(f):
        a = f.astype(float); g = (a[..., :3] @ [.3, .59, .11]) * a[..., 3] / 255 + (255 - a[..., 3]) * .45; return g - nd.gaussian_filter(g, 9)
    base = {}
    for r in range(4):
        keys = [k for k in c if k[0] == r]; bot = {k: c[k][2] + c[k][0].shape[0] for k in keys}
        for part in (range(4), range(4, 9)):
            v = [bot[k] for k in keys if k[1] in part]
            # Al caminar manda quien pisa; en la caída, los que aún están de pie.
            base.update({(r, j): (np.median(v) if r != 3 else np.median([bot[3, i] for i in range(4)])) for j in part})
    ref = {}
    def put(k, dx):
        f, x, y, _ = c[k]; im = Image.fromarray(f).convert('RGBa'); im = im.resize((round(im.width * z), round(im.height * z)), Image.LANCZOS).convert('RGBA')
        if z > 1.2:
            q = np.asarray(im).astype(float); b = np.dstack([nd.gaussian_filter(q[..., i], 1.3) for i in range(3)]); q[..., :3] = np.clip(q[..., :3] + (q[..., :3] - b) * .75, 0, 255); im = Image.fromarray(q.astype(np.uint8))
        o = Image.new('RGBA', (W, H)); o.paste(im, (round(AX - dx * z), round(AY - (base[k] - y) * z))); return o
    def mass(f): a = f[..., 3] > 200; return nd.center_of_mass(a)[1] if a.any() else f.shape[1] / 2
    def match(k, to):
        """Desplazamiento que mejor encaja el dibujo con el de referencia. Busca cerca del centro de masas."""
        f, g = high(c[k][0]), high(c[to][0]); h = max(f.shape[0], g.shape[0]) + 40; w = f.shape[1] + g.shape[1] + 8
        a, b = np.zeros((h, w)), np.zeros((h, w)); a[h - f.shape[0]:, :f.shape[1]] = f; b[h - g.shape[0]:, :g.shape[1]] = g
        cc = np.fft.irfft2(np.fft.rfft2(a) * np.conj(np.fft.rfft2(b)), s=(h, w)); score = np.maximum.reduce([np.roll(cc, s, 0)[0] for s in range(-14, 15)]); guess = mass(c[k][0]) - ref[to]
        d = np.arange(-45, 46) + round(guess); best = d[np.argmax(score[d % w] - np.abs(d - guess) * score.max() * .004)]; return ref[to] + best
    for a in ((0, 0), (0, 4), (1, 0), (1, 4)): ref[a] = (mass(c[a][0]) + c[a][0].shape[1] / 2) / 2
    for r, j in c:
        if r < 2: to = (r, 0 if j < 4 else 4)
        elif r == 2: to = (0, 0) if j < 4 else (1, 4)
        else: to = (0, 0)
        if (r, j) in ref: dx = ref[r, j]
        elif r == 3 and j > 4 or n == 'lobo' and r > 1: dx = mass(c[r, j][0]) if c[r, j][0].shape[1] else 0
        else: dx = match((r, j), to)
        F[r, j] = put((r, j), dx)
    return F
def mir(f): return f.transpose(Image.FLIP_LEFT_RIGHT)
def fade(f, k): q = np.asarray(f).copy(); q[..., 3] = (q[..., 3] * k).astype(np.uint8); return Image.fromarray(q)
jobs = []
def between(a, b, ts, name):
    if FASE == 'cortar':
        a.save(f'{IN}/{name}_a.png'); b.save(f'{IN}/{name}_b.png'); jobs.append([name + '_a', name + '_b', ts, name]); return [a] * len(ts)
    out = []
    for i, t in enumerate(ts):
        m = Image.open(f'{OUT}/{name}_{i}.png').convert('RGBA').crop((0, 0, W, H)); q = smear(m, a, b); worst.append((round(q, 3), name))
        out.append((a if t < .5 else b) if q > LIMIT[len(ts) == 1] or name in DIRTY else m)
    return out
worst = []; LIMIT = .034, .0125   # al caminar y al atacar
# Los que pasan la medida, pero a la vista quedan sucios.
DIRTY = {'guardian_cronos_b0', 'guardian_cronos_a1', 'limo_magma_b0', 'hidrarana_b0', 'hidrarana_b1', 'caballero_maldito_b0', 'limo_cosmico_a0', 'rey_limo_a1'}
def smear(m, a, b):
    """Parte del intermedio con colores que no hay cerca en ninguno de los dos dibujos: manchas de RIFE."""
    g = [np.asarray(x.convert('RGBa').resize((W // 2, H // 2))).astype(float) for x in (m, a, b)]; lo = np.minimum(*[nd.minimum_filter(x, (13, 13, 1)) for x in g[1:]]); hi = np.maximum(*[nd.maximum_filter(x, (13, 13, 1)) for x in g[1:]])
    # El tono, no solo la luz: una mancha verde entre dorados no sale del rango de cada canal.
    tone = lambda x: np.dstack([x[..., 0] - x[..., 1], x[..., 1] - x[..., 2]]); T = [tone(x) for x in g]; tl = np.minimum(*[nd.minimum_filter(x, (13, 13, 1)) for x in T[1:]]); th = np.maximum(*[nd.maximum_filter(x, (13, 13, 1)) for x in T[1:]])
    bad = (np.maximum(lo - g[0], g[0] - hi).max(-1) > 22) | (np.maximum(tl - T[0], T[0] - th).max(-1) > 16)
    return (bad & (g[0][..., 3] > 60)).sum() / max(1, (g[0][..., 3] > 60).sum())
def build(n):
    F = poses(n); odd = ODD.get(n, {}); s = {}
    def walk(keys, tag):
        fr = [F[k] for k in keys]; o = []
        for i, f in enumerate(fr): o += [f] + between(f, fr[(i + 1) % 4], [1 / 3, 2 / 3], f'{n}_{tag}{i}')
        return o
    s['caminar_abajo'], s['caminar_arriba'], s['caminar_izquierda'], s['caminar'] = walk(FRONT, 'd'), walk(BACK, 'u'), None, None
    if n in paso.R: s['caminar'] = paso.walk(F[1, 4], paso.R[n]); s['caminar_izquierda'] = [mir(f) for f in s['caminar']]   # los pasos de lado de la lámina son casi iguales
    else: s['caminar_izquierda'], s['caminar'] = walk(LEFT, 'l'), walk(RIGHT, 'r')
    def hit(name, js, tag):
        js = odd.get(name, js)
        if js is None: return
        fr = [F[2, j] for j in js]; o = []
        for i, f in enumerate(fr): o += [f] + (between(f, fr[i + 1], [.5], f'{n}_{tag}{i}') if i + 1 < len(fr) and js[i] != js[i + 1] else [f] if i + 1 < len(fr) else [])
        s[name] = o
    hit('atacar_abajo', [0, 1, 2, 3], 'a'); hit('atacar', [4, 5, 6, 7], 'b'); s['atacar_izquierda'] = [mir(f) for f in s['atacar']]
    s['herido'] = [F[3, j] for j in odd.get('herido', [0, 1])]
    d = [F[3, j] for j in odd.get('morir', [4, 5, 6, 7, 8]) if (3, j) in F]; s['morir'] = [x for f in d for x in (f, f)] + [fade(d[-1], .6), fade(d[-1], .3)]
    return s
def sheet(n, s):
    cfg = L[n]; z = .7 if n == 'lobo' else .84; fr, an, raw = [], {}, {}
    for a, l in s.items():
        an[a] = []
        for f in l:
            k = f.tobytes()
            if k not in raw: raw[k] = len(fr); fr.append(f)
            an[a].append(raw[k])
    bb = np.array([f.getbbox() for f in fr]); hw = min(AX, max(AX - bb[:, 0].min(), bb[:, 2].max() - AX) + 3); y0 = max(0, bb[:, 1].min() - 3); y1 = min(H, bb[:, 3].max() + 3)
    w, h = round(2 * hw * z), round((y1 - y0) * z); cols = 2048 // w; o = Image.new('RGBA', (w * cols, h * -(-len(fr) // cols)))
    for q, f in enumerate(fr): o.paste(f.convert('RGBa').crop((AX - hw, y0, AX + hw, y1)).resize((w, h), Image.LANCZOS).convert('RGBA'), (q % cols * w, q // cols * h))
    d = f"{P}/assets/{'monstruos' if n == 'lobo' else 'jefes'}/{n}"; os.makedirs(d, exist_ok=True); o.save(d + '/hoja.webp', quality=86, method=5)
    body = np.median([f.getbbox()[3] - f.getbbox()[1] for f in s['caminar_abajo']]) * z
    q = cfg['fps'] * 2; json.dump(dict(pixel=False, ancho=w, alto=h, pie=round((AY - y0) * z), escala=round(cfg['z'] * .68 * h / body, 2), fps=dict(caminar=q, caminar_abajo=round(q * .75), caminar_arriba=round(q * .75), atacar=13, herido=8, morir=11), animaciones=an), open(d + '/sprite.json', 'w'), indent=1)
    print(n, len(fr), (w, h), o.size, os.path.getsize(d + '/hoja.webp') // 1024, 'KB')
if __name__ == '__main__':
    for n in L:
        s = build(n)
        if FASE == 'hojas': sheet(n, s)
        zo = Image.new('RGB', (14 * 150, 170), (84, 112, 88))
        for x, f in enumerate((s.get('atacar_abajo') or []) + s['atacar']): t = f.crop((40, 60, 472, 448)).resize((189, 170), Image.LANCZOS).crop((20, 0, 170, 170)); zo.paste(t, (x * 150, 0), t)
        zo.save(f'{SP}/j39/z_{n}.png')
        pr = Image.new('RGB', (12 * 150, 8 * 131), (84, 112, 88))
        for y, a in enumerate(['caminar_abajo', 'caminar_arriba', 'caminar_izquierda', 'caminar', 'atacar_abajo', 'atacar', 'herido', 'morir']):
            for x, f in enumerate(s.get(a, [])[:12]): t = f.resize((150, 131), Image.LANCZOS); pr.paste(t, (x * 150, y * 131), t)
        if FASE == 'hojas': print('  ', n, 'revisados', len(worst)); worst.clear()
        pr.save(f"{SP}/j39/{'h' if FASE == 'hojas' else 'p'}_{n}.jpg", quality=86)
    if FASE == 'cortar': json.dump(jobs, open(f"{SP}/rife/j39_{list(L)[0]}.json", 'w')); print(list(L)[0], len(jobs))
