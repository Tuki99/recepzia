// Prototipos de dirección visual para los carruseles (18-dic-2026).
// Cuatro direcciones (mostrador, ticket, editorial, panorámica) en azul noche, crema y mixto,
// más dos diapositivas de vídeo en las que solo se mueve la campana sobre la imagen fija.
//
//   node contenido/carrusel/prototipos.mjs   → contenido/carrusel/prototipos/{estaticos,video-mostrador,video-ticket}
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as C from "../motor/campana.mjs";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "../..");
const BRAND = join(RAIZ, "brand");
const SFX = "/usr/local/lib/node_modules/hyperframes/dist/skills/media-use/audio/assets/sfx";
const OUT = join(AQUI, "prototipos");
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const md = (s = "") => esc(s).replace(/\*([^*]+)\*/g, '<b class="oro">$1</b>');
const NAVY = "#16324F", ORO = "#E3B23E", CREMA = "#F5EDDD";

// Campana estática con las formas del logotipo. claro → colores originales (navy); si no, la de fondo oscuro.
function campana({ claro = false, pose = "normal", ancho = 240, cls = "" } = {}) {
  const m = claro ? NAVY : CREMA;
  const cuerpo = `<rect x="100" y="26" width="40" height="18" rx="9" fill="${m}"/><rect x="115" y="42" width="10" height="16" rx="5" fill="${m}"/><path d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="${ORO}" stroke-width="14" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="${m}" stroke-width="12"/>`;
  const sombra = `<ellipse cx="120" cy="184" rx="70" ry="7" fill="#000" opacity="${claro ? 0.18 : 0.5}" filter="url(#dif)"/>`;
  let extra = "", g = cuerpo;
  if (pose === "dormida") {
    g = `<g transform="rotate(-11 76 172)" opacity="${claro ? 1 : 0.75}">${cuerpo}</g>`;
    extra = `<g font-family="Bricolage Grotesque" font-weight="800" fill="${claro ? "#2C5378" : "#ECE1CB"}"><text x="206" y="40" font-size="44">z</text><text x="232" y="6" font-size="34" opacity=".7">z</text><text x="252" y="-22" font-size="26" opacity=".45">z</text></g>`;
  }
  if (pose === "suena") extra = [0, 1, 2].map((k) => `<circle cx="120" cy="104" r="${96 + k * 34}" fill="none" stroke="${ORO}" stroke-width="${4 - k}" opacity="${0.8 - k * 0.25}"/>`).join("");
  return `<svg class="cmp ${cls}" viewBox="-60 -60 360 290" width="${ancho * 1.5}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="dif" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter></defs>${sombra}${extra}${g}</svg>`;
}

const RUIDO = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .5 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

function tokens() {
  const t = JSON.parse(readFileSync(join(BRAND, "tokens.json"), "utf8"));
  return [
    `@import url("https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Mono:wght@400;600&display=block");`,
    `@font-face { font-family:"${t.font.display.familia}"; src:url("assets/${t.font.display.archivo}") format("woff2"); font-weight:${t.font.display.pesos}; }`,
    `@font-face { font-family:"${t.font.body.familia}"; src:url("assets/${t.font.body.archivo}") format("woff2"); font-weight:${t.font.body.pesos}; }`,
    ":root {", ...Object.entries(t.color).map(([k, v]) => `--${k}:${v};`), `--font-display:"${t.font.display.familia}", sans-serif; --font-body:"${t.font.body.familia}", sans-serif; --serif:"Instrument Serif", serif; --mono:"IBM Plex Mono", monospace; }`,
  ].join("\n");
}

