// Hoja de montaje: una página para revisar cada corte ANTES de renderizar.
// Miniaturas del clip original y del montado, tramo usado, velocidad, color, entrada,
// movimiento, sonido, gráficos y el porqué. Sale en proyecto/MONTAJE.html.
import { miniatura } from "./montaje.mjs";

const esc = (s = "") => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const n = (x, d = 2) => (Math.round(x * 10 ** d) / 10 ** d).toFixed(d).replace(".", ",");

const ACCIONES = {
  "campana-aparece": "Aparece la campana", "campana-duerme": "La campana se duerme", "campana-despierta": "La campana despierta",
  "campana-brilla": "La campana brilla", "campana-firma": "La campana firma el cierre", crono: "Reloj de cámara de seguridad",
  "crono-a": "El reloj vuelve atrás", noti: "Notificación de Marcos", esperando: "«Esperando respuesta»", perdido: "Sello «1 cliente menos»",
  limpiar: "Se retiran los gráficos", agenda: "Sale la agenda", cita: "La cita entra en la agenda", lluvia: "Mensajes sin contestar",
  logo: "Logo y «Comenta CITA»", sonido: null, temblor: "Temblor", flash: "Destello", glitch: "Glitch", zoom: "Golpe de zoom", apagon: "Apagón",
};
const ENTRADAS = { corte: "Corte seco en la palabra", funde: "Fundido: cambia de sitio o de momento", barrido: "Barrido", zoom: "Zoom de entrada", flash: "Destello", glitch: "Glitch" };
const MOVS = { fijo: "Cámara quieta (el movimiento es el del propio clip)", acercar: "Acercamiento muy lento (5 %)", alejar: "Alejamiento muy lento (6 %)", izq: "Paneo lento a la izquierda", der: "Paneo lento a la derecha" };

