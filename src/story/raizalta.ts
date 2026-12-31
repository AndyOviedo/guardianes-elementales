import { arch, at, lessons, many, scatter } from './build';
import type { Chapter, Zone } from './types';

/** Pasos en los que cambia algo del mapa. */
const RIFT = 5, LEAVE = 7, SHRINE = 12, ORACLE = 13;
const WOOD = ['v_plata', 'v_sagrado', 'v_plata_b', 'v_plata'];

const ALTA: Zone = {
  id: 'raizalta', place: 'Raízalta', biome: 'bosque', road: 'camino_hoja', wood: WOOD, air: 'hojas',
  bounds: { x0: -1450, y0: -1120, x1: 1450, y1: 1020 }, town: { x0: -1450, y0: -1120, x1: 1450, y1: 1020 }, start: { x: 40, y: 430 },
  roads: [
    { width: 88, points: [{ x: 0, y: 40 }, { x: 680, y: 20 }, { x: 1450, y: 60 }] }, { width: 76, points: [{ x: 0, y: 40 }, { x: -640, y: 70 }, { x: -1240, y: 20 }] },
    { width: 68, points: [{ x: 280, y: 20 }, { x: 300, y: -560 }, { x: 860, y: -600 }, { x: 1180, y: -580 }] }, { width: 68, points: [{ x: 300, y: -560 }, { x: -340, y: -590 }, { x: -860, y: -560 }] },
    { width: 68, points: [{ x: 0, y: 40 }, { x: 20, y: 460 }, { x: -620, y: 540 }, { x: -1100, y: 520 }] }, { width: 68, points: [{ x: 20, y: 460 }, { x: 680, y: 560 }] },
  ],
  paved: [{ x: 0, y: 30, size: 1, art: 'plaza_viento' }],
  lakes: [{ x: 1080, y: 760, rx: 230, ry: 130, kind: 'agua' }],
  structures: [
    at('v_posada', 20, -270), at('v_casa', -520, -230), at('v_molino', 640, -240), at('v_casa', 1100, -230),
    at('v_mirador', -900, -200), at('v_casa_lado', -640, -720), at('v_casa_espalda', -140, -760), at('v_posada_lado', 420, -760),
    at('v_casa_lado2', -640, 400), at('v_mirador_b', -1130, 380), at('v_posada_lado2', 560, 420), at('v_casa_lado', 1060, 420), at('v_casa_espalda', -360, 860), at('v_casa_lado2', 260, 860),
    // El claro de los antiguos, tras los árboles sagrados del noreste.
    at('v_sagrado', 960, -740), at('v_sagrado_b', 930, -500), at('v_torre', 1310, -760), at('v_plata', 1050, -880), at('v_hierba', 1080, -520), at('v_flores', 1280, -480),
    at('campanillas', -300, 190, { lit: [4, 0] }), at('campanillas_b', 330, 230, { lit: [4, 1] }), at('campanillas', 800, 160, { lit: [4, 2] }),
    ...many([['orbe', 0, 50], ['rezo', -220, -120], ['v_cartel', 220, -130], ['v_puesto', -330, 330], ['v_puesto_b', 330, -110], ['v_farol', -180, 160], ['v_farol_b', 190, 130], ['v_farol', 540, 100], ['v_farol_b', -560, 0], ['v_farol', 1320, -40], ['v_farol', 1320, 160], ['v_farol_b', 120, 520], ['v_farol', -260, -520], ['v_farol_b', 500, -520],
      ['v_banco', -110, 180], ['v_banco', 120, -60], ['v_cajas', -760, -140], ['v_cajas_b', 860, -130], ['v_cajas', 440, 660], ['v_torre_b', -1290, -700], ['v_flores', -420, 480], ['v_flores_b', 220, 600], ['v_hierba', 760, 640], ['v_flores', 960, 100], ['v_hierba', -960, 130], ['v_flores_b', -200, -460], ['flor_viento', -760, 560], ['flor_viento', 640, -460],
      ['v_plata', -1290, 100], ['v_sagrado', -1270, 720], ['v_plata_b', 1330, 420], ['v_plata', -1000, -780], ['v_plata_b', 720, 880], ['v_sagrado_b', -860, 860], ['v_plata', 100, -900], ['juncos', 860, 820], ['loto', 1100, 760]]),
  ],
  animals: [{ art: 'ciervo', x: -420, y: 640, roam: 60 }, { art: 'ave', x: 120, y: 280 }, { art: 'ave_b', x: -640, y: 130, roam: 30 }, { art: 'mariposa', x: -380, y: 420, roam: 60 }, { art: 'mariposa_b', x: 960, y: 200, roam: 60 }, { art: 'ciervo_b', x: 1180, y: 560, roam: 40 }],
  fires: [{ x: 40, y: 300 }],
  villagers: [
    { id: 'ailin', name: 'Ailin', role: 'Anciana de Raízalta', x: 120, y: -180, look: 'v_anciana', idle: [['ailin', 'He vivido trescientos otoños. Nunca había oído este silencio.']] },
    { id: 'taren', name: 'Taren', role: 'Armero', x: -480, y: -150, look: 'v_guardia', shop: 'herreria', stall: 'Armas de Taren', idle: [['taren', 'Madera de plata y paciencia. Lo demás es ruido.']] },
    { id: 'nim', name: 'Nim', role: 'Herbolaria', x: 330, y: -50, look: 'v_herbolaria', shop: 'objetos', stall: 'Hojas de Nim', idle: [['nim', 'Mis hierbas se secan mal sin viento. Se quedan pensativas.']] },
    { id: 'molinera', name: 'Sirel', role: 'Molinera', x: 560, y: -160, look: 'v_tendera', idle: [['molinera', 'Un molino parado es solo una casa con brazos.']] },
    { id: 'lira', name: 'Lira', role: 'Música', x: -120, y: 100, look: 'v_musica', idle: [['lira', 'Las campanillas daban la nota. Sin ellas desafino.']] },
    { id: 'tejedora_v', name: 'Runa', role: 'Tejedora', x: -640, y: 480, look: 'v_tejedora', idle: [['tejedora_v', 'Tejo velas para barcos que no he visto nunca.']] },
    { id: 'carpintero', name: 'Oto', role: 'Carpintero', x: 660, y: 480, look: 'v_carpintero', idle: [['carpintero', 'Aquí no se tala. Se pide permiso y se espera. A veces diez años.']] },
    { id: 'pluma', name: 'Pluma', role: 'Vecina', x: 60, y: 540, look: 'v_nina', small: true, idle: [['pluma', 'Mi cometa no sube. Está triste.']] },
    { id: 'brote', name: 'Brote', role: 'Vecino', x: 190, y: 70, look: 'v_nino', small: true, idle: [['brote', 'Yo oigo cosas que los mayores no oyen. Es que me fijo.']] },
    { id: 'sabio', name: 'Eldan', role: 'Guardián del claro', x: 1300, y: -690, look: 'v_anciano', until: RIFT, idle: [['sabio', 'Este claro es el primero que respiró. Hoy aguanta el aliento.']] },
    { id: 'sabio_plaza', name: 'Eldan', role: 'Guardián del claro', x: -230, y: 60, look: 'v_anciano', from: RIFT, idle: [['sabio_plaza', 'El claro sigue en pie. Yo también, aunque me duela más.']] },
    { id: 'arquera', name: 'Fenn', role: 'Arquero', x: -880, y: -110, look: 'v_arquero', idle: [['arquera', 'Sin viento mis flechas van rectas. Es aburridísimo.']] },
    { id: 'vigia_v', name: 'Ilar', role: 'Vigía', x: 1230, y: 130, look: 'v_vigia', idle: [['vigia_v', 'El bosque está callado. Cuando calla el bosque, algo escucha.']] },
  ],
  camps: [],
  chats: [
    { who: ['pluma', 'brote'], lines: ['Sube, cometa. Por favor.', 'Díselo al oído.', '...', 'Dice que está cansada.'] },
    { who: ['taren', 'arquera'], lines: ['Noventa y nueve dianas seguidas.', '¿Y la que falta?', 'Le di a la diana de otro.'] },
    { who: ['molinera', 'nim'], lines: ['Hoy he molido a mano.', '¿Todo el saco?', 'Una taza. Una taza pequeña.'] },
  ],
  finds: [],
  gates: [{ x: 1390, y: 60, to: 'callado', from: LEAVE, label: 'Salir al bosque callado' }],
};

