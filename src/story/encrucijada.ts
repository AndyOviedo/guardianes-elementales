import { arch, at, many, row, scatter } from './build';
import type { Chapter, Zone } from './types';

/** Pasos en los que cambia algo del mapa. */
const MET = 1, REPAIR = 2, OPEN = 5, RODS = 6, TRAIL = 7, JOIN = 9, DEEP = 12, BULL = 13, HALL = 14;

/** Una ciudad con cuatro barrios: cada camino trajo su manera de construir. */
const CIUDAD: Zone = {
  id: 'encrucijada', place: 'La Encrucijada', biome: 'pradera', wood: ['roble', 'pino', 'cerezo', 'pino', 'sauce'],
  bounds: { x0: -1750, y0: -1350, x1: 1750, y1: 1300 }, town: { x0: -1750, y0: -1350, x1: 1750, y1: 1300 }, start: { x: -50, y: 400 },
  roads: [
    { width: 112, points: [{ x: 0, y: 40 }, { x: 800, y: 60 }, { x: 1750, y: 40 }] }, { width: 112, points: [{ x: 0, y: 40 }, { x: -800, y: 20 }, { x: -1680, y: 40 }] },
    { width: 104, points: [{ x: 0, y: 40 }, { x: 10, y: -560 }, { x: 0, y: -1110 }] }, { width: 104, points: [{ x: 0, y: 40 }, { x: -20, y: 620 }, { x: 0, y: 1130 }] },
    { width: 72, points: [{ x: 10, y: -520 }, { x: 560, y: -540 }, { x: 980, y: -560 }] }, { width: 72, points: [{ x: 10, y: -520 }, { x: -560, y: -540 }, { x: -1000, y: -560 }] },
    { width: 72, points: [{ x: -20, y: 640 }, { x: 620, y: 660 }, { x: 1100, y: 640 }] }, { width: 72, points: [{ x: -20, y: 640 }, { x: -620, y: 660 }, { x: -1100, y: 640 }] },
  ],
  paved: [{ x: 0, y: 40, size: 1.35 }, { x: 0, y: -1030, size: 0.8, art: 'plaza_viento' }, { x: 0, y: 1010, size: 0.8, art: 'plaza_agua' }, { x: 1180, y: 50, size: 0.72, art: 'plaza_volcan' }],
  structures: [
    // Oeste: las casas de piedra y paja de Alborada.
    at('posada', -560, -230), at('panaderia', -1010, -230), at('casa', -1420, -230), at('casa_lado', -620, 400), at('casa_lado2', -1050, 400), at('granero', -1470, 420),
    // Norte: madera clara y campanillas de Raízalta.
    at('v_casa', -420, -770), at('v_posada', -870, -790), at('v_molino', 430, -780), at('v_casa', 860, -790), at('v_torre', 250, -1130), at('v_torre_b', -250, -1130), at('v_sagrado', -560, -1130), at('v_sagrado_b', 560, -1130), at('rezo', 0, -1180),
    // Sur: el barrio del canal, como Puerto Bruma.
    at('a_posada', 420, 520), at('a_casa', 900, 510), at('a_almacen', -440, 1000), at('a_cabana', -900, 1000), at('a_casa_lado', 460, 1010), at('a_cabana_lado', 930, 1020), at('fuente', 0, 1010),
    // Este: los talleres de Forja Brasa.
    at('fragua', 560, -210), at('f_casa', 1010, -220), at('f_posada', 1440, -210), at('f_casa_lado', 1290, 440), at('f_granero', 1470, 900),
    ...many([['farol_hierro', -230, -70], ['farol_hierro', 230, -70], ['farol_hierro', -230, 190], ['farol_hierro', 230, 190], ['farol', -760, -60], ['farol', -1240, 110], ['farol', -480, 110], ['f_antorcha', 760, -40], ['f_antorcha', 1260, 130], ['f_farol', 1620, -60], ['f_farol', 1620, 150], ['v_farol', -110, -430], ['v_farol', 120, -640], ['v_farol', -110, -880], ['v_farol_b', 640, -470], ['v_farol_b', -720, -470], ['a_farol', 110, 480], ['a_farol_c', -130, 760], ['a_farol', 720, 730], ['a_farol_c', -730, 730],
      ['puesto_fruta', -330, 330], ['puesto_telas', 330, 330], ['a_puesto', 180, 800], ['f_puesto', 860, 230], ['v_puesto', -270, -610], ['v_puesto_b', 300, -420], ['carreta_toldo', -1560, 130], ['a_carreta', -640, 790], ['f_carreta', 1110, -60], ['carretilla_verdura', -840, 130], ['banco', -130, -90], ['banco', 130, -90], ['banco_piedra', -150, 210], ['v_banco', 470, -600], ['f_banco', 680, 130], ['jardinera', -330, -110], ['jardinera', 330, -110], ['flores', -390, 60], ['v_flores', -330, -930], ['v_flores_b', 330, -930], ['v_hierba', -650, -920], ['campanillas', 700, -930],
      ['barriles', -760, -190], ['f_barriles', 760, -190], ['sacos', -1180, -190], ['cajas', -270, 420], ['a_barriles', 650, 490], ['a_cajas', -660, 980], ['vasijas', 1150, 980], ['v_cajas', -640, -760], ['cajas_carbon', 1240, -180], ['lenera', 1650, 620], ['pebetero', 1400, 120], ['noria', -1260, 880], ['estanque', -1480, 1010], ['a_pila', 240, 1120], ['loto', -1480, 1000],
      ['cerezo', -1180, -560], ['cerezo', 1180, -620], ['roble', -1540, -660], ['roble', 1560, -640], ['v_plata', -1180, -980], ['v_plata_b', 1120, -1010], ['f_arbol', 1630, 330], ['a_sauce', -1180, 640], ['a_sauce_b', 1210, 700], ['sauce', -1620, 640], ['cerezo_joven', -820, 640], ['cerezo_joven', 660, -1180], ['arbusto_flor', -240, -250], ['arbusto_flor', 250, -250], ['arbusto', -1230, 330], ['arbusto', 880, 900]]),
    at('tablon', 190, -130), at('cartel', -230, 20), at('v_cartel', 130, -290), at('a_cartel', 120, 620), at('f_cartel', 330, -40),
    // Lo que dejó roto el ataque.
    at('hoguera_3', 1020, 250, { gone: [REPAIR, 0], scale: 1.3 }), at('hoguera_5', 1085, 262, { gone: [REPAIR, 0] }), at('derrumbe', -1010, 205, { gone: [REPAIR, 1] }), at('brasero', 330, 620, { lit: [REPAIR, 2], scale: 1.6 }), at('campanillas_b', -560, -400, { lit: [REPAIR, 3], scale: 1.2 }),
    // Las cuatro campanas de Nola, una por camino.
    at('campana_tierra', -205, -1075), at('campana_agua', 205, -1075), at('campana_fuego', -150, -900), at('campana_viento', 165, -900),
    ...row('muro', -1700, -1520, -330, 92),
  ],
  animals: [{ art: 'paloma', x: -90, y: 150, roam: 40 }, { art: 'paloma', x: 80, y: 190, roam: 30 }, { art: 'gorrion', x: 210, y: 420, roam: 20 }, { art: 'perro_canela', x: -470, y: 250, roam: 60 }, { art: 'gato_negro', x: 690, y: 880, roam: 40 }, { art: 'gato_dormido', x: -680, y: -180 }, { art: 'gallina', x: -1380, y: 540, roam: 50 }, { art: 'ave', x: 380, y: -1020, roam: 40 }, { art: 'mariposa', x: -480, y: -960, roam: 50 }, { art: 'gaviota', x: 110, y: 930, roam: 40 }, { art: 'conejo_blanco', x: 1500, y: -900, roam: 60 }],
  fires: [{ x: -190, y: 300 }],
  villagers: [
    { id: 'ilda', name: 'Ilda', role: 'Regidora', x: 90, y: -200, look: 'a_abuela', idle: [['ilda', 'Cuatro barrios, cuatro maneras de hacer la sopa y una sola regidora. Duermo poco.', 'sueno']] },
    { id: 'oraculo', name: 'El Oráculo', role: 'Voz del aire', x: 0, y: -1090, look: 'v_anciana', from: MET, idle: [['oraculo', 'Preguntar es gratis. Entender la respuesta, no.', 'silencio']] },
    { id: 'herrera', name: 'Brea', role: 'Armera', x: 560, y: -130, look: 'f_maestra', shop: 'herreria', stall: 'Armería de Brea', idle: [['herrera', 'Aprendí en Forja Brasa. Allí te enseñan a hacer espadas y a discutir.', 'risa']] },
    { id: 'boticario', name: 'Lucio', role: 'Boticario', x: -1010, y: -150, look: 'joven', shop: 'objetos', stall: 'Remedios de Lucio', idle: [['boticario', 'Un remedio para cada mal. Para los Reyes Demonio sigo buscando.', 'sudor']] },
    { id: 'maga', name: 'Sabela', role: 'Maestra de magia', x: -420, y: -690, look: 'v_herbolaria', shop: 'magia', stall: 'Escuela de Sabela', idle: [['maga', 'Por cuarenta lecciones hago a cualquiera mago. Por un buen precio, lo hago en una.', 'brillo']] },
    { id: 'mara', name: 'Mara', role: 'Posadera', x: -480, y: -150, look: 'f_moza', idle: [['mara', 'Hoy tengo la posada llena de gente que no se habla. La sopa los va soltando.', 'animo']] },
    { id: 'tolo', name: 'Tolo', role: 'Granjero de Alborada', x: -760, y: 110, look: 'granjero', idle: [['tolo', 'He venido a vender trigo. Y a comprobar que no me habían engañado: la ciudad existe.', 'sorpresa']] },
    { id: 'nereo', name: 'Nereo', role: 'Pescador de Puerto Bruma', x: 190, y: 890, look: 'a_pescador', idle: [['nereo', 'Esto no es el mar. Es un charco con pretensiones.', 'duda']] },
    { id: 'oren', name: 'Oren', role: 'Fundidor de Forja Brasa', x: 1090, y: 150, look: 'f_viejo', idle: [['oren', 'Aquí a cualquier cosa caliente la llaman horno.', 'enfado']] },
    { id: 'pluma', name: 'Pluma', role: 'Vecina de Raízalta', x: 200, y: -560, look: 'v_nina', small: true, idle: [['pluma', 'He venido con mi abuela. Ella se ha perdido. Yo no.', 'alegria']] },
    { id: 'campanera', name: 'Nola', role: 'Campanera', x: -250, y: -960, look: 'v_musica', idle: [['campanera', 'Cuatro campanas, una por camino. Cuando suenan bien, la ciudad respira.', 'musica']] },
    { id: 'cartero', name: 'Tito', role: 'Cartero', x: 300, y: 130, look: 'nina_b', small: true, idle: [['cartero', 'Antes las cartas solo volaban en las canciones.', 'sudor']] },
    { id: 'bruna', name: 'Bruna', role: 'Cazadora', x: 1500, y: -60, look: 'v_vigia', idle: [['bruna', 'El trueno de la llanura no viene de las nubes. Viene de abajo.', 'miedo']] },
    { id: 'guardia_e', name: 'Ren', role: 'Guardia', x: 1590, y: 120, look: 'soldado', idle: [['guardia_e', 'Nadie sale sin permiso. Bueno, hoy nadie quiere salir.', 'silencio']] },
    { id: 'guardia_o', name: 'Lope', role: 'Guardia', x: -1600, y: -20, look: 'caballero', idle: [['guardia_o', 'Llevo dos horas mirando al oeste. El oeste sigue ahí.', 'sueno']] },
    { id: 'vendedor', name: 'Vidal', role: 'Mercante', x: 330, y: 250, look: 'a_mercader', idle: [['vendedor', 'Yo estuve en Puerto Bruma sin barco. Y ahora estoy aquí sin clientes.', 'triste']] },
    { id: 'tejedor', name: 'Irma', role: 'Tejedora', x: -330, y: 420, look: 'v_tejedora', idle: [['tejedor', 'Estoy haciendo una bandera con cuatro colores. No pegan nada entre sí. Me encanta.', 'amor']] },
    { id: 'nena', name: 'Cata', role: 'Vecina', x: -60, y: 230, look: 'a_nina', small: true, idle: [['nena', '¿Es verdad que una lleva el pelo encendido? ¿Y no se quema la almohada?', 'duda']] },
    { id: 'nene', name: 'Rai', role: 'Vecino', x: 50, y: 250, look: 'nino_b', small: true, idle: [['nene', 'Yo de mayor quiero ser los cuatro.', 'animo']] },
    { id: 'viejo_c', name: 'Abel', role: 'Cronista', x: -140, y: -50, look: 'sabio', idle: [['viejo_c', 'Escribo lo que pasa. Esta semana me he quedado sin tinta dos veces.', 'sudor']] },
    { id: 'canal', name: 'Mirna', role: 'Lavandera', x: -210, y: 1080, look: 'a_vecina', idle: [['canal', 'El agua del canal va cuesta arriba los martes. Ya ni lo comento.', 'sudor']] },
    { id: 'obrero', name: 'Ugo', role: 'Cantero', x: 1000, y: -140, look: 'f_fundidor', idle: [['obrero', 'Se cayó un muro hacia el cielo. Hacia el cielo. Yo ya no sé a quién cobrarle.', 'enfado']] },
  ],
  camps: [],
  chats: [
    { who: ['nena', 'nene'], lines: ['Yo soy la del fuego.', 'Pues yo el de la piedra.', '¡Tú siempre eres la piedra!'] },
    { who: ['tejedor', 'vendedor'], lines: ['¿Esto es azul agua o azul noche?', 'Es azul caro.', 'Entonces agua.'] },
  ],
  finds: [[-1290, 210], [-230, -1250], [1330, -560], [760, 1130], [-1330, 720], [620, -380]].map(([x, y], i) => ({ id: `carta${i + 1}`, item: 'carta', art: 'mapa', x, y })),
  gates: [{ x: 1690, y: 40, to: 'llanura', from: OPEN, label: 'Salir a la Llanura Rota' }],
};

