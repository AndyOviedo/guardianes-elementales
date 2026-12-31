import { arch, at, lessons, many, scatter } from './build';
import type { Chapter, Zone } from './types';

/** Pasos en los que cambia algo del mapa. */
const BOAT = 4, LEAVE = 6, LIGHT = 9, AFTER = 13;
const WOOD = ['a_sauce', 'mangle', 'a_sauce_b', 'mangle_b'];

/** Faroles por los que pasa la llama, de la caravana al faro. */
const RELAY = [[2440, -130], [2720, 330], [3060, -150], [3320, 240], [3560, -250], [3800, 130]];

const PUERTO: Zone = {
  id: 'puerto', place: 'Puerto Bruma', biome: 'pantano', road: 'camino_barro', wood: WOOD, air: 'niebla',
  bounds: { x0: -1450, y0: -1120, x1: 1450, y1: 1080 }, town: { x0: -1450, y0: -1120, x1: 1450, y1: 1080 }, start: { x: 60, y: 330 },
  roads: [
    { width: 92, points: [{ x: 0, y: 40 }, { x: 700, y: 60 }, { x: 1450, y: 40 }] }, { width: 80, points: [{ x: 0, y: 40 }, { x: -700, y: 60 }, { x: -1240, y: 40 }] },
    { width: 72, points: [{ x: -250, y: 40 }, { x: -260, y: -560 }, { x: -800, y: -600 }, { x: -1200, y: -640 }] }, { width: 72, points: [{ x: -260, y: -560 }, { x: 400, y: -580 }, { x: 900, y: -560 }] },
    { width: 72, points: [{ x: 0, y: 40 }, { x: 90, y: 400 }, { x: -560, y: 420 }] }, { width: 72, points: [{ x: 90, y: 400 }, { x: 760, y: 430 }] },
  ],
  paved: [{ x: 0, y: 30, size: 1.02, art: 'plaza_agua' }],
  lakes: [{ x: -560, y: 790, rx: 540, ry: 240, kind: 'agua' }, { x: 760, y: 800, rx: 500, ry: 230, kind: 'agua', flip: true }, { x: -1190, y: -290, rx: 200, ry: 120, kind: 'agua' }],
  decks: [{ x0: -620, y0: 470, x1: -500, y1: 840 }, { x0: -860, y0: 720, x1: -260, y1: 840 }, { x0: 700, y0: 480, x1: 820, y1: 860 }],
  structures: [
    at('a_posada', 40, -270), at('a_almacen', -560, -230), at('a_casa', 560, -250), at('a_cabana', 1020, -250),
    at('a_casa_lado', -560, -730), at('a_cabana_lado', -40, -740), at('a_casa_lado2', 420, -750), at('a_almacen_lado', 900, -730), at('a_casa', -980, 260), at('a_cabana_lado2', 1110, 300),
    // El embarcadero viejo, tras los sauces del noroeste.
    at('a_almacen_espalda', -1200, -800), at('a_sauce', -960, -770), at('a_sauce_b', -900, -560), at('mangle', -1010, -480), at('trampas', -1330, -560), at('a_barriles', -1060, -850),
    at('a_farol', -330, 440), at('a_farol', 330, 440), at('a_farol', 940, 450), at('a_farol', 110, 600, { scale: 1.5, lit: [2, 99] }),
    ...many([['fuente', 0, 50], ['puesto_pescado', -300, 230], ['puesto_pocion', 330, 240], ['a_cartel', 230, -160], ['a_farol_c', -190, -90], ['a_farol_c', 200, 150], ['a_farol_c', 700, -20], ['a_farol_c', -720, -20], ['a_farol_c', 1330, -50], ['a_farol_c', 1330, 140], ['a_farol_b', -340, -520], ['a_farol_b', 500, -510],
      ['a_puesto', 760, 200], ['bomba_agua', -760, 210], ['cobertizo_pesca', -1020, 510], ['noria', 1290, 700], ['grua', -420, 740], ['barca_iso', -820, 900], ['barca_iso', 940, 800], ['barca_lado', 540, 860], ['a_carreta', 820, -60], ['vasijas', 180, -240], ['a_cajas', -400, -170], ['a_barriles', -730, -160], ['trampas', 480, 460], ['a_pila', -130, 210], ['pila', 1180, -90],
      ['a_sauce', -1290, 520], ['a_sauce_b', 1260, -480], ['mangle_b', 160, 960], ['a_sauce', -1290, 160], ['mangle', 1320, 430], ['juncos', -60, 760], ['juncos', 230, 700], ['juncos', -1130, 760], ['juncos', 1200, 880], ['loto', -760, 660], ['loto', 960, 700], ['loto', -1240, -280], ['coral', -40, 900], ['charca', 650, -440], ['a_sauce_b', 210, -940], ['a_sauce', -330, -930]]),
  ],
  animals: [{ art: 'gaviota', x: -300, y: 640 }, { art: 'gaviota_b', x: 640, y: 520, roam: 40 }, { art: 'cangrejo', x: -80, y: 560, roam: 60 }, { art: 'rana', x: 230, y: 600, roam: 30 }, { art: 'koi', x: -940, y: 760, roam: 50 }, { art: 'koi_b', x: 1010, y: 880, roam: 50 }, { art: 'gato_tricolor', x: -190, y: 270 }],
  fires: [{ x: 60, y: 200 }],
  villagers: [
    { id: 'maren', name: 'Maren', role: 'Alcaldesa del puerto', x: 130, y: -170, look: 'a_abuela', idle: [['maren', 'El agua siempre devuelve lo que se lleva. Esta vez tarda demasiado.']] },
    { id: 'hugo', name: 'Hugo', role: 'Herrero de anclas', x: -500, y: -140, look: 'a_joven', shop: 'herreria', stall: 'Anclas y aceros', idle: [['hugo', 'Si aguanta un ancla, te aguanta a ti.']] },
    { id: 'sela', name: 'Sela', role: 'Boticaria', x: 330, y: 280, look: 'a_vecina', shop: 'objetos', stall: 'Frascos de Sela', idle: [['sela', 'El azul cura. El verde también, pero sabe a rana.']] },
    { id: 'tabera', name: 'Coral', role: 'Tabernera', x: -80, y: -190, look: 'a_tabernera', idle: [['tabera', 'Hay seis platos servidos que nadie ha venido a comer.']] },
    { id: 'nereo', name: 'Nereo', role: 'Pescador', x: -560, y: 560, look: 'a_pescador', idle: [['nereo', 'Hoy el mar no huele a mar. No sé explicarlo mejor.']] },
    { id: 'calafate', name: 'Bruno', role: 'Calafate', x: -900, y: 560, look: 'a_calafate', idle: [['calafate', 'Una barca bien hecha no se hunde. Pero tampoco flota sobre el aire, y ayer vi una.']] },
    { id: 'red', name: 'Alma', role: 'Redera', x: 620, y: 470, look: 'a_red', idle: [['red', 'Las redes suben vacías y secas. Secas.']] },
    { id: 'marea', name: 'Lin', role: 'Vecina', x: 40, y: 420, look: 'a_nina', small: true, idle: [['marea', 'Cuando sea grande tendré un tridente. Y un pulpo.']] },
    { id: 'mateo', name: 'Mateo', role: 'Vecino', x: -160, y: 120, look: 'a_nino', small: true, idle: [['mateo', 'Mi barquito flota. Los de verdad, no sé.']] },
    { id: 'anciano', name: 'Eliseo', role: 'Viejo marino', x: -1150, y: -690, look: 'a_farero', idle: [['anciano', 'Aquí se embarcaba antes. Ahora solo vengo a recordar.']] },
    { id: 'joana', name: 'Joana', role: 'Vecina', x: 560, y: -160, look: 'a_moza', idle: [['joana', 'Mi hermano salió anteayer con la barca azul. Si la ves...']] },
    { id: 'mercante', name: 'Vidal', role: 'Mercante', x: 820, y: 20, look: 'a_mercader', idle: [['mercante', 'Tengo género para tres ciudades y ningún barco para llevarlo.']] },
    { id: 'chica', name: 'Marina', role: 'Vecina', x: -980, y: 330, look: 'a_chica', idle: [['chica', 'De noche se oye cantar en el faro. Allí ya no vive nadie.']] },
    { id: 'guardia_a', name: 'Teo', role: 'Guardia', x: 1240, y: 110, look: 'a_guardia', idle: [['guardia_a', 'Por aquí se va a la marisma. Yo no iría, pero yo no soy tú.']] },
    { id: 'tome', name: 'Tomé', role: 'Marinero rescatado', x: 250, y: 560, look: 'a_guardia', from: BOAT, idle: [['tome', 'Todavía veo esa luz cuando cierro los ojos.']] },
    { id: 'amaro', name: 'Amaro', role: 'Farero', x: 330, y: -60, look: 'a_anciano', until: LEAVE + 1, idle: [['amaro', 'Cuarenta años subiendo escaleras. Ahora me sobran las tardes.']] },
  ],
  camps: [],
  chats: [
    { who: ['marea', 'mateo'], lines: ['Mi barco es más rápido.', 'Tu barco es una cáscara de nuez.', 'Una cáscara rapidísima.'] },
    { who: ['tabera', 'maren'], lines: ['Guardo los seis platos calientes.', 'Llevan tres noches calientes, Coral.', 'Y las que hagan falta.'] },
    { who: ['nereo', 'calafate'], lines: ['¿Oíste cantar anoche?', 'No.', 'Yo tampoco. Y me levanté igual.'] },
  ],
  finds: [],
  gates: [{ x: 1390, y: 40, to: 'marisma', from: LEAVE, label: 'Salir a la marisma' }],
};