const CSS = `
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:1080px; height:1440px; overflow:hidden; background:var(--tinta); }
#root { position:relative; width:1080px; height:1440px; overflow:hidden; font-family:var(--font-body); }
.dia { position:absolute; inset:0; overflow:hidden; visibility:hidden; }
.navy { --pie-bg:rgba(15,34,51,.92); background:var(--tinta); color:var(--crema-hi); --tx:var(--crema-hi); --tx2:var(--crema-2); --ac:var(--oro); }
.crema { --pie-bg:rgba(245,237,221,.94); background:var(--crema); color:var(--tinta); --tx:var(--tinta); --tx2:#3d4b5a; --ac:var(--navy-mid); }
.crema .oro { color:var(--navy-mid); text-decoration:underline; text-decoration-color:var(--oro); text-decoration-thickness:.09em; text-underline-offset:.08em; }
.navy .oro { color:var(--oro); }
.oro { font-weight:inherit; }
.grano { position:absolute; inset:0; opacity:.06; mix-blend-mode:overlay; background-image:url("${RUIDO}"); pointer-events:none; z-index:20; }
.crema .grano { opacity:.12; mix-blend-mode:multiply; }
.pie { position:absolute; left:0; right:0; bottom:0; padding:0 84px 52px; height:150px; align-items:flex-end; background:linear-gradient(180deg, rgba(0,0,0,0), var(--pie-bg, rgba(0,0,0,0)) 55%); height:44px; display:flex; align-items:center; justify-content:space-between; z-index:15; }
.pie img { height:34px; }
.prog { display:flex; gap:7px; } .prog i { width:22px; height:6px; border-radius:3px; background:currentColor; opacity:.22; } .prog i.on { width:42px; opacity:1; background:var(--oro); }
.pie .d { font:700 22px var(--font-body); letter-spacing:.08em; opacity:.8; min-width:130px; text-align:right; }
.kick { font:700 26px var(--font-body); letter-spacing:.18em; text-transform:uppercase; color:var(--ac); }
.navy .kick { color:var(--oro); }
h1, h2 { font-family:var(--font-display); font-weight:700; letter-spacing:-.035em; }
.etq-dir { position:absolute; right:24px; top:20px; z-index:30; font:700 18px var(--font-body); letter-spacing:.1em; text-transform:uppercase; padding:6px 12px; border-radius:6px; background:rgba(0,0,0,.35); color:#fff; }

/* A · Mostrador */
.pared { position:absolute; inset:0; }
.navy .pared { background:radial-gradient(ellipse 60% 40% at 78% 62%, rgba(227,178,62,.22), rgba(227,178,62,0) 70%), radial-gradient(ellipse 80% 50% at 20% 10%, rgba(44,83,120,.5), rgba(44,83,120,0) 70%), var(--tinta); }
.crema .pared { background:radial-gradient(ellipse 70% 50% at 80% 20%, rgba(255,255,255,.7), rgba(255,255,255,0) 70%), linear-gradient(180deg, #F5EDDD, #EADFC9); }
.madera { position:absolute; left:-20px; right:-20px; top:700px; bottom:-20px; }
.navy .madera { background:repeating-linear-gradient(176deg, rgba(0,0,0,0) 0 22px, rgba(0,0,0,.16) 22px 24px, rgba(0,0,0,0) 24px 51px, rgba(255,210,150,.05) 51px 53px), linear-gradient(180deg, #4a2f19 0%, #2e1c0e 35%, #170d06 100%); box-shadow:inset 0 8px 0 #6d4728, inset 0 14px 30px rgba(0,0,0,.5); }
.crema .madera { background:repeating-linear-gradient(176deg, rgba(0,0,0,0) 0 22px, rgba(90,50,20,.12) 22px 24px, rgba(0,0,0,0) 24px 51px, rgba(255,255,255,.18) 51px 53px), linear-gradient(180deg, #d9b386 0%, #c09366 40%, #9c7048 100%); box-shadow:inset 0 8px 0 #e8c9a2, inset 0 14px 30px rgba(80,40,10,.25); }
.brillo-mv { position:absolute; left:120px; top:930px; width:620px; height:360px; background:radial-gradient(ellipse at center, rgba(150,200,255,.28), rgba(150,200,255,0) 70%); mix-blend-mode:screen; }
.crema .brillo-mv { opacity:.0; }
.movil-p { position:absolute; left:110px; top:560px; width:560px; height:1000px; transform:perspective(2200px) rotateX(34deg) rotateZ(-9deg); transform-origin:50% 40%; z-index:4; }
.movil { position:absolute; inset:0; border-radius:62px; background:#0b0f14; border:12px solid #1d2630; box-shadow:0 40px 60px rgba(0,0,0,.55); overflow:hidden; }
.movil .pant { position:absolute; inset:0; background:#0B141A; padding:130px 26px 30px; display:flex; flex-direction:column; gap:16px; }
.movil .cab { position:absolute; left:0; right:0; top:0; height:96px; background:#1F2C34; display:flex; align-items:center; gap:16px; padding:28px 24px 0; color:#E9EDEF; font:700 30px var(--font-body); }
.movil .cab i { width:52px; height:52px; border-radius:50%; background:#2C5378; display:block; }
.b { max-width:88%; padding:16px 20px 30px; border-radius:20px; font:500 40px/1.25 var(--font-body); color:#E9EDEF; position:relative; }
.b .h { position:absolute; right:14px; bottom:6px; font:500 18px var(--font-body); opacity:.6; }
.b.e { align-self:flex-start; background:#202C33; border-top-left-radius:6px; }
.b.s { align-self:flex-end; background:#005C4B; border-top-right-radius:6px; }
.b.mal { opacity:.6; } .b.mal .t { text-decoration:line-through; text-decoration-color:var(--oro); text-decoration-thickness:4px; }
.b.bien { outline:4px solid var(--oro); outline-offset:3px; }
.a-tit { position:absolute; left:84px; right:84px; top:96px; z-index:5; }
.a-tit h1 { font-size:118px; line-height:.96; margin-top:22px; }
.a-tit p { margin-top:26px; font:500 38px/1.35 var(--font-body); color:var(--tx2); max-width:820px; }
.reloj { position:absolute; right:84px; top:96px; font:600 30px var(--mono); letter-spacing:.06em; color:var(--tx2); display:flex; align-items:center; gap:10px; z-index:5; }
.reloj i { width:14px; height:14px; border-radius:50%; background:#E0574F; display:block; }
.a-camp { position:absolute; left:680px; top:740px; z-index:6; }
.navy .a-camp .cmp { filter:drop-shadow(0 0 40px rgba(227,178,62,.25)); }

/* B · Ticket */
.mesa { position:absolute; inset:0; }
.navy .mesa { background:radial-gradient(ellipse 70% 55% at 50% 55%, rgba(44,83,120,.55), rgba(44,83,120,0) 75%), var(--tinta); }
.crema .mesa { background:radial-gradient(ellipse 70% 55% at 50% 55%, #F3EADA, #E4D7BF 90%); }
.b-tit { position:absolute; left:84px; right:84px; top:92px; text-align:center; z-index:5; }
.b-tit h1 { font-size:76px; line-height:1.02; }
.ticket-s { position:absolute; left:170px; width:740px; top:330px; filter:drop-shadow(0 30px 40px rgba(0,0,0,.35)); transform:rotate(-2deg); z-index:4; }
.crema .ticket-s { filter:drop-shadow(0 26px 30px rgba(80,50,20,.25)); }
.ticket { --z:16px; background:#FFFDF7; color:#1b2733; padding:64px 54px 70px; font:400 27px/1.5 var(--mono);
  -webkit-mask: conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top/calc(2*var(--z)) 51% repeat-x, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom/calc(2*var(--z)) 51% repeat-x;
  mask: conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) top/calc(2*var(--z)) 51% repeat-x, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom/calc(2*var(--z)) 51% repeat-x; }
.ticket .tc { text-align:center; } .ticket .tc .cmp { display:block; margin:0 auto -6px; }
.ticket .marca { font:600 30px var(--mono); letter-spacing:.2em; }
.ticket .peq { font-size:22px; opacity:.65; }
.ticket hr { border:0; border-top:3px dashed rgba(27,39,51,.4); margin:24px 0; }
.ln { display:flex; gap:14px; align-items:baseline; } .ln .dots { flex:1; border-bottom:3px dotted rgba(27,39,51,.35); transform:translateY(-8px); }
.ln.tot { font-weight:600; font-size:31px; }
.sello { position:absolute; z-index:6; font:800 62px var(--font-display); letter-spacing:.02em; text-transform:uppercase; padding:10px 26px; border:8px solid currentColor; border-radius:14px; opacity:.9;
  -webkit-mask-image:url("${RUIDO}"); -webkit-mask-size:300px; }
.sello.malo { color:#B0442F; } .sello.bueno { color:#2C5378; }
.nota { position:absolute; left:0; right:0; bottom:120px; text-align:center; font:500 22px var(--font-body); opacity:.6; z-index:5; }

/* C · Editorial */
.c-fondo { position:absolute; inset:0; }
.navy .c-fondo { background:radial-gradient(ellipse 70% 50% at 70% 30%, rgba(44,83,120,.45), rgba(44,83,120,0) 70%), var(--tinta); }
.crema .c-fondo { background:#F3EADB; }
.c-pre { position:absolute; left:84px; top:120px; font:500 44px var(--font-body); color:var(--tx2); z-index:5; }
.c-gig { position:absolute; left:50px; top:190px; font:italic 400 224px/1 var(--serif); letter-spacing:-.02em; transform:rotate(-4deg); z-index:5; white-space:nowrap; }
.c-tacha { position:absolute; left:50px; top:300px; width:980px; z-index:6; }
.c-tarjeta { position:absolute; left:120px; top:640px; width:620px; padding:26px 30px; border-radius:24px; background:#FFFDF7; color:#1b2733; transform:rotate(5deg); box-shadow:0 24px 40px rgba(0,0,0,.3); z-index:7; font:500 32px/1.3 var(--font-body); }
.c-tarjeta b { display:block; font:700 26px var(--font-body); letter-spacing:.08em; text-transform:uppercase; color:#5A6674; margin-bottom:6px; }
.cinta { position:absolute; width:150px; height:44px; background:rgba(236,225,203,.75); top:-18px; left:240px; transform:rotate(-6deg); }
.crema .cinta { background:rgba(227,178,62,.45); }
.c-num { position:absolute; right:40px; top:760px; font:800 440px/1 var(--font-display); letter-spacing:-.06em; color:transparent; -webkit-text-stroke:5px var(--oro); z-index:4; }
.crema .c-num { -webkit-text-stroke-color:var(--navy-mid); }
.c-num-et { position:absolute; right:84px; top:1150px; font:italic 400 64px var(--serif); z-index:5; color:var(--tx); }
.c-frase { position:absolute; left:84px; right:84px; bottom:150px; font:700 70px/1.05 var(--font-display); letter-spacing:-.035em; z-index:8; }
.pegatina { position:absolute; left:70px; top:900px; width:230px; height:230px; border-radius:50%; background:#FFFDF7; border:10px solid #fff; box-shadow:0 18px 30px rgba(0,0,0,.3); display:grid; place-items:center; transform:rotate(-10deg); z-index:8; }
.c-int-gig { position:absolute; left:70px; top:300px; font:italic 400 230px/.95 var(--serif); z-index:5; }
.c-int-sans { position:absolute; left:84px; top:540px; font:700 110px/1 var(--font-display); letter-spacing:-.04em; z-index:5; }
.c-bur { position:absolute; right:70px; top:860px; width:640px; transform:rotate(-3deg); z-index:7; }
.c-bur .b { max-width:100%; font-size:38px; box-shadow:0 20px 40px rgba(0,0,0,.3); }
.c-no { position:absolute; left:84px; top:720px; font:italic 400 54px var(--serif); opacity:.55; text-decoration:line-through; z-index:5; }

/* D · Panorámica */
.pano { position:absolute; top:0; height:1440px; width:3240px; }
.navy .pano { background:radial-gradient(ellipse 25% 30% at 52% 18%, rgba(236,225,203,.14), rgba(236,225,203,0) 70%), linear-gradient(180deg, #0b1a2a 0%, #0F2233 55%, #132b42 100%); }
.crema .pano { background:linear-gradient(180deg, #F7F0E3 0%, #F1E6D2 100%); }
.linea { position:absolute; left:0; width:3240px; top:1010px; height:6px; background:var(--oro); border-radius:3px; }
.marca-h { position:absolute; top:990px; width:6px; height:46px; background:var(--oro); border-radius:3px; }
.hora-h { position:absolute; top:1050px; font:600 36px var(--mono); color:var(--tx2); transform:translateX(-50%); }
.luna { position:absolute; left:1590px; top:170px; width:150px; height:150px; border-radius:50%; box-shadow:-34px 18px 0 0 #ECE1CB; transform:rotate(-20deg); }
.crema .luna { box-shadow:-34px 18px 0 0 #2C5378; opacity:.5; }
.p-txt { position:absolute; font-family:var(--font-display); font-weight:700; letter-spacing:-.04em; }
.p-bur { position:absolute; width:560px; }
.p-bur .b { max-width:100%; font-size:38px; box-shadow:0 20px 40px rgba(0,0,0,.35); }
.colg { position:absolute; width:3px; background:var(--oro); opacity:.6; }
.p-camp { position:absolute; left:1150px; top:780px; }
.edificio { position:absolute; left:2760px; top:690px; width:300px; height:320px; }
`;

