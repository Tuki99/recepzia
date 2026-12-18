// Planos y postproducción del motor (v3): común a todos los escenarios.
//
// Planos: cada frase puede cortar a uno o varios planos en una palabra:
//   "planos": [{ "en": "palabra", "id": "P03", "fuente": "veo"|"grabar"|"pantalla",
//                "desc": "Qué se ve", "prompt": "Prompt de Veo", "mov": "acercar"|"alejar"|"izq"|"der"|"fijo",
//                "entra": "corte"|"flash"|"barrido"|"zoom"|"glitch"|"rebobinar",
//                "marco": "movil" (el plano va dentro de un móvil, sobre "fondo": "P02"),
//                "continua": true (sigue el mismo vídeo por donde iba) }]
// El archivo es media/<id>.(mp4|mov|webm|jpg|png) en la carpeta del reel. Si no está,
// se monta un hueco marcado con lo que va y cuánto dura (lista en PLANOS.md).
//
// Efectos (acciones con {en, hacer}): sonido {sfx, vol} · temblor · flash · glitch · zoom · apagon · rebobinar
// Criterio (v4): montaje sobrio. Cortes limpios en la palabra; fundido solo en saltos de lugar o
// tiempo; un único efecto firma por reel (el rebobinado real, en montaje.mjs). flash, glitch y
// zoom quedan para casos concretos, no como recurso habitual.
const r2 = (n) => Math.round(n * 1000) / 1000;
const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Duración del fundido (s).
export const FUNDE = 0.45;

export const FUENTES = { veo: "Generar con Veo", grabar: "Grabar con el móvil", pantalla: "Grabación de pantalla", archivo: "Archivo" };

