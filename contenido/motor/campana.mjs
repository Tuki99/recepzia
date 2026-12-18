// La campana de Recepzia como personaje de los reels (motor v3).
// Las formas y los colores son los del logotipo (brand/logos/logo-bell.svg): no se tocan.
// Lo que cambia es cómo se mueve y cómo ilumina lo que tiene alrededor.
//
// Estilo de movimiento: Apple con personaje. Movimientos con peso físico real (muelles
// amortiguados, inercia, rebotes contenidos) y gestos de personaje solo en los momentos
// clave: anticipación al sonar, bostezo al dormirse, sobresalto al despertar.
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
// Todo lo que mueve la campana de sitio mueve también su luz (que va en otra capa).
const POS = `["#cb-pos", "#cbl-pos"]`;
// Casa: esquina superior izquierda, fuera de los botones de Instagram.
export const CASA = { x: 58, y: 236, s: 0.6 }; // por debajo de la cabecera de Reels (220 px)
const W = 240, H = 210; // caja del dibujo original
export const centroCasa = () => ({ x: CASA.x + (W / 2) * CASA.s, y: CASA.y + 120 * CASA.s });

const CREMA = "#F5EDDD", ORO = "#E3B23E", NAVY = "#16324F";
const CUPULA = "M58 122 A62 62 0 0 1 182 122";
const L_CUPULA = 194.8, L_BASE = 311;

// claro: true → colores originales del logotipo (pomo y base en navy) para fondos claros;
// por defecto, la versión para fondo oscuro (pomo y base en crema), la de los reels.
export function svg(brand, o = {}) {
  const METAL = o.claro ? NAVY : CREMA;
  const b = readFileSync(join(brand, "logos/logo-bell.svg"), "utf8");
  if (!b.includes(`d="${CUPULA}"`)) throw new Error("La campana de brand/logos ha cambiado: revisa motor/campana.mjs");
  const pomo = (fill) => `<rect x="100" y="26" width="40" height="18" rx="9" fill="${fill}"/><rect x="115" y="42" width="10" height="16" rx="5" fill="${fill}"/>`;
  const luzSvg = `<svg id="campana-luz" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="cbAmb"><stop offset="0" stop-color="#2F5F8F"/><stop offset=".4" stop-color="#1E4166" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="cbCalor"><stop offset="0" stop-color="#B9761A"/><stop offset=".45" stop-color="#7A4A0E" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <radialGradient id="cbNucleo"><stop offset="0" stop-color="#E9BE6A" stop-opacity=".75"/><stop offset=".35" stop-color="#C99A45" stop-opacity=".35"/><stop offset="1" stop-color="#E3A63A" stop-opacity="0"/></radialGradient>
  </defs>
  <g id="cbl-pos"><g id="cb-luz" opacity="0"><circle cx="120" cy="108" r="700" fill="url(#cbAmb)"/><circle cx="120" cy="110" r="290" fill="url(#cbCalor)"/><circle cx="120" cy="112" r="150" fill="url(#cbNucleo)"/></g></g>
</svg>`;
  return luzSvg + `<svg id="campana" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="cbBloom" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="a"/><feGaussianBlur in="SourceGraphic" stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="a"/></feMerge></filter>
    <linearGradient id="cbFilo" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/><stop offset=".5" stop-color="#FFF6E0" stop-opacity=".32"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    <mask id="cbMk" maskUnits="userSpaceOnUse" x="-40" y="-40" width="320" height="290">${pomo("#FFFFFF")}<path d="${CUPULA}" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="#FFFFFF" stroke-width="12"/></mask>
    <filter id="cbDifuso" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>
  <g id="cb-estelas"></g>
  <g id="cb-pos"><g id="cb-salto"><g id="cb-respira">
    <ellipse id="cb-sombra" cx="120" cy="184" rx="70" ry="7" fill="#06111C" opacity="0" filter="url(#cbDifuso)"/>
    <g id="cb-anillos">${[0, 1, 2].map((k) => `<circle id="cb-an${k}" cx="120" cy="104" r="64" fill="none" stroke="${ORO}" stroke-width="4" opacity="0"/>`).join("")}</g>
    <g id="cb-puntos" opacity="0">${[0, 1, 2].map((k) => `<circle id="cb-pt${k}" cx="${96 + k * 24}" cy="-6" r="7" fill="${ORO}"/>`).join("")}</g>
    <g id="cb-cuerpo">
      <g id="cb-bloom" opacity="0" filter="url(#cbBloom)">${pomo("#FFC65A")}<path d="${CUPULA}" fill="none" stroke="#FFC65A" stroke-width="16" stroke-linecap="round"/><rect x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="#FFD98A" stroke-width="12"/></g>
      <g id="cb-pomo">${pomo(METAL)}</g>
      <path id="cb-cupula" d="${CUPULA}" fill="none" stroke="${ORO}" stroke-width="14" stroke-linecap="round"/>
      <rect id="cb-base" x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="${METAL}" stroke-width="12"/>
      <g mask="url(#cbMk)"><rect id="cb-filo" x="-140" y="0" width="110" height="210" fill="url(#cbFilo)" opacity="0"/></g>
    </g>
    <g id="cb-zz" font-family="Bricolage Grotesque" font-weight="800" fill="${o.claro ? "#2C5378" : "#ECE1CB"}">${[0, 1, 2].map((k) => `<text id="cb-z${k}" x="196" y="54" font-size="${44 - k * 6}" opacity="0">z</text>`).join("")}</g>
  </g></g></g>
</svg>`;
}

