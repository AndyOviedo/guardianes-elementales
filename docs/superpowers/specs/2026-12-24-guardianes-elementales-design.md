# Guardianes Elementales (nombre provisional): diseño

Estado: aprobado el 2026-12-24.

## Intención

Roguelite de supervivencia de hordas al estilo *Image Guardian Girl*. El jugador elige
uno de 5 guerreros elementales, sobrevive a oleadas crecientes y progresa entre partidas.
Los sprites los aporta el autor del juego; el proyecto ofrece carpetas y convenciones
para colocarlos, y figuras provisionales mientras falten.

## Decisiones aprobadas

- **Dos niveles (opción A).** La misma experiencia alimenta un nivel de *partida*
  (da cartas, se reinicia) y un nivel *permanente* por personaje, de 1 a 1000.
- **Controles:** WASD o flechas; el ataque es automático.
- **Tecnología:** Phaser con TypeScript, en el navegador.

| Personaje | Arma | Ataque | Ritmo |
|---|---|---|---|
| Fuego | Espada larga | Tajos enormes, suelo ardiendo | Lento, devastador |
| Hielo | Dagas dobles | Acumula frío hasta congelar | Rápido |
| Luz | Lanza | Lanzas de luz que atraviesan | El más rápido |
| Oscuridad | Guadaña, semivampira | Desgarro del espacio, llamas negras, cenizas | Lento, área amplia |
| Rayo | Pistolas duales | Estallidos que prenden fuego | Segundo más rápido |

- **Cartas:** elegir 1 de 3. Ataque, defensa, vida, velocidad de movimiento, velocidad de
  ataque, probabilidad y daño crítico, imán temporal, poción, y ataques del elemento
  (obtener y mejorar).
- **Jefes:** cada 2 minutos, algo más grandes y más fuertes. Sueltan equipo.
- **Equipo:** arma, cabeza, torso, brazos, piernas, zapatos y accesorios (anillos,
  brazaletes). Rangos: normal, raro, súper raro, legendario, único, divino. Un conjunto
  completo de la misma rareza da un efecto especial distinto por personaje.
- **Monedas:** las sueltan los monstruos. La tienda está en el menú. Equipo y monedas se
  conservan entre partidas.

## Fases

1. Carpetas, combate con los 5 personajes, cartas, jefes, dos niveles, monedas guardadas.
2. Equipo, conjuntos y tienda.
3. Sprites definitivos, sonido y balance.

En la fase 1 los jefes sueltan mucha experiencia y monedas; el equipo llega en la fase 2.

## Enfoques considerados

- **Nivel:** A (dos niveles) frente a B (un solo nivel por partida). Elegido A: con B, llegar
  a 1000 en una partida exigiría unas 50 cartas por minuto.
- **Motor:** Phaser frente a Godot o Unity. Phaser: Node ya está instalado, se prueba al
  instante en el navegador y se puede empaquetar después para PC o móvil.

## Fuera de alcance por ahora

Multijugador, cuentas en línea y compras con dinero real.

## Fase 2: detalles

- **8 huecos:** arma, cabeza, torso, brazos, piernas, zapatos, anillo y brazalete.
  El inventario es común; cada pieza la lleva un solo personaje a la vez.
- **3 familias:** Guardián (vida), Cazador (daño crítico), Arcano (ataque). Cada pieza da la
  estadística de su hueco más la de su familia, multiplicadas por el rango.
- **Accesorios:** su estadística depende del personaje que los lleva.
- **Conjunto:** las 5 piezas de armadura (cabeza, torso, brazos, piernas, zapatos) de la misma
  familia y rango. Activa un efecto propio de cada personaje, más fuerte cuanto mayor el rango.
- **Botín:** cada jefe suelta 1 pieza segura y a veces 2; los jefes tardíos dan mejores rangos.
- **Tienda:** 6 piezas que se renuevan gratis tras una partida de al menos 1 minuto, o pagando.
  También vende consumibles que se usan en combate: poción (Q), imán (E) y bomba elemental (R).
- Las piezas sobrantes se venden en la tienda. Precios y límites: ver "Mochila y mercado".

