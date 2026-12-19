// Motor de reels de Recepzia (v3): guion.json → voz → tiempos por palabra →
// proyecto HyperFrames con planos (vídeo real, generado o hueco marcado),
// postproducción, capas gráficas, subtítulos, acciones y sonido.
//
//   node contenido/motor/build.mjs contenido/reels/<reel>
//
// Se ejecuta dentro de la imagen recepzia-hyperframes:*-voz (hyperframes, ffmpeg,
// Kokoro para la voz guía y faster-whisper para transcribir). Ver contenido/README.md.
//
// Voz: si la carpeta del reel tiene voz.(wav|m4a|mp3) (la locución de Alberto), se
// transcribe y manda ella. Si no, se genera una voz guía provisional frase a frase.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { R, limpiar, palabrasDe } from "./reglas.mjs";
import * as P from "./post.mjs";
import * as C from "./campana.mjs";
import * as M from "./montaje.mjs";
import { hoja } from "./hoja.mjs";

const MOTOR = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(MOTOR, "../..");
const BRAND = join(RAIZ, "brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const r2 = (n) => Math.round(n * 1000) / 1000;
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const sha = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 });
const duracion = (f) => +run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).trim();

// ---------- Alineación: palabras del guion ↔ palabras transcritas ----------
// Reparte las palabras del guion sobre el tiempo de las transcritas en proporción
// a los caracteres: tolera números («21:47» dicho «nueve y cuarenta y siete»).
function alinear(guion, dichas, t0 = 0) {
  const W = dichas.map((w) => ({ ...w, c: Math.max(1, limpiar(w.word).length) }));
  const totW = W.reduce((s, w) => s + w.c, 0);
  const G = guion.map((p) => ({ ...p, c: Math.max(1, limpiar(p.texto).length) }));
  const totG = G.reduce((s, p) => s + p.c, 0);
  const tiempoEn = (f) => {
    let q = f * totW;
    for (const w of W) { if (q <= w.c) return w.start + (w.end - w.start) * (q / w.c); q -= w.c; }
    return W[W.length - 1].end;
  };
  let acc = 0;
  return G.map((p) => {
    const a = acc / totG; acc += p.c; const b = acc / totG;
    return { texto: p.texto, clave: p.clave, start: r2(t0 + tiempoEn(a)), end: r2(t0 + tiempoEn(b)) };
  });
}

function transcribir(audio, cache) {
  const key = join(cache, `trans-${sha(audio + statSync(audio).size + statSync(audio).mtimeMs)}.json`);
  if (!existsSync(key)) writeFileSync(key, run("/opt/voz/bin/python", [join(MOTOR, "transcribir.py"), audio, "base"]));
  const ws = JSON.parse(readFileSync(key, "utf8"));
  if (!ws.length) throw new Error(`No se ha entendido ninguna palabra en ${basename(audio)}`);
  return ws;
}

function prepararVoz(dir, guion, cache) {
  const propia = readdirSync(dir).find((f) => /^voz\.(wav|m4a|mp3)$/i.test(f));
  const beats = guion.beats.map((b) => ({ ...b, pal: palabrasDe(b.texto) }));
  if (propia) {
    const audio = join(dir, propia);
    const ws = transcribir(audio, cache);
    const todas = alinear(beats.flatMap((b) => b.pal), ws);
    let k = 0;
    beats.forEach((b) => { b.pal = todas.slice(k, k + b.pal.length); k += b.pal.length; });
    return { audio, origen: `locución de Alberto (${propia})`, beats };
  }
  const v = guion.voz || {};
  const voz = v.voz || "ef_dora", vel = String(v.velocidad || 1.05);
  const piezas = [];
  let t = 0.15;
  const silencio = (s) => {
    const f = join(cache, `sil-${s}.wav`);
    if (!existsSync(f)) run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", String(s), f]);
    return f;
  };
  piezas.push(silencio(0.15));
  for (const b of beats) {
    const pausa = b.pausaAntes ?? (b === beats[0] ? 0 : R.pausaEntreFrases);
    if (pausa > 0) { piezas.push(silencio(pausa)); t += pausa; }
    const dice = (b.dice || b.texto).replace(/\*/g, "");
    const wav = join(cache, `tts-${sha(voz + vel + dice)}.wav`);
    if (!existsSync(wav)) run("hyperframes", ["tts", dice, "--voice", voz, "--speed", vel, "--output", wav]);
    const ws = transcribir(wav, cache);
    b.pal = alinear(b.pal, ws, t);
    piezas.push(wav);
    t += duracion(wav);
  }
  const lista = join(cache, "lista.txt");
  writeFileSync(lista, piezas.map((p) => `file '${p}'`).join("\n"));
  const audio = join(cache, "voz-guia.wav");
  run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-ar", "24000", "-ac", "1", audio]);
  return { audio, origen: `voz guía provisional (${voz}, Kokoro), se sustituye por la de Alberto`, beats };
}

