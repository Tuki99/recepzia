// Los 3 modelos de carrusel de Recepzia (18-dic-2026): editorial, mostrador y ticket.
// Comparten un sistema visual sacado del logotipo:
//   · Membrete de recepción arriba (mono, con regla fina): «Recepción · nº 2147 · jue 23:10».
//   · Arco de la cúpula como motivo de fondo y la píldora de la base en etiquetas y pie.
//   · Escala tipográfica corta: kicker mono 24 · texto Hanken 38 · título Bricolage 88–112 ·
//     héroe Fraunces cursiva 190–210. Una sola pieza protagonista por diapositiva.
//   · Acento: sobre azul, oro; sobre crema, navy-mid con rotulador oro (el oro no va como texto en crema).
//   · Márgenes de 84 px; todo alineado a la izquierda salvo el ticket.
//
//   node contenido/carrusel/modelos.mjs  → contenido/carrusel/prototipos/{modelos, video-*}
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "../motor/campana.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "../..");
const BRAND = join(RAIZ, "brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const OUT = join(AQUI, "prototipos");
const NAVY = "#16324F", ORO = "#E3B23E", CREMA = "#F5EDDD";

// ---------- piezas ----------
function campana({ claro = false, pose = "normal", ancho = 240 } = {}) {
  const m = claro ? NAVY : CREMA;
  const cuerpo = `<rect x="100" y="26" width="40" height="18" rx="9" fill="${m}"/><rect x="115" y="42" width="10" height="16" rx="5" fill="${m}"/><path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="${ORO}" stroke-width="14" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="${m}" stroke-width="12"/>`;
  const sombra = `<ellipse cx="120" cy="184" rx="66" ry="6" fill="#000" opacity="${claro ? 0.16 : 0.45}" filter="url(#dif)"/>`;
  let extra = "", g = cuerpo;
  if (pose === "dormida") {
    g = `<g transform="rotate(-8 76 172)">${cuerpo}</g>`;
    extra = `<g font-family="Bricolage Grotesque" font-weight="800" fill="${claro ? "#2C5378" : "#ECE1CB"}"><text x="200" y="44" font-size="40">z</text><text x="226" y="12" font-size="30" opacity=".7">z</text><text x="246" y="-14" font-size="22" opacity=".45">z</text></g>`;
  }
  if (pose === "suena") extra = [0, 1].map((k) => `<path d="M${30 - k * 26} 122 A${90 + k * 26} ${90 + k * 26} 0 0 1 ${210 + k * 26} 122" fill="none" stroke="${ORO}" stroke-width="${3 - k}" stroke-linecap="round" opacity="${0.55 - k * 0.25}"/>`).join("");
  return `<svg class="cmp" viewBox="-60 -60 360 290" width="${ancho * 1.5}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="dif" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter></defs>${sombra}${extra}${g}</svg>`;
}
const arco = (st, op = 0.14, grosor = 14) => `<svg class="arco" style="${st}" viewBox="44 52 152 78" xmlns="http://www.w3.org/2000/svg"><path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="${ORO}" stroke-width="${grosor}" stroke-linecap="round" opacity="${op}"/></svg>`;
const memb = (izq, der) => `<div class="memb"><span>${izq}</span><span><i class="pt"></i>${der}</span></div>`;
const pie = (i, n, tema) => `<div class="pie"><img src="assets/logos/${tema === "navy" ? "wordmark-crema.svg" : "wordmark.svg"}" alt=""><div class="prog">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div class="desl">${i < n - 1 ? "Desliza <b>→</b>" : "Guárdalo"}</div></div>`;
const TICK = `<svg width="28" height="15" viewBox="0 0 26 14"><path d="M1 7l4 4 8-9M9 11l1 0 8-9" fill="none" stroke="#53BDEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const burb = (lado, txt, hora, cls = "") => `<div class="b ${lado} ${cls}"><span class="t">${txt}</span><span class="h">${hora}${lado === "s" ? " " + TICK : ""}</span></div>`;

const RUIDO = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

function tokens() {
  const t = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
  return [
    `@import url("https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@1,9..144,300..600,0..100,0..1&family=JetBrains+Mono:wght@500;700&family=Inter+Tight:wght@500..800&family=Inter:wght@400..700&family=Archivo:wdth,wght@62..125,400..900&family=Newsreader:ital,opsz,wght@0,6..72,400..800;1,6..72,400..800&family=Geist:wght@400..800&family=Instrument+Serif:ital@0;1&display=block");`,
    `@font-face { font-family:"${t.font.display.familia}"; src:url("assets/${t.font.display.archivo}") format("woff2"); font-weight:${t.font.display.pesos}; }`,
    `@font-face { font-family:"${t.font.body.familia}"; src:url("assets/${t.font.body.archivo}") format("woff2"); font-weight:${t.font.body.pesos}; }`,
    ":root {", ...Object.entries(t.color).map(([k, v]) => `--${k}:${v};`), `--font-display:"${t.font.display.familia}", sans-serif; --font-body:"${t.font.body.familia}", sans-serif; --serif:"Fraunces", serif; --mono:"JetBrains Mono", monospace; --font-label:var(--font-body); }`,
  ].join("\n");
}

const CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1440px; overflow:hidden; background:var(--tinta); }
#root { position:relative; width:1080px; height:1440px; overflow:hidden; font-family:var(--font-body); }
.dia { position:absolute; inset:0; overflow:hidden; visibility:hidden; }
.dia > * { position:absolute; }
.navy { color:var(--crema-hi); --tx2:rgba(236,225,203,.9); --ac:var(--oro); --regla:rgba(236,225,203,.3); --pie-bg:#0F2233;
  background:radial-gradient(ellipse 90% 60% at 85% 0%, rgba(44,83,120,.55), rgba(44,83,120,0) 70%), radial-gradient(ellipse 70% 50% at 0% 100%, rgba(227,178,62,.07), rgba(227,178,62,0) 70%), var(--tinta); }
.crema { color:var(--tinta); --tx2:#2c3a48; --ac:var(--navy-mid); --regla:rgba(15,34,51,.26); --pie-bg:#F3EADA;
  background:radial-gradient(ellipse 90% 60% at 100% 0%, rgba(255,255,255,.75), rgba(255,255,255,0) 70%), radial-gradient(ellipse 100% 70% at 0% 100%, rgba(200,146,42,.10), rgba(200,146,42,0) 70%), #F3EADA; }
.grano { inset:0; opacity:.07; mix-blend-mode:overlay; background-image:url("${RUIDO}"); pointer-events:none; z-index:40; }
.crema .grano { opacity:.16; mix-blend-mode:multiply; }

/* Sistema */
.memb { left:84px; right:84px; top:60px; display:flex; justify-content:space-between; align-items:center; padding-bottom:20px; border-bottom:2px solid var(--regla); font:600 21px var(--font-label); letter-spacing:.16em; text-transform:uppercase; color:var(--tx2); z-index:30; }
.memb .pt { display:inline-block; width:10px; height:10px; border-radius:50%; background:var(--oro); margin-right:12px; vertical-align:1px; }
.k { left:84px; font:700 24px var(--font-label); letter-spacing:.16em; text-transform:uppercase; color:var(--ac); z-index:10; }
.navy .k { color:var(--oro); }
.t1 { left:84px; right:84px; font-family:var(--font-display); font-weight:var(--tw, 700); font-stretch:var(--tst, 100%); letter-spacing:var(--tls, -.04em); line-height:.98; z-index:10; }
.p { left:84px; width:820px; font:500 38px/1.38 var(--font-body); color:var(--tx2); z-index:10; }
.hero { left:66px; right:60px; font-family:var(--serif); font-style:italic; font-weight:400; font-variation-settings:"opsz" 144, "SOFT" 30, "WONK" 1; letter-spacing:-.025em; line-height:1; white-space:nowrap; z-index:10; }
.mk { white-space:nowrap; }
.navy .mk { color:var(--oro); }
.crema .mk { color:var(--navy-mid); background:linear-gradient(180deg, transparent 64%, rgba(227,178,62,.6) 64%, rgba(227,178,62,.6) 90%, transparent 90%); padding:0 .06em; margin:0 -.06em; }
.arco { pointer-events:none; z-index:1; }
.pie { left:0; right:0; bottom:0; height:150px; padding:0 84px 50px; display:flex; align-items:flex-end; justify-content:space-between; z-index:30; background:linear-gradient(180deg, transparent, var(--pie-bg) 60%); }
.pie img { height:34px; }
.prog { display:flex; gap:8px; margin-bottom:10px; } .prog i { width:30px; height:12px; border-radius:6px; border:2px solid currentColor; opacity:.3; } .prog i.on { width:54px; border-color:var(--oro); background:var(--oro); opacity:1; }
.desl { font:700 21px var(--font-label); letter-spacing:.12em; text-transform:uppercase; padding:9px 20px; border:2px solid var(--regla); border-radius:40px; color:var(--tx2); }
.desl b { color:var(--oro); }

/* WhatsApp */
.b { max-width:88%; padding:18px 24px 34px; border-radius:24px; font:500 38px/1.28 var(--font-body); color:#E9EDEF; position:relative; }
.b .h { position:absolute; right:16px; bottom:8px; font:500 19px var(--font-body); opacity:.65; display:flex; gap:6px; align-items:center; }
.b.e { align-self:flex-start; background:#202C33; border-top-left-radius:6px; }
.b.s { align-self:flex-end; background:#005C4B; border-top-right-radius:6px; }
.b.mal { opacity:.62; } .b.mal .t { text-decoration:line-through; text-decoration-color:var(--oro); text-decoration-thickness:4px; }
.b.bien { box-shadow:0 0 0 4px var(--oro); }
.panel { background:#0B141A; border-radius:40px; padding:44px 36px; display:flex; flex-direction:column; gap:22px; box-shadow:0 30px 60px rgba(8,18,28,.35); z-index:8; }
.panel .cab { font:700 22px var(--font-label); letter-spacing:.14em; text-transform:uppercase; color:#8696A0; margin-bottom:4px; }

/* C · Editorial */
.hw { position:relative; display:inline-block; } .tacha { position:absolute; left:-3%; width:106%; top:34%; height:.4em; overflow:visible; }
.nota { background:#FFFDF7; color:#1b2733; border-radius:22px; padding:30px 34px 32px; box-shadow:0 26px 44px rgba(10,20,30,.28); z-index:9; }
.nota .meta { font:700 20px var(--font-label); letter-spacing:.14em; text-transform:uppercase; color:#6A7682; margin-bottom:10px; }
.nota .tx { font:500 36px/1.3 var(--font-body); }
.cinta { position:absolute; width:150px; height:42px; top:-20px; left:50%; margin-left:-75px; transform:rotate(-4deg); background:rgba(227,178,62,.5); }
.menos { font:800 360px/.82 var(--font-display); letter-spacing:-.07em; color:transparent; -webkit-text-stroke:5px var(--oro); z-index:5; }
.crema .menos { -webkit-text-stroke-color:var(--navy-mid); }
.etq { font-family:var(--serif); font-style:italic; font-size:64px; font-variation-settings:"opsz" 144, "SOFT" 30, "WONK" 1; z-index:6; }

/* A · Mostrador */
.madera { left:-20px; right:-20px; top:720px; bottom:-20px; z-index:2; }
.navy .madera { background:repeating-linear-gradient(176deg, rgba(0,0,0,0) 0 22px, rgba(0,0,0,.14) 22px 24px, rgba(0,0,0,0) 24px 51px, rgba(255,210,150,.04) 51px 53px), linear-gradient(180deg, #43301f 0%, #2b1c10 40%, #160e07 100%); box-shadow:inset 0 6px 0 #5f4229, inset 0 16px 30px rgba(0,0,0,.45); }
.crema .madera { background:repeating-linear-gradient(176deg, rgba(0,0,0,0) 0 22px, rgba(90,50,20,.10) 22px 24px, rgba(0,0,0,0) 24px 51px, rgba(255,255,255,.16) 51px 53px), linear-gradient(180deg, #d6b48c 0%, #c29a70 45%, #a37a52 100%); box-shadow:inset 0 6px 0 #e6caa6, inset 0 16px 30px rgba(80,40,10,.2); }
.movil-p { left:110px; top:610px; width:540px; height:980px; transform:perspective(2200px) rotateX(36deg) rotateZ(-8deg); transform-origin:50% 40%; z-index:4; }
.movil { position:absolute; inset:0; border-radius:64px; background:#0b0f14; border:12px solid #1d2630; box-shadow:0 40px 60px rgba(0,0,0,.5); overflow:hidden; }
.movil .pant { position:absolute; inset:0; background:#0B141A; padding:56px 28px; display:flex; flex-direction:column; gap:18px; }

/* B · Ticket */
.ticket-s { left:190px; width:700px; transform:rotate(-1.6deg); filter:drop-shadow(0 30px 40px rgba(5,15,25,.35)); z-index:6; }
.crema .ticket-s { filter:drop-shadow(0 26px 34px rgba(90,60,20,.22)); }
.ticket { --z:16px; background:#FFFDF7; color:#16222e; padding:60px 54px 64px; font:500 27px/1.55 var(--mono);
  -webkit-mask:conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top/calc(2*var(--z)) 51% repeat-x, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom/calc(2*var(--z)) 51% repeat-x; }
.ticket .tc { text-align:center; } .ticket .tc .cmp { display:block; margin:0 auto -10px; }
.ticket .marca { font:700 30px var(--mono); letter-spacing:.24em; }
.ticket .peq { font-size:20px; letter-spacing:.12em; opacity:.6; }
.ticket hr { border:0; border-top:3px dashed rgba(22,34,46,.32); margin:22px 0; }
.ln { display:flex; gap:14px; align-items:baseline; } .ln .dots { flex:1; border-bottom:3px dotted rgba(22,34,46,.3); transform:translateY(-8px); }
.ln .hh { opacity:.55; }
.ln.tot { font-weight:700; font-size:32px; }
.zona { height:150px; }
.sello { position:absolute; z-index:7; font:800 58px var(--font-display); letter-spacing:.03em; text-transform:uppercase; padding:8px 26px; border:7px solid currentColor; border-radius:999px; opacity:.96; white-space:nowrap; }
.sello.malo { color:#B23A22; } .sello.bueno { color:#2C5378; }
`;

