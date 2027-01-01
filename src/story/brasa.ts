import { arch, at, lessons, many, scatter } from './build';
import type { Chapter, Zone } from './types';

/** Pasos en los que cambia algo del mapa. */
const LEAVE = 8, MINE = 10;
const WOOD = ['f_pino', 'f_arbol', 'f_pino', 'f_roca', 'f_pino'];

const FORJA: Zone = {
  id: 'forja', place: 'Forja Brasa', biome: 'volcan', road: 'camino_ceniza', wood: WOOD, air: 'brasas',
  bounds: { x0: -1450, y0: -1120, x1: 1450, y1: 1020 }, town: { x0: -1450, y0: -1120, x1: 1450, y1: 1020 }, start: { x: 40, y: 470 },
  roads: [
    { width: 96, points: [{ x: 0, y: 40 }, { x: 620, y: 70 }, { x: 1450, y: 60 }] }, { width: 80, points: [{ x: 0, y: 40 }, { x: -620, y: 30 }, { x: -1250, y: 60 }] },
    { width: 72, points: [{ x: 270, y: 20 }, { x: 270, y: -640 }, { x: -300, y: -650 }, { x: -760, y: -640 }] }, { width: 72, points: [{ x: 270, y: -640 }, { x: 760, y: -640 }, { x: 1130, y: -600 }] },
    { width: 72, points: [{ x: 0, y: 40 }, { x: 40, y: 480 }, { x: -200, y: 620 }, { x: -760, y: 560 }] }, { width: 64, points: [{ x: 40, y: 480 }, { x: 420, y: 560 }, { x: 760, y: 540 }] },
  ],
  paved: [{ x: 0, y: 30, size: 1.05, art: 'plaza_volcan' }],
  lakes: [{ x: -1130, y: -430, rx: 230, ry: 150, kind: 'lava' }, { x: 1090, y: 770, rx: 250, ry: 150, kind: 'lava', flip: true }],
  structures: [
    at('fragua', -480, -240), at('f_posada', 20, -290), at('herbolaria', 560, -260), at('f_casa', 1010, -260),
    at('f_casa_lado', -640, -740), at('f_cabana', -200, -760), at('f_casa_lado2', 260, -790), at('f_granero', 720, -760),
    at('f_cabana_lado2', -1060, -90, { scale: 0.96 }), at('f_casa', -1080, 380), at('f_casa_lado2', -620, 390), at('f_posada_lado', 520, 420), at('f_casa_lado', 1000, 420),
    at('f_casa_espalda', -480, 860), at('f_cabana_lado', 60, 880), at('f_granero_lado', 600, 880),
    // La fundición vieja, tras las rocas del noreste.
    at('f_granero_espalda', 1230, -760), at('cobertizo', 1330, -560), at('f_roca', 960, -600), at('f_roca', 930, -760, { flip: true }), at('roca_lava', 980, -960), at('f_pino', 1020, -520), at('f_barriles_b', 1080, -820), at('carretilla_carbon', 1120, -500),
    at('horno', -860, 40, { lit: [1, 0] }), at('horno', 330, 300, { lit: [1, 1], flip: true }), at('horno', 790, -110, { lit: [1, 2] }),
    at('pebetero', -170, -60, { glow: ['luces', 0] }), at('pebetero', 170, 160, { glow: ['luces', 1] }), at('brasero', -200, 190, { glow: ['luces', 2] }), at('brasero', 200, -30, { glow: ['luces', 3] }),
    ...many([['f_pozo', -10, 60], ['campanario', 230, -130], ['f_cartel', -205, -210], ['f_puesto', -290, 290], ['f_farol', 520, 10], ['f_farol', 1180, 0], ['f_farol', -560, -30], ['f_farol', 120, 470], ['f_farol', -300, -600], ['f_farol', 480, -590], ['f_linterna', 1400, -30], ['f_linterna', 1400, 160], ['f_antorcha', -720, 620],
      ['herramientas', -260, -190], ['crisol', -610, -170], ['cajas_carbon', -740, -200], ['f_carreta', 1200, 200], ['f_barriles', 200, -260], ['f_banco', -120, 200], ['f_banco_b', 130, 250], ['lenera', -330, 640], ['f_abrevadero', 760, 60], ['f_cesta', -400, -160], ['f_olla', 340, 660], ['carretilla_carbon', -960, 160], ['f_barriles_b', 760, 440], ['f_muro', 820, 690], ['f_muro', -900, -250],
      ['f_arbol', 760, 250], ['f_arbol', -1280, 640], ['f_pino', -1330, -760], ['f_pino', -1200, -860], ['f_arbol', -860, -820], ['f_arbusto', -380, 480], ['f_arbusto', 890, -230], ['f_arbusto', -900, 800], ['f_roca', -1330, 200], ['f_pino', 480, -900], ['f_arbol', 1330, 420], ['f_arbusto', 320, 960], ['f_roca_b', -40, -640]]),
  ],
  animals: [{ art: 'gato_negro', x: 140, y: -250 }, { art: 'perro_echado', x: -380, y: -150 }, { art: 'perro_canela', x: 620, y: 480, roam: 60 }, { art: 'gallina', x: -900, y: 470, roam: 40 }, { art: 'gallo', x: -830, y: 520, roam: 30 }, { art: 'gato_tricolor', x: -700, y: 470 }],
  fires: [{ x: 40, y: 340 }],
  villagers: [
    { id: 'ruda', name: 'Ruda', role: 'Maestra de la forja', x: -60, y: -190, look: 'f_maestra', idle: [['ruda', 'Sin fuego no hay hierro. Sin hierro no hay pueblo. Así de fácil.']] },
    { id: 'karn', name: 'Karn', role: 'Herrero', x: -430, y: -165, look: 'f_joven', shop: 'herreria', stall: 'Fragua de Karn', idle: [['karn', 'Todo lo que vendo lo he golpeado yo. Con cariño.']] },
    { id: 'silva', name: 'Silva', role: 'Herbolaria', x: 480, y: -170, look: 'f_tendera', shop: 'objetos', stall: 'Remedios de Silva', idle: [['silva', 'Para las quemaduras tengo tres ungüentos. Para la imprudencia, ninguno.']] },
    { id: 'petra', name: 'Petra', role: 'Posadera', x: 110, y: -215, look: 'f_moza', idle: [['petra', 'La sopa está fría. Es la primera vez en veinte años.']] },
    { id: 'ormo', name: 'Ormo', role: 'Capataz de la mina', x: -760, y: 110, look: 'f_minero', idle: [['ormo', 'Bajaron ocho al turno de noche. Han subido cinco.']] },
    { id: 'brisa', name: 'Teca', role: 'Carbonera', x: 660, y: -70, look: 'f_vecina', idle: [['brisa', 'El carbón está seco y el tiro, limpio. Los hornos se apagaron porque quisieron.']] },
    { id: 'viejo', name: 'Oren', role: 'Viejo fundidor', x: 1150, y: -650, look: 'f_viejo', idle: [['viejo', 'En la fundición vieja solo quedamos los trastos y yo.']] },
    { id: 'chispa', name: 'Pip', role: 'Aprendiz', x: -170, y: 80, look: 'f_nino', small: true, idle: [['chispa', 'Un día forjaré una espada más grande que la tuya. Bueno, igual.']] },
    { id: 'lume', name: 'Lume', role: 'Vecina', x: -60, y: 560, look: 'f_nina', small: true, idle: [['lume', 'Hoy no nieva ceniza. Mamá dice que eso es malo.']] },
    { id: 'dorso', name: 'Dorso', role: 'Carretero', x: 1100, y: 130, look: 'f_fundidor', idle: [['dorso', 'Una rueda rota y una piedra que cae hacia arriba. Esa es mi mañana.']] },
    { id: 'abuela_f', name: 'Berta', role: 'Vecina', x: -560, y: 470, look: 'f_abuela', idle: [['abuela_f', 'El volcán ronca. Cuando deja de roncar es cuando me preocupo.']] },
    { id: 'granja', name: 'Milo', role: 'Vecino', x: 430, y: 510, look: 'f_granjero', idle: [['granja', 'Aquí solo crecen tomates picantes. Y pimientos. Y mal genio.']] },
    { id: 'guardia_f', name: 'Vasco', role: 'Guardia', x: 1330, y: 120, look: 'f_guardia', idle: [['guardia_f', 'El camino de la ceniza está lleno de bichos. Que nadie salga sin avisar.']] },
    { id: 'sargento', name: 'Aila', role: 'Sargento', x: 400, y: 40, look: 'capitana', from: LEAVE - 1, idle: [['sargento', 'Dos guardias por horno. Hoy nadie apaga nada.']] },
  ],
  camps: [],
  chats: [
    { who: ['karn', 'ruda'], lines: ['Maestra, el yunque está helado.', 'Pues abrázalo.', 'Ya lo he probado.'] },
    { who: ['lume', 'chispa'], lines: ['¿Los mineros van a volver?', 'Claro. Va ella a buscarlos.', '¿Y si se pierde?', 'Pues quema la montaña y ya.'] },
    { who: ['granja', 'abuela_f'], lines: ['Mis tomates tienen frío, Berta.', 'Tus tomates no pasan frío ni en la nieve.', 'Son sensibles.'] },
  ],
  finds: [],
  gates: [{ x: 1390, y: 60, to: 'ceniza', from: LEAVE, label: 'Salir al camino de ceniza' }],
};

