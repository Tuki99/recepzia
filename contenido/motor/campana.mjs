// La campana de Recepzia como personaje de los reels y carruseles (motor v4).
// Las formas y los colores son los del logotipo (brand/logos/logo-bell.svg): no se tocan.
// Lo que cambia es cómo se mueve y cómo ilumina lo que tiene alrededor.
//
// Estilo de movimiento (18-dic-2026, elegido por Alberto): física precisa, tipo Apple.
// Una campana de recepción real casi no se mueve: el pomo baja unos milímetros, el martillo
// golpea, la cúpula vibra un instante (modo oval: se ensancha y se achata a la vez) y todo
// se asienta. Nada de dibujo animado: sin saltos, sin squash, sin rotaciones grandes y sin
// reflejos metálicos. La luz es cálida y tenue.
//
// Las curvas no son muelles genéricos: son funciones propias (window.__cbE) que se evalúan
// en la página, sin plugins de GSAP:
//   bz(x1,y1,x2,y2)  curva bezier cúbica, como cubic-bezier() de CSS.
//   muelle(z, c)     respuesta de un muelle amortiguado (z = amortiguamiento, c = ciclos).
//   vib(c, k)        vibración que empieza y acaba en reposo (c ciclos, k = caída exponencial).
// A 30 fps la vibración se queda por debajo de 10 Hz para que se lea sin parpadeo.
//
// Acciones (en el guion, {en, hacer}):
//   campana-aparece · campana-suena · campana-brilla {duracion} · campana-duerme {ciclos}
//   campana-despierta · campana-centro {escala, y} · campana-casa · campana-firma
// Y para las capas: sacar(sel, T) hace que una tarjeta salga de la campana con estela,
// recoger(sels, T) las devuelve.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const r2 = (n) => Math.round(n * 1000) / 1000;
// Sonidos propios de la campana (Pixabay, licencia de uso comercial sin atribución), en
// contenido/sonidos/ (fuera de git): timbre-2 = «Service/Receptionist bell 2» de OxidVideos
// (el golpe principal) y timbre-3 = «Bell Ring» de Universfield (el toque suave).
export const SONIDO = "timbre-2", SONIDO_SUAVE = "timbre-3";
export const SONIDOS_PROPIOS = [SONIDO, SONIDO_SUAVE];
// Silencio inicial de cada archivo (medido con ffmpeg silencedetect): el audio se adelanta
// eso para que el «ding» coincida con el fotograma del golpe.
const ATAQUE = { [SONIDO]: 0.105, [SONIDO_SUAVE]: 0.165 };
const sonar = (S, golpe, sfx, vol) => S.push({ t: r2(Math.max(0, golpe - ATAQUE[sfx])), sfx, vol });
// Todo lo que mueve la campana de sitio mueve también su luz (que va en otra capa).
const POS = `["#cb-pos", "#cbl-pos"]`;
// Casa: esquina superior izquierda, fuera de los botones de Instagram.
export const CASA = { x: 58, y: 150, s: 0.6 };
const W = 240, H = 210; // caja del dibujo original
export const centroCasa = () => ({ x: CASA.x + (W / 2) * CASA.s, y: CASA.y + 120 * CASA.s });

const CREMA = "#F5EDDD", ORO = "#E3B23E", NAVY = "#16324F";
const CUPULA = "M58 122 A62 62 0 0 1 182 122";
const L_CUPULA = 194.8, L_BASE = 311;

