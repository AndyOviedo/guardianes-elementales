"""Dash de cada elemento y ambientes en bucle de Historia. PYLIB=carpeta python -I ambiente.py <carpeta de efectos>"""
import importlib.util, os, sys, wave
sys.path.insert(0, os.environ['PYLIB'])
import numpy as np
from scipy.signal import butter, sosfilt
out = sys.argv[1]; sys.argv = ['generar.py', out, '-ninguno-']
spec = importlib.util.spec_from_file_location('g', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'generar.py')); g = importlib.util.module_from_spec(spec); spec.loader.exec_module(g)
SR, T, env, tono, ruido, mezcla, corte, golpe, campana, fuego, chispa, cola, gotas, piedras, cristal, oscuro = (getattr(g, n) for n in 'SR T env tono ruido mezcla corte golpe campana fuego chispa cola gotas piedras cristal oscuro'.split())
R = np.random.default_rng(23)
def guarda(n, x, top, sr):
    x = np.asarray(x); x = x / np.abs(x).max() * top; f = int(sr * .004)
    if not n.startswith('amb'): x[:f] *= np.linspace(0, 1, f); x[-f * 6:] *= np.linspace(1, 0, f * 6)
    w = wave.open(f'{out}/{n}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
aire = lambda a=500, b=2600, d=.32: corte(d, a, b, .6)
DASH = {
 'tierra': lambda: mezcla((golpe(140, 45, .3, .04), 0, 1), (piedras(.4, 20), .03, .9), (aire(260, 900), .02, .7)),
 'agua': lambda: mezcla((ruido(.42, lambda k: 500 + 2100 * np.sin(k * 3.1), .8) * np.sin(np.pi * T(.42) / .42) ** .7, 0, 1), (gotas(.4, 12), .1, .6)),
 'fuego': lambda: mezcla((fuego(.5, 520), 0, 1), (aire(400, 2200), 0, .7), (golpe(120, 55, .2), 0, .4)),
 'viento': lambda: cola(mezcla((aire(900, 5200, .34), 0, 1), (aire(2600, 1200, .3), .1, .5)), .3, .25),
 'hielo': lambda: mezcla((aire(1800, 6200, .28), 0, .9), (cristal(.4, 7, 2600), .05, .35)),
 'flora': lambda: mezcla(*[(ruido(.05, R.uniform(2200, 6200), .5) * env(T(.05), .003, .014), R.random() * .3, R.uniform(.3, .8)) for _ in range(22)], (aire(700, 2400), 0, .8)),
 'rayo': lambda: mezcla((chispa(.22, 22), 0, .8), (tono(T(.18), 2600 * np.exp(-T(.18) * 16) + 160, (1, .5, .3)) * env(T(.18), .001, .05), 0, .6), (aire(1200, 4800, .2), 0, .6)),
 'metal': lambda: mezcla((campana(410, .4, 1.51, 3), 0, .45), (corte(.28, 3800, 900, .5), 0, .9), (golpe(160, 70, .16), 0, .5)),
 'luz': lambda: cola(mezcla((aire(1500, 5600, .26), 0, .8), (campana(1568, .4, 2, 1), .02, .28), (campana(2349, .4, 2, .8), .07, .22)), .35, .3, 6000),
 'oscuridad': lambda: cola(mezcla((aire(1400, 240, .36), 0, 1), (oscuro(.36, 74), 0, .6)), .35, .3),
 'astral': lambda: cola(mezcla((tono(T(.4), 240 * 3.2 ** (T(.4) / .4), (1, .4, .2), 2, 1.5, .2) * np.sin(np.pi * T(.4) / .4), 0, .7), (aire(3000, 500, .3), .04, .6), (campana(1976, .3, 1.5, 1), .16, .2)), .4, .35),
 'tiempo': lambda: mezcla((aire(4200, 700, .22)[::-1], 0, .8), *[(campana(2637, .1, 2, 1), .05 + i * .055, .3) for i in range(3)], (campana(1319, .4, 2, 1), .2, .3)),
}
guarda('campana', cola(campana(523.25, 1.3, 2.76, .7) + .35 * campana(1046.5, 1.3, 2.01, .4), .6, .3, 5000), .8, SR)
for n, f in DASH.items(): guarda(f'dash_{n}', f(), .8, SR)

# Ambientes: cada sonido suelto que pasa del final sigue por el principio, así el bucle no se nota.
S = 20000; N = 11 * S; band = lambda x, a, b: sosfilt(butter(2, [a, b], 'band', fs=S, output='sos'), x); tt = lambda d: np.arange(int(d * S)) / S
liso = lambda y, f: sosfilt(butter(2, f, fs=S, output='sos'), np.tile(y, 2))[N:]
def cama(a, b, olas=0, n=1, ph=0):
    F = 2 * S; x = band(R.standard_normal(N + F), a, b); k = np.linspace(0, np.pi / 2, F); y = x[F:].copy(); y[-F:] = x[N:N + F] * np.cos(k) + x[:F] * np.sin(k); y /= y.std()
    return y * (1 - olas + olas * (.5 + .5 * np.sin(2 * np.pi * n * np.arange(N) / N + ph)) ** 1.6)
def pon(y, x, s, v=1): y[(int(s * S) + np.arange(len(x))) % N] += x * v
def ave(f, notas, d=.09, hueco=.05, barrido=.25):
    x = []
    for q in notas: t = tt(d * R.uniform(.7, 1.4)); k = t / t[-1]; h = f * q * (1 + barrido * np.sin(k * 3.1) * R.choice([-1, 1]) + .03 * np.sin(2 * np.pi * 38 * t)); x += [np.sin(2 * np.pi * np.cumsum(h) / S) * np.sin(np.pi * k) ** .8, np.zeros(int(hueco * S * R.uniform(.5, 1.5)))]
    return np.concatenate(x)
def pajaros():
    y = cama(300, 1800, .4, 2) * .012
    for s, f, ns in ((.4, 3100, [1, 1.2, 1, 1.25]), (1.9, 4200, [1] * 7), (3.2, 2500, [1, .8]), (4.6, 3600, [1, 1.1, 1.3, 1.1, .9]), (6.1, 3100, [1, 1.2, 1]), (7.2, 4700, [1, .9] * 4), (8.7, 2500, [1, .8]), (9.6, 3900, [1.2, 1, 1.3])): pon(y, ave(f, ns), s, R.uniform(.25, .9))
    return y
def grillos():
    y = cama(200, 900) * .01
    for f, cada, v, des in ((4300, .55, .5, 0), (3800, 11 / 14, .35, .2), (4900, .44, .2, .1)):
        for i in range(round(11 / cada)):
            for p in range(3): t = tt(.03); pon(y, np.sin(2 * np.pi * f * t) * np.sin(np.pi * t / .03), des + i * cada + p * .042, v * (.75 + .25 * np.sin(i)))
    for s in (2.5, 7.9): t = tt(.55); pon(y, np.sin(2 * np.pi * 420 * t * (1 - .12 * t)) * np.sin(np.pi * np.minimum(1, t / .55)) ** 2, s, .22); pon(y, np.sin(2 * np.pi * 390 * t) * np.sin(np.pi * t / .55) ** 2, s + .75, .18)
    return y
def fragua():
    y = cama(60, 300, .5, 4) * .09 + cama(300, 900, .5, 4) * .03
    for s in (.5, 1.25, 2.0, 4.8, 5.55, 6.3, 6.65, 9.2): t = tt(.9); pon(y, sum(np.sin(2 * np.pi * f * t) * np.exp(-t * q) * a for f, q, a in ((1180, 5, 1), (2710, 7, .7), (4130, 11, .5), (6020, 16, .3))) * .5 + np.exp(-t * 90) * R.standard_normal(len(t)) * .5, s, R.uniform(.35, .7))
    return y + brasas(.5)
def brasas(v=1):
    y = np.zeros(N)
    for _ in range(90): m = int(R.uniform(60, 420)); pon(y, R.standard_normal(m) * np.exp(-np.arange(m) / m * 5), R.random() * 11, v * R.random() ** 3 * .9)
    return y
def hoguera(): return cama(90, 420, .35, 7) * .07 + cama(500, 1600, .5, 5) * .018 + np.tanh(brasas(2)) * .5
def mar():
    y = (cama(120, 700, .85, 3) + cama(700, 3600, .95, 3, -.5) * .55) * .2
    for s, f in ((3.1, 1500), (3.55, 1450), (8.2, 1650)): t = tt(.38); pon(y, np.sign(np.sin(2 * np.pi * np.cumsum(f * (1 - .35 * t / .38)) / S)) * np.sin(np.pi * t / .38) ** 1.3, s, .07)
    return liso(y, 5200)
def ranas():
    y = cama(150, 700, .5, 2) * .03
    for s, f, n in ((.6, 330, 2), (1.9, 520, 4), (3.4, 300, 2), (4.9, 560, 5), (6.6, 340, 3), (8.3, 500, 4), (9.7, 310, 2)):
        for i in range(n): t = tt(.13); pon(y, np.sin(2 * np.pi * f * t + 3 * np.sin(2 * np.pi * 62 * t)) * np.sin(np.pi * t / .13), s + i * .2, .4)
    for _ in range(16): t = tt(.05); f = R.uniform(700, 1500); pon(y, np.sin(2 * np.pi * f * t * (1 + 8 * t)) * np.exp(-t * 70), R.random() * 11, .18)
    return y
def hojas():
    y = (cama(1400, 5200, .8, 3) * .5 + cama(300, 900, .7, 2, 1) * .5) * .12
    for s, f, ns in ((2.1, 2100, [1, .78]), (6.4, 3300, [1, 1.1, 1.2]), (9.1, 2100, [1, .78])): pon(y, ave(f, ns, .16, .08, .1), s, .22)
    return y
def cueva():
    y = cama(45, 170, .5, 2) * .16
    for _ in range(11):
        t = tt(.16); f = R.uniform(620, 1500); x = np.sin(2 * np.pi * f * t * (1 + 2.4 * t)) * np.exp(-t * 32); s = R.random() * 11; v = R.uniform(.25, .8)
        for e in range(5): pon(y, x, s + e * .19, v * .5 ** e)
    return y
def gentio():
    # Voces de lejos: vocales que no dicen nada.
    y = cama(180, 900, .3, 3) * .05
    for _ in range(95):
        d = R.uniform(.12, .4); t = tt(d); f0 = R.choice([115, 140, 205, 235]) * R.uniform(.9, 1.12); x = np.sign(np.sin(2 * np.pi * np.cumsum(f0 * (1 + .08 * np.sin(5 * t))) / S)) * .5 + R.standard_normal(len(t)) * .1
        c = R.choice([420, 560, 700]); x = band(x, c * .8, c * 1.25) + .5 * band(x, 1000, 1900); pon(y, x * np.sin(np.pi * t / d) ** .7, R.random() * 11, R.uniform(.12, .4))
    return liso(y, 2600)
for f, v in ((pajaros, .5), (grillos, .45), (fragua, .6), (hoguera, .6), (mar, .6), (ranas, .5), (hojas, .5), (cueva, .6), (gentio, .5)): guarda(f'amb_{f.__name__}', f(), v, S)
