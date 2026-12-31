"""Cofres de equipo en 3D, uno por rango, con su columna de luz y su sello del suelo.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I cofres3d.py <assets> <normal|raro|epico|legendario|unico|divino|luz>"""
import os, sys
KIND = sys.argv[2]; sys.argv[2] = 'nada_nada'
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'objetos3d.py'), encoding='utf8').read().split("if WHAT == 'moneda'")[0]
exec(compile(src, 'objetos3d.py', 'exec'))
S, V = 144, .87
# panel claro, panel oscuro, metal, gema, luz, contorno, brillo del halo
LOOK = {
    'normal': (rgb(172, 112, 62), rgb(112, 66, 36), rgb(150, 156, 172), rgb(214, 220, 236), rgb(255, 232, 170), (44, 24, 16), .22),
    'raro': (rgb(44, 122, 176), rgb(22, 70, 122), rgb(196, 212, 232), rgb(70, 180, 255), rgb(150, 220, 255), (8, 24, 54), .42),
    'epico': (rgb(128, 58, 196), rgb(70, 26, 128), rgb(246, 188, 84), rgb(206, 110, 255), rgb(226, 170, 255), (30, 8, 50), .55),
    'legendario': (rgb(255, 186, 52), rgb(206, 112, 14), rgb(255, 232, 138), rgb(255, 96, 40), rgb(255, 232, 130), (84, 36, 4), .65),
    'unico': (rgb(140, 18, 38), rgb(62, 8, 24), rgb(74, 50, 66), rgb(255, 50, 74), rgb(255, 120, 100), (34, 2, 12), .7),
    'divino': (rgb(250, 248, 255), rgb(196, 204, 238), rgb(255, 208, 96), rgb(130, 236, 255), rgb(255, 250, 214), (96, 72, 40), .75),
    'xg': (rgb(250, 248, 255), rgb(188, 190, 240), rgb(240, 236, 255), rgb(255, 150, 240), rgb(255, 250, 255), (46, 30, 84), .8),
}
RANK = min(5, list(LOOK).index(KIND)) if KIND in LOOK else 0
rainbow = lambda h: 255 * (.56 + .44 * np.cos(2 * np.pi * (np.asarray(h)[..., None] - np.array([0, 1 / 3, 2 / 3]))))
BY, HX, HY, HZ = -.36, .56, .25, .37; TOP = BY + HY        # caja: centro, medio ancho, medio alto y medio fondo