// ---------- Modelos ----------
const N = 8; // diapositivas del carrusel de ejemplo

function editorialPortada(tema) {
  const claro = tema === "crema";
  return `${memb("Recepción · nº 2147", "jue · 23:10")}
  <div class="k" style="top:178px">Le contestaste a Marcos:</div>
  <div class="hero fit" style="top:212px;font-size:206px"><span class="hw">«Llámame»<svg class="tacha" viewBox="0 0 968 110" preserveAspectRatio="none"><path d="M14 74 C 260 46, 560 84, 954 30" fill="none" stroke="${ORO}" stroke-width="18" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></span></div>
  ${arco("left:560px;top:540px;width:470px", claro ? 0.75 : 0.6, 6)}
  <div class="nota" style="left:84px;top:630px;width:540px;transform:rotate(-2.5deg)"><div class="cinta"></div><div class="meta">WhatsApp · Marcos · 21:47</div><div class="tx">¿Tenéis hueco mañana por la tarde?</div></div>
  <div style="left:430px;top:500px;z-index:12">${campana({ claro, pose: "dormida", ancho: 150 })}</div>
  <div class="menos" style="right:76px;top:600px">−1</div>
  <div class="etq" style="right:90px;top:922px">cliente</div>
  <div class="t1" style="top:1078px;font-size:86px">Y se fue a la de <span class="mk">enfrente.</span></div>
  ${pie(0, N, tema)}`;
}
function editorialInterior(tema) {
  const claro = tema === "crema";
  return `${memb("Regla 01 / 05", "Lo que sí funciona")}
  <div class="k" style="top:178px">Regla nº 1</div>
  <div class="hero" style="top:214px;font-size:196px">Dos horas</div>
  ${arco("left:740px;top:640px;width:250px", claro ? 0.8 : 0.65, 6)}
  <div class="t1" style="top:430px;font-size:118px"><span class="mk">concretas.</span></div>
  <div class="p" style="top:590px">Nada de «llámame». Dale dos opciones y que solo tenga que elegir.</div>
  <div class="panel" style="left:84px;right:84px;top:800px"><div class="cab">Marcos · 21:47</div>${burb("e", "¿Tenéis hueco mañana por la tarde?", "21:47")}${burb("s", "¡Claro! Mañana a las 17:00 o a las 18:30. ¿Cuál te va?", "21:47", "bien")}</div>
  <div style="left:800px;top:680px;z-index:12">${campana({ claro, pose: "suena", ancho: 130 })}</div>
  ${pie(2, N, tema)}`;
}

