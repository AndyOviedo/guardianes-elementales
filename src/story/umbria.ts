import { at, many, scatter } from './build';
import { GARGANTA, RIBERA, TRIP, TRIP_SIDES, VIEJO } from './viaje';
import type { Chapter, Point, Step, Structure, Zone } from './types';

/** Pasos en los que cambia algo del mapa. */
const T = TRIP.length, ROOTS = T + 1, ACCUSED = T + 2, LEAVE = T + 3, PARLEY = T + 4, SAP = T + 5, TRUTH = T + 7, LOST = T + 8, JOIN = T + 11, HEART = T + 13, DEEP = T + 14, SILK = T + 15, FREED = T + 16;
const pts = (l: number[][]): Point[] => l.map(([x, y]) => ({ x, y }));

/** Un pueblo a la sombra: cabañas de troncos, setas que alumbran y ni un rayo de sol. */
const PUEBLO: Zone = {
  id: 'umbria', place: 'Umbría', biome: 'bosque', road: 'camino_hoja', wood: ['mangle', 'v_sagrado_b', 'pino', 'mangle_b', 'v_sagrado_b'], air: 'hojas',
  bounds: { x0: -1400, y0: -1050, x1: 1400, y1: 1000 }, town: { x0: -1400, y0: -1050, x1: 1400, y1: 1000 }, start: { x: -1230, y: 60 },
  roads: [
    { width: 96, points: [{ x: -1400, y: 40 }, { x: -700, y: 70 }, { x: 0, y: 40 }, { x: 700, y: 80 }, { x: 1400, y: 40 }] },
    { width: 66, points: [{ x: 0, y: 40 }, { x: -40, y: -380 }, { x: 60, y: -760 }] }, { width: 66, points: [{ x: 0, y: 40 }, { x: 50, y: 420 }, { x: -20, y: 800 }] },
    { width: 58, points: [{ x: -30, y: -400 }, { x: -640, y: -430 }] }, { width: 58, points: [{ x: 50, y: 430 }, { x: 640, y: 500 }] },
  ],
  paved: [{ x: 0, y: 40, size: 0.95, art: 'plaza_viento' }],
  structures: [
    at('cabana', -660, -210), at('cabana_lado', 620, -230), at('cabana', 640, 400), at('cabana_lado2', -700, 390), at('cabana_espalda', -120, 960), at('herbolaria', -560, -640), at('cabana_lado', 470, -720), at('posada', -1060, -330), at('cabana', 1120, -330), at('cabana_lado', 1090, 560), at('cobertizo', -1120, 420),
    // Las tres puertas que han cerrado las raíces.
    at('zarza', -660, -166, { gone: [ROOTS, 0] }), at('zarza', 620, -186, { gone: [ROOTS, 1], flip: true }), at('zarza', 640, 444, { gone: [ROOTS, 2] }), at('zarza_b', 1260, 150, { flip: true }), at('zarza_b', -1290, -120), at('zarza_b', 300, -900),
    at('v_sagrado_seco', 230, -270, { scale: 1.1 }), at('v_sagrado_b', -290, 300, { scale: 1.15 }), at('mangle', -980, 690), at('mangle_b', 900, -820), at('v_sagrado_b', -980, -800), at('mangle', 340, 800), at('v_sagrado_b_seco', 1240, -720), at('pino', -340, -860), at('pino', 860, 820),
    ...many([['seta_luz', -230, -90], ['seta_luz', 240, 170], ['seta_luz', -470, 130], ['seta_luz', 480, 10], ['seta_luz', -130, -540], ['seta_luz', 150, 620], ['seta_luz', -880, 20], ['seta_luz', 900, 160], ['seta_luz', -1190, 190], ['seta_luz', 1210, -60], ['seta_luz', -760, -720], ['seta_luz', 760, 700],
      ['farol_cuerda', -360, -30], ['farol_cuerda', 360, 130], ['farol_cuerda', -60, -660], ['farol_cuerda', -110, 700], ['linterna', -140, 170], ['linterna', 140, -70], ['pozo_musgo', -250, 490], ['lenera', 860, 420], ['lenera', -920, -180], ['barriles', -820, -180], ['cajas', 790, -210], ['sacos', -500, 410], ['banco', -90, -110], ['banco', 90, 200], ['jardinera', -380, -610], ['jardinera', -740, -600], ['cartel_botica', -350, -560],
      ['puesto_pocion', -270, -330], ['puesto_barro', 420, 640], ['carretilla', 300, 360], ['arbusto_flor', -830, 560], ['arbusto', 480, -480], ['arbusto', -1180, -620], ['v_hierba', 720, -560], ['v_flores', -600, 720], ['estanque', -560, 850], ['fuente_roca', 1000, -640], ['rezo', 130, -800]]),
  ],
  animals: [{ art: 'ciervo', x: -440, y: 640, roam: 40 }, { art: 'ave', x: 300, y: -420, roam: 30 }, { art: 'mariposa', x: 110, y: 120, roam: 40 }, { art: 'mariposa_b', x: -260, y: -740, roam: 50 }, { art: 'gato_negro', x: 760, y: 600, roam: 40 }, { art: 'conejo', x: -900, y: 180, roam: 30 }],
  fires: [{ x: -1040, y: 170 }, { x: 180, y: 320 }],
  villagers: [
    { id: 'corteza', name: 'Breno', role: 'Guardabosques', x: -820, y: 130, look: 'v_arquero', idle: [['corteza', 'Conozco este bosque de toda la vida. Esta semana no me saluda.', 'triste']] },
    { id: 'alba_u', name: 'Hilaria', role: 'Herbolaria', x: -560, y: -550, look: 'v_herbolaria', shop: 'objetos', stall: 'Remedios de Hilaria', idle: [['alba_u', 'Esto cura. Esto también. Esto no, pero huele bien.', 'risa']] },
    { id: 'forja_u', name: 'Roque', role: 'Herrero', x: 560, y: -420, look: 'f_guardia', shop: 'herreria', stall: 'Forja de Roque', idle: [['forja_u', 'Forjo con fuego pequeño. El bosque se pone nervioso con el grande.', 'sudor']] },
    { id: 'maga_u', name: 'Ofelia', role: 'Maestra de magia', x: 60, y: -700, look: 'v_anciana', shop: 'magia', stall: 'El círculo de Ofelia', idle: [['maga_u', 'La magia es como el musgo: crece si no la miras.', 'brillo']] },
    { id: 'madre_u', name: 'Sira', role: 'Madre de tres', x: 120, y: 150, look: 'vecina', idle: [['madre_u', 'Tres hijos y ninguno donde lo dejé.', 'sudor']] },
    { id: 'miel_u', name: 'Mateo', role: 'Colmenero', x: 380, y: 420, look: 'f_granjero', idle: [['miel_u', 'Mis abejas salen a buscar flores y vuelven preguntando por dónde se iba.', 'duda']] },
    { id: 'vieja_u', name: 'Nona', role: 'La más vieja', x: -130, y: -40, look: 'abuela_b', idle: [['vieja_u', 'De niña vi a la Guardiana. Estaba igual que ahora. Yo no.', 'risa']] },
    { id: 'lena_u', name: 'Froilán', role: 'Leñador retirado', x: -470, y: 480, look: 'v_anciano', idle: [['lena_u', 'Me retiré el día que un árbol me pidió perdón por caerse.', 'silencio']] },
    { id: 'moza_u', name: 'Delfina', role: 'Posadera', x: -980, y: -220, look: 'moza', idle: [['moza_u', 'Hay sopa de setas. Mañana, también. Ayer, adivina.', 'risa']] },
    { id: 'chico_u', name: 'Quino', role: 'Aprendiz', x: 700, y: 560, look: 'joven', idle: [['chico_u', 'Las hojas caen hacia arriba. Se lo dije a mi padre y me mandó a dormir.', 'enfado']] },
    { id: 'teje_u', name: 'Mina', role: 'Hilandera', x: -40, y: 560, look: 'v_tejedora', idle: [['teje_u', 'Encontré una seda preciosa en el bosque. Fuerte. Pegajosa. Ya no la quiero.', 'miedo']] },
    { id: 'guardia_u', name: 'Saúl', role: 'Centinela', x: 1180, y: 130, look: 'v_guardia', idle: [['guardia_u', 'Por ahí se entra en la Espesura. Salir ya es otra cosa.', 'silencio']] },
    { id: 'flora_0', name: 'Guardiana del bosque', role: 'Nadie sabe de dónde viene', x: 760, y: 170, look: 'h_flora', from: ACCUSED, until: LEAVE, idle: [['flora_0', 'Fuera.', 'enfado']] },
  ],
  camps: [], chests: [{ id: 'uc1', x: -1240, y: 820 }, { id: 'uc2', x: 1240, y: 820 }],
  chats: [{ who: ['madre_u', 'vieja_u'], lines: ['¿Y los niños?', 'Jugando al escondite.', 'Eso me dijeron. Ayer.'] }],
  finds: pts([[-1180, -760], [-240, -900], [830, -560], [1230, 380], [400, 900], [-820, 860]]).map((p, i) => ({ id: `azul${i + 1}`, item: 'seta_azul', art: 'seta_luz_b', ...p })),
  gates: [{ x: -1345, y: 40, to: 'viejo', from: T, label: 'Volver al Bosque Viejo' }, { x: 1340, y: 40, to: 'espesura', from: LEAVE, label: 'Entrar en la Espesura' }],
};

