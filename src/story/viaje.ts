import { at, many, scatter } from './build';
import type { Point, Side, Step, Structure, Zone } from './types';

/** Pasos del viaje en los que cambia algo del mapa. */
const CARGO = 2, PASS = 4, ICE = 5, BANK = 8, LAST = 11;
const pts = (l: number[][]): Point[] => l.map(([x, y]) => ({ x, y }));

/** Los bultos de la caravana: unos respiran y otros no. */
const LOAD = pts([[2140, -60], [2290, 270], [2470, -250], [2660, 130], [2160, 130], [2700, -60]]);
/** La garganta por la que se sale del laberinto: primero un pasillo entre riscos y luego un paso lleno de peajeros. */
const pass: Structure[] = Array.from({ length: 13 }, (_, i) => [at('risco', 50 + i * 150, -176 - (i % 3) * 14, { flip: i % 2 === 0, scale: 1 + (i % 4) * 0.05 }), at('risco', 20 + i * 150, 322 + (i % 2) * 16, { flip: i % 3 === 0, scale: 1 + ((i + 2) % 4) * 0.05 })]).flat();
export const GARGANTA: Zone = scatter({
  id: 'garganta', place: 'Garganta del Toro', biome: 'ruinas', road: 'camino_barro', wood: ['risco', 'risco', 'pino', 'risco'],
  bounds: { x0: 0, y0: -780, x1: 4700, y1: 780 }, town: { x0: 2050, y0: -340, x1: 2780, y1: 370 }, start: { x: 230, y: 50 },
  roads: [{ width: 92, points: [{ x: 0, y: 50 }, { x: 900, y: 60 }, { x: 1960, y: 40 }, { x: 2700, y: 20 }, { x: 3300, y: 60 }, { x: 4000, y: -30 }, { x: 4700, y: 0 }] }],
  paved: [],
  structures: [
    ...pass, at('pilar_roto', 130, -60), at('pilar_roto', 110, 210, { flip: true }), at('risco_b', 640, -30), at('risco_b', 980, 190), at('risco_b', 1290, 10, { flip: true }), at('risco_b', 1590, 170),
    at('carreta_toldo', 2250, -140), at('carreta_toldo', 2590, -150, { flip: true }), at('carreta', 2620, 290), at('puesto_pocion', 2420, -270), at('farol_cuerda', 2100, -150), at('farol_cuerda', 2740, 240), at('sacos', 2370, 330),
    ...LOAD.map(({ x, y }, i) => at(['cajas', 'barriles', 'cajas', 'cajas', 'barriles', 'cajas'][i], x, y, { gone: [CARGO, i], scale: 0.9 })),
    ...many([['cartel', 2860, -60], ['f_valla', 3120, -60], ['f_valla_b', 3120, 190], ['antorcha', 3060, -60], ['antorcha', 3060, 180], ['antorcha', 4560, -100], ['antorcha', 4560, 120]]),
  ],
  animals: [{ art: 'ave_b', x: 2480, y: 250, roam: 40 }, { art: 'perro_echado', x: 2340, y: 150, roam: 0 }], fires: [{ x: 2450, y: 110 }, { x: 4380, y: 130 }],
  villagers: [
    { id: 'casilda', name: 'Casilda', role: 'Jefa de la caravana', x: 2330, y: 10, look: 'a_mercader', idle: [['casilda', 'Treinta años de caminos y nunca me había mordido una caja.', 'enfado']] },
    { id: 'gines', name: 'Ginés', role: 'Mulero sin mulas', x: 2540, y: 190, look: 'f_granjero', idle: [['gines', 'Las mulas se fueron antes que nosotros. Siempre han sido más listas.', 'sudor']] },
    { id: 'tobias', name: 'Tobías', role: 'Herrero ambulante', x: 2200, y: 200, look: 'f_guardia', shop: 'herreria', stall: 'Forja con ruedas', idle: [['tobias', 'Aquí se vende lo que no se ha caído por el barranco.', 'risa']] },
    { id: 'prisca', name: 'Prisca', role: 'Boticaria de camino', x: 2420, y: -190, look: 'v_tejedora', shop: 'objetos', stall: 'Remedios para el viaje', idle: [['prisca', 'Ungüento para golpes. ¿Os ha perseguido una roca? Entonces, dos.', 'idea']] },
  ],
  camps: [
    { id: 'g1', x: 3400, y: -360, types: ['esqueleto', 'murcielago'], n: 11, level: 16, elite: 'Don Cuota' }, { id: 'g2', x: 3720, y: 400, types: ['zombi', 'esqueleto'], n: 11, level: 16, elite: 'Doña Multa' }, { id: 'g3', x: 4120, y: -240, types: ['golem', 'esqueleto'], n: 10, level: 17, elite: 'El Recargo' },
    { id: 'g4', x: 3080, y: 590, types: ['murcielago', 'zombi'], n: 10, level: 15 }, { id: 'g5', x: 3000, y: -570, types: ['esqueleto'], n: 9, level: 15 }, { id: 'g6', x: 4240, y: 520, types: ['golem', 'murcielago'], n: 9, level: 16 }, { id: 'g7', x: 1600, y: -560, types: ['fantasma', 'murcielago'], n: 9, level: 16 }, { id: 'g8', x: 1500, y: 600, types: ['zombi'], n: 9, level: 15 },
  ],
  chests: [{ id: 'gc1', x: 900, y: -600 }, { id: 'gc2', x: 820, y: 640 }, { id: 'gc3', x: 4540, y: -600 }],
  finds: pts([[1960, -560], [2860, 660], [3300, -640], [3560, 650], [3900, -620]]).map((p, i) => ({ id: `herradura${i + 1}`, item: 'saco', ...p })),
  gates: [{ x: 4650, y: 0, to: 'ribera', from: PASS, label: 'Bajar hacia el río' }],
}, 71, 34, ['risco', 'risco_b', 'pino', 'arbusto', 'risco_b']);

