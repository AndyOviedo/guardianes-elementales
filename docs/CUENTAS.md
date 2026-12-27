# Activar las cuentas (correo y Google)

El juego ya está conectado al proyecto de Firebase `guardianes-elementales`: plan gratuito Spark, base de datos en São Paulo, entrada con correo y Google, y `andyoviedo.github.io` autorizado. Estos pasos quedan como referencia, por si hay que repetirlo en otro proyecto.

1. **Crea el proyecto.** Entra en <https://console.firebase.google.com>, pulsa *Agregar proyecto* y ponle nombre. Google Analytics no hace falta.
2. **Registra el juego.** En la página del proyecto, añade una app web (icono `</>`). No marques Hosting. Verás un bloque `firebaseConfig`: déjalo a mano para el paso 6.
3. **Activa las formas de entrar.** En *Seguridad > Authentication > Método de acceso*, activa **Correo electrónico/contraseña** y **Google**.
4. **Autoriza las direcciones.** En *Authentication > Configuración > Dominios autorizados*, comprueba que esté `localhost` y añádelo si falta. Cuando publiques el juego, añade también su dominio.
5. **Crea la base de datos.** En *Bases de datos y almacenamiento > Firestore*, pulsa *Crear base de datos*, edición Standard, elige la ubicación más cercana a tus jugadores y **modo de producción**. Después abre la pestaña *Reglas*, reemplaza todo por el contenido de `firestore.rules` y pulsa *Publicar*. No uses el modo de prueba: deja las partidas abiertas a cualquiera.
6. **Conecta el juego.** Copia `apiKey`, `authDomain`, `projectId` y `appId` en `src/cloud/firebase.config.ts`, entre las comillas, y recarga.

Esos cuatro datos no son secretos: viajan con cualquier juego web. Nunca pongas en el proyecto una *clave de cuenta de servicio* (un archivo `.json` con `private_key`).

Prueba la entrada con Google en Chrome o Edge, en `http://localhost:5173`. El panel del navegador de Claude abre la ventana de Google encima del juego y no puede terminar.

## Cómo funciona

- El progreso siempre se guarda primero en el equipo, así que se puede jugar sin conexión. Se sube cada 30 segundos de combate, al terminar una partida y al comprar o equipar.
- Al entrar por primera vez, el progreso de invitado pasa a la cuenta. Si la cuenta ya tenía otro distinto, el juego pregunta con cuál seguir.
- Si juegas en dos equipos a la vez, tampoco se pisa nada sin preguntar.
- Al cerrar sesión, el equipo empieza de cero y el progreso queda en la cuenta. Si no se pudo subir lo último, la sesión no se cierra.

## Antes de publicar

- La partida la calcula el navegador, así que alguien con conocimientos puede hacer trampas en la suya. No afecta a los demás, pero habrá que validarla en un servidor si algún día hay clasificación o compras con dinero.
- La política de privacidad está en `public/privacidad.html`. Si cambian los datos que guarda el juego o el correo de contacto, actualízala junto con su fecha.
- Para que **Borrar mi cuenta** funcione, las reglas publicadas en Firebase tienen que coincidir con `firestore.rules`, que incluye `allow delete`.
