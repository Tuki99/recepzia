// La campana de Recepzia como personaje de los reels (motor v3).
// Vive pequeña arriba a la izquierda; en los momentos clave suena, brilla, duerme,
// se despierta, sale al centro y de ella salen (y a ella vuelven) las tarjetas.
//
// Acciones (en el guion, {en, hacer}):
//   campana-aparece · campana-suena · campana-brilla {duracion} · campana-duerme
//   campana-despierta · campana-centro {escala, y} · campana-casa · campana-firma
// Y para las capas: sacar(sel, T) hace que una tarjeta salga de la campana con estela,
// recoger(sel, T) la devuelve.
import { readFileSync } from "node:fs";
import { join } from "node:path";

const r2 = (n) => Math.round(n * 1000) / 1000;
// Sonido de la campana: provisional (biblioteca de HyperFrames) hasta tener el «ding» propio.
export const SONIDO = "chime";
// Casa: esquina superior izquierda, fuera de los botones de Instagram.
export const CASA = { x: 58, y: 150, s: 0.6 };
const W = 240, H = 210; // caja del dibujo original (brand/logos/logo-bell.svg)
export const centroCasa = () => ({ x: CASA.x + (W / 2) * CASA.s, y: CASA.y + 120 * CASA.s });

export function svg(brand) {
  // Mismas formas que el logotipo; el navy pasa a crema para leerse sobre fondo oscuro.
  const b = readFileSync(join(brand, "logos/logo-bell.svg"), "utf8");
  if (!b.includes('d="M58 122 A62 62 0 0 1 182 122"')) throw new Error("La campana de brand/logos ha cambiado: revisa motor/campana.mjs");
  return `<svg id="campana" viewBox="0 0 1080 1920" width="1080" height="1920" xmlns="http://www.w3.org/2000/svg">
  <defs><radialGradient id="cbHalo"><stop offset="0" stop-color="#E3B23E" stop-opacity=".75"/><stop offset=".55" stop-color="#E3B23E" stop-opacity=".18"/><stop offset="1" stop-color="#E3B23E" stop-opacity="0"/></radialGradient></defs>
  <g id="cb-estelas"></g>
  <g id="cb-pos"><g id="cb-salto"><g id="cb-respira">
    <circle id="cb-halo" cx="120" cy="118" r="150" fill="url(#cbHalo)" opacity="0"/>
    <g id="cb-ondas" opacity="0"><path d="M40 70 Q120 -10 200 70" fill="none" stroke="#E3B23E" stroke-width="9" stroke-linecap="round"/><path d="M10 50 Q120 -60 230 50" fill="none" stroke="#E3B23E" stroke-width="6" stroke-linecap="round" opacity=".6"/></g>
    <g id="cb-cuerpo">
      <g id="cb-pomo"><rect x="100" y="26" width="40" height="18" rx="9" fill="#F5EDDD"/><rect x="115" y="42" width="10" height="16" rx="5" fill="#F5EDDD"/></g>
      <path id="cb-cupula" d="M58 122 A62 62 0 0 1 182 122" fill="none" stroke="#E3B23E" stroke-width="14" stroke-linecap="round"/>
      <rect id="cb-base" x="52" y="138" width="136" height="34" rx="17" fill="none" stroke="#F5EDDD" stroke-width="12"/>
    </g>
    <g id="cb-zz" opacity="0" font-family="Bricolage Grotesque" font-weight="800" fill="#ECE1CB"><text id="cb-z1" x="190" y="40" font-size="46">z</text><text id="cb-z2" x="222" y="4" font-size="34">z</text></g>
  </g></g></g>
</svg>`;
}

export const css = `#campana { position:absolute; inset:0; z-index:3; pointer-events:none; overflow:visible; }`;