const RIVER = [1320, 2520];
/** Un río con dos brazos. No hay puente: hay que hacerlo. */
export const RIBERA: Zone = scatter({
  id: 'ribera', place: 'El río de dos brazos', biome: 'pradera', road: 'camino_hoja', wood: ['sauce', 'roble', 'a_sauce', 'pino'], air: 'hojas',
  bounds: { x0: 0, y0: -860, x1: 5600, y1: 860 }, town: { x0: 0, y0: -200, x1: 420, y1: 260 }, start: { x: 170, y: 20 },
  roads: [{ width: 88, points: [{ x: 0, y: 0 }, { x: 560, y: 40 }, { x: 1110, y: 20 }] }, { width: 80, points: [{ x: 1530, y: 20 }, { x: 1920, y: 60 }, { x: 2310, y: 20 }] }, { width: 92, points: [{ x: 2730, y: 20 }, { x: 3600, y: 0 }, { x: 4500, y: 40 }, { x: 5600, y: 0 }] }],
  paved: [],
  lakes: RIVER.map((x, i) => ({ x, y: 0, rx: 190, ry: 1090, kind: 'rio' as const, flip: !!i })),
  decks: [{ x0: 1090, y0: -46, x1: 1550, y1: 92, grown: [ICE, 0] }, { x0: 2290, y0: -46, x1: 2540, y1: 92, grown: [ICE, 1] }, { x0: 2520, y0: -46, x1: 2750, y1: 92, grown: [ICE, 2] }],
  structures: [at('sacos', 930, 290), at('cobertizo_pesca', 700, -130), at('farol_cuerda', 1060, -110), at('farol_cuerda', 1590, -90), at('farol_cuerda', 2250, 160), at('farol_cuerda', 2800, -90),
    ...many([['juncos', 1110, -330], ['juncos', 1540, 340], ['juncos', 2310, -420], ['juncos', 2740, 380], ['juncos', 1100, 560], ['charco', 1900, 330], ['cartel', 2960, -70], ['cartel', 5380, -80]])],
  animals: [{ art: 'rana', x: 1040, y: 260, roam: 30 }, { art: 'rana_b', x: 1600, y: -260, roam: 30 }, { art: 'mariposa', x: 480, y: -90, roam: 60 }], fires: [{ x: 620, y: 150 }, { x: 2900, y: 130 }, { x: 4560, y: 150 }],
  villagers: [{ id: 'ulpiano', name: 'Ulpiano', role: 'Barquero sin barca', x: 860, y: 140, look: 'a_pescador', idle: [['ulpiano', 'El río iba hacia abajo. Me parecía una costumbre estupenda.', 'triste']] }],
  camps: [
    { id: 'r1', x: 620, y: -520, types: ['limo', 'viento'], n: 11, level: 16 }, { id: 'r2', x: 560, y: 590, types: ['agua', 'limo'], n: 10, level: 16 }, { id: 'r3', x: 1920, y: -470, types: ['agua', 'viento'], n: 11, level: 17, elite: 'Bigotes' }, { id: 'r4', x: 1920, y: 540, types: ['seta', 'agua'], n: 11, level: 17 },
    { id: 'r5', x: 4880, y: -430, types: ['lobo', 'seta'], n: 11, level: 17 }, { id: 'r6', x: 4900, y: 470, types: ['viento', 'lobo'], n: 11, level: 17 }, { id: 'r7', x: 5260, y: 30, types: ['lobo', 'viento'], n: 10, level: 17, elite: 'Pelo Pincho' }, { id: 'r8', x: 4480, y: -660, types: ['seta', 'limo'], n: 10, level: 16 }, { id: 'r9', x: 4440, y: 660, types: ['limo', 'viento'], n: 10, level: 16 },
  ],
  chests: [{ id: 'rc1', x: 160, y: 700 }, { id: 'rc2', x: 1920, y: -760 }, { id: 'rc3', x: 2960, y: 720 }, { id: 'rc4', x: 5420, y: -720 }],
  finds: [], gates: [{ x: 60, y: 0, to: 'garganta', from: PASS, label: 'Volver a la garganta' }, { x: 5550, y: 0, to: 'viejo', from: BANK, label: 'Entrar en el Bosque Viejo' }],
}, 83, 40, ['sauce', 'roble', 'arbusto', 'arbusto_flor', 'cerezo'], [...pts([[3000, 0], [3000, 260], [3000, -260], [1050, 20], [2230, 20], [1590, 20]]), ...Array.from({ length: 24 }, (_, i) => ({ x: 3100 + (i % 8) * 180, y: [-330, 0, 330][Math.floor(i / 8)] }))]);

