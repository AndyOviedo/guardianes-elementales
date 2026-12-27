import type { Store } from './save';

/** Copia de la partida en `partida/guardado.json`. La escribe el servidor de `npm run dev` (vite.backup.ts). */
export const BACKUP_URL = '/__partida';

export interface Backup { savedAt: number; save: unknown }

const STAMP = ':fecha';

/** La copia del archivo si es más reciente que la del navegador, o si el navegador no tiene ninguna válida. */
export function newerBackup(local: Store, key: string, file: Backup | null): string | undefined {
  if (!file || typeof file !== 'object' || !file.save || typeof file.save !== 'object') return undefined;
  let mine: string | null = null, stamp = 0;
  try {
    mine = local.getItem(key);
    stamp = Number(local.getItem(key + STAMP)) || 0;
    if (mine) JSON.parse(mine);
  } catch { mine = null; }
  return !mine || (Number(file.savedAt) || 0) > stamp ? JSON.stringify(file.save) : undefined;
}

/** Guarda en el navegador y manda una copia al archivo. Lee la más reciente de las dos. */
export function withBackup(local: Store, file: Backup | null, send: (b: Backup) => void): Store {
  return {
    getItem: (k) => newerBackup(local, k, file) ?? local.getItem(k),
    setItem: (k, v) => {
      const savedAt = Date.now();
      // El archivo va primero: debe quedar aunque el navegador no deje guardar.
      send({ savedAt, save: JSON.parse(v) });
      local.setItem(k, v);
      local.setItem(k + STAMP, String(savedAt));
    },
  };
}
