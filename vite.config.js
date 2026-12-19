import { defineConfig } from 'vite';
import { createLocalApiPlugin } from './server/core/viteDevPlugin.js';

export default defineConfig({
  plugins: [createLocalApiPlugin()],
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
  },
  server: {
    port: 5173,
    open: false,
  },
});
