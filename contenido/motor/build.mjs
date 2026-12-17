// Orquestador de reels de Recepzia: guion.json → proyecto HyperFrames con los
// tiempos calculados por reglas (reglas.mjs) → listo para `hyperframes check` y render.
//
//   node contenido/motor/build.mjs contenido/reels/<reel>
//
// Entrada (carpeta del reel):
//   guion.json            escenas (ver contenido/README.md)
//   voz.(mp3|m4a|wav)     opcional: locución de Alberto
//   voz.json              opcional: palabras con tiempos [{word|text, start, end}] (Whisper)
//   musica.(mp3|m4a)      opcional: música libre de derechos
//   media/                opcional: imágenes (Google Flow) y clips
// Salida: <reel>/proyecto/ (index.html, assets/, meta.json…) y <reel>/TIEMPOS.md
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname, basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { R, lectura, palabras, MINIMO } from "./reglas.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const BRAND = join(RAIZ, "brand");
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// *texto* → acento de marca
const marca = (s = "") => esc(s).replace(/\*(.+?)\*/g, "<em>$1</em>");
const plano = (s = "") => String(s).replace(/\*/g, "");
const r2 = (n) => Math.round(n * 100) / 100;

// ---------- Elementos de cada tipo de escena ----------
// Cada elemento: { html, texto (para el tiempo de lectura), peso (cuánto de su
// lectura espera el siguiente: 0 = nada, 1 = toda), fijo (visible desde t=0) }
function elementos(e, i) {
  const id = (k) => `e${i}-${k}`;
  switch (e.tipo) {
    case "gancho":
    case "titular": {
      const out = [];
      if (e.antetitulo) out.push({ id: id("a"), html: `<div class="eyebrow">${esc(e.antetitulo)}</div>`, texto: e.antetitulo, peso: 0, fijo: e.tipo === "gancho" });
      if (e.grande) out.push({ id: id("g"), html: `<div class="grande">${marca(e.grande)}</div>`, texto: e.grande, peso: 0.4, fijo: e.tipo === "gancho" });
      out.push({ id: id("t"), html: `<h1>${marca(e.titulo)}</h1>`, texto: plano(e.titulo), peso: 0.7, fijo: e.tipo === "gancho" });
      if (e.texto) out.push({ id: id("p"), html: `<p>${marca(e.texto)}</p>`, texto: plano(e.texto), peso: 1 });
      return out;
    }
    case "chat":
      return e.mensajes.map((m, k) => ({
        id: id(k),
        html: `<div class="burbuja ${m.de === "ruby" ? "bot" : "cli"}">${m.de === "ruby" ? `<span class="quien">${esc(e.bot || "Ruby")}</span>` : ""}${esc(m.texto)}</div>`,
        texto: m.texto, peso: 1, entrada: m.de === "ruby" ? "izq" : "der",
      }));
    case "cifra":
      return [
        { id: id("n"), html: `<div class="cifra">${esc(e.cifra)}</div>`, texto: e.cifra, peso: 0.3 },
        { id: id("l"), html: `<p class="etiqueta">${marca(e.etiqueta)}</p>`, texto: plano(e.etiqueta), peso: 1 },
      ];
    case "imagen":
      return [
        e.titulo && { id: id("t"), html: `<h1>${marca(e.titulo)}</h1>`, texto: plano(e.titulo), peso: 1 },
      ].filter(Boolean);
    case "cta":
      return [
        { id: id("logo"), html: `<img class="logo" src="assets/logos/wordmark-crema.svg" alt="Recepzia" />`, texto: "", peso: 0 },
        { id: id("b"), html: `<div class="boton">${esc(e.boton)}</div>`, texto: e.boton, peso: 0.6 },
        e.url && { id: id("u"), html: `<div class="url">${esc(e.url)}</div>`, texto: e.url, peso: 1 },
      ].filter(Boolean);
    default:
      throw new Error(`Escena ${i + 1}: tipo desconocido «${e.tipo}»`);
  }
}

