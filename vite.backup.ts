import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { BACKUP_URL } from './src/core/backup';

const MAX_BYTES = 1_000_000;
const levels = (b: any): number =>
  Object.values(b?.save?.characters ?? {}).reduce((sum: number, c: any) => sum + (Number(c?.level) || 0), 0);

/** Guarda la partida en `partida/guardado.json`. Si el progreso baja, conserva antes la copia anterior. */
export function backupPlugin(): Plugin {
  let queue: Promise<unknown> = Promise.resolve();
  return {
    name: 'copia-de-partida',
    apply: 'serve',
    configureServer(server) {
      const dir = join(server.config.root, 'partida'), file = join(dir, 'guardado.json');
      const store = async (body: string) => {
        const next = JSON.parse(body);
        if (!next?.save?.characters) throw new Error('Guardado no válido');
        await mkdir(dir, { recursive: true });
        const old = await readFile(file, 'utf8').then(JSON.parse, () => null);
        if (old && old.savedAt > next.savedAt) return;
        if (old && levels(old) > levels(next)) await copyFile(file, join(dir, `anterior-${Date.now()}.json`));
        // Escribir aparte y renombrar evita un archivo a medias si se corta.
        await writeFile(`${file}.tmp`, JSON.stringify(next, null, 2));
        await rename(`${file}.tmp`, file);
      };
      server.middlewares.use(BACKUP_URL, async (req, res) => {
        const end = (code: number, text = '') => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(text); };
        if (req.method === 'GET') return end(200, await readFile(file, 'utf8').catch(() => 'null'));
        // Exigir JSON impide que otra página web escriba aquí.
        if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json')) return end(405);
        let body = '';
        req.setEncoding('utf8');
        for await (const part of req) if ((body += part).length > MAX_BYTES) return end(413);
        const job = queue.then(() => store(body));
        queue = job.catch(() => {});
        return job.then(() => end(204), (e) => { server.config.logger.error(`No se pudo guardar la partida: ${e}`); end(400); });
      });
    },
  };
}