const pie = (i, n, logo) => `<div class="pie"><img src="assets/logos/${logo}" alt=""><div class="prog">${Array.from({ length: n }, (_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div class="d">${i < n - 1 ? "Desliza →" : ""}</div></div>`;
const logoDe = (tema) => (tema === "navy" ? "wordmark-crema.svg" : "wordmark.svg");

// A · El mostrador
function mostrador(tema, interior = false, { sinCampana = false } = {}) {
  const claro = tema === "crema";
  const chat = interior
    ? `<div class="b e"><span class="t">¿Tenéis hueco mañana por la tarde?</span><span class="h">21:47</span></div><div class="b s bien"><span class="t">¡Claro! Mañana a las 17:00 o a las 18:30. ¿Cuál te va?</span><span class="h">21:47 <svg width="26" height="14" viewBox="0 0 26 14" style="vertical-align:-1px"><path d="M1 7l4 4 8-9M9 11l1 0 8-9" fill="none" stroke="#53BDEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div><div class="b e"><span class="t">17:00 👌</span><span class="h">21:48</span></div>`
    : `<div class="b e"><span class="t">¿Tenéis hueco mañana por la tarde?</span><span class="h">21:47</span></div><div class="b s mal"><span class="t">Llámame y vemos</span><span class="h">23:10 <svg width="26" height="14" viewBox="0 0 26 14" style="vertical-align:-1px"><path d="M1 7l4 4 8-9M9 11l1 0 8-9" fill="none" stroke="#53BDEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>`;
  const tit = interior
    ? `<div class="kick">Lo que le habría hecho quedarse</div><h1 style="font-size:92px">Dos horas <span class="oro">concretas.</span></h1><p>Solo tiene que elegir. Sin llamadas, sin esperar.</p>`
    : `<div class="kick">Jueves · 23:10</div><h1>Le contestaste <span class="oro">«Llámame».</span></h1><p>Marcos se fue a la de enfrente. Esto es lo que pasó.</p>`;
  return `<div class="pared"></div><div class="madera"></div><div class="brillo-mv"></div>
    <div class="a-tit">${tit}</div>
    <div class="movil-p"><div class="movil"><div class="cab"><i></i>Marcos</div><div class="pant">${chat}</div></div></div>
    ${sinCampana ? "" : `<div class="a-camp">${campana({ claro, pose: interior ? "suena" : "dormida", ancho: 250 })}</div>`}
    ${pie(interior ? 2 : 0, 8, logoDe(tema))}`;
}