## Ampliación previa a la fase 3

- **Ataques dobles:** Hielo da dos cortes seguidos y opuestos; Rayo dispara las dos pistolas a la vez.
- **Niveles de ataque:** cada ataque (arma incluida) llega a nivel 10. Después ofrece 3 evoluciones
  sucesivas; cada una es más grande, abarca más y es más rápida.
- **Especial (F):** la barra se llena con bajas (un jefe vale 25) y pide más cada vez que se usa.
  El juego se detiene con una viñeta de cómic y el ataque golpea a todo lo que hay en pantalla.
- **Dash (Espacio):** impulso corto, invulnerable, con recarga de 2 s.
- **Estadísticas (C):** en el menú y en la partida, que queda en pausa.

## Sprites provisionales y especiales con acción

- **Luz:** dispara al cielo y cae una lluvia de flechas (8 golpes). **Oscuridad:** al eclipse se suma la guadaña
  lanzada, que da dos vueltas a la pantalla y vuelve. **Rayo:** gira unas 6 vueltas disparando en espiral bajo los relámpagos.
- Durante esos tres especiales no hay ataque básico, y todos hacen invulnerable mientras duran.
- Sprites de la web, solo provisionales: licencias en `assets/CREDITOS.md`. El usuario los sustituirá por los suyos.

## Nombres, cuentas y personajes futuros

- **Nombres:** la primera vez se pide el nombre de jugador, y al elegir cada personaje por primera vez, el suyo. Los dos se pueden cambiar desde el menú (máximo 16 caracteres).
- **Cuentas:** correo y Google con Firebase, sin Facebook. Pasos y funcionamiento en `docs/CUENTAS.md`.
- **Personajes (pendiente):** tres más con otros elementos, y uno especial, el más fuerte, que se compra con monedas.

## Fase 3: sonido, balance, monstruos y botín

- **Botín de monstruos:** en cada muerte, 25 % de probabilidad de tirada de equipo y pequeña probabilidad de poción (cura el 8 % de la vida). Lo que
  llena un hueco vacío se equipa solo; el resto se cambia en partida con Equipo (B), que pausa. En el suelo hay
  un máximo de 25 piezas; lo repetido se convierte en monedas. Los precios de venta bajaron porque ahora cae mucho más equipo.
- **Aura:** con el especial listo, partículas arcoíris rodean al personaje y desaparecen al usarlo.
- **Música:** 20 canciones propias con guitarra eléctrica, violín, batería y piano. Catálogo en `assets/sonido/musica/canciones.json`,
  pensado para el futuro menú de canciones (`SONGS` en `src/audio/audio.ts`).
- **Balance** (jugador automático, medianas): 4,5 a 7,6 minutos con equipo básico y 14 a 16,5 con el mejor.
  Se mide con `BALANCE=1 npx vitest run tests/balance.test.ts --reporter=default`.

## Conjuntos por rango, experiencia, voces e interfaz

Sustituye lo anterior donde no coincida.

- **Experiencia:** toda muerte suelta experiencia. Con el suelo lleno (260 objetos) se retira la gema más lejana y su valor pasa a la nueva.
- **Conjunto:** 6 piezas (arma, cabeza, torso, brazos, cintura y botas) del mismo rango o mejor; manda la más baja y la familia no cuenta.
  Anillo y brazalete de ese rango lo refuerzan un 25 %. Valores en `SET_STATS` y `SET_EFFECTS` (`src/core/gear.ts`).
- **Botín:** pociones del 8, 20 y 40 %, un imán ocasional y de 2 a 3 piezas por jefe.
- **Interfaz:** barras ilustradas, dash y morral; las 8 piezas ocupan el lugar de los consumibles, que solo se ven si se tienen.
- **Voces:** japonés, con VOICEVOX (`herramientas/voces/generar.py`).
- **Balance** (jugador automático, 4 partidas por caso, tope de 20 minutos): ver `tests/balance.test.ts`.

## Cambios del 26 de diciembre

Donde contradigan lo anterior, vale esto.

