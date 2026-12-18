import { defineConfig } from 'astro/config';

// recepzia.com: web estática. Caddy sirve /ruta -> ruta.html (try_files),
// por eso se genera en formato «file» y sin barra final.
export default defineConfig({
  site: 'https://recepzia.com',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  server: { port: 8099, host: '127.0.0.1' },
  preview: { port: 8099, host: '127.0.0.1' },
  devToolbar: { enabled: false },
});
