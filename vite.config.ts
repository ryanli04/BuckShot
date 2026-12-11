import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the build works at any GitHub Pages subpath (/<repo>/).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', chunkSizeWarningLimit: 1200 },
  // Loopback only: binding all interfaces triggers the Windows Firewall prompt.
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
