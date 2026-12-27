"""Especial de Luz: alas que se abren, aura dorada, estela de la embestida, pluma en 3D y la pose con la lanza en alto.
   PYLIB=<carpeta con PIL, numpy y scipy> python -I alas.py <assets> [nombres sueltos]
   La pose se monta con los dibujos de prueba_Luz_01 y prueba_Luz_02; sin ellos se omite."""
import math, os, sys
sys.path[:0] = [os.environ['PYLIB'], os.path.dirname(os.path.abspath(__file__))]
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy import ndimage as nd
from base import sample, smooth
ROOT = sys.argv[1]; OUT = f'{ROOT}/efectos'; ONLY = sys.argv[2:]
def want(n): return not ONLY or n in ONLY
def strip(name, frames):
    w, h = frames[0].size; s = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames): s.paste(f, (i * w, 0))
    s.save(f'{OUT}/{name}.webp', quality=90, method=6); print(name, s.size)
def img(rgb, a): return Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), np.clip(a, 0, 1)[..., None] * 255], -1).round().astype('uint8'))
def ramp(t, *stops):
    xs = [s[0] for s in stops]; return np.stack([np.interp(t, xs, [s[1][c] for s in stops]) for c in range(3)], -1)

# --- Pluma suelta: raíz abajo, punta arriba, con raquis, barbas y luz lateral. ---
def feather(w, h, warm=0.0, slim=1.0):
    yy, xx = np.mgrid[0:h, 0:w]; u = 1 - (yy + .5) / h; x = (xx + .5) / w * 2 - 1
    x = x - .16 * np.sin(u * 2.4)
    half = slim * .8 * np.clip(u / .16, 0, 1) ** .7 * np.sqrt(np.clip((1 - u) / .22, 0, 1)) * (.82 + .18 * u)
    side = np.where(x > 0, 1, .74); q = abs(x) / np.maximum(half * side, 1e-3)
    notch = .1 * (np.mod(u * 5.3 + abs(x) * .7, 1) < .07) * (u < .85)
    a = smooth(1.03, .94, q + notch) * (u > .03)
    c = ramp(u, (0, (255, 246, 206)), (.45, (255, 226, 122)), (.8, (255, 196, 52)), (1, (240, 154, 22)))
    barb = .5 + .5 * np.sin((u * 46 + abs(x) * 17)); c = c * (1 - .1 * barb * smooth(.1, .8, q))[..., None]
    c = c + (255 - c) * (np.exp(-((x + .26 * half) / .2) ** 2) * .55)[..., None]
    c = c * (1 - .22 * smooth(.1, 1, x / np.maximum(half, 1e-3)))[..., None]
    c = c * (1 - .42 * smooth(.76, .97, q))[..., None] * np.array([1, 1 - .1 * warm, 1 - .35 * warm])
    r = np.exp(-(x / .045) ** 2) * (u < .92); c = c + (np.array([255, 253, 236]) - c) * (r * .95)[..., None]
    a = np.maximum(a, r * (u <= .14))
    return img(c, a)
# Pluma suelta: curva, con las barbas abiertas, plumón en la base y el cálamo a la vista.
def loose(w, h, back):
    yy, xx = np.mgrid[0:h, 0:w]; u = 1 - (yy + .5) / h; x = (xx + .5) / w * 2 - 1; x = x - .62 * (u - .1) ** 2 + .12
    body = np.clip((u - .2) / .8, 0, 1); half = .6 * np.clip(body / .22, 0, 1) ** .6 * np.clip(1 - body, 0, 1) ** .62 * 1.25 + 1e-3
    q = abs(x) / (half * np.where(x > 0, 1, .7)); t = u - abs(x) * .55  # las barbas suben hacia la punta
    gap = sum(np.exp(-((t - c) / .013) ** 2) * (np.sign(x) == s) for c, s in ((.34, 1), (.52, -1), (.63, 1), (.41, -1))); jag = .1 * np.mod(t * 17, 1)
    a = smooth(1, .9, q + jag) * (body > 0) * (1 - np.clip(gap * smooth(.25, .5, q), 0, 1))
    c = ramp(body, (0, (255, 250, 220)), (.5, (255, 226, 116)), (1, (255, 184, 36))); c = c * (1 - .2 * (.5 + .5 * np.sin(t * 150)) * smooth(.1, .5, q))[..., None]
    c = c * (1 - .3 * (x > 0) * smooth(0, .8, q))[..., None]; c = c * (1 - .5 * smooth(.72, .95, q + jag))[..., None]; c = c * (np.array([.93, .8, .55]) if back else 1)
    r = np.exp(-(x / (.05 * (1.2 - u * .7))) ** 2) * (u < .9) * (u > .02); c = c + (np.array([255, 253, 238]) - c) * r[..., None]
    fluff = np.exp(-((u - .21) / .05) ** 2) * smooth(.5, .1, abs(x)) * (np.mod(abs(x) * 9 + u * 20, 1) < .55); c = c + (np.array([255, 250, 226]) - c) * fluff[..., None]
    return img(c, np.maximum(np.maximum(a, r), fluff * .9))
