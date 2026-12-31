"""Iconos de los objetos de partida y de Carámbanos.   PYLIB=... python -I objetos_partida.py <assets> <tomo|amuleto|sello|frascos|carambanos>"""
import os, sys, colorsys
KIND = sys.argv[2]; sys.argv[2] = 'nada_nada'; H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'efectos', 'objetos3d.py')
exec(compile(open(H, encoding='utf8').read().split("if WHAT == 'moneda'")[0], 'objetos3d.py', 'exec'))
S = 192
def out(img, folder, name): img.save(f'{OUT}/{folder}/{name}.webp', quality=92, method=6)
def spark(img, pts, c=(255, 250, 220)):
    for x, y, r in pts: img = star4(img, x, y, r, 1, c)
    return img
def torus(p, R, r): return ln(ln(p[..., 0], p[..., 1]) - R, p[..., 2]) - r
def tomo():
    gold, page = rgb(255, 204, 84), rgb(250, 238, 206)
    T = lambda p: rot(p, -.55, .38, -.16)
    def parts(p):
        q = T(p); cov = np.minimum(box(q - rgb(0, 0, .17), rgb(.50, .66, .02), .025), box(q + rgb(0, 0, .17), rgb(.50, .66, .02), .025)); spine = np.maximum(ln(q[..., 0] + .46, q[..., 2] * .55) - .13, np.abs(q[..., 1]) - .68)
        pg = box(q - rgb(.0, 0, 0), rgb(.46, .61, .13), .01); a = np.stack([np.abs(q[..., 0] - .02), np.abs(q[..., 1]), q[..., 2]], -1); z = .205
        corner = np.maximum(box(a - rgb(.44, .60, .17), rgb(.09, .10, .035), .012), -(a[..., 0] + a[..., 1] - .90)); band = np.minimum.reduce([np.maximum(ln(q[..., 0] + .46, q[..., 2] * .55) - .15, np.abs(q[..., 1] - y) - .035) for y in (-.42, 0, .42)])
        ring = ln(ln(q[..., 0] - .03, q[..., 1]) - .27, q[..., 2] - z) - .03; k = np.arctan2(q[..., 1], q[..., 0] - .03); R = ln(q[..., 0] - .03, q[..., 1]); star = np.maximum(R - .13 - .11 * np.abs(np.cos(k * 2)) ** 6 - .02, np.abs(q[..., 2] - z) - .02) * .6
        gem = ell(q - rgb(.03, 0, z + .02), (.105, .105, .075)); clasp = box(q - rgb(.50, 0, 0), rgb(.035, .10, .21), .02)
        return [np.minimum(cov, spine), pg, np.minimum.reduce([corner, band, ring, clasp]), star, gem]
    sdf = lambda p: np.min(np.stack(parts(p)), 0) * .85
    def shade(p, n):
        m = np.stack(parts(p)).argmin(0); q = T(p); g = .5 + .5 * np.sin(q[:, 0] * 30 + 3 * np.sin(q[:, 1] * 14)) * np.sin(q[:, 1] * 26); base = mix(rgb(28, 74, 176), rgb(12, 34, 104), .35 + .5 * g); base = np.where((m == 1)[:, None], mix(page, rgb(196, 160, 104), .5 + .5 * np.sin(q[:, 2] * 150)), base)
        base[(m == 2) | (m == 3)] = gold; base[m == 4] = rgb(80, 236, 255); return light(n, base, .75, 22, .4), 1
    img, hit = render(sdf, shade, S, 1.0, 70); img = glowdot(img, .06, .06, .26, (120, 240, 255), .55); img = spark(img, [(.10, .10, .16), (.72, .62, .22), (-.72, .50, .15), (.66, -.60, .14), (-.62, -.70, .12)], (214, 250, 255)); out(finish(img, hit, (14, 16, 46), (70, 170, 255), .7, 2.4, S), 'objetos', 'tomo')