// ---------- Voz: reparte las palabras del transcript entre escenas ----------
function tramosDeVoz(escenas, voz) {
  if (!voz) return escenas.map(() => null);
  const ws = (Array.isArray(voz) ? voz : voz.words || voz.segments?.flatMap((s) => s.words || []) || [])
    .map((w) => ({ w: (w.word ?? w.text ?? "").trim(), start: +w.start, end: +w.end }))
    .filter((w) => w.w);
  let k = 0;
  return escenas.map((e) => {
    const n = palabras(e.voz || "");
    if (!n) return null;
    const trozo = ws.slice(k, k + n);
    k += n;
    return trozo.length ? { start: trozo[0].start, end: trozo[trozo.length - 1].end, words: trozo } : null;
  });
}

// ---------- Tiempos ----------
function calcularTiempos(guion, tramos) {
  let t = 0;
  const plan = [];
  guion.escenas.forEach((e, i) => {
    const els = elementos(e, i);
    // Si hay voz, la escena empieza cuando empieza su tramo (menos un margen).
    const tramo = tramos[i];
    if (tramo && i > 0) t = Math.max(t, tramo.start - R.margenVoz);
    const inicio = t;
    let cursor = 0.1, prev = null;
    for (const el of els) {
      if (el.fijo) { el.at = 0; continue; }
      if (prev) cursor += Math.max(R.escalonado, lectura(prev.texto) * prev.peso);
      el.at = r2(cursor);
      prev = el;
    }
    const ultimo = els[els.length - 1];
    const visual = (ultimo.at || 0) + R.entrada + lectura(ultimo.texto) + R.colaEscena;
    const porVoz = tramo ? tramo.end + R.margenVoz - inicio : 0;
    let dur, motivo, aviso = null;
    if (tramo) {
      // Con voz manda la locución: las entradas se comprimen para caber en lo que
      // tarda Alberto en decirlo; si el texto en pantalla no da tiempo a leerse, se avisa.
      dur = Math.max(porVoz, MINIMO[e.tipo] || 2, e.minimo || 0);
      motivo = dur === porVoz ? "voz" : "mínimo del tipo";
      const hueco = dur - R.entrada - R.colaEscena - 0.6;
      if ((ultimo.at || 0) > hueco && ultimo.at > 0) {
        const k = Math.max(0.3, hueco / ultimo.at);
        els.forEach((el) => { if (!el.fijo) el.at = r2(el.at * k); });
      }
      if (visual > dur * 1.35) aviso = `Escena ${i + 1}: el texto en pantalla necesita ~${r2(visual)} s para leerse y la voz dura ${r2(dur)} s. Recorta texto o alarga la frase.`;
    } else {
      dur = Math.max(visual, MINIMO[e.tipo] || 2, e.minimo || 0);
      motivo = dur === visual ? "lectura" : "mínimo del tipo";
    }
    // El cierre: su última línea se queda al menos 2 s (y el total del cierre, cierreMin).
    if (i === guion.escenas.length - 1) dur = Math.max(dur, R.cierreMin, (ultimo.at || 0) + R.entrada + Math.max(2, lectura(ultimo.texto)) + R.colaEscena);
    dur = r2(dur);
    plan.push({ e, els, inicio: r2(inicio), dur, motivo, tramo, aviso });
    t = inicio + dur;
  });
  return { plan, total: r2(t) };
}