// B · El ticket
function ticket(tema, interior = false, { sinSello = false } = {}) {
  const lineas = interior
    ? [["21:47", "Marcos: ¿hueco mañana?"], ["21:47", "Tú: 17:00 o 18:30"], ["21:48", "Marcos: 17:00"], ["21:48", "Cita reservada: OK"]]
    : [["21:47", "Marcos: ¿hueco mañana?"], ["22:30", "Sin respuesta"], ["23:10", "Tú: «Llámame y vemos»"], ["23:11", "Marcos reserva enfrente"]];
  const tot = interior
    ? `<div class="ln tot"><span>CLIENTES</span><span class="dots"></span><span>+1</span></div><div class="ln"><span>Tiempo de respuesta</span><span class="dots"></span><span>0 min</span></div>`
    : `<div class="ln tot"><span>CLIENTES</span><span class="dots"></span><span>−1</span></div><div class="ln"><span>Corte</span><span class="dots"></span><span>15,00 €</span></div><div class="ln"><span>Si pasa cada semana</span><span class="dots"></span><span>780 €/año</span></div>`;
  const tit = interior ? `<div class="kick">La misma noche</div><h1>Contestando <span class="oro">bien:</span></h1>` : `<div class="kick">Ticket nº 2147</div><h1>La cuenta de contestar <span class="oro">«Llámame»</span></h1>`;
  return `<div class="mesa"></div><div class="b-tit">${tit}</div>
    <div class="ticket-s"><div class="ticket">
      <div class="tc">${campana({ claro: true, ancho: 90 })}<div class="marca">RECEPZIA</div><div class="peq">RECEPCIÓN · JUEVES</div></div>
      <hr>${lineas.map(([h, t]) => `<div class="ln"><span>${h}</span><span>${esc(t)}</span></div>`).join("")}<hr>${tot}
      <hr><div class="tc peq">${interior ? "GRACIAS POR CONTESTAR A TIEMPO" : "VUELVA PRONTO… SI CONTESTA"}</div>
    </div></div>
    ${sinSello ? "" : interior ? `<div class="sello bueno" style="left:470px;top:930px;transform:rotate(-9deg)">Reservado</div>` : `<div class="sello malo" style="left:330px;top:960px;transform:rotate(-12deg)">No contestado</div>`}
    ${interior ? "" : `<div class="nota">Importes de ejemplo: pon los de tu barbería.</div>`}
    ${pie(interior ? 2 : 0, 8, logoDe(tema))}`;
}