def amuleto():
    gold = rgb(255, 200, 80); T = lambda p: rot(p, .30, .14)
    def parts(p):
        q = T(p) + rgb(0, .22, 0); a = np.abs(q[..., 0]); hx, hy = a / .40, (q[..., 1] + .02) / .40; h = ln(hx, 1.08 * hy - .62 * np.sqrt(hx + .02) + .1) - 1; heart = ln(np.maximum(h * .30 + .12, 0), q[..., 2] * .62) - .12
        rim = np.maximum(np.abs(h * .30 + .02) - .035, np.abs(q[..., 2]) - .10); wing = np.minimum.reduce([seg(np.stack([a, q[..., 1], q[..., 2]], -1), (.36, y0, 0), (.36 + l, y0 + .30 * l + .10, -.02), w) for y0, l, w in ((.22, .40, .055), (.08, .34, .05), (-.06, .26, .042))]); bail = torus(q - rgb(0, .55, 0), .09, .035)
        links = [ln(ln((q[..., 0] - x) * .8, (q[..., 1] - y)) - .062, q[..., 2] + (.03 if j % 2 else 0)) - .022 for j, (x, y) in enumerate([(s * (.10 + .47 * np.sin(k * 1.5)), .66 + .52 * (1 - np.cos(k * 1.5))) for s in (-1, 1) for k in np.linspace(.06, 1, 7)])]
        return [heart, np.minimum.reduce([rim, wing, bail]), np.minimum.reduce(links)]
    sdf = lambda p: np.min(np.stack(parts(p)), 0) * .7
    def shade(p, n):
        m = np.stack(parts(p)).argmin(0); q = T(p); k = np.clip(.5 + q[:, 1] * .8 + .22 * np.sin(q[:, 0] * 9 + q[:, 1] * 7), 0, 1); base = mix(rgb(8, 118, 66), rgb(96, 250, 150), k); base[m == 1] = gold; base[m == 2] = rgb(236, 188, 96); return light(n, base, .95, 18, .42), 1
    img, hit = render(sdf, shade, S, 1.12, 80); img = glowdot(img, -.12, -.10, .24, (190, 255, 210), .45); img = spark(img, [(-.14, -.06, .15), (.70, -.52, .2), (-.70, -.56, .15), (.72, .42, .13), (-.66, .40, .12)], (224, 255, 230)); out(finish(img, hit, (12, 38, 30), (70, 240, 140), .75, 2.4, S), 'objetos', 'amuleto')
def sello():
    T = lambda p: rot(p, -.30, .16)
    def parts(p):
        q = T(p); c = q - rgb(0, .10, .16); a = np.stack([np.abs(c[..., 0]), c[..., 1], c[..., 2]], -1); smin = lambda x, y, k: (lambda h: y + (x - y) * h - k * h * (1 - h))(np.clip(.5 + .5 * (y - x) / k, 0, 1))
        sk = smin(ell(c - rgb(0, .10, 0), (.40, .37, .36)), box(c - rgb(0, -.23, .08), rgb(.17, .11, .14), .08), .12); sk = smin(sk, ell(a - rgb(.27, -.10, .20), (.10, .07, .09)), .06)
        eye = ell(a - rgb(.165, .02, .33), (.115, .105, .17)); nose = seg(a, (.0, -.10, .36), (.04, -.17, .36), .035); teeth = np.minimum.reduce([box(c - rgb(x, -.30, .30), rgb(.006, .075, .08), .004) for x in (-.14, -.07, 0, .07, .14)]); sk = np.maximum(np.maximum(sk, -eye), np.maximum(-nose, -teeth))
        horn = np.minimum(seg(a, (.30, .32, 0), (.52, .56, -.04), .075), seg(a, (.52, .56, -.04), (.50, .84, -.02), .045)); glow_ = np.linalg.norm(a - rgb(.165, .02, .24), axis=-1) - .055
        d = q + rgb(0, .02, .16); R = ln(d[..., 0], d[..., 1]); disc = np.maximum(R - .70, np.abs(d[..., 2]) - .06); k = np.arctan2(d[..., 1], d[..., 0]); rim = ln(R - .74, d[..., 2]) - .07; spikes = np.maximum(R - .80 - .16 * np.abs(np.cos(k * 4)) ** 14, np.abs(d[..., 2]) - .045) * .5; return [sk, horn, glow_, disc, np.minimum(rim, spikes)]
    sdf = lambda p: np.min(np.stack(parts(p)), 0) * .72
    def shade(p, n):
        m = np.stack(parts(p)).argmin(0); q = T(p); R = ln(q[:, 0], q[:, 1] + .02); k = np.arctan2(q[:, 1] + .02, q[:, 0]); base = mix(rgb(252, 240, 222), rgb(196, 164, 150), .5 - .9 * q[:, 1]); hole = np.minimum(ell(np.stack([np.abs(q[:, 0]), q[:, 1] - .10, q[:, 2] - .16], -1) - rgb(.165, .02, .33), (.13, .12, .19)), 1); base = np.where(((m == 0) & (hole < .012))[:, None], rgb(44, 10, 40), base)
        base[m == 1] = rgb(70, 40, 84); e = m == 3; rune = (np.abs(R - .60) < .018) | ((np.abs(R - .52) < .045) & (np.sin(k * 14) > .35)); base[e] = np.where(rune[:, None], rgb(255, 70, 110), rgb(48, 14, 58))[e]; base[m == 4] = rgb(196, 150, 86); c = light(n, base, .6, 22, .42); c[m == 2] = rgb(255, 90, 120); c[e & rune] = rgb(255, 96, 130); return c, 1
    img, hit = render(sdf, shade, S, 1.04, 80); 
    for s in (-1, 1): img = glowdot(img, s * .15 + .10, .08, .13, (255, 50, 90), .8)
    img = spark(img, [(-.05, .10, .10), (.25, .10, .10), (.72, .70, .16), (-.74, -.62, .14)], (255, 214, 224)); out(finish(img, hit, (26, 6, 28), (220, 40, 120), .7, 2.4, S), 'objetos', 'sello')
