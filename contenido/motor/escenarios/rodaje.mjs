// Capas gráficas sobre planos reales o generados (motor v3): reloj de cámara,
// notificación, contador, sello, agenda de Ruby, lluvia de mensajes y cierre con
// la animación del logotipo. Los planos y la postproducción los pone motor/post.mjs.
//
// Acciones: crono {desde: "21:47:03"} · crono-a {seg} (corre o rebobina el reloj)
//   noti {de, texto} · esperando {hasta} · perdido {texto} · agenda · cita {hueco, texto}
//   limpiar · lluvia {mensajes: [[de, texto]], total} · logo {variante, pide, pideEn}
// Con "campana": true, la notificación, la agenda y la cita salen de la campana de Recepzia.
import { copyFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import * as C from "../campana.mjs";

const r2 = (n) => Math.round(n * 1000) / 1000;
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function html({ agenda, textos: tx = {}, media = [] }) {
  const huecos = agenda
    .map((h, k) => `<div class="hueco ${h.libre ? "libre" : ""}" id="hueco${k}"><span class="h">${esc(h.hora)}</span><span class="q">${h.libre ? "Libre" : esc(h.texto || "Ocupado")}</span>${h.libre ? `<span class="q2" id="hueco${k}c">${esc(tx["cita" + k] || "")}</span>` : ""}</div>`)
    .join("");
  const lluvia = (tx.lluvia || []).map(([de, t], k) => `<div class="gota" id="gota${k}"><b>${esc(de)}</b><span>${esc(t)}</span></div>`).join("");
  return `
<div id="capas">
  <div id="crono"><span class="rec"></span><span id="crono-t">${esc(tx.crono || "")}</span></div>
  <div id="noti"><div class="app"><span class="ico"></span>WhatsApp · ahora</div><div class="de">${esc(tx.notiDe || "")}</div><div class="txt">${esc(tx.notiTxt || "")}</div></div>
  <div id="espera">Sin responder · <b id="espera-min">0</b> min</div>
  <div id="perdido">${esc(tx.perdido || "")}</div>
  <div id="agenda"><div class="tit">Mañana · <b>miércoles</b></div>${huecos}<div class="pie">Agenda de la barbería</div></div>
  <div id="sello"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#0F2233" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>¡Cita reservada!</div>
  <div id="lluvia">${lluvia}<div id="lluvia-n">${esc(tx.lluviaN || "")}</div></div>
</div>
<div id="final">${media.join("")}<div id="final-pide">${esc(tx.pide || "")}</div></div>`;
}

export const css = `
#capas { position:absolute; inset:0; }
#crono { position:absolute; z-index:3; left:236px; top:282px; display:flex; align-items:center; gap:14px; font:700 30px var(--font-body); color:var(--crema-hi); letter-spacing:.08em; font-variant-numeric:tabular-nums; text-shadow:0 2px 12px rgba(0,0,0,.6); }
#crono .rec { width:18px; height:18px; border-radius:50%; background:var(--oro); }
#noti { position:absolute; left:80px; right:160px; top:720px; background:rgba(252,248,240,.97); border-radius:40px; padding:28px 34px; box-shadow:0 30px 90px rgba(0,0,0,.5); opacity:0; }
#noti .app { display:flex; align-items:center; gap:12px; font:700 26px var(--font-body); color:var(--navy-mid); text-transform:uppercase; letter-spacing:.06em; }
#noti .ico { width:34px; height:34px; border-radius:10px; background:#25D366; }
#noti .de { font:800 40px var(--font-display); color:var(--tinta); margin-top:8px; }
#noti .txt { font:500 36px/1.3 var(--font-body); color:var(--tinta); margin-top:4px; }
#espera { position:absolute; left:50%; top:1010px; transform:translateX(-50%); white-space:nowrap; background:var(--oro); color:var(--tinta); border-radius:999px; padding:16px 34px; font:700 34px var(--font-body); opacity:0; font-variant-numeric:tabular-nums; }
#perdido { position:absolute; left:140px; right:140px; top:1120px; text-align:center; background:var(--crema-hi); color:var(--navy); border:5px solid var(--navy); outline:4px dashed var(--crema-hi); outline-offset:8px; border-radius:24px; padding:24px; font:800 48px var(--font-display); opacity:0; transform:rotate(-5deg); }
#agenda { position:absolute; left:520px; top:680px; width:400px; background:var(--crema-hi); border-radius:40px; padding:30px 26px; box-shadow:0 30px 90px rgba(0,0,0,.5); opacity:0; }
#agenda .tit { font:600 28px var(--font-body); color:var(--humo); margin-bottom:16px; }
#agenda .tit b { color:var(--navy); }
.hueco { position:relative; display:flex; gap:16px; align-items:center; padding:16px 18px; border-radius:20px; margin-top:12px; background:var(--crema-2); font:600 28px var(--font-body); color:var(--humo); }
.hueco .h { font:800 28px var(--font-display); color:var(--navy); width:92px; }
.hueco.libre { background:transparent; border:3px dashed var(--lino); }
.hueco .q2 { position:absolute; left:126px; top:50%; transform:translateY(-50%); font:800 28px var(--font-body); color:var(--tinta); opacity:0; }
#agenda .pie { margin-top:18px; font:600 24px var(--font-body); color:var(--humo); }
#sello { position:absolute; left:520px; top:1290px; display:flex; align-items:center; gap:12px; white-space:nowrap; background:var(--oro); color:var(--tinta); border-radius:999px; padding:20px 34px; font:800 36px var(--font-display); opacity:0; box-shadow:0 20px 60px rgba(0,0,0,.45); }
#lluvia { position:absolute; left:80px; right:160px; top:640px; }
.gota { position:absolute; left:0; right:0; top:0; background:rgba(252,248,240,.96); border-radius:30px; padding:20px 28px; box-shadow:0 20px 60px rgba(0,0,0,.45); font:500 32px/1.25 var(--font-body); color:var(--tinta); opacity:0; }
.gota b { display:block; font:800 32px var(--font-display); }
#lluvia-n { position:absolute; left:50%; top:820px; transform:translateX(-50%); white-space:nowrap; background:var(--oro); color:var(--tinta); border-radius:999px; padding:18px 38px; font:800 44px var(--font-display); opacity:0; }
#final { position:absolute; inset:0; opacity:0; }
#final video { position:absolute; inset:0; width:100%; height:100%; }
#final-pide { position:absolute; left:50%; top:1230px; transform:translateX(-50%); white-space:nowrap; background:var(--oro); color:var(--tinta); border-radius:999px; padding:30px 58px; font:800 54px var(--font-display); opacity:0; }
`;

// Reloj de cámara: 21:47:SS. Se guarda la hora en segundos para poder correr o rebobinar.
const hms = (s) => { s = Math.round(s); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":"); };
const seg = (t) => t.split(":").reduce((a, b) => a * 60 + +b, 0);

