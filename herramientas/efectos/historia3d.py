"""Pilar del trueno (entero y roto), marca de embestida y quemadura del rayo: python -I historia3d.py <librerías> <carpeta del proyecto>"""
import sys
sys.path.insert(0, sys.argv[1])
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, binary_dilation, zoom
raiz = sys.argv[2]; rng = np.random.default_rng(7)
def ruido(h, w, *esc, lado=False):
    out = np.zeros((h, w))
    for i, e in enumerate(esc):
        a = rng.random((h, w)); a = gaussian_filter(a, e, mode='wrap'); a = (a - a.min()) / (a.max() - a.min()); out += a / 2 ** i
    return (out - out.min()) / (out.max() - out.min())
def guarda(a, n, q=92): Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGBA').save(f'{raiz}/{n}.webp', quality=q, method=6)

# --- Pilar: se apila rebanada a rebanada, y de cada una solo queda a la vista el borde de delante.
S = 2; W, H = 210 * S, 470 * S; T = 0.42
piedra = ruido(1000, 720, 3, 9, 26); grano = ruido(1000, 720, 1.2)
# Runas: trazos rectos en celdas, alrededor del fuste.
runas = np.zeros((1000, 720))
def trazo(a, b, g=4):
    for k in np.linspace(0, 1, 60):
        x, y = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k; runas[int(y) - g:int(y) + g, int(x) - g:int(x) + g] = 1
for fila in range(4):
    for col in range(9):
        x, y = col * 80 + 40, 250 + fila * 112; p = [(x - 20, y - 30), (x + 20, y - 30), (x - 20, y), (x + 20, y), (x - 20, y + 30), (x + 20, y + 30), (x, y - 36), (x, y + 36)]
        for _ in range(4): i, j = rng.choice(8, 2, replace=False); trazo(p[i], p[j])
luz_runa = gaussian_filter(runas, 9) * 2.4
def radio(z):
    z /= S
    if z < 22: return 84
    if z < 34: return 84 - (z - 22) * 1.1
    if z < 50: return 66 + 3 * np.sin((z - 34) / 16 * np.pi)
    if z < 262: return 54 - (z - 50) * 0.022 + (2.5 if int((z - 50) / 53) % 2 and (z - 50) % 53 < 4 else 0)
    if z < 282: return 50 + (z - 262) * 1.15
    if z < 302: return 76
    return 0