/** Pararrayos de cobre, y el rastro que deja quien viene del norte. */
const POSTS = [[760, -420], [1180, 520], [1760, -560], [2240, 420]], FROST = [[2560, -140], [2860, -560], [3240, -700], [3560, -420]];
const LLANURA: Zone = scatter({
  id: 'llanura', place: 'La Llanura Rota', biome: 'pradera', road: 'camino_barro', wood: ['f_arbol', 'pino', 'f_pino', 'roble'], air: 'hojas',
  bounds: { x0: 0, y0: -1250, x1: 4900, y1: 1250 }, town: { x0: 0, y0: -170, x1: 360, y1: 220 }, start: { x: 170, y: 20 },
  roads: [{ width: 88, points: [{ x: 0, y: 0 }, { x: 700, y: -80 }, { x: 1400, y: 120 }, { x: 2200, y: -60 }, { x: 2900, y: 100 }, { x: 3700, y: -40 }, { x: 4300, y: 90 }, { x: 4900, y: 0 }] }, { width: 56, points: [{ x: 1400, y: 120 }, { x: 1320, y: 860 }] }, { width: 56, points: [{ x: 2200, y: -60 }, { x: 2360, y: -900 }] }, { width: 56, points: [{ x: 3700, y: -40 }, { x: 3640, y: 800 }] }],
  paved: [],
  lakes: [{ x: 1900, y: 860, rx: 330, ry: 170, kind: 'agua' }, { x: 4150, y: -640, rx: 300, ry: 170, kind: 'agua', flip: true }],
  structures: [
    at('farol', 90, -90), at('farol', 90, 130), at('cartel', 360, -70), at('muro', 420, 190), at('muro', 520, 200),
    ...POSTS.map(([x, y], i) => at('f_farol', x, y, { lit: [RODS, i], scale: 1.7 })),
    ...FROST.map(([x, y]) => at('v_plata', x + 78, y - 6)), at('v_plata_b', 3930, -230), at('v_plata', 3700, -330), at('v_plata_b', 3840, 150), at('v_plata', 4060, 30),
    // Ruinas que la llanura se ha ido tragando.
    at('f_muro', 1500, -640), at('f_muro', 1660, -660), at('derrumbe', 2470, -960), at('campanario', 2260, -960), at('f_roca', 980, 900), at('f_roca', 3050, 620), at('f_roca', 3320, 760), at('carreta', 2640, 260, { flip: true }), at('barriles', 2760, 230), at('cajas', 4420, 210), at('carreta_toldo', 4560, -120), at('antorcha', 4690, -90), at('antorcha', 4690, 110),
  ],
  animals: [{ art: 'conejo', x: 260, y: 150, roam: 30 }, { art: 'ciervo', x: 4300, y: 420, roam: 50 }],
  fires: [{ x: 230, y: 110 }, { x: 2480, y: 130 }, { x: 4380, y: -60 }],
  villagers: [
    { id: 'vigia_l', name: 'Gil', role: 'Explorador', x: 320, y: -40, look: 'arquero', idle: [['vigia_l', 'Cuando el suelo se ponga blanco bajo tus pies, no lo pienses. Corre.', 'miedo']] },
    { id: 'hielo_v', name: 'Desconocida', role: 'Viajera del norte', x: 3820, y: -70, look: 'h_hielo', from: TRAIL, until: JOIN + 1, idle: [['hielo_v', 'Detrás de ti.', 'sorpresa']] },
    { id: 'mercader_l', name: 'Dalio', role: 'Mercader', x: 4490, y: -50, look: 'dalio', shop: 'objetos', stall: 'Carro de Dalio', idle: [['mercader_l', 'Vendo pociones y discreción. La discreción se me ha acabado.', 'risa']] },
  ],
  camps: [
    { id: 'l1', x: 640, y: 420, types: ['lobo', 'seta'], n: 10, level: 13 }, { id: 'l2', x: 1100, y: -720, types: ['viento', 'seta'], n: 11, level: 14 }, { id: 'l3', x: 1560, y: 600, types: ['lobo'], n: 11, level: 15, elite: 'Cuernos Rotos' }, { id: 'l4', x: 1950, y: -260, types: ['viento', 'lobo'], n: 11, level: 15 },
    { id: 'l5', x: 2540, y: 560, types: ['golem', 'seta'], n: 10, level: 16 }, { id: 'l6', x: 2960, y: -900, types: ['esqueleto', 'viento'], n: 11, level: 16, elite: 'La Veleta' }, { id: 'l7', x: 3300, y: 320, types: ['lobo', 'esqueleto'], n: 12, level: 17, elite: 'Guardián de la Lluvia' }, { id: 'l8', x: 4060, y: 620, types: ['golem', 'viento'], n: 11, level: 17, elite: 'Guardián de la Piedra' }, { id: 'l9', x: 4480, y: -560, types: ['esqueleto', 'murcielago'], n: 12, level: 17, elite: 'Guardián del Relámpago' },
  ],
  chests: [{ id: 'lc1', x: 1330, y: 960 }, { id: 'lc2', x: 2400, y: -1060 }, { id: 'lc3', x: 3640, y: 920 }, { id: 'lc4', x: 620, y: -900 }],
  finds: [], gates: [{ x: 60, y: 0, to: 'encrucijada', from: OPEN, label: 'Volver a la Encrucijada' }, { x: 4830, y: 0, to: 'laberinto', from: DEEP, label: 'Bajar al laberinto' }],
}, 71, 46, ['f_arbol', 'roble', 'pino', 'arbusto', 'f_roca', 'f_roca_b'], [...POSTS, ...FROST, [3820, -60]].map(([x, y]) => ({ x, y })));