export const css = `#campana, #campana-luz { position:absolute; inset:0; z-index:3; pointer-events:none; overflow:visible; }
#campana-luz { mix-blend-mode:screen; }`;

// Funciones de página: dónde está cada tarjeta respecto a la campana, y la estela dorada.
export const preludio = `
      const __cb = { x: ${centroCasa().x}, y: ${centroCasa().y} };
      const __delta = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { dx: __cb.x - (r.left + r.width / 2), dy: __cb.y - (r.top + r.height / 2), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
      let __nEstela = 0;
      const __estela = (x2, y2, t) => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const mx = (__cb.x + x2) / 2 + 160, my = Math.min(__cb.y, y2) - 40;
        p.setAttribute("d", "M" + __cb.x + " " + __cb.y + " Q" + mx + " " + my + " " + x2 + " " + y2);
        p.setAttribute("fill", "none"); p.setAttribute("stroke", "${ORO}"); p.setAttribute("stroke-width", "4"); p.setAttribute("stroke-linecap", "round");
        p.id = "cbe" + (++__nEstela); document.getElementById("cb-estelas").appendChild(p);
        const L = p.getTotalLength(); p.setAttribute("stroke-dasharray", L + " " + L); p.setAttribute("stroke-dashoffset", L); p.setAttribute("opacity", "0");
        tl.set(p, { opacity: 1 }, t);
        tl.fromTo(p, { attr: { "stroke-dashoffset": L } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.3, ease: "power3.out", immediateRender: false }, t);
        tl.to(p, { attr: { "stroke-dashoffset": -L }, duration: 0.32, ease: "power2.in" }, t + 0.24);
        tl.set(p, { opacity: 0 }, t + 0.58);
      };`;

// Muelle amortiguado: oscila alrededor de «base» con amplitud decreciente, como un objeto real.
function muelle(sel, prop, amp, T, { n = 5, per = 0.13, decay = 0.48, base = 0 } = {}) {
  const L = [];
  let t = T;
  for (let i = 0; i < n; i++) {
    const v = base + amp * Math.pow(-decay, i);
    L.push(`tl.to("${sel}", { ${prop}: ${r2(v)}, duration: ${r2(per / 2)}, ease: "sine.inOut" }, ${r2(t)});`);
    t += per / 2;
  }
  L.push(`tl.to("${sel}", { ${prop}: ${base}, duration: ${r2(per)}, ease: "sine.out" }, ${r2(t)});`);
  return L;
}