const LEAF = pts([[760, -60], [1240, -470], [1760, 330], [2300, -360], [2760, 260], [3180, -60]]);
/** El bosque por el que nadie pasa ya: la hoja sabe el camino. */
export const VIEJO: Zone = scatter({
  id: 'viejo', place: 'El Bosque Viejo', biome: 'bosque', road: 'camino_hoja', wood: ['mangle', 'v_sagrado_b', 'pino', 'mangle_b', 'roble'], air: 'hojas',
  bounds: { x0: 0, y0: -980, x1: 5200, y1: 980 }, town: { x0: 0, y0: -260, x1: 520, y1: 280 }, start: { x: 170, y: 20 },
  roads: [{ width: 74, points: [{ x: 0, y: 0 }, { x: 760, y: -40 }, { x: 1240, y: -440 }, { x: 1760, y: 330 }, { x: 2300, y: -330 }, { x: 2760, y: 260 }, { x: 3180, y: -40 }, { x: 4200, y: 30 }, { x: 5200, y: 0 }] }],
  paved: [],
  lakes: [{ x: 1180, y: 560, rx: 250, ry: 140, kind: 'agua' }, { x: 3320, y: -620, rx: 270, ry: 150, kind: 'agua', flip: true }],
  structures: [at('cabana', 300, -110), at('lenera', 470, -120), at('carreta', 1980, -90), at('v_sagrado_seco', 3560, -250), at('v_sagrado_b_seco', 4560, 330), at('mangle_seco', 4740, -260),
    ...many([['farol_cuerda', 540, 90], ['seta_luz', 980, -180], ['seta_luz', 1480, -40], ['seta_luz', 1560, -560], ['seta_luz', 2040, 60], ['seta_luz', 2560, -60], ['seta_luz', 2960, 380], ['seta_luz', 3420, 120], ['seta_luz', 3900, -120], ['seta_luz', 4480, 150], ['seta_luz', 4960, -110], ['seta_luz_b', 2220, 640], ['seta_luz_b', 3700, 560], ['cartel', 5030, 110]])],
  animals: [{ art: 'conejo', x: 420, y: 170, roam: 40 }, { art: 'zorro', x: 2120, y: -760, roam: 40 }, { art: 'mariposa_b', x: 3000, y: -160, roam: 60 }], fires: [{ x: 360, y: 130 }, { x: 2480, y: 120 }, { x: 3900, y: 150 }],
  villagers: [{ id: 'berta', name: 'Berta', role: 'Ermitaña', x: 300, y: -40, look: 'v_anciana', idle: [['berta', 'Vivo sola porque me gusta el silencio. Esta semana no hay quien lo encuentre.', 'enfado']] }],
  camps: [
    { id: 'v1', x: 980, y: -700, types: ['seta', 'arana'], n: 11, level: 18 }, { id: 'v2', x: 1420, y: -240, types: ['lobo', 'seta'], n: 10, level: 18 }, { id: 'v3', x: 1560, y: 700, types: ['tronco', 'seta'], n: 10, level: 18 }, { id: 'v4', x: 2060, y: 20, types: ['arana', 'lobo'], n: 10, level: 18 }, { id: 'v5', x: 2420, y: 620, types: ['tronco', 'arana'], n: 10, level: 18 }, { id: 'v6', x: 2640, y: -620, types: ['lobo'], n: 11, level: 18, elite: 'Ojo Blanco' },
    { id: 'v7', x: 3480, y: 480, types: ['seta', 'tronco'], n: 11, level: 19 }, { id: 'v8', x: 3700, y: -460, types: ['arana', 'lobo'], n: 11, level: 19 }, { id: 'v9', x: 4700, y: 640, types: ['tronco', 'seta'], n: 10, level: 19 }, { id: 'v10', x: 4560, y: -640, types: ['lobo', 'arana'], n: 11, level: 19 },
  ],
  chests: [{ id: 'vc1', x: 240, y: 800 }, { id: 'vc2', x: 1760, y: -840 }, { id: 'vc3', x: 2980, y: 840 }, { id: 'vc4', x: 4980, y: -820 }],
  finds: [], gates: [{ x: 60, y: 0, to: 'ribera', from: BANK, label: 'Volver al río' }, { x: 5150, y: 0, to: 'umbria', from: LAST, label: 'Entrar en Umbría' }],
}, 97, 54, ['mangle', 'mangle_b', 'v_sagrado_b', 'pino', 'roble', 'arbusto', 'arbusto_flor'], [...LEAF, ...pts([-260, 30, 320].flatMap((y) => [3960, 4200, 4440].map((x) => [x, y])))]);

