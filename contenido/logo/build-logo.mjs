// Animaciones del logotipo de Recepzia para el final de los reels.
// Genera tres propuestas (proyectos HyperFrames) a partir de brand/logos:
//   1-notificacion: el punto dorado llega como un aviso y «arrastra» la palabra.
//   2-tecleado:     «Recepzia» se escribe como un mensaje y el punto lo envía.
//   3-campana:      la campana de recepción suena y se convierte en el punto.
//   node contenido/logo/build-logo.mjs
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BRAND = resolve(AQUI, "../../brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const DUR = 4.2;

// Glifos del logotipo: 8 letras y el punto, cada uno en su grupo para animarlo.
const svg = readFileSync(join(BRAND, "logos/wordmark-crema.svg"), "utf8");
const paths = [...svg.matchAll(/<path [^>]*\/>/g)].map((m) => m[0]);
if (paths.length !== 9) throw new Error(`Esperaba 9 glifos en el logotipo y hay ${paths.length}`);
const ESC = 0.2066, X0 = 110, Y0 = 806; // 4162 unidades → 860 px de ancho, centrado
const glifos = paths.map((p, k) => `<g id="g${k}" class="glifo">${p}</g>`).join("");
const campana = readFileSync(join(BRAND, "logos/logo-bell.svg"), "utf8")
  .replace(/<\?xml[^>]*>|<title[^>]*>.*?<\/title>|<!--.*?-->/gs, "")
  .replace(/<svg[^>]*>/, "").replace("</svg>", "")
  .replaceAll("#16324F", "#F5EDDD");

const tokens = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
const f = tokens.font;
const CSS = `
@font-face { font-family: "${f.body.familia}"; src: url("assets/${f.body.archivo}") format("woff2"); font-weight: ${f.body.pesos}; }
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1920px; overflow:hidden; background:#16324F; }
#root { position:relative; width:1080px; height:1920px; overflow:hidden; background:radial-gradient(120% 70% at 50% 46%, #1d3d60 0%, #16324F 55%, #0F2233 100%); }
#lienzo { position:absolute; inset:0; }
.url { position:absolute; left:0; right:0; top:1090px; text-align:center; font:600 46px "${f.body.familia}"; color:#ECE1CB; letter-spacing:.02em; opacity:0; }
`;

// Posición del punto (glifo 8) en el lienzo, calculada al cargar.
const PUNTO = `const pb = document.getElementById("g8").getBBox();
      const P = { x: ${X0} + (pb.x + pb.width / 2) * ${ESC}, y: ${Y0} + (pb.y + pb.height / 2) * ${ESC}, r: pb.width * ${ESC} / 2 };`;

const variantes = {
  "1-notificacion": {
    extra: `<circle id="onda1" cx="0" cy="0" r="40" fill="none" stroke="#E3B23E" stroke-width="6" opacity="0"/>
            <circle id="onda2" cx="0" cy="0" r="40" fill="none" stroke="#E3B23E" stroke-width="4" opacity="0"/>
            <clipPath id="revela"><rect id="cortina" x="-60" y="-300" width="0" height="1500"/></clipPath>`,
    clip: true,
    sfx: [["ping", 0.52, 0.5], ["whoosh-short", 1.15, 0.35], ["pop", 2.05, 0.35]],
    js: `${PUNTO}
      const dx = 540 - P.x;  // el punto empieza en el centro de la pantalla
      tl.set("#letras", { attr: { "clip-path": "url(#revela)" } }, 0);
      tl.set("#g8", { x: dx / ${ESC}, y: -1400 / ${ESC}, scale: 2.4, transformOrigin: "50% 50%" }, 0);
      tl.to("#g8", { y: 0, duration: 0.55, ease: "bounce.out" }, 0.05);
      tl.set(["#onda1", "#onda2"], { attr: { cx: 540, cy: P.y } }, 0);
      tl.fromTo("#onda1", { attr: { r: P.r * 2.4 }, opacity: 0.9 }, { attr: { r: 260 }, opacity: 0, duration: 0.8, ease: "power2.out", immediateRender: false }, 0.52);
      tl.fromTo("#onda2", { attr: { r: P.r * 2.4 }, opacity: 0.7 }, { attr: { r: 200 }, opacity: 0, duration: 0.8, ease: "power2.out", immediateRender: false }, 0.72);
      tl.to("#g8", { scale: 2.9, duration: 0.12, yoyo: true, repeat: 1, ease: "power1.out" }, 0.86);
      tl.to("#g8", { x: 0, scale: 1, duration: 0.85, ease: "power4.inOut" }, 1.15);
      tl.to("#cortina", { attr: { width: 4300 }, duration: 0.85, ease: "power4.inOut" }, 1.15);
      ${"[0,1,2,3,4,5,6,7]"}.forEach((k) => tl.fromTo("#g" + k, { y: 120 / ${ESC} }, { y: 0, duration: 0.6, ease: "power3.out", immediateRender: false }, 1.2 + k * 0.055));
      tl.to("#g8", { scale: 1.45, duration: 0.14, yoyo: true, repeat: 1, ease: "power2.out" }, 2.05);
      tl.to(".url", { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, 2.35);`,
  },
  "2-tecleado": {
    extra: `<g id="burbuja" opacity="0"><rect x="420" y="840" width="240" height="120" rx="60" fill="#F5EDDD"/>
            ${[0, 1, 2].map((k) => `<circle class="pto" cx="${490 + k * 50}" cy="900" r="13" fill="#16324F"/>`).join("")}</g>
            <rect id="cursor" x="0" y="0" width="12" height="150" rx="4" fill="#E3B23E" opacity="0"/>`,
    sfx: [["typing", 0.95, 0.45], ["pop", 2.05, 0.45], ["sparkle", 2.1, 0.25]],
    js: `${PUNTO}
      // Burbuja de «escribiendo…»
      tl.fromTo("#burbuja", { opacity: 0, scale: 0.6, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)", immediateRender: false }, 0.1);
      document.querySelectorAll("#burbuja .pto").forEach((p, k) => tl.to(p, { y: -16, duration: 0.18, yoyo: true, repeat: 3, ease: "sine.inOut" }, 0.25 + k * 0.1));
      tl.to("#burbuja", { opacity: 0, scale: 0.6, duration: 0.2 }, 0.85);
      // Letras una a una, con el cursor detrás
      const g = [0,1,2,3,4,5,6,7].map((k) => document.getElementById("g" + k).getBBox());
      tl.set(".glifo", { opacity: 0 }, 0);
      tl.set("#cursor", { opacity: 1, attr: { x: ${X0} + g[0].x * ${ESC}, y: ${Y0} + 40 } }, 0.9);
      g.forEach((b, k) => {
        const t = 0.95 + k * 0.12;
        tl.set("#g" + k, { opacity: 1 }, t);
        tl.set("#cursor", { attr: { x: ${X0} + (b.x + b.width) * ${ESC} + 10 } }, t);
      });
      tl.to("#cursor", { opacity: 0, duration: 0.08, yoyo: true, repeat: 3 }, 1.92);
      tl.set("#cursor", { opacity: 0 }, 2.05);
      // El punto «envía» el mensaje
      tl.fromTo("#g8", { opacity: 0, scale: 0, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1.7, duration: 0.18, ease: "power2.out", immediateRender: false }, 2.05);
      tl.to("#g8", { scale: 1, duration: 0.4, ease: "elastic.out(1, 0.4)" }, 2.23);
      tl.to("#letras", { scale: 1.03, transformOrigin: "50% 50%", duration: 0.12, yoyo: true, repeat: 1 }, 2.05);
      tl.to(".url", { opacity: 1, duration: 0.5, ease: "power2.out" }, 2.45);`,
  },
  "3-campana": {
    extra: `<g id="campana"><g transform="translate(300 560) scale(2)">${campana}</g></g>
            <g id="ondas" opacity="0"><path id="o1" d="M380 560 Q540 470 700 560" fill="none" stroke="#E3B23E" stroke-width="8" stroke-linecap="round"/>
            <path id="o2" d="M330 520 Q540 400 750 520" fill="none" stroke="#E3B23E" stroke-width="6" stroke-linecap="round"/></g>`,
    sfx: [["chime", 0.42, 0.55], ["whoosh-short", 1.3, 0.3], ["pop", 1.92, 0.3]],
    js: `${PUNTO}
      tl.set(".glifo", { opacity: 0 }, 0);
      tl.fromTo("#campana", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out", immediateRender: false }, 0);
      // Pulsar el timbre: baja el pomo, la cúpula vibra, salen ondas
      const pomo = document.querySelectorAll("#campana rect");
      tl.to([pomo[0], pomo[1]], { y: 9, duration: 0.07, yoyo: true, repeat: 1 }, 0.38);
      tl.to("#campana path", { rotation: 5, transformOrigin: "50% 100%", duration: 0.06, yoyo: true, repeat: 7, ease: "sine.inOut" }, 0.42);
      tl.fromTo("#ondas", { opacity: 1, scale: 0.8, transformOrigin: "50% 100%" }, { opacity: 0, scale: 1.5, duration: 0.8, ease: "power2.out", immediateRender: false }, 0.45);
      // La campana se encoge hasta ser el punto del logotipo
      const cb = document.getElementById("campana").getBBox();
      tl.to("#campana", { x: P.x - (cb.x + cb.width / 2), y: P.y - (cb.y + cb.height / 2), scale: (P.r * 2.4) / cb.width, transformOrigin: "50% 50%", duration: 0.65, ease: "power3.inOut" }, 1.3);
      tl.to("#campana", { opacity: 0, duration: 0.12 }, 1.86);
      tl.set("#g8", { opacity: 1 }, 1.88);
      tl.fromTo("#g8", { scale: 1.6, transformOrigin: "50% 50%" }, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.45)", immediateRender: false }, 1.9);
      [0,1,2,3,4,5,6,7].forEach((k) => tl.fromTo("#g" + k, { opacity: 0, y: 140 / ${ESC} }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", immediateRender: false }, 1.55 + k * 0.045));
      tl.to(".url", { opacity: 1, duration: 0.5, ease: "power2.out" }, 2.4);`,
  },
};

for (const [nombre, v] of Object.entries(variantes)) {
  const out = join(AQUI, nombre, "proyecto");
  mkdirSync(join(out, "assets/fonts"), { recursive: true });
  mkdirSync(join(out, "assets/sfx"), { recursive: true });
  for (const fu of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", fu), join(out, "assets/fonts", fu));
  let pista = 10;
  const audios = v.sfx.map(([s, t, vol]) => {
    copyFileSync(join(SFX, `${s}.mp3`), join(out, `assets/sfx/${s}.mp3`));
    return `<audio id="a${pista}" src="assets/sfx/${s}.mp3" data-start="${t}" data-duration="${Math.min(1.8, DUR - t).toFixed(2)}" data-track-index="${pista++}" data-volume="${vol}"></audio>`;
  }).join("\n      ");
  const html = `<!doctype html>
<html lang="es" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>${CSS}</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${DUR}" data-width="1080" data-height="1920">
      <svg id="lienzo" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
        <defs>${v.clip ? v.extra.match(/<clipPath[\s\S]*?<\/clipPath>/)[0] : ""}</defs>
        ${v.extra.replace(/<clipPath[\s\S]*?<\/clipPath>/, "")}
        <g id="logo" transform="translate(${X0} ${Y0}) scale(${ESC})"><g id="letras">${glifos.replace(/<g id="g8"[\s\S]*$/, "")}</g>${glifos.match(/<g id="g8"[\s\S]*$/)[0]}</g>
      </svg>
      <div class="url">recepzia.com</div>
      ${audios}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      ${v.js}
      tl.set({}, {}, ${DUR});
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
