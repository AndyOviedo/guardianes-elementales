# Dónde poner los recursos

**Ahora hay sprites provisionales** en estas carpetas, sacados de la web. Para cambiar uno, pon el tuyo
encima con el mismo nombre. De quién es cada uno y qué permite su licencia está en `CREDITOS.md`.

Deja cada archivo en su carpeta con el nombre indicado. El juego lo detecta solo; si falta,
usa una figura provisional. Formatos: `.png` (recomendado, con fondo transparente), `.webp` o `.jpg`.
Nombres en minúsculas, sin tildes ni espacios.

## Personajes, monstruos y jefes

| Carpeta | Contenido |
|---|---|
| `personajes/fuego`, `hielo`, `luz`, `oscuridad`, `rayo`, `agua`, `viento`, `tierra`, `tiempo`, `metal`, `flora`, `astral` | Un personaje por carpeta. `especial_b.webp`, si existe, es otro dibujo para la viñeta: cada vez sale uno al azar en el aviso |
| `monstruos/limo`, `murcielago`, `esqueleto`, `lobo`, `golem` | Un monstruo por carpeta, con `caminar` y `morir` |
| `monstruos/seta`, `viento`, `agua`, `tronco`, `fuego`, `fantasma`, `arana`, `mimico`, `zombi` | Una sola imagen, `hoja.webp`, con todos los dibujos. `sprite.json` dice qué cuadros usa cada animación |
| `jefes/<nombre>` | Igual, con `hoja.webp`: 10 jefes normales y 9 de dominio. La lista está en `src/data/enemies.ts` (`BOSSES` y `LORDS`). Cada uno se descarga cuando se acerca su turno |

Archivos dentro de cada carpeta (todos opcionales):

| Archivo | Uso |
|---|---|
| `caminar.png` | Movimiento. Es el más importante: si falta otro, se usa este |
| `quieto.png` | Personaje parado |
| `caminar_abajo.png`, `caminar_arriba.png` | De frente y de espalda (personajes). Si faltan, usa `caminar.png` |
| `caminar_izquierda.png` | Opcional: dibujo propio hacia la izquierda. Si falta, voltea `caminar.png` |
| `atacar.png` | Al atacar (personajes). El primer cuadro es el golpe o el fogonazo; el último, el reposo, solo se ve al dejar de atacar |
| `atacar_caminando.png` | Opcional: al atacar en marcha (personajes) |
| `piernas.png` | Opcional: solo las piernas andando, para atacar en marcha por capas (ver `capas`) |
| `dash.png` | Opcional: durante el dash (personajes) |
| `recargar.png` | Opcional: tras un rato quieto y sin atacar (personajes) |
| `herido.png`, `herido_grave.png` | Al recibir un golpe, y si le quita el 20 % de la vida o más (personajes) |
| `habilidad.png` | Lo que hace durante el ataque especial (personajes). Si falta, usa `atacar.png` |
| `invocar.png` | Luz alza la lanza al empezar su especial. Si falta, usa `habilidad.png` |
| `morir.png` | Al caer |
| `seleccion.jpg` | Ilustración vertical (3:4, por ejemplo 864 × 1152) de la selección de personaje y de su ficha. Si falta, usa el retrato |
| `retrato.png` | Imagen pequeña de la pantalla de equipo (personajes) |
| `especial.png` | Viñeta del ataque especial (personajes). Puede ser `especial.gif` o `.webp` animado, de 1,5 s. Si falta, usa el retrato |

`quieto`, `atacar`, `atacar_caminando`, `piernas`, `dash`, `recargar`, `herido`, `herido_grave` y `morir` también admiten direcciones: `_abajo`, `_arriba` e `_izquierda`
(por ejemplo `morir_arriba.png`). Sin sufijo es la derecha, y es la que se usa si falta otra.

**Diagonales (opcional):** `_abajo_derecha`, `_abajo_izquierda`, `_arriba_derecha` y `_arriba_izquierda`.
Se activan al existir `caminar_abajo_derecha`; una diagonal a la izquierda que falte
usa la de la derecha volteada, y si tampoco existe, el perfil.

