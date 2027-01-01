"""Lluvia y viento en bucle, y un trueno. python -I clima.py <librerías> <carpeta de efectos>"""
import sys, wave
sys.path.insert(0, sys.argv[1])
import numpy as np
from scipy.signal import butter, sosfilt
R = np.random.default_rng(7); S = 24000
band = lambda x, a, b: sosfilt(butter(2, [a, b], 'band', fs=S, output='sos'), x)
def bucle(x, n, f=S): k = np.linspace(0, np.pi / 2, f); y = x[f:f + n].copy(); y[-f:] = x[n:n + f] * np.cos(k) + x[:f] * np.sin(k); return y
def guarda(n, x, top): x = x / np.abs(x).max() * top; w = wave.open(f'{sys.argv[2]}/{n}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(S); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
N = 7 * S; L = N + 2 * S
z = R.standard_normal(L); drops = np.zeros(L)
for i in R.integers(0, L - 900, 1500): f = R.uniform(900, 4200); t = np.arange(700) / S; drops[i:i + 700] += np.sin(tau * f * t * (1 + 5 * t)) * np.exp(-t * R.uniform(140, 380)) * R.uniform(.1, 1) ** 2 if (tau := 2 * np.pi) else 0
guarda('lluvia', bucle(band(z, 500, 6500) * .5 + band(z, 120, 500) * .5 + band(drops, 700, 8000) * .55, N), .6)
# Cada vaivén del viento dura una fracción exacta del bucle: así no se nota dónde empieza.
t = np.arange(L) / S; w = 0
for a, b, n, ph in ((140, 420, 1, 0), (320, 760, 2, 1.3), (700, 1300, 3, 2.6), (1400, 2600, 2, 4)): w = w + band(R.standard_normal(L), a, b) * (.45 + .55 * np.sin(2 * np.pi * n * t / 7 + ph)) ** 2 * (700 / (a + 500))
guarda('viento', bucle(w, N), .7)
n = int(3.4 * S); t = np.arange(n) / S; r = R.standard_normal(n)
roll = sum(np.exp(-((t - c) / s) ** 2) * g for c, s, g in ((.12, .1, 1), (.5, .25, .7), (1.05, .3, .5), (1.7, .5, .3)))
x = band(r, 35, 160) * roll * 3 + band(r, 160, 700) * roll * np.exp(-t * 1.4) + band(r, 900, 5000) * np.exp(-((t - .05) / .05) ** 2) * .5
guarda('trueno', np.tanh(x * 1.3) * np.minimum(1, (3.4 - t) / .6), .9)
