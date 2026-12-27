// Uso: node generar.mjs banco.sf3 carpeta_node_modules salida id   (un proceso por canción: el banco de sonidos no se puede reutilizar)
//   Con WAV=1 guarda también el .wav
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
import { CANCIONES } from './canciones.mjs'; import { CANAL, arreglar } from './arreglo.mjs'; import { SR, amplificador, dB, filtro, master, rms, sala, sonoridad } from './mezcla.mjs';
const [, , banco, mods, out, ...solo] = process.argv, base = path.resolve(mods, 'node_modules');
const { BasicSoundBank, SoundBankLoader, SpessaSynthProcessor } = await import(pathToFileURL(`${base}/spessasynth_core/dist/index.js`));
const { createMp3Encoder } = createRequire(pathToFileURL(`${base}/x.js`))('wasm-media-encoders');
await BasicSoundBank.ready; const b = fs.readFileSync(banco), sf = SoundBankLoader.fromArrayBuffer(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const PROG = { [CANAL.violin]: 40, [CANAL.violin2]: 40, [CANAL.piano]: 1, [CANAL.guiL]: 27, [CANAL.guiR]: 27, [CANAL.pmL]: 28, [CANAL.pmR]: 28, [CANAL.solo]: 27, [CANAL.bat]: 16 };

for (const S of CANCIONES.filter((x) => x.id === solo[0])) {
  const { ev, dura } = arreglar(S), N = Math.ceil((dura + 1.2) * SR), syn = new SpessaSynthProcessor(SR, { eventsEnabled: false }); await syn.processorInitialized;
  syn.soundBankManager.addSoundBank(sf, 'main'); syn.setSystemParameter?.('voiceCap', 700);
  for (const [c, p] of Object.entries(PROG)) syn.programChange(+c, p);
  const stem = Array.from({ length: 16 }, () => [new Float32Array(N), new Float32Array(N)]), tl = new Float32Array(N), tr = new Float32Array(N);
  const cola = []; for (const e of ev) { if (e.cc !== undefined) cola.push([e.t, 0, e]); else { cola.push([e.t, 2, e]); cola.push([e.t + e.d, 1, e]); } } cola.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let k = 0; for (let i = 0; i < N; i += 128) { const t = i / SR; for (; k < cola.length && cola[k][0] <= t; k++) { const [, q, e] = cola[k]; if (q === 0) syn.controllerChange(e.canal, e.cc, e.v); else if (q === 2) syn.noteOn(e.canal, e.n, e.v); else syn.noteOff(e.canal, e.n); } syn.process(tl, tr, i, Math.min(128, N - i), stem); }
  syn.destroy?.();
  const mono = (...cs) => { const m = new Float32Array(N); for (const c of cs) for (let i = 0; i < N; i++) m[i] += (stem[c][0][i] + stem[c][1][i]) * 0.5; return m; };
  /** Lleva cada parte a su nivel de mezcla; mide solo donde suena. */
  const nivel = (xs, db) => { let s = 0, n = 0; for (const x of xs) for (let i = 0; i < N; i += 512) { let e = 0; for (let j = i; j < Math.min(N, i + 512); j++) e += x[j] * x[j]; e /= 512; if (e > 1e-7) { s += e; n++; } } const g = 10 ** (db / 20) / Math.sqrt(s / Math.max(1, n) + 1e-12); for (const x of xs) for (let i = 0; i < N; i++) x[i] *= g; return xs; };
  const suave = S.ritmo === 'suave', gan = suave ? 5 : { metal: 34, galope: 30 }[S.ritmo] ?? 24;
  const pre = (...c) => nivel([mono(...c)], -20)[0];
  const gL = amplificador(pre(CANAL.guiL, CANAL.pmL), { ganancia: gan }), gR = amplificador(pre(CANAL.guiR, CANAL.pmR), { ganancia: gan * 0.9, medios: 1.5 });
  nivel([gL, gR], suave ? -31 : -23.5);
  const lead = amplificador(pre(CANAL.solo), { ganancia: suave ? 7 : 26, medios: 5 }); nivel([lead], -20);
  const eco = Math.round(60 / S.bpm * 0.75 * SR), rep = new Float32Array(N); for (let i = eco; i < N; i++) rep[i] = lead[i - eco] * 0.3 + rep[i - eco] * 0.32;
  const vio = [mono(CANAL.violin), mono(CANAL.violin2)]; for (const v of vio) { filtro(v, 'hp', 190); filtro(v, 'pk', 2900, 1.1, -2.5); filtro(v, 'pk', 1100, 0.8, 2); filtro(v, 'hs', 7000, 0.7, -2); } nivel([vio[0]], -18.5); nivel([vio[1]], -26);
  const pno = [stem[CANAL.piano][0], stem[CANAL.piano][1]]; pno.forEach((x) => { filtro(x, 'hp', 45); filtro(x, 'pk', 300, 0.9, -2.5); filtro(x, 'hs', 4200, 0.7, 3); }); nivel(pno, suave ? -20 : -24.5);
  const bat = [stem[CANAL.bat][0], stem[CANAL.bat][1]]; bat.forEach((x) => { filtro(x, 'pk', 66, 1, 0.5); filtro(x, 'hp', 42); filtro(x, 'pk', 380, 0.9, -4); filtro(x, 'pk', 3600, 0.9, 3); }); nivel(bat, suave ? -25 : -19.5);
  const sL = new Float32Array(N), sR = new Float32Array(N); for (let i = 0; i < N; i++) { const c = lead[i] * 0.5 + rep[i] * 0.4; sL[i] = vio[0][i] * 0.75 + vio[1][i] * 0.6 + pno[0][i] * 0.5 + bat[0][i] * 0.16 + c; sR[i] = vio[0][i] * 0.7 + vio[1][i] * 0.7 + pno[1][i] * 0.5 + bat[1][i] * 0.16 + c; }
  const [vL, vR] = sala(sL, sR, 0.82), L = new Float32Array(N), R = new Float32Array(N);
  for (let i = 0; i < N; i++) { L[i] = gL[i] * 0.95 + gR[i] * 0.16 + lead[i] * 0.62 + rep[i] * 0.6 + vio[0][i] * 0.78 + vio[1][i] * 0.85 + pno[0][i] + bat[0][i] + vL[i] * 0.42; R[i] = gL[i] * 0.16 + gR[i] * 0.95 + lead[i] * 0.72 + rep[i] * 0.35 + vio[0][i] * 0.66 + vio[1][i] * 0.5 + pno[1][i] + bat[1][i] + vR[i] * 0.42; }
  filtro(L, 'hp', 32); filtro(R, 'hp', 32); master(L, R, suave ? -17 : -14.5);
  for (let i = 0, f = SR * 1.6; i < f; i++) { const g = i / f; L[N - 1 - i] *= g; R[N - 1 - i] *= g; }
  const enc = await createMp3Encoder(); enc.configure({ sampleRate: SR, channels: 2, bitrate: 128 });
  const trozos = []; for (let i = 0; i < N; i += SR) trozos.push(Buffer.from(enc.encode([L.subarray(i, Math.min(N, i + SR)), R.subarray(i, Math.min(N, i + SR))]))); trozos.push(Buffer.from(enc.finalize())); fs.writeFileSync(`${out}/${S.id}.mp3`, Buffer.concat(trozos));
  if (process.env.WAV) { fs.writeFileSync(`${out}/${S.id}.f32`, Buffer.concat([Buffer.from(L.buffer), Buffer.from(R.buffer)])); for (const [n, x] of [['gui', gL], ['lead', lead], ['vio', vio[0]], ['pno', pno[0]], ['bat', bat[0]]]) fs.writeFileSync(`${out}/${S.id}.${n}.f32`, Buffer.from(x.buffer)); }
  console.log(JSON.stringify({ id: S.id, dura: +(N / SR).toFixed(1), lufs: +sonoridad(L, R).toFixed(1), pico: +dB(L.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toFixed(1), rms: +dB(rms(L)).toFixed(1) }));
}