// Curvas propias. Se definen una vez por página; cada bloque de acciones lo comprueba.
const EASES = `window.__cbE || (window.__cbE = (() => {
  const bz = (x1, y1, x2, y2) => {
    const c = (a, b) => [3 * a, 3 * (b - a) - 3 * a, 1 - 3 * a - (3 * (b - a) - 3 * a)];
    const [cx, bx, ax] = c(x1, x2), [cy, by, ay] = c(y1, y2);
    const X = (t) => ((ax * t + bx) * t + cx) * t, Y = (t) => ((ay * t + by) * t + cy) * t;
    return (p) => { if (p <= 0) return 0; if (p >= 1) return 1; let lo = 0, hi = 1, t = p;
      for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; if (X(t) < p) lo = t; else hi = t; } return Y(t); };
  };
  const muelle = (z, c) => { const wd = 2 * Math.PI * c, w = wd / Math.sqrt(1 - z * z), k = z / Math.sqrt(1 - z * z);
    return (p) => p >= 1 ? 1 : 1 - Math.exp(-z * w * p) * (Math.cos(wd * p) + k * Math.sin(wd * p)); };
  const vib = (c, k) => (p) => p >= 1 ? 0 : Math.exp(-k * p) * Math.sin(2 * Math.PI * c * p) * (1 - p * p * p);
  return { bz, muelle, vib };
})());`;
// Curvas con nombre, para que el código generado se lea.
const E = {
  mover: "__cbE.bz(0.7, 0, 0.2, 1)",      // desplazamientos: arranque suave, frenada larga
  dibujar: "__cbE.bz(0.65, 0, 0.35, 1)",  // trazos del logotipo
  entrar: "__cbE.bz(0.16, 1, 0.3, 1)",    // aparece y se queda quieto
  apagar: "__cbE.bz(0.25, 0.1, 0.25, 1)", // luz que se va
  pausa: "__cbE.bz(0.45, 0, 0.55, 1)",    // gestos lentos (dormirse)
};