const CENIZA: Zone = scatter({
  id: 'ceniza', place: 'Camino de ceniza', biome: 'volcan', road: 'camino_ceniza', wood: WOOD, air: 'brasas',
  bounds: { x0: 0, y0: -1200, x1: 4200, y1: 1200 }, town: { x0: 1880, y0: -260, x1: 2300, y1: 210 }, start: { x: 160, y: 20 },
  roads: [{ width: 88, points: [{ x: 0, y: 0 }, { x: 700, y: -80 }, { x: 1400, y: 160 }, { x: 2090, y: 0 }, { x: 2800, y: -200 }, { x: 3500, y: 80 }, { x: 4200, y: 0 }] }, { width: 56, points: [{ x: 1400, y: 160 }, { x: 1300, y: 700 }] }, { width: 56, points: [{ x: 2800, y: -200 }, { x: 2900, y: -820 }] }],
  paved: [], lakes: [{ x: 1000, y: -620, rx: 300, ry: 170, kind: 'lava' }, { x: 1900, y: 760, rx: 330, ry: 190, kind: 'lava', flip: true }, { x: 2420, y: -760, rx: 240, ry: 150, kind: 'lava' }, { x: 3480, y: 640, rx: 300, ry: 180, kind: 'lava' }],
  structures: [at('f_linterna', 70, -80), at('f_linterna', 70, 90), at('f_farol', 240, -60), at('f_cartel', 340, 60), at('carreta_toldo', 2200, -130), at('f_puesto', 1960, 160), at('cajas_carbon', 2270, 100), at('f_antorcha', 1900, -120), at('f_antorcha', 2290, -20), at('f_carreta', 1160, 250), at('f_muro', 2560, 0), at('cobertizo', 1240, 860), at('f_cabana_espalda', 2960, -900), at('lenera', 2720, -860), at('f_antorcha', 3960, -110), at('f_antorcha', 3960, 110), at('pebetero', 4080, -90), at('pebetero', 4080, 110), at('roca_lava', 4040, -180), at('roca_lava', 4040, 280),
    // Las madrigueras de las que sale la plaga del camino.
    ...[[760, 250], [1240, -330], [1840, 420], [2640, 260], [3340, -300]].map(([x, y], i) => at('madriguera', x, y, { gone: [9, i] }))],
  animals: [{ art: 'perro_peludo', x: 2230, y: 60 }],
  fires: [{ x: 220, y: 140 }, { x: 2080, y: 100 }, { x: 3860, y: 160 }],
  villagers: [
    { id: 'gorran', name: 'Gorran', role: 'Mercader', x: 2060, y: -60, look: 'dalio', shop: 'objetos', stall: 'Carro de Gorran', idle: [['gorran', 'Vendo de todo menos agua. El agua se la bebió el burro.']] },
    { id: 'nadia', name: 'Nadia', role: 'Cartógrafa', x: 1930, y: -30, look: 'boticaria', idle: [['nadia', 'He dibujado este camino tres veces. Cada día está en otro sitio.']] },
    { id: 'vigia_f', name: 'Roi', role: 'Explorador', x: 340, y: -20, look: 'arquero', idle: [['vigia_f', 'Los más fuertes están cerca de la mina. Yo empezaría por aquí.']] },
  ],
  camps: [
    { id: 'c1', x: 560, y: 380, types: ['limo', 'murcielago'], n: 8, level: 3 }, { id: 'c2', x: 520, y: -460, types: ['limo', 'murcielago'], n: 8, level: 3 }, { id: 'c3', x: 1080, y: 520, types: ['murcielago', 'esqueleto'], n: 8, level: 4 }, { id: 'c4', x: 1500, y: -420, types: ['fuego', 'murcielago'], n: 8, level: 4, elite: 'Llama Errante' },
    { id: 'c5', x: 1560, y: 460, types: ['esqueleto'], n: 8, level: 5 }, { id: 'c6', x: 2400, y: 420, types: ['fuego', 'esqueleto'], n: 9, level: 6 }, { id: 'c7', x: 2760, y: 720, types: ['lobo', 'fuego'], n: 9, level: 7 }, { id: 'c8', x: 3160, y: -560, types: ['esqueleto', 'fuego'], n: 10, level: 8, elite: 'Capitán Rescoldo' },
    { id: 'c9', x: 3080, y: 300, types: ['fuego', 'murcielago'], n: 10, level: 8 }, { id: 'c10', x: 3700, y: -420, types: ['golem', 'fuego'], n: 7, level: 7 },
  ],
  chests: [{ id: 'cf1', x: 1360, y: 960 }, { id: 'cf2', x: 2860, y: -1000 }, { id: 'cf3', x: 760, y: -900 }, { id: 'cf4', x: 3100, y: 960 }],
  finds: [],
  gates: [{ x: 50, y: 0, to: 'forja', from: LEAVE, label: 'Volver a Forja Brasa' }, { x: 4130, y: 0, to: 'mina', from: MINE, label: 'Entrar en la mina' }],
}, 77, 46, ['f_arbol', 'f_pino', 'f_pino', 'f_roca', 'f_arbusto', 'f_roca_b', 'f_arbusto']);

