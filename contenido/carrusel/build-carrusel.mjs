// Carruseles de Instagram de Recepzia: carrusel.json → diapositivas PNG 1080×1440 (3:4).
//
//   node contenido/carrusel/build-carrusel.mjs contenido/carruseles/<id>
//   hyperframes snapshot <id>/proyecto --at 0.5,1.5,… --no-end -o <id>/png
//
// Cada diapositiva ocupa un segundo de una composición de HyperFrames: así se usan la
// misma marca, tipografías y comprobaciones que en los reels. Tipos de diapositiva:
//   portada  { titulo, sub, cliente, mala }        gancho con el mensaje que falla
//   texto    { titulo, texto }                    una idea
//   mensaje  { n, titulo, cliente, mala, buena, por } antes / después en WhatsApp
//   resumen  { titulo, puntos: [] }
//   cierre   { titulo, texto, pide }
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "../..");
const BRAND = join(RAIZ, "brand");
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// *palabra* → resaltada en oro
const md = (s = "") => esc(s).replace(/\*([^*]+)\*/g, '<b class="oro">$1</b>').replace(/\n/g, "<br>");

const burbuja = (texto, lado, extra = "", hora = "") =>
  `<div class="burb ${lado} ${extra}"><span class="txt">${md(texto)}</span><span class="hora">${esc(hora)}${lado === "sale" ? ' <svg class="chk" viewBox="0 0 18 12"><path d="M1 6.5 4.5 10 11 2M7 10 13.5 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' : ""}</span></div>`;
const etiqueta = (bien) => `<div class="etq ${bien ? "si" : "no"}">${bien ? '<svg viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>Así sí' : '<svg viewBox="0 0 24 24"><path d="M6 6 18 18M18 6 6 18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>Así no'}</div>`;