// claro: true → colores originales del logotipo (pomo y base en navy) para fondos claros;
// por defecto, la versión para fondo oscuro (pomo y base en crema), la de los reels.
export function svg(brand, o = {}) {
  const METAL = o.claro ? NAVY : CREMA;
  const b = readFileSync(join(brand, "logos/logo-bell.svg"), "utf8");
  if (!b.includes(`d="${CUPULA}"`)) throw new Error("La campana de brand/logos ha cambiado: revisa motor/campana.mjs");
  const pomo = (fill) => `<rect x="100" y="26" width="40" height="18" rx="9" fill="${fill}"/><rect x="115" y="42" width="10" height="16" rx="5" fill="${fill}"/>`;
  // Luz sobre el entorno (solo en fondo oscuro; en mezcla «screen»): cálida, sin azul frío.
  const luzSvg = `<svg id="campana-luz" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="cbAmb"><stop offset="0" stop-color="#3A4E63"/><stop offset=".45" stop-color="#22374D" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="cbCalor"><stop offset="0" stop-color="#A8701E"/><stop offset=".5" stop-color="#6B4512" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="cbNucleo"><stop offset="0" stop-color="#D9AE62" stop-opacity=".6"/><stop offset=".4" stop-color="#B98B3E" stop-opacity=".25"/><stop offset="1" stop-color="#E3A63A" stop-opacity="0"/></radialGradient>
  </defs>
  <g id="cbl-pos"><g id="cb-luz" opacity="0"><circle cx="120" cy="108" r="560" fill="url(#cbAmb)"/><circle cx="120" cy="110" r="270" fill="url(#cbCalor)"/><circle cx="120" cy="112" r="140" fill="url(#cbNucleo)"/></g></g>
</svg>`;
  // Los anillos de sonido son arcos sobre la mesa: se desvanecen hacia los extremos.
  const anMask = `<linearGradient id="cbAnG" gradientUnits="userSpaceOnUse" x1="0" y1="-160" x2="0" y2="140"><stop offset="0" stop-color="#FFF"/><stop offset=".72" stop-color="#FFF"/><stop offset=".93" stop-color="#000"/></linearGradient>
    <mask id="cbAnMk" maskUnits="userSpaceOnUse" x="-200" y="-160" width="640" height="300"><rect x="-200" y="-160" width="640" height="300" fill="url(#cbAnG)"/></mask>`;
  return luzSvg + `<svg id="campana" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="cbBloom" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="a"/><feGaussianBlur in="SourceGraphic" stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="a"/></feMerge></filter>
    <linearGradient id="cbFilo" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFF6E0" stop-opacity=".32"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    <mask id="cbMk" maskUnits="userSpaceOnUse" x="-40" y="-40" width="320" height="290">${pomo("#FFFFFF")}<path d="${CUPULA}" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="#FFFFFF" stroke-width="12"/></mask>
    <filter id="cbDifuso" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>
    <radialGradient id="cbHalo"><stop offset="0" stop-color="#F0C774" stop-opacity=".55"/><stop offset=".45" stop-color="#E3B23E" stop-opacity=".22"/><stop offset="1" stop-color="#E3B23E" stop-opacity="0"/></radialGradient>
    ${anMask}
  </defs>
  <g id="cb-estelas"></g>
  <g id="cb-pos"><g id="cb-salto"><g id="cb-respira">
    <ellipse id="cb-halo" cx="120" cy="108" rx="150" ry="132" fill="url(#cbHalo)" opacity="0"/>
    <ellipse id="cb-sombra" cx="120" cy="184" rx="70" ry="7" fill="#06111C" fill-opacity="${o.claro ? 0.32 : 1}" opacity="0" filter="url(#cbDifuso)"/>
    <g id="cb-anillos" mask="url(#cbAnMk)">${[0, 1, 2].map((k) => `<circle id="cb-an${k}" cx="120" cy="122" r="72" fill="none" stroke="${ORO}" stroke-width="2" opacity="0"/>`).join("")}</g>
    <g id="cb-puntos" opacity="0">${[0, 1, 2].map((k) => `<circle id="cb-pt${k}" cx="${100 + k * 20}" cy="-4" r="5.5" fill="${ORO}"/>`).join("")}</g>
    <g id="cb-sueno"><g id="cb-cuerpo">
      <g id="cb-bloom" opacity="0" filter="url(#cbBloom)">${pomo("#FFC65A")}<path d="${CUPULA}" fill="none" stroke="#FFC65A" stroke-width="16" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="#FFD98A" stroke-width="12"/></g>
      <g id="cb-pomo">${pomo(METAL)}</g>
      <path id="cb-cupula" d="${CUPULA}" fill="none" stroke="${ORO}" stroke-width="14" stroke-linecap="round"/>
      <rect id="cb-base" x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="${METAL}" stroke-width="12"/>
      <g mask="url(#cbMk)"><rect id="cb-filo" x="-140" y="0" width="110" height="210" fill="url(#cbFilo)" opacity="0"/></g>
    </g></g>
    <g id="cb-zz" font-family="Bricolage Grotesque" font-weight="800" fill="${o.claro ? "#2C5378" : "#ECE1CB"}">${[0, 1, 2].map((k) => `<text id="cb-z${k}" x="190" y="58" font-size="${34 - k * 5}" opacity="0">z</text>`).join("")}</g>
  </g></g></g>
</svg>`;
}

export const css = `#campana, #campana-luz { position:absolute; inset:0; z-index:3; pointer-events:none; overflow:visible; }
#campana-luz { mix-blend-mode:screen; }`;