function mostradorEscena(tema, bueno) {
  const chat = bueno
    ? burb("e", "¿Tenéis hueco mañana por la tarde?", "21:47") + burb("s", "¡Claro! Mañana a las 17:00 o a las 18:30. ¿Cuál te va?", "21:47", "bien") + burb("e", "17:00 👌", "21:48")
    : burb("e", "¿Tenéis hueco mañana por la tarde?", "21:47") + burb("s", "Llámame y vemos", "23:10", "mal");
  return `<div class="madera"></div><div class="movil-p"><div class="movil"><div class="pant">${chat}</div></div></div>`;
}
function mostradorPortada(tema, { sinCampana = false } = {}) {
  const claro = tema === "crema";
  return `${memb("Recepción · nº 2147", "jue · 23:10")}
  <div class="k" style="top:178px">Jueves, 23:10</div>
  <div class="t1" style="top:222px;font-size:112px">Le contestaste<br><span class="mk">«Llámame».</span></div>
  <div class="p" style="top:478px">Marcos se fue a la de enfrente. Esto es lo que pasó.</div>
  ${mostradorEscena(tema, false)}
  ${sinCampana ? "" : `<div style="left:690px;top:745px;z-index:6">${campana({ claro, pose: "dormida", ancho: 230 })}</div>`}
  ${pie(0, N, tema)}`;
}
function mostradorInterior(tema) {
  const claro = tema === "crema";
  return `${memb("Regla 01 / 05", "Lo que sí funciona")}
  <div class="k" style="top:178px">Lo que le habría hecho quedarse</div>
  <div class="t1" style="top:222px;font-size:112px">Dos horas<br><span class="mk">concretas.</span></div>
  <div class="p" style="top:478px">Solo tiene que elegir. Sin llamadas, sin esperar.</div>
  ${mostradorEscena(tema, true)}
  <div style="left:690px;top:745px;z-index:6">${campana({ claro, pose: "suena", ancho: 230 })}</div>
  ${pie(2, N, tema)}`;
}

