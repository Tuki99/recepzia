#!/usr/bin/env node
// Genera las reglas de Caddy del contador de WhatsApp (/wa/<clave> -> wa.me) a partir de dist/wa/*.html.
// Uso (después de `npm run build`): node scripts/caddy-wa.mjs [--comentado]
// La salida se pega en edge/Caddyfile, dentro del bloque recepzia.com, antes de try_files.
// Con --comentado sale con «# » delante de cada línea (sin aplicar hasta publicar).
import { readdirSync, readFileSync } from 'node:fs';

const comentado = process.argv.includes('--comentado');
const dir = 'dist/wa';
const lineas = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.html')).sort()) {
  const clave = f.replace(/\.html$/, '');
  const h = readFileSync(`${dir}/${f}`, 'utf8');
  const url = (h.match(/http-equiv="refresh" content="0; url=([^"]+)"/) || [])[1];
  if (!url) throw new Error(`Sin meta refresh en ${f}`);
  const destino = url.replace(/&amp;/g, '&');
  lineas.push(`redir /wa/${clave} "${destino}" 302`);
}
const salida = [
  '# Contador de WhatsApp sin cookies: cada clic en /wa/<clave> queda en access-recepzia.log',
  '# y redirige a wa.me con el mensaje (302, sin caché). Generado con web/scripts/caddy-wa.mjs.',
  '# ?utm_source=… se acepta: la redirección lo ignora y el registro lo guarda.',
  ...lineas,
];
console.log(salida.map((l) => (comentado && !l.startsWith('#') ? `# ${l}` : l)).join('\n'));