// Funciones de página: dónde está cada tarjeta respecto a la campana, y la estela dorada.
export const preludio = `
      ${EASES}
      const __cb = { x: ${centroCasa().x}, y: ${centroCasa().y} };
      const __delta = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { dx: __cb.x - (r.left + r.width / 2), dy: __cb.y - (r.top + r.height / 2), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
      let __nEstela = 0;
      const __estela = (x2, y2, t) => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const mx = (__cb.x + x2) / 2 + 140, my = Math.min(__cb.y, y2) - 30;
        p.setAttribute("d", "M" + __cb.x + " " + __cb.y + " Q" + mx + " " + my + " " + x2 + " " + y2);
        p.setAttribute("fill", "none"); p.setAttribute("stroke", "${ORO}"); p.setAttribute("stroke-width", "2.5"); p.setAttribute("stroke-linecap", "round");
        p.id = "cbe" + (++__nEstela); document.getElementById("cb-estelas").appendChild(p);
        const L = p.getTotalLength(); p.setAttribute("stroke-dasharray", L + " " + L); p.setAttribute("stroke-dashoffset", L); p.setAttribute("opacity", "0");
        tl.set(p, { opacity: 0.8 }, t);
        tl.fromTo(p, { attr: { "stroke-dashoffset": L } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.34, ease: ${E.mover}, immediateRender: false }, t);
        tl.to(p, { attr: { "stroke-dashoffset": -L }, duration: 0.34, ease: ${E.mover} }, t + 0.26);
        tl.set(p, { opacity: 0 }, t + 0.62);
      };`;

// Luz: la campana entibia lo que tiene alrededor y se apaga despacio (nunca deslumbra).
function luz(T, k = 1, caida = 1.2) {
  return [
    `tl.fromTo("#cb-luz", { opacity: 0, scale: 0.94 }, { opacity: ${r2(0.16 * k)}, scale: 1, duration: 0.14, ease: "sine.out", immediateRender: false }, ${r2(T)});`,
    `tl.to("#cb-luz", { opacity: 0, scale: 1.06, duration: ${caida}, ease: ${E.apagar} }, ${r2(T + 0.14)});`,
    `tl.fromTo("#cb-halo", { opacity: 0, scale: 0.92 }, { opacity: ${r2(0.32 * k)}, scale: 1, duration: 0.14, ease: "sine.out", immediateRender: false }, ${r2(T)});`,
    `tl.to("#cb-halo", { opacity: 0, scale: 1.04, duration: ${r2(caida * 0.9)}, ease: ${E.apagar} }, ${r2(T + 0.14)});`,
  ];
}

// La cúpula vibra en su modo oval: se ensancha mientras se achata, y la vibración se apaga.
function vibra(T, a = 0.016, dur = 0.55) {
  return [`tl.fromTo("#cb-cupula", { scaleX: 1, scaleY: 1 }, { scaleX: ${r2(1 + a)}, scaleY: ${r2(1 - a)}, duration: ${dur}, ease: __cbE.vib(${r2(dur * 9)}, 6), immediateRender: false }, ${r2(T)});`];
}

// Anillos de sonido: arcos finos que se abren y se desvanecen.
function anillos(T, n = 3, k = 1) {
  return [0, 1, 2].slice(0, n).map((i) => `tl.fromTo("#cb-an${i}", { attr: { r: 72, "stroke-width": 2.4 }, opacity: ${r2((0.5 - i * 0.14) * k)} }, { attr: { r: ${150 + i * 34}, "stroke-width": 0.7 }, opacity: 0, duration: ${r2(1.0 + i * 0.15)}, ease: "power3.out", immediateRender: false }, ${r2(T + i * 0.11)});`);
}

// Asiento: el cuerpo cede un poco sobre la mesa y recupera con un muelle bien amortiguado.
function asienta(T, a = 0.012) {
  return [`tl.fromTo("#cb-cuerpo", { scaleY: ${r2(1 - a)}, scaleX: ${r2(1 + a * 0.4)} }, { scaleY: 1, scaleX: 1, duration: 0.4, ease: __cbE.muelle(0.55, 1.3), immediateRender: false }, ${r2(T)});`];
}