BIG, MID, SMALL = feather(96, 400), feather(110, 300, .25), feather(130, 220, .5)

# --- Ala derecha. La raíz queda en (0.12, 0.74) del cuadro. ---
W, H, S = 320, 448, 2; U = 196 * S; RX, RY = .12 * W * S, .74 * H * S
def put(cv, f, px, py, ang, length, wide):
    """ang: hacia dónde apunta la pluma, en grados; 0 = derecha, 90 = arriba."""
    l = max(4, int(length * U)); f = f.resize((max(3, int(wide * U)), l), Image.LANCZOS)
    p = Image.new('RGBA', (l * 2, l * 2)); p.paste(f, (l - f.width // 2, 0)); p = p.rotate(ang - 90, Image.BICUBIC)
    cv.alpha_composite(p, (int(RX + px * U) - l + W * S, int(RY - py * U) - l + H * S))
def wing(o):
    cv = Image.new('RGBA', (W * S * 3, H * S * 3)); mix = lambda a, b: a + (b - a) * o
    elbow = (mix(.05, .3), mix(.22, .24)); wrist = (mix(.12, .5), mix(.42, .66)); tip = (mix(.16, .66), mix(.5, .86))
    def on(t):  # recorre el hueso del ala
        pts = [(0, 0), elbow, wrist, tip]; t = min(.9999, max(0, t)) * 3; i = int(t); k = t - i
        return tuple(pts[i][j] + (pts[i + 1][j] - pts[i][j]) * k for j in (0, 1))
    n = 17  # remeras: de la más interna a la de la punta
    for i in range(n):
        t = i / (n - 1); p = on(.08 + .92 * t); ang = mix(-78 + 22 * t, -62 + 128 * t ** 1.15)
        put(cv, BIG, *p, ang, mix(.5 + .3 * t, .42 + .56 * math.sin(math.pi * (.16 + .62 * t))), .235)
    for k, (f, n2, ln, wd, turn) in enumerate(((MID, 13, .46, .2, 7), (SMALL, 12, .3, .165, 13), (SMALL, 12, .18, .13, 20))):
        for i in range(n2):
            t = i / (n2 - 1); p = on(.03 + .94 * t); ang = mix(-74 + 24 * t, -58 + 124 * t ** 1.1 + turn * (t - .3))
            put(cv, f, *p, ang, ln * mix(.8, .8 + .35 * t), wd)
    cv = cv.crop((W * S, H * S, W * S * 2, H * S * 2)); a = cv.getchannel('A')
    glow = Image.new('RGBA', cv.size, (255, 190, 50, 0)); glow.putalpha(a.filter(ImageFilter.GaussianBlur(9 * S)).point(lambda v: int(v * .7)))
    glow.alpha_composite(cv); return glow.resize((W, H), Image.LANCZOS)
if want('ala_luz'): strip('ala_luz', [wing(1 - (1 - i / 9) ** 1.7) for i in range(10)])

# --- Pluma que voltea en el aire: 8 cuadros. ---
fr = []
for i in range(8):
    a = i / 8 * 2 * math.pi; c = math.cos(a); f = loose(240, 300, c < 0).resize((max(16, int(168 * abs(c) + 14)), 256), Image.LANCZOS)
    if c < 0: f = f.transpose(Image.FLIP_LEFT_RIGHT)
    cv = Image.new('RGBA', (288, 288)); cv.alpha_composite(f, (144 - f.width // 2, 19))
    g = Image.new('RGBA', cv.size, (255, 200, 70, 0)); g.putalpha(cv.getchannel('A').filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * .6))); g.alpha_composite(cv)
    fr.append(g.resize((96, 96), Image.LANCZOS))
strip('pluma3d_luz', fr)

# --- Aura: llamas de luz que suben alrededor del cuerpo. ---
w, h, F = 192, 256, 12; yy, xx = np.mgrid[0:h, 0:w]; x = (xx + .5) / w * 2 - 1; v = 1 - (yy + .5) / h; fr = []
for f in range(F) if want('aura_luz') else ():
    k = f / F; n = sample(x * .32 + .5, -v * .55 + k, 3, 1.7) * .6 + sample(x * .7, -v * 1.1 + k * 2, 5, 1.4) * .4
    sway = (sample(np.full_like(v, .3), v * .6 - k, 9, 2) - .5) * .4 * v
    half = .74 * np.sqrt(np.clip(v / .2, 0, 1)) * (1 - v ** 1.8 * .8) + 1e-3; q = abs(x - sway) / half
    d = 1.02 - q ** 2.4 - v * .5 + (n - .5) * 1.7 * (.35 + v); d *= smooth(0, .06, v) * smooth(1, .82, v) * smooth(1, .86, abs(x))
    core = smooth(.0, .5, d); hollow = 1 - .62 * smooth(.75, .1, q) * smooth(.95, .5, v)
    c = ramp(np.clip(d, 0, 1.2), (0, (230, 128, 10)), (.25, (255, 190, 44)), (.6, (255, 232, 130)), (1, (255, 254, 232)))
    fr.append(img(c, core * hollow * .95))
if fr: strip('aura_luz', fr)

# --- Estela: cola fina a la izquierda, punta de lanza a la derecha. ---
w, h, s = 768, 160, 2; yy, xx = np.mgrid[0:h * s, 0:w * s]; u = (xx + .5) / (w * s); y = (yy + .5) / (h * s) * 2 - 1
half = .78 * u ** 1.5 * np.sqrt(np.clip((1 - u) / .09, 0, 1)) + 1e-3; q = abs(y) / half
n = sample(u * .5, y * 1.6, 4, 1.2); d = 1 - q + (n - .5) * .9 * smooth(.2, .8, q)
a = smooth(0, .35, d) * smooth(0, .12, u); c = ramp(np.clip(d, 0, 1), (0, (238, 140, 14)), (.3, (255, 200, 60)), (.6, (255, 240, 164)), (.85, (255, 255, 255)))
for i, (o, fq, ph) in enumerate(((.55, 9, 0), (.55, 9, math.pi), (.8, 6, 1))):
    line = np.exp(-((y - o * half * np.sin(u * fq * 2 + ph)) / .018) ** 2) * smooth(.05, .4, u) * smooth(1, .93, u); a = np.maximum(a, line * .9); c = c + (np.array([255, 250, 214]) - c) * line[..., None]
halo = np.exp(-(q / 1.5) ** 2) * .4 * smooth(0, .3, u) * smooth(1, .6, abs(y)) * smooth(1, .88, u); a = np.maximum(a, halo)
strip('estela_luz', [img(c, a).resize((w, h), Image.LANCZOS)])

# --- Pose: alza la lanza. ---
SHEET = f'{ROOT}/personajes/luz/prueba_Luz_%s.webp'
if want('invocar') and os.path.exists(SHEET % '01'):
    K = 4; two, one = (Image.open(SHEET % n).convert('RGBA') for n in ('02', '01'))
    up = lambda im: im.resize((im.width * K, im.height * K), Image.LANCZOS)
    body = up(two.crop((40, 40, 170, 200))); src = up(one.crop((20, 540, 220, 730)))
    def cut(im, poly, soft=1.2):
        m = Image.new('L', im.size); ImageDraw.Draw(m).polygon([(a * K, b * K) for a, b in poly], fill=255)
        r = im.copy(); r.putalpha(ImageChops.multiply(im.getchannel('A'), m.filter(ImageFilter.GaussianBlur(soft)))); return r
    ARM = [(72, 99), (80, 95.5), (87, 104), (94, 111), (93.5, 118.5), (86, 120), (79, 114), (75, 106)]
    arm = cut(body, ARM)
    # Donde estaba el brazo se ve el pelo, que sigue por detrás.
    hole = Image.new('L', body.size); ImageDraw.Draw(hole).polygon([(a * K, b * K) for a, b in ARM], fill=255); hole = hole.filter(ImageFilter.GaussianBlur(2))
    hair = Image.new('RGBA', body.size, (196, 146, 100, 255)); hair.putalpha(ImageChops.multiply(hole, body.getchannel('A'))); body.alpha_composite(hair)
    # La lanza: punta entera, asta y regatón, sin las manos.
    tip = cut(src, [(131, 92), (142, 74), (170, 72), (196, 66), (196, 80), (170, 98), (160, 112), (140, 110), (133, 104)])
    ang = math.degrees(math.atan2(154 - 72, 190 - 12)); T = (190, 72); G = (134, 99)
    spear = Image.new('RGBA', (60 * K, 200 * K))  # vertical, con la punta arriba
    big = Image.new('RGBA', (400 * K, 400 * K)); big.alpha_composite(tip, (200 * K - G[0] * K, 200 * K - G[1] * K)); big = big.rotate(90 - ang, Image.BICUBIC).crop((170 * K, 120 * K, 230 * K, 320 * K))
    d = ImageDraw.Draw(spear); cx = 30 * K
    d.rectangle((cx - 2.6 * K, 78 * K, cx + 2.6 * K, 186 * K), fill=(74, 66, 78, 255)); d.rectangle((cx - 1.8 * K, 78 * K, cx + 1.8 * K, 186 * K), fill=(196, 200, 216, 255)); d.rectangle((cx - 1.4 * K, 78 * K, cx - .2 * K, 186 * K), fill=(250, 250, 255, 255))
    d.polygon([(cx - 4 * K, 182 * K), (cx + 4 * K, 182 * K), (cx, 197 * K)], fill=(226, 166, 60, 255), outline=(110, 70, 30, 255))
    spear.alpha_composite(big)
    FW, FH, fr = 272, 192, []
    def turned(im, pivot, deg, at, k=1.0):
        q = im if k == 1 else im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); r = int(math.hypot(*q.size)) + 4; c = Image.new('RGBA', (r * 2, r * 2))
        c.alpha_composite(q, (int(r - pivot[0] * k * K), int(r - pivot[1] * k * K))); return c.rotate(deg, Image.BICUBIC), (int(at[0] * K - r), int(at[1] * K - r))
    SC = 133 / 148
    for lift, shine in ((0, 0), (.45, 0), (.85, 0), (1, .0), (1, .5), (1, 1)):
        cv = Image.new('RGBA', (300 * K, 300 * K)); ox, oy = 85, 110  # hueco para la lanza
        turn = 8 + 124 * lift; el = (76, 98); L0 = (14, 16); rad = math.radians(turn); k = 1.0 + .34 * lift
        hand = (el[0] + (L0[0] * math.cos(rad) + L0[1] * math.sin(rad)) * k, el[1] + (-L0[0] * math.sin(rad) + L0[1] * math.cos(rad)) * k)
        tilt = -52 * (1 - lift) - 5
        def drop(layer, at): cv.alpha_composite(layer, (at[0] + ox * K, at[1] + oy * K))
        cv.alpha_composite(body, (ox * K, oy * K))
        drop(*turned(spear, (30, 128), tilt, hand, .92)); drop(*turned(arm, el, turn, el, k))
        if shine:
            tx, ty = hand[0] + 92 * .92 * math.sin(math.radians(-tilt)), hand[1] - 92 * .92 * math.cos(math.radians(tilt)); g = Image.new('L', cv.size); dd = ImageDraw.Draw(g); X, Y = (tx + ox) * K, (ty + oy) * K; r = 26 * K * shine
            for a, b in ((r, r * .1), (r * .1, r)): dd.ellipse((X - a, Y - b, X + a, Y + b), fill=255)
            lay = Image.new('RGBA', cv.size, (255, 246, 190, 0)); lay.putalpha(g.filter(ImageFilter.GaussianBlur(K))); cv.alpha_composite(lay)
        # Pies en (cuadro/2, 188), como el resto de sus tiras.
        q = cv.resize((round(300 * SC), round(300 * SC)), Image.LANCZOS); f = Image.new('RGBA', (FW, FH)); px, py = round((61 + ox) * SC), round((151 + oy) * SC)
        f.paste(q, (FW // 2 - px, 188 - py)); fr.append(f)
    s = Image.new('RGBA', (FW * len(fr), FH)); [s.paste(f, (i * FW, 0)) for i, f in enumerate(fr)]
    s.save(f'{ROOT}/personajes/luz/invocar.webp', quality=92, method=6); print('invocar', s.size, fr[-1].getbbox())
