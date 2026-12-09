import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages project site builds set VITE_BASE=/vibeville-remake-Ember-1.1/
  base: process.env.VITE_BASE ?? '/',
  server: { host: '0.0.0.0', port: 5288 },
});