// Estado inicial y respiración continua (en un grupo propio para no pisar otros movimientos).
export function inicio(total, visible = true) {
  const n = Math.max(1, Math.floor(total / 4.4));
  return [
    EASES,
    `tl.set(${POS}, { svgOrigin: "0 0" }, 0); tl.set(["#cb-cuerpo", "#cb-salto", "#cb-respira"], { svgOrigin: "120 172" }, 0); tl.set("#cb-sueno", { svgOrigin: "60 178" }, 0); tl.set("#cb-pomo", { svgOrigin: "120 58" }, 0); tl.set("#cb-cupula", { svgOrigin: "120 122" }, 0); tl.set(["#cb-luz", "#cb-halo"], { svgOrigin: "120 108" }, 0); tl.set("#cb-sombra", { svgOrigin: "120 184" }, 0);`,
    `tl.set(${POS}, { x: ${CASA.x}, y: ${CASA.y}, scale: ${CASA.s} }, 0); tl.set("#cb-pos", { opacity: ${visible ? 1 : 0} }, 0);`,
    `tl.set("#cb-sombra", { opacity: ${visible ? 0.5 : 0} }, 0);`,
    // Respiración apenas perceptible: está viva, pero es un objeto.
    `tl.fromTo("#cb-respira", { scaleY: 1, scaleX: 1 }, { scaleY: 1.007, scaleX: 0.998, duration: 2.2, repeat: ${n * 2 - 1}, yoyo: true, ease: "sine.inOut", immediateRender: false }, 0);`,
  ];
}

// El «ding»: el pomo baja 6 unidades acelerando (el dedo), golpea, y vuelve con un muelle;
// el cuerpo cede un poco, la cúpula vibra, salen los anillos y la luz se entibia.
export function suena(T, S, vol = 0.45) {
  const g = r2(T + 0.085); // fotograma del golpe
  const L = [
    EASES,
    `tl.to("#cb-pomo", { y: 6, duration: 0.085, ease: "power2.in" }, ${r2(T)});`,
    `tl.fromTo("#cb-pomo", { y: 6 }, { y: 0, duration: 0.45, ease: __cbE.muelle(0.42, 1.6), immediateRender: false }, ${g});`,
    `tl.to("#cb-cuerpo", { scaleY: 0.986, scaleX: 1.004, duration: 0.085, ease: "power2.in" }, ${r2(T)});`,
    ...asienta(g, 0.014),
    ...vibra(g),
    `tl.fromTo("#cb-sombra", { scaleX: 1 }, { scaleX: 1.025, duration: 0.4, ease: __cbE.vib(1, 4), immediateRender: false }, ${r2(T)});`,
    ...anillos(g),
    ...luz(g),
  ];
  sonar(S, g, SONIDO, vol);
  return L;
}

export function sacar(sel, T, S, opts = {}) {
  // La tarjeta sale de la campana: la campana acusa un retroceso mínimo, se entibia, y la
  // tarjeta vuela por una estela dorada y se posa con una frenada larga (sin rebote).
  const fin = opts.fin || {};
  const L = [
    EASES,
    `tl.to("#cb-cuerpo", { scaleY: 1.012, scaleX: 0.996, duration: 0.08, ease: "power2.out" }, ${r2(T)});`,
    `tl.to("#cb-cuerpo", { scaleY: 1, scaleX: 1, duration: 0.4, ease: __cbE.muelle(0.6, 1.2) }, ${r2(T + 0.08)});`,
    ...vibra(r2(T + 0.04), 0.008, 0.4),
    ...luz(r2(T + 0.02), 0.6, 0.8),
    `(function(){ const d = __delta("${sel}"); __estela(d.cx, d.cy, ${T});
      tl.fromTo("${sel}", { x: d.dx, y: d.dy, scale: 0.05, opacity: 0, rotation: -3 }, { x: 0, y: 0, scale: 1, rotation: ${fin.rotation ?? 0}, duration: 0.7, ease: ${E.entrar}, immediateRender: false }, ${r2(T + 0.08)});
      tl.fromTo("${sel}", { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "sine.out", immediateRender: false }, ${r2(T + 0.08)}); })();`,
  ];
  S.push({ t: T, sfx: "whoosh-short", vol: 0.22 }, { t: r2(T + 0.4), sfx: "pop", vol: 0.18 });
  return L;
}