function ticketHtml(bueno, { sinSello = false, sello2 = false } = {}) {
  const lineas = bueno
    ? [["21:47", "Marcos: ¿hueco mañana?"], ["21:47", "Tú: ¿17:00 o 18:30?"], ["21:48", "Marcos: 17:00"], ["21:48", "Cita reservada"]]
    : [["21:47", "Marcos: ¿hueco mañana?"], ["22:30", "Sin respuesta"], ["23:10", "Tú: «Llámame y vemos»"], ["23:11", "Marcos reserva enfrente"]];
  const tot = bueno
    ? `<div class="ln tot"><span>CLIENTES</span><span class="dots"></span><span>+1</span></div><div class="ln"><span>Respuesta</span><span class="dots"></span><span>1 min</span></div>`
    : `<div class="ln tot"><span>CLIENTES</span><span class="dots"></span><span>−1</span></div><div class="ln"><span>Corte*</span><span class="dots"></span><span>15,00 €</span></div><div class="ln"><span>Una vez por semana*</span><span class="dots"></span><span>780 €/año</span></div>`;
  return `<div class="ticket">
    <div class="tc">${campana({ claro: true, ancho: 92 })}<div class="marca">RECEPZIA</div><div class="peq">RECEPCIÓN · JUEVES · Nº 2147</div></div>
    <hr>${lineas.map(([h, t]) => `<div class="ln"><span class="hh">${h}</span><span>${t}</span></div>`).join("")}<hr>${tot}<hr>
    <div class="zona"></div>
    <div class="tc peq">${bueno ? "GRACIAS POR CONTESTAR A TIEMPO" : "*IMPORTES DE EJEMPLO"}</div>
  </div>
  ${sinSello ? "" : bueno ? `<div class="sello bueno" style="left:150px;bottom:110px;transform:rotate(-8deg)">Reservado</div>` : `<div class="sello malo" style="left:96px;bottom:110px;transform:rotate(-8deg)">No contestado</div>`}
  ${sello2 ? `<div class="sello bueno" id="sello2" style="left:150px;bottom:104px;transform:rotate(-5deg);opacity:0">Reservado</div>` : ""}`;
}
function ticketPortada(tema, opts = {}) {
  return `${memb("Recepción · ticket nº 2147", "jue · 23:11")}
  <div class="k" style="top:178px">La cuenta de contestar</div>
  <div class="t1" style="top:220px;font-size:112px"><span class="mk">«Llámame»</span></div>
  ${arco("left:-90px;top:1060px;width:420px", tema === "crema" ? 0.75 : 0.6, 6)}
  <div class="ticket-s" style="top:400px">${ticketHtml(false, opts)}</div>
  ${pie(0, N, tema)}`;
}
function ticketInterior(tema) {
  return `${memb("Regla 01 / 05", "La misma noche")}
  <div class="k" style="top:178px">La misma noche, contestando bien</div>
  <div class="t1" style="top:220px;font-size:112px"><span class="mk">+1 cliente.</span></div>
  <div class="ticket-s" style="top:400px">${ticketHtml(true)}</div>
  ${pie(2, N, tema)}`;
}

