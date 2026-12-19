import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const SITE = 'https://recepzia.com';

// Fecha del último commit que tocó la página (lastmod real, no la de compilación).
function lastmodFor(url) {
  const path = new URL(url).pathname.replace(/\/$/, '') || '/index';
  const file = `src/pages${path}.astro`;
  if (!existsSync(file)) return undefined;
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cI', '--', file], { encoding: 'utf8' }).trim();
    return d || undefined;
  } catch {
    return undefined;
  }
}

// recepzia.com: web estática. Caddy sirve /ruta -> ruta.html (try_files),
// por eso se genera en formato «file» y sin barra final.
export default defineConfig({
  site: SITE,
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  server: { port: 8099, host: '127.0.0.1' },
  preview: { port: 8099, host: '127.0.0.1' },
  devToolbar: { enabled: false },
  // Los logotipos y tokens salen de ../brand (fuente única de marca)
  vite: { server: { fs: { allow: ['..'] } } },
  integrations: [
    sitemap({
      // Fuera del sitemap: la 404 y las redirecciones del contador de WhatsApp (/wa/<clave>).
      filter: (page) => !/\/404$/.test(page) && !/\/wa\//.test(page),
      serialize(item) {
        // La portada con barra final, como su canonical
        if (item.url === SITE || item.url === `${SITE}/`) item.url = `${SITE}/`;
        const lm = lastmodFor(item.url);
        if (lm) item.lastmod = lm;
        return item;
      },
    }),
  ],
});