// Destello de luz: la campana ilumina su entorno y se apaga despacio.
function luz(T, pico0 = 1, caida = 0.9) {
  // Criterio (18-dic-2026): luz cálida y tenue, nada metálico. La campana no deslumbra.
  const pico = r2(pico0 * 0.38), flor = r2(pico0 * 0.22);
  return [
    `tl.fromTo("#cb-luz", { opacity: 0, scale: 0.9 }, { opacity: ${pico}, scale: 1, duration: 0.12, ease: "power2.out", immediateRender: false }, ${r2(T)});`,
    `tl.to("#cb-luz", { opacity: 0, scale: 1.12, duration: ${caida}, ease: "power2.out" }, ${r2(T + 0.07)});`,
    `tl.fromTo("#cb-bloom", { opacity: 0 }, { opacity: ${flor}, duration: 0.08, ease: "power2.out", immediateRender: false }, ${r2(T)});`,
    `tl.to("#cb-bloom", { opacity: 0, duration: ${r2(caida * 0.8)}, ease: "power2.out" }, ${r2(T + 0.06)});`,
  ];
}

// Reflejo: una franja de luz recorre el metal (solo dentro de las formas del logotipo).
function filo(T, dur = 0.55) {
  return [
    `tl.set("#cb-filo", { opacity: 1 }, ${r2(T)});`,
    `tl.fromTo("#cb-filo", { attr: { x: -140 } }, { attr: { x: 270 }, duration: ${dur}, ease: "power2.inOut", immediateRender: false }, ${r2(T)});`,
    `tl.set("#cb-filo", { opacity: 0 }, ${r2(T + dur)});`,
  ];
}

// Estado inicial y respiración continua (en un grupo propio para no pisar otros movimientos).
export function inicio(total, visible = true) {
  const n = Math.max(1, Math.floor(total / 3.6));
  return [
    `tl.set(${POS}, { svgOrigin: "0 0" }, 0); tl.set(["#cb-cuerpo", "#cb-salto", "#cb-respira"], { svgOrigin: "120 172" }, 0); tl.set("#cb-pomo", { svgOrigin: "120 58" }, 0); tl.set("#cb-luz", { svgOrigin: "120 108" }, 0); tl.set("#cb-sombra", { svgOrigin: "120 184" }, 0);`,
    `tl.set(${POS}, { x: ${CASA.x}, y: ${CASA.y}, scale: ${CASA.s} }, 0); tl.set("#cb-pos", { opacity: ${visible ? 1 : 0} }, 0);`,
    `tl.set("#cb-sombra", { opacity: ${visible ? 0.55 : 0} }, 0);`,
    `tl.fromTo("#cb-respira", { scaleY: 1, scaleX: 1 }, { scaleY: 1.018, scaleX: 0.994, duration: 1.8, repeat: ${n * 2 - 1}, yoyo: true, ease: "sine.inOut", immediateRender: false }, 0);`,
  ];
}

export function suena(T, S, vol = 0.45) {
  const L = [
    // Anticipación: el pomo baja y el cuerpo se aplasta un instante antes del golpe
    `tl.to("#cb-pomo", { y: 11, duration: 0.07, ease: "power2.in" }, ${r2(T)});`,
    `tl.to("#cb-pomo", { y: 0, duration: 0.4, ease: "elastic.out(1.1, 0.4)" }, ${r2(T + 0.07)});`,
    `tl.to("#cb-cuerpo", { scaleY: 0.93, scaleX: 1.04, duration: 0.07, ease: "power2.in" }, ${r2(T)});`,
    ...muelle("#cb-cuerpo", "scaleY", 0.05, r2(T + 0.07), { base: 1, n: 4, per: 0.14 }),
    `tl.to("#cb-cuerpo", { scaleX: 1, duration: 0.3, ease: "power2.out" }, ${r2(T + 0.07)});`,
    // El metal vibra con amplitud que se apaga
    ...muelle("#cb-cuerpo", "rotation", 3, r2(T + 0.08), { n: 6, per: 0.11, decay: 0.58 }),
    `tl.to("#cb-sombra", { scaleX: 1.14, duration: 0.07 }, ${r2(T)}); tl.to("#cb-sombra", { scaleX: 1, duration: 0.4, ease: "power2.out" }, ${r2(T + 0.07)});`,
    // Ondas de sonido como anillos finos y luz sobre el entorno
    ...[0, 1, 2].map((k) => `tl.fromTo("#cb-an${k}", { attr: { r: 70, "stroke-width": 3 }, opacity: 0.55 }, { attr: { r: ${165 + k * 34}, "stroke-width": 1 }, opacity: 0, duration: ${0.9 + k * 0.12}, ease: "sine.out", immediateRender: false }, ${r2(T + 0.07 + k * 0.09)});`),
    ...luz(r2(T + 0.07)),
    ...filo(r2(T + 0.09), 0.5),
  ];
  S.push({ t: r2(T + 0.06), sfx: SONIDO, vol });
  return L;
}