- **Equipo por personaje:** cada pieza es de un solo personaje; solo él la ve y la usa.
- **Conjuntos:** solo cuentan las 6 piezas de la misma clase y el mismo rango. Sin mezclas no hay bonificación ni se muestran en la partida. Arcano normal: +15 % de vida y defensa; sube con el rango. Nada se equipa solo.
- **Botín:** los monstruos sueltan experiencia; rara vez poción pequeña, imán o una pieza. Los jefes, 3 piezas de un mismo conjunto, poción mediana o grande e imán.
- **Biomas:** 7. El primero es al azar y cambia cada 2 jefes. Los monstruos propios del bioma salen más.
- **Obstáculos** (`src/core/terrain.ts`): rocas, troncos, estatuas y cristales cierran el paso; arbustos, agua y barro frenan un 38 %; hierba, flores y setas pequeñas se pisan. Los monstruos los rodean; los que vuelan y los jefes no se detienen. Los disparos pasan por encima.
- **Prueba de habilidades:** interruptor del menú, activo por defecto; sustituye a la de equipo. Cada combate empieza en un panel (`src/ui/lab.ts`, tecla H) donde se pone cada ataque a nivel 1, 5, 10 o evolución 1 a 3. Muestra el daño por segundo de cada uno (`World.dealt`). Experiencia, monedas y botín sí cuentan; el récord no. Quitarla antes de publicar. `LAB=1 npx vitest run tests/lab.test.ts` imprime la misma medida para todos.
- **Vender en la tienda:** pestaña por personaje con las piezas que no lleva puestas.
- **Voz de evolución:** cada evolución de un ataque suena con la frase propia del personaje.
- **Hielo:** sus dos dagas cortan en X (`crossOf`), con la misma superficie y alcance que antes. Su conjunto lanza cada 5 ataques una X que atraviesa y congela; sustituye al daño extra a congelados. A los jefes solo los enfría.
- **Rayo:** desde la primera evolución dispara ráfagas de hasta 4 parejas de balas que se cruzan en 3D (`fireVolley`, `helixAt`), un 35 % más rápidas y con el daño del ataque repartido. Solo dejan una estela corta.
- **Aura de conjunto:** polvo del color del rango desde legendario (`Dust`), mucho más fino que el halo del especial listo.
- **Barra del especial:** una por elemento, con partículas propias mientras se llena y arcoíris al completarse (`src/ui/charge.ts`).
- **Hielo en 2.5D:** Estallido glacial (`glacier`) usa cristales modelados en 3D que brotan en anillos y estallan.
- **Cero absoluto (2,7 s, `ZERO` en `world.ts`):** congela a todos, la espadachina cruza la pantalla trazando una estrella de 7 tajos, caen dos dagas gigantes y la pantalla se rompe como un cristal; ahí va casi todo el daño. Mientras dura no camina ni usa otros ataques, y es invulnerable.
- **Rayo:** explosión de las balas más pequeña (radio 46, crece menos por nivel). Solo las balas rojas del conjunto conservan la doble hélice con descargas. Su conjunto ya no suelta relámpagos: cada 6 a 2,5 s, según el rango, carga 1,4 s dos balas rojas que atraviesan a todos y hacen un 38 % más de daño.
- **Danza de guadañas:** evolucionada gira en dos órbitas y las guadañas crecen un 20 % por evolución; con una sola, la última hacía menos daño que la segunda.

## Ajuste de ataques (26 de diciembre)

- **Hielo es la referencia y no se toca** (`tests/hielo.test.ts` fija sus números).
- Cada ataque puede traer su propio crecimiento por evolución (`grow`: tamaño, daño, espera y golpes); sin él usa el común. Las armas de tajo usan `reach` y `sharpen`.
- Los golpes desde el cielo (Meteoro, Desgarro, Tormenta, Juicio) eligen enemigos distintos y ya no crecen a la vez en todo.
- **Tempestad final:** espiral de disparos, jaula de rayos en 3D, brazos de tormenta y un estallido final (40 % del daño).
- **Juicio celestial:** alza la lanza, le salen alas y embiste 13 veces de borde a borde; el golpe final lleva el 30 % del daño.
- Dibujos nuevos: `herramientas/efectos/elementos.py`.