function cierre(tema) {
  const claro = tema === "crema";
  return `${memb("Recepzia", "Recepción 24 h")}
  ${arco("left:250px;top:150px;width:580px", claro ? 0.8 : 0.65, 5)}
  <div style="left:300px;top:230px;z-index:6">${campana({ claro, pose: "suena", ancho: 320 })}</div>
  <div class="t1" style="top:670px;font-size:96px">¿Y si esto lo contestara <span class="mk">alguien por ti?</span></div>
  <div class="p" style="top:990px">Recepzia contesta tu WhatsApp en segundos y a cualquier hora, mirando tu agenda.</div>
  <div class="k" style="top:1140px;padding:16px 28px;border:3px solid var(--oro);border-radius:60px">Guárdalo y pásaselo a tu equipo</div>
  ${pie(N - 1, N, tema)}`;
}

// ---------- documento ----------
function documento(cuerpos, total, extraHead = "", extraBody = "", script = "") {
  return `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=1440">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
${tokens()}
${CSS}
${extraHead}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="1440">
${cuerpos}
${extraBody}
</div>
<script>
// Los héroes que no quepan se encogen hasta caber (cuando ya están cargadas las fuentes).
const __ajusta = () => document.querySelectorAll(".fit").forEach((el) => { let s = parseFloat(getComputedStyle(el).fontSize); while (el.scrollWidth > el.clientWidth + 2 && s > 60) { s -= 4; el.style.fontSize = s + "px"; } });
__ajusta(); document.fonts && document.fonts.ready.then(__ajusta);
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
${script}
tl.set({}, {}, ${total});
window.__timelines["main"] = tl; tl.seek(0);
</script></body></html>`;
}
function preparar(dir) {
  for (const d of ["assets/fonts", "assets/logos", "assets/sfx"]) mkdirSync(join(dir, d), { recursive: true });
  for (const f of readdirSync(join(BRAND, "fonts"))) copyFileSync(join(BRAND, "fonts", f), join(dir, "assets/fonts", f));
  for (const f of readdirSync(join(BRAND, "logos"))) copyFileSync(join(BRAND, "logos", f), join(dir, "assets/logos", f));
  writeFileSync(join(dir, "meta.json"), JSON.stringify({ id: "modelo", name: "modelo" }));
  writeFileSync(join(dir, "hyperframes.json"), JSON.stringify({ paths: { assets: "assets" } }));
}
const SELLO_SVG = `<svg width="0" height="0" style="position:absolute"><filter id="tinta-sello"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.2 1.6"/><feComposite in="SourceGraphic" operator="in"/></filter></svg>`;
const seccion = (tema, html, i, vis = false) => `<section class="dia ${tema}" id="d${i}"${vis ? ' style="visibility:visible"' : ""}>${SELLO_SVG}${html}<div class="grano"></div></section>`;

