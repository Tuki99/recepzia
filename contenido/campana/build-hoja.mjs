// Hoja de personaje de la campana: un vídeo corto con todos sus estados, para aprobar
// su personalidad antes de meterla en los reels. Usa el mismo módulo que el motor.
//   node contenido/campana/build-hoja.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "../motor/campana.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BRAND = resolve(AQUI, "../../brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const r2 = (n) => Math.round(n * 1000) / 1000;
const DUR = 17;
const tokens = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
const f = tokens.font;

// Rótulos: [inicio, texto]
const rotulos = [
  [0.0, "Aparece"], [1.7, "En reposo: respira"], [2.6, "Suena: llega un mensaje"], [4.2, "Brilla: está contestando"],
  [6.2, "Duerme: el negocio ha cerrado"], [8.4, "Se despierta: entra un mensaje de noche"], [10.0, "Vive arriba a la izquierda"],
  [10.9, "De ella salen las tarjetas"], [13.0, "Y vuelven a ella"], [14.3, "Firma final"],
];
const L = [], S = [], st = {};
const A = (hacer, t, extra = {}) => { const r = C.accion({ hacer, ...extra }, r2(t), st); L.push(...r.L); S.push(...r.S); };

L.push(...C.inicio(DUR, false));
// Demostración en grande, en el centro
L.push(`tl.set(["#cb-pos", "#cbl-pos"], { x: ${540 - 120 * 2.6}, y: 620, scale: 2.6 }, 0);`);
A("campana-aparece", 0.1);
A("campana-suena", 2.7);
A("campana-suena", 3.25, { vol: 0.3 });
A("campana-brilla", 4.3, { duracion: 1.8 });
// El entorno se apaga mientras duerme
L.push(`tl.to("#noche", { opacity: 1, duration: 1.0, ease: "power1.inOut" }, 6.7); tl.to("#noche", { opacity: 0, duration: 0.25 }, 8.5);`);
A("campana-duerme", 6.3, { ciclos: 1 });
A("campana-despierta", 8.5);
A("campana-casa", 10.0);
// Tarjetas que salen de ella
L.push(...C.sacar("#noti", 11.0, S));
L.push(...C.sacar("#agenda", 11.8, S));
L.push(...C.suena(12.25, S, 0.3));
L.push(...C.recoger(["#agenda", "#noti"], 13.1, S));
// Firma: la campana sobre el logotipo, suena cuando aterriza el punto
L.push(`tl.fromTo("#marca", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", immediateRender: false }, 14.5);`);
L.push(`tl.fromTo("#marca .punto", { opacity: 0, scale: 0, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.45, ease: "elastic.out(1, 0.35)", immediateRender: false }, 15.1);`);
A("campana-firma", 14.4, { escala: 1.6, y: 470, suenaEn: 0.7 });
L.push(`tl.fromTo(".url", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, immediateRender: false }, 15.5);`);
// Rótulos
rotulos.forEach(([t, _], k) => {
  const fin = rotulos[k + 1]?.[0] ?? DUR;
  L.push(`tl.fromTo("#r${k}", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.25, immediateRender: false }, ${t}); tl.to("#r${k}", { opacity: 0, duration: 0.2 }, ${r2(fin - 0.2)});`);
});

