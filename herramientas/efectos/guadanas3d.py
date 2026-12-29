"""Guadañas de la Danza de guadañas, en 3D: hoja larga, ala de murciélago, gema y fuego espectral. Una por evolución.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I guadanas3d.py <assets> <a|b|c|d>
   a: acero violeta · b: con llamas · c: carmesí de doble filo · d: doble guadaña negra y dorada"""
import os, sys
from concurrent.futures import ThreadPoolExecutor
KIND = sys.argv[2]; _dir = os.path.dirname(os.path.abspath(__file__))
exec(open(os.path.join(_dir, 'ataques3d.py'), encoding='utf8').read().split('\ndef slash():')[0].replace('os.path.abspath(__file__)', repr(os.path.join(_dir, 'x'))))
S_, FR = 192, 16
# hoja oscura, hoja clara, filo, ala, borde del ala, asta, metal, gema, llama, halo
LOOK = {
    'a': [(48, 30, 84), (112, 70, 176), (238, 190, 255), (104, 48, 110), (176, 150, 206), (62, 46, 76), (150, 128, 178), (206, 84, 255), (150, 70, 255), (120, 40, 210)],
    'b': [(42, 24, 82), (128, 66, 206), (248, 206, 255), (128, 44, 142), (198, 166, 236), (60, 42, 78), (176, 146, 214), (232, 96, 255), (176, 72, 255), (150, 46, 240)],
    'c': [(56, 8, 26), (176, 22, 54), (255, 214, 206), (120, 14, 40), (232, 120, 116), (50, 30, 40), (196, 132, 128), (255, 60, 70), (255, 44, 70), (220, 16, 50)],
    'd': [(22, 12, 36), (96, 30, 132), (255, 226, 246), (112, 16, 58), (255, 204, 96), (44, 30, 48), (250, 192, 84), (255, 60, 120), (226, 40, 150), (200, 24, 130)],
}
DARK, LITE, EDGE, WING, WRIM, POLE, METAL, GEM, FLAME, HALO = [V(*c) for c in LOOK[KIND]]
RANK = 'abcd'.index(KIND)

def smooth(pts, hard, n=9):
    """Curva que pasa por los puntos; los índices de `hard` son picos."""
    P = np.array(pts, float); out = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]; m1 = (b - a) * 0 if i in hard else (c - a) / 2; m2 = (c - b) * 0 if (i + 1) % len(P) in hard else (d - b) / 2
        if i in hard: m1 = (c - b) * .9
        if (i + 1) % len(P) in hard: m2 = (c - b) * .9
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; out.append((2 * t**3 - 3 * t**2 + 1) * b + (t**3 - 2 * t**2 + t) * m1 + (-2 * t**3 + 3 * t**2) * c + (t**3 - t**2) * m2)
    return np.concatenate(out)
G, R_ = 420, 1.35; gv, gu = np.mgrid[0:G, 0:G]; GX, GY = (gu + .5) / G * 2 * R_ - R_, (gv + .5) / G * 2 * R_ - R_
def field(poly):
    """Distancia con signo a un contorno, en una rejilla."""
    d = np.full(GX.shape, 9.); ins = np.zeros(GX.shape, bool)
    for (ax, ay), (bx, by) in zip(poly, np.roll(poly, -1, 0)):
        ex, ey = bx - ax, by - ay; k = np.clip(((GX - ax) * ex + (GY - ay) * ey) / (ex * ex + ey * ey + 1e-12), 0, 1); d = np.minimum(d, np.hypot(GX - ax - ex * k, GY - ay - ey * k))
        c = (ay > GY) != (by > GY); ins ^= c & (GX < (bx - ax) * (GY - ay) / (by - ay + 1e-12) + ax)
    return np.where(ins, -d, d)