const MARISMA: Zone = scatter({
  id: 'marisma', place: 'La marisma', biome: 'pantano', road: 'camino_barro', wood: WOOD, air: 'niebla',
  bounds: { x0: 0, y0: -1200, x1: 4200, y1: 1200 }, town: { x0: 1880, y0: -260, x1: 2300, y1: 210 }, start: { x: 160, y: 20 },
  roads: [{ width: 88, points: [{ x: 0, y: 0 }, { x: 640, y: 120 }, { x: 1300, y: -140 }, { x: 2090, y: 0 }, { x: 2820, y: 180 }, { x: 3500, y: -100 }, { x: 4200, y: 0 }] }, { width: 56, points: [{ x: 1300, y: -140 }, { x: 1260, y: -800 }] }, { width: 56, points: [{ x: 2820, y: 180 }, { x: 2900, y: 860 }] }],
  paved: [],
  lakes: [{ x: 1020, y: 620, rx: 360, ry: 200, kind: 'agua' }, { x: 1900, y: -760, rx: 340, ry: 190, kind: 'agua', flip: true }, { x: 2380, y: 720, rx: 260, ry: 160, kind: 'agua' }, { x: 3420, y: -660, rx: 340, ry: 200, kind: 'agua' }, { x: 3560, y: 620, rx: 280, ry: 170, kind: 'agua', flip: true }],
  decks: [{ x0: 960, y0: 380, x1: 1080, y1: 880 }, { x0: 3360, y0: -900, x1: 3480, y1: -420 }],
  structures: [at('a_farol_c', 70, -80), at('a_farol_c', 70, 100), at('a_cartel', 330, -20), at('carreta_toldo', 2200, -130), at('a_puesto_b', 1960, 170), at('a_barriles', 2270, 100), at('a_farol_b', 1900, -120), at('a_farol_b', 2290, -20), at('cobertizo_pesca', 1200, -960), at('trampas', 1400, -900), at('a_cabana_espalda', 2980, 1000), at('barca_iso', 1230, 620), at('barca_iso', 3240, -680), at('a_carretilla', 1500, 40), at('a_farol', 3960, -110), at('a_farol', 3960, 120), at('juncos', 860, 600), at('juncos', 2000, -800), at('loto', 3600, -640), at('juncos', 620, 640), at('juncos', 2700, 700), at('juncos', 2280, -760),
    at('charca', 1440, 700, { glow: ['charcas', 0], scale: 1.5 }), at('charca', 2330, -620, { glow: ['charcas', 1], scale: 1.5 }), at('charca', 2740, 600, { glow: ['charcas', 2], scale: 1.5 }),
    // La fila de faroles que lleva al faro.
    ...RELAY.map(([x, y], i) => at('a_farol', x, y, { lit: [8, i], scale: 1.15 }))],
  animals: [{ art: 'rana_b', x: 1960, y: 60, roam: 30 }, { art: 'gaviota', x: 4020, y: 190 }],
  fires: [{ x: 220, y: 150 }, { x: 2080, y: 100 }, { x: 3860, y: 160 }],
  villagers: [
    { id: 'dora', name: 'Dora', role: 'Mercader', x: 2060, y: -60, look: 'dalio', shop: 'objetos', stall: 'Carro de Dora', idle: [['dora', 'Compro barato, vendo seco. Aquí eso último cuesta.']] },
    { id: 'rosalia', name: 'Rosalía', role: 'Recolectora', x: 1930, y: -30, look: 'herbolaria', idle: [['rosalia', 'Las flores de loto se abren de noche. Estas se abren hacia abajo.']] },
    { id: 'amaro_campo', name: 'Amaro', role: 'Farero', x: 1990, y: 70, look: 'a_anciano', from: LEAVE + 2, until: LIGHT + 1, idle: [['amaro_campo', 'Ve delante. Yo llegaré al faro con la marea, que para eso conozco el atajo.']] },
    { id: 'vigia_a', name: 'Nuno', role: 'Explorador', x: 340, y: 50, look: 'arquero', idle: [['vigia_a', 'Cuanto más cerca del faro, peor. Empieza por los limos.']] },
  ],
  camps: [
    { id: 'c1', x: 520, y: -380, types: ['limo', 'seta'], n: 8, level: 3 }, { id: 'c2', x: 500, y: 520, types: ['limo', 'agua'], n: 8, level: 3 }, { id: 'c3', x: 940, y: -420, types: ['agua', 'limo'], n: 8, level: 4 }, { id: 'c4', x: 1480, y: 420, types: ['zombi', 'limo'], n: 8, level: 4, elite: 'El Ahogado' },
    { id: 'c5', x: 1560, y: -460, types: ['agua', 'seta'], n: 8, level: 5 }, { id: 'c6', x: 2420, y: -400, types: ['zombi'], n: 9, level: 6 }, { id: 'c7', x: 2480, y: 360, types: ['fantasma', 'agua'], n: 9, level: 7 }, { id: 'c8', x: 3140, y: 520, types: ['zombi', 'arana'], n: 10, level: 8, elite: 'Madre del Fango' },
    { id: 'c9', x: 2980, y: -300, types: ['agua', 'fantasma'], n: 10, level: 8 }, { id: 'c10', x: 3760, y: 340, types: ['zombi', 'fantasma'], n: 9, level: 8 },
  ],
  chests: [{ id: 'ca1', x: 1020, y: 840 }, { id: 'ca2', x: 1260, y: -1000 }, { id: 'ca3', x: 3420, y: -860 }, { id: 'ca4', x: 2820, y: 980 }],
  finds: [],
  gates: [{ x: 50, y: 0, to: 'puerto', from: LEAVE, label: 'Volver a Puerto Bruma' }, { x: 4130, y: 0, to: 'faro', from: LIGHT, label: 'Entrar en el faro hundido' }],
}, 53, 44, ['a_sauce', 'a_sauce_b', 'mangle', 'mangle_b', 'coral', 'juncos', 'charca']);

