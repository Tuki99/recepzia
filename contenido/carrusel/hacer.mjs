// Motor de carruseles v2 (18-dic-2026): el sistema visual de Recepzia aplicado a un carrusel completo.
//   node contenido/carrusel/hacer.mjs contenido/carruseles/<id>
// Lee <id>/carrusel2.json y escribe:
//   <id>/proyecto/          composición con todas las diapositivas fijas (1 s cada una) → PNG con `hyperframes snapshot`
//   <id>/proyecto-portada/  la portada en vídeo (la imagen es fija; solo actúa la campana) → MP4 con `hyperframes render`
//   <id>/PIE.txt            el texto del post
//
// Sistema (decidido con Alberto):
//   · Títulos Archivo 800 al 118 % (marca desde el 18-dic); texto Hanken; acentos en Fraunces cursiva.
//   · Membrete de recepción arriba; pie con logotipo, progreso en píldoras y «Desliza».
//   · Portada en azul noche; las diapositivas con texto en crema.
//   · Acento: oro sobre azul; sobre crema, navy-mid con rotulador oro (el oro no va como texto sobre crema).
//   · Nada de opacidades bajas: lo que está, se ve.
//   · Los bloques de texto fluyen en columna (no hay posiciones fijas que se pisen al cambiar un texto).
// Tipos de diapositiva: portada-editorial · historia · cuenta · regla · plantilla · resumen · cierre · story y story-chat (historias de Instagram, 1080×1920).
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "../motor/campana.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "../..");
const BRAND = join(RAIZ, "brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const NAVY = "#16324F", ORO = "#E3B23E", CREMA = "#F5EDDD";

let ALTO = 1440; // 1920 con "formato": "historia"
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const md = (s = "") => esc(s).replace(/\*([^*]+)\*/g, '<span class="mk">$1</span>');

// ---------- piezas ----------
function campana({ claro = false, pose = "normal", ancho = 240 } = {}) {
  const m = claro ? NAVY : CREMA;
  const cuerpo = `<rect x="100" y="26" width="40" height="18" rx="9" fill="${m}"/><rect x="115" y="42" width="10" height="16" rx="5" fill="${m}"/><path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="${ORO}" stroke-width="14" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="${m}" stroke-width="12"/>`;
  const sombra = `<ellipse cx="120" cy="184" rx="66" ry="6" fill="#000" opacity="${claro ? 0.18 : 0.45}" filter="url(#dif)"/>`;
  let extra = "", g = cuerpo;
  if (pose === "dormida") {
    g = `<g transform="rotate(-8 76 172)">${cuerpo}</g>`;
    extra = `<g font-family="Archivo" font-weight="800" fill="${claro ? "#2C5378" : "#ECE1CB"}"><text x="200" y="44" font-size="40">z</text><text x="226" y="12" font-size="30" opacity=".75">z</text><text x="246" y="-14" font-size="22" opacity=".55">z</text></g>`;
  }
  if (pose === "suena") extra = [0, 1].map((k) => `<path d="M${30 - k * 26} 122 A${90 + k * 26} ${90 + k * 26} 0 0 1 ${210 + k * 26} 122" fill="none" stroke="${ORO}" stroke-width="${3.5 - k}" stroke-linecap="round" opacity="${0.85 - k * 0.3}"/>`).join("");
  return `<svg class="cmp" viewBox="-60 -60 360 290" width="${ancho * 1.5}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="dif" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter></defs>${sombra}${extra}${g}</svg>`;
}
// Dónde queda la campana animada para coincidir con una estática (izq, arriba, ancho de campana()).
const sitio = (izq, arriba, ancho) => { const k = (ancho * 1.5) / 360; return { x: izq + 60 * k, y: arriba + 60 * k, s: k }; };
const arco = (st, grosor = 6) => `<svg class="arco" style="${st}" viewBox="44 52 152 78" xmlns="http://www.w3.org/2000/svg"><path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="${ORO}" stroke-width="${grosor}" stroke-linecap="round"/></svg>`;
const memb = (izq, der) => `<div class="memb"><span>${esc(izq)}</span><span><i class="pt"></i>${esc(der)}</span></div>`;
const TICK = `<svg width="28" height="15" viewBox="0 0 26 14"><path d="M1 7l4 4 8-9M9 11l1 0 8-9" fill="none" stroke="#53BDEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const burb = (lado, txt, hora, cls = "") => `<div class="b ${lado} ${cls}"><span class="t">${md(txt)}</span><span class="h">${esc(hora)}${lado === "s" ? " " + TICK : ""}</span></div>`;
const RUIDO = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

function tokens() {
  const t = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
  const d = t.font.display;
  return [
    `@import url("https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT,WONK@1,9..144,300..600,0..100,0..1&family=JetBrains+Mono:wght@500;700&display=block");`,
    `@font-face { font-family:"${d.familia}"; src:url("assets/${d.archivo}") format("woff2"); font-weight:${d.pesos};${d.anchuras ? ` font-stretch:${d.anchuras};` : ""} }`,
    `@font-face { font-family:"${t.font.body.familia}"; src:url("assets/${t.font.body.archivo}") format("woff2"); font-weight:${t.font.body.pesos}; }`,
    ":root {", ...Object.entries(t.color).map(([k, v]) => `--${k}:${v};`),
    `--font-display:"${d.familia}", sans-serif; --font-body:"${t.font.body.familia}", sans-serif; --serif:"Fraunces", serif; --mono:"JetBrains Mono", monospace;`,
    `--tw:${d.peso || 700}; --tst:${d.anchura || "100%"}; --tls:${d.interletrado || "-0.03em"}; }`,
  ].join("\n");
}

const CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1440px; overflow:hidden; background:var(--tinta); }
#root { position:relative; width:1080px; height:1440px; overflow:hidden; font-family:var(--font-body); }
.dia { position:absolute; inset:0; overflow:hidden; visibility:hidden; }
.dia > * { position:absolute; }
.navy { color:var(--crema-hi); --tx2:rgba(236,225,203,.92); --ac:var(--oro); --regla:rgba(236,225,203,.32); --pie-bg:#0F2233;
  background:radial-gradient(ellipse 90% 60% at 85% 0%, rgba(44,83,120,.55), rgba(44,83,120,0) 70%), radial-gradient(ellipse 70% 50% at 0% 100%, rgba(227,178,62,.08), rgba(227,178,62,0) 70%), var(--tinta); }
.crema { color:var(--tinta); --tx2:#2c3a48; --ac:var(--navy-mid); --regla:rgba(15,34,51,.28); --pie-bg:#F3EADA;
  background:radial-gradient(ellipse 90% 60% at 100% 0%, rgba(255,255,255,.75), rgba(255,255,255,0) 70%), radial-gradient(ellipse 100% 70% at 0% 100%, rgba(200,146,42,.10), rgba(200,146,42,0) 70%), #F3EADA; }
.grano { inset:0; opacity:.07; mix-blend-mode:overlay; background-image:url("${RUIDO}"); pointer-events:none; z-index:40; }
.crema .grano { opacity:.14; mix-blend-mode:multiply; }

/* Membrete y pie */
.memb { left:84px; right:84px; top:60px; display:flex; justify-content:space-between; align-items:center; padding-bottom:20px; border-bottom:2px solid var(--regla); font:600 21px var(--font-body); letter-spacing:.16em; text-transform:uppercase; color:var(--tx2); z-index:30; }
.memb .pt { display:inline-block; width:10px; height:10px; border-radius:50%; background:var(--oro); margin-right:12px; vertical-align:1px; }
.pie { left:0; right:0; bottom:0; height:150px; padding:0 84px 50px; display:flex; align-items:flex-end; justify-content:space-between; z-index:30; background:linear-gradient(180deg, transparent, var(--pie-bg) 62%); }
.pie img { height:34px; }
.prog { display:flex; gap:7px; margin-bottom:10px; } .prog i { width:26px; height:12px; border-radius:6px; border:2px solid currentColor; opacity:.45; } .prog i.on { width:50px; border-color:var(--oro); background:var(--oro); opacity:1; }
.desl { font:700 21px var(--font-body); letter-spacing:.12em; text-transform:uppercase; padding:9px 20px; border:2px solid var(--regla); border-radius:40px; color:var(--tx2); }
.desl b { color:var(--oro); }

/* Tipografía */
.k { font:700 24px var(--font-body); letter-spacing:.16em; text-transform:uppercase; color:var(--ac); }
.navy .k { color:var(--oro); }
.t1 { font-family:var(--font-display); font-weight:var(--tw); font-stretch:var(--tst); letter-spacing:var(--tls); line-height:1.02; }
.p { font:500 38px/1.38 var(--font-body); color:var(--tx2); max-width:860px; }
.hero { font-family:var(--serif); font-style:italic; font-weight:400; font-variation-settings:"opsz" 144, "SOFT" 30, "WONK" 1; letter-spacing:-.02em; line-height:1.05; white-space:nowrap; }
.mk { white-space:nowrap; }
.navy .mk { color:var(--oro); }
.crema .mk { color:var(--navy-mid); background:linear-gradient(180deg, transparent 62%, rgba(227,178,62,.75) 62%, rgba(227,178,62,.75) 90%, transparent 90%); padding:0 .05em; margin:0 -.05em; }
.hw { position:relative; display:inline-block; } .tacha { position:absolute; left:-3%; width:106%; top:36%; height:.4em; overflow:visible; }
.arco { pointer-events:none; z-index:1; }

/* Columna de contenido: entre el membrete y el pie */
.flujo { left:84px; right:84px; top:172px; bottom:172px; display:flex; flex-direction:column; z-index:10; }
.flujo > .k { margin-bottom:22px; }
.flujo > .t1 + .p { margin-top:22px; } .flujo > .hero + .t1 { margin-top:40px; }
.flujo > .p { margin-top:26px; }

/* WhatsApp */
.b { max-width:90%; padding:20px 26px 38px; border-radius:24px; font:500 40px/1.28 var(--font-body); color:#E9EDEF; position:relative; }
.b .mk { color:#FFD47A !important; background:none !important; font-weight:700; }
.b .h { position:absolute; right:16px; bottom:8px; font:500 19px var(--font-body); color:rgba(233,237,239,.75); display:flex; gap:6px; align-items:center; }
.b.e { align-self:flex-start; background:#202C33; border-top-left-radius:6px; }
.b.s { align-self:flex-end; background:#005C4B; border-top-right-radius:6px; }
.b.mal { background:#3A2B2B; } .b.mal .t { text-decoration:line-through; text-decoration-color:var(--oro); text-decoration-thickness:4px; }
.b.bien { box-shadow:0 0 0 4px var(--oro); }
.panel { position:relative; background:#0B141A; border-radius:40px; padding:46px 36px 42px; display:flex; flex-direction:column; gap:24px; box-shadow:0 30px 60px rgba(8,18,28,.3); }
.panel .cab { font:700 21px var(--font-body); letter-spacing:.16em; text-transform:uppercase; color:#AEBAC1; }
.panel .campana { position:absolute; right:26px; top:-128px; }

/* Portada editorial */
.nota { background:#FFFDF7; color:#1b2733; border-radius:22px; padding:30px 34px 32px; box-shadow:0 26px 44px rgba(10,20,30,.3); z-index:9; }
.nota .meta { font:700 20px var(--font-body); letter-spacing:.16em; text-transform:uppercase; color:#5A6674; margin-bottom:10px; }
.nota .tx { font:500 37px/1.3 var(--font-body); }
.cinta { position:absolute; width:150px; height:42px; top:-20px; left:50%; margin-left:-75px; transform:rotate(-4deg); background:rgba(227,178,62,.7); }
.menos { font-family:var(--font-display); font-weight:800; font-stretch:110%; font-size:330px; line-height:.8; letter-spacing:-.05em; color:var(--oro); z-index:5; }
.etq { font-family:var(--serif); font-style:italic; font-size:62px; font-variation-settings:"opsz" 144, "SOFT" 30, "WONK" 1; z-index:6; }

/* Mostrador */
.madera { left:-20px; right:-20px; top:760px; bottom:-20px; z-index:2; }
.navy .madera { background:repeating-linear-gradient(176deg, rgba(0,0,0,0) 0 22px, rgba(0,0,0,.14) 22px 24px, rgba(0,0,0,0) 24px 51px, rgba(255,210,150,.04) 51px 53px), linear-gradient(180deg, #43301f 0%, #2b1c10 40%, #160e07 100%); box-shadow:inset 0 6px 0 #5f4229, inset 0 16px 30px rgba(0,0,0,.45); }
.crema .madera { background:repeating-linear-gradient(176deg, rgba(0,0,0,0) 0 22px, rgba(90,50,20,.10) 22px 24px, rgba(0,0,0,0) 24px 51px, rgba(255,255,255,.16) 51px 53px), linear-gradient(180deg, #d6b48c 0%, #c29a70 45%, #a37a52 100%); box-shadow:inset 0 6px 0 #e6caa6, inset 0 16px 30px rgba(80,40,10,.2); }
.movil-p { left:110px; top:660px; width:540px; height:980px; transform:perspective(2200px) rotateX(36deg) rotateZ(-8deg); transform-origin:50% 40%; z-index:4; }
.movil { position:absolute; inset:0; border-radius:64px; background:#0b0f14; border:12px solid #1d2630; box-shadow:0 40px 60px rgba(0,0,0,.5); overflow:hidden; }
.movil .pant { position:absolute; inset:0; background:#0B141A; padding:56px 28px; display:flex; flex-direction:column; gap:18px; }

/* Ticket */
.ticket-s { left:200px; width:680px; transform:rotate(-1.6deg); filter:drop-shadow(0 26px 34px rgba(90,60,20,.24)); z-index:6; }
.ticket { --z:16px; background:#FFFDF7; color:#16222e; padding:54px 52px 58px; font:500 26px/1.55 var(--mono);
  -webkit-mask:conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top/calc(2*var(--z)) 51% repeat-x, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom/calc(2*var(--z)) 51% repeat-x; }
.ticket .tc { text-align:center; } .ticket .tc .cmp { display:block; margin:0 auto -10px; }
.ticket .marca { font:700 29px var(--mono); letter-spacing:.24em; }
.ticket .peq { font-size:19px; letter-spacing:.12em; color:#5A6674; }
.ticket hr { border:0; border-top:3px dashed rgba(22,34,46,.4); margin:20px 0; }
.ln { display:flex; gap:14px; align-items:baseline; } .ln .dots { flex:1; border-bottom:3px dotted rgba(22,34,46,.4); transform:translateY(-8px); }
.ln .hh { color:#5A6674; }
.ln.tot { font-weight:700; font-size:31px; }
.zona { height:120px; }
.sello { position:absolute; z-index:7; font-family:var(--font-display); font-weight:800; font-stretch:112%; font-size:54px; letter-spacing:.02em; text-transform:uppercase; padding:6px 26px; border:7px solid currentColor; border-radius:999px; white-space:nowrap; }
.sello.malo { color:#B23A22; } .sello.bueno { color:#2C5378; }

/* Resumen */
.lista { list-style:none; display:flex; flex-direction:column; margin-top:auto; margin-bottom:auto; }
.lista li { display:flex; gap:30px; align-items:baseline; padding:28px 0; border-bottom:2px solid var(--regla); font:600 44px/1.25 var(--font-body); }
.lista li:last-child { border-bottom:0; }
.lista .n { font-family:var(--font-display); font-weight:800; font-stretch:118%; font-size:40px; color:var(--navy-mid); min-width:70px; }
.navy .lista .n { color:var(--oro); }

/* Cierre */
.pide { align-self:flex-start; margin-top:44px; font:700 24px var(--font-body); letter-spacing:.14em; text-transform:uppercase; color:var(--oro); padding:18px 30px; border:3px solid var(--oro); border-radius:60px; }
`;