const SPRING = { x: 2620, y: 70 }, SICK = pts([[2330, -560], [3020, -600], [2380, 600], [3130, 540]]), EGGS = pts([[3600, -430], [3720, 430], [3960, -70], [4120, -660], [4110, 620]]);
/** El claro que engaña: cuatro salidas iguales y un muro de zarzas que cierra la zona de norte a sur. */
const GLADE = { x: 4900, y: 0 }, HALF = { x: 450, y: 340 }, FIELD = { y0: -1050, y1: 1050 };
const hedge: Structure[] = [];
for (let x = GLADE.x - HALF.x; x <= GLADE.x + HALF.x + 1; x += 100) if (Math.abs(x - GLADE.x) > 120) for (const y of [GLADE.y - HALF.y, GLADE.y + HALF.y + 40]) hedge.push(at('zarza_b', x, y, { flip: (x / 50) % 4 === 0 }));
for (let y = GLADE.y - HALF.y + 92; y < GLADE.y + HALF.y + 40; y += 92) for (const x of [GLADE.x - HALF.x - 30, GLADE.x + HALF.x + 30]) if (Math.abs(y - GLADE.y - 46) > 120) hedge.push(at('zarza_b', x, y, { flip: x > GLADE.x }));
for (let y = FIELD.y0 + 60; y < FIELD.y1 + 90; y += 92) if (Math.abs(y - GLADE.y) > HALF.y + 20) hedge.push(at('zarza_b', GLADE.x + HALF.x + 30, y, { flip: y % 184 === 0 }));
// La salida buena queda cerrada hasta acertar el camino.
const shutter = [-74, 18, 110].map((y) => at('zarza_b', GLADE.x + HALF.x + 30, y + 40, { gone: [LOST, 99] }));
const around = [[-560, -470], [-300, -500], [-210, -560], [230, -520], [340, -470], [620, -430], [-600, 520], [-330, 560], [240, 580], [420, 540], [640, 470], [-640, -240], [-640, 290], [640, -210], [650, 290]].map(([x, y], i) => at(['mangle', 'v_sagrado_b', 'mangle_b'][i % 3], GLADE.x + x, GLADE.y + y, { flip: i % 2 === 0 }));