// C · Editorial con carácter
function editorial(tema, interior = false) {
  const claro = tema === "crema";
  if (interior)
    return `<div class="c-fondo"></div><div class="c-pre kick" style="top:130px">Regla nº 1</div>
      <div class="c-int-gig">Dos horas</div><div class="c-num" style="top:820px;left:40px;right:auto;font-size:360px;opacity:.5">2</div><div class="c-int-sans"><span class="oro">concretas.</span></div>
      <div class="c-no">no «llámame»</div>
      <div class="c-bur"><div class="b s bien"><span class="t">¡Claro! Mañana a las 17:00 o a las 18:30. ¿Cuál te va?</span><span class="h">21:47 <svg width="26" height="14" viewBox="0 0 26 14" style="vertical-align:-1px"><path d="M1 7l4 4 8-9M9 11l1 0 8-9" fill="none" stroke="#53BDEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div>
      ${pie(2, 8, logoDe(tema))}`;
  return `<div class="c-fondo"></div><div class="c-pre">Le contestaste:</div>
    <div class="c-gig">«Llámame»</div>
    <svg class="c-tacha" viewBox="0 0 980 120"><path d="M20 80 C 240 40, 520 96, 960 30" fill="none" stroke="${ORO}" stroke-width="20" stroke-linecap="round"/></svg>
    <div class="c-tarjeta"><div class="cinta"></div><b>WhatsApp · Marcos · 21:47</b>¿Tenéis hueco mañana por la tarde?</div>
    <div class="c-num">−1</div><div class="c-num-et">cliente</div>
    <div class="pegatina">${campana({ claro: true, pose: "dormida", ancho: 120 })}</div>
    <div class="c-frase">Y se fue a la de <span class="oro">enfrente.</span></div>
    ${pie(0, 8, logoDe(tema))}`;
}