// ---------- Marca ----------
function tokensCss(t) {
  const f = t.font;
  return [
    `@font-face { font-family: "${f.display.familia}"; src: url("assets/${f.display.archivo}") format("woff2"); font-weight: ${f.display.pesos}; }`,
    `@font-face { font-family: "${f.body.familia}"; src: url("assets/${f.body.archivo}") format("woff2"); font-weight: ${f.body.pesos}; }`,
    ":root {", ...Object.entries(t.color).map(([k, v]) => `  --${k}: ${v};`),
    `  --font-display: "${f.display.familia}", sans-serif;`, `  --font-body: "${f.body.familia}", sans-serif;`, "}",
  ].join("\n");
}

const CSS_BASE = `
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1920px; overflow:hidden; background:#0F2233; }
#root { position:relative; width:1080px; height:1920px; overflow:hidden; font-family:var(--font-body); }
#velo { position:absolute; z-index:2; left:0; right:0; top:0; height:660px; background:linear-gradient(180deg, rgba(8,19,31,.72) 0%, rgba(8,19,31,.45) 55%, rgba(8,19,31,0) 100%); }
#subs { position:absolute; z-index:4; left:80px; right:160px; top:400px; } /* derecha libre para los botones de Reels */
.frase { position:absolute; left:0; right:0; top:0; font:800 66px/1.14 var(--font-display); letter-spacing:-.02em; color:var(--crema-hi); text-shadow:0 4px 24px rgba(8,19,31,.75); }
.pal { display:inline-block; margin-right:.22em; opacity:0; }
.pal.clave { background:var(--oro); color:var(--tinta); text-shadow:none; padding:0 .16em; border-radius:.14em; }
`;

