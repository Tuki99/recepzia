// Guías de zonas seguras de Instagram sobre una composición, para revisar márgenes.
//   node contenido/motor/guias.mjs <carpeta-del-proyecto> <post|reel|historia>
// Copia <carpeta> a <carpeta>-guias con un velo encima que marca lo que tapa la interfaz:
//   post (1080×1440, 3:4): el feed y la cuadrícula del perfil lo enseñan entero; solo se marca el margen interior de 60 px.
//   reel (1080×1920): arriba 220 px (cabecera), abajo 420 px (texto, audio, botón de seguir), derecha 140 px (me gusta, comentar, compartir)
//                      y la franja de la cuadrícula del perfil (recorte 3:4 centrado, 240 px arriba y abajo).
//   historia (1080×1920): arriba 250 px (barra de progreso y perfil), abajo 280 px (responder y enviar).
// Medidas tomadas de la guía de Meta para anuncios en Reels/Stories y redondeadas hacia el lado seguro. POR CONFIRMAR en cada versión de la app.
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const [dir, tipo] = [resolve(process.argv[2] || ""), process.argv[3]];
const Z = {
  post: { h: 1440, zonas: [[0, 0, 1080, 60], [0, 1380, 1080, 60], [0, 0, 60, 1440], [1020, 0, 60, 1440]] },
  reel: { h: 1920, zonas: [[0, 0, 1080, 220], [0, 1500, 1080, 420], [940, 220, 140, 1280]], lineas: [240, 1680] },
  historia: { h: 1920, zonas: [[0, 0, 1080, 250], [0, 1640, 1080, 280]] },
}[tipo];
if (!Z) { console.error("Tipo: post, reel o historia"); process.exit(1); }
const out = dir + "-guias";
cpSync(dir, out, { recursive: true });
const capa = `<div style="position:absolute;inset:0;z-index:9999;pointer-events:none">${Z.zonas.map(([x, y, w, h]) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:rgba(255,0,80,.35);outline:2px solid #ff0050"></div>`).join("")}${(Z.lineas || []).map((y) => `<div style="position:absolute;left:0;right:0;top:${y}px;border-top:4px dashed #00e5ff"></div>`).join("")}</div>`;
const f = resolve(out, "index.html");
const html = readFileSync(f, "utf8");
const i = html.lastIndexOf("</div>\n<script");
writeFileSync(f, i > 0 ? html.slice(0, i) + capa + html.slice(i) : html.replace(/(<div id="root"[^>]*>)/, `$1${capa}`));
console.log(`Guías de ${tipo} en ${out}`);