// D · Panorámica continua (3 diapositivas de una misma escena)
function panoramica(tema, k) {
  const claro = tema === "crema";
  const horas = [[300, "21:47"], [1350, "22:30"], [2300, "23:10"], [2830, "23:11"]];
  const escena = `<div class="pano" style="left:${-1080 * k}px">
    <div class="luna"></div>
    <div class="p-txt" style="left:84px;top:150px;font-size:96px;line-height:1">Le contestaste</div>
    <div class="p-txt" style="left:760px;top:330px;font-size:250px;line-height:1"><span class="oro">«Llámame»</span></div>
    <div class="p-txt" style="left:2240px;top:150px;font-size:96px;line-height:1.02;width:900px">…y se fue a la de <span class="oro">enfrente.</span></div>
    <div class="linea"></div>${horas.map(([x, h]) => `<div class="marca-h" style="left:${x - 3}px"></div><div class="hora-h" style="left:${x}px">${h}</div>`).join("")}
    <div class="colg" style="left:300px;top:880px;height:130px"></div>
    <div class="p-bur" style="left:110px;top:700px"><div class="b e"><span class="t">¿Tenéis hueco mañana por la tarde?</span><span class="h">21:47</span></div></div>
    <div class="p-camp">${campana({ claro, pose: "dormida", ancho: 230 })}</div>
    <div class="hora-h" style="left:1350px;top:1120px;font-size:28px">sin respuesta…</div>
    <div class="colg" style="left:2300px;top:840px;height:170px"></div>
    <div class="p-bur" style="left:2200px;top:700px;width:520px"><div class="b s mal"><span class="t">Llámame y vemos</span><span class="h">23:10 <svg width="26" height="14" viewBox="0 0 26 14" style="vertical-align:-1px"><path d="M1 7l4 4 8-9M9 11l1 0 8-9" fill="none" stroke="#53BDEB" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div>
    <svg class="edificio" viewBox="0 0 300 320"><rect x="20" y="40" width="260" height="280" rx="10" fill="${claro ? "#2C5378" : "#1d3a58"}"/><rect x="60" y="150" width="180" height="170" rx="6" fill="${ORO}" opacity=".9"/><rect x="40" y="70" width="220" height="50" rx="6" fill="${claro ? "#F5EDDD" : "#ECE1CB"}" opacity=".9"/><text x="150" y="104" text-anchor="middle" font-family="Bricolage Grotesque" font-weight="800" font-size="30" fill="#16324F">ENFRENTE</text></svg>
    <div class="p-bur" style="left:2440px;top:1120px;width:600px"><div class="b e"><span class="t">Reservado en Barbería La Esquina</span><span class="h">23:11</span></div></div>
  </div>`;
  return `${escena}${pie(k, 8, logoDe(tema))}`;
}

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
  writeFileSync(join(dir, "meta.json"), JSON.stringify({ id: "prototipo", name: "prototipo" }));
  writeFileSync(join(dir, "hyperframes.json"), JSON.stringify({ paths: { assets: "assets" } }));
}