const PILLARS = [[1080, -330], [1560, 320], [1960, -260]];
const LABERINTO: Zone = scatter({
  id: 'laberinto', place: 'El laberinto del trueno', cave: true, biome: 'ruinas', road: 'camino_ceniza', wood: ['f_roca', 'f_roca_b', 'f_roca'],
  bounds: { x0: 0, y0: -900, x1: 4300, y1: 900 }, town: { x0: 0, y0: -150, x1: 340, y1: 190 }, start: { x: 160, y: 20 },
  roads: [{ width: 84, points: [{ x: 0, y: 0 }, { x: 700, y: 40 }, { x: 1500, y: 0 }, { x: 2400, y: 60 }, { x: 3100, y: -40 }, { x: 4300, y: 0 }] }, { width: 56, points: [{ x: 700, y: 40 }, { x: 760, y: 600 }] }, { width: 56, points: [{ x: 2400, y: 60 }, { x: 2440, y: -620 }] }],
  paved: [{ x: 1500, y: 0, size: 1.25 }, { x: 3820, y: 0, size: 1, art: 'plaza_volcan' }],
  lakes: [{ x: 2780, y: 560, rx: 300, ry: 150, kind: 'agua' }],
  structures: [
    at('f_antorcha', 90, -90), at('f_antorcha', 90, 120), at('f_antorcha', 820, -70), at('f_antorcha', 820, 150), at('f_antorcha', 2240, -60), at('f_antorcha', 2240, 170), at('f_antorcha', 3180, -150), at('f_antorcha', 3180, 90), at('pebetero', 3560, -240), at('pebetero', 3560, 250), at('pebetero', 4080, -240), at('pebetero', 4080, 250),
    at('f_muro', 560, -300), at('f_muro', 720, -310), at('f_muro', 560, 330), at('derrumbe', 2500, -700), at('derrumbe', 840, 680), at('orbe', 2620, 130, { lit: [HALL, 0], scale: 1.3 }), at('orbe', 2960, -150, { lit: [HALL, 1], scale: 1.3 }),
    ...PILLARS.flatMap(([x, y], i) => [at('pilar_roto', x, y - 4), at('pilar_trueno', x, y, { gone: [BULL, i] })]),
    ...arch(4200),
  ],
  animals: [], fires: [{ x: 230, y: 100 }, { x: 2330, y: 170 }],
  villagers: [{ id: 'perdido', name: 'Elio', role: 'Albañil perdido', x: 290, y: -50, look: 'vecino', idle: [['perdido', 'Entré a buscar una piedra bonita. De eso hace tres días.', 'sudor']] }],
  camps: [
    { id: 'd1', x: 640, y: 640, types: ['esqueleto', 'murcielago'], n: 11, level: 17 }, { id: 'd2', x: 2420, y: -480, types: ['golem', 'esqueleto'], n: 11, level: 18, elite: 'Portero de Hueso' }, { id: 'd3', x: 3060, y: 300, types: ['fantasma', 'esqueleto'], n: 11, level: 18 }, { id: 'd4', x: 3360, y: -560, types: ['mimico', 'golem'], n: 10, level: 18, elite: 'Arcón Hambriento' },
  ],
  chests: [{ id: 'dc1', x: 760, y: 780 }, { id: 'dc2', x: 2640, y: -760 }, { id: 'dc3', x: 3520, y: 720 }],
  finds: [], gates: [{ x: 60, y: 0, to: 'llanura', from: DEEP, label: 'Salir del laberinto' }],
}, 29, 20, ['f_roca', 'f_roca_b', 'derrumbe'], [...PILLARS, [1500, 0], [1250, 0], [1750, 0], [1500, -400], [1100, 300], [2000, 300], [2640, 170], [2960, -110], [3820, 0], [3600, 0], [4000, 200]].map(([x, y]) => ({ x, y })));

