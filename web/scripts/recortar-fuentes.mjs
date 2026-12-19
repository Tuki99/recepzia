#!/usr/bin/env node
// Recorta las fuentes variables de la web a latín y a los ejes que se usan (peso por encima del pliegue).
// Originales: web/fuentes/originales/*.woff2 (no se sirven). Salida: web/public/fonts/*.woff2.
// Necesita subset-font (harfbuzz), que NO es dependencia del proyecto. Uso:
//   mkdir -p /tmp/wf-subset && (cd /tmp/wf-subset && npm init -y && npm i subset-font@2)
//   NODE_PATH=/tmp/wf-subset/node_modules node scripts/recortar-fuentes.mjs
// Si cambian los pesos o anchos que usa el CSS, ajusta EJES y vuelve a ejecutar.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(process.env.NODE_PATH ? `${process.env.NODE_PATH}/` : import.meta.url);
const subsetFont = require('subset-font');

// Rangos: U+0020-00FF, U+2013-2026, U+20AC, U+2018-201E, U+2022 (los mismos que unicode-range en el CSS).
const rangos = [[0x20, 0xff], [0x2013, 0x2026], [0x20ac, 0x20ac], [0x2018, 0x201e], [0x2022, 0x2022]];
// La flecha U+2192 (→) NO está en ninguna de las tres fuentes originales (comprobado con fontkit, dic-2026):
// añadirla al recorte no sirve. Donde haga falta una flecha, usa el icono `der` de components/final/Icono.astro.
let texto = '';
for (const [a, b] of rangos) for (let c = a; c <= b; c++) texto += String.fromCodePoint(c);

const EJES = {
  // Títulos: Archivo ancha, siempre 800; anchos de 100 % a 125 % (la marca usa 118 %).
  'archivo-var': { wght: 800, wdth: { min: 100, max: 125 } },
  // Acentos en cursiva: 500 (titulares) y 600 (nombres de las stories).
  'fraunces-italic-var': { wght: { min: 500, max: 600 } },
  // Cuerpo: de 400 a 800.
  'hanken-grotesk-var': { wght: { min: 400, max: 800 } },
};

for (const [nombre, variationAxes] of Object.entries(EJES)) {
  const orig = readFileSync(`fuentes/originales/${nombre}.woff2`);
  const out = await subsetFont(orig, texto, { targetFormat: 'woff2', variationAxes });
  writeFileSync(`public/fonts/${nombre}.woff2`, out);
  console.log(`${nombre}: ${(orig.length / 1024).toFixed(1)} kB -> ${(out.length / 1024).toFixed(1)} kB`);
}
