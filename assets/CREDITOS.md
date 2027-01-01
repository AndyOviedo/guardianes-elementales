# Créditos de los recursos provisionales

Todo lo que hay en esta carpeta es provisional, para probar el juego. Al sustituir un archivo por
el tuyo con el mismo nombre, su crédito deja de hacer falta.

| Recurso | Autor | Licencia | Dónde se usa |
|---|---|---|---|
| [496 pixel art icons](https://opengameart.org/content/496-pixel-art-icons-for-medievalfantasy-rpg) | Henrique Lazarini (7Soul1) | CC0 | Iconos de cartas |
| [Ninja Adventure](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | Pixel-Boy y AAA | CC0 | Marco de los menús (recoloreado) |
| [MuseScore General](https://ftp.osuosl.org/pub/musescore/soundfont/MuseScore_General/) | S. Christian Collins y otros | MIT | Instrumentos con los que se generó la música. El banco no va dentro del juego |

## Voces

Generadas con [VOICEVOX](https://voicevox.hiroshiba.jp/). Se pueden usar gratis, también con fines comerciales, si se
nombra a cada voz donde se pueda encontrar. En el juego está en el menú, en **Sonido**: no lo quites.
[Condiciones](https://github.com/VOICEVOX/voicevox_vvm).

| Personaje | Crédito | Dice |
|---|---|---|
| Fuego | VOICEVOX:四国めたん | 紅蓮大災厄 (Guren Daisaiyaku) |
| Hielo | VOICEVOX:冥鳴ひまり | 絶対零度 (Zettai Reido); 氷の女帝、ここに (Kōri no jotei, koko ni) |
| Luz | VOICEVOX:春日部つむぎ | 天界の審判 (Tenkai no Shinpan) |
| Oscuridad | VOICEVOX:九州そら | 深紅の月蝕 (Shinku no Gesshoku) |
| Rayo | VOICEVOX:玄野武宏 | 終焉の嵐 (Shūen no Arashi) |
| Agua | VOICEVOX:玄野武宏 | 海神の大津波 (Watatsumi no Ōtsunami) |
| Viento | VOICEVOX:冥鳴ひまり | 永遠の大嵐 (Eien no Ōarashi) |
| Tierra | VOICEVOX:玄野武宏 | 巨神の怒り (Kyoshin no Ikari) |
| Tiempo | VOICEVOX:玄野武宏 | 時の終焉 (Toki no Shūen) |
| Metal | VOICEVOX:玄野武宏 | 砕け散れ、磁極崩壊 (Kudakechire, Jikyoku Hōkai) |
| Flora | VOICEVOX:雨晴はう | 古代樹の目覚め (Kodaiju no Mezame) |
| Astral | VOICEVOX:玄野武宏 | 銀河終焉 (Ginga Shūen), 超新星爆発 (Chōshinsei Bakuhatsu) |

Cada personaje dice además dos frases al elegirlo (`elige_` y `elige2_`), con la misma voz. Los textos están en `src/data/frases.ts` y en el generador. Tiempo cuenta hasta tres (`uno_`, `dos_`, `tres_`) y Luz habla dos veces en su especial (`prisa_`, `fin_`), también con su misma voz.

**Hechos para este juego:** limo, murciélago, esqueleto, lobo, gólem, Rey Limo, Caballero Maldito, Coloso, objetos y efectos de ataque (dibujados por programa),
los 105 efectos de sonido (sintetizados) y las 47 canciones (composición propia). Los programas que los
generan están en `herramientas/`.

La lanza de Luz de las cartas (`interfaz/cartas/luz`) es un dibujo propio. El equipo, las barras, las pociones, el imán,
el dash y el morral salen de las láminas de quien dirige el proyecto.
Los sprites de la web que se usaron antes (Pipoya, PVFX Foundry de nerijs y el murciélago de ansimuz) están en
`sprites_provisionales/`, fuera del juego y del repositorio: la licencia de Pipoya no permite repartir los archivos sueltos.
El fondo de los menús (`interfaz/fondo.webp`) sale de uno de los biomas del proyecto.

**Láminas aportadas por el autor del juego:** el lobo, los otros 9 monstruos, los 19 jefes y los 7 biomas. Se recortan y animan con `herramientas/monstruos/laminas.py`, y el paso de lado se genera con `herramientas/monstruos/paso.py`. Los originales no se incluyen en el repositorio.

Los cuadros intermedios de Tiempo se calcularon con [RIFE](https://github.com/TNTwise/rife-ncnn-vulkan) (licencia MIT) a partir de las láminas del autor. El programa no va en el juego.
El equipo, los marcos de las cartas, las barras y las viñetas de Agua, Viento, Tierra y Tiempo salen de sus láminas.

## Monstruos, iconos y música añadidos el 28 de diciembre de 2026

- **Limo, golem, murciélago y esqueleto**, y parte de los iconos de las cartas: ilustraciones generadas con la IA de Canva, recortadas y animadas con `herramientas/monstruos/` y `herramientas/iconos/`.
- **Resto de iconos:** hechos con el equipo y los efectos del propio juego (`herramientas/iconos/iconos.py`).
- **Globos de emoción, iconos del clima y corcho de pesca:** dibujados por programa (`herramientas/iconos/globos.py`). La lluvia, el viento y el trueno, también (`herramientas/sonidos/clima.py`).
- **12 canciones nuevas** (32 en total): originales, compuestas con `herramientas/musica/`.

## Ilustraciones del menú

Dibujos y logotipo de quien hace el juego. Las reglas de movimiento siguen la guía [rossark-motion-skill](https://github.com/rossark0/rossark-motion-skill) (MIT); el código es propio.
- **Música de pueblos y caminos (12 canciones):** composición propia, con `herramientas/musica/pueblos.mjs` y el banco MuseScore General.
- **Sonidos de dash, ambiente y campana:** sintetizados con `herramientas/sonidos/ambiente.py`.

## Campanas elementales y efectos de Historia

- `interfaz/campanas/` e `historia/campana_*`: dibujos propios del proyecto.
- `historia/pilar_trueno`, `historia/pilar_roto`, `efectos/embestida`, `efectos/quemadura` y `efectos/quemadura_luz`: hechos para el juego con `herramientas/efectos/historia3d.py`.
