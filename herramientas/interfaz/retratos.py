"""Retrato nítido de cada vecino para los diálogos, a partir de su dibujo del mapa."""
import os, glob, re
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from frente import subir
def uno(f):
    n = os.path.basename(f); o = subir(Image.open(f), 560); o.save('assets/historia/retratos/' + n, quality=86, method=5); return n
if __name__ == '__main__':
    looks = set(re.findall(r"look: '(\w+)'", ''.join(open(f, encoding='utf8').read() for f in glob.glob('src/story/*.ts'))))
    fs = [f'assets/historia/habitantes/{l}.webp' for l in sorted(looks)]; fs = [f for f in fs if os.path.exists(f)]
    os.makedirs('assets/historia/retratos', exist_ok=True)
    with ProcessPoolExecutor(4) as p: print(len(list(p.map(uno, fs))), 'retratos de', len(looks))