def frascos():
    """Los frascos parten del frasco mediano de la lámina: cambia el líquido y lleva su emblema tallado."""
    im = np.asarray(Image.open(f'{OUT}/objetos/vida_mediana.webp').convert('RGBA').resize((S, S), Image.LANCZOS)).astype(float); r, g, b = im[..., 0], im[..., 1], im[..., 2]; red = np.clip((r - np.maximum(g, b)) / np.maximum(r, 1) * 1.7 - .22, 0, 1) * (np.clip((r - g) - (g - b) * 1.1, 0, 60) / 60); lum = (r * .55 + g * .3 + b * .15) / 255
    from PIL import ImageDraw, ImageFilter
    for name, lo, mid_, hi, ink in (('frenesi', (110, 26, 0), (255, 140, 16), (255, 244, 160), (92, 26, 0)), ('hierro', (18, 44, 74), (92, 150, 196), (232, 248, 255), (14, 32, 62))):
        k = np.clip(lum * 1.55, 0, 1)[..., None]; c = np.where(k < .5, V3(lo) + (V3(mid_) - V3(lo)) * k * 2, V3(mid_) + (V3(hi) - V3(mid_)) * (k * 2 - 1)); o = im.copy(); o[..., :3] = im[..., :3] * (1 - red[..., None]) + c * red[..., None]; o = Image.fromarray(o.clip(0, 255).astype('uint8'))
        big = Image.new('RGBA', (S * 4, S * 4)); d = ImageDraw.Draw(big); cx, cy = 96 * 4, 116 * 4
        if name == 'frenesi': shapes = [[(cx + 4 * x, cy + 4 * y) for x, y in p] for p in ([(4, -30), (-16, 4), (-3, 4), (-8, 30), (17, -7), (4, -7), (13, -30)],)]
        else: shapes = [[(cx + 4 * x, cy + 4 * y) for x, y in ([(0, -28), (12, -21), (24, -21), (23, 2), (14, 18), (0, 29), (-14, 18), (-23, 2), (-24, -21), (-12, -21)])]]
        for p in shapes: d.line(p + p[:2], fill=ink + (255,), width=30, joint='curve'); d.polygon(p, fill=ink + (255,))
        for p in shapes: d.polygon(p, fill=(255, 240, 190, 255) if name == 'frenesi' else (214, 230, 244, 255))
        if name == 'frenesi': d.polygon([shapes[0][0], shapes[0][1], shapes[0][2], (cx + 4, cy - 40)], fill=(255, 214, 90, 255))
        else: d.polygon([(cx, cy - 112 + 24), (cx + 80, cy - 68), (cx + 76, cy + 6), (cx, cy + 98)], fill=(146, 176, 206, 255)); d.polygon([(cx, cy - 112 + 24), (cx - 80, cy - 68), (cx - 40, cy - 68), (cx, cy - 40)], fill=(255, 255, 255, 255)); d.line([(cx, cy - 104), (cx, cy + 108)], fill=(90, 116, 150, 255), width=8)
        big = big.resize((S, S), Image.LANCZOS); glow_ = Image.new('RGBA', (S, S), hi + (0,)); glow_.putalpha(big.getchannel('A').filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * .8))); o.alpha_composite(glow_); o.alpha_composite(big); out(o, 'objetos', name)