def pilar(roto):
    im = np.zeros((H, W, 4)); cx, suelo = W / 2, H - 42 * S; yy, xx = np.mgrid[0:H, 0:W]; top = 302 * S
    borde = 92 + 26 * np.interp(np.arange(720), np.arange(0, 721, 40), np.r_[rng.random(18), 0]) + 30 * np.sin(np.arange(720) / 720 * 2 * np.pi)
    for z in range(0, top):
        r = radio(z) * S; cy = suelo - z
        y0, y1 = max(0, int(cy - r * T - 1)), min(H, int(cy + r * T + 2)); x0, x1 = int(cx - r), int(cx + r + 1)
        X = (xx[y0:y1, x0:x1] - cx) / r; Y = (yy[y0:y1, x0:x1] - cy) / (r * T); d = X * X + Y * Y; m = d <= 1
        ang = (np.degrees(np.arctan2(X, Y)) * 2 + 360).astype(int) % 720
        if roto: m &= (z / S) < borde[ang]
        if not m.any(): continue
        v = min(999, z); p = piedra[999 - v, ang]; g = grano[999 - v, ang]; nx = np.clip(X / np.sqrt(np.maximum(d, 1e-3)), -1, 1); ny = np.clip(Y / np.sqrt(np.maximum(d, 1e-3)), -1, 1)
        # Luz cálida de arriba a la izquierda, rebote azul por la derecha.
        l = np.clip(0.30 + 0.62 * (-0.72 * nx + 0.5 * ny), 0.12, 1.1); reb = np.clip(nx - 0.45, 0, 1) * 0.9
        zz = z / S; canal = 0
        if 52 < zz < 260: canal = 0.2 * (np.cos(np.radians(ang / 2 * 12)) > 0.72)
        junta = 1 if 50 < zz < 262 and (zz - 50) % 53 < 2.4 else 0
        tono = l * (0.66 + 0.5 * p + 0.16 * g) * (1 - canal) * (0.5 if junta else 1)
        col = np.stack([118 * tono + 26 * reb, 122 * tono + 70 * reb, 158 * tono + 150 * reb], -1) + 8
        oro = 24 < zz < 32 or 264 < zz < 271 or 296 < zz < 302
        if oro: b = l * (0.75 + 0.4 * p) + np.exp(-((nx + 0.42) / 0.13) ** 2) * 0.5; col = np.stack([236 * b, 176 * b, 76 * b], -1) + 10
        if 60 < zz < 256 and not roto:
            fila = int((zz - 60) / 196 * 448) + 205; ru = runas[fila, ang]; lu = luz_runa[fila, ang]; c = np.array([110, 205, 255]); col = col * (1 - ru[..., None] * 0.95) + (ru[..., None] * np.array([225, 248, 255])) + lu[..., None] * c * 0.55 * (1 - ru[..., None])
        elif 60 < zz < 256: fila = int((zz - 60) / 196 * 448) + 205; col *= 1 - 0.55 * runas[fila, ang][..., None]
        liso = piedra[(Y * 150 + 300).astype(int), (X * 200 + 300).astype(int)]
        if z == top - 1: p = liso; col = np.stack([150 + 50 * p - 40 * d, 156 + 50 * p - 40 * d, 192 + 46 * p - 40 * d], -1)
        if roto: dentro = d < 0.82; col = np.where(dentro[..., None], np.stack([88 + 80 * liso, 90 + 80 * liso, 118 + 84 * liso], -1), col)
        t = im[y0:y1, x0:x1]; t[m] = np.c_[col[m], np.full(m.sum(), 255)]
    if not roto:
        # Cristal: prisma de seis caras acabado en punta, flotando sobre el capitel.
        base = suelo - 318 * S
        for z in range(0, 74 * S):
            q = z / S; r = (q / 16 * 21 if q < 16 else 21 if q < 40 else 21 * (74 - q) / 34) * S
            if r < 1: continue
            cy = base - z; y0, y1 = max(0, int(cy - r * T - 1)), int(cy + r * T + 2); x0, x1 = int(cx - r), int(cx + r + 1)
            X = (xx[y0:y1, x0:x1] - cx) / r; Y = (yy[y0:y1, x0:x1] - cy) / (r * T); a = np.arctan2(X, Y); cara = np.round(a / (np.pi / 3)); k = np.cos(a - cara * np.pi / 3) * np.hypot(X, Y); m = k <= 0.866
            f = 0.55 + 0.5 * np.cos(cara * np.pi / 3 + 0.75) + 0.16 * np.sin(q * 0.5 + cara); fil = np.abs(np.abs(a - cara * np.pi / 3) - np.pi / 6) < 0.07
            col = np.stack([70 + 120 * f + 90 * fil, 150 + 95 * f + 60 * fil, 235 + 20 * f], -1); t = im[y0:y1, x0:x1]; t[m] = np.c_[col[m], np.full(m.sum(), 255)]
    a = im[..., 3] > 0; ext = binary_dilation(a, iterations=3 * S) & ~a; im[ext] = [26, 18, 34, 255]
    if not roto:
        g = np.zeros((H, W)); g[int(suelo - 356 * S), W // 2] = 1; g = gaussian_filter(g, 22 * S); g /= g.max(); libre = im[..., 3] == 0
        im[libre] = np.c_[np.full((libre.sum(), 1), 110), np.full((libre.sum(), 1), 200), np.full((libre.sum(), 1), 255), (g[libre] * 120)[:, None]]
    out = Image.fromarray(np.clip(im, 0, 255).astype('uint8'), 'RGBA')
    if roto:
        t = Image.open(f'{raiz}/assets/efectos/trozo_tierra.webp').convert('RGBA'); gris = lambda p: Image.merge('RGBA', [*Image.merge('RGB', [p.convert('L').point(lambda v, k=k: min(255, int(v * k))) for k in (.82, .86, 1.14)]).split(), p.getchannel('A')])
        for i, (x, y, s) in enumerate([(20, 388, 74), (150, 392, 60), (78, 410, 62), (2, 424, 40), (176, 422, 34)]):
            p = gris(t.crop((i * 96, 0, i * 96 + 96, 96)).resize((s * S, s * S), 3)); out.alpha_composite(p, (min(x * S, W - s * S), min(y * S, H - s * S)))
    return out.resize((W // S, H // S), Image.LANCZOS)
for roto, n in ((False, 'pilar_trueno'), (True, 'pilar_roto')):
    p = pilar(roto); p.crop((0, p.getbbox()[1], p.width, p.getbbox()[3])).save(f'{raiz}/assets/historia/{n}.webp', quality=94, method=6)

# --- Embestida: suelo que se abre en puntas de flecha al rojo. Se repite a lo largo.
h, w = 192, 384; y, x = np.mgrid[0:h, 0:w]; v = np.abs(y - h / 2) / (h / 2); n = ruido(h, w, 3, 8); n2 = ruido(h, w, 1.5, 5)
fase = ((x + v * 74 + (n - .5) * 22) % 96); pico = np.exp(-((fase - 58) / 9) ** 2) * (fase < 62) + np.exp(-((fase - 58) / 4) ** 2) * (fase >= 62); cola = np.clip(fase / 58, 0, 1) ** 2.2 * (fase < 60) * 0.42
riel = np.exp(-((v - 0.84 + (n2 - .5) * .1) / 0.05) ** 2) * 1.15; grieta = np.exp(-((n - 0.5) / 0.02) ** 2) * 0.3
i = ((pico * 1.1 + cola) * (v < 0.8) * (0.55 + 0.6 * n) + riel + grieta * (v < 0.85)) * np.clip((1 - v) / 0.1, 0, 1); i = np.clip(i + gaussian_filter(i, 5, mode='wrap') * 0.6, 0, 1.35)
guarda(np.dstack([255 * np.clip(i * 1.9, 0, 1), 235 * np.clip(i * 1.25 - 0.28, 0, 1), 170 * np.clip(i * 1.3 - 0.7, 0, 1), 255 * np.clip(i * 1.25 + 0.13 * np.clip((1 - v) / 0.1, 0, 1), 0, 1)]), 'assets/efectos/embestida')

# --- Quemadura: ceniza oscura y grietas encendidas.
N = 320; y, x = np.mgrid[0:N, 0:N] - N / 2; d = np.hypot(x, y) / (N / 2); nn = ruido(N, N, 4, 12, 30); disco = np.clip((0.78 + (nn - .5) * .5 - d) * 3.4, 0, 1)
li = np.zeros((N, N))
def rama(px, py, a, paso, g):
    while paso > 0 and g > 0.4:
        px += np.cos(a) * 1.6; py += np.sin(a) * 1.6; a += rng.normal(0, .17); paso -= 1
        if not (4 < px < N - 4 and 4 < py < N - 4): return
        q = int(np.ceil(g)); li[int(py) - q + 1:int(py) + q, int(px) - q + 1:int(px) + q] = 1
        if rng.random() < .035: rama(px, py, a + rng.choice([-1, 1]) * rng.uniform(.5, 1), paso * .6, g * .7)
        g *= 0.991
for k in range(9): rama(N / 2, N / 2, k / 9 * 2 * np.pi + rng.uniform(-.25, .25), 88, 3.2)
guarda(np.dstack([np.full((N, N), 22), np.full((N, N), 18), np.full((N, N), 34), 205 * disco * (0.55 + 0.45 * nn) + 120 * gaussian_filter(li, 1)]), 'assets/efectos/quemadura')
b = np.clip(li * 1.0, 0, 1); b = gaussian_filter(b, .7) + gaussian_filter(li, 4) * 1.3
guarda(np.dstack([150 * b + 105 * np.clip(b - .7, 0, 1) * 3, 210 * b + 45 * np.clip(b - .5, 0, 1), np.full((N, N), 255), 255 * np.clip(b, 0, 1)]), 'assets/efectos/quemadura_luz')