// Tramo en que el reloj corre segundo a segundo.
function correr(st, hasta) {
  const d = r2(hasta - st.crono.t);
  if (d <= 0) return [];
  const s1 = r2(st.crono.s + d);
  const L = [`tl.fromTo(window.__crono, { s: ${st.crono.s} }, { s: ${s1}, duration: ${d}, ease: "none", immediateRender: false, onUpdate: __pinta }, ${st.crono.t});`];
  st.crono = { t: hasta, s: s1 };
  return L;
}

// Lo que queda abierto al final de la película.
export function finalizar(st) {
  return st.crono ? correr(st, st.total) : [];
}

export function accion(a, t, st) {
  const L = [], S = [];
  const T = r2(t);
  switch (a.hacer) {
    case "crono": {
      // Corre segundo a segundo desde «desde» hasta el final de la película (o hasta otro crono-a).
      st.textos.crono = a.desde;
      st.crono = { t: T, s: seg(a.desde) };
      L.push(`window.__crono = { s: ${seg(a.desde)} }; const __hms = ${hms.toString()}; const __pinta = () => { document.getElementById("crono-t").textContent = __hms(window.__crono.s); };`);
      L.push(`tl.fromTo("#crono", { opacity: 0 }, { opacity: 1, duration: 0.2, immediateRender: false }, ${T});`);
      L.push(`tl.to("#crono .rec", { opacity: 0.2, duration: 0.5, repeat: ${Math.ceil(st.total * 1)}, yoyo: true, ease: "steps(1)" }, ${T});`);
      break;
    }
    case "crono-a": {
      // Corre hasta aquí y salta a «seg» (segundos de reloj) en «duracion»; si es menos, rebobina.
      const dur = a.duracion || 0.9;
      L.push(...correr(st, T));
      L.push(`tl.fromTo(window.__crono, { s: ${st.crono.s} }, { s: ${a.seg}, duration: ${dur}, ease: "power2.inOut", immediateRender: false, onUpdate: __pinta }, ${T});`);
      st.crono = { t: r2(T + dur), s: a.seg };
      break;
    }    case "noti":
      st.textos.notiDe = a.de; st.textos.notiTxt = a.texto;
      if (a.campana && st.C) L.push(...C.sacar("#noti", T, S));
      else L.push(`tl.fromTo("#noti", { y: -80, opacity: 0, scale: .94 }, { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.6)", immediateRender: false }, ${T});`);
      S.push({ t: T, sfx: "ping", vol: 0.45 });
      break;
    case "esperando": {
      const dur = a.duracion || 2.2;
      L.push(`tl.fromTo("#espera", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3, immediateRender: false }, ${T});`);
      L.push(`(function(){ const o = { v: 0 }; tl.to(o, { v: ${a.hasta || 9}, duration: ${dur}, ease: "power1.in", onUpdate: () => { document.getElementById("espera-min").textContent = Math.round(o.v); } }, ${T}); })();`);
      L.push(`tl.to("#noti", { opacity: 0.6, scale: 0.96, duration: ${dur} }, ${T});`);
      S.push({ t: T, sfx: "key-press", vol: 0.25 });
      break;
    }
    case "perdido":
      st.textos.perdido = a.texto;
      L.push(`tl.fromTo("#perdido", { opacity: 0, scale: 1.6, rotation: -14 }, { opacity: 1, scale: 1, rotation: -5, duration: 0.3, ease: "power4.in", immediateRender: false }, ${T});`);
      L.push(`tl.to(["#noti", "#espera"], { opacity: 0.25, duration: 0.3 }, ${T});`);
      S.push({ t: r2(T + 0.28), sfx: "impact-bass-1", vol: 0.4 });
      break;
    case "limpiar":
      L.push(`tl.to(["#noti", "#espera", "#perdido", "#agenda", "#sello", ".gota", "#lluvia-n"], { opacity: 0, duration: 0.2 }, ${T});`);
      break;
    case "agenda":
      L.push(`tl.to(".en-movil .telefono", { x: -210, scale: 0.84, duration: 0.6, ease: "power2.inOut" }, ${T});`);
      if (a.campana && st.C) L.push(...C.sacar("#agenda", r2(T + 0.15), S));
      else {
        L.push(`tl.fromTo("#agenda", { opacity: 0, x: 160 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out", immediateRender: false }, ${r2(T + 0.12)});`);
        S.push({ t: T, sfx: "whoosh-short", vol: 0.35 });
      }
      break;
    case "cita": {
      const k = a.hueco;
      st.textos["cita" + k] = a.texto || "Cita";
      L.push(`tl.to("#hueco${k} .q", { opacity: 0, duration: 0.15 }, ${T}); tl.to("#hueco${k}c", { opacity: 1, duration: 0.2 }, ${T});`);
      L.push(`tl.fromTo("#hueco${k}", { backgroundColor: "rgba(227,178,62,0)", scale: 1 }, { backgroundColor: "#E3B23E", borderColor: "#E3B23E", scale: 1.08, duration: 0.3, ease: "back.out(2)", immediateRender: false }, ${T});`);
      L.push(`tl.to("#hueco${k}", { scale: 1, duration: 0.3 }, ${r2(T + 0.3)});`);
      L.push(`tl.fromTo("#sello", { opacity: 0, scale: 0.7, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.4, ease: "back.out(2)", immediateRender: false }, ${r2(T + 0.3)});`);
      // Con la campana, la cita la «firma» ella: suena en lugar del carillón.
      if (a.campana && st.C) L.push(...C.suena(T, S, 0.4));
      else S.push({ t: T, sfx: "chime", vol: 0.45 });
      break;
    }
    case "lluvia": {
      st.textos.lluvia = a.mensajes; st.textos.lluviaN = a.total;
      a.mensajes.forEach((_, k) => {
        const tk = r2(T + k * 0.22);
        L.push(`tl.fromTo("#gota${k}", { opacity: 0, y: ${k * 130 - 60}, scale: .9 }, { opacity: 1, y: ${k * 130}, scale: 1, duration: 0.3, ease: "back.out(1.6)", immediateRender: false }, ${tk});`);
        S.push({ t: tk, sfx: k % 2 ? "pop" : "ping", vol: 0.22 });
      });
      const tn = r2(T + a.mensajes.length * 0.22 + 0.15);
      L.push(`tl.fromTo("#lluvia-n", { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.35, ease: "back.out(2)", immediateRender: false }, ${tn});`);
      break;
    }
    case "logo": {
      // Vídeo de contenido/logo/<variante>/proyecto/logo.mp4 (build-logo.mjs + render).
      const v = a.variante || "1-notificacion";
      const src = join(st.raiz, "contenido/logo", v, "proyecto/logo.mp4");
      if (!existsSync(src)) throw new Error(`Falta ${src}: genera las animaciones del logotipo (contenido/logo/build-logo.mjs) y renderízalas.`);
      copyFileSync(src, join(st.out, "assets/media/logo.mp4"));
      const largo = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src]).toString().trim()) || 4.2;
      st.media.push(`<video id="logo-final" src="assets/media/logo.mp4" data-start="${T}" data-duration="${r2(Math.min(largo, st.total - T))}" data-track-index="5" data-has-audio="true" data-volume="0.8"></video>`);
      st.textos.pide = a.pide;
      L.push(`tl.set("#final", { opacity: 1 }, ${T}); tl.set(["#capas", "#post", "#planos"], { opacity: 0 }, ${r2(T + 0.04)});`);
      // Los subtítulos dejan sitio a la campana y al logotipo.
      L.push(`tl.to(["#subs", "#velo"], { opacity: 0, duration: 0.35 }, ${r2(T + (a.subsHasta ?? 2.2))});`);
      L.push(`tl.fromTo("#final-pide", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.45, ease: "back.out(2)", immediateRender: false }, ${r2(T + (a.pideEn ?? 2.6))});`);
      break;
    }
    default:
      throw new Error(`Acción desconocida: ${a.hacer}`);
  }
  return { L, S };
}