export function sacar(sel, T, S, opts = {}) {
  // La tarjeta sale de la campana: retroceso, destello, estela dorada y la tarjeta se despliega con muelle.
  const fin = opts.fin || {};
  const L = [
    `tl.to("#cb-cuerpo", { scaleY: 1.1, scaleX: 0.94, duration: 0.07, ease: "power2.out" }, ${r2(T)});`,
    ...muelle("#cb-cuerpo", "scaleY", 0.05, r2(T + 0.07), { base: 1, n: 3, per: 0.14 }),
    `tl.to("#cb-cuerpo", { scaleX: 1, duration: 0.25 }, ${r2(T + 0.07)});`,
    ...luz(r2(T + 0.02), 0.6, 0.6),
    `(function(){ const d = __delta("${sel}"); __estela(d.cx, d.cy, ${T});
      tl.fromTo("${sel}", { x: d.dx, y: d.dy, scale: 0.05, opacity: 0, rotation: -7 }, { x: 0, y: 0, scale: 1, opacity: 1, rotation: ${fin.rotation ?? 0}, duration: 0.6, ease: "back.out(1.6)", immediateRender: false }, ${r2(T + 0.08)}); })();`,
  ];
  S.push({ t: T, sfx: "whoosh-short", vol: 0.28 }, { t: r2(T + 0.42), sfx: "pop", vol: 0.25 });
  return L;
}

export function recoger(sels, T, S) {
  const L = sels.map((sel, k) => `(function(){ const d = __delta("${sel}"); tl.to("${sel}", { x: d.dx, y: d.dy, scale: 0.04, opacity: 0, rotation: 8, duration: 0.45, ease: "power3.in" }, ${r2(T + k * 0.07)}); })();`);
  // La campana «atrapa» las tarjetas: se hunde, destella y recupera
  const t = r2(T + 0.42 + (sels.length - 1) * 0.07);
  L.push(`tl.to("#cb-cuerpo", { scaleY: 0.9, scaleX: 1.07, duration: 0.06, ease: "power2.in" }, ${t});`);
  L.push(...muelle("#cb-cuerpo", "scaleY", 0.06, r2(t + 0.06), { base: 1, n: 3, per: 0.14 }));
  L.push(`tl.to("#cb-cuerpo", { scaleX: 1, duration: 0.3 }, ${r2(t + 0.06)});`);
  L.push(...luz(r2(t + 0.04), 0.7, 0.7));
  S.push({ t: T, sfx: "whoosh", vol: 0.22 }, { t, sfx: "click-soft", vol: 0.4 });
  return L;
}

// Desplazamiento con inercia: se inclina hacia donde va y se endereza con un muelle al llegar.
function viaje(x, y, s, T, dur, hacia, extra = "") {
  return [
    `tl.to(${POS}, { x: ${r2(x)}, y: ${r2(y)}, scale: ${s}, duration: ${dur}, ease: "power4.inOut" }, ${r2(T)});`,
    ...(extra ? [`tl.to("#cb-pos", { opacity: 1, duration: 0.2 }, ${r2(T)});`] : []),
    `tl.to("#cb-salto", { rotation: ${hacia * 7}, duration: ${r2(dur * 0.45)}, ease: "power2.out" }, ${r2(T)});`,
    ...muelle("#cb-salto", "rotation", -hacia * 5, r2(T + dur * 0.62), { n: 4, per: 0.2, decay: 0.45 }),
  ];
}