**Cómo debe ser la tira:** los cuadros en fila, de izquierda a derecha, mirando a la **derecha**
(el juego la voltea para la izquierda). Por defecto cada cuadro es cuadrado: una tira de
6 cuadros de 128 px mide 768 × 128.

Si tus cuadros no son cuadrados o están en cuadrícula, añade un `sprite.json` en la carpeta.
Con `"tamano": { "atacar": 1.06 }` agrandas o achicas una animación para que el personaje mida igual en todas.
Vale para todas sus animaciones y todos los campos son opcionales:

```json
{ "ancho": 96, "alto": 128, "fps": 12, "escala": 1.2 }
```

`ancho` y `fps` también pueden ir por animación: `"fps": { "caminar": 18, "atacar": 6 }`.
Con `"golpe": 2`, cada ataque usa 2 cuadros de `atacar` (fogonazo y apuntar) y la tira puede traer
varios pares, que se van turnando. Así funciona Rayo.
Con `"pasos": 8`, `atacar_caminando` trae el ciclo de marcha de 8 cuadros dos veces: primero apuntando
y después con el fogonazo. Así las piernas no dependen del ritmo de disparo.

Con `"capas": true`, `atacar_caminando` es solo el torso, sin piernas, y el juego lo dibuja sobre `piernas`.
Así funcionan Fuego, Hielo, Luz y Oscuridad. Las tiras deben tener el mismo tamaño de cuadro y la cadera en el mismo sitio.
`"pie": 188` indica la fila del cuadro donde pisa.

`escala` agranda el dibujo si el personaje se ve pequeño por tener mucho margen vacío.

**Pixel art o dibujo suave:** `estilo.json` tiene `{ "pixel": true }`, que deja los bordes nítidos. Si tus
sprites son ilustraciones en alta resolución, ponlo en `false`, o añade `"pixel": false` al `sprite.json`
de una carpeta.

## Otros que ya se usan