const MINA: Zone = scatter({
  id: 'mina', place: 'Mina Honda', cave: true, biome: 'cristal', road: 'camino_ceniza', wood: ['f_roca', 'roca_lava', 'f_roca'], air: 'brasas',
  bounds: { x0: 0, y0: -900, x1: 3300, y1: 900 }, town: { x0: 0, y0: -130, x1: 330, y1: 170 }, start: { x: 160, y: 20 },
  roads: [{ width: 80, points: [{ x: 0, y: 0 }, { x: 600, y: 60 }, { x: 1100, y: -260 }, { x: 1700, y: 40 }, { x: 2300, y: -120 }, { x: 3300, y: 0 }] }, { width: 56, points: [{ x: 600, y: 60 }, { x: 820, y: 560 }] }, { width: 56, points: [{ x: 1700, y: 40 }, { x: 1760, y: 580 }] }, { width: 56, points: [{ x: 1100, y: -260 }, { x: 1240, y: -640 }] }],
  paved: [], lakes: [{ x: 1300, y: 420, rx: 260, ry: 150, kind: 'lava' }, { x: 2200, y: -560, rx: 280, ry: 160, kind: 'lava', flip: true }, { x: 2480, y: 560, rx: 280, ry: 160, kind: 'lava' }],
  structures: [at('f_antorcha', 90, -90), at('f_antorcha', 90, 110), at('f_antorcha', 640, -40), at('f_antorcha', 1180, -330), at('f_antorcha', 1760, -40), at('f_antorcha', 2300, -190), at('carretilla_carbon', 420, -60), at('f_carreta', 900, -180), at('cajas_carbon', 960, 640), at('f_barriles_b', 1360, -720), at('carretilla_carbon', 1900, 640), at('f_barriles', 1900, 120), at('pebetero', 2820, -140), at('pebetero', 2820, 170), at('lenera', 520, 200), ...arch(3200),
    // Cuatro derrumbes ciegan los respiraderos; al lado, el aceite.
    ...[[380, 420], [1500, -260], [2080, 230], [2640, -170]].flatMap(([x, y], i) => [at('derrumbe', x, y, { gone: [13, i] }), at('f_barriles_b', x + 118, y + 14, { gone: [13, i], scale: 0.8 })])],
  animals: [], fires: [{ x: 220, y: 100 }, { x: 2560, y: 40 }],
  villagers: [{ id: 'ormo_mina', name: 'Ormo', role: 'Capataz de la mina', x: 280, y: -30, look: 'f_minero', idle: [['ormo_mina', 'Yo guardo la salida. Tú, por favor, no hagas que me arrepienta.']] }],
  camps: [
    { id: 'n1', x: 520, y: -420, types: ['murcielago', 'arana'], n: 9, level: 8 }, { id: 'n2', x: 1000, y: 260, types: ['esqueleto', 'murcielago'], n: 9, level: 8 }, { id: 'n3', x: 1560, y: -480, types: ['arana', 'fuego'], n: 9, level: 9, elite: 'Tejedora de Azufre' }, { id: 'n4', x: 2020, y: 400, types: ['esqueleto', 'fuego'], n: 10, level: 10 },
    { id: 'n5', x: 460, y: 640, types: ['arana'], n: 8, level: 9 }, { id: 'n6', x: 2620, y: -480, types: ['golem', 'fuego'], n: 7, level: 9, elite: 'Gólem del Filón' },
  ],
  chests: [{ id: 'mf1', x: 1420, y: -780 }, { id: 'mf2', x: 780, y: 760 }, { id: 'mf3', x: 2860, y: 700 }],
  finds: [], gates: [{ x: 50, y: 0, to: 'ceniza', from: MINE, label: 'Salir de la mina' }],
}, 31, 26, ['f_roca', 'f_roca_b', 'roca_lava', 'f_roca_b'], [{ x: 860, y: 560 }, { x: 1250, y: -600 }, { x: 1760, y: 560 }, { x: 3000, y: 0 }]);

