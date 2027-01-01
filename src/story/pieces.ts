/** Escala de cada dibujo en el mapa y huella que cierra el paso (ancho y fondo); sin huella, se pisa. */
interface Piece { s: number; w?: number; d?: number }
const set = (names: string, p: Piece) => names.split(' ').map((n): [string, Piece] => [n, p]);

export const PIECES: Record<string, Piece> = Object.fromEntries([
  ...set('herreria panaderia', { s: 1.1, w: 330, d: 105 }), ...set('posada', { s: 1.15, w: 390, d: 105 }), ...set('herreria_espalda', { s: 1.1, w: 330, d: 90 }),
  ...set('panaderia_lado posada_lado', { s: 1.1, w: 240, d: 100 }), ...set('molino', { s: 1.45, w: 290, d: 80 }),
  ...set('casa casa_espalda', { s: 1.05, w: 320, d: 105 }), ...set('casa_lado casa_lado2', { s: 1.05, w: 320, d: 110 }),
  ...set('cabana cabana_espalda', { s: 1.05, w: 330, d: 105 }), ...set('cabana_lado cabana_lado2', { s: 1.05, w: 320, d: 110 }),
  ...set('granero granero_espalda', { s: 1.1, w: 370, d: 110 }), ...set('granero_lado granero_silo', { s: 1.1, w: 380, d: 100 }),
  ...set('puesto_fruta puesto_barro puesto_telas puesto_pan', { s: 0.86, w: 200, d: 62 }), ...set('pozo pozo_musgo', { s: 0.78, w: 130, d: 60 }),
  ...set('carreta_toldo', { s: 0.92, w: 170, d: 70 }), ...set('carreta_lado carreta_heno carreta', { s: 0.88, w: 165, d: 52 }), ...set('carretilla carretilla_verdura', { s: 0.6, w: 80, d: 28 }),
  ...set('banco banco_piedra', { s: 0.6, w: 84, d: 24 }), ...set('jardinera flores jardinera_ladrillo', { s: 0.62, w: 70, d: 30 }),
  ...set('valla', { s: 0.72, w: 84, d: 14 }), ...set('portilla', { s: 0.72 }), ...set('muro', { s: 0.72, w: 96, d: 20 }),
  ...set('farol farol_hierro farol_cuerda', { s: 0.72, w: 18, d: 12 }), ...set('linterna', { s: 0.72, w: 46, d: 22 }), ...set('antorcha', { s: 0.6, w: 20, d: 14 }),
  ...set('cartel cartel_posada cartel_herrero cartel_botica', { s: 0.6, w: 18, d: 12 }),
  ...set('caja cajas barril barril_agua saco', { s: 0.56, w: 46, d: 24 }), ...set('caja_verdura barriles sacos sacos_pila', { s: 0.6, w: 62, d: 28 }),
  ...set('roble', { s: 0.74, w: 96, d: 34 }), ...set('pino', { s: 0.72, w: 44, d: 22 }), ...set('cerezo', { s: 0.7, w: 64, d: 26 }), ...set('sauce', { s: 0.8, w: 48, d: 22 }),
  ...set('cerezo_joven pino_joven', { s: 0.8, w: 24, d: 14 }), ...set('arbusto arbusto_flor', { s: 0.6, w: 70, d: 24 }),
  ...set('gallina gallina_blanca gallina_frente gallo', { s: 0.42 }), ...set('pollitos pajaro gorrion paloma', { s: 0.36 }),
  ...set('gato gato_dormido gato_negro gato_tricolor', { s: 0.46 }), ...set('perro perro_peludo perro_echado perro_canela', { s: 0.56 }), ...set('conejo conejo_blanco conejo_come', { s: 0.4 }),
  // Forja Brasa.
  ...set('f_casa f_casa_espalda', { s: 1.02, w: 325, d: 105 }), ...set('f_casa_lado f_casa_lado2', { s: 1.02, w: 320, d: 105 }), ...set('f_posada f_posada_espalda', { s: 1.1, w: 380, d: 105 }), ...set('f_posada_lado f_posada_lado2', { s: 1.05, w: 340, d: 100 }),
  ...set('f_cabana f_cabana_espalda', { s: 1.02, w: 335, d: 95 }), ...set('f_cabana_lado f_cabana_lado2', { s: 1.02, w: 320, d: 95 }), ...set('f_granero f_granero_espalda', { s: 1.05, w: 350, d: 100 }), ...set('f_granero_lado f_granero_lado2', { s: 1.05, w: 370, d: 100 }),
  ...set('fragua', { s: 0.98, w: 420, d: 130 }), ...set('herbolaria', { s: 0.98, w: 370, d: 130 }), ...set('cobertizo', { s: 0.86, w: 200, d: 80 }), ...set('campanario', { s: 1.15, w: 150, d: 70 }), ...set('horno', { s: 0.86, w: 215, d: 80 }),
  ...set('f_arbol', { s: 0.86, w: 70, d: 28 }), ...set('f_pino', { s: 0.86, w: 48, d: 24 }), ...set('f_arbusto', { s: 0.62, w: 100, d: 30 }), ...set('f_roca', { s: 0.86, w: 150, d: 50 }), ...set('f_roca_b', { s: 0.8, w: 56, d: 24 }), ...set('roca_lava', { s: 0.8, w: 200, d: 90 }),
  ...set('f_valla f_valla_b f_porton', { s: 0.7, w: 100, d: 40 }), ...set('f_muro', { s: 0.75, w: 150, d: 60 }), ...set('pebetero', { s: 0.74, w: 62, d: 28 }), ...set('brasero brasero_b brasero_iso', { s: 0.66, w: 50, d: 24 }),
  ...set('f_farol f_antorcha', { s: 0.72, w: 24, d: 14 }), ...set('f_linterna', { s: 0.8, w: 56, d: 28 }), ...set('f_olla', { s: 0.7, w: 104, d: 40 }), ...set('f_pozo', { s: 0.72, w: 140, d: 60 }), ...set('f_puesto', { s: 0.82, w: 220, d: 90 }),
  ...set('herramientas', { s: 0.6, w: 150, d: 60 }), ...set('crisol f_banco f_banco_b', { s: 0.6, w: 92, d: 34 }), ...set('f_carreta', { s: 0.74, w: 150, d: 60 }), ...set('carretilla_carbon f_barriles f_barriles_b cajas_carbon barriles_iso', { s: 0.6, w: 98, d: 40 }), ...set('lenera', { s: 0.72, w: 120, d: 56 }), ...set('f_cartel', { s: 0.74, w: 24, d: 14 }), ...set('f_abrevadero f_cesta', { s: 0.56, w: 58, d: 26 }),
  // Puerto Bruma.
  ...set('a_casa a_casa_espalda a_casa_lado a_casa_lado2', { s: 0.95, w: 320, d: 100 }), ...set('a_posada a_posada_espalda a_posada_lado a_posada_lado2', { s: 1, w: 345, d: 100 }), ...set('a_cabana a_cabana_espalda a_cabana_lado a_cabana_lado2', { s: 0.95, w: 330, d: 90 }), ...set('a_almacen a_almacen_espalda a_almacen_lado a_almacen_lado2', { s: 1, w: 350, d: 95 }),
  ...set('estanque', { s: 0.8, w: 170, d: 70 }), ...set('a_puente muelle_iso grua barca_iso', { s: 0.8 }), ...set('a_farol_b', { s: 0.76, w: 24, d: 14 }), ...set('pila', { s: 0.6, w: 56, d: 26 }), ...set('fuente_roca', { s: 0.8, w: 130, d: 50 }), ...set('puesto_pocion', { s: 0.8, w: 210, d: 80 }), ...set('bomba_agua barra', { s: 0.72, w: 140, d: 56 }), ...set('noria', { s: 0.95, w: 180, d: 70 }),
  ...set('trampas', { s: 0.66, w: 170, d: 54 }), ...set('cobertizo_pesca', { s: 0.86, w: 180, d: 70 }), ...set('a_carreta a_carretilla', { s: 0.68, w: 120, d: 46 }), ...set('a_barriles vasijas a_cajas', { s: 0.62, w: 98, d: 36 }), ...set('a_cartel', { s: 0.8, w: 26, d: 14 }), ...set('puesto_pescado', { s: 0.84, w: 210, d: 80 }),
  ...set('a_farol a_farol_c', { s: 0.86, w: 34, d: 16 }), ...set('fuente', { s: 1.15, w: 190, d: 74 }), ...set('a_puesto a_puesto_b', { s: 0.9, w: 175, d: 56 }), ...set('a_pozo', { s: 0.85, w: 120, d: 50 }), ...set('barca barca_lado muelle muelle_lado', { s: 0.86 }), ...set('a_pila a_pila_b', { s: 0.66, w: 118, d: 36 }),
  ...set('a_sauce a_sauce_b', { s: 0.86, w: 80, d: 30 }), ...set('coral coral_b', { s: 0.807, w: 74, d: 28 }), ...set('mangle mangle_b', { s: 0.55, w: 130, d: 40 }), ...set('loto charca charco', { s: 0.68 }), ...set('juncos', { s: 0.637 }), ...set('cangrejo cangrejo_b', { s: 0.306 }), ...set('koi koi_b', { s: 0.357 }), ...set('rana rana_b', { s: 0.272 }), ...set('gaviota gaviota_b', { s: 0.323 }),
  // Raízalta.
  ...set('v_casa v_casa_espalda', { s: 0.9, w: 300, d: 95 }), ...set('v_casa_lado v_casa_lado2', { s: 0.938, w: 250, d: 95 }), ...set('v_posada v_posada_espalda', { s: 0.938, w: 370, d: 100 }), ...set('v_posada_lado v_posada_lado2', { s: 1.013, w: 310, d: 95 }), ...set('v_mirador v_mirador_b', { s: 1.02, w: 190, d: 80 }), ...set('v_puente', { s: 0.75 }),
  ...set('v_molino v_molino_b', { s: 0.938, w: 310, d: 90 }), ...set('v_torre v_torre_b', { s: 1.125, w: 130, d: 60 }), ...set('campanillas campanillas_b', { s: 0.712, w: 120, d: 26 }), ...set('v_farol v_farol_b', { s: 0.645, w: 26, d: 14 }), ...set('rezo', { s: 0.615, w: 116, d: 30 }), ...set('v_puesto v_puesto_b', { s: 0.72, w: 170, d: 54 }),
  ...set('v_banco', { s: 0.495, w: 100, d: 28 }), ...set('orbe', { s: 0.645, w: 52, d: 28 }), ...set('v_cartel', { s: 0.66, w: 26, d: 14 }), ...set('v_cajas v_cajas_b', { s: 0.495, w: 118, d: 40 }), ...set('v_plata v_plata_b', { s: 0.62, w: 60, d: 26 }), ...set('v_sagrado v_sagrado_b', { s: 0.7, w: 100, d: 36 }), ...set('flor_viento', { s: 0.468 }), ...set('v_flores v_flores_b v_hierba', { s: 0.561 }),
  ...set('ciervo ciervo_b', { s: 0.527 }), ...set('ave ave_b', { s: 0.306 }), ...set('zorro zorro_b', { s: 0.357 }), ...set('mariposa mariposa_b', { s: 0.204 }),
  ...set('carbon martillo mapa red anillo pluma flauta', { s: 0.62 }),
  ...set('hoguera_3 hoguera_5', { s: 0.9 }), ...set('pilar_trueno', { s: 0.72, w: 120, d: 52 }), ...set('pilar_roto', { s: 0.72 }), ...set('campana_tierra campana_agua campana_fuego campana_viento', { s: 0.5, w: 50, d: 18 }),
  ...set('trigo', { s: 0.5 }), ...set('calabaza', { s: 0.5 }), ...set('arco_norte', { s: 0.8, w: 140, d: 60 }), ...set('arco_sur', { s: 0.8, w: 140, d: 60 }), ...set('muralla', { s: 0.8, w: 84, d: 122 }), ...set('derrumbe', { s: 0.95, w: 150, d: 50 }), ...set('madriguera', { s: 1.05, w: 120, d: 40 }), ...set('tablon', { s: 0.55, w: 66, d: 14 }), ...set('lena', { s: 0.6 }),
  // Umbría y el camino hasta allí.
  ...set('risco', { s: 1.25, w: 168, d: 56 }), ...set('risco_b', { s: 0.95, w: 58, d: 24 }), ...set('hoja_carta', { s: 0.62 }), ...set('losa_hielo', { s: 1 }),
  ...set('v_sagrado_seco v_sagrado_b_seco', { s: 0.7, w: 100, d: 36 }), ...set('mangle_seco', { s: 0.55, w: 130, d: 40 }), ...set('zarza', { s: 0.62, w: 230, d: 50 }), ...set('zarza_b', { s: 0.62, w: 130, d: 86 }),
  ...set('seta_luz seta_luz_b', { s: 0.5, w: 46, d: 20 }), ...set('capullo capullo_b', { s: 0.5, w: 44, d: 22 }), ...set('telarana', { s: 0.6 }),
]);
export const pieceOf = (art: string): Piece => PIECES[art] ?? { s: 0.6 };