const ESPESURA: Zone = scatter({
  id: 'espesura', place: 'La Espesura que cambia', biome: 'bosque', road: 'camino_hoja', wood: ['mangle', 'v_sagrado_b', 'pino', 'mangle_b'], air: 'hojas',
  bounds: { x0: 0, y0: FIELD.y0, x1: 7000, y1: FIELD.y1 }, town: { x0: 0, y0: -170, x1: 360, y1: 210 }, start: { x: 170, y: 20 },
  roads: [{ width: 84, points: [{ x: 0, y: 0 }, { x: 700, y: -60 }, { x: 1300, y: 40 }, { x: 2000, y: -30 }, { x: 2620, y: 120 }, { x: 3300, y: 0 }, { x: 4000, y: 60 }, { x: 4450, y: 0 }, { x: 5350, y: 0 }, { x: 6000, y: 20 }, { x: 7000, y: 0 }] }, { width: 54, points: [{ x: 2620, y: 120 }, { x: 2420, y: 640 }] }, { width: 54, points: [{ x: 2620, y: 120 }, { x: 2960, y: -560 }] }],
  paved: [{ x: 5980, y: 20, size: 1.3, art: 'plaza_volcan' }],
  lakes: [{ x: 1700, y: 760, rx: 280, ry: 150, kind: 'agua' }],
  structures: [
    at('farol_cuerda', 90, -90), at('farol_cuerda', 90, 130), at('cartel', 350, -80), at('seta_luz', 420, 130), at('seta_luz', 1120, -190), at('seta_luz', 1640, 170), at('seta_luz', 2190, -170), at('seta_luz', 3330, -130), at('seta_luz', 3420, 160), at('seta_luz_b', 4330, -140), at('seta_luz_b', 4340, 170),
    at('fuente_roca', SPRING.x, SPRING.y - 30, { scale: 1.15 }), at('seta_luz', SPRING.x - 170, SPRING.y - 40), at('seta_luz', SPRING.x + 170, SPRING.y + 10),
    // Cada árbol enfermo esconde debajo al que volverá a ser.
    ...SICK.flatMap(({ x, y }, i) => [at('v_sagrado', x, y, { grown: [SAP, i], scale: 1.05 }), at('v_sagrado_seco', x, y, { gone: [SAP, i], scale: 1.05 })]),
    at('telarana', 3480, -610), at('telarana', 3880, 640), at('telarana', 4250, -420), at('capullo', 3820, -300), at('capullo_b', 3560, 230), at('capullo', 4200, 380),
    ...hedge, ...shutter, ...around,
    // Donde el Limo Solar se comió la luz.
    at('v_sagrado_seco', 5560, -330), at('mangle_seco', 5800, -420), at('v_sagrado_b_seco', 6150, -440), at('mangle_seco', 6330, -300), at('v_sagrado_seco', 5640, 440), at('mangle_seco', 5960, 500), at('v_sagrado_b_seco', 6280, 420), at('f_roca_b', 5760, 300), at('f_roca_b', 6180, -210),
    // El corazón del bosque, cerrado por sus propias raíces.
    at('zarza', 6640, -70, { gone: [HEART, 0] }), at('zarza', 6640, 30, { gone: [HEART, 0], flip: true }), at('zarza', 6640, 130, { gone: [HEART, 0] }), at('v_sagrado_b', 6640, -210, { scale: 1.3 }), at('v_sagrado_b', 6650, 320, { scale: 1.3 }),
  ],
  animals: [{ art: 'ciervo', x: 560, y: 260, roam: 50 }, { art: 'conejo_blanco', x: 240, y: 160, roam: 30 }, { art: 'mariposa', x: 800, y: -260, roam: 60 }, { art: 'mariposa_b', x: 2500, y: -140, roam: 60 }],
  fires: [{ x: 230, y: 110 }, { x: 2860, y: 190 }, { x: 4300, y: 30 }, { x: 5560, y: 150 }],
  villagers: [
    { id: 'rastro', name: 'Ginebra', role: 'Rastreadora', x: 300, y: -60, look: 'v_vigia', idle: [['rastro', 'Los caminos de aquí se mueven. Yo ya no los sigo: los persigo.', 'sudor']] },
    { id: 'feria', name: 'Dalio', role: 'Mercader', x: 120, y: 90, look: 'dalio', shop: 'objetos', stall: 'Carro de Dalio', idle: [['feria', 'Estaba en la llanura. Me dormí. Ahora estoy aquí. No pregunto.', 'sueno']] },
    ...[[1060, -70], [1560, -480], [2010, 50]].map(([x, y], i) => ({ id: `flora_${i + 1}`, name: 'Guardiana del bosque', role: '', x, y, look: 'h_flora', from: PARLEY, until: PARLEY + 1, turn: i, idle: [['flora_0', 'Atrás.', 'enfado'] as [string, string, 'enfado']] })),
    { id: 'flora_4', name: 'Guardiana del bosque', role: '', x: 4240, y: -60, look: 'h_flora', from: TRUTH, until: TRUTH + 1, idle: [['flora_4', 'Mmm.', 'silencio']] },
    { id: 'flora_5', name: 'Guardiana del bosque', role: '', x: 6080, y: -40, look: 'h_flora', from: JOIN, until: JOIN + 1, idle: [['flora_5', 'Sigues aquí.', 'sorpresa']] },
  ],
  camps: [
    { id: 'e1', x: 760, y: 680, types: ['seta', 'tronco'], n: 9, level: 20 }, { id: 'e2', x: 980, y: -800, types: ['arana'], n: 9, level: 21, elite: 'La Tejedora' }, { id: 'e3', x: 2120, y: -860, types: ['lobo', 'seta'], n: 10, level: 21 },
    { id: 'e4', x: 2690, y: -330, types: ['seta', 'lobo'], n: 8, level: 21 }, { id: 'e5', x: 2760, y: 440, types: ['tronco', 'seta'], n: 8, level: 21 }, { id: 'e6', x: 3480, y: 860, types: ['arana', 'lobo'], n: 10, level: 22, elite: 'Abuelo Astilla' }, { id: 'e7', x: 3340, y: -860, types: ['tronco', 'arana'], n: 10, level: 22 },
    { id: 'e8', x: 6560, y: -820, types: ['fuego', 'tronco'], n: 10, level: 23, elite: 'Rama Quemada' }, { id: 'e9', x: 6500, y: 780, types: ['fuego', 'seta'], n: 10, level: 23 },
  ],
  chests: [{ id: 'ec1', x: 620, y: -860 }, { id: 'ec2', x: 1330, y: 900 }, { id: 'ec3', x: 3180, y: 920 }, { id: 'ec4', x: 4520, y: -880 }, { id: 'ec5', x: 5600, y: 880 }, { id: 'ec6', x: 6860, y: -900 }],
  finds: [], gates: [{ x: 60, y: 0, to: 'umbria', from: LEAVE, label: 'Volver a Umbría' }, { x: 6930, y: 0, to: 'nido', from: DEEP, label: 'Bajar al Nido' }],
}, 53, 62, ['mangle', 'mangle_b', 'v_sagrado_b', 'pino', 'arbusto', 'arbusto_flor', 'seta_luz'], [{ x: 1060, y: -70 }, { x: 1560, y: -480 }, { x: 2010, y: 50 }, { x: 1300, y: -300 }, { x: 1800, y: -240 }, SPRING, ...SICK, ...EGGS, ...[...EGGS, ...SICK, { x: 1060, y: -40 }, { x: 1560, y: -450 }, { x: 2010, y: 80 }].flatMap(({ x, y }) => [170, 300].map((d) => ({ x, y: y + d }))), ...pts([[4900, 0], [4700, 180], [5100, -180], [4700, -180], [5100, 180], [5980, 0], [5750, 150], [5750, -150], [6250, 150], [6250, -100], [5600, 150]])]);

