import { arch } from './build';
import type { Chapter, Structure, Zone } from './types';

const at = (art: string, x: number, y: number, more: Partial<Structure> = {}): Structure => ({ art, x, y, ...more });
const row = (art: string, x0: number, x1: number, y: number, step: number): Structure[] => Array.from({ length: Math.round((x1 - x0) / step) + 1 }, (_, i) => at(art, x0 + i * step, y));
const crops = (art: string, x0: number, y0: number, cols: number, rows: number): Structure[] => Array.from({ length: cols * rows }, (_, i) => at(art, x0 + (i % cols) * 62, y0 + Math.floor(i / cols) * 54));

/** Paso de la misión principal en el que ocurre cada cosa, para saber quién está dónde. */
const RIFT = 7, KNIGHTS = 9, LEAVE = 10;

const ALDEA: Zone = {
  id: 'aldea', place: 'Alborada', biome: 'pradera',
  bounds: { x0: -1500, y0: -1150, x1: 1500, y1: 1000 }, town: { x0: -1500, y0: -1150, x1: 1500, y1: 1000 }, start: { x: -60, y: 470 },
  roads: [
    { width: 100, points: [{ x: 0, y: 0 }, { x: 560, y: 60 }, { x: 1500, y: 60 }] },
    { width: 84, points: [{ x: 0, y: 0 }, { x: -560, y: -20 }, { x: -1040, y: -60 }, { x: -1240, y: -60 }] },
    { width: 72, points: [{ x: -262, y: -80 }, { x: -262, y: -640 }, { x: -620, y: -680 }, { x: -1100, y: -640 }] },
    { width: 72, points: [{ x: 272, y: -60 }, { x: 272, y: -660 }, { x: -262, y: -640 }] },
    { width: 60, points: [{ x: 272, y: -660 }, { x: 640, y: -680 }] },
    { width: 72, points: [{ x: -40, y: 100 }, { x: -90, y: 480 }, { x: 130, y: 800 }, { x: 560, y: 790 }, { x: 760, y: 700 }] },
    { width: 64, points: [{ x: -90, y: 440 }, { x: -600, y: 430 }, { x: -1000, y: 420 }] },
    { width: 64, points: [{ x: 940, y: 60 }, { x: 940, y: -200 }] },
  ],
  paved: [{ x: 0, y: 20, size: 1 }],
  structures: [
    at('posada', 0, -300), at('herreria', -500, -290), at('panaderia', 530, -290), at('casa', 950, -270),
    at('casa', -620, -770), at('casa_lado', -170, -760), at('casa_lado2', 330, -790), at('molino', -1180, -740),
    at('granero', -1080, -150), at('casa_lado2', -1020, 350), at('casa', -600, 340),
    at('casa_espalda', -420, 860), at('cabana', 330, 730), at('casa_lado', 1040, 440), at('granero_lado', 1110, 880),
    // El barrio viejo, detrás de los pinos.
    at('cabana', 1090, -790), at('cabana_lado', 1370, -560), at('cabana_lado2', 1420, -950, { scale: 0.95 }),
    at('pino', 730, -560), at('pino', 700, -900), at('pino', 760, -1030), at('pino', 850, -1090), at('pino_joven', 800, -520), at('pozo_musgo', 1190, -540), at('barriles', 880, -800), at('muro', 850, -470),
    at('pozo', 0, 30), at('tablon', 170, -120), at('cartel_posada', 215, -262), at('cartel_herrero', -290, -262), at('cartel_botica', 1125, -235), at('cartel', 700, 5),
    at('puesto_fruta', -330, 215), at('puesto_barro', 250, 290), at('puesto_telas', 480, 210), at('puesto_pan', 740, -170, { scale: 0.92 }),
    at('carreta_toldo', 1300, -60), at('carreta_heno', -800, -100), at('carretilla_verdura', -500, 230), at('carretilla', -1290, 200), at('carreta', 760, 860),
    at('farol_hierro', -230, -110), at('farol_hierro', 228, 120), at('farol_hierro', -200, 130), at('farol', 820, 10), at('farol', -640, -70), at('farol', 420, -640), at('farol', -420, -690), at('farol', -200, 560), at('farol', 620, 700),
    at('banco', -110, -110), at('banco_piedra', 110, 170), at('banco', -760, 380), at('flores', -300, -60), at('flores', 310, -20), at('jardinera', -760, 330), at('jardinera_ladrillo', 760, -300), at('jardinera', 510, 730), at('jardinera', 880, 440),
    at('barril_agua', -740, -270), at('sacos', 330, -262), at('caja_verdura', -190, 240), at('cajas', 180, 740), at('saco', -1000, -745), at('sacos_pila', -940, -720), at('barriles', -190, -780),
    at('cerezo', -680, 130), at('cerezo_joven', 640, 420), at('sauce', 800, 330), at('roble', 1330, 310), at('roble', -1330, 640), at('cerezo_joven', -420, 480), at('roble', -90, -950), at('cerezo', 700, 560),
    at('arbusto', -860, -770), at('arbusto_flor', -390, -780), at('arbusto_flor', 760, -240), at('arbusto', 560, -790), at('arbusto_flor', -830, 350), at('arbusto', 860, 700), at('arbusto_flor', 130, 960),
    ...crops('trigo', -1010, -620, 5, 2), ...crops('trigo', -1430, -560, 4, 5), ...crops('calabaza', -1420, 60, 4, 2), ...row('valla', -1010, -760, -490, 84), ...row('valla', -1430, -1260, -280, 84), ...row('valla', -1430, -1180, 250, 84),
    // El corral de Tolo, abierto por los lados.
    ...row('valla', -960, -792, 66, 84), ...row('valla', -960, -792, 236, 84),
    // Las linternas de piedra que mantienen la barrera.
    ...[[1430, -20], [1430, 170], [-1440, -640], [-1440, 440], [-700, -1090], [150, -1090], [-700, 950], [560, 950]].map(([x, y]) => at('linterna', x, y)), at('linterna', 900, -600, { dim: true }),
  ],
  animals: [
    { art: 'gallo', x: -940, y: 20, roam: 40 }, { art: 'pollitos', x: -900, y: 200, roam: 30 }, { art: 'gato_dormido', x: 120, y: -262 }, { art: 'gato_tricolor', x: 560, y: 760 }, { art: 'gato_negro', x: 1000, y: -690, roam: 60 },
    { art: 'perro_canela', x: -600, y: -200 }, { art: 'perro_peludo', x: -220, y: 640, roam: 90 }, { art: 'perro_echado', x: 1190, y: 110 }, { art: 'conejo', x: -1200, y: 820, roam: 50 }, { art: 'conejo_come', x: -1310, y: 900 }, { art: 'conejo_blanco', x: 620, y: -980, roam: 70 },
    { art: 'paloma', x: -60, y: 130, roam: 30 }, { art: 'paloma', x: 60, y: 180, roam: 24 }, { art: 'gorrion', x: 380, y: 350, roam: 20 }, { art: 'pajaro', x: -400, y: -860, roam: 24 },
  ],
  fires: [{ x: -100, y: 330 }],
  villagers: [
    { id: 'nara', name: 'Nara', role: 'Jefa de la aldea', x: 90, y: -190, look: 'abuela', idle: [['nara', 'Alborada lleva cien años en pie. No va a caer mientras yo sea la jefa.']] },
    { id: 'bram', name: 'Bram', role: 'Herrero', x: -430, y: -235, look: 'f_joven', shop: 'herreria', stall: 'Herrería de Bram', idle: [['bram', 'Las armas y las armaduras se pagan con oro. Los monstruos sueltan un poco, y los encargos, bastante más.']] },
    { id: 'lia', name: 'Lía', role: 'Boticaria', x: 860, y: -205, look: 'boticaria', shop: 'objetos', stall: 'Botica de Lía', idle: [['lia', 'Lleva siempre una poción encima. Mejor que sobre y no que falte.']] },
    { id: 'oda', name: 'Oda', role: 'Posadera', x: -110, y: -235, look: 'f_moza', idle: [['oda', 'Desde ayer las piedras del camino amanecen en otro sitio. Yo no he bebido, ¿eh?']] },
    { id: 'mirta', name: 'Mirta', role: 'Panadera', x: 440, y: -225, look: 'moza', idle: [['mirta', 'Cuatro hornadas al día. Si algún día no huele a pan, preocúpate.']] },
    { id: 'tolo', name: 'Tolo', role: 'Granjero', x: -1000, y: -80, look: 'granjero', idle: [['tolo', 'Sesenta cosechas llevo. El trigo no miente: algo viene.']] },
    { id: 'pell', name: 'Pell', role: 'Molinero', x: -1080, y: -665, look: 'molinero', idle: [['pell', 'Sin viento no hay harina. Hoy el molino gira solo, y no sopla nada.']] },
    { id: 'gala', name: 'Gala', role: 'Verdulera', x: -240, y: 270, look: 'verdulera', idle: [['gala', '¡Tomates, calabazas! Para ti, precio de vecino. El mismo que para todos.']] },
    { id: 'suna', name: 'Suna', role: 'Tejedora', x: 560, y: 265, look: 'tejedora', idle: [['suna', 'Con esta tela haré una bandera. Para cuando volvamos a tener algo que celebrar.']] },
    { id: 'dov', name: 'Dov', role: 'Alfarero', x: 180, y: 345, look: 'alfarero', idle: [['dov', 'Ayer una vasija se quedó flotando en el torno. Parpadeé, y cayó.']] },
    { id: 'iria', name: 'Iria', role: 'Florista', x: 830, y: 480, look: 'florista', idle: [['iria', 'Los cerezos han florecido a destiempo. Bonito, sí. Y raro.']] },
    { id: 'rufo', name: 'Rufo', role: 'Guardabosques', x: 1370, y: 130, look: 'arquero', idle: [['rufo', 'Mientras las linternas de piedra sigan encendidas, ningún monstruo cruza la barrera.']] },
    { id: 'elba', name: 'Elba', role: 'Abuela', x: 1010, y: -735, look: 'abuela_b', until: RIFT - 1, idle: [['elba', 'Aquí atrás, en el barrio viejo, nunca pasa nadie. Se está muy tranquila.']] },
    { id: 'elba_plaza', name: 'Elba', role: 'Abuela', x: 110, y: 130, look: 'abuela_b', from: RIFT - 1, idle: [['elba_plaza', 'Salí en zapatillas. ¡En zapatillas, a mi edad!']] },
    { id: 'timo', name: 'Timo', role: 'Aprendiz de aventurero', x: -180, y: 60, look: 'nino', small: true, idle: [['timo', 'De mayor seré como tú. Pero con capa.']] },
    { id: 'nilo', name: 'Nilo', role: 'Vecino', x: -10, y: 610, look: 'nino_b', small: true, idle: [['nilo', '¡No me pises la raya! Estamos jugando.']] },
    { id: 'suri', name: 'Suri', role: 'Vecina', x: 70, y: 640, look: 'nina', small: true, idle: [['suri', 'Timo dice que vio un monstruo. Timo siempre dice eso.']] },
    { id: 'hano', name: 'Hano', role: 'Leñador', x: 430, y: 800, look: 'f_granjero', idle: [['hano', 'Cortar leña es fácil. Lo difícil es que se quede donde la dejas.']] },
    { id: 'veda', name: 'Veda', role: 'Vecina', x: -640, y: 410, look: 'vecina', idle: [['veda', 'He plantado flores en la ventana. Si viene el fin del mundo, que me pille con flores.']] },
    { id: 'orin', name: 'Orin', role: 'Vecino', x: -690, y: -690, look: 'vecino', idle: [['orin', 'Yo vigilo la calle. Bueno, miro la calle.']] },
    { id: 'capitana', name: 'Isen', role: 'Capitana', x: 420, y: 60, look: 'capitana', from: KNIGHTS, idle: [['capitana', 'Tres turnos de guardia, día y noche. Ve en paz.']] },
    { id: 'caballero', name: 'Garo', role: 'Caballero', x: 510, y: 20, look: 'caballero', from: KNIGHTS, idle: [['caballero', 'Corrimos dos leguas con la armadura puesta. No siento las piernas.']] },
    { id: 'caballero_2', name: 'Lope', role: 'Caballero', x: 510, y: 110, look: 'soldado', from: KNIGHTS, idle: [['caballero_2', '¿Aquí hay panadería? Lo pregunto por el servicio, claro.']] },
  ],
  camps: [],
  chats: [
    { who: ['nilo', 'suri'], lines: ['¡Has pisado raya!', 'La raya me ha pisado a mí.', 'Eso no vale.', 'Claro que vale. Es mi raya.'] },
    { who: ['oda', 'mirta'], lines: ['¿Tú también oyes crujir el suelo?', 'Eso son mis barras de pan.', '¿A medianoche?', 'Madrugo mucho.'] },
    { who: ['suna', 'dov'], lines: ['Esa vasija está torcida.', 'Es artística.', 'Es una vasija torcida.'] },
    { who: ['capitana', 'caballero_2'], lines: ['Lope, ¿y tu puesto?', 'Vigilando la panadería, capitana.', '...Tráeme una empanada.'] },
  ],
  finds: [
    { id: 'l1', item: 'lena', x: 200, y: 890 }, { id: 'l2', item: 'lena', x: 640, y: 830 }, { id: 'l3', item: 'lena', x: 830, y: 620 },
  ],
  gates: [{ x: 1440, y: 60, to: 'pradera', from: LEAVE, label: 'Salir a la pradera' }],
};