const RUIDO = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='256' height='256'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .6 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`;

export const css = `
#planos { position:absolute; inset:0; overflow:hidden; background:#08131f; transform-origin:50% 50%; }
.plano { position:absolute; inset:0; overflow:hidden; visibility:hidden; }
.lente { position:absolute; inset:0; transform-origin:50% 50%; }
.lente video, .lente img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.lente img { filter:contrast(1.04) saturate(.9) brightness(.95); }
.en-movil .fondo { filter:blur(22px) brightness(.45); transform:scale(1.15); }
.telefono { position:absolute; left:250px; top:600px; width:580px; height:1180px; border-radius:76px; background:#0F2233; border:14px solid #0b1826; box-shadow:0 50px 140px rgba(0,0,0,.6), inset 0 0 0 3px #2C5378; overflow:hidden; }
.telefono .pant { position:absolute; inset:0; overflow:hidden; border-radius:62px; }
.telefono .pant video, .telefono .pant img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; }
.falta { position:absolute; inset:0; background:repeating-linear-gradient(135deg, #0f1d2b 0 46px, #132536 46px 92px); }
.falta .esq { position:absolute; width:90px; height:90px; border:6px solid rgba(236,225,203,.45); }
.falta .e1 { left:60px; top:200px; border-right:0; border-bottom:0; } .falta .e2 { right:60px; top:200px; border-left:0; border-bottom:0; }
.falta .e3 { left:60px; bottom:60px; border-right:0; border-top:0; } .falta .e4 { right:60px; bottom:60px; border-left:0; border-top:0; }
.falta .ficha { position:absolute; left:110px; right:110px; top:1520px; }
.telefono .falta .ficha { left:40px; right:40px; top:420px; }
.telefono .falta .esq { display:none; }
.falta .cod { font:800 30px var(--font-body); letter-spacing:.12em; color:var(--oro); text-transform:uppercase; }
.falta .desc { margin-top:12px; font:600 36px/1.3 var(--font-body); color:var(--crema-hi); }
.falta .dur { margin-top:12px; font:600 28px var(--font-body); color:var(--crema-2); }
#tono { position:absolute; inset:0; background:linear-gradient(180deg, rgba(22,50,79,.22) 0%, rgba(15,34,51,.08) 55%, rgba(200,146,42,.08) 100%); mix-blend-mode:soft-light; pointer-events:none; }
#apagon { position:absolute; inset:0; background:#05090f; opacity:0; }
#post { position:absolute; inset:0; pointer-events:none; overflow:hidden; }
#grano { position:absolute; left:0; top:0; width:2160px; height:3840px; opacity:.045; mix-blend-mode:overlay; background-image:url("${RUIDO}"); }
#vineta { position:absolute; inset:0; background:radial-gradient(ellipse 85% 72% at 50% 47%, rgba(5,12,20,0) 58%, rgba(5,12,20,.42) 100%); }
#vhs { position:absolute; inset:0; opacity:0; background:repeating-linear-gradient(0deg, rgba(236,225,203,.08) 0 3px, rgba(0,0,0,0) 3px 8px); }
#vhs .rw { position:absolute; left:80px; top:640px; display:flex; align-items:center; gap:18px; font:800 60px var(--font-display); color:var(--crema-hi); letter-spacing:.04em; text-shadow:0 4px 20px rgba(0,0,0,.6); }
#destello { position:absolute; inset:0; opacity:0; background:radial-gradient(ellipse 70% 55% at 50% 50%, rgba(255,246,222,.95) 0%, rgba(227,178,62,.55) 45%, rgba(227,178,62,0) 85%); mix-blend-mode:screen; }
`;

export const html = `<div id="post"><div id="grano"></div><div id="vineta"></div><div id="vhs"><div class="rw"><svg width="70" height="44" viewBox="0 0 70 44"><path d="M34 2 L4 22 L34 42Z M66 2 L36 22 L66 42Z" fill="#FCF8F0"/></svg>Rebobinando</div></div><div id="destello"></div></div>`;

// Grano que se mueve a 12 fotogramas por segundo durante toda la película.
export function grano(total) {
  const n = Math.max(1, Math.round(total * 12));
  return [`tl.fromTo("#grano", { x: 0, y: 0 }, { x: -1013, y: -1709, duration: ${total}, ease: "steps(${n})" }, 0);`];
}

// Efectos de montaje. Devuelve null si no es suyo (lo resuelve el escenario).
export function efecto(a, T, st) {
  const L = [], S = [];
  switch (a.hacer) {
    case "sonido":
      S.push({ t: T, sfx: a.sfx, vol: a.vol ?? 0.4 });
      break;
    case "temblor":
      for (let k = 0; k < 8; k++) L.push(`tl.to("#planos", { x: ${k % 2 ? -4 : 4}, y: ${k % 3 ? 2 : -2}, duration: 0.045 }, ${r2(T + k * 0.05)});`);
      L.push(`tl.to("#planos", { x: 0, y: 0, duration: 0.06 }, ${r2(T + 0.4)});`);
      break;
    case "flash":
      L.push(`tl.fromTo("#destello", { opacity: 0 }, { opacity: 1, duration: 0.07, immediateRender: false }, ${T}); tl.to("#destello", { opacity: 0, duration: 0.38, ease: "power2.out" }, ${r2(T + 0.07)});`);
      S.push({ t: T, sfx: "whoosh-short", vol: 0.3 });
      break;
    case "glitch":
      for (let k = 0; k < 6; k++) L.push(`tl.set("#planos", { x: ${[24, -36, 12, -18, 30, 0][k]}, filter: "${k === 5 ? "none" : `hue-rotate(${(k + 1) * 47}deg) saturate(${k % 2 ? 2.4 : 0.3}) contrast(1.4)`}" }, ${r2(T + k * 0.045)});`);
      S.push({ t: T, sfx: "glitch-1", vol: 0.3 });
      break;
    case "zoom":
      L.push(`tl.fromTo("#planos", { scale: 1 }, { scale: 1.09, duration: 0.14, ease: "power2.out", immediateRender: false }, ${T}); tl.to("#planos", { scale: 1, duration: 0.7, ease: "power2.inOut" }, ${r2(T + 0.14)});`);
      S.push({ t: T, sfx: "whoosh-short", vol: 0.2 });
      break;
    case "apagon": {
      const fin = st.finPlano(T);
      L.push(`tl.fromTo("#apagon", { opacity: 0 }, { opacity: 0.72, duration: 0.12, immediateRender: false }, ${T}); tl.set("#apagon", { opacity: 0 }, ${fin});`);
      S.push({ t: T, sfx: "click", vol: 0.5 });
      break;
    }
    case "rebobinar":
      L.push(`tl.fromTo("#vhs", { opacity: 0 }, { opacity: 1, duration: 0.06, immediateRender: false }, ${T}); tl.to("#vhs", { opacity: 0, duration: 0.15 }, ${r2(T + 0.95)});`);
      for (let k = 0; k < 9; k++) L.push(`tl.set("#planos", { y: ${[-40, 30, -20, 50, -30, 20, -45, 15, 0][k]}, skewX: ${k === 8 ? 0 : k % 2 ? -3 : 3}, filter: "${k === 8 ? "none" : "saturate(.4) contrast(1.3) blur(2px)"}" }, ${r2(T + k * 0.11)});`);
      S.push({ t: T, sfx: "whoosh-cinematic", vol: 0.35 });
      break;
    default:
      return null;
  }
  return { L, S };
}

// Hueco marcado para un plano que aún no existe.
export function hueco(p, dur) {
  return `<div class="falta"><div class="esq e1"></div><div class="esq e2"></div><div class="esq e3"></div><div class="esq e4"></div><div class="ficha"><div class="cod">${esc(p.id)} · ${esc(FUENTES[p.fuente] || p.fuente || "")}</div><div class="desc">${esc(p.desc || "")}</div><div class="dur">${dur.toFixed(1).replace(".", ",")} s · falta media/${esc(p.id)}.mp4</div></div></div>`;
}

// Movimiento de cámara dentro del plano (Ken Burns) y transición de entrada.
export function movimiento(sel, p, t0, dur) {
  const L = [];
  const m = p.mov || "acercar";
  const v = { acercar: [{ scale: 1 }, { scale: 1.05 }], alejar: [{ scale: 1.06 }, { scale: 1 }], izq: [{ scale: 1.06, x: 24 }, { scale: 1.06, x: -24 }], der: [{ scale: 1.06, x: -24 }, { scale: 1.06, x: 24 }], fijo: null }[m];
  if (v) L.push(`tl.fromTo("${sel} .lente", ${JSON.stringify(v[0])}, { ...${JSON.stringify(v[1])}, duration: ${r2(dur)}, ease: "none", immediateRender: false }, ${t0});`);
  if (p.marco === "movil") L.push(`tl.fromTo("${sel} .telefono", { y: 1300, rotation: 5 }, { y: 0, rotation: 0, duration: 0.6, ease: "power3.out", immediateRender: false }, ${t0});`);
  switch (p.entra) {
    case "barrido": L.push(`tl.fromTo("${sel}", { x: 1080 }, { x: 0, duration: 0.32, ease: "power3.out", immediateRender: false }, ${t0});`); break;
    case "zoom": L.push(`tl.fromTo("${sel}", { scale: 1.4, filter: "blur(14px)" }, { scale: 1, filter: "blur(0px)", duration: 0.4, ease: "power3.out", immediateRender: false }, ${t0});`); break;
    // Fundido: solo para saltos de lugar o de tiempo. El plano anterior sigue debajo mientras entra.
    case "funde": L.push(`tl.fromTo("${sel}", { opacity: 0 }, { opacity: 1, duration: ${FUNDE}, ease: "sine.inOut", immediateRender: false }, ${t0});`); break;
  }
  return L;
}