const CALLADO: Zone = scatter({
  id: 'callado', place: 'El bosque callado', biome: 'bosque', road: 'camino_hoja', wood: WOOD, air: 'hojas',
  bounds: { x0: 0, y0: -1200, x1: 4200, y1: 1200 }, town: { x0: 1880, y0: -260, x1: 2300, y1: 210 }, start: { x: 160, y: 20 },
  roads: [{ width: 84, points: [{ x: 0, y: 0 }, { x: 700, y: 140 }, { x: 1360, y: -100 }, { x: 2090, y: 0 }, { x: 2760, y: -180 }, { x: 3460, y: 100 }, { x: 4200, y: 0 }] }, { width: 56, points: [{ x: 1360, y: -100 }, { x: 1440, y: 760 }] }, { width: 56, points: [{ x: 2760, y: -180 }, { x: 2700, y: -860 }] }],
  paved: [], lakes: [{ x: 980, y: -640, rx: 290, ry: 160, kind: 'agua' }, { x: 2360, y: 740, rx: 310, ry: 170, kind: 'agua', flip: true }, { x: 3560, y: -640, rx: 280, ry: 160, kind: 'agua' }],
  structures: [at('v_farol', 70, -80), at('v_farol', 70, 100), at('v_cartel', 330, -10), at('carreta_toldo', 2200, -130), at('v_puesto', 1960, 170), at('v_cajas', 2270, 100), at('v_farol_b', 1900, -120), at('v_farol_b', 2290, -20), at('v_torre', 1500, 930), at('v_mirador_b', 2800, -930), at('rezo', 1120, 180), at('campanillas', 3240, 180), at('v_farol', 3960, -110), at('v_farol', 3960, 120), at('orbe', 4060, -100), at('orbe', 4060, 130)],
  animals: [{ art: 'ciervo_b', x: 1290, y: -420 }, { art: 'ciervo', x: 2060, y: 560 }, { art: 'ciervo_b', x: 2520, y: -640 }, { art: 'mariposa', x: 1200, y: 40, roam: 80 }],
  fires: [{ x: 220, y: 140 }, { x: 2080, y: 100 }, { x: 3860, y: 160 }],
  villagers: [
    { id: 'mercader_v', name: 'Balto', role: 'Mercader', x: 2060, y: -60, look: 'dalio', shop: 'objetos', stall: 'Carro de Balto', idle: [['mercader_v', 'En este bosque no se regatea. Los árboles cotillean.']] },
    { id: 'botanica', name: 'Yara', role: 'Botánica', x: 1930, y: -30, look: 'florista', idle: [['botanica', 'Las flores de viento giran solas. Ahora giran al revés.']] },
    { id: 'explora', name: 'Kes', role: 'Explorador', x: 340, y: 60, look: 'v_arquero', idle: [['explora', 'Hacia el santuario se vuelven más listos. Y más grandes.']] },
  ],
  camps: [
    { id: 'c1', x: 540, y: -400, types: ['seta', 'limo'], n: 8, level: 3 }, { id: 'c2', x: 520, y: 540, types: ['seta', 'limo'], n: 8, level: 3 }, { id: 'c3', x: 1060, y: 520, types: ['murcielago', 'seta'], n: 8, level: 4 }, { id: 'c4', x: 1500, y: -480, types: ['viento', 'seta'], n: 8, level: 4, elite: 'Susurro Viejo' },
    { id: 'c5', x: 1760, y: 480, types: ['viento'], n: 8, level: 5 }, { id: 'c6', x: 2360, y: -420, types: ['tronco', 'seta'], n: 8, level: 5 }, { id: 'c7', x: 2760, y: 380, types: ['lobo', 'viento'], n: 9, level: 7 }, { id: 'c8', x: 3140, y: -480, types: ['lobo'], n: 9, level: 8, elite: 'Zarpa de Luna' },
    { id: 'c9', x: 3180, y: 640, types: ['arana', 'viento'], n: 10, level: 8 }, { id: 'c10', x: 3720, y: 420, types: ['lobo', 'tronco'], n: 8, level: 8 },
  ],
  chests: [{ id: 'cv1', x: 1360, y: 900 }, { id: 'cv2', x: 2600, y: -980 }, { id: 'cv3', x: 720, y: -900 }, { id: 'cv4', x: 3420, y: 920 }],
  finds: [],
  gates: [{ x: 50, y: 0, to: 'raizalta', from: LEAVE, label: 'Volver a Raízalta' }, { x: 4130, y: 0, to: 'santuario', from: SHRINE, label: 'Entrar en el santuario' }],
}, 91, 48, ['v_plata', 'v_plata_b', 'v_sagrado', 'v_sagrado_b', 'v_flores', 'v_hierba', 'v_plata']);