// ---------- HTML ----------
function css(tokensCss, ancho, alto) {
  return `${tokensCss}
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: ${ancho}px; height: ${alto}px; overflow: hidden; background: var(--crema); }
#root { position: relative; width: ${ancho}px; height: ${alto}px; font-family: var(--font-body); color: var(--tinta); }
.clip { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 200px 130px 560px; }
.el { display: flex; flex-direction: column; position: relative; }
.cta .el { align-items: center; }
.imagen .el { margin-top: auto; }
.claro { background: var(--crema); } .arena { background: var(--crema-2); } .oscuro { background: var(--navy); }
.eyebrow { font: 700 32px var(--font-body); letter-spacing: .18em; text-transform: uppercase; color: var(--navy-mid); display: flex; align-items: center; gap: 22px; }
.eyebrow::before { content: ""; width: 64px; height: 6px; background: var(--oro); border-radius: 3px; }
.oscuro .eyebrow { color: var(--oro); }
h1 { font: 700 96px/1.04 var(--font-display); letter-spacing: -.035em; color: var(--navy); margin-top: 36px; }
.oscuro h1 { color: var(--crema-hi); }
em { font-style: normal; color: var(--navy-mid); box-shadow: inset 0 -0.18em 0 var(--oro); }
.oscuro em { color: var(--oro); box-shadow: none; }
p { font: 500 46px/1.35 var(--font-body); margin-top: 40px; max-width: 820px; }
.oscuro p { color: var(--crema-2); }
.grande { font: 800 200px/1 var(--font-display); letter-spacing: -.05em; color: var(--navy); }
.oscuro .grande { color: var(--crema-hi); }
.cifra { font: 800 240px/1 var(--font-display); letter-spacing: -.05em; color: var(--navy); }
.oscuro .cifra { color: var(--oro); }
.etiqueta { font-size: 52px; }
.burbuja { max-width: 700px; padding: 30px 38px; border-radius: 40px; font: 500 42px/1.3 var(--font-body); box-shadow: 0 10px 30px rgba(15,34,51,.08); margin-top: 30px; }
.cli { align-self: flex-end; background: var(--crema-hi); border-bottom-right-radius: 12px; }
.bot { align-self: flex-start; background: var(--navy); color: var(--crema-hi); border-bottom-left-radius: 12px; }
.quien { display: block; font: 700 26px var(--font-body); letter-spacing: .08em; text-transform: uppercase; color: var(--oro); margin-bottom: 8px; }
.fondo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.velo { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(15,34,51,.15) 0%, rgba(15,34,51,.75) 75%); }
.imagen h1 { position: relative; color: var(--crema-hi); margin-top: auto; }
.imagen em { color: var(--oro); box-shadow: none; }
.hueco { position: absolute; inset: 120px 120px 760px; border: 6px dashed var(--lino); border-radius: 40px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 60px; font: 600 36px/1.35 var(--font-body); color: var(--humo); }
.cta { align-items: center; text-align: center; }
.logo { width: 680px; }
.boton { margin-top: 90px; background: var(--oro); color: var(--tinta); font: 800 48px var(--font-display); padding: 34px 56px; border-radius: 999px; }
.url { margin-top: 44px; font: 600 42px var(--font-body); color: var(--crema-2); }
#subs { position: absolute; left: 110px; right: 110px; bottom: 400px; text-align: center; }
.sub { position: absolute; left: 0; right: 0; bottom: 0; font: 800 54px/1.15 var(--font-display); color: var(--crema-hi); }
.sub span { background: var(--tinta); box-decoration-break: clone; -webkit-box-decoration-break: clone; padding: 6px 18px; border-radius: 14px; }
`;
}

function escenaHtml(p, i, guion) {
  const { e, els, inicio, dur } = p;
  const tema = e.tema || (e.tipo === "cta" ? "oscuro" : e.tipo === "chat" ? "arena" : "claro");
  const clase = ["clip", tema, e.tipo === "cta" ? "cta" : "", e.tipo === "imagen" ? "imagen oscuro" : ""].join(" ").trim();
  let fondo = "";
  if (e.tipo === "imagen") {
    fondo = p.imagenOk
      ? `<img id="f${i}" class="fondo" src="assets/media/${esc(basename(e.src))}" alt="" /><div class="velo"></div>`
      : `<div class="hueco">IMAGEN PENDIENTE<br/>(${esc(e.src || "")})<br/><br/>${esc(e.prompt || "")}</div>`;
  }
  const cuerpo = els.map((el) => `<div id="${el.id}" class="el">${el.html}</div>`).join("\n        ");
  return `      <section id="s${i}" class="${clase}" data-start="${inicio}" data-duration="${dur}" data-track-index="0">
        ${fondo}
        ${cuerpo}
      </section>`;
}