// ---------- estáticos ----------
const diap = [];
const pon = (nombre, tema, html) => diap.push({ nombre, tema, html });
pon("C-editorial-1-portada-azul", "navy", editorialPortada("navy"));
pon("C-editorial-1-portada-crema", "crema", editorialPortada("crema"));
pon("C-editorial-2-interior-crema", "crema", editorialInterior("crema"));
pon("C-editorial-2-interior-azul", "navy", editorialInterior("navy"));
pon("A-mostrador-1-portada-azul", "navy", mostradorPortada("navy"));
pon("A-mostrador-1-portada-crema", "crema", mostradorPortada("crema"));
pon("A-mostrador-2-interior-crema", "crema", mostradorInterior("crema"));
pon("B-ticket-1-portada-crema", "crema", ticketPortada("crema"));
pon("B-ticket-1-portada-azul", "navy", ticketPortada("navy"));
pon("B-ticket-2-interior-azul", "navy", ticketInterior("navy"));
pon("Z-cierre-azul", "navy", cierre("navy"));
pon("Z-cierre-crema", "crema", cierre("crema"));
{
  const dir = join(OUT, "modelos");
  preparar(dir);
  const script = diap.map((_, i) => `tl.set("#d${i}", { visibility: "visible" }, ${i}); tl.set("#d${i}", { visibility: "hidden" }, ${i + 1});`).join("\n");
  writeFileSync(join(dir, "index.html"), documento(diap.map((d, i) => seccion(d.tema, d.html, i)).join("\n"), diap.length, "", "", script));
  writeFileSync(join(dir, "nombres.json"), JSON.stringify(diap.map((d) => d.nombre)));
}

