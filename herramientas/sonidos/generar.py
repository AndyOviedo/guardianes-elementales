"""Efectos de sonido sintetizados. Uso: PYLIB=carpeta python -I generar.py salida [nombre...]"""
import os, sys, wave
sys.path.insert(0, os.environ.get('PYLIB', ''))
import numpy as np
from scipy.signal import istft, stft
SR = 32000
R = np.random.default_rng(7)
T = lambda d: np.arange(int(SR * d)) / SR
def env(t, a, d, p=1.0): return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d) ** p
def tono(t, f, armon=(1,), fm=0, fmr=1, fmd=.2):
    f = np.broadcast_to(np.asarray(f, float), t.shape); ph = 2 * np.pi * np.cumsum(f) / SR; m = fm * np.exp(-t / fmd) * np.sin(ph * fmr)
    return sum(a * np.sin(ph * (k + 1) + m) for k, a in enumerate(armon))
def ruido(d, f, ancho=.6, seco=False):
    """Ruido filtrado: f(k) es la frecuencia central a lo largo del sonido, ancho en octavas."""
    n = int(SR * d); x = R.standard_normal(n + 2048); fr, tt, z = stft(x, SR, nperseg=512, noverlap=384); k = np.clip(tt / d, 0, 1); c = f(k) if callable(f) else np.full_like(k, f); an = ancho(k) if callable(ancho) else ancho
    z *= np.exp(-.5 * ((np.log2(np.maximum(fr, 20))[:, None] - np.log2(c)[None]) / an) ** 2); y = istft(z, SR, nperseg=512, noverlap=384)[1][:n]; return y / (np.abs(y).max() + 1e-9)
def eco(x, d=.5, n=5, g=.5, t0=.06):
    y = np.concatenate([x, np.zeros(int(SR * d))]); o = y.copy()
    for i in range(1, n + 1): s = int(SR * t0 * i * (1 + .13 * (i % 3))); o[s:] += y[:-s] * g ** i
    return o
def cola(x, d=.7, g=.3, brillo=3500):
    n = int(SR * d); h = R.standard_normal(n) * np.exp(-np.arange(n) / (n / 5)); H = np.fft.rfft(h, max(1 << 18, 2 ** int(np.ceil(np.log2(len(x) + n))))); f = np.fft.rfftfreq(max(1 << 18, 2 ** int(np.ceil(np.log2(len(x) + n)))), 1 / SR); H *= 1 / (1 + (f / brillo) ** 2) * (f / (f + 180)); X = np.fft.rfft(x, max(1 << 18, 2 ** int(np.ceil(np.log2(len(x) + n))))); w = np.fft.irfft(X * H)[:len(x) + n]; w /= np.abs(w).max() + 1e-9
    y = np.concatenate([x, np.zeros(n)]); return y + w * g * np.abs(x).max()
def mezcla(*cs):
    n = max(int(s * SR) + len(x) for x, s, _ in cs); y = np.zeros(n)
    for x, s, g in cs: i = int(s * SR); y[i:i + len(x)] += x * g
    return y
sat = lambda x, g=2: np.tanh(x * g)
def corte(d, a, b, an=.7): t = T(d); return ruido(d, lambda k: a * (b / a) ** k, an) * np.sin(np.pi * np.minimum(1, t / d) ** .55) ** 1.5
def golpe(f0, f1, d, caida=.05): t = T(d); return tono(t, f1 + (f0 - f1) * np.exp(-t / caida)) * env(t, .002, d / 4)
def campana(f, d, br=2.76, i=2.5): t = T(d); return tono(t, f, (1, .3), i, br, d / 5) * env(t, .002, d / 4)
def fuego(d, f=420): x = ruido(d, lambda k: f * (1 + 1.6 * np.exp(-k * 4)), 1.1); c = (R.random(len(x)) > .9985).astype(float); c = np.convolve(c, np.exp(-np.arange(200) / 25) * R.standard_normal(200))[:len(x)]; return x * env(T(d), .02, d / 3) + .35 * c * env(T(d), .05, d / 2)
def chispa(d, n=26):
    t = T(d); y = np.zeros(len(t))
    for _ in range(n): i = int(R.random() ** 1.7 * len(t) * .85); m = R.integers(60, 420); y[i:i + m] += (np.sign(np.sin(np.arange(m) * R.uniform(.25, 1.3))) * R.standard_normal(m))[:len(y) - i] * np.exp(-np.arange(m) / m * 4)[:len(y) - i] * (1 - i / len(t))
    return y / (np.abs(y).max() + 1e-9)
