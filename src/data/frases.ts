import type { Element } from './characters';

/** Lo que dice cada personaje al elegirlo. La voz, en japonés, está en `voces/elige_` y `voces/elige2_`. */
export const QUIPS: Record<Element, [string, string]> = {
  fuego: ['¿Hay leña de sobra? ¡Hoy arde todo!', 'Si tienes frío, acércate. ¡Pero si te quemas, yo no sé nada!'],
  hielo: ['Silencio. Se oye crujir el hielo.', 'No te acalores. Gana quien mantiene la calma.'],
  luz: ['¡Solo el amanecer es más rápido que yo!', '¿Miedo a la oscuridad? ¡Tranquilidad, aquí estoy yo!'],
  oscuridad: ['Vaya, ¿me eliges a mí? Qué buen gusto.', 'Ven, entra en mi sombra.'],
  rayo: ['No parpadees. ¡Que ya he terminado!', 'Izquierda o derecha: ¿qué pistola prefieres?'],
  agua: ['La marea no espera. Vamos.', 'Respira hondo. ¡Nos sumergimos!'],
  viento: ['El viento me trajo tu nombre.', 'No hace falta mapa. Basta con preguntarle al viento.'],
  tierra: ['¿Que las montañas no se mueven? ¡Pues las muevo yo!', '¿Ya comiste? ¡Con hambre no se pelea!'],
  tiempo: ['Es la tercera vez que tenemos esta conversación.', 'Sin prisa. Tiempo hay de sobra. Al menos para mí.'],
  metal: ['No te preocupes. Atraer problemas es lo mío.', 'El acero nunca se rompe. Yo tampoco.'],
  flora: ['Si pisas mis flores, me enfado, ¿eh?', '¡Creo que mis plantitas tienen hambre!'],
  astral: ['Mira arriba. Esa estrella también es mía.', '¿Aún tienes los pies en el suelo?'],
};