// ---------- vídeos: la imagen es fija, solo actúa la campana ----------
const POS = `["#cb-pos", "#cbl-pos"]`;
// Coloca la campana animada exactamente donde estaba la estática (izq, arriba, ancho de campana()).
const sitio = (izq, arriba, ancho) => { const k = (ancho * 1.5) / 360; return { x: izq + 60 * k, y: arriba + 60 * k, s: k }; };
function video(nombre, tema, html, pasos, total, extra = "") {
  const dir = join(OUT, nombre);
  preparar(dir);
  const L = [...C.inicio(total, true)], S = [], st = {};
  for (const g of pasos) {
    if (g.raw) { L.push(...g.raw); if (g.S) S.push(...g.S); continue; }
    const r = C.accion(g, g.t, st); L.push(...r.L); S.push(...r.S);
  }
  const audios = S.map((s, k) => {
    const f = `${s.sfx}.mp3`;
    const o = [join(RAIZ, "contenido/sonidos", f), join(SFX, f)].find((x) => existsSync(x));
    if (!o) return "";
    copyFileSync(o, join(dir, "assets/sfx", f));
    return `<audio id="a${k}" src="assets/sfx/${f}" data-start="${s.t}" data-duration="${Math.min(2.5, total - s.t).toFixed(2)}" data-track-index="${10 + k}" data-volume="${s.vol ?? 0.4}"></audio>`;
  }).join("\n");
  const head = `${C.css}\n#campana, #campana-luz { z-index:25; }${tema === "crema" ? "\n#campana-luz { display:none; }" : ""}`;
  writeFileSync(join(dir, "index.html"), documento(seccion(tema, html + extra, 0, true), total, head, C.svg(BRAND, { claro: tema === "crema" }) + audios, L.join("\n")));
}
const colocar = (p) => ({ raw: [`tl.set(${POS}, { x: ${p.x}, y: ${p.y}, scale: ${p.s} }, 0);`] });

