#!/usr/bin/env node
// Comprobaciones de SEO y enlaces sobre dist/ (después de `npm run build`).
// Uso: node scripts/comprobar.mjs [--publicar]
//   --publicar: además falla si quedan marcas de borrador (rz-pendiente).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = 'dist';
const publicar = process.argv.includes('--publicar');
const errores = [];
const avisos = [];

function* html(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) yield* html(p);
    else if (f.endsWith('.html') && !f.startsWith('google')) yield p;
  }
}
const un = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const get = (h, re) => (h.match(re) || [])[1];

function existe(href) {
  const path = decodeURI(href.split(/[?#]/)[0]);
  if (path === '/' ) return true;
  const base = join(DIST, path);
  return [base, `${base}.html`, join(base, 'index.html')].some((p) => existsSync(p) && statSync(p).isFile());
}

const titulos = new Map();
const descs = new Map();
let paginas = 0;
for (const file of html(DIST)) {
  paginas++;
  const rel = '/' + relative(DIST, file).replace(/\\/g, '/').replace(/(index)?\.html$/, '');
  const url = rel === '/' ? '/' : rel.replace(/\/$/, '');
  const h = readFileSync(file, 'utf8');
  const e = (m) => errores.push(`${url}: ${m}`);
  const a = (m) => avisos.push(`${url}: ${m}`);
  const robots = get(h, /<meta name="robots" content="([^"]*)"/) || '';
  const noindex = robots.includes('noindex');

  const title = un(get(h, /<title>([^<]*)<\/title>/) || '');
  if (!title) e('sin <title>');
  else if (title.length > 65) a(`título de ${title.length} caracteres (>65): «${title}»`);
  const desc = un(get(h, /<meta name="description" content="([^"]*)"/) || '');
  if (!desc) e('sin meta description');
  else if (desc.length > 160) a(`description de ${desc.length} caracteres (>160)`);
  if (!noindex) {
    if (titulos.has(title)) e(`título repetido con ${titulos.get(title)}`);
    titulos.set(title, url);
    if (descs.has(desc)) e(`description repetida con ${descs.get(desc)}`);
    descs.set(desc, url);
  }
  const canonical = get(h, /<link rel="canonical" href="([^"]*)"/);
  if (noindex && canonical) e('página noindex con canonical');
  if (!noindex) {
    const esperado = `https://recepzia.com${url}`;
    if (canonical !== esperado) e(`canonical «${canonical}» ≠ «${esperado}»`);
  }
  const h1 = (h.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) e(`${h1} etiquetas <h1>`);
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch (err) { e(`JSON-LD inválido: ${err.message}`); }
  }
  for (const m of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) e(`<img> sin alt: ${m[0].slice(0, 80)}`);
  for (const m of h.matchAll(/href="(\/[^"]*)"/g)) {
    const href = m[1];
    if (href.startsWith('//')) continue;
    if (!existe(href)) e(`enlace roto ${href}`);
    if (/\.html($|[?#])/.test(href)) a(`enlace con .html: ${href}`);
  }
  const pend = (h.match(/rz-pendiente/g) || []).length;
  if (pend) (publicar ? e : a)(`${pend} marcas de borrador (rz-pendiente)`);
}

for (const f of ['sitemap-index.xml', 'robots.txt']) if (!existsSync(join(DIST, f))) errores.push(`falta ${f}`);
const sm = existsSync(join(DIST, 'sitemap-0.xml')) ? readFileSync(join(DIST, 'sitemap-0.xml'), 'utf8') : '';
for (const loc of sm.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const path = new URL(loc[1]).pathname;
  if (!existe(path)) errores.push(`sitemap: ${loc[1]} no existe en dist`);
}

console.log(`${paginas} páginas revisadas`);
for (const x of avisos) console.log(`AVISO  ${x}`);
for (const x of errores) console.log(`ERROR  ${x}`);
console.log(`${errores.length} errores, ${avisos.length} avisos`);
process.exit(errores.length ? 1 : 0);