function diapositiva(d, i, n) {
  const pie = `<div class="pie"><img class="marca" src="assets/logos/wordmark-crema.svg" alt=""><div class="prog">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : k < i ? "ya" : ""}"></i>`).join("")}</div>${i < n - 1 ? '<div class="desliza">Desliza<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' : '<div class="desliza"></div>'}</div>`;
  let c = "";
  switch (d.tipo) {
    case "portada":
      c = `<div class="kicker">${esc(d.kicker || "")}</div><h1 class="t-portada">${md(d.titulo)}</h1>
        <div class="chat portada-chat">${burbuja(d.cliente, "entra", "", "21:47")}${burbuja(d.mala, "sale", "tachada", "23:10")}</div>
        <p class="sub">${md(d.sub || "")}</p>`;
      break;
    case "texto":
      c = `<div class="kicker">${esc(d.kicker || "")}</div><h2 class="t-grande">${md(d.titulo)}</h2><p class="cuerpo">${md(d.texto)}</p>${d.chats ? `<div class="lista">${d.chats.map((x) => `<div class="fila${x.tu ? " tu" : ""}"><div class="av">${esc(x.nombre[0])}</div><div class="fx"><div class="nom">${esc(x.nombre)}<span class="h">${esc(x.hora || "")}</span></div><div class="ult">${md(x.ultimo)}</div></div>${x.nota ? `<div class="nota">${esc(x.nota)}</div>` : ""}</div>`).join("")}</div>` : ""}`;
      break;
    case "mensaje":
      c = `<div class="num">${String(d.n).padStart(2, "0")}</div><h2 class="t-msg">${md(d.titulo)}</h2>
        <div class="chat">${burbuja(d.cliente, "entra", "", d.horaCliente || "21:47")}
          ${etiqueta(false)}${burbuja(d.mala, "sale", "mala", d.horaMala || "21:52")}
          ${etiqueta(true)}${burbuja(d.buena, "sale", "buena", d.horaBuena || "21:47")}</div>
        <p class="por">${md(d.por)}</p>`;
      break;
    case "resumen":
      c = `<div class="kicker">${esc(d.kicker || "")}</div><h2 class="t-grande">${md(d.titulo)}</h2><ol class="puntos">${d.puntos.map((p) => `<li><span>${md(p)}</span></li>`).join("")}</ol>`;
      break;
    case "cierre":
      c = `<div class="placa"><img src="assets/logos/logo-bell.svg" alt=""></div><h2 class="t-cierre">${md(d.titulo)}</h2><p class="cuerpo centro">${md(d.texto)}</p>${d.pide ? `<div class="pide">${md(d.pide)}</div>` : ""}`;
      break;
    default:
      throw new Error(`Tipo de diapositiva desconocido: ${d.tipo}`);
  }
  return `<section class="dia ${d.tipo}" id="d${i}"><div class="luz"></div><div class="grano"></div><div class="cont">${c}</div>${pie}</section>`;
}

const RUIDO = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

const CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1440px; overflow:hidden; background:var(--tinta); }
#root { position:relative; width:1080px; height:1440px; overflow:hidden; font-family:var(--font-body); color:var(--crema-hi); }
.dia { position:absolute; inset:0; visibility:hidden; background:var(--tinta); }
.luz { position:absolute; inset:0; background:
  radial-gradient(ellipse 70% 45% at 85% 8%, rgba(227,178,62,.16) 0%, rgba(227,178,62,0) 70%),
  radial-gradient(ellipse 90% 60% at 10% 100%, rgba(44,83,120,.55) 0%, rgba(44,83,120,0) 70%); }
.grano { position:absolute; inset:0; opacity:.05; mix-blend-mode:overlay; background-image:url("${RUIDO}"); }
.cont { position:absolute; left:84px; right:84px; top:110px; bottom:170px; display:flex; flex-direction:column; }
.oro { color:var(--oro); font-weight:inherit; }
.kicker { font:700 26px var(--font-body); letter-spacing:.16em; text-transform:uppercase; color:var(--oro); margin-bottom:26px; }
h1, h2 { font-family:var(--font-display); font-weight:700; letter-spacing:-.035em; }
.t-portada { font-size:104px; line-height:.98; }
.t-grande { font-size:86px; line-height:1.02; }
.t-msg { font-size:62px; line-height:1.05; margin:6px 0 34px; }
.t-cierre { font-size:76px; line-height:1.04; text-align:center; margin-top:28px; }
.sub { margin-top:auto; font:500 34px/1.35 var(--font-body); color:var(--crema-2); }
.cuerpo { margin-top:44px; font:500 40px/1.42 var(--font-body); color:var(--crema-2); }
.cuerpo.centro { text-align:center; }
.num { font:800 150px/0.8 var(--font-display); color:var(--oro); letter-spacing:-.05em; }
.chat { display:flex; flex-direction:column; gap:12px; }
.portada-chat { margin:auto 0; }
.mensaje .chat { margin:auto 0; }
.lista { margin-top:auto; margin-bottom:10px; background:#111B21; border-radius:28px; padding:8px 0; box-shadow:0 20px 60px rgba(0,0,0,.35); }
.fila { position:relative; display:flex; gap:22px; align-items:center; padding:22px 28px; border-bottom:1px solid rgba(233,237,239,.08); }
.fila:last-child { border-bottom:0; }
.fila .av { width:72px; height:72px; flex:none; border-radius:50%; background:#2C5378; display:grid; place-items:center; font:800 32px var(--font-display); color:var(--crema-hi); }
.fila .fx { flex:1; min-width:0; }
.fila .nom { display:flex; justify-content:space-between; font:700 32px var(--font-body); color:#E9EDEF; }
.fila .nom .h { font:500 22px var(--font-body); color:rgba(233,237,239,.55); }
.fila .ult { margin-top:4px; font:500 28px var(--font-body); color:rgba(233,237,239,.7); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.fila.tu { outline:4px solid var(--oro); outline-offset:-4px; border-radius:20px; }
.fila.tu .av { background:var(--oro); color:var(--tinta); }
.fila .nota { position:absolute; right:24px; bottom:-18px; background:var(--oro); color:var(--tinta); font:800 20px var(--font-body); letter-spacing:.1em; text-transform:uppercase; padding:6px 14px; border-radius:999px; z-index:2; }
.burb { position:relative; max-width:84%; padding:22px 28px 36px; border-radius:24px; font:500 42px/1.3 var(--font-body); box-shadow:0 10px 30px rgba(0,0,0,.28); }
.burb .hora { position:absolute; right:18px; bottom:8px; font:500 20px var(--font-body); color:rgba(233,237,239,.6); display:flex; align-items:center; gap:4px; }
.burb .chk { width:20px; height:14px; color:#53BDEB; }
.burb.entra { align-self:flex-start; background:#202C33; color:#E9EDEF; border-top-left-radius:6px; }
.burb.sale { align-self:flex-end; background:#005C4B; color:#E9EDEF; border-top-right-radius:6px; }
.burb.mala { opacity:.55; filter:saturate(.4); }
.burb.tachada .txt { text-decoration:line-through; text-decoration-color:var(--oro); text-decoration-thickness:5px; }
.burb.buena { outline:4px solid var(--oro); outline-offset:4px; }
.etq { align-self:flex-end; display:flex; align-items:center; gap:8px; margin-top:18px; font:800 24px var(--font-body); letter-spacing:.12em; text-transform:uppercase; }
.etq svg { width:28px; height:28px; }
.etq.no { color:var(--lino); opacity:.75; } .etq.si { color:var(--oro); }
.por { margin-top:auto; padding-top:26px; border-top:2px solid rgba(236,225,203,.18); font:500 33px/1.38 var(--font-body); color:var(--crema-2); }
.puntos { list-style:none; counter-reset:p; margin:auto 0; display:flex; flex-direction:column; gap:40px; }
.puntos li { counter-increment:p; display:flex; gap:28px; align-items:baseline; font:600 46px/1.25 var(--font-body); padding-bottom:36px; border-bottom:2px solid rgba(236,225,203,.12); }
.puntos li:last-child { border-bottom:0; padding-bottom:0; }
.puntos li::before { content:counter(p, decimal-leading-zero); font:800 40px var(--font-display); color:var(--oro); min-width:64px; }
.placa { align-self:center; margin-top:70px; width:250px; height:250px; border-radius:64px; background:var(--crema); display:grid; place-items:center; box-shadow:0 0 90px rgba(227,178,62,.35), 0 30px 60px rgba(0,0,0,.35); }
.placa img { width:170px; }
.portada .burb { font-size:48px; }
.pide { margin-top:auto; align-self:center; padding:22px 40px; border-radius:999px; background:var(--oro); color:var(--tinta); font:800 34px var(--font-body); }
.pide .oro { color:var(--tinta); }
.pie { position:absolute; left:84px; right:84px; bottom:64px; height:50px; display:flex; align-items:center; justify-content:space-between; }
.pie .marca { height:36px; opacity:.9; }
.prog { display:flex; gap:8px; }
.prog i { display:block; width:26px; height:6px; border-radius:3px; background:rgba(236,225,203,.22); }
.prog i.ya { background:rgba(227,178,62,.5); } .prog i.on { background:var(--oro); width:46px; }
.desliza { display:flex; align-items:center; gap:10px; font:700 24px var(--font-body); color:var(--crema-2); letter-spacing:.06em; min-width:150px; justify-content:flex-end; }
.desliza svg { width:30px; height:30px; color:var(--oro); }
`;

