"""Efectos propios de Agua, Viento, Tierra y Tiempo. PYLIB=<PIL, numpy y scipy> python -I cuatro.py <assets/efectos> [nombre...]"""
import os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageDraw
import base
from base import fade, glow, grid, over, rainbow, ramp, rim, sample, save, smooth, ss
base.OUT = sys.argv[1]; only = sys.argv[2:]
TAU = 2 * np.pi; BLUE, GREEN, OCHRE, LILAC = (40, 130, 255), (60, 220, 140), (230, 140, 60), (190, 140, 255)

def crescent(s, el, t, thick, foam, reach=1.15):
    """Media luna que avanza hacia la derecha; su cresta lleva espuma o estrías."""
    x, y = grid(s); X = x + .62; r = np.hypot(X, y); a = np.arctan2(y, X); R = 1.3; w = thick * np.clip(1 - (np.abs(a) / reach * 1.55) ** 2, 0, 1) + 1e-3
    n1 = sample(a * .5, r * .6 - t, 201); n2 = sample(a * 1.3 + .3, r * 1.7 - t * 2, 202, 1.4); q = (R - r) / w
    v = np.where(q > 0, 1.12 - q * (.95 + foam * (n1 - .5)) + (n2 - .5) * foam, 1.12 + (r - R) * -26)
    lines = np.abs(((q * 2.4 + n1) % 1) - .5) * 2
    return ramp(v - .3 * smooth(.55, .9, lines) * (q > .25), el)

