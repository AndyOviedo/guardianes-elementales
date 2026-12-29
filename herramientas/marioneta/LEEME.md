# Marioneta de sprites (Rayo)

Genera caminar, disparar en marcha, quieto y recarga a partir de `prueba_ataque_02.png` y `prueba_especial.png`,
articulando muslos y pantorrillas. Los puntos de corte están medidos para Rayo: cada personaje necesita los suyos.

Desde esta carpeta (necesita Pillow, numpy y scipy): `python scripts/diag.py ../..`. El resultado queda en `at3/`.

## Fuego, Hielo, Luz y Oscuridad

Salen de sus hojas `prueba_*_01` y `prueba_*_02` con estos scripts (necesitan Pillow, numpy y scipy en `pylib/`):

- `m.py`: lienzo y operaciones de recorte. `src.py`: qué celda de la hoja es cada pose.
- `datos.py`: cortes de piernas de cada personaje. `gen.py`: monta todas las tiras.
- `retrato.py`: retrato del menú y viñeta del especial.

`python scripts/gen.py RUTA_DEL_PROYECTO fuego --guardar`. Sin `--guardar` deja solo una muestra en `h/`.

## Agua, Viento, Tierra y Tiempo

`src4.py` dice qué celda de cada hoja es cada pose y `gen4.py` monta las tiras con las mismas operaciones de `m.py`.
Las hojas originales no están en el repositorio.

### Movimiento fluido de Tiempo

`tiempo.py` monta sus animaciones con dibujos intermedios que calcula RIFE (licencia MIT) en este equipo, sin subir nada:

1. `python -I scripts/tiempo.py PROYECTO tiempo pedir` deja en `rife/in` las parejas de dibujos.
2. `mid.py rife/l.json` calcula los intermedios. Necesita `rife-ncnn-vulkan-python-tntwise` y el modelo `rife-v4.26` de github.com/TNTwise/rife-ncnn-vulkan.
3. `python -I scripts/tiempo.py PROYECTO tiempo montar` guarda las tiras y `sprite.json`.

La grieta, la capucha y las piernas se componen por capas, porque ahí los intermedios salen borrosos.

### Movimiento fluido de los demás

- `fluido.py PROYECTO personaje pedir|montar`: 16 pasos al caminar e intermedios de RIFE en el resto. Los que salen manchados se cambian por un fundido (`clean`). Rehace las tiras de `gen.py` y `gen4.py`; Rayo solo cambia daño y caída, a partir de sus tiras originales.
- `lanzar.py PROYECTO personaje --guardar`: el gesto de lanzar la bomba, y en `sprite.json` dónde está la mano en cada cuadro.
- `formas.py PROYECTO tierra|oscuridad pedir|montar --guardar`: golpe al suelo de Tierra y pose agotada de Oscuridad.
- `demonio.py PROYECTO pedir|montar`: forma demonio de Oscuridad, a partir de sus láminas.

Orden: `fluido.py` y después los otros dos, porque todos escriben en `sprite.json`.