/** Seda de pared a pared: hay que cruzarla toda, y solo cuando afloja. */
const WEB: [Point, Point][] = [[620, 620], [980, 860], [1260, 1260], [1480, 1700], [1940, 1940], [2280, 2120]].map(([a, b]) => [{ x: a, y: -700 }, { x: b, y: 700 }]);
const CAUGHT = pts([[810, -330], [1110, 340], [1420, -360], [1790, 300], [2080, -250]]);
const NIDO: Zone = scatter({
  id: 'nido', place: 'El Nido', cave: true, biome: 'cristal', road: 'camino_barro', wood: ['f_roca', 'mangle_seco', 'f_roca_b'],
  bounds: { x0: 0, y0: -700, x1: 4600, y1: 700 }, town: { x0: 0, y0: -150, x1: 360, y1: 190 }, start: { x: 160, y: 20 },
  roads: [{ width: 84, points: [{ x: 0, y: 0 }, { x: 800, y: 30 }, { x: 1600, y: -30 }, { x: 2400, y: 30 }, { x: 3200, y: -10 }, { x: 4600, y: 0 }] }],
  paved: [{ x: 3960, y: 0, size: 1.2, art: 'plaza_volcan' }],
  structures: [
    at('antorcha', 90, -90), at('antorcha', 90, 120), ...CAUGHT.map(({ x, y }, i) => at(i % 2 ? 'capullo_b' : 'capullo', x, y, { gone: [SILK, i], scale: 1.1 })),
    ...many([['seta_luz_b', 500, -260], ['seta_luz', 520, 240], ['seta_luz_b', 1000, -480], ['seta_luz', 1330, 130], ['seta_luz_b', 1620, 520], ['seta_luz', 1840, -160], ['seta_luz_b', 2160, 430], ['seta_luz', 2460, -260], ['seta_luz_b', 2560, 260], ['seta_luz', 3080, -230], ['seta_luz_b', 3120, 240], ['telarana', 700, -500], ['telarana', 1560, -520], ['telarana', 2400, 540], ['telarana', 3560, -420], ['telarana', 4330, -380], ['telarana', 4330, 470], ['telarana', 3620, 480], ['capullo', 4200, -440], ['capullo_b', 4290, 340], ['capullo_b', 3680, -360], ['capullo', 3500, 360]]),
    // La salida se abre entre dos raíces, con las zarzas cerrando el resto de la pared.
    at('mangle_seco', 4500, -104), at('mangle_seco', 4510, 318), at('seta_luz', 4420, -96), at('seta_luz_b', 4420, 150), ...Array.from({ length: 7 }, (_, i) => [at('zarza_b', 4515, -150 - 86 * i), at('zarza_b', 4515, 236 + 86 * i)]).flat(),
  ],
  animals: [], fires: [{ x: 230, y: 100 }, { x: 2760, y: 150 }],
  villagers: [
    { id: 'libre_a', name: 'Lía', role: 'Hija de Sira', x: 2660, y: 90, look: 'nina', small: true, from: FREED, idle: [['libre_a', 'He ganado al escondite. Nadie me encontró en dos días.', 'alegria']] },
    { id: 'libre_b', name: 'Celso', role: 'Buhonero', x: 2880, y: 110, look: 'a_mercader', from: FREED, shop: 'objetos', stall: 'Lo que Celso salvó', idle: [['libre_b', 'Me envolvieron con la mercancía. Está como nueva. Yo no.', 'sudor']] },
    { id: 'libre_c', name: 'Jara', role: 'Cazadora', x: 2760, y: 250, look: 'arquero', from: FREED, idle: [['libre_c', 'Tiene tres cabezas y ninguna escucha a las otras dos.', 'miedo']] },
  ],
  camps: [{ id: 'n1', x: 3060, y: 540, types: ['arana', 'murcielago'], n: 9, level: 24, elite: 'Ocho Ojos' }],
  chests: [{ id: 'nc1', x: 620, y: 560 }, { id: 'nc2', x: 1960, y: 580 }, { id: 'nc3', x: 3240, y: -560 }],
  finds: [], gates: [{ x: 60, y: 0, to: 'espesura', from: DEEP, label: 'Salir del Nido' }],
}, 37, 14, ['f_roca', 'f_roca_b'], [...CAUGHT, ...pts([[2760, 150], [3400, 0], [3960, 0], [3700, 200], [3700, -200], [4200, 150], [4200, -150]]), ...WEB.flatMap(([a, b]) => [-0.4, -0.2, 0, 0.2, 0.4].map((k) => ({ x: (a.x + b.x) / 2 + (b.x - a.x) * k, y: 1400 * k })))]);