def trueno(d): t = T(d); return mezcla((chispa(.16, 30), 0, .8), (ruido(d, lambda k: 1800 * .06 ** k ** .45, 1.3) * env(t, .003, d / 4), .01, 1), (golpe(130, 38, d * .7, .08), .01, .8))
def acorde(fs, d, paso=.0, g=campana, **k): return mezcla(*[(g(f, d, **k), i * paso, 1) for i, f in enumerate(fs)])
def cristal(d, n=9, f=2200): return mezcla(*[(campana(f * R.uniform(.7, 2.1), d * R.uniform(.3, .9), R.choice([2.32, 3.17, 4.1]), 1.5), R.random() ** 2 * d * .5, R.uniform(.3, 1)) for _ in range(n)])
def oscuro(d, f=70): t = T(d); return sat(tono(t, f * (1 + .5 * np.exp(-t * 5)) * (1 + .02 * np.sin(38 * t)), (1, .6, .45, .3, .2)) * env(t, .06, d / 3), 1.6)
def gotas(d, n): return mezcla(*[(tono(T(.07), np.linspace(a := R.uniform(500, 1300), a * 2.2, len(T(.07)))) * env(T(.07), .004, .02), R.random() * (d - .07), R.uniform(.3, 1)) for _ in range(n)])
def piedras(d, n): return mezcla(*[(ruido(.06, R.uniform(300, 1900), .5) * env(T(.06), .001, .014), R.random() ** 1.6 * (d - .06), R.uniform(.3, 1)) for _ in range(n)])
C5 = 523.25; nota = lambda s: C5 * 2 ** (s / 12)
S = {
 'ataque_fuego': lambda: mezcla((corte(.34, 500, 1900, .8), 0, .8), (fuego(.5), .05, .6), (golpe(150, 60, .22), .05, .5)),
 'ataque_hielo': lambda: mezcla((corte(.13, 2600, 6500, .5), 0, .8), (campana(3300, .22, 3.1, 1), .02, .22)),
 'ataque_luz': lambda: mezcla((ruido(.3, lambda k: 700 + 3300 * np.exp(-((k - .3) / .2) ** 2), .55) * np.sin(np.pi * np.minimum(1, T(.3) / .3) ** .5) ** 1.6, 0, 1), (ruido(.22, lambda k: 5200 * .35 ** k, .4) * env(T(.22), .03, .06), .02, .3), (golpe(210, 95, .1, .03), 0, .45), (tono(T(.2), 2900 * (1 - .12 * T(.2) / .2), (1, .4, .2)) * env(T(.2), .012, .05), .015, .06)),
 'ataque_oscuridad': lambda: cola(mezcla((corte(.4, 1500, 260, .8), 0, .9), (oscuro(.42, 82), .04, .55), (campana(620, .4, 1.41, 3), .05, .16)), .4, .25),
 'ataque_rayo': lambda: mezcla((ruido(.12, lambda k: 3200 * .15 ** k, 1.2) * env(T(.12), .001, .025), 0, 1), (tono(T(.14), 2300 * np.exp(-T(.14) * 22) + 180, (1, .5, .3)) * env(T(.14), .001, .035), 0, .7), (chispa(.12, 8), .01, .35)),
 # Agua, Viento, Tierra y Tiempo
 'ataque_agua': lambda: mezcla((ruido(.3, lambda k: 900 + 1500 * np.sin(k * 3.1), .8) * np.sin(np.pi * T(.3) / .3) ** .8, 0, 1), (gotas(.3, 5), .03, .4)),
 'ataque_viento': lambda: corte(.26, 1300, 4600, .35),
 'ataque_tierra': lambda: mezcla((corte(.12, 500, 1300, .7), 0, .4), (golpe(210, 62, .24, .03), .05, 1), (ruido(.16, lambda k: 900 * .3 ** k, .9) * env(T(.16), .001, .04), .05, .8)),
 'ataque_tiempo': lambda: mezcla((corte(.13, 2400, 6000, .5), 0, .7), (campana(2637, .3, 2, 1), .02, .3), (campana(3520, .25, 2, .8), .07, .18)),
 'nova_agua': lambda: cola(mezcla((ruido(.9, lambda k: 420 + 1700 * np.exp(-k * 3), 1) * env(T(.9), .05, .28), 0, 1), (golpe(120, 44, .5), 0, .7), (gotas(.7, 16), .15, .4)), .6, .3),
 'nova_viento': lambda: cola(mezcla((corte(.8, 500, 3200, .6), 0, 1), (corte(.6, 1800, 700, .4), .1, .5)), .5, .3),
 'nova_tierra': lambda: cola(mezcla((golpe(110, 30, .8, .08), 0, 1), (piedras(.8, 26), .03, .8), (ruido(.6, lambda k: 700 * .3 ** k, 1.1) * env(T(.6), .004, .16), 0, .8)), .5, .25),
 'nova_tiempo': lambda: cola(mezcla((acorde([nota(k) for k in (12, 7, 4, 0)], .8, .04, i=1.2), 0, .7), (corte(.6, 4800, 500, .7), 0, .4)), .7, .4, 6000),
 'golpe_agua': lambda: mezcla((golpe(170, 60, .25), 0, .6), (ruido(.6, lambda k: 600 + 1800 * k, .9) * env(T(.6), .04, .17), 0, 1), (gotas(.5, 12), .15, .4)),
 'golpe_viento': lambda: mezcla((ruido(.7, lambda k: 900 + 700 * np.sin(k * 14), .45) * np.sin(np.pi * T(.7) / .7), 0, 1), (golpe(140, 70, .2), 0, .3)),
 'golpe_tierra': lambda: mezcla((golpe(150, 38, .5, .05), 0, 1), (piedras(.5, 16), .01, .8)),
 'golpe_tiempo': lambda: cola(mezcla((ruido(.3, lambda k: 5200 * .12 ** (1 - k), .7) * (T(.3) / .3) ** 2, 0, .5), (campana(1568, .5, 2.76, 2), .27, .5), (cristal(.4, 5, 2600), .27, .35)), .4, .3, 6000),
 'especial_agua': lambda: cola(mezcla((ruido(3, lambda k: 260 + 900 * k, 1.1) * env(T(3), .7, 1.4), 0, 1), *[(ruido(.95, lambda k: 400 + 1900 * np.sin(k * 3.1), .8) * np.sin(np.pi * T(.95) / .95), .5 + i * .4, .8) for i in range(4)], (golpe(100, 26, 1.4, .2), 2.2, 1.2), (gotas(1, 40), 2.25, .5)), 1.1, .35),
 'especial_viento': lambda: cola(mezcla((ruido(2.5, lambda k: 380 + 900 * k + 260 * np.sin(k * 40), .5) * np.minimum(1, T(2.5) / .8), 0, 1), (ruido(2.4, lambda k: 1300 + 1500 * k, .3) * (T(2.4) / 2.4) ** 1.5, 0, .5), (golpe(120, 30, 1.2, .15), 2.35, 1.1), (corte(.9, 400, 4200, .9), 2.33, .9)), 1, .35),
 'especial_tierra': lambda: cola(mezcla(*[(mezcla((golpe(120, 28, .9, .1), 0, 1), (piedras(.8, 30), .02, .7), (ruido(.5, lambda k: 900 * .25 ** k, 1.2) * env(T(.5), .002, .14), 0, .8)), t, g) for t, g in ((.5, .8), (1.1, .95), (2.15, 1.6))], (oscuro(2.5, 42), 0, .35)), 1, .3),
 'especial_tiempo': lambda: cola(mezcla((corte(.6, 5200, 160, .8), 0, .8), *[(campana(2350 if i % 2 else 1850, .1, 2.9, 2), .1 + i * .2, .35) for i in range(12)], *[(mezcla((corte(.13, 2400, 7000, .5), 0, .7), (campana(nota(7 + i * 2), .35, 2, 1), .03, .4)), .55 + i * .17, .8) for i in range(10)], (golpe(130, 26, 1.4, .2), 2.5, 1.2), (cristal(1.2, 26, 1900), 2.5, .8), (acorde([nota(k) for k in (0, 7, 12, 16, 24)], 1.3, .02, i=1.4), 2.52, .5)), 1.2, .4, 6000),
 'nova_fuego': lambda: cola(mezcla((fuego(.9, 380), 0, 1), (golpe(120, 42, .6), 0, .9)), .5, .25),
 'nova_hielo': lambda: cola(mezcla((ruido(.6, lambda k: 5200 * .3 ** k, .9) * env(T(.6), .01, .16), 0, .7), (cristal(.8, 14), .02, .6), (golpe(170, 60, .4), 0, .5)), .7, .3, 6000),
 'nova_luz': lambda: cola(acorde([784, 988, 1175, 1568], .8, .03), .8, .4, 6000),
 'nova_oscuridad': lambda: cola(mezcla((oscuro(.9, 60), 0, 1), (ruido(.7, lambda k: 900 * .25 ** k, .9) * env(T(.7), .02, .2), 0, .7)), .7, .3),
 'nova_rayo': lambda: cola(mezcla((chispa(.12, 34), 0, .8), (trueno(.55), .02, 1), (tono(T(.3), 160 + 1500 * np.exp(-T(.3) * 16), (1, .7, .5, .4)) * env(T(.3), .002, .07), 0, .45), (chispa(.4, 46), .1, .5)), .35, .22),
 'golpe_fuego': lambda: cola(mezcla((ruido(.2, lambda k: 2400 * .3 ** k, .7) * T(.2) / .2, 0, .4), (fuego(.8, 300), .18, 1), (golpe(140, 36, .6), .18, 1)), .5, .25),
 'golpe_luz': lambda: cola(mezcla((campana(1175, .5, 2, 2), 0, .5), (campana(1760, .5, 2, 1.5), .02, .35), (golpe(260, 90, .25), 0, .5)), .5, .35, 6000),
 'golpe_oscuridad': lambda: mezcla((ruido(.45, lambda k: 1700 * .2 ** k, .8) * env(T(.45), .004, .1), 0, .8), (oscuro(.45, 95), 0, .6)),
 'golpe_rayo': lambda: cola(trueno(.7), .6, .3),
 'golpe_hielo': lambda: cristal(.4, 7),
 'estallido': lambda: mezcla((ruido(.3, lambda k: 1500 * .2 ** k, 1.1) * env(T(.3), .002, .07), 0, 1), (golpe(160, 55, .25), 0, .7)),
 'cadena': lambda: mezcla((chispa(.42, 60), 0, .9), (tono(T(.4), 900 + 700 * np.sign(np.sin(T(.4) * 190)) * np.exp(-T(.4) * 6), (1, .6, .5, .4)) * env(T(.4), .002, .1), 0, .35), (golpe(190, 70, .2), 0, .4)),
 'haz': lambda: cola(mezcla((corte(.5, 420, 5200, .8), 0, .75), (golpe(210, 58, .45, .06), .05, .8), *[(tono(T(.95), fr * (1 + .004 * np.sin(T(.95) * 34 + i)), (1, .32, .12), .35, 1, .5) * np.minimum(1, T(.95) / .09) * np.exp(-np.maximum(0, T(.95) - .2) / .24), .04, .2) for i, fr in enumerate((523.3, 525.6, 659.3, 784, 1046.5))], (ruido(.8, lambda k: 6400 * .55 ** k, .5) * env(T(.8), .05, .2), .05, .22), (cristal(.8, 12, 3000), .1, .2)), 1.1, .42, 7000),
 'ventisca': lambda: ruido(.8, lambda k: 1500 + 900 * np.sin(k * 6.3), .6) * np.sin(np.pi * T(.8) / .8) ** 1.4,
 'llamas': lambda: mezcla((fuego(.7, 240) * np.sin(np.pi * T(.7) / .7), 0, 1), (oscuro(.6, 55), 0, .35)),
 'golpe': lambda: mezcla((ruido(.09, lambda k: 1900 * .3 ** k, .9) * env(T(.09), .001, .02), 0, .8), (golpe(210, 90, .1, .02), 0, .8)),
 'critico': lambda: mezcla((ruido(.16, lambda k: 3600 * .25 ** k, 1) * env(T(.16), .001, .035), 0, 1), (golpe(260, 70, .2, .03), 0, .9), (campana(1900, .2, 2.7, 2), 0, .25)),
 'muerte': lambda: mezcla((tono(T(.2), 520 * np.exp(-T(.2) * 9) + 90, (1, .4, .2)) * env(T(.2), .002, .06), 0, .6), (ruido(.24, lambda k: 1300 * .4 ** k, .9) * env(T(.24), .002, .06), 0, .7)),
 'especial_fuego': lambda: cola(mezcla((corte(.35, 200, 2200, 1), 0, .5), (fuego(2.4, 320), .15, 1), (golpe(120, 30, 1.4, .2), .15, 1), *[(fuego(.9, 260), .4 + i * .28, .7) for i in range(5)], *[(golpe(110, 34, .5), .4 + i * .28, .7) for i in range(5)]), 1, .3),
 'especial_hielo': lambda: cola(mezcla((ruido(.5, lambda k: 5200 * .12 ** k, .8) * env(T(.5), .004, .16), 0, .7), (cristal(.6, 12, 1700), .08, .35), *[(corte(.2, 1500 + i * 260, 8200, .7), .28 + i * .16, .6) for i in range(7)], *[(campana(1500 + i * 170, .4, 2.76, 1.6), .33 + i * .16, .2) for i in range(7)], (golpe(150, 30, .9, .1), 1.72, 1), (cristal(.5, 9, 1500), 1.72, .5), (chispa(.3, 26), 1.84, .35), (cristal(1.7, 60, 2500), 2.15, 1), (golpe(190, 34, 1, .12), 2.15, 1), (ruido(1.2, lambda k: 7200 * .2 ** k, 1.1) * env(T(1.2), .002, .28), 2.15, 1)), 1.2, .4, 6500),
 'especial_luz': lambda: cola(mezcla((acorde([392, 523, 659, 784, 1047, 1319], 1.5, .07, i=1.2), .05, .5), (corte(.5, 260, 3200, .8), .42, .7), (golpe(170, 60, .5, .08), .54, .6), (campana(2093, .5, 2, 1.4), .52, .3), *[(corte(.2, R.uniform(900, 1500), R.uniform(6500, 9000), .7), 1.03 + i * .14, .62 + .13 * (i % 4 == 0)) for i in range(60)], *[(golpe(R.uniform(190, 240), 48, .22, .04), 1.13 + i * .14, .5 + .25 * (i % 4 == 0)) for i in range(59)], *[(campana([1568, 1760, 2093, 2349, 2637, 2349, 2093, 1760][(i + i // 16) % 8], .22, 2.76, 1.4), 1.13 + i * .14, .15) for i in range(59)], *[(acorde([392 * q, 587.3 * q, 784 * q], 1.9, .03, i=1.1), 1.2 + n * 1.68, .2 + .05 * n) for n, q in enumerate((1, 1.122, 1.26, 1.335, 1.498))], (golpe(130, 30, 1.4, .1), 9.55, 1.3), (ruido(1, lambda k: 3200 * .08 ** k, 1.2) * env(T(1), .003, .25), 9.55, .9), (acorde([523, 784, 1047, 1568, 2093], 1.4, .02, i=1.8), 9.55, .6), (cristal(1.1, 26, 3200), 9.98, .22)), 1.3, .42, 6500),
 'embestida_tiempo': lambda: cola(mezcla((acorde([392, 523, 659, 784, 1047, 1319], 1.5, .07, i=1.2), .05, .5), (corte(.5, 260, 3200, .8), .42, .7), (golpe(170, 60, .5, .08), .54, .6), (campana(2093, .5, 2, 1.4), .52, .3), *[(corte(.2, R.uniform(900, 1500), R.uniform(6500, 9000), .7), 1.03 + i * .118, .75) for i in range(20)], *[(golpe(R.uniform(190, 240), 48, .22, .04), 1.135 + i * .118, .75) for i in range(19)], *[(campana(1568 + (i % 4) * 262, .22, 2.76, 1.4), 1.135 + i * .118, .14) for i in range(19)], (golpe(130, 30, 1.4, .1), 3.55, 1.3), (ruido(1, lambda k: 3200 * .08 ** k, 1.2) * env(T(1), .003, .25), 3.55, .9), (acorde([523, 784, 1047, 1568, 2093], 1.4, .02, i=1.8), 3.55, .6), (cristal(1.1, 26, 3200), 3.98, .22)), 1.3, .42, 6500),
 'especial_oscuridad': lambda: cola(mezcla((oscuro(1.5, 46), 0, .8), *[(golpe(92, 34, .3, .05), t, g) for t, g in ((.08, .7), (.28, .5), (.56, .8), (.74, .6), (.96, .9), (1.1, .7))], (ruido(1.36, lambda k: 260 + 2600 * k ** 2, .7) * (T(1.36) / 1.36) ** 2.2, 0, .8), (tono(T(1.36), 110 * 2 ** (T(1.36) / 1.36 * 1.2) * (1 + .02 * np.sin(T(1.36) * 40)), (1, .5, .35, .2)) * (T(1.36) / 1.36) ** 1.6, 0, .3), (golpe(150, 26, 1.5, .16), 1.37, 1.5), (oscuro(1.3, 74), 1.37, 1.1), (ruido(1.1, lambda k: 2600 * .1 ** k, 1.2) * env(T(1.1), .003, .26), 1.37, 1), *[(corte(.26, 2600, 500, .7), 1.42 + i * .09, .5) for i in range(4)]), 1.2, .42),
 'especial_rayo': lambda: cola(mezcla(*[(trueno(.75), .3 + i * .185, R.uniform(.55, .8)) for i in range(9)], *[(ruido(.05, 2700, 1) * env(T(.05), .001, .012), .05 + i * .05, .3) for i in range(50)], (sat(tono(T(1.75), 60 + 340 * (T(1.75) / 1.75) ** 2, (1, .6, .45, .35, .25)) * (T(1.75) / 1.75) ** 1.4, 1.5), .4, .4), (chispa(1.8, 170), .3, .35), (trueno(1.6), 2.15, 1.7), (trueno(1.3), 2.24, 1.1), (golpe(110, 26, 1.7, .16), 2.15, 1.5)), 1.2, .34),
 'vineta': lambda: cola(mezcla((corte(.32, 300, 5200, .9), 0, .8), (golpe(170, 40, .7, .06), .27, 1), (acorde([293.7, 440, 587.3, 880], .8, i=3), .27, .35)), .8, .4),
 'listo': lambda: cola(acorde([nota(k) for k in (0, 4, 7, 12, 16, 19)], .6, .055, i=1.2), .8, .45, 6500),
 'dash': lambda: corte(.24, 600, 3400, .8),
 'herido': lambda: sat(mezcla((golpe(300, 80, .22, .04), 0, 1), (ruido(.16, lambda k: 1100 * .4 ** k, .8) * env(T(.16), .001, .04), 0, .7)), 1.6),
 'herido_grave': lambda: cola(sat(mezcla((golpe(240, 45, .5, .07), 0, 1), (ruido(.4, lambda k: 1500 * .2 ** k, 1) * env(T(.4), .001, .09), 0, .9)), 2), .4, .25),
 'derrota': lambda: cola(mezcla(*[(tono(T(.9), nota(k), (1, .5, .3, .15)) * env(T(.9), .01, .3), i * .24, .5) for i, k in enumerate((-5, -9, -10, -17))], (golpe(110, 32, 1), .72, .9)), 1.2, .4),
 'nivel': lambda: cola(acorde([nota(k) for k in (0, 4, 7, 12)], .7, .07, i=1.4), .7, .4, 6000),
 'carta': lambda: cola(mezcla((campana(nota(7), .4, 2, 1.4), 0, .6), (campana(nota(14), .5, 2, 1.2), .06, .5), (corte(.12, 1500, 5000, .7), 0, .3)), .4, .3, 6000),
 'exp': lambda: campana(nota(19), .12, 2, .7),
 'moneda': lambda: mezcla((campana(1976, .08, 3.4, .8), 0, .7), (campana(2637, .3, 3.4, .8), .06, .7)),
 'pocion': lambda: cola(mezcla(*[(tono(T(.12), 380 + 900 * T(.12) / .12 + i * 90) * env(T(.12), .01, .04), i * .06, .6) for i in range(4)], (campana(nota(12), .5, 2, .8), .24, .4)), .4, .3),
 'equipo': lambda: cola(mezcla((campana(820, .3, 2.76, 3), 0, .6), (campana(1240, .35, 2.76, 2.5), .07, .5), (ruido(.08, 3000, .8) * env(T(.08), .001, .02), 0, .5)), .3, .25),
 'equipo_raro': lambda: cola(mezcla((acorde([nota(k) for k in (0, 7, 12, 16, 19, 24)], .9, .06, i=1.6), 0, .8), (cristal(.8, 10, 2600), .3, .3)), 1, .5, 6500),
 'jefe': lambda: cola(sat(mezcla(*[(tono(T(.75), f * (1 + .01 * np.sin(T(.75) * 34)), (1, .7, .6, .5, .35, .25)) * env(T(.75), .04, .35), i * .55, .5) for i, f in enumerate((73.4, 69.3)) ], *[(golpe(90, 34, .7, .08), i * .55, .9) for i in range(2)]), 1.7), 1.1, .4),
 'jefe_muere': lambda: cola(mezcla((trueno(1), 0, .8), (golpe(130, 28, 1.3, .2), 0, 1), (fuego(1.3, 340), .1, .7), (acorde([nota(k) for k in (-12, -5, 0, 4, 7)], 1.4, .04, i=1.8), .35, .4)), 1.1, .4),
 # Metal, Flora y Astral
 'ataque_metal': lambda: mezcla((tono(T(.2), 900 * np.exp(-T(.2) * 16) + 90, (1, .6, .4, .25)) * env(T(.2), .002, .05), 0, 1), (campana(1480, .22, 1.41, 3), .01, .3), (chispa(.12, 9), 0, .35)),
 'ataque_flora': lambda: mezcla((corte(.28, 900, 3400, .8), 0, .9), (ruido(.24, lambda k: 5200 * .5 ** k, .4) * env(T(.24), .02, .06), .04, .5), (campana(1976, .3, 2, .8), .05, .14)),
 'ataque_astral': lambda: cola(mezcla((campana(1397, .3, 2.76, 1.6), 0, .5), (campana(2093, .28, 2, 1), .04, .35), (tono(T(.22), 420 * np.exp(-T(.22) * 9) + 60, (1, .4)) * env(T(.22), .003, .06), 0, .7)), .4, .3, 6000),
 'nova_metal': lambda: cola(mezcla((corte(.4, 700, 4200, .5), 0, .7), *[(campana(R.uniform(900, 2300), .4, 1.41, 3), .02 + i * .03, .4) for i in range(7)], (golpe(160, 55, .4), 0, .7)), .5, .3),
 'nova_flora': lambda: cola(mezcla((corte(.6, 700, 3600, .7), 0, .9), (corte(.4, 2600, 5200, .5), .08, .5), (acorde([nota(k) for k in (0, 4, 7, 12)], .8, .05, i=.8), .05, .35)), .5, .3, 6000),
 'nova_astral': lambda: cola(mezcla((ruido(.4, lambda k: 5200 * .1 ** (1 - k), .7) * (T(.4) / .4) ** 2, 0, .7), (golpe(140, 26, 1, .16), .36, 1.2), (cristal(.7, 8, 2300), .36, .5)), .8, .4, 6000),
 'golpe_metal': lambda: cola(mezcla((golpe(210, 52, .4, .04), 0, 1), (campana(520, .5, 1.41, 4), 0, .6), (campana(1130, .4, 2.32, 3), .01, .4), (piedras(.4, 9), .02, .4)), .4, .25),
 'golpe_flora': lambda: mezcla((golpe(190, 70, .16, .02), .02, 1), (ruido(.09, lambda k: 2600 * .3 ** k, .8) * env(T(.09), .001, .02), 0, .9), (ruido(.09, lambda k: 1800 * .3 ** k, .8) * env(T(.09), .001, .02), .07, .8), (corte(.3, 1800, 700, .7), .08, .5)),
 'golpe_astral': lambda: cola(mezcla((corte(.22, 6500, 900, .5), 0, .5), (golpe(170, 34, .6, .07), .18, 1.1), (campana(1760, .5, 2.76, 2), .18, .4), (cristal(.4, 6, 2800), .2, .4)), .5, .35, 6000),
 'latigo': lambda: mezcla((corte(.2, 600, 5200, .6), 0, .9), (ruido(.05, 4200, 1.1) * env(T(.05), .001, .012), .17, 1.2), (corte(.3, 1500, 500, .8), .2, .45), (golpe(150, 70, .15), .18, .4)),
 'iman': lambda: cola(mezcla((tono(T(1.1), 70 + 120 * (T(1.1) / 1.1) ** 2, (1, .6, .45, .3), .6, .5, .6) * np.sin(np.pi * T(1.1) / 1.15) ** .7, 0, 1), (ruido(1.1, lambda k: 500 + 3600 * k * k, .5) * (T(1.1) / 1.1) ** 2, 0, .6), *[(campana(R.uniform(1200, 2600), .18, 1.41, 3), .3 + i * .09, .25) for i in range(8)]), .3, .2),
 'agujero': lambda: cola(mezcla((oscuro(1.2, 46), 0, 1), (ruido(1.15, lambda k: 300 + 2800 * k ** 3, .4) * (T(1.15) / 1.15) ** 1.6, 0, .8), (campana(1865, .5, 2.76, 1.4), 0, .2)), .5, .3),
 'especial_metal': lambda: cola(mezcla((tono(T(2.3), 48 + 190 * (T(2.3) / 2.3) ** 2, (1, .7, .5, .35, .2), .8, .5, .8) * np.minimum(1, T(2.3) / .6), 0, .8), (ruido(2.3, lambda k: 400 + 4600 * k * k, .5) * (T(2.3) / 2.3) ** 1.5, 0, .7), *[(mezcla((campana(R.uniform(500, 1900), .3, 1.41, 4), 0, .6), (golpe(260, 110, .12), 0, .5)), .2 + 2 * R.random() ** .6, .35) for _ in range(28)], (golpe(150, 26, 1.6, .16), 2.3, 1.6), (campana(180, 1.6, 1.41, 5), 2.3, .7), (piedras(1.2, 40), 2.32, .8), (trueno(1.2), 2.3, .7)), 1, .35),
 'especial_flora': lambda: cola(mezcla(*[(mezcla((golpe(150, 44, .4, .05), 0, 1), (ruido(.3, lambda k: 1700 * .3 ** k, 1) * env(T(.3), .002, .07), 0, .8), (corte(.35, 500, 2400, .7), 0, .5)), .3 + i * .3, .5 + i * .06) for i in range(6)], (ruido(2.3, lambda k: 900 + 1500 * k + 300 * np.sin(k * 30), .6) * (T(2.3) / 2.3), 0, .4), (acorde([nota(k) for k in (0, 4, 7, 12, 16, 19, 24)], 1.8, .07, i=1), 1.75, .6), (golpe(130, 30, 1.2, .14), 2.25, 1.3), (corte(1, 500, 4600, .9), 2.23, .9)), 1, .35, 6000),
 'especial_astral': lambda: cola(mezcla((oscuro(2.9, 40), 0, 1), (ruido(2.7, lambda k: 200 + 5200 * k ** 3, .5) * (T(2.7) / 2.7) ** 1.8, 0, .8), *[(campana(nota(R.choice([0, 3, 7, 10, 12, 15, 19])) * (1 + i % 2), .7, 2.76, 1.4), .15 + i * .17, .28) for i in range(14)], (golpe(160, 22, 2, .22), 2.82, 1.8), (cristal(1.4, 18, 2200), 2.84, .7), (corte(1.4, 5200, 200, 1), 2.82, .9), (acorde([262, 392, 523, 784, 1047], 2, .03, i=1.4), 2.84, .5)), 1.2, .4, 6000),
 'escudo': lambda: cola(mezcla((corte(.5, 300, 3600, .6), 0, .5), (acorde([nota(k) for k in (0, 7, 12, 19, 24)], .9, .045, i=1.1), .05, .7), (tono(T(.9), 150, (1, .4, .3), .8, .5, .4) * env(T(.9), .08, .3), 0, .35)), .8, .4, 6000),
 'escudo_golpe': lambda: cola(mezcla((campana(1180, .28, 2.4, 2.2), 0, .7), (golpe(260, 120, .16, .03), 0, .6), (corte(.12, 4200, 1500, .6), 0, .3)), .3, .3, 6000),
 'tiempo': lambda: cola(mezcla((corte(1.1, 5200, 180, .8), 0, .8), (golpe(120, 30, 1.6, .3), .1, .9), (tono(T(1.8), 60 + 620 * np.exp(-T(1.8) * 2.4), (1, .5, .3)) * env(T(1.8), .02, .6), 0, .4), *[(campana(2350 if i % 2 else 1850, .1, 2.9, 2), t, .55) for i, t in enumerate((.35, .55, .8, 1.12, 1.52, 2.02, 2.65))]), 1.2, .42, 6500),
 'tiempo_fin': lambda: cola(mezcla((corte(.7, 220, 5600, .8), 0, .8), (campana(2350, .12, 2.9, 2), .5, .5), (golpe(180, 60, .4), .55, .6)), .5, .35),
 'boton': lambda: mezcla((campana(1318, .07, 2, .8), 0, .6), (ruido(.03, 3500, .6) * env(T(.03), .001, .008), 0, .5)),
}
if __name__ == '__main__':
    only = sys.argv[2:]
    for n, f in S.items():
        if only and n not in only: continue
        x = f(); x = x - x.mean(); m = max(3, int(SR * .003)); x[-min(len(x), SR // 40):] *= np.linspace(1, 0, min(len(x), SR // 40)); x[:m] *= np.linspace(0, 1, m)
        c = np.abs(x) > np.abs(x).max() * .004; x = x[:len(x) - np.argmax(c[::-1])]; x = np.tanh(x / np.abs(x).max() * 1.25) / np.tanh(1.25) * .85
        with wave.open(f'{sys.argv[1]}/{n}.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
    print(len(S), 'sonidos')
