// Escribe el catálogo de canciones que leerá el menú de música. Uso: node catalogo.mjs carpeta_musica
import fs from 'node:fs'; import { CANCIONES } from './canciones.mjs'; import { arreglar } from './arreglo.mjs'; import { PUEBLOS, ficha } from './pueblos.mjs';
const INS = ['Guitarra eléctrica', 'Violín', 'Batería', 'Piano'];
fs.writeFileSync(`${process.argv[2]}/canciones.json`, '[\n' + CANCIONES.map((c) => '  ' + JSON.stringify({ id: c.id, titulo: c.titulo, uso: c.uso, animo: c.animo, bpm: c.bpm, tono: `${c.tono} ${c.modo}`, segundos: Math.round(arreglar(c).dura + 1.2), instrumentos: INS })).concat(PUEBLOS.map((c) => '  ' + JSON.stringify(ficha(c)))).join(',\n') + '\n]\n');
