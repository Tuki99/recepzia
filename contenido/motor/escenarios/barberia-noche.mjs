// Decorado «barbería de noche» para la serie «La hora de la barbería».
// Un solo mundo (1080×1920) por el que se mueve la cámara, un móvil grande que
// sube a primer plano, la agenda de Ruby y el cierre. Todo con la marca de brand/.
//
// Acciones (se disparan en una palabra de la voz con {en: "palabra", hacer: "..."}):
//   vibrar · subir-movil · noti {texto, de} · esperando {hasta} · perdido {texto}
//   chat · msg {de: "cliente"|"ruby", texto} · agenda · cita {texto} · luz-off
//   hora {texto} · cierre {pide, url} · bajar-movil
const r2 = (n) => Math.round(n * 1000) / 1000;
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Cámaras: punto del mundo que queda en el centro de la pantalla y zoom.
export const camaras = {
  general: { x: 540, y: 1010, s: 1 },
  reloj: { x: 800, y: 860, s: 1.7 },
  mostrador: { x: 330, y: 1330, s: 1.9 },
  sillon: { x: 540, y: 1180, s: 1.35 },
};

export function html({ agenda, textos: tx = {} }) {
  const huecos = agenda
    .map((h, k) => `<div class="hueco ${h.libre ? "libre" : ""}" id="hueco${k}"><span class="h">${esc(h.hora)}</span><span class="q">${h.libre ? "Libre" : esc(h.texto || "Ocupado")}</span>${h.libre ? `<span class="q2" id="hueco${k}c">${esc(tx["cita" + k] || "")}</span>` : ""}</div>`)
    .join("");
  return `
<div id="camara"><div id="mundo"><div id="deriva">
<svg id="decorado" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="pared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F2233"/><stop offset="1" stop-color="#16324F"/></linearGradient>
    <radialGradient id="halo" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#E3B23E" stop-opacity=".55"/><stop offset="1" stop-color="#E3B23E" stop-opacity="0"/></radialGradient>
    <radialGradient id="farola" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#E3B23E" stop-opacity=".9"/><stop offset="1" stop-color="#E3B23E" stop-opacity="0"/></radialGradient>
    <clipPath id="ventanaClip"><rect x="90" y="600" width="300" height="460" rx="18"/></clipPath>
  </defs>
  <rect width="1080" height="1920" fill="url(#pared)"/>
  ${Array.from({ length: 18 }, (_, k) => `<rect x="${k * 60 + 28}" y="0" width="3" height="1520" fill="#2C5378" opacity=".18"/>`).join("")}
  <!-- ventana a la calle -->
  <g clip-path="url(#ventanaClip)">
    <rect x="90" y="600" width="300" height="460" fill="#08131f"/>
    <circle cx="300" cy="700" r="120" fill="url(#farola)"/>
    <rect x="296" y="700" width="8" height="380" fill="#1c2c3d"/>
    <path d="M90 900 h70 v-80 h60 v120 h50 v-60 h120 v180 H90z" fill="#0d1f31"/>
    ${[[110, 840], [185, 870], [240, 960], [330, 930]].map(([x, y]) => `<rect x="${x}" y="${y}" width="16" height="22" fill="#E3B23E" opacity=".55"/>`).join("")}
  </g>
  <rect x="90" y="600" width="300" height="460" rx="18" fill="none" stroke="#ECE1CB" stroke-width="12"/>
  <rect x="234" y="600" width="12" height="460" fill="#ECE1CB"/>
  <!-- reloj -->
  <g id="reloj">
    <circle cx="800" cy="860" r="122" fill="#FCF8F0" stroke="#E3B23E" stroke-width="14"/>
    ${Array.from({ length: 12 }, (_, k) => { const a = (k * 30 * Math.PI) / 180; return `<line x1="${800 + 96 * Math.sin(a)}" y1="${860 - 96 * Math.cos(a)}" x2="${800 + 108 * Math.sin(a)}" y2="${860 - 108 * Math.cos(a)}" stroke="#0F2233" stroke-width="${k % 3 ? 4 : 8}" stroke-linecap="round"/>`; }).join("")}
    <line id="aguja-h" x1="800" y1="860" x2="800" y2="800" stroke="#0F2233" stroke-width="12" stroke-linecap="round" transform="rotate(293.5 800 860)"/>
    <line id="aguja-m" x1="800" y1="860" x2="800" y2="770" stroke="#0F2233" stroke-width="7" stroke-linecap="round" transform="rotate(282 800 860)"/>
    <circle cx="800" cy="860" r="10" fill="#C8922A"/>
  </g>
  <!-- espejo, estante y poste -->
  <rect x="380" y="1000" width="320" height="440" rx="160" fill="#2C5378" opacity=".55" stroke="#E3B23E" stroke-width="10"/>
  <path d="M450 1120 l60 -70 M470 1180 l110 -130" stroke="#FCF8F0" stroke-width="8" opacity=".18" stroke-linecap="round"/>
  <rect x="760" y="1120" width="200" height="12" rx="6" fill="#ECE1CB"/>
  ${[[775, 70, "#E3B23E"], [815, 90, "#ECE1CB"], [858, 60, "#C8922A"], [898, 80, "#FCF8F0"]].map(([x, h, c]) => `<rect x="${x}" y="${1120 - h}" width="30" height="${h}" rx="8" fill="${c}"/>`).join("")}
  <g><rect x="985" y="1040" width="40" height="300" rx="20" fill="#FCF8F0"/>
    ${[0, 1, 2, 3, 4].map((k) => `<path d="M985 ${1060 + k * 60} l40 -30 v24 l-40 30z" fill="${k % 2 ? "#2C5378" : "#E3B23E"}"/>`).join("")}
    <rect x="978" y="1024" width="54" height="22" rx="8" fill="#C8922A"/><rect x="978" y="1336" width="54" height="22" rx="8" fill="#C8922A"/></g>
  <!-- suelo -->
  <rect y="1520" width="1080" height="400" fill="#0F2233"/>
  ${Array.from({ length: 10 }, (_, k) => `<rect x="${k * 120}" y="1520" width="60" height="400" fill="#16324F" opacity=".35"/>`).join("")}
  <!-- sillón -->
  <g id="sillon">
    <rect x="455" y="1180" width="170" height="210" rx="34" fill="#E3B23E"/>
    <rect x="490" y="1140" width="100" height="44" rx="18" fill="#C8922A"/>
    <rect x="430" y="1370" width="220" height="64" rx="26" fill="#E3B23E"/>
    <rect x="410" y="1330" width="34" height="90" rx="14" fill="#C8922A"/><rect x="636" y="1330" width="34" height="90" rx="14" fill="#C8922A"/>
    <rect x="525" y="1434" width="30" height="110" fill="#ECE1CB"/>
    <ellipse cx="540" cy="1560" rx="120" ry="22" fill="#ECE1CB"/>
  </g>
  <!-- mostrador y móvil -->
  <rect x="40" y="1300" width="430" height="40" rx="10" fill="#ECE1CB"/>
  <rect x="60" y="1340" width="390" height="230" fill="#2C5378"/>
  <rect x="60" y="1340" width="390" height="12" fill="#0F2233" opacity=".4"/>
  <g id="movil-peq">
    <rect x="285" y="1232" width="90" height="70" rx="12" fill="#0F2233" transform="skewX(-18)"/>
    <rect id="movil-peq-luz" x="292" y="1238" width="76" height="58" rx="8" fill="#FCF8F0" opacity="0" transform="skewX(-18)"/>
  </g>
  <!-- lámpara -->
  <g id="lampara">
    <rect x="537" y="0" width="6" height="250" fill="#ECE1CB"/>
    <path d="M470 300 Q540 210 610 300 z" fill="#E3B23E"/>
    <polygon id="cono" points="470,300 610,300 860,1560 220,1560" fill="url(#halo)" opacity=".55"/>
  </g>
</svg>
</div></div></div>
<div id="oscuro"></div>
<div id="telefono">
  <div class="estado"><span>21:47</span><span>●●● ▮</span></div>
  <div id="bloqueo" class="pantalla">
    <div class="hora-grande"><span id="hora-a">21:47</span><span id="hora-b">21:48</span></div>
    <div class="dia">martes</div>
    <div id="noti" class="noti"><div class="app">WhatsApp · ahora</div><div class="de" id="noti-de">${esc(tx.notiDe || "")}</div><div class="txt" id="noti-txt">${esc(tx.notiTxt || "")}</div></div>
    <div id="espera" class="espera">Sin responder · <b id="espera-min">0</b> min</div>
    <div id="perdido" class="perdido">${esc(tx.perdido || "")}</div>
  </div>
  <div id="chat" class="pantalla">
    <div class="cab"><div class="avatar">M</div><div><b>Marcos</b><small>cliente</small></div></div>
    <div id="mensajes"></div>
    <div id="sello" class="sello"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#0F2233" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>¡Cita reservada!</div>
  </div>
</div>
<div id="agenda"><div class="tit">Mañana · <b>miércoles</b></div>${huecos}<div class="pie">Agenda de la barbería</div></div>
<div id="cierre"><img src="assets/logos/wordmark-crema.svg" alt="Recepzia" class="logo"/><div id="cierre-pide" class="pide">${esc(tx.pide || "")}</div><div id="cierre-url" class="url">${esc(tx.url || "")}</div></div>`;
}

export const css = `
#camara { position:absolute; inset:0; overflow:hidden; }
#mundo { position:absolute; left:0; top:0; width:1080px; height:1920px; transform-origin:0 0; }
#deriva { width:1080px; height:1920px; transform-origin:50% 55%; }
#oscuro { position:absolute; inset:0; background:#08131f; opacity:0; }
#telefono { position:absolute; left:250px; top:570px; width:580px; height:1000px; border-radius:72px; background:#0F2233; border:14px solid #0b1826; box-shadow:0 40px 120px rgba(0,0,0,.55), inset 0 0 0 3px #2C5378; overflow:hidden; opacity:0; }
#telefono .estado { display:flex; justify-content:space-between; padding:26px 44px 0; font:700 26px var(--font-body); color:var(--crema-2); }
.pantalla { position:absolute; inset:70px 0 0; }
#bloqueo { background:linear-gradient(180deg,#16324F,#0F2233); }
.hora-grande { position:relative; height:150px; margin-top:40px; text-align:center; font:700 136px/1 var(--font-display); color:var(--crema-hi); letter-spacing:-.04em; }
.hora-grande span { position:absolute; left:0; right:0; }
#hora-b { opacity:0; }
.dia { text-align:center; font:600 32px var(--font-body); color:var(--crema-2); margin-top:6px; }
.noti { position:absolute; left:28px; right:28px; top:290px; background:rgba(252,248,240,.96); border-radius:34px; padding:24px 28px; opacity:0; }
.noti .app { font:700 24px var(--font-body); color:var(--navy-mid); text-transform:uppercase; letter-spacing:.06em; }
.noti .de { font:800 34px var(--font-display); color:var(--tinta); margin-top:6px; }
.noti .txt { font:500 32px/1.3 var(--font-body); color:var(--tinta); margin-top:4px; }
.espera { position:absolute; left:50%; top:500px; transform:translateX(-50%); white-space:nowrap; background:var(--oro); color:var(--tinta); border-radius:999px; padding:14px 30px; font:700 30px var(--font-body); opacity:0; }
.perdido { position:absolute; left:40px; right:40px; top:585px; text-align:center; background:var(--crema-hi); color:var(--navy); border:4px dashed var(--navy-mid); border-radius:28px; padding:22px; font:800 38px var(--font-display); opacity:0; }
#chat { background:var(--crema); opacity:0; }
.cab { display:flex; gap:18px; align-items:center; padding:20px 30px; background:var(--navy); color:var(--crema-hi); font:600 30px var(--font-body); }
.cab small { display:block; font-size:24px; color:var(--crema-2); font-weight:500; }
.avatar { width:64px; height:64px; border-radius:50%; background:var(--oro); color:var(--tinta); display:flex; align-items:center; justify-content:center; font:800 32px var(--font-display); }
#mensajes { padding:24px 26px; display:flex; flex-direction:column; gap:18px; }
.msg { max-width:88%; padding:18px 24px; border-radius:30px; font:500 34px/1.28 var(--font-body); opacity:0; }
.msg.cliente { align-self:flex-start; background:var(--crema-hi); color:var(--tinta); border-bottom-left-radius:10px; box-shadow:0 6px 18px rgba(15,34,51,.08); }
.msg.ruby { align-self:flex-end; background:var(--navy); color:var(--crema-hi); border-bottom-right-radius:10px; }
.msg.ruby .q { display:block; font:700 24px var(--font-body); letter-spacing:.06em; text-transform:uppercase; color:var(--oro); margin-bottom:6px; }
.msg.escribiendo { align-self:flex-end; background:var(--navy); color:var(--oro); font-size:36px; letter-spacing:.2em; padding:8px 26px; }
.sello { display:flex; align-items:center; gap:12px; position:absolute; left:50%; bottom:110px; transform:translateX(-50%); white-space:nowrap; background:var(--oro); color:var(--tinta); border-radius:999px; padding:20px 38px; font:800 36px var(--font-display); opacity:0; }
#agenda { position:absolute; left:630px; top:640px; width:400px; background:var(--crema-hi); border-radius:40px; padding:30px 26px; box-shadow:0 30px 90px rgba(0,0,0,.45); opacity:0; }
#agenda .tit { font:600 28px var(--font-body); color:var(--humo); margin-bottom:16px; }
#agenda .tit b { color:var(--navy); }
.hueco { display:flex; gap:16px; align-items:center; padding:16px 18px; border-radius:20px; margin-top:12px; background:var(--crema-2); font:600 27px var(--font-body); color:var(--humo); }
.hueco .h { font:800 28px var(--font-display); color:var(--navy); width:92px; }
.hueco.libre { background:transparent; border:3px dashed var(--lino); }
.hueco { position:relative; } .hueco .q2 { position:absolute; left:126px; top:50%; transform:translateY(-50%); font:800 27px var(--font-body); color:var(--tinta); opacity:0; }
#agenda .pie { margin-top:18px; font:600 24px var(--font-body); color:var(--humo); }
#cierre { position:absolute; inset:0; background:var(--navy); display:flex; flex-direction:column; align-items:center; justify-content:flex-start; padding-top:640px; opacity:0; }
#cierre .logo { width:640px; }
#cierre .pide { margin-top:80px; background:var(--oro); color:var(--tinta); border-radius:999px; padding:34px 60px; font:800 56px var(--font-display); }
#cierre .url { margin-top:40px; font:600 42px var(--font-body); color:var(--crema-2); }
`;

// Cada acción devuelve líneas de GSAP (t en segundos de la película) y sonidos.
export function accion(a, t, st) {
  const L = [], S = [];
  const T = r2(t);
  switch (a.hacer) {
    case "vibrar":
      L.push(`tl.to("#movil-peq-luz", { opacity: 1, duration: 0.15 }, ${T});`);
      for (let k = 0; k < 6; k++) L.push(`tl.to("#movil-peq", { x: ${k % 2 ? -6 : 6}, duration: 0.05 }, ${r2(T + k * 0.06)});`);
      L.push(`tl.to("#movil-peq", { x: 0, duration: 0.05 }, ${r2(T + 0.36)});`);
      S.push({ t: T, sfx: "notification", vol: 0.5 });
      break;
    case "subir-movil":
      L.push(`tl.fromTo("#telefono", { y: 900, opacity: 1, rotation: 6 }, { y: 0, opacity: 1, rotation: 0, duration: 0.7, ease: "power3.out", immediateRender: false }, ${T});`);
      L.push(`tl.to("#oscuro", { opacity: 0.55, duration: 0.6 }, ${T});`);
      S.push({ t: T, sfx: "whoosh-short", vol: 0.45 });
      st.telefono = true;
      break;
    case "noti":
      st.textos.notiDe = a.de; st.textos.notiTxt = a.texto;
      L.push(`tl.fromTo("#noti", { y: -60, opacity: 0, scale: .96 }, { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)", immediateRender: false }, ${T});`);
      S.push({ t: T, sfx: "ping", vol: 0.45 });
      break;
    case "esperando": {
      const dur = a.duracion || 2.2;
      L.push(`tl.fromTo("#espera", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3, immediateRender: false }, ${T});`);
      L.push(`(function(){ const o = { v: 0 }; tl.to(o, { v: ${a.hasta || 9}, duration: ${dur}, ease: "power1.in", onUpdate: () => { document.getElementById("espera-min").textContent = Math.round(o.v); } }, ${T}); })();`);
      L.push(`tl.to("#noti", { opacity: 0.55, duration: ${dur} }, ${T});`);
      S.push({ t: T, sfx: "key-press", vol: 0.25 });
      break;
    }
    case "perdido":
      st.textos.perdido = a.texto;
      L.push(`tl.fromTo("#perdido", { opacity: 0, scale: 1.15 }, { opacity: 1, scale: 1, duration: 0.35, ease: "power2.out", immediateRender: false }, ${T});`);
      L.push(`tl.to("#perdido", { x: -10, duration: 0.05, repeat: 5, yoyo: true }, ${r2(T + 0.35)});`);
      S.push({ t: T, sfx: "error", vol: 0.35 });
      break;
    case "chat":
      L.push(`tl.to("#bloqueo", { opacity: 0, duration: 0.3 }, ${T});`);
      L.push(`tl.fromTo("#chat", { opacity: 0, x: 60 }, { opacity: 1, x: 0, duration: 0.4, ease: "power2.out", immediateRender: false }, ${T});`);
      S.push({ t: T, sfx: "whoosh", vol: 0.35 });
      break;
    case "msg": {
      st.nmsg = (st.nmsg || 0) + 1;
      const id = `m${st.nmsg}`;
      st.mensajes.push(`<div id="${id}" class="msg ${a.de}">${a.de === "ruby" ? `<span class="q">Ruby · asistente con IA</span>` : ""}${esc(a.texto)}</div>`);
      let t0 = T;
      if (a.de === "ruby") {
        const idE = `${id}e`;
        st.mensajes.splice(st.mensajes.length - 1, 0, `<div id="${idE}" class="msg escribiendo">•••</div>`);
        L.push(`tl.fromTo("#${idE}", { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, ${T});`);
        L.push(`tl.to("#${idE}", { opacity: 0.4, duration: 0.2, repeat: 3, yoyo: true }, ${r2(T + 0.15)});`);
        L.push(`tl.set("#${idE}", { display: "none" }, ${r2(T + 0.8)});`);
        t0 = r2(T + 0.8);
      }
      L.push(`tl.fromTo("#${id}", { opacity: 0, y: 30, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "back.out(1.4)", immediateRender: false }, ${t0});`);
      S.push({ t: t0, sfx: "pop", vol: 0.4 });
      break;
    }
    case "agenda":
      L.push(`tl.to("#telefono", { x: -200, scale: 0.86, duration: 0.6, ease: "power2.inOut" }, ${T});`);
      L.push(`tl.fromTo("#agenda", { opacity: 0, x: 140 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out", immediateRender: false }, ${r2(T + 0.15)});`);
      S.push({ t: T, sfx: "whoosh-short", vol: 0.35 });
      break;
    case "cita": {
      const k = a.hueco;
      st.textos["cita" + k] = a.texto || "Cita";
      L.push(`tl.to("#hueco${k} .q", { opacity: 0, duration: 0.15 }, ${T}); tl.to("#hueco${k}c", { opacity: 1, duration: 0.2 }, ${T});`);
      L.push(`tl.fromTo("#hueco${k}", { backgroundColor: "rgba(227,178,62,0)", scale: 1 }, { backgroundColor: "#E3B23E", borderColor: "#E3B23E", color: "#0F2233", scale: 1.06, duration: 0.3, ease: "back.out(2)", immediateRender: false }, ${T});`);
      L.push(`tl.to("#hueco${k}", { scale: 1, duration: 0.3 }, ${r2(T + 0.3)});`);
      L.push(`tl.fromTo("#sello", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2)", immediateRender: false }, ${r2(T + 0.25)});`);
      S.push({ t: T, sfx: "chime", vol: 0.45 });
      break;
    }
    case "bajar-movil":
      L.push(`tl.to(["#telefono", "#agenda"], { y: 1100, opacity: 0, duration: 0.6, ease: "power2.in" }, ${T});`);
      L.push(`tl.to("#oscuro", { opacity: 0, duration: 0.6 }, ${T});`);
      st.telefono = false; st.oscuroLibre = r2(T + 0.62);
      break;
    case "luz-off":
      L.push(`tl.to("#cono", { opacity: 0, duration: 0.25 }, ${T});`);
      L.push(`tl.to("#oscuro", { opacity: 0.6, duration: 0.5 }, ${r2(Math.max(T, (st.oscuroLibre || 0)))});`);
      S.push({ t: T, sfx: "click", vol: 0.5 });
      break;
    case "hora":
      L.push(`tl.to("#aguja-m", { rotation: "+=6", svgOrigin: "800 860", duration: 0.4, ease: "back.out(3)" }, ${T});`);
      L.push(`tl.to("#hora-a", { opacity: 0, duration: 0.2 }, ${T}); tl.to("#hora-b", { opacity: 1, duration: 0.2 }, ${T});`);
      break;
    case "cierre":
      st.textos.pide = a.pide; st.textos.url = a.url;
      L.push(`tl.fromTo("#cierre", { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, ${T});`);
      L.push(`tl.fromTo("#cierre .pide", { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2)", immediateRender: false }, ${r2(T + 0.35)});`);
      L.push(`tl.to("#cierre .pide", { scale: 1.05, duration: 0.5, repeat: 5, yoyo: true, ease: "sine.inOut" }, ${r2(T + 0.9)});`);
      S.push({ t: r2(T + 0.35), sfx: "impact-bass-1", vol: 0.35 });
      break;
    default:
      throw new Error(`Acción desconocida: ${a.hacer}`);
  }
  return { L, S };
}