const SANTUARIO: Zone = scatter({
  id: 'santuario', place: 'Santuario del viento', biome: 'ruinas', road: 'camino_hoja', wood: ['v_sagrado', 'v_plata', 'v_sagrado_b'], air: 'hojas',
  bounds: { x0: 0, y0: -900, x1: 3300, y1: 900 }, town: { x0: 0, y0: -130, x1: 330, y1: 170 }, start: { x: 160, y: 20 },
  roads: [{ width: 80, points: [{ x: 0, y: 0 }, { x: 620, y: 80 }, { x: 1160, y: -160 }, { x: 1760, y: 60 }, { x: 2360, y: -60 }, { x: 3300, y: 0 }] }, { width: 56, points: [{ x: 620, y: 80 }, { x: 700, y: 600 }] }, { width: 56, points: [{ x: 1160, y: -160 }, { x: 1240, y: -640 }] }, { width: 56, points: [{ x: 1760, y: 60 }, { x: 1860, y: 620 }] }],
  paved: [{ x: 1160, y: -160, size: 0.55, art: 'plaza_viento' }, { x: 2980, y: 0, size: 0.95, art: 'plaza_viento' }],
  lakes: [{ x: 1300, y: 460, rx: 260, ry: 140, kind: 'agua' }, { x: 2300, y: -520, rx: 270, ry: 150, kind: 'agua', flip: true }],
  structures: [at('v_farol', 90, -90), at('v_farol', 90, 110), at('v_farol_b', 660, -30), at('v_farol_b', 1240, -260), at('v_farol_b', 1820, -30), at('v_farol_b', 2400, -150), at('rezo', 900, -120), at('v_torre_b', 1400, -720), at('campanillas', 540, 640), at('orbe', 1040, -240), at('v_torre', 2020, 720), at('orbe', 2740, -160), at('orbe', 2740, 180), at('campanillas_b', 2060, 160), ...arch(3200)],
  animals: [], fires: [{ x: 220, y: 100 }, { x: 2560, y: 100 }],
  villagers: [
    { id: 'monja', name: 'Sael', role: 'Voz del santuario', x: 290, y: -40, look: 'v_anciano', idle: [['monja', 'El santuario está roto, pero escucha. No grites.']] },
    { id: 'oraculo', name: 'El Oráculo', role: 'Voz del aire', x: 1160, y: -110, look: 'v_anciana', from: ORACLE + 1, idle: [['oraculo', 'Ya has contestado. Ahora te toca a ti preguntar.']] },
  ],
  camps: [
    { id: 'n1', x: 480, y: -460, types: ['viento', 'murcielago'], n: 9, level: 8 }, { id: 'n2', x: 960, y: 300, types: ['arana', 'viento'], n: 9, level: 8 }, { id: 'n3', x: 1640, y: -440, types: ['tronco', 'lobo'], n: 8, level: 9, elite: 'Raíz Hueca' }, { id: 'n4', x: 2180, y: 420, types: ['lobo', 'viento'], n: 10, level: 10 },
    { id: 'n5', x: 960, y: 700, types: ['arana'], n: 8, level: 9 }, { id: 'n6', x: 2660, y: -520, types: ['lobo'], n: 9, level: 10, elite: 'Segundo de la Manada' },
  ],
  chests: [{ id: 'mv1', x: 1100, y: -760 }, { id: 'mv2', x: 760, y: 780 }, { id: 'mv3', x: 2840, y: 660 }],
  finds: [], gates: [{ x: 50, y: 0, to: 'callado', from: SHRINE, label: 'Salir del santuario' }],
}, 23, 26, ['v_plata', 'v_sagrado', 'v_flores_b', 'v_hierba', 'v_plata_b'], [{ x: 710, y: 540 }, { x: 1230, y: -580 }, { x: 1850, y: 560 }, { x: 3000, y: 0 }]);