def wave():
    """Ola en 2.5D vista en diagonal: pared, cresta que rompe y espuma."""
    out = []; s = 384
    for i in range(10):
        t = i / 10; x, y = grid(s); img = np.zeros((s, s, 4)); L = 16
        for q in range(L):
            h = q / (L - 1); X = x + .62 - .22 * h ** 2; Y = y + .34 * h - .1; r = np.hypot(X, Y * 1.05); a = np.arctan2(Y, X); R = 1.24
            side = np.clip(1 - (np.abs(a) / .82) ** 3, 0, 1); n = sample(a * 1.2, np.full_like(a, h * .5 - t), 211, 1.5); f = sample(a * 3, np.full_like(a, h - t * 2), 212, 1.2)
            d = np.abs(r - R + .05 * (n - .5)) / (.05 + .05 * (1 - h)); on = smooth(1.2, .5, d) * smooth(0, .12, side - h * .75)
            tone = .22 + .3 * h + .35 * (n - .4) + (.55 * smooth(.72, .95, h + .25 * f))
            c = ramp(np.clip(tone, .02, 1), 'agua', .1); c[..., 3] = on * (.75 + .25 * h); img = over(img, c)
        x, y = grid(s); X = x + .62; r = np.hypot(X, y - .1); a = np.arctan2(y - .1, X); n = sample(a * 2, r * 2 - t * 2, 213, 1.3)
        wash = ramp(np.where(r < 1.24, .62 - (1.24 - r) * 1.5 + (n - .5) * 1.2, -1) * smooth(.85, .6, np.abs(a)), 'agua', .1)
        out.append(rim(glow(over(fade(wash, .7), img), 12, BLUE, .5)))
    return [np.asarray(Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8'), 'RGBA').resize((256, 256), Image.LANCZOS)) / 255. for o in out]

def funnel(s, t, up=1., die=0.):
    """Embudo de aire: bandas en espiral con parte de delante y de detrás."""
    x, y = grid(s); h = np.clip((.86 - y) / 1.7, 0, 1); img = np.zeros((s, s, 4)); sway = .1 * np.sin(h * 5 + t * TAU) * h; w = (.09 + .62 * h ** 1.35) * up; X = (x - sway) / np.maximum(w, 1e-3); inside = np.abs(X) < 1
    z = np.sqrt(np.clip(1 - X ** 2, 0, 1)); lon = np.arcsin(np.clip(X, -1, 1)) / TAU
    for front in (-1, 1):
        u = lon if front > 0 else .5 - lon; n = sample(u * 1 - t, h * 1.6 + u * .9, 221, 1.6); f = sample(u * 2 - t * 2, h * 3.6 + u * 1.7, 222, 1.3)
        v = (n - .42) * 1.7 + (f - .5) * .8 + .32 * (1 - z) - die * 1.2; c = ramp(np.where(inside & (y < .86) & (y > -.9), v, -1), 'viento', .12); c[..., 3] *= smooth(0, .1, h) * smooth(1, .86, h) * (.55 if front < 0 else .95) * smooth(1, .93, np.abs(X)) ; img = over(img, c)
    rd = np.hypot(x, (y - .8) * 3.2); a = np.arctan2(y - .8, x) / TAU; dust = ramp(.75 - np.abs(rd - .42 - .3 * die) / .3 + (sample(a * 3 - t * 2, rd, 223, 1.3) - .5) * 1.1 - die, 'viento', .1); return over(fade(dust, .6), img)

def geyser():
    out = []
    for i in range(12):
        k = i / 11
        def one(s):
            x, y = grid(s); g = .74; h = g - y; top = 1.5 * smooth(0, .3, k) * (1 - .35 * smooth(.6, 1, k)); die = smooth(.5, 1, k)
            n1 = sample(x * .8, y * .5 + k * 1.8, 231, 1.6); n2 = sample(x * 1.8, y * 1.1 + k * 3, 232, 1.3); w = (.2 + .1 * np.exp(-h * 6) + .24 * smooth(top - .45, top, h)) * (1 - .4 * die)
            v = 1.15 - np.abs(x + (n1 - .5) * .2) / w + (n2 - .5) * .7; v = np.minimum(v, (top - h) * 6 + (n2 - .5) * 2); v = np.where(h < 0, v - h * h * 70, v) - die * (.3 + 1.2 * n2)
            rng = np.random.default_rng(7); drops = -np.ones_like(x)
            for _ in range(22):
                vx, vy, at = rng.uniform(-.75, .75), rng.uniform(.9, 1.9), rng.uniform(.05, .35); q = k - at
                if q > 0: drops = np.maximum(drops, 1.2 - np.hypot(x - vx * q * 1.4, (y - (g - 1.1) - (-vy * q + 2.6 * q * q)) * .8) / (.05 * (1 - q * .7)))
            rd = np.hypot(x, (y - g) * 3); a = np.arctan2(y - g, x) / TAU; rr = .2 + .7 * (1 - (1 - k) ** 2); ring = 1 - np.abs(rd - rr + (sample(a * 4, rd - k, 233) - .5) * .12) / (.13 * (1 - k) + .012) - k * .4
            return over(over(ramp(ring, 'agua'), ramp(v, 'agua')), ramp(drops, 'agua'))
        out.append(rim(glow(ss(one, 256), 10, BLUE, .55)))
    return out

def whirl():
    out = []
    for i in range(14):
        k = i / 13; up = smooth(-.1, .3, k) * (1 + .25 * k); out.append(rim(glow(ss(lambda s: funnel(s, k * 2.4, up, smooth(.6, 1, k)), 256), 9, GREEN, .5)))
    return out

A = os.path.abspath(sys.argv[1])
def strip(name): im = Image.open(f'{A}/{name}.webp').convert('RGBA'); n = im.width // im.height; a = np.asarray(im) / 255.; return [a[:, i * im.height:(i + 1) * im.height] for i in range(n)]
def stone(name, seed):
    """Los cristales de Hielo tallados en piedra: misma forma y misma luz."""
    out = []
    for f in strip(name):
        lum = f[..., :3] @ np.array([.45, .4, .15]); h, w = lum.shape; x, y = grid(w, h); n = sample(x * .7, y * .7, seed, 1.3)
        v = np.clip((lum - .22) * 1.25 + (n - .5) * .22, 0, 1); q = np.floor(v * 6) / 6 * .6 + v * .4; c = np.zeros_like(f)
        st = np.array([(38, 24, 20), (92, 60, 42), (150, 104, 68), (206, 160, 108), (250, 224, 176)]) / 255.; p = q * 3.999; j = p.astype(int); c[..., :3] = st[j] + (st[np.minimum(j + 1, 4)] - st[j]) * (p - j)[..., None]
        crack = smooth(.05, .015, np.abs(sample(x * .9, y * .9, seed + 1, 1.5) - .5)) * (lum < .8); c[..., :3] = c[..., :3] * (1 - crack[..., None]) + np.array((255, 150, 50)) / 255 * crack[..., None]; c[..., 3] = f[..., 3]; out.append(c)
    return out

def clock_face(s, turn=0., cracks=0.):
    im = Image.new('RGBA', (s, s)); d = ImageDraw.Draw(im); c = s / 2; P = lambda r, a: (c + r * c * np.cos(a), c + r * c * np.sin(a)); gold = (255, 226, 150, 255); white = (255, 250, 236, 255)
    d.ellipse([c * .12, c * .12, s - c * .12, s - c * .12], fill=(60, 30, 130, 120))
    for r, w in ((.88, .03), (.8, .01), (.5, .012)): d.ellipse([c - r * c, c - r * c, c + r * c, c + r * c], outline=gold, width=max(1, int(w * c)))
    for i in range(12): a = i * TAU / 12; d.line([P(.66 if i % 3 else .6, a), P(.78, a)], fill=white, width=max(1, int(c * (.03 if i % 3 else .05))))
    for r, a, w in ((.62, turn, .035), (.4, turn / 3 + 2, .05)): d.line([P(-.1, a), P(r, a)], fill=white, width=max(1, int(c * w)))
    return np.asarray(im) / 255.

def rift():
    out = []
    for i in range(12):
        k = i / 11
        def one(s):
            g = np.zeros((s, s, 4)); size = int(s * (.35 + .55 * (1 - (1 - k) ** 3))) // 2 * 2; f = clock_face(size, k * 16); o = (s - size) // 2; g[o:o + size, o:o + size] = f; g[..., 3] *= 1 - smooth(.45, .9, k)
            x, y = grid(s); r = np.hypot(x, y); a = np.arctan2(y, x) / TAU; rr = .3 + .6 * (1 - (1 - k) ** 2); n = sample(a * 4, r - k, 241, 1.3)
            v = np.maximum(1 - np.abs(r - rr + (n - .5) * .1) / (.1 * (1 - k) + .012), 1.1 - np.abs(((a * 12) % 1) - .5) * 2 * r * 5 - np.abs(r - rr * .8) / .3 - k * .6); core = 1.4 * (1 - r / (.42 * (1 - k) + .02))
            shards = -np.ones_like(r); rng = np.random.default_rng(3)
            for _ in range(16): b, q = rng.uniform(0, TAU), rng.uniform(.4, 1.0); px, py = np.cos(b) * q * k, np.sin(b) * q * k; shards = np.maximum(shards, 1 - (np.abs((x - px) * np.cos(b) + (y - py) * np.sin(b)) / .1 + np.abs((x - px) * -np.sin(b) + (y - py) * np.cos(b)) / .035) - smooth(.7, 1, k))
            return over(over(g, rainbow(ramp(np.maximum(v, shards), 'tiempo'), k)), ramp(core, 'tiempo'))
        out.append(rim(glow(ss(one, 256), 9, LILAC, .6)))
    return out

def poly(s, items):
    k = 4; im = Image.new('RGBA', (s * k, s * k)); d = ImageDraw.Draw(im)
    for pts, c in items: d.polygon([((x + 1) / 2 * s * k, (y + 1) / 2 * s * k) for x, y in pts], fill=c + (255,))
    return np.asarray(im.resize((s, s), Image.LANCZOS)) / 255.
def dagger(s=192):
    ink = (44, 26, 70); img = poly(s, [([(.97, 0), (.5, -.2), (-.22, -.17), (-.22, .17), (.5, .2)], ink)]); blade = poly(s, [([(.9, 0), (.48, -.14), (-.2, -.12), (-.2, 0)], (255, 255, 255)), ([(.9, 0), (-.2, 0), (-.2, .12), (.48, .14)], (150, 150, 150))])
    x, _ = grid(s); hue = (x * .55 + .1) % 1; c = np.stack([np.clip(np.abs((hue * 6 + o) % 6 - 3) - 1, 0, 1) for o in (0, 4, 2)], -1); lum = blade[..., :1]; blade[..., :3] = np.where(lum > .8, .35 + .65 * c, .75 * c + .1); img = over(img, blade)
    img = over(img, poly(s, [([(.86, 0), (.46, -.11), (.1, -.1), (.1, -.05), (.44, -.05)], (255, 255, 255))])); img = over(img, poly(s, [([(-.12, -.36), (-.28, -.36), (-.3, .36), (-.14, .36)], ink), ([(-.15, -.31), (-.25, -.31), (-.27, .31), (-.17, .31)], (226, 178, 104)), ([(-.24, -.1), (-.84, -.09), (-.84, .09), (-.24, .1)], ink), ([(-.26, -.06), (-.8, -.05), (-.8, .05), (-.26, .06)], (176, 122, 70))]))
    return rim(glow(img, 9, LILAC, .8))
def bubble():
    def one(s):
        x, y = grid(s); r = np.hypot(x, y) / .8; z = np.sqrt(np.clip(1 - r * r, 0, 1)); n = sample(x * .6 + z * .2, y * .6, 251, 1.7); img = np.zeros((s, s, 4)); lit = np.clip(-.5 * x - .6 * y + .6 * z, 0, 1)
        img[..., :3] = np.array((18, 84, 214)) / 255 + (np.array((120, 214, 255)) / 255 - np.array((18, 84, 214)) / 255) * np.clip(lit * .8 + .5 * (1 - z) ** 2 + .3 * (n - .5), 0, 1)[..., None]; img[..., 3] = smooth(1, .96, r) * (.62 + .35 * (1 - z)); 
        return over(img, ramp(np.maximum(1.2 - np.hypot((x + .3) / .2, (y + .36) / .13), np.maximum(.8 - np.hypot(x - .34, y - .4) / .1, .9 - np.abs(r - .95) / .045)), 'agua', .2))
    return rim(glow(ss(one, 128), 6, BLUE, .7))
def gear():
    def one(s):
        x, y = grid(s); r = np.hypot(x, y); a = np.arctan2(y, x) / TAU; tooth = smooth(.16, .1, np.abs(((a * 10) % 1) - .5)); R = .66 + .18 * tooth; on = smooth(R + .012, R - .012, r) * smooth(.24, .26, r)
        spoke = np.abs(((a * 5) % 1) - .5) / 5 * TAU * r; hole = smooth(.34, .37, r) * smooth(.55, .52, r) * smooth(.05, .08, spoke); on = on * (1 - hole)
        lit = np.clip(.62 - .32 * x - .42 * y + .16 * np.cos(r * 34), 0, 1); q = np.floor(lit * 5) / 5; img = np.zeros((s, s, 4)); img[..., :3] = np.array((112, 62, 28)) / 255 + (np.array((255, 232, 168)) - np.array((112, 62, 28))) / 255 * q[..., None]; img[..., 3] = on
        ink = np.zeros_like(img); ink[..., :3] = np.array((44, 22, 40)) / 255; from scipy import ndimage as nd; ink[..., 3] = nd.binary_dilation(on > .5, iterations=s // 60); return over(ink, img)
    return rim(glow(ss(one, 128), 6, (255, 210, 120), .7))

def rocks():
    src = strip('roca_fuego'); out = []
    for f in src[:1]:
        im = Image.fromarray((f * 255).astype('uint8'), 'RGBA').resize((128, 128), Image.LANCZOS); a = np.asarray(im) / 255.; out.append(rim(glow(a, 5, OCHRE, .8)))
    return out

todo = {
    'proyectil_agua': lambda: [rim(glow(ss(lambda s: crescent(s, 'agua', .2, .5, .7), 160, 3), 7, BLUE, .7))],
    'proyectil_viento': lambda: [rim(glow(ss(lambda s: crescent(s, 'viento', .6, .34, .4), 160, 3), 7, GREEN, .7))],
    'ola_agua': wave, 'tornado_viento': lambda: [rim(glow(ss(lambda s: funnel(s, i / 12), 224), 9, GREEN, .5)) for i in range(12)],
    'golpe_agua': geyser, 'golpe_viento': whirl, 'daga_arcoiris': lambda: [dagger()], 'golpe_tiempo': rift, 'giro_agua': lambda: [bubble()], 'engranaje_oro': lambda: [gear()], 'giro_tierra': rocks,
    'picos_tierra_a': lambda: stone('picos_hielo_a', 261), 'picos_tierra_b': lambda: stone('picos_hielo_b', 263), 'picos_tierra_c': lambda: stone('picos_hielo_c', 265), 'trozo_tierra': lambda: stone('trozo_hielo', 267),
}
for name, fn in todo.items():
    if not only or name in only: save(name, fn())