const out = join(AQUI, "hoja", "proyecto");
for (const d of ["assets/fonts", "assets/sfx"]) mkdirSync(join(out, d), { recursive: true });
for (const fu of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", fu), join(out, "assets/fonts", fu));
// Logotipo sin el punto (el punto se anima aparte, redondo)
const wm = readFileSync(join(BRAND, "logos/wordmark-crema.svg"), "utf8");
const glifos = [...wm.matchAll(/<path [^>]*\/>/g)].map((m) => m[0]);
const marca = `<svg id="marca" viewBox="0 0 4162 907" width="860" height="187" xmlns="http://www.w3.org/2000/svg" style="position:absolute;left:110px;top:806px;opacity:0">${glifos.slice(0, 8).join("")}<g class="punto">${glifos[8]}</g></svg>`;
let pista = 10;
const audios = S.map((s) => {
  const propio = resolve(AQUI, "../sonidos", `${s.sfx}.mp3`);
  copyFileSync(existsSync(propio) ? propio : join(SFX, `${s.sfx}.mp3`), join(out, `assets/sfx/${s.sfx}.mp3`));
  return `<audio id="a${pista}" src="assets/sfx/${s.sfx}.mp3" data-start="${s.t}" data-duration="${Math.min(1.6, DUR - s.t).toFixed(2)}" data-track-index="${pista++}" data-volume="${s.vol}"></audio>`;
}).join("\n      ");

const html = `<!doctype html>
<html lang="es" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
@font-face { font-family: "${f.body.familia}"; src: url("assets/${f.body.archivo}") format("woff2"); font-weight: ${f.body.pesos}; }
@font-face { font-family: "${f.display.familia}"; src: url("assets/${f.display.archivo}") format("woff2"); font-weight: ${f.display.pesos}; }
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1920px; overflow:hidden; background:#16324F; }
#root { position:relative; width:1080px; height:1920px; overflow:hidden; background:radial-gradient(120% 70% at 50% 40%, #1d3d60 0%, #16324F 55%, #0F2233 100%); font-family:"${f.body.familia}"; }
#noche { position:absolute; inset:0; z-index:2; background:radial-gradient(90% 60% at 50% 40%, rgba(4,10,18,.35), rgba(4,10,18,.75)); opacity:0; }
.rot { z-index:4; position:absolute; left:80px; right:80px; top:1380px; text-align:center; font:800 58px/1.15 "${f.display.familia}"; color:#FCF8F0; letter-spacing:-.02em; opacity:0; }
.rot b { color:#E3B23E; font-weight:800; }
#noti { position:absolute; left:90px; right:90px; top:620px; background:rgba(252,248,240,.97); border-radius:40px; padding:28px 34px; box-shadow:0 30px 90px rgba(0,0,0,.5); opacity:0; }
#noti .app { font:700 26px "${f.body.familia}"; color:#2C5378; text-transform:uppercase; letter-spacing:.06em; }
#noti .de { font:800 40px "${f.display.familia}"; color:#0F2233; margin-top:8px; }
#noti .txt { font:500 36px/1.3 "${f.body.familia}"; color:#0F2233; margin-top:4px; }
#agenda { position:absolute; left:250px; right:250px; top:900px; background:#FCF8F0; border-radius:36px; padding:26px 30px; box-shadow:0 30px 90px rgba(0,0,0,.5); opacity:0; font:600 30px "${f.body.familia}"; color:#5A6674; }
#agenda .h { display:flex; gap:18px; padding:14px 16px; border-radius:18px; margin-top:10px; background:#ECE1CB; }
#agenda .h b { color:#16324F; font-family:"${f.display.familia}"; }
#agenda .h.si { background:#E3B23E; color:#0F2233; }
.url { position:absolute; left:0; right:0; top:1090px; text-align:center; font:600 46px "${f.body.familia}"; color:#ECE1CB; opacity:0; }
${C.css}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="1080" data-height="1920">
      <div id="noche"></div>
      <div id="noti"><div class="app">WhatsApp · ahora</div><div class="de">Marcos</div><div class="txt">¡Buenas! ¿Tenéis hueco mañana por la tarde?</div></div>
      <div id="agenda"><div class="h"><b>16:00</b>Sergio · Corte</div><div class="h si"><b>17:00</b>Marcos · Corte</div><div class="h"><b>18:30</b>Libre</div></div>
      ${marca}
      <div class="url">recepzia.com</div>
      ${rotulos.map(([, t], k) => `<div class="rot" id="r${k}">${t.replace(/^([^:]+):/, "<b>$1:</b>")}</div>`).join("")}
      ${C.svg(BRAND)}
      ${audios}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      ${C.preludio}
      ${L.join("\n      ")}
      tl.set({}, {}, ${DUR});
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`;
writeFileSync(join(out, "index.html"), html);
writeFileSync(join(out, "meta.json"), JSON.stringify({ id: "campana-hoja", name: "campana-hoja" }, null, 2));
writeFileSync(join(out, "hyperframes.json"), JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { assets: "assets" } }, null, 2));
console.log("Generado:", out);