// ---------- diapositivas ----------
const pie = (i, n, tema) => `<div class="pie"><img src="assets/logos/${tema === "navy" ? "wordmark-crema.svg" : "wordmark.svg"}" alt=""><div class="prog">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div class="desl">${i < n - 1 ? "Desliza <b>→</b>" : "Guárdalo"}</div></div>`;

const CAMPANA_PORTADA = { izq: 392, arriba: 470, ancho: 150 };
const S = {
  "portada-editorial"(d, tema, { sinCampana = false } = {}) {
    const c = CAMPANA_PORTADA;
    return `${memb(d.membrete?.[0] ?? "Recepción · nº 2147", d.membrete?.[1] ?? "jue · 23:10")}
    <div class="k" style="left:84px;top:178px">${esc(d.kicker)}</div>
    <div class="hero fit" style="left:66px;right:60px;top:206px;font-size:206px"><span class="hw">${esc(d.palabra)}${d.tachar === false ? "" : `<svg class="tacha" viewBox="0 0 968 110" preserveAspectRatio="none"><path d="M14 74 C 260 46, 560 84, 954 30" fill="none" stroke="${ORO}" stroke-width="18" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`}</span></div>
    <div class="nota" style="left:84px;top:630px;width:540px;transform:rotate(-2.5deg)"><div class="cinta"></div><div class="meta">${esc(d.nota.meta)}</div><div class="tx">${esc(d.nota.texto)}</div></div>
    ${sinCampana ? "" : `<div style="left:${c.izq}px;top:${c.arriba}px;z-index:12">${campana({ claro: tema === "crema", pose: "dormida", ancho: c.ancho })}</div>`}
    <div class="menos" style="right:84px;top:648px;font-size:280px">${esc(d.numero)}</div>
    <div class="etq" style="right:90px;top:880px">${esc(d.etiqueta)}</div>
    <div class="t1" style="left:84px;right:84px;top:1052px;font-size:82px">${md(d.titulo)}</div>`;
  },
  historia(d, tema) {
    const chat = d.chat.map(([lado, txt, hora, cls]) => burb(lado, txt, hora, cls)).join("");
    return `${memb(d.membrete[0], d.membrete[1])}
    <div class="flujo"><div class="k">${esc(d.kicker)}</div><div class="t1" style="font-size:88px">${md(d.titulo)}</div><div class="p">${md(d.texto)}</div></div>
    <div class="madera"></div><div class="movil-p"><div class="movil"><div class="pant">${chat}</div></div></div>
    <div style="left:700px;top:790px;z-index:6">${campana({ claro: tema === "crema", pose: d.campana || "dormida", ancho: 220 })}</div>`;
  },
  cuenta(d, tema) {
    const L = d.lineas.map(([h, t]) => `<div class="ln"><span class="hh">${esc(h)}</span><span>${esc(t)}</span></div>`).join("");
    const T = d.totales.map(([a, b], i) => `<div class="ln${i === 0 ? " tot" : ""}"><span>${esc(a)}</span><span class="dots"></span><span>${esc(b)}</span></div>`).join("");
    return `${memb(d.membrete[0], d.membrete[1])}
    <div class="flujo"><div class="k">${esc(d.kicker)}</div><div class="t1" style="font-size:88px">${md(d.titulo)}</div></div>
    <div class="ticket-s" style="top:${d.top ?? 470}px"><div class="ticket">
      <div class="tc">${campana({ claro: true, ancho: 88 })}<div class="marca">RECEPZIA</div><div class="peq">${esc(d.cabecera)}</div></div>
      <hr>${L}<hr>${T}<hr><div class="zona"></div><div class="tc peq">${esc(d.nota)}</div>
    </div><div class="sello ${d.sello.tipo}" style="left:${d.sello.izq ?? 110}px;bottom:118px;transform:rotate(-7deg)">${esc(d.sello.texto)}</div></div>`;
  },
  regla(d, tema, _o, i, n) {
    return `${memb(`Regla 0${d.n} / 05`, "Lo que sí funciona")}
    <div class="flujo">
      <div class="k">No contestes</div>
      <div class="hero fit" style="font-size:150px"><span class="hw">${esc(d.mala)}<svg class="tacha" viewBox="0 0 968 110" preserveAspectRatio="none"><path d="M14 64 C 260 52, 560 70, 954 46" fill="none" stroke="${ORO}" stroke-width="7" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></span></div>
      <div class="t1" style="font-size:96px">${md(d.regla)}</div>
      <div class="p">${md(d.por)}</div>
      <div class="panel" style="margin-top:auto"><div class="campana">${campana({ claro: true, pose: "suena", ancho: 130 })}</div><div class="cab">WhatsApp · ${esc(d.quien || "Marcos")}</div>${burb("e", d.cliente, d.horaCliente || "21:47")}${burb("s", d.buena, d.horaBuena || "21:47", "bien")}</div>
    </div>`;
  },
  plantilla(d) {
    const chat = d.chat.map(([lado, txt, hora]) => burb(lado, txt, hora, lado === "s" ? "bien" : "")).join("");
    return `${d.memb ? memb(d.memb[0], d.memb[1]) : memb(`Mensaje 0${d.n} / 0${d.de}`, d.membrete ?? "Para copiar")}
    <div class="flujo">
      <div class="k">${esc(d.kicker)}</div>
      <div class="t1" style="font-size:96px">${md(d.titulo)}</div>
      <div class="p">${md(d.texto)}</div>
      <div class="panel" style="margin-top:auto"><div class="campana">${campana({ claro: true, pose: "suena", ancho: 130 })}</div><div class="cab">WhatsApp · ${esc(d.quien || "Tu barbería")}</div>${chat}</div>
    </div>`;
  },
  story(d, tema) {
    return `<div class="flujo" style="top:300px;bottom:auto"><div class="k">${esc(d.kicker)}</div><div class="t1" style="font-size:${d.tam ?? 104}px">${md(d.titulo)}</div>${d.texto ? `<div class="p">${md(d.texto)}</div>` : ""}</div>
    <div style="left:390px;top:1290px;z-index:6">${campana({ claro: tema === "crema", pose: d.campana || "suena", ancho: 200 })}</div>
    <img src="assets/logos/${tema === "navy" ? "wordmark-crema.svg" : "wordmark.svg"}" alt="" style="left:0;right:0;margin:0 auto;bottom:340px;height:44px">`;
  },
  // Historia con conversación de WhatsApp (1080×1920): texto desde 300 px y panel encima del logotipo; sin membrete (lo taparía Instagram).
  "story-chat"(d, tema) {
    const chat = d.chat.map(([lado, txt, hora]) => burb(lado, txt, hora, lado === "s" ? "bien" : "")).join("");
    return `<div class="flujo" style="top:300px;bottom:420px"><div class="k">${esc(d.kicker)}</div><div class="t1" style="font-size:${d.tam ?? 96}px">${md(d.titulo)}</div>${d.texto ? `<div class="p">${md(d.texto)}</div>` : ""}
      <div class="panel" style="margin-top:auto"><div class="campana">${campana({ claro: tema === "crema", pose: "suena", ancho: 130 })}</div><div class="cab">WhatsApp · ${esc(d.quien || "Tu negocio")}</div>${chat}</div></div>
    <img src="assets/logos/${tema === "navy" ? "wordmark-crema.svg" : "wordmark.svg"}" alt="" style="left:0;right:0;margin:0 auto;bottom:340px;height:44px">`;
  },
  // Portada de historia destacada: solo un icono en el centro (Instagram recorta un círculo del centro).
  destacada(d) {
    const I = {
      campana: `<path d="M58 122 A62 62 0 0 1 182 122" /><rect x="100" y="26" width="40" height="18" rx="9"/><line x1="120" y1="44" x2="120" y2="58"/><rect x="52" y="138" width="136" height="34" rx="17"/>`,
      chat: `<path d="M50 50 h140 a24 24 0 0 1 24 24 v64 a24 24 0 0 1 -24 24 h-86 l-36 28 v-28 h-18 a24 24 0 0 1 -24 -24 v-64 a24 24 0 0 1 24 -24z"/><line x1="70" y1="96" x2="170" y2="96"/><line x1="70" y1="126" x2="140" y2="126"/>`,
      consejo: `<path d="M120 30 a62 62 0 0 1 36 112 v18 h-72 v-18 a62 62 0 0 1 36 -112z"/><line x1="94" y1="184" x2="146" y2="184"/><line x1="104" y1="206" x2="136" y2="206"/>`,
      pregunta: `<path d="M84 80 a36 36 0 1 1 52 32 c-12 6 -16 14 -16 28 v8"/><circle cx="120" cy="186" r="4"/><circle cx="120" cy="120" r="100"/>`,
    }[d.icono];
    return `<svg style="left:300px;top:${ALTO / 2 - 240}px;width:480px;height:480px" viewBox="0 0 240 240" fill="none" stroke="${ORO}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">${I}</svg>`;
  },
  // Foto de perfil (1080×1080): la campana centrada, con margen para el recorte en círculo.
  perfil(d, tema) {
    const s = campana({ claro: tema === "crema", ancho: 400 }).replace('viewBox="-60 -60 360 290"', 'viewBox="20 6 200 200"').replace(/width="[^"]+"/, 'width="600"');
    return `<div style="left:240px;top:236px">${s}</div>`;
  },
  resumen(d) {
    return `${memb(d.membrete?.[0] ?? "Resumen", d.membrete?.[1] ?? "Para guardar")}
    <div class="flujo"><div class="k">${esc(d.kicker)}</div><div class="t1" style="font-size:88px">${md(d.titulo)}</div>
    <ol class="lista">${d.puntos.map((p, k) => `<li><span class="n">0${k + 1}</span><span>${md(p)}</span></li>`).join("")}</ol></div>`;
  },
  cierre(d, tema) {
    return `${memb(d.memb?.[0] ?? "Recepzia", d.memb?.[1] ?? "Recepción 24 h")}
    ${arco("left:290px;top:150px;width:500px", 6)}
    <div style="left:330px;top:228px;z-index:6">${campana({ claro: tema === "crema", pose: "suena", ancho: 280 })}</div>
    <div class="flujo" style="justify-content:flex-end">${d.kicker ? `<div class="k">${esc(d.kicker)}</div>` : ""}<div class="t1" style="font-size:${d.tam ?? 96}px">${md(d.titulo)}</div><div class="p">${md(d.texto)}</div>${d.pide ? `<div class="pide">${esc(d.pide)}</div>` : ""}</div>`;
  },
};
const TEMA = { "portada-editorial": "navy", historia: "crema", cuenta: "crema", regla: "crema", plantilla: "crema", resumen: "crema", cierre: "navy", story: "navy", "story-chat": "crema", destacada: "navy", perfil: "navy" };

