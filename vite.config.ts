import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// Se publica como sitio de proyecto de GitHub Pages: kevingarzon.com/bettertogether/
// Al migrar a dominio propio, cambiar base a '/'.
export default defineConfig({
  root: 'apps/web',
  // El .env vive en la raíz del repo (no en apps/web). Solo las variables VITE_* llegan al navegador.
  envDir: fileURLToPath(new URL('.', import.meta.url)),
  base: '/bettertogether/',
  publicDir: 'public',
  plugins: [react()],
  resolve: {
    alias: {
      '@core': fileURLToPath(new URL('./libs/core', import.meta.url)),
      '@ui': fileURLToPath(new URL('./libs/ui', import.meta.url)),
    },
  },
  server: { fs: { allow: ['..', '../..'] } },
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    // Three.js se carga aparte con import() dinámico (ver components/Orbita.tsx).
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Three.js aparte: el núcleo (lo usa la órbita de Inicio) y los extras del laboratorio 3D (cargador glTF,
        // meshopt, controles), para que la órbita no baje lo que solo usa #/lab-3d.
        manualChunks: (id: string) => id.includes('/node_modules/three/build/') ? 'three'
          : id.includes('/node_modules/three/examples/') ? 'three-extras' : undefined,
      },
    },
  },
});