const FARO: Zone = scatter({
  id: 'faro', place: 'El faro hundido', biome: 'ruinas', road: 'camino_barro', wood: ['mangle', 'coral', 'mangle_b'], air: 'niebla',
  bounds: { x0: 0, y0: -900, x1: 3300, y1: 900 }, town: { x0: 0, y0: -130, x1: 330, y1: 170 }, start: { x: 160, y: 20 },
  roads: [{ width: 80, points: [{ x: 0, y: 0 }, { x: 640, y: -80 }, { x: 1200, y: 200 }, { x: 1800, y: -60 }, { x: 2400, y: 80 }, { x: 3300, y: 0 }] }, { width: 56, points: [{ x: 640, y: -80 }, { x: 760, y: -600 }] }, { width: 56, points: [{ x: 1200, y: 200 }, { x: 1180, y: 660 }] }, { width: 56, points: [{ x: 1800, y: -60 }, { x: 1900, y: -640 }] }],
  paved: [{ x: 2980, y: 0, size: 0.9, art: 'plaza_agua' }],
  lakes: [{ x: 1330, y: -450, rx: 270, ry: 150, kind: 'agua' }, { x: 620, y: 520, rx: 260, ry: 150, kind: 'agua', flip: true }, { x: 2260, y: 560, rx: 300, ry: 170, kind: 'agua' }],
  structures: [at('a_farol_b', 90, -90), at('a_farol_b', 90, 110), at('a_farol_b', 700, -190), at('a_farol_b', 1260, 90), at('a_farol_b', 1860, -170), at('a_farol_b', 2420, -30), at('fuente_roca', 960, -120), at('barca_iso', 700, 560), at('a_barriles', 900, -640), at('a_cajas', 1320, 690), at('vasijas', 1720, -720), at('trampas', 420, -260), at('barca_iso', 2320, 600), at('a_farol', 2740, -170), at('a_farol', 2740, 190), at('orbe', 780, -620, { lit: [10, 0] }), at('orbe', 1190, 560, { lit: [10, 1] }), at('orbe', 1890, -660, { lit: [10, 2] }), ...arch(3200)],
  animals: [], fires: [{ x: 220, y: 100 }, { x: 2540, y: 190 }],
  villagers: [
    { id: 'capitana_a', name: 'Olaia', role: 'Capitana de la barca azul', x: 290, y: -40, look: 'a_chica', idle: [['capitana_a', 'Llegamos remando dormidos. Me desperté con las manos en los remos.']] },
    { id: 'farero', name: 'Amaro', role: 'Farero', x: 2860, y: 70, look: 'a_anciano', from: AFTER, idle: [['farero', 'Cuarenta años encendiendo esa luz. Hoy me alegro de verla apagada.']] },
  ],
  camps: [
    { id: 'n1', x: 460, y: -520, types: ['fantasma', 'agua'], n: 9, level: 8 }, { id: 'n2', x: 960, y: 360, types: ['zombi', 'fantasma'], n: 9, level: 8, elite: 'La Novia del Faro' }, { id: 'n3', x: 1600, y: 440, types: ['esqueleto', 'agua'], n: 9, level: 9, elite: 'Contramaestre Sin Nombre' }, { id: 'n4', x: 2140, y: -420, types: ['esqueleto', 'fantasma'], n: 10, level: 10 },
    { id: 'n5', x: 1000, y: -700, types: ['arana', 'fantasma'], n: 8, level: 9 }, { id: 'n6', x: 2640, y: -520, types: ['mimico', 'esqueleto'], n: 8, level: 9, elite: 'Cofre de Naufragio' },
  ],
  chests: [{ id: 'ma1', x: 1980, y: -780 }, { id: 'ma2', x: 1080, y: 760 }, { id: 'ma3', x: 2840, y: 680 }],
  finds: [], gates: [{ x: 50, y: 0, to: 'marisma', from: LIGHT, label: 'Salir del faro' }],
}, 19, 24, ['mangle', 'coral', 'coral_b', 'mangle_b', 'juncos'], [{ x: 780, y: -560 }, { x: 1190, y: 600 }, { x: 1890, y: -600 }, { x: 3000, y: 0 }]);