const PRADERA: Zone = {
  id: 'pradera', place: 'Pradera del este', biome: 'pradera',
  bounds: { x0: 0, y0: -1200, x1: 4600, y1: 1200 }, town: { x0: 2040, y0: -130, x1: 2480, y1: 330 }, start: { x: 160, y: 20 },
  roads: [
    { width: 92, points: [{ x: 0, y: 0 }, { x: 700, y: 60 }, { x: 1400, y: -180 }, { x: 2200, y: 40 }, { x: 3000, y: 220 }, { x: 3800, y: -60 }, { x: 4600, y: 0 }] },
    { width: 56, points: [{ x: 1400, y: -180 }, { x: 1360, y: -520 }, { x: 1500, y: -900 }] }, { width: 56, points: [{ x: 3000, y: 220 }, { x: 2900, y: 640 }, { x: 2560, y: 860 }] },
  ],
  paved: [],
  structures: [
    at('cartel', 330, -40), at('farol', 240, -50), at('linterna', 70, -80), at('linterna', 70, 90),
    at('carreta_toldo', 2330, -40), at('puesto_barro', 2150, 250), at('cajas', 2440, 0), at('barriles', 2240, -70), at('farol', 2080, -60), at('farol', 2440, 270),
    at('carreta', 1060, 130, { flip: true }), at('cajas', 1160, 160), at('cabana', 1560, -960), at('lena', 1330, -900), at('pozo_musgo', 1250, -940), at('muro', 3300, 120), at('muro', 3400, 120), at('muro', 3560, 110), at('casa_lado', 2560, 960), at('valla', 2320, 980), at('valla', 2236, 980), at('carretilla', 2780, 940),
    at('antorcha', 3980, -110), at('antorcha', 3980, 70), ...arch(4490),
    ...[[520, -160], [980, 760], [1120, -520], [1900, 420], [2700, -120], [3500, -260], [3620, 860], [4250, -640], [4180, 560], [300, 820]].map(([x, y]) => at('roble', x, y)),
    ...[[420, -900], [560, -960], [1880, -980], [2380, -900], [2480, -980], [3050, -1080], [3600, -1020], [4080, -1000], [900, 1060], [1400, 1050], [3100, 1040], [4350, 980]].map(([x, y]) => at('pino', x, y)),
    ...[[1700, 220], [840, -120], [3280, -120], [2000, 980]].map(([x, y]) => at('cerezo', x, y)), ...[[1540, 460], [2700, 420], [3960, 300]].map(([x, y]) => at('sauce', x, y)),
    ...[[380, 330], [980, 330], [1480, 60], [1800, -320], [2620, 60], [3420, 330], [3700, 160], [2260, 560]].map(([x, y], i) => at(i % 2 ? 'arbusto' : 'arbusto_flor', x, y)),
  ],
  animals: [{ art: 'conejo', x: 460, y: 220, roam: 80 }, { art: 'conejo_blanco', x: 1500, y: 330, roam: 80 }, { art: 'perro', x: 2390, y: 90 }, { art: 'pajaro', x: 1130, y: 250, roam: 30 }, { art: 'conejo_come', x: 1640, y: -880 }],
  fires: [{ x: 220, y: 130 }, { x: 2260, y: 130 }, { x: 4180, y: 190 }],
  villagers: [
    { id: 'dalio', name: 'Dalio', role: 'Mercader', x: 2170, y: -10, look: 'dalio', shop: 'objetos', stall: 'Caravana de Dalio', idle: [['dalio', 'En las ciudades hay tiendas de magia que enseñan habilidades. Caras, eso sí. Yo solo vendo lo que cabe en el carro.']] },
    { id: 'mina', name: 'Mina', role: 'Herbolaria', x: 2380, y: 190, look: 'herbolaria', idle: [['mina', 'Las setas de verdad no gruñen. Regla número uno.']] },
    { id: 'vigia', name: 'Teo', role: 'Caballero explorador', x: 330, y: 50, look: 'caballero', idle: [['vigia', 'Cuanto más al este, más fuertes son. Empieza por los de aquí.']] },
  ],
  camps: [
    { id: 'p1', x: 640, y: -430, types: ['limo', 'seta'], n: 7, level: 3 }, { id: 'p2', x: 720, y: 460, types: ['limo', 'limo', 'seta'], n: 8, level: 3 }, { id: 'p3', x: 1260, y: 420, types: ['viento', 'limo'], n: 8, level: 4 },
    { id: 'p4', x: 1320, y: -700, types: ['seta', 'murcielago'], n: 9, level: 5 }, { id: 'p5', x: 1650, y: 780, types: ['viento', 'seta'], n: 9, level: 5 }, { id: 'p6', x: 2000, y: -600, types: ['lobo'], n: 7, level: 6, elite: 'Colmillo Gris' },
    { id: 'p7', x: 2420, y: 700, types: ['lobo', 'seta'], n: 9, level: 7 }, { id: 'p8', x: 2780, y: -480, types: ['zombi', 'seta'], n: 9, level: 8 }, { id: 'p9', x: 3200, y: -800, types: ['esqueleto', 'zombi'], n: 10, level: 9, elite: 'Guardián sin Tumba' },
    { id: 'p10', x: 3260, y: 640, types: ['lobo', 'viento'], n: 10, level: 10 }, { id: 'p11', x: 3800, y: -560, types: ['esqueleto', 'lobo'], n: 10, level: 11 }, { id: 'p12', x: 3860, y: 600, types: ['tronco', 'seta'], n: 9, level: 11 },
  ],
  chests: [{ id: 'q1', x: 1500, y: -820 }, { id: 'q2', x: 560, y: 940 }, { id: 'q3', x: 3080, y: -960 }, { id: 'q4', x: 3560, y: 760 }],
  finds: [{ id: 'k1', item: 'caja', x: 1700, y: -380 }, { id: 'k2', item: 'caja', x: 1880, y: 640 }, { id: 'k3', item: 'caja', x: 2620, y: -300 }, { id: 'k4', item: 'caja', x: 2820, y: 520 }],
  gates: [{ x: 50, y: 0, to: 'aldea', from: LEAVE, label: 'Volver a Alborada' }],
};

