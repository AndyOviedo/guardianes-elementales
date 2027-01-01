"""Dibujos del viaje a Umbría: río, losa de hielo, riscos sin lava y la hoja que pide ayuda. python -I herramientas/historia/viaje.py <librerías>"""
import sys
sys.path.insert(0, sys.argv[1])
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
H = 'assets/historia/'; rng = np.random.default_rng(7)
def ruido(h, w, s, semilla):
    r = np.random.default_rng(semilla).random((h, w)); r = nd.gaussian_filter(r, s, mode='wrap'); return (r - r.min()) / (r.max() - r.min())
lago = Image.open(H + 'lago_agua.webp').convert('RGBA')
# --- Río: el agua del lago repetida en vertical, con su misma orilla de piedras.
W, L = 340, 2040
agua = np.array(lago.crop((300, 150, 660, 490)).resize((W, 320), 3)).astype(float)[..., :3]
agua = np.concatenate([agua, agua[::-1]] * 4)[:L]
y, x = np.mgrid[0:L, 0:W]
borde = lambda s: nd.gaussian_filter1d(np.random.default_rng(s).random(L), 26) ; n = lambda v: (v - v.mean()) / (abs(v - v.mean()).max())
izq, der = 30 + 14 * n(borde(1))[:, None], W - 30 + 14 * n(borde(2))[:, None]
d = np.minimum(x - izq, der - x)
hondo = np.clip(d / 90, 0, 1)[..., None]
rgb = agua * (0.82 + 0.1 * hondo) * np.array([1, 1, 1.03]) + (1 - hondo) * np.array([16, 52, 58])
# Vetas de corriente, alargadas hacia abajo.
v = np.random.default_rng(5).random((L, W)); v = nd.gaussian_filter(v, (46, 2.2), mode='wrap'); v = (v - v.mean()) / v.std(); veta = np.clip(v - 1.25, 0, 1)[..., None] * np.clip(d / 40, 0, 1)[..., None]
rgb = rgb * (1 - 0.45 * veta) + np.array([190, 240, 250]) * 0.45 * veta
espuma = np.exp(-((d - 5) / 4.0) ** 2)[..., None] * (0.55 + 0.45 * ruido(L, W, 4, 9)[..., None]); rgb = rgb * (1 - espuma * 0.8) + np.array([205, 250, 255]) * espuma * 0.8
rio = np.dstack([np.clip(rgb, 0, 255), np.clip(d + 1, 0, 1) * 255]).astype(np.uint8)
im = Image.new('RGBA', (W, L)); sombra = Image.fromarray(np.dstack([np.full((L, W), 46), np.full((L, W), 40), np.full((L, W), 34), np.clip((d + 16) / 14, 0, 1) * 165]).astype(np.uint8)); im.alpha_composite(sombra); im.alpha_composite(Image.fromarray(rio))
dr = ImageDraw.Draw(im)
for lado in (izq, der):
    yy = 4
    while yy < L - 4:
        r = rng.uniform(4, 11); cx = lado[int(yy), 0] + rng.uniform(-5, 4); g = rng.uniform(95, 150)
        dr.ellipse((cx - r, yy - r * .75 + 2, cx + r, yy + r * .75 + 3), fill=(28, 26, 30, 200)); dr.ellipse((cx - r, yy - r * .75, cx + r, yy + r * .7), fill=(int(g), int(g * .96), int(g * .9), 255), outline=(44, 40, 42, 255)); dr.ellipse((cx - r * .6, yy - r * .55, cx + r * .2, yy - r * .1), fill=(int(g + 40), int(g + 38), int(g + 30), 190))
        yy += r * rng.uniform(1.1, 3.2)