## Mochila y mercado (26 de diciembre)

- **Casillas:** cada personaje tiene una por pieza distinta. Las iguales se apilan hasta 99; a partir de ahí se venden a su precio.
- **Ampliaciones:** 60 casillas de base, +12 por compra, hasta 144 (todas las piezas distintas). Cuestan 1000, 2000, 3500, 5500, 8000, 11 000 y 15 000, y valen para todos los personajes.
- **Mochila llena:** lo que no cabe queda en espera. Se puede vender pero no poner, y entra solo al hacer sitio.
- **Precios de compra:** 60, 180, 500, 1600, 4500 y 14 000 por rango. El arma vale x1,5 y los accesorios x1,2.
- **Venta:** la mitad del precio de compra; un conjunto entero, un 25 % más. Comprar para revender siempre pierde.
- **Recuperar:** las 6 últimas ventas se deshacen por lo mismo que se cobró.
- **Renovar la tienda:** 100 monedas.

## Escudo, tiempo lento y evolución del especial (27 de diciembre)

- **Monstruos normales:** un 25 % menos de vida y de daño (`HORDE`). Los jefes no cambian.
- **Especial:** 5 cartas de +40 % y una evolución máxima que duplica el total (x6). Salen con menos frecuencia que las demás.
- **Escudo elemental:** 5 niveles (3 a 7 s). Se enciende solo con peligro cerca, para todo el daño y vuelve a los 20 s.
- **Reloj del destino:** 7 s con los enemigos, sus disparos y su llegada al 30 % de velocidad (`foePace`).
- **Cartas con movimiento (`foiled`):** especial en arcoíris; bomba y escudo con el color del elemento; tiempo en azul y oro.

## Cuatro personajes nuevos y experiencia (27 de diciembre)

- **Agua** (tridente, golpes en línea que se abren), **Viento** (cetro, ráfagas que empujan), **Tierra** (guanteletes, puñetazos que abren el suelo) y **Tiempo** (dagas dobles, cada corte se repite como un eco). Tres habilidades cada uno, con sus tres evoluciones.
- **Especiales:** Gran tsunami, Huracán eterno, Furia del titán y Fin del tiempo. El de Tiempo usa dos dibujos en la viñeta.
- **Desbloqueados de momento.** Tiempo es algo más fuerte; se le puede poner precio en monedas.
- **Equipo:** iconos provisionales, recoloreados de los otros personajes (`herramientas/interfaz/cuatro.py`).
- **Cataclismo ígneo:** un dragón de fuego en 3D nace como aura, recorre la pantalla golpeando y se deshace (`dragon.ts`).
- **Tempestad final:** menos rayos; sin ondas de líneas ni líneas entre las balas.
- **Orbes:** verde x1, azul x2,5 y dorado x6. Azules y dorados salen cada vez más (`orbTier`), y desde el minuto 5 cada monstruo da más. A cambio, la horda aguanta algo más desde el minuto 7 (`grown`).

## Tiempo fluido, tajos en combo y dragón de agua (27 de diciembre)

- **Animaciones de Tiempo:** de 3 a 7 cuadros por ataque, 16 pasos al caminar y gestos de 28 a 46 cuadros. Entra en combate por una grieta; en calma cruza otra, come una galleta o se pone la capucha.
- **Gestos con habilidades (`cast`):** saca el reloj con Grieta y Engranajes, y chasquea con Dagas. Como mucho uno cada 3 s; no frena los ataques.
- **Filo eterno (`COMBOS`):** combos de 3, 4, 4 y 5 tajos según la evolución, de cinco formas; el giro completo alcanza alrededor. Lo cierra un eco.
- **Fin del tiempo:** potencia 80 (antes 62). La viñeta usa uno de sus dos dibujos al azar.
- **Cartas de Tiempo:** todas holográficas (`eon`); la del especial conserva su arcoíris propio.
- **Gran tsunami:** dura 3,2 s; un dragón de agua da vueltas y se deshace en burbujas.
- **Equipo, cartas, barras y viñetas** de los cuatro: láminas definitivas (`herramientas/interfaz/laminas4.py`). `cuatro.py` queda solo como referencia.
- **Tiempo, personaje especial:** supera a todos en cada estadística. Costará 999.999 monedas; sigue abierto hasta que se decida activarlo.