// ---------- Estáticos ----------
const diap = [];
const pon = (nombre, tema, html) => diap.push({ nombre, tema, html });
for (const t of ["navy", "crema"]) pon(`A-mostrador-portada-${t}`, t, mostrador(t));
pon("A-mostrador-interior-crema", "crema", mostrador("crema", true));
pon("A-mostrador-interior-navy", "navy", mostrador("navy", true));
for (const t of ["navy", "crema"]) pon(`B-ticket-portada-${t}`, t, ticket(t));
pon("B-ticket-interior-crema", "crema", ticket("crema", true));
for (const t of ["navy", "crema"]) pon(`C-editorial-portada-${t}`, t, editorial(t));
pon("C-editorial-interior-crema", "crema", editorial("crema", true));
for (const t of ["navy", "crema"]) for (let k = 0; k < 3; k++) pon(`D-panoramica-${t}-${k + 1}`, t, panoramica(t, k));

{
  const dir = join(OUT, "estaticos");
  preparar(dir);
  const cuerpos = diap.map((d, i) => `<section class="dia ${d.tema}" id="d${i}">${d.html}<div class="grano"></div></section>`).join("\n");
  const script = diap.map((_, i) => `tl.set("#d${i}", { visibility: "visible" }, ${i}); tl.set("#d${i}", { visibility: "hidden" }, ${i + 1});`).join("\n");
  writeFileSync(join(dir, "index.html"), documento(cuerpos, diap.length, "", "", script));
  writeFileSync(join(dir, "nombres.json"), JSON.stringify(diap.map((d) => d.nombre)));
}

// ---------- Vídeos: imagen fija, solo se mueve la campana ----------
function video(nombre, tema, html, guion, total) {
  const dir = join(OUT, nombre);
  preparar(dir);
  const L = [], S = [], st = {};
  L.push(...C.inicio(total, true));
  for (const g of guion) {
    if (g.raw) { L.push(...g.raw); if (g.S) S.push(...g.S); continue; }
    const r = C.accion(g, g.t, st);
    L.push(...r.L); S.push(...r.S);
  }
  const audios = S.map((s, k) => {
    const f = `${s.sfx}.mp3`;
    const o = [join(RAIZ, "contenido/sonidos", f), join(SFX, f)].find((x) => existsSync(x));
    if (!o) return "";
    copyFileSync(o, join(dir, "assets/sfx", f));
    return `<audio id="a${k}" src="assets/sfx/${f}" data-start="${s.t}" data-duration="${Math.min(2.5, total - s.t).toFixed(2)}" data-track-index="${10 + k}" data-volume="${s.vol ?? 0.4}"></audio>`;
  }).join("\n");
  const cuerpo = `<section class="dia ${tema}" id="d0" style="visibility:visible">${html}<div class="grano"></div></section>`;
  const head = `${C.css}\n#campana, #campana-luz { z-index:12; }${tema === "crema" ? "\n#campana-luz { display:none; }" : ""}`;
  writeFileSync(join(dir, "index.html"), documento(cuerpo, total, head, C.svg(BRAND, { claro: tema === "crema" }) + audios, L.join("\n")));
}
const POS = `["#cb-pos", "#cbl-pos"]`;
const sitio = (x, y, s) => ({ raw: [`tl.set(${POS}, { x: ${x}, y: ${y}, scale: ${s} }, 0);`] });

