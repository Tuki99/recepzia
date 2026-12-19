#!/usr/bin/env node
// Instancias estáticas (TTF) de las fuentes de la marca para las imágenes al compartir (og:image),
// que se generan en la build con sharp (src/pages/og/[clave].png.ts). Pango/sharp no lee woff2 ni
// fija ejes variables, así que se fijan aquí: Archivo 800 al 118 %, Fraunces cursiva 500, Hanken 700.
// Necesita subset-font (como recortar-fuentes.mjs). Uso:
//   NODE_PATH=/tmp/wf-subset/node_modules node scripts/fuentes-og.mjs
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/` : import.meta.url);
const subsetFont = require('subset-font');
const rangos = [[0x20, 0xff], [0x2013, 0x2026], [0x20ac, 0x20ac], [0x2018, 0x201e], [0x2022, 0x2022]];
let texto = '';
for (const [a, b] of rangos) for (let c = a; c <= b; c++) texto += String.fromCodePoint(c);
const SALIDAS = [
  ['archivo-var', 'archivo-800.ttf', { wght: 800, wdth: 118 }],
  ['fraunces-italic-var', 'fraunces-italic-500.ttf', { wght: 500, opsz: 72 }],
  ['hanken-grotesk-var', 'hanken-700.ttf', { wght: 700 }],
];
for (const [orig, dest, ejes] of SALIDAS) {
  const buf = readFileSync(`fuentes/originales/${orig}.woff2`);
  let out;
  try { out = await subsetFont(buf, texto, { targetFormat: 'truetype', variationAxes: ejes }); }
  catch { const { opsz, ...resto } = ejes; out = await subsetFont(buf, texto, { targetFormat: 'truetype', variationAxes: resto }); }
  writeFileSync(`fuentes/og/${dest}`, out);
  console.log(`${dest}: ${(out.length / 1024).toFixed(1)} kB`);
}