| Archivo | Uso |
|---|---|
| `efectos/proyectil_luz.png`, `_rayo`, `_hielo`, `_enemigo` | Proyectiles, apuntando a la derecha |
| `efectos/guadana3d_a_oscuridad` a `guadana3d_d_oscuridad` (`.webp`) | Danza de guadañas: la normal y la de cada evolución. 16 cuadros de 192 px, hechos con `herramientas/efectos/guadanas3d.py` |
| `objetos/exp.png`, `objetos/moneda.png` | Lo que sueltan los monstruos |
| `efectos/cofre3d_normal.webp`, `_raro`, `_epico`, `_legendario`, `_unico`, `_divino` | Cofre 3D de equipo de cada rango. Con `haz_cofre` (columna de luz) y `aro_cofre` (sello del suelo), que se tiñen del color del rango, salen de `herramientas/efectos/cofres3d.py` |
| `objetos/vida.webp`, `vida_mediana`, `vida_grande` | Pociones que sueltan los monstruos: curan el 8, 20 y 40 % |
| `interfaz/especial_<elemento>_vacia.webp` y `_llena.webp` | Barra del especial, 830 × 204. La llena se descubre dentro de la ventana medida en `BAR`, en `src/ui/charge.ts` |
| `interfaz/estadisticas.webp`, `interfaz/morral.webp` | Botones de la partida |
| `efectos/picos_hielo_a`, `_b` y `_c`, `trozo_hielo`, `onda_hielo` (`.webp`) | Cristales en 2.5D de Estallido glacial. Los genera `herramientas/efectos/hielo3d.py` |
| `efectos/onda_fuego`, `onda_rayo`, `meteorito_fuego`, `roca_fuego`, `brasas_fuego`, `brasas_oscuridad`, `esfera_rayo`, `coloso_rayo` (`.webp`) | Anillo ígneo, Meteoro, Sobrecarga, Tempestad final y suelo quemado, en 2.5D. Los genera `herramientas/efectos/elementos.py` |
| `efectos/daga_gigante_hielo`, `corte_hielo`, `marco_hielo`, `grietas_hielo` y `vidrio_hielo` (`.webp`) | Cero absoluto: dagas gigantes, tajos, escarcha de los bordes, grietas y trozos de la pantalla rota. Los genera `herramientas/efectos/cero.py`, que también escribe `src/render/vidrio.ts` |
| `efectos/bala_rayo.webp`, `bala_carga_rayo.webp` | Balas de Rayo en 3D, la normal y la roja del conjunto: 16 cuadros de 192 × 96. Las genera `herramientas/efectos/balas.py` |
| `efectos/ala_luz.webp`, `aura_luz.webp`, `estela_luz.webp`, `pluma3d_luz.webp` | Alas que se abren (10 cuadros de 320 × 448), aura, estela y plumas del especial de Luz. Las genera `herramientas/efectos/alas.py` |
| `efectos/tajo_cruz_hielo.webp`, `efectos/cruz_hielo.webp` | Diagonal animada del ataque de Hielo y X de su conjunto |
| `objetos/pocion.webp`, `iman.webp`, `bomba.webp` | Consumibles de la tienda y sus botones en la partida |
| `efectos/moneda3d`, `pocion3d_a`, `_b` y `_c`, `iman3d`, `bomba3d_<elemento>` (`.webp`) | Lo que cae al suelo, en 3D: 16 cuadros de 128 × 128. Los genera `herramientas/efectos/objetos3d.py` |
| `efectos/bombazo_<elemento>.webp` | Estallido de la bomba de cada elemento. Los genera el mismo programa |
| `efectos/escudo_<elemento>.webp` | Cúpula del escudo elemental: 16 cuadros de 256 × 256. La genera `herramientas/efectos/escudo.py` |
| `efectos/reloj.webp` | Esfera del tiempo lento, sin agujas (las dibuja el juego). La genera el mismo programa |
| `escenarios/<bioma>/suelo.webp` | Suelo de 1024 × 1024 que se repite sin cortes. Biomas: `pradera`, `bosque`, `pantano`, `nieve`, `volcan`, `ruinas`, `cristal` |
| `escenarios/<bioma>/adornos.webp` y `adornos.json` | Adornos del bioma y el recuadro de cada uno: x, y, ancho, alto. Cuáles cierran el paso o frenan se indica en `KINDS`, en `src/core/terrain.ts` |

## Efectos animados

Tiras de cuadros **cuadrados** en `efectos/`. `*` es el elemento: `fuego`, `hielo`, `luz`, `oscuridad`, `rayo`, `agua`, `viento`, `tierra`, `tiempo`, `metal`, `flora`, `astral`.
Si falta uno, el juego dibuja el efecto con formas.

| Archivo | Uso |
|---|---|
| `tajo_*.png` | Corte, hacia la derecha |
| `nova_*.png` | Onda alrededor del personaje |
| `golpe_*.png` | Meteoro, columna de luz, grieta o rayo que cae |
| `estallido_*.png` | Explosión de las balas |
| `zona_*.png` | Suelo ardiendo (en bucle) |
| `impacto_*.png` | Cada enemigo alcanzado por el especial |
| `circulo_*.png` | Círculo mágico bajo el personaje al lanzar el especial |
| `haz3d_luz`, `aro_luz`, `arco_rayo`, `trueno_rayo` | Rayo sagrado, relámpago en cadena y relámpagos que caen. No son cuadrados: su `ancho` está en `efectos/sprite.json` |
| `muerte.png`, `nivel.png` | Al caer un monstruo y al subir de nivel |

## Interfaz

| Archivo | Uso |
|---|---|
| `interfaz/botones/<elemento>.webp` y `<elemento>_lleno.webp` | Botón normal y principal, 344 × 144: los 166 px de cada lado quedan fijos y el centro se estira. Los genera `herramientas/interfaz/botones.py` a partir de las barras del especial |
| `interfaz/fondo.png` | Fondo de los menús, se repite |
| `interfaz/cartas/marco_<elemento>.webp` | Carta de mejora de cada elemento, 370 × 584. El nombre, el icono y el texto se colocan encima, así que conserva la posición de los huecos. Si falta, se usa una carta sencilla |
| `interfaz/vida_marco.webp`, `vida_relleno`, `exp_marco`, `exp_relleno` | Barras de vida y experiencia: el marco lleva el hueco transparente y el relleno se ve por debajo |
| `interfaz/dash.webp`, `morral.webp` | Botones de dash y de equipo en la partida |
| `interfaz/cartas/<id>.png` | Icono de cada carta. Mira los nombres en la carpeta |
| `interfaz/cartas/escudo_<elemento>.webp`, `tiempo.webp` | Icono del escudo elemental (ahora es un objeto) y carta de tiempo, 192 × 192 |

