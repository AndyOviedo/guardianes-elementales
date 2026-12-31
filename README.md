# Elemental Warriors: Survivors

Roguelite de supervivencia de hordas con 9 guerreros elementales, en 6 idiomas.

- Instalar (solo la primera vez en otro equipo): `npm install`
- Jugar: `npm run dev` y abrir la dirección que aparece
- Pruebas: `npm test`
- Versión final en `dist/`: `npm run build`

| Carpeta | Contenido |
|---|---|
| `assets/` | Tus sprites y sonidos. Guía en `assets/LEEME.md` |
| `src/data/` | Números de personajes, ataques, monstruos y jefes |
| `src/core/` | Reglas y combate, sin gráficos |
| `src/render/` | Dibujo, animaciones y efectos |
| `src/ui/` | Menú, marcador y cartas |
| `src/i18n/` | Idiomas. `es.txt` tiene los textos en español y los demás archivos los traducen línea por línea, en el mismo orden |
| `src/audio/` | Efectos de sonido, música y volumen |
| `herramientas/` | Programas que generan sprites, efectos, sonidos, canciones, voces e interfaz |
| `partida/` | Copia de tu progreso (`guardado.json`). Se escribe sola al jugar con `npm run dev` |
| `docs/` | Diseño aprobado y plan |