function timeline(plan) {
  const L = [];
  plan.forEach((p, i) => {
    const { els, inicio, dur, e } = p;
    // Movimiento continuo suave: ningún plano queda quieto (regla quietoMax).
    if (e.tipo === "imagen" && p.imagenOk) L.push(`tl.fromTo("#f${i}", { scale: 1.0 }, { scale: 1.08, duration: ${dur}, ease: "none" }, ${inicio});`);
    else L.push(`tl.fromTo("#s${i}", { scale: 1 }, { scale: 1.035, duration: ${dur}, ease: "none" }, ${inicio});`);
    for (const el of els) {
      if (el.at === 0 && el.fijo) continue; // visible desde el primer fotograma (miniatura)
      const desde = el.entrada === "izq" ? "{ opacity: 0, x: -80 }" : el.entrada === "der" ? "{ opacity: 0, x: 80 }" : "{ opacity: 0, y: 50 }";
      L.push(`tl.fromTo("#${el.id}", ${desde}, { opacity: 1, x: 0, y: 0, duration: ${R.entrada}, ease: "power3.out" }, ${r2(inicio + el.at)});`);
    }
  });
  return L.join("\n      ");
}

function subtitulos(plan) {
  const golpes = [];
  for (const p of plan) {
    if (!p.tramo) continue;
    const ws = p.tramo.words;
    for (let k = 0; k < ws.length; k += R.subtituloPalabras) {
      const g = ws.slice(k, k + R.subtituloPalabras);
      const fin = ws[k + R.subtituloPalabras]?.start ?? g[g.length - 1].end + 0.2;
      golpes.push({ txt: g.map((w) => w.w).join(" "), start: r2(g[0].start), dur: r2(Math.max(0.4, fin - g[0].start)) });
    }
  }
  if (!golpes.length) return "";
  return `<div id="subs">${golpes.map((g, k) => `<div id="sub${k}" class="sub clip-sub" data-start="${g.start}" data-duration="${g.dur}" data-track-index="2"><span>${esc(g.txt)}</span></div>`).join("")}</div>`;
}

