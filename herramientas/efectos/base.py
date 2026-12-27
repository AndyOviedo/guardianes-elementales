"""Piezas comunes: ruido, rampas de color y tiras de cuadros."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd

def noise(n=256, beta=1.8, seed=0):
    """Ruido que se repite por los cuatro lados, de 0 a 1."""
    r = np.random.default_rng(seed)
    f = np.hypot(*np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n))); f[0, 0] = 1
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * f ** -beta * (f > 1.5 / n)).real
    return np.argsort(np.argsort(a.ravel())).reshape(n, n) / (n * n)

_cache = {}
def sample(u, v, seed=0, beta=1.8):
    """Ruido en (u, v); 1 unidad = una repetición."""
    k = (seed, beta)
    if k not in _cache: _cache[k] = noise(256, beta, seed)
    return nd.map_coordinates(_cache[k], [np.asarray(v) * 256, np.asarray(u) * 256], order=1, mode='grid-wrap')

def grid(w, h=None):
    h = h or w
    y, x = np.mgrid[0:h, 0:w]
    return (x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1

def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

# Cada color entra al pasar su umbral. Borde corto = aspecto de dibujo animado.
PAL = {
    'fuego': [(.0, (150, 20, 8), .75), (.16, (236, 62, 16), 1), (.36, (255, 138, 28), 1), (.58, (255, 214, 84), 1), (.8, (255, 252, 220), 1)],
    'hielo': [(.0, (26, 84, 168), .6), (.18, (62, 160, 235), .95), (.4, (134, 218, 255), 1), (.62, (212, 246, 255), 1), (.82, (255, 255, 255), 1)],
    'luz': [(.0, (206, 126, 18), .5), (.18, (255, 190, 50), .95), (.4, (255, 226, 120), 1), (.62, (255, 246, 196), 1), (.82, (255, 255, 255), 1)],
    'oscuridad': [(.0, (120, 40, 220), .7), (.13, (206, 60, 200), 1), (.24, (96, 24, 160), 1), (.36, (36, 8, 66), 1), (.56, (10, 3, 20), 1)],
    'rayo': [(.0, (30, 60, 220), .55), (.18, (66, 120, 255), .95), (.4, (130, 196, 255), 1), (.62, (224, 244, 255), 1), (.82, (255, 255, 255), 1)],
    'neutro': [(.0, (70, 74, 110), .5), (.25, (170, 176, 214), .9), (.6, (255, 255, 255), 1)],
    'enemigo': [(.0, (120, 0, 50), .7), (.2, (226, 24, 84), 1), (.45, (255, 104, 130), 1), (.75, (255, 236, 236), 1)],
}

def ramp(v, pal, edge=.05):
    """Intensidad a RGBA (0 a 1, sin premultiplicar)."""
    out = np.zeros(v.shape + (4,)); stops = PAL[pal] if isinstance(pal, str) else pal
    for i, (t, c, a) in enumerate(stops):
        m = smooth(t, t + edge, v)
        if i == 0: out[..., :3] = np.array(c) / 255; out[..., 3] = m * a
        else:
            out[..., :3] += (np.array(c) / 255 - out[..., :3]) * m[..., None]
            out[..., 3] += (a - out[..., 3]) * m
    return out

def over(a, b):
    """b encima de a."""
    ab, aa = b[..., 3:], a[..., 3:]
    o = ab + aa * (1 - ab)
    return np.concatenate([(b[..., :3] * ab + a[..., :3] * aa * (1 - ab)) / np.maximum(o, 1e-6), o], -1)

def glow(img, r, color, k=1.0):
    """Resplandor del color dado detrás del dibujo."""
    a = np.clip(nd.gaussian_filter(img[..., 3], r) * k, 0, 1)
    g = np.zeros_like(img); g[..., :3] = np.array(color) / 255; g[..., 3] = a
    return over(g, img)

def fade(img, k): img = img.copy(); img[..., 3] *= k; return img

def rim(img):
    """Desvanece el borde del cuadro para que nada salga cortado."""
    h, w = img.shape[:2]; x, y = grid(w, h)
    return fade(img, np.minimum(smooth(1, .9, abs(x)), smooth(1, .9, abs(y))))

OUT = None
def save(name, frames, q=88):
    a = np.concatenate([np.clip(f, 0, 1) for f in frames], 1)
    a[a[..., 3] < .004] = 0
    Image.fromarray((a * 255).round().astype(np.uint8), 'RGBA').save(f'{OUT}/{name}.webp', quality=q, method=6, alpha_quality=92)
    print(name, a.shape[1], 'x', a.shape[0], len(frames))

def ss(fn, s, k=2):
    """Dibuja a k veces el tamaño y reduce."""
    big = fn(s * k); h, w = big.shape[:2]
    p = big.copy(); p[..., :3] *= p[..., 3:]
    p = p.reshape(h // k, k, w // k, k, 4).mean((1, 3))
    p[..., :3] /= np.maximum(p[..., 3:], 1e-6)
    return p