// ---------- documento ----------
function documento(cuerpos, total, extraHead = "", extraBody = "", script = "") {
  return `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=1080, height=${ALTO}">
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
${tokens()}
${CSS.replaceAll("height:1440px", `height:${ALTO}px`)}
${extraHead}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${total}" data-width="1080" data-height="${ALTO}">
${cuerpos}
${extraBody}
</div>
<script>
// Las frases grandes que no quepan se encogen hasta caber (también cuando acaban de cargar las fuentes).
const __ajusta = () => document.querySelectorAll(".fit").forEach((el) => { if (!el.dataset.fs) el.dataset.fs = parseFloat(getComputedStyle(el).fontSize); let s = +el.dataset.fs; el.style.fontSize = s + "px"; const w = el.parentElement.classList.contains("flujo") ? el.parentElement.clientWidth : el.clientWidth; while (el.scrollWidth > w + 2 && s > 60) { s -= 3; el.style.fontSize = s + "px"; } });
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
  writeFileSync(join(dir, "meta.json"), JSON.stringify({ id: "carrusel", name: "carrusel" }));
  writeFileSync(join(dir, "hyperframes.json"), JSON.stringify({ paths: { assets: "assets" } }));
}

// ---------- carrusel ----------
const base = resolve(process.argv[2] || "");
const cfg = JSON.parse(readFileSync(join(base, "carrusel2.json"), "utf8"));
const n = cfg.diapositivas.length;
if (cfg.formato === "historia") ALTO = 1920;
if (cfg.formato === "cuadrado") ALTO = 1080;
const html = (d, i, o = {}) => {
  const tema = d.tema || TEMA[d.tipo];
  return { tema, cuerpo: S[d.tipo](d, tema, o, i, n) + (["story", "story-chat", "destacada", "perfil"].includes(d.tipo) || cfg.formato ? "" : pie(i, n, tema)) };
};
{
  const dir = join(base, "proyecto");
  preparar(dir);
  const secc = cfg.diapositivas.map((d, i) => { const h = html(d, i); return `<section class="dia ${h.tema}" id="d${i}">${h.cuerpo}<div class="grano"></div></section>`; }).join("\n");
  const script = cfg.diapositivas.map((_, i) => `tl.set("#d${i}", { visibility: "visible" }, ${i}); tl.set("#d${i}", { visibility: "hidden" }, ${i + 1});`).join("\n");
  writeFileSync(join(dir, "index.html"), documento(secc, n, "", "", script));
}
// Portada en vídeo: la campana duerme sobre la nota, se despierta, suena y se queda atenta.
if (cfg.diapositivas[0].tipo === "portada-editorial") {
  const dir = join(base, "proyecto-portada");
  preparar(dir);
  const d = cfg.diapositivas[0], h = html(d, 0, { sinCampana: true }), total = cfg.video?.duracion ?? 7;
  const c = CAMPANA_PORTADA, p = sitio(c.izq, c.arriba, c.ancho);
  const L = [...C.inicio(total, true), `tl.set(["#cb-pos", "#cbl-pos"], { x: ${p.x}, y: ${p.y}, scale: ${p.s} }, 0);`], SN = [], st = {};
  for (const a of cfg.video?.acciones ?? [{ hacer: "campana-duerme", en: 0.1, ciclos: 2 }, { hacer: "campana-despierta", en: 2.7 }, { hacer: "campana-brilla", en: 4.2, duracion: 2.4 }]) {
    const r = C.accion(a, a.en, st); L.push(...r.L); SN.push(...r.S);
  }
  const audios = SN.map((s, k) => {
    const f = `${s.sfx}.mp3`;
    const o = [join(RAIZ, "contenido/sonidos", f), join(SFX, f)].find((x) => existsSync(x));
    if (!o) return "";
    copyFileSync(o, join(dir, "assets/sfx", f));
    return `<audio id="a${k}" src="assets/sfx/${f}" data-start="${s.t}" data-duration="${Math.min(2.5, total - s.t).toFixed(2)}" data-track-index="${10 + k}" data-volume="${s.vol ?? 0.4}"></audio>`;
  }).join("\n");
  const head = `${C.css}\n#campana, #campana-luz { z-index:25; }`;
  writeFileSync(join(dir, "index.html"), documento(`<section class="dia ${h.tema}" id="d0" style="visibility:visible">${h.cuerpo}<div class="grano"></div></section>`, total, head, C.svg(BRAND, { claro: h.tema === "crema" }) + audios, L.join("\n")));
}
if (cfg.pie) writeFileSync(join(base, "PIE.txt"), cfg.pie + "\n");
console.log(`${n} diapositivas · instantes: ${cfg.diapositivas.map((_, i) => i + 0.5).join(",")}`);