def at(F_, x, y): return nd.map_coordinates(F_, [(y + R_) / (2 * R_) * G - .5, (x + R_) / (2 * R_) * G - .5], order=1, mode='nearest')
HY = .46 if KIND != 'd' else .56                                          # altura de la cabeza en el asta
up = lambda pts, k=1.: [(x * k, y * k + HY) for x, y in pts]
big = [1.02, 1.08, 1.10, .92][RANK]
BLADE = field(smooth(up([(.03, .07), (.15, .23), (.27, .15), (.50, .09), (.72, -.08), (.88, -.33), (.95, -.66), (.80, -.42), (.62, -.24), (.44, -.14), (.33, -.12), (.27, -.25), (.21, -.10), (.13, -.18), (.05, -.06)], big), {1, 6, 11, 13}))
W = [.9, 1.12, 1.18, .82][RANK]
OUT_ = [(-.03, .05), (-.17, .23), (-.36, .17), (-.52, .02), (-.62, -.32), (-.50, -.13), (-.42, -.27), (-.33, -.09), (-.24, -.20), (-.16, -.05), (-.05, -.05)]
WINGS = field(smooth(up(OUT_, W), {1, 4, 6, 8})); BONES = [((-.10 * W, .10 * W + HY), (q[0] * W * .97, q[1] * W * .97 + HY)) for q in (OUT_[4], OUT_[6], OUT_[8])]
HOOK = field(smooth(up([(.02, -.20), (.13, -.16), (.17, -.30), (.09, -.25), (0, -.29), (-.09, -.25), (-.17, -.30), (-.13, -.16), (-.02, -.20)]), {2, 6}))
SPIKE = field(smooth(up([(0, .46), (.075, .27), (.04, .24), (.03, .10), (-.03, .10), (-.04, .24), (-.075, .27)]), {0, 1, 6})) if KIND != 'd' else None
BUTT = field(np.array([(0, -1.10), (.085, -.92), (.05, -.84), (-.05, -.84), (-.085, -.92)])) if KIND != 'd' else None
SECOND = field(smooth(up([(-.02, -.46), (-.02, -.27), (.12, -.27), (.34, -.34), (.50, -.48), (.60, -.74), (.42, -.56), (.24, -.47), (.12, -.52)], 1), {0, 1, 5, 8})) if KIND == 'c' else None
def pole(x, y, z, r): return ln(x, z) - r
def plate(f, x, y, z, slope, top): d = at(f, x, y); return np.maximum(d, np.abs(z) - np.clip(-d * slope, .004, top)) * .75
def half(x, y, z):
    """Partes de una guadaña: hoja, ala, metal, asta, gema."""
    blade = plate(BLADE, x, y, z, .55, .06)
    if SECOND is not None: blade = np.minimum(blade, plate(SECOND, x, y, z, .6, .04))
    wing = plate(WINGS, x, y, z - .05 * np.sin(x * 9), .35, .018); bone = 9.
    for (ax, ay), (bx, by) in BONES: k = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1); bone = np.minimum(bone, np.sqrt((x - ax - (bx - ax) * k) ** 2 + (y - ay - (by - ay) * k) ** 2 + (z - .05 * np.sin(x * 9)) ** 2) - .030 * (1 - .7 * k))
    rim = np.maximum(np.abs(at(WINGS, x, y) + .012) - .017, np.abs(z - .05 * np.sin(x * 9)) - .03) * .8; rim = np.where(y - HY > -.02 + .5 * (x + .6), rim, 9.)
    head = (np.abs(x) + np.abs(y - HY) * .8 + np.abs(z) * 1.3 - .155) * .5; metal = np.minimum.reduce([bone, rim, np.maximum(head, .045 - ln(x, y - HY)), plate(HOOK, x, y, z, .6, .05)])
    for q in ([-.34, -.40, .02] if KIND != 'd' else [.12, .20]): metal = np.minimum(metal, np.maximum(pole(x, y, z, .068), np.abs(y - q) - .022) - .008)
    if SPIKE is not None: metal = np.minimum.reduce([metal, plate(SPIKE, x, y, z, .7, .05), plate(BUTT, x, y, z, .8, .06)])
    lo = -.88 if KIND != 'd' else -.02; shaft = np.maximum(pole(x, y, z, .040 + .004 * np.sin(y * 46 + np.arctan2(z, x))), np.maximum(y - HY, lo - y))
    gem = (np.abs(x) + np.abs(y - HY) * .72 + np.abs(z) * .62 - .098) * .6
    return np.stack([blade, wing, metal, shaft, gem])
def model(q):
    x, y, z = q[..., 0], q[..., 1], q[..., 2]; a = half(x, y, z)
    return np.minimum(a, half(-x, -y, z)) if KIND == 'd' else a
