import { defineConfig } from 'vite';

// Relative base, so the built site works from any folder or sub-path.
export default defineConfig({
  base: './',
  server: { port: 5180, host: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
});
