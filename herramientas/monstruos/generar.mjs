// Uso: node generar.mjs carpeta_assets carpeta_node_modules [nombre...]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { seres } from './seres.mjs'; import { objetos, suelo } from './objetos.mjs';
const [, , out, mods, ...only] = process.argv; const req = createRequire(pathToFileURL(path.join(mods, 'x.js')));
const { Resvg } = req('@resvg/resvg-js'); const sharp = req('sharp');
const S = 256, svg = (c, w = 200, h = 200) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${c}</svg>`;
const png = (s, width) => new Resvg(s, { fitTo: { mode: 'width', value: width } }).render().asPng();
async function strip(file, frames) {
  await sharp({ create: { width: S * frames.length, height: S, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(frames.map((f, i) => ({ input: png(svg(f).replace("0 0 200 200", "-18 -33 236 236"), S), left: i * S, top: 0 }))).webp({ quality: 90, alphaQuality: 95 }).toFile(file);
}
const want = (n) => !only.length || only.includes(n);
const BOSS = ['rey_limo', 'vampiro_anciano', 'caballero_maldito', 'coloso'];
for (const [name, draw] of Object.entries(seres)) {
  if (!want(name)) continue;
  const dir = `${out}/${BOSS.includes(name) ? 'jefes' : 'monstruos'}/${name}`; fs.mkdirSync(dir, { recursive: true });
  await strip(`${dir}/caminar.webp`, Array.from({ length: 10 }, (_, i) => draw(i / 10, false)));
  // Cae: se hincha un instante, se aplasta y se desvanece.
  await strip(`${dir}/morir.webp`, Array.from({ length: 8 }, (_, i) => { const k = i / 7, sq = k < .2 ? 1 + k * .5 : 1.1 - (k - .2) * .95, wd = 1 + (1 - sq) * .45; return `<g opacity="${Math.min(1, (1 - k) * 2.4).toFixed(2)}" transform="translate(100 185) scale(${wd.toFixed(3)} ${Math.max(.25, sq).toFixed(3)}) translate(-100 -185)">${draw(0, true)}</g>`; }));
  fs.writeFileSync(`${dir}/sprite.json`, JSON.stringify({ pixel: false, escala: BOSS.includes(name) ? 1.53 : 1.5, fps: { caminar: { murcielago: 18, lobo: 16, golem: 9, coloso: 8 }[name] ?? 12, morir: 18 } }) + '\n');
  console.log(name);
}
for (const [name, draw] of Object.entries(objetos)) if (want(name)) { fs.mkdirSync(`${out}/objetos`, { recursive: true }); fs.writeFileSync(`${out}/${name}.png`, png(svg(draw, 100, 100), name.includes('guadana') ? 256 : 128)); }
if (want('suelo')) await sharp(png(suelo(), 1024)).webp({ quality: 90 }).toFile(`${out}/escenarios/suelo.webp`);