/** Prólogo de Viento. */
export const RAIZALTA: Chapter = {
  id: 'prologo_viento', v: 3, title: 'Prólogo: Altura', place: 'Raízalta', short: 'Altura', hook: 'Alguien sujeta el viento, y un zorro sabe quién. Síguelo, si puedes.', hero: 'viento', zones: [ALTA, CALLADO, SANTUARIO],
  intro: [
    ['voz', 'En Raízalta las casas crujen, las cometas vuelan y las campanillas nunca callan.'],
    ['voz', 'Una mañana dejó de soplar el viento.'],
    ['heroe', 'No se ha ido. Lo noto. Algo lo está sujetando.'],
  ],
  steps: [
    { kind: 'talk', who: 'ailin', text: 'Habla con Ailin, la anciana', reward: { xp: 4 }, lines: [
      ['ailin', 'Tú también lo has notado. Claro que sí. A ti te hablaba.'],
      ['heroe', 'Se calló a media frase. Es de muy mala educación.'],
      ['ailin', 'Esta mañana un zorro se llevó el badajo de una campanilla. Nadie ha podido acercarse a él.'],
      ['heroe', '¿Un zorro ladrón? Por fin algo divertido.'],
      ['ailin', 'No creo que robe. Creo que quiere que lo sigan.'],
    ] },
    { kind: 'chase', art: 'zorro_b', spots: [{ x: 330, y: 330 }, { x: 700, y: 640 }, { x: 1180, y: 160 }, { x: 420, y: -450 }, { x: -340, y: -510 }, { x: -760, y: 130 }], text: 'Sigue al zorro por el pueblo', reward: { xp: 10, coins: 50 }, after: [
      ['voz', 'El zorro deja el badajo a tus pies, se sienta y espera.'],
      ['heroe', 'Muy bien, tú ganas. ¿Qué me quieres decir?'],
      ['voz', 'Mira hacia Brote. Luego te mira a ti. Luego suspira.'],
    ] },
    { kind: 'talk', who: 'brote', text: 'Pregunta a Brote qué quiere el zorro', reward: { xp: 6 }, lines: [
      ['brote', 'Dice que las campanillas están desafinadas. Que hay que despertarlas en orden.'],
      ['heroe', '¿Hablas zorro?'],
      ['brote', 'Hablo poco. Él habla más. Dice que Lira se sabe la canción.'],
    ] },
    { kind: 'talk', who: 'lira', text: 'Pide a Lira la canción de las campanillas', reward: { xp: 6 }, lines: [
      ['lira', 'La canción de despertar al viento. Mi abuela la cantaba al colgar la ropa. Escucha bien.'],
      ['lira', '«Canta la primera donde nace el sol. Le responde aquella donde el sol se acuesta.»'],
      ['lira', '«Y la que está en medio, que nunca madruga, se despierta al fin.»'],
      ['heroe', 'Este, oeste y la de en medio. Tu abuela debía de tener la ropa muy seca.'],
    ] },
    { kind: 'search', order: [2, 0, 1], text: 'Toca las campanillas en el orden de la canción', reward: { xp: 12, coins: 60 }, wrong: [
      ['voz', 'Las campanillas suenan mal y se callan todas a la vez.'],
      ['heroe', 'Así no era. Primero donde nace el sol, luego donde se acuesta, y al final la de en medio.'],
    ], spots: [
      { x: -300, y: 235, label: 'Tocar las campanillas del oeste', lines: [['voz', 'La nota cruza la plaza y vuelve. Una hoja se mueve.']] },
      { x: 330, y: 275, label: 'Tocar las campanillas de en medio', lines: [['voz', 'Las tres suenan juntas. Sopla una ráfaga, una sola, y se corta de golpe.'], ['heroe', 'Ahí está. Algo ha tirado de ella. ¡Lo veo!']] },
      { x: 800, y: 205, label: 'Tocar las campanillas del este', lines: [['voz', 'Una nota clara. En algún lado, otra campanilla tiembla.']] },
    ] },
    { kind: 'rift', n: 18, types: ['viento', 'murcielago', 'seta'], at: { x: 1190, y: -590 }, hops: [{ x: -1020, y: -520 }, { x: -860, y: 660 }], text: 'Persigue la grieta que se traga el viento', reward: { xp: 12, coins: 80 }, after: [
      ['heroe', 'Tres saltos y se acabó. Corro más que tú, agujero.'],
      ['voz', 'Una brisa pequeña te despeina.'],
      ['heroe', 'Yo también te he echado de menos.'],
    ] },
    { kind: 'talk', who: 'ailin', text: 'Cuéntaselo a Ailin', reward: { level: 5, coins: 120 }, lines: [
      ['ailin', 'Solo ha vuelto una brisa. Quien sujeta el resto está más lejos.'],
      ['ailin', 'Antes, cuando el viento se enfadaba, preguntábamos al Oráculo del santuario. Hace tanto que nadie recuerda el camino.'],
      ['heroe', 'Alguien sí.'],
      ['voz', 'El zorro ya está en la puerta del este, moviendo la cola.'],
      ['ailin', 'No lo hagas esperar. Y cuando pelees, no te pares: la brisa que te queda crece si la alimentas.'],
    ] },
    { kind: 'exit', to: 'callado', at: { x: 1390, y: 60 }, label: 'Salir al bosque callado', text: 'Sal por el camino del este' },
    // Tres ráfagas, cada una más larga: el bosque despierta por capas.
    { kind: 'gust', zone: 'callado', n: 14, drain: 0.25, text: 'Levanta una brisa: vence sin parar antes de que se calme', reward: { xp: 60, coins: 60 }, after: [['voz', 'Las hojas del suelo se levantan un palmo y se quedan ahí, como esperando una orden.'], ['heroe', 'Eso ha sido una brisa. Puedo hacerlo mejor.']] },
    { kind: 'gust', zone: 'callado', n: 20, drain: 0.3, text: 'Levanta un viento: vence sin parar, y más deprisa', reward: { xp: 120, coins: 80 }, after: [['voz', 'Ahora se mueven las ramas. Un pájaro prueba una nota, la primera en tres días.'], ['heroe', 'Una más. La grande.']] },
    { kind: 'gust', zone: 'callado', n: 26, drain: 0.36, text: 'Levanta un vendaval: que lo oiga quien lo sujeta', reward: { level: 11, coins: 120 }, after: [['voz', 'El vendaval corre entre los árboles y el bosque entero aplaude. Muy arriba, algo aprieta el puño.'], ['voz', 'Un ladrido corto, junto a la caravana. El zorro se ha cansado de esperar.']] },
    { kind: 'chase', zone: 'callado', art: 'zorro_b', spots: [{ x: 2380, y: -30 }, { x: 2760, y: -260 }, { x: 3180, y: 20 }, { x: 3480, y: 160 }, { x: 3960, y: 30 }], text: 'Sigue al zorro hasta el santuario', reward: { xp: 200, coins: 80 }, after: [
      ['voz', 'Donde solo había árboles hay ahora un arco de piedra. El zorro lo cruza y desaparece.'],
      ['heroe', 'La próxima vez, dame un mapa.'],
    ] },
    { kind: 'exit', zone: 'callado', to: 'santuario', at: { x: 4130, y: 0 }, label: 'Entrar en el santuario', text: 'Entra en el santuario' },
    { kind: 'search', free: true, still: 4, zone: 'santuario', text: 'Escucha las tres voces: acércate y quédate sin moverte', reward: { xp: 500, coins: 150 }, spots: [
      { x: 710, y: 540, label: 'Escuchar la voz del suelo', lines: [['voz', '«Yo no lo sujeto. A mí también me pesa.»'], ['heroe', 'Una piedra que se queja. Lo que me faltaba.']] },
      { x: 1230, y: -580, label: 'Escuchar la voz del árbol', lines: [['voz', '«Mis hojas ya no miran al sol. Miran a quien está más alto.»'], ['heroe', '¿Más alto que el sol?']] },
      { x: 1850, y: 560, label: 'Escuchar la voz del agua', lines: [['voz', '«Lo que sube, espera. Lo que cae, obedece.»'], ['heroe', '¿Obedece a quién?']] },
    ] },
    { kind: 'choice', zone: 'santuario', who: 'oraculo', text: 'Responde al Oráculo', lines: [
      ['oraculo', 'Llegas tarde, y has corrido todo el camino. Tres voces te han hablado. Yo solo tengo una pregunta.'],
      ['oraculo', '¿Quién sujeta el viento?'],
    ], options: [
      { text: 'Alguien que está bajo tierra.', ok: false, lines: [['oraculo', 'La piedra te dijo que a ella también le pesa. Escucha mejor.']] },
      { text: 'Alguien que está por encima del cielo.', reward: { xp: 120, coins: 100 }, lines: [['oraculo', 'Entonces ya sabes hacia dónde mirar. Pocos levantan la cabeza.'], ['oraculo', 'Cuatro caminos se cruzan en la Encrucijada. El tuyo es uno. Llegarás el último, porque te pararás a escuchar.'], ['heroe', 'Eso ha sonado a reproche.'], ['oraculo', 'Era un elogio. Y otra cosa: algo ha seguido tu olor hasta aquí.']] },
      { text: 'Nadie. El viento se cansó.', ok: false, lines: [['oraculo', '¿Tú te cansas de respirar? Vuelve a pensarlo.']] },
    ] },
    { kind: 'waves', zone: 'santuario', at: { x: 1780, y: 60 }, text: 'Resiste a la manada que te rodea. Oleada', reward: { level: 15, coins: 150 }, waves: [{ types: ['lobo'], n: 8, level: 7 }, { types: ['lobo', 'viento'], n: 10, level: 8 }, { types: ['murcielago', 'lobo'], n: 12, level: 8 }, { types: ['lobo'], n: 10, level: 9, elite: 'Madre de la Manada' }], after: [['heroe', 'Me teníais dentro del círculo. Error: en el centro es donde más sopla.']] },
    { kind: 'boss', zone: 'santuario', type: 'hombre_lobo', level: 5, at: { x: 3000, y: 0 }, text: 'Lo que siguió tu olor te espera al fondo', cry: '¡Apareció el Hombre Lobo!', lines: [
      ['heroe', 'Los hombres lobo cazan con luna. Es de día.'],
      ['heroe', 'Ailin contaba que el último se marchó del bosque antes de que naciera su madre.'],
      ['heroe', 'Tú no has vuelto. A ti te han traído.'],
    ], reward: { xp: 200, coins: 250 }, after: [
      ['voz', 'El santuario queda vacío. Y entonces, por fin, sopla.'],
      ['heroe', 'Una encrucijada. Procuraré no llegar el último.'],
      ['voz', 'En lo alto del arco, un zorro bosteza.'],
    ] },
    { kind: 'exit', zone: 'santuario', at: { x: 3200, y: 0 }, label: 'Partir hacia la Encrucijada', text: 'Sal por el otro lado del santuario' },
  ],
  sides: [
    { id: 'cometa', from: 'pluma', name: 'Viento de carreras', text: 'Pasa por los aros con la cometa', reward: { xp: 6, coins: 45 }, goal: { secs: 20, rings: [{ x: -180, y: 490 }, { x: -430, y: 520 }, { x: -760, y: 550 }, { x: -970, y: 440 }, { x: -900, y: 170 }, { x: -600, y: 70 }, { x: -300, y: 60 }, { x: 20, y: 190 }] },
      ask: [['pluma', 'Mi cometa no sube porque no hay viento. ¡Pero si tú corres con el hilo, el viento lo haces tú!'], ['pluma', 'He dibujado ocho aros en el aire. Pásalos todos sin que se caiga. ¡Ya!']], wait: [['pluma', '¡Corre, corre! ¡El aro que brilla!']], thanks: [['pluma', '¡Ha volado! ¡Ha volado por encima del mirador! ¡Otra vez! Bueno, mañana.']] },
    { id: 'tesoro', from: 'brote', name: 'El tesoro del zorro', text: 'Encuentra lo que escondió el zorro', reward: { xp: 8, coins: 60 }, goal: { hints: ['«Donde el agua duerme y no moja a nadie»', '«A la espalda de la casa que tiene brazos»', '«A los pies del árbol que lleva su casa puesta, donde se pone el sol»'], spots: [
        { x: 850, y: 690, label: 'Buscar entre la hierba', lines: [['voz', 'Una cuchara de plata, muy mordida.'], ['heroe', 'Alguien en este pueblo lleva años comiendo la sopa con tenedor.']] }, { x: 640, y: -370, label: 'Buscar junto al muro', lines: [['voz', 'Un calcetín. Solo uno. Huele a zorro satisfecho.']] }, { x: -1000, y: 420, label: 'Buscar entre las raíces', lines: [['voz', 'Una flauta de madera, envuelta con cuidado en una hoja.'], ['heroe', 'Esto no lo robó. Esto lo guardó.']] }] },
      ask: [['brote', 'El zorro esconde cosas. Dice dónde, pero lo dice raro. Yo te lo traduzco y tú buscas, ¿vale?'], ['heroe', '¿Y por qué no buscas tú?'], ['brote', 'Porque es de mala educación. Somos amigos.']], wait: [['brote', 'Escucha la pista otra vez. El zorro nunca miente. Exagera.']], thanks: [['brote', '¡La flauta de mi hermano! Dice el zorro que te la enseñó porque caminas sin hacer ruido.']] },
    { id: 'ciervos', from: 'botanica', name: 'No respires', text: 'Acércate a los ciervos blancos y quédate sin moverte', reward: { xp: 420, coins: 180 }, goal: { still: 4, spots: [
        { x: 1360, y: -410, label: 'Esperar', lines: [['voz', 'El ciervo te huele la mano, decide que eres un árbol y sigue comiendo.']] }, { x: 2130, y: 575, label: 'Esperar', lines: [['heroe', 'Tienes una hoja en el cuerno. No, no te la quito. Te queda bien.']] }, { x: 2590, y: -625, label: 'Esperar', lines: [['voz', 'El más viejo levanta la cabeza y mira hacia arriba, mucho rato. Tú también miras. No hay nada. Todavía.']] }] },
      ask: [['botanica', 'Los ciervos blancos solo salen cuando algo va mal. Quiero saber qué miran.'], ['botanica', 'Son tres. Acércate y no muevas ni una pestaña. Si te aceptan, verás lo que ven ellos.']], wait: [['botanica', 'Quieto junto a cada ciervo. Si te mueves, vuelta a empezar.']], thanks: [['botanica', '¿Hacia arriba? ¿Los tres? Prefería que miraran las flores.']] },
    { id: 'infusion', from: 'nim', name: 'Infusión de raíz', text: 'Lleva la infusión a Eldan, en el claro', reward: { xp: 6, coins: 50 }, goal: { to: 'sabio', hand: [['sabio', 'Raíz amarga. Nim me quiere vivo y enfadado.'], ['heroe', '¿Nota algo raro en el claro?'], ['sabio', 'Noto que tú también lo notas.']] },
      ask: [['nim', 'Eldan no baja del claro de los antiguos, al noreste. Llévale esto antes de que se enfríe.']], wait: [['nim', 'Al noreste, detrás de los árboles grandes.']], thanks: [] },
  ],
  lessons: lessons('Ahora el viento termina las frases que yo empiezo.'),
  outro: [['voz', 'En Raízalta las campanillas sonaron toda la noche. Nadie se quejó.'], ['voz', 'Quien las había despertado ya caminaba hacia el llano, escuchando.'], ['voz', 'Y desde lo alto, alguien contuvo la risa.']],
  prize: 500,
};
