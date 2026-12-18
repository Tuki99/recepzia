# Web pública recepzia.com (Astro)

Código fuente de https://recepzia.com. El proyecto Astro original se perdió. Esta versión se reconstruyó el 18/12/2026 a partir del HTML publicado, tomando la rama `rediseno-2026-12` de `~/recepzia-web`, que tiene los textos ya corregidos.

## Uso

```bash
cd web
npm ci
npm run dev        # vista previa en http://127.0.0.1:8099 (desde el PC: ssh -L 8099:127.0.0.1:8099 …)
npm run build      # genera dist/ (/precios -> dist/precios.html)
npm run preview    # sirve dist/ en el puerto 8099
```

## Estructura

- `src/layouts/Base.astro`: el `<head>` (SEO, Open Graph, JSON-LD), la cabecera, el pie y la barra fija del móvil.
- `src/components/`: `Header`, `Footer` y `StickyCta`.
- `src/pages/`: una página por URL. Las páginas importadas aún llevan el HTML original (con sus atributos `data-astro-cid-*`) y sus estilos en `<style is:global>`. Se irán convirtiendo en componentes durante el rediseño.
- `src/styles/legacy/`: el CSS de Astro original. `src/styles/marca.css` es la capa de marca del rediseño.
- `public/`: fuentes, logotipos, `robots.txt`, `llms.txt`, el archivo de verificación de Google y la clave de IndexNow.
- `scripts/`: `importar.py` y `componentes.py` (los que hicieron la importación, de un solo uso) y `paridad.py` (compara el resultado con la web publicada).

## SEO

- `src/lib/seo.ts` define el grafo JSON-LD común (Organization, WebSite y SoftwareApplication con `@id`). Cada página añade lo suyo (Service, FAQPage, Article…), y las organizaciones «Recepzia» repetidas se sustituyen por la referencia `@id`.
- El sitemap lo genera `@astrojs/sitemap`. El `lastmod` es la fecha del último commit de cada página y el 404 no se incluye.
- `npm run check` revisa `dist/`: títulos de 65 caracteres como máximo, descripciones de 160 como máximo y sin duplicados, canonical, un solo H1, JSON-LD válido, enlaces internos y sitemap. `npm run check:publicar` además falla si quedan marcas `rz-pendiente`.
- Los logotipos se importan de `../brand/logos` (fuente única de marca) y salen con hash en `/_astro/`, así que la caché inmutable no sirve versiones viejas. Lo que está en `public/assets/` se cachea un día (ver `edge/Caddyfile`).
- Después de publicar: `node scripts/indexnow.mjs`.

## Versión anterior

La web tal como está publicada (22/11/2026) se conserva en la rama `archive/web-produccion-2026-11` y el rediseño en `archive/web-rediseno-2026-12`, las dos en GitHub. La web tiene su propio repositorio en `~/recepzia-web`, con la etiqueta `web-produccion-2026-11-22`.

## Publicación

Solo con el OK de Alberto:

1. `npm run build && npm run check:publicar`.
2. Copia de `/srv/tenants/recepzia` y después `rsync -a --delete dist/ /srv/tenants/recepzia/`.
3. Si ha cambiado `edge/Caddyfile`: ojo, el contenedor `ruby-edge` monta el Caddyfile como archivo suelto y **hoy ve otro inodo distinto del archivo del host**, así que editar el del host no le llega. Sin reiniciar:
   - `cat edge/Caddyfile > /srv/tenants/ruby/edge/Caddyfile` (para que el host quede igual);
   - `docker exec -i ruby-edge sh -c 'cat > /tmp/Caddyfile' < edge/Caddyfile`;
   - `docker exec ruby-edge caddy reload --config /tmp/Caddyfile --adapter caddyfile`.

   Arreglo definitivo, en una ventana de mantenimiento y con OK: recrear `ruby-edge` montando el **directorio** `edge/` en `/etc/caddy`.
4. `node scripts/indexnow.mjs`.