// Funciones de página: dónde está cada tarjeta respecto a la campana, y la estela dorada.
export const preludio = `
      const __cb = { x: ${centroCasa().x}, y: ${centroCasa().y} };
      const __delta = (sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { dx: __cb.x - (r.left + r.width / 2), dy: __cb.y - (r.top + r.height / 2), cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
      let __nEstela = 0;
      const __estela = (x2, y2, t) => {
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const mx = (__cb.x + x2) / 2 + 160, my = Math.min(__cb.y, y2) - 40;
        p.setAttribute("d", "M" + __cb.x + " " + __cb.y + " Q" + mx + " " + my + " " + x2 + " " + y2);
        p.setAttribute("fill", "none"); p.setAttribute("stroke", "#E3B23E"); p.setAttribute("stroke-width", "6"); p.setAttribute("stroke-linecap", "round");
        p.id = "cbe" + (++__nEstela); document.getElementById("cb-estelas").appendChild(p);
        const L = p.getTotalLength(); p.setAttribute("stroke-dasharray", L + " " + L); p.setAttribute("stroke-dashoffset", L); p.setAttribute("opacity", "0");
        tl.set(p, { opacity: 1 }, t);
        tl.fromTo(p, { attr: { "stroke-dashoffset": L } }, { attr: { "stroke-dashoffset": 0 }, duration: 0.28, ease: "power2.out", immediateRender: false }, t);
        tl.to(p, { attr: { "stroke-dashoffset": -L }, duration: 0.3, ease: "power2.in" }, t + 0.26);
        tl.set(p, { opacity: 0 }, t + 0.58);
      };`;

// Estado inicial y respiración continua (en un grupo propio para no pisar otros movimientos).
export function inicio(total, visible = true) {
  const n = Math.max(1, Math.floor(total / 1.4));
  return [
    `tl.set("#cb-pos", { x: ${CASA.x}, y: ${CASA.y}, scale: ${CASA.s}, opacity: ${visible ? 1 : 0} }, 0);`,
    `tl.set(["#cb-cuerpo", "#cb-pomo"], { transformOrigin: "50% 100%" }, 0); tl.set("#cb-cupula", { transformOrigin: "50% 100%" }, 0);`,
    `tl.fromTo("#cb-respira", { scaleY: 1, scaleX: 1, transformOrigin: "50% 100%" }, { scaleY: 1.035, scaleX: 0.985, duration: 0.7, repeat: ${n * 2 - 1}, yoyo: true, ease: "sine.inOut", immediateRender: false }, 0);`,
  ];
}

export function suena(T, S, vol = 0.45) {
  const L = [
    `tl.to("#cb-pomo", { y: 9, duration: 0.05, yoyo: true, repeat: 1, ease: "power2.in" }, ${T});`,
    `tl.to("#cb-cuerpo", { scaleX: 1.1, scaleY: 0.88, duration: 0.06, ease: "power2.out" }, ${r2(T + 0.04)});`,
    `tl.to("#cb-cuerpo", { scaleX: 1, scaleY: 1, duration: 0.55, ease: "elastic.out(1.2, 0.3)" }, ${r2(T + 0.1)});`,
    `tl.to("#cb-cupula", { rotation: 6, duration: 0.05, yoyo: true, repeat: 7, ease: "sine.inOut" }, ${r2(T + 0.08)});`,
    `tl.fromTo("#cb-ondas", { opacity: 1, scale: 0.6, transformOrigin: "50% 100%" }, { opacity: 0, scale: 1.5, duration: 0.6, ease: "power2.out", immediateRender: false }, ${r2(T + 0.06)});`,
  ];
  S.push({ t: r2(T + 0.04), sfx: SONIDO, vol });
  return L;
}

export function sacar(sel, T, S, opts = {}) {
  // La tarjeta sale de la campana: la campana «escupe», estela dorada y la tarjeta se despliega.
  const fin = opts.fin || {};
  const L = [
    `tl.to("#cb-cuerpo", { scaleY: 1.12, scaleX: 0.92, duration: 0.07, yoyo: true, repeat: 1 }, ${T});`,
    `(function(){ const d = __delta("${sel}"); __estela(d.cx, d.cy, ${T});
      tl.fromTo("${sel}", { x: d.dx, y: d.dy, scale: 0.06, opacity: 0, rotation: -8 }, { x: 0, y: 0, scale: 1, opacity: 1, rotation: ${fin.rotation ?? 0}, duration: 0.5, ease: "back.out(1.25)", immediateRender: false }, ${r2(T + 0.08)}); })();`,
  ];
  S.push({ t: T, sfx: "whoosh-short", vol: 0.3 }, { t: r2(T + 0.45), sfx: "pop", vol: 0.3 });
  return L;
}

export function recoger(sels, T, S) {
  const L = sels.map((sel, k) => `(function(){ const d = __delta("${sel}"); tl.to("${sel}", { x: d.dx, y: d.dy, scale: 0.05, opacity: 0, rotation: 10, duration: 0.42, ease: "back.in(1.4)" }, ${r2(T + k * 0.06)}); })();`);
  L.push(`tl.to("#cb-cuerpo", { scaleX: 1.12, scaleY: 0.9, duration: 0.08, yoyo: true, repeat: 1 }, ${r2(T + 0.4 + (sels.length - 1) * 0.06)});`);
  S.push({ t: T, sfx: "whoosh", vol: 0.25 });
  return L;
}