N1 = noise((256, 256), 6, [(6, 6), (13, 13), (29, 29)])
def frame(f):
    a = -f / FR * TAU; tilt, sway = .56, .20; zoom = [1.13, 1.25, 1.29, 1.16][RANK]
    ct, st, ca, sa = np.cos(tilt), np.sin(tilt), np.cos(a), np.sin(a); cw, sw = np.cos(sway), np.sin(sway); mid = -.17 if KIND != 'd' else 0
    def T(p):
        # Mundo a objeto: se ve desde arriba y con un cabeceo fijo, para que al girar muestre el canto.
        x, y, z = p[..., 0], p[..., 1] * ct + p[..., 2] * st, p[..., 2] * ct - p[..., 1] * st; x, z = x * cw + z * sw, z * cw - x * sw
        return np.stack([x * ca + y * sa, y * ca - x * sa + mid, z], -1)
    sdf = lambda p: model(T(p)).min(0)
    def shade(p, n):
        q = T(p); m = model(q).argmin(0); X, Y = q[:, 0], q[:, 1]
        if KIND == 'd': o = half(X, Y, q[:, 2]).min(0) > half(-X, -Y, q[:, 2]).min(0); X, Y = np.where(o, -X, X), np.where(o, -Y, Y)
        e = -at(BLADE, X, Y)
        if SECOND is not None: e = np.where(at(SECOND, X, Y) < .01, -at(SECOND, X, Y), e)
        low = sm(.10, -.12, Y - HY - .12 + (X - .3) * .55); b = mix(np.broadcast_to(DARK, p.shape), LITE, sm(.10, .02, e)); vein = look(N1, X * 1.3 + Y * .4, Y * 1.1); b = mix(b, EDGE, sm(.54, .60, vein) * sm(.70, .62, vein) * .45 * low)
        b = mix(b, EDGE, np.clip(sm(.060, .012, e) * (.45 + .75 * low), 0, 1)); b = light(n, b, .95, 16, .5); b = mix(b, V(255, 255, 255), sm(.022, .004, e) * low * .85)
        w = light(n, mix(np.broadcast_to(WING * .55, p.shape), WING * 1.15, .5 + .5 * np.sin(Y * 26 + X * 9)), .5, 14, .45)
        k = np.clip(n @ L, 0, 1); g = mix(np.broadcast_to(GEM * .62, p.shape), GEM, k); g = mix(g, V(255, 255, 255), sm(.72, .98, k) + 0 * k)
        mt = np.broadcast_to(METAL, p.shape); mt = mix(mt, np.broadcast_to(WRIM, p.shape), (np.abs(X) > .2) * 1.)
        return np.select([(m == i)[:, None] for i in range(4)], [b, w, light(n, mt, .95, 18, .42), light(n, np.broadcast_to(POLE, p.shape) * 1.25, .8, 18, .5)], g)
    img, hit = cast(sdf, shade, S_, S_, zoom, zoom, 48, 1.1, 0, .85)
    u, v = plane(S_, S_); uz, vz = u * zoom, v * zoom
    # El fuego nace del lomo de la hoja y se queda atrás del giro.
    # Corte del rayo con el plano de la guadaña.
    A = np.stack([uz, vz, 0 * uz], -1); q0, q1 = T(A), T(A + np.array([0, 0, 1.])); dz = q1[..., 2] - q0[..., 2]; h = -q0[..., 2] / np.where(np.abs(dz) < 1e-3, 1e-3, dz); qx, qy = q0[..., 0] + (q1[..., 0] - q0[..., 0]) * h, q0[..., 1] + (q1[..., 1] - q0[..., 1]) * h
    fire = np.zeros_like(img)
    for sg in ((1, -1) if KIND == 'd' else (1,)):
        X, Y = qx * sg, qy * sg; d = at(BLADE, X, Y); r = np.hypot(X, Y - HY); th = np.arctan2(Y - HY, X); back = sm(-.10, .10, Y - HY + .95 * np.clip(X, 0, 2) ** 2 * .8 - .02); reach = [.17, .30, .34, .27][RANK]
        t = look(N1, th * .9 + r * .5, r * 1.1 - f / FR * 1.0 - d * 1.6); t2 = look(N1, th * 2 + .3, r * 2 - f / FR * 2 - d * 3); heat = np.clip(1 - d / (reach * (.16 + 1.7 * t ** 1.9)), 0, 1) * (d > -.03) * back * sm(reach * 1.25, reach * .8, d) * sm(-.02, .12, X)
        hot = heat * (.55 + .75 * t2); c = mix(np.broadcast_to(FLAME * .42, d.shape + (3,)), FLAME, sm(.12, .42, hot)); c = mix(c, mix(np.broadcast_to(FLAME, c.shape), V(255, 240, 255), .62), sm(.46, .58, hot)); c = mix(c, V(255, 250, 255), sm(.74, .90, hot)); fire = lay(fire, c, sm(.02, .16, heat) * (.72 + .28 * sm(.1, .4, hot)))
    ink = np.zeros_like(img); ink[..., :3] = DARK * .3; ink[..., 3] = nd.gaussian_filter(nd.binary_dilation(hit, iterations=int(1.7 * SS)).astype(float), SS * .5)
    img = over(over(halo_(fire, tuple(HALO), .5, 5), ink), img); img = halo_(img, tuple(HALO), [.45, .6, .7, .75][RANK], 6)
    def world(o):                                                          # de objeto a pantalla
        x, y, z = o[0], o[1] - mid, 0.; x, y = x * ca - y * sa, x * sa + y * ca; x, z = x * cw, x * sw; return x / zoom, (y * ct - z * st) / zoom
    for sg in ((1, -1) if KIND == 'd' else (1,)):
        gx, gy = world((0, HY * sg)); pu = .5 + .5 * np.sin(f / FR * TAU * 2); img = glowdot(img, gx, gy, .12 + .03 * pu, tuple(GEM), .55); img = star4(img, gx, gy, .13 + .05 * pu, .9, (255, 240, 255))
        s = (f / FR * 2 + (sg < 0) * .5) % 1; path = np.array([(.50, .09), (.72, -.08), (.88, -.33), (.95, -.66)]) * big; i = min(2, int(s * 3)); o = path[i] + (path[i + 1] - path[i]) * (s * 3 - i); ex, ey = world((o[0] * sg, (o[1] + HY) * sg)); img = star4(img, ex, ey, .17 * np.sin(np.pi * s) + .02, 1, (255, 246, 255))
    return shrink(edge(img, u, v, .04), S_, S_)
if len(sys.argv) > 3: frame(int(sys.argv[3])).save(sys.argv[4])
else: save(f'guadana3d_{KIND}_oscuridad', list(ThreadPoolExecutor(3).map(frame, range(FR))))