/** Capítulo 1. Los cuatro se encuentran, aprenden a fiarse y dejan de ser cuatro. */
export const ENCRUCIJADA: Chapter = {
  id: 'capitulo_1', v: 1, title: 'Capítulo 1: La Encrucijada', place: 'La Encrucijada', short: 'La Encrucijada', hook: 'Cuatro caminos, una ciudad atacada y cuatro desconocidos que no se fían. Y alguien que llega del norte.',
  hero: 'tierra', party: ['tierra', 'agua', 'fuego', 'viento'], together: MET, peak: 24, zones: [CIUDAD, LLANURA, LABERINTO],
  intro: [
    ['voz', 'Cuatro personas llegaron a la Encrucijada la misma tarde, cada una por su puerta.'],
    ['voz', 'Ninguna conocía a las otras tres.'],
    ['voz', 'Los monstruos llegaron un minuto después.'],
    ['heroe', 'Al centro de la plaza. Que vengan a por mí y no a por ellos.', 'animo'],
  ],
  steps: [
    { kind: 'waves', at: { x: 0, y: 60 }, text: 'Defiende la plaza', reward: { xp: 500, coins: 200 }, waves: [{ types: ['limo', 'lobo'], n: 14, level: 13 }, { types: ['seta', 'viento'], n: 15, level: 14 }, { types: ['esqueleto', 'murcielago'], n: 16, level: 15 }, { types: ['esqueleto', 'lobo'], n: 16, level: 16, elite: 'Rompepuertas' }], after: [
      ['voz', 'El último monstruo cae. Y de pronto, en la plaza, hay cuatro personas con el arma en alto, mirándose.'],
      ['fuego', 'A ver. ¿Quién ha traído a estos bichos?', 'enfado'],
      ['tierra', 'Yo los seguía desde Alborada. Allí salieron de una grieta.'],
      ['agua', 'En Puerto Bruma fue una luz bajo el agua.', 'silencio'],
      ['viento', 'En Raízalta, un silencio.', 'triste'],
      ['fuego', 'En Forja Brasa, mis hornos. ¿A los cuatro? ¿La misma semana?', 'sorpresa'],
      ['tierra', 'No me gusta.', 'sudor'],
      ['agua', 'A nadie le gusta. Por eso conviene hablarlo antes de apuntarnos.', 'idea'],
      ['fuego', 'Yo no estaba apuntando. Es que la espada es larga.', 'sudor'],
    ] },
    { kind: 'talk', who: 'ilda', text: 'Habla con Ilda, la regidora', reward: { coins: 100 }, lines: [
      ['ilda', 'Llegan cuatro desconocidos y mi ciudad arde. Comprenderéis que no os invite a cenar.', 'enfado'],
      ['heroe', 'Venimos a ver al Oráculo.'],
      ['ilda', 'Todo el mundo viene a ver al Oráculo. Primero, arreglad esto: un incendio, un muro caído, la señal del sur apagada y las campanillas del norte mudas.'],
      ['viento', 'Cuatro cosas. Y somos cuatro.', 'idea'],
      ['fuego', 'Casualidad.', 'silencio'],
      ['voz', 'Ahora viajáis en grupo. Pulsa Grupo para elegir con quién juegas: los demás te siguen y se llevan la mitad de la experiencia.'],
      ['voz', 'Hay cosas que solo puede hacer uno de vosotros. Si falta quien toca, el juego te lo dirá.'],
    ] },
    { kind: 'search', free: true, cast: true, text: 'Arregla la ciudad, cada uno con lo suyo', reward: { xp: 500, coins: 200 }, spots: [
      { x: 1050, y: 300, aim: { x: 1050, y: 220 }, needs: 'agua', label: 'Apagar el incendio', lines: [['agua', 'Tranquilo. Nadie va a pelearse contigo.'], ['voz', 'El fuego se encoge, suspira y se apaga.'], ['fuego', 'Le has hablado. Yo también les hablo.', 'sorpresa']] },
      { x: -1010, y: 250, aim: { x: -1010, y: 190 }, needs: 'tierra', label: 'Levantar el muro', lines: [['tierra', 'Arriba. Que hay gente esperando para pasar.', 'animo'], ['voz', 'Las piedras vuelven a su sitio. Una se queda un instante flotando, como si dudara.'], ['tierra', 'Tú también. Abajo.', 'duda']] },
      { x: 330, y: 670, aim: { x: 330, y: 560 }, needs: 'fuego', label: 'Encender la señal del sur', lines: [['fuego', 'Esto sí que sé hacerlo.', 'alegria'], ['voz', 'La señal prende a la primera. En el canal, tres barcas perdidas giran hacia ella.'], ['agua', 'Gracias. Eran de mi pueblo.', 'amor']] },
      { x: -560, y: -350, aim: { x: -560, y: -430 }, needs: 'viento', label: 'Despertar las campanillas', lines: [['viento', 'No están rotas. Están asustadas.', 'triste'], ['voz', 'Un soplo, apenas. Una campanilla contesta. Luego, todas.'], ['tierra', 'Mi aldea también sonaba así por las mañanas.', 'musica']] },
    ] },
    { kind: 'talk', who: 'ilda', text: 'Vuelve con Ilda', reward: { xp: 200, coins: 150 }, lines: [
      ['ilda', 'Lo habéis hecho sin gritaros. Casi.', 'sorpresa'],
      ['fuego', 'Yo no he gritado. He animado.', 'risa'],
      ['ilda', 'El Oráculo os espera arriba, al norte. Dice que lleva una semana preparando té para cinco.'],
      ['heroe', 'Somos cuatro.', 'duda'],
      ['ilda', 'Eso le dije yo.'],
    ] },
    { kind: 'choice', who: 'oraculo', text: 'Habla con el Oráculo, al norte', lines: [
      ['oraculo', 'Tarde. Pero los cuatro. Me vale.', 'alegria'],
      ['oraculo', 'Seis Reyes Demonio han despertado. No se hablan, no se fían, cada uno tira por su lado. Como vosotros esta mañana.'],
      ['agua', '¿Y quién les dijo dónde estaban nuestras casas?'],
      ['oraculo', 'Buena pregunta. La hizo alguien que mira desde arriba. Muy arriba.', 'silencio'],
      ['oraculo', 'El primero está cerca: el Minotauro del Trueno, en un laberinto bajo la Llanura Rota. Juntos podréis. Por separado, no.'],
      ['oraculo', 'Así que decidme. ¿Quién va delante?', 'duda'],
    ], options: [
      { text: 'Nadie. Vamos a la par.', reward: { xp: 400 }, lines: [['oraculo', 'Ocuparéis todo el camino. Me gusta.', 'risa'], ['viento', 'Así nos oiremos.', 'alegria']] },
      { text: 'Quien mejor conozca cada sitio.', reward: { xp: 200, coins: 200 }, lines: [['oraculo', 'Sensato. Aburrido, pero sensato.', 'sueno'], ['tierra', 'Me vale.', 'animo']] },
      { text: 'Quien llegue antes.', reward: { coins: 400 }, lines: [['fuego', 'Por fin alguien que me entiende.', 'alegria'], ['oraculo', 'Ya veo quién gastará más vendas.', 'sudor']] },
    ], after: [['oraculo', 'Y llevad una manta de sobra. Del norte viene alguien a pedir ayuda. No lo dirá. Habrá que notarlo.', 'idea']] },
    { kind: 'exit', to: 'llanura', at: { x: 1690, y: 40 }, label: 'Salir a la Llanura Rota', text: 'Sal por la puerta del este' },
    { kind: 'search', free: true, cast: true, bolts: 1.9, zone: 'llanura', text: 'Despierta los pararrayos y esquiva la tormenta', reward: { xp: 900, coins: 200 }, spots: POSTS.map(([x, y], i) => ({ x, y: y + 46, aim: { x, y: y - 90 }, label: 'Despertar el pararrayos', foes: { types: [['lobo', 'viento'], ['seta', 'golem'], ['viento', 'esqueleto'], ['lobo', 'murcielago']][i], n: 8 + i, level: 14 }, lines: [[['voz', 'El poste zumba. Un rayo cambia de idea a medio camino y cae en él.']], [['fuego', '¡Ja! ¡Ese iba para mí!', 'risa']], [['viento', 'El aire huele a hierro. Ya queda menos.', 'idea']], [['tierra', 'Firme. Este ya no se mueve.', 'animo']]][i] as [string, string][] })), after: [['voz', 'El último rayo cae lejos. El trueno, en cambio, sigue sonando. Bajo tierra.'], ['agua', 'Mirad eso. Escarcha. Aquí, y en esta época.', 'sorpresa']] },
    { kind: 'search', zone: 'llanura', text: 'Sigue el rastro de escarcha', reward: { xp: 500 }, spots: [
      { x: 2560, y: -110, label: 'Mirar la escarcha', lines: [['voz', 'Huellas pequeñas. Cada una ha dejado un cerco de hielo.'], ['tierra', 'Va deprisa. Y no descansa.', 'duda']] },
      { x: 2860, y: -530, label: 'Tocar el hielo', lines: [['fuego', '¡Ay! Quema.', 'sorpresa'], ['agua', 'El hielo quema. Pregúntaselo a cualquiera que viva en él.'], ['voz', 'Dentro del hielo hay una manzana a medio comer.']] },
      { x: 3240, y: -670, label: 'Examinar las estatuas', foes: { types: ['esqueleto', 'viento'], n: 9, level: 15 }, lines: [['voz', 'Nueve monstruos congelados en plena carrera. Todos, de un solo tajo.'], ['viento', 'Escuchad. Crujen.', 'miedo'], ['fuego', 'Ah. Se descongelan. Estupendo.', 'sudor']] },
      { x: 3560, y: -390, label: 'Escuchar', lines: [['voz', 'Detrás de los árboles blancos se oye pelear. Alguien cuenta en voz baja: nueve, diez, once.'], ['heroe', 'Vamos.', 'animo']] },
    ] },
    { kind: 'waves', zone: 'llanura', at: { x: 3820, y: -20 }, text: 'Ayuda a quien pelea entre los árboles blancos', reward: { xp: 700, coins: 200 }, waves: [{ types: ['lobo', 'esqueleto'], n: 13, level: 15 }, { types: ['viento', 'golem'], n: 13, level: 15 }, { types: ['fantasma', 'lobo'], n: 14, level: 16 }, { types: ['esqueleto', 'murcielago'], n: 15, level: 16, elite: 'Heraldo del Trueno' }] },
    { kind: 'talk', zone: 'llanura', who: 'hielo_v', text: 'Habla con la desconocida', joins: 'hielo', reward: { coins: 150 }, lines: [
      ['hielo_v', 'No necesitaba ayuda.', 'silencio'],
      ['fuego', 'Tenías a once encima.', 'enfado'],
      ['hielo_v', 'Doce. Uno estaba detrás de ti.'],
      ['fuego', '...Me cae bien.', 'risa'],
      ['hielo_v', 'Vengo de la tundra. Este año el invierno bajó al valle y no ha vuelto a subir.', 'triste'],
      ['hielo_v', 'Mi gente duerme bajo la nieve. Respiran. No despiertan.', 'triste'],
      ['agua', 'En mi puerto también se durmieron. Volvieron todos.'],
      ['hielo_v', '¿Todos?', 'sorpresa'],
      ['agua', 'Los once.', 'alegria'],
      ['hielo_v', 'He venido a pedir ayuda. Ya está. Lo he dicho.', 'sudor'],
      ['tierra', 'No ha sido para tanto.', 'alegria'],
      ['hielo_v', 'Ha sido horrible.', 'triste'],
    ], after: [['viento', 'El té era para cinco.', 'brillo']] },
    { kind: 'rest', fire: 2, zone: 'llanura', text: 'Descansad en la hoguera, al este', reward: { xp: 400 }, lines: [
      ['voz', 'Cae la noche. El trueno afloja, como si también tuviera sueño.'],
      ['fuego', 'Yo enciendo. No me miréis así, es lo único que hago sin romper nada.', 'alegria'],
      ['tierra', 'Hay pan de Mirta. Está duro. Como tiene que estar.', 'animo'],
      ['hielo', '¿Siempre habláis tanto?', 'duda'],
      ['viento', 'Nos conocimos ayer.', 'sudor'],
      ['hielo', 'Entonces va a ir a peor.', 'silencio'],
      ['agua', 'En la tundra, ¿qué hacéis cuando no se puede dormir?', 'duda'],
      ['hielo', 'Contar. Estrellas, si hay. Lo que tengas delante, si no.', 'sueno'],
      ['fuego', 'Chispas. Una, dos... Oye. Esa no ha subido.', 'sorpresa'],
      ['voz', 'Una chispa se separa de la hoguera y cae hacia un lado, despacio, hasta perderse en la oscuridad.'],
      ['tierra', 'Las piedras de mi aldea hacían lo mismo.', 'miedo'],
      ['viento', 'Alguien está tirando de las cosas. Con mucho cuidado. Como quien prueba.', 'miedo'],
      ['hielo', 'Cinco.', 'silencio'],
      ['fuego', '¿Cinco qué?', 'duda'],
      ['hielo', 'Nada. Estaba contando.', 'amor'],
    ], after: [['voz', 'Amanece. Alguien ha tapado a los que dormían con una manta que nadie había traído.']] },
    { kind: 'bounty', zone: 'llanura', camps: ['l7', 'l8', 'l9'], text: 'Vence a los tres guardianes de la entrada', reward: { xp: 900, coins: 300 }, after: [['voz', 'Con el tercer guardián se apaga el último trueno de la llanura. Al este, la tierra se abre en una escalera.'], ['fuego', 'Abajo. Cómo no. Siempre es abajo.', 'sudor'], ['hielo', 'Abajo se está fresco.', 'alegria']] },
    { kind: 'exit', zone: 'llanura', to: 'laberinto', at: { x: 4830, y: 0 }, label: 'Bajar al laberinto', text: 'Baja al laberinto, al final de la llanura' },
    { kind: 'lure', zone: 'laberinto', type: 'minotauro', level: 9, at: { x: 1500, y: 0 }, pillars: PILLARS.map(([x, y]) => ({ x, y })), text: 'Haz que el Minotauro embista los tres pilares', reward: { xp: 900, coins: 200 }, lines: [
      ['tierra', 'Los golpes no le hacen nada. La piedra de esos pilares le da fuerza.', 'idea'],
      ['fuego', 'Pues se rompen los pilares.', 'animo'],
      ['hielo', 'Con qué. Son más duros que él.', 'duda'],
      ['viento', 'Con él.', 'brillo'],
      ['voz', 'Ponte junto a un pilar y deja que te apunte. Cuando la línea roja se quede quieta, apártate.'],
    ], after: [['voz', 'El tercer pilar se parte en dos. El Minotauro sacude la cabeza, resopla y se pierde corriendo en lo más hondo.'], ['agua', 'Huye. Ahora sí sangra como los demás.', 'sorpresa']] },
    { kind: 'search', cast: true, zone: 'laberinto', text: 'Abrid paso hasta la sala del trono', reward: { xp: 600, coins: 150 }, spots: [
      { x: 2640, y: 180, aim: { x: 2620, y: 70 }, needs: 'hielo', label: 'Congelar el torrente', foes: { types: ['fantasma', 'esqueleto'], n: 11, level: 17 }, lines: [['hielo', 'Quieto.', 'silencio'], ['voz', 'El torrente se para a media caída. Se podría cruzar descalzo, si alguien quisiera perder los pies.'], ['agua', 'Nunca había visto el agua tan callada.', 'sorpresa']] },
      { x: 2960, y: -100, aim: { x: 2960, y: -210 }, needs: 'tierra', label: 'Sostener el techo', foes: { types: ['golem', 'murcielago'], n: 11, level: 17 }, lines: [['tierra', 'Pasad. Yo lo sujeto.', 'animo'], ['hielo', 'Eso pesa más que una casa.', 'sorpresa'], ['tierra', 'Ya. No me hagas reír.', 'sudor']] },
    ] },
    { kind: 'waves', zone: 'laberinto', at: { x: 3400, y: 10 }, text: 'Supera la prueba del Minotauro. Oleada', reward: { xp: 700, coins: 250 },
      host: { type: 'minotauro', name: 'Minotauro del Trueno', at: { x: 3820, y: 0 }, lines: [
        ['minotauro', 'Ni un paso más. Romper pilares lo hace cualquiera que sepa apartarse.', 'enfado'],
        ['minotauro', 'Yo soy un Rey. No levanto la maza contra quien no la merece.', 'silencio'],
        ['fuego', '¿Nos está poniendo condiciones?', 'sorpresa'],
        ['minotauro', 'Una. Mi guardia, tres veces. Quien siga en pie, que venga a buscarme.'],
        ['minotauro', 'Y quedaos con el acero que suelten. Conmigo os va a hacer falta.', 'risa'],
        ['hielo', 'Tres. Sé contar hasta tres.', 'animo'],
      ], says: [['minotauro', 'Una. Mis centinelas tardaban más en caer cuando eran piedra.', 'sorpresa'], ['minotauro', 'Dos. Empiezo a acordarme de por qué me gustaba esto.', 'risa']] },
      waves: [{ types: ['esqueleto', 'murcielago'], n: 7, level: 13 }, { types: ['esqueleto', 'fantasma'], n: 9, level: 13 }, { types: ['golem', 'murcielago', 'esqueleto'], n: 10, level: 14 }],
      after: [
        ['minotauro', 'Tres. Bien. Hacía cien años que nadie me obligaba a levantarme.', 'brillo'],
        ['minotauro', 'Vestíos con lo que habéis ganado. Un Rey sabe esperar.', 'silencio'],
        ['voz', 'Abre Equipo y ponte las piezas nuevas. Cuando quieras pelear, acércate al Minotauro y acepta el combate.'],
      ] },
    { kind: 'boss', zone: 'laberinto', type: 'minotauro', level: 11, at: { x: 3820, y: 0 }, text: 'Derrota al Minotauro del Trueno', cry: '¡El Minotauro del Trueno, Rey Demonio!', reward: { xp: 1200, coins: 600 }, lines: [
      ['heroe', 'Hemos cumplido tu regla. Ahora cumple tú.', 'animo'],
      ['voz', 'El Minotauro golpea el suelo. Cada golpe es un trueno, y cada trueno dice lo mismo: «Mío. Mío. Mío».'],
      ['hielo', 'Once y uno. Este es el uno.', 'brillo'],
    ], after: [
      ['voz', 'El Rey Demonio se deshace en chispas azules. Su maza no cae al suelo: se queda en el aire, gira despacio y se va hacia arriba, hasta tocar el techo.'],
      ['agua', 'Lo mismo que en el faro. Pero al revés.', 'miedo'],
      ['viento', 'Queda un eco. Escuchad.', 'silencio'],
      ['voz', '«Uno», dice alguien, muy lejos, con voz de estar divirtiéndose.'],
    ] },
    { kind: 'exit', zone: 'laberinto', at: { x: 4200, y: 0 }, label: 'Salir a la luz', text: 'Sal del laberinto por el otro lado' },
  ],
  sides: [
    { id: 'conocidos', from: 'mara', name: 'Caras conocidas', text: 'Saluda a quien vino de cada pueblo', reward: { xp: 500, coins: 200 }, goal: { greet: [
      { who: 'tolo', needs: 'tierra', lines: [['tolo', '¡Hombre! ¿Sabes quién ha puesto huevos hoy? Las cuatro. Las cuatro que me trajiste.', 'alegria'], ['tierra', '¿Y Timo?', 'duda'], ['tolo', 'Lleva capa. Una cortina. No le digas que lo he dicho.', 'risa']] },
      { who: 'nereo', needs: 'agua', lines: [['nereo', 'Mira. El anillo. Cosido al guante, por si acaso.', 'alegria'], ['agua', 'Eso no se hace con un anillo.', 'risa'], ['nereo', 'Mi mujer dice lo mismo. Me manda darte las gracias. A mí no me las da.', 'amor']] },
      { who: 'oren', needs: 'fuego', lines: [['oren', 'Los tres hornos siguen encendidos. He venido para decírtelo en persona.', 'brillo'], ['fuego', '¿Tres días de viaje para eso?', 'sorpresa'], ['oren', 'Las cartas no saben dar abrazos. Ven aquí.', 'amor']] },
      { who: 'pluma', needs: 'viento', lines: [['pluma', '¡Mi cometa ya sube! Sube tanto que la perdí. ¡Es lo mejor que me ha pasado!', 'alegria'], ['viento', 'Ya volverá. Las cometas saben dónde viven.', 'idea'], ['pluma', 'Eso dice mi abuela. Cuando la encuentre, se lo cuento.', 'risa']] }] },
      ask: [['mara', 'Tengo a cuatro forasteros que preguntan por vosotros. Uno por cabeza.', 'alegria'], ['mara', 'Pero cada uno quiere ver al suyo, ¿eh? No valen imitaciones.', 'risa']], wait: [['mara', 'Un granjero, un pescador, un fundidor y una niña. Cada uno con quien ya conoce.']], thanks: [['mara', 'Han cenado los cuatro en la misma mesa. Con esto se arreglan más cosas que con espadas.', 'amor']] },
    { id: 'campanas', from: 'campanera', name: 'Las cuatro campanas', text: 'Repite las melodías de Nola', reward: { xp: 400, coins: 200 }, goal: { song: [3, 4, 5] },
      ask: [['campanera', 'Desde el ataque no me fío de mi oído. Yo toco y tú repites. Tres melodías, cada vez más largas.', 'musica']], wait: [['campanera', 'No pasa nada. A mí me costó once años. Cuando quieras, otra vez.', 'animo']], thanks: [['campanera', 'Perfecta. ¿Has oído? Ha contestado una ventana.', 'musica']] },
    { id: 'correo', from: 'cartero', name: 'Correo sin peso', text: 'Recoge las cartas que flotan por la ciudad', reward: { xp: 300, coins: 150 }, goal: { item: 'carta', n: 6 },
      ask: [['cartero', 'Se me han caído seis cartas. Hacia arriba.', 'triste'], ['heroe', '¿Hacia arriba?', 'sorpresa'], ['cartero', 'Sí. Luego se cansan y bajan, pero cada una por su lado.', 'sudor']], wait: [['cartero', 'Seis cartas. Están por los cuatro barrios, un poco por encima del suelo.']], thanks: [['cartero', '¡Las seis! Hay una para el Oráculo. Dice: «Ya lo sabías».', 'risa']] },
    { id: 'cuernos', from: 'bruna', name: 'Cuernos Rotos', text: 'Vence a Cuernos Rotos en la llanura', reward: { xp: 700, coins: 350 }, goal: { elite: 'l3' },
      ask: [['bruna', 'En la llanura hay un lobo con dos cuernos partidos. Los cuernos no son suyos.', 'miedo'], ['bruna', 'Se comió a tres de mis perros. Si te lo cruzas, no seas amable.', 'triste']], wait: [['bruna', 'Al sur del camino, pasado el segundo pararrayos.']], thanks: [['bruna', 'Descansen mis perros. Toma. Y esto, de parte de ellos.', 'amor']] },
  ],
  lessons: {},
  outro: [
    ['voz', 'Aquella noche, en la Encrucijada, sonaron las cuatro campanas a la vez.'],
    ['voz', 'El Oráculo sirvió cinco tazas de té y no dijo «ya os lo dije». Se le notó el esfuerzo.'],
    ['voz', 'Al amanecer llegó una hoja desde el bosque del norte. Alguien había escrito en ella, con prisa, una sola palabra.'],
    ['voz', '«Ayuda».'],
  ],
  prize: 1500,
};