/** Prólogo de Agua. */
export const BRUMA: Chapter = {
  id: 'prologo_agua', v: 3, title: 'Prólogo: Niebla', place: 'Puerto Bruma', short: 'Niebla', hook: 'Seis barcas salieron y ninguna volvió. Busca pistas y averigua quién las llama.', hero: 'agua', zones: [PUERTO, MARISMA, FARO],
  intro: [
    ['voz', 'En Puerto Bruma se cuentan las barcas al anochecer. Siempre han vuelto todas.'],
    ['voz', 'Hace tres noches que faltan seis.'],
    ['heroe', 'La marea no ha subido ni ha bajado. Está quieta. Como si escuchara.'],
  ],
  steps: [
    { kind: 'talk', who: 'maren', text: 'Habla con Maren, la alcaldesa', reward: { xp: 4 }, lines: [
      ['maren', 'Seis barcas, once personas. Sin tormenta, sin viento, sin un grito.'],
      ['heroe', 'El agua no se lleva a nadie sin dejar señales.'],
      ['maren', 'Eso esperaba oír. Mira el puerto con tus ojos, sin prisa. Cuando sepas qué ha pasado, ven y dímelo.'],
      ['heroe', 'Volveré con una respuesta. O con mejores preguntas.'],
    ] },
    { kind: 'search', free: true, text: 'Investiga el puerto', reward: { xp: 12 }, spots: [
      { x: -560, y: 770, label: 'Examinar el amarre', lines: [['voz', 'El cabo de la barca azul no está cortado ni roto. Alguien lo desató con cuidado.'], ['heroe', 'Se fueron porque quisieron. Y sin llevarse los remos de repuesto.']] },
      { x: 760, y: 800, label: 'Examinar las redes', lines: [['voz', 'Las redes siguen dobladas y secas.'], ['heroe', 'Salieron de noche, pero no a pescar.']] },
      { x: 1180, y: -10, label: 'Examinar las huellas', lines: [['voz', 'Huellas descalzas, muy juntas, en fila. Ninguna se desvía.'], ['heroe', 'Caminaban dormidos. Todos hacia el mismo sitio.']] },
      { x: -980, y: -180, label: 'Mirar la laguna', lines: [['voz', 'Es de día, pero en el agua se refleja una luz muy lejana, al este.'], ['heroe', 'Ahí no hay nada encendido desde hace años.']] },
    ] },
    { kind: 'choice', who: 'maren', text: 'Dile a Maren qué crees que ha pasado', lines: [
      ['maren', 'Tienes cara de haber entendido algo. ¿Quién se ha llevado a mi gente?'],
    ], options: [
      { text: 'Una tormenta los arrastró mar adentro.', ok: false, lines: [['maren', '¿Con el agua como un espejo tres noches seguidas? Piénsalo otra vez.']] },
      { text: 'Una luz los llamó mientras dormían.', reward: { xp: 14, coins: 80 }, lines: [['maren', 'Una luz. Al este solo está el faro, y se hundió hace años.'], ['heroe', 'Si una luz se los llevó, otra puede traerlos. Necesito el farol grande del muelle.'], ['maren', 'Lleva apagado desde el naufragio. Tuyo es.']] },
      { text: 'Los piratas robaron las barcas.', ok: false, lines: [['maren', '¿Y desataron los cabos con cuidado y dejaron las redes dobladas? Qué piratas tan educados.']] },
    ] },
    { kind: 'hold', at: { x: 110, y: 640 }, secs: 45, types: ['limo', 'agua'], from: [{ x: -90, y: 700 }, { x: 290, y: 690 }, { x: 110, y: 860 }], text: 'Enciende el farol grande del muelle y protégelo', reward: { xp: 14, coins: 80 }, after: [
      ['voz', 'Una barca sale de la niebla, despacio. A bordo solo viene uno.'],
      ['heroe', 'Ha visto la luz. Uno de once.'],
    ] },
    { kind: 'talk', who: 'tome', text: 'Habla con el marinero rescatado', reward: { level: 5, coins: 120 }, lines: [
      ['tome', 'El faro. Está encendido. Debajo del agua, y encendido.'],
      ['heroe', '¿Por qué fuisteis?'],
      ['tome', 'Cantaba. Como canta tu madre desde la cocina. ¿Tú no irías?'],
      ['tome', 'Yo miré vuestro farol y me desperté. Los demás siguen allí, de pie, mirando.'],
      ['heroe', 'Descansa. Voy a buscarlos.'],
    ] },
    { kind: 'talk', who: 'amaro', text: 'Pide consejo a Amaro, el farero', reward: { xp: 20 }, lines: [
      ['amaro', 'Quieres entrar en mi faro. Bien. No sabes por dónde.'],
      ['heroe', 'Pensaba preguntártelo.'],
      ['amaro', 'Hay tres espejos. Mientras miren arriba, la luz llama. Hay que girarlos, y yo soy el único que queda que sabe cómo.'],
      ['heroe', 'La marisma está llena de monstruos, Amaro.'],
      ['amaro', 'Y yo de reúma. Tú ve delante, que yo te sigo.'],
    ] },
    { kind: 'exit', to: 'marisma', at: { x: 1390, y: 40 }, label: 'Salir a la marisma con Amaro', text: 'Sal con Amaro por el camino del este' },
    { kind: 'escort', zone: 'marisma', who: 'amaro', at: { x: 1990, y: 30 }, text: 'Acompaña a Amaro hasta la caravana', reward: { xp: 260, coins: 120 }, ambush: [
      { at: { x: 620, y: 110 }, types: ['limo', 'agua'], n: 6, level: 2 }, { at: { x: 1180, y: -80 }, types: ['zombi', 'limo'], n: 7, level: 2 }, { at: { x: 1640, y: -60 }, types: ['agua', 'seta'], n: 8, level: 3 },
    ], after: [
      ['amaro_campo', 'Aquí me quedo un rato. Las rodillas también votan.'],
      ['amaro_campo', 'Entre aquí y el faro hay seis faroles. Toma mi llama y llévala de uno a otro: así los de dentro verán el camino de vuelta.'],
      ['amaro_campo', 'Pero no te entretengas. Con esta humedad, una llama dura lo que dura un suspiro largo.'],
    ] },
    { kind: 'search', relay: 20, zone: 'marisma', text: 'Lleva la llama de farol en farol', reward: { level: 11, coins: 120 }, after: [['voz', 'Seis luces pequeñas cruzan la marisma, una detrás de otra. La grande, bajo el agua, parpadea.'], ['heroe', 'Ya tenéis camino de vuelta. Ahora voy a buscaros.']], spots: RELAY.map(([x, y]) => ({ x, y: y + 34, label: 'Pasar la llama al farol', lines: [] })) },
    { kind: 'exit', zone: 'marisma', to: 'faro', at: { x: 4130, y: 0 }, label: 'Entrar en el faro hundido', text: 'Entra en el faro, al final del camino' },
    { kind: 'search', free: true, cast: true, zone: 'faro', text: 'Gira los tres espejos', reward: { xp: 500, coins: 150 }, spots: [
      { x: 780, y: -560, aim: { x: 780, y: -690 }, label: 'Girar el espejo', foes: { types: ['fantasma'], n: 7, level: 7 }, lines: [['voz', 'El espejo cede. Tres marineros parpadean, bostezan y preguntan qué hora es.'], ['heroe', 'Tarde. Seguid los faroles hasta la salida.'], ['voz', 'Alguien protesta desde las paredes.']] },
      { x: 1190, y: 620, aim: { x: 1190, y: 490 }, label: 'Girar el espejo', foes: { types: ['zombi', 'fantasma'], n: 8, level: 7 }, lines: [['voz', 'Entre los que despiertan hay uno con una cinta azul en la muñeca.'], ['heroe', 'Joana te espera. Y Bruno ha calafateado la barca.']] },
      { x: 1890, y: -600, aim: { x: 1890, y: -730 }, label: 'Girar el espejo', foes: { types: ['esqueleto', 'fantasma'], n: 8, level: 8 }, lines: [['voz', 'La última en despertar mira hacia lo alto de la torre.'], ['heroe', '¿Quién la encendió?'], ['voz', '«Nadie», dice. «Cayó del cielo. Y luego vino él a guardarla, y repartió las llaves de la torre entre tres de los suyos.»']] },
    ] },
    { kind: 'bounty', zone: 'faro', camps: ['n2', 'n3', 'n6'], text: 'Quita las tres llaves de la torre a sus guardianes', reward: { level: 15, coins: 150 }, after: [['voz', 'Tres llaves con forma de pez. Encajan una dentro de otra, y la torre se abre.']] },
    { kind: 'boss', zone: 'faro', type: 'orco', level: 2, at: { x: 3000, y: 0 }, text: 'Alguien guarda la luz del faro', cry: '¡Apareció el Orco Verdugo!', lines: [
      ['heroe', 'Un verdugo de las tierras altas. Los suyos no se acercan al agua. Le tienen miedo.'],
      ['heroe', 'A ti también te llamó la luz.'],
      ['heroe', 'Lo siento por ti. Pero esas barcas vuelven a casa.'],
    ], reward: { xp: 200, coins: 250 }, after: [
      ['heroe', 'El faro ha quedado en silencio. Solo queda ella.'],
      ['voz', 'En el suelo brilla una piedra pequeña. El agua de alrededor se aparta, como si pesara demasiado.'],
    ] },
    { kind: 'choice', zone: 'faro', who: 'farero', text: 'Decide con Amaro qué hacer con la luz', lines: [
      ['farero', 'Te dije que llegaría con la marea. ¿Esto es lo que cantaba? No es más grande que un huevo.'],
      ['heroe', 'Pesa como una barca. Y cayó de arriba.'],
      ['farero', 'Tú la has ganado. ¿Qué hacemos con ella?'],
    ], options: [
      { text: 'Guárdala tú, Amaro. Con los espejos girados.', reward: { coins: 150 }, lines: [['farero', 'Otra vez con trabajo, a mi edad. Gracias.'], ['heroe', 'Si vuelve a cantar, tápate los oídos y mándame aviso.']] },
      { text: 'La hundiré donde nadie la oiga.', reward: { xp: 150 }, lines: [['voz', 'El agua se abre hasta el fondo, la recibe y se cierra sin hacer ruido.'], ['farero', 'Bien. Que les cante a los peces.']] },
      { text: 'Me la llevo. Alguien sabrá qué es.', reward: { xp: 75, coins: 75 }, lines: [['farero', 'En la Encrucijada hay un Oráculo. Pregunta allí. Y no duermas cerca de ella.'], ['heroe', 'No pensaba dormir mucho.']] },
    ] },
    { kind: 'exit', zone: 'faro', at: { x: 3200, y: 0 }, label: 'Partir hacia la Encrucijada', text: 'Sal por el otro lado del faro' },
  ],
  sides: [
    { id: 'cangrejos', from: 'red', name: 'Cangrejos fugitivos', text: 'Atrapa los cangrejos de Alma', reward: { xp: 6, coins: 40 }, goal: { flock: { art: 'cangrejo', name: 'el cangrejo', at: [{ x: 380, y: 530 }, { x: 520, y: 545 }, { x: 880, y: 510 }, { x: 300, y: 590 }, { x: 640, y: 530 }] } },
      ask: [['red', 'Se me ha volcado el cubo y hay cinco cangrejos sueltos. Son la cena de mis hijos.'], ['red', 'Corren poco y se cansan enseguida. Acércate a cada uno y ya es tuyo.']], wait: [['red', 'Cinco cangrejos, todos por la orilla. Ve a por ellos sin miedo, que pellizcan flojo.']], thanks: [['red', '¡Los cinco! Uno me ha mirado mal. Ese, el primero a la olla.']] },
    { id: 'plato', from: 'tabera', name: 'El sexto plato', text: 'Averigua para quién es el sexto plato', reward: { xp: 8, coins: 60 }, goal: { clues: [
        { who: 'nereo', lines: [['heroe', 'En la última barca iba alguien a quien nadie nombra. ¿Quién era?'], ['nereo', 'Pescador no era. Un pescador no se deja el cebo en tierra.']] },
        { who: 'mercante', lines: [['heroe', '¿Era de tu gremio quien subió a la última barca?'], ['mercante', '¿Mercante? Qué va. Salió con el delantal puesto. Un mercante antes sale sin pantalones que sin bolsa.']] },
        { who: 'chica', lines: [['chica', '¿El último en subir? Lo vi desde aquí. Llevaba una cuchara al cinto y tarareaba.'], ['heroe', '¿Dormido?'], ['chica', 'Dormido, y afinando.']] }],
        ask: [['tabera', '¿Ya lo sabes? Seis barcas, seis platos, y yo solo recuerdo cinco caras. ¿Quién era?']], options: [
          { text: 'Un mercante de paso.', ok: false, lines: [['tabera', 'Vidal conoce a todos los del gremio. Piénsalo otra vez.']] }, { text: 'Tu cocinero.', lines: [['tabera', '...Mi cocinero. Claro. Por eso el sexto plato lo serví yo, y me quedó salado.'], ['tabera', 'Tráelo de vuelta. Dile que le guardo el fogón.']] }, { text: 'Un pescador nuevo.', ok: false, lines: [['tabera', '¿Sin cebo? Nereo se habría reído de él una semana entera.']] }] },
      ask: [['tabera', 'Seis barcas, seis platos. Pero solo consigo recordar cinco caras. Me falta alguien, y me está volviendo loca.'], ['tabera', 'Pregunta a Nereo, a Vidal y a Marina. Ellos los vieron salir.']], wait: [['tabera', 'Nereo está en el muelle, Vidal en el camino y Marina al oeste.']], thanks: [] },
    { id: 'charcas', from: 'rosalia', name: 'Agua clara', text: 'Limpia las tres charcas enfermas', reward: { xp: 320, coins: 150 }, goal: { cast: true, spots: [
        { x: 1440, y: 740, aim: { x: 1440, y: 680 }, label: 'Limpiar la charca', foes: { types: ['agua', 'limo'], n: 6, level: 4 }, lines: [['voz', 'El agua negra se aclara de golpe. Lo que vivía dentro no está de acuerdo.']] }, { x: 2330, y: -580, aim: { x: 2330, y: -640 }, label: 'Limpiar la charca', foes: { types: ['agua', 'seta'], n: 6, level: 5 }, lines: [['heroe', 'Tranquila. Ya sale lo malo. Aunque sale con dientes.']] }, { x: 2740, y: 640, aim: { x: 2740, y: 580 }, label: 'Limpiar la charca', foes: { types: ['agua', 'zombi'], n: 7, level: 6 }, lines: [['voz', 'Una rana asoma la cabeza, mira el agua limpia y luego mira detrás de ti.']] }] },
      ask: [['rosalia', 'Hay tres charcas que se han puesto negras, y de ellas bebe toda la marisma. Tú sabes hablar con el agua.'], ['heroe', 'Hablar, sí. Que me haga caso es otra cosa.']], wait: [['rosalia', 'Tres charcas negras, lejos del camino. Ten cuidado con lo que salga.']], thanks: [['rosalia', 'Han vuelto las ranas. No sabes lo que me alegra no poder dormir.']] },
    { id: 'platos', from: 'joana', name: 'La cinta azul', text: 'Lleva la cinta de Joana a Bruno, que hizo la barca', reward: { xp: 6, coins: 40 }, goal: { to: 'calafate', hand: [['calafate', 'La reconozco. Se la até yo a la proa, para que diera suerte.'], ['heroe', 'Su hermana dice que él llevaba otra igual.'], ['calafate', 'En la muñeca izquierda. Si lo ves, dile que la barca le espera calafateada.']] },
      ask: [['joana', 'Mi hermano salió con la barca azul. Encontré su cinta en la orilla.'], ['joana', 'Enséñasela a Bruno, el calafate. Él hizo la barca. A lo mejor sabe algo.']], wait: [['joana', 'Bruno está al suroeste, junto al agua.']], thanks: [] },
    { id: 'anillo', from: 'nereo', name: 'El anillo del muelle', text: 'Pesca el anillo de Nereo', reward: { xp: 6, coins: 40 }, goal: { casts: [3, 6], prize: { art: 'anillo', text: '¡El anillo!' }, haul: [
        { art: 'koi', text: 'Una carpa. Te mira muy seria y la devuelves.' }, { art: 'coral', text: 'Un trozo de coral. Bonito, pero no es de oro.' },
        { art: 'rana', text: 'Una rana. Ni siquiera había mordido el anzuelo.' }, { art: 'cangrejo_b', text: 'Un cangrejo. ¿No será de Alma?' }, { art: 'vasijas', text: 'Dos cántaros atados. Alguien los echará de menos.' }, { art: 'loto', text: 'Un nenúfar entero, con raíz y todo.' }] },
      ask: [['nereo', 'Se me ha caído el anillo al agua. Si mi mujer se entera, duermo en la barca.'], ['nereo', 'Aquí tienes mi caña. Cuando pique, tira en el momento justo. A saber cuántas cosas salen antes que el anillo.'], ['heroe', 'El agua y yo nos entendemos. Vamos a pedírselo.']], wait: [['nereo', 'Ahí abajo sigue mi anillo. Cuando quieras, te vuelvo a dejar la caña.']], thanks: [['nereo', 'Me has salvado de algo peor que los monstruos.']] },
  ],
  lessons: lessons('El agua toma otra forma en mis manos. Ya no la empujo. La acompaño.'),
  outro: [['voz', 'Aquella noche se contaron las barcas en Puerto Bruma. Estaban todas.'], ['voz', 'Solo faltaba quien las había traído de vuelta.'], ['voz', 'Y desde lo alto, alguien dejó caer otra luz.']],
  prize: 500,
};