## Iconos de equipo

Uno por personaje, pieza y rango, cuadrados (168 × 168): `equipo/<elemento>/<pieza>_<rango>.webp`,
por ejemplo `equipo/fuego/arma_divino.webp`. También vale `.png`.

- **Piezas:** `arma`, `cabeza`, `torso`, `brazos`, `piernas` (la cintura), `zapatos`, `anillo`, `brazalete`
- **Rangos:** `normal`, `raro`, `epico`, `legendario`, `unico`, `divino`

Salen de las láminas de `laminas_originales/` con `herramientas/interfaz/recortar.py`. Las láminas no traen el
rango único de Rayo: es el épico con el fondo pasado a rojo. Para cambiarlo, pon tus archivos `_unico` encima.

## Sonido

Formatos: `.mp3`, `.ogg` o `.wav`.

- `sonido/efectos/`: para cambiar uno, pon el tuyo con el mismo nombre (sin importar la extensión) y borra el anterior.
- `sonido/musica/`: las canciones. `canciones.json` es el catálogo: título, momento en que suena (`uso`), ánimo, tempo,
  tono y duración. Para añadir una, deja el archivo y suma su línea con el mismo `id` que el nombre del archivo.

- `sonido/voces/<elemento>.wav`: lo que dice cada personaje al lanzar su especial.
- `sonido/voces/evolucion_<elemento>.wav`: lo que dice al evolucionar un ataque.
- `sonido/voces/agotada_oscuridad.wav`: lo que dice al perder la forma demonio.
- `sonido/voces/danza_oscuridad.wav`: lo que dice al lanzar la Danza de garras.

## Forma demonio de Oscuridad

Sale de las láminas `laminas_originales/Oscuridad_demonio_*` con `herramientas/marioneta/scripts/demonio.py`. En `personajes/oscuridad/`:
`demonio` (avanza), `demonio_ataque` (garras), `transformar` y `volver`, cada una de lado, `_abajo` y `_arriba`. Hacia la izquierda se voltea la de la derecha.
`especial_demonio.webp` es la viñeta de su golpe final, la Danza de garras.
Sus efectos son `efectos/garra_oscuridad` (400 px por cuadro), `esfera_oscuridad` (224), `coloso_oscuridad` (el estallido, 352) y `cupula_oscuridad_a/_b` y `cupula_nace_oscuridad_a/_b` (320 × 226; `a` es la mitad de atrás y `b` la de delante). La garra sale de tu lámina de seis poses con `herramientas/efectos/zarpazo.py`; las demás, con `danza3d.py`.

`uso` puede ser `menu`, `calma` (menú y derrota), `combate`, `jefe`, `victoria` (récord nuevo) o el elemento de un
personaje, cuya canción abre sus partidas.

## Portada (`interfaz/menu/`)

- `fondo`, `marco`, `boton` y `boton_lleno`: salen de las láminas con `herramientas/menu/recortar.py`.
- `<personaje>.webp`: ilustración, con `<personaje>_mapa.webp` (qué se mueve y cuánto). Las dos, `vivos.json` y `logo.webp` salen de `herramientas/menu/vivos.py`; la animación está en `src/ui/living.ts`.
- En forma demonio, el dash usa `personajes/oscuridad/demonio_vuelo` (también `_abajo` y `_arriba`).

Los efectos propios de Metal, Flora y Astral (`proyectil3d_metal`, `planta_flora`, `agujero_astral`…) salen de `herramientas/efectos/tres3d.py`, y sus iconos, de `herramientas/iconos/tres.py`.