/** Prólogo de Tierra. */
export const ALBORADA: Chapter = {
  id: 'prologo_tierra', v: 2, title: 'Prólogo: Raíces', place: 'Alborada', short: 'Raíces', hook: 'Una barrera de cien años falla en una noche. Descubre por dónde entran.', hero: 'tierra', zones: [ALDEA, PRADERA],
  intro: [
    ['voz', 'En una sola noche, los monstruos aparecieron en todas partes.'],
    ['voz', 'En las forjas del volcán. En los muelles de la niebla. En las aldeas de los árboles.'],
    ['voz', 'Alborada, protegida por su vieja barrera, todavía no lo sabía.'],
    ['heroe', 'El suelo está inquieto. Algo pesa donde no debería.'],
  ],
  steps: [
    { kind: 'talk', who: 'nara', text: 'Habla con Nara, la jefa de la aldea', reward: { xp: 4 }, lines: [
      ['nara', 'Buenos días. ¿Has dormido? Tienes cara de haber discutido con una piedra.'],
      ['heroe', 'La piedra empezó.'],
      ['nara', 'Pues hoy te necesito despierto. Media aldea anda con recados sin hacer. ¿Les echas una mano?'],
      ['nara', 'Los que necesitan algo llevan una señal encima. Ayuda a cuatro, los que quieras, y vuelve a contarme.'],
      ['heroe', 'Voy.'],
    ] },
    { kind: 'help', n: 4, text: 'Ayuda a los vecinos' },
    { kind: 'talk', who: 'nara', text: 'Cuéntale a Nara cómo ha ido', reward: { xp: 4, coins: 60 }, lines: [
      ['nara', 'Ya me han contado. Toma, de parte de todos.'],
      ['heroe', 'No hacía falta.'],
      ['nara', 'Claro que no. Por eso se agradece. Oye, ¿tú no oyes...?'],
      ['voz', 'Un grito, al otro lado de la plaza.'],
    ] },
    { kind: 'raid', types: ['limo'], n: 3, at: { x: -90, y: 200 }, text: '¡Monstruos en la plaza! Defiende a los vecinos', reward: { xp: 6 } },
    { kind: 'talk', who: 'nara', text: 'Habla con Nara', reward: { xp: 6, coins: 40 }, lines: [
      ['nara', 'Limos. Dentro del pueblo. Eso no puede ser.'],
      ['heroe', 'La barrera.'],
      ['nara', 'Lleva cien años ahí. Los monstruos se quedan fuera, siempre se han quedado fuera. ¿Por dónde han entrado?'],
      ['heroe', 'Preguntaré.'],
      ['nara', 'Pregunta a Timo. Ese crío lo ve todo, aunque nadie le crea.'],
    ] },
    { kind: 'talk', who: 'timo', text: 'Pregunta a Timo qué ha visto', reward: { xp: 6 }, lines: [
      ['timo', '¡Yo lo vi! Hay una raya en el aire, como una tela rota. ¡Salieron de ahí!'],
      ['heroe', '¿Dónde?'],
      ['timo', 'Por la parte de arriba, creo. Salí corriendo. Estratégicamente.'],
      ['heroe', 'Bien hecho. Quédate en la plaza.'],
    ] },
    { kind: 'search', text: 'Sigue el rastro hasta la grieta', reward: { xp: 10 }, spots: [
      { x: 272, y: -560, label: 'Mirar el suelo', lines: [['heroe', 'Baba de limo. Todavía brilla. Va hacia el noreste.']] },
      { x: 600, y: -670, label: 'Mirar las piedras', lines: [['heroe', 'Las piedras están flotando. Un palmo, pero flotan.'], ['heroe', 'Detrás de esos pinos está el barrio viejo.']] },
      { x: 910, y: -560, label: 'Mirar la linterna', lines: [['heroe', 'Una linterna de la barrera. Apagada.'], ['heroe', 'Ahí está la grieta. Y se está abriendo.']] },
    ] },
    { kind: 'rift', n: 20, types: ['limo', 'limo', 'seta', 'murcielago'], at: { x: 1090, y: -660 }, text: 'Cierra la grieta: vence a los monstruos', reward: { xp: 12, coins: 80 }, after: [
      ['heroe', 'Se ha cerrado. Nadie la ha cerrado, y se ha cerrado.'],
      ['heroe', 'Nara tiene que saberlo.'],
    ] },
    { kind: 'talk', who: 'nara', text: 'Vuelve con Nara', reward: { level: 5, coins: 120 }, lines: [
      ['nara', '¿Una grieta? ¿En el barrio viejo?'],
      ['heroe', 'Salieron veinte. La linterna de allí estaba apagada.'],
      ['nara', 'Esto no es normal. Alguien tiene que averiguar qué está pasando. Y ese alguien eres tú.'],
      ['heroe', 'Si me voy, ¿quién cuida el pueblo?'],
      ['nara', 'No lo sé. No tengo a nadie más que... Espera. ¿Quiénes vienen por el camino?'],
    ] },
    { kind: 'talk', who: 'capitana', text: 'Habla con los caballeros', reward: { xp: 20 }, lines: [
      ['capitana', '¿Está bien la aldea? ¡Decidme que hemos llegado a tiempo!'],
      ['heroe', 'Ya está cerrada. ¿Cómo sabéis lo de la grieta?'],
      ['capitana', 'Vimos otra en la pradera. Los monstruos entraban por ella y, al otro lado, se veían vuestras casas.'],
      ['capitana', 'Quisimos cruzar, pero se cerró en nuestras narices. Hemos venido corriendo.'],
      ['heroe', 'Entonces os encargo el pueblo. Yo voy a buscar de dónde sale todo esto.'],
      ['capitana', 'Mientras quede uno de nosotros en pie, aquí no entra nada. Tienes mi palabra.'],
      ['capitana', 'Ve al este, a la Encrucijada. Dicen que allí un Oráculo tiene respuestas. Pero la pradera está llena de monstruos.'],
    ] },
    { kind: 'exit', to: 'pradera', at: { x: 1440, y: 60 }, label: 'Salir a la pradera', text: 'Sal por el camino del este' },
    { kind: 'level', zone: 'pradera', n: 15, text: 'Despeja la pradera y llega a nivel 15', reward: { coins: 150 } },
    { kind: 'boss', zone: 'pradera', type: 'rey_limo', level: 6, at: { x: 4140, y: -60 }, cry: '¡Apareció el Rey Limo!', lines: [
      ['heroe', '¿Un Rey Limo? Qué raro...'],
      ['heroe', 'No aparecían por aquí desde que yo era niño. Aquella vez tuvieron que intervenir los aventureros.'],
      ['heroe', 'Hoy no hay aventureros. Estoy yo.'],
    ], text: 'Algo enorme cierra el camino del este', reward: { xp: 200, coins: 250 }, after: [
      ['heroe', 'Ya está. No quedan monstruos cerca del pueblo.'],
      ['heroe', 'Puedo seguir mi camino tranquilo.'],
    ] },
    { kind: 'exit', zone: 'pradera', at: { x: 4490, y: 0 }, label: 'Partir hacia la Encrucijada', text: 'Toma el camino hacia la Encrucijada' },
  ],
  sides: [
    { id: 'gallinas', from: 'tolo', name: 'Gallinas al granero', text: 'Coge las gallinas de Tolo y suéltalas en el granero', reward: { xp: 6, coins: 40 }, goal: { flock: { art: 'gallina', name: 'la gallina', at: [{ x: -620, y: 60 }, { x: -1200, y: 140 }, { x: -600, y: 210 }, { x: -700, y: 20 }] }, barn: { x: -1110, y: -70, label: 'Soltar en el granero' } },
      ask: [['tolo', 'Se me han escapado las cuatro gallinas, y mi espalda ya no está para agacharse.'], ['tolo', 'Cógelas y suéltalas en el granero, aquí detrás. Te cabe una debajo de cada brazo.'], ['heroe', 'Una gallina en cada brazo. Así empiezan las leyendas.']],
      wait: [['tolo', 'Andan por el corral y cerca del camino. Tráelas al granero, de dos en dos si quieres.']], thanks: [['tolo', '¡Las cuatro dentro! El gallo hasta te ha saludado. Toma, por las molestias.']] },
    { id: 'lobos', from: 'mina', name: 'Se busca: Colmillo Gris', text: 'Vence a Colmillo Gris, el lobo que manda en la manada', reward: { xp: 380, coins: 180 }, goal: { elite: 'p6' },
      ask: [['mina', 'No es la manada lo que me asusta. Es quien la manda. Le llaman Colmillo Gris.'], ['mina', 'Ronda al norte de aquí, y es el doble de grande que los otros.'], ['heroe', 'Mejor. Así no me equivoco de lobo.']],
      wait: [['mina', 'Al norte de la caravana. Si oyes que todos callan a la vez, es que está cerca.']], thanks: [['mina', '¿De verdad? Esta noche han aullado bajito, como pidiendo permiso. Toma, te lo has ganado.']] },
    { id: 'pan', from: 'mirta', name: 'Pan caliente', text: 'Lleva el pan a Pell, el molinero, antes de que se enfríe', reward: { xp: 6, coins: 40 }, goal: { to: 'pell', secs: 28, hand: [['pell', '¿Pan de Mirta? ¡Y con mi harina! Dile que mañana le mando dos sacos.'], ['heroe', 'Se lo diré.'], ['pell', 'Toma, esto era para ella. Quédatelo tú, que has subido la cuesta.']] },
      ask: [['mirta', 'Este pan es para Pell, el del molino. Está arriba, al oeste. ¿Se lo llevas antes de que se enfríe?'], ['heroe', 'Huele bien.'], ['mirta', '¡Y que llegue caliente! Si se enfría, te doy otro y lo intentas de nuevo.']],
      wait: [['mirta', 'El molino está arriba, al oeste. ¡Que se enfría!']], thanks: [] },
    { id: 'jarabe', from: 'lia', name: 'Jarabe para Elba', text: 'Lleva el jarabe a Elba, en el barrio viejo', reward: { xp: 6, coins: 50 }, goal: { to: 'elba', hand: [['elba', 'Mi jarabe. Qué amable. Casi nadie se acuerda de que detrás de los pinos vive gente.'], ['heroe', 'Esa linterna parpadea.'], ['elba', '¿Sí? Será el viento. Toma, para un dulce.']] },
      ask: [['lia', 'La abuela Elba necesita su jarabe. Vive en el barrio viejo, detrás de los pinos del noreste.'], ['heroe', 'Conozco el sitio.']],
      wait: [['lia', 'Al norte de mi botica, detrás de los pinos. Elba te espera.']], thanks: [] },
    { id: 'lena', from: 'oda', name: 'Leña para la posada', text: 'Recoge leña al sur del pueblo', reward: { xp: 6, coins: 40 }, goal: { item: 'lena', n: 3 },
      ask: [['oda', 'Me quedo sin leña y la sopa a medias. Hano dejó tres montones al sur del pueblo.'], ['heroe', 'Tres montones.']],
      wait: [['oda', 'Tres montones, al sur. La sopa espera, pero poco.']], thanks: [['oda', '¡Esto sí es leña! Vuelve luego, que te guardo un plato.']] },
    { id: 'guantes', from: 'bram', name: 'A medida', text: 'Abre Equipo y ponte los guanteletes de Bram', reward: { xp: 6, coins: 40 }, goal: { do: 'wear', n: 1 }, lend: { slot: 'brazos', family: 'guardian', rarity: 0 },
      ask: [['bram', 'Pegas a puño limpio. Eso duele de verlo. Toma estos guanteletes, regalo de la casa.'], ['bram', 'Abre tu Equipo, póntelos y ven a enseñármelos. Si aprietan, los ajusto.']],
      wait: [['bram', 'Los guanteletes no hacen nada en la mochila. Abre tu Equipo y póntelos.']], thanks: [['bram', 'Mira eso. Como un guante. Bueno, como dos.'], ['bram', 'Cuando tengas oro, aquí hay armas y armaduras mejores.']] },
    { id: 'carrera', from: 'timo', name: 'Más rápido que Timo', text: 'Usa el dash 5 veces', reward: { xp: 6, coins: 30 }, goal: { do: 'dash', n: 5 },
      ask: [['timo', '¿Cómo haces eso de salir disparado? ¡Enséñame! Hazlo cinco veces y me fijo.'], ['heroe', 'Mira bien.'], ['timo', 'Dicen que mientras lo haces nada te puede golpear. ¿Es verdad?'], ['heroe', 'Es verdad.']],
      wait: [['timo', '¡Otra vez, otra vez! Tienen que ser cinco.']], thanks: [['timo', '¡Ya lo tengo! Es cuestión de no pensar. Eso se me da muy bien.']] },
    { id: 'explorador', from: 'vigia', name: 'Abrir camino', text: 'Vence a 15 limos o setas en la pradera', reward: { xp: 150, coins: 90 }, goal: { types: ['limo', 'seta'], n: 15 },
      ask: [['vigia', 'Voy delante de la capitana para abrir camino. Si me quitas quince de los pequeños, el correo podrá pasar.'], ['heroe', 'Hecho.']],
      wait: [['vigia', 'Limos y setas, quince. Los demás también molestan, pero esos se comen las cartas.']], thanks: [['vigia', 'Camino libre hasta la caravana. Buen trabajo.']] },
    { id: 'cajas', from: 'dalio', name: 'Mercancía perdida', text: 'Recupera las cajas de Dalio', reward: { xp: 260, coins: 140 }, goal: { item: 'caja', n: 4 },
      ask: [['dalio', 'Salí con diez cajas y llegué con seis. Los lobos me hicieron correr. ¿Me traes las cuatro que faltan?'], ['heroe', '¿Dónde?'], ['dalio', 'Por aquí cerca, a los lados del camino. Los lobos también.']],
      wait: [['dalio', 'Cuatro cajas. Dos al norte del camino y dos al sur.']], thanks: [['dalio', '¡Y sin un arañazo! Bueno, tú tienes varios. Toma.']] },
  ],
  lessons: {
    5: [
      ['voz', 'Has llegado a nivel 5 y ganas 1 punto de habilidad. Ganarás otro cada 5 niveles.'],
      ['voz', 'Los puntos suben de nivel lo que ya sabes, como tu ataque. Con 3 puntos también puedes aprender una habilidad nueva.'],
      ['voz', 'Además, cada 15 niveles aprendes una habilidad sin gastar nada, y en las tiendas de magia de las ciudades se venden otras.'],
      ['voz', 'Gasta tus puntos en Habilidades.'],
    ],
    15: [
      ['heroe', 'La tierra responde de otra manera. Ya sé cómo pedírselo.'],
      ['voz', 'Has aprendido una habilidad por llegar a nivel 15. Se usa sola cuando hay enemigos cerca.'],
    ],
  },
  outro: [
    ['voz', 'El defensor de Alborada dejó atrás su pueblo por primera vez.'],
    ['voz', 'Muy lejos, tres caminos más empezaban a la misma hora: uno de fuego, uno de agua y uno de viento.'],
    ['voz', 'Y desde lo alto, alguien los miraba caer hacia el mismo punto.'],
  ],
  prize: 500,
};