im.save(H + 'lago_rio.webp', quality=88, method=6)
# --- Losa de hielo: placa gruesa con canto, grietas ramificadas y escarcha en el borde.
w, h, G = 620, 250, 26
yy, xx = np.mgrid[0:h, 0:w].astype(float); ang = np.arctan2((yy - h * .45) / (h * .41), (xx - w / 2) / (w * .485)); rr = (np.abs((xx - w / 2) / (w * .485)) ** 5 + np.abs((yy - h * .45) / (h * .41)) ** 5) ** .2
on = np.random.default_rng(3).random(64); on = np.interp((ang + np.pi) / (2 * np.pi) * 64, np.arange(65), np.append(on, on[0])); cara = rr < 0.94 + 0.06 * on
canto = np.zeros_like(cara)
for k in range(G): canto |= np.roll(cara, k, 0)
luz = ruido(h, w, 26, 11); fina = ruido(h, w, 3, 12)
c = np.array([120, 190, 226]) + (np.array([226, 247, 255]) - np.array([120, 190, 226])) * np.clip(.18 + .75 * luz + .18 * (fina - .5), 0, 1)[..., None]
dist = nd.distance_transform_edt(cara); c += (np.exp(-dist / 9) * 70)[..., None]
k = np.clip((np.cumsum(canto & ~cara, 0)) / G, 0, 1)[..., None]; lado = np.array([96, 168, 214]) * (1 - k) + np.array([34, 78, 132]) * k + (ruido(h, w, 2, 14)[..., None] - .5) * 40
out = np.where(cara[..., None], c, lado); al = (canto | cara) * 1.0
losa = Image.fromarray(np.dstack([np.clip(out, 0, 255), al * 244]).astype(np.uint8)); g = Image.new('RGBA', (w * 2, h * 2)); gd = ImageDraw.Draw(g)
def grieta(x, y, a, n, e):
    for _ in range(n):
        a += rng.normal(0, .42); s = rng.uniform(14, 34); q = (x + np.cos(a) * s, y + np.sin(a) * s * .62)
        gd.line((x, y + 3, q[0], q[1] + 3), fill=(40, 104, 158, 120), width=max(1, int(e))); gd.line((x, y, *q), fill=(246, 254, 255, 225), width=max(1, int(e)))
        if rng.random() < .3 and e > 2: grieta(*q, a + rng.choice([-.9, .9]), n // 2, e * .6)
        x, y = q; e *= .95
for px, py, a in ((340, 200, .3), (820, 260, 2.6), (640, 110, 1.2), (980, 150, 2.2), (230, 300, -.5)): grieta(px, py, a, 13, 5)
g = g.resize((w, h), 3); ga = np.array(g); ga[..., 3] = ga[..., 3] * (cara & (dist > 6)); losa.alpha_composite(Image.fromarray(ga))
losa.crop(losa.getbbox()).save(H + 'losa_hielo.webp', quality=92, method=6)
# --- Riscos: las rocas de tierra de magma, sin lava ni cristal.
for src, dst, corte in (('f_roca', 'risco', 158), ('f_roca_b', 'risco_b', None)):
    r = Image.open(H + src + '.webp').convert('RGBA')
    if corte:
        q = np.array(r); q[int(r.height * .50):, corte:, 3] = 0; q[:, 172:, 3] = 0; lab, m = nd.label(q[..., 3] > 30); big = 1 + np.argmax(nd.sum(q[..., 3] > 30, lab, range(1, m + 1))); q[..., 3] = q[..., 3] * nd.binary_dilation(lab == big, iterations=2); r = Image.fromarray(q)
    q = np.array(r).astype(float); R, Gc, B = q[..., 0], q[..., 1], q[..., 2]; cal = np.clip((R - B - 22) / 50, 0, 1); gris = (R + Gc + B) / 3; base = np.clip(gris, 0, 120)
    roca = np.dstack([base * 1.34 + 24, base * 1.28 + 23, base * 1.2 + 22]); surco = np.dstack([np.full_like(R, 50), np.full_like(R, 47), np.full_like(R, 50)]); col = roca * (1 - cal[..., None]) + surco * cal[..., None]
    musgo = np.clip((ruido(*R.shape, 7, 21) - .5) * 5, 0, 1) * np.clip(1 - np.mgrid[0:R.shape[0], 0:R.shape[1]][0] / R.shape[0] * .9, 0, 1) * (1 - cal) * .55; col = col * (1 - musgo[..., None]) + np.dstack([base * .7 + 34, base * 1.05 + 52, base * .5 + 26]) * musgo[..., None]
    o = Image.fromarray(np.dstack([np.clip(col, 0, 255), q[..., 3]]).astype(np.uint8)); o.crop(o.getbbox()).save(H + dst + '.webp', quality=92, method=6)
# --- La hoja que pide ayuda: una hoja grande con letras hechas con prisa.
S = 4; hj = Image.new('RGBA', (120 * S, 84 * S)); m = Image.new('L', hj.size); md = ImageDraw.Draw(m); t = np.linspace(0, 1, 60); a = np.sin(t * np.pi) ** .8 * 34
pt = [(8 + 100 * i, 44 - 10 * np.sin(i * 3) - j) for i, j in zip(t, a)] + [(8 + 100 * i, 44 - 10 * np.sin(i * 3) + j * .92) for i, j in list(zip(t, a))[::-1]]; md.polygon([(u * S, v * S) for u, v in pt], fill=255)
yy, xx = np.mgrid[0:84 * S, 0:120 * S]; lz = ruido(84 * S, 120 * S, 30, 4); f = np.clip(1 - yy / (84 * S) * .7 + (lz - .5) * .4, 0, 1)[..., None]
hj = Image.fromarray(np.dstack([np.array([58, 122, 44]) + np.array([118, 100, 52]) * f, np.array(m)]).astype(np.uint8)); hd = ImageDraw.Draw(hj); eje = [((8 + 100 * i) * S, (44 - 10 * np.sin(i * 3)) * S) for i in t]; hd.line(eje, fill=(214, 236, 140, 255), width=7)
for i in range(8, 54, 7):
    for s in (-1, 1): X, Y = eje[i]; hd.line((X, Y, X + 46, Y + s * a[i] * S * .78), fill=(176, 212, 104, 190), width=3)
for trazo in ([(30, 52), (36, 34), (42, 50)], [(33, 45), (40, 44)], [(47, 36), (52, 43), (57, 33)], [(52, 43), (51, 51)], [(62, 34), (63, 46), (69, 46), (70, 32)], [(76, 32), (76, 46), (83, 41), (77, 31)], [(88, 46), (92, 31), (97, 44)], [(90, 40), (95, 39)]): hd.line([(u * S, v * S) for u, v in trazo], fill=(44, 30, 24, 255), width=11, joint='curve')
al = hj.split()[3]; bor = al.filter(ImageFilter.MaxFilter(9)); o = Image.new('RGBA', hj.size, (24, 52, 26, 0)); o.putalpha(bor); hj.putalpha(al); o.alpha_composite(hj); o = o.resize((120, 84), 3); o.crop(o.getbbox()).save(H + 'hoja_carta.webp', quality=94, method=6)
# --- Roca que rueda: una esfera de piedra agrietada que gira de verdad, 16 cuadros.
import json
D, N = 224, 16; yy, xx = np.mgrid[0:D * 2, 0:D * 2].astype(float); c0 = D - .5; R = D * .9; u, v = (xx - c0) / R, (yy - c0) / R
g2 = np.random.default_rng(31); P = g2.normal(size=(46, 3)); P /= np.linalg.norm(P, axis=1)[:, None]; alt = g2.uniform(.90, 1.0, 46); tono = g2.uniform(-16, 16, 46); manchas = g2.normal(size=(140, 3)); manchas /= np.linalg.norm(manchas, axis=1)[:, None]
hoja = Image.new('RGBA', (D * N, D)); foco = np.array([-.48, -.68, .55]); foco /= np.linalg.norm(foco)
for f in range(N):
    a = 2 * np.pi * f / N; r2 = u * u + v * v; ww = np.sqrt(np.clip(1 - r2, 0, 1)); pts3 = np.dstack([u, v, ww]); ro = np.array([[np.cos(a), 0, -np.sin(a)], [0, 1, 0], [np.sin(a), 0, np.cos(a)]]); q = pts3 @ ro.T
    s3 = q @ P.T; o2 = np.argsort(-s3, 2)[..., :2]; d1 = np.take_along_axis(s3, o2[..., :1], 2)[..., 0]; d2 = np.take_along_axis(s3, o2[..., 1:2], 2)[..., 0]; cel = o2[..., 0]; gr = d1 - d2
    # Cada cara es casi plana: su normal tira hacia el centro de su celda.
    n3 = pts3 * .42 + (P[cel] @ ro) * .58; n3 /= np.linalg.norm(n3, axis=2)[..., None] + 1e-6; luz = np.clip(n3 @ foco, 0, 1); reb = np.clip(-n3[..., 1] * -.5 + .2, 0, 1)
    pic = np.exp((q @ manchas.T - 1) * 900).max(2); val = 44 + 128 * luz + 14 * reb + tono[cel] - 26 * pic; val *= .62 + .38 * np.clip(ww * 1.5, 0, 1)
    col = np.dstack([val * 1.07, val * 1.0, val * .92]); gri = np.clip(1 - gr / .035, 0, 1)[..., None]; col = col * (1 - gri * .78); can = (np.clip(1 - abs(gr - .05) / .02, 0, 1) * luz)[..., None]; col += can * 42
    rb = .955 + .045 * (alt[cel] - .9) * 10; mas = np.clip((rb - np.sqrt(r2)) * R / 2, 0, 1); ori = np.clip((rb - np.sqrt(r2)) * R / 7, 0, 1)[..., None]; col = col * ori + np.array([30, 25, 26]) * (1 - ori)
    hoja.paste(Image.fromarray(np.dstack([np.clip(col, 0, 255), mas * 255]).astype(np.uint8)).resize((D, D), 3), (f * D, 0))
hoja.save('assets/efectos/peñasco3d.webp'.replace('ñ', 'n'), quality=90, method=6)
