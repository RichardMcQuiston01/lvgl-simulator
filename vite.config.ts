import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('./playground', import.meta.url)),
  resolve: {
    alias: {
      '@lvgl-simulator': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./playground/index.html', import.meta.url)),
        gallery: fileURLToPath(new URL('./playground/gallery.html', import.meta.url)),
      },
    },
  },
});
