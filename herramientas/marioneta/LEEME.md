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