// C (azul): duerme sobre la nota, se despierta, suena y se queda contestando con luz tenue.
{
  const p = sitio(430, 500, 150);
  const html = editorialPortada("navy").replace(/<div style="left:430px;top:500px;z-index:12">[\s\S]*?<\/svg><\/div>/, "");
  video("video-editorial", "navy", html, [colocar(p), { hacer: "campana-duerme", t: 0.1, ciclos: 2 }, { hacer: "campana-despierta", t: 2.7 }, { hacer: "campana-brilla", t: 4.2, duracion: 2.4 }], 7);
}
// A (azul): igual, sobre el mostrador.
{
  const p = sitio(690, 745, 230);
  video("video-mostrador", "navy", mostradorPortada("navy", { sinCampana: true }), [colocar(p), { hacer: "campana-duerme", t: 0.1, ciclos: 2 }, { hacer: "campana-despierta", t: 2.7 }, { hacer: "campana-brilla", t: 4.2, duracion: 2.4 }], 7);
}
// B (crema): la campana entra, salta sobre el ticket y lo sella «Reservado».
{
  const casa = { x: 850, y: 268, s: 0.62 }, golpe = { x: 300, y: 1020, s: 0.9 };
  video("video-ticket", "crema", ticketPortada("crema", { sello2: true }), [
    colocar(casa),
    { hacer: "campana-aparece", t: 0.2 },
    { hacer: "campana-suena", t: 1.6, vol: 0.35 },
    { raw: [
      `tl.to(${POS}, { x: ${golpe.x}, y: ${golpe.y}, scale: ${golpe.s}, duration: 0.7, ease: "power3.inOut" }, 2.6);`,
      `tl.to("#cb-salto", { y: -110, duration: 0.35, ease: "power2.out" }, 2.6); tl.to("#cb-salto", { y: 0, duration: 0.33, ease: "power2.in" }, 2.95);`,
      `tl.to("#cb-cuerpo", { scaleY: 0.88, scaleX: 1.07, duration: 0.07, ease: "power2.out" }, 3.28); tl.to("#cb-cuerpo", { scaleY: 1, scaleX: 1, duration: 0.55, ease: "elastic.out(1, 0.45)" }, 3.35);`,
      `tl.fromTo("#sello2", { opacity: 0, scale: 1.5 }, { opacity: 0.88, scale: 1, duration: 0.14, ease: "power4.in", immediateRender: false }, 3.18);`,
      `tl.to(".sello.malo", { opacity: 0.18, duration: 0.25 }, 3.34);`,
      `tl.to(${POS}, { x: ${casa.x}, y: ${casa.y}, scale: ${casa.s}, duration: 0.75, ease: "power3.inOut" }, 4.1);`,
      `tl.to("#cb-salto", { y: -80, duration: 0.36, ease: "power2.out" }, 4.1); tl.to("#cb-salto", { y: 0, duration: 0.36, ease: "power2.in" }, 4.46);`,
    ], S: [{ t: 2.6, sfx: "whoosh-short", vol: 0.2 }, { t: 3.3, sfx: "impact-bass-1", vol: 0.35 }, { t: 4.1, sfx: "whoosh-short", vol: 0.16 }] },
    { hacer: "campana-brilla", t: 5.0, duracion: 1.8 },
  ], 7.2);
}

// ---------- lámina de pares tipográficos (18-dic-2026) ----------
// Alberto descarta la mono y Bricolage en los carruseles; elige viendo. El ticket conserva su mono
// porque imita un ticket impreso.
const PARES = [
  ["1-inter-tight-fraunces", "--font-display:'Inter Tight'; --font-body:'Inter'; --tw:700; --tls:-.045em;"],
  ["2-archivo-ancha-fraunces", "--font-display:'Archivo'; --font-body:'Hanken Grotesk'; --tw:800; --tst:118%; --tls:-.03em;"],
  ["3-newsreader-todo-serif", "--font-display:'Newsreader'; --font-body:'Inter'; --serif:'Newsreader'; --tw:600; --tls:-.025em;"],
  ["4-geist-instrument-serif", "--font-display:'Geist'; --font-body:'Geist'; --serif:'Instrument Serif'; --tw:700; --tls:-.05em;"],
];
{
  const dir = join(OUT, "lamina");
  preparar(dir);
  const L = [];
  for (const [n, vars] of PARES) for (const [tema, html, q] of [["navy", editorialPortada("navy"), "portada-azul"], ["crema", editorialInterior("crema"), "interior-crema"], ["crema", mostradorInterior("crema"), "mostrador-crema"]]) L.push({ nombre: `${n}-${q}`, tema, html, vars });
  const cuerpos = L.map((d, i) => `<section class="dia ${d.tema}" id="d${i}" style="${d.vars}">${SELLO_SVG}${d.html}<div class="grano"></div></section>`).join("\n");
  const script = L.map((_, i) => `tl.set("#d${i}", { visibility: "visible" }, ${i}); tl.set("#d${i}", { visibility: "hidden" }, ${i + 1});`).join("\n");
  writeFileSync(join(dir, "index.html"), documento(cuerpos, L.length, "", "", script));
  writeFileSync(join(dir, "nombres.json"), JSON.stringify(L.map((d) => d.nombre)));
}
console.log(`${diap.length} estáticos: ${diap.map((d) => d.nombre).join(", ")}`);
