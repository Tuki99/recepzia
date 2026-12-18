// Genera brand/tokens.css a partir de brand/tokens.json (fuente única de la marca).
//   node brand/generar-css.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const t = JSON.parse(readFileSync(join(dir, "tokens.json"), "utf8"));

export function tokensCss(tokens, fontBase = "") {
  const f = tokens.font;
  const lines = [
    "/* Generado desde brand/tokens.json: no editar a mano. */",
    `@font-face { font-family: "${f.display.familia}"; src: url("${fontBase}${f.display.archivo}") format("woff2"); font-weight: ${f.display.pesos};${f.display.anchuras ? ` font-stretch: ${f.display.anchuras};` : ""} font-display: swap; }`,
    `@font-face { font-family: "${f.body.familia}"; src: url("${fontBase}${f.body.archivo}") format("woff2"); font-weight: ${f.body.pesos}; font-display: swap; }`,
    ":root {",
    ...Object.entries(tokens.color).map(([k, v]) => `  --${k}: ${v};`),
    `  --font-display: "${f.display.familia}", sans-serif;`,
    ...(f.display.anchura ? [`  --font-display-stretch: ${f.display.anchura};`, `  --font-display-weight: ${f.display.peso};`, `  --font-display-tracking: ${f.display.interletrado};`] : []),
    `  --font-body: "${f.body.familia}", sans-serif;`,
    "}",
  ];
  return lines.join("\n") + "\n";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(dir, "tokens.css"), tokensCss(t));
  console.log("brand/tokens.css generado");
}
