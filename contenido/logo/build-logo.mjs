// Animaciones del logotipo de Recepzia para el final de los reels (v2).
// Todas parten de la idea que eligió Alberto: el logotipo «se escribe» como un mensaje.
//   2-tecleado:      la propuesta original (burbuja «escribiendo…», letras y punto).
//   4-autocorrector: se escribe «Recepción», el corrector propone «Recepzia», se
//                    borra «ción», entra «zia» con la «ia» en oro y el botón de
//                    enviar vuela hasta ser el punto.
//   5-avalancha:     una avalancha de mensajes sin contestar; se congela, cae, los tres
//                    puntos de «escribiendo…» se funden en una gota dorada que recorre
//                    la palabra escribiéndola y aterriza como el punto.
//   6-respuesta:     «¿Hay alguien?» a las 21:47; la respuesta crece hasta ser una
//                    burbuja gigante en la que se escribe el logotipo; doble check
//                    leído en oro y la burbuja se disuelve.
//   node contenido/logo/build-logo.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BRAND = resolve(AQUI, "../../brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Glifos del logotipo: 8 letras y el punto, cada uno en su grupo para animarlo.
const svg = readFileSync(join(BRAND, "logos/wordmark-crema.svg"), "utf8");
const paths = [...svg.matchAll(/<path [^>]*\/>/g)].map((m) => m[0]);
if (paths.length !== 9) throw new Error(`Esperaba 9 glifos en el logotipo y hay ${paths.length}`);
const ESC = 0.2066, X0 = 110, Y0 = 806; // 4162 unidades → 860 px de ancho, centrado
const glifos = paths.map((p, k) => `${k === 6 ? `<g id="ia">` : ""}<g id="g${k}" class="glifo">${p.replace("<path ", `<path id="p${k}" `)}</g>${k === 7 ? "</g>" : ""}`).join("");
// Copia de un glifo en otra posición (en unidades del logotipo).
const copia = (k, x, id) => paths[k].replace(/translate\([^ ]+ /, `translate(${x} `).replace("<path ", `<path id="${id}" `);
const recorte = `<clipPath id="clLetras">${paths.map((p) => p.replace(/ fill="[^"]*"/, "")).join("")}</clipPath>
  <linearGradient id="gBrillo" x1="0" y1="0" x2="1" y2="0" gradientTransform="rotate(18 .5 .5)"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="11" result="b"/><feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10"/></filter>`;

const tokens = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
const f = tokens.font;
const CSS = `
@font-face { font-family: "${f.body.familia}"; src: url("assets/${f.body.archivo}") format("woff2"); font-weight: ${f.body.pesos}; }
@font-face { font-family: "${f.display.familia}"; src: url("assets/${f.display.archivo}") format("woff2"); font-weight: ${f.display.pesos}; }
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1920px; overflow:hidden; background:#16324F; }
#root { position:relative; width:1080px; height:1920px; overflow:hidden; background:radial-gradient(120% 70% at 50% 46%, #1d3d60 0%, #16324F 55%, #0F2233 100%); font-family:"${f.body.familia}"; }
#lienzo { position:absolute; inset:0; }
.url { position:absolute; left:0; right:0; top:1090px; text-align:center; font:600 46px "${f.body.familia}"; color:#ECE1CB; letter-spacing:.02em; opacity:0; }
`;

// Preludio común en la página: cajas de los glifos en píxeles, el punto y utilidades.
const PRELUDIO = `
      const ESC = ${ESC}, X0 = ${X0}, Y0 = ${Y0};
      const G = []; for (let k = 0; k < 9; k++) { const b = document.getElementById("g" + k).getBBox(); G.push({ x: X0 + b.x * ESC, y: Y0 + b.y * ESC, w: b.width * ESC, h: b.height * ESC }); }
      const P = { x: G[8].x + G[8].w / 2, y: G[8].y + G[8].h / 2, r: G[8].w / 2 };
      const pop = (k, t) => tl.fromTo("#g" + k, { opacity: 0, y: 70 / ESC, scale: 0.4, transformOrigin: "50% 100%" }, { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: "back.out(2.4)", immediateRender: false }, t);
      const brillo = (t) => tl.fromTo("#brillo", { attr: { x: -1600 } }, { attr: { x: 4700 }, duration: 0.75, ease: "power2.inOut", immediateRender: false }, t);
      const url = (t) => tl.fromTo(".url", { opacity: 0, y: 24, scale: 1.25 }, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: "power3.out", immediateRender: false }, t);`;

const variantes = {
  "2-tecleado": {
    dur: 4.2,
    extra: `<g id="burbuja" opacity="0"><rect x="420" y="840" width="240" height="120" rx="60" fill="#F5EDDD"/>
            ${[0, 1, 2].map((k) => `<circle class="pto" cx="${490 + k * 50}" cy="900" r="13" fill="#16324F"/>`).join("")}</g>
            <rect id="cursor" x="0" y="0" width="12" height="150" rx="4" fill="#E3B23E" opacity="0"/>`,
    sfx: [["typing", 0.95, 0.45], ["pop", 2.05, 0.45], ["sparkle", 2.1, 0.25]],
    js: `
      tl.fromTo("#burbuja", { opacity: 0, scale: 0.6, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)", immediateRender: false }, 0.1);
      document.querySelectorAll("#burbuja .pto").forEach((p, k) => tl.to(p, { y: -16, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }, 0.25 + k * 0.1));
      tl.to("#burbuja", { opacity: 0, scale: 0.6, duration: 0.2 }, 0.85);
      tl.set(".glifo", { opacity: 0 }, 0);
      tl.set("#cursor", { opacity: 1, attr: { x: G[0].x, y: Y0 + 40 } }, 0.9);
      for (let k = 0; k < 8; k++) { const t = 0.95 + k * 0.12; tl.set("#g" + k, { opacity: 1 }, t); tl.set("#cursor", { attr: { x: G[k].x + G[k].w + 10 } }, t); }
      tl.to("#cursor", { opacity: 0, duration: 0.08, yoyo: true, repeat: 3 }, 1.92);
      tl.set("#cursor", { opacity: 0 }, 2.05);
      tl.fromTo("#g8", { opacity: 0, scale: 0, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1.7, duration: 0.18, ease: "power2.out", immediateRender: false }, 2.05);
      tl.to("#g8", { scale: 1, duration: 0.4, ease: "elastic.out(1, 0.4)" }, 2.23);
      tl.to("#letras", { scale: 1.03, transformOrigin: "50% 50%", duration: 0.12, yoyo: true, repeat: 1 }, 2.05);
      url(2.45);`,
  },

  "4-autocorrector": {
    dur: 5.2,
    css: `#sug { position:absolute; left:60px; right:60px; top:600px; height:120px; display:flex; align-items:center; justify-content:space-between; background:rgba(15,34,51,.75); border:2px solid rgba(236,225,203,.18); border-radius:36px; padding:0 18px; opacity:0; }
      #sug .chip { position:relative; flex:1; text-align:center; font:600 40px "${f.body.familia}"; color:#ECE1CB; padding:22px 0; border-radius:26px; }
      #sug .sep { width:2px; height:56px; background:rgba(236,225,203,.25); }
      #sug .chip.buena { font-weight:800; color:#FCF8F0; }
      #sug .fondoChip { position:absolute; inset:0; border-radius:26px; background:#E3B23E; opacity:0; }
      #sug .chip span { position:relative; }
      #marcador { position:absolute; left:110px; top:880px; font:500 64px "${f.body.familia}"; color:#ECE1CB; opacity:0; }`,
    fondo: `<div id="sug"><div class="chip">Recepción</div><div class="sep"></div><div class="chip buena" id="chipB"><div class="fondoChip" id="fondoChip"></div><span id="chipTxt">Recepzia</span></div><div class="sep"></div><div class="chip">Recepcionista</div></div><div id="marcador">Escribe un mensaje…</div>`,
    extraLogo: `<g id="xc">${copia(2, 2692, "xcp")}</g><g id="xi">${copia(6, 3219, "xip")}</g>
            <text id="xo" x="3441" y="739" font-family="${f.display.familia}" font-weight="800" font-size="1000" letter-spacing="-35" fill="#F5EDDD" opacity="0">ó</text>
            <text id="xn" x="3968" y="739" font-family="${f.display.familia}" font-weight="800" font-size="1000" letter-spacing="-35" fill="#F5EDDD" opacity="0">n</text>`,
    extra: `<rect id="linea" x="80" y="1046" width="920" height="6" rx="3" fill="#ECE1CB" opacity=".5"/>
            <rect id="cursor" x="110" y="820" width="12" height="170" rx="5" fill="#E3B23E"/>
            <circle id="onda" cx="540" cy="660" r="20" fill="#FCF8F0" opacity="0"/>
            <g id="chispas">${Array.from({ length: 10 }, (_, k) => `<path class="chispa" d="M0 -18 L5 -5 L18 0 L5 5 L0 18 L-5 5 L-18 0 L-5 -5Z" fill="${k % 3 ? "#E3B23E" : "#FCF8F0"}" opacity="0"/>`).join("")}</g>
            <g id="envio" opacity="0"><circle cx="0" cy="0" r="58" fill="#E3B23E"/><path d="M-20 0 H18 M4 -16 L20 0 L4 16" fill="none" stroke="#0F2233" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    sfx: [["typing", 0.55, 0.4], ["click-soft", 1.75, 0.6], ["key-press", 1.85, 0.4], ["typing", 2.1, 0.3], ["sparkle", 2.35, 0.35], ["whoosh-short", 2.85, 0.35], ["pop", 3.25, 0.5], ["sparkle", 3.45, 0.18]],
    js: `
      const extra = ["#xc", "#xi", "#xo", "#xn"];
      const xs = extra.map((s) => { const b = document.querySelector(s).getBBox(); return X0 + (b.x + b.width) * ESC; });
      tl.set([".glifo", ...extra], { opacity: 0 }, 0);
      // Campo de texto
      tl.fromTo("#linea", { scaleX: 0, transformOrigin: "50% 50%" }, { scaleX: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 0);
      tl.fromTo("#marcador", { opacity: 0, x: -20 }, { opacity: 0.5, x: 0, duration: 0.3, immediateRender: false }, 0.1);
      tl.to("#cursor", { opacity: 0, duration: 0.1, yoyo: true, repeat: 3, ease: "steps(1)" }, 0.05);
      tl.set("#marcador", { opacity: 0 }, 0.55);
      // «Recep» + «ción»
      for (let k = 0; k < 5; k++) { const t = 0.55 + k * 0.1; pop(k, t); tl.set("#cursor", { attr: { x: G[k].x + G[k].w + 12 } }, t); }
      extra.forEach((s, j) => { const t = 1.05 + j * 0.08; tl.fromTo(s, { opacity: 0, y: 70 / ESC }, { opacity: 1, y: 0, duration: 0.25, ease: "back.out(2.4)", immediateRender: false }, t); tl.set("#cursor", { attr: { x: xs[j] + 12 } }, t); });
      // El corrector propone «Recepzia»
      tl.fromTo("#sug", { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 0.35, ease: "power3.out", immediateRender: false }, 1.4);
      tl.set("#onda", { attr: { cx: 540, cy: 660 } }, 0);
      tl.fromTo("#onda", { attr: { r: 20 }, opacity: 0.55 }, { attr: { r: 170 }, opacity: 0, duration: 0.45, ease: "power2.out", immediateRender: false }, 1.75);
      tl.fromTo("#fondoChip", { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)", immediateRender: false }, 1.75);
      tl.to("#chipTxt", { color: "#0F2233", duration: 0.15 }, 1.75);
      tl.to("#chipB", { scale: 0.94, duration: 0.08, yoyo: true, repeat: 1 }, 1.75);
      // Borra «ción» (de atrás adelante) y escribe «zia»
      [3, 2, 1, 0].forEach((j, n) => { const t = 1.85 + n * 0.06; tl.set(extra[j], { opacity: 0 }, t); tl.set("#cursor", { attr: { x: (j ? xs[j - 1] : G[4].x + G[4].w) + 12 } }, t); });
      tl.to("#sug", { opacity: 0, y: -40, duration: 0.3, ease: "power2.in" }, 2.05);
      [5, 6, 7].forEach((k, n) => { const t = 2.12 + n * 0.08; pop(k, t); tl.set("#cursor", { attr: { x: G[k].x + G[k].w + 12 } }, t); });
      tl.set(["#p6", "#p7"], { attr: { fill: "#E3B23E" } }, 2.19);
      // Chispas alrededor de la «ia»
      const cx = (G[6].x + G[7].x + G[7].w) / 2, cy = G[7].y + G[7].h / 2;
      document.querySelectorAll(".chispa").forEach((c, k) => {
        const a = (k / 10) * Math.PI * 2 + 0.3, d = 150 + (k % 3) * 60;
        tl.fromTo(c, { x: cx, y: cy, scale: 0.2, rotation: 0, opacity: 1 }, { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.8, scale: 1 + (k % 2) * 0.6, rotation: 180, opacity: 0, duration: 0.7, ease: "power3.out", immediateRender: false }, 2.35 + (k % 4) * 0.02);
      });
      // Botón de enviar → el punto
      tl.set("#envio", { x: 960, y: 1130, scale: 0 }, 0);
      tl.to("#envio", { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2.5)" }, 2.5);
      tl.to("#envio", { scale: 0.82, duration: 0.08, yoyo: true, repeat: 1 }, 2.75);
      tl.to("#envio", { x: P.x, duration: 0.4, ease: "power2.in" }, 2.85);
      tl.to("#envio", { y: P.y, duration: 0.4, ease: "back.in(3)" }, 2.85);
      tl.to("#envio", { scale: (P.r * 1.05) / 58, duration: 0.4, ease: "power2.in" }, 2.85);
      tl.set("#envio", { opacity: 0 }, 3.25);
      tl.fromTo("#g8", { opacity: 0, scaleX: 1.6, scaleY: 0.6, transformOrigin: "50% 100%" }, { opacity: 1, scaleX: 1, scaleY: 1, duration: 0.5, ease: "elastic.out(1, 0.35)", immediateRender: false }, 3.25);
      tl.to("#letras", { x: -8 / ESC, duration: 0.06, yoyo: true, repeat: 1 }, 3.25);
      tl.to("#cursor", { opacity: 0, duration: 0.1 }, 2.85);
      tl.to("#linea", { scaleX: 0, opacity: 0, duration: 0.45, ease: "power3.in" }, 2.95);
      // La «ia» vuelve a crema, brillo y web
      __FINAL__`,
  },

  "5-avalancha": {
    dur: 5.0,
    css: `#hilo { position:absolute; left:70px; right:70px; top:0; height:1920px; } #col { position:absolute; left:0; right:0; top:0; }
      .msg { position:absolute; left:0; max-width:820px; background:#FCF8F0; color:#0F2233; border-radius:36px 36px 36px 10px; padding:24px 32px; font:500 40px/1.2 "${f.body.familia}"; white-space:nowrap; box-shadow:0 16px 40px rgba(0,0,0,.35); opacity:0; transform-origin:0% 100%; }
      #insignia { position:absolute; left:0; right:0; margin:0 auto; width:max-content; top:250px; white-space:nowrap; background:#E3B23E; color:#0F2233; border-radius:999px; padding:16px 34px; font:800 38px "${f.display.familia}"; opacity:0; font-variant-numeric:tabular-nums; }
      #escribe { position:absolute; left:400px; top:830px; width:280px; height:140px; border-radius:70px; background:#FCF8F0; opacity:0; }`,
    fondo: `<div id="hilo"><div id="col">${[
      "¿Tenéis hueco hoy?", "¿A qué hora abrís?", "¿Cuánto cuesta la barba?", "¿Puedo ir a las 6?", "¿Me cambias la cita?", "¿Abrís el sábado?",
      "¿Hacéis degradado?", "Hola??", "¿Sigue libre lo de mañana?", "¿Me guardas hueco?", "¿Contestáis por aquí?", "¿Hay alguien?",
    ].map((m, k) => `<div class="msg" id="m${k}" style="top:${1380 + k * 150}px">${esc(m)}</div>`).join("")}</div></div>
      <div id="insignia"><span id="nsin">0</span> sin contestar</div><div id="escribe"></div>`,
    extra: `<g id="gotas" filter="url(#goo)" opacity="0">${[0, 1, 2].map((k) => `<circle class="gt" cx="${470 + k * 70}" cy="900" r="22" fill="#16324F"/>`).join("")}</g>
            <circle id="gota" cx="0" cy="0" r="40" fill="#E3B23E" opacity="0"/>
            <circle id="aro" cx="0" cy="0" r="40" fill="none" stroke="#E3B23E" stroke-width="5" opacity="0"/>`,
    sfx: [["ping", 0.12, 0.35], ["ping", 0.42, 0.3], ["notification", 0.75, 0.3], ["ping", 1.0, 0.25], ["typing", 1.1, 0.18], ["whoosh", 1.55, 0.35], ["pop", 2.55, 0.4], ["whoosh-short", 2.7, 0.3], ["typing", 2.95, 0.4], ["pop", 3.52, 0.55], ["sparkle", 3.7, 0.2]],
    js: `
      tl.set(".glifo", { opacity: 0 }, 0);
      // Avalancha: cada vez más rápido; la columna sube
      const ints = [0.3, 0.27, 0.23, 0.19, 0.16, 0.13, 0.11, 0.1, 0.09, 0.08, 0.07];
      let t = 0.1;
      for (let k = 0; k < 12; k++) {
        tl.fromTo("#m" + k, { opacity: 0, scale: 0.5, x: -40 }, { opacity: 1, scale: 1, x: 0, duration: 0.22, ease: "back.out(2)", immediateRender: false }, t);
        tl.to("#col", { y: -k * 150, duration: Math.min(0.22, ints[k] || 0.1), ease: "power2.out" }, t);
        t += ints[k] || 0;
      }
      tl.fromTo("#insignia", { opacity: 0, y: -30 }, { opacity: 1, y: 0, duration: 0.3, immediateRender: false }, 0.1);
      (function () { const o = { v: 0 }; tl.fromTo(o, { v: 0 }, { v: 12, duration: t - 0.1, ease: "power1.in", immediateRender: false, onUpdate: () => { document.getElementById("nsin").textContent = Math.round(o.v); } }, 0.1); })();
      tl.to("#col", { filter: "blur(3px)", duration: 0.5 }, 0.9); tl.set("#col", { filter: "none" }, 1.55);
      // Se congela y todo cae
      for (let k = 0; k < 12; k++) tl.to("#m" + k, { y: 1300 + (k % 4) * 120, rotation: [-18, 24, -32, 12, 28, -22][k % 6], opacity: 0, duration: 0.55, ease: "power2.in" }, 1.55 + ((k * 7) % 12) * 0.018);
      tl.to("#insignia", { y: -80, opacity: 0, duration: 0.3, ease: "power2.in" }, 1.55);
      // Escribiendo… y los tres puntos se funden en una gota de oro
      tl.fromTo("#escribe", { opacity: 0, scale: 0.4, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2.2)", immediateRender: false }, 1.8);
      tl.fromTo("#gotas", { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, 1.85);
      document.querySelectorAll(".gt").forEach((c, k) => { tl.to(c, { y: -22, duration: 0.15, yoyo: true, repeat: 3, ease: "sine.inOut" }, 1.95 + k * 0.08); tl.to(c, { attr: { cx: 540, r: 34 }, fill: "#E3B23E", duration: 0.35, ease: "power3.in" }, 2.25); });
      tl.to("#escribe", { scale: 1.25, opacity: 0, duration: 0.3, ease: "power2.in" }, 2.25);
      tl.set("#gotas", { opacity: 0 }, 2.6);
      // La gota salta al principio de la palabra y la recorre escribiéndola
      const x0 = G[0].x - 60, rG = P.r * 1.35;
      tl.set("#gota", { x: 540, y: 900, opacity: 1, attr: { r: 40 }, transformOrigin: "50% 50%" }, 2.6);
      tl.to("#gota", { scaleX: 1.5, scaleY: 0.6, duration: 0.1 }, 2.6);
      tl.to("#gota", { x: x0, duration: 0.35, ease: "power2.inOut" }, 2.7);
      tl.to("#gota", { y: P.y - 260, duration: 0.17, ease: "power2.out" }, 2.7);
      tl.to("#gota", { y: P.y, duration: 0.18, ease: "power2.in" }, 2.87);
      tl.to("#gota", { scaleX: 1, scaleY: 1, attr: { r: rG }, duration: 0.2 }, 2.7);
      const tA = 3.05, tB = 3.52;
      tl.to("#gota", { x: P.x, duration: tB - tA, ease: "none" }, tA);
      for (let k = 0; k < 8; k++) pop(k, tA + (tB - tA) * ((G[k].x + G[k].w * 0.3 - x0) / (P.x - x0)));
      tl.to("#gota", { attr: { r: P.r }, scaleX: 1.6, scaleY: 0.55, duration: 0.08 }, tB);
      tl.set("#gota", { opacity: 0 }, tB + 0.08);
      tl.fromTo("#g8", { opacity: 0, scaleX: 1.6, scaleY: 0.55, transformOrigin: "50% 100%" }, { opacity: 1, scaleX: 1, scaleY: 1, duration: 0.55, ease: "elastic.out(1, 0.3)", immediateRender: false }, tB + 0.08);
      tl.set("#aro", { x: P.x, y: P.y }, 0);
      tl.fromTo("#aro", { attr: { r: P.r }, opacity: 0.9 }, { attr: { r: 150 }, opacity: 0, duration: 0.6, ease: "power2.out", immediateRender: false }, tB + 0.05);
      brillo(3.75);
      url(3.85);`,
  },

  "6-respuesta": {
    dur: 5.0,
    css: `#hora { position:absolute; left:0; right:0; top:540px; text-align:center; font:600 32px "${f.body.familia}"; color:#ECE1CB; opacity:0; }
      #pregunta { position:absolute; left:80px; top:620px; background:#FCF8F0; color:#0F2233; border-radius:40px 40px 40px 12px; padding:26px 36px; font:500 46px "${f.body.familia}"; opacity:0; transform-origin:0% 100%; }
      #resp { position:absolute; left:60px; top:735px; width:200px; height:110px; border-radius:56px 56px 14px 56px; background:#2C5378; box-shadow:0 30px 80px rgba(0,0,0,.4); opacity:0; }
      #checks { position:absolute; left:820px; top:1035px; display:flex; align-items:center; gap:10px; font:600 28px "${f.body.familia}"; color:#ECE1CB; opacity:0; }`,
    fondo: `<div id="hora">Hoy · 21:47</div><div id="pregunta">¿Hay alguien?</div><div id="resp"></div>
      <div id="checks"><span>21:47</span><svg width="62" height="34" viewBox="0 0 62 34"><path id="chk" d="M3 18 l10 10 L33 6 M25 24 l4 4 L52 6" fill="none" stroke="#ECE1CB" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>`,
    extra: `<g id="pts">${[0, 1, 2].map((k) => `<circle class="pt" cx="${878 + k * 42}" cy="855" r="11" fill="#FCF8F0"/>`).join("")}</g>
            <rect id="cursor" x="110" y="820" width="12" height="170" rx="5" fill="#E3B23E" opacity="0"/>`,
    sfx: [["notification", 0.2, 0.4], ["typing", 1.55, 0.4], ["whoosh-short", 1.3, 0.3], ["pop", 2.4, 0.45], ["chime", 2.85, 0.4], ["whoosh", 3.1, 0.25], ["sparkle", 3.45, 0.2]],
    js: `
      tl.set(".glifo", { opacity: 0 }, 0);
      tl.fromTo("#hora", { opacity: 0 }, { opacity: 0.7, duration: 0.3, immediateRender: false }, 0.05);
      tl.fromTo("#pregunta", { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2.2)", immediateRender: false }, 0.2);
      // La respuesta empieza pequeña, con «escribiendo…»
      tl.set("#resp", { x: 760, y: 65 }, 0);
      tl.fromTo("#resp", { opacity: 0, scale: 0.4, transformOrigin: "100% 100%" }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)", immediateRender: false }, 0.7);
      tl.fromTo("#pts", { opacity: 0 }, { opacity: 1, duration: 0.1, immediateRender: false }, 0.75);
      document.querySelectorAll(".pt").forEach((c, k) => tl.to(c, { y: -14, duration: 0.14, yoyo: true, repeat: 3, ease: "sine.inOut" }, 0.8 + k * 0.08));
      tl.to("#pts", { opacity: 0, duration: 0.12 }, 1.3);
      // …y crece hasta ser una burbuja gigante
      tl.to("#resp", { x: 0, y: 0, width: 960, height: 370, borderRadius: "70px 70px 18px 70px", duration: 0.45, ease: "expo.inOut" }, 1.3);
      tl.to("#pregunta", { y: -60, scale: 0.9, opacity: 0.6, duration: 0.45 }, 1.3);
      tl.set("#cursor", { opacity: 1, attr: { x: G[0].x } }, 1.5);
      for (let k = 0; k < 8; k++) { const t = 1.55 + k * 0.1; pop(k, t); tl.set("#cursor", { attr: { x: G[k].x + G[k].w + 12 } }, t); }
      tl.to("#cursor", { opacity: 0, duration: 0.06, yoyo: true, repeat: 3, ease: "steps(1)" }, 2.35);
      tl.set("#cursor", { opacity: 0 }, 2.4);
      tl.fromTo("#g8", { opacity: 0, scale: 0, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1.8, duration: 0.16, ease: "power2.out", immediateRender: false }, 2.4);
      tl.to("#g8", { scale: 1, duration: 0.45, ease: "elastic.out(1, 0.4)" }, 2.56);
      // Doble check: enviado y leído (en oro)
      tl.fromTo("#checks", { opacity: 0, x: 20 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, 2.55);
      tl.to("#chk", { attr: { stroke: "#E3B23E" }, duration: 0.15 }, 2.85);
      tl.to("#checks", { scale: 1.25, duration: 0.12, yoyo: true, repeat: 1, transformOrigin: "100% 50%" }, 2.85);
      // La conversación se disuelve y queda el logotipo
      tl.to("#pregunta", { y: -400, opacity: 0, duration: 0.4, ease: "power2.in" }, 3.1);
      tl.to("#hora", { opacity: 0, duration: 0.3 }, 3.1);
      tl.to("#resp", { scale: 1.12, opacity: 0, duration: 0.5, ease: "power2.in", transformOrigin: "50% 50%" }, 3.15);
      tl.to("#checks", { opacity: 0, y: 20, duration: 0.3 }, 3.15);
      tl.fromTo("#letras", { scale: 1 }, { scale: 1.04, duration: 0.25, yoyo: true, repeat: 1, transformOrigin: "50% 50%", immediateRender: false }, 3.15);
      brillo(3.4);
      url(3.6);`,
  },
};

// Final de la «ia» del autocorrector: la original y tres versiones en bloque para elegir.
const IA = `<clipPath id="clIA">${[6, 7].map((k) => paths[k].replace(/ fill="[^"]*"/, "")).join("")}</clipPath>
            <g clip-path="url(#clIA)"><rect id="pinta" x="3150" y="-40" width="0" height="900" fill="#F5EDDD" opacity="0"/><rect id="filo" x="3100" y="-40" width="90" height="900" fill="#FFFFFF" opacity="0"/></g>`;
const FINALES = {
  "4-autocorrector": { dur: 5.2, sfx: [], js: `tl.to(["#p6", "#p7"], { attr: { fill: "#F5EDDD" }, duration: 0.5 }, 3.7);
      brillo(3.45);
      url(3.75);` },
  "4a-volteo": { dur: 5.6, sfx: [["whoosh-short", 3.6, 0.25], ["click-soft", 3.78, 0.5]], js: `
      // Las dos letras giran como una tarjeta: oro por delante, crema por detrás
      tl.to("#ia", { scaleY: 0, skewX: 10, transformOrigin: "50% 55%", duration: 0.17, ease: "power2.in" }, 3.6);
      tl.set(["#p6", "#p7"], { attr: { fill: "#F5EDDD" } }, 3.77);
      tl.fromTo("#ia", { scaleY: 0, skewX: -10 }, { scaleY: 1, skewX: 0, duration: 0.5, ease: "back.out(2.6)", immediateRender: false }, 3.77);
      tl.to("#letras", { x: 5 / ESC, duration: 0.05, yoyo: true, repeat: 1 }, 3.85);
      brillo(4.2);
      url(4.35);` },
  "4b-encaje": { dur: 5.6, sfx: [["whoosh-short", 3.6, 0.3], ["impact-bass-1", 4.3, 0.3], ["click-soft", 4.3, 0.45]], js: `
      // El bloque «ia» salta, da una vuelta completa y encaja de un golpe
      tl.to("#ia", { y: -190 / ESC, duration: 0.26, ease: "power2.out" }, 3.6);
      tl.to("#ia", { rotation: 360, transformOrigin: "50% 50%", duration: 0.55, ease: "power2.inOut" }, 3.66);
      tl.to(["#p6", "#p7"], { attr: { fill: "#F5EDDD" }, duration: 0.3 }, 3.85);
      tl.to("#ia", { y: 0, duration: 0.2, ease: "power3.in" }, 4.1);
      tl.to("#ia", { scaleY: 0.84, scaleX: 1.07, transformOrigin: "50% 100%", duration: 0.07, yoyo: true, repeat: 1, ease: "power2.out" }, 4.3);
      for (let k = 5; k >= 0; k--) tl.to("#g" + k, { y: 16 / ESC, duration: 0.07, yoyo: true, repeat: 1, ease: "power2.out" }, 4.31 + (5 - k) * 0.035);
      tl.to("#g8", { y: -50 / ESC, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.out" }, 4.32);
      brillo(4.55);
      url(4.6);` },
  "4c-barrido": { dur: 5.6, extraLogo: IA, sfx: [["sparkle", 3.6, 0.3]], js: `
      // Una franja de luz recorre la «ia» y la va pintando de crema
      tl.set(["#pinta", "#filo"], { opacity: 1 }, 3.6);
      tl.fromTo("#pinta", { attr: { width: 0 } }, { attr: { width: 820 }, duration: 0.6, ease: "power2.inOut", immediateRender: false }, 3.6);
      tl.fromTo("#filo", { attr: { x: 3060 } }, { attr: { x: 3970 }, duration: 0.6, ease: "power2.inOut", immediateRender: false }, 3.6);
      tl.set(["#p6", "#p7"], { attr: { fill: "#F5EDDD" } }, 4.2);
      tl.set(["#pinta", "#filo"], { opacity: 0 }, 4.22);
      tl.to("#ia", { scale: 1.05, transformOrigin: "50% 100%", duration: 0.12, yoyo: true, repeat: 1 }, 4.15);
      brillo(4.4);
      url(4.45);` },
};
const base = variantes["4-autocorrector"];
for (const [k, v] of Object.entries(FINALES)) variantes[k] = { ...base, dur: v.dur, sfx: [...base.sfx.filter(([s, t]) => !(s === "sparkle" && t > 3)), ...v.sfx], extraLogo: (base.extraLogo || "") + (v.extraLogo || ""), js: base.js.replace("__FINAL__", v.js) };
const solo = process.argv[2];
for (const [nombre, v] of Object.entries(variantes)) {
  if (solo && !nombre.startsWith(solo)) continue;
  const out = join(AQUI, nombre, "proyecto");
  mkdirSync(join(out, "assets/fonts"), { recursive: true });
  mkdirSync(join(out, "assets/sfx"), { recursive: true });
  for (const fu of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", fu), join(out, "assets/fonts", fu));
  let pista = 10;
  const audios = v.sfx.map(([s, t, vol]) => {
    copyFileSync(join(SFX, `${s}.mp3`), join(out, `assets/sfx/${s}.mp3`));
    return `<audio id="a${pista}" src="assets/sfx/${s}.mp3" data-start="${t}" data-duration="${Math.min(1.8, v.dur - t).toFixed(2)}" data-track-index="${pista++}" data-volume="${vol}"></audio>`;
  }).join("\n      ");
  const html = `<!doctype html>
<html lang="es" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>${CSS}${v.css || ""}</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${v.dur}" data-width="1080" data-height="1920">
      <div id="seguro" style="position:absolute;inset:0;transform:translateX(-40px) scale(.84);transform-origin:540px 960px"><!-- fuera de los botones de Reels (derecha 140 px) -->
      ${v.fondo || ""}
      <svg id="lienzo" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
        <defs>${recorte}</defs>
        <g id="logo" transform="translate(${X0} ${Y0}) scale(${ESC})"><g id="letras">${glifos.replace(/<g id="g8"[\s\S]*$/, "")}${v.extraLogo || ""}</g>${glifos.match(/<g id="g8"[\s\S]*$/)[0]}
          <rect id="brillo" x="-1600" y="-80" width="700" height="1100" fill="url(#gBrillo)" clip-path="url(#clLetras)"/></g>
        ${v.extra || ""}
      </svg>
      <div class="url">recepzia.com</div>
      </div>
      ${audios}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      ${PRELUDIO}
      ${v.js}
      tl.set({}, {}, ${v.dur});
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`;
  writeFileSync(join(out, "index.html"), html);
  writeFileSync(join(out, "meta.json"), JSON.stringify({ id: `logo-${nombre}`, name: `logo-${nombre}` }, null, 2));
  writeFileSync(join(out, "hyperframes.json"), JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { assets: "assets" } }, null, 2));
  console.log("Generado:", out);
}