export function hoja({ guion, nombre, total, planos, beats, sonidos, hechos, ambientes, avisos, musica, voz }) {
  const palabras = beats.flatMap((b) => b.pal);
  const fila = (p, k) => {
    const voz = palabras.filter((w) => w.start >= p.t - 0.01 && w.start < p.fin - 0.01).map((w) => w.texto).join(" ").replace(/\*/g, "");
    const enTramo = (t) => t >= p.t - 0.01 && t < p.fin - 0.01;
    const graf = [...new Set(hechos.filter((h) => enTramo(h.t)).map((h) => ACCIONES[h.hacer] ?? h.hacer).filter(Boolean))];
    const amb = ambientes.find((a) => a.t === p.t);
    const sfx = sonidos.filter((s) => enTramo(s.t)).map((s) => s.sfx);
    let imgs = "", datos = [];
    const i = p.info;
    if (p.sintetico) {
      imgs = i ? `<div class="tira">${[0.02, 0.2, 0.4, 0.6, 0.8, 0.97].map((f) => `<img src="${miniatura(i.out, f * p.dur, 150)}">`).join("")}</div>` : `<div class="hueco">Rebobinado: aparecerá cuando haya planos antes</div>`;
      datos.push(["Qué es", "Los planos que ya se han visto, hacia atrás, desde el último hasta el primer fotograma del móvil: empieza despacio y acelera. El desenfoque sale de la propia velocidad (mezcla de fotogramas), sin rayas, glitch ni cambio de color."]);
      datos.push(["Reloj", "Vuelve a 21:47 a la vez que la imagen"]);
    } else if (i) {
      const medio = Math.min(i.largo - 0.05, i.desde + (p.dur / 2) * i.vel);
      imgs = `<figure><img src="${miniatura(i.src, medio)}"><figcaption>Clip original</figcaption></figure>
        <figure class="montado"><div class="tres">${[0.04, p.dur / 2, Math.max(0.05, p.dur - 0.08)].map((t) => `<img src="${miniatura(i.out, t)}">`).join("")}</div><figcaption>Montado: inicio · mitad · final</figcaption></figure>`;
      const hasta = Math.min(i.largo, i.desde + p.dur * i.vel);
      datos.push(["Tramo", `del ${n(i.desde)} s al ${n(hasta)} s del clip (${n(i.largo, 1)} s)${i.falta > 0 ? ` · <b class="mal">se queda corto ${n(i.falta)} s: se congela</b>` : ""}`]);
      datos.push(["Velocidad", i.vel < 0.98 ? `${n(i.vel)}× · cámara lenta con fotogramas intermedios calculados` : "normal"]);
      datos.push(["Color", i.texto]);
    } else {
      imgs = `<div class="hueco"><b>${esc(p.id)} · falta</b><br>${esc(p.desc || "")}</div>`;
      datos.push(["Estado", "Plano pendiente de generar o grabar"]);
    }
    if (p.marco === "movil") datos.push(["Encuadre", `Dentro de un móvil, sobre ${esc(p.fondo || "fondo")} desenfocado`]);
    datos.push(["Entra", p.sintetico ? "En la pausa, justo al acabar la frase" : p.trasRebobinado ? "Corte justo al acabar el rebobinado: vuelve a empezar la noche" : ENTRADAS[p.entra || "corte"] || p.entra]);
    datos.push(["Movimiento", MOVS[p.mov || "acercar"] || p.mov]);
    datos.push(["Ambiente", amb ? `${esc(p.amb)} (volumen ${n(amb.vol)})` : p.amb ? `${esc(p.amb)} · <b class="mal">falta el archivo</b>` : "—"]);
    if (sfx.length) datos.push(["Efectos de sonido", esc(sfx.join(", "))]);
    if (graf.length) datos.push(["Gráficos", esc(graf.join(" · "))]);
    if (p.porque) datos.push(["Por qué", esc(p.porque)]);
    return `<section class="corte${p.sintetico ? " reb" : ""}${!i && !p.sintetico ? " falta" : ""}" id="c${k}">
      <div class="cab"><span class="num">${k + 1}</span><span class="id">${esc(p.sintetico ? "Rebobinado" : p.id)}</span><span class="t">${n(p.t)} – ${n(p.fin)} s · ${n(p.dur, 1)} s</span></div>
      <p class="voz">${voz ? `«${esc(voz)}»` : "<i>sin voz</i>"}</p>
      <div class="imgs">${imgs}</div>
      <dl>${datos.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>
    </section>`;
  };
  const barra = planos.map((p, k) => `<a href="#c${k}" class="${p.sintetico ? "reb" : p.info ? "ok" : "no"}" style="flex:${p.dur}" title="${esc(p.id)} · ${n(p.dur, 1)} s">${p.dur > 1.2 ? esc(p.sintetico ? "◀◀" : p.id) : ""}</a>`).join("");
  const notas = guion.montaje?.notas || [];
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hoja de montaje · ${esc(nombre)}</title>
<style>
:root { --navy:#0F2233; --navy2:#16324F; --crema:#F4EDE0; --crema2:#C9BFAE; --oro:#E3B23E; --rojo:#E07A5F; }
* { box-sizing:border-box; margin:0; }
body { background:var(--navy); color:var(--crema); font:15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; padding:32px 20px 80px; }
main { max-width:1060px; margin:0 auto; }
h1 { font-size:28px; letter-spacing:-.01em; } .sub { color:var(--crema2); margin-top:4px; }
.resumen { display:grid; grid-template-columns:repeat(auto-fit, minmax(300px, 1fr)); gap:16px; margin:24px 0; }
.caja { background:var(--navy2); border-radius:12px; padding:16px 18px; } .caja h2 { font-size:14px; text-transform:uppercase; letter-spacing:.08em; color:var(--oro); margin-bottom:8px; }
.caja li { margin:4px 0 4px 18px; }
.barra { display:flex; height:34px; border-radius:8px; overflow:hidden; gap:2px; margin:8px 0 28px; }
.barra a { display:flex; align-items:center; justify-content:center; font-size:12px; font-weight:700; color:var(--navy); text-decoration:none; }
.barra .ok { background:var(--crema2); } .barra .no { background:repeating-linear-gradient(135deg,#2a4560 0 6px,#223a52 6px 12px); color:var(--crema2); } .barra .reb { background:var(--oro); }
.corte { background:var(--navy2); border-radius:14px; padding:18px; margin-bottom:16px; border-left:4px solid var(--crema2); }
.corte.reb { border-left-color:var(--oro); } .corte.falta { border-left-color:#3a5674; }
.cab { display:flex; gap:12px; align-items:baseline; } .num { font-weight:800; color:var(--oro); } .id { font-weight:800; font-size:18px; } .t { color:var(--crema2); margin-left:auto; font-variant-numeric:tabular-nums; }
.voz { font-size:18px; margin:6px 0 12px; }
.imgs { display:flex; gap:14px; flex-wrap:wrap; margin-bottom:12px; }
figure { margin:0; } figcaption { font-size:12px; color:var(--crema2); margin-top:4px; }
.imgs img { display:block; height:200px; border-radius:6px; } .tres { display:flex; gap:4px; } .tira { display:flex; gap:4px; } .tira img { height:170px; }
.hueco { height:200px; max-width:100%; border-radius:6px; background:repeating-linear-gradient(135deg,#1b3047 0 10px,#203851 10px 20px); padding:10px; font-size:12px; color:var(--crema2); width:340px; }
dl { display:grid; grid-template-columns:140px 1fr; gap:4px 14px; } dt { color:var(--crema2); } .mal { color:var(--rojo); }
.avisos li { color:var(--crema); }
</style></head><body><main>
<h1>Hoja de montaje · ${esc(guion.titulo || nombre)}</h1>
<p class="sub">${n(total, 1)} s · ${planos.length} cortes · voz: ${esc(voz)}${musica ? ` · música: ${esc(musica)}` : " · música: pendiente"}</p>
<div class="resumen">
  <div class="caja"><h2>Criterio de esta versión</h2><ul>${notas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
  <div class="caja avisos"><h2>Pendiente</h2><ul>${avisos.length ? avisos.map((a) => `<li>${esc(a)}</li>`).join("") : "<li>Nada</li>"}</ul></div>
</div>
<div class="barra">${barra}</div>
${planos.map(fila).join("\n")}
</main></body></html>`;
}