def octa(q, r, k=.62): return (np.abs(q[..., 0]) + np.abs(q[..., 1]) * k + np.abs(q[..., 2]) - r) * .6
def cone(q, a, b, r): a, b = np.array(a), np.array(b); ab = b - a; k = np.clip(((q - a) @ ab) / (ab @ ab), 0, 1); return (np.linalg.norm(q - a - ab * k[..., None], axis=-1) - r * (1 - k) - .006) * .8
def chest():
    light1, dark1, metal, gem, glow, ink, halo = LOOK[KIND]; frames = []
    for f in range(F):
        t = f / F * 2 * np.pi; yaw = .38; tilt = .42; th = .20 + .13 * np.sin(2 * t - .6); ct, st = np.cos(th), np.sin(th)
        T = lambda p: rot(p - rgb(0, .055, 0), yaw, tilt)
        def lid(q):
            """Coordenadas de la tapa cerrada: gira sobre la bisagra de atrás."""
            y, z = q[..., 1] - TOP, q[..., 2] + HZ; return np.stack([q[..., 0], y * ct - z * st + TOP, y * st + z * ct - HZ], -1)
        def dome(l, r, x): return np.maximum(np.maximum(ln((l[..., 1] - TOP) * 1.12, l[..., 2]) - r, np.abs(l[..., 0]) - x), TOP + .012 - l[..., 1])
        def bands(x): return np.minimum(np.abs(np.abs(x) - .33) - .045, np.abs(np.abs(x) - HX + .02) - .05)
        def parts(p):
            q = T(p); l = lid(q); b = q - rgb(0, BY, 0); ax = np.abs(q[..., 0])
            ds = [box(b, rgb(HX - .02, HY - .02, HZ - .02), .02), dome(l, HZ, HX)]                       # 0 caja, 1 tapa
            shell = box(b, rgb(HX + .005, HY + .005, HZ + .005), .02); strap = np.maximum(shell, np.maximum(bands(q[..., 0]), np.where(ax > HX - .06, .29 - np.abs(b[..., 2]), -1)))
            rim = np.minimum(np.maximum(shell, np.abs(b[..., 1] - HY + .045) - .045), np.maximum(shell, np.abs(b[..., 1] + HY - .03) - .045))
            top = np.maximum(dome(l, HZ + .03, HX + .025), np.minimum(np.maximum(bands(l[..., 0]), np.where(np.abs(l[..., 0]) > HX - .06, .30 - ln((l[..., 1] - TOP) * 1.12, l[..., 2]), -1)), l[..., 1] - TOP - .075))
            ds.append(np.minimum.reduce([strap, rim, top]))                                             # 2 metal
            ds.append(box(q - rgb(0, TOP + .01, 0), rgb(HX - .05, .05, HZ - .05), .01))                 # 3 luz de dentro
            c = l - rgb(0, TOP + .03, HZ + .05); ds.append(octa(c, [.085, .10, .12, .125, .13, .13][RANK]))   # 4 gema
            plate = np.minimum(box(l - rgb(0, TOP + .03, HZ + .015), rgb(.12, .13, .012), .02), 9)
            s = np.stack([ax, q[..., 1], q[..., 2]], -1); m = np.stack([np.abs(l[..., 0]), l[..., 1], l[..., 2]], -1)
            studs = np.minimum.reduce([np.linalg.norm(s - rgb(x, y, HZ + .035), axis=-1) - .03 for x in (.33, HX - .03) for y in (TOP - .05, BY - HY + .04)])
            extra = [plate, studs]
            if RANK >= 2:                                                                              # alas junto a la gema
                g = .8 + .16 * (RANK - 2); z = HZ + .05
                extra += [seg(m, (.10, TOP + .02, z), (.10 + .20 * g, TOP + .06 + .13 * g, z - .02), .032), seg(m, (.10, TOP - .01, z), (.10 + .17 * g, TOP + .05 * g, z), .028), seg(m, (.09, TOP - .04, z), (.09 + .12 * g, TOP - .05, z), .024)]
            if KIND == 'legendario':                                                                   # corona
                h = HZ / 1.12 + TOP; extra += [cyl(l - rgb(0, h + .04, 0), .15, .035, .015)] + [cone(l, (np.cos(a) * .13, h + .05, np.sin(a) * .13), (np.cos(a) * .19, h + .22, np.sin(a) * .19), .05) for a in np.arange(5) * 2 * np.pi / 5 + .3]
            if KIND == 'unico':                                                                        # cuernos y púas
                extra += [cone(m, (.42, TOP + .22, .10), (.66, TOP + .52, .06), .10), cone(m, (.18, TOP + .30, .08), (.26, TOP + .54, .04), .08), cone(m, (.52, TOP + .06, .30), (.76, TOP + .24, .36), .08), cone(s, (.52, BY - .16, .33), (.72, BY - .26, .46), .08)]
            if KIND in ('divino', 'xg'):
                extra += [cone(m, (.48, TOP + .14, .24), (.68, TOP + .44, .20), .085), cone(m, (.48, TOP + .14, .24), (.76, TOP + .28, .24), .07)]
            ds.append(np.minimum.reduce(extra))                                                        # 5 adornos
            if KIND in ('divino', 'xg'): h = q - rgb(0, TOP + .62 + .02 * np.sin(t), 0); ds.append(ln(ln(h[..., 0], h[..., 2]) - .30, h[..., 1]) - .028)   # 6 aureola
            return ds
        sdf = lambda p: np.min(np.stack(parts(p)), 0) * .85
        def shade(p, n):
            m = np.stack(parts(p)).argmin(0); q = T(p); l = lid(q); up = m == 1; w = np.where(up[:, None], l, q)
            v = np.where(up, np.arctan2(l[:, 1] - TOP, l[:, 2]) * .42, q[:, 1] - TOP); x = w[:, 0]        # desarrollo de la superficie
            side = np.abs(np.abs(x) - HX) < .03; x = np.where(side, w[:, 2], x)
            if RANK < 2:                                                                               # tablas con vetas
                pl = v / .125; line = np.exp(-(((pl % 1) - .5) / .5 * 1.0 - np.sign((pl % 1) - .5)) ** 2 / .012); no = np.floor(pl)
                grain = .5 + .5 * np.sin(x * 9 + no * 2.3 + 1.6 * np.sin(v * 60 + x * 3)); base = mix(light1, dark1, .15 + .35 * grain + .12 * (no % 2)); base = mix(base, rgb(*ink), line * .75)
            elif KIND == 'unico':
                d = np.stack([x, v * 1.3, 0 * v + .4], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True); k = sm(.05, .008, cells(d)); base = mix(light1, dark1, .5 + .5 * turb(w, 4)); base = mix(base, mix(rgb(255, 60, 30), rgb(255, 220, 130), .5 + .5 * np.sin(t * 2 + x * 6)), k)
            else:                                                                                      # filigrana
                ax = np.abs(x); swirl = np.sin(ln(ax - .17, v % .25 - .12) * 62 + np.arctan2(v % .25 - .12, ax - .17)); base = mix(light1, dark1, .5 - .5 * np.cos(v * 9 + x * 2)); base = mix(base, metal if KIND != 'legendario' else dark1 * .75, sm(.62, .9, swirl) * .9)
            base[m == 2] = metal; base[m == 5] = metal * (1.06 if KIND != 'unico' else 1.5)
            if KIND == 'xg': e = (m == 2) | (m == 5) | (m == 6); base[e] = rainbow(q[:, 0] * .55 + q[:, 1] * .45 - f / F)[e]
            c = light(n, np.minimum(base, 255), .85 if RANK else .45, 20, .4)
            if RANK >= 3: g = (w[:, 0] + w[:, 1] * .8) - (f / F * 4 - 2); c = c + (255 - c) * (np.exp(-(g / .10) ** 2) * .45)[:, None]
            e = m == 4; k = sm(-.2, .9, n @ L); c[e] = mix(mix(gem * .55, gem, k), rgb(255, 255, 255), sm(.75, 1, k))[e]
            e = m == 3; c[e] = mix(glow, rgb(255, 255, 255), .45 * np.ones(len(p)))[e]
            # La luz de dentro baña el borde de la caja y la tapa.
            near = np.exp(-(np.abs(q[:, 1] - TOP) / .07) ** 2) * (m != 3) * (.35 + .65 * (th / .33)); c = mix(c, glow, near * .55 * (q[:, 2] > 0))
            if KIND in ('divino', 'xg'): e = m == 6; c[e] = (mix(rgb(255, 214, 90), rgb(255, 255, 240), .5 + .5 * n[:, 1]) if KIND == 'divino' else mix(rainbow(np.arctan2(q[:, 2], q[:, 0]) / 2 / np.pi + f / F), rgb(255, 255, 255), .35 + .3 * n[:, 1]))[e]
            return c, 1
        img, hit = render(sdf, shade, S, V, 46)
        def world(o):
            x, y, z = o; X, Z = x * np.cos(yaw) + z * np.sin(yaw), z * np.cos(yaw) - x * np.sin(yaw); return X / V, (y * np.cos(tilt) - Z * np.sin(tilt) + .055) / V
        gx, gy = world((0, TOP + .05, HZ + .05)); pulse = .5 + .5 * np.sin(2 * t)
        img = glowdot(img, gx, gy, .20 + .05 * RANK / 5 + .05 * pulse, tuple(gem), .5 + .1 * RANK / 5); img = star4(img, gx - .02, gy + .03, .16 + .05 * RANK * .5 + .08 * pulse, .9, tuple(np.minimum(255, glow + 40)))
        for j in range(RANK):                                                                          # destellos por el metal
            k = (f / F * 2 + j * .37) % 1; o = [(-.5, TOP + .3, .1), (.5, TOP + .1, .3), (-.4, BY - .2, HZ), (.55, BY, .3), (.1, TOP + .36, .1)][j]; X, Y = world(o); img = star4(img, X, Y, .17 * np.sin(np.pi * k), 1, (255, 255, 245))
        frames.append(finish(img, hit, ink, tuple(gem if KIND not in ('normal', 'legendario', 'divino') else glow), halo * (.85 + .15 * pulse), 1.9, S))
    save(f'cofre3d_{KIND}', frames)