/** El camino desde la salida del laberinto hasta la puerta de Umbría. */
export const TRIP: Step[] = [
  { kind: 'flee', zone: 'garganta', from: -330, at: { x: 1970, y: 50 }, text: '¡Corre! La garganta se viene abajo', reward: { xp: 900, coins: 200 }, after: [
    ['voz', 'La roca se parte contra el último risco y cierra la garganta. Del laberinto del Minotauro ya no se sale. Tampoco se entra.'],
    ['fuego', '¿Siempre que ganamos se nos cae algo encima?', 'enfado'], ['hielo', 'Dos de dos.', 'silencio'], ['viento', 'Hay humo de hoguera ahí delante. Huele a sopa.', 'alegria'],
  ] },
  { kind: 'talk', zone: 'garganta', who: 'casilda', text: 'Habla con la jefa de la caravana', lines: [
    ['casilda', '¿Eso de ahí atrás habéis sido vosotros?', 'sorpresa'], ['tierra', 'Más o menos.', 'sudor'],
    ['casilda', 'Pues gracias. El ruido ha espantado a los que nos estaban robando. Pero uno de mis mozos ha ido a por el pan y el pan le ha mordido.', 'miedo'],
    ['agua', 'Mímicos. Se esconden entre la carga.', 'idea'], ['casilda', 'Seis bultos. En unos hay comida y en otros hay dientes. Yo desde aquí no los distingo.', 'sudor'],
    ['hielo', 'Yo tampoco. Habrá que abrirlos.', 'animo'],
  ] },
  { kind: 'search', zone: 'garganta', free: true, text: 'Abre los bultos de la caravana', reward: { xp: 1000, coins: 300 }, spots: LOAD.map(({ x, y }, i) => ({ x, y: y + 34, label: 'Abrir el bulto', ...([
    { lines: [['voz', 'Mantas. Solo mantas. Una tiene bordado «No tocar. Casilda».']] },
    { lines: [['voz', 'El barril eructa.', 'sorpresa']], foes: { types: ['mimico', 'murcielago', 'murcielago'], n: 9, level: 15 } },
    { lines: [['voz', 'Quesos. Uno lleva un mordisco, pero pequeño. De ratón honrado.', 'risa']] },
    { lines: [['voz', 'La caja no tiene cerradura. Tiene encías.', 'miedo']], foes: { types: ['mimico', 'esqueleto', 'murcielago'], n: 9, level: 16 } },
    { lines: [['voz', 'Vinagre. El barril, desde luego, no está vivo. El que lo abre, casi tampoco.', 'sudor']] },
    { lines: [['voz', 'Debajo del pan hay otra caja, y otra más. Las tres sonríen.', 'miedo']], foes: { types: ['mimico', 'mimico', 'murcielago'], n: 9, level: 16 } },
  ] as { lines: [string, string][]; foes?: { types: string[]; n: number; level: number } }[])[i] })) as Extract<Step, { kind: 'search' }>['spots'], after: [
    ['casilda', 'Tres de seis. He tenido socios peores.', 'risa'], ['viento', 'Vamos al norte. ¿Conoces un pueblo llamado Umbría?', 'duda'],
    ['casilda', 'Cruzando el río y el Bosque Viejo. Pero el paso lo cobran ahora tres tipos muertos. Se hacen llamar los Peajeros.', 'miedo'], ['tierra', 'No llevamos suelto.', 'animo'],
  ] },
  { kind: 'bounty', zone: 'garganta', camps: ['g1', 'g2', 'g3'], text: 'Vence a los tres Peajeros', reward: { xp: 1300, coins: 400 }, after: [['voz', 'Del último Peajero cae una bolsa. Dentro hay botones, un diente y ciento doce recibos.'], ['agua', 'Los guardaba todos.', 'triste'], ['fuego', 'Por lo menos era ordenado.', 'risa']] },
  { kind: 'exit', zone: 'garganta', to: 'ribera', at: { x: 4650, y: 0 }, label: 'Bajar hacia el río', text: 'Baja hacia el río, al este' },
  { kind: 'search', zone: 'ribera', cast: true, text: 'Congela un paso para cruzar el río', reward: { xp: 1200, coins: 300 }, spots: [
    { x: 1060, y: 50, aim: { x: 1320, y: 30 }, needs: 'hielo', label: 'Congelar el primer brazo', foes: { types: ['agua', 'limo'], n: 11, level: 16 }, lines: [['hielo', 'Un paso para seis. Que nadie salte.', 'animo'], ['voz', 'El hielo cruje de orilla a orilla. Al río no le ha gustado: algo sale del agua a protestar.']] },
    { x: 2250, y: 50, aim: { x: 2410, y: 30 }, needs: 'hielo', label: 'Congelar hasta donde llegue', foes: { types: ['agua', 'viento'], n: 11, level: 17 }, lines: [['hielo', 'Este tira más fuerte. Solo llego a la mitad.', 'sudor'], ['agua', 'Ve al borde del hielo. Yo le pido al río que te espere.', 'idea']] },
    { x: 2470, y: 40, aim: { x: 2640, y: 30 }, needs: 'hielo', label: 'Terminar el paso', lines: [['hielo', 'Ya está. Corred.', 'alegria'], ['fuego', 'Yo la última. Por si derrito algo.', 'sudor']] },
  ], after: [['voz', 'En la otra orilla la hierba está aplastada. Toda hacia el mismo lado: hacia vosotros.'], ['tierra', '¿Notáis el suelo?', 'miedo'], ['viento', 'Son lobos. Muchos. Y no nos están cazando.', 'sorpresa'], ['voz', 'Cruza el prado. La tierra se enciende por donde va a pasar la manada: cambia de sitio antes de que llegue.']] },
  { kind: 'herd', zone: 'ribera', from: 3020, at: { x: 4320, y: 20 }, text: 'Cruza la estampida', reward: { xp: 1200, coins: 300 }, after: [
    ['voz', 'El último lobo pasa a tu lado sin mirarte. Tiene los ojos de quien ha visto algo peor.'], ['hielo', 'Un lobo no huye de su bosque.', 'silencio'], ['viento', 'Estos sí.', 'miedo'], ['fuego', 'Pues los que se han quedado no parecen más simpáticos.', 'sudor'],
  ] },
  { kind: 'hunt', zone: 'ribera', n: 30, text: 'Despeja la otra orilla', reward: { xp: 1300, coins: 350 }, after: [['agua', 'Despejado. Ulpiano podrá volver a tener barca.', 'alegria'], ['tierra', 'Y el bosque empieza ahí. Qué callado.', 'silencio']] },
  { kind: 'exit', zone: 'ribera', to: 'viejo', at: { x: 5550, y: 0 }, label: 'Entrar en el Bosque Viejo', text: 'Entra en el Bosque Viejo, al este' },
  { kind: 'chase', zone: 'viejo', art: 'hoja_carta', spots: LEAF, text: 'Sigue a la hoja que pide ayuda', reward: { xp: 1400, coins: 350 }, after: [
    ['viento', 'Te tengo.', 'alegria'], ['voz', '«Ayuda». La misma palabra que llegó a la Encrucijada. La tinta está más seca y la letra, más torcida.'],
    ['fuego', '¿Quién pide socorro con una hoja?', 'duda'], ['viento', 'Alguien que no tiene papel. O que no se fía de él.', 'idea'], ['agua', 'Ha escrito muchas. Por si solo llegaba una.', 'triste'],
  ] },
  { kind: 'waves', zone: 'viejo', at: { x: 4200, y: 30 }, text: 'Resiste a la manada. Oleada', reward: { xp: 1700, coins: 450 }, waves: [{ types: ['lobo', 'seta'], n: 13, level: 18 }, { types: ['lobo', 'arana'], n: 14, level: 18 }, { types: ['lobo', 'tronco'], n: 14, level: 19, elite: 'Colmillo Viejo' }], after: [
    ['voz', 'Colmillo Viejo cae. Entre los dientes lleva un trozo de seda blanca, fuerte como una cuerda.'], ['tierra', 'Esto no es de lobo.', 'duda'], ['hielo', 'Ni de nada que yo quiera conocer.', 'miedo'], ['viento', 'Se ven luces. Y tejados. Hemos llegado.', 'alegria'],
  ] },
  { kind: 'exit', zone: 'viejo', to: 'umbria', at: { x: 5150, y: 0 }, label: 'Entrar en Umbría', text: 'Sigue el camino hasta Umbría' },
];