export function recoger(sels, T, S) {
  const L = [EASES, ...sels.map((sel, k) => `(function(){ const d = __delta("${sel}"); tl.to("${sel}", { x: d.dx, y: d.dy, scale: 0.04, opacity: 0, rotation: 3, duration: 0.45, ease: "power3.in" }, ${r2(T + k * 0.07)}); })();`)];
  // La campana recibe las tarjetas: cede un poco, la cúpula tiembla y se entibia.
  const t = r2(T + 0.42 + (sels.length - 1) * 0.07);
  L.push(...asienta(t, 0.016), ...vibra(t, 0.01, 0.45), ...luz(r2(t + 0.02), 0.6, 0.9));
  S.push({ t: T, sfx: "whoosh", vol: 0.2 }, { t, sfx: "click-soft", vol: 0.35 });
  return L;
}

// Desplazamiento con inercia real: al arrancar la parte de arriba se queda atrás (se inclina
// en contra), al frenar se adelanta un poco, y al llegar se endereza con un muelle amortiguado.
function viaje(x, y, s, T, dur, hacia, extra = "") {
  return [
    EASES,
    `tl.to(${POS}, { x: ${r2(x)}, y: ${r2(y)}, scale: ${s}, duration: ${dur}, ease: ${E.mover} }, ${r2(T)});`,
    ...(extra ? [`tl.to("#cb-pos", { opacity: 1, duration: 0.2 }, ${r2(T)});`] : []),
    `tl.to("#cb-salto", { rotation: ${-hacia * 2}, duration: ${r2(dur * 0.3)}, ease: "sine.inOut" }, ${r2(T)});`,
    `tl.to("#cb-salto", { rotation: ${hacia * 1.4}, duration: ${r2(dur * 0.4)}, ease: "sine.inOut" }, ${r2(T + dur * 0.3)});`,
    `tl.fromTo("#cb-salto", { rotation: ${hacia * 1.4} }, { rotation: 0, duration: 0.55, ease: __cbE.muelle(0.5, 1.2), immediateRender: false }, ${r2(T + dur * 0.7)});`,
  ];
}