V3 = lambda c: np.array(c, float)
def carambanos():
    """Tres esquirlas afiladas en vuelo, con estela de escarcha."""
    dirs = [((-.62, .50), (.80, -.58), .175, .1), ((-.80, -.10), (.30, -.84), .125, .7), ((-.10, .84), (.86, .06), .125, 1.3)]
    def spike(p, a, b, r, roll):
        a, b = rgb(*a, 0), rgb(*b, .10); d = b - a; L_ = np.linalg.norm(d); d /= L_; u = np.cross(d, rgb(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(d, u); q = p - a; y = q @ d / L_; x, z = q @ u, q @ w; c, s = np.cos(roll), np.sin(roll); x, z = x * c - z * s, x * s + z * c
        ang = [np.abs(x * np.cos(t) + z * np.sin(t)) for t in (0, np.pi / 3, 2 * np.pi / 3)]; R = np.maximum.reduce(ang); w_ = r * np.where(y < .26, .45 + .55 * np.clip(y / .26, 0, 1), np.clip((1 - y) / .74, 0, 1)); return np.maximum(np.maximum((R - w_) * .8, -y * L_), (y - 1) * L_), y
    def parts(p): return [spike(p, a, b, r, k)[0] for a, b, r, k in dirs] + [spike(p, *t)[0] for t in (((-.62, .50), (-.12, .28), .075, .5), ((-.60, .46), (-.34, -.04), .07, .2), ((-.78, -.12), (-.50, -.52), .05, .4), ((-.08, .82), (.34, .74), .05, .4))]
    sdf = lambda p: np.min(np.stack(parts(p)), 0) * .8
    def shade(p, n):
        m = np.stack(parts(p)).argmin(0); y = np.choose(np.minimum(m, 2), [spike(p, *d)[1] for d in dirs]); y = np.where(m > 2, .5, y); k = n @ L; base = mix(rgb(20, 84, 190), rgb(120, 214, 255), .15 + .85 * y); c = mix(base * .55, base, sm(-.3, .3, k)); c = mix(c, rgb(236, 252, 255), sm(.35, .75, k) * .9); vein = np.exp(-((np.sin(p[:, 0] * 23 + p[:, 1] * 31)) / .12) ** 2) * .28; c = mix(c, rgb(255, 255, 255), vein); return c, 1
    img, hit = render(sdf, shade, S, 1.0, 80, 1.2); bg = np.zeros_like(img)
    for (ax, ay), (bx, by), r, _ in dirs:
        for j in range(5): t = (j - 2) * r * .42; dx, dy = bx - ax, by - ay; q = np.hypot(dx, dy); nx, ny = -dy / q, dx / q; l = .34 - .05 * abs(j - 2); bg = bolt(bg, [(ax + nx * t - dx / q * l, ay + ny * t - dy / q * l), (ax + nx * t, ay + ny * t)], .012, (130, 214, 255))
    img2 = finish(img, hit, (10, 34, 96), (80, 190, 255), .85, 2.4, S); base = down(bg, S); base.alpha_composite(img2); fx = np.zeros_like(img); fx = spark(fx, [(-.18, .30, .17), (.10, -.08, .12), (.76, -.80, .16), (-.86, .72, .13), (.56, .52, .12)], (240, 252, 255)); base.alpha_composite(down(fx, S)); out(base, 'interfaz/cartas', 'lluvia_carambanos')
{'tomo': tomo, 'amuleto': amuleto, 'sello': sello, 'frascos': frascos, 'carambanos': carambanos}[KIND]()