export const TRIP_SIDES: Side[] = [
  { id: 'sacos', from: 'gines', name: 'Cuesta abajo', text: 'Recupera los sacos que rodaron', reward: { xp: 500, coins: 250 }, goal: { item: 'saco', n: 5 },
    ask: [['gines', 'Cuando retumbó la montaña se me fueron cinco sacos. Son redondos. Yo lo avisé al comprarlos.', 'sudor']], wait: [['gines', 'Cinco sacos. Uno huele a cebolla. Los otros también, por culpa de ese.', 'risa']], thanks: [['gines', 'Los cinco. Ahora los ato. Entre ellos, y a mí.', 'alegria']] },
  { id: 'bigotes', from: 'ulpiano', name: 'Quien se comió la barca', text: 'Vence a Bigotes, entre los dos brazos del río', reward: { xp: 800, coins: 350 }, goal: { elite: 'r3' },
    ask: [['ulpiano', 'Tenía barca. Bigotes tenía hambre.', 'triste'], ['ulpiano', 'Vive en la isla, al norte. Si le encontráis un remo dentro, es mío.', 'sudor']], wait: [['ulpiano', 'En la isla, al norte. No lleva bigote. Es lo que le quedó colgando de la red.']], thanks: [['ulpiano', '¡Mi remo! Ya solo me falta todo lo demás.', 'alegria']] },
  { id: 'silencio', from: 'berta', name: 'Un poco de silencio', text: 'Vence a 10 monstruos en 12 segundos', reward: { xp: 800, coins: 300 }, goal: { streak: 10, secs: 12 },
    ask: [['berta', 'Aúllan. Mastican. Arrastran cosas. Yo vine aquí a no oír nada.', 'enfado'], ['berta', 'Haced mucho ruido de golpe, pero que sea el último.', 'idea']], wait: [['berta', 'Todos seguidos. Si los calláis de uno en uno, los demás preguntan.']], thanks: [['berta', '¿Oís? Nada. Qué gusto. Ahora iros, con cariño.', 'amor']] },
];