// ---------- Principal ----------
async function main() {
  const dir = resolve(process.argv[2] || ".");
  const guion = JSON.parse(readFileSync(join(dir, "guion.json"), "utf8"));
  if (!guion.beats) throw new Error("guion.json sin «beats»: este reel es del formato antiguo (v1).");
  const E = await import(join(MOTOR, "escenarios", `${guion.escenario}.mjs`));
  const cache = join(dir, ".cache");
  mkdirSync(cache, { recursive: true });
  const out = join(dir, "proyecto");
  for (const d of ["assets/fonts", "assets/logos", "assets/media", "assets/sfx"]) mkdirSync(join(out, d), { recursive: true });
  for (const f of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", f), join(out, "assets/fonts", f));
  for (const f of readdirSync(join(BRAND, "logos"))) copyFileSync(join(BRAND, "logos", f), join(out, "assets/logos", f));

  const voz = prepararVoz(dir, guion, cache);
  const beats = voz.beats;
  beats.forEach((b) => { b.start = b.pal[0].start; b.end = b.pal[b.pal.length - 1].end; });
  const total = r2(beats[beats.length - 1].end + (guion.cola ?? R.colaFinal));
  // La campana de Recepzia está en todos los reels salvo que el guion diga "campana": false.
  const conCampana = guion.campana !== false;
  const ext = voz.audio.slice(voz.audio.lastIndexOf("."));
  copyFileSync(voz.audio, join(out, "assets/media", "voz" + ext));

  // Línea de tiempo
  const L = [], sonidos = [], eventos = [], st = { mensajes: [], textos: {}, media: [], raiz: RAIZ, out, total, C: conCampana ? C : null };
  if (conCampana) L.push(...C.inicio(total, false));
  const tiempoDe = (b, i, en, desde = 0) => {
    if (!en) return { t: b.start, k: desde };
    const k = b.pal.findIndex((p, j) => j >= desde && limpiar(p.texto) === limpiar(en));
    if (k < 0) throw new Error(`Frase ${i + 1}: no encuentro la palabra «${en}»`);
    return { t: b.pal[k].start, k };
  };

  // Planos: cada uno dura hasta que entra el siguiente.
  const planos = [];
  beats.forEach((b, i) => { let d = 0; for (const p of b.planos || []) { const r = tiempoDe(b, i, p.en, d); d = r.k; planos.push({ ...p, t: r2(i === 0 && !p.en ? 0 : r.t) }); } });
  // Rebobinado real: un plano sintético justo antes del que «entra: rebobinar».
  for (let k = planos.length - 1; k >= 0; k--) {
    const p = planos[k];
    if (p.entra !== "rebobinar") continue;
    const d = p.rebobinado ?? 1.0;
    planos.splice(k, 0, { id: "REB", sintetico: true, t: r2(p.t - d), mov: "fijo", entra: "corte", desc: "Rebobinado: los planos ya vistos pasan hacia atrás, cada vez más rápido" });
    p.entra = "corte"; p.trasRebobinado = true;
  }
  planos.forEach((p, k) => { p.fin = r2(k + 1 < planos.length ? planos[k + 1].t : total); p.dur = r2(p.fin - p.t); });
  st.finPlano = (t) => (planos.find((p) => p.t <= t && t < p.fin) || { fin: total }).fin;
  const primera = {}, capas = [], estado = [], ambientes = [];
  let pistaV = 20;
  // Cada clip se prepara antes (recorte, velocidad, color, 1080×1920: montaje.mjs) y el
  // vídeo de la composición ya empieza en el fotograma bueno.
  const archivoDe = (id) => existsSync(join(dir, "media")) && readdirSync(join(dir, "media")).find((x) => new RegExp(`^${id}\\.(mp4|mov|webm|m4v|jpe?g|png|webp)$`, "i").test(x));
  const etiqueta = (src, nombre, t0, dur) => `<video id="v${pistaV}" src="assets/media/${nombre}" muted playsinline data-start="${t0}" data-duration="${dur}" data-media-start="0" data-track-index="${pistaV++}"></video>`;
  const medio = (q, t0, dur, k) => {
    if (q.sintetico) {
      const previos = planos.slice(0, k).filter((x) => x.info).map((x) => ({ out: x.info.out, dur: x.dur }));
      const reb = M.rebobinado(previos, dur, cache);
      if (!reb) return null;
      q.info = { out: reb, sintetico: true };
      copyFileSync(reb, join(out, "assets/media", `REB-${k}.mp4`));
      return etiqueta(reb, `REB-${k}.mp4`, t0, dur);
    }
    const f = archivoDe(q.id);
    if (!f) return null;
    const src = join(dir, "media", f);
    if (/\.(jpe?g|png|webp)$/i.test(f)) {
      copyFileSync(src, join(out, "assets/media", f));
      return `<img src="assets/media/${f}" data-start="${t0}" data-duration="${dur}" alt="">`;
    }
    const info = M.preparar(src, q, dur, cache);
    if (info.falta > 0) estado.push(`${q.id}: el clip se queda corto ${info.falta} s; se congela el último fotograma. Pide un clip más largo o baja «vel».`);
    const nombre = `${q.id}-${k}.mp4`;
    copyFileSync(info.out, join(out, "assets/media", nombre));
    q.info = { ...info, src };
    return etiqueta(info.out, nombre, t0, dur);
  };
  planos.forEach((p, k) => {
    const sel = `#pl${k}`;
    if (primera[p.id] === undefined) primera[p.id] = p;
    else if (p.continua && primera[p.id].info) {
      // Sigue el mismo clip por donde iba: mismo tramo y velocidad, más el tiempo pasado.
      const a = primera[p.id];
      p.desde = r2(a.info.desde + (p.t - a.t) * a.info.vel); p.vel = a.info.vel;
    }
    const m = medio(p, p.t, p.dur, k);
    let dentro;
    if (p.marco === "movil") {
      const fondo = p.fondo ? medio({ id: p.fondo }, p.t, p.dur, k) : null;
      dentro = `<div class="lente fondo">${fondo || `<div class="falta"></div>`}</div><div class="telefono"><div class="pant">${m || P.hueco(p, p.dur)}</div></div>`;
    } else dentro = `<div class="lente">${m || P.hueco(p, p.dur)}</div>`;
    capas.push(`<div class="plano${p.marco === "movil" ? " en-movil" : ""}" id="pl${k}">${dentro}</div>`);
    const solape = { barrido: 0.32, funde: P.FUNDE }[planos[k + 1]?.entra] || 0;
    L.push(`tl.set("${sel}", { visibility: "visible" }, ${p.t}); tl.set("${sel}", { visibility: "hidden" }, ${r2(p.fin + solape)});`);
    L.push(...P.movimiento(sel, p, p.t, p.dur));
    if (["flash", "glitch"].includes(p.entra)) { const e = P.efecto({ hacer: p.entra }, p.t, st); L.push(...e.L); sonidos.push(...e.S); }
    else if (p.entra === "barrido" || p.entra === "zoom") sonidos.push({ t: p.t, sfx: "whoosh-short", vol: 0.25 });
    if (p.sintetico) sonidos.push({ t: p.t, sfx: "rebobina", ruta: M.sonidoRebobinado(join(SFX, "whoosh-cinematic.mp3"), cache), vol: 0.3 });
    // Ambiente del sitio bajo la voz, con fundidos cortos para que el corte no suene seco.
    if (p.amb) {
      const fa = join(RAIZ, "contenido/sonidos", `amb-${p.amb}.mp3`);
      if (existsSync(fa)) ambientes.push({ t: p.t, dur: r2(p.dur + (planos[k + 1] ? 0.2 : 0)), ruta: fa, vol: p.ambVol ?? 0.16, nombre: `amb-${p.amb}.mp3` });
      else { p.ambFalta = true; estado.push(`Falta el ambiente «${p.amb}» (contenido/sonidos/amb-${p.amb}.mp3).`); }
    }
    eventos.push(p.t);
    p.tiene = Boolean(m);
  });
  if (planos.length) L.push(...P.grano(total));
  const cam = (nombre, t, dur) => {
    const c = E.camaras[nombre];
    if (!c) throw new Error(`Cámara desconocida: ${nombre}`);
    const x = r2(540 - c.x * c.s), y = r2(960 - c.y * c.s);
    if (dur === 0) L.push(`tl.set("#mundo", { x: ${x}, y: ${y}, scale: ${c.s} }, 0);`);
    else L.push(`tl.to("#mundo", { x: ${x}, y: ${y}, scale: ${c.s}, duration: ${dur}, ease: "power2.inOut" }, ${r2(t)});`);
    eventos.push(t);
  };
  if (E.camaras) L.push(`tl.fromTo("#deriva", { scale: 1, rotation: 0 }, { scale: 1.06, rotation: 0.6, duration: ${total}, ease: "none" }, 0);`);
  let camActual = null, productoEn = null;
  const subs = [], hechos = [];
  beats.forEach((b, i) => {
    // Cámara: se mueve justo antes de que empiece la frase.
    if (b.camara && b.camara !== camActual) { cam(b.camara, Math.max(0, b.start - 0.2), camActual ? R.camara : 0); camActual = b.camara; }
    // Subtítulos palabra a palabra; la primera frase se ve entera desde el fotograma 0 (miniatura).
    subs.push(`<div class="frase" id="f${i}">${b.pal.map((p, k) => `<span class="pal${p.clave ? " clave" : ""}" id="w${i}_${k}">${esc(p.texto)}</span>`).join("")}</div>`);
    b.pal.forEach((p, k) => {
      if (i === 0) { L.push(`tl.set("#w0_${k}", { opacity: 1 }, 0);`); return; }
      L.push(`tl.fromTo("#w${i}_${k}", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: ${R.entradaPalabra}, ease: "power2.out", immediateRender: false }, ${p.start});`);
      eventos.push(p.start);
    });
    if (i === 0) eventos.push(0, ...b.pal.map((p) => p.start));
    const sig = beats[i + 1];
    if (sig) L.push(`tl.set("#f${i}", { opacity: 0 }, ${r2(sig.start - 0.02)});`);
    if (i > 0) L.push(`tl.set("#f${i}", { opacity: 0 }, 0); tl.set("#f${i}", { opacity: 1 }, ${r2(b.start - 0.05)});`);
    // Acciones en la palabra indicada.
    let desde = 0;
    for (const a of b.acciones || []) {
      let t = b.start;
      if (a.en) {
        const k = b.pal.findIndex((p, j) => j >= desde && limpiar(p.texto) === limpiar(a.en));
        if (k < 0) throw new Error(`Frase ${i + 1}: no encuentro la palabra «${a.en}» para «${a.hacer}»`);
        t = b.pal[k].start; desde = k;
      }
      t = r2(t + (a.retraso || 0));
      const res = P.efecto(a, t, st) || (conCampana && C.accion(a, t, st)) || E.accion(a, t, st);
      L.push(...res.L); sonidos.push(...res.S); eventos.push(t); hechos.push({ t, hacer: a.hacer });
      if (productoEn === null && (a.producto || ["chat", "msg"].includes(a.hacer))) productoEn = t;
    }
    for (const p of planos) if (productoEn === null && p.producto) productoEn = p.t;
    {
    }
    for (const s of b.sfx || []) sonidos.push({ t: b.start, sfx: s, vol: 0.4 });
  });

  if (E.finalizar) L.push(...E.finalizar(st));
  // Sonidos
  let pista = 10;
  const audios = [`<audio id="voz" src="assets/media/voz${ext}" data-start="0" data-duration="${r2(Math.min(total, duracion(voz.audio)))}" data-track-index="2" data-volume="1"></audio>`];
  for (const s of sonidos) {
    const f = `${s.sfx}.mp3`;
    // Primero los sonidos propios (contenido/sonidos, fuera de git), luego la biblioteca de HyperFrames.
    const origen = s.ruta || [join(RAIZ, "contenido/sonidos", f), join(SFX, f)].find((x) => existsSync(x));
    if (!origen) throw new Error(`Sonido desconocido: ${s.sfx}`);
    copyFileSync(origen, join(out, "assets/sfx", f));
    const d = Math.min(duracion(origen), total - s.t);
    audios.push(`<audio id="sfx${pista}" src="assets/sfx/${f}" data-start="${s.t}" data-duration="${r2(d)}" data-track-index="${pista++}" data-volume="${s.vol}"></audio>`);
  }
  for (const a of ambientes) {
    copyFileSync(a.ruta, join(out, "assets/sfx", a.nombre));
    const d = r2(Math.min(a.dur, duracion(a.ruta) - 0.5, total - a.t));
    audios.push(`<audio id="amb${pista}" src="assets/sfx/${a.nombre}" data-start="${a.t}" data-duration="${d}" data-media-start="0.5" data-track-index="${pista++}" data-volume="${a.vol}" data-fade-in="0.15" data-fade-out="0.25"></audio>`);
  }
  // Música: «musica»: { "archivo": "nombre", "vol": 0.1 } en contenido/sonidos, o musica.mp3 en el reel.
  const mg = typeof guion.musica === "string" ? { archivo: guion.musica } : guion.musica;
  const rutaMusica = mg ? [join(RAIZ, "contenido/sonidos", `${mg.archivo}.mp3`), join(dir, `${mg.archivo}.mp3`)].find((x) => existsSync(x)) : (() => { const m = readdirSync(dir).find((f) => /^musica\.(mp3|wav|m4a)$/i.test(f)); return m && join(dir, m); })();
  if (mg && !rutaMusica) estado.push(`Falta la música «${mg.archivo}» (contenido/sonidos/${mg.archivo}.mp3).`);
  if (rutaMusica) {
    const nm = "musica" + rutaMusica.slice(rutaMusica.lastIndexOf("."));
    copyFileSync(rutaMusica, join(out, "assets/media", nm));
    audios.push(`<audio id="musica" src="assets/media/${nm}" data-start="0" data-duration="${r2(Math.min(total, duracion(rutaMusica)))}" data-media-start="${mg?.desde ?? 0}" data-track-index="3" data-volume="${mg?.vol ?? 0.1}" data-fade-in="0.8" data-fade-out="2"></audio>`);
  }

  const tokens = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
  const escena = E.html({ agenda: guion.agenda || [], textos: st.textos, media: st.media }).replace(`<div id="mensajes"></div>`, `<div id="mensajes">${st.mensajes.join("")}</div>`);
  const html = `<!doctype html>
<html lang="es" data-resolution="portrait">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
${tokensCss(tokens)}
${CSS_BASE}
${planos.length ? P.css : ""}
${E.css}
${conCampana ? C.css : ""}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1920">
${planos.length ? `      <div id="planos">${capas.join("")}<div id="tono"></div><div id="apagon"></div></div>` : ""}
${escena}
${planos.length ? P.html : ""}
      <div id="velo"></div>
      ${conCampana ? C.svg(BRAND) : ""}
      <div id="subs">${subs.join("")}</div>
      ${audios.join("\n      ")}
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      ${conCampana ? C.preludio : ""}
      ${L.join("\n      ")}
      tl.set({}, {}, ${total});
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

  // Comprobaciones de ritmo
  const avisos = [];
  if (beats[0].end > R.ganchoMax) avisos.push(`La primera frase acaba en ${beats[0].end} s (máximo ${R.ganchoMax} s): acórtala.`);
  if (total < R.duracionMin || total > R.duracionMax) avisos.push(`Dura ${total} s; el margen es ${R.duracionMin}-${R.duracionMax} s.`);
  const ev = [...new Set(eventos.map((t) => r2(t)))].sort((a, b) => a - b).filter((t) => t <= total - R.colaFinal);
  const huecos = [];
  for (let k = 1; k < ev.length; k++) if (ev[k] - ev[k - 1] > R.cambioMax) huecos.push(`${ev[k - 1]}-${ev[k]} s`);
  if (huecos.length) avisos.push(`Más de ${R.cambioMax} s sin cambios en pantalla en: ${huecos.join(", ")}. Añade una acción o parte la frase.`);
  if (productoEn === null) avisos.push("El producto no aparece (ninguna acción «chat», «msg» o con producto: true).");
  else {
    const f = productoEn / total;
    if (f < R.productoDesde || f > R.productoHasta) avisos.push(`El producto entra al ${Math.round(f * 100)} % del reel (lo buscado: ${R.productoDesde * 100}-${R.productoHasta * 100} %).`);
  }
  if (estado.length) avisos.push(...new Set(estado));
  const reales = planos.filter((p) => !p.sintetico);
  const faltan = reales.filter((p) => !p.tiene);
  const unicos = [...new Map(reales.map((p) => [p.id, p])).values()];
  if (planos.length) writeFileSync(join(dir, "PLANOS.md"), `# Planos de «${guion.titulo || basename(dir)}»\n\n${reales.length} cortes, ${unicos.length} planos distintos; faltan ${new Set(faltan.map((p) => p.id)).size}. Cada plano va en \`media/<código>.mp4\` (vertical 9:16, 1080×1920, sin música; el sonido lo pone el montaje). El montaje se rehace solo al añadirlos.\n\n| Plano | Entra (s) | Dura (s) | Fuente | Qué se ve | Estado |\n|---|---|---|---|---|---|\n${reales.map((p) => `| ${p.id} | ${p.t} | ${p.dur} | ${P.FUENTES[p.fuente] || p.fuente || ""} | ${esc(p.desc || "")} | ${p.tiene ? "listo" : "falta"} |`).join("\n")}\n\n## Cómo conseguir cada plano\n\n${unicos.map((p) => `### ${p.id} · ${P.FUENTES[p.fuente] || p.fuente || ""}\n\n${esc(p.desc || "")}. Hace falta como mínimo ${r2(Math.max(...planos.filter((q) => q.id === p.id).map((q) => (q.continua ? q.t - planos.find((x) => x.id === q.id).t : 0) + q.dur)))} s.\n\n${p.prompt ? "Prompt de Veo:\n\n```\n" + p.prompt + "\n```\n" : ""}${p.como ? p.como + "\n" : ""}`).join("\n")}`);
  const filas = beats.map((b, i) => `| ${i + 1} | ${b.start} | ${r2(b.end - b.start)} | ${b.camara || ""} | ${(b.acciones || []).map((a) => a.hacer + (a.en ? ` («${a.en}»)` : "")).join(", ")} | ${esc(b.texto.replace(/\*/g, ""))} |`);
  writeFileSync(join(dir, "TIEMPOS.md"), `# Tiempos de «${guion.titulo || nombre}»\n\nTotal: **${total} s**. Voz: ${voz.origen}. Producto: ${productoEn === null ? "no aparece" : `entra en ${r2(productoEn)} s (${Math.round((100 * productoEn) / total)} %)`}.\n\n| # | Empieza (s) | Dura (s) | Cámara | Acciones (en la palabra) | Frase |\n|---|---|---|---|---|---|\n${filas.join("\n")}\n\n${avisos.length ? "## Avisos\n\n" + avisos.map((a) => "- " + a).join("\n") + "\n" : "Sin avisos.\n"}`);
  writeFileSync(join(out, "MONTAJE.html"), hoja({ guion, nombre, total, planos, beats, sonidos, hechos, ambientes, avisos, musica: rutaMusica && basename(rutaMusica), voz: voz.origen }));
  console.log(`Proyecto: ${out}\nTotal: ${total} s · ${beats.length} frases · voz: ${voz.origen}${avisos.length ? "\nAvisos:\n- " + avisos.join("\n- ") : ""}`);
}

main().catch((e) => { console.error("Error:", e.message); process.exit(1); });