export function accion(a, T, st) {
  const L = [], S = [];
  switch (a.hacer) {
    case "campana-aparece":
      L.push(`tl.fromTo("#cb-pos", { opacity: 0 }, { opacity: 1, duration: 0.2, immediateRender: false }, ${T});`);
      L.push(`tl.fromTo("#cb-salto", { y: -120, scale: 0.4, transformOrigin: "50% 100%" }, { y: 0, scale: 1, duration: 0.6, ease: "bounce.out", immediateRender: false }, ${T});`);
      break;
    case "campana-suena":
      L.push(...suena(T, S, a.vol));
      break;
    case "campana-brilla": {
      const d = a.duracion || 1.6;
      L.push(`tl.fromTo("#cb-halo", { opacity: 0, scale: 0.7, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1.1, duration: 0.35, repeat: ${Math.max(1, Math.round(d / 0.35)) | 1}, yoyo: true, ease: "sine.inOut", immediateRender: false }, ${T});`);
      L.push(`tl.to("#cb-cupula", { attr: { stroke: "#F8D978" }, duration: 0.25 }, ${T}); tl.to("#cb-cupula", { attr: { stroke: "#E3B23E" }, duration: 0.3 }, ${r2(T + d)});`);
      L.push(`tl.set("#cb-halo", { opacity: 0 }, ${r2(T + d + 0.4)});`);
      S.push({ t: T, sfx: "sparkle", vol: 0.18 });
      break;
    }
    case "campana-duerme":
      L.push(`tl.to("#cb-cuerpo", { rotation: -14, transformOrigin: "20% 100%", duration: 0.6, ease: "power2.inOut" }, ${T});`);
      L.push(`tl.to("#cb-respira", { opacity: 0.55, duration: 0.6 }, ${T});`);
      L.push(`tl.fromTo("#cb-zz", { opacity: 0 }, { opacity: 1, duration: 0.3, immediateRender: false }, ${r2(T + 0.4)});`);
      L.push(`tl.fromTo(["#cb-z1", "#cb-z2"], { y: 10 }, { y: -14, duration: 0.8, repeat: ${a.ciclos || 2}, yoyo: true, ease: "sine.inOut", stagger: 0.2, immediateRender: false }, ${r2(T + 0.4)});`);
      st.campanaDuerme = true;
      break;
    case "campana-despierta":
      L.push(`tl.to("#cb-zz", { opacity: 0, duration: 0.1 }, ${T});`);
      L.push(`tl.to("#cb-respira", { opacity: 1, duration: 0.1 }, ${T});`);
      L.push(`tl.to("#cb-cuerpo", { rotation: 0, duration: 0.25, ease: "back.out(3)" }, ${T});`);
      L.push(`tl.to("#cb-salto", { y: -46, duration: 0.16, yoyo: true, repeat: 1, ease: "power2.out" }, ${T});`);
      L.push(...suena(r2(T + 0.3), S));
      st.campanaDuerme = false;
      break;
    case "campana-centro": {
      const s = a.escala || 2.2, y = a.y ?? 640;
      L.push(`tl.to("#cb-pos", { x: ${r2(540 - (W / 2) * s)}, y: ${y}, scale: ${s}, duration: 0.6, ease: "power3.inOut" }, ${T});`);
      S.push({ t: T, sfx: "whoosh-short", vol: 0.25 });
      break;
    }
    case "campana-casa":
      L.push(`tl.to("#cb-pos", { x: ${CASA.x}, y: ${CASA.y}, scale: ${CASA.s}, duration: 0.55, ease: "power3.inOut" }, ${T});`);
      break;
    case "campana-firma": {
      // Final: la campana se coloca sobre el logotipo y suena cuando aterriza el punto.
      const s = a.escala || 1.5, y = a.y ?? 540, en = a.suenaEn ?? 0.6;
      L.push(`tl.to("#cb-pos", { x: ${r2(540 - (W / 2) * s)}, y: ${y}, scale: ${s}, opacity: 1, duration: 0.6, ease: "power3.inOut" }, ${T});`);
      L.push(...suena(r2(T + en), S, 0.5));
      break;
    }
    default:
      return null;
  }
  return { L, S };
}