export function accion(a, T, st) {
  const L = [EASES], S = [];
  switch (a.hacer) {
    case "campana-aparece": {
      // Se dibuja: la base, luego la cúpula de lado a lado, y el pomo baja y se asienta en su
      // sitio con un toque suave (el primer «ding», bajito).
      L.push(`tl.set("#cb-base", { attr: { "stroke-dasharray": "${L_BASE} ${L_BASE}", "stroke-dashoffset": ${L_BASE} } }, 0);`);
      L.push(`tl.set("#cb-cupula", { attr: { "stroke-dasharray": "${L_CUPULA} ${L_CUPULA}", "stroke-dashoffset": ${L_CUPULA} } }, 0);`);
      L.push(`tl.set("#cb-pomo", { y: -14, opacity: 0 }, 0);`);
      L.push(`tl.fromTo("#cb-pos", { opacity: 0 }, { opacity: 1, duration: 0.2, immediateRender: false }, ${T});`);
      L.push(`tl.to("#cb-base", { attr: { "stroke-dashoffset": 0 }, duration: 0.6, ease: ${E.dibujar} }, ${T});`);
      L.push(`tl.to("#cb-cupula", { attr: { "stroke-dashoffset": 0 }, duration: 0.55, ease: ${E.dibujar} }, ${r2(T + 0.24)});`);
      L.push(`tl.fromTo("#cb-sombra", { opacity: 0, scaleX: 0.5 }, { opacity: 0.5, scaleX: 1, duration: 0.7, ease: ${E.entrar}, immediateRender: false }, ${r2(T + 0.1)});`);
      const asiento = r2(T + 0.98);
      L.push(`tl.to("#cb-pomo", { opacity: 1, duration: 0.2, ease: "sine.out" }, ${r2(T + 0.66)});`);
      L.push(`tl.to("#cb-pomo", { y: 0, duration: 0.32, ease: "power2.in" }, ${r2(T + 0.66)});`);
      L.push(`tl.fromTo("#cb-pomo", { y: 0 }, { y: 2.2, duration: 0.32, ease: __cbE.vib(1.4, 5), immediateRender: false }, ${asiento});`);
      L.push(...asienta(asiento, 0.008), ...vibra(asiento, 0.009, 0.5), ...anillos(asiento, 2, 0.6), ...luz(asiento, 0.6, 1.1));
      sonar(S, asiento, SONIDO_SUAVE, 0.32);
      break;
    }
    case "campana-suena":
      L.push(...suena(T, S, a.vol));
      break;
    case "campana-brilla": {
      // Está contestando: un halo cálido que respira despacio y tres puntos que laten en orden,
      // como el «escribiendo…» de un chat.
      const d = a.duracion || 1.8;
      // Respiración del halo: ciclos de ~2,4 s que caben enteros antes de apagarse.
      const ciclos = Math.max(1, Math.round((d - 0.7) / 2.4)), medio = r2(Math.max(0.5, (d - 0.7) / (2 * ciclos)));
      L.push(`tl.fromTo("#cb-halo", { opacity: 0, scale: 0.94 }, { opacity: 0.2, scale: 1, duration: 0.7, ease: "sine.out", immediateRender: false }, ${T});`);
      L.push(`tl.to("#cb-halo", { opacity: 0.34, scale: 1.03, duration: ${medio}, yoyo: true, repeat: ${ciclos * 2 - 1}, ease: "sine.inOut" }, ${r2(T + 0.7)});`);
      L.push(`tl.to("#cb-halo", { opacity: 0, scale: 1, duration: 0.8, ease: ${E.apagar} }, ${r2(T + Math.max(d, 0.7 + medio * 2 * ciclos))});`);
      L.push(`tl.fromTo("#cb-luz", { opacity: 0 }, { opacity: 0.08, duration: 0.7, ease: "sine.out", immediateRender: false }, ${T});`);
      L.push(`tl.to("#cb-luz", { opacity: 0.13, duration: ${medio}, yoyo: true, repeat: ${ciclos * 2 - 1}, ease: "sine.inOut" }, ${r2(T + 0.7)});`);
      L.push(`tl.to("#cb-luz", { opacity: 0, duration: 0.8, ease: ${E.apagar} }, ${r2(T + Math.max(d, 0.7 + medio * 2 * ciclos))});`);
      L.push(`tl.fromTo("#cb-puntos", { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, ease: ${E.entrar}, immediateRender: false }, ${r2(T + 0.15)});`);
      const rep = Math.max(1, Math.floor((d - 0.15) / 1.4));
      for (let k = 0; k < 3; k++) L.push(`tl.fromTo("#cb-pt${k}", { opacity: 0.35, y: 0 }, { opacity: 1, y: -3, duration: 0.35, yoyo: true, repeat: ${rep * 2 - 1}, repeatDelay: 0.35, ease: "sine.inOut", immediateRender: false }, ${r2(T + 0.3 + k * 0.17)});`);
      L.push(`tl.to("#cb-puntos", { opacity: 0, duration: 0.35, ease: "sine.in" }, ${r2(T + d)});`);
      S.push({ t: T, sfx: "sparkle", vol: 0.1 });
      break;
    }
    case "campana-duerme": {
      // Se queda dormida: se apaga un poco, el pomo se relaja, se recuesta unos grados sobre
      // el borde de la base (despacio) y suben unas «z» pequeñas.
      const ciclos = a.ciclos || 2;
      L.push(`tl.set("#cb-zz", { opacity: 1 }, ${T});`);
      L.push(`tl.to("#cb-sueno", { rotation: -3.5, duration: 1.6, ease: ${E.pausa} }, ${r2(T + 0.2)});`);
      L.push(`tl.to("#cb-pomo", { y: 1.5, duration: 1.4, ease: ${E.pausa} }, ${r2(T + 0.1)});`);
      L.push(`tl.to("#cb-respira", { opacity: 0.86, duration: 1.4, ease: ${E.pausa} }, ${r2(T + 0.1)});`);
      L.push(`tl.to("#cb-sombra", { scaleX: 0.96, opacity: 0.4, duration: 1.4, ease: ${E.pausa} }, ${r2(T + 0.2)});`);
      for (let c = 0; c < ciclos; c++) for (let k = 0; k < 3; k++) {
        const t = r2(T + 1.0 + c * 1.5 + k * 0.42);
        // Cada «z» nace un poco más arriba y a la derecha que la anterior: no se pisan.
        L.push(`tl.fromTo("#cb-z${k}", { x: ${k * 16}, y: ${-k * 22}, scale: 0.8 }, { x: ${12 + k * 22}, y: ${-28 - k * 34}, scale: 1, duration: 1.5, ease: "sine.out", immediateRender: false }, ${t});`);
        L.push(`tl.fromTo("#cb-z${k}", { opacity: 0 }, { opacity: ${r2(0.85 - k * 0.15)}, duration: 0.4, ease: "sine.out", immediateRender: false }, ${t}); tl.to("#cb-z${k}", { opacity: 0, duration: 0.6, ease: "sine.in" }, ${r2(t + 0.85)});`);
      }
      st.campanaDuerme = true;
      break;
    }
    case "campana-despierta": {
      // Despierta de golpe pero con peso: se endereza, da un respingo de pocas unidades,
      // aterriza (la cúpula tiembla al tocar la mesa) y suena.
      const toca = r2(T + 0.3);
      L.push(`tl.to("#cb-zz", { opacity: 0, duration: 0.15 }, ${T}); tl.to("#cb-respira", { opacity: 1, duration: 0.2, ease: "sine.out" }, ${T});`);
      L.push(`tl.to("#cb-sueno", { rotation: 0, duration: 0.24, ease: "power2.out" }, ${T});`);
      L.push(`tl.to("#cb-pomo", { y: 0, duration: 0.2, ease: "power2.out" }, ${T});`);
      L.push(`tl.to("#cb-salto", { y: -6, duration: 0.13, ease: "power2.out" }, ${T}); tl.to("#cb-salto", { y: 0, duration: 0.17, ease: "power2.in" }, ${r2(T + 0.13)});`);
      L.push(`tl.to("#cb-sombra", { scaleX: 0.94, opacity: 0.36, duration: 0.13, ease: "power2.out" }, ${T}); tl.to("#cb-sombra", { scaleX: 1, opacity: 0.5, duration: 0.17, ease: "power2.in" }, ${r2(T + 0.13)});`);
      L.push(...asienta(toca, 0.014), ...vibra(toca, 0.007, 0.35));
      L.push(...suena(r2(T + 0.62), S));
      S.push({ t: toca, sfx: "click-soft", vol: 0.16 });
      st.campanaDuerme = false;
      break;
    }
    case "campana-centro": {
      const s = a.escala || 2.2, y = a.y ?? 640;
      L.push(...viaje(540 - (W / 2) * s, y, s, T, 0.8, 1));
      S.push({ t: T, sfx: "whoosh-short", vol: 0.16 });
      break;
    }
    case "campana-casa":
      L.push(...viaje(CASA.x, CASA.y, CASA.s, T, 0.8, -1));
      S.push({ t: T, sfx: "whoosh-short", vol: 0.14 });
      break;
    case "campana-firma": {
      // Final: la campana se coloca sobre el logotipo y suena cuando aterriza el punto.
      const s = a.escala || 1.5, y = a.y ?? 540, en = a.suenaEn ?? 0.6;
      L.push(...viaje(540 - (W / 2) * s, y, s, T, 0.6, 1, ", opacity: 1"));
      L.push(...suena(r2(T + en), S, 0.5));
      break;
    }
    default:
      return null;
  }
  return { L, S };
}
