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

## Versión anterior

La web tal como está publicada (22/11/2026) se conserva en la rama `archive/web-produccion-2026-11` y el rediseño en `archive/web-rediseno-2026-12`, las dos en GitHub. La web tiene su propio repositorio en `~/recepzia-web`, con la etiqueta `web-produccion-2026-11-22`.

## Publicación

Solo con el OK de Alberto. Antes, hay que hacer una copia de `/srv/tenants/recepzia` y luego `rsync -a --delete dist/ /srv/tenants/recepzia/`. Caddy (`ruby-edge`, `edge/Caddyfile`) sirve los archivos estáticos sin necesidad de reiniciar.