/** Prólogo de Fuego. */
export const BRASA: Chapter = {
  id: 'prologo_fuego', v: 3, title: 'Prólogo: Brasas', place: 'Forja Brasa', short: 'Brasas', hook: 'Tres mineros bajo la montaña. Quema madrigueras, vuela derrumbes y sácalos de ahí.', hero: 'fuego', zones: [FORJA, CENIZA, MINA],
  intro: [
    ['voz', 'En Forja Brasa el fuego no se apaga nunca. Los niños aprenden a dormir con su luz.'],
    ['voz', 'Esa noche, los tres hornos se apagaron a la vez.'],
    ['heroe', '¿Qué es este frío? Aquí no hace frío. ¡Aquí nunca hace frío!'],
  ],
  steps: [
    { kind: 'talk', who: 'ruda', text: 'Habla con Ruda, la maestra de la forja', reward: { xp: 4 }, lines: [
      ['ruda', 'Los tres hornos se han apagado a la vez. En cuarenta años no había visto ni uno frío.'],
      ['heroe', 'Déjame a mí. El fuego y yo nos entendemos.'],
      ['ruda', 'Enciéndelos en el orden que quieras, pero enciéndelos. Sin calor, las bombas de la mina se paran.'],
      ['heroe', '¿Hay alguien en la mina?'],
      ['ruda', 'El turno de noche. Corre.'],
    ] },
    { kind: 'search', free: true, cast: true, text: 'Enciende los tres hornos', reward: { xp: 10 }, spots: [
      { x: -860, y: 80, aim: { x: -872, y: -28 }, label: 'Lanzar fuego al horno', lines: [['heroe', 'Vamos, despierta. Eso es.'], ['voz', 'La llama prende y se queda flotando un palmo por encima del carbón.']] },
      { x: 330, y: 345, aim: { x: 342, y: 232 }, label: 'Lanzar fuego al horno', lines: [['heroe', 'Este se resistía. Como todos los que merecen la pena.'], ['voz', 'La ceniza no cae: se queda quieta en el aire.']] },
      { x: 790, y: -65, aim: { x: 778, y: -178 }, label: 'Lanzar fuego al horno', lines: [['heroe', 'Arde. ¿Y ese ruido? Algo ha rascado la piedra por dentro.']] },
    ] },
    { kind: 'raid', burst: true, types: ['fuego', 'murcielago'], n: 8, at: { x: 330, y: 345 }, text: '¡Salen monstruos del horno!', reward: { xp: 8, coins: 40 } },
    { kind: 'talk', who: 'chispa', comes: true, text: 'Pip viene corriendo', reward: { xp: 6 }, lines: [
      ['chispa', '¡Más! ¡Hay más! ¡Los he visto en el respiradero!'],
      ['heroe', 'Respira, Pip. ¿Qué respiradero?'],
      ['chispa', 'El de la mina, abajo del todo, al suroeste, detrás de las casas. Suben por ahí.'],
      ['heroe', 'Entonces no salían de los hornos. Subían desde la mina.'],
      ['chispa', 'Y abajo está mi hermano.'],
      ['heroe', 'Ya no por mucho tiempo.'],
    ] },
    { kind: 'search', text: 'Sigue el humo hasta el respiradero, al suroeste', reward: { xp: 8 }, spots: [
      { x: -780, y: 650, label: 'Tocar el suelo', lines: [['heroe', 'Caliente. Y tiembla. Algo está golpeando desde abajo.']] },
      { x: -1010, y: 740, label: 'Asomarse al respiradero', lines: [['voz', 'Desde el fondo sube una voz: «¡Somos tres! ¡La puerta se ha hundido!»'], ['heroe', '¡Aguantad! ¡Bajo a por vosotros!'], ['voz', 'El aire se rasga junto al respiradero.']] },
    ] },
    { kind: 'rift', n: 18, types: ['fuego', 'murcielago', 'limo'], at: { x: -1110, y: 760 }, text: 'Cierra la grieta del respiradero', reward: { xp: 12, coins: 80 }, after: [
      ['heroe', 'Una grieta en el aire. Y ellos, justo debajo.'],
      ['heroe', 'Con las manos vacías no los saco. Necesito cuerda, lámparas y unos buenos ganchos.'],
    ] },
    { kind: 'help', n: 3, text: 'Prepara el rescate: cuerda, lámparas y ganchos', reward: { xp: 6 } },
    { kind: 'talk', who: 'ormo', text: 'Reúnete con Ormo, el capataz', reward: { level: 5, coins: 120 }, lines: [
      ['ormo', 'Cuerda, lámparas y ganchos recién hechos. El pueblo entero ha vaciado los armarios por ti.'],
      ['heroe', 'Por ellos.'],
      ['ormo', 'La puerta de la mina está al final del camino de ceniza. Hoy, ese camino muerde.'],
      ['heroe', 'Yo también.'],
      ['ormo', 'Llega fuerte. Si caes allí dentro, serán cuatro los que haya que sacar. La sargento Aila cuidará los hornos.'],
    ] },
    { kind: 'exit', to: 'ceniza', at: { x: 1390, y: 60 }, label: 'Salir al camino de ceniza', text: 'Sal por el camino del este' },
    { kind: 'search', free: true, cast: true, zone: 'ceniza', text: 'Quema las cinco madrigueras del camino', reward: { level: 11, coins: 120 }, after: [['heroe', 'Cinco menos. Ahora sí. A la mina.']], spots: [
      { x: 760, y: 290, aim: { x: 760, y: 220 }, label: 'Quemar la madriguera', foes: { types: ['limo', 'murcielago'], n: 12, level: 3 }, lines: [['heroe', 'No es una cueva. Es un nido. Y está lleno.']] },
      { x: 1240, y: -290, aim: { x: 1240, y: -360 }, label: 'Quemar la madriguera', foes: { types: ['murcielago', 'esqueleto'], n: 12, level: 4 }, lines: [['voz', 'El humo sale por otro agujero, un poco más allá. Están comunicadas.']] },
      { x: 1840, y: 460, aim: { x: 1840, y: 390 }, label: 'Quemar la madriguera', foes: { types: ['esqueleto', 'fuego'], n: 12, level: 5 }, lines: [['heroe', 'Cascos de minero. Vacíos. Esto ya es personal.']] },
      { x: 2640, y: 300, aim: { x: 2640, y: 230 }, label: 'Quemar la madriguera', foes: { types: ['fuego', 'lobo'], n: 13, level: 6 }, lines: [['heroe', 'Aquí el calor viene de abajo. La mina está cerca.']] },
      { x: 3340, y: -260, aim: { x: 3340, y: -330 }, label: 'Quemar la madriguera', foes: { types: ['esqueleto', 'fuego'], n: 13, level: 7 }, lines: [['voz', 'La última es la más honda. Algo enorme se mueve al fondo, y se aleja hacia la montaña.']] },
    ] },
    { kind: 'exit', zone: 'ceniza', to: 'mina', at: { x: 4130, y: 0 }, label: 'Entrar en la mina', text: 'Entra en la mina, al final del camino' },
    { kind: 'search', free: true, zone: 'mina', text: 'Rescata a los tres mineros', reward: { xp: 500, coins: 150 }, spots: [
      { x: 860, y: 560, label: 'Liberar al minero', foes: { types: ['arana'], n: 12, level: 7 }, lines: [['voz', 'Un minero cuelga de una telaraña, muy quieto, señalando detrás de ti.'], ['heroe', 'No me digas más.']] },
      { x: 1250, y: -600, label: 'Levantar la viga', foes: { types: ['murcielago', 'esqueleto'], n: 13, level: 7 }, lines: [['voz', 'Una minera sujeta el techo con la espalda.'], ['heroe', 'Ya la tengo. ¡Sal! Y come algo, que pesas menos que la viga.'], ['voz', 'El estruendo despierta a alguien más.']] },
      { x: 1760, y: 560, label: 'Hablar con el hermano de Pip', foes: { types: ['fuego', 'esqueleto'], n: 13, level: 8 }, lines: [['voz', 'El más joven aprieta una lámpara apagada.'], ['heroe', 'Pip dice que vuelvas para la cena.'], ['voz', 'Se ríe. Es lo primero que se oye reír aquí dentro en dos días. No es lo único que lo oye.']] },
    ] },
    { kind: 'talk', zone: 'mina', who: 'ormo_mina', text: 'Lleva la noticia a Ormo, en la entrada', lines: [
      ['ormo_mina', '¡Los tres! ¡Los tres! Me los has traído enteros. Pero no respiran bien, y tú tampoco.'],
      ['ormo_mina', 'Los derrumbes han cegado los respiraderos. Junto a cada uno quedó un barril de aceite.'],
      ['heroe', 'Aceite. Mecha. Fuego. Creo que sé por dónde vas.'],
      ['ormo_mina', 'Prende la mecha y corre. En serio, corre. Y si algún bicho te persigue hasta el barril, mejor para ti.'],
    ] },
    { kind: 'search', free: true, fuse: 4.5, zone: 'mina', text: 'Vuela los cuatro derrumbes', reward: { level: 15, coins: 150 }, after: [['voz', 'El aire entra silbando en la montaña. Y al fondo, algo respira hondo.']], spots: [
      { x: 470, y: 470, label: 'Encender la mecha', foes: { types: ['arana', 'murcielago'], n: 11, level: 8 }, lines: [] }, { x: 1590, y: -215, label: 'Encender la mecha', foes: { types: ['arana', 'fuego'], n: 12, level: 8 }, lines: [] },
      { x: 2170, y: 275, label: 'Encender la mecha', foes: { types: ['esqueleto', 'fuego'], n: 12, level: 9 }, lines: [] }, { x: 2730, y: -125, label: 'Encender la mecha', foes: { types: ['golem', 'fuego'], n: 11, level: 9 }, lines: [] },
    ] },
    { kind: 'boss', zone: 'mina', type: 'limo_magma', level: 5, at: { x: 3000, y: 0 }, text: 'Algo grande respira al fondo de la mina', cry: '¡Apareció el Limo de Magma!', lines: [
      ['heroe', 'Así que tú te has bebido el fuego de mis hornos.'],
      ['heroe', 'Los viejos decían que dormía bajo la montaña. Que nadie lo había despertado en cien años.'],
      ['heroe', 'Pues buenos días.'],
    ], reward: { xp: 200, coins: 250 }, after: [
      ['voz', 'El último monstruo se apaga. La mina se queda en silencio, y muy fría.'],
      ['heroe', 'No, no. Fría no.'],
    ] },
    { kind: 'search', cast: true, zone: 'mina', text: 'Devuelve el fuego al corazón de la montaña', reward: { coins: 100 }, spots: [
      { x: 2800, y: 60, aim: { x: 2820, y: 70 }, label: 'Encender el corazón de la montaña', lines: [['voz', 'La montaña respira. Arriba, en Forja Brasa, tres hornos rugen a la vez.'], ['heroe', 'Berta decía que se preocupaba cuando dejaba de roncar.'], ['heroe', 'Esto no ha empezado aquí. Y quien lo empezó me debe tres hornos.']] },
    ] },
    { kind: 'exit', zone: 'mina', at: { x: 3200, y: 0 }, label: 'Partir hacia la Encrucijada', text: 'Sal por el otro lado de la montaña' },
  ],
  sides: [
    { id: 'luces', from: 'brisa', name: 'Una brasa que se apaga', text: 'Enciende los cuatro fuegos de la plaza antes de que muera la brasa', reward: { xp: 6, coins: 45 }, goal: { cast: true, secs: 26, spots: [
        { x: -170, y: -26, aim: { x: -170, y: -110 }, label: 'Prender', lines: [] }, { x: 170, y: 194, aim: { x: 170, y: 110 }, label: 'Prender', lines: [] }, { x: -200, y: 222, aim: { x: -200, y: 145 }, label: 'Prender', lines: [] }, { x: 200, y: 4, aim: { x: 200, y: -75 }, label: 'Prender', lines: [] }] },
      ask: [['brisa', 'Las lámparas de los mineros solo prenden con brasa del primer horno. Me queda una, y se muere.'], ['brisa', 'Llévala a los cuatro fuegos de la plaza, deprisa. Si prenden, tendremos luz para el rescate.'], ['heroe', 'Correr con fuego en la mano. Mi infancia entera.']],
      wait: [['brisa', '¡Corre! ¡La brasa no espera!']], thanks: [['brisa', 'Cuatro fuegos, doce lámparas. Que sobren once, por favor.']] },
    { id: 'ganchos', from: 'karn', name: 'Al rojo vivo', text: 'Forja los ganchos con Karn', reward: { xp: 6, coins: 45 }, goal: { forge: 3 },
      ask: [['karn', 'Para colgar la cuerda hacen falta ganchos. Yo sujeto, tú golpeas.'], ['karn', 'Tres golpes, y justo cuando el hierro esté al rojo. Antes se parte y después se ríe de ti.']],
      wait: [['karn', 'Se ha enfriado. No pasa nada, tengo más hierro que paciencia. Vuelve cuando quieras.']], thanks: [['karn', '¡Escucha cómo canta! De estos ganchos cuelgo yo a mi suegra. Con cariño.'], ['karn', 'Llévatelos. Aguantarán.']] },
    { id: 'racha', from: 'vigia_f', name: 'Fuego rápido', text: 'Vence a 7 monstruos en 12 segundos', reward: { xp: 180, coins: 100 }, goal: { streak: 7, secs: 12 },
      ask: [['vigia_f', 'He apostado con Nadia a que eres la persona más rápida del volcán. Siete monstruos en doce segundos.'], ['heroe', '¿Y si pierdes?'], ['vigia_f', 'Friego sus platos un mes. No me hagas fregar.']], wait: [['vigia_f', 'Siete en doce segundos. Júntalos primero, que uno a uno no llegas.']], thanks: [['vigia_f', '¡Ja! Nadia, prepara el jabón. Toma, tu parte.']] },
    { id: 'altos', from: 'nadia', name: 'El camino que se mueve', text: 'Mira el camino desde tres altos', reward: { xp: 260, coins: 130 }, goal: { spots: [
        { x: 1240, y: 900, label: 'Mirar desde aquí', lines: [['heroe', 'Desde aquí se ve Forja Brasa. Tres columnas de humo. Las mías.']] }, { x: 2920, y: -960, label: 'Mirar desde aquí', lines: [['voz', 'La lava dibuja una curva enorme. No va cuesta abajo: va hacia un punto, como agua en un desagüe.']] }, { x: 760, y: -860, label: 'Mirar desde aquí', lines: [['heroe', 'El camino no se ha movido. Es el suelo el que se está hundiendo hacia la mina.']] }] },
      ask: [['nadia', 'Mis mapas no se ponen de acuerdo con el suelo. Necesito que alguien mire desde arriba y me cuente la verdad.'], ['heroe', 'Suelo decir la verdad. Me da problemas.']], wait: [['nadia', 'Tres altos: junto al cobertizo, detrás de la cabaña y pasada la primera lava.']], thanks: [['nadia', 'Entonces no estoy loca: todo se inclina hacia la montaña. No sé si eso me alegra.']] },
    { id: 'sopa', from: 'petra', name: 'Sopa a domicilio', text: 'Lleva la sopa a Oren, en la fundición vieja', reward: { xp: 6, coins: 50 }, goal: { to: 'viejo', hand: [['viejo', '¿Sopa? ¿De Petra? ¿Fría?'], ['heroe', 'Espera.'], ['voz', 'El cuenco empieza a humear.'], ['viejo', 'Ja. Tu abuela hacía lo mismo. Llévate mi cuerda: sacó a once hombres en el derrumbe grande.']] },
      ask: [['petra', 'El viejo Oren no baja a comer. Llévale esto a la fundición, al noreste. Está fría, pero algo es algo.'], ['heroe', 'Eso lo arreglo yo.']], wait: [['petra', 'Oren vive al noreste, detrás de las rocas grandes.']], thanks: [] },
  ],
  lessons: lessons('El fuego ya no solo me sigue. Ahora me escucha.'),
  outro: [['voz', 'En Forja Brasa volvieron a nacer las llamas. Quien las había encendido ya no estaba allí para verlas.'], ['voz', 'Llevaba prisa y muy mal genio.'], ['voz', 'Y desde lo alto, alguien sonrió por primera vez en mucho tiempo.']],
  prize: 500,
};