## Tiempo sin tapar la pantalla y modo de prueba (28-12-2026)

- **Tiempo no crece:** sus habilidades (`fixed`) y su arma mantienen el tamaño del nivel 1; mejorar da daño y velocidad. Solo se aplica a este personaje.
- **Paradoja:** las dagas del conjunto atrapan 3 s a quien golpean: monstruos al 35 % de velocidad y jefes al 65 % (`LINGER`).
- **Gestos:** uno al azar tras 60 s sin moverse (`IDLE_AFTER`); antes, nada.
- **Modo de prueba:** se activa en el menú (apagado de inicio). Al empezar cada combate, o con H, se eligen niveles, evoluciones y conjuntos. El equipo es prestado (`lend`) y nunca se guarda; el tiempo no cuenta como récord. Experiencia, monedas y botín sí cuentan.

## Bomba, forma demonio y animaciones fluidas (28-12-2026)

- **Bomba elemental:** sin carta ni niveles; siempre alcanza a todo lo que se ve. Cuesta 4000 en la tienda. Los nueve la lanzan con la mano (`TOSS`): sale a los 0,38 s y estalla a los 0,82 s.
- **Furia del titán:** tres golpes al suelo con los dos puños (`SLAMS`); el último tarda más y hace la mayor parte del daño.
- **Viento:** cuchillas de aire y tornados en 3D. `Ojo del huracán` se sustituye por `Chakram del céfiro`, un disco que va y vuelve.
- **Burbujas:** revientan al tocar a un enemigo y nacen de nuevo (`BUBBLE`); evolucionadas ya no revientan.
- **Oscuridad:** tajo de guadaña en 3D, grietas de Desgarro más pequeñas y guadañas en un solo círculo que se abre y se cierra.
- **Forma demonio (`DEMON`):** es el especial Eclipse carmesí. Se transforma en 1,4 s y pasa 7 s volando a 1,9 veces su velocidad, invulnerable y con garras a distancia. No carga el especial. Cuando quedan 1,9 s lanza la Danza de garras (`RAGE`), con su viñeta: 6 zarpazos y un remate sobre todo lo que se ve. Al acabar vuelve a ser ella entre humo y plumas y descansa 1,6 s, invulnerable.
- **Ventisca (`HALO`):** halo de cristales en el suelo; quien entra va al 55 % de su velocidad (jefes, 80 %) y se cristaliza.
- **Juicio celestial:** 20 embestidas en 2,4 s.
- **Fluidez:** 16 pasos al caminar, cuadros intermedios en golpes, daño y caída, giros que pasan por las vistas vecinas y fundido de 0,1 s entre posturas (`turn`, `melt`).

## Tiempo detenido y portada (28 de diciembre)

- **Fin del tiempo:** tras su animación, los enemigos quedan al 3 % de velocidad durante 10 s (`STASIS`) y el personaje se mueve normal. En el último segundo sale la segunda viñeta, "Instante infinito", y embiste 14 veces de borde a borde sin que nada lo hiera. Mientras dura, el especial no se carga.
- **Forma demonio:** el dash bate las alas.
- **Portada:** marco con el último personaje usado (se recuerda en el dispositivo), carrusel con flechas, puntos, teclado o deslizando, y cinco botones. "Modos de juego" queda anunciado; sonido, nombres, cuenta y modo de prueba están en Opciones.

## Menús, tienda y música (28 de diciembre)

- **Nombre:** Elemental Warriors: Survivors. El logotipo es provisional.
- **Nuevo juego** abre la selección de personaje; la partida empieza al pulsar Empezar.
- **Tienda** (`src/ui/shop.ts`): Equipo, Objetos, Vender y Recuperar. Toda compra o venta se confirma en su ventana, con cantidad y saldo final.
- **Música por lugar** (`src/audio/lugares.ts`): menú, tienda, partida, jefes y fin de partida. Sin elegir, es automática. Se elige en Opciones, Caja de música, y se guarda en el dispositivo.