def lights():
    """Columna y sello en blanco, para teñirlos del color del rango."""
    n = 12; w, h = 128, 288; v, u = np.mgrid[0:h * 2, 0:w * 2]; x = (u + .5) / w - 1; y = 1 - (v + .5) / (h * 2); fr = []   # y: 0 al pie, 1 arriba
    for f in range(n):
        t = f / n * 2 * np.pi; wide = .20 + .34 * np.exp(-y * 9) + .05 * y; a = .50 * np.exp(-(x / wide) ** 2) + .75 * np.exp(-(x / (wide * .32)) ** 2)
        for j, (amp, turns, sp) in enumerate([(.42, 2.2, 1), (.42, 2.2, 1), (.30, 3.1, 2)]):                    # cintas que suben enroscadas
            ph = y * turns * 2 * np.pi - t * sp + j * np.pi; c = amp * (.55 + .45 * (1 - y)) * np.sin(ph); z = np.cos(ph); a = a + np.exp(-((x - c) / (.030 + .014 * z)) ** 2) * (.55 + .35 * z) + .20 * np.exp(-((x - c) / .11) ** 2) * (.6 + .4 * z)
        r = np.random.default_rng(3)
        for j in range(16):                                                                                     # hilos y motas que ascienden
            cx, k = r.uniform(-.42, .42), (r.uniform() + f / n) % 1; L0 = r.uniform(.04, .13); a = a + np.exp(-((x - cx * (1 - .4 * k)) / .017) ** 2) * np.exp(-((y - k) / L0) ** 2) * .8 * np.sin(np.pi * k)
        a = a * np.clip(1 - y, 0, 1) ** 1.15 * sm(0, .035, y) * sm(1, .72, np.abs(x)); o = np.zeros((h * 2, w * 2, 4)); o[..., :3] = 255; o[..., 3] = np.clip(a, 0, 1)
        o = o.reshape(h, 2, w, 2, 4).mean((1, 3)); o[..., 3] *= 255; fr.append(Image.fromarray(o.astype('uint8')))
    save('haz_cofre', fr)
    n = 12; w, h = 224, 112; v, u = np.mgrid[0:h * 2, 0:w * 2]; x, y = (u + .5) / w - 1, (v + .5) / h - 1; R = np.hypot(x, y); A = np.arctan2(y, x); fr = []
    band = lambda r, k: np.exp(-((R - r) / k) ** 2)
    for f in range(n):
        g = f / n; B = A + g * 2 * np.pi / 8; C = A - g * 2 * np.pi / 6; a = .95 * band(.80, .016) + .8 * band(.56, .014) + .28 * band(.80, .07) + .42 * np.exp(-(R / .5) ** 2)
        tick = np.abs((B / (2 * np.pi) * 40) % 1 - .5); a = a + (tick < .16) * band(.72, .035) * .55
        c = (B / (2 * np.pi) * 8) % 1 - .5; d = np.abs(c) * 2 * np.pi / 8 * .88 + np.abs(R - .88); a = a + 1. * sm(.075, .05, d)          # rombos
        c = (C / (2 * np.pi) * 6) % 1 - .5; ang = c * 2 * np.pi / 6; px, py = R * np.cos(ang), np.abs(R * np.sin(ang)); a = a + .75 * np.exp(-((px * .5 + py * .866 - .28) / .013) ** 2) * (R < .57) * (R > .28)   # estrella
        a = a * sm(1., .93, R); o = np.zeros((h * 2, w * 2, 4)); o[..., :3] = 255; o[..., 3] = np.clip(a, 0, 1); o = o.reshape(h, 2, w, 2, 4).mean((1, 3)); o[..., 3] *= 255; fr.append(Image.fromarray(o.astype('uint8')))
    save('aro_cofre', fr)
chest() if KIND in LOOK else lights()