function main() {
  const dir = resolve(process.argv[2] || ".");
  const c = JSON.parse(readFileSync(join(dir, "carrusel.json"), "utf8"));
  const out = join(dir, "proyecto");
  for (const d of ["assets/fonts", "assets/logos"]) mkdirSync(join(out, d), { recursive: true });
  for (const f of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", f), join(out, "assets/fonts", f));
  for (const f of readdirSync(join(BRAND, "logos"))) copyFileSync(join(BRAND, "logos", f), join(out, "assets/logos", f));
  const t = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
  const tokens = [
    `@font-face { font-family:"${t.font.display.familia}"; src:url("assets/${t.font.display.archivo}") format("woff2"); font-weight:${t.font.display.pesos}; }`,
    `@font-face { font-family:"${t.font.body.familia}"; src:url("assets/${t.font.body.archivo}") format("woff2"); font-weight:${t.font.body.pesos}; }`,
    ":root {", ...Object.entries(t.color).map(([k, v]) => `--${k}:${v};`), `--font-display:"${t.font.display.familia}", sans-serif; --font-body:"${t.font.body.familia}", sans-serif; }`,
  ].join("\n");
  const n = c.diapositivas.length;
  const html = `<!doctype html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1440">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
${tokens}
${CSS}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${n}" data-width="1080" data-height="1440">
${c.diapositivas.map((d, i) => diapositiva(d, i, n)).join("\n")}
</div>
<script>
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
${c.diapositivas.map((_, i) => `tl.set("#d${i}", { visibility: "visible" }, ${i}); tl.set("#d${i}", { visibility: "hidden" }, ${i + 1});`).join("\n")}
tl.set({}, {}, ${n});
window.__timelines["main"] = tl; tl.seek(0);
</script></body></html>`;
  writeFileSync(join(out, "index.html"), html);
  writeFileSync(join(out, "meta.json"), JSON.stringify({ id: basename(dir), name: basename(dir) }, null, 2));
  writeFileSync(join(out, "hyperframes.json"), JSON.stringify({ paths: { assets: "assets" } }, null, 2));
  // Pie de foto listo para pegar.
  writeFileSync(join(dir, "PIE.txt"), (c.pie || "") + "\n");
  console.log(`${n} diapositivas · instantes: ${c.diapositivas.map((_, i) => i + 0.5).join(",")}`);
}
main();