// ---------- Principal ----------
function main() {
  const dir = resolve(process.argv[2] || ".");
  const guion = JSON.parse(readFileSync(join(dir, "guion.json"), "utf8"));
  const ancho = 1080, alto = 1920;
  const archivo = (re) => readdirSync(dir).find((f) => re.test(f));
  const vozArchivo = archivo(/^voz\.(mp3|m4a|wav)$/i);
  const vozJson = existsSync(join(dir, "voz.json")) ? JSON.parse(readFileSync(join(dir, "voz.json"), "utf8")) : null;
  const musica = archivo(/^musica\.(mp3|m4a|wav)$/i);

  const tramos = tramosDeVoz(guion.escenas, vozJson);
  const { plan, total } = calcularTiempos(guion, tramos);

  const out = join(dir, "proyecto");
  mkdirSync(join(out, "assets/fonts"), { recursive: true });
  mkdirSync(join(out, "assets/logos"), { recursive: true });
  mkdirSync(join(out, "assets/media"), { recursive: true });
  for (const f of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", f), join(out, "assets/fonts", f));
  for (const f of readdirSync(join(BRAND, "logos"))) copyFileSync(join(BRAND, "logos", f), join(out, "assets/logos", f));
  plan.forEach((p) => {
    if (p.e.tipo !== "imagen") return;
    const src = join(dir, p.e.src || "-");
    p.imagenOk = !!p.e.src && existsSync(src);
    if (p.imagenOk) copyFileSync(src, join(out, "assets/media", basename(src)));
  });
  let audio = "";
  if (vozArchivo) { copyFileSync(join(dir, vozArchivo), join(out, "assets/media", vozArchivo)); audio += `<audio id="voz" src="assets/media/${vozArchivo}" data-start="0" data-duration="${total}" data-track-index="3"></audio>`; }
  if (musica) { copyFileSync(join(dir, musica), join(out, "assets/media", musica)); audio += `<audio id="musica" src="assets/media/${musica}" data-start="0" data-duration="${total}" data-track-index="4" data-volume="${vozArchivo ? 0.15 : 0.6}"></audio>`; }

  const tokens = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
  const { tokensCss } = { tokensCss: generarTokensCss(tokens) };
  const html = `<!doctype html>
<html lang="es" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${ancho}, height=${alto}" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
${css(tokensCss, ancho, alto)}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="${ancho}" data-height="${alto}">
${plan.map((p, i) => escenaHtml(p, i, guion)).join("\n")}
      ${subtitulos(plan)}
      ${audio}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      ${timeline(plan)}
      window.__timelines["main"] = tl;
      tl.seek(0);
    </script>
  </body>
</html>
`;
  writeFileSync(join(out, "index.html"), html);
  const nombre = basename(dir);
  writeFileSync(join(out, "meta.json"), JSON.stringify({ id: nombre, name: nombre }, null, 2));
  writeFileSync(join(out, "hyperframes.json"), JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { assets: "assets" }, media: { autoProxy: true } }, null, 2));

  // Informe de tiempos: qué dura cada parte y por qué.
  const avisos = [];
  if (plan[0].dur > R.ganchoMax) avisos.push(`El gancho dura ${plan[0].dur} s (máximo recomendado ${R.ganchoMax} s): acórtalo.`);
  if (total < R.duracionMin) avisos.push(`Dura ${total} s, por debajo de ${R.duracionMin} s.`);
  if (total > R.duracionMax) avisos.push(`Dura ${total} s, por encima de ${R.duracionMax} s: quita una escena o texto.`);
  plan.forEach((p) => { if (p.aviso) avisos.push(p.aviso); });
  plan.forEach((p, i) => { if (p.e.tipo === "imagen" && !p.imagenOk) avisos.push(`Escena ${i + 1}: falta la imagen ${p.e.src} (se muestra un hueco con el prompt).`); });
  const filas = plan.map((p, i) => `| ${i + 1} | ${p.e.tipo} | ${p.inicio} | ${p.dur} | ${p.motivo} | ${esc(plano(p.e.titulo || p.e.cifra || p.e.boton || (p.e.mensajes ? p.e.mensajes.length + " mensajes" : ""))).slice(0, 60)} |`);
  writeFileSync(join(dir, "TIEMPOS.md"), `# Tiempos de «${guion.titulo || nombre}»\n\nTotal: **${total} s**. Voz: ${vozJson ? "sí (los tiempos salen de la locución)" : "no (tiempo de lectura)"}. Música: ${musica ? "sí" : "no"}.\n\n| # | Tipo | Empieza (s) | Dura (s) | Lo decide | Contenido |\n|---|---|---|---|---|---|\n${filas.join("\n")}\n\n${avisos.length ? "## Avisos\n\n" + avisos.map((a) => "- " + a).join("\n") + "\n" : "Sin avisos.\n"}`);
  console.log(`Proyecto: ${out}\nTotal: ${total} s · ${plan.length} escenas${avisos.length ? "\nAvisos:\n- " + avisos.join("\n- ") : ""}`);
}

function generarTokensCss(t) {
  const f = t.font;
  return [
    `@font-face { font-family: "${f.display.familia}"; src: url("assets/${f.display.archivo}") format("woff2"); font-weight: ${f.display.pesos}; }`,
    `@font-face { font-family: "${f.body.familia}"; src: url("assets/${f.body.archivo}") format("woff2"); font-weight: ${f.body.pesos}; }`,
    ":root {",
    ...Object.entries(t.color).map(([k, v]) => `  --${k}: ${v};`),
    `  --font-display: "${f.display.familia}", sans-serif;`,
    `  --font-body: "${f.body.familia}", sans-serif;`,
    "}",
  ].join("\n");
}

main();