export function accion(a, T, st) {
  const L = [], S = [];
  switch (a.hacer) {
    case "campana-aparece":
      // Se dibuja: la base, luego la cúpula de lado a lado, y el pomo cae y encaja.
      L.push(`tl.set("#cb-base", { attr: { "stroke-dasharray": "${L_BASE} ${L_BASE}", "stroke-dashoffset": ${L_BASE} } }, 0);`);
      L.push(`tl.set("#cb-cupula", { attr: { "stroke-dasharray": "${L_CUPULA} ${L_CUPULA}", "stroke-dashoffset": ${L_CUPULA} } }, 0);`);
      L.push(`tl.set("#cb-pomo", { y: -70, opacity: 0 }, 0);`);
      L.push(`tl.fromTo("#cb-pos", { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, ${T});`);
      L.push(`tl.to("#cb-base", { attr: { "stroke-dashoffset": 0 }, duration: 0.55, ease: "power3.inOut" }, ${T});`);
      L.push(`tl.to("#cb-cupula", { attr: { "stroke-dashoffset": 0 }, duration: 0.5, ease: "power3.inOut" }, ${r2(T + 0.25)});`);
      L.push(`tl.fromTo("#cb-sombra", { opacity: 0, scaleX: 0.3 }, { opacity: 0.55, scaleX: 1, duration: 0.6, ease: "power2.out", immediateRender: false }, ${r2(T + 0.1)});`);
      L.push(`tl.to("#cb-pomo", { opacity: 1, duration: 0.1 }, ${r2(T + 0.62)});`);
      L.push(`tl.to("#cb-pomo", { y: 0, duration: 0.24, ease: "power3.in" }, ${r2(T + 0.62)});`);
      // Al encajar el pomo, el cuerpo cede, suena bajito y se ilumina por primera vez
      L.push(`tl.to("#cb-cuerpo", { scaleY: 0.9, scaleX: 1.06, duration: 0.06, ease: "power2.out" }, ${r2(T + 0.86)});`);
      L.push(...muelle("#cb-cuerpo", "scaleY", 0.07, r2(T + 0.92), { base: 1, n: 4, per: 0.15 }));
      L.push(`tl.to("#cb-cuerpo", { scaleX: 1, duration: 0.35 }, ${r2(T + 0.92)});`);
      L.push(...luz(r2(T + 0.88), 0.75, 1.0), ...filo(r2(T + 0.95), 0.6));
      S.push({ t: r2(T + 0.86), sfx: SONIDO_SUAVE, vol: 0.35 });
      break;
    case "campana-suena":
      L.push(...suena(T, S, a.vol));
      break;
    case "campana-brilla": {
      // Está contestando: luz cálida sostenida, reflejos que recorren el metal y tres puntos escribiendo.
      const d = a.duracion || 1.8;
      L.push(`tl.fromTo("#cb-luz", { opacity: 0, scale: 0.9 }, { opacity: 0.2, scale: 1, duration: 0.45, ease: "sine.out", immediateRender: false }, ${T});`);
      const ciclos = Math.max(1, Math.round((d - 0.35) / 1.0));
      L.push(`tl.to("#cb-luz", { opacity: 0.3, duration: 0.5, yoyo: true, repeat: ${ciclos * 2 - 1}, ease: "sine.inOut" }, ${r2(T + 0.35)});`);
      L.push(`tl.to("#cb-luz", { opacity: 0, duration: 0.6, ease: "power2.inOut" }, ${r2(T + d)});`);
      L.push(`tl.fromTo("#cb-bloom", { opacity: 0 }, { opacity: 0.16, duration: 0.45, immediateRender: false }, ${T}); tl.to("#cb-bloom", { opacity: 0, duration: 0.6 }, ${r2(T + d)});`);
      L.push(...filo(r2(T + 0.2), 0.8));
      L.push(`tl.fromTo("#cb-puntos", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3, ease: "power3.out", immediateRender: false }, ${r2(T + 0.1)});`);
      for (let k = 0; k < 3; k++) L.push(`tl.fromTo("#cb-pt${k}", { y: 0 }, { y: -12, duration: 0.22, yoyo: true, repeat: ${Math.max(1, Math.floor((d - 0.4) / 0.66)) * 2 - 1}, repeatDelay: 0.22, ease: "sine.inOut", immediateRender: false }, ${r2(T + 0.3 + k * 0.11)});`);
      L.push(`tl.to("#cb-puntos", { opacity: 0, y: -10, duration: 0.25 }, ${r2(T + d)});`);
      S.push({ t: T, sfx: "sparkle", vol: 0.15 });
      break;
    }
    case "campana-duerme": {
      // Bostezo, se ladea despacio y se asienta; pierde la luz y salen las «z».
      const ciclos = a.ciclos || 2;
      L.push(`tl.set("#cb-zz", { opacity: 1 }, ${T});`);
      L.push(`tl.to("#cb-cuerpo", { scaleY: 1.07, scaleX: 0.96, duration: 0.45, ease: "sine.inOut" }, ${T});`);
      L.push(`tl.to("#cb-cuerpo", { scaleY: 1, scaleX: 1, duration: 0.4, ease: "sine.inOut" }, ${r2(T + 0.45)});`);
      L.push(`tl.to("#cb-cuerpo", { rotation: -8, svgOrigin: "76 172", duration: 1.1, ease: "sine.inOut" }, ${r2(T + 0.7)});`);
      L.push(`tl.to("#cb-respira", { opacity: 0.72, duration: 0.9, ease: "power1.inOut" }, ${r2(T + 0.6)});`);
      L.push(`tl.to("#cb-sombra", { scaleX: 0.85, opacity: 0.35, duration: 0.9 }, ${r2(T + 0.7)});`);
      for (let c = 0; c < ciclos; c++) for (let k = 0; k < 3; k++) {
        const t = r2(T + 1.2 + c * 1.1 + k * 0.32);
        L.push(`tl.fromTo("#cb-z${k}", { x: 0, y: 0, opacity: 0, scale: 0.6 }, { x: ${18 + k * 8}, y: ${-44 - k * 18}, scale: 1, duration: 0.9, ease: "sine.out", immediateRender: false }, ${t});`);
        L.push(`tl.to("#cb-z${k}", { opacity: 1, duration: 0.25 }, ${t}); tl.to("#cb-z${k}", { opacity: 0, duration: 0.35 }, ${r2(t + 0.55)});`);
      }
      st.campanaDuerme = true;
      break;
    }
    case "campana-despierta":
      // Sobresalto: se estira hacia arriba, cae, se asienta con un muelle y suena.
      L.push(`tl.to("#cb-respira", { opacity: 1, duration: 0.08 }, ${T}); tl.to("#cb-zz", { opacity: 0, duration: 0.08 }, ${T});`);
      L.push(`tl.to("#cb-cuerpo", { rotation: 0, svgOrigin: "120 172", duration: 0.18, ease: "back.out(2.5)" }, ${T});`);
      L.push(`tl.to("#cb-salto", { y: -44, scaleY: 1.09, scaleX: 0.94, duration: 0.2, ease: "power2.out" }, ${T});`);
      L.push(`tl.to("#cb-salto", { y: 0, scaleY: 1, scaleX: 1, duration: 0.17, ease: "power2.in" }, ${r2(T + 0.2)});`);
      L.push(`tl.to("#cb-sombra", { scaleX: 0.6, opacity: 0.2, duration: 0.17 }, ${T}); tl.to("#cb-sombra", { scaleX: 1, opacity: 0.55, duration: 0.15 }, ${r2(T + 0.17)});`);
      L.push(`tl.to("#cb-cuerpo", { scaleY: 0.93, scaleX: 1.05, duration: 0.07, ease: "power2.out" }, ${r2(T + 0.37)});`);
      L.push(...muelle("#cb-cuerpo", "scaleY", 0.07, r2(T + 0.38), { base: 1, n: 4, per: 0.15 }));
      L.push(`tl.to("#cb-cuerpo", { scaleX: 1, duration: 0.3 }, ${r2(T + 0.38)});`);
      L.push(...suena(r2(T + 0.75), S));
      S.push({ t: T, sfx: "whoosh-short", vol: 0.18 });
      st.campanaDuerme = false;
      break;
    case "campana-centro": {
      const s = a.escala || 2.2, y = a.y ?? 640;
      L.push(...viaje(540 - (W / 2) * s, y, s, T, 0.75, 1));
      S.push({ t: T, sfx: "whoosh-short", vol: 0.22 });
      break;
    }
    case "campana-casa":
      L.push(...viaje(CASA.x, CASA.y, CASA.s, T, 0.75, -1));
      S.push({ t: T, sfx: "whoosh-short", vol: 0.2 });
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