// Mostrador (azul): la campana duerme junto al móvil; despierta, suena y se pone a contestar.
// La imagen es la portada A sin la campana estática; la campana va en el mismo sitio (izq. 700, arriba 880, 250 px).
const sx = 700 + 60 * (250 * 1.5 / 360), sy = 880 + 60 * (250 * 1.5 / 360), ss = (250 * 1.5) / 360;
video("video-mostrador", "navy", mostrador("navy", false, { sinCampana: true }), [
  sitio(sx, sy, ss),
  { hacer: "campana-duerme", t: 0.1, ciclos: 2 },
  { hacer: "campana-despierta", t: 2.7 },
  { hacer: "campana-brilla", t: 4.3, duracion: 2.2 },
], 7);

// Ticket (crema): la campana duerme en la esquina, despierta, salta sobre el ticket y lo sella «Reservado».
const tx = 830, ty = 250, ts = 0.75;
video("video-ticket", "crema", ticket("crema", false), [
  sitio(tx, ty, ts),
  { hacer: "campana-duerme", t: 0.1, ciclos: 1 },
  { hacer: "campana-despierta", t: 1.6 },
  { raw: [
    `tl.to(${POS}, { x: 470, y: 900, scale: 1.0, duration: 0.55, ease: "power3.inOut" }, 3.0);`,
    `tl.to("#cb-salto", { y: -120, duration: 0.28, ease: "power2.out" }, 3.0); tl.to("#cb-salto", { y: 0, duration: 0.27, ease: "power3.in" }, 3.28);`,
    `tl.to("#cb-cuerpo", { scaleY: 0.82, scaleX: 1.12, duration: 0.06, ease: "power2.out" }, 3.55); tl.to("#cb-cuerpo", { scaleY: 1, scaleX: 1, duration: 0.5, ease: "elastic.out(1.2, 0.4)" }, 3.61);`,
    `tl.fromTo("#sello2", { opacity: 0, scale: 1.7, rotation: 4 }, { opacity: 0.9, scale: 1, rotation: -7, duration: 0.14, ease: "power4.in", immediateRender: false }, 3.5);`,
    `tl.to(".sello.malo", { opacity: 0.22, duration: 0.2 }, 3.62);`,
    `tl.to(${POS}, { x: ${tx}, y: ${ty}, scale: ${ts}, duration: 0.6, ease: "power3.inOut" }, 4.3);`,
    `tl.to("#cb-salto", { y: -90, duration: 0.3, ease: "power2.out" }, 4.3); tl.to("#cb-salto", { y: 0, duration: 0.3, ease: "power3.in" }, 4.6);`,
  ], S: [{ t: 3.0, sfx: "whoosh-short", vol: 0.25 }, { t: 3.6, sfx: "impact-bass-1", vol: 0.45 }, { t: 4.3, sfx: "whoosh-short", vol: 0.2 }] },
  { hacer: "campana-brilla", t: 5.0, duracion: 1.8 },
], 7.2);
// El segundo sello va en el HTML del vídeo del ticket.
{
  const f = join(OUT, "video-ticket", "index.html");
  writeFileSync(f, readFileSync(f, "utf8").replace(`<div class="grano"></div></section>`, `<div class="sello bueno" id="sello2" style="left:520px;top:1000px;transform:rotate(-7deg);opacity:0">Reservado</div><div class="grano"></div></section>`));
}
console.log(`${diap.length} estáticos: ${diap.map((d) => d.nombre).join(", ")}`);