/** Capítulo 2. Un bosque que se defiende de quien viene a ayudarlo. */
export const UMBRIA: Chapter = {
  id: 'capitulo_2', v: 2, title: 'Capítulo 2: El bosque enfermo', place: 'Umbría', short: 'El bosque enfermo', hook: 'El bosque del norte pide ayuda y ataca a quien se la lleva. Alguien lo defiende, y cree que los culpables sois vosotros.',
  hero: 'tierra', party: ['tierra', 'agua', 'fuego', 'viento', 'hielo'], together: 0, peak: 34, zones: [GARGANTA, RIBERA, VIEJO, PUEBLO, ESPESURA, NIDO],
  intro: [
    ['voz', 'Al otro lado del laberinto amanece. Detrás de vosotros, donde cayó el Minotauro, los pilares rotos empiezan a crujir.'],
    ['tierra', 'Eso era lo que sujetaba la montaña.', 'miedo'],
    ['fuego', '¿El Minotauro?', 'sorpresa'],
    ['tierra', 'Los pilares. Los que rompimos.', 'sudor'],
    ['voz', 'Del techo se desprende una roca del tamaño de una casa. Y la cuesta va hacia vosotros.'],
    ['viento', '¡Corred!', 'miedo'],
  ],
  steps: [...TRIP, ...([
    { kind: 'talk', who: 'corteza', text: 'Habla con Breno, el guardabosques', reward: { coins: 150 }, lines: [
      ['voz', 'En Umbría no da el sol desde hace siglos. Hoy tampoco. Pero las hojas secas suben por el aire, despacio, como si llovieran al revés.'],
      ['hielo', 'Otra vez cosas que caen hacia donde no deben.', 'silencio'],
      ['corteza', '¡Por fin! ¿Traéis hachas?', 'animo'],
      ['tierra', 'No.'],
      ['corteza', 'Mejor. La última vez que alguien sacó un hacha, el bosque se la quitó.', 'sudor'],
      ['corteza', 'Anoche las raíces cerraron tres puertas. Hay gente dentro. Y eso que llevamos trescientos años siendo vecinos.', 'triste'],
      ['agua', '¿La hoja la mandaste tú?', 'duda'],
      ['corteza', '¿Qué hoja?', 'sorpresa'],
    ] },
    { kind: 'search', free: true, cast: true, text: 'Abre las puertas que cerraron las raíces', reward: { xp: 900, coins: 250 }, spots: [
      { x: -660, y: -60, aim: { x: -660, y: -190 }, needs: 'fuego', label: 'Quemar las raíces', lines: [['fuego', 'Solo un poquito. Ni se va a enterar.', 'sudor'], ['voz', 'Las raíces arden. Y en lo hondo del bosque, algo grita.'], ['viento', 'Se ha enterado.', 'miedo']] },
      { x: 620, y: -80, aim: { x: 620, y: -210 }, needs: 'hielo', label: 'Congelar las raíces', lines: [['hielo', 'Así no les duele. Creo.', 'duda'], ['voz', 'Se quiebran como cristal. Sale una familia entera con una gallina en brazos.'], ['hielo', 'De nada, gallina.', 'silencio']] },
      { x: 640, y: 550, aim: { x: 640, y: 420 }, label: 'Apartar las raíces', foes: { types: ['tronco', 'seta'], n: 9, level: 20 }, lines: [['heroe', 'Con cuidado. Una a una.', 'animo'], ['voz', 'Debajo de las raíces había algo durmiendo. Ya no duerme.']] },
    ] },
    { kind: 'talk', who: 'flora_0', comes: true, text: 'Alguien sale del bosque', lines: [
      ['flora_0', '¿Quién ha quemado a los míos?', 'enfado'],
      ['fuego', 'Eran raíces.', 'sudor'],
      ['flora_0', 'Eran viejas. Estaban asustadas. Se agarraron a lo primero que encontraron.', 'triste'],
      ['tierra', 'Había gente encerrada.'],
      ['flora_0', 'Siempre hay gente. Llega gente, y al día siguiente mis árboles enferman. No lo explico dos veces.', 'enfado'],
      ['agua', 'Alguien pidió ayuda. Con esta hoja.'],
      ['voz', 'Ella mira la hoja. Un momento. Luego aprieta los labios.'],
      ['flora_0', 'No entréis en la Espesura.', 'silencio'],
    ], after: [['hielo', 'La letra es suya.', 'idea'], ['fuego', '¿Y por qué no lo ha dicho?', 'sorpresa'], ['hielo', 'Porque pedir ayuda es horrible. Ya os lo conté.', 'sudor']] },
    { kind: 'exit', to: 'espesura', at: { x: 1340, y: 40 }, label: 'Entrar en la Espesura', text: 'Entra en la Espesura, al este' },
    { kind: 'parley', zone: 'espesura', every: 2.1, text: 'Acércate a la Guardiana sin pelear', reward: { xp: 1100, coins: 250 }, stands: [
      { at: { x: 1060, y: -40 }, lines: [['flora_0', 'Os dije que no entrarais.', 'enfado'], ['heroe', 'Y yo no he levantado el arma.'], ['flora_0', 'Todavía.', 'silencio']] },
      { at: { x: 1560, y: -450 }, lines: [['flora_0', '¿Por qué no te defiendes?', 'duda'], ['heroe', 'Porque no eres tú quien los ha enfermado.'], ['flora_0', 'Eso ya lo sé yo. Lo que quiero saber es si has sido tú.', 'enfado']] },
      { at: { x: 2010, y: 80 }, lines: [['flora_0', 'Basta. Me canso yo antes que tú. Qué vergüenza.', 'sudor'], ['viento', 'Tus árboles respiran mal. Se oye desde el camino.', 'triste'], ['flora_0', '¿Tú los oyes?', 'sorpresa'], ['viento', 'Cuatro, sobre todo. Los de ahí delante.']] },
    ], after: [['flora_0', 'El manantial todavía está limpio. Si de verdad queréis ayudar, llevadles savia nueva. En un odre. Sin derramarla.'], ['voz', 'El odre gotea y cada golpe derrama un poco. Llénalo en el manantial y llévalo a cada árbol antes de que se vacíe.']] },
    { kind: 'search', free: true, zone: 'espesura', text: 'Lleva savia a los árboles enfermos', reward: { xp: 1300, coins: 300 }, carry: { ...SPRING, label: 'Llenar el odre', secs: 13, name: 'El odre gotea' }, spots: SICK.map(({ x, y }, i) => ({ x, y: y + 40, label: 'Regar las raíces', ...(i % 2 && { foes: { types: ['arana'], n: 8, level: 21 } }), lines: [[['voz', 'El ocre se vuelve verde, hoja por hoja, de abajo arriba.'], ['agua', 'Tenía sed. Solo eso.', 'alegria']], [['voz', 'Entre las raíces hay seda. Blanca, gruesa, pegada como un parche.'], ['hielo', 'Esto no es del árbol.', 'duda']], [['tierra', 'Aguanta, abuelo. Ya llega.', 'animo'], ['voz', 'El tronco cruje. Podría ser un gracias.']], [['voz', 'Una hoja seca se suelta, sube, y a medio camino se lo piensa y cae como debe.'], ['viento', 'Eso es. Hacia abajo.', 'alegria']]][i] as [string, string][] })), after: [['hielo', 'Seda en las cuatro raíces. Alguien se bebe la savia antes de que llegue a las hojas.', 'idea'], ['fuego', 'Arañas. Tenían que ser arañas.', 'miedo'], ['agua', 'La espada te tiembla.', 'risa'], ['fuego', 'Es el viento.', 'sudor'], ['viento', 'No es el viento.', 'risa']] },
    { kind: 'nests', zone: 'espesura', eggs: EGGS, types: ['arana'], level: 20, text: 'Destruye los nidos de arañas', reward: { xp: 1500, coins: 350 }, after: [['voz', 'El último nido se abre como una fruta pasada. Dentro había hojas de Umbría, hebras de la ropa de alguien y un zapato de niño.'], ['tierra', 'Hay gente ahí abajo.', 'miedo']] },
    { kind: 'talk', who: 'flora_4', zone: 'espesura', comes: true, text: 'La Guardiana ha visto los nidos', lines: [
      ['flora_4', 'He contado los nidos. Cinco. En mi bosque. Debajo de mis pies.', 'triste'],
      ['flora_4', 'Y yo echando a los únicos que han venido.', 'silencio'],
      ['fuego', 'Yo quemé a tus viejas. Estamos en paz.', 'sudor'],
      ['flora_4', 'No lo estamos. Pero gracias por no reírte.', 'silencio'],
      ['flora_4', 'La que puso esos huevos vive en el corazón del bosque. Y delante hay otro que se ha comido el sol del claro.', 'miedo'],
      ['flora_4', 'Para llegar hay que pasar por donde los caminos mienten. Seguid a las mariposas. Las luces también querrán guiaros. No les hagáis caso.', 'idea'],
    ] },
    { kind: 'lost', zone: 'espesura', at: GLADE, half: HALF, route: ['n', 'e', 's', 'n', 'e'], foes: { types: ['seta', 'viento'], n: 6, level: 21 }, text: 'Cruza el claro que engaña', reward: { xp: 1300, coins: 300 }, after: [['fuego', 'Hemos pasado cinco veces por el mismo árbol.', 'enfado'], ['hielo', 'Cinco no. Uno. Él ha pasado cinco veces por nosotros.', 'sueno'], ['voz', 'Delante, los árboles están secos y el suelo quema. En medio de todo, algo redondo brilla muy satisfecho.']] },
    { kind: 'waves', zone: 'espesura', at: { x: 5780, y: 20 }, text: 'Supera la prueba del Limo Solar. Oleada', reward: { xp: 1200, coins: 350 },
      host: { type: 'limo_solar', name: 'Limo Solar', at: { x: 6080, y: 20 }, gift: { family: 'cazador', rarity: 1 }, lines: [
        ['limo_solar', '¡Quietos! Os ponéis delante de mi luz.', 'enfado'],
        ['viento', 'Es la luz del bosque.'],
        ['limo_solar', 'Era. Me sienta mejor a mí. Miradme. No, así no. Con la boca más abierta.', 'brillo'],
        ['limo_solar', 'Una estrella no pelea con el público. Primero, los teloneros. Tres actos.', 'musica'],
        ['limo_solar', 'Y coged lo que se les caiga. No pienso brillar delante de gente mal vestida.', 'risa'],
        ['hielo', 'Quiero que se calle.', 'enfado'],
      ], says: [['limo_solar', 'Primer acto. Flojo el vestuario. Mejoradlo.', 'duda'], ['limo_solar', 'Segundo acto. ¿Alguien me estaba mirando a mí? Pues mal.', 'enfado']] },
      waves: [{ types: ['seta', 'fuego'], n: 11, level: 21 }, { types: ['tronco', 'fuego'], n: 11, level: 21 }, { types: ['fuego', 'seta', 'tronco'], n: 13, level: 22 }],
      after: [['limo_solar', 'Ovación. Para mí, por elegiros.', 'musica'], ['limo_solar', 'Vestíos. Cuando estéis presentables, venid y os dejo verme de cerca.', 'brillo'], ['voz', 'Has ganado un conjunto raro completo. Póntelo en Equipo y acepta el combate cuando quieras.']] },
    { kind: 'boss', zone: 'espesura', type: 'limo_solar', level: 17, at: { x: 6080, y: 20 }, text: 'Derrota al Limo Solar', cry: '¡El Limo Solar!', spoils: { family: 'guardian', rarity: 2, slots: ['brazos', 'piernas', 'zapatos'] }, reward: { xp: 1600, coins: 500 }, lines: [['heroe', 'Devuelve el sol.', 'animo'], ['limo_solar', '¿Y quedarme a oscuras? ¿Como vosotros? Qué horror.', 'miedo']], after: [
      ['voz', 'El Limo revienta en mil gotas de luz. Cada una busca una hoja. Por primera vez en siglos, en la Espesura se ve el color de las cosas.'],
      ['agua', 'Es verde. Todo es verde.', 'alegria'],
      ['fuego', '¿Y de qué creías que era?', 'risa'],
    ] },
    { kind: 'talk', who: 'flora_5', zone: 'espesura', text: 'Habla con la Guardiana', joins: 'flora', reward: { coins: 200 }, lines: [
      ['flora_5', 'Trescientos años cuidando esto. Hoy lo he visto con luz. Es más feo de lo que pensaba.', 'sudor'],
      ['flora_5', 'Me gusta mucho.', 'amor'],
      ['tierra', 'La hoja la escribiste tú.'],
      ['flora_5', 'La escribí de noche. Por la mañana me arrepentí. Pero el viento ya se la había llevado.', 'sudor'],
      ['viento', 'De nada.', 'risa'],
      ['flora_5', 'La Hidra tiene a tres vecinos de Umbría. Y a mi árbol más viejo. Yo sola no puedo.', 'triste'],
      ['hielo', '¿Ves? No ha sido para tanto.', 'alegria'],
      ['flora_5', 'Ha sido espantoso.', 'sudor'],
      ['hielo', 'Sí.', 'risa'],
    ], after: [['viento', 'Ya somos seis. Como ellos.', 'brillo']] },
    { kind: 'rest', fire: 3, zone: 'espesura', text: 'Descansad en la hoguera del claro', reward: { xp: 700 }, lines: [
      ['voz', 'Esa noche la hoguera se enciende muy despacio, con ramas que ya estaban en el suelo.'],
      ['flora', '¿Has pedido permiso?', 'sorpresa'],
      ['fuego', 'A cada una. Por si acaso.', 'sudor'],
      ['tierra', 'En mi aldea hay un roble. Le cuento cosas.', 'silencio'],
      ['flora', '¿Y qué dice?', 'duda'],
      ['tierra', 'Nada. Es lo mejor que tiene.', 'risa'],
      ['agua', 'Oye, ¿las hojas subían antes de las arañas o después?', 'idea'],
      ['flora', 'Antes. Una noche todas miraron hacia arriba. Como si alguien las hubiera llamado por su nombre.', 'miedo'],
      ['hielo', 'Mi nieve. Su martillo. Tus hojas. Alguien afloja las cosas, y luego entran los Reyes.', 'idea'],
      ['viento', 'Seis Reyes y una mano.', 'miedo'],
      ['fuego', 'Dormid. Yo vigilo.', 'animo'],
      ['voz', 'Fue la primera en dormirse.'],
    ], after: [['voz', 'Al amanecer, cada uno tiene una hoja verde sobre la manta. Nadie pregunta.']] },
    { kind: 'search', cast: true, zone: 'espesura', text: 'Abre el corazón del bosque', reward: { xp: 700, coins: 200 }, spots: [
      { x: 6530, y: 50, aim: { x: 6640, y: 20 }, needs: 'flora', label: 'Hablar con las raíces', lines: [['flora', 'Soy yo. Vengo con amigos. Sí, ya sé lo que dije de la gente.', 'sudor'], ['voz', 'Las raíces se apartan sin hacer ruido, una detrás de otra, como quien abre una cortina.'], ['fuego', 'Tres puertas quemando y congelando. Y era preguntar.', 'sorpresa']] },
    ] },
    { kind: 'exit', zone: 'espesura', to: 'nido', at: { x: 6930, y: 0 }, label: 'Bajar al Nido', text: 'Baja al Nido' },
    { kind: 'search', free: true, zone: 'nido', threads: WEB, guard: { types: ['arana'], n: 5, level: 22 }, text: 'Libera a los atrapados sin tocar los hilos tensos', reward: { xp: 1600, coins: 400 }, spots: CAUGHT.map(({ x, y }, i) => ({ x, y: y + 24, label: 'Abrir el capullo', ...(i === 3 && { foes: { types: ['arana', 'murcielago'], n: 8, level: 22 } }), lines: [[['libre_a', '¿Me has encontrado tú? Entonces te toca contar.', 'alegria']], [['libre_b', '¡Género fresco! Ay. ¡Aire! Quería decir aire.', 'sudor']], [['voz', 'Dentro solo hay una cabra. Mira al grupo como si llegara tarde.'], ['tierra', 'Ven. Despacito.', 'amor']], [['voz', 'Este capullo pesa demasiado poco. Y se mueve demasiado.'], ['fuego', 'No lo abras. Ah. Lo has abierto.', 'miedo']], [['libre_c', 'Callad. Ella nota la voz. Cada hilo llega hasta su trono.', 'miedo'], ['flora', 'Id a la hoguera. Nosotros subimos el volumen.', 'animo']]][i] as [string, string][] })), after: [['voz', 'Al cortar el último capullo, toda la seda de la cueva vibra a la vez. Al fondo, tres voces dicen «pasad» con medio segundo de diferencia.']] },
    { kind: 'waves', zone: 'nido', at: { x: 3560, y: 10 }, text: 'Supera la prueba de la Hidra. Oleada', reward: { xp: 1500, coins: 450 },
      host: { type: 'hidrarana', name: 'Hidra Arácnida', at: { x: 3960, y: 0 }, gift: { family: 'cazador', rarity: 2 }, lines: [
        ['hidrarana', 'Visitas. Comida. No, visitas. ¡Callaos las dos!', 'enfado'],
        ['flora', 'Devuélveme mi árbol.', 'enfado'],
        ['hidrarana', 'Una reina no se levanta por cualquiera. Votemos. ¿Nos los comemos ya? Una. ¿Después de un baile? Dos.', 'duda'],
        ['hidrarana', 'Aprobado. Mis hijos, tres veces. Si quedáis en pie, bajo yo. Con las tres.', 'risa'],
        ['hidrarana', 'Os tejerán buena ropa para la ocasión. Somos tres monstruos, no tres maleducadas.', 'brillo'],
        ['fuego', 'Odio este sitio.', 'miedo'],
      ], says: [['hidrarana', 'Ese era mi favorito. Mentira. El tuyo. No, el mío.', 'triste'], ['hidrarana', 'Nueva votación. Dos a favor de huir. Una en contra. Gana la una.', 'sudor']] },
      waves: [{ types: ['arana'], n: 10, level: 21 }, { types: ['arana', 'murcielago'], n: 11, level: 21 }, { types: ['arana', 'tronco', 'murcielago'], n: 13, level: 22, elite: 'Primogénita' }],
      after: [['hidrarana', 'Unanimidad. Es la primera vez. Estoy emocionada. Yo no. Yo un poco.', 'sorpresa'], ['hidrarana', 'Poneos la seda. Hoy bajo de verdad.', 'silencio'], ['voz', 'Has ganado un conjunto épico completo. Abre Equipo, póntelo y acepta el combate cuando quieras.']] },
    { kind: 'boss', zone: 'nido', type: 'hidrarana', level: 18, at: { x: 3960, y: 0 }, text: 'Derrota a la Hidra Arácnida', cry: '¡La Hidra Arácnida, Rey Demonio!', spoils: { family: 'arcano', rarity: 2, slots: ['arma', 'torso', 'cabeza'] }, reward: { xp: 2400, coins: 900 }, lines: [['flora', 'Este bosque tiene guardiana.', 'animo'], ['hidrarana', 'Y nosotras, hambre. En eso sí estamos de acuerdo.', 'risa']], after: [
      ['voz', 'Las tres cabezas caen una tras otra. La última todavía discute.'],
      ['voz', 'La seda se deshace. Arriba, muy arriba, el árbol más viejo del bosque bebe por primera vez en semanas.'],
      ['flora', 'Lo oigo. Está bebiendo. Qué ruido hace.', 'alegria'],
      ['voz', 'De los restos de la Hidra se levanta una gota de veneno. Sube girando, despacio, y desaparece en la piedra.'],
      ['voz', '«Dos», dice la misma voz de siempre. Esta vez, un poco más cerca.'],
      ['hielo', 'También cuenta.', 'silencio'],
    ] },
    { kind: 'exit', zone: 'nido', at: { x: 4500, y: 0 }, label: 'Salir al aire libre', text: 'Sal del Nido por el otro lado' },
  ] as Step[]).map((q): Step => ({ ...q, zone: q.zone ?? 'umbria' }))],
  sides: [
    ...TRIP_SIDES,
    { id: 'setas_azules', from: 'alba_u', name: 'Setas que no duermen', text: 'Recoge setas violetas por Umbría', reward: { xp: 500, coins: 250 }, goal: { item: 'seta_azul', n: 6 },
      ask: [['alba_u', 'Necesito seis setas violetas. Las azules no, que esas son el alumbrado público.', 'idea']], wait: [['alba_u', 'Violetas. Están en los bordes del pueblo. Si te habla alguna, esa no la cojas.']], thanks: [['alba_u', 'Seis. Y ninguna ha dicho nada. Buena cosecha.', 'alegria']] },
    { id: 'escondite', from: 'madre_u', name: 'El escondite más largo', text: 'Encuentra a quienes se esconden', reward: { xp: 600, coins: 250 }, goal: { hints: ['Le gusta oír caer el agua, al noreste', 'Huele a pescado que no hay, al suroeste', 'Detrás de las ruedas que rezan, al norte'], spots: [
      { x: 1000, y: -590, label: 'Mirar detrás de la fuente', lines: [['voz', 'Un niño empapado levanta un dedo: silencio.'], ['heroe', 'Te busca tu madre.'], ['voz', '«¿Cuál de las dos veces?»', 'duda']] },
      { x: -560, y: 900, label: 'Mirar entre los juncos', lines: [['voz', 'No es un niño. Es un señor de otro pueblo, con una caña seca en la boca.', 'sorpresa'], ['voz', '«Pasaba por aquí y me dejaron jugar», dice. «Nadie me avisó de que ya había terminado».', 'sudor']] },
      { x: 130, y: -745, label: 'Mirar detrás de las ruedas', lines: [['voz', 'Dos zapatos asoman por debajo. Falta uno para hacer dos pares.'], ['voz', '«Mi hermana Lía se escondió mejor», dice el niño. «En el bosque».', 'miedo']] },
    ] }, ask: [['madre_u', 'Mis tres hijos juegan al escondite desde ayer. Ganan ellos.', 'sudor'], ['madre_u', 'Oído fino y buena vista. Yo ya he gastado los dos.', 'triste']], wait: [['madre_u', 'Les he oído reír. Eso es lo que más rabia da.', 'enfado']], thanks: [['madre_u', 'Dos hijos y un señor. Me falta Lía. Si entráis en la Espesura, llamadla por su nombre.', 'triste']] },
    { id: 'miel', from: 'miel_u', name: 'Quién se comió la miel', text: 'Pregunta por la miel que falta', reward: { xp: 500, coins: 300 }, goal: { clues: [
      { who: 'vieja_u', lines: [['vieja_u', '¿La miel? Yo no tengo dientes ni para eso. Pero anoche oí masticar. A alguien sin prisa.', 'risa']] },
      { who: 'chico_u', lines: [['chico_u', 'Vi huellas. Cuatro patas, pequeñas. Y un cascabel. Hacía «tilín».', 'idea']] },
      { who: 'moza_u', lines: [['moza_u', 'En la posada el gato lleva dos días sin querer pescado. Y eso que su cascabel se pega a todo.', 'duda']] },
    ], ask: [['miel_u', '¿Y bien? ¿Quién se ha comido mi miel?', 'duda']], options: [
      { text: 'Un oso del bosque', ok: false, lines: [['miel_u', '¿Un oso con cascabel? Vuelve a pensarlo.', 'duda']] },
      { text: 'Nona, la más vieja', ok: false, lines: [['miel_u', 'Nona tiene dos patas. Las conté en la boda.', 'risa']] },
      { text: 'El gato negro', lines: [['miel_u', '¡Ese gato! Con razón ronroneaba en el tarro.', 'sorpresa'], ['miel_u', 'Le pondré una cuchara. Con modales se convive mejor.', 'risa']] },
    ] }, ask: [['miel_u', 'Falta un tarro entero. Las abejas no han sido: se lo he preguntado.', 'enfado'], ['miel_u', 'Nona, Quino y Delfina andaban cerca. Pregúntales tú, que a mí se me nota el enfado.']], wait: [['miel_u', 'Nona, Quino y Delfina. Alguien vio algo.']], thanks: [] },
    { id: 'tejedora', from: 'rastro', name: 'La Tejedora', text: 'Vence a La Tejedora en la Espesura', reward: { xp: 900, coins: 400 }, goal: { elite: 'e2' },
      ask: [['rastro', 'Hay una araña que teje retratos. He visto el mío.', 'miedo'], ['rastro', 'Me sacó muy favorecida. Aun así, prefiero que no lo termine.', 'sudor']], wait: [['rastro', 'Al norte, antes de donde estaba la Guardiana.']], thanks: [['rastro', 'El retrato me lo quedo. Está muy bien hecho.', 'brillo']] },
  ],
  lessons: {},
  outro: [
    ['voz', 'Umbría celebró la primera fiesta con sol de su historia. Duró diez minutos. Luego todos se pusieron a la sombra, que es donde se está bien.'],
    ['voz', 'Sira contó tres hijos, una vez detrás de otra, hasta quedarse sin voz.'],
    ['flora', 'Nunca he salido del bosque.', 'miedo'],
    ['tierra', 'Yo tampoco había salido de mi aldea. Se echa de menos. Y luego se lleva dentro.', 'amor'],
    ['voz', 'Solo una persona miraba al norte. Sobre la tundra, el cielo crepitaba en azul, y los rayos no caían: subían.'],
    ['hielo', 'Eso es mi casa.', 'silencio'],
  ],
  prize: 2500,
};
