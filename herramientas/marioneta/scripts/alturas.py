"""Iguala tamaños: Rayo camina con el mismo dibujo con que dispara, y el mechón de Tiempo queda siempre en su lado derecho.
   PYLIB=... python -I alturas.py <proyecto> <carpeta de rife> rayo1|rayo2|mechon [muestra.png]"""
import os, sys, json
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from PIL import Image
from scipy import ndimage as nd
P, R, WHAT = sys.argv[1:4]
def strip(h, n, w, a=192): im = Image.open(f'{P}/assets/personajes/{h}/{n}.webp').convert('RGBA'); return [im.crop((c * w, r * a, (c + 1) * w, (r + 1) * a)) for r in range(im.height // a) for c in range(im.width // w)], im.size
def join(fr, size=None, q=90):
    w, a = fr[0].size; size = size or (w * len(fr), a); o = Image.new('RGBA', size); cols = size[0] // w; [o.paste(f, (i % cols * w, i // cols * a)) for i, f in enumerate(fr)]; return o
def put(h, n, im): im.save(f'{P}/assets/personajes/{h}/{n}.webp', quality=92, method=6, exact=False)
VIEWS = ['', '_abajo', '_arriba', '_izquierda', '_abajo_derecha', '_abajo_izquierda', '_arriba_derecha', '_arriba_izquierda']
def paso(v):
    fr, _ = strip('rayo', 'atacar_caminando' + v, 240); return [f.crop((24, 0, 216, 192)) if v not in ('', '_izquierda') else f for f in fr[:8]]
if WHAT == 'rayo1':
    jobs = []
    for v in VIEWS:
        fr = paso(v)
        for i in range(8): a, b = f'rp{v}_{i}_a', f'rp{v}_{i}_b'; fr[i].save(f'{R}/in/{a}.png'); fr[(i + 1) % 8].save(f'{R}/in/{b}.png'); jobs.append([a, b, [.5], f'rp{v}_{i}'])
    json.dump(jobs, open(f'{R}/rp.json', 'w'))
if WHAT == 'rayo2':
    J = f'{P}/assets/personajes/rayo/sprite.json'; c = json.load(open(J, encoding='utf8'))
    for v in VIEWS:
        fr = []; k = paso(v); w = k[0].width
        for i in range(8): fr += [k[i], Image.open(f'{R}/out/rp{v}_{i}_0.png').convert('RGBA').crop((0, 0, w, 192))]
        if w != 240: fr = [Image.new('RGBA', (240, 192)) for _ in fr]; [f.paste(g, (24, 0)) for f, g in zip(fr, [x for i in range(8) for x in (k[i], Image.open(f'{R}/out/rp{v}_{i}_0.png').convert('RGBA').crop((0, 0, w, 192)))])]
        put('rayo', 'caminar' + v, join(fr))
    c['ancho']['caminar'] = 240; c['fps']['caminar'] = 34
    # De frente pisaba más arriba que en las demás direcciones.
    if not c.get('suelo'):
        for f in sorted(os.listdir(f'{P}/assets/personajes/rayo')):
            n = f[:-5]
            if f.endswith('.webp') and (n.endswith('_abajo') or n.startswith('lanzar')):
                pose = n.replace('_abajo', ''); w = c['ancho'].get(pose, 192); fr, size = strip('rayo', n, w); out = []
                for g in fr: o = Image.new('RGBA', g.size); o.paste(g, (0, 11)); out.append(o)
                put('rayo', n, join(out, size))
        c['mano'] = [[x, round(y + 11 / 192, 3)] for x, y in c['mano']]; c['suelo'] = True
    json.dump(c, open(J, 'w', encoding='utf8'), ensure_ascii=False)
if WHAT == 'mechon':
    J = json.load(open(f'{P}/assets/personajes/tiempo/sprite.json', encoding='utf8')); show = []
    todo = {'atacar': None, 'atacar_caminando': None, 'atacar_abajo': (2, 3, 4), 'atacar_caminando_abajo': (2, 3, 4), 'atacar_abajo_derecha': None, 'atacar_caminando_abajo_derecha': None, 'dash': None, 'dash_abajo': (2,), 'herido': None, 'herido_grave': None, 'recargar': None, 'aparecer': (10, 11, 12)}
    for n, only in todo.items():
        w = J['ancho'].get(n.replace('_abajo_derecha', '').replace('_abajo', ''), 192); fr, size = strip('tiempo', n, w)
        for i, f in enumerate(fr):
            if only and i not in only: continue
            a = np.array(f).astype(float); al = a[..., 3] > 150; lum = a[..., :3] @ [.3, .59, .11]; sat = a[..., :3].max(-1) - a[..., :3].min(-1)
            dark = al & (lum < 78) & (sat < 45); ys = np.where(dark.sum(1) > 22)[0]
            if not len(ys): continue
            top = ys[0]; hair = dark.copy(); hair[top + 58:] = False; lab, k = nd.label(nd.binary_closing(hair, iterations=3)); big = 1 + np.argmax(nd.sum(hair, lab, range(1, k + 1))); hair &= lab == big; xs = np.where(hair)[1]; x0, x1 = np.percentile(xs, [1, 99]); cx = (x0 + x1) / 2
            lite = al & (lum > 122) & (sat < 46); lite[top + 52:] = False; lite[:top] = False; lite[:, :int(x0) + 6] = False; lite[:, int(x1) - 4:] = False; lab, k = nd.label(lite, np.ones((3, 3))); best = None
            for j in range(1, k + 1):
                m = lab == j; s = m.sum()
                if not 35 < s < 700: continue
                ring = nd.binary_dilation(m, iterations=4) & ~nd.binary_dilation(m, iterations=2) & al; inside = dark[ring].mean(); mx = np.where(m)[1].mean()
                if inside > .55 and mx > cx - 2 and (best is None or s > best[0]): best = (s, m)
            if not best: print('sin mechón', n, i); continue
            m = nd.binary_dilation(best[1], iterations=2) & al & ~((sat > 60) & (lum > 90)); core = nd.binary_dilation(best[1], iterations=1); piece = a.copy(); old = a.copy()
            # Se borra con el pelo que lo rodea.
            src = dark & ~nd.binary_dilation(m, iterations=1); idx = nd.distance_transform_edt(~src, return_distances=False, return_indices=True); fill = a[..., :3][idx[0], idx[1]]; fill = np.dstack([nd.gaussian_filter(fill[..., q], 1.1) for q in range(3)]); soft = np.clip(nd.gaussian_filter(m.astype(float), .7) * 1.5, 0, 1)[..., None]
            a[..., :3] = a[..., :3] * (1 - soft) + fill * soft
            # Y se pinta reflejado al otro lado, solo sobre pelo.
            yy, xx = np.where(core); face = al & (sat > 60) & (lum > 110); shift = int(round(2 * cx + 3)); nx = shift - xx; ok = (nx > 0) & (nx < w); yy, xx, nx = yy[ok], xx[ok], nx[ok]; on = ~face[yy, nx] & al[yy, nx]; alpha = np.zeros(al.shape); col = a[..., :3].copy(); alpha[yy[on], nx[on]] = 1; col[yy[on], nx[on]] = old[yy[on], xx[on], :3]; alpha = np.clip(nd.gaussian_filter(alpha, .5) * 1.25, 0, 1)[..., None] * (alpha[..., None] > 0); a[..., :3] = a[..., :3] * (1 - alpha) + col * alpha
            g = Image.fromarray(a.clip(0, 255).astype('uint8')); t = max(0, top - 6); show.append((f.crop((int(cx) - 48, t, int(cx) + 48, t + 80)), g.crop((int(cx) - 48, t, int(cx) + 48, t + 80)))); fr[i] = g
        put('tiempo', n, join(fr, size)) if len(sys.argv) < 6 else None
    if len(sys.argv) > 4:
        o = Image.new('RGB', (1900, 330 * (1 + len(show) // 10)), (96, 120, 150))
        for i, (p, q) in enumerate(show): x, y = i % 10 * 190, i // 10 * 330; p, q = p.resize((190, 158)), q.resize((190, 158)); o.paste(p, (x, y), p); o.paste(q, (x, y + 160), q)
        o.save(sys.argv[4])
