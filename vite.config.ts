import { defineConfig } from 'vite';
import { backupPlugin } from './vite.backup';

export default defineConfig({
  base: './',
  plugins: [backupPlugin()],
  server: { watch: { ignored: ['**/partida/**'] } },
  // Phaser carga las imágenes por URL: no incrustar las pequeñas en el código.
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 },
});
